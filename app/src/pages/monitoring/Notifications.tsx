import { useEffect } from 'react'
import MonitoringShell from '../../components/monitoring/MonitoringShell'
import NotificationItem from '../../components/monitoring/NotificationItem'
import { useNow } from '../../hooks/monitoringNow'
import { markAllRead, useEvents, type AppEvent } from '../../lib/events'
import { formatDayKey, formatTimeOfDay, WEEKDAYS_SHORT, weekdayIndex } from '../../lib/monitoringFormat'

const DAY_MS = 86_400_000

type Group = 'Heute' | 'Gestern' | 'Früher'

function groupOf(at: number, now: number): Group {
  const key = formatDayKey(at)
  if (key === formatDayKey(now)) return 'Heute'
  if (key === formatDayKey(now - DAY_MS)) return 'Gestern'
  return 'Früher'
}

/** „20:41“ für heute und gestern, sonst der Wochentag („Mi.“). */
function timeLabel(event: AppEvent, group: Group): string {
  return group === 'Früher' ? `${WEEKDAYS_SHORT[weekdayIndex(new Date(event.at))]}.` : formatTimeOfDay(event.at)
}

/** Mitteilungen (Figma `2019:631`): Ereignisse aus Zustandswechseln des Topfs, in der App gespeichert (höchstens 50). */
export default function Notifications() {
  const events = useEvents()
  useEffect(() => {
    markAllRead()
  }, [events])

  const now = useNow(60_000)
  const groups: Group[] = ['Heute', 'Gestern', 'Früher']

  return (
    <MonitoringShell back tone="card" title="Mitteilungen" titleSize="inter">
      <div className="mt-[10px] px-[17px]">
        {events.length === 0 ? (
          <p className="m-0 mt-8 px-[10px] text-[15px] leading-5 font-medium text-primary">
            Noch keine Mitteilungen. Sie erscheinen hier, sobald sich am Topf etwas ändert, zum Beispiel wenn der Wassertank fast leer ist.
          </p>
        ) : (
          groups.map((group) => {
            const list = events.filter((e) => groupOf(e.at, now) === group)
            if (list.length === 0) return null
            return (
              <section key={group} className="mb-4">
                <h2 className="m-0 mb-[10px] text-[15px] leading-5 font-bold text-primary">{group}</h2>
                <div className="flex flex-col gap-2">
                  {list.map((e) => (
                    <NotificationItem key={e.id} event={e} time={timeLabel(e, group)} />
                  ))}
                </div>
              </section>
            )
          })
        )}
      </div>
    </MonitoringShell>
  )
}
