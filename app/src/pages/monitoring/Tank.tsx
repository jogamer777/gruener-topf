import DetailOfflineBanner from '../../components/monitoring/DetailOfflineBanner'
import { useEffect, useState } from 'react'
import AppShell from '../../components/layout/AppShell'
import TubeGauge from '../../components/monitoring/TubeGauge'
import WideButton from '../../components/monitoring/WideButton'
import Chip from '../../components/ui/Chip'
import Toggle from '../../components/ui/Toggle'
import { useDeviceState } from '../../hooks/useDeviceState'
import { isTankNotifyOn, setTankNotify } from '../../lib/events'
import { isTankLow, TANK_EMPTY_ML } from '../../lib/health'
import { LABELS } from '../../lib/labels'
import { pouringsLeft } from '../../lib/monitoringScores'
import { cn } from '../../lib/cn'

/** Skalenstriche in dl: 4 dl = 400 ml = ganzer Tank. */
const SCALE = [
  { label: '4', at: 0 },
  { label: '3', at: 25 },
  { label: '2', at: 50 },
  { label: '1', at: 75 },
] as const

/** So lange (ms) bleibt die zweite Bestätigung „Tank wirklich aufgefüllt?“ offen. */
const CONFIRM_MS = 6000

/** Füllstand Wassertank (Figma `259:1253`, Warnung `259:1344`). Der Tank wird berechnet (nicht gemessen). */
export default function Tank() {
  const { state, offline, refill } = useDeviceState()
  const [notify, setNotify] = useState(isTankNotifyOn)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return
    const timer = setTimeout(() => setConfirming(false), CONFIRM_MS)
    return () => clearTimeout(timer)
  }, [confirming])

  const low = state ? isTankLow(state) : false
  const pct = state?.tankPct ?? 0
  const ml = Math.round(state?.tankMl ?? 0)
  const pours = state ? pouringsLeft(state) : 0
  const empty = state ? state.tankMl < TANK_EMPTY_ML : false
  const labelInside = pct >= 9

  return (
    <AppShell back tone="card" title={LABELS.tank.title.replace(' ', '\n')}>
      <DetailOfflineBanner />
      <div className="h-[65px] px-[27px] pt-[7px]">{low && <Chip tone="danger">{LABELS.tank.low}</Chip>}</div>

      <div className="relative h-[434px]">
        <TubeGauge
          className="absolute top-0 left-[38px] h-[434px] w-[105px]"
          radius="lg"
          fill={pct / 100}
          color={low ? 'var(--danger)' : 'var(--tank)'}
        >
          {[25, 50, 75].map((at) => (
            <span
              key={at}
              aria-hidden="true"
              className="absolute inset-x-1 h-[3px]"
              style={{
                top: `${at}%`,
                backgroundImage: 'repeating-linear-gradient(120deg, #5F6F9B 0 5px, transparent 5px 9px)',
              }}
            />
          ))}
          {state && (
            <span
              className={cn(
                'absolute inset-x-0 flex items-center justify-center text-[26px] font-bold leading-none whitespace-nowrap',
                low && labelInside ? 'text-white' : 'text-[#59679A]',
              )}
              style={labelInside ? { bottom: 0, height: `${pct}%` } : { bottom: `calc(${pct}% + 10px)` }}
            >
              {ml} ml
            </span>
          )}
        </TubeGauge>

        {SCALE.map(({ label, at }) => (
          <span
            key={label}
            aria-hidden="true"
            className="absolute left-[154px] -translate-y-1/2 text-[20px] leading-none font-bold text-ink-50"
            style={{ top: at === 0 ? 14 : `${at}%` }}
          >
            {label}
            {at === 0 && <span className="ml-1 text-[14px]">dl</span>}
          </span>
        ))}

        <div className="absolute top-[150px] left-[215px] max-w-[160px]">
          <p className="m-0 text-[20px] leading-6 font-bold">noch:</p>
          <p className={cn('m-0 text-[45px] leading-[50px] font-bold tracking-[-0.02em]', low ? 'text-danger-text' : 'text-ink')}>
            {state ? pours : '–'}
          </p>
          <p className={cn('m-0 text-[20px] leading-6 font-bold', low ? 'text-danger-text' : 'text-ink')}>
            {pours === 1 ? 'Gießvorgang' : 'Gießvorgänge'}
          </p>
          <p className="m-0 mt-3 text-[13px] leading-[17px] font-medium text-primary">
            {empty ? 'Der Tank ist leer, die Pumpe sperrt.' : `Schätzung: ${state?.portionMl ?? 60} ml je Gießen, der Tank wird berechnet.`}
          </p>
        </div>
      </div>

      <div className="mt-[18px] h-9 px-[30px]">
        {(low || empty) && !offline && (
          <WideButton tone="dark" onClick={() => (confirming ? (setConfirming(false), void refill()) : setConfirming(true))}>
            {confirming ? 'Tank ist wieder voll? Bestätigen' : LABELS.tank.refillButton}
          </WideButton>
        )}
      </div>

      <div className="mt-[2px] flex items-center justify-between pr-[25px] pl-[29px]">
        <span className="text-[20px] leading-6 font-bold">
          Benachrichtigung erhalten
          <br />
          (Topf auffüllen)
        </span>
        <Toggle
          checked={notify}
          label="Benachrichtigung erhalten (Topf auffüllen)"
          onChange={(on) => {
            setNotify(on)
            setTankNotify(on)
          }}
        />
      </div>
    </AppShell>
  )
}
