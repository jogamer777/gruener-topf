import { useState } from 'react'
import AppShell from '../../../components/layout/AppShell'
import Chip from '../../../components/ui/Chip'
import { cn } from '../../../lib/cn'
import Toggle from '../../../components/ui/Toggle'
import LightSwitch from '../../../components/regulation/LightSwitch'
import ModeSwitch from '../../../components/regulation/ModeSwitch'
import Regler from '../../../components/regulation/Regler'
import { useDeviceState } from '../../../hooks/useDeviceState'
import { LABELS, SETTING_CHIPS } from '../../../lib/labels'
import { formatSettingValue, formatLightRange, kindOfKey, minutesToTime, timeToMinutes } from '../../../lib/regulation'
import type { SettingKey } from '../../../api/types'

/** Titel der Detailseiten (Figma: „Rimlight Steuerung“, „Luft-feuchtigkeit“, „Temperatur-Steuerung“). */
const TITLES: Record<SettingKey, string> = {
  rimlight: LABELS.rimlight.title,
  moisture: LABELS.moisture.titleBroken,
  temperature: LABELS.temperature.titleBroken,
}

/** Helligkeit, auf die „Licht ein“ zurückspringt, wenn noch kein Wert gemerkt ist. */
const DEFAULT_LIGHT_VALUE = 60

const INPUT_CLASS =
  'h-[40px] w-[96px] rounded-[12px] border-0 bg-surface px-3 text-[17px] font-bold text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 [&::-webkit-calendar-picker-indicator]:hidden'

/**
 * Detailseite eines Reglers (Spec 4.3): eine Datei für `rimlight`, `moisture` und `temperature`.
 *
 * Bedeutung am Lite (siehe HANDOVER.md, „Licht ein/aus“ und `docs/api.md` v1.1):
 *  - Umschalter Automatik/Manuell = `settings.<key>.auto`.
 *  - Rimlight Automatik: folgt dem Lichtplan (Zeiten und Plan-Schalter in der Karte „Lichtzeiten“, `POST /api/light`);
 *    Manuell: dauerhaft an mit der Helligkeit des Reglers, der Schalter „Pflanzenlicht“ setzt sie auf 0 (aus) bzw. zurück.
 *  - Bodenfeuchte: Regler = Gießschwelle; Automatik = der Topf gießt selbst darunter.
 *  - Gerätetemperatur: Regler nur Demo (gespeichert, ohne Wirkung), Chip „Demo“.
 * In Automatik ist der Regler sichtbar, aber nicht bedienbar (Figma 259:434 u. a.).
 */
