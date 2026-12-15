/*
 * Mitteilungen der App (kein Web-Push, der Hotspot hat kein Internet). Sie entstehen aus Zustandswechseln
 * des Topfs, die die App beim Abfragen bemerkt, und liegen in `localStorage` (höchstens 50, neueste zuerst).
 *
 * Aufbau: `diffEvents` ist rein (Vorher-Schnappschuss + neuer Zustand -> Ereignisse), der kleine Speicher
 * darunter hält Liste, „gelesen“-Stand und die Warteschlange für das Banner. Ausgewertet wird app-weit im
 * `NotificationProvider` (hooks/monitoringTracker.ts), also auf jeder Seite.
 *
 * Zwei Quellen, eine Regel gegen Doppelte:
 *  1. Das einmalige State-Feld `notice {seq,kind}` (docs/api.md v1.2, Admin-Ereignisse und `notify_test`):
 *     `noticeEvent` macht daraus pro neuem `seq` genau EINE Mitteilung (Vergleich auf Ungleichheit zum
 *     gemerkten `seq`, nur solange `notice` nicht `null` ist). Diese Quelle wird zuerst ausgewertet.
 *  2. Zustandswechsel (`diffEvents`), z. B. echter Tank unter 30 %.
 *  Dedupe: Jede Art gehört zu einer Gruppe (`EVENT_GROUP`). Ein abgeleitetes Ereignis wird verworfen, wenn in den
 *  letzten 20 s schon ein Ereignis derselben Gruppe existiert (egal aus welcher Quelle); `notice`-Ereignisse
 *  werden nie wegen der Ableitung verworfen, nur ein wiederholtes `seq` zeigt nichts erneut.
 */
import { useSyncExternalStore } from 'react'
import type { Notice, TopfState } from '../api/types'
import { healthStatus, isTankLow, type HealthStatus } from './health'
import { LABELS } from './labels'
import { formatPours } from './monitoringFormat'
import { planDay } from './monitoringLight'
import { pouringsLeft } from './monitoringScores'
import { readJson, STORAGE_KEYS, writeJson } from './monitoringStorage'

export const MAX_EVENTS = 50

export type EventKind =
  | 'tank-low'
  | 'tank-ok'
  | 'critical'
  | 'stable'
  | 'offline'
  | 'online'
  | 'watered'
  | 'light-on'
  | 'light-off'
  /** nur aus `notice` */
  | 'tank-empty'
  | 'thirsty'
  | 'sensor'
  | 'test'

export interface AppEvent {
  id: string
  kind: EventKind
  title: string
  text: string
  /** Zeitpunkt (ms seit 1970) */
  at: number
  /** Ziel beim Antippen (Route) */
  to: string
  /** Zusatz nur im Banner („Jetzt auffüllen?“), nicht in der Liste */
  cta?: string
}

/** Was von einem Abruf zum nächsten verglichen wird. */
export interface Snapshot {
  tankLow: boolean
  status: HealthStatus
  offline: boolean
  pumpOn: boolean
  wateredAgoMin: number | null
  /** `null`, solange die Uhrzeit des Topfs unbekannt ist oder der Plan aus ist (dann kein Lichtwechsel). */
  lightOn: boolean | null
}

export function snapshotOf(state: TopfState, offline: boolean): Snapshot {
  return {
    tankLow: isTankLow(state),
    status: healthStatus(state.health),
    offline,
    pumpOn: state.pumpOn,
    wateredAgoMin: state.lastWateredAgoMin,
    lightOn: state.timeSet && state.light.enabled ? state.light.on : null,
  }
}

export interface DiffOptions {
  /** Schalter „Benachrichtigung erhalten (Topf auffüllen)“ auf der Tank-Seite */
  tankNotify: boolean
}

let counter = 0
function makeEvent(kind: EventKind, title: string, text: string, to: string, now: number, cta?: string): AppEvent {
  counter += 1
  return { id: `${now}-${counter}`, kind, title, text, at: now, to, cta }
}

/** Gruppe je Art für die Dedupe-Regel (siehe Kopfkommentar). */
const EVENT_GROUP: Record<EventKind, string> = {
  'tank-low': 'tank',
  'tank-empty': 'tank',
  'tank-ok': 'tank-ok',
  critical: 'health',
  stable: 'health',
  thirsty: 'health',
  offline: 'connection',
  online: 'connection',
  watered: 'watered',
  'light-on': 'light',
  'light-off': 'light',
  sensor: 'sensor',
  test: 'test',
}

/**
 * Mitteilung zu einem `notice` aus dem State (Art = Preset-Name des Admin-Ereignisses).
 * Unbekannte Arten ergeben `null` (ältere App, neue Firmware).
 */
