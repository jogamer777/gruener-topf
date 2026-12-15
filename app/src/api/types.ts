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

/** Faktoren, die der Admin-Modus simulieren kann (v1.2; `appOffline` ab v1.3). */
export type SimField = 'moisturePct' | 'tankMl' | 'tempC' | 'health' | 'sensorOffline' | 'localMinutes' | 'appOffline'

/** `sim` in GET /api/state (v1.2): ist mindestens ein Faktor simuliert? */
export interface SimInfo {
  active: boolean
  fields: SimField[]
  /** (v1.3) Admin-Schalter „Demo-Hinweis“ für alle Handys; fehlt das Feld (ältere Firmware), gilt `true`. */
  hint?: boolean
}

/** Namen der Ereignis-Presets (POST /api/admin/event); zugleich `kind` einer Mitteilung. */
export type AdminEventName =
  | 'tank_warning'
  | 'tank_empty'
  | 'thirsty'
  | 'critical'
  | 'stable'
  | 'watered'
  | 'notify_test'
  | 'sensor_offline'

/** Mitteilung für die App (v1.2): `seq` steigt bei jedem Ereignis, ca. 20 s lang sichtbar. */
export interface Notice {
  seq: number
  kind: AdminEventName
}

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
  /** (v1.3) Pumpe im Admin-Modus freigegeben; nach jedem Neustart `false`. Fehlt (ältere Firmware) = freigegeben. */
  pumpEnabled?: boolean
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
  /** (v1.2) `false` = Bodenfeuchte nicht verwertbar (simulierter Sensor-Ausfall); `moisturePct` bleibt eine Zahl. */
  moistureValid: boolean
  /** (v1.2) Simulation aktiv? Die Werte oben sind dann die simulierten. */
  sim: SimInfo
  /** (v1.2) Jüngstes Ereignis (höchstens ca. 20 s lang), sonst null. Einmal je `seq` anzeigen. */
  notice: Notice | null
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

/** Body für POST /api/time. */
export interface TimePayload {
  /** Millisekunden seit 1970-01-01 UTC */
  epochMs: number
  /** Abweichung der Handy-Zeitzone von UTC in Minuten (Mitteleuropa Winter: 60) */
  utcOffsetMin: number
}

/** Antwort von POST /api/admin/login (v1.2). */
export interface AdminLoginResult {
  ok: true
  token: string
  expiresInS: number
}

/** Teilmenge für POST /api/admin/sim; `null` = Faktor zurück auf echt. */
export interface AdminSimPatch {
  moisturePct?: number | null
  tankMl?: number | null
  tempC?: number | null
  health?: number | null
  sensorOffline?: boolean | null
  localMinutes?: number | null
  /** (v1.3) alle Apps zeigen den Topf als offline */
  appOffline?: boolean | null
}

/** Teilmenge für POST /api/admin/config (Kalibrierung, in Preferences gespeichert). */
export interface AdminConfig {
  moistureDryRaw: number
  moistureWetRaw: number
  mlPerSecond: number
  ledMaxMa: number
  waterThresholdPct: number
}

/** (v1.3) Anzeige-Schalter am Topf (in Preferences, `reset config` stellt sie auf `true`). */
export interface AdminDisplay {
  /** Ring pulsiert bei „alles gut“; `false` = ruhig grün. */
  ringIdlePulse: boolean
  /** Apps zeigen „Demo-Modus aktiv“ (gilt für alle Handys). */
  demoHint: boolean
  /** Pumpe freigegeben (App, Taster, Automatik). Nicht gespeichert: nach jedem Neustart `false`. */
  pumpEnabled: boolean
}

export type AdminConfigPatch = Partial<AdminConfig & AdminDisplay>

/** (v1.3) Was der LED-Ring gerade zeigt, Reihenfolge = Vorrang (docs/api.md). */
export type RingMode = 'test' | 'pump' | 'flash' | 'level' | 'empty' | 'sensor' | 'critical' | 'dry' | 'low' | 'ok'

/** GET /api/admin/state und Antwort aller Admin-POSTs (außer login/logout/led-test). */
export interface AdminState {
  /** Restgültigkeit des Tokens in s. */
  expiresInS: number
  /** Echte Werte ohne Simulation. */
  real: {
    moisturePct: number
    rawMoisture: number
    tankMl: number
    tankPct: number
    tempC: number | null
    health: number
    timeSet: boolean
    localMinutes: number | null
  }
  /** Simulierte Werte; `null` = Faktor ist echt. */
  sim: SimInfo & {
    moisturePct: number | null
    tankMl: number | null
    tempC: number | null
    health: number | null
    sensorOffline: boolean
    localMinutes: number | null
    /** (v1.3) */
    appOffline?: boolean
  }
  /** Kalibrierung; die Anzeige-Schalter fehlen bei Firmware vor v1.3. */
  config: AdminConfig & Partial<AdminDisplay>
  /** Automatisches Gießen ist gesperrt, solange `sim.active`. */
  autoWaterBlocked: boolean
  /** (v1.3) Anzeige des LED-Rings; fehlt bei älterer Firmware. */
  ring?: RingMode
}

export type AdminResetScope = 'sim' | 'config' | 'all'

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

/** Wertebereiche der Kalibrierung (Firmware klemmt genauso; `ledMaxMa` 500 ist die harte Obergrenze). */
export const ADMIN_CONFIG_LIMITS: Record<keyof AdminConfig, { min: number; max: number }> = {
  moistureDryRaw: { min: 0, max: 4095 },
  moistureWetRaw: { min: 0, max: 4095 },
  mlPerSecond: { min: 2, max: 20 },
  ledMaxMa: { min: 50, max: 500 },
  waterThresholdPct: { min: 0, max: 100 },
}

/** Werkseinstellung der Kalibrierung (wie `firmware/topf/config.h`). */
export const ADMIN_CONFIG_DEFAULTS: AdminConfig = {
  moistureDryRaw: 2800,
  moistureWetRaw: 1300,
  mlPerSecond: 10,
  ledMaxMa: 500,
  waterThresholdPct: 35,
}

/** `moistureDryRaw` muss mindestens so weit über `moistureWetRaw` liegen, sonst 400. */
export const ADMIN_MIN_RAW_SPAN = 200

/** Wertebereiche der Simulation (Firmware klemmt genauso; `tankMl` bis `tankCapacityMl`). */
export const ADMIN_SIM_LIMITS = {
  moisturePct: { min: 0, max: 100 },
  tempC: { min: -10, max: 60 },
  health: { min: 0, max: 100 },
  localMinutes: { min: 0, max: 1439 },
} as const

/** Gültige PIN-Länge (Ziffern). */
export const ADMIN_PIN_LENGTH = { min: 4, max: 8 } as const

/** Maximale Gießdauer in Sekunden (Firmware begrenzt hart). */
export const MAX_WATER_SECONDS = 10

/** Lichtplan-Zeiten: 0–1439 Minuten seit Mitternacht. */
export const LIGHT_MIN_LIMITS = { min: 0, max: 1439 } as const

/** Polling-Intervall der App in Millisekunden. */
export const POLL_INTERVAL_MS = 2000
