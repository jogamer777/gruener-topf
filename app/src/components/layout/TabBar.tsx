import { NavLink, useLocation } from 'react-router'
import { ChartLine, SlidersVertical, Sprout, type LucideIcon } from 'lucide-react'
import { LABELS } from '../../lib/labels'
import { cn } from '../../lib/cn'

const TABS: Array<{ to: string; label: string; Icon: LucideIcon }> = [
  { to: '/monitoring', label: LABELS.nav.monitoring, Icon: ChartLine },
  { to: '/regulation', label: LABELS.nav.regulation, Icon: SlidersVertical },
  { to: '/onboarding', label: LABELS.nav.onboarding, Icon: Sprout },
]

/** Seiten ohne eigenen Tab (Demo-Einstellungen, Admin-Modus) hängen am Tab Regulation (Entscheidung P1). */
const REGULATION_EXTRA = ['/demo', '/admin']

/**
 * Tab-Leiste (Spec 2.1): unten fixiert, max. 402 × 59, Fläche `--bg`, nur Icons.
 * Aktiv = schwarze 34-px-Scheibe mit hellem Icon (`NavLink`-Aktivzustand, gilt auch für Unterseiten).
 * `/demo` und `/admin*` haben keinen eigenen Tab: dort bleibt Regulation aktiv (im Figma zeigt `2008:362` ebenfalls Regulation).
 */
export default function TabBar() {
  const { pathname } = useLocation()
  const extraRegulation = REGULATION_EXTRA.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto flex h-[calc(59px+env(safe-area-inset-bottom))] max-w-[402px] items-start gap-[6px] bg-bg px-[3px] pt-[10px]"
    >
      {TABS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          aria-label={label}
          className="flex h-[34px] flex-1 items-start justify-center no-underline"
        >
          {({ isActive: linkActive }) => {
            const isActive = linkActive || (extraRegulation && to === '/regulation')
            return (
              <span
                className={cn(
                  'flex size-[34px] items-center justify-center rounded-full transition-colors duration-(--duration-fast) ease-ui',
                  isActive ? 'bg-ink text-bg' : 'bg-transparent text-ink',
                )}
              >
                <Icon size={24} strokeWidth={1.8} aria-hidden="true" />
              </span>
            )
          }}
        </NavLink>
      ))}
    </nav>
  )
}
