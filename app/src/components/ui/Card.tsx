import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'

interface CardProps {
  children: ReactNode
  /** Ganze Karte antippbar: Ziel als Route (relative Links erlaubt). */
  to?: string
  /** Alternativ: Klick-Handler (Karte wird zum Button). */
  onClick?: () => void
  /** `card` = Standard-Kartenfläche, `bg` = Beige (Karten auf Detailseiten mit `--card`-Hintergrund). */
  tone?: 'card' | 'bg'
  /** `default` = 20 px seitlich, 16 px oben/unten (Spec 1.4). `none` für frei positionierte Inhalte. */
  padding?: 'default' | 'none'
  className?: string
}

/**
 * Karte: Fläche `--card`, Radius 21 (Spec 2.2). Die 17 px Seitenrand setzt die Seite (`px-[17px]` am Container),
 * nicht die Karte.
 */
export default function Card({ children, to, onClick, tone = 'card', padding = 'default', className }: CardProps) {
  const classes = cn(
    'block rounded-card text-left text-ink no-underline',
    tone === 'card' ? 'bg-card' : 'bg-bg',
    padding === 'default' && 'px-5 py-4',
    (to || onClick) && 'cursor-pointer transition-transform duration-(--duration-fast) ease-ui active:scale-[0.99]',
    className,
  )
  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn(classes, 'w-full border-0')}>
        {children}
      </button>
    )
  }
  return <div className={classes}>{children}</div>
}
