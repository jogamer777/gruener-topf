import { WifiOff } from 'lucide-react'
import { useNow } from '../../hooks/monitoringNow'
import { LABELS } from '../../lib/labels'
import { formatAgo } from '../../lib/monitoringFormat'
import Button from '../ui/Button'

interface OfflineBannerProps {
  /** Zeitpunkt des letzten erfolgreichen Abrufs (ms), `null` = noch nie. */
  lastSeen: number | null
  onRetry: () => void
}

/** Offline-Banner (Spec 2.9): 367 × 144, `#2D2E26`, Icon Koralle, „Erneut verbinden“. */
export default function OfflineBanner({ lastSeen, onRetry }: OfflineBannerProps) {
  const now = useNow(30_000)
  const ago = lastSeen === null ? null : formatAgo(lastSeen, now)
  const last = ago === null ? 'Noch keine Daten vom Topf.' : `Letzte Daten ${ago}${ago.endsWith('.') ? '' : '.'}`
  return (
    <section role="alert" className="rounded-card bg-offline px-5 py-[18px] text-white">
      <h2 className="m-0 flex items-center gap-[10px] text-[18px] font-bold leading-6">
        <WifiOff size={24} strokeWidth={1.8} className="text-coral" aria-hidden="true" />
        {LABELS.offline.title}
      </h2>
      <p className="m-0 mt-1 text-[15px] font-medium leading-[18px] text-offline-text">
        {last} {LABELS.offline.hint}
      </p>
      <Button variant="secondary" onClick={onRetry} className="mt-[6px]">
        {LABELS.offline.retry}
      </Button>
    </section>
  )
}
