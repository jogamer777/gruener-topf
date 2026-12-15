import { useSyncExternalStore } from 'react'

/*
 * Reine Demo-Schalter der Regulation (kein Gerät dahinter), in `localStorage` gemerkt.
 * Aktuell nur „Sprühnebel“: der Lite hat keine Sprühnebel-Hardware, der Schalter dient der Vorführung
 * und trägt überall den Chip „Demo“.
 */
const MIST_KEY = 'topf.demo.mist'
const listeners = new Set<() => void>()

function readMist(): boolean {
  try {
    return localStorage.getItem(MIST_KEY) === '1'
  } catch {
    return false
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setMist(on: boolean): void {
  try {
    localStorage.setItem(MIST_KEY, on ? '1' : '0')
  } catch {
    // Speicher gesperrt (privater Modus): Schalter bleibt wirkungslos
  }
  listeners.forEach((l) => l())
}

/** Zustand des Demo-Schalters „Sprühnebel“. */
export function useMist(): boolean {
  return useSyncExternalStore(subscribe, readMist, () => false)
}
