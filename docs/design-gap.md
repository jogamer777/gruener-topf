# design-gap.md – Abgleich Figma ↔ bestehende App, Umsetzungspakete E1–E3

Grundlage: `docs/design-spec.md` (Figma, Stand 2026-12-15) gegen `app/src/**` (Stand Initial-Commit, Bestand aus der ZIP-Übernahme).
Priorität folgt dem Designer-Frame „ToDo: Fehlende Pages nach Priorität“ (`259:1972`, siehe Spec 4.6).

---

## 1. Bestandsaufnahme der App

### 1.1 Routen und Dateien heute (BrowserRouter!)

| Route | Datei | Inhalt |
|---|---|---|
| `/` | `pages/home/Home.tsx` | statische Drei-Karten-Übersicht (Healthbar 87 %, Temperatur 23 °, Füllstand 0,9 l), Platzhalter-Balken |
| `/onboarding` → `welcome` | `pages/onboarding/steps/Welcome.tsx` | „GRÜNER TOPF“ + `HalfCircleGrid` (CSS-Bauhaus-Muster), Tap → nächster Schritt |
| `/onboarding/instructions` | `Instructions.tsx` | drei antippbare Checkboxen „Topf einschalten / Bluetooth aktivieren / Kopplungsmodus starten“, „Weiter“ erst nach allen drei |
| `/onboarding/plant` | `PlantConnection.tsx` | Suche (Monstera/Bonsai/Aloe Vera), Auto-Weiter nach Treffer, Sanduhr „Wartet...“ |
| `/onboarding/confirmation` | `PlantConfirmation.tsx` | „Deine Pflanze“ mit Monstera-**Foto** |
| `/onboarding/water` | `PlantWatering.tsx` | drei Schritt-Buttons nacheinander antippen, „Einrichtung beenden“ |
| `/onboarding/complete` | `SetupComplete.tsx` | `HalfCircleGrid` + „Dein Topf ist bereit“ |
| `/regulation` | `pages/regulation/Regulation.tsx` | „Heute“-Karte + drei Regler-Karten (Rimlight, Luftfeuchtigkeit, Temperatur) mit Pill-Slider |
| `/regulation/:key` | `regulation/detail/RegulationDetail.tsx` | Vollbild-Overlay mit Zähler, Auto/Manuell-Umschalter, Slider, −/Reset/+ |

Weitere Bausteine: `components/layout/Navbar.tsx` (fixe Leiste unten, drei runde Pill-Buttons dunkelgrün; **kein aktiver Zustand**; dritter Tab `PlantPot` → `/onboarding`), `MainLayout.tsx` (nur im Onboarding), `NavbarSpacer`, `components/ui/circles/*` (Halbkreis-Muster), Test-/Platzhalter-Komponenten (`TestButton`, `TestImage`, `RoundedButton`, `Circle`).
Zustand: nur lokal (`useState`), **keine API-Anbindung**, keine Stores. Alle Zahlen sind hartkodiert.

### 1.2 Querschnitt-Abweichungen

| Thema | Figma | App heute | Folge |
|---|---|---|---|
| Router | HashRouter nötig (ESP-Reload) | `BrowserRouter` | D stellt um; E-Pakete nutzen nur relative Links |
| Schrift | Helvetica Neue Bold + Inter | Manrope, per Google-Fonts-`@import` (bricht offline) | lokale woff2; Familie klären (offene Frage) |
| Farben | Light + Dark, Signalfarben | nur 4 Light-Tokens in `colors.css` (Namen `tertiary`=Karte, `quaternary`=Hintergrund, Kommentare falsch: „Weiß“) | Tokens ergänzen (Dark, Signal, Semantik) |
| Layout | 402-px-Frame, Karten 17 px Rand, Radius 21 | Tailwind-Maße (`px-8`, `rounded-4xl`), `text-7xl` Titel | neu nach Spec 1.3–1.4 |
| Tab-Leiste | 402 × 59, nur Icons, schwarze Aktiv-Fläche | schwebende Pill-Buttons, kein Aktiv-Zustand, falsches Icon für Onboarding | neu bauen |
| Live-Aktivität | fixierte Insel oben | fehlt | neu |
| Daten | Live-Werte | hartkodiert | `useDeviceState`-Hook (aus Aufgabe B), Mock im Dev |
| Dark Mode, Muster beim Scrollen, Überspringen-Schalter | Prototyp-Einstellungen | fehlt | Demo-Seite (E2) |
| Icons | Lucide, Stroke 1,8 | Lucide, Stroke 2 | `strokeWidth={1.8}` |
| Übergänge | Dissolve/Smart Animate 0,22–0,5 s | keine | einheitliches Transition-Set |

---

## 2. Abgleich pro Screen (Figma-Node → Zustand in der App)

