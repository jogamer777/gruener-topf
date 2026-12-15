import type { LightPlan } from '../../api/types'
import { planDay } from '../../lib/monitoringLight'
import { cn } from '../../lib/cn'

interface DayCardProps {
  /** „Montag“ … */
  day: string
  light: LightPlan | null
  isToday?: boolean
}

/** Höhe der Phasenbalken (14–76 px) je nach Dauer. */
const barHeight = (min: number) => Math.max(14, Math.round((min / 1440) * 128))

/** Tageskarte des Lichtzyklus (Spec 2.9): 342 × 108, Radius 24, weiß; links Lichtphase, Mitte Balken, rechts Dunkelphase. */
export default function DayCard({ day, light, isToday }: DayCardProps) {
  const plan = light && light.enabled ? planDay(light) : null
  return (
    <section
      aria-label={isToday ? `${day} (heute)` : day}
      className={cn(
        'flex min-h-[108px] items-center rounded-tile bg-surface py-[18px] pr-4 pl-[19px] text-ink',
        isToday && 'outline-[2.5px] -outline-offset-[2.5px] outline-secondary',
      )}
    >
      <div className="w-[102px] shrink-0">
        <h3 className="m-0 text-[17px] font-medium leading-6">{day}</h3>
        <p className="m-0 mt-[6px] text-[15px] font-medium leading-5">
          {plan ? (
            <>
              {plan.lightText}
              <br />
              Lichtphase
            </>
          ) : (
            <span className="text-muted">Keine Zeitangaben</span>
          )}
        </p>
      </div>
      {plan && (
        <>
          {/* Balken 42 px (Figma), auf schmalen Geräten bis 34 px, damit der Text rechts nicht umbricht */}
          <div className="flex w-[92px] min-w-[76px] items-end gap-[8px]" aria-hidden="true">
            <div className="flex-1 rounded-[9px] bg-light-phase" style={{ height: barHeight(plan.lightMin) }} />
            <div className="flex-1 rounded-[9px] bg-dark-phase" style={{ height: barHeight(plan.darkMin) }} />
          </div>
          <p className="m-0 ml-2 text-[15px] font-medium leading-5">
            {plan.darkLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
            {plan.darkMin > 0 ? 'Dunkelphase' : 'Keine Dunkelphase'}
          </p>
        </>
      )}
    </section>
  )
}
