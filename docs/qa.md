# QA – Prüfprotokoll

*Stand: 2026-12-15 (nach Merge von P1-Polish und AD-UI).* Bei jeder größeren Änderung neu laufen lassen und hier eintragen.

**Wichtig:** Alles unten lief **ohne Gerät** (Mock-API im Vite-Dev-Server, Host-Tests, Headless-Browser). Firmware, Hotspot, Pumpe und LEDs sind am echten XIAO **noch nicht** getestet (siehe `docs/hardware.md`, „Status der Prüfungen“).

## 1. Automatische Prüfungen

| Prüfung | Befehl | Ergebnis |
| --- | --- | --- |
| TypeScript | `cd app && npx tsc -b` | ✅ ohne Fehler |
| Lint | `cd app && npm run lint` | ✅ 0 Warnungen (die alte `Math.random`-Warnung ist mit `ui/circles` entfernt) |
| Web-Build + Größenbudget | `bash scripts/build-web.sh` | ✅ 365 595 Bytes von 1 572 864 |
| Keine Internet-Referenzen | `bash scripts/check-offline.sh` | ✅ |
| Host-Test Logik | `firmware/test/logic_test.cpp` | ✅ 100 Prüfungen, 0 Fehler |
| Host-Test Admin | `firmware/test/admin_test.cpp` | ✅ 3258 Prüfungen, 0 Fehler (v1.3, mit `-include unistd.h`) |
| Firmware kompilieren | `arduino-cli compile …` (siehe HANDOVER) | ✅ v1.3 / fw 0.4.0: 1 028 204 Bytes (30 %), 48 248 Bytes RAM, keine Warnung im eigenen Code. Am 2026-12-15 geflasht (Firmware + App, Hashes verifiziert); Funktion am Gerät siehe Abschnitt 5 |
| Test-PIN nicht im Build | `zcat < firmware/data/assets/index-*.js.gz \| grep -c "Test-PIN"` | ✅ 0 (der Hinweis steht nur im Dev-Server) |

## 2. QA-Admin gegen den Mock (`scripts/qa-admin.mjs`)

Aufruf: `bash scripts/dev.sh --port 5197 --strictPort &` und dann `node scripts/qa-admin.mjs http://localhost:5197`. Ergebnis (v1.3): **55 OK, 0 FAIL**.

| Bereich | Geprüft | Ergebnis |
| --- | --- | --- |
| v1.3 Schalter | `ringIdlePulse`/`demoHint` Standard an, einzeln umschaltbar, Zahl statt `bool` → 400 ohne Änderung, `sim.hint` folgt, Reset config stellt zurück; `appOffline` in `sim.fields`, sperrt Automatik, „Alles echt“ räumt ab | ✅ |
| v1.3 Pumpe | Nach Werkseinstellung `pumpEnabled` false, Gießen → 403; Freigabe per Admin-Config; Ausschalten stoppt eine laufende Pumpe; falscher Typ → 400 | ✅ |
| v1.3 Ring | 36 Preset-Paare (jedes nach jedem): `ring` immer in der Ereignisfarbe; `notify_test` → `flash`, danach wie vorher; `watered` nach `tank_empty` → `level`, danach `ok` statt rot | ✅ |
| Anmeldung | Test-PIN → Token (32 Hex, 1800 s); PIN als Zahl → 400; ohne/falsches Token → 401 | ✅ |
| Fehlversuche | 401 mit `attemptsLeft` 2, dann 1 (auch bei falschem Format), 3. Versuch → 423 mit `Retry-After`/`retryAfterS` | ✅ |
| Sperre | Richtige PIN während der Sperre → 423; bestehende Tokens bleiben gültig; nach Ablauf klappt das Login (Oberfläche, siehe 3.) | ✅ |
| Simulation | Werte werden geklemmt (0–100, Tank ≤ 400, −10–60 °C), Health gerundet; falscher Typ → 400 und nichts übernommen; `null` → echt | ✅ |
| Presets | alle 8 setzen die Werte aus `docs/api.md`, je ein neues `notice.seq` mit passendem `kind`, Pumpe bleibt aus | ✅ |
| Sensor offline | `moistureValid: false`, `moisturePct` bleibt eine Zahl | ✅ |
| Grenzen unter Simulation | simulierter Tank leer → `POST /api/water` 409; `autoWaterBlocked`; simulierte trockene Erde (5 %, Automatik an) startet **keine** Pumpe; `seconds: 60` → 10 s; LED-Test bei laufender Pumpe → 409; Gießen direkt nach Stopp → 429 | ✅ |
| Kalibrierung | trocken − nass < 200 → 400; `ledMaxMa` 900 → 500; `mlPerSecond` auf eine Nachkommastelle; Gießschwelle = `settings.moisture.value`; `reset all` → Werkseinstellung | ✅ |
| Abmelden, Body-Grenze | Logout → Token ungültig (401); Body > 512 Bytes → 413 | ✅ |
| Token-Ablauf (30 min), höchstens 2 Tokens | nur im Host-Test (`admin_test.cpp`) geprüft, nicht gegen den Mock (30 min Wartezeit) | ✅ Host-Test |

