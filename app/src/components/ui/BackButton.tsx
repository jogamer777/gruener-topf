import { Link, useLocation, useNavigate } from 'react-router'
import { LABELS } from '../../lib/labels'
import { cn } from '../../lib/cn'

interface BackButtonProps {
  /** Festes Ziel. Ohne `to`: einen Schritt zurück im Verlauf. */
  to?: string
  /** Ziel, wenn es keinen Verlauf gibt (Seite direkt per Link geöffnet). */
  fallback?: string
  className?: string
}

const STYLE =
  'inline-flex h-[37px] items-center px-[10px] text-[17px] font-bold text-primary no-underline'

/** „‹ Zurück“ (Spec 2.5): 92 × 37, Inter Bold 17, `--primary`. */
export default function BackButton({ to, fallback = '/monitoring', className }: BackButtonProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const label = (
    <>
      <span aria-hidden="true" className="mr-1">‹</span>
      {LABELS.nav.back}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={cn(STYLE, className)}>
        {label}
      </Link>
    )
  }

  return (
    <button
      type="button"
      onClick={() => (location.key === 'default' ? navigate(fallback) : navigate(-1))}
      className={cn(STYLE, 'cursor-pointer border-0 bg-transparent', className)}
    >
      {label}
    </button>
  )
}
