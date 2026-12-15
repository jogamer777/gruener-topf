/*
 * Onboarding-Zustand der App (nur lokal im Browser, `localStorage`). Fehlt `localStorage`
 * (z. B. privater Modus), läuft alles weiter, der Zustand gilt dann nur bis zum Neuladen.
 *
 * Erststart-Regel (docs/design-gap.md 5.3): Flag `onboarded` fehlt -> `/onboarding`, sonst `/intro`.
 * `resetOnboarding()` setzt alles zurück (kommt später aus dem Admin-Modus, z. B. für Vorführungen).
 */
import { LABELS } from './labels'

const ONBOARDED_KEY = 'onboarded'
const PLANT_KEY = 'onboarding.plant'

/** Pflanzen aus dem Design (Demo-Liste, Figma `259:26`). */
export const PLANTS = ['Monstera', 'Bonsai', 'Aloe Vera'] as const

/** Adresse des Topfs im eigenen WLAN (ohne Schema, im Hinweistext der Fehlerseite). */
export const POT_ADDRESS = '192.168.4.1'

/** So lange (ms) darf der Verbindungsaufbau dauern, bevor „Topf nicht gefunden“ erscheint. */
export const CONNECT_TIMEOUT_MS = 10_000

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // Speicher nicht verfügbar: ohne Merken weitermachen
  }
}

/** Wurde das Onboarding schon abgeschlossen oder übersprungen? */
export function isOnboarded(): boolean {
  return read(ONBOARDED_KEY) === '1'
}

/** Beim Abschluss und beim Überspringen aufrufen. */
export function markOnboarded() {
  write(ONBOARDED_KEY, '1')
}

/** Erststart wiederherstellen (Flag und gewählte Pflanze löschen). */
export function resetOnboarding() {
  write(ONBOARDED_KEY, null)
  write(PLANT_KEY, null)
}

/** Gewählte Pflanze, ohne Auswahl die Voreinstellung aus `labels.ts`. */
export function getPlant(): string {
  const stored = read(PLANT_KEY)
  return stored && (PLANTS as readonly string[]).includes(stored) ? stored : LABELS.app.defaultPlant
}

export function setPlant(name: string) {
  write(PLANT_KEY, name)
}
