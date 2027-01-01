'use client'

import { useCallback, useRef, useState } from 'react'

import { STEP_TIMINGS, type Motion, type RollOutcome, type StepType } from '@/lib/snakes/rules'
import type { SoundName } from '@/lib/snakes/sound'

export const DICE_TUMBLE_MS = 640

const STEP_SOUNDS: Record<StepType, SoundName | null> = {
  hop: 'hop',
  ladder: 'ladder',
  snake: 'snake',
  bounce: 'bounce',
  bump: 'bump',
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface TurnPlayerOptions {
  play: (name: SoundName) => void
}

export interface TurnDisplay {
  positions: Record<string, number>
  motion: Record<string, Motion>
  dice: number | null
  rolling: boolean
  rollId: number
  playOutcome: (outcome: RollOutcome, onReveal?: () => void) => Promise<void>
  reset: (next: Record<string, number>) => void
}

/**
 * Plays a resolved turn on screen: dice tumble, then token hops, ladders,
 * snakes and bumps one step at a time using CSS transitions.
 */
export function useTurnPlayer({ play }: TurnPlayerOptions): TurnDisplay {
  const [positions, setPositions] = useState<Record<string, number>>({})
  const [motion, setMotion] = useState<Record<string, Motion>>({})
  const [dice, setDice] = useState<number | null>(null)
  const [rolling, setRolling] = useState(false)
  const [rollId, setRollId] = useState(0)

  const runRef = useRef(0)
  const playRef = useRef(play)
  playRef.current = play

  const reset = useCallback((next: Record<string, number>) => {
    runRef.current += 1
    setRolling(false)
    setDice(null)
    setMotion({})
    setPositions({ ...next })
  }, [])

  const playOutcome = useCallback(async (outcome: RollOutcome, onReveal?: () => void) => {
    const run = ++runRef.current
    const mode = outcome.state.mode

    setRolling(true)
    setDice(null)
    setRollId((id) => id + 1)
    playRef.current('dice')

    await sleep(DICE_TUMBLE_MS)
    if (runRef.current !== run) return

    setRolling(false)
    setDice(outcome.roll)
    onReveal?.()

    await sleep(160)
    if (runRef.current !== run) return

    for (const step of outcome.steps) {
      const timing = STEP_TIMINGS[mode][step.type]
      setMotion((prev) => ({ ...prev, [step.playerId]: timing }))
      setPositions((prev) => ({ ...prev, [step.playerId]: step.to }))
      const sound = STEP_SOUNDS[step.type]
      if (sound) playRef.current(sound)
      await sleep(timing.durationMs)
      if (runRef.current !== run) return
    }

    if (outcome.state.status === 'finished') {
      playRef.current('win')
      await sleep(420)
    }
  }, [])

  return { positions, motion, dice, rolling, rollId, playOutcome, reset }
}