## 3. Oberfläche (Headless-Chrome, 390 × 844, gegen den Mock)

Werkzeug: `puppeteer-core` mit eigenem Wegwerf-Profil (gstack `/browse` war auf diesem Rechner nicht installiert). „Bild“ = Bildschirmfoto angesehen, „Text“ = Ergebnis aus dem Skript (URL, Statustext, Wert am Mock).

| Ablauf | Beleg | Ergebnis |
| --- | --- | --- |
| `/demo` → „Admin-Modus“ → `/admin` (Ziffernblock, Tab Regulation aktiv) | Bild | ✅ |
| Falsche PIN → „Falsche PIN. Noch 2 Versuche.“ | Bild | ✅ |
| 3 Fehlversuche → „Zu viele Fehlversuche. Bitte N s warten.“, Ziffernblock gesperrt, zählt herunter; nach Ablauf Login möglich | Text | ✅ |
| Richtige PIN → `/admin/panel` (alle Karten) | Bild | ✅ |
| Neuladen behält die Anmeldung (sessionStorage) | Text | ✅ |
| Ereignis „Tank Warnung“ → Rückmeldung unten, Mitteilungs-Banner, Live-Aktivität „< 1 Tag“, Chip „Demo-Modus aktiv“ unter der Insel | Bild | ✅ |
| Bodenfeuchte simulieren, Regler auf 17 → `GET /api/state` meldet 17 | Bild + Text | ✅ |
| Chip auf `/monitoring` sichtbar, Tippen öffnet `/admin/panel` | Bild + Text | ✅ |
| „Sensor offline“ → Kachel „–“ + „Sensor offline“, Bodenfeuchte-Seite ohne Zahl mit Hinweis, Healthbar-Faktor „Sensor offline“ 0 %, Mitteilung „Bodensensor offline“ | Bild | ✅ |
| „App offline zeigen“ → Kacheln gedimmt, Mitteilung „Topf offline“ | Bild | ✅ |
| Kalibrierung trocken 2800 / nass 2700 → Fehlermeldung, nichts gesendet | Bild | ✅ |
| „Alles echt“ → Chip weg, „Alle Werte echt“ | Bild | ✅ |
| „Demo-Hinweis ausblenden“ → Chip auf `/monitoring` weg (auch nach Neuladen), Statuskarte nennt Simulation weiter; Schalter aus → Chip wieder da | Bild + Text | ✅ |
| „Abmelden“ → `/demo`, Token gelöscht | Text | ✅ |
| `/admin/panel` ohne Token → `/admin` (ohne Meldung); Token wird ungültig (401) → zurück zur PIN mit „Anmeldung abgelaufen“ | Text | ✅ |
| „Einrichtung neu starten“ | – | nicht im Durchlauf (setzt Onboarding-Flag zurück, schaltet „App offline zeigen“ aus) |

**Beobachtung:** „Alles echt“ (oder das Ende einer Simulation) kann eine abgeleitete Mitteilung auslösen, z. B. „Wassertank aufgefüllt“, weil die App den Wechsel vom simulierten zum echten Wert wie einen echten Zustandswechsel auswertet. Für die Vorführung harmlos, siehe `docs/demo-ablauf.md`.

**Noch offen:** ein Test auf echten Handys (iOS Safari, Android Chrome) im Hotspot.

## 3a. Figma-Vergleich (44 Screens)

Jeder Figma-Screen aus `docs/figma-screens/` wurde im selben Zustand aus der App aufgenommen (Headless-Chrome, 402 × 874 wie der Figma-Frame, Mock-API, Zustand per Admin-API und `localStorage` vorbereitet) und nebeneinandergelegt. Drei Prüfer haben die Paare pixelweise vermessen. Klassen: **A** deutlich sichtbar, **B** klein, **C** Entscheidung nötig. Bewusste Abweichungen (Bodenfeuchte statt Luftfeuchtigkeit, Gerätetemperatur mit Demo-Chip, WLAN statt Bluetooth, Inter statt Helvetica, Mock-Werte, Lichtzeiten-Karte, Einstellungen ohne Dark-Modus) stehen in `docs/design-gap.md` und zählen nicht.

