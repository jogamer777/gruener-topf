import { Link } from 'react-router'
import { Bell, Waves } from 'lucide-react'
import LightBars from '../../components/monitoring/LightBars'
import MetricCard from '../../components/monitoring/MetricCard'
import AppShell from '../../components/layout/AppShell'
import OfflineBanner from '../../components/monitoring/OfflineBanner'
import RingGauge from '../../components/monitoring/RingGauge'
import TubeGauge from '../../components/monitoring/TubeGauge'
import Chip from '../../components/ui/Chip'
import { useNow } from '../../hooks/monitoringNow'
import { useDeviceState } from '../../hooks/useDeviceState'
import { cn } from '../../lib/cn'
import { useHasUnread } from '../../lib/events'
import { healthStatus, isTankLow } from '../../lib/health'
import { LABELS, SHY } from '../../lib/labels'
import { formatPours, weekdayIndex } from '../../lib/monitoringFormat'
import { moistureLevel, pouringsLeft, statusWord, tempFill, TANK_FULL_PCT, type MoistureLevel } from '../../lib/monitoringScores'

/** Weicher Trennstrich -> fester Umbruch mit Bindestrich („Boden-/feuchte“), wie im Figma. */
const breakTitle = (title: string) => title.replace(SHY, '-\n')

const MOISTURE_HINT: Record<MoistureLevel, string> = {
  trocken: 'Zu trocken',
  knapp: 'Knapp im Idealbereich',
  ideal: 'Im Idealbereich',
  nass: 'Zu feucht',
}

function BellLink() {
  const unread = useHasUnread()
  return (
    <Link to="/monitoring/notifications" aria-label="Mitteilungen" className="relative flex size-11 items-center justify-center text-ink">
      <Bell size={28} strokeWidth={2} aria-hidden="true" />
      {unread && <span className="absolute top-[7px] right-[8px] size-[10px] rounded-full bg-coral" aria-label="neue Mitteilungen" />}
    </Link>
  )
}

