'use client'

import { useId, useMemo, type CSSProperties } from 'react'

import { cellToPoint, getBoardMap, type Point, type RuleMode } from '@/lib/snakes/boards'

const RAIL_GAP = 15

interface Rung {
  x1: number
  y1: number
  x2: number
  y2: number
}

interface LadderShape {
  key: string
  rails: [string, string]
  rungs: Rung[]
}

interface SnakeShape {
  key: string
  colorIndex: number
  d: string
  gradient: { x1: number; y1: number; x2: number; y2: number }
  head: Point
  eyes: Array<{ x: number; y: number; px: number; py: number }>
  tongue: string
  spots: Array<{ x: number; y: number; r: number }>
}

function buildLadder(fromCell: number, toCell: number): LadderShape {
  const a = cellToPoint(fromCell)
  const b = cellToPoint(toCell)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const px = -uy
  const py = ux

  // Stop a little inside each square so the ladder reads as planted on the tiles.
  const trim = Math.min(26, len * 0.16)
  const start = { x: a.x + ux * trim, y: a.y + uy * trim }
  const end = { x: b.x - ux * trim, y: b.y - uy * trim }

  const rail = (side: 1 | -1) =>
    `M ${(start.x + px * RAIL_GAP * side).toFixed(1)} ${(start.y + py * RAIL_GAP * side).toFixed(1)} L ${(end.x + px * RAIL_GAP * side).toFixed(1)} ${(end.y + py * RAIL_GAP * side).toFixed(1)}`

  const rungCount = Math.max(3, Math.round(len / 62))
  const rungs: Rung[] = []
  for (let i = 1; i < rungCount; i++) {
    const t = i / rungCount
    const cx = start.x + (end.x - start.x) * t
    const cy = start.y + (end.y - start.y) * t
    rungs.push({
      x1: cx + px * RAIL_GAP,
      y1: cy + py * RAIL_GAP,
      x2: cx - px * RAIL_GAP,
      y2: cy - py * RAIL_GAP,
    })
  }

  return { key: `${fromCell}-${toCell}`, rails: [rail(1), rail(-1)], rungs }
}

/** Catmull-Rom through points, expressed as cubic Beziers. */
function smoothPath(points: Point[]): string {
  if (points.length < 2) return ''
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}

function buildSnake(fromCell: number, toCell: number, colorIndex: number): SnakeShape {
  const a = cellToPoint(fromCell)
  const b = cellToPoint(toCell)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const px = -uy
  const py = ux

  const waves = Math.max(1.25, Math.min(3.4, len / 190))
  const amp = Math.min(46, Math.max(22, len * 0.105))
  const samples = Math.max(20, Math.round(waves * 14))
  const points: Point[] = []

  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const taper = Math.pow(Math.sin(Math.PI * t), 0.55)
    const wave = Math.sin(t * Math.PI * 2 * waves) * amp * taper
    points.push({
      x: a.x + dx * t + px * wave,
      y: a.y + dy * t + py * wave,
    })
  }

  // The head looks away from the body so its eyes always sit on the outside of the curve.
  const look = { x: -ux, y: -uy }
  const perp = { x: -look.y, y: look.x }
  const eyes = [-1, 1].map((side) => {
    const ex = a.x + look.x * 8 + perp.x * 9 * side
    const ey = a.y + look.y * 8 + perp.y * 9 * side
    return {
      x: ex,
      y: ey,
      px: ex + look.x * 2.6,
      py: ey + look.y * 2.6,
    }
  })

  const base = { x: a.x + look.x * 20, y: a.y + look.y * 20 }
  const mid = { x: a.x + look.x * 35, y: a.y + look.y * 35 }
  const forkA = { x: mid.x + look.x * 11 + perp.x * 8, y: mid.y + look.y * 11 + perp.y * 8 }
  const forkB = { x: mid.x + look.x * 11 - perp.x * 8, y: mid.y + look.y * 11 - perp.y * 8 }
  const tongue = `M ${base.x.toFixed(1)} ${base.y.toFixed(1)} L ${mid.x.toFixed(1)} ${mid.y.toFixed(1)} M ${mid.x.toFixed(1)} ${mid.y.toFixed(1)} L ${forkA.x.toFixed(1)} ${forkA.y.toFixed(1)} M ${mid.x.toFixed(1)} ${mid.y.toFixed(1)} L ${forkB.x.toFixed(1)} ${forkB.y.toFixed(1)}`

  const spotStep = Math.max(3, Math.round(samples / 7))
  const spots: Array<{ x: number; y: number; r: number }> = []
  for (let i = spotStep; i < samples - 2; i += spotStep) {
    spots.push({ x: points[i].x, y: points[i].y, r: 4.4 })
  }

  return {
    key: `${fromCell}-${toCell}`,
    colorIndex,
    d: smoothPath(points),
    gradient: { x1: a.x, y1: a.y, x2: b.x, y2: b.y },
    head: a,
    eyes,
    tongue,
    spots,
  }
}

