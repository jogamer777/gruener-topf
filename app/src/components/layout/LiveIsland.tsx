import { useEffect, useState, type ReactNode } from 'react'
import { Droplet, FlaskConical, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { useDeviceState } from '../../hooks/useDeviceState'
import { formatDays, formatLiters, formatPercent, formatTemp } from '../../lib/format'
import { healthStatus, liveState, tankDaysLeft, TANK_EMPTY_ML, type LiveState } from '../../lib/health'
import { LABELS } from '../../lib/labels'
import { cn } from '../../lib/cn'
import { useDemoChipHidden } from '../../lib/demoChip'
import { useDemoOffline } from '../../lib/demoOffline'

/** Nach so vielen Millisekunden klappt die große Insel von selbst zurück (Spec 2.7). */
const AUTO_CLOSE_MS = 4000

/** Pflanzen-Icon der Live-Aktivität (Figma-Eigenbau, 4 Pfade; Lucide hat es nicht in dieser Form). */
function PlantIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8333" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 20H17" />
      <path d="M10 20C15.5 17.5 10.8 13.6 13 10" />
      <path d="M9.5 9.4C10.6 10.2 11.3 11.6 11.8 13.1C9.8 13.5 8.3 13.5 7 12.8C5.8 12.2 4.7 10.9 4 8.6C6.8 8.1 8.4 8.6 9.5 9.4Z" />
      <path d="M14.1 6C13.3376 7.19156 12.9541 8.58615 13 10C14.9 9.9 16.3 9.4 17.3 8.6C18.3 7.6 18.9 6.3 19 4C16.3 4.1 15 5 14.1 6Z" />
    </svg>
  )
}

interface IslandContent {
  icon: ReactNode
  /** Wert rechts oben (kompakt und groß) */
  value: string
  title: string
  action: string
  stats: Array<[label: string, value: string]>
}

interface LiveIslandProps {
  /** Zustand erzwingen (z. B. für Vorschau). Ohne Angabe wird er aus `useDeviceState` abgeleitet. */
  state?: LiveState
}

const HEALTH_LABELS = {
  stabil: LABELS.health.stable,
  hinweis: LABELS.health.notice,
  kritisch: LABELS.health.critical,
} as const

/**
 * Live-Aktivität („Dynamic Island“, Spec 2.7). Oben fixiert; Tippen wechselt kompakt ↔ groß,
 * groß klappt nach 4 s zurück. Zustände: stabil, warnung (Tank fast leer), kritisch (Healthbar).
 * Werte kommen aus dem Gerätezustand, solange noch keiner da ist, zeigt sie „– %“.
 */
export default function LiveIsland({ state: forced }: LiveIslandProps) {
  const { state: device, simActive } = useDeviceState()
  const demoOffline = useDemoOffline() !== null
  // Admin-Schalter „Demo-Hinweis ausblenden“ unterdrückt den Chip auf allen Seiten (nur dieses Handy)
  const chipHidden = useDemoChipHidden()
  const demoMode = (simActive || demoOffline) && !chipHidden
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setOpen(false), AUTO_CLOSE_MS)
    return () => clearTimeout(timer)
  }, [open])

  const kind = forced ?? liveState(device)
  const health = device?.health ?? 0
  const healthText = device ? formatPercent(device.health) : '– %'
  const tankMl = device?.tankMl ?? 0
  const days = tankDaysLeft(tankMl)

  const content: IslandContent =
    kind === 'warnung'
      ? {
          icon: <Droplet size={24} strokeWidth={1.8} aria-hidden="true" />,
          value: formatDays(days),
          title: LABELS.tank.low,
          action: 'Auffüllen',
          stats: [
            ['Wasser', formatLiters(tankMl)],
            ['Reicht', formatDays(days)],
            ['Health', healthText],
          ],
        }
      : kind === 'kritisch'
        ? {
            icon: <TriangleAlert size={24} strokeWidth={1.8} aria-hidden="true" />,
            value: healthText,
            title: 'Pflanze kritisch',
            action: 'Handeln',
            stats: [
              ['Health', healthText],
              ['Wasser', tankMl < TANK_EMPTY_ML ? 'leer' : formatLiters(tankMl)],
              [
                LABELS.moisture.title,
                !device ? '– %' : device.moistureValid === false ? 'offline' : formatPercent(device.moisturePct),
              ],
            ],
          }
        : {
            icon: <PlantIcon />,
            value: healthText,
            title: LABELS.app.defaultPlant,
            action: HEALTH_LABELS[healthStatus(health)],
            stats: [
              ['Health', healthText],
              ['Wasser', formatDays(days)],
              [LABELS.temperature.short, formatTemp(device?.tempC ?? null)],
            ],
          }

  const accent = kind === 'stabil' ? 'text-island-green' : 'text-coral'

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[11px] z-50 mx-auto max-w-[402px] px-[11px]">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${content.title}, ${content.value}`}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'pointer-events-auto relative mx-auto block cursor-pointer overflow-hidden border-0 bg-island p-0 text-left text-white',
          'transition-[width,height,border-radius] duration-350 ease-ui',
          open ? 'h-[132px] w-full rounded-island-open' : 'h-10 w-[240px] rounded-island',
        )}
      >
        {/* Kompakt: Icon links, Wert rechts */}
        <span
          aria-hidden={open}
          className={cn(
            'absolute inset-x-0 top-0 flex h-10 items-center justify-between px-[14px] transition-opacity duration-(--duration-base) ease-ui',
            accent,
            open ? 'opacity-0' : 'opacity-100 delay-100',
          )}
        >
          <span className="flex size-6 items-center justify-center">{content.icon}</span>
          <span className="text-[14px] font-bold">{content.value}</span>
        </span>

        {/* Groß: Kopfzeile, Titel + Aktion, drei Kennzahlen */}
        <span
          aria-hidden={!open}
          className={cn(
            'absolute inset-0 flex flex-col px-6 pt-[14px] transition-opacity duration-(--duration-base) ease-ui',
            open ? 'opacity-100 delay-100' : 'opacity-0',
          )}
        >
          <span className={cn('flex h-6 items-center justify-between', accent)}>
            {content.icon}
            <span className="text-[18px] font-bold">{content.value}</span>
          </span>
          <span className="mt-[15px] flex h-6 items-center justify-between">
            <span className="text-[17px] font-bold text-white">{content.title}</span>
            <span className={cn('text-[13px] font-medium', accent)}>{content.action}</span>
          </span>
          <span className="mt-[9px] grid grid-cols-[112px_112px_1fr]">
            {content.stats.map(([label, value]) => (
              <span key={label} className="flex flex-col">
                <span className="text-[12px] font-medium leading-[14px] text-island-label">{label}</span>
                <span className="text-[15px] font-bold leading-5 text-white">{value}</span>
              </span>
            ))}
          </span>
        </span>
      </button>

      {/* Admin-Modus: Werte simuliert oder App spielt offline. Tippen öffnet das Admin-Panel. */}
      {demoMode && !open && (
        <Link
          to="/admin/panel"
          className="pointer-events-auto mx-auto mt-[3px] flex h-[22px] w-fit items-center gap-[5px] rounded-chip bg-mint px-[10px] text-[12px] font-bold text-primary no-underline shadow-sm"
        >
          <FlaskConical size={13} strokeWidth={2.2} aria-hidden="true" />
          {LABELS.demoMode}
        </Link>
      )}
    </div>
  )
}
