import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type ChipTone = 'mint' | 'danger' | 'stabil' | 'hinweis' | 'kritisch'
export type ChipSize = 'sm' | 'md' | 'lg'

interface ChipProps {
  children: ReactNode
  /**
   * `mint`: „Empfohlen“/„Demo“ (84 × 23, r 12) · `danger`: roter Hinweis („Wassertank fast leer“) ·
   * `stabil`/`hinweis`/`kritisch`: Status-Pille der Healthbar.
   */
  tone?: ChipTone
  /** Nur für Status-Pillen: `sm` = Karte (129 × 42, Text 20), `lg` = Detail (176 × 57, Text 33). */
  size?: ChipSize
  className?: string
}

const TONES: Record<ChipTone, string> = {
  mint: 'bg-mint text-primary',
  danger: 'bg-danger text-white',
  stabil: 'bg-status-stable text-status-stable-text',
  hinweis: 'bg-status-notice text-status-notice-text',
  kritisch: 'bg-status-critical text-status-critical-text',
}

const SIZES = {
  mint: 'h-[23px] rounded-chip px-[10px] text-[12px]',
  danger: 'h-9 rounded-[8px] px-2 text-[20px]',
  statusSm: 'h-[42px] min-w-[129px] rounded-[22px] px-5 text-[20px]',
  statusMd: 'h-[48px] min-w-[150px] rounded-[24px] px-6 text-[26px]',
  statusLg: 'h-[57px] min-w-[176px] rounded-[28px] px-6 text-[33px]',
} as const

/** Chip / Status-Pille (Spec 2.9, 2.8). */
export default function Chip({ children, tone = 'mint', size = 'sm', className }: ChipProps) {
  const isStatus = tone === 'stabil' || tone === 'hinweis' || tone === 'kritisch'
  const dims = isStatus
    ? size === 'lg'
      ? SIZES.statusLg
      : size === 'md'
        ? SIZES.statusMd
        : SIZES.statusSm
    : tone === 'danger'
      ? SIZES.danger
      : SIZES.mint
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap font-bold leading-none',
        TONES[tone],
        dims,
        className,
      )}
    >
      {children}
    </span>
  )
}
