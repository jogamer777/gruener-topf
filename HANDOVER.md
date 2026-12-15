# HANDOVER.md – Stand für die nächste Claude-Instanz

*Zuletzt aktualisiert: 2026-12-15 (Fundament E0, API v1.1/Firmware-Steuerung F, Admin-Modus v1.2 AD-FW).* Bitte bei jeder größeren Änderung pflegen.

## Worum geht es?
Schulprojekt „Grüner Topf“: smarter Pflanztopf. Das **Lite-Gerät** (XIAO ESP32-S3, bereits gelötet) soll bei der Vorführung ohne Router funktionieren:
Topf = WLAN-Hotspot `Gruener-Topf`, liefert die React-App aus dem Flash (LittleFS) aus, App steuert LEDs und Pumpe per REST-API.
Das Design stammt aus Figma („App Grüner Topf (EDU Version)“, Node `259-2`). Zugang ist über den Figma-Connector des Nutzers (OAuth) – kein Token im Repo.

## Entscheidungen (vom Nutzer bestätigt)
- Repo **öffentlich** (vom Nutzer bewusst so gestellt, um es Kollegen zu zeigen), Name `gruener-topf`. Deshalb besonders streng: keine privaten Daten, keine Tokens, nicht auf privat zurückstellen.
- Zielhardware: **XIAO ESP32-S3**, Pins: D3 Feuchtesensor (analog), D4 Pumpe (PWM), D5 LED-Ring (15 LEDs, WS2812B/GRB), D8 Leuchtstäbe (4×, GRB), D9 Taster (INPUT_PULLUP).
- Architektur: ESP liefert statische App + kleine REST-API, Polling alle 2 s. Siehe Plan unten.

## Architektur
```
app/            React 19 + TS + Vite 8 + Tailwind 4 + react-router 7 (HashRouter, umgesetzt)
firmware/topf/  ESP-Sketch: topf.ino, hardware.*, net.*, api.*, config.h, logic.h, admin_auth.h, sim.h, partitions.csv (nicht auf dem Gerät getestet); lokal: config.local.h (gitignored, PIN)
firmware/legacy/Topf_Lite.ino   bisherige Firmware ohne WLAN (Referenz für Pin-, Pumpen-, Tank-Logik)
firmware/data/  Build-Ausgabe der App (gzip), gitignored
docs/           api.md, design-spec.md, hardware.md, demo-ablauf.md, qa.md
scripts/        build-web.sh, flash.sh, dev.sh
```

## Figma
- **Datei:** „App Grüner Topf (EDU Version)“, `fileKey` = `fI7bHVW920mVlGl7Mq4WWr`, Seite „Prototyp Grüner Topf“ = Node `259:2` (Nodes immer mit Doppelpunkt, z. B. `259:131`).
- **Sections:** Onboarding `259:3` · Start · Monitoring Übersicht `259:82` · Regulation `259:237` · Monitoring `259:894` · Komponenten · Regler `260:226` · Archiv (nicht umsetzen, nur ToDo-Frame `259:1972`) `259:2016`.
- **Ergebnis der Analyse:** `docs/design-spec.md` (Tokens, Komponenten, alle Screens mit Node-IDs), `docs/design-gap.md` (Abgleich, Pakete E1–E3, Hardware-Einstufung), Referenzbilder `docs/figma-screens/<NodeId>_<name>.png` (53 Screens), Assets `docs/figma-assets/`. Für die Umsetzung reichen diese Dateien; Figma-Zugang ist nur für Nachprüfungen nötig.
- **Zugang herstellen:** Figma-MCP (`mcp__plugin_figma_figma__*`) per OAuth im Claude-Code-Connector anmelden (`/mcp` → figma → authenticate). Die Tools sind „deferred“: erst per ToolSearch laden (`select:mcp__plugin_figma_figma__get_metadata,…get_design_context,…get_screenshot,…get_variable_defs,…download_assets,…use_figma,…create_session`). Zuerst `create_session` mit dem fileKey, die zurückgegebene `sessionId` bei jedem Aufruf mitgeben. Vor `get_design_context` den Skill `figma:figma-design-to-code`, vor `use_figma` den Skill `figma:figma-use` laden. Kein Token im Repo.
- **Nützliche Aufrufe:** `get_screenshot` (liefert kurzlebige URL, per `curl -L` laden; die URL ist wie ein Geheimnis zu behandeln), `get_variable_defs` (Farben), `download_assets` (SVG/PNG-Quellbilder). Für **Texte, Maße und Prototyp-Verknüpfungen aller Frames** eignet sich ein schreibgeschütztes `use_figma`-Skript (Knoten per `getNodeByIdAsync` durchlaufen, `characters`, `fontName`, `fills`, `reactions` ausgeben): ein Aufruf liefert ~10 Frames kompakt, viel weniger als `get_design_context` je Frame.
- **Rate-Limits / Größe:** Aufrufe nacheinander und gezielt, nicht den ganzen Seitenbaum (`get_metadata` auf `259:2` ≈ 120 000 Zeichen, landet als Datei, mit `jq`/`python3.11` lesen). `get_design_context` je Frame liefert ~8 000 Tokens. `get_screenshot` unterstützt parallele Aufrufe (9 gleichzeitig war unproblematisch); `maxDimension` skaliert nie über die Originalgröße hinaus.
- **Falle:** `get_metadata` zeigt bei Frames mit Instanzen/Komponenten teils „0 children“ – die echten Kinder liefert `use_figma` (Plugin-API) bzw. `get_design_context`.
- **Prototyp-Hilfen:** Frame „Einstellungen (Demo)“ `2008:362` ist nur Präsentationshilfe, kein Produkt-Screen.

