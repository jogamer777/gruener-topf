/** Formatierer für die Monitoring-Seiten (Uhrzeiten, „vor X“, Dauer, Wochentage). */

export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const
export const WEEKDAYS_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] as const

/** Index des Wochentags mit Montag = 0 (JS: Sonntag = 0). */
export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7
}

/** 480 -> „8:00“, 1200 -> „20:00“, 1440 -> „0:00“; mit `padHour` „08:00“ / „00:00“. */
export function formatClock(minutes: number, padHour = false): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  const mm = String(m % 60).padStart(2, '0')
  return `${padHour ? String(h).padStart(2, '0') : h}:${mm}`
}

/** Uhrzeit aus Zeitstempel, „20:41“. */
export function formatTimeOfDay(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Stunden mit deutschem Komma: 13 -> „13“, 7.5 -> „7,5“. */
export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 10) / 10
  return String(rounded).replace('.', ',')
}

/** „gerade eben“, „vor 10 Min.“, „vor 2 Std.“, „vor 3 Tagen“. */
export function formatAgo(ms: number, now: number = Date.now()): string {
  const min = Math.max(0, Math.floor((now - ms) / 60000))
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} Min.`
  const h = Math.floor(min / 60)
  if (h < 24) return `vor ${h} Std.`
  const d = Math.floor(h / 24)
  return `vor ${d} ${d === 1 ? 'Tag' : 'Tagen'}`
}

/** Tagesschlüssel „2026-12-15“ (lokale Zeit) für den Tagesverlauf. */
export function formatDayKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Gießvorgänge mit Singular/Plural: 1 -> „1 Gießvorgang“, 5 -> „5 Gießvorgänge“. */
export function formatPours(n: number): string {
  return `${n} ${n === 1 ? 'Gießvorgang' : 'Gießvorgänge'}`
}
