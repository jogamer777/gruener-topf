import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Sprout } from 'lucide-react'
import { BANNER_VISIBLE_MS, dismissBanner, useBannerEvent } from '../../lib/events'
import { LABELS } from '../../lib/labels'
import { cn } from '../../lib/cn'

/** Banner, die nach so langer Zeit (ms) noch in der Warteschlange stehen (z. B. aus dem Onboarding), werden verworfen. */
const STALE_MS = 15_000

/** Dauer des Hinausgleitens in ms (Spec 3.3: 0,35 s), danach wird das Banner abgeräumt. */
const LEAVE_MS = 350

/**
 * Banner für neue Mitteilungen (Spec 2.6 / 3.3), app-weit über `NotificationProvider`: gleitet von oben herein (0,55 s), bleibt 5 s stehen, gleitet
 * wieder hinaus (0,35 s). Antippen öffnet das Ziel der Mitteilung. Eine Warteschlange zeigt mehrere nacheinander.
 */
export default function NotificationBanner() {
  const event = useBannerEvent()
  const navigate = useNavigate()
  const [shown, setShown] = useState(false)
  const id = event?.id

  useEffect(() => {
    if (!id) return
    if (Date.now() - event.at > STALE_MS) {
      dismissBanner()
      return
    }
    // Ein Frame später einblenden, damit der Übergang von „oben, außerhalb“ startet
    const enter = requestAnimationFrame(() => setShown(true))
    const leave = setTimeout(() => setShown(false), BANNER_VISIBLE_MS)
    const remove = setTimeout(() => dismissBanner(), BANNER_VISIBLE_MS + LEAVE_MS)
    return () => {
      cancelAnimationFrame(enter)
      clearTimeout(leave)
      clearTimeout(remove)
      setShown(false)
    }
  }, [id, event])

  if (!event) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+8px)] z-[55] mx-auto max-w-[402px] px-[11px]">
      <button
        type="button"
        onClick={() => {
          dismissBanner()
          navigate(event.to)
        }}
        className={cn(
          'pointer-events-auto relative block h-[82px] w-full cursor-pointer rounded-tile border-0 bg-surface-96 p-0 text-left shadow-banner',
          'transition-transform ease-ui',
          shown ? 'translate-y-0 duration-[550ms]' : '-translate-y-[130px] duration-[350ms]',
        )}
      >
        <span className="absolute top-[18px] left-[14px] flex size-10 items-center justify-center rounded-[10px] bg-secondary text-white">
          <Sprout size={24} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span className="absolute top-[13px] right-[15px] left-[66px] flex items-baseline justify-between text-[11px] font-bold leading-none text-muted">
          <span>{LABELS.app.name.toUpperCase()}</span>
          <span className="text-[12px] font-medium">jetzt</span>
        </span>
        <span className="absolute top-[31px] right-[15px] left-[66px] block truncate text-[15px] font-bold leading-5 text-ink">
          {event.title}
        </span>
        <span className="absolute top-[51px] right-[15px] left-[66px] block truncate text-[14px] font-medium leading-5 text-primary">
          {event.cta ? `${event.text}. ${event.cta}` : event.text}
        </span>
      </button>
    </div>
  )
}
