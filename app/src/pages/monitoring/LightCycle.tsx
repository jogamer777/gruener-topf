import DetailOfflineBanner from '../../components/monitoring/DetailOfflineBanner'
import DayCard from '../../components/monitoring/DayCard'
import LightBars from '../../components/monitoring/LightBars'
import AppShell from '../../components/layout/AppShell'
import { useNow } from '../../hooks/monitoringNow'
import { useDeviceState } from '../../hooks/useDeviceState'
import { LABELS } from '../../lib/labels'
import { formatClock, WEEKDAYS_LONG, weekdayIndex } from '../../lib/monitoringFormat'

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[16px] leading-5 font-medium">
      <span className="size-[10px] rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      {label}
    </span>
  )
}

/**
 * Lichtzyklus (Figma `259:945`). Der Topf kennt einen täglichen Plan (`state.light`), keine Wochentage:
 * Wochenansicht und Tageskarten zeigen diesen Plan für alle sieben Tage („Plan“, keine Messung).
 */
export default function LightCycle() {
  const { state } = useDeviceState()
  const light = state?.light ?? null
  const now = useNow(60_000)
  const today = weekdayIndex(new Date(now))

  const note = !state
    ? ''
    : !state.light.enabled
      ? 'Der Lichtplan ist aus: Die Leuchtstäbe laufen ohne Zeitplan.'
      : !state.timeSet
        ? 'Die Uhrzeit ist noch nicht gesetzt: Die Leuchtstäbe leuchten bis dahin dauerhaft.'
        : `Plan des Topfs, gilt jeden Tag. Jetzt (${formatClock(state.localMinutes ?? 0, true)}): ${state.light.on ? 'Lichtphase' : 'Dunkelphase'}.`

  return (
    <AppShell back tone="card" title={<span className="ml-[25px]">{LABELS.light.title}</span>}>
      <DetailOfflineBanner />
      <div className="mt-[46px] px-[40px]">
        <LightBars light={light} variant="detail" today={today} />
        <div className="mt-[25px] flex flex-col items-center gap-[5px]">
          <div className="flex items-center gap-4">
            <LegendDot color="#FFE88B" label={LABELS.light.phase} />
            <LegendDot color="var(--dark-phase)" label="Dunkelphase" />
          </div>
          <LegendDot color="var(--grey-track)" label="Keine Zeitangaben" />
        </div>
        {note && <p className="m-0 mt-4 text-center text-[13px] leading-[17px] font-medium text-primary">{note}</p>}
      </div>

      <div className="mt-6 flex flex-col gap-3 px-[30px]">
        {WEEKDAYS_LONG.map((day, i) => (
          <DayCard key={day} day={day} light={light} isToday={i === today} />
        ))}
      </div>
    </AppShell>
  )
}
