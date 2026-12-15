import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'water' | 'skip' | 'action' | 'pill'

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  /**
   * `primary` 349 × 62 hellgrün · `secondary` 38 hoch, Fläche `--card` (auf Karten) ·
   * `water` 157 × 39 blau „Jetzt gießen“ · `skip` „Einrichtung überspringen“ ·
   * `action` 36 hoch dunkelgrau „Jetzt Wasser auffüllen“ · `pill` große weiße Pille (Onboarding „Einrichtung beenden“).
   */
  variant?: ButtonVariant
  /** Als Link rendern (Route). */
  to?: string
  /** Icon links vom Text (nur `water`: 18 px). */
  icon?: ReactNode
  className?: string
}

const BASE =
  'inline-flex items-center justify-center whitespace-nowrap font-bold no-underline cursor-pointer transition-[opacity,transform] duration-(--duration-fast) ease-ui active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'h-[62px] w-full rounded-tile border-0 bg-secondary text-[20px] text-white',
  secondary: 'h-[38px] rounded-btn border-0 bg-card px-[18px] text-[15px] text-ink',
  water: 'h-[39px] min-w-[157px] gap-2 rounded-[22px] border-0 bg-humidity px-5 text-[16px] text-white',
  skip: 'h-9 rounded-tip border-[1.5px] border-solid border-primary bg-card px-[14px] text-[14px] text-primary',
  action: 'h-9 w-full rounded-[10px] border-0 bg-action-dark text-[21px] text-white',
  pill: 'h-[77px] w-full max-w-[298px] rounded-[40px] border border-solid border-ink bg-surface text-[25px] text-ink',
}

/** Buttons nach Spec 2.5. Mit `to` wird ein Link gerendert, sonst ein `<button>`. */
export default function Button({ variant = 'primary', to, icon, className, children, type = 'button', ...rest }: ButtonProps) {
  const classes = cn(BASE, VARIANTS[variant], className)
  const content = (
    <>
      {icon && <span aria-hidden="true" className="inline-flex size-[18px] items-center justify-center">{icon}</span>}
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
