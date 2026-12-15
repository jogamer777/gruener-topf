import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface WideButtonProps {
  to?: string
  onClick?: () => void
  children: ReactNode
  /** `green` = Hellgrün (Standard, „Temperatur steuern“), `dark` = `#444444` (Tank „Jetzt Wasser auffüllen“). */
  tone?: 'green' | 'dark'
  className?: string
}

/** Breite Aktionsfläche der Monitoring-Detailseiten (Figma: 349 × 65, Radius 20, Text 22; dunkel: 345 × 36, Radius 10, Text 21). */
export default function WideButton({ to, onClick, children, tone = 'green', className = '' }: WideButtonProps) {
  const classes =
    (tone === 'green'
      ? 'h-[65px] rounded-btn bg-secondary text-[22px]'
      : 'h-9 rounded-[10px] bg-action-dark text-[21px]') +
    ' flex w-full cursor-pointer items-center justify-center border-0 font-bold text-white no-underline transition-transform duration-(--duration-fast) ease-ui active:scale-[0.99] ' +
    className
  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} className={classes}>
      {children}
    </button>
  )
}
