'use client'

import { useCallback } from 'react'

import { playSound, type SoundName } from '@/lib/snakes/sound'

/** Returns a play function that respects the mute preference. */
export function useSound(muted: boolean): (name: SoundName) => void {
  return useCallback(
    (name: SoundName) => {
      if (!muted) playSound(name)
    },
    [muted],
  )
}