export default function RegulationDetail({ settingKey }: { settingKey: SettingKey }) {
  const { state, offline, setSetting, setLight } = useDeviceState()
  const kind = kindOfKey(settingKey)
  const setting = state?.settings[settingKey] ?? { value: 0, auto: true }
  const locked = !state || offline
  const chip = SETTING_CHIPS[settingKey]

  // Letzte Helligkeit > 0 merken, damit „Licht ein“ sie wiederherstellen kann
  const [lastLight, setLastLight] = useState(DEFAULT_LIGHT_VALUE)
  if (settingKey === 'rimlight' && setting.value > 0 && setting.value !== lastLight) setLastLight(setting.value)

  const hint = setting.auto ? LABELS[settingKey].autoHint : LABELS[settingKey].manualHint

  const currentValue =
    settingKey === 'moisture' && state
      ? state.moistureValid === false
        ? LABELS.moisture.sensorOffline
        : formatSettingValue('humidity', state.moisturePct, true)
      : settingKey === 'temperature' && state
        ? state.tempC === null
          ? '–'
          : `${state.tempC.toFixed(1).replace('.', ',')}°`
        : null

  return (
    <AppShell back tone="card" title={TITLES[settingKey]}>
      <div className="mt-[32px]">
        <ModeSwitch
          auto={setting.auto}
          disabled={locked}
          onChange={(auto) => setSetting(settingKey, { auto })}
        />
      </div>

      <div className="mt-[29px]">
        {settingKey === 'rimlight' ? (
          setting.auto ? (
            <LightSwitch on={state?.light.on ?? true} />
          ) : (
            <LightSwitch
              on={setting.value > 0}
              disabled={locked}
              onChange={(on) => setSetting('rimlight', { value: on ? lastLight : 0 })}
            />
          )
        ) : (
          <div className="flex items-start justify-between gap-3 px-[37px]">
            <p className="m-0 max-w-[190px] text-[26px] leading-[29px] font-bold text-ink">
              {LABELS[settingKey].currentLabel}
            </p>
            {currentValue && <p className="m-0 text-[26px] leading-[29px] font-bold text-primary tabular-nums">{currentValue}</p>}
          </div>
        )}
      </div>

      <Regler
        kind={kind}
        value={setting.value}
        disabled={locked || setting.auto}
        onChange={(value) => setSetting(settingKey, { value })}
        captionExtra={chip ? <Chip>{chip}</Chip> : undefined}
        className="mt-[41px]"
      />

      <p
        className={cn(
          'm-0 text-[22px] leading-[27px] font-bold text-ink',
          // +/-: die Spur liegt 6 px tiefer als die Licht-Spur, der Hinweis bleibt auf seiner Höhe (Figma 259:541)
          kind === 'light' ? 'mt-[24px]' : 'mt-[18px]',
          // Rimlight Automatik (Figma 259:434): Einzug 37 px, Umbruch nach „wird“
          settingKey === 'rimlight' && setting.auto ? 'max-w-[317px] pr-0 pl-[37px]' : 'px-[33px]',
        )}
      >
        {hint}
      </p>
      {settingKey === 'moisture' && !setting.auto && (
        <p className="m-0 mt-[10px] px-[33px] text-[15px] font-medium text-primary">Im Modus Manuell gießt der Topf nur auf Befehl.</p>
      )}
      {offline && (
        <p className="m-0 mt-[12px] px-[33px] text-[15px] font-bold text-coral">
          {LABELS.offline.title}: Änderungen sind gerade nicht möglich.
        </p>
      )}

      {settingKey === 'rimlight' && setting.auto && state && (
        <LightPlanCard
          light={state.light}
          disabled={locked}
          onEnabled={(enabled) => setLight({ enabled })}
          onFrom={(fromMin) => setLight({ fromMin })}
          onTo={(toMin) => setLight({ toMin })}
        />
      )}
    </AppShell>
  )
}

interface LightPlanCardProps {
  light: { enabled: boolean; fromMin: number; toMin: number }
  disabled: boolean
  onEnabled: (enabled: boolean) => void
  onFrom: (minutes: number) => void
  onTo: (minutes: number) => void
}

/** Karte „Lichtzeiten“ (angelehnt an Konfiguration 2018:631): Lichtplan an/aus und Zeiten der Lichtphase. */
function LightPlanCard({ light, disabled, onEnabled, onFrom, onTo }: LightPlanCardProps) {
  const commit = (apply: (minutes: number) => void, current: number) => (e: { currentTarget: HTMLInputElement }) => {
    const minutes = timeToMinutes(e.currentTarget.value)
    if (minutes !== null && minutes !== current) apply(minutes)
  }
  return (
    <section className="mx-[26px] mt-[26px] rounded-card bg-bg px-5 py-4" aria-label="Lichtzeiten">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[18px] font-bold text-ink">Lichtzeiten</h2>
          <p className="m-0 mt-[2px] text-[26px] leading-[1.15] font-bold text-ink">{formatLightRange(light)}</p>
        </div>
        <Toggle checked={light.enabled} onChange={onEnabled} label="Lichtplan" disabled={disabled} />
      </div>
      <div className="mt-3 flex items-center gap-3 text-[15px] font-medium text-primary">
        <label className="flex items-center gap-2">
          von
          <input
            key={`from-${light.fromMin}`}
            type="time"
            defaultValue={minutesToTime(light.fromMin)}
            disabled={disabled || !light.enabled}
            onBlur={commit(onFrom, light.fromMin)}
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex items-center gap-2">
          bis
          <input
            key={`to-${light.toMin}`}
            type="time"
            defaultValue={minutesToTime(light.toMin)}
            disabled={disabled || !light.enabled}
            onBlur={commit(onTo, light.toMin)}
            className={INPUT_CLASS}
          />
        </label>
      </div>
      <p className="m-0 mt-2 text-[13px] leading-[1.25] font-medium text-primary">
        {light.enabled
          ? 'Außerhalb der Lichtzeiten sind die Leuchtstäbe aus.'
          : 'Ohne Lichtplan leuchten die Leuchtstäbe durchgehend.'}
      </p>
    </section>
  )
}
