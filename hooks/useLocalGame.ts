'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import {
  createGame,
  currentSeat,
  rematch as rematchState,
  resolveRoll,
  rollDie,
  type GameState,
  type RuleMode,
  type SeatInput,
} from '@/lib/snakes/rules'
import { EMOTES } from '@/lib/snakes/room'
import type { SoundName } from '@/lib/snakes/sound'
import { useTurnPlayer } from './useTurnPlayer'

export interface LocalGameSetup {
  mode: RuleMode
  seats: SeatInput[]
}

export interface BannerEntry {
  id: number
  text: string
  tone: 'neutral' | 'good' | 'bad' | 'bump' | 'win'
}

const BOT_DELAY_MS = 820

export function useLocalGame(setup: LocalGameSetup, play: (name: SoundName) => void) {
  const { positions, motion, dice, rolling, rollId, playOutcome, reset } = useTurnPlayer({ play })

  const [state, setState] = useState<GameState>(() => createGame(setup.mode, setup.seats))
  const [banner, setBanner] = useState<BannerEntry | null>(null)
  const [log, setLog] = useState<BannerEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [bubbles, setBubbles] = useState<Array<{ id: number; seatId: string; text: string }>>([])

  const stateRef = useRef(state)
  const busyRef = useRef(false)
  const bannerIdRef = useRef(0)
  const bubbleIdRef = useRef(0)

  useEffect(() => {
    reset(stateRef.current.positions)
  }, [reset])

  const runTurn = useCallback(
    async (roll: number) => {
      const cur = stateRef.current
      if (cur.status !== 'playing' || busyRef.current) return
      busyRef.current = true
      setBusy(true)

      const outcome = resolveRoll(cur, roll)
      const entry: BannerEntry = { id: ++bannerIdRef.current, ...outcome.banner }

      await playOutcome(outcome, () => {
        setBanner(entry)
        setLog((prev) => [entry, ...prev].slice(0, 5))
      })

      stateRef.current = outcome.state
      setState(outcome.state)
      busyRef.current = false
      setBusy(false)
    },
    [playOutcome],
  )

  // Bots roll for themselves once the board settles on their turn.
  useEffect(() => {
    if (state.status !== 'playing' || busy) return
    const seat = currentSeat(state)
    if (!seat?.isBot) return
    const timer = window.setTimeout(() => {
      void runTurn(rollDie())
    }, BOT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [state, busy, runTurn])

  const roll = useCallback(() => {
    const cur = stateRef.current
    if (busyRef.current || cur.status !== 'playing') return
    const seat = currentSeat(cur)
    if (!seat || seat.isBot) return
    void runTurn(rollDie())
  }, [runTurn])

  const playAgain = useCallback(() => {
    const next = rematchState(stateRef.current)
    reset(next.positions)
    stateRef.current = next
    setState(next)
    busyRef.current = false
    setBusy(false)
    setBanner(null)
    setLog([])
    play('click')
  }, [reset, play])

  const sendEmote = useCallback(
    (text: string) => {
      const cur = stateRef.current
      const seat = currentSeat(cur)
      if (!seat || cur.status !== 'playing') return
      if (!(EMOTES as readonly string[]).includes(text)) return
      const id = ++bubbleIdRef.current
      setBubbles((prev) => [...prev.slice(-5), { id, seatId: seat.id, text }])
      play('emote')
      window.setTimeout(() => {
        setBubbles((prev) => prev.filter((b) => b.id !== id))
      }, 2400)
    },
    [play],
  )

  const turnSeat = currentSeat(state)
  const canRoll = state.status === 'playing' && !busy && Boolean(turnSeat && !turnSeat.isBot)

  return {
    state,
    positions,
    motion,
    dice,
    rolling,
    rollId,
    busy,
    banner,
    log,
    bubbles,
    canRoll,
    roll,
    playAgain,
    sendEmote,
  }
}

export type LocalGame = ReturnType<typeof useLocalGame>
