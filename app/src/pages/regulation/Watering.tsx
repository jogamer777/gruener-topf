import AppShell from '../../components/layout/AppShell'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SettingRow from '../../components/regulation/SettingRow'
import WaterButton from '../../components/regulation/WaterButton'
import { useWatering } from '../../components/regulation/useWatering'
import { useDeviceState } from '../../hooks/useDeviceState'
import { formatLiters } from '../../lib/format'
import { tankDaysLeft } from '../../lib/health'
import { LABELS } from '../../lib/labels'
import { formatAgo, formatMl } from '../../lib/regulation'
import { setMist, useMist } from '../../lib/regulationDemo'

/**
 * Bewässerung (Figma 2016:541 Ruhe, 2016:610 Läuft, 2016:679 Fertig). Der Kreis startet eine Portion
 * (`POST /api/water`, am Lite 60 ml); während die Pumpe läuft, zeigt er den Fortschritt aus
 * `pumpRemainingS` und stoppt per Tippen. Gesperrt (Pause/Budget, `waterLockS`) oder bei leerem Tank
 * ist der Kreis inaktiv und die Seite erklärt warum. „Sprühnebel“ ist eine reine Demo (keine Hardware).
 */
export default function Watering() {
  const { setSetting } = useDeviceState()
  const w = useWatering()
  const mist = useMist()
  const { state, phase } = w
  const portion = state?.portionMl ?? 60
  const days = state ? tankDaysLeft(state.tankMl) : 0
  const autoOn = state?.settings.moisture.auto ?? true

  let title: string
  let lines: string[]
  if (phase === 'running') {
    title = 'Pumpe läuft …'
    lines = [`Gießt ${formatMl(portion)} aus dem Tank · noch ${w.remainingS} s`, 'Tippen stoppt die Pumpe']
  } else if (phase === 'done') {
    title = 'Fertig gegossen'
    lines = [`${formatMl(state?.lastWateredMl ?? portion)} · gerade eben`]
  } else if (w.offline) {
    title = LABELS.offline.title
    lines = [LABELS.offline.hint]
  } else if (w.pumpDisabled) {
    title = 'Pumpe ausgeschaltet'
    lines = ['Im Admin-Modus freigeben (Karte „Topf“)']
  } else if (w.tankEmpty) {
    title = 'Tank ist leer'
    lines = ['Bitte Wasser auffüllen']
  } else if (w.lockS > 0) {
    title = 'Bitte kurz warten'
    lines = [`Wieder möglich in ${w.lockS} s`]
  } else {
    title = LABELS.watering.button
    const last = state?.lastWateredAgoMin ?? null
    lines = [last === null ? 'Noch nicht gegossen' : `Zuletzt ${formatAgo(last)} · ${formatMl(state?.lastWateredMl ?? portion)}`]
  }

  const onCircle = () => {
    if (phase === 'running') void w.stop()
    else void w.start()
  }

  return (
    <AppShell back="/regulation" tone="card" title={LABELS.watering.title} titleSize="interLg">
      <div className="mt-[22px] flex flex-col gap-3 px-[17px]">
        <Card tone="bg" padding="none" className="px-5 pt-[18px] pb-[15px]">
          <WaterButton
            phase={phase}
            progress={w.progress}
            disabled={phase === 'running' ? w.busy : !w.canStart}
            onClick={onCircle}
            label={phase === 'running' ? 'Pumpe stoppen' : LABELS.watering.button}
          />
          <p className="m-0 mt-[9px] text-center text-[22px] leading-tight font-bold text-ink">{title}</p>
          {lines.map((line, i) => (
            <p key={line} className={`m-0 text-center text-[15px] font-medium text-primary ${i === 0 ? 'mt-[5px]' : 'mt-[2px] text-[13px]'}`}>
              {line}
            </p>
          ))}
          {w.message && (
            <p role="alert" className="m-0 mt-[6px] text-center text-[14px] font-bold text-coral">
              {w.message}
            </p>
          )}
        </Card>

        <Card tone="bg" padding="none" className="flex h-[88px] flex-col justify-center px-5">
          <SettingRow
            title="Sprühnebel"
            chip={<Chip>{LABELS.demo}</Chip>}
            subtitle="Nur Demo, keine Wirkung am Topf"
            checked={mist}
            onChange={setMist}
          />
        </Card>

        <Card tone="bg" padding="none" className="flex h-[88px] flex-col justify-center px-5">
          <SettingRow
            title={LABELS.watering.auto}
            subtitle="Gießt, wenn die Erde zu trocken ist"
            checked={autoOn}
            disabled={!state || w.offline}
            onChange={(auto) => setSetting('moisture', { auto })}
          />
        </Card>

        <Card tone="bg" padding="none" className="flex h-[88px] flex-col justify-center px-5">
          <SettingRow
            to="/monitoring/tank"
            title={`${LABELS.tank.short} · ${state ? formatLiters(state.tankMl) : '–'}`}
            subtitle={state ? (days < 1 ? 'Reicht weniger als 1 Tag' : `Reicht noch ${days} ${days === 1 ? 'Tag' : 'Tage'}`) : undefined}
          />
        </Card>
      </div>
    </AppShell>
  )
}
