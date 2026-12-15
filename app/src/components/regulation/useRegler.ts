import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { fractionToValue, limitsOfKind, stageValue, valueToFraction, zoneOfFraction, type ReglerKind } from '../../lib/regulation'

/** Ab so vielen Pixeln Bewegung gilt eine Berührung als Ziehen (darunter: Tippen auf eine Stufe). */
const DRAG_THRESHOLD_PX = 6

interface Options {
  kind: ReglerKind
  /** Wert aus dem Gerätezustand (Einheit der Einstellung, z. B. 60 oder 23). */
  value: number
  /** Neuen Wert schreiben. Darf ein Promise liefern (dann wird immer nur ein Schreibzugriff gleichzeitig gesendet). */
  onChange: (value: number) => void | Promise<void>
  disabled?: boolean
}

interface Gesture {
  startX: number
  dragging: boolean
}

/**
 * Logik der Regler (Spec 2.3/2.4): Antippen einer der 5 Zonen setzt eine Stufe (20/40/60/80/100 %,
 * Temperatur 15/20/25/30/35°), Ziehen setzt stufenlos, Pfeiltasten ändern um 1 (mit Umschalt um 10).
 *
 * Während des Ziehens wird höchstens eine Anfrage gleichzeitig gesendet (der jeweils neueste Wert
 * wartet), damit der Topf nicht mit Anfragen überflutet wird und alte Antworten den Regler nicht
 * zurückspringen lassen. Bis alles geschrieben ist, zeigt der Regler den lokalen Wert.
 */
export function useRegler({ kind, value, onChange, disabled }: Options) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [local, setLocal] = useState<number | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const sender = useRef<{ busy: boolean; queued: number | null; active: boolean }>({ busy: false, queued: null, active: false })
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  const push = useCallback(async (next: number) => {
    const s = sender.current
    if (s.busy) {
      s.queued = next
      return
    }
    s.busy = true
    let current: number | null = next
    while (current !== null) {
      s.queued = null
      try {
        await onChangeRef.current(current)
      } catch {
        // Fehler zeigt die Seite (Offline-Hinweis); der Regler springt auf den Gerätewert zurück
      }
      current = s.queued
    }
    s.busy = false
    if (!s.active) setLocal(null)
  }, [])

  /** Wert setzen und senden (Tippen, Tastatur, Ziehen). */
  const commit = useCallback(
    (next: number) => {
      setLocal(next)
      void push(next)
    },
    [push],
  )

  const fractionAt = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return
    e.currentTarget.setPointerCapture(e.pointerId)
    gesture.current = { startX: e.clientX, dragging: false }
    sender.current.active = true
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    if (!g) return
    if (!g.dragging && Math.abs(e.clientX - g.startX) > DRAG_THRESHOLD_PX) g.dragging = true
    if (g.dragging) {
      const next = fractionToValue(kind, fractionAt(e.clientX))
      if (next !== (local ?? value)) commit(next)
    }
  }

  const end = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gesture.current
    if (!g) return
    gesture.current = null
    sender.current.active = false
    if (cancelled) {
      if (!sender.current.busy) setLocal(null)
      return
    }
    if (g.dragging) {
      commit(fractionToValue(kind, fractionAt(e.clientX)))
    } else {
      commit(stageValue(kind, zoneOfFraction(fractionAt(e.clientX))))
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const { min, max } = limitsOfKind(kind)
    const current = local ?? value
    const big = e.shiftKey ? 10 : 1
    let next: number | null = null
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = current - big
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = current + big
    else if (e.key === 'PageDown') next = current - 10
    else if (e.key === 'PageUp') next = current + 10
    else if (e.key === 'Home') next = min
    else if (e.key === 'End') next = max
    if (next === null) return
    e.preventDefault()
    commit(Math.min(max, Math.max(min, next)))
  }

  const shown = local ?? value
  const { min, max } = limitsOfKind(kind)

  return {
    /** Anzuzeigender Wert (lokal während Ziehen/Schreiben, sonst Gerätewert). */
    value: shown,
    fraction: valueToFraction(kind, shown),
    /** Props für das Spur-Element. */
    trackProps: {
      ref: trackRef,
      role: 'slider' as const,
      tabIndex: disabled ? -1 : 0,
      'aria-valuemin': min,
      'aria-valuemax': max,
      'aria-valuenow': shown,
      'aria-disabled': disabled || undefined,
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => end(e, false),
      onPointerCancel: (e: PointerEvent<HTMLDivElement>) => end(e, true),
      onKeyDown,
      style: { touchAction: 'pan-y' as const },
    },
  }
}
