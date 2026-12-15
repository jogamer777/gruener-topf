# design-spec.md – Design-Wahrheit aus Figma

Quelle: Figma-Datei „App Grüner Topf (EDU Version)“, Seite „Prototyp Grüner Topf“ (Node `259:2`), gelesen am 2026-12-15 über den Figma-MCP (Datei-Key und Zugang siehe `HANDOVER.md`, Abschnitt „Figma“).
Alle Maße in **CSS-Pixeln bei 402 × 874 px** (iPhone-Frame). Das Hauptziel der App ist 390 px Breite: Layout mit Prozent/Flex bauen, Maße unten als Sollwerte bei 402 px lesen.
Referenzbilder aller Screens: `docs/figma-screens/<NodeId>_<name>.png`. Assets: `docs/figma-assets/`.
Abweichungen vom Design im Code immer begründen (siehe `AGENTS.md`). Der Abgleich mit der bestehenden App und die Umsetzungspakete stehen in `docs/design-gap.md`.

> Hinweis zur Datenlage: Das Design ist für ein Vollgerät mit Temperatur- und Luftfeuchtesensor gezeichnet. Der **Lite** hat das nicht. Welche Anzeige echt, abgeleitet oder nur Demo ist, steht in `docs/design-gap.md` (Abschnitt 3). Diese Spec beschreibt das **Design wie gezeichnet**.

---

## 1. Design-Tokens

### 1.1 Farben (Figma-Variablen, Collection „Farben“, Modi Light / Dark)

| Token (Vorschlag CSS) | Figma-Variable | Light | Dark | Verwendung |
|---|---|---|---|---|
| `--bg` | `Fläche/e7e0d0` bzw. `beige` | `#E7E0D0` | `#1C1D18` | Seitenhintergrund, Tab-Leiste, Listen-Einträge in Karten |
| `--card` | `Fläche/efece6` | `#EFECE6` | `#282923` | Karten, Detail-Seiten-Hintergrund („Karte …“ 402×874) |
| `--primary` (Dunkelgrün) | `dunkelgrün` / `Text/5c5e3a` | `#5C5E3A` | `#A0A66E` (Fläche) / `#BEC494` (Text) | Sekundärtext, Überspringen, Zurück, Karten-Untertitel |
| `--secondary` (Hellgrün) | `hellgrün` | `#949863` | `#949863` | Healthbar-Ring, Primär-Buttons, „Heute“-Karte, Schalter an, Tipp-Karte |
| `--ink` | `Text/000000` | `#000000` | `#ECE8DE` | Haupttext, aktiver Tab (Fläche) |
| `--white` | `Fläche/ffffff` | `#FFFFFF` | `#3A3B34` | Regler-Spur, Tank-Spur, Tageskarten |
| `--white-79` | `Fläche/ffffff@79` | `#FFFFFF` bei 79 % | `#3A3B34` bei 79 % | Ring-Spur der Healthbar |
| `--white-96` | `Fläche/ffffff@96` | `#FFFFFF` bei 96 % | `#3A3B34` bei 96 % | Mitteilungs-Banner |
| `--mint` | `Fläche/cdd6a0` | `#CDD6A0` | `#48502E` | „Empfohlen“-Chip, Idealbereich Luftfeuchte |
| `--muted` | `Text/78786e` | `#78786E` | `#A5A59B` | Zeitstempel, App-Name im Banner |
| `--grey-track` | `Fläche/d6d3cb` | `#D6D3CB` | `#484840` | Lichtzyklus „Keine Zeitangaben“ |
| `--ink-50` | `Text/000000@50` | `#000000` bei 50 % | `#ECE8DE` bei 50 % | Tank-Skala-Ziffern |
| Weitere Variablen | `Fläche/dce9fa` | `#DCE9FA` | `#243246` | (im Prototyp definiert, ungenutzt) |
| | `Fläche/e1e6c8` | `#E1E6C8` | `#3A4028` | (im Prototyp definiert, ungenutzt) |
| | `Text/060606`, `Fläche/060606`, `Text/141412` | `#060606`, `#141412` | `#ECE8DE` | Texte auf hellgrünen Buttons |

Dark Mode ist ein umschaltbarer Zustand im Prototyp (Einstellungen (Demo) → „Dark Mode“). Der Wechsel erfolgt über die Variablen oben; **feste** Farben (unten) bleiben in Dark unverändert.

#### Feste Signal- und Datenfarben (nicht an Variablen gebunden, in Light und Dark gleich)

| Zweck | Hex | Stelle |
|---|---|---|
| Temperatur-Füllung / -Regler | `#EA5858` | Thermometer, Temperatur-Regler |
| Temperatur-Zielband (halbtransparent) | `#F08167` bei 50 % | Temperatur-Seite (Obergrenze 35°) |
| Luftfeuchte-Füllung / -Regler | `#84B7FF` | Kachel, Regler, Monitoring-Seite |
| Tank-Füllung normal | `#9FBCEE` | Tank-Kachel / -Seite |
| Tank-Füllung kritisch / „fast leer“-Chip | `#E54747` | Tank-Warnung, Healthbar kritisch |
| Tank-Warnzahl „1 Tag“ | `#E62121` | Tank-Warnung |
| Button „Jetzt Wasser auffüllen“ | `#444444` | Tank-Warnung |
| Licht-Regler Füllung | `#FFC738` | Rimlight-Regler |
| Lichtzyklus Lichtphase | `#FADF71` (Legendenpunkt `#FFE88B`) | Lichtzyklus |
| Lichtzyklus Dunkelphase | `#676F97` | Lichtzyklus |
| Status-Pille „Stabil“ | `#A2A852` bei 52 % | Healthbar |
| Status-Pille „Kritisch“ | `#E54747` bei 44 % | Healthbar kritisch |
| Akzent/Warnung (Koralle) | `#F07356` | Badge, Live-Aktivität Warnung, Offline-Icon, Tipp-Karte kritisch, Tipp-Punkte |
| Live-Aktivität Insel | `#000000` | Live-Aktivität |
| Live-Aktivität Wert/Akzent grün | `#B0C470` | Live-Aktivität |
| Live-Aktivität Beschriftung | `#AAAAA0` | Live-Aktivität groß |
| Offline-Banner Fläche | `#2D2E26` | Offline |
| Offline-Banner Text | `#FFFFFF` / `#DCDCD2` | Offline |
| Banner-Icon-Kreise (22 %) | Licht `#F5C850`, Wasser `#84B7FF`, ok `#949863`, Warnung `#F07356` | Mitteilungen |
| Schriftfarbe auf Hellgrün/Koralle | `#FFFFFF` | Buttons, Tipp |

Die bestehende `app/src/colors.css` stimmt im Light-Modus bereits mit `--bg`/`--card`/`--primary`/`--secondary` überein (`quaternary`=`#E7E0D0`, `tertiary`=`#EFECE6`); Dark-Werte und Signalfarben fehlen.

### 1.2 Typografie

Der Prototyp nutzt **zwei** Familien:
- **Helvetica Neue Bold** – ältere Screens (Titel, Kartenüberschriften, „Weiter“, Onboarding-Schritte).
- **Inter** (Bold 700, Medium 500, Semi Bold 600) – neuere Screens (Mitteilungen, Einstellungen, Bewässerung, Konfiguration, Luftfeuchtigkeit, Healthbar-Details, große Regler-Zahl).

Helvetica Neue ist nicht frei bündelbar. **Empfehlung:** durchgängig **Inter** (lokal als woff2, Hotspot hat kein Internet) und Titel in Bold mit leicht negativer Laufweite; Entscheidung beim Supervisor (offene Frage). Die bestehende App nutzt Manrope (Google-Fonts-Import, nicht offlinefähig).

Zeilenhöhe überall „auto“ (normal), Laufweite 0 %, Ausnahmen: 55-px-Titel Zeilenhöhe 50 px, 88-px-Zahl Zeilenhöhe 57 px.

