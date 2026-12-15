# TASKS.md – Aufgabenliste (nach jedem Schritt aktualisieren, committen, pushen)

Legende: `[ ]` offen · `[~]` in Arbeit (Agent nennen) · `[x]` fertig

## Phase 0 – Supervisor
- [x] ZIP in `app/` übernommen, Git-Repo initialisiert
- [x] AGENTS.md, TASKS.md, HANDOVER.md, README.md, .gitignore
- [x] GitHub-Repo `gruener-topf` (privat) angelegt, erster Push
- [x] Figma-Connector angemeldet (fileKey fI7bHVW920mVlGl7Mq4WWr, Seite 259:2)

## Phase 1 – parallel (unabhängig voneinander)
- [ ] **A Design-Analyst:** Figma lesen → `docs/design-spec.md` (Tokens, Screens, Komponenten, Abstände), Lückenliste gegenüber `app/`
- [x] **B API/Vertrag:** `docs/api.md`, TS-Typen `app/src/api/types.ts`, Mock-Server im Vite-Dev (`app/vite.mock.ts`), `scripts/dev.sh`
- [ ] **C Firmware-Basis:** `firmware/topf/` (AP `Gruener-Topf`, DNS-Captive-Portal, WebServer, LittleFS, `/api/state` mit echten Sensorwerten), `arduino-cli compile` für `esp32:esp32:XIAO_ESP32S3`
- [x] **D Web-Build:** HashRouter, lokale Schrift (Manrope woff2), Bilder verkleinern (monstera.png 1,8 MB), gzip-Build nach `firmware/data/`, Größenbudget-Check, `scripts/build-web.sh`

## Phase 2 – parallel (baut auf A + B auf)
- [ ] **E1 Frontend Home:** Live-Daten (Healthbar, Temperatur, Tank) per Polling
- [ ] **E2 Frontend Regulation:** Slider/Detail mit POST an `/api/settings`
- [ ] **E3 Frontend Onboarding:** Verbindungs- und Wasserschritt echt anbinden, fehlende Screens aus Figma
- [ ] **F Firmware-Steuerung:** `/api/settings`, `/api/water` (Zeitlimit), LED-Modi, `Preferences`

## Phase 3
- [ ] **G QA:** `/browse` bei 390 px, Vergleich mit Figma, Lint/Typecheck/Build, Firmware-Compile → `docs/qa.md`
- [ ] **H Doku:** `HANDOVER.md` final, `docs/demo-ablauf.md`, `docs/hardware.md`, README

## Phase 4 – Supervisor
- [ ] Merge aller Branches nach `main`, Gesamtbuild
- [ ] `scripts/flash.sh` (nur nach Bestätigung am Gerät ausführen)
- [ ] Übergabetest: frischer `git clone` + HANDOVER.md → Build klappt
- [ ] Release-Tag

## Merge-Hinweise
- **B → D (`app/vite.config.ts`):** Mock-API einbinden: oben `import { mockApi } from './vite.mock.ts'` und im `plugins`-Array `mockApi()` ergänzen (nur Dev, `apply: 'serve'`). Danach sind `app/vite.mock.config.ts` und der `--config`-Teil in `scripts/dev.sh` überflüssig.
- **B → D (`app/tsconfig.node.json`):** `include` um `vite.mock.ts` (und `vite.mock.config.ts`) erweitern, damit `tsc -b` sie mitprüft (benötigt `@types/node`, ist vorhanden).
- **B → E (Frontend):** Hook `useTopf()` aus `app/src/api/useTopf.ts` nutzen (Polling 2 s, `offline`, optimistisches `setSetting`).

## Offene Entscheidungen
- Funktion von „Temperatur“ und „Luftfeuchtigkeit“ am Lite (kein Temp-/Luftfeuchte-Sensor): Vorschlag Rimlight → LED-Helligkeit, „Luftfeuchtigkeit“ → Bodenfeuchte-Sollwert, Temperatur → Chip-Temperatur oder „Demo“-Kennzeichnung
- Hotspot-Passwort ja/nein
- Vorführtermin (alter Stand: Montag 10:00)
