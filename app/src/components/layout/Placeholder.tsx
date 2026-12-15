import { Link } from 'react-router'
import AppShell, { type AppShellProps } from './AppShell'

interface PlaceholderProps extends Omit<AppShellProps, 'children' | 'title'> {
  /** Seitenname (wird als Titel gezeigt) */
  name: string
  /** Figma-Node-ID(s) des Vorbilds, z. B. `259:131` */
  node: string
}

/**
 * Platzhalterseite im AppShell. Die Seiten-Agenten (E1, E2, E3) ersetzen sie durch den echten Inhalt,
 * die Route in `router.tsx` bleibt dabei unverändert.
 */
export default function Placeholder({ name, node, ...shell }: PlaceholderProps) {
  const noChrome = shell.tabBar === false
  return (
    <AppShell title={name} className={noChrome ? 'pt-[70px]' : undefined} {...shell}>
      <div className="mx-[17px] mt-6 rounded-card bg-surface px-5 py-4 text-[15px] font-medium text-primary">
        <p className="m-0 font-bold">Platzhalter</p>
        <p className="m-0 mt-1">Figma-Node {node}</p>
        {noChrome && (
          <Link to="/monitoring" className="mt-3 inline-block font-bold text-primary">
            Weiter zu Monitoring
          </Link>
        )}
      </div>
    </AppShell>
  )
}