Legende: ✅ vorhanden und passend · ⚠️ vorhanden, aber abweichend · ❌ fehlt · 🧪 nur Prototyp/Demo

### 2.1 Onboarding (E3)

| Figma-Screen | Node | Status | Bemerkung |
|---|---|---|---|
| Startseite | `259:4` | ⚠️ | `Welcome.tsx`: Muster per CSS, aber Layout/Titel (68 px), Überspringen-Button fehlt; Tap → falscher Schritt |
| Verbinden 0/3 · 1/3 · 2/3 · „1 von 3“ | `261:330`, `261:349`, `261:368`, `259:7` | ⚠️ | `Instructions.tsx`: manuelle Checkboxen statt Auto-Ablauf; andere Texte („Kopplungsmodus starten“ statt „In der Nähe bleiben“); Kopfbereich dunkelgrün mit Kreis vorhanden (ähnlich), Zähler „1 von 3“ vorhanden |
| 2.1 Finde die Pflanze / 2.2 Monstera gewählt | `259:26`, `259:42` | ⚠️ | `PlantConnection.tsx`: Funktion ähnlich (Suche, Auto-Weiter, Sanduhr), Texte/Maße anders („Pflanze suchen...“ vs „Pflanzennamen suchen...“), Trefferliste mit Icons statt Textzeilen |
| 2.3 Deine Pflanze | `259:59` | ⚠️ | Design: weißer Kreis mit Text „Monstera“; App: Kreis mit **Foto** (1,8 MB) |
| 3 von 3 (Schritte 1–3 + fertig) | `261:387`, `261:401`, `261:415`, `259:69` | ⚠️ | `PlantWatering.tsx`: Schritte per Tap statt automatisch (1 s je Schritt); Texte „Wassertank auffüllen/schließen“ statt „Wasser auffüllen/Wassertank zumachen“; Markierung/Pfeile anders |
| Konfiguration Automatik / Manuell | `2018:631`, `2018:655` | ❌ | Prio 2, im Figma vorhanden |
| Onboarding abgeschlossen | `259:66` | ⚠️ | `SetupComplete.tsx`: Muster dunkel statt hellgrün, Titel kleiner, kein Auto-Weiter nach 1,5 s |
| Topf nicht gefunden | `2018:685` | ❌ | Prio 2 (Fehlerzustand) |
| Intro Laden / Geladen | `261:429`, `261:436` | ❌ | Prio 3 (Splash), aber Einstieg der App |
| Überspringen-Button | überall | ⚠️ | vorhanden, springt zu `/onboarding/complete`; Design: → Intro `261:429` |
| Tab-Leiste | `259:2164` | ⚠️ | siehe 1.2 |

### 2.2 Start · Monitoring (E1)

| Figma-Screen | Node | Status | Bemerkung |
|---|---|---|---|
| Monitoring Übersicht | `259:131` | ⚠️ | `Home.tsx`: nur 3 von 5 Kacheln, keine Ringe/Säulen, keine Verlinkung, kein Scrollbereich, keine Live-Aktivität, keine Glocke; Kachel-Texte abweichend („Aktuelle Temperatur“, „Füllstand Wassertank 0,9 l“) |
| Healthbar-Kachel/-Seite | `259:1439`, `2006:776` | ❌ | Prio 1 |
| Healthbar kritisch (+ Laden) | `259:1912`, `2006:853` | ❌ | Prio 1 (Warnsystem) |
| Temperatur | `259:1499` | ❌ | Prio 1 (Temperatur-Steuerung) |
| Luftfeuchtigkeit (Monitoring) | `2017:608` | ❌ | Prio 2 |
| Füllstand + Warnung | `259:1253`, `259:1344` | ❌ | Prio 1/2 |
| Lichtzyklus | `259:945` | ❌ | Prio 1 |
| Offline | `2019:716` | ❌ | Prio 2 (Fehlerzustand) |
| Mitteilung (kommt/sichtbar/geht) | `2019:826`, `2019:935`, `2019:1044` | ❌ | Prio 3 |
| Mitteilungen (Liste) | `2019:631` | ❌ | Prio 3 |
| Live-Aktivität | `2013:489` | ❌ | gehört zu E3 (Layout), Zustände liefert E1 |

### 2.3 Regulation (E2)

