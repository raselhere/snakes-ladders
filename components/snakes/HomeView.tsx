'use client'

import { useState } from 'react'

import type { LocalGameSetup } from '@/hooks/useLocalGame'
import { useSettings } from '@/hooks/useSettings'
import { useSound } from '@/hooks/useSound'

import { AppShell } from './AppShell'
import { Lobby } from './Lobby'
import { LocalGameView } from './LocalGameView'

export function HomeView() {
  const { settings, update, toggleMuted } = useSettings()
  const play = useSound(settings.muted)
  const [localSetup, setLocalSetup] = useState<LocalGameSetup | null>(null)

  if (localSetup) {
    return (
      <LocalGameView
        setup={localSetup}
        theme={settings.theme}
        onTheme={(theme) => update({ theme })}
        muted={settings.muted}
        onToggleMute={toggleMuted}
        play={play}
        onExit={() => setLocalSetup(null)}
      />
    )
  }

  return (
    <AppShell
      theme={settings.theme}
      onTheme={(theme) => {
        update({ theme })
        play('click')
      }}
      muted={settings.muted}
      onToggleMute={toggleMuted}
    >
      <Lobby
        name={settings.name}
        onName={(name) => update({ name })}
        onStartLocal={setLocalSetup}
        play={play}
      />
    </AppShell>
  )
}
