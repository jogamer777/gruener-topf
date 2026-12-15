import { Sun, SunDim } from 'lucide-react'
import type { ReglerKind } from '../../lib/regulation'

interface ReglerIconsProps {
  kind: ReglerKind
  /** `lg` = Detailseite, `sm` = Mini-Regler. */
  size: 'lg' | 'sm'
}

/**
 * Symbole über den Enden der Spur (Spec 2.3/2.4): Licht = kleine und große Sonne,
 * Bodenfeuchte/Temperatur = „-“ und „+“ (Helvetica Bold 36 im Figma, hier Inter).
 */
export default function ReglerIcons({ kind, size }: ReglerIconsProps) {
  if (kind === 'light') {
    const small = size === 'lg' ? 24 : 22
    const large = size === 'lg' ? 38 : 31
    return (
      <div className="flex items-end justify-between text-ink" aria-hidden="true">
        <SunDim size={small} strokeWidth={2} fill="currentColor" />
        <Sun size={large} strokeWidth={2} fill="currentColor" />
      </div>
    )
  }
  return (
    <div className="flex items-end justify-between px-[3px] text-[36px] leading-[30px] font-bold text-ink" aria-hidden="true">
      <span>-</span>
      <span>+</span>
    </div>
  )
}
