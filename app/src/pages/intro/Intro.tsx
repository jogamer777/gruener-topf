import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import Pattern from '../../components/onboarding/Pattern'
import { useDeviceState } from '../../hooks/useDeviceState'
import { cn } from '../../lib/cn'
import { healthStatus, type HealthStatus } from '../../lib/health'
import { LABELS } from '../../lib/labels'

/** Figma `261:429` -> `261:436`: nach 0,3 s füllt sich der Balken (1,2 s), nach 0,8 s weiter zu Monitoring. */
const MIN_LOADING_MS = 300
const FILL_MS = 1200
const HOLD_MS = 800
/** Kein Kontakt zum Topf: so lange (ms) warten, dann trotzdem weiter (Monitoring zeigt „Topf offline“). */
const GIVE_UP_MS = 5000
const FAILED_HOLD_MS = 1500

type Phase = 'laden' | 'geladen' | 'offline'

const STATUS_TEXT: Record<HealthStatus, string> = {
  stabil: 'Pflanze ist gesund',
  hinweis: 'Pflanze braucht Aufmerksamkeit',
  kritisch: 'Pflanze ist in Gefahr',
}

const STATUS_BAR: Record<HealthStatus, string> = {
  stabil: 'bg-secondary',
  hinweis: 'bg-coral',
  kritisch: 'bg-danger',
}

/**
 * Intro/Splash `/intro`: „GRÜNER TOPF“ mit Ladekarte. Der Balken lädt, sobald der erste Zustand des
 * Topfs da ist, bis zum Wert der Healthbar (Farbe nach Stand der Pflanze) und die App geht von selbst
 * zu `/monitoring`. Erreicht die App den Topf nicht, geht sie nach 5 s trotzdem weiter.
 */
export default function Intro() {
  const navigate = useNavigate()
  const { state, offline } = useDeviceState()
  const connected = state !== null && !offline
  const health = state?.health ?? null
  const [phase, setPhase] = useState<Phase>('laden')
  const [shown, setShown] = useState(0)

  // Zustand da: nach kurzer Ladeanzeige den Balken füllen. Der Wert wird dabei festgehalten.
  useEffect(() => {
    if (phase !== 'laden' || !connected || health === null) return
    const timer = setTimeout(() => {
      setShown(health)
      setPhase('geladen')
    }, MIN_LOADING_MS)
    return () => clearTimeout(timer)
  }, [phase, connected, health])

  // Kein Kontakt: nach 5 s aufgeben
  useEffect(() => {
    if (phase !== 'laden') return
    const timer = setTimeout(() => setPhase('offline'), GIVE_UP_MS)
    return () => clearTimeout(timer)
  }, [phase])

  // Weiter zu Monitoring
  useEffect(() => {
    if (phase === 'laden') return
    const timer = setTimeout(() => navigate('/monitoring', { replace: true }), phase === 'geladen' ? FILL_MS + HOLD_MS : FAILED_HOLD_MS)
    return () => clearTimeout(timer)
  }, [phase, navigate])

  const status = healthStatus(shown)
  const text =
    phase === 'laden' ? 'Pflanze wird geladen …' : phase === 'offline' ? LABELS.offline.title : `${STATUS_TEXT[status]} · ${shown} %`
  const [first, second] = LABELS.app.splash

  return (
    <OnboardingFrame tone="card" skip={false} backdrop={<Pattern tone="dunkel" />}>
      <OnboardingTitle size="splash" className="relative pt-[89px] pl-[29px]">
        {`${first}\n${second}`}
      </OnboardingTitle>
      <div className="absolute inset-x-[30px] bottom-[48px] z-10 rounded-tile bg-card px-[21px] pt-[18px] pb-5">
        <p aria-live="polite" className="m-0 text-[17px] leading-[21px] font-bold text-primary">
          {text}
        </p>
        <div
          role="progressbar"
          aria-label="Laden"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={phase === 'geladen' ? shown : 0}
          className="mt-[21px] h-4 overflow-hidden rounded-full bg-surface"
        >
          <div
            className={cn('h-full rounded-full ease-ui', phase === 'geladen' ? STATUS_BAR[status] : 'bg-secondary')}
            style={{
              width: phase === 'geladen' ? `max(18px, ${shown}%)` : '18px',
              transitionProperty: 'width',
              transitionDuration: `${FILL_MS}ms`,
            }}
          />
        </div>
      </div>
    </OnboardingFrame>
  )
}
