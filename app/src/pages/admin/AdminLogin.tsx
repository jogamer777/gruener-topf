import { useCallback, useState, useSyncExternalStore } from 'react'
import { Lock } from 'lucide-react'
import { Navigate, useLocation } from 'react-router'
import { adminLogin, ApiRequestError, getAdminToken, subscribeAdminToken } from '../../api/client'
import AppShell from '../../components/layout/AppShell'
import PinPad from '../../components/admin/PinPad'
import { useNow } from '../../hooks/monitoringNow'
import { LABELS } from '../../lib/labels'

/** Text zu einem fehlgeschlagenen Login (Vertrag v1.2: 401 mit `attemptsLeft`, 423 mit `retryAfterS`). */
function loginMessage(e: ApiRequestError): string {
  if (e.status === 401) {
    const n = e.attemptsLeft
    return n === undefined ? 'Falsche PIN.' : `Falsche PIN. Noch ${n} ${n === 1 ? 'Versuch' : 'Versuche'}.`
  }
  if (e.status === 0) return 'Topf nicht erreichbar. Bist du mit dem WLAN „Gruener-Topf“ verbunden?'
  return e.message
}

/**
 * Admin-Login `/admin` (kein Figma-Vorbild; Einstieg aus „Einstellungen (Demo)“). Die PIN prüft der Topf,
 * die App speichert sie nie. Nach 3 Fehlversuchen sperrt der Topf 30 s (423), der Ziffernblock zählt herunter.
 * Ist schon ein Token da, geht es direkt ins Panel.
 */
export default function AdminLogin() {
  const token = useSyncExternalStore(subscribeAdminToken, getAdminToken, getAdminToken)
  const location = useLocation()
  const expired = (location.state as { expired?: boolean } | null)?.expired === true
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(expired ? 'Anmeldung abgelaufen. Bitte PIN erneut eingeben.' : null)
  const [lockUntil, setLockUntil] = useState<number | null>(null)
  const now = useNow(500)
  const lockLeftS = lockUntil === null ? 0 : Math.max(0, Math.ceil((lockUntil - now) / 1000))
  const locked = lockLeftS > 0

  const submit = useCallback(async () => {
    if (busy || pin.length === 0) return
    setBusy(true)
    try {
      await adminLogin(pin)
      // Token ist gesetzt: der Store löst das Weiterleiten aus
    } catch (e) {
      const err = e instanceof ApiRequestError ? e : new ApiRequestError('Unbekannter Fehler', 0)
      if (err.status === 423) {
        setLockUntil(Date.now() + (err.retryAfterS ?? 30) * 1000)
        setMessage(null)
      } else {
        setMessage(loginMessage(err))
      }
      setPin('')
    } finally {
      setBusy(false)
    }
  }, [busy, pin])

  if (token) return <Navigate to="/admin/panel" replace />

  return (
    <AppShell back="/demo" title={LABELS.admin.title} titleSize="inter">
      <p className="m-0 mt-[2px] px-[27px] text-[15px] font-medium text-primary">Nur für die Vorführung</p>

      <div className="mx-auto mt-[28px] max-w-[300px] px-[17px]">
        <div className="flex items-center justify-center gap-2 text-[17px] font-bold text-ink">
          <Lock size={18} strokeWidth={2.2} aria-hidden="true" />
          PIN eingeben
        </div>
        <div className="mt-[18px]">
          <PinPad value={pin} onChange={setPin} onSubmit={() => void submit()} disabled={busy || locked} />
        </div>
        <p role="status" aria-live="polite" className="m-0 mt-[18px] min-h-10 text-center text-[15px] leading-5 font-bold text-coral">
          {locked ? `Zu viele Fehlversuche. Bitte ${lockLeftS} s warten.` : message}
        </p>
        {import.meta.env.DEV && (
          <p className="m-0 mt-2 text-center text-[12px] font-medium text-muted">Entwicklung (Mock): Test-PIN 0000</p>
        )}
      </div>
    </AppShell>
  )
}
