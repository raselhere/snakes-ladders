'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type Peer from 'peerjs'
import type { DataConnection } from 'peerjs'

import { EMOTES, hostPeerId } from '@/lib/snakes/room'
import {
  MAX_SEATS,
  addSeat,
  cleanName,
  createLobby,
  currentSeat,
  rematch as rematchState,
  removeSeat,
  renameSeat,
  resolveRoll,
  rollDie,
  setMode as setModeState,
  startGame,
  type AnimStep,
  type BannerTone,
  type GameState,
  type RollOutcome,
  type RuleMode,
} from '@/lib/snakes/rules'
import type { SoundName } from '@/lib/snakes/sound'
import { useTurnPlayer } from './useTurnPlayer'

export type ConnState = 'connecting' | 'ready' | 'reconnecting' | 'lost' | 'error'

export interface RoomBubble {
  id: number
  seatId: string
  text: string
}

export interface RoomBanner {
  id: number
  text: string
  tone: BannerTone
}

type ClientMessage =
  | { t: 'hello'; name: string; clientId: string }
  | { t: 'roll' }
  | { t: 'emote'; text: string }
  | { t: 'rematch' }
  | { t: 'rename'; name: string }

type HostMessage =
  | { t: 'welcome'; you: string; state: GameState }
  | { t: 'state'; state: GameState }
  | { t: 'presence'; connected: Record<string, boolean> }
  | {
      t: 'turn'
      roll: number
      playerId: string
      steps: AnimStep[]
      state: GameState
      headline: string
      tone: BannerTone
      bonus: boolean
    }
  | { t: 'emote'; seatId: string; text: string }
  | { t: 'rejected'; reason: string }

const HOST_CLIENT_ID = 'host'
const CLIENT_ID_KEY = 'snakes-ladders:client-id'
const HOST_RETRIES = 5
const CLIENT_ATTEMPTS = 6
const RECONNECT_ATTEMPTS = 8

function sendTo(conn: DataConnection | null, message: HostMessage | ClientMessage) {
  if (!conn?.open) return
  try {
    conn.send(message)
  } catch {
    // The channel is closing; the close handler takes care of the rest.
  }
}

function readClientId(): string {
  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_KEY)
    if (existing) return existing
    const created =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    window.sessionStorage.setItem(CLIENT_ID_KEY, created)
    return created
  } catch {
    return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  }
}

function peerErrorType(err: unknown): string {
  if (err && typeof err === 'object' && 'type' in err) {
    return String((err as { type?: unknown }).type ?? '')
  }
  return ''
}

function isEmote(text: unknown): text is string {
  return typeof text === 'string' && (EMOTES as readonly string[]).includes(text)
}

export interface OnlineRoomOptions {
  code: string
  isHost: boolean
  name: string
  play: (name: SoundName) => void
}

