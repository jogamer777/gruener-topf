# TASKS.md – Aufgabenliste (nach jedem Schritt aktualisieren, committen, pushen)

Legende: `[ ]` offen · `[~]` in Arbeit (Agent nennen) · `[x]` fertig

## Phase 0 – Supervisor
- [x] ZIP in `app/` übernommen, Git-Repo initialisiert
- [x] AGENTS.md, TASKS.md, HANDOVER.md, README.md, .gitignore
- [x] GitHub-Repo `gruener-topf` (privat) angelegt, erster Push
- [x] Figma-Connector angemeldet (fileKey fI7bHVW920mVlGl7Mq4WWr, Seite 259:2)

## Phase 1 – parallel (unabhängig voneinander)
- [x] **A Design-Analyst:** Figma lesen → `docs/design-spec.md` (Tokens, Screens, Komponenten, Abstände), Lückenliste gegenüber `app/`
- [x] **B API/Vertrag:** `docs/api.md`, TS-Typen `app/src/api/types.ts`, Mock-Server im Vite-Dev (`app/vite.mock.ts`), `scripts/dev.sh`
- [x] **C Firmware-Basis:** `firmware/topf/` (AP `Gruener-Topf`, DNS-Captive-Portal, WebServer, LittleFS, `/api/state` mit echten Sensorwerten), `arduino-cli compile` für `esp32:esp32:XIAO_ESP32S3`
- [x] **D Web-Build:** HashRouter, lokale Schrift (Manrope woff2), Bilder verkleinern (monstera.png 1,8 MB), gzip-Build nach `firmware/data/`, Größenbudget-Check, `scripts/build-web.sh`

## Phase 2 – parallel (baut auf A + B auf)
- [x] **Fundament E0** (Agent E0, Branch `agent/e0-foundation`): Voraussetzung für E1–E3
  - [x] Tokens (`colors.css` inkl. Dark vorbereitet, `index.css`), Inter lokal statt Manrope
  - [x] `AppShell`, `TabBar`, `LiveIsland`, `ui/{BackButton,Card,Button,Toggle,Chip,PageTitle}`
  - [x] `useDeviceState` + `DeviceStateProvider` (ein Polling), `sendTime()`-Platzhalter, `lib/health.ts`, `lib/labels.ts`
  - [x] `router.tsx` mit allen Routen und Platzhalterseiten, `Navbar` und Test-Platzhalter entfernt
- [x] **E1 Frontend Home:** Live-Daten (Healthbar, Temperatur, Tank) per Polling
  - [x] E1 Komponenten: `RingGauge`, `TubeGauge`, `MetricCard` (`components/monitoring/`)
  - [x] E1 `/monitoring` Übersicht mit 5 Kacheln, Glocke, Offline-Variante (`259:131`, `2019:716`)
  - [x] E1 `/monitoring/healthbar` stabil + kritisch + Laden-Animation, Verlauf (`259:1439`, `259:1912`)
  - [x] E1 `/monitoring/tank` normal + Warnung (`259:1253`, `259:1344`)
  - [x] E1 `/monitoring/light` Lichtzyklus (`259:945`)
  - [x] E1 `/monitoring/temperature` und `/monitoring/humidity` (Lite: Gerätetemperatur „Demo“, Bodenfeuchte) (`259:1499`, `2017:608`)
  - [x] E1 `/monitoring/notifications` + Push-Banner (`2019:631`, `2019:826`–`2019:1044`)
- [x] **E2 Frontend Regulation:** Slider/Detail mit POST an `/api/settings`
  - [x] E2 Komponenten: `Regler`, `MiniRegler`, `ModeSwitch` (`components/regulation/`)
  - [x] E2 `/regulation` Übersicht mit Mini-Reglern, Heute-Karte, Bewässerungs-Karte (`259:715`)
  - [x] E2 Detailseiten `/regulation/rimlight|moisture|temperature` Manuell/Automatik (`259:325`–`259:807`)
  - [x] E2 `/regulation/watering` Ruhe/Läuft/Fertig (`2016:541`, `2016:610`, `2016:679`)
  - [x] E2 `/demo` Einstellungen (Demo) (`2008:362`)
- [x] **E3 Frontend Onboarding:** Verbindungs- und Wasserschritt echt anbinden, fehlende Screens aus Figma (Branch `agent/e3-onboarding`)
  - [x] E3 Fundament zuerst: durch Fundament E0 erledigt (siehe oben)
  - [x] E3 Onboarding `/onboarding/*`: Start, Verbinden (WLAN statt Bluetooth), Pflanze, Bestätigung, Wasser, Fertig (`259:4`–`259:69`, `261:330`–`261:415`)
  - [x] E3 Konfiguration Automatik/Manuell (`2018:631`, `2018:655`)
  - [x] E3 Topf nicht gefunden (`2018:685`)
  - [x] E3 Intro/Splash `/intro` (`261:429`, `261:436`)
