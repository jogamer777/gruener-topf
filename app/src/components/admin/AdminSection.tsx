import type { ReactNode } from 'react'
import Card from '../ui/Card'

interface AdminSectionProps {
  title: string
  /** Erklärung unter dem Titel. */
  hint?: ReactNode
  children: ReactNode
}

/** Karte des Admin-Panels: Titel 20 px wie die Karten der Demo-Einstellungen (`2008:362`). */
export default function AdminSection({ title, hint, children }: AdminSectionProps) {
  return (
    <Card padding="none" className="px-5 py-[18px]">
      <h2 className="m-0 text-[20px] font-bold text-ink">{title}</h2>
      {hint && <p className="m-0 mt-1 text-[13px] leading-[1.3] font-medium text-primary">{hint}</p>}
      <div className="mt-[14px]">{children}</div>
    </Card>
  )
}
