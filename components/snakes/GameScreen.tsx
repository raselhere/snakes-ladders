'use client'

import { useEffect, useMemo, type CSSProperties, type ReactNode } from 'react'
import { Bot, Crown, WifiOff } from 'lucide-react'

import { seatById, type BannerTone, type GameState, type Motion, type Seat } from '@/lib/snakes/rules'
import { playerColor } from '@/lib/snakes/themes'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

import { Board, type BoardBubble } from './Board'
import { Dice } from './Dice'
import { EmoteBar } from './EmoteBar'

export interface GameScreenProps {
  state: GameState
  positions: Record<string, number>
  motion: Record<string, Motion>
  dice: number | null
  rolling: boolean
  rollId: number
  busy: boolean
  pending?: boolean
  banner: { id: number; text: string; tone: BannerTone } | null
  log: Array<{ id: number; text: string; tone: BannerTone }>
  canRoll: boolean
  onRoll: () => void
  onEmote: (text: string) => void
  onPlayAgain: () => void
  playAgainLabel?: string
  playAgainDisabled?: boolean
  youId?: string | null
  connected?: Record<string, boolean>
  bubbles?: BoardBubble[]
  footer?: ReactNode
}

const TONE_DOT: Record<BannerTone, string> = {
  neutral: 'bg-muted-foreground',
  good: 'bg-primary',
  bad: 'bg-destructive',
  bump: 'bg-destructive',
  win: 'bg-primary',
}

function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