| Figma-Screen | Node | Status | Bemerkung |
|---|---|---|---|
| Regulation Übersicht | `259:715` | ⚠️ | `Regulation.tsx`: „Heute“-Karte vorhanden (Layout ähnlich, Text „08:00 - 20:00“ statt „08:00 – 20:00“, „Tank: noch 3 Tage“ statt „Tank · noch 3 Tage“); Karten ohne Sonne/Plus-Minus-Symbolik im Design-Stil, Untertitel fehlen (Design: „Manuell · Pflanzenlicht an“ …); Karte Bewässerung und Zahnrad fehlen; Karte verlinkt auf Overlay statt Seite |
| Rimlight Manuell/Automatik | `259:325`, `259:434` | ⚠️ | `RegulationDetail.tsx` (Overlay): Auto/Manuell-Umschalter da, aber anderes Layout (Zähler 8xl, Slider statt Tipp-Stufen, −/Reset/+ statt Stufen), kein „Licht ein“-Schalter, keine Hinweistexte |
| Luftfeuchtigkeit Manuell/Automatik | `259:541`, `259:628` | ⚠️ | wie oben (Key `moisture`) |
| Temperatur Manuell/Automatik | `259:238`, `259:807` | ⚠️ | wie oben (Key `temperature`, Bereich 10–35 stimmt zum Design) |
| Regler-Komponenten (groß + Mini) | `260:382` ff., `2010:528` ff. | ⚠️ | `Slider.tsx`: Pill-Slider mit Icons, bedienbar (nativer `<input range>`); Design: 5 Tippstufen + Ziehen, 88-px-Zahl, Farben `#FFC738/#84B7FF/#EA5858` (App: `amber-300/blue-300/red-300`) |
| Bewässerung / Läuft / Fertig | `2016:541`, `2016:610`, `2016:679` | ❌ | Prio 2 |
| Einstellungen (Demo) | `2008:362` | ❌ | Demo-Hilfsseite |
| Einstellungen / Profil | – (nicht gezeichnet) | ❌ | Prio 2, **fehlt auch im Figma** |

---

## 3. Hardware-Realität „Lite“: echt / abgeleitet / Demo

Lite-Hardware (laut `HANDOVER.md`, `firmware/legacy/Topf_Lite.ino`): Bodenfeuchtesensor (analog, D3), Pumpe (D4, PWM, max. 15 s), LED-Ring (15 LEDs, D5), 4 Leuchtstäbe (D8), Taster (D9), berechneter Tank (Standard 400 ml nutzbar, 60 ml je Gießen, ≈ 10 ml/s, Neustart-fest in `Preferences`), Chip-Temperatur (`temperatureRead()`). **Kein** Luftfeuchte-, **kein** Umgebungstemperatursensor, keine Uhr/RTC, kein Internet (Uhrzeit nur über das verbundene Handy).

Legende: **E** = echt gemessen/gesteuert · **A** = abgeleitet/berechnet aus echten Werten · **D** = nur Demo (App-seitig oder fest) – mit Hinweis kennzeichnen.

