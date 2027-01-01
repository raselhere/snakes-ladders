export type ThemeId = 'wood' | 'neon' | 'daylight'

export interface ThemeMeta {
  id: ThemeId
  name: string
  hint: string
  dark: boolean
}

export const THEMES: ThemeMeta[] = [
  { id: 'wood', name: 'Classic Wood', hint: 'Parchment, sage & painted snakes', dark: false },
  { id: 'neon', name: 'Neon Dark', hint: 'Slate, cyan glow & magenta', dark: true },
  { id: 'daylight', name: 'Minimal Daylight', hint: 'Clean grid & pastel accents', dark: false },
]

export const DEFAULT_THEME: ThemeId = 'wood'

export function isThemeId(value: unknown): value is ThemeId {
  return value === 'wood' || value === 'neon' || value === 'daylight'
}

export function themeMeta(id: ThemeId): ThemeMeta {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

/** Player token colors, shared across themes via CSS custom properties. */
export const PLAYER_COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)'] as const

export function playerColor(colorIndex: number): string {
  return PLAYER_COLORS[((colorIndex % PLAYER_COLORS.length) + PLAYER_COLORS.length) % PLAYER_COLORS.length]
}
