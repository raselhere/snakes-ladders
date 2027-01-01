'use client'

import { useEffect, useState } from 'react'

import { cn } from '@/lib/utils'

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

interface DiceProps {
  value: number | null
  rolling: boolean
  rollId?: number
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASS: Record<NonNullable<DiceProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
}

/** Decorative die face; the rolled number is announced through the status banner. */
export function Dice({ value, rolling, rollId = 0, size = 'md', className }: DiceProps) {
  const [tumbleFace, setTumbleFace] = useState(1)

  useEffect(() => {
    if (!rolling) return
    setTumbleFace(1 + Math.floor(Math.random() * 6))
    const timer = window.setInterval(() => {
      setTumbleFace(1 + Math.floor(Math.random() * 6))
    }, 75)
    return () => window.clearInterval(timer)
  }, [rolling])

  // Before the first roll the die rests on a faded five.
  const face = rolling ? tumbleFace : value ?? 5
  const visiblePips = PIPS[face] ?? []

  return (
    <div className={cn('relative shrink-0', SIZE_CLASS[size], className)} aria-hidden="true">
      <div
        key={`${rollId}-${rolling ? 'roll' : 'land'}`}
        className={cn(
          'die absolute inset-0',
          rolling ? 'die-rolling' : value ? 'die-land' : 'die-idle',
        )}
      >
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index} className="die-pip" data-on={visiblePips.includes(index)} />
        ))}
      </div>
    </div>
  )
}