| Rolle | Familie / Gewicht | Größe | Farbe | Beispiele |
|---|---|---|---|---|
| Splash-Titel | Helvetica Bold | 68 | `--ink` | „GRÜNER\nTOPF“ |
| Seitentitel groß (Übersichten) | Helvetica Bold | 48 | `--ink` | „Status deiner Pflanze“, „Regulation“, Onboarding-Titel |
| Seitentitel Detail | Helvetica Bold | 55 | `--ink` | „Healthbar“, „Temperatur“, „Rimlight\nSteuerung“, „Füllstand Wassertank“, „Lichtzyklus“ |
| Seitentitel (Inter) | Inter Bold | 44 / 46 / 34 | `--ink` | Mitteilungen/Einstellungen/Luftfeuchtigkeit 44, Bewässerung 46, Konfiguration 34 |
| Schrittzähler | Helvetica Bold | 41 | `--primary`, `--secondary` oder `--bg` (je nach Schritt) | „1 von 3“ |
| Große Aktion | Helvetica Bold | 44 | `--ink` | „Weiter“, „Wartet...“ |
| Karten-Titel | Helvetica Bold (älter) / Inter Bold (neuer) | 28 | `--ink` | „Healthbar“, „aktuelle Temperatur“, „Luft-\nfeuchtigkeit“ |
| Karten-Titel klein | Helvetica Bold / Inter Bold | 20 | `--ink` | „Rimlight Steuerung“, „Bewässerung“ |
| Kennzahl groß | Inter Bold | 88 | `--ink` | Regler „60%“, „23°“ |
| Kennzahl Karte | Helvetica / Inter Bold | 33 – 36 | `--ink` | „88%“, „23°“, „52%“ |
| Kennzahl Detail | Helvetica Bold | 77 (Healthbar), 45 (Tank, Temperatur) | `--ink` / `#E62121` | „88%“, „3 Tage“ |
| Body fett | Inter Bold | 15 – 20 | `--primary` | „Wassertank ist voll“, Untertitel |
| Body | Inter Medium | 13 – 16 | `--primary` oder `--ink` | Beschreibungen |
| Live-Aktivität klein/groß | Inter Bold 14 / 18; Labels Inter Medium 12 | – | `#B0C470`, `#F07356`, `#FFFFFF`, `#AAAAA0` | siehe 2.7 |
| Chart-Beschriftung | Inter Medium/Semi Bold | 12 – 15 | `--ink` | Wochentage |

### 1.3 Radien

| Wert | Verwendung |
|---|---|
| 21 | Karten (Monitoring/Regulation), Info-Karten in Bewässerung/Einstellungen |
| 24 | Tageskarten Lichtzyklus, Ladekarte Intro, Banner (Mitteilung), Button „Einrichtung abschließen“ / „Erneut versuchen“ |
| 18 | Listen-Einträge (Mitteilungen), Onboarding-Hauptbalken |
| 16 | „Einrichtung überspringen“, Tipp-Zeilen |
| 20 | Kleine Buttons (Erneut verbinden, Tipp-Button, „Temperatur steuern“) |
| 22 / 28 | Status-Pille Healthbar (Karte 42 px hoch → 22; Detail 57 px hoch → 28) |
| voll (½ Höhe) | Regler-Spur, Tank-Spur, Thermometer, Schalter, Fortschrittsbalken (r 8 bei 16 px), Kreise |
| 40 | Große weiße Pille „Einrichtung beenden“ (77 px hoch), Live-Aktivität groß |
| 19,75 | Live-Aktivität kompakt (40 px hoch, voll rund) |
| 12 / 10 / 8 / 4 | Chip „Empfohlen“ 12, Banner-App-Icon 10, Suchtreffer 8–12, Lichtzyklus-Säulen 4 |
| 17 | Tab-Icon-Fläche (34-px-Kreis) |

### 1.4 Abstände und Layout-Raster

- Frame 402 × 874. Seitenrand der Karten **17 px**, Kartenbreite **367 px** (402 − 2×17 ≈ 368).
- Titel: x = 27 (Übersichten), y = 80 (Monitoring/Regulation Titel 48 px), Detail-Titel y ≈ 92–101.
- Kartenabstand vertikal: **16 px** (Monitoring), **13 px** (Regulation-Karten, Inhalt-Container), **12 px** (Bewässerung, Details), **8–10 px** (Listen).
- Kartenhöhe: **167 px** (Monitoring), **166/172 px** (Regulation-Regler), 150 px (Bewässerung-Karte), Heute-Karte 103 px.
- Karten-Innenabstand: 20 px links/rechts, 16–18 px oben/unten (Auto-Layout-Karten); Detail-Screens Text bei x = 26–37.
- Seitenkopf: Live-Aktivität (11, 11) 380 × 40; Zurück-Button (17, 52) 92 × 37; Titel darunter; Mitteilungs-Glocke (342, 84) 44 × 44; Zahnrad (340, 82) 44 × 44.
- Tab-Leiste: unten, y = 815, 402 × 59, Padding oben 10 / unten 8. Inhalt scrollt unter der Leiste; unten **99 px** Leerraum („Abstand unten (Scrollbereich)“).
- Scrollen: Seiten sind länger als 874 (z. B. Monitoring Übersicht 1113 + 99). Die Live-Aktivität und die Tab-Leiste sind **fixiert**.
- Safe Area: oben 50 px reserviert für Live-Aktivität (Dynamic-Island-Stil).

### 1.5 Schatten und Effekte

| Element | Effekt |
|---|---|
| Mitteilungs-Banner | Drop Shadow `0 8 24 0 rgba(0,0,0,0.18)` |
| Karten, Tab-Leiste, Regler | kein Schatten (flach) |
| Hintergrund „Muster beim Scrollen“ | Bauhaus-Bild, Mischmodus **Darken**, darüber Abdeckung `--bg` (Variable „Abdeckung beige“: an = transparent, aus = `--bg`). Nur Einstellung „Muster beim Überscrollen zeigen“, Standard **aus**. |

### 1.6 Icons

Alle Icons sind 24-px-Linien-Icons (Strichstärke 1,8, runde Enden), entsprechen **Lucide**:

| Figma | Lucide | Datei |
|---|---|---|
| Keimling (Tab Onboarding) | `Sprout` | `figma-assets/icon-tab-keimling.svg` |
| Diagramm (Tab Monitoring) | `ChartLine` | `icon-tab-diagramm.svg` |
| Regler (Tab Regulation) | `SlidersVertical` | `icon-tab-regler.svg` |
| Mitteilungen-Glocke | `Bell` (28 px, Stroke 2) + 10-px-Badge `#F07356` | `icon-mitteilungen.svg` |
| Einstellungen | `Settings` (28 px, Stroke 2,3) | `icon-einstellungen.svg` |
| Bluetooth aus | `BluetoothOff` (72 px, `#F07356`) – am Lite eher `WifiOff` | `icon-bluetooth-aus.svg` |
| Live-Aktivität Pflanze/Tropfen/Warnung | eigene Pflanze (4 Pfade), `Droplet`, `TriangleAlert` | `icon-live-*.svg` |
| Rimlight-Regler | `SunDim` links, `Sun` rechts | – |
| Regler Luftfeuchte/Temperatur | Text „-“ und „+“ (Helvetica Bold 36) | – |
| Wasser-/Sprühnebel-/Pflanzen-/Gießen-Icons | Lucide (`Droplet`, `Droplets`, `Sprout`, `Sun`, `Check`) | – |

Stroke-Breite im Code mit `strokeWidth={1.8}` setzen, damit es dem Design entspricht (Lucide-Standard ist 2).

---

## 2. Komponenten

### 2.1 Tab-Leiste (Component Set `259:2164`, Variante `Aktiv=Monitoring | Regulation | Onboarding`)
- 402 × 59, Hintergrund `--bg`, Auto-Layout vertikal, Padding 10 / 0 / 8, nur Icons (**keine Beschriftung**).
- Drei Tabs à 128 px Breite, Abstand 6 px, von links: **Monitoring** (ChartLine), **Regulation** (SlidersVertical), **Onboarding** (Sprout). Icon-Fläche 34 × 34, Radius 17, Icon 24 px.
- Aktiv: Fläche `#000000` (Dark: `#ECE8DE`), Icon-Stroke `#E7E0D0`. Inaktiv: transparente Fläche, Icon-Stroke `#000000`.
- Navigation (Dissolve 0,22 s): Monitoring → `259:131`, Regulation → `259:715`, Onboarding → `259:4` (Startseite).
- Beschreibung im Figma: „Untere Navigation: Monitoring, Regulation, Onboarding. Variante „Aktiv“ je nach Bereich.“
- Sichtbar auf allen Screens außer Intro, Splash, Onboarding.

### 2.2 Karten (Kacheln)
- Hintergrund `--card`, Radius 21, 367 × 167. Ganze Fläche ist tippbar (Smart Animate 0,5 s zur Detailseite).
- Monitoring-Kacheln: **Healthbar** (Ring 131 px links, Titel rechts, Pille „Stabil“), **Temperatur** (Thermometer-Säule 35 × 147 links, Titel rechts oben rechtsbündig, Wert „23°“ neben Füllstand, Hinweis unten), **Luftfeuchtigkeit** (gleich wie Temperatur, Säule `#84B7FF`), **Füllstand Wassertank** (Titel links, Säule 36 × 149 rechts, Wellenstriche links der Säule, Hinweis unten links), **Lichtzyklus** (7 Tagessäulen 30 × 133, Titel „Licht\nzyklus“ unten rechts).
- Regulation-Karten: Titel + Wert (rechtsbündig) + Mini-Regler + Untertitel (siehe 2.4).
- Detail-Karten: ganzseitig 402 × 874 in `--card` hinter dem Inhalt („Karte Healthbar“ usw.).