| Screen (Node) | Anzeige/Funktion | Einstufung | Vorschlag |
|---|---|---|---|
| Intro `261:429` | Balken/Text „… · 88 %“ | A | `health`; Ladebalken = Dauer des ersten `/api/state`-Abrufs |
| Healthbar `259:1439` | Ring/Zahl | A | `health` = gewichtet aus Bodenfeuchte-Score, Tank-Score, Licht-Score (Gewichte z. B. 50/30/20); Firmware oder App-Mock |
| | „+3 % seit letzter Woche“, Verlauf 7 Tage | D | App-Verlauf in `localStorage` (Ringpuffer, 1 Punkt/Tag) oder fest vorbefüllte Demo-Kurve; kleiner Hinweis „Demo-Verlauf“ |
| | Faktoren Wasser/Licht/Temperatur/Luftfeuchtigkeit | A / D | Wasser = Tank-Score (A), Luftfeuchtigkeit = Bodenfeuchte-Score (A), Licht = Zeitplan-Erfüllung (A, vereinfacht), Temperatur = Chip-Temperatur-Score (D, „Gerätetemperatur“) |
| Monitoring Übersicht `259:131` | Kachel Temperatur | **D** (Messwert echt, aber nicht die Pflanzentemperatur) | **Vorschlag:** `tempC` = Chip-Temperatur, Beschriftung „Gerätetemperatur“, Untertitel „Demo“; Hinweis nicht verstecken, da sonst Fehlinformation |
| | Kachel „Luftfeuchtigkeit“ | A | **Vorschlag:** Anzeige = **Bodenfeuchte** (`moisturePct`), Titel im Lite „Bodenfeuchte“ (Figma-Titel „Luft-feuchtigkeit“ beibehalten, wenn Supervisor Design-Treue will, dann Untertitel „Bodenfeuchte“); echter Sensor, wichtigster Messwert des Geräts |
| | Kachel Füllstand | A | `tankMl`/`tankPct` (berechnet, kein Sensor); Design „0,9 l“ → Lite 0,4 l (400 ml); Hinweis „berechnet“ |
| | Kachel Lichtzyklus | A / D | Tagesplan (Standard 08:00–20:00 laut Konfiguration „passend für Monstera“) am Gerät gespeichert; **Wochenansicht mit abweichenden Tagen = D** (Gerät kennt nur einen täglichen Zeitraum); Sonntag „Noch keine Daten verfügbar“ als Leerzustand zeigen |
| Temperatur `259:1499` | Säule, Zielband 35°, „Temperatur steuern“ | D | Chip-Temperatur anzeigen; Seite mit „Demo“-Chip; Button führt zum Regler (D) |
| Luftfeuchtigkeit `2017:608` | Säule, Idealbereich 50–60 %, Text | A | Bodenfeuchte in %, Idealbereich = Gieß-Schwelle (Firmware `GIESSEN_UNTER` = 35 %) bis Obergrenze; Pflanzentext „Monstera“ fest (D) |
| Füllstand `259:1253` / `259:1344` | Zahl „noch: 3 Tage“ | A | `tankMl / (ml pro Tag)`, Verbrauch aus Gießhistorie oder fester Schätzung (D); Warnschwelle < 30 % = „fast leer“, < 60 ml = „leer“ (Pumpe sperrt, Firmware-Regel) |
| | Schalter „Benachrichtigung erhalten (Topf auffüllen)“ | D | nur App-intern (Mitteilung im Banner), kein Push (Hotspot ohne Internet) |
| | Button „Jetzt Wasser auffüllen“ | E | bestätigt „Tank wieder voll“ → neuer API-Aufruf (Entsprechung: Taster 2 s halten); Auftrag an Aufgabe B/F, im Vertrag ergänzen |
| Lichtzyklus `259:945` | Tageskarten | A / D | siehe oben; Zeit kommt vom Handy (App sendet Uhrzeit bei Verbindung, Gerät hat keine Uhr) – offene Technikfrage |
| Offline `2019:716` | Banner | E | echter Verbindungsabbruch (Polling-Timeout); „vor 2 Std.“ aus letztem erfolgreichen Abruf (App) |
| Mitteilungen `2019:631` + Banner `2019:826` ff. | Liste, Banner | A | Ereignisse aus Zustandswechseln in der App erzeugen (Tank niedrig, gegossen, Lichtphase …); kein Web-Push; zeitlicher Verlauf nur solange die App-Sitzung läuft/`localStorage` |
| Live-Aktivität `2013:489` | Insel | A | UI-Element in der App (kein iOS-Feature), Werte aus `health`/`tank`/`tempC`; „Temp.“ → Gerätetemperatur (D) |
| Regulation Übersicht `259:715` | „Heute“-Karte | A | Lichtphase aus Zeitplan, Tankwert aus `tankMl` |
| Rimlight `259:325/434` | Helligkeit 0–100 % | **E** | `settings.rimlight` → Helligkeit der 4 Leuchtstäbe; „Pflanzenlicht an“ = Stäbe an/aus; **Automatik** = Zeitplan (08:00–20:00) |
| Luftfeuchtigkeit `259:541/628` | Sollwert 0–100 % | **E (umgedeutet)** | **Vorschlag:** `settings.moisture` = **Soll-Bodenfeuchte** (Gießschwelle); **Automatik** = Firmware gießt selbst unter Schwelle (Standard 35 %, Pause 20 min, in der Demo 2 min); **Manuell** = Pumpe nur per Taster/App; Regler-Text beibehalten oder „Bodenfeuchte“ |
| Temperatur `259:238/807` | Sollwert 10–35° | **D** | **Vorschlag A (einfach):** reiner Demo-Wert ohne Wirkung, Chip „Demo“. **Vorschlag B (sichtbar):** Regler steuert die **Farbtemperatur** der Leuchtstäbe (kalt ↔ warm) – echte, vorführbare Wirkung; Umbenennung in der App nötig |
| Bewässerung `2016:541` | „Jetzt gießen“ | **E** | `POST /api/water` (60 ml, ≈ 6 s, Pumpenlimit 15 s); „Pumpe läuft …“ = `pumpOn`; „150 ml“ → 60 ml (Firmware-Wert); „Zuletzt vor 2 Std.“ aus letztem Gießzeitpunkt |
| | „Automatisch gießen“-Schalter | E | Firmware-Automatik (Schwelle, Pause) |
| | „Sprühnebel“-Schalter | **D** | keine Sprühnebel-Hardware; Schalter als Demo kennzeichnen oder ausblenden (Figma-ToDo nennt „Sprühnebel = Luftfeuchtigkeits-Screen“) |
| Tank-Karte in Bewässerung | „0,9 l / Reicht noch 3 Tage“ | A | wie Füllstand |
| Onboarding Verbinden | „Bluetooth aktivieren“, „Kopplungsmodus“ | – | Lite hat **kein BLE**. Texte anpassen: „Topf einschalten“ → „Mit dem WLAN „Gruener-Topf“ verbinden“ → „In der Nähe bleiben“ (Reaktion auf erfolgreichen `/api/state`-Abruf) |
| Onboarding Pflanze | Pflanzensuche | D | feste Liste (Monstera, Bonsai, Aloe Vera); Wahl speichert nur den Namen/Idealbereich (App) |
| Onboarding Konfiguration | Automatik/Manuell, Lichtzeiten | E / A | schreibt `settings.*` und Zeitplan ans Gerät |
| Onboarding Wasser | 3 Schritte | A | reine Anleitung; letzter Schritt kann „Tank ist voll“ (Refill-Aufruf) auslösen |
| Topf nicht gefunden `2018:685` | Tipps | E | echter Fehler beim ersten Abruf; Texte WLAN-bezogen |
| Einstellungen (Demo) `2008:362` | alles | D | nur Präsentationshilfe; Route `/demo` |

