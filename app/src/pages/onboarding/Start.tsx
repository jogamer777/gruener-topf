import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import Pattern from '../../components/onboarding/Pattern'
import { LABELS } from '../../lib/labels'

/**
 * Onboarding · Startseite (Figma `259:4`): „GRÜNER TOPF“ und Bauhaus-Muster. Tippen irgendwo
 * (außer auf „Einrichtung überspringen“) führt zu „Verbinde deinen Topf“.
 */
export default function Start() {
  const navigate = useNavigate()
  const [first, second] = LABELS.app.splash
  return (
    <OnboardingFrame tone="card" backdrop={<Pattern tone="dunkel" />} skipPlacement="bottom">
      <button
        type="button"
        aria-label="Einrichtung starten"
        onClick={() => navigate('/onboarding/connect')}
        className="absolute inset-0 z-0 cursor-pointer border-0 bg-transparent p-0"
      />
      <OnboardingTitle size="splash" className="pointer-events-none relative pt-[89px] pl-[29px]">
        {`${first}\n${second}`}
      </OnboardingTitle>
    </OnboardingFrame>
  )
}
