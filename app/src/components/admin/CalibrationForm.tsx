import { useState } from 'react'
import { ADMIN_CONFIG_LIMITS, ADMIN_MIN_RAW_SPAN, type AdminConfig, type AdminConfigPatch } from '../../api/types'
import AdminButton from './AdminButton'
import ConfirmButton from './ConfirmButton'

const FIELDS: Array<{ key: keyof AdminConfig; label: string; unit: string; hint: string; step: number }> = [
  { key: 'waterThresholdPct', label: 'Gießschwelle', unit: '%', hint: 'wie Regler Bodenfeuchte', step: 1 },
  { key: 'mlPerSecond', label: 'Pumpe', unit: 'ml/s', hint: 'Messbecher, Taster kurz = 6 s', step: 0.1 },
  { key: 'moistureDryRaw', label: 'Sensor trocken', unit: 'roh', hint: 'Rohwert an der Luft = 0 %', step: 1 },
  { key: 'moistureWetRaw', label: 'Sensor nass', unit: 'roh', hint: 'Rohwert im Wasser = 100 %', step: 1 },
  { key: 'ledMaxMa', label: 'LED-Stromlimit', unit: 'mA', hint: 'höchstens 500', step: 10 },
]

type Draft = Record<keyof AdminConfig, string>

function toDraft(config: AdminConfig): Draft {
  return {
    waterThresholdPct: String(config.waterThresholdPct),
    mlPerSecond: String(config.mlPerSecond),
    moistureDryRaw: String(config.moistureDryRaw),
    moistureWetRaw: String(config.moistureWetRaw),
    ledMaxMa: String(config.ledMaxMa),
  }
}

/** Prüft den Entwurf wie die Firmware (Bereiche, trocken − nass ≥ 200). Liefert den Patch oder einen Fehlertext. */
function validate(draft: Draft, config: AdminConfig): { patch: AdminConfigPatch } | { error: string } {
  const next = {} as AdminConfig
  for (const { key, label } of FIELDS) {
    const value = Number(draft[key].replace(',', '.'))
    const { min, max } = ADMIN_CONFIG_LIMITS[key]
    if (draft[key].trim() === '' || !Number.isFinite(value)) return { error: `${label}: bitte eine Zahl eingeben.` }
    if (value < min || value > max) return { error: `${label}: erlaubt ${min}–${max}.` }
    next[key] = key === 'mlPerSecond' ? Math.round(value * 10) / 10 : Math.round(value)
  }
  if (next.moistureDryRaw - next.moistureWetRaw < ADMIN_MIN_RAW_SPAN) {
    return { error: `„Sensor trocken“ muss mindestens ${ADMIN_MIN_RAW_SPAN} über „Sensor nass“ liegen.` }
  }
  const patch: AdminConfigPatch = {}
  for (const { key } of FIELDS) if (next[key] !== config[key]) patch[key] = next[key]
  return { patch }
}

interface CalibrationFormProps {
  config: AdminConfig
  onSave: (patch: AdminConfigPatch) => Promise<boolean>
  onFactoryReset: () => void
  disabled?: boolean
}

/**
 * Kalibrierung (POST /api/admin/config, bleibt nach Neustart erhalten). Eingaben werden erst mit „Speichern“
 * gesendet; bis dahin zeigt das Formular den Entwurf, danach wieder die Werte vom Topf.
 */
export default function CalibrationForm({ config, onSave, onFactoryReset, disabled }: CalibrationFormProps) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const values = draft ?? toDraft(config)

  const save = async () => {
    if (!draft) return
    const result = validate(draft, config)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    if (Object.keys(result.patch).length === 0 || (await onSave(result.patch))) setDraft(null)
  }

  return (
    <div>
      <div className="flex flex-col gap-[10px]">
        {FIELDS.map(({ key, label, unit, hint, step }) => (
          <label key={key} className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold text-ink">{label}</span>
              <span className="mt-[2px] block text-[12px] leading-[1.25] font-medium text-primary">{hint}</span>
            </span>
            <input
              type="number"
              inputMode={step < 1 ? 'decimal' : 'numeric'}
              min={ADMIN_CONFIG_LIMITS[key].min}
              max={ADMIN_CONFIG_LIMITS[key].max}
              step={step}
              value={values[key]}
              disabled={disabled}
              onChange={(e) => {
                setError(null)
                setDraft({ ...values, [key]: e.target.value })
              }}
              className="h-11 w-[84px] shrink-0 rounded-row border-0 bg-surface px-3 text-right text-[16px] font-bold text-ink tabular-nums"
            />
            <span className="w-[38px] shrink-0 text-[13px] font-medium text-primary">{unit}</span>
          </label>
        ))}
      </div>

      {error && (
        <p role="alert" className="m-0 mt-3 text-[14px] leading-5 font-bold text-coral">
          {error}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-[10px]">
        <AdminButton tone="primary" disabled={disabled || !draft} onClick={() => void save()}>
          Speichern
        </AdminButton>
        {draft ? (
          <AdminButton
            onClick={() => {
              setDraft(null)
              setError(null)
            }}
          >
            Verwerfen
          </AdminButton>
        ) : (
          <ConfirmButton confirmLabel="Wirklich?" onConfirm={onFactoryReset} disabled={disabled}>
            Werkseinstellung
          </ConfirmButton>
        )}
      </div>
    </div>
  )
}
