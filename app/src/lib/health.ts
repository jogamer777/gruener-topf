import type { TopfState } from '../api/types'

/** Schwellen der Healthbar (docs/design-gap.md 5.1): ≥ 70 stabil, 40–69 Hinweis, < 40 kritisch. */
export const HEALTH_STABLE_MIN = 70
export const HEALTH_NOTICE_MIN = 40

/** Tank gilt unter diesem Anteil als „fast leer“ (Warnung), unter 60 ml als leer (Pumpe sperrt). */
export const TANK_LOW_PCT = 30
export const TANK_EMPTY_ML = 60

/**
 * Grobe Schätzung des Wasserverbrauchs für „noch X Tage“ (am Lite gibt es keinen Durchfluss-
 * oder Verlaufswert). Mit 120 ml/Tag reichen die 400 ml des Lite etwa 3 Tage. Reine Schätzung (Demo/abgeleitet).
 */
export const TANK_ML_PER_DAY = 120

export type HealthStatus = 'stabil' | 'hinweis' | 'kritisch'
export type LiveState = 'stabil' | 'warnung' | 'kritisch'

export function healthStatus(health: number): HealthStatus {
  if (health >= HEALTH_STABLE_MIN) return 'stabil'
  if (health >= HEALTH_NOTICE_MIN) return 'hinweis'
  return 'kritisch'
}

export function isTankLow(state: Pick<TopfState, 'tankPct'>): boolean {
  return state.tankPct < TANK_LOW_PCT
}

/** Zustand der Live-Aktivität: kritisch vor Warnung (Tank fast leer) vor stabil. */
export function liveState(state: Pick<TopfState, 'health' | 'tankPct'> | null): LiveState {
  if (!state) return 'stabil'
  if (healthStatus(state.health) === 'kritisch') return 'kritisch'
  if (isTankLow(state)) return 'warnung'
  return 'stabil'
}

/** Geschätzte Resttage des Tanks (nach unten gerundet, mindestens 0). */
export function tankDaysLeft(tankMl: number): number {
  return Math.max(0, Math.floor(tankMl / TANK_ML_PER_DAY))
}