### 2.3 Regler / Slider (Component Sets `260:382`, `260:538`, `260:656`)
Große Variante, 402 × 280 (Licht), 271 (Luftfeuchte), 266 (Temperatur), Zustände `Wert=20% | 40% | 60% | 80% | 100%` (Temperatur 10–35°).
- Zahl: Inter Bold **88 px** zentriert oben („60%“, „23°“), darunter Beschriftung Helvetica Bold 26 `--primary` („Helligkeit“, „Luftfeuchtigkeit“, „Temperatur“).
- **Spur** 312 × 63 (Radius voll), Füllung gleicher Höhe, Breite = Wert. Spur `--white`, Füllung je Regler: Licht `#FFC738`, Luft `#84B7FF`, Temperatur `#EA5858`.
- Links/rechts: Licht: Sonne klein (`SunDim`) und Sonne groß (`Sun`); Luft/Temperatur: „-“ und „+“ (36 px).
- **Interaktion:** Antippen in 5 unsichtbaren Zonen (je ~62 × 103 px, „Tippen Stufe 1–5“) setzt Stufen 20 / 40 / 60 / 80 / 100 % (Temperatur: Stufen über 10–35°); Ziehen (ON_DRAG, Smart Animate 0,25 s ease-out) setzt stufenlos; „-“/„+“ ändern um eine Stufe.
- Im Modus **Automatik** ist der Regler sichtbar, aber nicht bedienbar (Hinweistext „Die … wird automatisch angepasst“).

### 2.4 Mini-Regler (Component Sets `2010:528`, `2010:647`, `2010:747`; Instanzen auf Regulation Übersicht)
- 367 × 135 innerhalb der Regulation-Karte. Wert rechts oben (Inter Bold 26 rechtsbündig: „60 %“, „52 %“, „23°“).
- Spur 254 × 43 (Radius voll), Füllung wie Groß-Regler. Icons: Licht = Sonne-klein/-groß (Strahlen-Icon, 22 × 19 links, 23 × 31 rechts); Luft/Temperatur = „-“ und „+“.
- Gleiche Interaktion (5 Tipp-Zonen à 51 × 67, Ziehen). Wert-Variable im Prototyp: `Regler Licht` = „60%“, `Regler Luft` = „52%“, `Regler Temp` = „23°“.

### 2.5 Buttons
| Typ | Maße / Stil | Beispiele |
|---|---|---|
| Primär | 349 × 62, Radius 24, Füllung `--secondary`, Text Inter Bold 20 `#FFFFFF` zentriert | „Einrichtung abschließen“, „Erneut versuchen“, „Temperatur steuern“ (65 hoch, Radius 20, Text 22), „Luftfeuchtigkeit steuern“ |
| Sekundär (auf Karte) | Höhe 38, Radius 20, Füllung `--card`, Text Inter Bold 15 `--ink`, Padding 18/10 | „Luftfeuchtigkeit anpassen“, „Wasser auffüllen“, „Erneut verbinden“ |
| Wasser | 157 × 39, Radius 22, Füllung `#84B7FF`, Icon 18 + Text Inter Bold 16 weiß | „Jetzt gießen“ (Regulation-Karte) |
| Gefahr/Aktion | 345 × 36, Radius 10, `#444444`, Text weiß 21 | „Jetzt Wasser auffüllen“ |
| Große weiße Pille | 298 × 77, Radius 40, Füllung weiß, Strich 1 px schwarz, Text 25 | „Einrichtung beenden“ (Wasser-Schritt 3) |
| Überspringen | 207 × 36, Radius 16, Füllung `--card`, Strich 1,5 px `--primary`, Text Inter Bold 14 `--primary`, Padding 14/8 | „Einrichtung überspringen“ (links oben, bei x = 20, y = 62) |
| Zurück | 92 × 37, Text „‹ Zurück“ Inter Bold 17 `--primary`, Padding 10/8/12/8 | oben links (17, 52); Ziel `BACK` (Bewässerung: `259:715`) |
| Onboarding-Hauptaktion | Hellgrüner Balken (252 × 50, Radius 18, von links in den Rand laufend) + Text „Weiter“ 44 px rechts daneben | Onboarding 1–2.3; Balken `--secondary`, im deaktivierten Zustand 35 % Deckkraft |

### 2.5a Schalter (Toggle)
54 × 34, Radius voll, Füllung `--secondary` (an), Griff weiß 26 × 26 rund, Innenabstand 4. Im Prototyp als Aus/An-Paar mit Variable (Dark Mode, Muster, Überspringen-Buttons, Sprühnebel, Automatisch gießen, „Licht ein“).

### 2.5b Modus-Umschalter Automatik / Manuell
Spur 349 × 75 (Radius 20, Füllung `--bg`), darin Auswahl-Pille 174 × 65 (Radius 17, `--secondary`) links (Automatik) oder rechts (Manuell). Beschriftung Helvetica Bold 22; aktiver Text weiß, inaktiver `--ink`. Tippen auf die andere Hälfte wechselt (Smart Animate 0,3 s). Lage y = 232.

### 2.6 Mitteilungs-Banner (Push, Instanz „Mitteilung“ `2019:1013`)
- 380 × 82, Radius 24, Fläche `--white-96`, Schatten (1.5), oben bei y = 58, Abstand zur Seite 11.
- Links App-Icon 40 × 40 (Radius 10, `--secondary`, weißes Pflanzen-Icon 24); rechts oben „jetzt“ (Inter Medium 12 `--muted`), darüber „GRÜNER TOPF“ (Inter Bold 11 `--muted`).
- Titel Inter Bold 15 `--ink`, Text Inter Medium 14 `--primary`.
- Inhalt (wörtlich): **„Wassertank fast leer“ / „Noch ca. 1 Tag Wasser. Jetzt auffüllen?“**
- Tippen → `259:1344` (Dissolve 0,22 s). Animation siehe 3.3.

### 2.7 Live-Aktivität („Dynamic Island“, Component Set `2013:489`)

> **Bewusste Abweichung (2026-12-15): in der App entfernt.** Im Browser und als Home-Bildschirm-Web-App lässt sich die Insel nicht zuverlässig auf die echte Dynamic Island legen (Safari-Leisten, Statusleiste). Der Kopfbereich rückt um ihren Platz (y 0–51) nach oben: Titel ab y 32, Zurück-Button ab y 12 (plus `env(safe-area-inset-top)`). Der Hinweis „Demo-Modus aktiv“ sitzt jetzt allein oben mittig (`components/layout/DemoBadge.tsx`). Die Spezifikation unten bleibt als Referenz.
Immer oben fixiert (11, 11). Tippen wechselt Kompakt ↔ Groß (Smart Animate 0,35 s); **Groß** klappt nach **4 s** automatisch zurück.

| Zustand | Kompakt (380 × 40, Insel 240 × 40, Radius 19,75) | Groß (380 × 132, Radius 40) |
|---|---|---|
| Stabil | Pflanzen-Icon `#B0C470`, rechts „88 %“ Inter Bold 14 `#B0C470` | „88 %“ (18), „Monstera“ (Inter Bold 17 weiß), „Stabil“ (Inter Medium 13 `#B0C470`), drei Kennzahlen: „Health 88 %“, „Wasser 3 Tage“, „Temp. 23°“ (Label Inter Medium 12 `#AAAAA0`, Wert Inter Bold 15 weiß) |
| Warnung | Tropfen-Icon `#F07356`, „1 Tag“ (`#F07356`) | „1 Tag“, „Wassertank fast leer“, „Auffüllen“ (`#F07356`), „Wasser 0,3 l“, „Reicht 1 Tag“, „Health 71 %“ |
| Kritisch | Warn-Icon `#F07356`, „27 %“ | „27 %“, „Pflanze kritisch“, „Handeln“, „Health 27 %“, „Wasser leer“, „Trend −42 %“ |

Auswahl des Zustands: Stabil = alles ok; Warnung = Tank fast leer; Kritisch = Healthbar kritisch (Kompakt-Variante im Screen passt zur Seite: Healthbar kritisch zeigt „27 %“).

### 2.8 Healthbar-Ring
- Kreisring (Figma: Ellipse mit Arc, Innenradius-Verhältnis 0,8235 → Strichstärke ≈ 17,6 % des Durchmessers: Karte Ø 131 → 11,6 px; Detail Ø 339 → 30 px).
- Spur `--white-79`; Bogen `--secondary` (stabil) oder `#E54747` (kritisch), **Start oben (12 Uhr), im Uhrzeigersinn**, Winkel = Wert × 360°. Innen Fläche `--card` mit Zahl.
- Zahl: Karte Helvetica Bold 36 („88%“), Detail 77. Unter der Zahl (Detail) „+3% seit letzter Woche“ Helvetica Bold 18 `--primary`.
- Status-Pille darunter: „Stabil“ (Pille `#A2A852` bei 52 %, 176 × 57, Text 33) oder „Kritisch“ (`#E54747` bei 44 %). Karten-Pille 129 × 42, Text 20.
- Hinweis: Der Bogen der Frames „kritisch“ entspricht ≈ 23 % (Winkel 1,47 rad), die Zahl lautet 27 %. Verbindlich ist die Zahl; der Bogen = Wert × 360°.

