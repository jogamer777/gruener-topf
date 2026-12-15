import { Check, Droplet } from 'lucide-react'
import { cn } from '../../lib/cn'

export type WaterPhase = 'idle' | 'running' | 'done'

interface WaterButtonProps {
  phase: WaterPhase
  /** Fortschritt 0–1 des Gießens (nur `running`), als Bogen um den Kreis. */
  progress?: number
  onClick?: () => void
  disabled?: boolean
  label: string
}

const SIZE = 190
const STROKE = 9
const RADIUS = (SIZE - STROKE) / 2

/**
 * Kreis-Button „Jetzt gießen“ (Spec 4.3 Bewässerung 2016:541/610/679), Ø 190: weißer Ring um eine
 * helle Scheibe mit Tropfen. Läuft die Pumpe, füllt sich der Ring blau (Bogen = Fortschritt) und die
 * Scheibe pulsiert; fertig: grüner Ring und Haken.
 */
export default function WaterButton({ phase, progress = 0, onClick, disabled, label }: WaterButtonProps) {
  const circumference = 2 * Math.PI * RADIUS
  const arc = phase === 'done' ? 1 : phase === 'running' ? Math.min(1, Math.max(0.02, progress)) : 0
  const arcColor = phase === 'done' ? 'var(--secondary)' : 'var(--humidity)'
  // Im Fertig-Zustand ist der Kreis wegen der Gießsperre gesperrt, soll aber kräftig grün bleiben (Figma 2016:679)
  const dimmed = disabled && phase !== 'done'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        'relative mx-auto block size-[190px] shrink-0 rounded-full border-0 bg-transparent p-0 transition-opacity duration-(--duration-base) ease-ui',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer active:scale-[0.98]',
        dimmed && 'opacity-50',
      )}
    >
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="var(--white)" strokeWidth={STROKE} />
        {arc > 0 && (
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={arcColor}
            strokeWidth={STROKE}
            strokeLinecap="butt"
            strokeDasharray={`${circumference * arc} ${circumference}`}
            className="transition-[stroke-dasharray] duration-(--duration-xslow) ease-linear"
          />
        )}
        {/* Start-Markierung bei 12 Uhr: das SVG ist um -90° gedreht, darum hier bei 3 Uhr gezeichnet */}
        {phase === 'idle' && <line x1={SIZE - STROKE} y1={SIZE / 2} x2={SIZE} y2={SIZE / 2} stroke="var(--humidity)" strokeWidth={2} opacity={0.6} />}
      </svg>
      <span
        className={cn(
          'absolute top-[20px] left-[20px] flex size-[150px] items-center justify-center rounded-full transition-colors duration-(--duration-slow) ease-ui',
          phase === 'idle' && 'bg-[#DCE9FA] text-primary',
          phase === 'running' && 'animate-pulse bg-humidity text-white',
          phase === 'done' && 'bg-secondary text-white',
        )}
      >
        {phase === 'done' ? (
          <Check size={64} strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <Droplet size={48} strokeWidth={1.8} aria-hidden="true" />
        )}
      </span>
    </button>
  )
}