## Befehle (bitte ergänzen, sobald verifiziert)
```bash
# App
cd app && npm ci && npx tsc -b && npm run lint   # verifiziert (1 bekannte Lint-Warnung in HalfCircleGrid.tsx)
cd app && npm run lint && npm run build
./scripts/dev.sh                       # Dev-Server MIT Mock-API (verifiziert), Port 5173; Extra-Optionen z. B. --port 5199 --strictPort
curl -s localhost:5173/api/state       # Mock testen, Endpunkte siehe docs/api.md

# Web-Build für den ESP (verifiziert 2026-12-15, Agent D)
bash scripts/build-web.sh        # npm ci + lint + build, dist -> firmware/data/ (gzip -9), Größenbudget 1,5 MB, Exit 1 bei Überschreitung
bash scripts/check-offline.sh    # prüft firmware/data/ (entpackt) auf externe http(s)://-Referenzen
cd app && npm run preview -- --port 4177   # Build lokal ansehen: http://localhost:4177/#/onboarding
```
Stand: `firmware/data/` = 309821 Bytes (≈ 300 KB; Budget 1,5 MB, Stand Fundament E0). Dateien: `index.html.gz`, `assets/index-*.js.gz` (91 KB), `assets/style-*.css.gz`,
zwei Inter-woff2 (latin + latin-ext, ≈ 48/85 KB, nicht gzippt), `monstera.webp` (40 KB), `shapes.webp` (34 KB), SVGs als `.gz`.
Der ESP muss `*.gz` mit `Content-Encoding: gzip` ausliefern und den MIME-Typ aus dem Namen ohne `.gz` ableiten (`.woff2` → `font/woff2`, `.webp` → `image/webp`).

Bilder neu erzeugen (Originale in `docs/assets-original/`; `sharp` ist devDependency, `cwebp`/`magick` fehlen auf dem Mac):
```bash
cd app && node -e "require('sharp')('../docs/assets-original/monstera.png').resize({width:800}).webp({quality:80,effort:6}).toFile('public/monstera.webp')"
```