### 2.9 Weitere Muster
- **Säulen-Anzeige (Thermometer/Tank):** Spur weiß, Füllung von unten, Radius voll, Breite 35–36 (Karte) bzw. 105 (Detail 105 × 434). Tank: Wellenstriche (3 × 17 px, `#9FBCEE`, Strich 2) und Markierungsstrich neben der Säule; Detail mit Skala „4 / 3 / 2 / 1“ (Helvetica Bold 20, 50 %).
- **Faktor-Zeile** (Healthbar Details): Label Inter Medium 15 links, Balken (Hellgrün, abgerundet) Mitte, Wert Inter Bold 15 rechts („95 %“). Ganze Zeile tippbar.
- **Tipp-Karte:** 367 × 160, Radius 21, Titel Inter Bold 18 weiß, Text Inter Medium 15 weiß, Button Sekundär. Normal `--secondary`, kritisch `#F07356`.
- **Tageskarte (Lichtzyklus):** 342 × 108, Radius 24, weiß; links Tag (Helvetica Medium 18) + „8:00 - 20:00\nLichtphase“ (16), Mitte zwei Farbbalken 42 × 56 (Licht gelb, Dunkel violett, Radius 9, Höhen proportional zur Dauer), rechts „20:00 - 0:00\n00:00 - 8:00\nDunkelphase“.
- **Offline-Banner:** 367 × 144, Radius 21, `#2D2E26`, Padding 20/18, Icon (Koralle) + „Topf offline“ Inter Bold 18 weiß, Text Inter Medium 15 `#DCDCD2`, Button Sekundär „Erneut verbinden“.
- **Radio-Option** (Konfiguration): 349 × 112, Radius 21; aktiv: weiß, Strich 2,5 `--secondary`, Punkt 12 `--secondary` im Ring 24; inaktiv `--bg`. Chip „Empfohlen“ (84 × 23, Radius 12, `--mint`, Text Inter Bold 12 `--primary`).

---

## 3. Animationen und Zustände

### 3.1 Übergänge (Prototyp-Werte)
| Auslöser | Übergang |
|---|---|
| Tab-Wechsel, Zurück, Faktor-/Kachel-Links in Listen, Mitteilungen | Dissolve 0,22 s ease-out |
| Kachel (Monitoring/Regulation) → Detailseite | Smart Animate 0,5 s ease-in-out |
| Onboarding „Weiter“ | Smart Animate 0,45 s ease-in-out |
| Suchtreffer „Monstera“ | Smart Animate 0,25 s |
| Modus Automatik ↔ Manuell | Smart Animate 0,3 s |
| Startseite → Verbinden | Dissolve 0,22 s |
| Intro / Einrichtung fertig → Intro | Dissolve 0,4 / 0,5 s |
| Regler ziehen | Smart Animate 0,25 s ease-out |
| Live-Aktivität auf/zu | Smart Animate 0,35 s ease-in-out, Auto-Rückfall nach 4 s |

Empfehlung: ein einheitliches CSS-Transition-Set (`--ease: cubic-bezier(0.42, 0, 0.58, 1)`, Dauer 220 / 300 / 450 / 500 ms), Reduced-Motion respektieren.

### 3.2 Laden und Intro
- **Intro · Laden (`261:429`)** → nach 0,3 s → **Intro · Geladen (`261:436`)** (Smart Animate 1,2 s) → nach 0,8 s → Monitoring Übersicht (Dissolve 0,5 s).
- Ladekarte (30, 730) 342 × 96, Radius 24, `--card`; Text Inter Bold 17 `--primary`; Spur 300 × 16 weiß Radius 8; Balken `--secondary`: **18 px → 264 px** (= 88 %, Wert der Healthbar; Balkenfarbe Idee: entsprechend dem Pflanzenstand, laut Designer-Notiz „der Balken lädt von links nach rechts in der entsprechenden Farbe basierend auf dem Stand der Pflanze“).
- Text: „Pflanze wird geladen …“ → „Pflanze ist gesund · 88 %“.
- **Healthbar · Laden (`2006:776`, kritisch `2006:853`)**: Frame, in dem Pille und Details-Block Deckkraft 0 haben und 60 px tiefer liegen; nach 0,05 s Smart Animate 1,1 s zur fertigen Healthbar-Seite (Ring füllt sich, danach blenden „Stabil/Kritisch“-Pille und Details ein, Details schieben 60 px hoch).

### 3.3 Mitteilung (Banner)
`2019:826` (kommt) → nach 0,5 s → `2019:935` (Mitteilung) Smart Animate 0,55 s: Banner gleitet von y = −110 auf y = 58, gleichzeitig wechselt die Live-Aktivität auf **Warnung** („1 Tag“) → nach 5 s → `2019:1044` (geht) Smart Animate 0,35 s: Banner gleitet nach oben aus dem Bild, Live-Aktivität zurück auf Stabil. Tippen auf das Banner → Tank-Warnung `259:1344`.

### 3.4 Offline (`2019:716`)
Banner „Topf offline“ ersetzt die oberste Position, alle Kacheln bleiben sichtbar mit **40 % Deckkraft** (letzte bekannte Werte). „Erneut verbinden“ → zurück zu Monitoring (Smart Animate 0,6 s). Der Text lautet: „Letzte Daten vor 2 Std. Prüfe WLAN und Strom am Topf.“

### 3.5 Warnung und kritisch
- **Tank fast leer (`259:1344`):** Zahl „1 Tag“ in `#E62121`; Säulen-Füllung `#E54747` (60 von 434 px, also ≈ 14 %); roter Hinweis-Chip oben „Wasserstank fast leer“ (sic, im Design mit Tippfehler „Wasserstank“); „0,3 l“ weiß in der Säule; Button „Jetzt Wasser auffüllen“ (→ Tank normal, `259:1253`, Smart Animate 0,8 s).
- **Healthbar kritisch (`259:1912`):** Ring `#E54747`, „27%“, „-42% seit letzter Woche“, Pille „Kritisch“; Faktoren Wasser 5 %, Licht 35 %, Temperatur 45 %, Luftfeuchtigkeit 25 %; Verlauf-Trendtext „−42 % seit letzter Woche“ in `#F07356`; Tipp-Karte Koralle „Sofort handeln“ / „Der Wassertank ist fast leer und die Erde trocknet aus.“ / Button „Wasser auffüllen“ (→ `259:1344`).
- **Bewässerung läuft/fertig:** Kreis-Button pulsiert (Smart Animate 2,4 s) in „Läuft“; nach 0,2 s → „Fertig“ (0,45 s); nach 3 s zurück zur Ausgangsseite (0,8 s).

### 3.6 Dark Mode
Alle Variablen aus 1.1 haben Dark-Werte. Umschaltung in „Einstellungen (Demo)“ oder per System-Einstellung (`prefers-color-scheme`); Empfehlung: Variable `data-theme` auf `<html>`.

---

## 4. Screens

Legende Daten: `moisturePct`, `tankMl`/`tankPct`, `tempC`, `health`, `pumpOn`, `settings.rimlight`, `settings.moisture`, `settings.temperature` (Felder aus `/api/state`, genaue Typen siehe `docs/api.md`). „App“ = nur lokal in der App.
Alle Screens haben, wenn nicht anders vermerkt, **Live-Aktivität (oben) und Tab-Leiste (unten)**.

### 4.1 Onboarding (Section `259:3`)

Prototyp-Ablauf (Flow „1 · Einrichtung (erster Start)“, Start `259:4`):
`259:4` → (Tap) Verbinden 0/3 `261:330` → 0,5 s → 1/3 `261:349` → 0,5 s → 2/3 `261:368` → 0,5 s → `259:7` → Weiter → `259:26` → Tap „Monstera“ → `259:42` → 1 s → `259:59` → Weiter → Wasser 1/3 `261:387` → je 1 s → 2/3 `261:401` → 3/3 `261:415` → `259:69` → „Einrichtung beenden“ → Konfiguration `2018:631` (⇄ `2018:655`) → „Einrichtung abschließen“ → `259:66` → 1,5 s → Intro `261:429` → Monitoring.
Auf jedem Onboarding-Screen mit Überspringen-Button (nicht `259:66`, `2018:685`-Variante hat ihn auch): Tippen → Intro Laden `261:429` (Dissolve 0,4 s). Die Tab-Leiste ist im Onboarding **nicht** sichtbar. Die Sichtbarkeit der Überspringen-Buttons ist im Prototyp per Variable „Überspringen-Buttons“ abschaltbar.

