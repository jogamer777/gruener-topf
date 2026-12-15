import { useEffect, useState } from 'react'
import { Clock, Droplets, LogOut, RotateCcw, Sun, Sparkles, Undo2 } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router'
import { sendTime } from '../../api/client'
import { ADMIN_SIM_LIMITS, type AdminEventName, type RingMode, type SimField } from '../../api/types'
import type { AdminResult } from '../../api/useAdmin'
import { useAdmin } from '../../api/useAdmin'
import AdminButton from '../../components/admin/AdminButton'
import AdminSection from '../../components/admin/AdminSection'
import CalibrationForm from '../../components/admin/CalibrationForm'
import ConfirmButton from '../../components/admin/ConfirmButton'
import SimFactor from '../../components/admin/SimFactor'
import AppShell from '../../components/layout/AppShell'
import SettingRow from '../../components/regulation/SettingRow'
import { useDeviceState } from '../../hooks/useDeviceState'
import { LABELS } from '../../lib/labels'
import { resetOnboarding } from '../../lib/onboarding'

/** Ereignis-Presets (Vertrag v1.2, `POST /api/admin/event`): Name, Text, was am Topf passiert. */
const EVENTS: Array<{ name: AdminEventName; title: string; detail: string }> = [
  { name: 'tank_warning', title: 'Tank Warnung', detail: 'Tank 25 %' },
  { name: 'tank_empty', title: 'Tank leer', detail: 'Gießen gesperrt' },
  { name: 'thirsty', title: 'Pflanze durstig', detail: 'Erde trocken' },
  { name: 'critical', title: 'Pflanze kritisch', detail: 'Health 20 %' },
  { name: 'stable', title: 'Alles stabil', detail: 'Health 90 %' },
  { name: 'watered', title: 'Gießen fertig', detail: 'ohne Pumpe' },
  { name: 'notify_test', title: 'Mitteilung testen', detail: 'nur Mitteilung' },
  { name: 'sensor_offline', title: 'Sensor offline', detail: 'kein Messwert' },
]

/** Namen der simulierten Felder für die Statuszeile. */
const FIELD_NAMES: Record<SimField, string> = {
  moisturePct: LABELS.moisture.title,
  tankMl: LABELS.tank.short,
  tempC: LABELS.temperature.title,
  health: LABELS.health.title,
  sensorOffline: 'Sensor offline',
  localMinutes: 'Uhrzeit',
  appOffline: 'App offline',
}

/** (v1.3) Was der LED-Ring zeigt: Farbe des Punkts und Text (Vertrag `ring` im Admin-State). */
const RING_TEXT: Record<RingMode, { color: string; text: string }> = {
  test: { color: 'conic-gradient(red, lime, blue, orange, red)', text: 'LED-Test (Farbdurchlauf)' },
  pump: { color: '#0078FF', text: 'Blaues Lauflicht, Pumpe läuft' },
  flash: { color: '#C8C8C8', text: 'Weißer Blitz (Mitteilung)' },
  level: { color: '#003CFF', text: 'Füllstand in Blau (5 s)' },
  empty: { color: '#FF0000', text: 'Rot, schnell pulsierend: Tank leer' },
  sensor: { color: '#A000FF', text: 'Violett pulsierend: Sensor offline' },
  critical: { color: '#FF6E00', text: 'Orange, schnell pulsierend: kritisch' },
  dry: { color: '#FF6E00', text: 'Orange pulsierend: Erde trocken' },
  low: { color: '#FFBE00', text: 'Gelb pulsierend: Tank fast leer' },
  ok: { color: '#00B428', text: 'Grün: alles gut' },
}

const TOAST_MS = 2600

