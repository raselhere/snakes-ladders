'use client'

import { EMOTES } from '@/lib/snakes/room'
import { cn } from '@/lib/utils'

interface EmoteBarProps {
  onEmote: (text: string) => void
  disabled?: boolean
  className?: string
}

/** Preset reactions only — there is no free-text chat. */
export function EmoteBar({ onEmote, disabled, className }: EmoteBarProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)} role="group" aria-label="Send a reaction">
      {EMOTES.map((emote) => (
        <button
          key={emote}
          type="button"
          disabled={disabled}
          onClick={() => onEmote(emote)}
          className="rounded-full border border-border bg-secondary/80 px-3 py-1 text-xs font-semibold text-secondary-foreground transition-colors hover:border-ring hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
        >
          {emote}
        </button>
      ))}
    </div>
  )
}