| Node | Name | Inhalt (wörtlich) und Layout |
|---|---|---|
| `259:4` | Startseite | Titel „GRÜNER\nTOPF“ (Helvetica Bold 68, links oben x 29, y 87). Darunter ab y ≈ 260 füllendes **Bauhaus-Halbkreis-Muster** (Dunkelgrün `#5C5E3A` auf `--card`, Bild 836 × 1182, über den Rand hinaus). Unten mittig Button „Einrichtung überspringen“ (98, 798). Tippen irgendwo → Verbinden 0/3. Daten: keine. |
| `261:330` / `261:349` / `261:368` / `259:7` | Onboarding 1 von 3 · Verbinden 0/3, 1/3, 2/3 und „1 von 3“ | Oben links Überspringen (20, 62), oben rechts Zähler „1 von 3“ (41 px, `#E7E0D0` auf Dunkelgrün). Dunkelgrüner Kopfbereich (Rechteck −34,−15, 534 × 330, Radius 18) mit beigem Kreis; Titel „Verbinde deinen Topf“ (48 px, schwarz auf Kreis). Drei Zeilen mit Trennlinien (333 px, 1 px schwarz): **„Topf einschalten“**, **„Bluetooth aktivieren“**, **„In der Nähe bleiben“** (Helvetica Bold 20 `--primary`) mit je einem Hellgrün-Kreis 29 px links (Haken-Status: leer = 20 % Deckkraft, erledigt = 100 %). Fortschritt 0/3 → alle drei Kreise 20 %; 1/3 → erster voll; 2/3 → erster und zweiter voll; fertig (`259:7`) → alle voll. Unten Hellgrün-Balken (35 % Deckkraft solange nicht fertig, dann 100 %) + Text „Weiter“ (44 px). Ein dekorativer beiger Kreis (337 px) unten rechts. Daten: Verbindungsstatus (Polling von `/api/state` gelingt = verbunden). **Am Lite statt Bluetooth: „Mit dem WLAN „Gruener-Topf“ verbinden“** (siehe Gap-Doku). Navigation: Weiter → `259:26`. |
| `259:26` | 2.1 von 3 · Finde die Pflanze | Zähler „2 von 3“ (`--primary`), Titel „Finde die Pflanze“ (48 px), Suchfeld (30, 218) 325 × 24 mit Platzhalter „Pflanzennamen suchen...“ (Helvetica Bold 20 `--primary`), darüber Eingabe-Rechteck weiß (329 × 41, Radius 12), darunter Trefferliste auf `--card` (329 × 130, Radius 10): „Monstera“, „Bonsai“, „Aloe Vera“ (Helvetica Bold 20). Unten Balken „Wartet...“ (44 px) mit Sanduhr-Symbol (zwei Kreise Ø 32, Strich 2,5). Dekor: Hellgrün-Kreise (100 px unten links, 180 px rechts). Tippen auf Eingabe oder „Monstera“ → `259:42`. Daten: keine echten (Pflanzenliste ist Demo). |
| `259:42` | 2.2 von 3 | wie 2.1, aber „Monstera“ ausgewählt: Hellgrüne Zeile (329 × 37, Radius 8, `--secondary`) hinter „Monstera“ (Text weiß); nach 1 s automatisch → `259:59`. |
| `259:59` | 2.3 von 3 · Deine Pflanze | Titel „Deine Pflanze“ (48 px, x 46, y 203), weißer Kreis Ø 298 (52, 295) mit Text „Monstera“ (Helvetica Bold 40, zentriert; im Design **kein Foto**, nur Text), unten Hellgrün-Balken + „Weiter“ → `261:387`. Die bestehende App zeigt hier ein Monstera-Foto – im Design steht nur der Name. |
| `261:387` / `261:401` / `261:415` / `259:69` | 3 von 3 · Zeit für Wasser! (Schritt 1, 2, 3 und fertig) | Zähler „3 von 3“ (`--secondary`), Titel „Zeit für Wasser!“ (48 px), Untertitel „So funktioniert es “ (Helvetica Bold 20 `--primary`). Auf `--bg` ein Block (1, 210) 402 × 664, Dunkelgrün-Kopf (−23, 709, 534 × 330, Radius 18) unten. Drei Schritte in der Mitte (Helvetica Bold 25 zentriert): **„Wassertank öffnen“**, **„Wasser auffüllen“**, **„Wassertank zumachen“** mit je einem Pfeil (↓, Strich 2) dazwischen; der aktuelle Schritt liegt auf einer weißen Pille („Markierung“, 298 × 57/54/71, Radius voll). Schritt 1: Markierung um den ersten, 2: zweiten, 3: dritten Schritt (je 1 s). Fertig (`259:69`): große weiße Pille (53, 598) 298 × 77 mit Text „Einrichtung beenden“ (25 px), Rand 1 px schwarz → `2018:631`. Daten: Hinweis „Tank wieder voll“ (am Lite: Taster 2 s halten ⇒ API „Tank aufgefüllt“). |
| `2018:631` | Konfiguration (Automatik) | Oben links Überspringen, oben rechts „Letzter Schritt“ (Inter Bold 16 `--secondary`), Titel „Wie soll dein Topf arbeiten?“ (Inter Bold 34, 350 × 82). **Option Automatik** (26, 228) 349 × 112, weiß, Strich 2,5 `--secondary`, Radio an; Titel „Automatik“ (Inter Bold 20) + Chip „Empfohlen“; Text „Der Topf regelt Licht, Wasser und Klima selbst.“ (Inter Medium 15 `--primary`). **Option Manuell** (26, 354), `--bg`, Radio aus: „Manuell“ / „Du stellst alles selbst ein. Hinweise bekommst du trotzdem.“ **Karte Lichtzeiten** (26, 486) 349 × 96: „Lichtzeiten“ (Inter Bold 18), „08:00 – 20:00“ (Inter Bold 26), rechts „passend für\nMonstera“ (Inter Medium 13 `--primary`). Hinweis „Du kannst das später jederzeit in Regulation ändern.“ (Inter Medium 14). Button „Einrichtung abschließen“ (26, 770) → `259:66`. Tippen auf „Manuell“ → `2018:655`. Daten: schreibt `settings.*` (Auto/Manuell je Regler) und Lichtzeiten (Gerät oder App). |
| `2018:655` | Konfiguration (Manuell) | wie oben, aber Option Manuell ausgewählt (weiß, Strich 2,5, Punkt), Automatik inaktiv; Tippen auf Automatik → `2018:631`. |
| `259:66` | Onboarding abgeschlossen | Bauhaus-Muster in **Hellgrün** `#949863` (`bauhaus-hellgruen.png`, Bild 820 × 1159 an (−132, −303)), unten Titel „Dein Topf\nist bereit“ (Helvetica Bold 68, 32, 559). Nach 1,5 s → Intro Laden `261:429` (Dissolve 0,5 s). Kein Button, keine Tab-Leiste. |
| `2018:685` | Topf nicht gefunden | Überspringen, hellbeiger Kreis (116, 140, Ø 170) mit Icon Bluetooth aus (72 px, `#F07356`), Titel „Topf nicht gefunden“ (Inter Bold 34), Text „Wir konnten deinen Topf nicht verbinden. Prüfe kurz:“ (Inter Medium 16 `--primary`), drei Tipp-Zeilen (349 × 52, `--bg`, Radius 16, Koralle-Punkt 10 px): **„Ist der Topf eingeschaltet?“**, **„Ist Bluetooth am Handy an?“**, **„Bist du näher als 2 m am Topf?“** (Inter Medium 16); Button „Erneut versuchen“ (26, 700) → Verbinden 0/3 `261:330`; Link „Hilfe anzeigen“ (Inter Bold 16 `--primary`, mittig y 782, keine Zielseite im Prototyp). Erreichbar nur über Einstellungen (Demo). Am Lite: „Bist du mit dem WLAN „Gruener-Topf“ verbunden?“. Daten: Fehler beim Abruf von `/api/state`. |

### 4.2 Start · Monitoring Übersicht (Section `259:82`)