**Onboarding und Intro (18 Paare)**

| Befund | Klasse | Stand |
|---|---|---|
| Sanduhr „Wartet…“ war Lucide-Symbol statt zwei Halbkreisen Ø 32, Strich 2,5 | A | ✅ eigenes SVG (`PlantSearch.tsx`) |
| Gesperrtes „Weiter“ 50 % statt 35 % Deckkraft | A | ✅ `ProgressBarButton.tsx` |
| „Dein Topf ist bereit“ zu großer Zeilenabstand (83 statt ≈76 px) und zu breit | A | ✅ `Done.tsx` |
| „Einrichtung beenden“ 25 px zu breit (Laufweite fehlte) | A | ✅ `Water.tsx` |
| „passend für Monstera“ 15 px zu hoch (mittig statt an der Zeitzeile) | A | ✅ `Config.tsx` |
| Uhrzeit „08:00 – 20:00“ zu schmal, Hinweis 2 px eingerückt | B | ✅ `Config.tsx` |
| Nicht aktive Wasser-Schritte 25 % statt 30 % Schwarz | B | ✅ `Water.tsx` |
| Bauhaus-Muster (`public/bauhaus-*.webp`) nur 707 × 1000 px, auf 836 px gestreckt → weiche Kanten, auf dem Handy noch deutlicher | A | offen: neu aus Figma in 3× oder als SVG exportieren (die Quelle in `docs/figma-assets/` ist ebenso klein) |
| Titel auf Verbinden/Pflanze/Wasser 3–8 px breiter, Untertitel Suche 3 px tiefer | B | offen (Schriftunterschied Inter/Helvetica) |
| Wasser-Schritte: Markierungs-Pille in Figma je Schritt unterschiedlich hoch und nicht mittig | C | so gelassen (App einheitlich) |
| „Topf nicht gefunden“: Link „Hilfe anzeigen“ fehlt (ohne Ziel in Figma) | C | so gelassen (`design-gap.md`: keine Hilfe-Seite) |

Ohne Befund: 259_7, 259_59, 261_429, 261_436 (bis auf das Muster), 2018_685 (bis auf den Link).

**Monitoring (15 Paare)**

| Befund | Klasse | Stand |
|---|---|---|
| Offline-Banner 157 statt 141 px hoch, alle Kacheln 16 px zu tief (`2019_716`) | A | ✅ `OfflineBanner.tsx` (gilt auch für die Detailseiten) |
| Bodenfeuchte: Säule 19 px, Untertitel 10 px zu hoch, Skalenlabels 22 px zu weit links, Button 33 px zu hoch (`2017_608`) | A | ✅ `Humidity.tsx` |
| Pille „Stabil“ in der Healthbar-Kachel 9 px zu tief, „100%“ stößt an den Ring | B | ✅ `Monitoring.tsx` |
| Healthbar-Detail: Zahl/Trend 12–15 px zu hoch, Zahl zu klein, Faktorbalken 10 px zu breit | B | ✅ `Healthbar.tsx`, `FactorRow.tsx` |
| Bogen „kritisch“ beim Kaltstart braun (Farbübergang grün → rot) | B | ✅ `RingGauge.tsx` animiert nur noch die Länge |
| Pille „Kritisch“ 14 px zu breit, roter Tank-Chip Text 17 statt 20 px | B | ✅ `Chip.tsx` |
| Lichtzyklus: Tagesbalken 34 statt 42 px, Abstände, Legende 14 px zu tief, Säulenradius 8 statt 4, Wochentag-Farbe | B | ✅ `DayCard.tsx`, `LightBars.tsx`, `LightCycle.tsx` |
| Gerätetemperatur: „23°“ 20 px zu hoch (Zahl + Demo-Chip gemeinsam zentriert) | B | ✅ `Temperature.tsx` |
| Mitteilungen: „Heute“ 8 px, Liste 5 px, Uhrzeit 9 px zu hoch | B | ✅ `Notifications.tsx`, `NotificationItem.tsx` |
| Tab-Icon „Pflanze“ war Lucide `Sprout` statt Figma-Keimling | B | ✅ `TabBar.tsx` (Pfad aus `docs/figma-assets/icon-tab-keimling.svg`) |
| Healthbar laden (`2006_776`): Zahl erscheint sofort statt mit dem Ring | B | offen |
| Tank: Teilstriche feiner und an 25/50/75 % statt Figma-Lage | B | offen |
| Glocken-Punkt in Figma immer sichtbar, App nur bei ungelesenen Mitteilungen | C | so gelassen (datenabhängig) |
| Lichtzyklus: Erklärtext „Plan des Topfs …“ und grüne Heute-Markierung (nicht in Figma) | C | offen, Entscheidung |
| Bodenfeuchte: Karte „Verlauf“ unter dem Button (nicht in Figma) | C | offen, Entscheidung |
| Tank: „6 Gießvorgänge“ statt „3 Tage“ | C | bewusst (400-ml-Tank, 60-ml-Portion) |

