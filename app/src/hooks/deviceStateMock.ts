/*
 * Nur Entwicklung: erzwingt einen Zustand zum Ansehen der Oberfläche, ohne den Topf zu verstellen.
 * Aufruf: http://localhost:5173/?mock=stabil|warnung|kritisch|offline#/monitoring
 * Im Produktions-Build ist `import.meta.env.DEV` false, der ganze Code entfällt.
 */
import type { TopfState } from '../api/types'

export type MockKind = 'stabil' | 'warnung' | 'kritisch' | 'offline'

const PRESETS: Record<MockKind, Partial<TopfState>> = {
  stabil: { health: 88, tankMl: 400, tankPct: 80, tempC: 23, moisturePct: 52 },
  warnung: { health: 71, tankMl: 70, tankPct: 14, tempC: 23, moisturePct: 48 },
  kritisch: { health: 27, tankMl: 10, tankPct: 2, tempC: 23, moisturePct: 20 },
  offline: {},
}

export function readMock(): MockKind | null {
  if (!import.meta.env.DEV) return null
  const value = new URLSearchParams(window.location.search).get('mock')
  return value && value in PRESETS ? (value as MockKind) : null
}

export function applyMock(state: TopfState | null, kind: MockKind): TopfState | null {
  return state ? { ...state, ...PRESETS[kind] } : state
}
