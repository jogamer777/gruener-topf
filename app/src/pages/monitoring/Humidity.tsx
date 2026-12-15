import DetailOfflineBanner from '../../components/monitoring/DetailOfflineBanner'
import AppShell from '../../components/layout/AppShell'
import HistoryChart from '../../components/monitoring/HistoryChart'
import TubeGauge from '../../components/monitoring/TubeGauge'
import WideButton from '../../components/monitoring/WideButton'
import { useMoistureSeries } from '../../hooks/monitoringHistory'
import { useNow } from '../../hooks/monitoringNow'
import { useDeviceState } from '../../hooks/useDeviceState'
import { LABELS } from '../../lib/labels'
import { formatAgo } from '../../lib/monitoringFormat'
import { moistureBand, moistureLevel, type MoistureLevel } from '../../lib/monitoringScores'

const HINTS: Record<MoistureLevel, string> = {
  trocken: 'Die Erde ist zu trocken.',
  knapp: `Knapp im Idealbereich. Etwas mehr Feuchtigkeit tut der ${LABELS.app.defaultPlant} gut.`,
  ideal: 'Im Idealbereich. Die Erde hat genau die richtige Feuchte.',
  nass: 'Die Erde ist sehr feucht. Warte mit dem Gießen, bis sie etwas abtrocknet.',
}

/** Bodenfeuchte (Figma „Luftfeuchtigkeit“ `2017:608`): echter Sensor, Idealbereich = Gießschwelle bis 70 %. */
export default function Humidity() {
  const { state } = useDeviceState()
  const series = useMoistureSeries()
  const now = useNow(30_000)
  // v1.2: Sensor offline (Admin-Simulation) -> keine Zahl, keine Bewertung
  const valid = state !== null && state.moistureValid !== false
  const value = valid ? state.moisturePct : 0
  const band = state ? moistureBand(state) : { min: 35, max: 70 }
  const level = valid ? moistureLevel(state) : null
  const hint =
    state && !valid
      ? `${LABELS.moisture.sensorOffline}: Der Topf bekommt gerade keinen Messwert. Automatisches Gießen pausiert.`
      : level === 'trocken' && state?.settings.moisture.auto
        ? 'Die Erde ist zu trocken. Der Topf gießt gleich selbst.'
        : level
          ? HINTS[level]
          : ''
  const lastWatered =
    state && state.lastWateredAgoMin !== null
      ? `Zuletzt gegossen ${formatAgo(now - state.lastWateredAgoMin * 60_000, now)}${state.lastWateredMl ? ` · ${Math.round(state.lastWateredMl)} ml` : ''}`
      : 'Seit dem Einschalten noch nicht gegossen'

  return (
    <AppShell back tone="card" title={LABELS.moisture.title} titleSize="inter">
      <DetailOfflineBanner />
      <p className="m-0 mt-[10px] px-[27px] text-[16px] leading-5 font-medium text-primary">
        Ideal: {band.min}–{band.max} % (ab der Gießschwelle)
      </p>

      <div className="relative mt-[31px] h-[430px]">
        <TubeGauge
          className="absolute top-0 left-[145px] h-[430px] w-[105px]"
          radius="lg"
          fill={value / 100}
          color="var(--humidity)"
          behind={
            <div
              className="absolute inset-x-0 bg-mint"
              style={{ bottom: `${band.min}%`, height: `${band.max - band.min}%` }}
            />
          }
        />
        <span className="absolute top-[3px] right-[269px] text-[13px] leading-none font-medium text-primary">100 %</span>
        <span className="absolute bottom-[3px] right-[269px] text-[13px] leading-none font-medium text-primary">0 %</span>
        <span
          className="absolute right-[269px] -translate-y-1/2 text-[14px] leading-none font-bold text-primary"
          style={{ top: `${100 - (band.min + band.max) / 2}%` }}
        >
          Ideal
        </span>
        <span
          className="absolute left-[264px] -translate-y-1/2 text-[45px] leading-none font-bold tracking-[-0.02em]"
          style={{ top: valid ? `${100 - value}%` : '50%' }}
        >
          {valid ? `${Math.round(value)}%` : '–'}
        </span>
      </div>

      <p className="m-0 mt-[12px] min-h-10 px-[27px] text-[15px] leading-5 font-medium text-primary">{hint}</p>

      <div className="mt-[51px] px-[26px]">
        <WideButton to="/regulation/moisture">{LABELS.moisture.controlButton}</WideButton>
      </div>

      <section className="mx-[17px] mt-4 rounded-card bg-bg px-5 py-[18px]">
        <h2 className="m-0 text-[17px] leading-6 font-bold">Verlauf</h2>
        <p className="m-0 mb-3 text-[13px] leading-[17px] font-medium text-muted">
          {series.source === 'topf' ? 'Letzte 4 Stunden, gemessen vom Topf' : 'Von der App gesammelt, solange sie verbunden ist'}
        </p>
        {series.points.length >= 2 ? (
          <HistoryChart series={series} band={band} />
        ) : (
          <p className="m-0 text-[15px] leading-5 font-medium text-primary">Noch kein Verlauf. Er füllt sich, solange die App verbunden ist.</p>
        )}
        <p className="m-0 mt-3 text-[14px] leading-5 font-bold text-primary">{lastWatered}</p>
      </section>
    </AppShell>
  )
}
