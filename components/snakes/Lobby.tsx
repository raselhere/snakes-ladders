'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Bot, Gamepad2, Link2, Play, User, Users } from 'lucide-react'

import type { LocalGameSetup } from '@/hooks/useLocalGame'
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
} from '@/lib/snakes/room'
import { RULES, type RuleMode } from '@/lib/snakes/rules'
import type { SoundName } from '@/lib/snakes/sound'
import { playerColor } from '@/lib/snakes/themes'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function RulePicker({
  value,
  onChange,
  disabled = false,
}: {
  value: RuleMode
  onChange: (mode: RuleMode) => void
  disabled?: boolean
}) {
  return (
    <div role="radiogroup" aria-label="House rules" className="grid gap-2 sm:grid-cols-2">
      {RULES.map((rule) => {
        const active = rule.id === value
        return (
          <button
            key={rule.id}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(rule.id)}
            className={cn(
              'flex flex-col items-start gap-0.5 rounded-2xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
              active ? 'border-primary bg-primary/10' : 'border-border bg-card/50 hover:bg-accent',
            )}
          >
            <span className="text-sm font-semibold">{rule.name}</span>
            <span className="text-[11px] leading-snug text-muted-foreground">{rule.tagline}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Accepts either a bare code or a pasted invite link. */
function parseRoomInput(raw: string): string {
  const fromLink = raw.match(/room\/([a-zA-Z0-9]{1,6})/)
  if (fromLink) return fromLink[1].toUpperCase()
  return normalizeRoomCode(raw)
}

const EMPTY_SEATS: Array<{ name: string; isBot: boolean }> = [
  { name: '', isBot: false },
  { name: 'Mia', isBot: false },
  { name: 'Theo', isBot: true },
  { name: 'Zoe', isBot: true },
]

interface LobbyProps {
  name: string
  onName: (name: string) => void
  onStartLocal: (setup: LocalGameSetup) => void
  play: (name: SoundName) => void
}

export function Lobby({ name, onName, onStartLocal, play }: LobbyProps) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [creating, setCreating] = useState(false)

  const [seatCount, setSeatCount] = useState(2)
  const [seats, setSeats] = useState(EMPTY_SEATS)
  const [mode, setMode] = useState<RuleMode>('classic')

  const updateSeat = (index: number, patch: Partial<{ name: string; isBot: boolean }>) => {
    setSeats((prev) => prev.map((seat, i) => (i === index ? { ...seat, ...patch } : seat)))
  }

  const createRoom = () => {
    if (creating) return
    setCreating(true)
    play('click')
    const roomCode = generateRoomCode()
    router.push(`/room/${roomCode}?host=1`)
  }

  const joinRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isValidRoomCode(code)) return
    play('click')
    router.push(`/room/${code}`)
  }

  const startLocal = () => {
    play('click')
    const chosen = seats.slice(0, seatCount).map((seat, index) => ({
      name:
        seat.name.trim() ||
        (index === 0 ? name.trim() || 'You' : EMPTY_SEATS[index]?.name || `Player ${index + 1}`),
      isBot: seat.isBot,
    }))
    onStartLocal({ mode, seats: chosen })
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-14 sm:px-6">
      <section className="rise-in max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
          Roll · Climb · Dodge
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-5xl">
          Climb to 100. Mind the snakes.
        </h1>
        <p className="mt-4 max-w-xl text-base text-muted-foreground text-pretty">
          The classic board, polished for a quick game. Open a private room for friends, or pass
          this device around the table.
        </p>
      </section>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="panel flex flex-col rounded-3xl p-5 sm:p-6" aria-labelledby="online-heading">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/12 text-primary">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id="online-heading" className="font-display text-xl font-semibold">
              Play in a private room
            </h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Share a 6-character code. Up to four players, no sign-up.
          </p>

          <label
            htmlFor="online-name"
            className="mt-5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
          >
            Your name
          </label>
          <input
            id="online-name"
            value={name}
            onChange={(event) => onName(event.target.value)}
            maxLength={16}
            placeholder="e.g. Sam"
            autoComplete="nickname"
            className="mt-1.5 h-11 w-full rounded-2xl border border-input bg-card/70 px-3.5 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          />

          <Button
            type="button"
            onClick={createRoom}
            disabled={creating}
            className="mt-3 h-11 w-full rounded-2xl text-sm font-semibold"
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            {creating ? 'Opening your room…' : 'Create a room'}
          </Button>

          <div className="my-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
            or join with a code
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
          </div>

          <form onSubmit={joinRoom} className="flex items-stretch gap-2">
            <label htmlFor="room-code" className="sr-only">
              Room code
            </label>
            <input
              id="room-code"
              value={code}
              onChange={(event) => setCode(parseRoomInput(event.target.value))}
              placeholder="ABC123"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="h-11 min-w-0 flex-1 rounded-2xl border border-input bg-card/70 px-3.5 text-center font-mono text-base font-semibold uppercase tracking-[0.32em] text-foreground outline-none placeholder:text-muted-foreground/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!isValidRoomCode(code)}
              className="h-11 rounded-2xl px-4 text-sm font-semibold"
            >
              Join
            </Button>
          </form>

          <div className="mt-auto pt-6">
            <ul className="flex flex-col gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
              <li>Create a room and share the six-character code or the invite link.</li>
              <li>Friends join straight from their browser — up to four seats.</li>
              <li>If someone drops out mid-game, a bot keeps their seat moving until they return.</li>
            </ul>
          </div>
        </section>

        <section className="panel flex flex-col rounded-3xl p-5 sm:p-6" aria-labelledby="local-heading">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/12 text-primary">
              <Gamepad2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id="local-heading" className="font-display text-xl font-semibold">
              Pass &amp; play
            </h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            One device, two to four players — humans and bots welcome.
          </p>

          <div className="mt-5 flex items-center justify-between gap-3">
            <span
              id="seat-count-label"
              className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
            >
              Players
            </span>
            <div
              className="flex gap-1 rounded-2xl border border-border bg-card/60 p-1"
              role="group"
              aria-labelledby="seat-count-label"
            >
              {[2, 3, 4].map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={seatCount === count}
                  onClick={() => setSeatCount(count)}
                  className={cn(
                    'h-8 w-10 rounded-xl text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    seatCount === count
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <ul className="mt-3 flex flex-col gap-2">
            {seats.slice(0, seatCount).map((seat, index) => (
              <li key={index} className="flex items-center gap-2">
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
                  style={{ background: playerColor(index) }}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <label htmlFor={`local-name-${index}`} className="sr-only">
                  Player {index + 1} name
                </label>
                <input
                  id={`local-name-${index}`}
                  value={seat.name}
                  onChange={(event) => updateSeat(index, { name: event.target.value })}
                  maxLength={16}
                  placeholder={index === 0 ? name.trim() || 'You' : `Player ${index + 1}`}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                />
                <div
                  className="flex shrink-0 gap-0.5 rounded-xl border border-border bg-card/60 p-1"
                  role="group"
                  aria-label={`Player ${index + 1} control`}
                >
                  <button
                    type="button"
                    aria-pressed={!seat.isBot}
                    onClick={() => updateSeat(index, { isBot: false })}
                    className={cn(
                      'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      !seat.isBot
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    <User className="h-3 w-3" aria-hidden="true" />
                    Human
                  </button>
                  <button
                    type="button"
                    aria-pressed={seat.isBot}
                    onClick={() => updateSeat(index, { isBot: true })}
                    className={cn(
                      'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      seat.isBot
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    <Bot className="h-3 w-3" aria-hidden="true" />
                    Bot
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            House rules
          </p>
          <div className="mt-2">
            <RulePicker value={mode} onChange={setMode} />
          </div>

          <Button
            type="button"
            onClick={startLocal}
            className="mt-4 h-12 w-full rounded-2xl text-base font-semibold shadow-sm"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Start game
          </Button>
        </section>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-2" aria-label="Rule details">
        {RULES.map((rule) => (
          <div key={rule.id} className="rounded-3xl border border-border/70 bg-card/40 p-4 sm:p-5">
            <h3 className="font-display text-base font-semibold">
              {rule.name}{' '}
              <span className="font-sans text-sm font-normal text-muted-foreground">
                · {rule.tagline}
              </span>
            </h3>
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {rule.points.map((point) => (
                <li key={point} className="flex gap-2 text-sm text-muted-foreground">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span className="text-pretty">{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        No accounts, no downloads — your name, theme and sound choice stay on this device.
      </p>
    </div>
  )
}
