# Hardware und Firmware-Aufbau (Lite-Gerät)

Zielgerät: Seeed **XIAO ESP32-S3** (8 MB Flash), FQBN `esp32:esp32:XIAO_ESP32S3`.
Die Firmware liegt in `firmware/topf/`; die frühere Firmware ohne WLAN (`firmware/legacy/Topf_Lite.ino`) bleibt als Referenz.

## Pins

| Funktion | XIAO-Pin | GPIO | Hinweis |
| --- | --- | --- | --- |
| Bodenfeuchtesensor | D3 | 4 | analog (ADC1, läuft mit WLAN zusammen) |
| Pumpe | D4 | 5 | PWM, `PUMPE_PWM = 150` (Pumpe ist für 3 V gebaut) |
| LED-Ring (15 LEDs) | D5 | 6 | WS2812B, GRB |
| Leuchtstäbe (4 LEDs) | D8 | 7 | runde WS2812B-Module, GRB, parallel geschaltet (zeigen alle dieselbe Farbe) |
| Taster | D9 | 8 | gegen GND, `INPUT_PULLUP` |

Taster: kurz = Vorführ-Gießen (läuft die Pumpe schon: Stopp), 2 s halten = „Tank ist wieder voll“.
LED-Strom: `FastLED.setMaxPowerInVoltsAndMilliamps(5, 500)`. Während die Pumpe läuft, wird die LED-Helligkeit auf 40 % (102/255) begrenzt.

## Hotspot und Netz

| Wert | Einstellung |
| --- | --- |
| SSID | `Gruener-Topf` |
| Passwort | keins (offen). Per `#define AP_PASSWORD "…"` in `config.h` setzbar (mindestens 8 Zeichen, sonst bleibt das WLAN offen) |
| IP | `192.168.4.1`, Netzmaske `255.255.255.0` |
| Kanal / Clients | Kanal 1, höchstens 4 gleichzeitige Clients |
| DNS | `DNSServer` antwortet auf jeden Namen mit `192.168.4.1` (Captive-Portal) |
| Webserver | Arduino-ESP32 `WebServer` auf Port 80, Dateien aus LittleFS |

Captive-Portal-Prüfpfade (`/generate_204`, `/gen_204`, `/hotspot-detect.html`, `/library/test/success.html`, `/connecttest.txt`, `/ncsi.txt`, `/fwlink`, `/redirect`, `/canonical.html`, `/success.txt`) und alle unbekannten Nicht-API-Pfade antworten mit `302` auf `http://192.168.4.1/` (so legt es `docs/api.md` fest). Dateien aus LittleFS werden mit `Content-Encoding: gzip` ausgeliefert, wenn `<datei>.gz` existiert. Ohne App im Flash zeigt `/` eine eingebettete Platzhalterseite mit Link auf `/api/state`.

## API-Umsetzung (siehe `docs/api.md`)

- JSON wird ohne externe Bibliothek gelesen und geschrieben (kleine Hilfsfunktionen in `api.cpp`). `ArduinoJson` ist **nicht** nötig und nicht installiert.
- `POST`-Bodies müssen mit `Content-Type: application/json` gesendet werden (bei `application/x-www-form-urlencoded` landet der Body nicht in `arg("plain")` des `WebServer`).
- Einstellungen am Lite:
  - `rimlight.value`: LED-Helligkeit in % (Ring und Stäbe). `rimlight.auto`: wird gespeichert, ohne weitere Wirkung.
  - `moisture.value`: Schwelle in %, unter der die Erde als trocken gilt (LED orange, Auto-Gießen). `moisture.auto = true` (Standard, wie Legacy) schaltet das automatische Gießen ein, `false` aus.
  - `temperature.value`: Soll-Temperatur, nur gespeichert (kein Aktor). `tempC` ist die **Chip-Temperatur** (`temperatureRead()`), kein Raumklima.
- `health` = `round(0,7 · min(100, moisturePct · 100 / moisture.value) + 0,3 · tankPct)`.
- Gespeichert wird in `Preferences` (Namespace `topf`): `tank` (Legacy-Schlüssel), `rl/rla`, `mo/moa`, `te/tea`.

## Pumpensicherheit

