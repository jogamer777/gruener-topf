import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { formatSettingValue, keyOfKind, type ReglerKind } from '../../lib/regulation'
import { SETTING_CAPTIONS, SETTING_TITLES } from '../../lib/labels'
import ReglerIcons from './ReglerIcons'
import ReglerTrack from './ReglerTrack'
import { useRegler } from './useRegler'

interface ReglerProps {
  kind: ReglerKind
  value: number
  onChange: (value: number) => void | Promise<void>
  /** Nicht bedienbar (Automatik, offline, noch kein Zustand). */
  disabled?: boolean
  /** Zusatz neben der Beschriftung, z. B. der Chip „Demo“. */
  captionExtra?: ReactNode
  className?: string
}

/**
 * Großer Regler (Spec 2.3, Component Sets 260:382 ff.): Zahl 88 px, Beschriftung, Symbole und Spur
 * 312 × 63. Antippen setzt eine von 5 Stufen, Ziehen setzt stufenlos (Pointer Events).
 */
export default function Regler({ kind, value, onChange, disabled, captionExtra, className }: ReglerProps) {
  const { value: shown, fraction, trackProps } = useRegler({ kind, value, onChange, disabled })
  const key = keyOfKind(kind)
  return (
    <div className={cn('flex flex-col items-center', className)}>
      <p className="m-0 text-metric-xl font-bold text-ink tabular-nums">{formatSettingValue(kind, shown)}</p>
      <p className="m-0 mt-[39px] flex items-center gap-2 text-[26px] leading-none font-bold text-primary">
        {SETTING_CAPTIONS[key]}
        {captionExtra}
      </p>
      <div className={cn('mt-[34px] w-[312px] max-w-[calc(100%-56px)]', disabled && 'opacity-60')}>
        <div className="mb-[5px]">
          <ReglerIcons kind={kind} size="lg" />
        </div>
        <ReglerTrack
          kind={kind}
          fraction={fraction}
          size="lg"
          disabled={disabled}
          label={SETTING_TITLES[key]}
          trackProps={trackProps}
        />
      </div>
    </div>
  )
}
