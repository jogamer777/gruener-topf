import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'

interface MetricCardProps {
  /** Ziel der Kachel (Detailseite). */
  to: string
  /** Aus (offline/noch keine Daten): 40 % Deckkraft, nicht tippbar (Spec 3.4). */
  disabled?: boolean
  /** Zugänglicher Name der Kachel. */
  label: string
  children: ReactNode
  className?: string
}

/** Kachel-Hülle der Monitoring-Übersicht: 367 × 167, Fläche `--card`, Radius 21, ganze Fläche tippbar. */
export default function MetricCard({ to, disabled, label, children, className }: MetricCardProps) {
  const classes = cn(
    'relative block h-[167px] overflow-hidden rounded-card bg-card text-ink no-underline transition-opacity duration-(--duration-slow) ease-ui',
    disabled ? 'pointer-events-none opacity-40' : 'transition-transform duration-(--duration-fast) active:scale-[0.99]',
    className,
  )
  if (disabled) {
    return (
      <div aria-disabled="true" aria-label={label} className={classes}>
        {children}
      </div>
    )
  }
  return (
    <Link to={to} aria-label={label} className={classes}>
      {children}
    </Link>
  )
}
