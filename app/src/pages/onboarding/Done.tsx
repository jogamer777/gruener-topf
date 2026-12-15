import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import Pattern from '../../components/onboarding/Pattern'
import { markOnboarded } from '../../lib/onboarding'

/** Figma `259:66`: nach 1,5 s weiter zum Intro. */
const DONE_MS = 1500

/** Onboarding abgeschlossen: hellgrünes Muster, „Dein Topf ist bereit“, ohne Knopf. */
export default function Done() {
  const navigate = useNavigate()

  useEffect(() => {
    markOnboarded()
    const timer = setTimeout(() => navigate('/intro', { replace: true }), DONE_MS)
    return () => clearTimeout(timer)
  }, [navigate])

  return (
    <OnboardingFrame tone="card" skip={false} backdrop={<Pattern tone="hell" />}>
      <OnboardingTitle size="splash" tracking="-0.06em" className="relative mt-[561px] pl-8 leading-[76px]">
        {'Dein Topf\nist bereit'}
      </OnboardingTitle>
    </OnboardingFrame>
  )
}
