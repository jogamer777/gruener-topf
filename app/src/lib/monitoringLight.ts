import type { LightPlan } from '../api/types'
import { formatClock } from './monitoringFormat'

/**
 * Lichtplan -> Darstellung. Der Topf kennt EINEN täglichen Zeitraum (`light.fromMin`–`light.toMin`),
 * keine einzelnen Wochentage (docs/api.md). Die Wochenansicht zeigt deshalb sieben gleiche Tage („Plan“).
 */
export interface DayPlan {
  /** Dauer der Lichtphase in Minuten (0–1440) */
  lightMin: number
  /** Dauer der Dunkelphase in Minuten (0–1440) */
  darkMin: number
  /** Lichtphase als Text, z. B. „8:00 - 20:00“ (bei „ganztägig“: „0:00 - 24:00“) */
  lightText: string
  /** Dunkelphase als Textzeilen (bei Mitternachtsübergang zwei Zeilen wie im Figma), leer bei „ganztägig“ */
  darkLines: string[]
}

export function planDay(plan: Pick<LightPlan, 'fromMin' | 'toMin'>): DayPlan {
  const { fromMin, toMin } = plan
  if (fromMin === toMin) {
    return { lightMin: 1440, darkMin: 0, lightText: '0:00 - 24:00', darkLines: [] }
  }
  const lightMin = (toMin - fromMin + 1440) % 1440
  const darkMin = 1440 - lightMin
  const lightText = `${formatClock(fromMin)} - ${formatClock(toMin)}`
  const darkLines: string[] = []
  if (fromMin < toMin) {
    // Licht am Tag: Dunkel von „Ende“ bis Mitternacht und von Mitternacht bis „Beginn“
    darkLines.push(`${formatClock(toMin)} - ${formatClock(1440)}`)
    if (fromMin > 0) darkLines.push(`${formatClock(0, true)} - ${formatClock(fromMin)}`)
  } else {
    // Licht über Mitternacht: Dunkel am Stück
    darkLines.push(`${formatClock(toMin)} - ${formatClock(fromMin)}`)
  }
  return { lightMin, darkMin, lightText, darkLines }
}

/** Stunden für die Säulenbeschriftung (ganze Zahl, sonst ein Komma-Wert). */
export function minutesToHours(min: number): number {
  return min / 60
}
