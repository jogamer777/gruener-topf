import type { LightPlan } from '../../api/types'
import { cn } from '../../lib/cn'
import { formatHours, WEEKDAYS_SHORT } from '../../lib/monitoringFormat'
import { planDay } from '../../lib/monitoringLight'

interface LightBarsProps {
  /** Lichtplan des Topfs; `null` oder `enabled: false` = „Keine Zeitangaben“ (grau). */
  light: LightPlan | null
  /** `tile` = Kachel der Übersicht (ohne Zahlen), `detail` = Lichtzyklus-Seite (mit Stunden und Wochentagen). */
  variant: 'tile' | 'detail'
  /** Heutiger Wochentag (Montag = 0), wird fett beschriftet. */
  today?: number
  className?: string
}

/**
 * Sieben Tagessäulen (Spec 2.2 / 4.4): Dunkelphase `#676F97` oben, Lichtphase `#FADF71` unten, Höhe = 24 h.
 * Der Topf kennt nur einen täglichen Plan: alle sieben Tage sind gleich (Darstellung des Plans, keine Messung).
 */
export default function LightBars({ light, variant, today, className }: LightBarsProps) {
  const detail = variant === 'detail'
  const plan = light && light.enabled ? planDay(light) : null
  const lightShare = plan ? plan.lightMin / 1440 : 0
  return (
    <div className={className}>
      <div className={cn('flex', detail ? 'h-[190px] gap-[5px]' : 'h-[133px] gap-[4px]')}>
        {WEEKDAYS_SHORT.map((day) => (
          <div
            key={day}
            className={cn('relative min-w-0 overflow-hidden', detail ? 'flex-1 rounded-[4px]' : 'w-[28px] rounded-[7px]')}
            style={{ backgroundColor: plan ? 'var(--dark-phase)' : 'var(--grey-track)' }}
            aria-hidden="true"
          >
            {plan && (
              <div
                className={cn(
                  'absolute inset-x-0 bottom-0 flex items-center justify-center bg-light-phase text-[16px] font-semibold text-[#2A2C3A]',
                  detail ? 'rounded-[4px]' : 'rounded-[8px]',
                )}
                style={{ height: `${lightShare * 100}%` }}
              >
                {detail && formatHours(plan.lightMin / 60)}
              </div>
            )}
            {plan && detail && plan.darkMin > 0 && (
              <div
                className="absolute inset-x-0 top-0 flex items-center justify-center text-[16px] font-semibold text-[#1E2030]"
                style={{ height: `${(1 - lightShare) * 100}%` }}
              >
                {formatHours(plan.darkMin / 60)}
              </div>
            )}
          </div>
        ))}
      </div>
      {detail && (
        <div className="mt-[8px] flex gap-[5px]" aria-hidden="true">
          {WEEKDAYS_SHORT.map((day, i) => (
            <span key={day} className={cn('flex-1 text-center text-[15px] text-[#302F2E]', i === today ? 'font-bold' : 'font-medium')}>
              {day}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
