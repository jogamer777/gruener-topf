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
  className?: string
}

/**
 * Einstellungszeile (Spec 4.3 Bewässerung/Einstellungen): Titel (+ Chip) und Untertitel links,
 * rechts Schalter oder Pfeil. Die Karte um die Zeile liefert die Seite.
 */
export default function SettingRow({ title, subtitle, chip, checked, onChange, disabled, to, size = 'lg', className }: SettingRowProps) {
  const text = (
    <span className="block min-w-0 flex-1 text-left">
      <span className={cn('flex items-center gap-2 font-bold text-ink', size === 'lg' ? 'text-[17px]' : 'text-[16px]')}>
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
        <ChevronRight size={22} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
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
