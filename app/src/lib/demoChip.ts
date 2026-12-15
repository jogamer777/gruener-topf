/*
 * Admin-Modus, nur App: Chip „Demo-Modus aktiv“ überall ausblenden (z. B. damit simulierte Werte in der
 * Vorführung wie echte wirken). Die Simulation selbst läuft weiter, das Admin-Panel zeigt sie weiterhin an.
 * Gilt nur für dieses Handy. Gespeichert in `localStorage` (übersteht Neuladen und Schließen des Tabs).
 */
import { useSyncExternalStore } from 'react'

const KEY = 'gt.demo.hideChip'

function readStored(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let hidden = readStored()
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => hidden

/** Chip „Demo-Modus aktiv“ aus- (`true`) oder wieder einblenden. */
export function setDemoChipHidden(next: boolean) {
  if (next === hidden) return
  hidden = next
  try {
    if (next) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    // localStorage nicht verfügbar: gilt bis zum Neuladen
  }
  listeners.forEach((l) => l())
}

/** Ist der Chip „Demo-Modus aktiv“ ausgeblendet? */
export function useDemoChipHidden(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
