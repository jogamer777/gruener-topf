import type {
  AdminConfigPatch,
  AdminEventName,
  AdminLoginResult,
  AdminResetScope,
  AdminSimPatch,
  AdminState,
  HistoryResponse,
  LightPatch,
  SettingsPatch,
  TopfState,
  WaterResult,
} from './types'

const REQUEST_TIMEOUT_MS = 4000

/** Fehler der API; `status` ist 0 bei Netzwerkfehler/Timeout. */
export class ApiRequestError extends Error {
  readonly status: number
  /** Nur bei falscher Admin-PIN (401): verbleibende Versuche vor der Sperre. */
  readonly attemptsLeft?: number
  /** Bei 423 (Admin gesperrt) und 429 (Gießen gesperrt): Wartezeit in Sekunden. */
  readonly retryAfterS?: number

  constructor(message: string, status: number, extra: { attemptsLeft?: number; retryAfterS?: number } = {}) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.attemptsLeft = extra.attemptsLeft
    this.retryAfterS = extra.retryAfterS
  }
}

// ---------- Admin-Token (v1.2) ----------
// Das Token lebt im Speicher und in `sessionStorage` (übersteht Neuladen, nicht das Schließen des Tabs).
// Es steht nie im Quelltext; die PIN wird nirgends gespeichert.
const TOKEN_STORAGE_KEY = 'topf.admin.token'

function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

let adminToken: string | null = readStoredToken()
const tokenListeners = new Set<() => void>()

function setAdminToken(token: string | null) {
  if (token === adminToken) return
  adminToken = token
  try {
    if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // sessionStorage nicht verfügbar: das Token bleibt im Speicher
  }
  tokenListeners.forEach((l) => l())
}

/** Aktuelles Admin-Token (nur für `fetch`-Header gedacht), `null` wenn nicht angemeldet. */
export const getAdminToken = () => adminToken

/** Ist ein Admin-Token vorhanden? (Es kann trotzdem abgelaufen sein; dann antwortet der Topf mit 401.) */
export const hasAdminToken = () => adminToken !== null

/** Meldet Änderungen des Tokens (Login, Logout, 401). Für `useSyncExternalStore`. */
export function subscribeAdminToken(listener: () => void): () => void {
  tokenListeners.add(listener)
  return () => {
    tokenListeners.delete(listener)
  }
}

/** Verwirft das Token lokal (ohne den Topf zu fragen). */
export const clearAdminToken = () => setAdminToken(null)

function numberField(data: unknown, key: string): number | undefined {
  if (data && typeof data === 'object' && key in data) {
    const v = (data as Record<string, unknown>)[key]
    if (typeof v === 'number' && Number.isFinite(v)) return v
  }
  return undefined
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST',
  body?: unknown,
  opts: { admin?: boolean } = {},
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const headers: Record<string, string> = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (opts.admin && adminToken) headers['X-Admin-Token'] = adminToken
    const res = await fetch(path, {
      method,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      cache: 'no-store',
    })
    let data: unknown = null
    try {
      data = await res.json()
    } catch {
      // Antwort ohne gültiges JSON
    }
    if (!res.ok) {
      const msg =
        data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
          ? data.error
          : `HTTP ${res.status}`
      // Admin-Token abgelaufen oder ungültig: lokal verwerfen, die Oberfläche fragt die PIN erneut
      if (opts.admin && res.status === 401) setAdminToken(null)
      throw new ApiRequestError(msg, res.status, {
        attemptsLeft: numberField(data, 'attemptsLeft'),
        retryAfterS: numberField(data, 'retryAfterS'),
      })
    }
    if (data === null) throw new ApiRequestError('Ungültige Antwort vom Topf', res.status)
    return data as T
  } catch (e) {
    if (e instanceof ApiRequestError) throw e
    const msg = e instanceof DOMException && e.name === 'AbortError' ? 'Zeitüberschreitung' : 'Topf nicht erreichbar'
    throw new ApiRequestError(msg, 0)
  } finally {
    clearTimeout(timer)
  }
}