| Node | Name | Inhalt und Verhalten |
|---|---|---|
| `261:429` / `261:436` | Intro · Laden / Geladen | Titel „GRÜNER\nTOPF“ (68 px), Bauhaus-Muster (dunkel, wie Startseite), unten Ladekarte (siehe 3.2). Keine Tab-Leiste, keine Live-Aktivität. Auto-Weiter. Daten: `health` (Balkenlänge und Text), Verbindungsaufbau. |
| `259:131` | Monitoring Übersicht | Live-Aktivität; Titel „Status deiner Pflanze“ (Helvetica Bold 48, 2 Zeilen, x 27, y 80); Glocke (342, 84) mit Badge → `2019:631`. Fünf Kacheln (x 17, ab y 214, Abstand 16, je 367 × 167): **1. Healthbar** – Ring „88%“, Titel „Healthbar“ (28 px, x 211, y 34), Pille „Stabil“ → `2006:776` (`259:1439`); **2. Temperatur** – Titel „aktuelle Temperatur“ (28 px rechtsbündig), „23°“ (33), roter Füllstand 35 × 62 von 147, Text „Temperatur ist optimal“ (Inter Bold 20 `--primary`) → `259:1499`; **3. Luftfeuchtigkeit** – „Luft-\nfeuchtigkeit“, „52%“, blaue Säule, „Im Idealbereich“ (Inter Bold 17) → `2017:608`; **4. Füllstand Wassertank** – „Füllstand \nWassertank“, Säule 36 × 149 (139 gefüllt, `#9FBCEE`), „Wassertank ist voll“ → `259:1253`; **5. Lichtzyklus** – sieben Säulen 29–31 × 133 (Licht gelb `#FADF71` unten, Dunkel violett `#676F97` oben mit Höhen 78/92/71/65/87/96/78), Titel „Licht\nzyklus“ (28 px, unten rechts) → `259:945`. Tab: Monitoring aktiv. Seite scrollt (Länge 1113 + 99). Daten: `health`, `tempC`, `moisturePct`, `tankMl`/`tankPct`, Lichtplan (`settings.rimlight` bzw. Zeitplan). |
| `259:2164` | Tab-Leiste | Komponentenvorlage mit drei Varianten, siehe 2.1. |
| `2019:716` | Monitoring Übersicht · Offline | Wie `259:131`, aber: Offline-Banner (17, 214) statt Kacheln-Beginn; Texte „Topf offline“ / „Letzte Daten vor 2 Std. Prüfe WLAN und Strom am Topf.“ / Button „Erneut verbinden“; Kacheln 40 % Deckkraft (nicht tippbar empfohlen). Daten: letzter erfolgreicher Abruf (App). |
| `2019:826` / `2019:935` / `2019:1044` | Mitteilung (kommt / sichtbar / geht) | Monitoring Übersicht mit Banner (2.6) und Live-Aktivität Warnung, Ablauf siehe 3.3. Daten: Tank-Warnschwelle. |

### 4.3 Regulation (Section `259:237`)

| Node | Name | Inhalt und Verhalten |
|---|---|---|
| `259:715` | Regulation Übersicht | Titel „Regulation“ (48 px), Zahnrad (340, 82) → `2008:362`. **Karte „Heute“** (17, 141) 367 × 103, `--secondary`: „Heute“ (Inter Bold 15 weiß), „08:00 – 20:00“ (Inter Bold 20) + „Lichtphase“ (Inter Medium 14) → `259:945`; „0,9 l“ + „Tank · noch 3 Tage“ → `259:1253`. **Rimlight Steuerung** (17, 257) – „Rimlight Steuerung“ (20 px), Wert „60 %“, Mini-Regler (Sonne), Untertitel „Manuell · Pflanzenlicht an“ (Inter Bold 15 `--primary`) → `259:325`. **Luftfeuchtigkeit** – „52 %“, Untertitel „Manuell · ideal für Monstera: 50–60 %“ → `259:541`. **Temperatursteuerung** – „23°“, Untertitel „Manuell · Temperatur ist optimal“ → `259:238`. **Bewässerung** (17, 809, 150 hoch) – „Bewässerung“, „150 ml“, Button „Jetzt gießen“ (→ `2016:610`), Text „Zuletzt vor 2 Std. · Automatisch gießen an“ → `2016:541`. Regler in der Übersicht sind **bedienbar** (ziehen/tippen), ohne die Seite zu verlassen. Tab: Regulation aktiv. Daten: `settings.rimlight`, `settings.moisture`, `settings.temperature`, `tankMl`, Pumpen-Status. |
| `259:325` | Rimlight Manuell | Zurück; Titel „Rimlight\nSteuerung“ (55 px); Modus-Umschalter (Manuell rechts aktiv, Automatik-Hälfte tippbar → `259:434`); Zeile „Pflanzenlicht“ / „an“ (Helvetica Bold 26) mit Schalter „Licht ein“ (323, 330); großer Regler (Wert „60%“, Beschriftung „Helligkeit“, gelb); Text „Verschiebe den Regler um das Licht anzupassen“ (Helvetica Bold 22). Daten: `settings.rimlight` (Helligkeit), Licht an/aus. |
| `259:434` | Rimlight Automatik | wie oben, Automatik aktiv, Text „Die Helligkeit wird automatisch angepasst“, Regler nicht bedienbar; Manuell-Hälfte → `259:325`. |
| `259:541` / `259:628` | Luftfeuchtigkeit Manuell / Automatik | Titel „Luft-feuchtigkeit“ (55 px, mit Bindestrich-Umbruch), Zeile „aktuelle Luftfeuchtigkeit:“ (26), Regler „52%“ blau, „Luftfeuchtigkeit“; Text „Verschiebe den Regler um die Luftfeuchtigkeit anzupassen“ bzw. „Die Luftfeuchtigkeit wird automatisch angepasst“. Daten: `settings.moisture`, `moisturePct`. |
| `259:238` / `259:807` | Temperatur Manuell / Automatik | Titel „Temperatur-Steuerung“ (55 px), „aktuelle Temperatur:“ (26), Regler „23°“ rot, Beschriftung „Temperatur“; Text „Verschiebe den Regler um die Temperatur anzupassen“ bzw. „Die Temperatur wird automatisch angepasst“. Daten: `settings.temperature`, `tempC`. |
| `2008:362` | Einstellungen (Demo) | Zurück; Titel „Einstellungen“ (Inter Bold 44); Untertitel „Nur für die Demo, nicht Teil der App“ (Inter Medium 15). Karte **Darstellung**: Zeile „Dark Mode“ / „Dunkles Design für die ganze App“ (Schalter); „Muster beim Scrollen“ / „Grünes Muster beim Überscrollen zeigen“; „„Überspringen“-Button“ / „In der Einrichtung anzeigen“. Karte **„Demo starten bei …“** mit Zeilen (je ›): „Einrichtung von vorne“ → `259:4`; „App-Start mit Ladebalken“ → `261:429`; „Monitoring Übersicht“ → `259:131`; „Wassertank fast leer“ → `259:1344`; „Pflanze kritisch“ → `2006:853`; „Push-Mitteilung“ → `2019:826`; „Bewässerung“ → `2016:541`; „Konfiguration (Einrichtung)“ → `2018:631`; „Topf nicht gefunden“ → `2018:685`; „Topf offline“ → `2019:716`. Karte **Tipps zur Präsentation**: „Taste R startet den Prototyp neu.“ / „Regler kann man ziehen oder antippen.“ / „Stand: 12.12.2026“. Tab: Regulation aktiv. **Demo-Hilfsseite, nicht Teil des Produkts** – als versteckte Route `/demo` umsetzen (z. B. 5× Tippen auf Titel), nicht in der Tab-Leiste. |
| `2016:541` | Bewässerung | Zurück (→ Regulation Übersicht); Titel „Bewässerung“ (Inter Bold 46). Karte **Gießen** (17, 168) 367 × 287, `--bg`: großer runder Kreis-Button Ø 190 (Wassertropfen-Symbol, tippbar), „Jetzt gießen“ (Inter Bold 22), „Zuletzt vor 2 Std. · 150 ml“ (Inter Medium 15 `--primary`) → Läuft. Karte **Sprühnebel** (88 hoch): „Sprühnebel“ (Inter Bold 17) / „Befeuchtet die Blätter alle 2 Std.“ (Inter Medium 13), Schalter. Karte **Automatisch gießen**: „Automatisch gießen“ / „Gießt, wenn die Erde zu trocken ist“, Schalter. Karte **Tank** (tippbar → `259:1253`): „Wassertank · 0,9 l“ / „Reicht noch 3 Tage“ ›. Daten: `pumpOn`, `tankMl`, letzter Gießzeitpunkt, Auto-Gießen-Einstellung. |
| `2016:610` | Bewässerung · Läuft | wie oben; Kreis zeigt „Pumpe läuft …“ (Inter Bold 22), „Gießt 150 ml aus dem Tank“ (Inter Medium 15). Nach kurzer Zeit → Fertig. Daten: `pumpOn = true`. |
| `2016:679` | Bewässerung · Fertig | „Fertig gegossen“ / „150 ml · gerade eben“; nach 3 s zurück zu `2016:541`. |

### 4.4 Monitoring (Section `259:894`)

