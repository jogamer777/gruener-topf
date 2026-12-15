/** Kleine Formatierer (deutsche Schreibweise). */

/** 400 -> „0,4 l“, 0 -> „0 l“. */
export function formatLiters(ml: number): string {
  const l = Math.round(ml / 100) / 10
  return `${String(l).replace('.', ',')} l`
}

/** 3 -> „3 Tage“, 1 -> „1 Tag“, 0 -> „< 1 Tag“. */
export function formatDays(days: number): string {
  if (days < 1) return '< 1 Tag'
  return `${days} ${days === 1 ? 'Tag' : 'Tage'}`
}

/** 88 -> „88 %“ (geschütztes Leerzeichen). */
export function formatPercent(value: number): string {
  return `${Math.round(value)} %`
}

/** 23.4 -> „23°“, null -> „–“. */
export function formatTemp(value: number | null): string {
  return value === null ? '–' : `${Math.round(value)}°`
}
