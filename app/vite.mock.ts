import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

// Mock der Topf-API für die Entwicklung ohne Hardware. Vertrag: docs/api.md
// Einbindung: `mockApi()` ins plugins-Array der Vite-Konfiguration (nur im Dev-Server aktiv).

type Key = 'rimlight' | 'moisture' | 'temperature'

const LIMITS: Record<Key, { min: number; max: number }> = {
  rimlight: { min: 0, max: 100 },
  moisture: { min: 0, max: 100 },
  temperature: { min: 10, max: 35 },
}
const KEYS = Object.keys(LIMITS) as Key[]

// Werte wie firmware/topf/config.h (docs/api.md v1.1)
const TANK_CAPACITY_ML = 400
const PORTION_ML = 60
const MAX_WATER_S = 10
const MIN_PAUSE_MS = 5000
const BUDGET_ML = 240
const BUDGET_WINDOW_MS = 10 * 60 * 1000
const HISTORY_INTERVAL_MS = 300_000
const HISTORY_MAX = 48
const WATERINGS_MAX = 8
const MAX_BODY_BYTES = 512
const FW = '0.4.0-mock'

// ---------- Admin-Modus (v1.2, docs/api.md) ----------
// ACHTUNG: Test-PIN NUR für den Mock. Die echte PIN steht lokal in firmware/topf/config.local.h (gitignored).
const MOCK_ADMIN_PIN = '0000'
const TOKEN_TTL_MS = 30 * 60 * 1000
const MAX_TOKENS = 2
const MAX_ATTEMPTS = 3
const LOCK_MS = 30_000
const NOTICE_TTL_MS = 20_000
const LED_TEST_MS = 5000
const MIN_RAW_SPAN = 200

const EVENTS = [
  'tank_warning',
  'tank_empty',
  'thirsty',
  'critical',
  'stable',
  'watered',
  'notify_test',
  'sensor_offline',
] as const
type EventName = (typeof EVENTS)[number]

type SimField = 'moisturePct' | 'tankMl' | 'tempC' | 'health' | 'sensorOffline' | 'localMinutes' | 'appOffline'
const SIM_FIELDS: SimField[] = ['moisturePct', 'tankMl', 'tempC', 'health', 'sensorOffline', 'localMinutes', 'appOffline']
interface Sim {
  moisturePct: number | null
  tankMl: number | null
  tempC: number | null
  health: number | null
  sensorOffline: boolean
  localMinutes: number | null
  /** v1.3: alle Apps zeigen den Topf als offline (nur Anzeige) */
  appOffline: boolean
}
const emptySim = (): Sim => ({
  moisturePct: null,
  tankMl: null,
  tempC: null,
  health: null,
  sensorOffline: false,
  localMinutes: null,
  appOffline: false,
})

interface Config {
  moistureDryRaw: number
  moistureWetRaw: number
  mlPerSecond: number
  ledMaxMa: number
  waterThresholdPct: number
}
const DEFAULT_CONFIG: Config = {
  moistureDryRaw: 2800,
  moistureWetRaw: 1300,
  mlPerSecond: 10,
  ledMaxMa: 500,
  waterThresholdPct: 35,
}
const CONFIG_LIMITS: Record<keyof Config, { min: number; max: number }> = {
  moistureDryRaw: { min: 0, max: 4095 },
  moistureWetRaw: { min: 0, max: 4095 },
  mlPerSecond: { min: 2, max: 20 },
  ledMaxMa: { min: 50, max: 500 },
  waterThresholdPct: { min: 0, max: 100 },
}
/** v1.3: Anzeige-Schalter (am Gerät in Preferences, `reset config` stellt sie zurück) */
const DEFAULT_DISPLAY = { ringIdlePulse: true, demoHint: true }
type DisplayKey = keyof typeof DEFAULT_DISPLAY

/** v1.3: Ring-Anzeige wie sim::ringMode in firmware/topf/sim.h (Reihenfolge = Vorrang) */
type RingMode = 'test' | 'pump' | 'flash' | 'level' | 'empty' | 'sensor' | 'critical' | 'dry' | 'low' | 'ok'
const FLASH_MS = 1500
const LEVEL_MS = 5000

const DEFAULT_SETTINGS = {
  rimlight: { value: 100, auto: true },
  moisture: { value: 35, auto: true },
  temperature: { value: 22, auto: true },
}
const DEFAULT_LIGHT = { enabled: true, fromMin: 480, toMin: 1200 }

type WaterSource = 'app' | 'button' | 'auto'
interface Watering {
  endAt: number
  ml: number
  source: WaterSource
}

