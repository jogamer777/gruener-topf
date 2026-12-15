import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { LABELS } from '../../lib/labels'
import { useSkipOnboarding } from '../../lib/onboardingNav'
import AppShell from '../layout/AppShell'
import Button from '../ui/Button'

type CounterTone = 'primary' | 'secondary' | 'bg'

const COUNTER_TONES: Record<CounterTone, string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  bg: 'text-bg',
}

interface OnboardingFrameProps {
  children?: ReactNode
  /** Seitenfläche: `card` (Start, Verbinden, Wasser, Konfiguration) oder `bg` (Pflanze). */
  tone?: 'card' | 'bg'
  /** Zähler oben rechts, z. B. „1 von 3“ (41 px) oder „Letzter Schritt“ (16 px). */
  counter?: string
  counterTone?: CounterTone
  counterSize?: 'lg' | 'sm'
  /** „Einrichtung überspringen“ (Standard an). */
  skip?: boolean
  /** `top` = oben links in der Kopfzeile (Standard), `bottom` = unten mittig (Startseite). */
  skipPlacement?: 'top' | 'bottom'
  /** Hintergrundebene (Muster, Kreise), liegt unter dem Inhalt. */
  backdrop?: ReactNode
  className?: string
}

/**
 * Rahmen aller Onboarding-Seiten: ohne Tab-Leiste und Live-Aktivität, Kopfzeile bei y = 62 mit
 * Überspringen links und Zähler rechts (Spec 4.1). Der Inhalt ist eine Spalte über die ganze Höhe,
 * `mt-auto` schiebt Elemente nach unten. Ränder und Kreise werden abgeschnitten (kein Quer-Scrollen).
 */
export default function OnboardingFrame({
  children,
  tone = 'card',
  counter,
  counterTone = 'primary',
  counterSize = 'lg',
  skip = true,
  skipPlacement = 'top',
  backdrop,
  className,
}: OnboardingFrameProps) {
  const skipOnboarding = useSkipOnboarding()
  return (
    <AppShell tabBar={false} liveIsland={false} tone={tone}>
      <div className={cn('relative flex min-h-dvh flex-col overflow-hidden', className)}>
        {backdrop}
        {(counter || (skip && skipPlacement === 'top')) && (
          <div className="relative z-10 mt-[62px] flex h-9 shrink-0 items-center justify-between px-5">
            {skip && skipPlacement === 'top' ? (
              <Button variant="skip" onClick={skipOnboarding} className="w-[207px]">
                {LABELS.nav.skip}
              </Button>
            ) : (
              <span />
            )}
            {counter && (
              <span
                className={cn(
                  'font-bold whitespace-nowrap',
                  COUNTER_TONES[counterTone],
                  counterSize === 'lg' ? 'text-counter tracking-[-0.06em] [word-spacing:0.1em]' : 'text-[16px] tracking-normal',
                )}
              >
                {counter}
              </span>
            )}
          </div>
        )}
        {skip && skipPlacement === 'bottom' && (
          <div className="absolute inset-x-0 bottom-[40px] z-10 flex justify-center">
            <Button variant="skip" onClick={skipOnboarding} className="w-[207px]">
              {LABELS.nav.skip}
            </Button>
          </div>
        )}
        {children}
      </div>
    </AppShell>
  )
}
