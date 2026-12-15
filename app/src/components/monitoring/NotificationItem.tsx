import { Link } from 'react-router'
import { Bell, Check, Droplet, Sprout, Sun, TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react'
import type { AppEvent, EventKind } from '../../lib/events'

/** Icon-Kreis je Ereignisart: Farbe bei 22 % Deckkraft (Spec 4.4), Icon in der vollen Farbe. */
const KIND_STYLE: Record<EventKind, { Icon: LucideIcon; color: string }> = {
  'tank-low': { Icon: Droplet, color: 'var(--coral)' },
  'tank-ok': { Icon: Droplet, color: 'var(--humidity)' },
  critical: { Icon: TriangleAlert, color: 'var(--coral)' },
  stable: { Icon: Sprout, color: 'var(--secondary)' },
  offline: { Icon: WifiOff, color: 'var(--coral)' },
  online: { Icon: Check, color: 'var(--secondary)' },
  watered: { Icon: Droplet, color: 'var(--humidity)' },
  'light-on': { Icon: Sun, color: '#F5C850' },
  'light-off': { Icon: Sun, color: '#F5C850' },
  'tank-empty': { Icon: Droplet, color: 'var(--coral)' },
  thirsty: { Icon: Droplet, color: 'var(--coral)' },
  sensor: { Icon: WifiOff, color: 'var(--coral)' },
  test: { Icon: Bell, color: 'var(--secondary)' },
}

export function EventIcon({ kind, size = 40 }: { kind: EventKind; size?: number }) {
  const { Icon, color } = KIND_STYLE[kind]
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, backgroundColor: `color-mix(in srgb, ${color} 22%, transparent)`, color }}
      aria-hidden="true"
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={1.8} />
    </span>
  )
}

interface NotificationItemProps {
  event: AppEvent
  /** Zeitangabe rechts („20:41“, „Mi.“). */
  time: string
}

/** Eintrag der Mitteilungsliste (Spec 4.4): 367 × 68, Radius 18, `--bg`. */
export default function NotificationItem({ event, time }: NotificationItemProps) {
  return (
    <Link to={event.to} className="flex h-[68px] items-center gap-[14px] rounded-row bg-bg px-[14px] text-ink no-underline">
      <EventIcon kind={event.kind} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-bold leading-[22px]">{event.title}</span>
        <span className="block truncate text-[14px] font-medium leading-5 text-primary">{event.text}</span>
      </span>
      <span className="self-start pt-[14px] text-[13px] font-medium leading-none text-muted">{time}</span>
    </Link>
  )
}