class MockTopf {
  private readonly startedAt = Date.now()
  private last = Date.now()
  private pumpUntil = 0
  private pumpStartedAt = 0
  private pumpPlannedMs = 0
  private moisture = 55
  private tankMl = 340
  private tick = 0
  private settings: Record<Key, { value: number; auto: boolean }> = {
    rimlight: { value: 60, auto: true },
    moisture: { value: 35, auto: true },
    temperature: { value: 22, auto: true },
  }
  // Uhrzeit (nur im RAM wie am Gerät): null = nicht gesetzt
  private clock: { offsetMs: number; utcOffsetMin: number } | null = null
  private light = { ...DEFAULT_LIGHT }
  // Admin-Modus (nur RAM): Simulation, Kalibrierung, Mitteilung, LED-Test
  private sim: Sim = emptySim()
  private cfg: Omit<Config, 'waterThresholdPct'> = {
    moistureDryRaw: DEFAULT_CONFIG.moistureDryRaw,
    moistureWetRaw: DEFAULT_CONFIG.moistureWetRaw,
    mlPerSecond: DEFAULT_CONFIG.mlPerSecond,
    ledMaxMa: DEFAULT_CONFIG.ledMaxMa,
  }
  private display = { ...DEFAULT_DISPLAY }
  /** v1.3: Admin-Freigabe der Pumpe, nicht gespeichert – nach jedem Start aus (wie die Firmware) */
  private pumpEnabled = false
  // v1.3: nach dem Start zufällig (wie die Firmware), damit Handys mit gemerktem seq nichts verschlucken
  private noticeSeq = Math.floor(Math.random() * 1_000_000)
  private flashUntil = 0
  private levelUntil = 0
  private noticeKind: EventName | null = null
  private noticeUntil = 0
  private ledTestUntil = 0
  // Gießen: Mindestpause, Budget (Token-Bucket), Protokoll
  private pauseUntil = 0
  private budgetMl = BUDGET_ML
  private budgetAt = Date.now()
  private waterings: Watering[] = []
  private samples: number[] = []
  private lastSampleAt = Date.now() - 60_000

  constructor() {
    // Demo-Verlauf: 36 Punkte (3 h), leicht fallende Bodenfeuchte
    for (let i = 0; i < 36; i++) this.samples.push(clampInt(58 - i * 0.1 + Math.sin(i / 3) * 1.5, 0, 100))
    this.waterings.push({ endAt: Date.now() - 125 * 60_000, ml: PORTION_ML, source: 'auto' })
  }

  /** Simulation bis jetzt fortschreiben (ohne Timer, die Pumpe endet exakt zur Zeit). */
  private step() {
    const now = Date.now()
    const dt = (now - this.last) / 1000
    this.last = now
    this.tick += 1
    const pumpS = Math.max(0, Math.min(now, this.pumpUntil) - (now - dt * 1000)) / 1000
    if (pumpS > 0) {
      this.tankMl = Math.max(0, this.tankMl - pumpS * this.cfg.mlPerSecond)
      if (this.sim.tankMl !== null) this.sim.tankMl = Math.max(0, this.sim.tankMl - pumpS * this.cfg.mlPerSecond)
      this.moisture = Math.min(100, this.moisture + pumpS * 2.5)
      if (this.tankMl <= 0) this.pumpUntil = Math.min(this.pumpUntil, now)
    }
    // langsames Austrocknen
    this.moisture = Math.max(0, this.moisture - dt * 0.02)
    // Gießbudget füllt sich gleichmäßig wieder auf
    this.budgetMl = Math.min(BUDGET_ML, this.budgetMl + ((now - this.budgetAt) / BUDGET_WINDOW_MS) * BUDGET_ML)
    this.budgetAt = now
    // Pumpenende verbuchen
    if (this.pumpStartedAt > 0 && now >= this.pumpUntil) this.finishWatering(this.pumpUntil)
    // Verlaufspunkt alle 5 min
    while (now - this.lastSampleAt >= HISTORY_INTERVAL_MS) {
      this.lastSampleAt += HISTORY_INTERVAL_MS
      this.samples.push(clampInt(this.moisture, 0, 100))
      if (this.samples.length > HISTORY_MAX) this.samples.shift()
    }
  }

  private source: WaterSource = 'app'

  private finishWatering(endAt: number) {
    const ms = Math.min(endAt, Date.now()) - this.pumpStartedAt
    this.waterings.push({ endAt, ml: Math.round((Math.max(0, ms) / 1000) * this.cfg.mlPerSecond), source: this.source })
    if (this.waterings.length > WATERINGS_MAX) this.waterings.shift()
    this.pumpStartedAt = 0
    this.pauseUntil = endAt + MIN_PAUSE_MS
    this.levelUntil = Math.max(this.levelUntil, endAt + LEVEL_MS)   // danach 5 s Füllstand
  }

