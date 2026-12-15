import { useState, type ReactNode } from 'react'
import { useTopf } from '../api/useTopf'
import { applyMock, readMock } from './deviceStateMock'
import { DeviceStateContext, type DeviceState } from './useDeviceState'

const mock = readMock()
// Vorschau „offline“: letzter Kontakt vor 2 Stunden (Figma-Beispiel)
const MOCK_LAST_SEEN = Date.now() - 2 * 3600_000

/** Startet das Polling genau einmal und stellt den Zustand per Context bereit. */
export function DeviceStateProvider({ children }: { children: ReactNode }) {
  const topf = useTopf()
  // Die Handy-Uhrzeit sendet useTopf selbst (auch erneut nach Neustart des Topfs, siehe docs/api.md).
  // Admin-Modus „App offline zeigen“ (v1.3, Sim-Feld `appOffline`, gilt für ALLE Handys): Der Topf wird weiter abgefragt,
  // die App zeigt ihn aber als offline; letzter Kontakt = Zeitpunkt, ab dem das Feld zu sehen war.
  const appOffline = topf.state?.sim?.fields.includes('appOffline') ?? false
  const [since, setSince] = useState<number | null>(null)
  // Zustand aus Props ableiten (React-Muster „setState während des Renderns“), ohne Effekt-Verzögerung
  if (appOffline && since === null) setSince(topf.lastSeen ?? 0)   // = Abruf, der das Feld zuerst brachte
  if (!appOffline && since !== null) setSince(null)

  const base: DeviceState = mock
    ? {
        ...topf,
        state: applyMock(topf.state, mock),
        offline: mock === 'offline',
        lastSeen: mock === 'offline' ? MOCK_LAST_SEEN : topf.lastSeen,
      }
    : topf
  const value: DeviceState = since === null ? base : { ...base, offline: true, lastSeen: since }

  return <DeviceStateContext.Provider value={value}>{children}</DeviceStateContext.Provider>
}