Firmware:
```bash
# Host-Test der reinen Logik (Zeitumrechnung, Lichtplan über Mitternacht, Klemmen, Gießgrenzen, Ringpuffer); kein Gerät nötig
c++ -std=c++17 -Wall -Wextra -o /tmp/logic_test firmware/test/logic_test.cpp && /tmp/logic_test   # verifiziert: 100 Prüfungen, 0 Fehler
# Mock-API (v1.1: /api/time, /api/light, /api/history, 429) lokal ansprechen
bash scripts/dev.sh --port 5198 --strictPort &   # danach nur diesen Prozess beenden
curl -s -X POST -H 'Content-Type: application/json' -d '{"epochMs":1797336000000,"utcOffsetMin":60}' localhost:5198/api/time
curl -s -X POST -H 'Content-Type: application/json' -d '{"fromMin":1320,"toMin":360}' localhost:5198/api/light   # 22:00–06:00
curl -s -X POST localhost:5198/api/water ; curl -s localhost:5198/api/history   # ohne Body = eine Portion (60 ml, 6 s)
# Host-Test des Admin-Modus (Sperre nach 3 Fehlversuchen, Token-Ablauf/-Limit, Klemmen, Presets, null-Rückfall, Auto-Gießen-Sperre)
c++ -std=c++17 -Wall -Wextra -o /tmp/admin_test firmware/test/admin_test.cpp && /tmp/admin_test   # verifiziert: 1620 Prüfungen, 0 Fehler
# Admin-Mock (Vertrag v1.2; Test-PIN 0000 NUR im Mock): Login, Token im Header X-Admin-Token
bash scripts/dev.sh --port 5197 --strictPort &   # danach nur diesen Prozess beenden
T=$(curl -s -X POST -H 'Content-Type: application/json' -d '{"pin":"0000"}' localhost:5197/api/admin/login | python3.11 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
curl -s -X POST -H 'Content-Type: application/json' -H "X-Admin-Token: $T" -d '{"name":"tank_warning"}' localhost:5197/api/admin/event
curl -s -X POST -H 'Content-Type: application/json' -H "X-Admin-Token: $T" -d '{"moisturePct":20}' localhost:5197/api/admin/sim
curl -s -X POST -H "X-Admin-Token: $T" localhost:5197/api/admin/reset   # alles zurück auf echt/Werkseinstellung
# Admin-PIN am echten Gerät setzen (die Datei ist gitignored, NIE committen; Repo ist öffentlich):
cp firmware/topf/config.local.h.example firmware/topf/config.local.h   # dann dort ADMIN_PIN ändern (4–8 Ziffern)
# Firmware (arduino-cli, ESP32-Core 3.3.x, FQBN esp32:esp32:XIAO_ESP32S3)
# (verifiziert) Kompilieren; partitions.csv im Sketch gibt 4,87 MB LittleFS, Details in docs/hardware.md
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3:CDCOnBoot=cdc,PartitionScheme=default_8MB --warnings default firmware/topf
# (verifiziert) LittleFS-Image bauen, schreibt nichts aufs Gerät (liest firmware/data/ -> firmware/build/littlefs.bin)
scripts/flash.sh build-fs
# Flashen NICHT ohne ausdrückliche Bestätigung und Gerät am USB (Port prüfen, war /dev/cu.usbmodem101):
#   scripts/flash.sh fs|fw|all <port>    # fragt zusätzlich "JA" ab; bisher nie ausgeführt
```

## Fallstricke (aus dem bisherigen Projektverlauf)
- Arduino IDE zeigt den XIAO fälschlich als „Ozobot DRVKit“ (gleiche USB-ID). Board per FQBN wählen.
- Serielle Ausgabe: `arduino-cli monitor` beendet sich sofort; Alternative: `stty` + `cat` auf `/dev/cu.usbmodem*`. pyserial ist nicht installiert.
- Python: `python3.11` verwenden; PIL ist nicht verfügbar.
- Leuchtstäbe sind runde WS2812B-Module (GRB). Mit PL9823 wäre RGB nötig. Nie LEDs anschließen, ohne die Pins zu messen.
- LED-Stromlimit: FastLED `setMaxPowerInVoltsAndMilliamps(5, 500)` beibehalten; Pumpe und volle LED-Helligkeit nicht gleichzeitig.
- Hotspot hat kein Internet: Google Fonts & Co. funktionieren nicht, alles lokal bündeln.
- (erledigt) BrowserRouter bricht beim Reload auf dem ESP (404) → HashRouter nutzen.
- `Serial` geht nur über USB, wenn beim Compile `CDCOnBoot=cdc` gesetzt ist (siehe Befehl oben).
- `POST`-Bodies der API brauchen `Content-Type: application/json`, sonst sieht der WebServer den Body nicht.
- Der Lite hat **keinen** Temperatur- und keinen Luftfeuchte-Sensor.
- **API v1.1 / Firmware 0.2.0 (nicht am Gerät getestet):** Der Topf hat keine Uhr; die App sendet die Handy-Zeit (`POST /api/time`, `useTopf()` macht das selbst), nach Stromverlust ist sie weg und der Lichtplan läuft als „immer an“. `ML_PER_SECOND` (config.h, 10 ml/s aus dem Legacy-Sketch) muss mit einem Messbecher kalibriert werden (Taster kurz = 6 s). Gießen ist gegen schnelle Wiederholung gesichert (keine Verlängerung, 5 s Pause, 240 ml je 10 min, `429`); ein langsamer Client im offenen Hotspot kann `loop()` bis 5 s bremsen, die Pumpe schaltet über den Failsafe-Timer trotzdem ab (Details `docs/hardware.md`).

