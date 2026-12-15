/*
 * Zentrale Beschriftungen. Hier – und nur hier – werden die Lite-Hardware-ehrlichen Namen festgelegt
 * (Entscheidung des Nutzers, siehe docs/design-gap.md Abschnitt 3):
 *  - „Luftfeuchtigkeit“ im Figma = am Lite die **Bodenfeuchte** (echter Sensor; Regler = Gießschwelle).
 *  - „Temperatur“ im Figma = am Lite die **Gerätetemperatur** (Chip-Temperatur) mit Chip „Demo“ (Regler nur Demo).
 * Seiten dürfen diese Texte NICHT selbst ausschreiben, sondern importieren `LABELS`.
 * Bei Änderungswunsch („wieder Luftfeuchtigkeit“) reicht diese Datei.
 *
 * Weiche Trennzeichen: `­` (Soft Hyphen) für Zeilenumbruch in großen Titeln.
 */
import type { SettingKey } from '../api/types'

export const SHY = '­'

export const LABELS = {
  app: {
    name: 'Grüner Topf',
    splash: ['GRÜNER', 'TOPF'] as const,
    /** Voreingestellte Pflanze, bis Onboarding eine andere wählt. */
    defaultPlant: 'Monstera',
  },

  /** Chip für alle reinen Demo-Anzeigen (Spec: --mint-Chip). */
  demo: 'Demo',

  /** Globaler Hinweis, solange der Admin-Modus Werte simuliert (`state.sim.active`) oder die App offline spielt. */
  demoMode: 'Demo-Modus aktiv',

  admin: {
    title: 'Admin-Modus',
    panelTitle: 'Admin',
  },

  nav: {
    monitoring: 'Monitoring',
    regulation: 'Regulation',
    onboarding: 'Onboarding',
    back: 'Zurück',
    skip: 'Einrichtung überspringen',
  },

  /** Healthbar-Stufen, Schwellen siehe lib/health.ts. */
  health: {
    title: 'Healthbar',
    stable: 'Stabil',
    notice: 'Hinweis',
    critical: 'Kritisch',
  },

  /** Figma „Luftfeuchtigkeit“ -> Lite „Bodenfeuchte“. */
  moisture: {
    /** Normaler Titel (Karten, Seiten, Listen). */
    title: 'Bodenfeuchte',
    /** Titel in großer Schrift mit Trennstelle (Karte „Luft-/feuchtigkeit“). */
    titleBroken: `Boden${SHY}feuchte`,
    /** Kurzer Untertitel unter dem Titel. */
    subtitle: 'Erde',
    /** Regler-Beschriftung (Sollwert = Gießschwelle). */
    sliderCaption: 'Gießschwelle',
    /** „aktuelle Luftfeuchtigkeit:“ auf der Regler-Seite. */
    currentLabel: 'aktuelle Bodenfeuchte:',
    /** Hinweis im Automatik-Modus. */
    autoHint: 'Der Topf gießt selbst, wenn die Erde zu trocken ist',
    manualHint: 'Verschiebe den Regler, um die Gießschwelle anzupassen',
    /** Faktor in der Healthbar-Liste. */
    factor: 'Bodenfeuchte',
    /** Button auf der Monitoring-Seite. */
    controlButton: 'Gießschwelle anpassen',
    /** Reiner Messwert, immer echt (kein Demo-Chip). */
    chip: null,
    /** Statt der Zahl, wenn `moistureValid` false ist (v1.2, simulierter Sensor-Ausfall). */
    sensorOffline: 'Sensor offline',
  },

  /** Figma „Temperatur“ -> Lite „Gerätetemperatur“ (Chip-Temperatur, nur Demo). */
  temperature: {
    title: 'Gerätetemperatur',
    /** Kurzform für enge Stellen (Live-Aktivität). */
    short: 'Gerätetemp.',
    /** Karten-Titel zweizeilig. */
    titleBroken: `Geräte${SHY}temperatur`,
    /** Untertitel der Kachel. */
    subtitle: 'Chip-Temperatur',
    sliderCaption: 'Temperatur',
    currentLabel: 'aktuelle Gerätetemperatur:',
    autoHint: 'Der Wert ist nur eine Demo und hat keine Wirkung',
    manualHint: 'Nur Demo: Der Regler steuert nichts am Topf',
    factor: 'Gerätetemperatur',
    controlButton: 'Temperatur-Regler (Demo)',
    /** Chip neben Titel/Wert. */
    chip: 'Demo',
  },

  rimlight: {
    title: 'Rimlight Steuerung',
    sliderCaption: 'Helligkeit',
    lightOn: 'Pflanzenlicht',
    manualHint: 'Verschiebe den Regler, um das Licht anzupassen',
    autoHint: 'Die Helligkeit wird automatisch angepasst',
    chip: null,
  },

  tank: {
    title: 'Füllstand Wassertank',
    short: 'Wassertank',
    /** Der Tank wird berechnet, nicht gemessen. */
    note: 'berechnet',
    low: 'Wassertank fast leer',
    full: 'Wassertank ist voll',
    refillButton: 'Jetzt Wasser auffüllen',
  },

  light: {
    title: 'Lichtzyklus',
    titleBroken: `Licht${SHY}zyklus`,
    phase: 'Lichtphase',
  },

  watering: {
    title: 'Bewässerung',
    button: 'Jetzt gießen',
    auto: 'Automatisch gießen',
  },

  mode: {
    auto: 'Automatik',
    manual: 'Manuell',
  },

  offline: {
    title: 'Topf offline',
    retry: 'Erneut verbinden',
    hint: 'Prüfe WLAN und Strom am Topf.',
  },

  /** Verbindungsschritte (Lite hat kein Bluetooth, sondern WLAN). */
  connect: {
    steps: ['Topf einschalten', 'Mit dem WLAN „Gruener-Topf“ verbinden', 'In der Nähe bleiben'] as const,
    ssid: 'Gruener-Topf',
  },
} as const

/** Titel je Einstellung (`settings.*` aus /api/state) für Reglerseiten und Karten. */
export const SETTING_TITLES: Record<SettingKey, string> = {
  rimlight: LABELS.rimlight.title,
  moisture: LABELS.moisture.title,
  temperature: LABELS.temperature.title,
}

/** Regler-Beschriftung je Einstellung (große Zahl, darunter). */
export const SETTING_CAPTIONS: Record<SettingKey, string> = {
  rimlight: LABELS.rimlight.sliderCaption,
  moisture: LABELS.moisture.sliderCaption,
  temperature: LABELS.temperature.sliderCaption,
}

/** Einheit je Einstellung. */
export const SETTING_UNITS: Record<SettingKey, string> = {
  rimlight: '%',
  moisture: '%',
  temperature: '°',
}

/** Demo-Chip-Text je Einstellung oder `null`, wenn echt. */
export const SETTING_CHIPS: Record<SettingKey, string | null> = {
  rimlight: LABELS.rimlight.chip,
  moisture: LABELS.moisture.chip,
  temperature: LABELS.temperature.chip,
}
