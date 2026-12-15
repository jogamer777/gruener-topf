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

/** Lichtplan der Leuchtstäbe (v1.1). Zeiten = lokale Minuten seit Mitternacht (0–1439). */
export interface LightPlan {
  enabled: boolean
  fromMin: number
  toMin: number
  /** Lichtphase gerade aktiv (nur Plan; „immer an“, solange `timeSet` false ist). */
  on: boolean
}

/** Teilmenge für POST /api/light. */
export type LightPatch = Partial<Pick<LightPlan, 'enabled' | 'fromMin' | 'toMin'>>

export interface TopfState {
  fw: string
  uptimeS: number
  moisturePct: number
  rawMoisture: number
  tankMl: number
  tankCapacityMl: number
  /** Menge pro Gießvorgang in ml (Lite: 60). */
  portionMl: number
  tankPct: number
  tempC: number | null
  tempSource: 'chip' | 'none'
  health: number
  pumpOn: boolean
  /** Restlaufzeit der Pumpe in s (0 = aus). */
  pumpRemainingS: number
  /** Sekunden bis wieder gegossen werden darf (Mindestpause/Budget), 0 = jetzt möglich. */
  waterLockS: number
  /** Minuten seit dem letzten Gießen; null = seit dem Einschalten nicht gegossen. */
  lastWateredAgoMin: number | null
  lastWateredMl: number | null
  /** Uhrzeit vom Handy gesetzt? Nach Neustart des Topfs wieder false. */
  timeSet: boolean
  /** Lokale Uhrzeit des Topfs in Minuten seit Mitternacht, null solange `timeSet` false ist. */
  localMinutes: number | null
  light: LightPlan
  settings: Settings
}

export interface WaterResult {
  ok: boolean
  pumpOn: boolean
  /** Geplante Laufzeit in s und Menge in ml (v1.1, bei laufender Pumpe nicht vorhanden). */
  seconds?: number
  ml?: number
}

export type WaterSource = 'app' | 'button' | 'auto'

/** GET /api/history (v1.1): Kurzzeitverlauf aus dem RAM des Topfs. */
export interface HistoryResponse {
  /** Abstand der Messpunkte in s (300). */
  intervalS: number
  /** Alter des jüngsten Punkts in s, null wenn leer. */
  sampleAgoS: number | null
  /** Bodenfeuchte in %, ältester zuerst, höchstens 48 Punkte. */
  moisture: number[]
  /** Letzte bis zu 8 Gießvorgänge, älteste zuerst. */
  waterings: { agoMin: number; ml: number; source: WaterSource }[]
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

/** Lichtplan-Zeiten: 0–1439 Minuten seit Mitternacht. */
export const LIGHT_MIN_LIMITS = { min: 0, max: 1439 } as const

/** Polling-Intervall der App in Millisekunden. */
export const POLL_INTERVAL_MS = 2000