export function useOnlineRoom({ code, isHost, name, play }: OnlineRoomOptions) {
  const { positions, motion, dice, rolling, rollId, playOutcome, reset: resetDisplay } = useTurnPlayer({
    play,
  })

  const [connState, setConnState] = useState<ConnState>('connecting')
  const [error, setError] = useState<string | null>(null)
  const [state, setState] = useState<GameState | null>(null)
  const [you, setYou] = useState<string | null>(null)
  const [connected, setConnected] = useState<Record<string, boolean>>({})
  const [bubbles, setBubbles] = useState<RoomBubble[]>([])
  const [banner, setBanner] = useState<RoomBanner | null>(null)
  const [log, setLog] = useState<RoomBanner[]>([])
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(false)

  const stateRef = useRef<GameState | null>(null)
  const youRef = useRef<string | null>(null)
  const busyRef = useRef(false)
  const connsRef = useRef<Map<string, DataConnection>>(new Map())
  const seatClientRef = useRef<Map<string, string>>(new Map())
  const clientSeatRef = useRef<Map<string, string>>(new Map())
  const hostSeatRef = useRef<string | null>(null)
  const hostConnRef = useRef<DataConnection | null>(null)
  const peerRef = useRef<Peer | null>(null)
  const clientIdRef = useRef<string>('')
  const bannerIdRef = useRef(0)
  const bubbleIdRef = useRef(0)
  const emoteStampRef = useRef<Map<string, number>>(new Map())
  const turnChainRef = useRef<Promise<void>>(Promise.resolve())

  const nameRef = useRef(name)
  nameRef.current = name
  const playRef = useRef(play)
  playRef.current = play

  const nextBannerId = () => ++bannerIdRef.current

  const showBanner = useCallback((entry: RoomBanner) => {
    setBanner(entry)
    setLog((prev) => [entry, ...prev].slice(0, 5))
  }, [])

  const pushBubble = useCallback((seatId: string, text: string) => {
    const now = Date.now()
    const last = emoteStampRef.current.get(seatId) ?? 0
    if (now - last < 500) return
    emoteStampRef.current.set(seatId, now)
    const id = ++bubbleIdRef.current
    setBubbles((prev) => [...prev.slice(-5), { id, seatId, text }])
    playRef.current('emote')
    window.setTimeout(() => {
      setBubbles((prev) => prev.filter((b) => b.id !== id))
    }, 2400)
  }, [])

  const snapshotConnected = useCallback((cur: GameState | null): Record<string, boolean> => {
    const map: Record<string, boolean> = {}
    if (!cur) return map
    for (const seat of cur.seats) {
      map[seat.id] = seat.id === hostSeatRef.current ? true : Boolean(connsRef.current.get(seat.id)?.open)
    }
    return map
  }, [])

  const broadcastHost = useCallback((message: HostMessage, exceptSeat?: string) => {
    for (const [seatId, conn] of connsRef.current) {
      if (seatId === exceptSeat) continue
      sendTo(conn, message)
    }
  }, [])

  const broadcastPresence = useCallback(() => {
    const map = snapshotConnected(stateRef.current)
    setConnected(map)
    broadcastHost({ t: 'presence', connected: map })
  }, [broadcastHost, snapshotConnected])

  const publishState = useCallback(
    (next: GameState) => {
      stateRef.current = next
      setState(next)
      resetDisplay(next.positions)
      const map = snapshotConnected(next)
      setConnected(map)
      broadcastHost({ t: 'state', state: next })
      broadcastHost({ t: 'presence', connected: map })
    },
    [broadcastHost, resetDisplay, snapshotConnected],
  )

  const hostEmote = useCallback(
    (seatId: string, text: string) => {
      if (!isEmote(text)) return
      pushBubble(seatId, text)
      broadcastHost({ t: 'emote', seatId, text })
    },
    [broadcastHost, pushBubble],
  )

  const runTurn = useCallback(
    async (roll: number) => {
      const cur = stateRef.current
      if (!cur || cur.status !== 'playing' || busyRef.current) return
      busyRef.current = true
      setBusy(true)

      const outcome = resolveRoll(cur, roll)
      broadcastHost({
        t: 'turn',
        roll,
        playerId: outcome.playerId,
        steps: outcome.steps,
        state: outcome.state,
        headline: outcome.banner.text,
        tone: outcome.banner.tone,
        bonus: outcome.bonus,
      })

      const entry: RoomBanner = { id: nextBannerId(), ...outcome.banner }
      await playOutcome(outcome, () => showBanner(entry))

      stateRef.current = outcome.state
      setState(outcome.state)
      busyRef.current = false
      setBusy(false)
    },
    [broadcastHost, playOutcome, showBanner],
  )

  const hostRematch = useCallback(() => {
    const cur = stateRef.current
    if (!cur || cur.status !== 'finished') return
    const next = rematchState(cur)
    setBanner(null)
    setLog([])
    publishState(next)
  }, [publishState])

  const initHost = useCallback(() => {
    if (stateRef.current) return
    const lobby = addSeat(createLobby('classic'), {
      name: cleanName(nameRef.current, 'Player'),
      isBot: false,
    })
    const hostSeat = lobby.seats[0]?.id ?? 'p0'
    hostSeatRef.current = hostSeat
    youRef.current = hostSeat
    setYou(hostSeat)
    seatClientRef.current.set(hostSeat, HOST_CLIENT_ID)
    clientSeatRef.current.set(HOST_CLIENT_ID, hostSeat)
    stateRef.current = lobby
    setState(lobby)
    const map: Record<string, boolean> = { [hostSeat]: true }
    setConnected(map)
  }, [])

  const attach = useCallback(
    (conn: DataConnection) => {
      let boundSeat: string | null = null
      let boundClient: string | null = null

      const reject = (reason: string) => {
        sendTo(conn, { t: 'rejected', reason })
        window.setTimeout(() => {
          try {
            conn.close()
          } catch {
            // Already closed.
          }
        }, 500)
      }

      conn.on('data', (raw: unknown) => {
        if (!raw || typeof raw !== 'object') return
        const msg = raw as Record<string, unknown>

        if (msg.t === 'hello') {
          const clientId = typeof msg.clientId === 'string' ? msg.clientId.slice(0, 64) : ''
          const cur = stateRef.current
          if (!clientId || !cur) return

          const existing = clientSeatRef.current.get(clientId)
          if (existing && cur.seats.some((seat) => seat.id === existing)) {
            const old = connsRef.current.get(existing)
            connsRef.current.set(existing, conn)
            if (old && old !== conn) {
              try {
                old.close()
              } catch {
                // Already closed.
              }
            }
            boundSeat = existing
            boundClient = clientId
            sendTo(conn, { t: 'welcome', you: existing, state: cur })
            broadcastPresence()
            return
          }

          if (cur.status !== 'lobby') {
            reject(cur.status === 'finished' ? 'This game has already finished.' : 'This game is already in progress.')
            return
          }
          if (cur.seats.length >= MAX_SEATS) {
            reject('This room is full — four players max.')
            return
          }

          const next = addSeat(cur, { name: cleanName(msg.name, 'Player'), isBot: false })
          const added = next.seats.find((seat) => !cur.seats.some((other) => other.id === seat.id))
          if (!added) {
            reject('There was no free seat in this room.')
            return
          }
          boundSeat = added.id
          boundClient = clientId
          seatClientRef.current.set(added.id, clientId)
          clientSeatRef.current.set(clientId, added.id)
          connsRef.current.set(added.id, conn)
          sendTo(conn, { t: 'welcome', you: added.id, state: next })
          publishState(next)
          return
        }

        if (!boundSeat) return
        const seatId = boundSeat

        switch (msg.t) {
          case 'roll': {
            const cur = stateRef.current
            if (!cur || cur.status !== 'playing' || busyRef.current) break
            if (cur.seats[cur.turn]?.id !== seatId) break
            void runTurn(rollDie())
            break
          }
          case 'emote': {
            if (isEmote(msg.text)) hostEmote(seatId, msg.text)
            break
          }
          case 'rematch': {
            if (stateRef.current?.status === 'finished') hostRematch()
            break
          }
          case 'rename': {
            const cur = stateRef.current
            if (cur?.status === 'lobby' && typeof msg.name === 'string') {
              publishState(renameSeat(cur, seatId, msg.name))
            }
            break
          }
        }
      })

      conn.on('close', () => {
        const seatId = boundSeat
        if (!seatId) return
        if (connsRef.current.get(seatId) !== conn) return
        connsRef.current.delete(seatId)
        const cur = stateRef.current
        if (cur && cur.status === 'lobby') {
          if (boundClient) {
            clientSeatRef.current.delete(boundClient)
            seatClientRef.current.delete(seatId)
          }
          publishState(removeSeat(cur, seatId))
        } else {
          broadcastPresence()
        }
      })
    },
    [broadcastPresence, hostEmote, hostRematch, publishState, runTurn],
  )

  const playRemoteTurn = useCallback(
    (outcome: RollOutcome) => {
      setPending(false)
      busyRef.current = true
      setBusy(true)
      turnChainRef.current = turnChainRef.current.then(async () => {
        const entry: RoomBanner = { id: nextBannerId(), ...outcome.banner }
        await playOutcome(outcome, () => showBanner(entry))
        stateRef.current = outcome.state
        setState(outcome.state)
        busyRef.current = false
        setBusy(false)
      })
    },
    [playOutcome, showBanner],
  )

  const handleHostMessage = useCallback(
    (raw: unknown) => {
      if (!raw || typeof raw !== 'object') return
      const msg = raw as Record<string, unknown>

      switch (msg.t) {
        case 'welcome': {
          const next = msg.state as GameState | undefined
          if (!next || typeof next !== 'object' || typeof msg.you !== 'string') return
          youRef.current = msg.you
          setYou(msg.you)
          stateRef.current = next
          setState(next)
          resetDisplay(next.positions)
          setError(null)
          setConnState('ready')
          break
        }
        case 'state': {
          const next = msg.state as GameState | undefined
          if (!next || typeof next !== 'object') return
          stateRef.current = next
          setState(next)
          resetDisplay(next.positions)
          break
        }
        case 'presence': {
          if (msg.connected && typeof msg.connected === 'object') {
            setConnected(msg.connected as Record<string, boolean>)
          }
          break
        }
        case 'turn': {
          const next = msg.state as GameState | undefined
          if (!next || typeof next !== 'object' || !Array.isArray(msg.steps)) return
          const outcome: RollOutcome = {
            roll: typeof msg.roll === 'number' ? msg.roll : 0,
            playerId: typeof msg.playerId === 'string' ? msg.playerId : '',
            steps: msg.steps as AnimStep[],
            state: next,
            banner: {
              text: typeof msg.headline === 'string' ? msg.headline : '',
              tone: (typeof msg.tone === 'string' ? msg.tone : 'neutral') as BannerTone,
            },
            bonus: Boolean(msg.bonus),
          }
          playRemoteTurn(outcome)
          break
        }
        case 'emote': {
          if (typeof msg.seatId === 'string' && isEmote(msg.text)) pushBubble(msg.seatId, msg.text)
          break
        }
        case 'rejected': {
          setConnState('error')
          setError(typeof msg.reason === 'string' ? msg.reason : 'The host declined the connection.')
          break
        }
      }
    },
    [playRemoteTurn, pushBubble, resetDisplay],
  )

  const apiRef = useRef({ initHost, attach, handleHostMessage, clientId: () => clientIdRef.current })
  apiRef.current = { initHost, attach, handleHostMessage, clientId: () => clientIdRef.current }

  // PeerJS lifecycle: the host brokers the room; guests dial the host and retry on drops.
  useEffect(() => {
    let disposed = false
    let scheduled = false
    let retryTimer: number | null = null
    let attempts = 0
    let everConnected = false
    const hostId = hostPeerId(code)

    const destroyPeer = () => {
      const peer = peerRef.current
      peerRef.current = null
      if (!peer) return
      try {
        peer.destroy()
      } catch {
        // Already destroyed.
      }
    }

    const startHost = (PeerCtor: typeof Peer) => {
      const create = (attempt: number) => {
        if (disposed) return
        destroyPeer()
        const peer = new PeerCtor(hostId, { debug: 0 })
        peerRef.current = peer

        peer.on('open', () => {
          if (disposed) return
          apiRef.current.initHost()
          setError(null)
          setConnState('ready')
        })
        peer.on('connection', (conn) => {
          if (!disposed) apiRef.current.attach(conn)
        })
        peer.on('error', (err) => {
          if (disposed) return
          const type = peerErrorType(err)
          if (type === 'unavailable-id' && attempt < HOST_RETRIES) {
            // A refresh can leave the old socket closing for a moment; retry before giving up.
            window.setTimeout(() => create(attempt + 1), 400 + attempt * 350)
            return
          }
          if (type === 'unavailable-id') {
            setConnState('error')
            setError('That room code is already in use. Join the room instead, or go back and create a new one.')
            return
          }
          if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
            setConnState('error')
            setError('Could not reach the multiplayer service. Check your connection and try again.')
            return
          }
          if (type !== 'peer-unavailable') {
            setConnState('error')
            setError('The room could not be created. Please try again.')
          }
        })
        peer.on('disconnected', () => {
          if (disposed || peer.destroyed) return
          try {
            peer.reconnect()
          } catch {
            // Peer was closed in the meantime.
          }
        })
      }
      create(0)
    }

    const startClient = (PeerCtor: typeof Peer) => {
      const schedule = () => {
        if (disposed || scheduled) return
        scheduled = true
        const limit = everConnected ? RECONNECT_ATTEMPTS : CLIENT_ATTEMPTS
        retryTimer = window.setTimeout(() => {
          scheduled = false
          attempts += 1
          if (attempts > limit) {
            setConnState(everConnected ? 'lost' : 'error')
            setError(
              everConnected
                ? 'Lost the connection to the room. The host may have closed it.'
                : `We could not find a room with code ${code}. Check the code and try again.`,
            )
            return
          }
          dial()
        }, everConnected ? 1200 : 650)
      }

      const dial = () => {
        if (disposed) return
        destroyPeer()
        const peer = new PeerCtor({ debug: 0 })
        peerRef.current = peer
        let conn: DataConnection | null = null

        peer.on('open', () => {
          if (disposed) return
          conn = peer.connect(hostId, { reliable: true })
          hostConnRef.current = conn
          conn.on('open', () => {
            if (disposed) return
            everConnected = true
            attempts = 0
            sendTo(conn, {
              t: 'hello',
              name: cleanName(nameRef.current, 'Player'),
              clientId: apiRef.current.clientId(),
            })
          })
          conn.on('data', (data) => {
            if (!disposed) apiRef.current.handleHostMessage(data)
          })
          conn.on('close', () => {
            if (disposed || hostConnRef.current !== conn) return
            setConnState(everConnected ? 'reconnecting' : 'connecting')
            schedule()
          })
          conn.on('error', () => {
            // The close event follows and handles the retry.
          })
        })

        peer.on('error', (err) => {
          if (disposed) return
          const type = peerErrorType(err)
          if (type === 'peer-unavailable') {
            setConnState(everConnected ? 'reconnecting' : 'connecting')
            schedule()
          } else if (
            type === 'network' ||
            type === 'server-error' ||
            type === 'socket-error' ||
            type === 'socket-closed'
          ) {
            schedule()
          } else if (type !== 'disconnected') {
            setConnState('error')
            setError('Could not join the room. Please try again.')
          }
        })
      }

      dial()
    }

    if (!clientIdRef.current) clientIdRef.current = readClientId()
    setConnState('connecting')

    import('peerjs')
      .then((mod) => {
        if (disposed) return
        const PeerCtor = mod.default
        if (isHost) startHost(PeerCtor)
        else startClient(PeerCtor)
      })
      .catch(() => {
        if (disposed) return
        setConnState('error')
        setError('Multiplayer could not start in this browser.')
      })

    return () => {
      disposed = true
      if (retryTimer) window.clearTimeout(retryTimer)
      hostConnRef.current = null
      connsRef.current.clear()
      destroyPeer()
    }
  }, [code, isHost])

  // Host only: bots and disconnected seats get played automatically so the game keeps moving.
  useEffect(() => {
    if (!isHost || !state || state.status !== 'playing' || busy) return
    const seat = state.seats[state.turn]
    if (!seat) return
    const away = connected[seat.id] === false
    if (!seat.isBot && !away) return
    const timer = window.setTimeout(() => {
      void runTurn(rollDie())
    }, 900)
    return () => window.clearTimeout(timer)
  }, [isHost, state, busy, connected, runTurn])

  const start = useCallback(() => {
    const cur = stateRef.current
    if (!cur || !isHost || cur.status !== 'lobby') return
    const next = startGame(cur)
    if (next === cur) return
    setBanner(null)
    setLog([])
    playRef.current('click')
    publishState(next)
  }, [isHost, publishState])

  const changeMode = useCallback(
    (mode: RuleMode) => {
      const cur = stateRef.current
      if (!cur || !isHost || cur.status !== 'lobby') return
      publishState(setModeState(cur, mode))
    },
    [isHost, publishState],
  )

  const rename = useCallback(
    (rawName: string) => {
      const cur = stateRef.current
      const seatId = youRef.current
      if (!cur || !seatId) return
      if (isHost) {
        if (cur.status === 'lobby') publishState(renameSeat(cur, seatId, rawName))
      } else {
        sendTo(hostConnRef.current, { t: 'rename', name: rawName.slice(0, 16) })
      }
    },
    [isHost, publishState],
  )

  const sendEmote = useCallback(
    (text: string) => {
      if (!isEmote(text)) return
      const seatId = youRef.current
      if (!seatId || !stateRef.current) return
      if (isHost) hostEmote(seatId, text)
      else sendTo(hostConnRef.current, { t: 'emote', text })
    },
    [hostEmote, isHost],
  )

  const rematch = useCallback(() => {
    const cur = stateRef.current
    if (!cur || cur.status !== 'finished') return
    if (isHost) hostRematch()
    else sendTo(hostConnRef.current, { t: 'rematch' })
  }, [hostRematch, isHost])

  const roll = useCallback(() => {
    const cur = stateRef.current
    if (!cur || cur.status !== 'playing' || busyRef.current) return
    const seat = cur.seats[cur.turn]
    if (!seat || seat.id !== youRef.current || seat.isBot) return
    if (isHost) {
      void runTurn(rollDie())
    } else {
      setPending(true)
      sendTo(hostConnRef.current, { t: 'roll' })
      window.setTimeout(() => setPending(false), 5000)
    }
  }, [isHost, runTurn])

  const turnSeat = state ? currentSeat(state) : null
  const canRoll = Boolean(
    state &&
      state.status === 'playing' &&
      !busy &&
      !pending &&
      turnSeat &&
      you &&
      turnSeat.id === you &&
      !turnSeat.isBot &&
      connected[turnSeat.id] !== false,
  )

  return {
    connState,
    error,
    state,
    you,
    connected,
    bubbles,
    banner,
    log,
    dice,
    rolling,
    rollId,
    positions,
    motion,
    busy,
    pending,
    isHost,
    canRoll,
    roll,
    start,
    setMode: changeMode,
    rename,
    rematch,
    sendEmote,
  }
}

export type OnlineRoom = ReturnType<typeof useOnlineRoom>
