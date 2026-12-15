import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import ProgressBarButton from '../../components/onboarding/ProgressBarButton'
import StepList from '../../components/onboarding/StepList'
import { useDeviceState } from '../../hooks/useDeviceState'
import { LABELS } from '../../lib/labels'
import { CONNECT_TIMEOUT_MS } from '../../lib/onboarding'

/** Figma: die Schritte füllen sich im Abstand von 0,5 s (`261:330` -> `261:349` -> `261:368` -> `259:7`). */
const STEP_MS = 500

/**
 * Onboarding 1 von 3 · „Verbinde deinen Topf“ (Figma `261:330`–`259:7`). Die Verbindung wird echt
 * geprüft: Antwortet der Topf (`useDeviceState`: Zustand da, nicht offline), laufen die drei Schritte
 * im Abstand von 0,5 s grün. Nach 10 s ohne Verbindung geht es zu `/onboarding/not-found`.
 * Lite: Schritt 2 heißt „Mit dem WLAN „Gruener-Topf“ verbinden“ (kein Bluetooth).
 */
export default function Connect() {
  const navigate = useNavigate()
  const { state, offline } = useDeviceState()
  const connected = state !== null && !offline
  const steps = LABELS.connect.steps
  const [done, setDone] = useState(0)
  const connectedRef = useRef(connected)

  useEffect(() => {
    connectedRef.current = connected
  }, [connected])

  // Verbunden: Schritt für Schritt abhaken. Bricht die Verbindung vorher ab, geht es wieder bei 0 los.
  useEffect(() => {
    if (!connected) return
    const timers = steps.map((_, i) => setTimeout(() => setDone(i + 1), STEP_MS * (i + 1)))
    return () => {
      timers.forEach(clearTimeout)
      setDone(0)
    }
  }, [connected, steps])

  // Frist für den Verbindungsaufbau
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!connectedRef.current) navigate('/onboarding/not-found', { replace: true })
    }, CONNECT_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [navigate])

  const ready = done >= steps.length

  return (
    <OnboardingFrame
      tone="card"
      counter="1 von 3"
      counterTone="bg"
      backdrop={
        <>
          <div aria-hidden="true" className="absolute -top-[15px] -left-[34px] h-[330px] w-[534px] rounded-row bg-primary" />
          <div aria-hidden="true" className="absolute top-10 -left-10 size-[348px] rounded-full bg-bg" />
          <div aria-hidden="true" className="absolute -right-[81px] -bottom-[42px] size-[336px] rounded-full bg-bg" />
        </>
      }
    >
      <OnboardingTitle className="relative z-10 mt-[57px] pl-[22px] leading-[50px]">{'Verbinde\ndeinen Topf'}</OnboardingTitle>
      <StepList steps={steps} done={done} className="relative z-10 mt-[155px]" />
      <ProgressBarButton label="Weiter" ready={ready} onClick={() => navigate('/onboarding/plant')} className="mt-auto mb-[134px]" />
    </OnboardingFrame>
  )
}
