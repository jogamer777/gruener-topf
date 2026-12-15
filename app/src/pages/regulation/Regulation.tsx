import { Droplet, Settings } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import AppShell from '../../components/layout/AppShell'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import Button from '../../components/ui/Button'
import MiniRegler from '../../components/regulation/MiniRegler'
import { useWatering } from '../../components/regulation/useWatering'
import { useDeviceState } from '../../hooks/useDeviceState'
import { formatLiters } from '../../lib/format'
import { tankDaysLeft } from '../../lib/health'
import { LABELS, SETTING_CHIPS, SETTING_TITLES } from '../../lib/labels'
import { formatAgo, formatLightRange, formatMl, kindOfKey } from '../../lib/regulation'
import type { SettingKey } from '../../api/types'

const KEYS: SettingKey[] = ['rimlight', 'moisture', 'temperature']

/**
 * Regulation Übersicht (Figma 259:715): Heute-Karte, drei Mini-Regler-Karten (bedienbar, ohne die
 * Seite zu verlassen), Bewässerungs-Karte, Zahnrad zur Demo-Seite. Die Karten verlinken auf die
 * Detailseiten; nur die Regler und der Gießen-Button fangen Berührungen selbst ab.
 */
export default function Regulation() {
  const { state, offline, setSetting } = useDeviceState()
  const locked = !state || offline

  return (
    <AppShell
      title="Regulation"
      titleClassName="mt-[-13px]"
      action={
        <Link to="/demo" aria-label="Einstellungen (Demo)" className="flex size-11 items-center justify-center text-ink">
          <Settings size={28} strokeWidth={2.3} aria-hidden="true" />
        </Link>
      }
    >
      <div className="px-[17px]">
        <TodayCard />

        <div className="mt-[13px] flex flex-col gap-[18px]">
          {KEYS.map((key) => (
            <SettingCard key={key} settingKey={key} locked={locked} onChange={(value) => setSetting(key, { value })} />
          ))}
          <WateringCard />
        </div>
      </div>
    </AppShell>
  )
}

/** Karte „Heute“: Lichtphase und Tankstand (Figma 259:715, 367 × 103, Fläche `--secondary`). */
function TodayCard() {
  const { state } = useDeviceState()
  const days = state ? tankDaysLeft(state.tankMl) : 0
  return (
    <div className="mt-[11px] flex h-[103px] flex-col rounded-card bg-secondary px-5 pt-4 text-white">
      <p className="m-0 text-[15px] leading-none font-bold">Heute</p>
      <div className="mt-[10px] flex gap-4">
        <Link to="/monitoring/light" className="block w-[156px] text-white no-underline">
          <span className="block text-[20px] leading-tight font-bold">{state ? formatLightRange(state.light) : '–'}</span>
          <span className="mt-[2px] block text-[14px] font-medium text-white/85">{LABELS.light.phase}</span>
        </Link>
        <Link to="/monitoring/tank" className="block text-white no-underline">
          <span className="block text-[20px] leading-tight font-bold">{state ? formatLiters(state.tankMl) : '–'}</span>
          <span className="mt-[2px] block text-[14px] font-medium text-white/85">
            {state ? (days < 1 ? 'Tank · weniger als 1 Tag' : `Tank · noch ${days} ${days === 1 ? 'Tag' : 'Tage'}`) : 'Tank'}
          </span>
        </Link>
      </div>
    </div>
  )
}

interface SettingCardProps {
  settingKey: SettingKey
  locked: boolean
  onChange: (value: number) => void | Promise<void>
}

/** Regler-Karte mit Mini-Regler; die ganze Karte öffnet die Detailseite. In Automatik ist der Regler wie auf der Detailseite nicht bedienbar. */
function SettingCard({ settingKey, locked, onChange }: SettingCardProps) {
  const { state } = useDeviceState()
  const setting = state?.settings[settingKey] ?? { value: 0, auto: true }
  const mode = setting.auto ? LABELS.mode.auto : LABELS.mode.manual
  const chip = SETTING_CHIPS[settingKey]

  let subtitle: string
  if (settingKey === 'rimlight') {
    const on = setting.auto ? (state?.light.on ?? true) : setting.value > 0
    subtitle = `${mode} · Pflanzenlicht ${on ? 'an' : 'aus'}`
  } else if (settingKey === 'moisture') {
    const now = !state ? '–' : state.moistureValid === false ? LABELS.moisture.sensorOffline : `${state.moisturePct} %`
    subtitle = `${mode} · Erde jetzt ${now}`
  } else {
    subtitle = `${mode} · nur Demo, ohne Wirkung`
  }

  return (
    <Card padding="none" className="relative min-h-[166px] px-[15px] pt-[16px] pb-[1px]">
      <Link
        to={`/regulation/${settingKey}`}
        aria-label={`${SETTING_TITLES[settingKey]} öffnen`}
        className="absolute inset-0 rounded-card"
      />
      <MiniRegler
        kind={kindOfKey(settingKey)}
        value={setting.value}
        disabled={locked || setting.auto}
        onChange={onChange}
        title={
          <>
            {SETTING_TITLES[settingKey]}
            {chip && <Chip>{chip}</Chip>}
          </>
        }
        subtitle={subtitle}
      />
    </Card>
  )
}

/** Karte „Bewässerung“: Portion, Button „Jetzt gießen“ (startet und öffnet die Bewässerungsseite). */
function WateringCard() {
  const navigate = useNavigate()
  const { state, canStart, lockS, tankEmpty, pumpDisabled, message, start } = useWatering()
  const auto = state?.settings.moisture.auto ?? true
  const last = state?.lastWateredAgoMin ?? null
  const history = last === null ? 'Noch nicht gegossen' : `Zuletzt ${formatAgo(last)}`

  const onWater = async () => {
    if (await start()) navigate('/regulation/watering')
  }

  return (
    <Card padding="none" className="relative h-[150px] px-5 pt-4">
      <Link to="/regulation/watering" aria-label={`${LABELS.watering.title} öffnen`} className="absolute inset-0 rounded-card" />
      <div className="pointer-events-none relative flex items-start justify-between">
        <h2 className="m-0 text-card-title-sm font-bold text-ink">{LABELS.watering.title}</h2>
        <p className="m-0 text-metric-sm font-bold text-ink">{state ? formatMl(state.portionMl) : '–'}</p>
      </div>
      <div className="relative mt-[14px]">
        <Button
          variant="water"
          icon={<Droplet size={18} strokeWidth={2} />}
          disabled={!canStart}
          onClick={onWater}
          className="relative"
        >
          {LABELS.watering.button}
        </Button>
      </div>
      <p className="pointer-events-none relative m-0 mt-[12px] text-[14px] font-medium text-primary">
        {message ?? (pumpDisabled ? 'Pumpe aus · im Admin-Modus freigeben' : tankEmpty ? 'Tank ist leer · Bitte auffüllen' : lockS > 0 ? `Bitte kurz warten · noch ${lockS} s` : `${history} · ${LABELS.watering.auto} ${auto ? 'an' : 'aus'}`)}
      </p>
    </Card>
  )
}
