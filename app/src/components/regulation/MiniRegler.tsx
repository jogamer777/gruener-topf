import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { formatSettingValue, keyOfKind, type ReglerKind } from '../../lib/regulation'
import { SETTING_TITLES } from '../../lib/labels'
import ReglerIcons from './ReglerIcons'
import ReglerTrack from './ReglerTrack'
import { useRegler } from './useRegler'

interface MiniReglerProps {
  kind: ReglerKind
  value: number
  onChange: (value: number) => void | Promise<void>
  disabled?: boolean
  /** Titel links in der Kopfzeile (der Wert steht rechts, folgt dem Ziehen live). */
  title: ReactNode
  /** Zeile unter der Spur (z. B. „Manuell · Pflanzenlicht an“). */
  subtitle: ReactNode
  className?: string
}

/**
 * Mini-Regler-Inhalt für die Übersichtskarten (Spec 2.4, Component Sets 2010:528 ff.): Kopfzeile mit
 * Titel und Wert, Spur 254 × 43, Untertitel. Gleiche Bedienung wie der große Regler.
 * Antippbare Fläche der Karte (Link zur Detailseite) legt die Seite hinter diesen Inhalt;
 * nur Symbole und Spur fangen Berührungen selbst ab (nicht bedienbar = Berührung geht an die Karte).
 */
export default function MiniRegler({ kind, value, onChange, disabled, title, subtitle, className }: MiniReglerProps) {
  const { value: shown, fraction, trackProps } = useRegler({ kind, value, onChange, disabled })
  return (
    <div className={cn('pointer-events-none relative', className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 flex items-center gap-2 text-card-title-sm font-bold text-ink">{title}</h2>
        <p className="m-0 text-metric-sm font-bold whitespace-nowrap text-ink tabular-nums">
          {formatSettingValue(kind, shown, true)}
        </p>
      </div>
      <div className={cn('mt-[14px] w-[254px] max-w-full', disabled ? 'pointer-events-none' : 'pointer-events-auto')}>
        <div className="mb-[2px]">
          <ReglerIcons kind={kind} size="sm" />
        </div>
        <ReglerTrack
          kind={kind}
          fraction={fraction}
          size="sm"
          disabled={disabled}
          label={SETTING_TITLES[keyOfKind(kind)]}
          trackProps={trackProps}
        />
      </div>
      {/* Licht: Spur liegt 2 px tiefer (Sonnenzeile), der Untertitel bleibt auf gleicher Höhe wie bei +/- (Figma 259:715) */}
      <p className={cn('m-0 text-[15px] font-bold text-primary', kind === 'light' ? 'mt-[6px]' : 'mt-[8px]')}>{subtitle}</p>
    </div>
  )
}
