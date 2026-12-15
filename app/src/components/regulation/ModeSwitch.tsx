import { LABELS } from '../../lib/labels'
import { cn } from '../../lib/cn'

interface ModeSwitchProps {
  /** `true` = Automatik, `false` = Manuell (entspricht `settings.*.auto`). */
  auto: boolean
  onChange: (auto: boolean) => void
  disabled?: boolean
  className?: string
}

/**
 * Umschalter Automatik / Manuell (Spec 2.5b): Spur 349 × 75 (Radius 20, `--bg`) mit Auswahl-Pille
 * (Radius 17, `--secondary`), die bei Wechsel in 0,3 s zur anderen Hälfte gleitet.
 */
export default function ModeSwitch({ auto, onChange, disabled, className }: ModeSwitchProps) {
  const options = [
    { value: true, label: LABELS.mode.auto },
    { value: false, label: LABELS.mode.manual },
  ]
  return (
    <div
      role="radiogroup"
      aria-label="Modus"
      className={cn('relative mx-[26px] flex h-[75px] rounded-[20px] bg-bg p-[5px]', disabled && 'opacity-60', className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-[5px] bottom-[5px] left-[5px] w-[calc(50%-5px)] rounded-[17px] bg-secondary transition-transform duration-(--duration-base) ease-ui',
          !auto && 'translate-x-full',
        )}
      />
      {options.map((option) => {
        const active = option.value === auto
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => !active && onChange(option.value)}
            className={cn(
              'relative z-10 flex-1 cursor-pointer rounded-[17px] border-0 bg-transparent text-[22px] font-bold transition-colors duration-(--duration-base) ease-ui disabled:cursor-not-allowed',
              active ? 'text-white' : 'text-ink',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