| Node | Name | Inhalt und Verhalten |
|---|---|---|
| `259:945` | Lichtzyklus | Zurück; Titel „Lichtzyklus“ (55 px). Balkendiagramm (40, 195) 317 × 190: sieben Säulen (41 breit, Abstand 5, Radius 4, Dunkel `#676F97` oben, Licht `#FADF71` unten, Zahlen = Stunden: „11“/„13“ …), Beschriftung „Mo Di Mi Do Fr Sa So“ (Inter Medium 15), Donnerstag grau (`#D6D3CB`, „Keine Zeitangaben“). Legende: ● „Lichtphase“ (`#FFE88B`), ● „Dunkelphase“ (`#676F97`), ● „Keine Zeitangaben“ (`#D6D3CB`). Darunter **Tageskarten** (30, 517 …, 342 × 108, Abstand 12): „Montag“ „7:00 - 20:00\nLichtphase“ / „20:00 - 0:00\n00:00 - 7:00\nDunkelphase“; „Dienstag“ 8:00 - 20:00; „Mittwoch“ 7:00 - 20:00; „Donnerstag“ 7:00 - 21:00; „Freitag“ 8:00 - 20:00; „Samstag“ 8:00 - 19:00; „Sonntag“ **„Noch keine Daten verfügbar“**. Scrollt (Höhe 1345 + 99). Daten: Lichtplan (Zeitplan am Gerät oder App), Lichtphase aus `settings.rimlight`/Zeitplan. Hinweis: Das Design nennt Zeiten (7–21 Uhr) leicht uneinheitlich; Prio-1-Notiz im ToDo: „nur die Uhrzeiten anpassen“. |
| `259:1253` | Füllstand-Wassertank | Zurück; Titel „Füllstand Wassertank“ (55 px, zweizeilig). Große Säule links (38, 264) 105 × 434, weiß, Füllung `#9FBCEE` (357 von 434), Text „0,9 l“ (Helvetica Bold 32) in der Säule, Skala „4/3/2/1“ rechts (50 %), drei Teilstriche. Rechts: „noch:“ (20) + **„3 Tage“** (Helvetica Bold 45). Unten links „Benachrichtigung erhalten \n(Topf auffüllen)“ (Helvetica Bold 20) mit Schalter (323, 762). Daten: `tankMl`/`tankPct` (Füllung, Zahl), Restdauer (abgeleitet), Benachrichtigung (App). |
| `259:1344` | Füllstand-Wassertank Warnung | wie oben, aber Füllung 60 von 434 in `#E54747`, „0,3 l“ weiß, „1 Tag“ in `#E62121`, roter Chip „Wasserstank fast leer“ (27, 206) 231 × 36 `#E54747`, Button „Jetzt Wasser auffüllen“ (30, 716) 345 × 36 `#444444` → `259:1253` (Smart Animate 0,8 s). Live-Aktivität Warnung „1 Tag“. |
| `259:1439` | Healthbar | Zurück; Titel „Healthbar“ (55 px); Untertitel „Zustand stabil - Letztes Update vor 10 Min.“ (Helvetica Bold 18 `--primary`, zentriert); Ring Ø 339 (31, 252) „88%“ (77 px) + „+3% seit letzter Woche“; Pille „Stabil“ (113, 635, 176 × 57). Darunter (scrollt, Gesamthöhe 1382 + 99): **Karte „Was deine Pflanze beeinflusst“** (17, 716) 367 × 230, `--bg`: Zeilen „Wasser 95 %“ (→ `259:1253`), „Licht 90 %“ (→ `259:945`), „Temperatur 92 %“ (→ `259:1499`), „Luftfeuchtigkeit 72 %“ (→ `2017:608`); **Karte „Verlauf · letzte 7 Tage“** (17, 962) 367 × 244: Liniendiagramm, Wochentage „Mo … So“ (So fett), Text „+3 % seit letzter Woche“ (Inter Bold 15 `--primary`); **Tipp** (17, 1222) 367 × 160, `--secondary`: „Tipp“ / „Die Luftfeuchtigkeit ist etwas niedrig. Monstera mag es eher feucht (50–60 %).“ / Button „Luftfeuchtigkeit anpassen“ → `259:541`. Daten: `health` (Ring, Zahl, Pille), Teilwerte (Wasser, Licht, Temperatur, Luftfeuchte als %-Scores), Verlauf 7 Tage (App-Verlauf). Eintritt über `2006:776` (Laden-Animation). |
| `259:1912` | Healthbar kritisch | siehe 3.5. Live-Aktivität „27 %“. |
| `2006:776` / `2006:853` | Healthbar · Laden / kritisch · Laden | Animations-Startframes (siehe 3.2): gleiche Inhalte, Details-Block und Pille Deckkraft 0 und 60 px tiefer; nach 0,05 s zur fertigen Seite. Nur als Übergang bauen. |
| `259:1499` | Temperatur | Zurück; Titel „Temperatur“ (55 px). Große Thermometer-Säule (145, 215) 105 × 458, Füllung `#EA5858` (191 von 458 ⇒ 23°), halbtransparentes Zielband `#F08167` bei 50 % oben mit „35°“ (Maximum), Linie bei 23° (schwarz, 4 px), Beschriftung „23°“ (Helvetica Bold 45) rechts. Button „Temperatur steuern“ (26, 733) → `259:807`. Daten: `tempC`. |
| `2017:608` | Luftfeuchtigkeit (Monitoring) | Zurück; Titel „Luftfeuchtigkeit“ (Inter Bold 44); Untertitel „Ideal für Monstera: 50–60 %“ (Inter Medium 16 `--primary`); Säule (145, 200) 105 × 430, weiß, Füllung `#84B7FF` (224 von 430), Idealbereich als `--mint`-Band (50–60 %) mit Beschriftung „Ideal“ (Inter Bold 14 `--primary`); Skala „100 %“ oben, „0 %“ unten (Inter Medium 13); große Zahl „52%“ (Helvetica Bold 45, 264, 378); Hinweis „Knapp im Idealbereich. Etwas mehr Feuchtigkeit tut der Monstera gut.“ (Inter Medium 15 `--primary`); Button „Luftfeuchtigkeit steuern“ → `259:628`. Daten: `moisturePct`, `settings.moisture`. |
| `2019:631` | Mitteilungen | Zurück; Titel „Mitteilungen“ (Inter Bold 44). Liste (17, 158), Abstand 8: Gruppe **„Heute“** (Inter Bold 15 `--primary`): „Wassertank fast leer“ / „Noch ca. 1 Tag Wasser“ / „20:41“ (→ `259:1344`); „Tipp: Luftfeuchtigkeit“ / „Monstera mag 50–60 %“ / „18:10“ (→ `2017:608`); „Pflanze gegossen“ / „150 ml automatisch“ / „14:02“ (→ `2016:541`). Gruppe **„Gestern“**: „Lichtphase gestartet“ / „08:00 – 20:00“ / „08:00“ (→ `259:945`); „Healthbar +3 %“ / „Zustand stabil“ / „07:30“ (→ `2006:776`). Weiter: „Topf verbunden“ / „Einrichtung abgeschlossen“ / „Mi.“ (kein Ziel). Eintrag 367 × 68, Radius 18, `--bg`; links Icon-Kreis 40 (Farbe 22 %: Koralle, Hellgrün, Blau, Gelb), Titel Inter Bold 16, Text Inter Medium 14 `--primary`, Zeit Inter Medium 13 `--muted` rechts. Tab: Monitoring aktiv. Daten: Ereignisliste (App, aus Statusübergängen). |

### 4.5 Komponenten · Regler (Section `260:226`)

| Node | Inhalt |
|---|---|
| `260:382` Regler Licht | Component Set, 5 Zustände (20–100 %), 402 × 280, Beschriftung „Helligkeit“, Füllung `#FFC738`. |
| `260:538` Regler Luftfeuchtigkeit | Zustände 20–100 %, Beschriftung „Luftfeuchtigkeit“, Füllung `#84B7FF`. |
| `260:656` Regler Temperatur | Zustände (Temperaturstufen), Beschriftung „Temperatur“, Füllung `#EA5858`. |
| `2010:528` / `2010:647` / `2010:747` Mini-Regler | Entsprechende Kompaktformen (2.4). |
| `2013:489` Live-Aktivität | Vollständige Zustandsmatrix (2.7). |
| `2056:743` Zurück-Button | „‹ Zurück“ (2.5). |

### 4.6 „Archiv · nicht im Prototyp“ (`259:2016`) – nicht umsetzen
Nur Frame `259:1972` „ToDo: Fehlende Pages nach Priorität“ ist verbindlich (Referenzbild: `figma-screens/259_1972_todo-fehlende-pages.png`). Wörtlicher Inhalt (✓ = laut Designer im Prototyp erledigt):

**Was in der App noch fehlt**

*Prio 1: Muss rein (durchklickbare Demo)*
- **Home:** Tab-Leiste einfügen ✓ · Healthbar mit Wert oder Text (z. B. 97 %, „stabil“) ✓ · Kacheln mit den Detailseiten verlinken (Prototyping) ✓
- **Regulation:** Tab-Leiste in der Übersicht ✓ · Automatik Zustand bei Rimlight und Luftfeuchtigkeit ✓ · Temperatur-Steuerung: drin ✓
- **Monitoring:** Lichtzyklus Liste fertig machen (abgeschnitten) → fast fertig, man muss nur die Uhrzeiten anpassen ✓
- **Warnsystem:** Mindestens ein Warn-Screen (z. B. Tank fast leer oder Pflanze kritisch) ✓
- **Aufräumen:** Lose Frames oben in Sections sortieren oder löschen ✓ · Doppelte Rimlight Frames zusammenführen ✓

