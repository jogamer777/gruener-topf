import { useEffect } from 'react'
import { Check, Delete } from 'lucide-react'
import { ADMIN_PIN_LENGTH } from '../../api/types'
import { cn } from '../../lib/cn'

interface PinPadProps {
  value: string
  onChange: (pin: string) => void
  onSubmit: () => void
  disabled?: boolean
}

const KEY =
  'flex h-[62px] cursor-pointer items-center justify-center rounded-tile border-0 text-[26px] font-bold transition-[opacity,transform] duration-(--duration-fast) ease-ui active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40'

/**
 * Ziffernblock für die Admin-PIN (4–8 Ziffern, Vertrag v1.2). Die Punkte zeigen nur die Anzahl, nie die Ziffern.
 * Bestätigen erst ab 4 Ziffern, weil die PIN am Gerät auch länger sein kann. Tastatur: Ziffern, Rücktaste, Enter.
 */
export default function PinPad({ value, onChange, onSubmit, disabled }: PinPadProps) {
  const canSubmit = !disabled && value.length >= ADMIN_PIN_LENGTH.min
  const press = (digit: string) => {
    if (!disabled && value.length < ADMIN_PIN_LENGTH.max) onChange(value + digit)
  }
  const erase = () => {
    if (!disabled) onChange(value.slice(0, -1))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) {
        if (value.length < ADMIN_PIN_LENGTH.max) onChange(value + e.key)
      } else if (e.key === 'Backspace') {
        onChange(value.slice(0, -1))
      } else if (e.key === 'Enter' && value.length >= ADMIN_PIN_LENGTH.min) {
        onSubmit()
      } else {
        return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [value, disabled, onChange, onSubmit])

  const dots = Math.max(ADMIN_PIN_LENGTH.min, value.length)

  return (
    <div>
      <div
        className="flex h-6 items-center justify-center gap-[14px]"
        role="img"
        aria-label={value.length === 0 ? 'Keine Ziffer eingegeben' : `${value.length} Ziffern eingegeben`}
      >
        {Array.from({ length: dots }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-[14px] rounded-full border-2 border-solid border-primary transition-colors duration-(--duration-fast)',
              i < value.length ? 'bg-primary' : 'bg-transparent',
            )}
          />
        ))}
      </div>

      <div className="mt-[26px] grid grid-cols-3 gap-[10px]">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className={cn(KEY, 'bg-surface text-ink')} disabled={disabled} onClick={() => press(d)}>
            {d}
          </button>
        ))}
        <button type="button" className={cn(KEY, 'bg-transparent text-primary')} disabled={disabled || value.length === 0} onClick={erase} aria-label="Letzte Ziffer löschen">
          <Delete size={26} strokeWidth={2} aria-hidden="true" />
        </button>
        <button type="button" className={cn(KEY, 'bg-surface text-ink')} disabled={disabled} onClick={() => press('0')}>
          0
        </button>
        <button type="button" className={cn(KEY, 'bg-secondary text-white')} disabled={!canSubmit} onClick={onSubmit} aria-label="Anmelden">
          <Check size={28} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
