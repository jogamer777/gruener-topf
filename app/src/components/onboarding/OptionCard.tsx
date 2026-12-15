import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface OptionCardProps {
  title: string
  description: string
  selected: boolean
  onSelect: () => void
  /** Chip rechts oben, z. B. „Empfohlen“. */
  badge?: ReactNode
  className?: string
}

/**
 * Auswahlkarte mit Radio (Konfiguration, Spec 4.1): gewählt = weiß mit 2,5-px-Rand in Hellgrün und
 * gefülltem Radio, sonst Beige ohne Rand. Zugänglich als `radio` (Gruppe: `role="radiogroup"` beim Aufrufer).
 */
export default function OptionCard({ title, description, selected, onSelect, badge, className }: OptionCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-[112px] w-full cursor-pointer items-start gap-3 rounded-card border-solid text-left transition-colors duration-(--duration-base) ease-ui',
        selected ? 'border-[2.5px] border-secondary bg-surface px-[16.5px] py-[17px]' : 'border-0 bg-bg px-[19px] py-[19.5px]',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'mt-px flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-solid',
          selected ? 'border-secondary' : 'border-primary',
        )}
      >
        {selected && <span className="size-3 rounded-full bg-secondary" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-[20px] leading-[1.2] font-bold text-ink">{title}</span>
          {badge}
        </span>
        <span className="mt-2 block text-[15px] leading-[18px] font-medium text-primary">{description}</span>
      </span>
    </button>
  )
}
