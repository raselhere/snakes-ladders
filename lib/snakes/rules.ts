import { getBoardMap, type RuleMode } from './boards'

export type { RuleMode }

export type StepType = 'hop' | 'ladder' | 'snake' | 'bounce' | 'bump'
export type BannerTone = 'neutral' | 'good' | 'bad' | 'bump' | 'win'
export type GameStatus = 'lobby' | 'playing' | 'finished'

export interface Seat {
  id: string
  name: string
  /** Stable seat number 0-3. */
  seat: number
  /** Token color index 0-3. */
  color: number
  isBot: boolean
}

export interface GameState {
  mode: RuleMode
  seats: Seat[]
  positions: Record<string, number>
  turn: number
  dice: number | null
  status: GameStatus
  winnerId: string | null
  turnCount: number
}

export interface AnimStep {
  type: StepType
  playerId: string
  from: number
  to: number
}

export interface Motion {
  durationMs: number
  easing: string
}

export interface Banner {
  text: string
  tone: BannerTone
}

export interface RollOutcome {
  roll: number
  playerId: string
  steps: AnimStep[]
  state: GameState
  banner: Banner
  bonus: boolean
}

export const MAX_SEATS = 4
export const MIN_SEATS = 2

export const STEP_TIMINGS: Record<RuleMode, Record<StepType, Motion>> = {
  classic: {
    hop: { durationMs: 180, easing: 'cubic-bezier(0.25, 0.9, 0.35, 1)' },
    bounce: { durationMs: 320, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
    ladder: { durationMs: 620, easing: 'cubic-bezier(0.34, 1.3, 0.5, 1)' },
    snake: { durationMs: 720, easing: 'cubic-bezier(0.55, 0.05, 0.35, 1)' },
    bump: { durationMs: 320, easing: 'cubic-bezier(0.3, 0.8, 0.4, 1)' },
  },
  speed: {
    hop: { durationMs: 115, easing: 'cubic-bezier(0.25, 0.9, 0.35, 1)' },
    bounce: { durationMs: 200, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
    ladder: { durationMs: 360, easing: 'cubic-bezier(0.34, 1.3, 0.5, 1)' },
    snake: { durationMs: 430, easing: 'cubic-bezier(0.55, 0.05, 0.35, 1)' },
    bump: { durationMs: 200, easing: 'cubic-bezier(0.3, 0.8, 0.4, 1)' },
  },
}

export interface RuleInfo {
  id: RuleMode
  name: string
  tagline: string
  points: string[]
}

export const RULES: RuleInfo[] = [
  {
    id: 'classic',
    name: 'Classic',
    tagline: 'Exact roll to finish',
    points: [
      'Exact roll needed to land on 100 — overshooting bounces back',
      'Roll a 6 to earn a bonus roll',
    ],
  },
  {
    id: 'speed',
    name: 'Speed Mode',
    tagline: 'Extra ladders, friendly chaos',
    points: [
      'Extra ladders across the board',
      'No bounce-back — reaching 100 or more wins',
      'Roll a 6 to earn a bonus roll',
      'Land on a rival to bump them back 3 spaces',
    ],
  },
]

export function ruleInfo(mode: RuleMode): RuleInfo {
  return RULES.find((r) => r.id === mode) ?? RULES[0]
}

const DEFAULT_NAMES = ['Sam', 'Mia', 'Theo', 'Zoe']

export function rollDie(rng: () => number = Math.random): number {
  return 1 + Math.floor(rng() * 6)
}

export function seatIdFor(seatNumber: number): string {
  return `p${seatNumber}`
}

export function cleanName(raw: unknown, fallback: string): string {
  const text =
    typeof raw === 'string'
      ? raw
          .replace(/[\u0000-\u001f\u007f]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 16)
      : ''
  return text || fallback
}

export interface SeatInput {
  name: string
  isBot: boolean
}

export function createLobby(mode: RuleMode = 'classic'): GameState {
  return {
    mode,
    seats: [],
    positions: {},
    turn: 0,
    dice: null,
    status: 'lobby',
    winnerId: null,
    turnCount: 0,
  }
}

export function createGame(mode: RuleMode, inputs: SeatInput[], startTurn = 0): GameState {
  const seats: Seat[] = inputs.slice(0, MAX_SEATS).map((input, i) => ({
    id: seatIdFor(i),
    name: cleanName(input.name, DEFAULT_NAMES[i] ?? `Player ${i + 1}`),
    seat: i,
    color: i % 4,
    isBot: Boolean(input.isBot),
  }))
  const positions: Record<string, number> = {}
  for (const seat of seats) positions[seat.id] = 0
  return {
    mode,
    seats,
    positions,
    turn: Math.min(Math.max(0, startTurn), Math.max(0, seats.length - 1)),
    dice: null,
    status: 'playing',
    winnerId: null,
    turnCount: 0,
  }
}

export function addSeat(state: GameState, input: SeatInput): GameState {
  if (state.seats.length >= MAX_SEATS) return state
  const used = new Set(state.seats.map((s) => s.seat))
  let seatNumber = 0
  while (used.has(seatNumber)) seatNumber++
  const seat: Seat = {
    id: seatIdFor(seatNumber),
    name: cleanName(input.name, `Player ${state.seats.length + 1}`),
    seat: seatNumber,
    color: seatNumber % 4,
    isBot: Boolean(input.isBot),
  }
  return {
    ...state,
    seats: [...state.seats, seat].sort((a, b) => a.seat - b.seat),
    positions: { ...state.positions, [seat.id]: 0 },
  }
}

export function removeSeat(state: GameState, seatId: string): GameState {
  const seats = state.seats.filter((s) => s.id !== seatId)
  if (seats.length === state.seats.length) return state
  const positions = { ...state.positions }
  delete positions[seatId]
  return {
    ...state,
    seats,
    positions,
    turn: Math.min(state.turn, Math.max(0, seats.length - 1)),
    winnerId: state.winnerId === seatId ? null : state.winnerId,
  }
}

export function renameSeat(state: GameState, seatId: string, rawName: string): GameState {
  return {
    ...state,
    seats: state.seats.map((seat) =>
      seat.id === seatId ? { ...seat, name: cleanName(rawName, seat.name) } : seat,
    ),
  }
}

export function setMode(state: GameState, mode: RuleMode): GameState {
  return state.mode === mode ? state : { ...state, mode }
}

export function startGame(state: GameState): GameState {
  if (state.status !== 'lobby' || state.seats.length < MIN_SEATS) return state
  const positions: Record<string, number> = {}
  for (const seat of state.seats) positions[seat.id] = 0
  return {
    ...state,
    positions,
    turn: 0,
    dice: null,
    status: 'playing',
    winnerId: null,
    turnCount: 0,
  }
}

export function rematch(state: GameState): GameState {
  const count = state.seats.length
  if (!count) return state
  const winnerIndex = state.seats.findIndex((s) => s.id === state.winnerId)
  const positions: Record<string, number> = {}
  for (const seat of state.seats) positions[seat.id] = 0
  return {
    ...state,
    positions,
    turn: winnerIndex >= 0 ? (winnerIndex + 1) % count : 0,
    dice: null,
    status: 'playing',
    winnerId: null,
    turnCount: 0,
  }
}

/**
 * Pure turn resolution: applies a die roll to the current player and returns
 * the next state plus the ordered animation steps the UI should play.
 */
export function resolveRoll(state: GameState, roll: number): RollOutcome {
  const seat = state.seats[state.turn]
  const map = getBoardMap(state.mode)
  const positions: Record<string, number> = { ...state.positions }
  const steps: AnimStep[] = []
  const start = positions[seat.id] ?? 0

  const add = (type: StepType, playerId: string, from: number, to: number) => {
    if (from !== to) steps.push({ type, playerId, from, to })
  }
  const hopTo = (target: number) => {
    for (let cell = start + 1; cell <= target; cell++) add('hop', seat.id, cell - 1, cell)
  }

  const raw = start + roll
  let pos = start
  let won = false
  let plainMove = false
  let tone: BannerTone = 'neutral'
  let text = ''

  if (raw > 100 && state.mode === 'classic') {
    hopTo(100)
    pos = 200 - raw
    add('bounce', seat.id, 100, pos)
    text = `${seat.name} rolled ${roll} — too many! Bounced back to ${pos}.`
  } else if (raw >= 100) {
    hopTo(100)
    pos = 100
    won = true
  } else {
    hopTo(raw)
    pos = raw
    const ladder = map.ladders[pos]
    const snake = map.snakes[pos]
    if (ladder) {
      add('ladder', seat.id, pos, ladder)
      text = `${seat.name} climbed a ladder: ${pos} → ${ladder}!`
      tone = 'good'
      pos = ladder
      if (pos >= 100) won = true
    } else if (snake) {
      add('snake', seat.id, pos, snake)
      text = `${seat.name} hit a snake: ${pos} → ${snake}!`
      tone = 'bad'
      pos = snake
    } else {
      plainMove = true
      text = `${seat.name} rolled ${roll} and moved to ${pos}.`
    }

    positions[seat.id] = pos

    if (!won && state.mode === 'speed') {
      const victim = state.seats.find((s) => s.id !== seat.id && positions[s.id] === pos)
      if (victim) {
        const bumped = Math.max(0, pos - 3)
        add('bump', victim.id, pos, bumped)
        positions[victim.id] = bumped
        plainMove = false
        tone = 'bump'
        text = `${seat.name} landed on ${victim.name} and bumped them back to ${bumped}.`
      }
    }
  }

  positions[seat.id] = pos
  if (won) {
    positions[seat.id] = 100
    tone = 'win'
    text = `${seat.name} reached 100 and wins the game!`
  }

  const bonus = !won && roll === 6
  if (bonus) {
    text = plainMove
      ? `${seat.name} rolled a 6 and moved to ${pos} — roll again!`
      : `${text} Bonus roll!`
  }

  const nextTurn = won || bonus ? state.turn : (state.turn + 1) % state.seats.length
  const next: GameState = {
    ...state,
    positions,
    turn: nextTurn,
    dice: roll,
    turnCount: state.turnCount + 1,
    status: won ? 'finished' : 'playing',
    winnerId: won ? seat.id : null,
  }

  return { roll, playerId: seat.id, steps, state: next, banner: { text, tone }, bonus }
}

export function currentSeat(state: GameState): Seat | null {
  return state.seats[state.turn] ?? null
}

export function seatById(state: GameState, seatId: string | null | undefined): Seat | null {
  if (!seatId) return null
  return state.seats.find((s) => s.id === seatId) ?? null
}