export function noticeEvent(notice: Notice, state: TopfState, now: number, options: DiffOptions): AppEvent | null {
  switch (notice.kind) {
    case 'tank_warning':
    case 'tank_empty': {
      if (!options.tankNotify) return null
      const n = pouringsLeft(state)
      const empty = notice.kind === 'tank_empty' || n === 0
      return makeEvent(
        empty ? 'tank-empty' : 'tank-low',
        empty ? 'Tank leer' : LABELS.tank.low,
        empty ? 'Der Tank ist leer' : `Noch ${formatPours(n)}`,
        '/monitoring/tank',
        now,
        'Jetzt auffüllen?',
      )
    }
    case 'thirsty':
      return makeEvent('thirsty', 'Pflanze durstig', `Bodenfeuchte bei ${Math.round(state.moisturePct)} %`, '/monitoring/humidity', now)
    case 'critical':
      return makeEvent('critical', 'Pflanze kritisch', `Healthbar bei ${Math.round(state.health)} %`, '/monitoring/healthbar', now)
    case 'stable':
      return makeEvent('stable', 'Pflanze wieder stabil', `Healthbar bei ${Math.round(state.health)} %`, '/monitoring/healthbar', now)
    case 'watered':
      return makeEvent('watered', 'Pflanze gegossen', 'Bodenfeuchte wieder im Idealbereich', '/regulation/watering', now)
    case 'sensor_offline':
      return makeEvent('sensor', 'Bodensensor offline', 'Der Sensor liefert keine Werte', '/monitoring/humidity', now)
    case 'notify_test':
      return makeEvent('test', 'Test-Mitteilung', 'Mitteilungen funktionieren', '/monitoring/notifications', now)
    default:
      return null
  }
}

/**
 * Vergleicht den vorherigen Schnappschuss (oder `null` beim allerersten Abruf) mit dem neuen Zustand.
 * Beim ersten Abruf melden nur Warnungen (Tank niedrig, kritisch), keine „wieder gut“-Ereignisse.
 */
export function diffEvents(
  prev: Snapshot | null,
  state: TopfState,
  offline: boolean,
  now: number,
  options: DiffOptions,
): { events: AppEvent[]; snapshot: Snapshot } {
  const cur = snapshotOf(state, offline)
  const events: AppEvent[] = []

  if (prev && cur.offline !== prev.offline) {
    events.push(
      cur.offline
        ? makeEvent('offline', LABELS.offline.title, LABELS.offline.hint, '/monitoring', now)
        : makeEvent('online', 'Topf verbunden', 'Wieder erreichbar', '/monitoring', now),
    )
  }

  // Während der Topf offline ist, ist `state` nur der alte Stand: keine weiteren Ereignisse ableiten.
  if (cur.offline) return { events, snapshot: { ...(prev ?? cur), offline: true } }

  if (cur.tankLow && (!prev || !prev.tankLow)) {
    if (options.tankNotify) {
      const n = pouringsLeft(state)
      events.push(
        makeEvent(
          'tank-low',
          LABELS.tank.low,
          n === 0 ? 'Der Tank ist leer' : `Noch ${formatPours(n)}`,
          '/monitoring/tank',
          now,
          'Jetzt auffüllen?',
        ),
      )
    }
  } else if (prev && prev.tankLow && !cur.tankLow) {
    events.push(makeEvent('tank-ok', 'Wassertank aufgefüllt', `${Math.round(state.tankMl)} ml im Tank`, '/monitoring/tank', now))
  }

  if (cur.status === 'kritisch' && (!prev || prev.status !== 'kritisch')) {
    events.push(makeEvent('critical', 'Pflanze kritisch', `Healthbar bei ${Math.round(state.health)} %`, '/monitoring/healthbar', now))
  } else if (prev && prev.status !== 'stabil' && cur.status === 'stabil') {
    events.push(makeEvent('stable', 'Pflanze wieder stabil', `Healthbar bei ${Math.round(state.health)} %`, '/monitoring/healthbar', now))
  }

  if (prev) {
    const pumpStopped = prev.pumpOn && !cur.pumpOn
    const agoReset =
      cur.wateredAgoMin !== null && (prev.wateredAgoMin === null || cur.wateredAgoMin < prev.wateredAgoMin)
    if (pumpStopped || agoReset) {
      events.push(
        makeEvent(
          'watered',
          'Pflanze gegossen',
          state.lastWateredMl !== null ? `${Math.round(state.lastWateredMl)} ml` : 'Gießvorgang beendet',
          '/regulation/watering',
          now,
        ),
      )
    }
    if (prev.lightOn !== null && cur.lightOn !== null && prev.lightOn !== cur.lightOn) {
      events.push(
        makeEvent(
          cur.lightOn ? 'light-on' : 'light-off',
          cur.lightOn ? 'Lichtphase gestartet' : 'Lichtphase beendet',
          planDay(state.light).lightText.replace(' - ', ' – '),
          '/monitoring/light',
          now,
        ),
      )
    }
  }

  return { events, snapshot: cur }
}