- **Admin-Modus v1.2 / Firmware 0.3.0 (nicht am Gerät getestet):** Details in `docs/admin-modus.md`, `docs/api.md`, `docs/hardware.md`. Die PIN steht **nur** in `firmware/topf/config.local.h` (gitignored); ohne die Datei gilt `0000` mit Warnung auf der seriellen Schnittstelle. Der Arduino-Core definiert das Makro `HEX` – nie als Variablennamen verwenden. Im Sim-Modus gießt die Automatik nicht (Sicherheitsregel). `moisturePct` bleibt bei simuliertem Sensorausfall eine Zahl, die App prüft `moistureValid`. Die Admin-Oberfläche baut AD-UI mit `useAdmin()` aus `app/src/api/useAdmin.ts` und den Funktionen in `client.ts`.

- Schrift: **Inter** als Variable Font aus `@fontsource-variable/inter` (eigene `@font-face` in `app/src/index.css`, Familienname `Inter`, 100–900, latin + latin-ext, woff2). Kein Google-Fonts-Import. Manrope und Helvetica Neue (Lizenz) werden nicht verwendet.
- Bilder im Code ohne führenden Slash (`monstera.webp`), da `base: './'` und die App immer unter `/` liegt. CSS-`url('/shapes.webp')` schreibt Vite automatisch um.
- `check-offline.sh` whitelistet nur inerte Strings (w3.org-Namespaces, react.dev/errors, reactrouter.com-Hinweistexte, `http://localhost`, tailwindcss.com-Lizenzkommentar).
- Vite-Config: Mock-API ist als Kommentar vorbereitet (`// import { mockApi } from './vite.mock'`, `// mockApi()`), der Supervisor schaltet sie beim Merge ein.
- `oxlint` meldet eine bestehende Warnung (`Math.random` in `HalfCircleGrid.tsx`), kein Fehler.

## Frontend-Struktur (Fundament E0, 2026-12-15)
Alles unter `app/src/`. Neue Seiten füllen nur **vorhandene Seitendateien**, `router.tsx` bleibt unverändert.

| Was | Wo |
|---|---|
| Routen (eine Zeile je Route, alphabetisch, ALLE aus `docs/design-gap.md` 5.1–5.3, HashRouter in `App.tsx`) | `router.tsx` (Komponente `AppRoutes`) |
| Seiten (derzeit Platzhalter mit Figma-Node-ID) | `pages/monitoring/*` (E1), `pages/regulation/*`, `pages/demo/*` (E2), `pages/onboarding/*`, `pages/intro/*`, `pages/RootRedirect.tsx` (E3) |
| Seitenrahmen mit Live-Aktivität, Tab-Leiste, Titel, Zurück | `components/layout/AppShell.tsx` (Props: `title`, `back`, `action`, `tone`, `liveIsland`, `tabBar`, `titleSize`) |
| Bausteine | `components/layout/{TabBar,LiveIsland,Placeholder}.tsx`, `components/ui/{BackButton,Card,Button,Toggle,Chip,PageTitle}.tsx` |
| Farben/Radien/Typo/Schatten/Übergänge | `colors.css` (Variablen, Dark unter `[data-theme="dark"]`, **nicht aktiv**), `index.css` (`@theme`) |
| Gerätedaten | `hooks/useDeviceState.ts` (`useDeviceState()`), `hooks/DeviceStateProvider.tsx` (EIN Polling), dünne Hülle um `api/useTopf.ts` |
| Beschriftungen | `lib/labels.ts` (`LABELS`, `SETTING_TITLES`, …) |
| Schwellen/Formatierer | `lib/health.ts` (≥ 70 stabil, 40–69 Hinweis, < 40 kritisch; Tank < 30 % „fast leer“), `lib/format.ts` |

**Neue Seite anlegen** (Beispiel `pages/monitoring/Tank.tsx`): Platzhalter durch Inhalt ersetzen, Datei- und Komponentenname beibehalten:
```tsx
export default function Tank() {
  const { state, offline } = useDeviceState()
  return <AppShell back tone="card" title={'Füllstand\nWassertank'}>…</AppShell>
}
```
Karten stehen mit `px-[17px]` Seitenrand in einem Container (Karte setzt keinen Außenabstand); Detailseiten `tone="card"`, Übersichten `tone="bg"`; Onboarding/Intro `tabBar={false} liveIsland={false}`.

