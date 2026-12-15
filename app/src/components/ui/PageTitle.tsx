import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type PageTitleSize = 'splash' | 'overview' | 'detail' | 'inter'

const SIZES: Record<PageTitleSize, string> = {
  /** 68 px, Splash „GRÜNER TOPF“ */
  splash: 'text-splash',
  /** 48 px, Übersichten und Onboarding-Titel */
  overview: 'text-title',
  /** 55 px, Detailseiten (Zeilenhöhe 50 px) */
  detail: 'text-title-detail',
  /** 44 px, Seiten im Inter-Stil (Mitteilungen, Einstellungen, Bewässerung) */
  inter: 'text-title-inter',
}

interface PageTitleProps {
  children: ReactNode
  size?: PageTitleSize
  className?: string
}

/** Seitentitel. Linker Rand 27 px (Spec 1.4); `className` kann das überschreiben (z. B. `ml-[37px]`). */
export default function PageTitle({ children, size = 'overview', className }: PageTitleProps) {
  return (
    <h1 className={cn('m-0 px-[27px] font-bold tracking-[-0.025em] text-ink whitespace-pre-line', SIZES[size], className)}>
      {children}
    </h1>
  )
}