  private get lockS() {
    const now = Date.now()
    let waitMs = Math.max(0, this.pauseUntil - now)
    if (this.budgetMl < PORTION_ML) {
      waitMs = Math.max(waitMs, ((PORTION_ML - this.budgetMl) / BUDGET_ML) * BUDGET_WINDOW_MS)
    }
    return Math.ceil(waitMs / 1000)
  }

  /** Echte Uhrzeit (von der App gesendet), ohne Simulation. */
  private get realLocalMinutes(): number | null {
    if (!this.clock) return null
    const localMs = Date.now() + this.clock.offsetMs + this.clock.utcOffsetMin * 60_000
    return Math.floor(localMs / 60_000) % 1440
  }

  /** Wirksame Uhrzeit: simulierte (fest) oder echte. */
  private get localMinutes(): number | null {
    return this.sim.localMinutes ?? this.realLocalMinutes
  }

  private get lightOn() {
    const m = this.localMinutes
    const { enabled, fromMin, toMin } = this.light
    if (!enabled || m === null || fromMin === toMin) return true
    return fromMin < toMin ? m >= fromMin && m < toMin : m >= fromMin || m < toMin
  }

  /** Kurzzeitverlauf (GET /api/history). */
  history() {
    this.step()
    const now = Date.now()
    return {
      intervalS: HISTORY_INTERVAL_MS / 1000,
      sampleAgoS: this.samples.length ? Math.round((now - this.lastSampleAt) / 1000) : null,
      moisture: [...this.samples],
      waterings: this.waterings.map((w) => ({
        agoMin: Math.max(0, Math.floor((now - w.endAt) / 60_000)),
        ml: w.ml,
        source: w.source,
      })),
    }
  }

  /** Gibt eine Fehlermeldung zurück oder null bei Erfolg. */
  setTime(body: unknown): string | null {
    if (!isObject(body)) return 'Body muss ein JSON-Objekt sein'
    const { epochMs, utcOffsetMin } = body
    if (typeof epochMs !== 'number' || !Number.isFinite(epochMs)) return '„epochMs“ muss eine Zahl sein'
    if (typeof utcOffsetMin !== 'number' || !Number.isFinite(utcOffsetMin)) return '„utcOffsetMin“ muss eine Zahl sein'
    if (epochMs < 1577836800000 || epochMs > 4102444800000) return '„epochMs“ liegt außerhalb 2020–2100'
    this.clock = { offsetMs: epochMs - Date.now(), utcOffsetMin: clampInt(utcOffsetMin, -720, 840) }
    return null
  }

  setLight(body: unknown): string | null {
    if (!isObject(body)) return 'Body muss ein JSON-Objekt sein'
    const next = { ...this.light }
    if (body.enabled !== undefined) {
      if (typeof body.enabled !== 'boolean') return '„enabled“ muss true oder false sein'
      next.enabled = body.enabled
    }
    for (const k of ['fromMin', 'toMin'] as const) {
      const v = body[k]
      if (v === undefined) continue
      if (typeof v !== 'number' || !Number.isFinite(v)) return `„${k}“ muss eine Zahl sein`
      next[k] = clampInt(v, 0, 1439)
    }
    this.light = next
    return null
  }

  private get pumpOn() {
    return Date.now() < this.pumpUntil
  }

  /** Wie die Firmware: 70 % Bodenfeuchte relativ zur Schwelle, 30 % Tank. */
  private healthOf(moisturePct: number, tankPct: number) {
    const target = Math.max(1, this.settings.moisture.value)
    return clampInt(0.7 * Math.min(100, (moisturePct * 100) / target) + 0.3 * tankPct, 0, 100)
  }

  /** Echte Werte (ohne Simulation) für GET /api/admin/state und als Basis von state(). */
  private real() {
    const t = (Date.now() - this.startedAt) / 1000
    const wobble = (period: number, amp: number) => Math.sin((t / period) * 2 * Math.PI) * amp
    const moisturePct = clampInt(this.moisture + wobble(17, 0.8), 0, 100)
    const tankPct = clampInt((this.tankMl / TANK_CAPACITY_ML) * 100, 0, 100)
    const span = this.cfg.moistureDryRaw - this.cfg.moistureWetRaw
    return {
      t,
      moisturePct,
      rawMoisture: Math.round(this.cfg.moistureDryRaw - (moisturePct / 100) * span + wobble(5, 6)),
      tankMl: round1(this.tankMl),
      tankPct,
      tempC: round1(24 + wobble(41, 1.2) + wobble(7, 0.2)),
      health: this.healthOf(moisturePct, tankPct),
      timeSet: this.clock !== null,
      localMinutes: this.realLocalMinutes,
    }
  }