function formatTime(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

function formatTemp(v: number) {
  return `${v.toFixed(1).replace('.', ',')} °C`
}

/** Fehlertext einer Admin-Aktion (401 führt ohnehin zurück zur PIN). */
function errorText(result: AdminResult): string | null {
  if (result.ok) return null
  if (result.error.status === 0) return 'Topf nicht erreichbar'
  return result.error.message
}

/**
 * Admin-Panel `/admin/panel` (kein Figma-Vorbild, Bausteine der App): Ereignisse, Faktoren simulieren,
 * Geräteaktionen, Kalibrierung, Vorführung zurücksetzen. Alle Grenzen prüft der Topf; gegossen wird nur über
 * die normale Bewässerung. Ohne gültiges Token (auch nach Ablauf, 401) geht es zurück zur PIN.
 */
export default function AdminPanel() {
  const adm = useAdmin()
  const { state, refresh } = useDeviceState()
  const navigate = useNavigate()
  const [toast, setToast] = useState<{ text: string; error: boolean; id: number } | null>(null)
  // War die Seite beim Öffnen angemeldet? Nur dann heißt ein fehlendes Token „abgelaufen“ (401, Logout anderswo).
  const [startedLoggedIn] = useState(adm.loggedIn)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  if (!adm.loggedIn) return <Navigate to="/admin" replace state={{ expired: startedLoggedIn }} />

  const admin = adm.admin
  const ready = admin !== null
  const show = (text: string, error = false) => setToast({ text, error, id: Date.now() })

  /** Aktion ausführen, danach Gerätezustand sofort neu laden (damit die App nicht 2 s alt aussieht). */
  const act = async (done: string, action: () => Promise<AdminResult>) => {
    const result = await action()
    const error = errorText(result)
    show(error ?? done, error !== null)
    if (result.ok) void refresh()
    return result.ok
  }

  const sim = (patch: Parameters<typeof adm.sim>[0]) => async () => {
    const result = await adm.sim(patch)
    const error = errorText(result)
    if (error) show(error, true)
    else void refresh()
    return result
  }

  const capacity = state?.tankCapacityMl ?? 400
  const simulated = admin?.sim.fields ?? []
  // v1.3: diese Schalter liegen am Topf und gelten für ALLE verbundenen Handys
  const appOffline = admin?.sim.appOffline ?? false
  const hintHidden = admin?.config.demoHint === false
  const ringPulse = admin?.config.ringIdlePulse !== false
  const pumpEnabled = admin?.config.pumpEnabled === true
  const ring = admin?.ring ? RING_TEXT[admin.ring] : null
  const expiresMin = admin ? Math.max(1, Math.ceil(admin.expiresInS / 60)) : null

  return (
    <AppShell back="/demo" title={LABELS.admin.panelTitle} titleSize="inter">
      <p className="m-0 mt-[2px] px-[27px] text-[15px] font-medium text-primary">
        {expiresMin === null ? 'Verbinde …' : `Angemeldet · noch ${expiresMin} min`}
      </p>

      <div className="mt-[17px] flex flex-col gap-[13px] px-[17px]">
        {/* Status */}
        <AdminSection
          title={simulated.length > 0 ? LABELS.demoMode : 'Alle Werte echt'}
          hint={
            simulated.length > 0 ? (
              <>
                Simuliert: {simulated.map((f) => FIELD_NAMES[f]).join(', ')}.<br />
                <strong>Automatisches Gießen ist gesperrt</strong>, solange simuliert wird.
              </>
            ) : (
              'Alle Handys zeigen die echten Werte des Topfs.'
            )
          }
        >
          <div className="grid grid-cols-2 gap-[10px]">
            <AdminButton
              icon={<Undo2 size={18} strokeWidth={2.2} />}
              disabled={!ready || simulated.length === 0}
              onClick={() => void act('Alles wieder echt', () => adm.reset('sim'))}
            >
              Alles echt
            </AdminButton>
            <AdminButton
              icon={<LogOut size={18} strokeWidth={2.2} />}
              onClick={() => {
                navigate('/demo', { replace: true })
                void adm.logout()
              }}
            >
              Abmelden
            </AdminButton>
          </div>
          <div className="mt-[14px]">
            <SettingRow
              size="md"
              title="Demo-Hinweis ausblenden"
              subtitle={`Chip „${LABELS.demoMode}“ auf allen Seiten und allen Handys verbergen. Simulierte Werte wirken dann echt`}
              checked={hintHidden}
              disabled={!ready}
              onChange={(on) =>
                void act(on ? 'Demo-Hinweis ausgeblendet' : 'Demo-Hinweis wird wieder gezeigt', () => adm.config({ demoHint: !on }))
              }
            />
          </div>
        </AdminSection>

        {/* Ereignisse */}
        <AdminSection
          title="Ereignisse"
          hint="Setzt die passenden Werte und schickt eine Mitteilung an alle Handys. Die Pumpe läuft dabei nie. Mit zweitem Handy höchstens etwa alle 3 s auslösen, sonst kommt dort nur das letzte an."
        >
          <div className="grid grid-cols-2 gap-[10px]">
            {EVENTS.map((ev) => (
              <AdminButton
                key={ev.name}
                disabled={!ready}
                className="flex-col gap-0"
                onClick={() => void act(`${ev.title} ausgelöst`, () => adm.event(ev.name))}
              >
                <span>{ev.title}</span>
                <span className="text-[12px] font-medium text-primary">{ev.detail}</span>
              </AdminButton>
            ))}
          </div>
          <div className="mt-[14px]">
            <SettingRow
              size="md"
              title="App offline zeigen"
              subtitle="Alle Handys zeigen „Topf offline“, ohne Strom zu ziehen. Admin-Panel bleibt bedienbar"
              checked={appOffline}
              disabled={!ready}
              onChange={(on) =>
                void act(on ? 'Alle Handys zeigen „Topf offline“' : 'Wieder online', () => adm.sim({ appOffline: on ? true : null }))
              }
            />
          </div>
        </AdminSection>

        {/* Faktoren */}
        <AdminSection title="Werte simulieren" hint="Schalter an = simuliert, aus = echt. Die Simulation ist nach einem Neustart des Topfs weg.">
          {admin ? (
            <div className="divide-y divide-bg">
              <SimFactor
                title={LABELS.moisture.title}
                realText={`${admin.real.moisturePct} % · roh ${admin.real.rawMoisture}`}
                simValue={admin.sim.moisturePct}
                startValue={admin.real.moisturePct}
                {...ADMIN_SIM_LIMITS.moisturePct}
                step={1}
                format={(v) => `${v} %`}
                onSend={(v) => sim({ moisturePct: v })()}
              />
              <SimFactor
                title={LABELS.tank.short}
                realText={`${Math.round(admin.real.tankMl)} ml (${admin.real.tankPct} %)`}
                simValue={admin.sim.tankMl}
                startValue={admin.real.tankMl}
                min={0}
                max={capacity}
                step={10}
                format={(v) => `${Math.round(v)} ml`}
                onSend={(v) => sim({ tankMl: v })()}
              />
              <SimFactor
                title={LABELS.health.title}
                realText={`${admin.real.health} %`}
                simValue={admin.sim.health}
                startValue={admin.real.health}
                {...ADMIN_SIM_LIMITS.health}
                step={1}
                format={(v) => `${v} %`}
                onSend={(v) => sim({ health: v })()}
              />
              <SimFactor
                title={LABELS.temperature.title}
                realText={admin.real.tempC === null ? 'kein Messwert' : formatTemp(admin.real.tempC)}
                simValue={admin.sim.tempC}
                startValue={admin.real.tempC ?? 22}
                {...ADMIN_SIM_LIMITS.tempC}
                step={0.5}
                format={formatTemp}
                onSend={(v) => sim({ tempC: v })()}
              />
              <SimFactor
                title="Uhrzeit des Topfs"
                realText={admin.real.localMinutes === null ? 'nicht gesetzt' : formatTime(admin.real.localMinutes)}
                simValue={admin.sim.localMinutes}
                startValue={admin.real.localMinutes ?? 12 * 60}
                {...ADMIN_SIM_LIMITS.localMinutes}
                step={1}
                input="time"
                format={formatTime}
                onSend={(v) => sim({ localMinutes: v })()}
              />
              <div className="pt-3">
                <SettingRow
                  size="md"
                  title="Sensor offline"
                  subtitle="Bodenfeuchte ohne Messwert"
                  checked={admin.sim.sensorOffline}
                  onChange={(on) => void sim({ sensorOffline: on ? true : null })()}
                />
              </div>
            </div>
          ) : (
            <p className="m-0 text-[15px] font-medium text-primary">Lade Werte vom Topf …</p>
          )}
        </AdminSection>

        {/* Geräteaktionen */}
        <AdminSection title="Topf" hint="Gießen und Lichtplan laufen über die normalen Seiten, mit allen Grenzen (10 s, Pause, Budget). Gießen geht nur mit „Pumpe freigeben“.">
          {ring && (
            <p className="m-0 mb-3 flex items-center gap-[10px] text-[15px] font-medium text-ink" role="status">
              <span aria-hidden="true" className="size-4 shrink-0 rounded-full" style={{ background: ring.color }} />
              <span>
                <span className="font-bold">Ring am Topf:</span> {ring.text}
                {admin?.ring === 'ok' && (ringPulse ? ', pulsiert langsam' : ', leuchtet ruhig')}
              </span>
            </p>
          )}
          <div className="mb-[14px] flex flex-col gap-3">
            <SettingRow
              size="md"
              title="Pumpe freigeben"
              subtitle="Standard aus, nach jedem Neustart wieder aus. Gilt für App, Taster und Automatik. Aus stoppt sofort"
              checked={pumpEnabled}
              disabled={!ready}
              onChange={(on) =>
                void act(on ? 'Pumpe freigegeben' : 'Pumpe ausgeschaltet', () => adm.config({ pumpEnabled: on }))
              }
            />
            <SettingRow
              size="md"
              title="Ring pulsiert bei „alles gut“"
              subtitle="Aus: Ring leuchtet ruhig grün. Warnfarben pulsieren immer. Bleibt nach Neustart"
              checked={ringPulse}
              disabled={!ready}
              onChange={(on) =>
                void act(on ? 'Ring pulsiert wieder' : 'Ring leuchtet ruhig', () => adm.config({ ringIdlePulse: on }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-[10px]">
            <AdminButton
              icon={<Droplets size={18} strokeWidth={2.2} />}
              disabled={!ready}
              onClick={() => void act('Tank ist wieder voll', adm.fillTank)}
            >
              Tank voll
            </AdminButton>
            <AdminButton
              icon={<Sparkles size={18} strokeWidth={2.2} />}
              disabled={!ready}
              onClick={() => void act('LED-Test läuft (5 s)', adm.ledTest)}
            >
              LED-Test
            </AdminButton>
            <AdminButton
              icon={<Clock size={18} strokeWidth={2.2} />}
              onClick={async () => {
                try {
                  await sendTime()
                  show('Uhrzeit gesendet')
                  void refresh()
                } catch {
                  show('Topf nicht erreichbar', true)
                }
              }}
            >
              Uhrzeit
            </AdminButton>
            <AdminButton icon={<Sun size={18} strokeWidth={2.2} />} to="/regulation/rimlight">
              Lichtplan
            </AdminButton>
            <AdminButton tone="primary" className="col-span-2" to="/regulation/watering">
              Zur Bewässerung
            </AdminButton>
          </div>
        </AdminSection>

        {/* Kalibrierung */}
        <AdminSection
          title="Kalibrierung"
          hint="Bleibt nach einem Neustart erhalten. „Werkseinstellung“ setzt auch Regler und Lichtplan (08:00–20:00) zurück."
        >
          {admin ? (
            <CalibrationForm
              config={admin.config}
              disabled={adm.busy}
              onSave={(patch) => act('Kalibrierung gespeichert', () => adm.config(patch))}
              onFactoryReset={() => void act('Werkseinstellung geladen', () => adm.reset('config'))}
            />
          ) : (
            <p className="m-0 text-[15px] font-medium text-primary">Lade Werte vom Topf …</p>
          )}
        </AdminSection>

        {/* Vorführung */}
        <AdminSection
          title="Vorführung"
          hint="Startet DIESES Handy wie beim ersten Öffnen (Einrichtung) und schaltet „App offline zeigen“ aus. Auf dem Vorführ-Handy: Einstellungen (Demo) → „Einrichtung von vorne“. Der Topf behält seine Werte."
        >
          <ConfirmButton
            className="w-full"
            icon={<RotateCcw size={18} strokeWidth={2.2} />}
            confirmLabel="Wirklich neu starten?"
            onConfirm={async () => {
              // „App offline zeigen“ würde das Onboarding sonst in „Topf nicht gefunden“ enden lassen
              if (appOffline) await adm.sim({ appOffline: null })
              resetOnboarding()
              navigate('/', { replace: true })
            }}
          >
            Einrichtung neu starten
          </ConfirmButton>
        </AdminSection>
      </div>

      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={
            'pointer-events-none fixed inset-x-0 bottom-[78px] z-50 mx-auto w-fit max-w-[360px] rounded-btn px-4 py-[10px] text-center text-[15px] font-bold text-white shadow-banner ' +
            (toast.error ? 'bg-danger' : 'bg-island')
          }
        >
          {toast.text}
        </div>
      )}
    </AppShell>
  )
}
