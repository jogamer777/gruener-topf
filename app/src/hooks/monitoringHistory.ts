import { useEffect, useMemo, useState } from 'react'
import { getHistory } from '../api/client'
import type { HistoryResponse } from '../api/types'
import { lastSevenDays, healthTrend, MOISTURE_LOG_INTERVAL_MS, readHealthDays, readMoistureLog } from '../lib/monitoringHistory'
import { useNow } from './monitoringNow'
import { useDeviceState } from './useDeviceState'

const REFRESH_MS = 30_000

export interface MoistureSeries {
  /** Quelle: Topf (`GET /api/history`, 4 h) oder App-Sammlung (localStorage) */
  source: 'topf' | 'app'
  /** Messpunkte, ältester zuerst: Alter in Minuten und Wert in % */
  points: Array<{ agoMin: number; value: number }>
  /** Letzte Gießvorgänge (nur vom Topf), ältester zuerst */
  waterings: HistoryResponse['waterings']
}

/**
 * Bodenfeuchte-Verlauf für die Bodenfeuchte-Seite: erst der Kurzzeitverlauf des Topfs (`getHistory()`),
 * sonst (nicht erreichbar/leer) der von der App gesammelte Verlauf aus `localStorage`.
 */
export function useMoistureSeries(): MoistureSeries {
  const { state } = useDeviceState()
  const [history, setHistory] = useState<HistoryResponse | null>(null)
  const now = useNow(REFRESH_MS)

  useEffect(() => {
    let stopped = false
    const load = async () => {
      try {
        const res = await getHistory()
        if (!stopped) setHistory(res)
      } catch {
        if (!stopped) setHistory(null)
      }
    }
    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [])

  const moisture = state && state.moistureValid !== false ? state.moisturePct : undefined
  return useMemo(() => {
    if (history && history.moisture.length >= 2) {
      const n = history.moisture.length
      const newestAgoMin = (history.sampleAgoS ?? 0) / 60
      const stepMin = history.intervalS / 60
      return {
        source: 'topf',
        points: history.moisture.map((value, i) => ({ agoMin: newestAgoMin + (n - 1 - i) * stepMin, value })),
        waterings: history.waterings,
      }
    }
    const log = readMoistureLog()
    const points = log.map((p) => ({ agoMin: (now - p.t) / 60_000, value: p.v }))
    // Aktuellen Wert als jüngsten Punkt anhängen, damit die Kurve bis „jetzt“ reicht
    if (moisture !== undefined && (points.length === 0 || points[points.length - 1].agoMin * 60_000 > MOISTURE_LOG_INTERVAL_MS / 5)) {
      points.push({ agoMin: 0, value: moisture })
    }
    return { source: 'app' as const, points, waterings: history?.waterings ?? [] }
  }, [history, moisture, now])
}

/** Healthbar der letzten 7 Tage (App-Sammlung, Mittelwert je Tag; heute = aktueller Wert) samt Trend. */
export function useHealthSeries() {
  const { state } = useDeviceState()
  const health = state?.health
  return useMemo(() => {
    const series = lastSevenDays(readHealthDays())
    if (health !== undefined) series[series.length - 1] = { ...series[series.length - 1], value: Math.round(health) }
    return { series, trend: healthTrend(series) }
  }, [health])
}