  private get simFields(): SimField[] {
    return SIM_FIELDS.filter((f) => (f === 'sensorOffline' || f === 'appOffline' ? this.sim[f] : this.sim[f] !== null))
  }

  private get simActive() {
    return this.simFields.length > 0
  }

  /** Wirksamer Tank (simuliert oder echt). */
  private get effTankMl() {
    return this.sim.tankMl ?? this.tankMl
  }

  state() {
    this.step()
    const r = this.real()
    const now = Date.now()
    const last = this.waterings[this.waterings.length - 1]
    const moisturePct = this.sim.moisturePct ?? r.moisturePct
    const tankMl = round1(this.effTankMl)
    const tankPct = clampInt((tankMl / TANK_CAPACITY_ML) * 100, 0, 100)
    const health = this.sim.health ?? this.healthOf(moisturePct, tankPct)
    const notice = now < this.noticeUntil && this.noticeKind ? { seq: this.noticeSeq, kind: this.noticeKind } : null
    return {
      fw: FW,
      uptimeS: Math.floor(r.t),
      moisturePct,
      rawMoisture: this.sim.sensorOffline ? 0 : r.rawMoisture,
      tankMl,
      tankCapacityMl: TANK_CAPACITY_ML,
      portionMl: PORTION_ML,
      tankPct,
      tempC: this.sim.tempC ?? r.tempC,
      tempSource: 'chip' as const,
      health,
      pumpOn: this.pumpOn,
      pumpEnabled: this.pumpEnabled,
      pumpRemainingS: this.pumpOn ? Math.ceil((this.pumpUntil - now) / 1000) : 0,
      waterLockS: this.lockS,
      lastWateredAgoMin: last ? Math.max(0, Math.floor((now - last.endAt) / 60_000)) : null,
      lastWateredMl: last ? last.ml : null,
      timeSet: this.localMinutes !== null,
      localMinutes: this.localMinutes,
      light: { ...this.light, on: this.lightOn },
      settings: structuredClone(this.settings),
      moistureValid: !this.sim.sensorOffline,
      sim: { active: this.simActive, fields: this.simFields, hint: this.display.demoHint },
      notice,
    }
  }

  // ---------- Admin ----------

  /** Admin-State (GET /api/admin/state und Antwort der Admin-POSTs). `expiresInS` kommt vom Aufrufer. */
  adminState(expiresInS: number) {
    this.step()
    const r = this.real()
    return {
      expiresInS,
      real: {
        moisturePct: r.moisturePct,
        rawMoisture: r.rawMoisture,
        tankMl: r.tankMl,
        tankPct: r.tankPct,
        tempC: r.tempC,
        health: r.health,
        timeSet: r.timeSet,
        localMinutes: r.localMinutes,
      },
      sim: { active: this.simActive, fields: this.simFields, ...this.sim },
      config: { ...this.cfg, waterThresholdPct: this.settings.moisture.value, ...this.display, pumpEnabled: this.pumpEnabled },
      autoWaterBlocked: this.simActive,
      ring: this.ringMode(),
    }
  }

  /** Was der LED-Ring zeigen würde (wie sim::ringMode der Firmware). */
  private ringMode(): RingMode {
    const now = Date.now()
    if (now < this.ledTestUntil && !this.pumpOn) return 'test'
    if (this.pumpOn) return 'pump'
    if (now < this.flashUntil) return 'flash'
    if (now < this.levelUntil) return 'level'
    const st = this.state()
    if (st.tankMl < PORTION_ML) return 'empty'
    if (!st.moistureValid) return 'sensor'
    if (st.moisturePct < this.settings.moisture.value) return st.health < 40 ? 'critical' : 'dry'
    if (st.tankPct < 30) return 'low'
    return 'ok'
  }

