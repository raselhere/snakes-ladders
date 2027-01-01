'use client'

import Link from 'next/link'
import { Volume2, VolumeX } from 'lucide-react'
import type { ReactNode } from 'react'

import type { ThemeId } from '@/lib/snakes/themes'

import { ThemePicker } from './ThemePicker'

interface AppShellProps {
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  muted: boolean
  onToggleMute: () => void
  children: ReactNode
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm ${className ?? ''}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M6 21 L12 3" />
        <path d="M12 21 L18 3" />
        <path d="M6.9 15.3 L14.9 17.9" />
        <path d="M8.6 10.3 L16.6 12.9" />
        <path d="M10.3 5.3 L18.3 7.9" />
      </svg>
    </span>
  )
}

export function AppShell({ theme, onTheme, muted, onToggleMute, children }: AppShellProps) {
  return (
    <div className="relative flex min-h-svh flex-col">
      <div className="app-backdrop" aria-hidden="true" />
      <div className="app-grain" aria-hidden="true" />

      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Snakes and Ladders — home"
        >
          <BrandMark />
          <span className="hidden font-display text-lg font-bold leading-none tracking-tight sm:inline">
            Snakes <span className="text-primary">&amp;</span> Ladders
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <ThemePicker value={theme} onChange={onTheme} />
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Turn sound effects on' : 'Mute sound effects'}
            title={muted ? 'Sound off' : 'Sound on'}
            className="grid h-11 w-11 place-items-center rounded-2xl border border-border bg-card/60 text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  )
}