const CONFETTI_COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)']

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, index) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.6,
        duration: 2.2 + Math.random() * 1.6,
        drift: (Math.random() * 2 - 1) * 80,
        spin: (index % 2 === 0 ? 1 : -1) * (360 + Math.random() * 540),
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        dot: index % 3 === 0,
        width: 5 + Math.round(Math.random() * 5),
        height: 9 + Math.round(Math.random() * 5),
      })),
    [],
  )

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className="confetti-piece"
          style={
            {
              left: `${piece.left}%`,
              width: piece.dot ? piece.width * 0.8 : piece.width,
              height: piece.dot ? piece.width * 0.8 : piece.height,
              borderRadius: piece.dot ? '999px' : '2px',
              background: piece.color,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              '--drift': `${piece.drift}px`,
              '--spin': `${piece.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

function SeatDot({ seat, className }: { seat: Seat; className?: string }) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-full font-bold text-white', className)}
      style={{ background: playerColor(seat.color) }}
      aria-hidden="true"
    >
      {initialOf(seat.name)}
    </span>
  )
}

export function GameScreen({
  state,
  positions,
  motion,
  dice,
  rolling,
  rollId,
  busy,
  pending = false,
  banner,
  log,
  canRoll,
  onRoll,
  onEmote,
  onPlayAgain,
  playAgainLabel = 'Play again',
  playAgainDisabled = false,
  youId = null,
  connected,
  bubbles = [],
  footer,
}: GameScreenProps) {
  const finished = state.status === 'finished'
  const turnSeat = state.seats[state.turn] ?? null
  const winner = seatById(state, state.winnerId)
  const isMyTurn = youId ? turnSeat?.id === youId : Boolean(turnSeat && !turnSeat.isBot)
  const away = turnSeat ? connected?.[turnSeat.id] === false : false
  const turnPosition = turnSeat ? Math.max(0, positions[turnSeat.id] ?? state.positions[turnSeat.id] ?? 0) : 0

  const shownBanner: { text: string; tone: BannerTone } = banner ?? {
    text: 'Roll the dice to start the game.',
    tone: 'neutral',
  }

  const turnEyebrow = finished
    ? 'Game over'
    : isMyTurn
      ? 'Your turn'
      : turnSeat?.isBot
        ? 'Bot turn'
        : away
          ? 'Auto-play'
          : 'Now playing'

  const rollLabel = finished
    ? 'Game over'
    : rolling || busy || pending
      ? 'Rolling…'
      : canRoll
        ? 'Roll the dice'
        : turnSeat && (turnSeat.isBot || away)
          ? `Rolling for ${turnSeat.name}…`
          : `Waiting for ${turnSeat?.name ?? 'the next player'}…`

  // Space / Enter rolls when focus is not on another control, IME-safe.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key !== ' ' && event.key !== 'Enter') return
      const target = event.target as HTMLElement | null
      if (
        target?.closest(
          'button, a, input, textarea, select, [role="button"], [role="radio"], [contenteditable="true"]',
        )
      ) {
        return
      }
      if (!canRoll) return
      event.preventDefault()
      onRoll()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [canRoll, onRoll])

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-12 sm:px-6">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_19.5rem] md:items-start lg:grid-cols-[minmax(0,1fr)_21rem] xl:gap-7">
        <section
          className="mx-auto flex w-full max-w-[34rem] flex-col gap-3 md:mx-0 md:max-w-[min(100%,calc(100svh-10.5rem))] md:justify-self-center"
          aria-label="Game board"
        >
          <div className="flex min-h-11 items-center justify-center">
            <div
              key={banner?.id ?? 'intro'}
              role="status"
              aria-live="polite"
              className="banner-in panel inline-flex max-w-full items-center gap-2.5 rounded-full px-4 py-2 text-center text-sm font-medium"
            >
              <span
                className={cn('h-2 w-2 shrink-0 rounded-full', TONE_DOT[shownBanner.tone])}
                aria-hidden="true"
              />
              <span className="text-pretty">{shownBanner.text}</span>
            </div>
          </div>

          <Board
            state={state}
            positions={positions}
            motion={motion}
            bubbles={bubbles}
            activeSeatId={state.status === 'playing' ? turnSeat?.id : null}
          >
            {finished && winner ? (
              <div className="absolute inset-0 z-40 grid place-items-center bg-background/70 p-3 backdrop-blur-[3px]">
                <Confetti />
                <div className="rise-in relative w-full max-w-[17rem] rounded-3xl border border-border bg-card p-5 text-center shadow-2xl">
                  <div className="relative mx-auto w-14">
                    <SeatDot seat={winner} className="h-14 w-14 text-xl shadow-lg" />
                    <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                      <Crown className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Winner
                  </p>
                  <h2 className="font-display text-2xl font-bold leading-tight text-balance">
                    {winner.name} wins!
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Climbed to 100 in {state.turnCount} {state.turnCount === 1 ? 'roll' : 'rolls'}
                  </p>
                  <Button
                    type="button"
                    autoFocus
                    onClick={onPlayAgain}
                    disabled={playAgainDisabled}
                    className="mt-4 h-11 w-full rounded-2xl text-sm font-semibold"
                  >
                    {playAgainLabel}
                  </Button>
                </div>
              </div>
            ) : null}
          </Board>

          <ul className="sr-only">
            {state.seats.map((seat) => (
              <li key={seat.id}>{`${seat.name} is on square ${Math.max(0, positions[seat.id] ?? 0)} of 100`}</li>
            ))}
          </ul>
        </section>

        <div className="mx-auto flex w-full max-w-[34rem] flex-col gap-4 md:mx-0 md:max-w-none">
          <section className="panel rounded-3xl p-4 sm:p-5" aria-label="Turn and dice">
            <div className="flex items-center gap-3.5">
              <Dice value={dice} rolling={rolling} rollId={rollId} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {turnEyebrow}
                </p>
                <p className="flex items-center gap-2 font-display text-xl font-semibold leading-tight">
                  {turnSeat ? (
                    <span
                      className="h-3 w-3 shrink-0 rounded-full ring-2 ring-card"
                      style={{ background: playerColor(turnSeat.color) }}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="truncate">{turnSeat?.name ?? '—'}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {finished ? 'Game finished' : `On square ${turnPosition} of 100`}
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="lg"
              onClick={onRoll}
              disabled={!canRoll}
              className="mt-4 h-12 w-full rounded-2xl text-base font-semibold shadow-sm"
            >
              {rollLabel}
            </Button>

            {canRoll ? (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Press{' '}
                <kbd className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[10px] font-bold text-secondary-foreground">
                  Space
                </kbd>{' '}
                or{' '}
                <kbd className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[10px] font-bold text-secondary-foreground">
                  Enter
                </kbd>{' '}
                to roll
              </p>
            ) : null}
          </section>

          <section className="panel rounded-3xl p-4 sm:p-5" aria-label="Players">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Players
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {state.seats.map((seat) => {
                const position = Math.max(0, positions[seat.id] ?? state.positions[seat.id] ?? 0)
                const active = state.status === 'playing' && turnSeat?.id === seat.id
                const hasConnection = Boolean(connected && seat.id in connected)
                const isAway = hasConnection && connected?.[seat.id] === false
                return (
                  <li
                    key={seat.id}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors',
                      active && 'bg-accent ring-1 ring-ring/40',
                    )}
                  >
                    <SeatDot seat={seat} className="h-7 w-7 text-xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">{seat.name}</span>
                        {youId && seat.id === youId ? (
                          <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                            You
                          </span>
                        ) : null}
                        {seat.isBot ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            <Bot className="h-3 w-3" aria-hidden="true" />
                            Bot
                          </span>
                        ) : null}
                        {isAway ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            <WifiOff className="h-3 w-3" aria-hidden="true" />
                            Auto-play
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{ width: `${position}%`, background: playerColor(seat.color) }}
                          />
                        </div>
                        <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">
                          {position}
                        </span>
                      </div>
                    </div>
                    {active ? (
                      <span
                        className="h-2 w-2 shrink-0 animate-pulse rounded-full"
                        style={{ background: playerColor(seat.color) }}
                        aria-hidden="true"
                      />
                    ) : null}
                  </li>
                )
              })}
            </ul>

            <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Quick reactions
              </span>
              <EmoteBar onEmote={onEmote} disabled={finished} />
            </div>
          </section>

          {log.length > 0 ? (
            <section className="panel rounded-3xl p-4 sm:p-5" aria-label="Game activity">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Activity
              </h2>
              <ol className="mt-3 flex flex-col gap-2">
                {log.map((entry, index) => (
                  <li
                    key={entry.id}
                    className={cn(
                      'flex items-start gap-2 text-sm',
                      index === 0 ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    <span
                      className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', TONE_DOT[entry.tone])}
                      aria-hidden="true"
                    />
                    <span className="text-pretty">{entry.text}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {footer}
        </div>
      </div>
    </div>
  )
}
