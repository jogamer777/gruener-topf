import { cn } from '../../lib/cn'

interface StepListProps {
  steps: readonly string[]
  /** Anzahl erledigter Schritte (von oben): 0 = alle Kreise matt, steps.length = alle voll. */
  done: number
  className?: string
}

/**
 * Schrittliste „Verbinden“ (Spec 4.1): 333 px breit, 1-px-Linien, je Zeile ein Hellgrün-Kreis
 * (29 px; erledigt 100 %, offen 20 % Deckkraft) und der Schritt in Dunkelgrün.
 */
export default function StepList({ steps, done, className }: StepListProps) {
  return (
    <ul className={cn('m-0 mx-auto w-[333px] max-w-[calc(100%-32px)] list-none border-0 border-t border-solid border-ink p-0', className)}>
      {steps.map((step, i) => {
        const isDone = i < done
        return (
          <li key={step} className="flex h-[49px] items-center gap-[9px] border-0 border-b border-solid border-ink">
            <span
              aria-hidden="true"
              className={cn(
                'size-[29px] shrink-0 rounded-full bg-secondary transition-opacity duration-(--duration-base) ease-ui',
                isDone ? 'opacity-100' : 'opacity-20',
              )}
            />
            <span className="text-[19px] leading-[1.1] font-bold tracking-[-0.04em] text-primary">{step}</span>
            <span className="sr-only">{isDone ? ' (erledigt)' : ' (offen)'}</span>
          </li>
        )
      })}
    </ul>
  )
}
