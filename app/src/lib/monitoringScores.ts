import type { TopfState } from '../api/types'
import { healthStatus, isTankLow, TANK_EMPTY_ML, type HealthStatus } from './health'
import { LABELS } from './labels'
import { formatPours } from './monitoringFormat'
import { planDay } from './monitoringLight'

/**
 * Teilwerte der Healthbar („Was deine Pflanze beeinflusst“) und Hinweise. Alles hier ist aus den echten
 * Gerätewerten abgeleitet (docs/design-gap.md Abschnitt 3: „A“) oder Demo („D“) und wird in der UI so gekennzeichnet.
 */

/** Obergrenze des Idealbereichs der Bodenfeuchte in %. Untergrenze = Gießschwelle (`settings.moisture`). Richtwert. */
export const MOISTURE_IDEAL_MAX = 70
/** Ab so viel % über der Gießschwelle gilt „knapp im Idealbereich“ nicht mehr. */
const MOISTURE_NEAR_MARGIN = 5

export type MoistureLevel = 'trocken' | 'knapp' | 'ideal' | 'nass'

export function moistureBand(state: Pick<TopfState, 'settings'>): { min: number; max: number } {
  return { min: state.settings.moisture.value, max: MOISTURE_IDEAL_MAX }
}

export function moistureLevel(state: Pick<TopfState, 'moisturePct' | 'settings'>): MoistureLevel {
  const { min, max } = moistureBand(state)
  const v = state.moisturePct
  if (v < min) return 'trocken'
  if (v > max) return 'nass'
  return v < min + MOISTURE_NEAR_MARGIN ? 'knapp' : 'ideal'
}

export interface Factor {
  key: 'tank' | 'light' | 'temperature' | 'moisture'
  label: string
  /** 0–100 */
  score: number
  /** Ziel der Zeile (Route) */
  to: string
  /** `Demo`-Chip, wenn der Wert nicht echt ist */
  chip: string | null
}

const clamp100 = (v: number) => Math.min(100, Math.max(0, Math.round(v)))

/** Wasser = Füllstand des Tanks. */
export function tankScore(state: Pick<TopfState, 'tankPct'>): number {
  return clamp100(state.tankPct)
}

/** Bodenfeuchte: unter der Gießschwelle anteilig, im Idealbereich 100, darüber fällt sie auf 0 bei 100 %. */
export function moistureScore(state: Pick<TopfState, 'moisturePct' | 'settings'>): number {
  const { min, max } = moistureBand(state)
  const v = state.moisturePct
  if (v < min) return clamp100(min === 0 ? 100 : (v / min) * 100)
  if (v <= max) return 100
  return clamp100(((100 - v) / (100 - max)) * 100)
}

/**
 * Licht (vereinfachte Schätzung): 100 bei 12 h Lichtphase, weniger je weiter die Dauer davon abweicht;
 * Stäbe auf 0 % oder Plan aus bei Automatik ohne Lichtphase = 0. Ohne Plan (dauerhaft manuell an) gilt 24 h.
 */
export function lightScore(state: Pick<TopfState, 'light' | 'settings'>): number {
  const rim = state.settings.rimlight
  if (rim.value <= 0) return 0
  const hours = !rim.auto || !state.light.enabled ? 24 : planDay(state.light).lightMin / 60
  return clamp100(100 - (Math.abs(hours - 12) / 12) * 100)
}

/** Gerätetemperatur (Demo): 100 im Bereich Sollwert ± 5 °C, danach 5 Punkte je Grad. Keine Messung = 0. */
export function temperatureScore(state: Pick<TopfState, 'tempC' | 'settings'>): number {
  if (state.tempC === null) return 0
  const dev = Math.abs(state.tempC - state.settings.temperature.value)
  return clamp100(100 - Math.max(0, dev - 5) * 5)
}

export function factorsOf(state: TopfState): Factor[] {
  return [
    { key: 'tank', label: 'Wasser', score: tankScore(state), to: '/monitoring/tank', chip: null },
    { key: 'light', label: 'Licht', score: lightScore(state), to: '/monitoring/light', chip: null },
    {
      key: 'temperature',
      label: LABELS.temperature.short,
      score: temperatureScore(state),
      to: '/monitoring/temperature',
      chip: LABELS.temperature.chip,
    },
    // v1.2: Sensor offline -> kein Messwert, Balken leer mit Hinweis-Chip statt einer erfundenen Bewertung
    state.moistureValid === false
      ? { key: 'moisture', label: LABELS.moisture.factor, score: 0, to: '/monitoring/humidity', chip: LABELS.moisture.sensorOffline }
      : { key: 'moisture', label: LABELS.moisture.factor, score: moistureScore(state), to: '/monitoring/humidity', chip: null },
  ]
}

