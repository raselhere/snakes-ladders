'use client'

import { useCallback, useEffect, useState } from 'react'

import { DEFAULT_THEME, isThemeId, type ThemeId } from '@/lib/snakes/themes'

export interface Settings {
  name: string
  theme: ThemeId
  muted: boolean
}

export const SETTINGS_KEY = 'snakes-ladders:settings'

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  theme: DEFAULT_THEME,
  muted: false,
}

function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>
    return {
      name: typeof data.name === 'string' ? data.name.slice(0, 16) : DEFAULT_SETTINGS.name,
      theme: isThemeId(data.theme) ? data.theme : DEFAULT_SETTINGS.theme,
      muted: typeof data.muted === 'boolean' ? data.muted : DEFAULT_SETTINGS.muted,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/** Player name, board theme and sound preference, persisted in localStorage. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      setSettings(parseSettings(window.localStorage.getItem(SETTINGS_KEY)))
    } catch {
      // Private mode or blocked storage: keep defaults.
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // Ignore storage failures.
    }
  }, [settings, loaded])

  useEffect(() => {
    if (!loaded) return
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme, loaded])

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const toggleMuted = useCallback(() => {
    setSettings((prev) => ({ ...prev, muted: !prev.muted }))
  }, [])

  return { settings, update, toggleMuted, loaded }
}
