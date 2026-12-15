import { WifiOff } from 'lucide-react'
import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import TipRow from '../../components/onboarding/TipRow'
import Button from '../../components/ui/Button'
import { LABELS } from '../../lib/labels'
import { POT_ADDRESS } from '../../lib/onboarding'

/**
 * „Topf nicht gefunden“ (Figma `2018:685`). Am Lite statt Bluetooth: WLAN „Gruener-Topf“ und die
 * Adresse des Topfs. „Erneut versuchen“ führt wie im Design zurück zu „Verbinde deinen Topf“.
 */
export default function NotFound() {
  const navigate = useNavigate()
  return (
    <OnboardingFrame tone="card">
      <div className="flex flex-1 flex-col px-[26px]">
        <div aria-hidden="true" className="mx-auto mt-[42px] flex size-[170px] items-center justify-center rounded-full bg-bg">
          <WifiOff size={72} strokeWidth={1.3} className="text-coral" />
        </div>
        <OnboardingTitle size="inter" className="mt-[29px]">
          Topf nicht gefunden
        </OnboardingTitle>
        <p className="m-0 mt-[11px] text-[16px] leading-[19px] font-medium text-primary">
          Wir konnten deinen Topf nicht verbinden. Prüfe kurz:
        </p>
        <ul className="m-0 mt-[18px] flex list-none flex-col gap-[10px] p-0">
          <TipRow>Ist der Topf eingeschaltet?</TipRow>
          <TipRow>Ist das Topf-WLAN verbunden?</TipRow>
          <TipRow>Bist du näher als 2 m am Topf?</TipRow>
        </ul>
        <p className="m-0 mt-4 text-[14px] leading-[18px] font-medium text-primary">
          Verbinde dein Handy mit dem WLAN <span className="whitespace-nowrap">„{LABELS.connect.ssid}“</span> und öffne dann {POT_ADDRESS}{' '}
          im Browser.
        </p>
        <Button onClick={() => navigate('/onboarding/connect', { replace: true })} className="mt-auto mb-[112px]">
          Erneut versuchen
        </Button>
      </div>
    </OnboardingFrame>
  )
}