export function statusWord(status: HealthStatus): string {
  return status === 'stabil' ? LABELS.health.stable : status === 'hinweis' ? LABELS.health.notice : LABELS.health.critical
}

/** Wie oft die Portion noch passt: „noch X Gießvorgänge“ (Schätzung aus `tankMl / portionMl`). */
export function pouringsLeft(state: Pick<TopfState, 'tankMl' | 'portionMl'>): number {
  return state.portionMl > 0 ? Math.max(0, Math.floor(state.tankMl / state.portionMl)) : 0
}

export interface Tip {
  tone: 'normal' | 'critical'
  title: string
  text: string
  button?: { label: string; to: string }
}

/** Ein Hinweis zur Healthbar aus den echten Werten (wichtigstes Problem zuerst). */
export function tipFor(state: TopfState): Tip {
  const status = healthStatus(state.health)
  const critical = status === 'kritisch'
  const tankEmpty = state.tankMl < TANK_EMPTY_ML
  const sensorOffline = state.moistureValid === false
  const level = sensorOffline ? null : moistureLevel(state)

  if (tankEmpty || isTankLow(state)) {
    return {
      tone: critical ? 'critical' : 'normal',
      title: critical ? 'Sofort handeln' : 'Tipp',
      text:
        critical && level === 'trocken'
          ? 'Der Wassertank ist fast leer und die Erde trocknet aus.'
          : tankEmpty
            ? 'Der Wassertank ist leer. Fülle Wasser nach, sonst kann der Topf nicht gießen.'
            : `Der Wassertank ist fast leer (noch ${formatPours(pouringsLeft(state))}). Fülle bald Wasser nach.`,
      button: { label: 'Wasser auffüllen', to: '/monitoring/tank' },
    }
  }
  if (level === 'trocken') {
    return {
      tone: critical ? 'critical' : 'normal',
      title: critical ? 'Sofort handeln' : 'Tipp',
      text: `Die ${LABELS.moisture.title} ist niedrig (${state.moisturePct} %). Gieße die Pflanze oder stelle die Gießschwelle ein.`,
      button: { label: LABELS.moisture.controlButton, to: '/regulation/moisture' },
    }
  }
  if (level === 'nass') {
    return {
      tone: 'normal',
      title: 'Tipp',
      text: `Die ${LABELS.moisture.title} ist hoch (${state.moisturePct} %). Warte mit dem Gießen, bis die Erde etwas abtrocknet.`,
      button: { label: LABELS.moisture.controlButton, to: '/regulation/moisture' },
    }
  }
  if (sensorOffline) {
    return {
      tone: critical ? 'critical' : 'normal',
      title: critical ? 'Sofort handeln' : 'Tipp',
      text: `Der Bodensensor liefert keinen Messwert. Prüfe den Sensor in der Erde; automatisches Gießen pausiert solange.`,
      button: { label: `${LABELS.moisture.title} ansehen`, to: '/monitoring/humidity' },
    }
  }
  if (lightScore(state) < 40) {
    return {
      tone: 'normal',
      title: 'Tipp',
      text: 'Das Pflanzenlicht ist aus oder läuft zu kurz bzw. dauerhaft. Prüfe den Lichtzyklus.',
      button: { label: 'Lichtzyklus ansehen', to: '/monitoring/light' },
    }
  }
  if (status !== 'stabil') {
    return {
      tone: critical ? 'critical' : 'normal',
      title: critical ? 'Sofort handeln' : 'Tipp',
      text: `Die Healthbar ist niedrig. Prüfe Wasser, Licht und ${LABELS.moisture.title}.`,
    }
  }
  return {
    tone: 'normal',
    title: 'Tipp',
    text: `Alles im grünen Bereich: ${LABELS.moisture.title} im Idealbereich und genug Wasser im Tank.`,
  }
}

/** Ab diesem Füllstand (%) heißt es „Wassertank ist voll“. */
export const TANK_FULL_PCT = 90

/** Temperatur-Skala der Säulen: 8–44 °C (Figma: 35° liegt bei 75 % der Höhe, 23° bei 42 %). */
export const TEMP_SCALE = { min: 8, max: 44 } as const

/** Füllung 0–1 einer Temperatur-Säule; ohne Messwert 0. */
export function tempFill(tempC: number | null): number {
  if (tempC === null) return 0
  return Math.min(1, Math.max(0, (tempC - TEMP_SCALE.min) / (TEMP_SCALE.max - TEMP_SCALE.min)))
}
