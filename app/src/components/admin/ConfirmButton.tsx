import { useEffect, useState, type ReactNode } from 'react'
import AdminButton from './AdminButton'

/** So lange (ms) wartet der Knopf auf das zweite Tippen. */
const CONFIRM_WINDOW_MS = 3000

interface ConfirmButtonProps {
  children: ReactNode
  /** Text beim zweiten Schritt, z. B. „Wirklich zurücksetzen?“. */
  confirmLabel: string
  onConfirm: () => void
  icon?: ReactNode
  disabled?: boolean
  className?: string
}

/**
 * Zweistufiger Knopf für Aktionen, die etwas verwerfen (wie „Jetzt Wasser auffüllen“ auf der Tank-Seite):
 * erstes Tippen fragt nach, zweites Tippen innerhalb von 3 s führt aus.
 */
export default function ConfirmButton({ children, confirmLabel, onConfirm, icon, disabled, className }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => setAsking(false), CONFIRM_WINDOW_MS)
    return () => clearTimeout(timer)
  }, [asking])

  return (
    <AdminButton
      tone={asking ? 'warn' : 'plain'}
      icon={icon}
      disabled={disabled}
      className={className}
      onClick={() => {
        if (!asking) {
          setAsking(true)
          return
        }
        setAsking(false)
        onConfirm()
      }}
    >
      {asking ? confirmLabel : children}
    </AdminButton>
  )
}
