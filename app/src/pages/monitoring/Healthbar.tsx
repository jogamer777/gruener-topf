import DetailOfflineBanner from '../../components/monitoring/DetailOfflineBanner'
import { useEffect, useState } from 'react'
import FactorRow from '../../components/monitoring/FactorRow'
import HealthHistory from '../../components/monitoring/HealthHistory'
import AppShell from '../../components/layout/AppShell'
import RingGauge from '../../components/monitoring/RingGauge'
import TipCard from '../../components/monitoring/TipCard'
import Chip from '../../components/ui/Chip'
import { useHealthSeries } from '../../hooks/monitoringHistory'
import { useNow } from '../../hooks/monitoringNow'
import { useDeviceState } from '../../hooks/useDeviceState'
import { cn } from '../../lib/cn'
import { healthStatus } from '../../lib/health'
import { formatAgo } from '../../lib/monitoringFormat'
import { factorsOf, statusWord, tipFor } from '../../lib/monitoringScores'
import { LABELS } from '../../lib/labels'

/** Dauer, in der sich der Ring füllt (Figma `2006:776`: Smart Animate 1,1 s nach 0,05 s). */
const RING_MS = 1100
const RING_DELAY_MS = 50

const STATE_WORD = { stabil: 'stabil', hinweis: 'Hinweis', kritisch: 'kritisch' } as const

/** „+3% seit letzter Woche“ / „−42% seit gestern“ aus dem App-Verlauf; ohne Vergleich ein Hinweis. */
function trendText(trend: { diff: number; days: number } | null): string {
  if (!trend) return 'Noch kein Vergleich'
  const sign = trend.diff < 0 ? '−' : '+'
  const since = trend.days >= 6 ? 'letzter Woche' : trend.days === 1 ? 'gestern' : `${trend.days} Tagen`
  return `${sign}${Math.abs(trend.diff)}% seit ${since}`
}

/** Healthbar (Figma `259:1439` stabil, `259:1912` kritisch, Laden `2006:776`/`2006:853`). */
export default function Healthbar() {
  const { state, offline, lastSeen } = useDeviceState()
  const now = useNow()
  const { series, trend } = useHealthSeries()
  // 0 = leerer Ring (Ausgangsbild), 1 = Ring füllt sich, 2 = Pille und Details blenden ein
  const [phase, setPhase] = useState<0 | 1 | 2>(0)
  useEffect(() => {
    const fill = setTimeout(() => setPhase(1), RING_DELAY_MS)
    const details = setTimeout(() => setPhase(2), RING_DELAY_MS + RING_MS)
    return () => {
      clearTimeout(fill)
      clearTimeout(details)
    }
  }, [])

  const status = state ? healthStatus(state.health) : 'stabil'
  const subtitle = offline
    ? `Offline - letzte Daten ${lastSeen === null ? 'unbekannt' : formatAgo(lastSeen, now)}`
    : lastSeen === null
      ? `Zustand ${STATE_WORD[status]} - Warte auf Daten`
      : now - lastSeen < 60_000
        ? `Zustand ${STATE_WORD[status]} - Gerade aktualisiert`
        : `Zustand ${STATE_WORD[status]} - Letztes Update ${formatAgo(lastSeen, now)}`
  const reveal = phase === 2

  return (
    <AppShell back tone="card" title={LABELS.health.title}>
      <DetailOfflineBanner />
      <p className="m-0 mt-4 px-[27px] text-[18px] leading-[22px] font-bold text-primary">{subtitle}</p>

      <div className="mx-auto mt-[65px] w-[min(339px,84.3%)]">
        <RingGauge value={state?.health ?? 0} tone={status} drawn={phase >= 1 && state !== null} durationMs={RING_MS}>
          {/* Nur die Zahl wird im Ring zentriert (Figma), der Trend hängt darunter */}
          <div className="relative">
            <span
              className={cn(
                'block text-[74px] leading-none font-bold tracking-[-0.04em] transition-opacity duration-(--duration-base) ease-ui',
                phase >= 1 ? 'opacity-100' : 'opacity-0',
              )}
            >
              {state ? `${Math.round(state.health)}%` : '–'}
            </span>
            <span
              className={cn(
                'absolute top-full left-1/2 mt-1 -translate-x-1/2 text-[18px] leading-[22px] font-bold whitespace-nowrap text-primary transition-opacity duration-(--duration-base) ease-ui',
                phase >= 1 ? 'opacity-100' : 'opacity-0',
              )}
            >
              {trendText(trend)}
            </span>
          </div>
        </RingGauge>
      </div>

      <div
        className={cn(
          'transition-[opacity,transform] duration-(--duration-slow) ease-ui',
          reveal ? 'translate-y-0 opacity-100' : 'translate-y-[60px] opacity-0',
        )}
      >
        <div className="mt-[44px] flex justify-center">
          <Chip tone={status} size="lg">
            {statusWord(status)}
          </Chip>
        </div>

        {state && (
          <div className="mt-6 flex flex-col gap-4 px-[17px]">
            <section className="rounded-card bg-bg px-5 pt-[18px] pb-[10px]">
              <h2 className="m-0 mb-[6px] text-[17px] leading-6 font-bold">Was deine Pflanze beeinflusst</h2>
              {factorsOf(state).map((f) => (
                <FactorRow key={f.key} label={f.label} score={f.score} to={f.to} chip={f.chip} />
              ))}
            </section>

            <section className="rounded-card bg-bg px-5 pt-[18px] pb-[18px]">
              <h2 className="m-0 mb-3 text-[17px] leading-6 font-bold">Verlauf · letzte 7 Tage</h2>
              <HealthHistory series={series} tone={status} />
              <p className={cn('m-0 mt-3 text-[15px] leading-5 font-bold', trend && trend.diff < 0 ? 'text-coral' : 'text-primary')}>
                {trend ? trendText(trend) : 'Der Verlauf füllt sich mit jedem Tag, an dem die App verbunden ist.'}
              </p>
            </section>

            <TipCard tip={tipFor(state)} />
          </div>
        )}
      </div>
    </AppShell>
  )
}
