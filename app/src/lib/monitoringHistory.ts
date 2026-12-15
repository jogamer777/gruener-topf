/*
 * Von der App selbst gesammelte Verläufe (nicht im Topf, docs/api.md „Was die App selbst sammelt“):
 *  - Healthbar je Tag (Mittelwert), für „Verlauf · letzte 7 Tage“ und den Trend
 *  - Bodenfeuchte alle 5 min (höchstens 48 Punkte = 4 h), Rückfall, wenn `GET /api/history` nicht erreichbar ist
 */
import { formatDayKey } from './monitoringFormat'
import { readJson, STORAGE_KEYS, writeJson } from './monitoringStorage'

const DAY_MS = 86_400_000
const KEEP_DAYS = 14
export const MOISTURE_LOG_INTERVAL_MS = 5 * 60_000
export const MOISTURE_LOG_MAX = 48

export interface HealthDay {
  /** Summe und Anzahl der Messungen des Tages (Mittelwert = sum / n) */
  sum: number
  n: number
}

export type HealthDays = Record<string, HealthDay>

export interface MoisturePoint {
  /** Zeitpunkt (ms) */
  t: number
  /** Bodenfeuchte in % */
  v: number
}

export function recordHealth(health: number, now: number = Date.now()): void {
  const days = readJson<HealthDays>(STORAGE_KEYS.healthDays, {})
  const key = formatDayKey(now)
  const day = days[key] ?? { sum: 0, n: 0 }
  days[key] = { sum: day.sum + health, n: day.n + 1 }
  // Nur die letzten Tage behalten
  const keep = new Set<string>()
  for (let i = 0; i < KEEP_DAYS; i += 1) keep.add(formatDayKey(now - i * DAY_MS))
  for (const k of Object.keys(days)) if (!keep.has(k)) delete days[k]
  writeJson(STORAGE_KEYS.healthDays, days)
}

export function readHealthDays(): HealthDays {
  return readJson<HealthDays>(STORAGE_KEYS.healthDays, {})
}

/** Mittelwerte der letzten 7 Tage (ältester zuerst, heute zuletzt); `null` = noch keine Daten für den Tag. */
export function lastSevenDays(days: HealthDays, now: number = Date.now()): Array<{ at: number; value: number | null }> {
  const out: Array<{ at: number; value: number | null }> = []
  for (let i = 6; i >= 0; i -= 1) {
    const at = now - i * DAY_MS
    const d = days[formatDayKey(at)]
    out.push({ at, value: d && d.n > 0 ? Math.round(d.sum / d.n) : null })
  }
  return out
}

/**
 * Trend: Heute gegenüber dem ältesten Tag der letzten 7 Tage mit Daten. `null`, solange es nur den heutigen Tag gibt.
 * `days` = Anzahl Tage dazwischen (7 und mehr = „seit letzter Woche“).
 */
export function healthTrend(series: Array<{ value: number | null }>): { diff: number; days: number } | null {
  const idx = series.map((s, i) => (s.value === null ? -1 : i)).filter((i) => i >= 0)
  if (idx.length < 2) return null
  const first = idx[0]
  const last = idx[idx.length - 1]
  const a = series[first].value
  const b = series[last].value
  if (a === null || b === null) return null
  return { diff: b - a, days: last - first }
}

export function recordMoisture(v: number, now: number = Date.now()): void {
  const log = readJson<MoisturePoint[]>(STORAGE_KEYS.moistureLog, [])
  const lastT = log.length > 0 ? log[log.length - 1].t : 0
  if (now - lastT < MOISTURE_LOG_INTERVAL_MS) return
  log.push({ t: now, v: Math.round(v) })
  writeJson(STORAGE_KEYS.moistureLog, log.slice(-MOISTURE_LOG_MAX))
}

export function readMoistureLog(): MoisturePoint[] {
  return readJson<MoisturePoint[]>(STORAGE_KEYS.moistureLog, [])
}