  /** Simulation setzen. Alles oder nichts; Fehlermeldung oder null. */
  applySim(body: unknown): string | null {
    if (!isObject(body)) return 'Body muss ein JSON-Objekt sein'
    const next: Sim = { ...this.sim }
    const num = (key: 'moisturePct' | 'tankMl' | 'tempC' | 'health' | 'localMinutes', min: number, max: number, int: boolean) => {
      const v = body[key]
      if (v === undefined) return null
      if (v === null) {
        next[key] = null
        return null
      }
      if (typeof v !== 'number' || !Number.isFinite(v)) return `„${key}“ muss eine Zahl oder null sein`
      const c = Math.min(max, Math.max(min, v))
      next[key] = int ? Math.round(c) : round1(c)
      return null
    }
    const err =
      num('moisturePct', 0, 100, true) ??
      num('tankMl', 0, TANK_CAPACITY_ML, false) ??
      num('tempC', -10, 60, false) ??
      num('health', 0, 100, true) ??
      num('localMinutes', 0, 1439, true)
    if (err) return err
    if (body.sensorOffline !== undefined) {
      if (body.sensorOffline !== null && typeof body.sensorOffline !== 'boolean') {
        return '„sensorOffline“ muss true, false oder null sein'
      }
      next.sensorOffline = body.sensorOffline === true
    }
    if (body.appOffline !== undefined) {
      if (body.appOffline !== null && typeof body.appOffline !== 'boolean') {
        return '„appOffline“ muss true, false oder null sein'
      }
      next.appOffline = body.appOffline === true
    }
    this.sim = next
    return null
  }

  /** Ereignis-Preset: setzt Sim-Felder und löst eine Mitteilung aus. Fehlermeldung oder null. */
  applyEvent(body: unknown): string | null {
    const name = isObject(body) ? body.name : undefined
    if (typeof name !== 'string' || !(EVENTS as readonly string[]).includes(name)) {
      return `„name“ muss eines von ${EVENTS.join(', ')} sein`
    }
    const T = this.settings.moisture.value
    const C = TANK_CAPACITY_ML
    const s = this.sim
    // v1.3 wie sim::applyPreset: wirksame Werte VOR dem Preset; höherrangige Ring-Zustände werden abgeräumt
    const effTank = this.effTankMl
    const effMoisture = s.moisturePct ?? this.real().moisturePct
    const stableMoisture = Math.min(100, Math.max(65, T + 20))
    switch (name as EventName) {
      case 'tank_warning':
        s.tankMl = 0.25 * C
        s.sensorOffline = false
        if (effMoisture < T) s.moisturePct = stableMoisture
        break
      case 'tank_empty':
        s.tankMl = 0
        break
      case 'thirsty':
        s.moisturePct = Math.max(0, T - 10)
        s.health = 55
        s.sensorOffline = false
        break
      case 'critical':
        s.moisturePct = 10
        s.health = 20
        s.sensorOffline = false
        break
      case 'stable':
        s.moisturePct = stableMoisture
        s.tankMl = 0.75 * C
        s.health = 90
        s.sensorOffline = false
        break
      case 'watered':
        s.moisturePct = Math.min(100, Math.max(70, T + 30))
        s.health = 85
        s.sensorOffline = false
        break
      case 'notify_test':
        break
      case 'sensor_offline':
        s.sensorOffline = true
        break
    }
    const plantPreset = name === 'thirsty' || name === 'critical' || name === 'watered' || name === 'sensor_offline'
    if (plantPreset && effTank < PORTION_ML) s.tankMl = 0.75 * C   // sonst bliebe der Ring rot
    const now = Date.now()
    if (name === 'watered') this.levelUntil = now + LEVEL_MS
    if (name === 'notify_test') this.flashUntil = now + FLASH_MS
    this.noticeSeq += 1
    this.noticeKind = name as EventName
    this.noticeUntil = now + NOTICE_TTL_MS
    return null
  }

  /** Kalibrierung setzen (klemmt, alles oder nichts). Fehlermeldung oder null. */
  applyConfig(body: unknown): string | null {
    if (!isObject(body)) return 'Body muss ein JSON-Objekt sein'
    const nextDisplay = { ...this.display }
    for (const key of Object.keys(DEFAULT_DISPLAY) as DisplayKey[]) {
      const v = body[key]
      if (v === undefined) continue
      if (typeof v !== 'boolean') return `„${key}“ muss true oder false sein`
      nextDisplay[key] = v
    }
    let nextPump = this.pumpEnabled
    if (body.pumpEnabled !== undefined) {
      if (typeof body.pumpEnabled !== 'boolean') return '„pumpEnabled“ muss true oder false sein'
      nextPump = body.pumpEnabled
    }
    const next = { ...this.cfg, waterThresholdPct: this.settings.moisture.value }
    for (const key of Object.keys(CONFIG_LIMITS) as (keyof Config)[]) {
      const v = body[key]
      if (v === undefined) continue
      if (typeof v !== 'number' || !Number.isFinite(v)) return `„${key}“ muss eine Zahl sein`
      const { min, max } = CONFIG_LIMITS[key]
      const c = Math.min(max, Math.max(min, v))
      next[key] = key === 'mlPerSecond' ? round1(c) : Math.round(c)
    }
    if (next.moistureDryRaw - next.moistureWetRaw < MIN_RAW_SPAN) {
      return `moistureDryRaw muss mindestens ${MIN_RAW_SPAN} über moistureWetRaw liegen`
    }
    const { waterThresholdPct, ...cal } = next
    this.cfg = cal
    this.display = nextDisplay
    this.pumpEnabled = nextPump
    if (!nextPump) this.stopWater()   // Ausschalten stoppt eine laufende Pumpe sofort
    this.settings.moisture.value = waterThresholdPct
    return null
  }