**Gesamtvorschlag (Supervisor entscheidet):**
1. „Luftfeuchtigkeit“ = **Bodenfeuchte** (Messwert und Soll-/Gießschwelle). Im Lite-UI ehrlich „Bodenfeuchte“ nennen (kurzer Untertitel „Erde“); Design-Layout bleibt.
2. „Temperatur“ = **Chip-Temperatur** als reine Anzeige mit sichtbarem Chip „Demo · Gerätetemperatur“. Der Regler bekommt **keine** Heiz-Wirkung. Optional (Vorschlag B) wird er zur **Farbtemperatur der Leuchtstäbe**, wenn eine vorführbare Wirkung gewünscht ist.
3. **Lichtzyklus** = ein täglicher Zeitplan **im Gerät** (Preferences), Uhrzeit vom Handy per API (`POST` bei App-Start); die Wochenansicht ist App-seitig aus diesem Plan berechnet (alle Tage gleich, Ausnahmen/„Noch keine Daten“ nur Demo).
4. **Rimlight** = Helligkeit der Leuchtstäbe (echt). LED-Ring bleibt Tankanzeige (wie Legacy-Firmware).
5. **Tank** = berechnete Menge (400 ml), Auffüllen per App-Button oder Taster 2 s.
6. **Verlauf/Trend/Mitteilungen/Live-Aktivität** = App-seitig, im UI nicht als Sensorhistorie bezeichnen.
7. Alle **D**-Anzeigen bekommen einen dezenten „Demo“-Chip (Spec: `--mint`-Chip 12 px), damit bei der Vorführung nichts Falsches behauptet wird.

---

## 4. Umsetzungsliste nach Priorität des Designers

Reihenfolge (ToDo `259:1972`), jeweils mit Paket:

**Prio 1 – Muss rein (durchklickbare Demo)**
1. Tab-Leiste, Live-Aktivität, Seiten-Gerüst, Tokens (E3-Fundament, **zuerst**)
2. Monitoring Übersicht inkl. Healthbar-Kachel und Kachel-Verlinkung (E1)
3. Healthbar-Detail (stabil + kritisch inkl. Laden-Animation) (E1)
4. Regulation Übersicht mit Mini-Reglern, Automatik/Manuell bei Rimlight, Luftfeuchte, Temperatur (E2)
5. Lichtzyklus-Seite (E1)
6. Warnsystem: Tank fast leer, Pflanze kritisch (E1)

**Prio 2 – Wenn Zeit bleibt**
7. Onboarding komplett nach Figma inkl. Konfiguration Automatik/Manuell (E3)
8. Monitoring Luftfeuchtigkeit/Bodenfeuchte, Tank-Zustand „fast leer“ (E1)
9. Regulation: Bewässerung (Läuft/Fertig) (E2)
10. Fehlerzustände: Topf offline (E1), Topf nicht gefunden (E3)
11. Einstellungen/Profil: **nicht gezeichnet** – nur nach Rücksprache (siehe Fragen)

**Prio 3 – Nice to have**
12. Intro/Splash mit ladender Healthbar (E3)
13. Verlauf/Diagramm über Tage (Teil der Healthbar-Seite, E1)
14. Mitteilungen-Liste und Push-Banner (E1)
15. Demo-Einstellungen `/demo` (E2)
16. WLAN-Einrichtung, Leere Zustände „Pflanze nicht gefunden“, Topf verwalten/Konto/Hilfe, „Aus der Planung“: nicht gezeichnet, **nicht umsetzen**

---

## 5. Pakete für die Frontend-Agenten

### 5.0 Gemeinsame Grundlage – **zuerst bauen**, dann E1/E2 parallel

