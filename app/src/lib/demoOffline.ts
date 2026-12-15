/*
 * Admin-Modus, nur App: „App-Offline-Banner“ vorführen, ohne dem Topf den Strom zu nehmen.
 * Solange aktiv, meldet `DeviceStateProvider` den Topf als offline (letzter Kontakt = Zeitpunkt des Einschaltens).
 * Das Polling läuft im Hintergrund weiter, der Admin-Modus bleibt erreichbar, um es wieder auszuschalten.
 * Gespeichert in `sessionStorage`: übersteht Neuladen, nicht das Schließen des Tabs (wie das Admin-Token).
 */
import { useSyncExternalStore } from 'react'

const KEY = 'gt.demo.offline'

function readStored(): number | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    const since = raw === null ? NaN : Number(raw)
    return Number.isFinite(since) ? since : null
  } catch {
    return null
  }
}

let since: number | null = readStored()
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => since

/** Offline vorführen ein-/ausschalten. */
export function setDemoOffline(on: boolean) {
  const next = on ? (since ?? Date.now()) : null
  if (next === since) return
  since = next
  try {
    if (next === null) sessionStorage.removeItem(KEY)
    else sessionStorage.setItem(KEY, String(next))
  } catch {
    // sessionStorage nicht verfügbar: gilt bis zum Neuladen
  }
  listeners.forEach((l) => l())
}

/** Zeitpunkt (ms), seit dem die App offline spielt, sonst `null`. */
export function useDemoOffline(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
