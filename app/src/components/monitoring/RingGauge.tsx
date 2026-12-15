import type { ReactNode } from 'react'
import type { HealthStatus } from '../../lib/health'
import { cn } from '../../lib/cn'

interface RingGaugeProps {
  /** 0–100 */
  value: number
  tone: HealthStatus
  /** Breite per CSS (Standard 100 % des Elternelements); Höhe folgt (quadratisch). */
  className?: string
  /** `false` = Bogen noch leer (Ausgangsbild der Lade-Animation), `true` = zeigt `value`. */
  drawn?: boolean
  /** Dauer des Füllens in ms (Healthbar-Laden: 1100). */
  durationMs?: number
  /** Inhalt in der Mitte (Zahl, Trend). */
  children?: ReactNode
}

const STROKE = 8.8
const RADIUS = 50 - STROKE / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const ARC_COLOR: Record<HealthStatus, string> = {
  stabil: 'var(--secondary)',
  hinweis: 'var(--coral)',
  kritisch: 'var(--danger)',
}

/**
 * Healthbar-Ring (Spec 2.8): Spur `--white-79`, Bogen ab 12 Uhr im Uhrzeigersinn, Winkel = Wert × 360°.
 * Ringstärke ≈ 8,8 % des Durchmessers (Figma: Innenradius-Verhältnis 0,8235), Bogenenden flach.
 */
export default function RingGauge({ value, tone, className, drawn = true, durationMs = 450, children }: RingGaugeProps) {
  const share = drawn ? Math.min(1, Math.max(0, value / 100)) : 0
  // Ein Haar-Strich bei 0 (wie der Startstrich im Figma-Frame „Healthbar · Laden“)
  const length = Math.max(share * CIRCUMFERENCE, 0.8)
  return (
    <div className={cn('relative aspect-square', className)} role="img" aria-label={`${Math.round(value)} Prozent`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="var(--white-79)" strokeWidth={STROKE} />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          stroke={ARC_COLOR[tone]}
          strokeWidth={STROKE}
          strokeDasharray={`${length} ${CIRCUMFERENCE}`}
          transform="rotate(-90 50 50)"
          style={{ transition: `stroke-dasharray ${durationMs}ms var(--ease-ui, ease-in-out), stroke ${durationMs}ms` }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>}
    </div>
  )
}