/** Übersicht „Status deiner Pflanze“ (Figma `259:131`, offline `2019:716`). */
export default function Monitoring() {
  const { state, offline, lastSeen, refresh } = useDeviceState()
  const dim = offline || !state

  const status = state ? healthStatus(state.health) : 'stabil'
  const health = state?.health ?? 0
  const tankLow = state ? isTankLow(state) : false
  const tankPct = state?.tankPct ?? 0
  const now = useNow(60_000)
  const today = weekdayIndex(new Date(now))

  return (
    <AppShell title={'Status deiner\nPflanze'} action={<BellLink />}>
      <div className="mt-[11px] flex flex-col gap-4 px-[17px]">
        {offline && <OfflineBanner lastSeen={lastSeen} onRetry={() => void refresh()} />}

        {/* 1. Healthbar */}
        <MetricCard to="/monitoring/healthbar" label={LABELS.health.title} disabled={dim}>
          <div className="flex items-start pt-[18px] pl-8">
            <RingGauge value={health} tone={status} className="w-[131px] shrink-0">
              {/* „100%“ (drei Ziffern) etwas kleiner, damit die Zahl im Ring Luft behält */}
              <span className={cn('font-bold tracking-[-0.02em]', Math.round(health) >= 100 ? 'text-[30px] leading-none' : 'text-metric')}>
                {state ? `${Math.round(health)}%` : '–'}
              </span>
            </RingGauge>
            <div className="ml-[31px] min-w-0 pt-[19px]">
              <h2 className="m-0 text-card-title font-bold tracking-[-0.01em]">{LABELS.health.title}</h2>
              <Chip tone={status} className="mt-[8px]">
                {statusWord(status)}
              </Chip>
            </div>
          </div>
        </MetricCard>

        {/* 2. Gerätetemperatur (Lite: Chip-Temperatur, Demo) */}
        <MetricCard to="/monitoring/temperature" label={LABELS.temperature.title} disabled={dim}>
          <TubeGauge
            className="absolute top-[13px] left-[23px] h-[147px] w-[35px]"
            fill={tempFill(state?.tempC ?? null)}
            color="var(--temp)"
            roundedFill
          />
          <span className="absolute bottom-[31px] left-[70px] text-metric font-bold tracking-[-0.02em]">
            {state?.tempC == null ? '–' : `${Math.round(state.tempC)}°`}
          </span>
          <h2 className="absolute top-[16px] right-[17px] m-0 text-right text-card-title font-bold tracking-[-0.01em] whitespace-pre-line">
            {breakTitle(LABELS.temperature.titleBroken)}
          </h2>
          {LABELS.temperature.chip && <Chip className="absolute top-[88px] right-[17px]">{LABELS.temperature.chip}</Chip>}
          <span className="absolute right-[17px] bottom-[15px] text-[20px] leading-6 font-bold text-primary">
            {state?.tempC == null ? 'Kein Messwert' : LABELS.temperature.subtitle}
          </span>
        </MetricCard>

        {/* 3. Bodenfeuchte (Figma „Luftfeuchtigkeit“) */}
        <MetricCard to="/monitoring/humidity" label={LABELS.moisture.title} disabled={dim}>
          <TubeGauge
            className="absolute top-[13px] left-[23px] h-[147px] w-[35px]"
            fill={state && state.moistureValid !== false ? state.moisturePct / 100 : 0}
            color="var(--humidity)"
            roundedFill
          />
          <span className="absolute bottom-[31px] left-[70px] text-metric font-bold tracking-[-0.02em]">
            {state && state.moistureValid !== false ? `${Math.round(state.moisturePct)}%` : '–'}
          </span>
          <h2 className="absolute top-[16px] right-[17px] m-0 text-right text-card-title font-bold tracking-[-0.01em] whitespace-pre-line">
            {breakTitle(LABELS.moisture.titleBroken)}
          </h2>
          <span className="absolute right-[17px] bottom-[17px] text-[17px] leading-6 font-bold text-primary">
            {!state ? '' : state.moistureValid === false ? LABELS.moisture.sensorOffline : MOISTURE_HINT[moistureLevel(state)]}
          </span>
        </MetricCard>

        {/* 4. Füllstand Wassertank */}
        <MetricCard to="/monitoring/tank" label={LABELS.tank.title} disabled={dim}>
          <h2 className="absolute top-[22px] left-[22px] m-0 text-card-title font-bold tracking-[-0.01em] whitespace-pre-line">
            {LABELS.tank.title.replace(' ', '\n')}
          </h2>
          <Waves className="absolute top-[14px] right-[70px] text-tank" size={22} strokeWidth={1.8} aria-hidden="true" />
          <TubeGauge
            className="absolute top-[9px] right-[29px] h-[149px] w-9"
            fill={tankPct / 100}
            color={tankLow ? 'var(--danger)' : 'var(--tank)'}
            roundedFill
          />
          <span className="absolute bottom-[17px] left-[22px] text-[17px] leading-6 font-bold text-primary">
            {!state
              ? ''
              : tankPct >= TANK_FULL_PCT
                ? LABELS.tank.full
                : tankLow
                  ? LABELS.tank.low
                  : `noch ${formatPours(pouringsLeft(state))}`}
          </span>
        </MetricCard>

        {/* 5. Lichtzyklus */}
        <MetricCard to="/monitoring/light" label={LABELS.light.title} disabled={dim}>
          <LightBars light={state?.light ?? null} variant="tile" today={today} className="absolute top-[17px] left-[23px]" />
          <h2 className="absolute right-[17px] bottom-[17px] m-0 text-right text-card-title font-bold tracking-[-0.01em] whitespace-pre-line">
            {LABELS.light.title.replace('zyklus', '\nzyklus')}
          </h2>
        </MetricCard>
      </div>
    </AppShell>
  )
}
