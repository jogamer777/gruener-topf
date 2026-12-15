import type { HealthStatus } from '../../lib/health'
import { cn } from '../../lib/cn'
import { WEEKDAYS_SHORT, weekdayIndex } from '../../lib/monitoringFormat'

interface HealthHistoryProps {
  /** Sieben Tage, ältester zuerst, heute zuletzt; `null` = noch keine Daten für den Tag. */
  series: Array<{ at: number; value: number | null }>
  tone: HealthStatus
}

const W = 327
const H = 112
const PAD_Y = 8

/** Liniendiagramm „Verlauf · letzte 7 Tage“ (Spec 4.4): Mittelwert der Healthbar je Tag, aus der App-Sammlung. */
export default function HealthHistory({ series, tone }: HealthHistoryProps) {
  const color = tone === 'kritisch' ? 'var(--danger)' : tone === 'hinweis' ? 'var(--coral)' : 'var(--secondary)'
  const x = (i: number) => (series.length === 1 ? W / 2 : (i / (series.length - 1)) * (W - 24) + 12)
  const y = (v: number) => PAD_Y + (1 - v / 100) * (H - 2 * PAD_Y)
  const points = series.flatMap((s, i) => (s.value === null ? [] : [{ i, v: s.value }]))
  // Zusammenhängende Abschnitte (Lücken bleiben Lücken)
  const runs: Array<typeof points> = []
  for (const p of points) {
    const last = runs[runs.length - 1]
    if (last && last[last.length - 1].i === p.i - 1) last.push(p)
    else runs.push([p])
  }
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Verlauf der Healthbar über die letzten 7 Tage">
        {[0, 50, 100].map((g) => (
          <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} stroke="var(--white)" strokeWidth="1.5" />
        ))}
        {runs.map((run) =>
          run.length > 1 ? (
            <polyline
              key={run[0].i}
              points={run.map((p) => `${x(p.i)},${y(p.v)}`).join(' ')}
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null,
        )}
        {points.map((p) => (
          <circle key={p.i} cx={x(p.i)} cy={y(p.v)} r={p.i === series.length - 1 ? 5.5 : 4} fill={color} />
        ))}
      </svg>
      <div className="mt-1 flex">
        {series.map((s, i) => (
          <span
            key={s.at}
            className={cn('flex-1 text-center text-[13px] text-ink', i === series.length - 1 ? 'font-bold' : 'font-medium')}
          >
            {WEEKDAYS_SHORT[weekdayIndex(new Date(s.at))]}
          </span>
        ))}
      </div>
    </div>
  )
}
