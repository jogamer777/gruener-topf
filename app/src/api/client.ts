import type { SettingsPatch, TimePayload, TopfState, WaterResult } from './types'

const REQUEST_TIMEOUT_MS = 4000

/** Fehler der API; `status` ist 0 bei Netzwerkfehler/Timeout. */
export class ApiRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

async function request<T>(path: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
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
      throw new ApiRequestError(msg, res.status)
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

export const startWater = (seconds: number) =>
  request<WaterResult>('/api/water', 'POST', { seconds })

export const stopWater = () => request<WaterResult>('/api/water/stop', 'POST')

export const refillTank = () => request<TopfState>('/api/tank/refill', 'POST')

/**
 * Handy-Uhrzeit an den Topf schicken (er hat keine Uhr, nötig für den Lichtplan).
 * Platzhalter: `POST /api/time` ergänzt Agent F im Vertrag (docs/api.md). Bis dahin
 * antwortet der Topf mit 404 – der Aufrufer ignoriert Fehler still.
 */
export const sendTime = () => {
  const payload: TimePayload = {
    epochMs: Date.now(),
    utcOffsetMin: -new Date().getTimezoneOffset(),
  }
  return request<unknown>('/api/time', 'POST', payload)
}
