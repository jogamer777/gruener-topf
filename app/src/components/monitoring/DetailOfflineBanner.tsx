import { useDeviceState } from '../../hooks/useDeviceState'
import OfflineBanner from './OfflineBanner'

/**
 * Offline-Hinweis für Detailseiten (Healthbar, Tank, Licht, Gerätetemperatur, Bodenfeuchte): direkt unter dem
 * Titel, nur wenn der Topf nicht erreichbar ist. Die Seite darunter zeigt dann den letzten bekannten Stand;
 * „Letzte Daten vor …“ steht im Banner (Figma `2019:716`, Spec 2.9).
 */
export default function DetailOfflineBanner() {
  const { offline, lastSeen, refresh } = useDeviceState()
  if (!offline) return null
  return (
    <div className="px-[17px] pt-3 pb-4">
      <OfflineBanner lastSeen={lastSeen} onRetry={() => void refresh()} />
    </div>
  )
}
