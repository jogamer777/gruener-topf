import { cn } from '../../lib/cn'

interface PatternProps {
  /** `dunkel` = Start/Intro (Figma `259:4`), `hell` = „Dein Topf ist bereit“ (`259:66`). */
  tone: 'dunkel' | 'hell'
  className?: string
}

/**
 * Bauhaus-Halbkreis-Muster als Bild (WebP, lokal). Maße und Lage wie im Figma-Frame (402 px breit):
 * dunkel 836 × 1182 bei (−132, 145), hell 820 × 1159 bei (−132, −303). Waagerecht an der Mitte
 * ausgerichtet, damit es bei 390 px symmetrisch zugeschnitten wird. Der Rahmen schneidet ab.
 */
export default function Pattern({ tone, className }: PatternProps) {
  const dark = tone === 'dunkel'
  return (
    <img
      src={dark ? 'bauhaus-dunkel.webp' : 'bauhaus-hell.webp'}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn(
        'pointer-events-none absolute left-[calc(50%-333px)] max-w-none select-none',
        dark ? 'top-[145px] h-[1182px] w-[836px]' : 'top-[-303px] h-[1159px] w-[820px]',
        className,
      )}
    />
  )
}
