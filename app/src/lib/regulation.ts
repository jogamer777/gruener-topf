/*
 * Gemeinsame Helfer der Regulation-Seiten (Regler, Lichtzeiten, Gießen).
 * Beschriftungen der Hardware (Bodenfeuchte, Gerätetemperatur) stehen nur in lib/labels.ts.
 */
import { SETTING_LIMITS, type LightPlan, type SettingKey } from '../api/types'

/** Regler-Art aus dem Design (Komponentenname) und der zugehörige Schlüssel in `settings.*`. */
export type ReglerKind = 'light' | 'humidity' | 'temperature'

const KEY_OF_KIND: Record<ReglerKind, SettingKey> = {
  light: 'rimlight',
  humidity: 'moisture',
  temperature: 'temperature',
}

const KIND_OF_KEY: Record<SettingKey, ReglerKind> = {
  rimlight: 'light',
  moisture: 'humidity',
  temperature: 'temperature',
}

export const keyOfKind = (kind: ReglerKind): SettingKey => KEY_OF_KIND[kind]
export const kindOfKey = (key: SettingKey): ReglerKind => KIND_OF_KEY[key]

export function limitsOfKind(kind: ReglerKind): { min: number; max: number } {
  return SETTING_LIMITS[KEY_OF_KIND[kind]]
}

/** Füllfarbe der Spur je Art (Spec 1.1, feste Signalfarben). */
export const KIND_FILL: Record<ReglerKind, string> = {
  light: 'bg-light-fill',
  humidity: 'bg-humidity',
  temperature: 'bg-temp',
}

/** Zahl in der Einheit der Einstellung: 60 -> „60%“ (groß) bzw. „60 %“ (Karte); Temperatur „23°“. */
export function formatSettingValue(kind: ReglerKind, value: number, spaced = false): string {
  if (kind === 'temperature') return `${Math.round(value)}°`
  return `${Math.round(value)}${spaced ? ' ' : ''}%`
}

/** Anteil 0–1 des Werts im Bereich der Art. */
export function valueToFraction(kind: ReglerKind, value: number): number {
  const { min, max } = limitsOfKind(kind)
  return Math.min(1, Math.max(0, (value - min) / (max - min)))
}

/** Wert (ganzzahlig, geklemmt) für einen Anteil 0–1. */
export function fractionToValue(kind: ReglerKind, fraction: number): number {
  const { min, max } = limitsOfKind(kind)
  const f = Math.min(1, Math.max(0, fraction))
  return Math.round(min + f * (max - min))
}

/** Anzahl der Tippzonen (Spec 2.3: „Tippen Stufe 1–5“). */
export const TAP_ZONES = 5

/** Stufenwert einer Tippzone 0–4: Prozent 20/40/60/80/100, Temperatur 15/20/25/30/35. */
export function stageValue(kind: ReglerKind, zone: number): number {
  return fractionToValue(kind, (Math.min(TAP_ZONES - 1, Math.max(0, zone)) + 1) / TAP_ZONES)
}

/** Tippzone 0–4 für einen Anteil 0–1 entlang der Spur. */
export function zoneOfFraction(fraction: number): number {
  return Math.min(TAP_ZONES - 1, Math.max(0, Math.floor(fraction * TAP_ZONES)))
}

/** 480 -> „08:00“. */
export function minutesToTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** „08:30“ -> 510; ungültig -> `null`. */
export function timeToMinutes(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim())
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  return h > 23 || m > 59 ? null : h * 60 + m
}

/** „08:00 – 20:00“ (Gedankenstrich wie im Figma); ohne Zeitplan oder bei von = bis: „ganztägig“. */
export function formatLightRange(light: Pick<LightPlan, 'enabled' | 'fromMin' | 'toMin'>): string {
  if (!light.enabled || light.fromMin === light.toMin) return 'ganztägig'
  return `${minutesToTime(light.fromMin)} – ${minutesToTime(light.toMin)}`
}

/** Vor wie langer Zeit zuletzt gegossen: „gerade eben“, „vor 12 Min.“, „vor 2 Std.“; `null` = noch nie. */
export function formatAgo(minutes: number | null): string {
  if (minutes === null) return 'noch nicht gegossen'
  if (minutes < 1) return 'gerade eben'
  if (minutes < 60) return `vor ${minutes} Min.`
  const hours = Math.floor(minutes / 60)
  return `vor ${hours} Std.`
}

/** 60 -> „60 ml“. */
export function formatMl(ml: number): string {
  return `${Math.round(ml)} ml`
}