  /** scope: 'sim' (alles auf echt), 'config' (Werkseinstellung) oder 'all'. Fehlermeldung oder null. */
  reset(body: unknown): string | null {
    let scope = 'all'
    if (isObject(body) && body.scope !== undefined) {
      if (body.scope !== 'sim' && body.scope !== 'config' && body.scope !== 'all') {
        return '„scope“ muss sim, config oder all sein'
      }
      scope = body.scope
    }
    if (scope === 'sim' || scope === 'all') this.sim = emptySim()
    if (scope === 'config' || scope === 'all') {
      this.cfg = {
        moistureDryRaw: DEFAULT_CONFIG.moistureDryRaw,
        moistureWetRaw: DEFAULT_CONFIG.moistureWetRaw,
        mlPerSecond: DEFAULT_CONFIG.mlPerSecond,
        ledMaxMa: DEFAULT_CONFIG.ledMaxMa,
      }
      this.settings = structuredClone(DEFAULT_SETTINGS)
      this.light = { ...DEFAULT_LIGHT }
      this.display = { ...DEFAULT_DISPLAY }
      this.pumpEnabled = false
      this.stopWater()
    }
    return null
  }

  /** Echten Tank und (falls simuliert) den simulierten Tank auf voll. */
  fillTank() {
    this.step()
    this.tankMl = TANK_CAPACITY_ML
    if (this.sim.tankMl !== null) this.sim.tankMl = TANK_CAPACITY_ML
    this.levelUntil = Date.now() + LEVEL_MS
  }

  /** LED-Test starten; 409, solange die Pumpe läuft. */
  ledTest(): { status: number; json: unknown } {
    this.step()
    if (this.pumpOn) return { status: 409, json: { ok: false, error: 'Pumpe läuft' } }
    const now = Date.now()
    if (now >= this.ledTestUntil) this.ledTestUntil = now + LED_TEST_MS
    return { status: 200, json: { ok: true, durationS: Math.ceil((this.ledTestUntil - now) / 1000) } }
  }

  /** Gibt eine Fehlermeldung zurück oder null bei Erfolg. */
  applySettings(body: unknown): string | null {
    if (!isObject(body)) return 'Body muss ein JSON-Objekt sein'
    const next = structuredClone(this.settings)
    for (const key of KEYS) {
      const patch = body[key]
      if (patch === undefined) continue
      if (!isObject(patch)) return `„${key}“ muss ein Objekt sein`
      if (patch.value !== undefined) {
        if (typeof patch.value !== 'number' || !Number.isFinite(patch.value)) {
          return `„${key}.value“ muss eine Zahl sein`
        }
        next[key].value = clampInt(patch.value, LIMITS[key].min, LIMITS[key].max)
      }
      if (patch.auto !== undefined) {
        if (typeof patch.auto !== 'boolean') return `„${key}.auto“ muss true oder false sein`
        next[key].auto = patch.auto
      }
    }
    this.settings = next
    return null
  }