**`lib/labels.ts` (wichtig):** Die ehrlichen Lite-Namen stehen nur dort. „Luftfeuchtigkeit“ (Figma) heißt in der App **Bodenfeuchte** (echter Sensor, Regler = Gießschwelle), „Temperatur“ heißt **Gerätetemperatur** mit Chip **„Demo“** (Chip-Temperatur, Regler nur Demo). Seiten importieren `LABELS`/`SETTING_TITLES`/`SETTING_CHIPS`, schreiben die Wörter nie selbst aus. Einmal ändern = überall geändert.

**Dark-Theme:** Tokens sind vorbereitet (`[data-theme="dark"]` in `colors.css`), aber nicht aktiviert, kein Umschalter (Nutzerentscheidung: später). Farb-Utilities: `bg-bg`, `bg-card`, `bg-surface` (= Variable `--white`), `text-ink`, `text-primary`, `bg-secondary`, `bg-mint`, Signalfarben `bg-humidity|tank|temp|danger|coral|light-fill` usw. Alte Namen (`bg-tertiary`, `bg-quaternary`, `text-text-*`) bleiben nur für die Übernahme-Seiten.

**Uhrzeit:** `DeviceStateProvider` schickt einmalig beim ersten erfolgreichen Abruf `POST /api/time` (`{epochMs, utcOffsetMin}`, `api/client.ts: sendTime`). Fehler werden still ignoriert, bis Agent F den Endpunkt ergänzt (Vertrag: `docs/api.md`).

**Zustände ansehen (nur Dev-Server):** `http://localhost:5173/?mock=stabil|warnung|kritisch|offline#/monitoring` überlagert Gesundheit/Tank/Offline in `useDeviceState` (`hooks/deviceStateMock.ts`); im Build entfällt der Code.

**Alte Übernahme-Seiten:** `pages/home/Home.tsx` und `regulation/detail/{Slider.tsx,settings.ts}` sind nicht mehr geroutet und dienen E1/E2 als Vorlage (jeweils löschen, wenn übernommen). Der alte Inhalt von `Regulation.tsx`/`RegulationDetail.tsx` steht in `git show cea533b:app/src/pages/regulation/…`. Die alten Onboarding-Seiten (`pages/onboarding/steps/*`, `Onboarding.tsx`) und das Monstera-Foto sind durch E3 entfernt; übrig sind `components/layout/MainLayout.tsx` und `components/ui/circles/*` (Halbkreis-Muster als CSS, vom Onboarding nicht mehr genutzt; die Seiten verwenden das Bauhaus-Bild).

### Regulation (E2, 2026-12-15)
Dateien: `pages/regulation/{Regulation,Watering}.tsx`, `pages/regulation/detail/RegulationDetail.tsx` (eine Datei, Prop `settingKey`), `pages/demo/DemoSettings.tsx`; Bausteine `components/regulation/{Regler,MiniRegler,ReglerTrack,ReglerIcons,useRegler,ModeSwitch,LightSwitch,WaterButton,SettingRow,useWatering}`, Helfer `lib/regulation.ts` (Stufen, Zeitformat, „vor 2 Std.“), `lib/regulationDemo.ts` (Demo-Schalter „Sprühnebel“, `localStorage`).
- **Regler:** `kind` `light|humidity|temperature` (= `rimlight|moisture|temperature`). Antippen einer der 5 Zonen setzt eine Stufe (20/40/60/80/100 %, Temperatur 15/20/25/30/35°), Ziehen setzt stufenlos (Pointer Events, ab 6 px Bewegung), Pfeiltasten ±1 (Umschalt ±10). `useRegler` sendet höchstens EINE Anfrage gleichzeitig (der neueste Wert wartet) und zeigt bis zum Ende den lokalen Wert, sonst springt der Regler durch späte Antworten zurück.
- **Semantik `rimlight.auto`, `light.enabled`, „Licht ein/aus“ (einheitlich, beantwortet die offene Frage von Agent F):**
  - `rimlight.auto` ist der Schalter Automatik/Manuell (`ModeSwitch`). `true` = Leuchtstäbe folgen dem **Lichtplan** (`state.light`), `false` = **Manuell**: dauerhaft an mit der Helligkeit des Reglers, der Plan wird ignoriert (Firmware: `staebeAn = !auto || hwLightOn()`).
  - `light.enabled` ist nur der **Lichtplan an/aus** (Zeitsteuerung). `false` heißt NICHT „Licht aus“, sondern „kein Zeitplan, die Stäbe sind im Automatikmodus immer an“. Der Schalter dafür („Lichtplan“) und die Zeiten `fromMin`/`toMin` (`<input type="time">`, `setLight`) stehen **nur im Automatikmodus** in der Karte „Lichtzeiten“ auf `/regulation/rimlight`. Anzeige „08:00 – 20:00“ aus `state.light` (Übersicht, Heute-Karte); bei `enabled=false` oder von = bis steht „ganztägig“.
  - Der Figma-Schalter „Licht ein“ (Manuell) setzt deshalb **nicht** `light.enabled` (das hätte im Manuellmodus keine Wirkung am Topf), sondern `rimlight.value = 0` (aus) bzw. den zuletzt gemerkten Wert (an). Im Automatikmodus zeigt die Zeile „Pflanzenlicht an/aus“ nur `light.on` (Planphase), ohne Schalter.
  - In Automatik ist der Regler sichtbar, aber nicht bedienbar (Figma). Der Sollwert (Helligkeit, Gießschwelle) ändert sich nur im Modus Manuell.