Ohne Befund: 2019_826, 2019_935, 2019_1044 (Mitteilungs-Banner deckungsgleich), 259_1344 bis auf den Chip.

**Regulation (11 Paare)**

| Befund | Klasse | Stand |
|---|---|---|
| Bewässerung „fertig“ blass: Kreis war während der Gießsperre mit 50 % abgeblendet (`2016_679`) | A | ✅ `WaterButton.tsx` |
| Sonnen über der Licht-Spur: Lucide `SunDim`/`Sun`, zu klein | A | ✅ eigenes SVG 28/42 px (`ReglerIcons.tsx`), pixelgleich |
| Titel „Regulation“ 13 px zu tief | A | ✅ neue AppShell-Prop `titleClassName`, nur in `Regulation.tsx` |
| Bewässerung: Zeilenkarten 80 statt 88 px, Hauptkarte 8 px zu hoch | A | ✅ `Watering.tsx` |
| Einstellungen (Demo): Zeilentitel fett statt normal, Überschriften 20 statt 18 px | A | ✅ neue SettingRow-Prop `plain`, nur in `DemoSettings.tsx` (Admin-Panel unverändert) |
| Mini-Regler-Karten 175 statt 166 px, Lücke 13 statt 18 px, Tank-Spalte 16 px zu weit links | B | ✅ `MiniRegler.tsx`, `Regulation.tsx` |
| Rimlight Automatik: Hinweistext bricht anders um | B | ✅ `RegulationDetail.tsx` |
| Bodenfeuchte/Temperatur: Spur 6–8 px zu hoch | B | ✅ `ReglerIcons.tsx` (Temperatur: 2 px Rest, gehört zum Figma-Versatz unten) |
| Start-Markierung des Gieß-Kreises bei 9 statt 12 Uhr | B | ✅ `WaterButton.tsx` |
| Titel-Einzug der Detailseiten (Figma selbst uneinheitlich: 27–39 px) | B | offen |
| Temperatur-Regler: Figma versetzt Zahl und Beschriftung, App einheitlich wie die anderen Regler | C | so gelassen |
| Zusatzzeile „Im Modus Manuell gießt der Topf nur auf Befehl.“ (nicht in Figma) | C | offen, Entscheidung |
| Gießen läuft: Fortschrittsbogen und „noch 6 s / Tippen stoppt“ statt vollem blauem Ring, Karte dadurch höher | C | bewusst (HANDOVER), Entscheidung, ob die Zeile in eine passt |
| Hinweistext „Regler, um“: Figma ohne Komma | C | Komma bleibt (Rechtschreibung) |

Ohne Befund: 259_628 (nach Spur-Korrektur), 259_807 bis auf den Temperatur-Versatz.


## 4. Keine PIN im öffentlichen Verlauf

`git log --all -p` nach `ADMIN_PIN`, `"pin"` und PIN-Zuweisungen durchsucht:
- `firmware/topf/config.local.h` ist gitignored und war nie im Repo.
- Die Vorlage `config.local.h.example` enthält nur den Platzhalter `0000`; der Mock kennt nur `0000`.
- `firmware/test/admin_test.cpp` nutzt `"4711"` als gekennzeichneten **Testwert**. **Diese Zahl nicht als echte Geräte-PIN verwenden.**
- Sonst keine PIN-Werte im Verlauf. ✅

## 5. Am Gerät noch zu prüfen (nur mit Freigabe, XIAO am USB)

PIN aus `config.local.h` wirkt (Standard-PIN-Warnung verschwindet), 3 Fehlversuche → Sperre, Admin-Ereignisse ändern die LED-Ringfarbe (siehe Preset-Tabelle in `docs/api.md`), LED-Test bleibt unter dem Stromlimit, Automatik gießt bei Simulation nicht, Simulation ist nach Neustart weg, Kalibrierung bleibt nach Neustart.
