'use client'

import { ArrowLeft, RotateCcw } from 'lucide-react'

import { useLocalGame, type LocalGameSetup } from '@/hooks/useLocalGame'
import { ruleInfo } from '@/lib/snakes/rules'
import type { SoundName } from '@/lib/snakes/sound'
import type { ThemeId } from '@/lib/snakes/themes'
import { Button } from '@/components/ui/button'

import { AppShell } from './AppShell'
import { GameScreen } from './GameScreen'

interface LocalGameViewProps {
  setup: LocalGameSetup
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  muted: boolean
  onToggleMute: () => void
  play: (name: SoundName) => void
  onExit: () => void
}

export function LocalGameView({
  setup,
  theme,
  onTheme,
  muted,
  onToggleMute,
  play,
  onExit,
}: LocalGameViewProps) {
  const game = useLocalGame(setup, play)
  const rule = ruleInfo(game.state.mode)

  return (
    <AppShell theme={theme} onTheme={onTheme} muted={muted} onToggleMute={onToggleMute}>
      <GameScreen
        state={game.state}
        positions={game.positions}
        motion={game.motion}
        dice={game.dice}
        rolling={game.rolling}
        rollId={game.rollId}
        busy={game.busy}
        banner={game.banner}
        log={game.log}
        bubbles={game.bubbles}
        canRoll={game.canRoll}
        onRoll={game.roll}
        onEmote={game.sendEmote}
        onPlayAgain={game.playAgain}
        playAgainLabel="Play again"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <p className="text-xs text-muted-foreground">
              {rule.name} · pass &amp; play on this device
            </p>
            <div className="flex items-center gap-2">
              {game.state.status === 'finished' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={game.playAgain}
                  className="h-9 rounded-xl px-3 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Play again
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onExit}
                className="h-9 rounded-xl px-3 text-xs font-semibold"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to lobby
              </Button>
            </div>
          </div>
        }
      />
    </AppShell>
  )
}