- **Bodenfeuchte:** Regler = Gießschwelle, `auto` = der Topf gießt selbst (gleiches Feld wie der Schalter „Automatisch gießen“ auf `/regulation/watering`). Daneben steht die echte Messung („aktuelle Bodenfeuchte: 54 %“). **Gerätetemperatur:** Regler nur Demo, Chip „Demo“, keine Wirkung.
- **Gießen (`useWatering`):** Der Hook ruft `startWater()`/`stopWater()` aus `api/client` selbst auf (nicht `water()` aus `useTopf`), weil dieses Fehler schluckt und die Statuscodes für die Meldungen gebraucht werden (409 „Tank ist leer“, 429 „Bitte kurz warten“); danach `refresh()`. Zustände: Ruhe, Läuft (Fortschritt aus `pumpRemainingS`, Tippen stoppt), Fertig (3 s nach Pumpenende), gesperrt (`waterLockS`), Tank leer (< 60 ml), offline. „Sprühnebel“ ist eine reine Demo mit Chip, ohne Gerät.
- **`/demo`:** nur Zahnrad in Regulation (kein Tab). Enthält den Demo-Schalter Sprühnebel, die Zeile „Admin-Modus“ (`/admin`, Seiten kommen vom Agenten AD-UI) und Sprünge zu vorhandenen Seiten. Kein Dark-Schalter, keine Zeilen „Muster beim Scrollen“/„Überspringen-Button“ (gibt es nicht). Sprünge, die einen simulierten Zustand brauchen (Tank fast leer, Pflanze kritisch, Push, offline), fehlen bis zum Admin-Modus.

**Onboarding und Intro (E3, 2026-12-15):** Ablauf `/` → (erster Start) `/onboarding` → `connect` → `plant` → `plant/confirm` → `water` → `config` → `done` → `/intro` → `/monitoring`; bei Fehlern `/onboarding/not-found`.
- **Erststart-Flag:** `lib/onboarding.ts` (`localStorage`-Schlüssel `onboarded` = `'1'`, gewählte Pflanze `onboarding.plant`). `pages/RootRedirect.tsx`: Flag fehlt → `/onboarding`, sonst `/intro`. Das Flag setzen Abschluss (`Config`, `Done`) und **Überspringen** (führt wie im Design zum Intro, nicht zu „fertig“). **`resetOnboarding()`** löscht Flag und Pflanze (für Vorführungen; der Admin-Modus ruft sie auf, danach `navigate('/')`). Zum Testen im Browser: `localStorage.removeItem('onboarded')`.
- **Bausteine** in `components/onboarding/`: `OnboardingFrame` (Rahmen ohne Tab-Leiste/Insel, Kopfzeile Überspringen + Zähler bei y = 62, `backdrop` für Muster/Kreise, `skipPlacement`), `OnboardingTitle`, `StepList`, `ProgressBarButton` („Weiter“/„Wartet...“), `OptionCard` (Radio), `TipRow`, `Pattern` (Bauhaus-Bild `bauhaus-dunkel.webp`/`bauhaus-hell.webp` in `public/`, Lage wie im Figma, mittig ausgerichtet). Seiten ordnen unten ausgerichtete Elemente mit `mt-auto mb-[…]` an (Maße aus dem 402 × 874-Frame, von oben bzw. von unten gemessen).
- **Verbindung echt:** `Connect` wertet `useDeviceState()` aus (verbunden = `state !== null && !offline`); danach haken die drei Schritte im Abstand von 0,5 s ab, nach 10 s ohne Verbindung → `not-found` (`CONNECT_TIMEOUT_MS`). Zum Ansehen: `?mock=offline#/onboarding/connect`.
- **Konfiguration:** „Einrichtung abschließen“ schreibt `setLight({enabled, 08:00–20:00})` und `setSetting('rimlight'|'moisture'|'temperature', {auto})` (Automatik = alle drei `auto: true`). Ist der Topf nicht erreichbar, geht es zu `not-found` statt zu „fertig“.
- **Wasser:** reine Anleitung mit Auto-Schritten; „Tank gefüllt? Als voll melden“ ruft erst nach einer zweiten Bestätigung `refill()` auf (nie automatisch).
- **Intro:** Balken füllt sich bis `health` (Farbe nach Stand der Pflanze), dann `/monitoring`; ohne Verbindung nach 5 s „Topf offline“ und weiter (Monitoring zeigt den Offline-Zustand).
- **Schrift:** Die Titel/Schritte in Helvetica Neue Bold sind in Figma ≈ 10 % schmaler als Inter. Auf den Onboarding-Seiten ist die Laufweite deshalb auf −0,05 … −0,065 em gesetzt, damit Zeilenbreiten und Umbrüche zum Design passen (Kopfzeile bei 402 px gegen die Figma-PNGs gemessen).
- **Adresse:** Der Hinweis auf der Fehlerseite nennt `192.168.4.1` ohne `http://`, weil `scripts/check-offline.sh` jede `http(s)://`-Zeichenkette im Build beanstandet.

