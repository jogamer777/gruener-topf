import { useEffect } from 'react'
import { processState } from '../lib/events'
import { recordHealth, recordMoisture } from '../lib/monitoringHistory'
import { useDeviceState } from './useDeviceState'

/**
 * Wertet jeden neuen Gerätezustand aus: Mitteilungen aus Zustandswechseln (`lib/events.ts`) und
 * App-seitiger Verlauf (Healthbar je Tag, Bodenfeuchte alle 5 min). Hängt in `MonitoringShell`,
 * läuft also, solange eine Monitoring-Seite offen ist; der Vergleich mit dem gespeicherten Schnappschuss
 * holt Wechsel nach, die zwischendurch passiert sind.
 */
export function useMonitoringTracker(): void {
  const { state, offline } = useDeviceState()
  useEffect(() => {
    if (!state) return
    processState(state, offline)
    if (!offline) {
      recordHealth(state.health)
      recordMoisture(state.moisturePct)
    }
  }, [state, offline])
}
