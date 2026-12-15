import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  adminConfig,
  adminEvent,
  adminFillTank,
  adminLedTest,
  adminLogin,
  adminLogout,
  adminReset,
  adminSim,
  ApiRequestError,
  getAdminState,
  getAdminToken,
  subscribeAdminToken,
} from './client'
import { POLL_INTERVAL_MS } from './types'
import type {
  AdminConfigPatch,
  AdminEventName,
  AdminResetScope,
  AdminSimPatch,
  AdminState,
} from './types'

export interface UseAdmin {
  /** Ein Admin-Token ist vorhanden (es kann abgelaufen sein; bei der nächsten Antwort 401 wird es verworfen). */
  loggedIn: boolean
  /** Letzter Admin-State (echte + simulierte Werte, Kalibrierung), `null` vor der ersten Antwort. */
  admin: AdminState | null
  /** Letzter Fehler einer Admin-Aktion (z. B. 401 falsche PIN mit `attemptsLeft`, 423 mit `retryAfterS`). */
  error: ApiRequestError | null
  /** Eine Aktion läuft gerade. */
  busy: boolean
  /** Meldet mit der PIN an. `true` bei Erfolg, sonst steht der Grund in `error`. */
  login: (pin: string) => Promise<boolean>
  logout: () => Promise<void>
  /** Faktoren simulieren (`null` = zurück auf echt). */
  sim: (patch: AdminSimPatch) => Promise<boolean>
  event: (name: AdminEventName) => Promise<boolean>
  config: (patch: AdminConfigPatch) => Promise<boolean>
  reset: (scope?: AdminResetScope) => Promise<boolean>
  fillTank: () => Promise<boolean>
  ledTest: () => Promise<boolean>
  refresh: () => Promise<void>
}

function toError(e: unknown): ApiRequestError {
  return e instanceof ApiRequestError ? e : new ApiRequestError('Unbekannter Fehler', 0)
}

/**
 * Zugriff auf den Admin-Modus (v1.2). Pollt `GET /api/admin/state` alle 2 s, solange angemeldet.
 * Nutzt ein eigenes Polling, unabhängig von `useTopf()`: den normalen `GET /api/state` (inkl. `sim`/`notice`)
 * liefert weiter `useDeviceState()`.
 */
export function useAdmin(): UseAdmin {
  const token = useSyncExternalStore(subscribeAdminToken, getAdminToken, getAdminToken)
  const loggedIn = token !== null
  const [admin, setAdmin] = useState<AdminState | null>(null)
  const [error, setError] = useState<ApiRequestError | null>(null)
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await getAdminState()
      if (alive.current) setAdmin(next)
    } catch (e) {
      if (alive.current) setError(toError(e))
    }
  }, [])

  useEffect(() => {
    if (!loggedIn) return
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
  }, [loggedIn, refresh])

  /** Führt eine Aktion aus, die den neuen Admin-State liefert. */
  const run = useCallback(async (action: () => Promise<AdminState>): Promise<boolean> => {
    setBusy(true)
    try {
      const next = await action()
      if (alive.current) {
        setAdmin(next)
        setError(null)
      }
      return true
    } catch (e) {
      if (alive.current) setError(toError(e))
      return false
    } finally {
      if (alive.current) setBusy(false)
    }
  }, [])

  const login = useCallback(async (pin: string) => {
    setBusy(true)
    try {
      await adminLogin(pin)
      if (alive.current) setError(null)
      return true
    } catch (e) {
      if (alive.current) setError(toError(e))
      return false
    } finally {
      if (alive.current) setBusy(false)
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await adminLogout()
    } catch {
      // Token ist lokal ohnehin verworfen
    }
    if (alive.current) {
      setAdmin(null)
      setError(null)
    }
  }, [])

  const ledTest = useCallback(async () => {
    setBusy(true)
    try {
      await adminLedTest()
      if (alive.current) setError(null)
      return true
    } catch (e) {
      if (alive.current) setError(toError(e))
      return false
    } finally {
      if (alive.current) setBusy(false)
    }
  }, [])

  return {
    loggedIn,
    // Nach Logout oder abgelaufenem Token (401) gibt es keinen State mehr
    admin: loggedIn ? admin : null,
    error,
    busy,
    login,
    logout,
    sim: (patch) => run(() => adminSim(patch)),
    event: (name) => run(() => adminEvent(name)),
    config: (patch) => run(() => adminConfig(patch)),
    reset: (scope) => run(() => adminReset(scope)),
    fillTank: () => run(adminFillTank),
    ledTest,
    refresh,
  }
}
