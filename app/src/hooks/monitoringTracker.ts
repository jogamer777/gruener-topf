import { useEffect } from 'react'
import { processState } from '../lib/events'
import { recordHealth, recordMoisture } from '../lib/monitoringHistory'
import { useDeviceState } from './useDeviceState'

/**
 * Wertet jeden neuen Gerätezustand aus: Mitteilungen (`notice` und Zustandswechsel, `lib/events.ts`) und
 * App-seitiger Verlauf (Healthbar je Tag, Bodenfeuchte alle 5 min). Läuft app-weit im `NotificationProvider`
 * (nicht mehr nur auf Monitoring-Seiten); der Vergleich mit dem gespeicherten Schnappschuss holt Wechsel nach,
 * die zwischendurch passiert sind.
 */
export function useMonitoringTracker(): void {
  const { state, offline } = useDeviceState()
  useEffect(() => {
    if (!state) return
    processState(state, offline)
    if (!offline) {
      recordHealth(state.health)
      // Kein Messwert bei simuliertem Sensor-Ausfall (v1.2): nicht in den App-Verlauf schreiben
      if (state.moistureValid !== false) recordMoisture(state.moisturePct)
    }
  }, [state, offline])
}