Ownership: **E3 baut das Fundament** (kleinster Block, 1–2 Commits mit Präfix `app:`), merged/pusht es als Erstes. E1 und E2 beginnen mit Seiten, die nur diese Dateien importieren; bis das Fundament da ist, arbeiten sie gegen die unten festgelegten Pfade und Props.

Alle Pfade unter `app/src/`:

| Datei | Zweck | Besitzer |
|---|---|---|
| `colors.css` (erweitern) + `index.css` | Tokens: `--bg`, `--card`, `--primary`, `--secondary`, `--ink`, `--white`, `--mint`, `--muted`, Signalfarben (siehe Spec 1.1), Dark-Werte unter `[data-theme="dark"]`, Radius-/Schatten-Tokens; Google-Fonts-`@import` entfernen | E3 |
| `components/layout/AppShell.tsx` | Rahmen: fixierte Live-Aktivität oben, scrollender Inhalt (`pb-[99px]`), fixierte Tab-Leiste, optional `back`, optional `title`; Breite max. 402 px zentriert | E3 |
| `components/layout/TabBar.tsx` | Tab-Leiste nach Spec 2.1 (`NavLink`-Aktivzustand, Routen `/monitoring`, `/regulation`, `/onboarding`) – ersetzt `Navbar.tsx` | E3 |
| `components/layout/LiveIsland.tsx` | Live-Aktivität nach Spec 2.7; Props `state: 'stabil'|'warnung'|'kritisch'` aus `useDeviceState`; Tap/Auto-Rückfall 4 s | E3 |
| `components/ui/BackButton.tsx` | „‹ Zurück“ (`navigate(-1)` bzw. `to`) | E3 |
| `components/ui/Card.tsx` | Karte (`--card`, r 21, optional tippbar als `Link`) | E3 |
| `components/ui/Button.tsx` | Varianten `primary`, `secondary`, `water`, `skip` (Spec 2.5) | E3 |
| `components/ui/Toggle.tsx` | Schalter (Spec 2.5a) | E3 |
| `components/ui/Chip.tsx` | Chips („Empfohlen“, „Demo“, Status-Pille) | E3 |
| `components/ui/PageTitle.tsx` | Titel 48/55 px | E3 |
| `lib/deviceState.ts` / `hooks/useDeviceState.ts` | Polling `/api/state` alle 2 s, Offline-Erkennung, `lastSeen`; Typen aus `app/src/api/types.ts` (Aufgabe B). Falls noch nicht vorhanden: Stub mit Mock-Daten | B (E-Pakete nutzen nur) |
| `components/monitoring/RingGauge.tsx` | Healthbar-Ring (Spec 2.8; Props `value`, `size`, `tone`) | E1 |
| `components/monitoring/TubeGauge.tsx` | Säule (Temperatur, Luftfeuchte, Tank; Props `value`, `color`, `markers`) | E1 |
| `components/regulation/Regler.tsx` | Großer Regler, 5 Tippzonen + Ziehen (Pointer Events), Props `kind: 'light'|'humidity'|'temperature'`, `value`, `onChange`, `disabled` | E2 |
| `components/regulation/MiniRegler.tsx` | Kompakter Regler (nutzt gleiche Logik, Hook `useRegler`) | E2 |
| `components/regulation/ModeSwitch.tsx` | Automatik/Manuell-Umschalter (Spec 2.5b) | E2 |
| `router.tsx` (neu, ersetzt Routing in `App.tsx`) | zentrale Route-Tabelle, HashRouter (Aufgabe D) – jede Seite per `lazy` oder statisch; **E3 legt die Tabelle an, E1/E2 tragen ihre Zeilen ein** (Merge-Konflikt-arm: eine Zeile je Route, alphabetisch) | E3 |

Bestehende Platzhalter (`TestButton`, `TestImage`, `RoundedButton`, `Circle`, `NavbarSpacer`) nach Umsetzung löschen; `HalfCircleGrid` behalten (Muster), `Navbar.tsx` entfällt.

### 5.1 E1 – Monitoring

Verzeichnis `pages/monitoring/` (ersetzt `pages/home/`):

| Route | Datei | Figma-Node | Prio |
|---|---|---|---|
| `/monitoring` | `Monitoring.tsx` (+ Offline-Variante per Zustand) | `259:131`, `2019:716` | 1 / 2 |
| `/monitoring/healthbar` | `Healthbar.tsx` (stabil/kritisch per `health`, Laden-Animation) | `259:1439`, `259:1912`, `2006:776`, `2006:853` | 1 |
| `/monitoring/tank` | `Tank.tsx` (normal + Warnung per `tankPct`) | `259:1253`, `259:1344` | 1 / 2 |
| `/monitoring/light` | `LightCycle.tsx` | `259:945` | 1 |
| `/monitoring/temperature` | `Temperature.tsx` | `259:1499` | 1 |
| `/monitoring/humidity` | `Humidity.tsx` | `2017:608` | 2 |
| `/monitoring/notifications` | `Notifications.tsx` | `2019:631` | 3 |
| – (Overlay) | `components/monitoring/NotificationBanner.tsx` | `2019:826`–`2019:1044` | 3 |

