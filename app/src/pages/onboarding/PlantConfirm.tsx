import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import ProgressBarButton from '../../components/onboarding/ProgressBarButton'
import { getPlant } from '../../lib/onboarding'

/**
 * Onboarding 2 von 3 · „Deine Pflanze“ (Figma `259:59`): weißer Kreis mit dem Namen der gewählten
 * Pflanze (kein Foto, wie im Design).
 */
export default function PlantConfirm() {
  const navigate = useNavigate()
  const plant = getPlant()
  return (
    <OnboardingFrame tone="bg" counter="2 von 3" counterTone="primary">
      <OnboardingTitle className="mt-[106px] pl-[46px]">Deine Pflanze</OnboardingTitle>
      <div className="mx-auto mt-[41px] flex size-[298px] items-center justify-center rounded-full bg-surface">
        <p className="m-0 px-6 text-center text-[40px] leading-[44px] font-bold tracking-[-0.05em] text-ink">{plant}</p>
      </div>
      <ProgressBarButton label="Weiter" onClick={() => navigate('/onboarding/water')} className="mt-auto mb-[134px]" />
    </OnboardingFrame>
  )
}
