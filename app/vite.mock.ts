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
const PUMP_ML_PER_S = 10
const MAX_WATER_S = 10
const MIN_PAUSE_MS = 5000
const BUDGET_ML = 240
const BUDGET_WINDOW_MS = 10 * 60 * 1000
const HISTORY_INTERVAL_MS = 300_000
const HISTORY_MAX = 48
const WATERINGS_MAX = 8
const MAX_BODY_BYTES = 512
const FW = '0.2.0-mock'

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
  private light = { enabled: true, fromMin: 480, toMin: 1200 }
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
      this.tankMl = Math.max(0, this.tankMl - pumpS * PUMP_ML_PER_S)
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
    this.waterings.push({ endAt, ml: Math.round((Math.max(0, ms) / 1000) * PUMP_ML_PER_S), source: this.source })
    if (this.waterings.length > WATERINGS_MAX) this.waterings.shift()
    this.pumpStartedAt = 0
    this.pauseUntil = endAt + MIN_PAUSE_MS
  }

  private get lockS() {
    const now = Date.now()
    let waitMs = Math.max(0, this.pauseUntil - now)
    if (this.budgetMl < PORTION_ML) {
      waitMs = Math.max(waitMs, ((PORTION_ML - this.budgetMl) / BUDGET_ML) * BUDGET_WINDOW_MS)
    }
    return Math.ceil(waitMs / 1000)
  }

  private get localMinutes(): number | null {
    if (!this.clock) return null
    const localMs = Date.now() + this.clock.offsetMs + this.clock.utcOffsetMin * 60_000
    return Math.floor(localMs / 60_000) % 1440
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

  state() {
    this.step()
    const t = (Date.now() - this.startedAt) / 1000
    const wobble = (period: number, amp: number) => Math.sin((t / period) * 2 * Math.PI) * amp
    const moisturePct = clampInt(this.moisture + wobble(17, 0.8), 0, 100)
    const tankPct = clampInt((this.tankMl / TANK_CAPACITY_ML) * 100, 0, 100)
    const now = Date.now()
    const last = this.waterings[this.waterings.length - 1]
    const health = clampInt(
      100 - Math.abs(moisturePct - this.settings.moisture.value) * 0.8 - (tankPct < 15 ? 20 : 0),
      0,
      100,
    )
    return {
      fw: FW,
      uptimeS: Math.floor(t),
      moisturePct,
      rawMoisture: Math.round(3000 - moisturePct * 15 + wobble(5, 6)),
      tankMl: round1(this.tankMl),
      tankCapacityMl: TANK_CAPACITY_ML,
      portionMl: PORTION_ML,
      tankPct,
      tempC: round1(24 + wobble(41, 1.2) + wobble(7, 0.2)),
      tempSource: 'chip' as const,
      health,
      pumpOn: this.pumpOn,
      pumpRemainingS: this.pumpOn ? Math.ceil((this.pumpUntil - now) / 1000) : 0,
      waterLockS: this.lockS,
      lastWateredAgoMin: last ? Math.max(0, Math.floor((now - last.endAt) / 60_000)) : null,
      lastWateredMl: last ? last.ml : null,
      timeSet: this.clock !== null,
      localMinutes: this.localMinutes,
      light: { ...this.light, on: this.lightOn },
      settings: structuredClone(this.settings),
    }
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
    let seconds = PORTION_ML / PUMP_ML_PER_S
    if (isObject(body) && body.seconds !== undefined) {
      if (typeof body.seconds !== 'number' || !(body.seconds > 0)) {
        return { status: 400, json: { ok: false, error: '„seconds“ muss eine Zahl größer 0 sein' } }
      }
      seconds = Math.min(Math.ceil(body.seconds), MAX_WATER_S)
    } else if (!isObject(body)) {
      return { status: 400, json: { ok: false, error: 'Body muss ein JSON-Objekt sein' } }
    }
    this.step()
    if (this.pumpOn) return { status: 200, json: { ok: true, pumpOn: true } }   // keine Verlängerung
    if (this.tankMl <= 0) return { status: 409, json: { ok: false, error: 'Tank ist leer' } }
    const lock = this.lockS
    if (lock > 0) {
      return { status: 429, json: { ok: false, error: 'Bitte kurz warten', retryAfterS: lock }, retryAfterS: lock }
    }
    seconds = Math.min(seconds, this.tankMl / PUMP_ML_PER_S)
    const ml = Math.round(seconds * PUMP_ML_PER_S)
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
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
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
        }
        const allowed = routes[path]
        if (!allowed) return fail(res, 404, 'Unbekannter Endpunkt')
        if (method !== allowed) return fail(res, 405, 'Methode nicht erlaubt')

        try {
          const body = method === 'POST' ? await readJson(req) : undefined
          switch (path) {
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