  water(body: unknown): { status: number; json: unknown; retryAfterS?: number } {
    // v1.1: Body optional. Ohne seconds = eine Portion; seconds (v1) bleibt gültig.
    let seconds = Math.min(PORTION_ML / this.cfg.mlPerSecond, MAX_WATER_S)
    if (isObject(body) && body.seconds !== undefined) {
      if (typeof body.seconds !== 'number' || !(body.seconds > 0)) {
        return { status: 400, json: { ok: false, error: '„seconds“ muss eine Zahl größer 0 sein' } }
      }
      seconds = Math.min(Math.ceil(body.seconds), MAX_WATER_S)
    } else if (!isObject(body)) {
      return { status: 400, json: { ok: false, error: 'Body muss ein JSON-Objekt sein' } }
    }
    // v1.3: ohne Admin-Freigabe gießt der Topf nie (Firmware: PUMP_DISABLED)
    if (!this.pumpEnabled) return { status: 403, json: { ok: false, error: 'Pumpe ist ausgeschaltet (Admin-Modus)' } }
    this.step()
    if (this.pumpOn) return { status: 200, json: { ok: true, pumpOn: true } }   // keine Verlängerung
    if (this.tankMl <= 0 || this.effTankMl <= 0) return { status: 409, json: { ok: false, error: 'Tank ist leer' } }
    const lock = this.lockS
    if (lock > 0) {
      return { status: 429, json: { ok: false, error: 'Bitte kurz warten', retryAfterS: lock }, retryAfterS: lock }
    }
    // Trockenlauf vermeiden: es zählt der kleinere von echtem und simuliertem Tank (wie die Firmware)
    seconds = Math.min(seconds, Math.min(this.tankMl, this.effTankMl) / this.cfg.mlPerSecond)
    const ml = Math.round(seconds * this.cfg.mlPerSecond)
    this.budgetMl = Math.max(0, this.budgetMl - ml)
    this.source = 'app'
    this.pumpStartedAt = Date.now()
    this.pumpPlannedMs = seconds * 1000
    this.pumpUntil = this.pumpStartedAt + this.pumpPlannedMs
    return { status: 200, json: { ok: true, pumpOn: true, seconds: Math.round(seconds * 10) / 10, ml } }
  }

  stopWater() {
    this.step()
    if (this.pumpStartedAt > 0) {
      const stoppedAt = Date.now()
      this.pumpUntil = 0
      this.finishWatering(stoppedAt)
    }
    return { ok: true, pumpOn: false }
  }

  refill() {
    this.step()
    this.tankMl = TANK_CAPACITY_ML
    this.levelUntil = Date.now() + LEVEL_MS
  }
}

/** PIN-Login und Tokens wie in der Firmware (firmware/topf/admin_auth.h). Nur RAM. */
class MockAdminAuth {
  private fails = 0
  private lockUntil = 0
  private tokens: { token: string; expiresAt: number }[] = []

  login(pin: unknown): { status: number; json: Record<string, unknown>; retryAfterS?: number } {
    const now = Date.now()
    if (now < this.lockUntil) return this.locked(now)
    if (now >= this.lockUntil && this.lockUntil !== 0) {
      this.lockUntil = 0
      this.fails = 0
    }
    if (typeof pin !== 'string') return { status: 400, json: { ok: false, error: '„pin“ muss ein Text sein' } }
    const a = Buffer.from(pin.padEnd(16, '\0').slice(0, 16))
    const b = Buffer.from(MOCK_ADMIN_PIN.padEnd(16, '\0'))
    if (pin.length === MOCK_ADMIN_PIN.length && timingSafeEqual(a, b)) {
      this.fails = 0
      const token = randomBytes(16).toString('hex')
      this.tokens = this.tokens.filter((t) => t.expiresAt > now)
      if (this.tokens.length >= MAX_TOKENS) this.tokens.shift()   // das älteste verwerfen
      this.tokens.push({ token, expiresAt: now + TOKEN_TTL_MS })
      return { status: 200, json: { ok: true, token, expiresInS: TOKEN_TTL_MS / 1000 } }
    }
    this.fails += 1
    if (this.fails >= MAX_ATTEMPTS) {
      this.lockUntil = now + LOCK_MS
      return this.locked(now)
    }
    return { status: 401, json: { ok: false, error: 'Falsche PIN', attemptsLeft: MAX_ATTEMPTS - this.fails } }
  }

  private locked(now: number) {
    const retryAfterS = Math.max(1, Math.ceil((this.lockUntil - now) / 1000))
    return {
      status: 423,
      json: { ok: false, error: 'Zu viele Fehlversuche, bitte warten', retryAfterS },
      retryAfterS,
    }
  }

  /** Restgültigkeit des Tokens in s, 0 wenn ungültig oder abgelaufen. */
  check(token: string | undefined): number {
    if (!token) return 0
    const now = Date.now()
    this.tokens = this.tokens.filter((t) => t.expiresAt > now)
    const t = this.tokens.find((x) => x.token === token)
    return t ? Math.max(1, Math.ceil((t.expiresAt - now) / 1000)) : 0
  }

  logout(token: string) {
    this.tokens = this.tokens.filter((t) => t.token !== token)
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const clampInt = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v)))
const round1 = (v: number) => Math.round(v * 10) / 10

function send(res: ServerResponse, status: number, json: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(json))
}

const fail = (res: ServerResponse, status: number, error: string) => send(res, status, { ok: false, error })