Zusätzliche Komponenten (alle unter `components/monitoring/`): `RingGauge`, `TubeGauge`, `MetricCard` (Kachel-Hülle mit Link), `LightBars` (7 Tagessäulen), `DayCard` (Tageskarte), `FactorRow`, `TipCard`, `OfflineBanner`, `NotificationItem`.
Logik: `lib/health.ts` (Status-Schwellen: ≥ 70 stabil, 40–69 Hinweis (Design nur stabil/kritisch – Zwischenstufe mit Hellgrün/Koralle klären), < 40 kritisch), `lib/events.ts` (Mitteilungen aus Zustandswechseln, `localStorage`).
Abhängigkeiten: Fundament (5.0), `RingGauge`/`TubeGauge` zuerst (alle Seiten nutzen sie).

### 5.2 E2 – Regulation

Verzeichnis `pages/regulation/` (bestehende Dateien umbauen):

| Route | Datei | Figma-Node | Prio |
|---|---|---|---|
| `/regulation` | `Regulation.tsx` (Heute-Karte, drei Mini-Regler-Karten, Bewässerungs-Karte, Zahnrad) | `259:715` | 1 |
| `/regulation/rimlight` | `detail/RegulationDetail.tsx` (parametrisiert) | `259:325`, `259:434` | 1 |
| `/regulation/moisture` | gleiche Datei, Key `moisture` | `259:541`, `259:628` | 1 |
| `/regulation/temperature` | gleiche Datei, Key `temperature` | `259:238`, `259:807` | 1 |
| `/regulation/watering` | `Watering.tsx` (Ruhe/Läuft/Fertig-Zustände) | `2016:541`, `2016:610`, `2016:679` | 2 |
| `/demo` | `pages/demo/DemoSettings.tsx` | `2008:362` | 3 |

Keys bleiben `rimlight`, `moisture`, `temperature` (entsprechen `settings.*` in `/api/state`, der Kollisionsfall `/regulation/:key` wird durch feste Routen ersetzt).
Komponenten: `Regler`, `MiniRegler`, `ModeSwitch`, `LightSwitch` (Schalter „Licht ein“), `WaterButton` (Kreis Ø 190), `SettingRow` (Zeile mit Toggle).
Schreibpfad: `POST /api/settings` (Aufgabe B/F), optimistische Anzeige, Fehler → Offline-Banner. `Slider.tsx`/`settings.ts` ersetzen (Farben, Min/Max bleiben).
Abhängigkeiten: Fundament (5.0), `Regler` zuerst; `ModeSwitch` vor den Detailseiten.

### 5.3 E3 – Onboarding, Intro und Fundament

Verzeichnisse `pages/onboarding/` und `pages/intro/`:

| Route | Datei | Figma-Node | Prio |
|---|---|---|---|
| `/onboarding` | `Start.tsx` (aus `Welcome.tsx`) | `259:4` | 2 |
| `/onboarding/connect` | `Connect.tsx` (aus `Instructions.tsx`; Auto-Ablauf 0/3 → „1 von 3“) | `261:330`, `261:349`, `261:368`, `259:7` | 2 |
| `/onboarding/plant` | `PlantSearch.tsx` (aus `PlantConnection.tsx`) | `259:26`, `259:42` | 2 |
| `/onboarding/plant/confirm` | `PlantConfirm.tsx` | `259:59` | 2 |
| `/onboarding/water` | `Water.tsx` (aus `PlantWatering.tsx`, Auto-Schritte) | `261:387`, `261:401`, `261:415`, `259:69` | 2 |
| `/onboarding/config` | `Config.tsx` (Automatik/Manuell als Zustand, Lichtzeiten) | `2018:631`, `2018:655` | 2 |
| `/onboarding/done` | `Done.tsx` (aus `SetupComplete.tsx`, hellgrün, 1,5 s → `/intro`) | `259:66` | 2 |
| `/onboarding/not-found` | `NotFound.tsx` | `2018:685` | 2 |
| `/intro` | `pages/intro/Intro.tsx` (Ladekarte, Auto-Weiter → `/monitoring`) | `261:429`, `261:436` | 3 |
| `/` | Redirect: erster Start → `/onboarding`, sonst `/intro` (Flag `onboarded` in `localStorage`) | – | – |

