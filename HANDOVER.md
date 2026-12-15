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
cd app && npm run preview -- --port 4177   # Build lokal ansehen: http://localhost:4177/#/onboarding/confirmation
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

**Alte Übernahme-Seiten:** `pages/home/Home.tsx`, `pages/onboarding/{Onboarding.tsx,steps/*}`, `regulation/detail/{Slider.tsx,settings.ts}` sind nicht mehr geroutet und dienen E1/E3/E2 als Vorlage (jeweils löschen, wenn übernommen). Der alte Inhalt von `Regulation.tsx`/`RegulationDetail.tsx` steht in `git show cea533b:app/src/pages/regulation/…`.

## Nächste Schritte
Siehe `TASKS.md`. Phase 0 (Repo, Gerüst) abgeschlossen, Phase 1: Agent A (Design-Analyse) fertig, siehe `docs/design-spec.md` und `docs/design-gap.md`; B–D laufen parallel.

## Datenschutz
Nichts Persönliches ins Repo (Name, E-Mail, Passwörter, Chatdateien, Tokens). Details in `AGENTS.md`.
