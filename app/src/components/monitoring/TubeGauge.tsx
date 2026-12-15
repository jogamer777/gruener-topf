import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface TubeGaugeProps {
  /** Füllung 0–1 (von unten). */
  fill: number
  /** Farbe der Füllung als CSS-Wert, z. B. `var(--humidity)`. */
  color: string
  /** Größe und Lage per Klassen (z. B. `w-[35px] h-[147px]`). */
  className?: string
  /** `full` = Pille (Kacheln), `lg` = große Ecken (Detailseiten, Breite 105). */
  radius?: 'full' | 'lg'
  /** Füllung oben ebenfalls abgerundet (Kacheln) statt gerade (Detailseiten). */
  roundedFill?: boolean
  /** Hinter die Füllung gelegt (z. B. Idealbereich). */
  behind?: ReactNode
  /** Über die Füllung gelegt (Beschriftung, Skalenstriche). */
  children?: ReactNode
}

/** Säule (Thermometer, Feuchte, Tank; Spec 2.9): weiße Spur, Füllung von unten. */
export default function TubeGauge({ fill, color, className, radius = 'full', roundedFill = false, behind, children }: TubeGaugeProps) {
  const pct = Math.min(1, Math.max(0, fill)) * 100
  const corners = radius === 'full' ? 'rounded-full' : 'rounded-[36px]'
  return (
    <div className={cn('shrink-0 overflow-hidden bg-surface', !className?.includes('absolute') && 'relative', corners, className)}>
      {behind}
      <div
        className={cn('absolute inset-x-0 bottom-0 transition-[height] duration-(--duration-slow) ease-ui', roundedFill && 'rounded-full')}
        style={{ height: `${pct}%`, backgroundColor: color }}
      />
      {children}
    </div>
  )
}
