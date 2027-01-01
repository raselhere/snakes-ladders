'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  WifiOff,
} from 'lucide-react'

import { useOnlineRoom } from '@/hooks/useOnlineRoom'
import { useSettings } from '@/hooks/useSettings'
import { useSound } from '@/hooks/useSound'
import { inviteLink } from '@/lib/snakes/room'
import { MAX_SEATS } from '@/lib/snakes/rules'
import { playerColor } from '@/lib/snakes/themes'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { AppShell } from './AppShell'
import { GameScreen } from './GameScreen'
import { RulePicker } from './Lobby'

function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

const SLOTS = Array.from({ length: MAX_SEATS }, (_, index) => index)

export default function RoomView({ code, isHost }: { code: string; isHost: boolean }) {
  const router = useRouter()
  const { settings, update, toggleMuted } = useSettings()
  const play = useSound(settings.muted)
  const room = useOnlineRoom({ code, isHost, name: settings.name, play })

  const [copied, setCopied] = useState(false)
  const [url, setUrl] = useState(`/room/${code}`)
  const linkRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setUrl(inviteLink(code))
  }, [code])

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      linkRef.current?.focus()
      linkRef.current?.select()
    }
  }, [url])

  const shell = (content: ReactNode) => (
    <AppShell
      theme={settings.theme}
      onTheme={(theme) => update({ theme })}
      muted={settings.muted}
      onToggleMute={toggleMuted}
    >
      {content}
    </AppShell>
  )

  const messageCard = (title: string, body: string, actions: ReactNode) => shell(
    <div className="mx-auto w-full max-w-md px-4 pb-16 pt-10">
      <div className="panel rounded-3xl p-6 text-center">
        <h1 className="font-display text-2xl font-bold text-balance">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground text-pretty">{body}</p>
        <div className="mt-5 flex flex-col gap-2">{actions}</div>
      </div>
    </div>,
  )

  if (room.connState === 'error') {
    const codeTaken = isHost && Boolean(room.error?.includes('already in use'))
    return messageCard(
      `Couldn’t open room ${code}`,
      room.error ?? 'Something went wrong while connecting.',
      <>
        {codeTaken ? (
          <Button
            type="button"
            onClick={() => router.push(`/room/${code}`)}
            className="h-11 w-full rounded-2xl text-sm font-semibold"
          >
            Join room {code} instead
          </Button>
        ) : null}
        <Button
          type="button"
          variant={codeTaken ? 'outline' : 'default'}
          onClick={() => router.push('/')}
          className="h-11 w-full rounded-2xl text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Button>
      </>,
    )
  }

  if (room.connState === 'lost') {
    return messageCard(
      'Connection lost',
      room.error ?? 'The room is no longer reachable.',
      <Button
        type="button"
        onClick={() => router.push('/')}
        className="h-11 w-full rounded-2xl text-sm font-semibold"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to home
      </Button>,
    )
  }

  const state = room.state

  if (!state) {
    return shell(
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold">Opening room {code}</h1>
        <p className="text-sm text-muted-foreground">
          {isHost ? 'Setting up your room…' : 'Connecting you to the host…'}
        </p>
      </div>,
    )
  }

  if (state.status === 'lobby') {
    return shell(
      <div className="mx-auto w-full max-w-2xl px-4 pb-16 sm:px-6">
        <div className="panel overflow-hidden rounded-3xl">
          <div className="border-b border-border/70 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Room code
              </p>
              <span className="rounded-full bg-primary/12 px-2.5 py-1 text-[11px] font-semibold text-primary">
                {state.seats.length} / {MAX_SEATS} players
              </span>
            </div>
            <p className="mt-2 font-mono text-3xl font-bold tracking-[0.3em] text-foreground sm:text-4xl">
              {code}
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="invite-link" className="sr-only">
                Invite link
              </label>
              <input
                id="invite-link"
                ref={linkRef}
                readOnly
                value={url}
                onFocus={(event) => event.currentTarget.select()}
                className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-secondary/60 px-3 font-mono text-xs text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              />
              <Button
                type="button"
                onClick={copyLink}
                className="h-10 shrink-0 rounded-xl px-4 text-sm font-semibold"
              >
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? 'Copied' : 'Copy invite link'}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Send the link or the code — players join straight from their browser.
            </p>
          </div>

          <ul className="grid gap-2 p-5 sm:grid-cols-2 sm:p-6">
            {SLOTS.map((slot) => {
              const seat = state.seats.find((s) => s.seat === slot)
              if (!seat) {
                return (
                  <li
                    key={slot}
                    className="flex h-[4.25rem] items-center gap-3 rounded-2xl border border-dashed border-border px-3 text-sm text-muted-foreground"
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-full border border-dashed border-border">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    </span>
                    Waiting for a player…
                  </li>
                )
              }
              const isMe = seat.id === room.you
              const away = room.connected[seat.id] === false
              return (
                <li
                  key={seat.id}
                  className="flex h-[4.25rem] items-center gap-3 rounded-2xl bg-card/70 px-3 ring-1 ring-border"
                >
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
                    style={{ background: playerColor(seat.color) }}
                    aria-hidden="true"
                  >
                    {initialOf(seat.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    {isMe ? (
                      <>
                        <label htmlFor="room-name" className="sr-only">
                          Your name
                        </label>
                        <input
                          id="room-name"
                          key={seat.name}
                          defaultValue={seat.name}
                          maxLength={16}
                          onBlur={(event) => {
                            const next = event.target.value.trim()
                            if (next && next !== seat.name) room.rename(next)
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') event.currentTarget.blur()
                          }}
                          className="-mx-1 h-8 w-[calc(100%+0.5rem)] rounded-lg border border-transparent bg-transparent px-1 text-sm font-semibold text-foreground outline-none hover:border-input focus:border-ring focus:bg-card"
                        />
                      </>
                    ) : (
                      <p className="truncate text-sm font-semibold">{seat.name}</p>
                    )}
                    <div className="mt-0.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {slot === 0 ? (
                        <span className="inline-flex items-center gap-1 text-primary">
                          <Crown className="h-3 w-3" aria-hidden="true" />
                          Host
                        </span>
                      ) : null}
                      {isMe ? <span>You</span> : null}
                      {away ? (
                        <span className="inline-flex items-center gap-1">
                          <WifiOff className="h-3 w-3" aria-hidden="true" />
                          Away
                        </span>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="border-t border-border/70 p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              House rules
            </p>
            <div className="mt-2">
              <RulePicker
                value={state.mode}
                onChange={room.setMode}
                disabled={!room.isHost}
              />
            </div>

            {room.isHost ? (
              <>
                <Button
                  type="button"
                  onClick={room.start}
                  disabled={state.seats.length < 2}
                  className="mt-4 h-12 w-full rounded-2xl text-base font-semibold shadow-sm"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Start game
                </Button>
                {state.seats.length < 2 ? (
                  <p className="mt-2 text-center text-xs text-muted-foreground">
                    Share the code — you need at least two players to start.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Waiting for the host to start the game…
              </p>
            )}

            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => router.push('/')}
                className="rounded-xl px-3 text-xs font-semibold text-muted-foreground"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Leave room
              </Button>
            </div>
          </div>
        </div>
      </div>,
    )
  }

  return shell(
    <>
      {room.connState === 'reconnecting' ? (
        <div className="mx-auto mb-2 flex w-fit items-center gap-2 rounded-full panel px-3 py-1 text-xs font-semibold">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          Reconnecting…
        </div>
      ) : null}
      <GameScreen
        state={state}
        positions={room.positions}
        motion={room.motion}
        dice={room.dice}
        rolling={room.rolling}
        rollId={room.rollId}
        busy={room.busy}
        pending={room.pending}
        banner={room.banner}
        log={room.log}
        bubbles={room.bubbles}
        canRoll={room.canRoll}
        onRoll={room.roll}
        onEmote={room.sendEmote}
        onPlayAgain={room.rematch}
        playAgainLabel="Rematch"
        youId={room.you}
        connected={room.connected}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <p className={cn('text-xs text-muted-foreground')}>
              Room <span className="font-mono font-semibold tracking-widest text-foreground">{code}</span>
              {state.mode === 'speed' ? ' · Speed Mode' : ' · Classic'}
            </p>
            <div className="flex items-center gap-2">
              {state.status === 'finished' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={room.rematch}
                  className="h-9 rounded-xl px-3 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Rematch
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push('/')}
                className="h-9 rounded-xl px-3 text-xs font-semibold"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Leave room
              </Button>
            </div>
          </div>
        }
      />
    </>,
  )
}
