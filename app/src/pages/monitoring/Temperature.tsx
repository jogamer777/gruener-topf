import DetailOfflineBanner from '../../components/monitoring/DetailOfflineBanner'
import AppShell from '../../components/layout/AppShell'
import TubeGauge from '../../components/monitoring/TubeGauge'
import WideButton from '../../components/monitoring/WideButton'
import Chip from '../../components/ui/Chip'
import { useDeviceState } from '../../hooks/useDeviceState'
import { LABELS } from '../../lib/labels'
import { TEMP_SCALE, tempFill } from '../../lib/monitoringScores'

/** Obergrenze der Anzeige (Figma: Zielband ab 35° nach oben). */
const MAX_TEMP = 35

/** Gerätetemperatur (Figma „Temperatur“ `259:1499`). Am Lite die Chip-Temperatur, nur Demo. */
export default function Temperature() {
  const { state } = useDeviceState()
  const temp = state?.tempC ?? null
  const fill = tempFill(temp)
  const maxAt = tempFill(MAX_TEMP)
  const range = TEMP_SCALE.max - TEMP_SCALE.min

  return (
    <AppShell back tone="card" title={LABELS.temperature.titleBroken}>
      <DetailOfflineBanner />
      <div className="relative mt-[16px] h-[458px]">
        <TubeGauge
          className="absolute top-0 left-[145px] h-[458px] w-[105px]"
          radius="lg"
          fill={fill}
          color="var(--temp)"
          behind={
            <div
              className="absolute inset-x-0 top-0 bg-temp-band"
              style={{ height: `${(1 - maxAt) * 100}%`, backgroundColor: 'rgb(240 129 103 / 0.5)' }}
            />
          }
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 h-[5px]"
            style={{
              top: `calc(${(1 - maxAt) * 100}% - 2px)`,
              backgroundImage: 'repeating-linear-gradient(120deg, #F08167 0 7px, transparent 7px 13px)',
            }}
          />
          {temp !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 h-1 bg-black"
              style={{ top: `calc(${(1 - fill) * 100}% - 2px)` }}
            />
          )}
        </TubeGauge>

        <span
          className="absolute left-[261px] -translate-y-1/2 text-[20px] leading-none font-bold text-[#F5B4A3]"
          style={{ top: `${(1 - maxAt) * 100}%` }}
        >
          {MAX_TEMP}°
        </span>

        {/* Nur die Zahl sitzt mittig auf der Messmarke (Figma), der Demo-Chip hängt darunter */}
        <div className="absolute left-[262px] -translate-y-1/2" style={{ top: `${(1 - fill) * 100}%` }}>
          <p className="m-0 text-[45px] leading-[50px] font-bold tracking-[-0.02em]">{temp === null ? '–' : `${Math.round(temp)}°`}</p>
          {LABELS.temperature.chip && <Chip className="absolute top-full left-0 mt-1">{LABELS.temperature.chip}</Chip>}
        </div>
        <span className="sr-only">Skala {TEMP_SCALE.min} bis {TEMP_SCALE.max} Grad, Spanne {range}</span>
      </div>

      <p className="m-0 mt-3 px-[27px] text-[14px] leading-[18px] font-medium text-primary">
        {temp === null
          ? 'Der Topf liefert gerade keinen Messwert.'
          : 'Chip-Temperatur des Geräts, nicht die Pflanzen- oder Raumtemperatur. Nur eine Demo-Anzeige.'}
      </p>

      <div className="mt-[14px] px-[26px]">
        <WideButton to="/regulation/temperature">{LABELS.temperature.controlButton}</WideButton>
      </div>
    </AppShell>
  )
}
