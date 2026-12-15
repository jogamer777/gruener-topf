import Button from '../ui/Button'
import type { Tip } from '../../lib/monitoringScores'
import { cn } from '../../lib/cn'

/** Tipp-Karte (Spec 2.9): 367 × 160, normal Hellgrün, kritisch Koralle; Titel/Text weiß, Sekundär-Button. */
export default function TipCard({ tip }: { tip: Tip }) {
  return (
    <section className={cn('rounded-card px-5 py-[18px] text-white', tip.tone === 'critical' ? 'bg-coral' : 'bg-secondary')}>
      <h2 className="m-0 text-[18px] font-bold leading-6">{tip.title}</h2>
      <p className="m-0 mt-[6px] text-[15px] font-medium leading-[20px]">{tip.text}</p>
      {tip.button && (
        <Button variant="secondary" to={tip.button.to} className="mt-[14px]">
          {tip.button.label}
        </Button>
      )}
    </section>
  )
}
