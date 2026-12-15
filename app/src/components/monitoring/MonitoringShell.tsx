import AppShell, { type AppShellProps } from '../layout/AppShell'
import { useMonitoringTracker } from '../../hooks/monitoringTracker'
import NotificationBanner from './NotificationBanner'

/**
 * AppShell aller Monitoring-Seiten plus Mitteilungs-Banner und Auswertung der Zustandswechsel
 * (`useMonitoringTracker`). Gleiche Props wie `AppShell`.
 */
export default function MonitoringShell(props: AppShellProps) {
  useMonitoringTracker()
  return (
    <>
      <AppShell {...props} />
      <NotificationBanner />
    </>
  )
}
