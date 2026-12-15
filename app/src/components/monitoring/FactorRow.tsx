import { Link } from 'react-router'
import Chip from '../ui/Chip'

interface FactorRowProps {
  label: string
  /** 0–100 */
  score: number
  to: string
  /** Chip, wenn der Wert nur Demo ist. */
  chip?: string | null
}

/** Faktor-Zeile der Healthbar (Spec 2.9): Label, Balken, Wert; ganze Zeile tippbar. */
export default function FactorRow({ label, score, to, chip }: FactorRowProps) {
  const low = score < 40
  return (
    <Link to={to} className="flex h-[42px] items-center gap-3 text-ink no-underline">
      <span className="flex w-[118px] shrink-0 flex-col items-start justify-center gap-[2px] text-[15px] font-medium leading-none">
        <span className="max-w-full truncate">{label}</span>
        {chip && <Chip className="h-[19px]">{chip}</Chip>}
      </span>
      <span className="relative h-[10px] flex-1 rounded-full bg-surface" aria-hidden="true">
        <span
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-(--duration-slow) ease-ui"
          style={{ width: `max(10px, ${score}%)`, backgroundColor: low ? 'var(--coral)' : 'var(--secondary)' }}
        />
      </span>
      <span className="w-[46px] shrink-0 text-right text-[15px] font-bold leading-none">{score} %</span>
    </Link>
  )
}
