import { cn } from '../../lib/cn'

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Zugänglicher Name (der sichtbare Text steht meist daneben). */
  label: string
  disabled?: boolean
  className?: string
}

/** Schalter (Spec 2.5a): 54 × 34, Hellgrün an, Grau aus, weißer Griff 26 × 26. */
export default function Toggle({ checked, onChange, label, disabled, className }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-[34px] w-[54px] shrink-0 cursor-pointer rounded-full border-0 p-0 transition-colors duration-(--duration-base) ease-ui disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-secondary' : 'bg-grey-track',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-1 left-1 size-[26px] rounded-full bg-white transition-transform duration-(--duration-base) ease-ui',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
}
