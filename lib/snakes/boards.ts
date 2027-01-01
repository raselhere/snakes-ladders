export type RuleMode = 'classic' | 'speed'

export const BOARD_SIZE = 1000
export const CELL_SIZE = 100
export const CELL_COUNT = 100
export const COLUMNS = 10
export const ROWS = 10

export interface Point {
  x: number
  y: number
}

/**
 * Maps a square number (1-100) to its pixel center on a 1000x1000 board.
 * Square 1 sits bottom-left; the path zig-zags upward to 100 at top-left.
 */
export function cellToPoint(cell: number): Point {
  const n = Math.min(CELL_COUNT, Math.max(1, Math.floor(cell)))
  const index = n - 1
  const rowFromBottom = Math.floor(index / COLUMNS)
  const offset = index % COLUMNS
  const col = rowFromBottom % 2 === 0 ? offset : COLUMNS - 1 - offset
  return {
    x: col * CELL_SIZE + CELL_SIZE / 2,
    y: (ROWS - 1 - rowFromBottom) * CELL_SIZE + CELL_SIZE / 2,
  }
}

/** Same as cellToPoint but expressed as percentages of the board (0-100). */
export function cellToPercent(cell: number): Point {
  const p = cellToPoint(cell)
  return { x: p.x / (BOARD_SIZE / 100), y: p.y / (BOARD_SIZE / 100) }
}

/** Square numbers in visual order: top-left to bottom-right. */
export const VISUAL_CELLS: number[] = (() => {
  const cells: number[] = []
  for (let visualRow = 0; visualRow < ROWS; visualRow++) {
    const rowFromBottom = ROWS - 1 - visualRow
    for (let visualCol = 0; visualCol < COLUMNS; visualCol++) {
      const offset = rowFromBottom % 2 === 0 ? visualCol : COLUMNS - 1 - visualCol
      cells.push(rowFromBottom * COLUMNS + offset + 1)
    }
  }
  return cells
})()

/** Visual (row, col) for a square, both zero-based from the top-left. */
export function cellVisualIndex(cell: number): { row: number; col: number } {
  const p = cellToPoint(cell)
  return {
    row: Math.floor((p.y - CELL_SIZE / 2) / CELL_SIZE),
    col: Math.floor((p.x - CELL_SIZE / 2) / CELL_SIZE),
  }
}

export interface BoardMap {
  ladders: Record<number, number>
  snakes: Record<number, number>
}

const CLASSIC: BoardMap = {
  ladders: { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 },
  snakes: { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 },
}

const SPEED: BoardMap = {
  ladders: {
    1: 38,
    3: 22,
    4: 14,
    9: 31,
    20: 41,
    21: 42,
    28: 84,
    32: 52,
    36: 44,
    45: 66,
    51: 67,
    60: 85,
    68: 88,
    71: 91,
    76: 97,
    80: 100,
    82: 100,
  },
  snakes: { 16: 6, 47: 26, 54: 35, 62: 19, 70: 55, 87: 24, 92: 72, 98: 78 },
}

export const BOARD_MAPS: Record<RuleMode, BoardMap> = {
  classic: CLASSIC,
  speed: SPEED,
}

export function getBoardMap(mode: RuleMode): BoardMap {
  return BOARD_MAPS[mode] ?? CLASSIC
}

/**
 * Where a player's token sits inside a square when several tokens share it.
 * Offsets are in percent of the board width so they scale with the board.
 */
export function tokenPlacement(
  cell: number,
  slot: number,
  shared: number,
): { x: number; y: number; scale: number } {
  const base = cellToPercent(Math.max(1, cell))
  const layouts: Record<number, Array<[number, number]>> = {
    1: [[0, 0]],
    2: [
      [-1.85, 0],
      [1.85, 0],
    ],
    3: [
      [-1.8, -1.4],
      [1.8, -1.4],
      [0, 1.75],
    ],
    4: [
      [-1.75, -1.75],
      [1.75, -1.75],
      [-1.75, 1.75],
      [1.75, 1.75],
    ],
  }
  const scales: Record<number, number> = { 1: 1, 2: 0.58, 3: 0.52, 4: 0.48 }
  const count = Math.min(4, Math.max(1, shared))
  const layout = layouts[count]
  const [dx, dy] = layout[Math.min(layout.length - 1, Math.max(0, slot))]
  return {
    x: base.x + dx,
    y: base.y + dy,
    scale: scales[count],
  }
}
