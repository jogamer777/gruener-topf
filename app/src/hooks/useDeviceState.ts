import { createContext, useContext } from 'react'
import type { UseTopf } from '../api/useTopf'

/** Zustand des Topfs für die ganze App (EIN Polling, siehe DeviceStateProvider). */
export type DeviceState = UseTopf

export const DeviceStateContext = createContext<DeviceState | null>(null)

/**
 * Zugriff auf den Gerätezustand: `state` (null vor der ersten Antwort), `offline`, `lastSeen`,
 * `setSetting`, `water`, `stopWater`, `refill`. Nur innerhalb von `DeviceStateProvider` nutzbar.
 */
export function useDeviceState(): DeviceState {
  const ctx = useContext(DeviceStateContext)
  if (!ctx) throw new Error('useDeviceState braucht den DeviceStateProvider')
  return ctx
}
