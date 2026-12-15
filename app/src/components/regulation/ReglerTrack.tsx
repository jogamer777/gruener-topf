import type { ComponentProps } from 'react'
import { KIND_FILL, type ReglerKind } from '../../lib/regulation'
import { cn } from '../../lib/cn'

interface ReglerTrackProps {
  kind: ReglerKind
  fraction: number
  /** `lg` = 63 px hoch (Detailseite), `sm` = 43 px (Mini-Regler in der Karte). */
  size: 'lg' | 'sm'
  disabled?: boolean
  label: string
  trackProps: ComponentProps<'div'>
  className?: string
}

/**
 * Spur und Füllung der Regler (Spec 2.3): weiße Spur mit voller Rundung, Füllung in der Signalfarbe,
 * Breite = Wert. Die Füllung ist mindestens so breit wie hoch, damit ein kleiner Wert eine Rundung zeigt.
 */
export default function ReglerTrack({ kind, fraction, size, disabled, label, trackProps, className }: ReglerTrackProps) {
  return (
    <div
      {...trackProps}
      aria-label={label}
      className={cn(
        'relative w-full select-none overflow-hidden rounded-full bg-surface outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary',
        size === 'lg' ? 'h-[63px]' : 'h-[43px]',
        disabled ? 'cursor-default' : 'cursor-pointer',
        className,
      )}
    >
      {fraction > 0 && (
        <div
          aria-hidden="true"
          className={cn(
            'absolute inset-y-0 left-0 rounded-full transition-[width] duration-150 ease-out motion-reduce:transition-none',
            KIND_FILL[kind],
            size === 'lg' ? 'min-w-[63px]' : 'min-w-[43px]',
          )}
          style={{ width: `${fraction * 100}%` }}
        />
      )}
    </div>
  )
}
