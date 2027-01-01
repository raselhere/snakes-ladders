'use client'

import type { CSSProperties, ReactNode } from 'react'

import { VISUAL_CELLS, tokenPlacement } from '@/lib/snakes/boards'
import { seatById, type GameState, type Motion, type Seat } from '@/lib/snakes/rules'
import { playerColor } from '@/lib/snakes/themes'
import { cn } from '@/lib/utils'

import { SVGOverlay } from './SVGOverlay'

export interface BoardBubble {
  id: number
  seatId: string
  text: string
}

interface BoardProps {
  state: GameState
  positions: Record<string, number>
  motion: Record<string, Motion>
  bubbles?: BoardBubble[]
  activeSeatId?: string | null
  children?: ReactNode
}

function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

export function Board({ state, positions, motion, bubbles, activeSeatId, children }: BoardProps) {
  const placed = state.seats.map((seat) => ({
    seat,
    cell: Math.max(1, positions[seat.id] ?? state.positions[seat.id] ?? 0),
  }))

  const shareByCell = new Map<number, string[]>()
  for (const item of placed) {
    const list = shareByCell.get(item.cell) ?? []
    list.push(item.seat.id)
    shareByCell.set(item.cell, list)
  }

  const tokenFor = (seat: Seat, cell: number) => {
    const group = shareByCell.get(cell) ?? [seat.id]
    const slot = Math.max(0, group.indexOf(seat.id))
    const { x, y, scale } = tokenPlacement(cell, slot, group.length)
    const active = activeSeatId === seat.id
    const moving = motion[seat.id]
    const style: CSSProperties = {
      left: `${x}%`,
      top: `${y}%`,
      zIndex: active ? 22 : 10 + slot,
      transitionDuration: `${moving?.durationMs ?? 0}ms`,
      transitionTimingFunction: moving?.easing ?? 'ease-out',
    }
    return (
      <div key={seat.id} className="token-pos" style={style}>
        <div
          className="token"
          style={{ transform: `scale(${scale})`, ['--c' as string]: playerColor(seat.color) }}
        >
          {active ? <span className="token-ping" /> : null}
          <span className="token-face" />
          <span className="token-gloss" />
          <span className="token-letter">{initialOf(seat.name)}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="board-frame">
      <div className="board board-surface aspect-square w-full">
        <div className="board-grid" aria-hidden="true">
          {VISUAL_CELLS.map((cell, index) => {
            const row = Math.floor(index / 10)
            const col = index % 10
            return (
              <div
                key={cell}
                className={cn(
                  'tile',
                  (row + col) % 2 === 1 && 'tile-alt',
                  cell === 100 && 'tile-finish',
                )}
              >
                <span className="tile-num">{cell}</span>
              </div>
            )
          })}
        </div>

        <SVGOverlay mode={state.mode} />

        <div aria-hidden="true">
          {placed.map((item) => tokenFor(item.seat, item.cell))}

          {(bubbles ?? []).map((bubble) => {
            const seat = seatById(state, bubble.seatId)
            if (!seat) return null
            const cell = Math.max(1, positions[bubble.seatId] ?? 0)
            const { x, y } = tokenPlacement(cell, 0, 1)
            return (
              <div key={bubble.id} className="bubble" style={{ left: `${x}%`, top: `${y}%` }}>
                <span
                  className="inline-flex items-center rounded-full border-2 bg-card px-2.5 py-1 text-xs font-bold text-card-foreground shadow-lg"
                  style={{ borderColor: playerColor(seat.color) }}
                >
                  {bubble.text}
                </span>
              </div>
            )
          })}
        </div>

        {children}
      </div>
    </div>
  )
}
