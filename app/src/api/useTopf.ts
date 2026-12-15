import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ApiRequestError,
  getState,
  postSettings,
  refillTank,
  sendTime,
  setLight as postLight,
  startWater,
  stopWater,
} from './client'
import { POLL_INTERVAL_MS, SETTING_LIMITS } from './types'
import type { LightPatch, Notice, SettingKey, Setting, TopfState } from './types'

/** Nach so vielen Fehlern in Folge gilt der Topf als offline. */
const OFFLINE_AFTER_FAILURES = 2

/** Uhrzeit des Topfs höchstens so oft (ms) neu senden, wenn sie schon stimmt. */
const TIME_RESYNC_MS = 10 * 60 * 1000
/** Mindestabstand (ms) zwischen zwei Sendeversuchen, auch nach Fehlern. */
const TIME_RETRY_MS = 15 * 1000
/** Abweichung (Minuten) der Topf-Uhrzeit von der Handy-Uhrzeit, ab der neu gesendet wird. */
const TIME_DRIFT_MIN = 2

function localMinutesNow(): number {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

/** Kleinster Abstand zweier Uhrzeiten (Minuten) auf dem 24-Stunden-Kreis. */
function minuteDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 1440
  return Math.min(d, 1440 - d)
}

export interface UseTopf {
  /** Letzter bekannter Zustand (auch bei Offline noch der alte Stand), `null` vor der ersten Antwort. */
  state: TopfState | null
  /** `true`, wenn der Topf nicht erreichbar ist. */
  offline: boolean
  /** Letzte Fehlermeldung oder `null`. */
  error: string | null
  /** (v1.2) Demo-Modus: mindestens ein Faktor ist über den Admin-Modus simuliert (`state.sim.active`). */
  simActive: boolean
  /** (v1.2) Jüngstes Ereignis für Mitteilungen (`state.notice`), `null` wenn keins aktuell ist. Je `seq` einmal zeigen. */
  notice: Notice | null
  /** Zeitpunkt (ms seit 1970) des letzten erfolgreichen Abrufs, `null` vor der ersten Antwort. */
  lastSeen: number | null
  /** Einstellung ändern; die Anzeige springt sofort um (optimistisch), bei Fehler zurück. */
  setSetting: (key: SettingKey, patch: Partial<Setting>) => Promise<void>
  /** Gießen. Ohne Argument eine Portion (60 ml am Lite), mit `seconds` v1-Verhalten (max. 10 s). */
  water: (seconds?: number) => Promise<void>
  /** Lichtplan ändern (Minuten seit Mitternacht). */
  setLight: (patch: LightPatch) => Promise<void>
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
  const lastTimeSent = useRef(0)

  const onSuccess = useCallback((next: TopfState) => {
    failures.current = 0
    setOffline(false)
    setError(null)
    setLastSeen(Date.now())
    setState(next)
  }, [])

  const onFailure = useCallback((e: unknown) => {
    setError(e instanceof Error ? e.message : 'Unbekannter Fehler')
    // Nur Verbindungsfehler (status 0) zählen für „offline“; Antworten wie 409/429 sind normale Ablehnungen.
    if (e instanceof ApiRequestError && e.status !== 0) return
    failures.current += 1
    if (failures.current >= OFFLINE_AFTER_FAILURES) setOffline(true)
  }, [])

  /** Sendet die Handy-Uhrzeit, wenn der Topf sie nicht kennt oder sie abweicht (der Topf hat keine Uhr). */
  const syncTime = useCallback(
    async (next: TopfState) => {
      const now = Date.now()
      if (now - lastTimeSent.current < TIME_RETRY_MS) return
      const stale =
        !next.timeSet ||
        next.localMinutes === null ||
        minuteDistance(next.localMinutes, localMinutesNow()) > TIME_DRIFT_MIN ||
        now - lastTimeSent.current > TIME_RESYNC_MS
      if (!stale) return
      lastTimeSent.current = now
      try {
        onSuccess(await sendTime())
      } catch {
        // Nicht kritisch; nächster Versuch nach TIME_RETRY_MS
      }
    },
    [onSuccess],
  )

  const refresh = useCallback(async () => {
    try {
      const next = await getState()
      if (pending.current === 0) {
        onSuccess(next)
        void syncTime(next)
      }
    } catch (e) {
      onFailure(e)
    }
  }, [onSuccess, onFailure, syncTime])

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
    async (seconds?: number) => {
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

  const setLight = useCallback(
    async (patch: LightPatch) => {
      try {
        onSuccess(await postLight(patch))
      } catch (e) {
        onFailure(e)
      }
    },
    [onSuccess, onFailure],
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

  const simActive = state?.sim?.active ?? false
  const notice = state?.notice ?? null

  return { state, offline, error, simActive, notice, lastSeen, setSetting, water, setLight, stopWater: stop, refill, refresh }
}