*Prio 2: Wenn Zeit bleibt*
- **Onboarding:** Schritt „Erste Konfiguration“ (Automatik oder Manuell, Lichtzeiten)
- **Einstellungen / Profil:** Einfache Seite: Topf, Pflanze ändern, Benachrichtigungen an/aus
- **Monitoring:** Luftfeuchtigkeit / Bodenfeuchte Seite · Füllstand: Zustand „Tank fast leer“ ✓
- **Regulation:** Bewässerung / Pumpe manuell auslösen · Sprühnebel Funktion (das ist unser Luftfeuchtigkeits-Screen) ✓
- **Fehlerzustand:** Verbindung fehlgeschlagen / Topf offline

*Prio 3: Nice to have*
- **Extras:** Splash / Intro mit ladender Healthbar · Verlauf / Diagramm über Tage · Liste aller Meldungen · WLAN Einrichtung · Leere Zustände, Pflanze nicht gefunden · Topf verwalten (mehrere Töpfe), Konto, Hilfe
- **Aus der Planung:** Verbesserungen / Tickets · Addon Shop · Schädlings-Erkennung · Berechnung Wasserverbrauch

Stand im Figma (2026-12-15): Fast alle Prio-1- und Prio-2-Seiten sind nachträglich gezeichnet (Konfiguration, Bewässerung, Luftfeuchtigkeit, Offline, Topf nicht gefunden, Splash, Verlauf, Mitteilungen). **Nicht gezeichnet:** „Einstellungen / Profil“ (Topf, Pflanze ändern, Benachrichtigungen), WLAN-Einrichtung, „Pflanze nicht gefunden“ (leerer Zustand der Suche), Topf verwalten/Konto/Hilfe, „Aus der Planung“. Der Frame „Einstellungen (Demo)“ ist **kein** Profil-Screen.

---

## 5. Navigationsgraph (aus den Prototyp-Interaktionen)

```
Startseite 259:4 ──tap──▶ Verbinden 261:330→261:349→261:368→259:7 ──Weiter──▶ 2.1 259:26 ──Monstera──▶ 2.2 259:42 ─1s▶ 2.3 259:59
   ──Weiter──▶ Wasser 261:387→261:401→261:415→259:69 ──Einrichtung beenden──▶ Konfiguration 2018:631 ⇄ 2018:655
   ──Einrichtung abschließen──▶ Fertig 259:66 ─1,5s▶ Intro 261:429 ─▶ 261:436 ─0,8s▶ Monitoring 259:131
   (alle „Einrichtung überspringen“ ▶ Intro 261:429)

Tab-Leiste: Monitoring 259:131 · Regulation 259:715 · Onboarding 259:4

Monitoring 259:131
  ├ Healthbar-Kachel ▶ 2006:776 ▶ 259:1439 (Faktoren ▶ Tank 259:1253 / Licht 259:945 / Temperatur 259:1499 / Luftfeuchte 2017:608; Tipp-Button ▶ Regulation Luftfeuchte 259:541)
  │     kritisch: 2006:853 ▶ 259:1912 (Faktor Wasser ▶ 259:1344; Button ▶ 259:1344)
  ├ Temperatur ▶ 259:1499 ──„Temperatur steuern“──▶ 259:807
  ├ Luftfeuchtigkeit ▶ 2017:608 ──„… steuern“──▶ 259:628
  ├ Füllstand ▶ 259:1253  (Warnung 259:1344 ──„Jetzt Wasser auffüllen“──▶ 259:1253)
  ├ Lichtzyklus ▶ 259:945
  ├ Glocke ▶ Mitteilungen 2019:631 (Einträge ▶ 259:1344 / 2017:608 / 2016:541 / 259:945 / 2006:776)
  ├ Offline-Variante 2019:716 (Erneut verbinden ▶ 259:131)
  └ Push-Mitteilung 2019:826→2019:935→2019:1044 (Tap ▶ 259:1344)

Regulation 259:715
  ├ Heute-Karte ▶ 259:945 (Licht) / 259:1253 (Tank)
  ├ Rimlight ▶ 259:325 ⇄ 259:434 · Luftfeuchte ▶ 259:541 ⇄ 259:628 · Temperatur ▶ 259:238 ⇄ 259:807
  ├ Bewässerung ▶ 2016:541 ─Kreis─▶ 2016:610 ─▶ 2016:679 ─3s─▶ 2016:541 (Tank-Karte ▶ 259:1253; Zurück ▶ 259:715)
  └ Zahnrad ▶ Einstellungen (Demo) 2008:362 (Demo-Sprungliste)
```

Flow-Startpunkte im Figma: „1 · Einrichtung (erster Start)“ `259:4`, „2 · App öffnen“ `261:429`, „3 · Monitoring“ `259:131`, „4 · Regulation“ `259:715`, „5 · Warnung: Tank fast leer“ `259:1344`, „6 · Pflanze kritisch“ `2006:853`, „7 · Push-Mitteilung“ `2019:826`, „8 · Topf offline“ `2019:716`, „9 · Topf nicht gefunden“ `2018:685`.

---

## 6. Datenbedarf je Screen (Kurzübersicht)

| Screen-Gruppe | `/api/state`-Felder | Zusätzlich (lokal in der App) |
|---|---|---|
| Intro, Healthbar-Karte/-Seite, Live-Aktivität | `health` | Trend „+3 % seit letzter Woche“, 7-Tage-Verlauf (App-Verlauf) |
| Temperatur (Kachel, Seite, Regler) | `tempC`, `settings.temperature` | Text „optimal“ aus Bereich |
| Luftfeuchtigkeit (Kachel, Seite, Regler) | `moisturePct`, `settings.moisture` | Idealbereich je Pflanze (Monstera 50–60 %) |
| Füllstand (Kachel, Seite, Warnung, Heute-Karte) | `tankMl`, `tankPct` | Restdauer „noch X Tage“, Warnschwelle |
| Rimlight (Mini-Regler, Seite) | `settings.rimlight` | Licht an/aus, Zeitplan |
| Lichtzyklus | – (Zeitplan) | Wochenplan, Tagesdauer |
| Bewässerung | `pumpOn`, `tankMl` | Zuletzt gegossen, Menge je Gießen, Schalter Auto-Gießen/Sprühnebel |
| Offline | Abruf-Fehler | Zeitpunkt letzter Daten |
| Mitteilungen/Banner | Statusübergänge | Ereignisliste |
| Onboarding | Erreichbarkeit von `/api/state` | Pflanze, Konfiguration (Auto/Manuell), Lichtzeiten |

---

## 7. Assets (`docs/figma-assets/`)

| Datei | Node | Verwendung | Größe |
|---|---|---|---|
| `bauhaus-dunkelgruen.png` | Bild auf `259:4` („probe 2 1“, Hash 7e823b81…), auch Intro `261:429/436` | Startseite, Intro, Überscroll-Muster (PNG mit Transparenz, 1000 px hoch; im Design 836 × 1182 an (−132, 145), Füllmodus Fill) | 106 KB |
| `bauhaus-hellgruen.png` | Bild auf `259:66` („hellgr bauhaus 1“) | Onboarding abgeschlossen (an (−132, −303), 820 × 1159) | 109 KB |
| `icon-tab-keimling.svg` / `icon-tab-diagramm.svg` / `icon-tab-regler.svg` | `259:2026` / `259:2031` / `259:2036` | Tab-Leiste (inaktiv = Stroke `#000`; aktiv = `#E7E0D0` auf schwarzem Kreis) | je < 0,5 KB |
| `icon-mitteilungen.svg` | `2019:711` | Glocke Monitoring | 0,8 KB |
| `icon-einstellungen.svg` | `2008:436` | Zahnrad Regulation | 3 KB |
| `icon-bluetooth-aus.svg` | `2018:689` | Topf nicht gefunden | 0,4 KB |
| `icon-live-pflanze.svg`, `icon-live-tropfen-warnung.svg`, `icon-live-warnung-dreieck.svg` | `2013:429`, `2013:453`, `2013:471` | Live-Aktivität kompakt | je ~1 KB |

Hinweise:
- Die Bauhaus-Muster lassen sich alternativ wie in der bestehenden App über `HalfCircleGrid` rendern (kein Bild nötig, skalierbar). Die PNGs sind die Referenz für Farbe/Anordnung. Vor dem Einbinden in die Firmware-Daten (Budget 1,5 MB gzip) prüfen, ob `HalfCircleGrid` ausreicht.
- Das Monstera-Foto (`app/public/monstera.png`, 1,8 MB) kommt **im Design nicht vor** (Onboarding 2.3 zeigt nur Text in weißem Kreis). Wenn es bleibt: stark verkleinern (Aufgabe D).
- Alle Diagramm-Grafiken (Ring, Säulen, Lichtzyklus, Verlauf) sind **Vektorformen** und im Code zu zeichnen (CSS/SVG), nicht als Bild zu exportieren.
- Weitere Icons: Lucide-Icons der bestehenden App weiterverwenden (`ChartLine`, `SlidersVertical`; `PlantPot` durch `Sprout` ersetzen, da das Design `Sprout` zeigt).