- [x] **F Firmware-Steuerung:** `/api/settings`, `/api/water` (Zeitlimit), LED-Modi, `Preferences` – Branch `agent/f-control`, **Vertrag v1.1** (`docs/api.md`): Uhrzeit vom Handy (`POST /api/time`), Lichtplan (`POST /api/light`), Kurzzeitverlauf (`GET /api/history`), Portion 60 ml / Tank 400 ml, Gießgrenzen (Pause 5 s, Budget 240 ml/10 min, `429`), Host-Test `firmware/test/`. **Am Gerät noch nicht getestet** (siehe `docs/hardware.md`, „Status der Prüfungen“).
  - Frontend (E1–E3): `useTopf()` sendet die Uhrzeit selbst (`sendTime`), bietet `setLight(...)` und `water()` ohne Argument (= eine Portion); Verlauf/Mitteilungen/7-Tage-Kurve sammelt die App in `localStorage`.

## Admin-Modus (PIN) – Wunsch des Nutzers 2026-12-15
Details: `docs/admin-modus.md` (Konzept) und Abschnitt „Admin“ in `docs/api.md` (Vertrag v1.2, kommt von AD-FW).
Reihenfolge: erst F und E0 mergen, dann AD-FW, danach AD-UI (+ Einstieg über E2 `/demo`).
- [x] **AD-FW:** Vertrag v1.2, Firmware (PIN-Login + Token + Sperre, Simulation aller Faktoren, Ereignis-Presets, Kalibrierung), Mock, Host-Tests – Branch `agent/ad-fw`, am Gerät noch nicht getestet
- [x] **AD-UI** (Branch `agent/ad-ui`): `/admin` (PIN-Ziffernblock, Sperr-Countdown) und `/admin/panel` (Ereignisse, Simulation je Faktor, Topf-Aktionen, Kalibrierung, Einrichtung neu starten, „App offline zeigen“), globaler „Demo-Modus aktiv“-Chip unter der Live-Aktivität, `moistureValid` → „Sensor offline“, Einstieg aus `/demo`
- [x] **QA-Admin:** Fehlversuche, Token-Ablauf (Host-Test), Limits unter Simulation, keine PIN im öffentlichen Verlauf → `docs/qa.md`, `scripts/qa-admin.mjs` (37/37 gegen den Mock)
- PIN nie im Repo: `firmware/topf/config.local.h` (gitignored), Vorlage `config.local.h.example`

## Phase 3
- [x] **P1 Polish** (Branch `agent/p1-polish` + Supervisor): Mitteilungen app-weit, Offline-Banner auf Detailseiten, Tab Regulation aktiv auf `/demo`/`/admin*`, Altteile entfernt (`MainLayout`, `ui/circles`, `Placeholder`, `shapes.webp`, alte SVGs)
- [~] **G QA:** Lint/Typecheck/Build/Host-Tests, Admin-Oberfläche und Figma-Vergleich aller 44 Screens erledigt (`docs/qa.md` 3a, A-Befunde behoben bis auf das unscharfe Bauhaus-Muster). Offen: Bauhaus-Muster neu exportieren, C-Entscheidungen aus `docs/qa.md` 3a, echte Handys im Hotspot (Firmware-Compile v1.3 erledigt)
- [~] **H Doku:** `docs/demo-ablauf.md`, README, `docs/qa.md` erledigt; `HANDOVER.md` laufend gepflegt

## Phase 4 – Supervisor
- [x] Merge aller Branches nach `main`, Gesamtbuild (Stand 2026-12-15: P1-Polish, AD-UI)
- [ ] `scripts/flash.sh` (nur nach Bestätigung am Gerät ausführen)
- [ ] Übergabetest: frischer `git clone` + HANDOVER.md → Build klappt
- [ ] Release-Tag

## Merge-Hinweise
- **B → D (`app/vite.config.ts`):** Mock-API einbinden: oben `import { mockApi } from './vite.mock.ts'` und im `plugins`-Array `mockApi()` ergänzen (nur Dev, `apply: 'serve'`). Danach sind `app/vite.mock.config.ts` und der `--config`-Teil in `scripts/dev.sh` überflüssig.
- **B → D (`app/tsconfig.node.json`):** `include` um `vite.mock.ts` (und `vite.mock.config.ts`) erweitern, damit `tsc -b` sie mitprüft (benötigt `@types/node`, ist vorhanden).
- **B → E (Frontend):** Hook `useTopf()` aus `app/src/api/useTopf.ts` nutzen (Polling 2 s, `offline`, optimistisches `setSetting`).

## Offene Entscheidungen
- (entschieden, vom Nutzer) „Luftfeuchtigkeit“ = Bodenfeuchte-Schwelle, „Temperatur“ = Gerätetemperatur (nur Anzeige, `temperature.value` nur gespeichert), Rimlight = Leuchtstäbe; Hotspot bleibt offen; Handy darf die Uhrzeit senden; Tank 400 ml / Portion 60 ml
- Vorführtermin (alter Stand: Montag 10:00)
- [x] **API v1.3 (Ring & Mehrgeräte):** `docs/api.md` zuerst; Schalter „Ring pulsiert bei ‚alles gut‘“ (`config.ringIdlePulse`), „Demo-Hinweis ausblenden“ und „App offline zeigen“ wirken jetzt am Topf für alle Handys (`config.demoHint`/`sim.hint`, Sim-Feld `appOffline`), `ring` im Admin-State, Presets reihenfolgeunabhängig, zufälliger `notice.seq`-Start, Pumpe standardmäßig aus (`pumpEnabled`, Admin-Schalter, nicht gespeichert). Firmware kompiliert, Host-Test 3258/0, QA-Admin 55/55, Zwei- und Drei-Handy-Test gegen den Mock. Am Gerät noch nicht geprüft