### Monitoring (E1, `agent/e1-monitoring`)
Seiten `pages/monitoring/*`, Bausteine `components/monitoring/*` (`RingGauge`, `TubeGauge`, `MetricCard`, `LightBars`, `DayCard`, `FactorRow`, `TipCard`, `OfflineBanner`, `NotificationItem`, `NotificationBanner`, `MonitoringShell` = `AppShell` + Banner + Auswertung der Zustandswechsel, `WideButton`, `HealthHistory`, `HistoryChart`).
- **Logik** (alles reine Funktionen, leicht änderbar): `lib/monitoringScores.ts` (Faktoren Wasser/Licht/Gerätetemp./Bodenfeuchte, Idealbereich = Gießschwelle bis 70 %, Tipps), `lib/monitoringLight.ts` (Lichtplan -> Tagesdarstellung), `lib/events.ts` (Mitteilungen), `lib/monitoringHistory.ts` + `hooks/monitoring*.ts` (App-Verlauf), `lib/monitoringFormat.ts`.
- **Mitteilungen:** `diffEvents()` vergleicht einen gespeicherten Schnappschuss mit dem neuen Zustand (Tank niedrig/aufgefüllt, kritisch/wieder stabil, offline/online, gegossen, Lichtphase). Speicher `localStorage` (`gt.events` max. 50, `gt.events.snapshot`, `gt.events.readAt`, `gt.notify.tank`). Es laufen nur Seiten unter `/monitoring` (`MonitoringShell` -> `useMonitoringTracker`); der Schnappschuss holt Wechsel nach. Besser wäre einmal global in `App.tsx` (nicht E1-Bereich). Das State-Feld `notice` (`{seq,kind}`) steht noch nicht in `docs/api.md` und wird ignoriert.
- **Verlauf:** Healthbar 7 Tage = Tagesmittel in `gt.health.days`; Bodenfeuchte = `GET /api/history` (4 h), sonst `gt.moisture.log` (alle 5 min, 48 Punkte). Beides ist App-Sammlung und wird so beschriftet, nicht als Sensorhistorie.
- **Lichtzyklus:** Der Topf kennt nur einen täglichen Plan (`state.light`); alle sieben Tage zeigen denselben Plan. Plan aus = graue Säulen „Keine Zeitangaben“.
- **Tank:** „noch X Gießvorgänge“ = `floor(tankMl / portionMl)` (Schätzung, Tank wird berechnet). Warnung bei `isTankLow()` (< 30 %, wie die Live-Aktivität). „Jetzt Wasser auffüllen“ fragt zur Sicherheit zweimal (setzt den Tank per `refill()` auf voll).
- Vorschau: `?mock=stabil|warnung|kritisch|offline#/monitoring`; beim Wechsel zwischen Vorschauen entstehen echte Mitteilungen (Banner). Zum Zurücksetzen `localStorage.clear()`.

## Nächste Schritte (Stand 2026-12-15, Übergabe wegen Claude-Limit)

