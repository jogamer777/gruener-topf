import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useMonitoringTracker } from '../../hooks/monitoringTracker'
import NotificationBanner from './NotificationBanner'

/** Im Onboarding (eigener Vollbild-Rahmen ohne Insel und Tab-Leiste) erscheint kein Banner. */
const NO_BANNER_PREFIX = '/onboarding'

/**
 * App-weit: wertet jeden Gerätezustand auf JEDER Seite aus (Mitteilungen, App-Verlauf) und zeigt das Banner
 * für neue Mitteilungen überall außer im Onboarding. Gehört in `App.tsx` unter `DeviceStateProvider`.
 * Ein im Onboarding entstandenes Banner bleibt vorgemerkt und erscheint (falls noch frisch) danach.
 */
export default function NotificationProvider({ children }: { children: ReactNode }) {
  useMonitoringTracker()
  const { pathname } = useLocation()
  const showBanner = !pathname.startsWith(NO_BANNER_PREFIX)
  return (
    <>
      {children}
      {showBanner && <NotificationBanner />}
    </>
  )
}
