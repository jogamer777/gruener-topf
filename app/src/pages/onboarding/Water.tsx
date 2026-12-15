import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import Button from '../../components/ui/Button'
import { useDeviceState } from '../../hooks/useDeviceState'
import { cn } from '../../lib/cn'

/** Figma: jeder Schritt wird 1 s hervorgehoben (`261:387` -> `261:401` -> `261:415` -> `259:69`). */
const STEP_MS = 1000
const STEPS = ['Wassertank öffnen', 'Wasser auffüllen', 'Wassertank zumachen'] as const
/** Zeilenhöhe der Schritte (57) plus Pfeil (36). */
const STEP_PITCH = 93

function Arrow() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="36"
      viewBox="0 0 20 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mx-auto block text-ink"
    >
      <path d="M10 2v32M3 27l7 7 7-7" />
    </svg>
  )
}

const REFILL_BUTTON =
  'h-9 cursor-pointer rounded-tip border-[1.5px] border-solid border-bg px-[14px] text-[14px] font-bold whitespace-nowrap transition-opacity duration-(--duration-fast) ease-ui active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40'

/** Optional: Tank als voll melden (`POST /api/tank/refill`), nur nach Bestätigung in der App. */
function RefillConfirm() {
  const { state, refill } = useDeviceState()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const full = state !== null && state.tankPct >= 100

  if (full) {
    return <p className="m-0 text-center text-[15px] font-bold text-bg">Tank ist voll</p>
  }
  if (!asking) {
    return (
      <div className="flex justify-center">
        <button type="button" onClick={() => setAsking(true)} className={cn(REFILL_BUTTON, 'bg-transparent text-bg')}>
          Tank gefüllt? Als voll melden
        </button>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center gap-3 text-bg">
      <p className="m-0 text-[15px] font-bold">Tank jetzt als voll melden?</p>
      <div className="flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await refill()
            setBusy(false)
            setAsking(false)
          }}
          className={cn(REFILL_BUTTON, 'bg-bg text-primary')}
        >
          Ja, Tank ist voll
        </button>
        <button type="button" onClick={() => setAsking(false)} className={cn(REFILL_BUTTON, 'bg-transparent text-bg')}>
          Abbrechen
        </button>
      </div>
    </div>
  )
}

/**
 * Onboarding 3 von 3 · „Zeit für Wasser!“ (Figma `261:387`, `261:401`, `261:415`, `259:69`). Die drei Schritte
 * werden automatisch im Sekundentakt hervorgehoben, danach erscheint „Einrichtung beenden“. Der Tank wird nur
 * auf ausdrücklichen Wunsch als voll gemeldet (kein automatischer Aufruf).
 */
export default function Water() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (step >= STEPS.length) return
    const timer = setTimeout(() => setStep(step + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [step])

  const finished = step >= STEPS.length

  return (
    <OnboardingFrame
      tone="card"
      counter="3 von 3"
      counterTone="secondary"
      className="min-h-[760px]"
      backdrop={
        <>
          <div aria-hidden="true" className="absolute inset-x-0 top-[210px] bottom-[165px] bg-bg" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[165px] bg-primary" />
        </>
      }
    >
      <OnboardingTitle className="relative z-10 mt-[20px] pl-7 leading-[50px]">Zeit für Wasser!</OnboardingTitle>
      <p className="relative z-10 m-0 mt-[5px] pl-[29px] text-[17px] leading-5 font-bold text-primary">So funktioniert es</p>

      <ol className="relative z-10 m-0 mx-auto mt-[90px] w-[298px] list-none p-0" aria-label="Schritte">
        <span
          aria-hidden="true"
          className={cn(
            'absolute top-0 left-0 h-[57px] w-full rounded-full bg-surface transition-[transform,opacity] duration-(--duration-base) ease-ui',
            finished && 'opacity-0',
          )}
          style={{ transform: `translateY(${Math.min(step, STEPS.length - 1) * STEP_PITCH}px)` }}
        />
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined}>
            <p
              className={cn(
                'relative m-0 flex h-[57px] items-center justify-center text-[25px] leading-[1.1] font-bold tracking-[-0.06em] transition-colors duration-(--duration-base) ease-ui',
                i > step ? 'text-ink/30' : 'text-ink', // Figma #A29D92 = Schwarz 30 %
              )}
            >
              {label}
            </p>
            {i < STEPS.length - 1 && <Arrow />}
          </li>
        ))}
      </ol>

      <div
        className={cn(
          'absolute inset-x-0 bottom-[199px] z-10 flex justify-center transition-opacity duration-(--duration-slow) ease-ui',
          finished ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <Button variant="pill" onClick={() => navigate('/onboarding/config')} disabled={!finished} className="max-w-[298px] tracking-[-0.06em]">
          Einrichtung beenden
        </Button>
      </div>

      {finished && (
        <div className="absolute inset-x-0 bottom-[60px] z-10 px-5">
          <RefillConfirm />
        </div>
      )}
    </OnboardingFrame>
  )
}