Zusätzlich: Fundament-Komponenten (5.0), `OnboardingFrame` (Kopf mit Überspringen + Zähler), `StepList`, `ProgressBarButton` (Balken + „Weiter“), `OptionCard` (Radio), `TipRow`.
Anpassungen für den Lite (Text): Bluetooth → WLAN (siehe Abschnitt 3); Verbindung echt über `useDeviceState` prüfen; Fehler → `/onboarding/not-found`. Das Monstera-Foto nicht verwenden (Design zeigt Text).
Reihenfolge innerhalb E3: Fundament → Intro → Onboarding-Schritte → Konfiguration → Fehlerseite.

---

## 6. Offene Fragen an den Nutzer / Supervisor
1. Schrift: Inter für alles (lokal) oder Manrope behalten (laut `TASKS.md` Aufgabe D)? Das Design nutzt Helvetica Neue + Inter.
2. „Luftfeuchtigkeit“ und „Temperatur“ am Lite umbenennen („Bodenfeuchte“, „Gerätetemperatur · Demo“) oder Figma-Texte beibehalten mit Demo-Chip? Temperatur-Regler: reine Demo oder Farbtemperatur der Leuchtstäbe?
3. Uhrzeit: Darf die App beim Verbinden die Handy-Uhrzeit ans Gerät schicken (nötig für Lichtplan)?
4. Seite „Einstellungen/Profil“ (Prio 2) ist im Figma nicht gezeichnet: weglassen oder minimal nachbauen?
5. Zwischenstufe der Healthbar zwischen „Stabil“ (88 %) und „Kritisch“ (27 %) fehlt im Design – Schwellen und Farbe festlegen?
6. Tankgröße/Portion: Design „0,9 l“ und „150 ml“, Lite 400 ml / 60 ml – echte Werte zeigen (Empfehlung)?
7. Soll das Dark-Theme umgesetzt werden (im Prototyp vorhanden, nur über „Einstellungen (Demo)“ schaltbar)?

---

## 7. Stand Fundament (E0, 2026-12-15)

Umgesetzt nach 5.0 (Branch `agent/e0-foundation`), Details in `HANDOVER.md` Abschnitt „Frontend-Struktur“:
- **Schrift/Tokens:** Inter lokal (latin + latin-ext), Manrope entfernt; Farben in `colors.css` (Light aktiv, Dark unter `[data-theme="dark"]` vorbereitet, nicht aktiviert), Radien, Typo-Skala, Übergangszeiten in `index.css`.
- **Beschriftungen (Nutzerentscheidung):** `lib/labels.ts`: „Luftfeuchtigkeit“ -> **Bodenfeuchte**, „Temperatur“ -> **Gerätetemperatur** mit Chip **Demo**. Damit sind Offene Fragen 1, 2, 3 und 7 beantwortet (Inter; ehrliche Namen; Uhrzeit vom Handy erlaubt, Hook `sendTime()` bereit; Dark später). Offen bleiben 4–6.
- **Komponenten:** wie Tabelle 5.0 (zusätzlich `layout/Placeholder.tsx`, `lib/{cn,format,health,labels}.ts`, `Button`-Varianten `action` und `pill`, `Chip`-Töne `danger`/`stabil`/`hinweis`/`kritisch`).
- **Routing:** `router.tsx` mit allen Routen aus 5.1–5.3, jede Seite ein Platzhalter im `AppShell` mit Figma-Node-ID; `/` leitet vorerst auf `/monitoring` (E3 setzt die Erststart-Regel in `pages/RootRedirect.tsx`).
- **Healthbar-Stufen:** ≥ 70 stabil, 40–69 **Hinweis** (Entscheidung E0: Pille in mattem Koralle, Text `#7A3A22`), < 40 kritisch. Live-Aktivität: kritisch vor Warnung (Tank < 30 %) vor stabil.

**Abweichungen von Figma (bewusst):**
- Live-Aktivität „kritisch“: drittes Feld zeigt **Bodenfeuchte** statt „Trend −42 %“ (es gibt noch keinen Verlauf; E1 kann den Wert nachrüsten). „Temp.“ heißt **Gerätetemp.** (Lite). „Wasser 3 Tage“ ist eine Schätzung (120 ml/Tag, `lib/health.ts`), unter 1 Tag steht „< 1 Tag“.
- Kein Home-Indicator-Streifen und kein Muster beim Überscrollen; auf Geräten mit Safe-Area wird die Tab-Leiste um `env(safe-area-inset-bottom)` höher.
- Seitentitel in Inter statt Helvetica Neue: Laufweite je Größe von Hand angeglichen (Breite und Oberkante der Titel gegen die Figma-Screens bei 402 px gemessen, Abweichung ≤ 2 px); Strichstärke wirkt in Inter minimal kräftiger.
- Tab-Leiste: Maße (402 × 59, Icon-Scheibe 34 px bei y = 842) decken sich mit Figma; Beschriftung nur als `aria-label`.

