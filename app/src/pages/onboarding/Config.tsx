import { useState } from 'react'
import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import OptionCard from '../../components/onboarding/OptionCard'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import { useDeviceState } from '../../hooks/useDeviceState'
import { LABELS } from '../../lib/labels'
import { getPlant, markOnboarded } from '../../lib/onboarding'

/** Lichtzeiten der Voreinstellung („passend für Monstera“): 08:00 – 20:00 als Minuten seit Mitternacht. */
const LIGHT_FROM_MIN = 480
const LIGHT_TO_MIN = 1200

function formatClock(min: number): string {
  const h = String(Math.floor(min / 60)).padStart(2, '0')
  const m = String(min % 60).padStart(2, '0')
  return `${h}:${m}`
}

/**
 * Onboarding · „Wie soll dein Topf arbeiten?“ (Figma `2018:631` Automatik, `2018:655` Manuell).
 * „Einrichtung abschließen“ schreibt ans Gerät: Lichtplan per `setLight`, Automatik/Manuell per `setSetting`
 * (`rimlight.auto`; ebenso `moisture.auto` = Topf gießt selbst unter der Bodenfeuchte-Schwelle, und
 * `temperature.auto`, das am Lite nur gespeichert wird). Ist der Topf nicht erreichbar, geht es zu „Topf nicht gefunden“.
 */
export default function Config() {
  const navigate = useNavigate()
  const { state, offline, setSetting, setLight } = useDeviceState()
  const [auto, setAuto] = useState(true)
  const [saving, setSaving] = useState(false)
  const plant = getPlant()

  async function finish() {
    if (saving) return
    if (offline || state === null) {
      navigate('/onboarding/not-found', { replace: true })
      return
    }
    setSaving(true)
    await setLight({ enabled: true, fromMin: LIGHT_FROM_MIN, toMin: LIGHT_TO_MIN })
    await setSetting('rimlight', { auto })
    await setSetting('moisture', { auto })
    await setSetting('temperature', { auto })
    markOnboarded()
    navigate('/onboarding/done')
  }

  return (
    <OnboardingFrame tone="card" counter="Letzter Schritt" counterTone="secondary" counterSize="sm">
      <div className="flex flex-1 flex-col px-[26px]">
        <OnboardingTitle size="inter" className="mt-[19px]">
          {'Wie soll dein Topf\narbeiten?'}
        </OnboardingTitle>

        <div role="radiogroup" aria-label="Betriebsart" className="mt-[23px] flex flex-col gap-[14px]">
          <OptionCard
            title={LABELS.mode.auto}
            description="Der Topf regelt Licht, Wasser und Klima selbst."
            selected={auto}
            onSelect={() => setAuto(true)}
            badge={<Chip tone="mint">Empfohlen</Chip>}
          />
          <OptionCard
            title={LABELS.mode.manual}
            description="Du stellst alles selbst ein. Hinweise bekommst du trotzdem."
            selected={!auto}
            onSelect={() => setAuto(false)}
          />
        </div>

        <section aria-label="Lichtzeiten" className="mt-[19px] flex h-24 items-center justify-between rounded-card bg-bg px-5">
          <div>
            <h2 className="m-0 text-[18px] leading-[22px] font-bold text-ink">Lichtzeiten</h2>
            <p className="m-0 mt-1 text-[26px] leading-[32px] font-bold tracking-[-0.03em] whitespace-nowrap text-ink">
              {formatClock(LIGHT_FROM_MIN)} – {formatClock(LIGHT_TO_MIN)}
            </p>
          </div>
          <p className="m-0 text-right text-[13px] whitespace-pre-line leading-4 font-medium text-primary">
            {'passend für\n'}
            {plant}
          </p>
        </section>

        <p className="m-0 mt-4 pl-[2px] text-[14px] leading-[18px] font-medium text-primary">
          Du kannst das später jederzeit in Regulation ändern.
        </p>

        <Button onClick={finish} disabled={saving} className="mt-auto mb-[42px]">
          Einrichtung abschließen
        </Button>
      </div>
    </OnboardingFrame>
  )
}
