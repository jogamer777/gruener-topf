/*
 * Zentrale Route-Tabelle (HashRouter bleibt in App.tsx). EINE Zeile je Route, alphabetisch nach Pfad.
 * Alle Seiten (auch Platzhalter) liegen schon unter diesen Dateinamen: E1, E2 und E3 ersetzen nur den
 * INHALT der Seitendateien, diese Datei bleibt unverändert. Nur bei einer wirklich neuen Route eine Zeile
 * (und den Import) an alphabetisch passender Stelle ergänzen.
 * Alle Links in Seiten relativ oder per absolutem Pfad (`/monitoring/tank`), nie mit `http://…`.
 */
import { Navigate, Route, Routes } from 'react-router'
import AdminLogin from './pages/admin/AdminLogin'
import AdminPanel from './pages/admin/AdminPanel'
import DemoSettings from './pages/demo/DemoSettings'
import Intro from './pages/intro/Intro'
import Healthbar from './pages/monitoring/Healthbar'
import Humidity from './pages/monitoring/Humidity'
import LightCycle from './pages/monitoring/LightCycle'
import Monitoring from './pages/monitoring/Monitoring'
import Notifications from './pages/monitoring/Notifications'
import Tank from './pages/monitoring/Tank'
import Temperature from './pages/monitoring/Temperature'
import Config from './pages/onboarding/Config'
import Connect from './pages/onboarding/Connect'
import Done from './pages/onboarding/Done'
import NotFound from './pages/onboarding/NotFound'
import PlantConfirm from './pages/onboarding/PlantConfirm'
import PlantSearch from './pages/onboarding/PlantSearch'
import Start from './pages/onboarding/Start'
import Water from './pages/onboarding/Water'
import Regulation from './pages/regulation/Regulation'
import RegulationDetail from './pages/regulation/detail/RegulationDetail'
import Watering from './pages/regulation/Watering'
import RootRedirect from './pages/RootRedirect'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/admin" element={<AdminLogin />} />
      <Route path="/admin/panel" element={<AdminPanel />} />
      <Route path="/demo" element={<DemoSettings />} />
      <Route path="/intro" element={<Intro />} />
      <Route path="/monitoring" element={<Monitoring />} />
      <Route path="/monitoring/healthbar" element={<Healthbar />} />
      <Route path="/monitoring/humidity" element={<Humidity />} />
      <Route path="/monitoring/light" element={<LightCycle />} />
      <Route path="/monitoring/notifications" element={<Notifications />} />
      <Route path="/monitoring/tank" element={<Tank />} />
      <Route path="/monitoring/temperature" element={<Temperature />} />
      <Route path="/onboarding" element={<Start />} />
      <Route path="/onboarding/config" element={<Config />} />
      <Route path="/onboarding/connect" element={<Connect />} />
      <Route path="/onboarding/done" element={<Done />} />
      <Route path="/onboarding/not-found" element={<NotFound />} />
      <Route path="/onboarding/plant" element={<PlantSearch />} />
      <Route path="/onboarding/plant/confirm" element={<PlantConfirm />} />
      <Route path="/onboarding/water" element={<Water />} />
      <Route path="/regulation" element={<Regulation />} />
      <Route path="/regulation/moisture" element={<RegulationDetail settingKey="moisture" />} />
      <Route path="/regulation/rimlight" element={<RegulationDetail settingKey="rimlight" />} />
      <Route path="/regulation/temperature" element={<RegulationDetail settingKey="temperature" />} />
      <Route path="/regulation/watering" element={<Watering />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
