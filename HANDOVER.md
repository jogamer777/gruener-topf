# HANDOVER.md – Stand für die nächste Claude-Instanz

*Zuletzt aktualisiert: 2026-12-15 (Phase 0).* Bitte bei jeder größeren Änderung pflegen.

## Worum geht es?
Schulprojekt „Grüner Topf“: smarter Pflanztopf. Das **Lite-Gerät** (XIAO ESP32-S3, bereits gelötet) soll bei der Vorführung ohne Router funktionieren:
Topf = WLAN-Hotspot `Gruener-Topf`, liefert die React-App aus dem Flash (LittleFS) aus, App steuert LEDs und Pumpe per REST-API.
Das Design stammt aus Figma („App Grüner Topf (EDU Version)“, Node `259-2`). Zugang ist über den Figma-Connector des Nutzers (OAuth) – kein Token im Repo.

## Entscheidungen (vom Nutzer bestätigt)
- Repo privat, Name `gruener-topf`.
- Zielhardware: **XIAO ESP32-S3**, Pins: D3 Feuchtesensor (analog), D4 Pumpe (PWM), D5 LED-Ring (15 LEDs, WS2812B/GRB), D8 Leuchtstäbe (4×, GRB), D9 Taster (INPUT_PULLUP).
- Architektur: ESP liefert statische App + kleine REST-API, Polling alle 2 s. Siehe Plan unten.

## Architektur
```
app/            React 19 + TS + Vite 8 + Tailwind 4 + react-router 7 (HashRouter geplant)
firmware/topf/  ESP-Sketch (AP + DNS + WebServer + LittleFS + Hardware-Logik)   [noch leer]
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
cd app && npm ci && npm run dev        # Entwicklung (später mit Mock-API)
cd app && npm run lint && npm run build

# Firmware (arduino-cli, ESP32-Core 3.3.x, FQBN esp32:esp32:XIAO_ESP32S3)
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3 firmware/topf
# Upload (Port am Gerät prüfen, war /dev/cu.usbmodem101): erst nach Bestätigung des Nutzers!
```

## Fallstricke (aus dem bisherigen Projektverlauf)
- Arduino IDE zeigt den XIAO fälschlich als „Ozobot DRVKit“ (gleiche USB-ID). Board per FQBN wählen.
- Serielle Ausgabe: `arduino-cli monitor` beendet sich sofort; Alternative: `stty` + `cat` auf `/dev/cu.usbmodem*`. pyserial ist nicht installiert.
- Python: `python3.11` verwenden; PIL ist nicht verfügbar.
- Leuchtstäbe sind runde WS2812B-Module (GRB). Mit PL9823 wäre RGB nötig. Nie LEDs anschließen, ohne die Pins zu messen.
- LED-Stromlimit: FastLED `setMaxPowerInVoltsAndMilliamps(5, 500)` beibehalten; Pumpe und volle LED-Helligkeit nicht gleichzeitig.
- Hotspot hat kein Internet: Google Fonts & Co. funktionieren nicht, alles lokal bündeln.
- BrowserRouter bricht beim Reload auf dem ESP (404) → HashRouter nutzen.
- Der Lite hat **keinen** Temperatur- und keinen Luftfeuchte-Sensor.

## Nächste Schritte
Siehe `TASKS.md`. Phase 0 (Repo, Gerüst) abgeschlossen, Phase 1: Agent A (Design-Analyse) fertig, siehe `docs/design-spec.md` und `docs/design-gap.md`; B–D laufen parallel.

## Datenschutz
Nichts Persönliches ins Repo (Name, E-Mail, Passwörter, Chatdateien, Tokens). Details in `AGENTS.md`.
