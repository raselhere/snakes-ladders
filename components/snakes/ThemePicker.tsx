'use client'

import { THEMES, type ThemeId } from '@/lib/snakes/themes'
import { cn } from '@/lib/utils'

const TILES = Array.from({ length: 16 }, (_, index) => ({
  row: Math.floor(index / 4),
  col: index % 4,
}))

const MINI_LADDER = (() => {
  const a = { x: 8, y: 35 }
  const b = { x: 18, y: 12 }
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  const ux = dx / len
  const uy = dy / len
  const px = -uy
  const py = ux
  const gap = 2.1
  const rails = [1, -1].map(
    (side) =>
      `M ${(a.x + px * gap * side).toFixed(2)} ${(a.y + py * gap * side).toFixed(2)} L ${(b.x + px * gap * side).toFixed(2)} ${(b.y + py * gap * side).toFixed(2)}`,
  )
  const rungs = [0.2, 0.4, 0.6, 0.8].map((t) => {
    const cx = a.x + dx * t
    const cy = a.y + dy * t
    return {
      x1: cx + px * (gap + 1.1),
      y1: cy + py * (gap + 1.1),
      x2: cx - px * (gap + 1.1),
      y2: cy - py * (gap + 1.1),
    }
  })
  return { rails, rungs }
})()

function MiniBoard({ id }: { id: ThemeId }) {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full rounded-[5px]" aria-hidden="true" data-theme={id}>
      <rect width="40" height="40" fill="var(--board-bg)" />
      {TILES.map(({ row, col }) => (
        <rect
          key={`${row}-${col}`}
          x={col * 9.5 + 1}
          y={row * 9.5 + 1}
          width="9.5"
          height="9.5"
          fill={(row + col) % 2 === 0 ? 'var(--tile-a)' : 'var(--tile-b)'}
        />
      ))}
      <g stroke="var(--ladder-rail)" strokeWidth="1.7" strokeLinecap="round" fill="none">
        {MINI_LADDER.rails.map((d, index) => (
          <path key={index} d={d} />
        ))}
      </g>
      <g stroke="var(--ladder-rung)" strokeWidth="1.3" strokeLinecap="round">
        {MINI_LADDER.rungs.map((rung, index) => (
          <line key={index} x1={rung.x1} y1={rung.y1} x2={rung.x2} y2={rung.y2} />
        ))}
      </g>
      <path
        d="M 32 7 C 21 8, 37 16, 26 21 C 15 26, 33 30, 25 36"
        fill="none"
        stroke="var(--snake-1)"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
      <circle cx="32" cy="7" r="2.9" fill="var(--snake-1)" />
    </svg>
  )
}

interface ThemePickerProps {
  value: ThemeId
  onChange: (theme: ThemeId) => void
  className?: string
}

/** Three live-preview board swatches; each swatch is rendered in its own theme tokens. */
export function ThemePicker({ value, onChange, className }: ThemePickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Board theme"
      className={cn('flex items-center gap-1.5 rounded-2xl border border-border bg-card/60 p-1.5', className)}
    >
      {THEMES.map((theme) => {
        const active = theme.id === value
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${theme.name} — ${theme.hint}`}
            title={`${theme.name} · ${theme.hint}`}
            onClick={() => onChange(theme.id)}
            className="relative h-9 w-9 rounded-lg p-0.5 transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[active=true]:-translate-y-0.5"
            data-active={active}
            style={{
              boxShadow: active
                ? '0 0 0 2px var(--primary), 0 6px 14px -6px rgba(0,0,0,0.45)'
                : '0 0 0 1px var(--border)',
            }}
          >
            <MiniBoard id={theme.id} />
          </button>
        )
      })}
    </div>
  )
}
