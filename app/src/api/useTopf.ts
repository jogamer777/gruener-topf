import { useCallback, useEffect, useRef, useState } from 'react'
import { getState, postSettings, refillTank, startWater, stopWater } from './client'
import { POLL_INTERVAL_MS, SETTING_LIMITS } from './types'
import type { SettingKey, Setting, TopfState } from './types'

/** Nach so vielen Fehlern in Folge gilt der Topf als offline. */
const OFFLINE_AFTER_FAILURES = 2

export interface UseTopf {
  /** Letzter bekannter Zustand (auch bei Offline noch der alte Stand), `null` vor der ersten Antwort. */
  state: TopfState | null
  /** `true`, wenn der Topf nicht erreichbar ist. */
  offline: boolean
  /** Letzte Fehlermeldung oder `null`. */
  error: string | null
  /** Zeitpunkt (ms seit 1970) des letzten erfolgreichen Abrufs, `null` vor der ersten Antwort. */
  lastSeen: number | null
  /** Einstellung ändern; die Anzeige springt sofort um (optimistisch), bei Fehler zurück. */
  setSetting: (key: SettingKey, patch: Partial<Setting>) => Promise<void>
  water: (seconds: number) => Promise<void>
  stopWater: () => Promise<void>
  refill: () => Promise<void>
  /** Sofort neu abfragen. */
  refresh: () => Promise<void>
}

function clamp(key: SettingKey, value: number): number {
  const { min, max } = SETTING_LIMITS[key]
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function useTopf(): UseTopf {
  const [state, setState] = useState<TopfState | null>(null)
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastSeen, setLastSeen] = useState<number | null>(null)
  const failures = useRef(0)
  // Zähler laufender Schreibzugriffe: solange > 0, werden Polling-Antworten verworfen,
  // damit sie das optimistische Update nicht überschreiben.
  const pending = useRef(0)

  const onSuccess = useCallback((next: TopfState) => {
    failures.current = 0
    setOffline(false)
    setError(null)
    setLastSeen(Date.now())
    setState(next)
  }, [])

  const onFailure = useCallback((e: unknown) => {
    failures.current += 1
    setError(e instanceof Error ? e.message : 'Unbekannter Fehler')
    if (failures.current >= OFFLINE_AFTER_FAILURES) setOffline(true)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await getState()
      if (pending.current === 0) onSuccess(next)
    } catch (e) {
      onFailure(e)
    }
  }, [onSuccess, onFailure])

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      await refresh()
      if (!stopped) timer = setTimeout(tick, POLL_INTERVAL_MS)
    }
    void tick()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [refresh])

  const setSetting = useCallback(
    async (key: SettingKey, patch: Partial<Setting>) => {
      const clean: Partial<Setting> = { ...patch }
      if (clean.value !== undefined) clean.value = clamp(key, clean.value)
      let previous: TopfState | null = null
      setState((s) => {
        previous = s
        return s ? { ...s, settings: { ...s.settings, [key]: { ...s.settings[key], ...clean } } } : s
      })
      pending.current += 1
      try {
        onSuccess(await postSettings({ [key]: clean }))
      } catch (e) {
        setState(previous)
        onFailure(e)
      } finally {
        pending.current -= 1
      }
    },
    [onSuccess, onFailure],
  )

  const water = useCallback(
    async (seconds: number) => {
      try {
        const res = await startWater(seconds)
        setState((s) => (s ? { ...s, pumpOn: res.pumpOn } : s))
        setError(null)
      } catch (e) {
        onFailure(e)
      }
    },
    [onFailure],
  )

  const stop = useCallback(async () => {
    try {
      const res = await stopWater()
      setState((s) => (s ? { ...s, pumpOn: res.pumpOn } : s))
      setError(null)
    } catch (e) {
      onFailure(e)
    }
  }, [onFailure])

  const refill = useCallback(async () => {
    try {
      onSuccess(await refillTank())
    } catch (e) {
      onFailure(e)
    }
  }, [onSuccess, onFailure])

  return { state, offline, error, lastSeen, setSetting, water, stopWater: stop, refill, refresh }
}
