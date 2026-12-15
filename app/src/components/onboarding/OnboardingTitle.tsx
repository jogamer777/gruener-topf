import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

type TitleSize = 'splash' | 'overview' | 'inter'

const SIZES: Record<TitleSize, string> = {
  /** 68 px, „GRÜNER TOPF“ und „Dein Topf ist bereit“ */
  splash: 'text-[68px] leading-[83px] tracking-[-0.02em]',
  /** 48 px, Onboarding-Schritte */
  overview: 'text-[48px] leading-[50px] tracking-[-0.05em]',
  /** 34 px, Inter (Konfiguration, Topf nicht gefunden) */
  inter: 'text-[34px] leading-[44px] tracking-normal',
}

interface OnboardingTitleProps {
  children: ReactNode
  size?: TitleSize
  className?: string
  /** Laufweite überschreiben, z. B. `-0.045em` (Helvetica-Titel sind schmaler als Inter). */
  tracking?: string
}

/** Titel der Onboarding-Seiten. Rand links setzt die Seite (`className`), `\n` bricht die Zeile um. */
export default function OnboardingTitle({ children, size = 'overview', className, tracking }: OnboardingTitleProps) {
  return (
    <h1
      className={cn('m-0 font-bold text-ink whitespace-pre-line', SIZES[size], className)}
      style={tracking ? { letterSpacing: tracking } : undefined}
    >
      {children}
    </h1>
  )
}
