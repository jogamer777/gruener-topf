/** Kleine, fehlertolerante localStorage-Hilfen (Monitoring: Mitteilungen, Verlauf). Kein Zugriff = Standardwert. */

export const STORAGE_KEYS = {
  events: 'gt.events',
  eventsSnapshot: 'gt.events.snapshot',
  eventsReadAt: 'gt.events.readAt',
  noticeSeq: 'gt.notice.seq',
  notifyTank: 'gt.notify.tank',
  healthDays: 'gt.health.days',
  moistureLog: 'gt.moisture.log',
} as const

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Speicher voll oder gesperrt: Verlauf geht dann nur für diese Sitzung verloren
  }
}
