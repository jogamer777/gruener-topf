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

const TANK_CAPACITY_ML = 500
const PUMP_ML_PER_S = 8
const MAX_WATER_S = 10
const FW = '0.0.0-mock'

class MockTopf {
  private readonly startedAt = Date.now()
  private last = Date.now()
  private pumpUntil = 0
  private moisture = 55
  private tankMl = 420
  private tick = 0
  private settings: Record<Key, { value: number; auto: boolean }> = {
    rimlight: { value: 60, auto: false },
    moisture: { value: 50, auto: true },
    temperature: { value: 22, auto: true },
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
      if (this.tankMl <= 0) this.pumpUntil = 0
    }
    // langsames Austrocknen
    this.moisture = Math.max(0, this.moisture - dt * 0.02)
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
      tankPct,
      tempC: round1(24 + wobble(41, 1.2) + wobble(7, 0.2)),
      tempSource: 'chip' as const,
      health,
      pumpOn: this.pumpOn,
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

  water(body: unknown): { status: number; json: unknown } {
    if (!isObject(body) || typeof body.seconds !== 'number' || !(body.seconds > 0)) {
      return { status: 400, json: { ok: false, error: '„seconds“ muss eine Zahl größer 0 sein' } }
    }
    this.step()
    if (this.tankMl <= 0) return { status: 409, json: { ok: false, error: 'Tank ist leer' } }
    this.pumpUntil = Date.now() + Math.min(body.seconds, MAX_WATER_S) * 1000
    return { status: 200, json: { ok: true, pumpOn: true } }
  }

  stopWater() {
    this.step()
    this.pumpUntil = 0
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

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString('utf8')
      if (raw.length > 4096) reject(new Error('zu groß'))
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
          '/api/settings': 'POST',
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
            case '/api/water': {
              const r = topf.water(body)
              return send(res, r.status, r.json)
            }
            case '/api/water/stop':
              return send(res, 200, topf.stopWater())
            default:
              topf.refill()
              return send(res, 200, topf.state())
          }
        } catch (e) {
          return fail(res, 400, e instanceof Error ? e.message : 'Fehlerhafte Anfrage')
        }
      })
    },
  }
}
