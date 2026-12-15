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
firmware/topf/  ESP-Sketch: topf.ino, hardware.*, net.*, api.*, config.h, partitions.csv (Basis fertig, nicht auf dem Gerät getestet)
firmware/legacy/Topf_Lite.ino   bisherige Firmware ohne WLAN (Referenz für Pin-, Pumpen-, Tank-Logik)
firmware/data/  Build-Ausgabe der App (gzip), gitignored
docs/           api.md, design-spec.md, hardware.md, demo-ablauf.md, qa.md
scripts/        build-web.sh, flash.sh, dev.sh
```

## Befehle (bitte ergänzen, sobald verifiziert)
```bash
# App
cd app && npm ci && npm run dev        # Entwicklung (später mit Mock-API)
cd app && npm run lint && npm run build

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
- BrowserRouter bricht beim Reload auf dem ESP (404) → HashRouter nutzen.
- `Serial` geht nur über USB, wenn beim Compile `CDCOnBoot=cdc` gesetzt ist (siehe Befehl oben).
- `POST`-Bodies der API brauchen `Content-Type: application/json`, sonst sieht der WebServer den Body nicht.
- Der Lite hat **keinen** Temperatur- und keinen Luftfeuchte-Sensor.

## Nächste Schritte
Siehe `TASKS.md`. Phase 0 (Repo, Gerüst) abgeschlossen, Phase 1 (Agenten A–D parallel) startet danach.

## Datenschutz
Nichts Persönliches ins Repo (Name, E-Mail, Passwörter, Chatdateien, Tokens). Details in `AGENTS.md`.
