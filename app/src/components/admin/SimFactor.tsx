import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import Toggle from '../ui/Toggle'

interface SimFactorProps {
  title: string
  /** Echter Wert als Text („54 % · roh 2210“). */
  realText: string
  /** Simulierter Wert vom Topf, `null` = echt. */
  simValue: number | null
  /** Startwert beim Einschalten der Simulation (meist der echte Wert). */
  startValue: number
  min: number
  max: number
  step: number
  /** `range` = Schieberegler, `time` = Uhrzeit (Wert in Minuten seit Mitternacht). */
  input?: 'range' | 'time'
  format: (value: number) => string
  /** Sendet den neuen Wert (`null` = zurück auf echt). */
  onSend: (value: number | null) => Promise<unknown>
  disabled?: boolean
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

function toTime(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/**
 * Ein Faktor im Admin-Panel: Schalter „simulieren“, darunter der Regler. Beim Ziehen wird höchstens EINE
 * Anfrage gleichzeitig gesendet (der neueste Wert wartet, wie `useRegler`), bis dahin zeigt die Zeile den
 * lokalen Wert, damit späte Antworten den Regler nicht zurückspringen lassen.
 */
export default function SimFactor({
  title,
  realText,
  simValue,
  startValue,
  min,
  max,
  step,
  input = 'range',
  format,
  onSend,
  disabled,
}: SimFactorProps) {
  // undefined = keine lokale Änderung offen; sonst der zuletzt gewählte Wert (null = echt)
  const [draft, setDraft] = useState<number | null | undefined>(undefined)
  const sendRef = useRef(onSend)
  const queue = useRef<{ value: number | null } | null>(null)
  const sending = useRef(false)

  useEffect(() => {
    sendRef.current = onSend
  }, [onSend])

  const push = (value: number | null) => {
    setDraft(value)
    queue.current = { value }
    if (sending.current) return
    sending.current = true
    void (async () => {
      while (queue.current) {
        const next = queue.current.value
        queue.current = null
        await sendRef.current(next)
      }
      sending.current = false
      setDraft(undefined)
    })()
  }

  const shown = draft !== undefined ? draft : simValue
  const active = shown !== null
  const id = `sim-${title.replace(/\W+/g, '-').toLowerCase()}`

  return (
    <div className="py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-bold text-ink">{title}</div>
          <div className="mt-[2px] text-[13px] leading-[1.25] font-medium text-primary">
            echt: {realText}
            {active && <span className="font-bold text-coral"> · simuliert: {format(shown)}</span>}
          </div>
        </div>
        <Toggle
          checked={active}
          disabled={disabled}
          label={`${title} simulieren`}
          onChange={(on) => push(on ? clamp(Math.round(startValue / step) * step, min, max) : null)}
        />
      </div>

      {active && input === 'range' && (
        <div className="mt-2 flex items-center gap-3">
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            step={step}
            value={shown}
            disabled={disabled}
            aria-label={`${title} (simuliert)`}
            onChange={(e) => push(clamp(Number(e.target.value), min, max))}
            className="h-8 min-w-0 flex-1 cursor-pointer accent-secondary disabled:cursor-not-allowed"
          />
          <span className="w-[72px] shrink-0 text-right text-[16px] font-bold text-ink tabular-nums">{format(shown)}</span>
        </div>
      )}

      {active && input === 'time' && (
        <input
          id={id}
          type="time"
          value={toTime(shown)}
          disabled={disabled}
          aria-label={`${title} (simuliert)`}
          onChange={(e) => {
            const [h, m] = e.target.value.split(':').map(Number)
            if (Number.isFinite(h) && Number.isFinite(m)) push(clamp(h * 60 + m, min, max))
          }}
          className={cn('mt-2 h-11 rounded-row border-0 bg-surface px-3 text-[17px] font-bold text-ink', disabled && 'opacity-40')}
        />
      )}
    </div>
  )
}
