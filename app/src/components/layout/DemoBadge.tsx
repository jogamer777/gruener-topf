import { FlaskConical } from 'lucide-react'
import { Link } from 'react-router'
import { useDeviceState } from '../../hooks/useDeviceState'
import { LABELS } from '../../lib/labels'

/**
 * Hinweis „Demo-Modus aktiv“ oben mittig, solange im Admin-Modus etwas simuliert wird (oder die App
 * offline spielt). Admin-Schalter „Demo-Hinweis“ am Topf (v1.3, `sim.hint`) gilt für alle Handys.
 * Tippen öffnet das Admin-Panel. Ersetzt den Hinweis unter der früheren Live-Insel.
 */
export default function DemoBadge() {
  const { state: device, simActive } = useDeviceState()
  if (!simActive || device?.sim?.hint === false) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+6px)] z-50 mx-auto flex max-w-[402px] justify-center">
      <Link
        to="/admin/panel"
        className="pointer-events-auto flex h-[22px] w-fit items-center gap-[5px] rounded-chip bg-mint px-[10px] text-[12px] font-bold text-primary no-underline shadow-sm"
      >
        <FlaskConical size={13} strokeWidth={2.2} aria-hidden="true" />
        {LABELS.demoMode}
      </Link>
    </div>
  )
}
