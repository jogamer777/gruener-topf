import { HashRouter } from 'react-router'
import { DeviceStateProvider } from './hooks/DeviceStateProvider'
import { AppRoutes } from './router'

/**
 * HashRouter (der ESP liefert nur `/` aus), EIN Polling für die ganze App (DeviceStateProvider).
 * Tab-Leiste und Live-Aktivität sitzen im AppShell jeder Seite, Routen in `router.tsx`.
 */
export default function App() {
  return (
    <HashRouter>
      <DeviceStateProvider>
        <AppRoutes />
      </DeviceStateProvider>
    </HashRouter>
  )
}
