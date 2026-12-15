// Typen für den API-Vertrag, siehe docs/api.md

export type SettingKey = 'rimlight' | 'moisture' | 'temperature'

export interface Setting {
  value: number
  auto: boolean
}

export type Settings = Record<SettingKey, Setting>

/** Teilweise Einstellungen für POST /api/settings. */
export type SettingsPatch = {
  [K in SettingKey]?: Partial<Setting>
}

export interface TopfState {
  fw: string
  uptimeS: number
  moisturePct: number
  rawMoisture: number
  tankMl: number
  tankCapacityMl: number
  tankPct: number
  tempC: number | null
  tempSource: 'chip' | 'none'
  health: number
  pumpOn: boolean
  settings: Settings
}

export interface WaterResult {
  ok: boolean
  pumpOn: boolean
}

/** Body für POST /api/time (Platzhalter, Vertrag folgt von Agent F). */
export interface TimePayload {
  /** Millisekunden seit 1970-01-01 UTC */
  epochMs: number
  /** Abweichung der Handy-Zeitzone von UTC in Minuten (Mitteleuropa Winter: 60) */
  utcOffsetMin: number
}

export interface ApiError {
  ok: false
  error: string
}

/** Wertebereiche der Einstellungen (Firmware begrenzt serverseitig genauso). */
export const SETTING_LIMITS: Record<SettingKey, { min: number; max: number }> = {
  rimlight: { min: 0, max: 100 },
  moisture: { min: 0, max: 100 },
  temperature: { min: 10, max: 35 },
}

/** Maximale Gießdauer in Sekunden (Firmware begrenzt hart). */
export const MAX_WATER_SECONDS = 10

/** Polling-Intervall der App in Millisekunden. */
export const POLL_INTERVAL_MS = 2000