export function SVGOverlay({ mode }: { mode: RuleMode }) {
  const rawId = useId()
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  const map = useMemo(() => getBoardMap(mode), [mode])

  const ladders = useMemo(
    () =>
      Object.entries(map.ladders)
        .map(([from, to]) => buildLadder(Number(from), to))
        .sort((a, b) => a.key.localeCompare(b.key)),
    [map],
  )

  const snakes = useMemo(
    () =>
      Object.entries(map.snakes)
        .map(([from, to], index) => buildSnake(Number(from), to, index % 2))
        .sort((a, b) => a.key.localeCompare(b.key)),
    [map],
  )

  return (
    <svg className="board-svg" viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
      <defs>
        {snakes.map((snake) => (
          <linearGradient
            key={snake.key}
            id={`${uid}-snake-${snake.key}`}
            gradientUnits="userSpaceOnUse"
            x1={snake.gradient.x1}
            y1={snake.gradient.y1}
            x2={snake.gradient.x2}
            y2={snake.gradient.y2}
          >
            <stop offset="0%" stopColor="var(--snake-c)" />
            <stop offset="100%" stopColor="var(--snake-dark)" />
          </linearGradient>
        ))}
      </defs>

      {ladders.map((ladder) => (
        <g key={ladder.key}>
          <path className="ladder-glow" d={ladder.rails[0]} strokeWidth={18} />
          <path className="ladder-glow" d={ladder.rails[1]} strokeWidth={18} />
          {ladder.rungs.map((rung, index) => (
            <line
              key={`g-${index}`}
              className="ladder-glow"
              x1={rung.x1}
              y1={rung.y1}
              x2={rung.x2}
              y2={rung.y2}
              strokeWidth={14}
            />
          ))}
          <path className="ladder-rail" d={ladder.rails[0]} strokeWidth={9.5} />
          <path className="ladder-rail" d={ladder.rails[1]} strokeWidth={9.5} />
          <path className="ladder-shine" d={ladder.rails[0]} strokeWidth={2.6} />
          <path className="ladder-shine" d={ladder.rails[1]} strokeWidth={2.6} />
          {ladder.rungs.map((rung, index) => (
            <line
              key={index}
              className="ladder-rung"
              x1={rung.x1}
              y1={rung.y1}
              x2={rung.x2}
              y2={rung.y2}
              strokeWidth={6.5}
            />
          ))}
        </g>
      ))}

      {snakes.map((snake) => {
        const n = snake.colorIndex + 1
        const vars = {
          '--snake-c': `var(--snake-${n})`,
          '--snake-dark': `var(--snake-${n}-dark)`,
          '--snake-light': `var(--snake-${n}-light)`,
        } as CSSProperties
        return (
          <g key={snake.key} style={vars}>
            <path className="snake-glow" d={snake.d} strokeWidth={30} />
            <path className="snake-outline" d={snake.d} strokeWidth={31} />
            <path
              className="snake-body"
              d={snake.d}
              strokeWidth={24}
              style={{ stroke: `url(#${uid}-snake-${snake.key})` }}
            />
            <path className="snake-belly" d={snake.d} strokeWidth={5} />
            {snake.spots.map((spot, index) => (
              <circle key={`s-${index}`} className="snake-spot" cx={spot.x} cy={spot.y} r={spot.r} />
            ))}
            <circle
              className="snake-head"
              cx={snake.head.x}
              cy={snake.head.y}
              r={21}
              strokeWidth={3.5}
            />
            <path className="snake-tongue" d={snake.tongue} strokeWidth={3.2} />
            {snake.eyes.map((eye, index) => (
              <g key={`e-${index}`}>
                <circle className="snake-eye" cx={eye.x} cy={eye.y} r={6.6} />
                <circle className="snake-pupil" cx={eye.px} cy={eye.py} r={3.1} />
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}
