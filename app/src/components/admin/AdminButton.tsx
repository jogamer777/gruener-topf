import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'

export type AdminButtonTone = 'plain' | 'primary' | 'warn'

interface AdminButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  /** `plain` = Beige auf der Karte, `primary` = Hellgrün, `warn` = Koralle (Zurücksetzen, Bestätigen). */
  tone?: AdminButtonTone
  /** Als Link (Route) rendern. */
  to?: string
  icon?: ReactNode
  className?: string
}

const TONES: Record<AdminButtonTone, string> = {
  plain: 'bg-bg text-ink',
  primary: 'bg-secondary text-white',
  warn: 'bg-coral text-white',
}

/**
 * Knopf des Admin-Panels (kein Figma-Vorbild): 44 px hoch (Fingerziel), Radius wie kleine Buttons,
 * Farben aus den App-Tokens. Auf Karten (`--card`) braucht es eine andere Fläche als `Button variant="secondary"`.
 */
export default function AdminButton({ tone = 'plain', to, icon, className, children, type = 'button', ...rest }: AdminButtonProps) {
  const classes = cn(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-btn border-0 px-4 py-2 text-center text-[15px] leading-[1.2] font-bold no-underline',
    'cursor-pointer transition-[opacity,transform] duration-(--duration-fast) ease-ui active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40',
    TONES[tone],
    className,
  )
  const content = (
    <>
      {icon && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      )}
      {children}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={classes}>
        {content}
      </Link>
    )
  }
  return (
    <button type={type} className={classes} {...rest}>
      {content}
    </button>
  )
}
