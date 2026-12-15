import { HashRouter } from 'react-router'
import NotificationProvider from './components/layout/NotificationProvider'
import { DeviceStateProvider } from './hooks/DeviceStateProvider'
import { AppRoutes } from './router'

/**
 * HashRouter (der ESP liefert nur `/` aus), EIN Polling für die ganze App (DeviceStateProvider).
 * `NotificationProvider`: Mitteilungen und Banner auf jeder Seite (nicht im Onboarding).
 * Tab-Leiste und Live-Aktivität sitzen im AppShell jeder Seite, Routen in `router.tsx`.
 */
export default function App() {
  return (
    <HashRouter>
      <DeviceStateProvider>
        <NotificationProvider>
          <AppRoutes />
        </NotificationProvider>
      </DeviceStateProvider>
    </HashRouter>
  )
}