export const getState = () => request<TopfState>('/api/state', 'GET')

export const postSettings = (patch: SettingsPatch) =>
  request<TopfState>('/api/settings', 'POST', patch)

/** Ohne `seconds`: eine Portion (`portionMl`, v1.1). Mit `seconds`: v1-Verhalten (max. 10 s). */
export const startWater = (seconds?: number) =>
  request<WaterResult>('/api/water', 'POST', seconds === undefined ? {} : { seconds })

export const stopWater = () => request<WaterResult>('/api/water/stop', 'POST')

export const refillTank = () => request<TopfState>('/api/tank/refill', 'POST')

/** Sendet die Handy-Uhrzeit an den Topf (v1.1). Liefert den neuen State. */
export const sendTime = (now: Date = new Date()) =>
  request<TopfState>('/api/time', 'POST', {
    epochMs: now.getTime(),
    utcOffsetMin: -now.getTimezoneOffset(),
  })

/** Lichtplan ändern (v1.1). Zeiten in Minuten seit Mitternacht, Firmware klemmt auf 0–1439. */
export const setLight = (patch: LightPatch) => request<TopfState>('/api/light', 'POST', patch)

/** Kurzzeitverlauf (Bodenfeuchte, letzte Gießvorgänge), v1.1. */
export const getHistory = () => request<HistoryResponse>('/api/history', 'GET')

// ---------- Admin-Modus (v1.2, docs/api.md) ----------

/**
 * Meldet mit der PIN an und merkt das Token. Fehler: `ApiRequestError` mit `status` 401 (`attemptsLeft`),
 * 423 (gesperrt, `retryAfterS`) oder 0 (nicht erreichbar). Die PIN wird nicht gespeichert.
 */
export async function adminLogin(pin: string): Promise<AdminLoginResult> {
  const res = await request<AdminLoginResult>('/api/admin/login', 'POST', { pin })
  setAdminToken(res.token)
  return res
}

/** Meldet ab. Das Token wird lokal auch dann verworfen, wenn der Topf nicht antwortet. */
export async function adminLogout(): Promise<void> {
  try {
    await request<{ ok: boolean }>('/api/admin/logout', 'POST', undefined, { admin: true })
  } finally {
    setAdminToken(null)
  }
}

/** Echte und simulierte Werte, Kalibrierung. */
export const getAdminState = () => request<AdminState>('/api/admin/state', 'GET', undefined, { admin: true })

/** Faktoren simulieren; `null` = zurück auf echt. */
export const adminSim = (patch: AdminSimPatch) =>
  request<AdminState>('/api/admin/sim', 'POST', patch, { admin: true })

/** Ereignis-Preset auslösen (setzt Sim-Felder und löst eine Mitteilung aus). */
export const adminEvent = (name: AdminEventName) =>
  request<AdminState>('/api/admin/event', 'POST', { name }, { admin: true })

/** Kalibrierung ändern (Firmware klemmt auf die Wertebereiche, siehe `ADMIN_CONFIG_LIMITS`). */
export const adminConfig = (patch: AdminConfigPatch) =>
  request<AdminState>('/api/admin/config', 'POST', patch, { admin: true })

/** Zurück auf echt (`sim`), Werkseinstellung (`config`) oder beides (`all`, Standard). */
export const adminReset = (scope: AdminResetScope = 'all') =>
  request<AdminState>('/api/admin/reset', 'POST', { scope }, { admin: true })

/** Echten (und ggf. simulierten) Tank auf voll setzen. */
export const adminFillTank = () => request<AdminState>('/api/admin/tank/fill', 'POST', undefined, { admin: true })

/** LED-Farbdurchlauf (5 s, unter dem LED-Stromlimit). */
export const adminLedTest = () =>
  request<{ ok: boolean; durationS: number }>('/api/admin/led-test', 'POST', undefined, { admin: true })
