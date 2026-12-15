import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'
import Toggle from '../ui/Toggle'

interface SettingRowProps {
  title: string
  subtitle?: ReactNode
  /** Chip neben dem Titel (z. B. „Demo“). */
  chip?: ReactNode
  /** Mit `checked` + `onChange`: Schalter rechts. */
  checked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  /** Mit `to`: ganze Zeile ist ein Link mit Pfeil (›) rechts. */
  to?: string
  /** Zeilenhöhe/Abstand; Titelgröße `lg` (17 px, Bewässerung) oder `md` (15–16 px, Listen). */
  size?: 'lg' | 'md'
  /**
   * Schlichte Zeile (Einstellungen Demo, Figma 2008:362): Titel regular 16 px (in Inter so breit wie Figmas Helvetica 17 px), Pfeil kleiner (18 px, etwa 11 px hoch) und 3 px weiter innen.
   * Standard `false` (fetter Titel wie in Bewässerung und Admin-Panel).
   */
  plain?: boolean
  className?: string
}

/**
 * Einstellungszeile (Spec 4.3 Bewässerung/Einstellungen): Titel (+ Chip) und Untertitel links,
 * rechts Schalter oder Pfeil. Die Karte um die Zeile liefert die Seite.
 */
export default function SettingRow({ title, subtitle, chip, checked, onChange, disabled, to, size = 'lg', plain = false, className }: SettingRowProps) {
  const text = (
    <span className="block min-w-0 flex-1 text-left">
      <span
        className={cn(
          'flex items-center gap-2 text-ink',
          plain ? 'text-[16px] font-normal' : cn('font-bold', size === 'lg' ? 'text-[17px]' : 'text-[16px]'),
        )}
      >
        {title}
        {chip}
      </span>
      {subtitle && <span className="mt-[3px] block text-[13px] leading-[1.25] font-medium text-primary">{subtitle}</span>}
    </span>
  )
  const base = cn('flex items-center gap-3 text-ink no-underline', className)
  if (to) {
    return (
      <Link to={to} className={base}>
        {text}
        <ChevronRight
          size={plain ? 18 : 22}
          strokeWidth={plain ? 3 : 2.4}
          className={cn('shrink-0 text-primary', plain && 'mr-[3px]')}
          aria-hidden="true"
        />
      </Link>
    )
  }
  return (
    <div className={base}>
      {text}
      {onChange && <Toggle checked={!!checked} onChange={onChange} label={title} disabled={disabled} />}
    </div>
  )
}
