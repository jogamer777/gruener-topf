import { useEffect, useRef, type ReactNode } from 'react'
import { sendTime } from '../api/client'
import { useTopf } from '../api/useTopf'
import { applyMock, readMock } from './deviceStateMock'
import { DeviceStateContext, type DeviceState } from './useDeviceState'

const mock = readMock()
// Vorschau „offline“: letzter Kontakt vor 2 Stunden (Figma-Beispiel)
const MOCK_LAST_SEEN = Date.now() - 2 * 3600_000

/** Startet das Polling genau einmal und stellt den Zustand per Context bereit. */
export function DeviceStateProvider({ children }: { children: ReactNode }) {
  const topf = useTopf()
  const timeSent = useRef(false)
  const reachable = topf.state !== null && !topf.offline

  // Handy-Uhrzeit einmalig beim ersten erfolgreichen Abruf schicken; Fehler (z. B. 404, solange
  // die Firmware den Endpunkt noch nicht kennt) bewusst ignorieren.
  useEffect(() => {
    if (!reachable || timeSent.current) return
    timeSent.current = true
    sendTime().catch(() => {})
  }, [reachable])

  const value: DeviceState = mock
    ? {
        ...topf,
        state: applyMock(topf.state, mock),
        offline: mock === 'offline',
        lastSeen: mock === 'offline' ? MOCK_LAST_SEEN : topf.lastSeen,
      }
    : topf

  return <DeviceStateContext.Provider value={value}>{children}</DeviceStateContext.Provider>
}
