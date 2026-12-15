import { ShieldCheck } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SettingRow from '../../components/regulation/SettingRow'
import { LABELS } from '../../lib/labels'
import { setMist, useMist } from '../../lib/regulationDemo'

/** Sprungziele für „Demo starten bei …“ (nur Seiten, die es gibt und die ohne Simulation sinnvoll sind). */
const JUMPS: Array<{ title: string; to: string }> = [
  { title: 'Einrichtung von vorne', to: '/onboarding' },
  { title: 'App-Start mit Ladebalken', to: '/intro' },
  { title: 'Monitoring Übersicht', to: '/monitoring' },
  { title: 'Bewässerung', to: '/regulation/watering' },
  { title: 'Konfiguration (Einrichtung)', to: '/onboarding/config' },
  { title: 'Topf nicht gefunden', to: '/onboarding/not-found' },
]

/**
 * Einstellungen (Demo), Figma 2008:362: Präsentationshilfe, kein Produkt-Screen (Route `/demo`, nur
 * über das Zahnrad in Regulation erreichbar). Es gibt nur, was es wirklich gibt: den Demo-Schalter
 * „Sprühnebel“, den Einstieg in den Admin-Modus und Sprünge zu vorhandenen Seiten. Kein Dark-Schalter
 * (Nutzerentscheidung: später); Zeilen „Muster beim Scrollen“ und „Überspringen-Button“ entfallen, weil
 * es diese Funktionen in der App nicht gibt.
 */
export default function DemoSettings() {
  const mist = useMist()
  return (
    <AppShell back="/regulation" title="Einstellungen" titleSize="inter">
      <p className="m-0 mt-[2px] px-[27px] text-[15px] font-medium text-primary">Nur für die Demo, nicht Teil der App</p>
      <div className="mt-[17px] flex flex-col gap-[13px] px-[17px]">
        <Card padding="none" className="px-5 py-[18px]">
          <h2 className="m-0 mb-[14px] text-[18px] font-bold text-ink">Demo-Funktionen</h2>
          <SettingRow
            size="md"
            plain
            title="Sprühnebel"
            chip={<Chip>{LABELS.demo}</Chip>}
            subtitle="Zeigt den Schalter in der Bewässerung, ohne Wirkung am Topf"
            checked={mist}
            onChange={setMist}
          />
        </Card>

        <Card padding="none" className="px-5 py-[18px]">
          <SettingRow
            size="md"
            plain
            to="/admin"
            title="Admin-Modus"
            subtitle="Werte und Ereignisse für die Vorführung simulieren (PIN)"
            chip={<ShieldCheck size={18} strokeWidth={2} className="text-primary" aria-hidden="true" />}
          />
        </Card>

        <Card padding="none" className="px-5 py-[18px]">
          <h2 className="m-0 mb-[6px] text-[18px] font-bold text-ink">Demo starten bei …</h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {JUMPS.map((jump) => (
              <li key={jump.to}>
                <SettingRow size="md" plain to={jump.to} title={jump.title} className="min-h-[50px]" />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </AppShell>
  )
}
