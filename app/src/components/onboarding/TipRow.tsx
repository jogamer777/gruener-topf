import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface TipRowProps {
  children: ReactNode
  className?: string
}

/** Tipp-Zeile (Spec 4.1, „Topf nicht gefunden“): 52 hoch, Beige, Radius 16, Koralle-Punkt 10 px, Text 16 px. */
export default function TipRow({ children, className }: TipRowProps) {
  return (
    <li
      className={cn(
        'flex min-h-[52px] items-center gap-[14px] rounded-tip bg-bg px-[18px] py-2 text-[16px] leading-[1.25] font-medium text-ink',
        className,
      )}
    >
      <span aria-hidden="true" className="size-[10px] shrink-0 rounded-full bg-coral" />
      <span>{children}</span>
    </li>
  )
}
