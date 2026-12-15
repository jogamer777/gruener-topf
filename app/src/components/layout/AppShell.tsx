import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import BackButton from '../ui/BackButton'
import PageTitle, { type PageTitleSize } from '../ui/PageTitle'
import DemoBadge from './DemoBadge'
import TabBar from './TabBar'

/** Abstand Titel unter dem Zurück-Button je Titelgröße (pixelgenau gegen die Figma-Screens gemessen). */
const BACK_TITLE_MARGIN: Record<PageTitleSize, string> = {
  splash: 'mt-[10px]',
  overview: 'mt-[10px]',
  detail: 'mt-[10px]',
  inter: 'mt-[2px]',
  interLg: 'mt-[6px]',
}

export interface AppShellProps {
  children?: ReactNode
  /** „‹ Zurück“ anzeigen: `true` = einen Schritt zurück, Text = festes Ziel (Route). */
  back?: boolean | string
  /** Seitentitel (48/55 px). Zeilenumbruch mit `\n`. */
  title?: ReactNode
  /** Größe des Titels; Standard: `detail` mit Zurück-Button, sonst `overview`. */
  titleSize?: PageTitleSize
  /** Zusätzliche Klassen für den Titel (z. B. Feinlage einer einzelnen Seite); Standard: keine. */
  titleClassName?: string
  /** Element oben rechts neben dem Titel (Glocke, Zahnrad; Spec: 44 × 44 bei 342/84). */
  action?: ReactNode
  /** Kopfbereich oben: Abstand für Titel/Zurück und Demo-Hinweis (Standard an; aus im Onboarding und Intro). */
  header?: boolean
  /** Tab-Leiste unten (Standard an; aus im Onboarding und Intro). */
  tabBar?: boolean
  /** Seitenfläche: `bg` = Übersichten, `card` = Detailseiten und Onboarding (Spec 2.2). */
  tone?: 'bg' | 'card'
  className?: string
}

/**
 * Seitenrahmen (docs/design-gap.md 5.0): max. 402 px breit und zentriert, oben ggf. der Demo-Hinweis,
 * scrollender Inhalt mit 99 px Platz unten, unten die fixierte Tab-Leiste.
 * Seitenränder der Karten (17 px) setzt die Seite selbst: `<div className="px-[17px]">`.
 */
export default function AppShell({
  children,
  back,
  title,
  titleSize,
  titleClassName,
  action,
  header = true,
  tabBar = true,
  tone = 'bg',
  className,
}: AppShellProps) {
  // Live-Insel entfernt (Entscheidung 2026-12-15): der Kopf rückt um ihren Platz (y 0–51) nach oben.
  // Zurück-Button ab y 12, sonst Titel ab y 32; dazu die Statusleiste, falls die App im Vollbild läuft.
  const topPad = header ? (back ? 'pt-[calc(env(safe-area-inset-top)+12px)]' : 'pt-[calc(env(safe-area-inset-top)+32px)]') : 'pt-0'
  return (
    <div className={cn('min-h-dvh', tone === 'card' ? 'bg-card' : 'bg-bg')}>
      <div className="relative mx-auto min-h-dvh max-w-[402px]">
        {header && <DemoBadge />}
        <main className={cn('relative min-h-dvh', tabBar && 'pb-[99px]', topPad, className)}>
          {back && <BackButton to={typeof back === 'string' ? back : undefined} className="ml-[17px]" />}
          {title && (
            <PageTitle size={titleSize ?? (back ? 'detail' : 'overview')} className={cn(back && BACK_TITLE_MARGIN[titleSize ?? 'detail'], titleClassName)}>
              {title}
            </PageTitle>
          )}
          {action && <div className="absolute top-[calc(env(safe-area-inset-top)+33px)] right-4 z-10 flex size-11 items-center justify-center">{action}</div>}
          {children}
        </main>
        {tabBar && <TabBar />}
      </div>
    </div>
  )
}
