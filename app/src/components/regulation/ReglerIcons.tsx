import { cn } from '../../lib/cn'
import type { ReglerKind } from '../../lib/regulation'

interface ReglerIconsProps {
  kind: ReglerKind
  /** `lg` = Detailseite, `sm` = Mini-Regler. */
  size: 'lg' | 'sm'
}

/** Winkel der acht Strahlen (Grad). */
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315]

/**
 * Sonne wie im Figma (Component Sets 260:382, 2010:528): gefüllte Scheibe (halber Radius) und acht
 * dünne Strahlen mit Abstand zur Scheibe. Gezeichnet in 42 × 42, skaliert auf `size`; die Strahlen
 * bleiben unabhängig von der Größe 1,5 px dünn.
 */
function SunIcon({ size, className }: { size: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 42 42" className={className} aria-hidden="true">
      <circle cx={21} cy={21} r={10.5} fill="currentColor" />
      {RAYS.map((deg) => {
        const rad = (deg * Math.PI) / 180
        const cos = Math.cos(rad)
        const sin = Math.sin(rad)
        return (
          <line
            key={deg}
            x1={21 + 12.5 * cos}
            y1={21 + 12.5 * sin}
            x2={21 + 21 * cos}
            y2={21 + 21 * sin}
            stroke="currentColor"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
    </svg>
  )
}

/**
 * Symbole über den Enden der Spur (Spec 2.3/2.4): Licht = kleine (28 px) und große Sonne (42 px),
 * Bodenfeuchte/Temperatur = „-“ und „+“ (Helvetica Bold 36 im Figma, hier Inter).
 * Die Zeile hat eine feste Höhe (sie bestimmt die Lage der Spur); die Sonnen sitzen per Versatz
 * wie im Figma gemessen (nicht unten bündig, die große ragt im Mini-Regler leicht über die Spur).
 */
export default function ReglerIcons({ kind, size }: ReglerIconsProps) {
  if (kind === 'light') {
    const lg = size === 'lg'
    return (
      <div className={cn('relative text-ink', lg ? 'h-[38px]' : 'h-[33px]')} aria-hidden="true">
        <SunIcon size={28} className={cn('absolute left-[5px]', lg ? 'bottom-[2px]' : 'bottom-[4px]')} />
        <SunIcon size={42} className={cn('absolute', lg ? 'right-[5px] bottom-[4px]' : 'right-[-2px] bottom-0')} />
      </div>
    )
  }
  return (
    <div
      className={cn(
        'flex items-end justify-between px-[3px] text-[36px] leading-[30px] font-bold text-ink',
        // Detailseite: Zeichen 3 px, Spur 6 px tiefer (Figma 259:541, Spur ab y 619)
        size === 'lg' && 'pt-[3px] pb-[3px]',
      )}
      aria-hidden="true"
    >
      <span>-</span>
      <span>+</span>
    </div>
  )
}
