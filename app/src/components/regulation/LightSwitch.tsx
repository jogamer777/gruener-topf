import { LABELS } from '../../lib/labels'
import Toggle from '../ui/Toggle'

interface LightSwitchProps {
  /** Licht an? */
  on: boolean
  /** Ohne `onChange` zeigt die Zeile nur den Zustand (Automatik: Plan bestimmt, ob das Licht an ist). */
  onChange?: (on: boolean) => void
  disabled?: boolean
}

/**
 * Zeile „Pflanzenlicht an/aus“ mit Schalter „Licht ein“ (Spec 4.3, Rimlight Manuell 259:325).
 * Im Manuellmodus setzt der Schalter die Helligkeit auf 0 bzw. auf den letzten Wert zurück (siehe
 * HANDOVER.md, „Licht ein/aus“): das ist der einzige Weg, die Leuchtstäbe manuell auszuschalten.
 */
export default function LightSwitch({ on, onChange, disabled }: LightSwitchProps) {
  return (
    <div className="flex items-start justify-between gap-4 pr-[25px] pl-[37px]">
      <p className="m-0 w-[170px] text-[26px] leading-[29px] font-bold text-ink">
        {LABELS.rimlight.lightOn}
        <br />
        {on ? 'an' : 'aus'}
      </p>
      {onChange && <Toggle checked={on} onChange={onChange} label="Licht ein" disabled={disabled} className="mt-[-2px]" />}
    </div>
  )
}