**Auf `main` gemerged und geprüft:** App-Fundament, Monitoring (E1), Regulation (E2), Onboarding/Intro (E3), API v1.2 inkl. Admin-Modus-Firmware (AD-FW), Web-Build, Firmware-Basis. Prüfbefehle siehe „Befehle“ (tsc, lint, `scripts/build-web.sh`, `scripts/check-offline.sh`, `arduino-cli compile …`, Host-Tests in `firmware/test/`).

**Zum Zeitpunkt der Übergabe liefen noch zwei Agenten (Branches können bereits auf origin liegen):**
1. `agent/ad-ui` – Admin-Oberfläche (`/admin` PIN-Seite, `/admin/panel`, globaler „Demo-Modus aktiv“-Chip in `LiveIsland`).
2. `agent/p1-polish` – Nacharbeit: Mitteilungen app-weit statt nur unter `/monitoring`, Offline-Hinweise auf Detailseiten, TabBar aktiv auf `/demo`/`/admin*`, Aufräumen (`MainLayout`, `components/ui/circles`, `shapes.webp`), `docs/qa.md` mit Figma-Vergleich.
Falls die Branches existieren: `git fetch origin && git log origin/main..origin/agent/ad-ui --oneline`, dann mergen (`git merge origin/agent/ad-ui`), Konflikte lösen (meist nur `TASKS.md`/`HANDOVER.md`: beide Seiten behalten), danach alle Prüfungen laufen lassen und pushen. Existiert ein Branch nicht oder ist unvollständig, die Aufgabe aus `TASKS.md` neu angehen.

**Danach offen (Reihenfolge):**
1. **QA-Admin** (`docs/qa.md`): 3 Fehl-PINs → Sperre, Token-Ablauf, Presets, Limits unter Simulation, Mock gegen `docs/api.md` v1.2, `git log -p | grep -i pin` (keine echte PIN im öffentlichen Repo).
2. **Doku:** `docs/demo-ablauf.md` (Schritt für Schritt für die Vorführung), `README.md` ausbauen (Screenshots optional, Repo ist öffentlich).
3. **Übergabetest:** frischer `git clone` in leeren Ordner, nur nach HANDOVER.md bauen (`app` + Firmware kompilieren).
4. **Gerät (nur mit ausdrücklicher Freigabe des Nutzers, XIAO am USB):** erst `cp firmware/topf/config.local.h.example firmware/topf/config.local.h` und eigene `ADMIN_PIN` (optional `AP_PASSWORD`) setzen, dann `scripts/flash.sh` (Warnhinweise lesen; es ist noch NIE gegen das Gerät gelaufen). Danach prüfen: Hotspot `Gruener-Topf`, Captive-Portal auf Android/iOS, App-Auslieferung aus LittleFS, LED-Flackern bei WLAN, Pumpe mit Failsafe, `ML_PER_SECOND` mit Messbecher kalibrieren (Standard 10 ml/s ist ein Startwert), Gießbudget 240 ml/10 min.
5. Release-Tag setzen.

**Offene Entscheidungen des Nutzers:** Hotspot-Passwort (aktuell offen), Gießbudget für die Vorführung (240 ml je 10 min = 4 Portionen), Healthbar-Zwischenstufe (aktuell 40–69 % „Hinweis“, mattes Koralle), Dark-Theme (bewusst später), Figma-Screens bleiben im öffentlichen Repo (`docs/figma-screens/`).

**Nutzer-Entscheidungen, nicht ändern:** Repo bleibt **öffentlich**; Schrift Inter lokal; „Bodenfeuchte“ und „Gerätetemperatur (Demo)“ statt Luftfeuchte/Temperatur; Handy-Uhrzeit darf an den Topf; Hardware-Sicherheit (Pumpenlimit 10 s, Mindestpause, LED-Limit) gilt immer, auch im Admin-Modus.

**Prompt für die nächste Claude-Instanz:**
> Lies `HANDOVER.md`, `TASKS.md` und `AGENTS.md` im Repo `~/gruener-topf` (github.com/jogamer777/gruener-topf) und arbeite nach „Nächste Schritte“ weiter. Antworte auf Deutsch. Du bist Supervisor und delegierst parallel an Subagenten (eigene Worktrees/Branches). Nichts am Gerät ohne ausdrückliche Freigabe. Browser nur über gstack `/browse`.

## Datenschutz
Nichts Persönliches ins Repo (Name, E-Mail, Passwörter, Chatdateien, Tokens). Details in `AGENTS.md`.