- Jeder Pumpenlauf ist auf **10 s** begrenzt (`MAX_PUMPZEIT_MS`, Legacy: 15 s) und auf die Restmenge im (berechneten) Tank.
- Zusätzlich ein unabhängiger `esp_timer` als Failsafe (schaltet 300 ms nach Ablauf hart ab, auch wenn `loop()` hängt).
- Stopp per API (`/api/water/stop`) oder Tastendruck. Der Tank (400 ml) ist **berechnet** (Pumpzeit × 10 ml/s), nicht gemessen.
- `loop()` blockiert nie: Sensor (20 Messwerte im 5-ms-Takt), Taster, Pumpe, LED-Animation und Webserver laufen als Zustandsautomaten.

## Partitionsschema (Flash 8 MB)

Das Board-Schema `default_8MB` („Default with spiffs 3 MB APP / 1,5 MB SPIFFS“) lässt nur 1,5 MB für Dateien, das Budget für die App ist aber 1,5 MB gzip. Deshalb liegt `firmware/topf/partitions.csv` im Sketch-Ordner; der Arduino-ESP32-Core nimmt sie automatisch statt des gewählten Schemas (Prebuild-Hook in `platform.txt`). Die Option `PartitionScheme=default_8MB` bleibt trotzdem im Befehl, damit die Größenprüfung des Cores (3 MB App) stimmt.

| Name | Typ | Offset | Größe |
| --- | --- | --- | --- |
| nvs | data/nvs | 0x9000 | 0x5000 (20 KB) |
| otadata | data/ota | 0xe000 | 0x2000 |
| app0 | app/ota_0 | 0x10000 | 0x300000 (3 MB) |
| spiffs (LittleFS) | data/spiffs | **0x310000** | **0x4E0000 (4,87 MB = 5 111 808 Bytes)** |
| coredump | data/coredump | 0x7F0000 | 0x10000 |

Die Partition heißt weiterhin `spiffs`; `LittleFS.begin()` findet sie darüber (`LittleFS.begin(true)` formatiert eine leere Partition beim ersten Start).

## Compile-Befehl

```bash
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3:CDCOnBoot=cdc,PartitionScheme=default_8MB --warnings default firmware/topf
```

- `CDCOnBoot=cdc`: `Serial` läuft über den USB-Anschluss (für den seriellen Monitor). Ohne diese Option ginge `Serial` auf UART0-Pins.
- Benötigt: Core `esp32:esp32` 3.3.12, FastLED 3.9.x. Alles Weitere (WebServer, DNSServer, LittleFS, Preferences) gehört zum Core.
- Die Warnungen im Build stammen aus FastLED (`esp_lcd_i80`-Deprecations), nicht aus dem eigenen Code.

Verbrauch beim letzten Build (Stand dieser Doku):

| Bereich | Belegt | Maximum |
| --- | --- | --- |
| Programmspeicher | 1 000 080 Bytes (29 %) | 3 342 336 Bytes |
| RAM (globale Variablen) | 47 784 Bytes (14 %) | 327 680 Bytes |

## LittleFS-Image bauen und flashen (ohne PlatformIO)

Werkzeuge liegen im installierten ESP32-Core:

- `~/Library/Arduino15/packages/esp32/tools/mklittlefs/4.0.2-db0513a/mklittlefs`
- `~/Library/Arduino15/packages/esp32/tools/esptool_py/5.3.1/esptool`

Image bauen (ungefährlich, getestet mit einem Dummy-Ordner):

```bash
mklittlefs -c <ordner> -p 256 -b 4096 -s 0x4E0000 out.bin
mklittlefs -l -s 0x4E0000 out.bin      # Inhalt auflisten
```

Hochladen (**nur nach Bestätigung, Gerät am USB**) übernimmt `scripts/flash.sh`; es liest Offset und Größe aus `firmware/topf/partitions.csv`. Es schreibt im Kern:

```bash
esptool --chip esp32s3 --port <PORT> --baud 921600 write-flash 0x310000 firmware/build/littlefs.bin
```

`scripts/flash.sh build-fs` baut nur das Image aus `firmware/data/` und schreibt nichts aufs Gerät.

## Status der Prüfungen

- Verifiziert: Kompilieren ohne Fehler und ohne Warnungen im eigenen Code; Partitionstabelle landet im Build (`partitions.csv`, Offsets wie oben); `mklittlefs` baut ein Image der richtigen Größe (5 111 808 Bytes) aus einem Dummy-Ordner; JSON-Hilfsfunktionen am Host getestet.
- **Nicht** auf dem Gerät getestet (Flashen ist ohne Bestätigung verboten): WLAN/Captive-Portal, Auslieferung aus LittleFS, Pumpe/Failsafe-Timer, LEDs (FastLED mit aktivem WLAN), Taster, Serial-Ausgabe, Chip-Temperatur.
