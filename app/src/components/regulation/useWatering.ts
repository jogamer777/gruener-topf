import { useCallback, useEffect, useState } from 'react'
import { ApiRequestError, startWater, stopWater } from '../../api/client'
import { useDeviceState } from '../../hooks/useDeviceState'
import { TANK_EMPTY_ML } from '../../lib/health'

/** So lange (ms) bleibt „Fertig gegossen“ stehen, danach zurück zur Ruhe (Spec 3.5: 3 s). */
const DONE_MS = 3000
/** So lange (ms) bleibt eine Fehlermeldung stehen. */
const MESSAGE_MS = 5000

export type WateringPhase = 'idle' | 'running' | 'done'

/** Fehlertext für die Anzeige (Statuscodes laut docs/api.md: 403 Pumpe aus, 409 Tank leer, 429 Pause/Budget). */
function friendlyMessage(e: unknown): string {
  if (e instanceof ApiRequestError) {
    if (e.status === 403) return 'Pumpe ist ausgeschaltet. Im Admin-Modus einschalten.'
    if (e.status === 409) return 'Tank ist leer. Bitte Wasser auffüllen.'
    if (e.status === 429) return 'Bitte kurz warten, der Topf gießt gleich wieder.'
    if (e.status === 0) return 'Topf nicht erreichbar.'
    return e.message
  }
  return 'Gießen ist gerade nicht möglich.'
}

/**
 * Gießen gegen den Topf: Zustand (Ruhe / Läuft / Fertig), Fortschritt aus `pumpRemainingS`,
 * Sperre aus `waterLockS`, leerer Tank, Start und Stopp mit freundlichen Fehlertexten.
 *
 * Nutzt `startWater`/`stopWater` aus `api/client` statt `water()` des Hooks `useTopf`, weil dieses
 * Fehler schluckt und der Statuscode (409/429) für die Meldung gebraucht wird; danach `refresh()`.
 * Die Pumpe läuft nie ohne Zeitlimit: die Firmware begrenzt auf eine Portion (docs/api.md).
 */
export function useWatering() {
  const { state, offline, refresh } = useDeviceState()
  const pumpOn = state?.pumpOn ?? false
  const remainingS = state?.pumpRemainingS ?? 0

  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [prevOn, setPrevOn] = useState(pumpOn)
  const [totalS, setTotalS] = useState(0)

  // Zustandswechsel der Pumpe auswerten (Anpassung während des Renderns statt Effekt)
  if (pumpOn !== prevOn) {
    setPrevOn(pumpOn)
    if (pumpOn) {
      setDone(false)
      setTotalS(remainingS)
    } else if (prevOn) {
      setDone(true)
      setTotalS(0)
    }
  } else if (pumpOn && remainingS > totalS) {
    setTotalS(remainingS)
  }

  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(false), DONE_MS)
    return () => clearTimeout(timer)
  }, [done])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [message])

  const phase: WateringPhase = pumpOn ? 'running' : done ? 'done' : 'idle'
  const lockS = pumpOn ? 0 : (state?.waterLockS ?? 0)
  const tankEmpty = state !== null && state.tankMl < TANK_EMPTY_ML
  const progress = totalS > 0 ? 1 - remainingS / totalS : 0
  // v1.3: Vorführgerät – ohne Admin-Freigabe gießt der Topf nie (fehlt das Feld, ältere Firmware: freigegeben)
  const pumpDisabled = state?.pumpEnabled === false
  const canStart = state !== null && !offline && !busy && !pumpOn && lockS === 0 && !tankEmpty && !pumpDisabled

  /** Startet eine Portion. `true`, wenn der Topf zugesagt hat. */
  const start = useCallback(async (): Promise<boolean> => {
    setBusy(true)
    setMessage(null)
    try {
      await startWater()
      await refresh()
      return true
    } catch (e) {
      setMessage(friendlyMessage(e))
      await refresh()
      return false
    } finally {
      setBusy(false)
    }
  }, [refresh])

  const stop = useCallback(async () => {
    setBusy(true)
    try {
      await stopWater()
      await refresh()
    } catch (e) {
      setMessage(friendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }, [refresh])

  return { state, offline, phase, progress, remainingS, lockS, tankEmpty, pumpDisabled, canStart, busy, message, start, stop }
}