class TooLargeError extends Error {
  constructor() {
    super('Body zu groß (höchstens 512 Bytes)')
  }
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString('utf8')
      if (raw.length > MAX_BODY_BYTES) reject(new TooLargeError())
    })
    req.on('end', () => {
      if (raw.trim() === '') return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('ungültiges JSON'))
      }
    })
    req.on('error', reject)
  })
}

export function mockApi(): Plugin {
  const topf = new MockTopf()
  const auth = new MockAdminAuth()
  return {
    name: 'gruener-topf-mock-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '').split('?')[0]
        if (!path.startsWith('/api/')) return next()
        const method = req.method ?? 'GET'
        // Optional: Dev-Zugriff von anderen Ursprüngen
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Token')
        if (method === 'OPTIONS') {
          res.statusCode = 204
          return res.end()
        }

        const routes: Record<string, string> = {
          '/api/state': 'GET',
          '/api/history': 'GET',
          '/api/settings': 'POST',
          '/api/time': 'POST',
          '/api/light': 'POST',
          '/api/water': 'POST',
          '/api/water/stop': 'POST',
          '/api/tank/refill': 'POST',
          '/api/admin/login': 'POST',
          '/api/admin/logout': 'POST',
          '/api/admin/state': 'GET',
          '/api/admin/sim': 'POST',
          '/api/admin/event': 'POST',
          '/api/admin/config': 'POST',
          '/api/admin/reset': 'POST',
          '/api/admin/tank/fill': 'POST',
          '/api/admin/led-test': 'POST',
        }
        const allowed = routes[path]
        if (!allowed) return fail(res, 404, 'Unbekannter Endpunkt')
        if (method !== allowed) return fail(res, 405, 'Methode nicht erlaubt')

        try {
          const body = method === 'POST' ? await readJson(req) : undefined
          if (path === '/api/admin/login') {
            const r = auth.login(isObject(body) ? body.pin : undefined)
            if (r.retryAfterS !== undefined) res.setHeader('Retry-After', String(r.retryAfterS))
            return send(res, r.status, r.json)
          }
          let expiresInS = 0
          if (path.startsWith('/api/admin/')) {
            const header = req.headers['x-admin-token']
            expiresInS = auth.check(Array.isArray(header) ? header[0] : header)
            if (expiresInS === 0) return fail(res, 401, 'Admin-Anmeldung nötig')
          }
          switch (path) {
            case '/api/admin/logout': {
              const header = req.headers['x-admin-token']
              auth.logout(String(Array.isArray(header) ? header[0] : header))
              return send(res, 200, { ok: true })
            }
            case '/api/admin/state':
              return send(res, 200, topf.adminState(expiresInS))
            case '/api/admin/sim': {
              const err = topf.applySim(body)
              return err ? fail(res, 400, err) : send(res, 200, topf.adminState(expiresInS))
            }
            case '/api/admin/event': {
              const err = topf.applyEvent(body)
              return err ? fail(res, 400, err) : send(res, 200, topf.adminState(expiresInS))
            }
            case '/api/admin/config': {
              const err = topf.applyConfig(body)
              return err ? fail(res, 400, err) : send(res, 200, topf.adminState(expiresInS))
            }
            case '/api/admin/reset': {
              const err = topf.reset(body)
              return err ? fail(res, 400, err) : send(res, 200, topf.adminState(expiresInS))
            }
            case '/api/admin/tank/fill':
              topf.fillTank()
              return send(res, 200, topf.adminState(expiresInS))
            case '/api/admin/led-test': {
              const r = topf.ledTest()
              return send(res, r.status, r.json)
            }
            case '/api/state':
              return send(res, 200, topf.state())
            case '/api/settings': {
              const err = topf.applySettings(body)
              return err ? fail(res, 400, err) : send(res, 200, topf.state())
            }
            case '/api/history':
              return send(res, 200, topf.history())
            case '/api/time': {
              const err = topf.setTime(body)
              return err ? fail(res, 400, err) : send(res, 200, topf.state())
            }
            case '/api/light': {
              const err = topf.setLight(body)
              return err ? fail(res, 400, err) : send(res, 200, topf.state())
            }
            case '/api/water': {
              const r = topf.water(body)
              if (r.retryAfterS !== undefined) res.setHeader('Retry-After', String(r.retryAfterS))
              return send(res, r.status, r.json)
            }
            case '/api/water/stop':
              return send(res, 200, topf.stopWater())
            default:
              topf.refill()
              return send(res, 200, topf.state())
          }
        } catch (e) {
          if (e instanceof TooLargeError) {
            res.setHeader('Connection', 'close')
            return fail(res, 413, e.message)
          }
          return fail(res, 400, e instanceof Error ? e.message : 'Fehlerhafte Anfrage')
        }
      })
    },
  }
}