// ---------------------------------------------------------------------------------------------
// Kleiner Speicher (Modul-Zustand + localStorage), mit React-Anbindung per useSyncExternalStore
// ---------------------------------------------------------------------------------------------

/** Doppelte Ereignisse gleicher Art innerhalb dieser Zeit (ms) werden verworfen. */
const DEDUPE_MS = 20_000
/** So lange (ms) bleibt ein Banner sichtbar. */
export const BANNER_VISIBLE_MS = 5000

let events: AppEvent[] = readJson<AppEvent[]>(STORAGE_KEYS.events, []).slice(0, MAX_EVENTS)
let readAt: number = readJson<number>(STORAGE_KEYS.eventsReadAt, 0)
let bannerQueue: AppEvent[] = []
let snapshot: Snapshot | null = readJson<Snapshot | null>(STORAGE_KEYS.eventsSnapshot, null)
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isTankNotifyOn(): boolean {
  return readJson<boolean>(STORAGE_KEYS.notifyTank, true)
}

export function setTankNotify(on: boolean): void {
  writeJson(STORAGE_KEYS.notifyTank, on)
}

/** Zuletzt gezeigtes `notice.seq` (`null` = noch keines). Vergleich nur auf Ungleichheit (seq beginnt nach Neustart wieder bei 1). */
let lastNoticeSeq: number | null = readJson<number | null>(STORAGE_KEYS.noticeSeq, null)

function addEvents(fresh: AppEvent[]): void {
  if (fresh.length === 0) return
  events = [...fresh.slice().reverse(), ...events].slice(0, MAX_EVENTS)
  bannerQueue = [...bannerQueue, ...fresh]
  writeJson(STORAGE_KEYS.events, events)
  emit()
}

/**
 * Neuen Zustand verarbeiten: erst `notice` (genau eine Mitteilung je neuem `seq`), dann die aus Zustandswechseln
 * abgeleiteten Ereignisse (ohne die, deren Gruppe schon in den letzten 20 s gemeldet wurde), speichern, Banner vormerken.
 */
export function processState(state: TopfState, offline: boolean, now: number = Date.now()): void {
  const options: DiffOptions = { tankNotify: isTankNotifyOn() }

  // Während der Topf offline ist, ist `state` nur der alte Stand: ein altes notice nicht (erneut) zeigen.
  if (!offline && state.notice && state.notice.seq !== lastNoticeSeq) {
    lastNoticeSeq = state.notice.seq
    writeJson(STORAGE_KEYS.noticeSeq, lastNoticeSeq)
    const fromNotice = noticeEvent(state.notice, state, now, options)
    if (fromNotice) addEvents([fromNotice])
  }

  const result = diffEvents(snapshot, state, offline, now, options)
  snapshot = result.snapshot
  writeJson(STORAGE_KEYS.eventsSnapshot, snapshot)
  const fresh = result.events.filter(
    (e) => !events.some((old) => EVENT_GROUP[old.kind] === EVENT_GROUP[e.kind] && now - old.at < DEDUPE_MS),
  )
  addEvents(fresh)
}

/** Alle Mitteilungen als gelesen markieren (Glocken-Punkt verschwindet). */
export function markAllRead(now: number = Date.now()): void {
  readAt = now
  writeJson(STORAGE_KEYS.eventsReadAt, readAt)
  emit()
}

/** Das aktuell anzuzeigende Banner abräumen. */
export function dismissBanner(): void {
  if (bannerQueue.length === 0) return
  bannerQueue = bannerQueue.slice(1)
  emit()
}

const getEvents = () => events
const getBannerHead = () => bannerQueue[0] ?? null
const getReadAt = () => readAt

/** Alle gespeicherten Mitteilungen, neueste zuerst. */
export function useEvents(): AppEvent[] {
  return useSyncExternalStore(subscribe, getEvents)
}

/** Gibt es Mitteilungen, die neuer sind als der letzte Besuch der Mitteilungsseite? */
export function useHasUnread(): boolean {
  const list = useEvents()
  const read = useSyncExternalStore(subscribe, getReadAt)
  return list.some((e) => e.at > read)
}

/** Das Banner, das gerade eingeblendet werden soll (ältestes noch nicht gezeigtes), sonst `null`. */
export function useBannerEvent(): AppEvent | null {
  return useSyncExternalStore(subscribe, getBannerHead)
}

/** Nur für Tests/Vorschau: Speicher leeren. */
export function clearEvents(): void {
  events = []
  bannerQueue = []
  snapshot = null
  writeJson(STORAGE_KEYS.events, events)
  writeJson(STORAGE_KEYS.eventsSnapshot, null)
  emit()
}
