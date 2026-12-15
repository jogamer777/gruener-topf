import { Droplet } from 'lucide-react'
import type { MoistureSeries } from '../../hooks/monitoringHistory'

interface HistoryChartProps {
  series: MoistureSeries
  /** Idealbereich in % als Band. */
  band: { min: number; max: number }
}

const W = 327
const H = 120
const PAD = 8

/** Kleiner Verlauf der Bodenfeuchte (Linie, Idealbereich als Band, Gießvorgänge als Tropfen). */
export default function HistoryChart({ series, band }: HistoryChartProps) {
  const pts = series.points
  const spanMin = Math.max(5, ...pts.map((p) => p.agoMin))
  const x = (agoMin: number) => W - (agoMin / spanMin) * (W - 2 * PAD) - PAD
  const y = (v: number) => PAD + (1 - v / 100) * (H - 2 * PAD)
  const line = pts.map((p) => `${x(p.agoMin).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const waterings = series.waterings.filter((w) => w.agoMin <= spanMin)
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="block h-auto w-full" role="img" aria-label="Verlauf der Bodenfeuchte">
      <rect x="0" y={y(band.max)} width={W} height={y(band.min) - y(band.max)} rx="6" fill="var(--mint)" />
      {[0, 100].map((g) => (
        <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} stroke="var(--white)" strokeWidth="1.5" />
      ))}
      <polyline points={line} fill="none" stroke="var(--humidity)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.length > 0 && <circle cx={x(pts[pts.length - 1].agoMin)} cy={y(pts[pts.length - 1].value)} r="5" fill="var(--humidity)" />}
      {waterings.map((w) => (
        <g key={`${w.agoMin}-${w.ml}`} transform={`translate(${x(w.agoMin)} ${H - 2})`} color="var(--humidity)">
          <Droplet x={-7} y={-6} size={14} strokeWidth={2.2} stroke="var(--humidity)" fill="var(--white)" />
        </g>
      ))}
      <text x={PAD} y={H + 14} fontSize="12" fontWeight="500" fill="var(--muted)">
        {spanMin >= 60 ? `vor ${Math.round(spanMin / 60)} Std.` : `vor ${Math.round(spanMin)} Min.`}
      </text>
      <text x={W - PAD} y={H + 14} fontSize="12" fontWeight="500" textAnchor="end" fill="var(--muted)">
        jetzt
      </text>
    </svg>
  )
}
