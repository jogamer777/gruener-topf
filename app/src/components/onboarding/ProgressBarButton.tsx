import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface ProgressBarButtonProps {
  /** „Weiter“ (bereit) oder „Wartet...“ (wartend). */
  label: string
  /** `true` = Balken voll hellgrün und tippbar; `false` = 35 % Deckkraft, nicht tippbar. */
  ready?: boolean
  onClick?: () => void
  /** `filled` = hellgrüner Balken (Weiter), `outline` = leerer Balken mit schwarzem Strich („Wartet...“). */
  variant?: 'filled' | 'outline'
  /** Symbol im Balken (Sanduhr bei „Wartet...“). */
  icon?: ReactNode
  className?: string
}

/**
 * Onboarding-Hauptaktion (Spec 2.5): Balken 233 × 50 (Radius 18), vom linken Rand laufend, daneben der
 * Text 44 px. Mit `onClick` ein Button, sonst nur Anzeige. Der Aufrufer setzt die Lage (`className`).
 */
export default function ProgressBarButton({ label, ready = true, onClick, variant = 'filled', icon, className }: ProgressBarButtonProps) {
  const interactive = Boolean(onClick)
  const inner = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'relative flex h-[50px] w-[233px] shrink-0 items-center justify-end rounded-r-row pr-[33px] transition-opacity duration-(--duration-slow) ease-ui',
          variant === 'filled' ? 'bg-secondary' : 'border border-l-0 border-solid border-ink bg-transparent',
          variant === 'filled' && !ready && 'opacity-35',
        )}
      >
        {icon}
      </span>
      <span
        className={cn(
          'text-action font-bold tracking-[-0.065em] whitespace-nowrap transition-colors duration-(--duration-slow) ease-ui',
          variant === 'outline' ? '-ml-[11px]' : 'ml-[14px]',
          ready || variant === 'outline' ? 'text-ink' : 'text-ink/35', // Figma: Schwarz 35 %
        )}
      >
        {label}
      </span>
    </>
  )
  const classes = cn('relative z-10 flex w-full items-center', className)
  if (!interactive) return <div className={classes}>{inner}</div>
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!ready}
      className={cn(classes, 'cursor-pointer border-0 bg-transparent p-0 text-left disabled:cursor-default')}
    >
      {inner}
    </button>
  )
}
