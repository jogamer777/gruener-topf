# Grüner Topf

Smarter Pflanztopf als Schulprojekt. Der Topf (XIAO ESP32-S3) spannt ein WLAN auf, liefert die App selbst aus und steuert Pumpe und Beleuchtung.

Ein Handy verbindet sich mit dem WLAN `Gruener-Topf` und öffnet die App über das Captive-Portal oder die Adresse `192.168.4.1`. Es braucht keinen Router und kein Internet: Schriften, Bilder und Skripte liegen alle im Flash des Topfs.

**Status:** in Entwicklung. App, Firmware und Admin-Modus sind gebaut und mit Mock-API und Host-Tests geprüft. **Am echten Gerät ist die neue Firmware noch nicht getestet** (siehe `docs/hardware.md`, „Status der Prüfungen“). Offene Aufgaben stehen in `TASKS.md`.

## Funktionsumfang

| Bereich | Was die App kann |
| --- | --- |
| **Monitoring** | Healthbar (aus Bodenfeuchte und Tank), Bodenfeuchte (echter Sensor), Wassertank (aus der Pumpzeit berechnet), Lichtzyklus, Gerätetemperatur (Chip-Temperatur, als Demo gekennzeichnet), Mitteilungen mit Banner, Live-Aktivität, Verlauf (in der App gesammelt) |
| **Regulation** | Leuchtstäbe (Helligkeit, Automatik nach Lichtplan oder Manuell), Gießschwelle und automatisches Gießen, Lichtzeiten, Gießen per Knopf (eine Portion = 60 ml) |
| **Onboarding** | Einrichtung beim ersten Start: Verbinden, Pflanze wählen, Wasser einfüllen, Betriebsart, danach Intro und Monitoring |
| **Admin-Modus** | Für Vorführungen, mit PIN: Werte simulieren, Ereignisse auslösen (Tank Warnung, Pflanze kritisch, Sensor offline …), Kalibrierung, LED-Test, Einrichtung neu starten |

Am Topf selbst:

- **LED-Ring** (15 LEDs) zeigt Tank und Zustand: grün = gut, gelb = Tank fast leer, orange = Erde trocken, rot = Tank leer, violett = Sensor offline.
- **Leuchtstäbe** (4 LEDs) sind das Pflanzenlicht.
- **Taster:** kurz = einmal gießen (läuft die Pumpe: Stopp), 2 s halten = „Tank ist wieder voll“.
- **Pumpensicherheit**, auch im Admin-Modus: höchstens 10 s je Lauf, 5 s Pause, Gießbudget 240 ml je 10 min, Stopp bei leerem Tank, unabhängiger Failsafe-Timer.

Ehrliche Grenzen des Lite-Geräts: Es gibt keinen Temperatur- und keinen Luftfeuchte-Sensor, keine Uhr (die App sendet die Handy-Zeit) und keine Tankmessung (der Tank wird berechnet).

## Verzeichnisstruktur

```
app/              Web-App: React, TypeScript, Vite, Tailwind, react-router (HashRouter), Design aus Figma
  src/pages/      Seiten: onboarding, intro, monitoring, regulation, demo, admin
  vite.mock.ts    Mock-API für die Entwicklung ohne Hardware (nur im Dev-Server)
firmware/
  topf/           ESP32-S3-Firmware: Hotspot, Webserver, API, Hardware, Admin-Modus, partitions.csv
  test/           Host-Tests der reinen Logik (ohne Gerät)
  legacy/         frühere Firmware ohne WLAN (Referenz)
  data/           Build-Ausgabe der App (gzip) für LittleFS, gitignored
docs/             API-Vertrag, Design, Hardware, Admin-Modus, Demo-Ablauf
scripts/          dev.sh, build-web.sh, check-offline.sh, flash.sh, qa-admin.mjs
```

## Schnellstart Entwicklung (ohne Hardware)

Voraussetzung: Node.js mit npm.

```bash
./scripts/dev.sh              # Dev-Server mit Mock-API, Port 5173 (installiert beim ersten Mal die Pakete)
```

Danach im Browser `localhost:5173` öffnen (am besten in Handy-Breite, 390 px).

- Die **Mock-API** bildet alle Endpunkte aus `docs/api.md` im Speicher nach: Sensorwerte, Pumpe, Tank, Uhrzeit, Lichtplan, Gießsperren und den Admin-Modus.
- **Test-PIN `0000` gilt nur im Mock.** Am Gerät gilt die PIN aus `firmware/topf/config.local.h` (siehe unten).
- Zustände ansehen: `localhost:5173/?mock=stabil|warnung|kritisch|offline#/monitoring`.
- Onboarding erneut sehen: im Browser `localStorage.removeItem('onboarded')` oder im Admin-Panel „Einrichtung neu starten“.

Prüfungen der App:

```bash
cd app && npm ci && npx tsc -b && npm run lint && npm run build
```

## Build für den ESP

Benötigt: `arduino-cli` mit ESP32-Core `esp32:esp32` 3.3.x und der Bibliothek FastLED 3.9.x. Details zu Pins, Partitionen und Werkzeugen stehen in `docs/hardware.md`.

```bash
# 1. App bauen: npm ci + lint + build, gzip nach firmware/data/ (Budget 1,5 MB, sonst Abbruch)
bash scripts/build-web.sh

# 2. Prüfen, dass der Build keine Internet-Adressen braucht (der Hotspot hat kein Internet)
bash scripts/check-offline.sh

# 3. Firmware kompilieren
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3:CDCOnBoot=cdc,PartitionScheme=default_8MB --warnings default firmware/topf

# 4. LittleFS-Image aus firmware/data/ bauen (schreibt nichts aufs Gerät)
scripts/flash.sh build-fs
```

Host-Tests der Firmware-Logik (ohne Gerät):

```bash
c++ -std=c++17 -Wall -Wextra -o /tmp/logic_test firmware/test/logic_test.cpp && /tmp/logic_test
c++ -std=c++17 -Wall -Wextra -o /tmp/admin_test firmware/test/admin_test.cpp && /tmp/admin_test
```

**Flashen** (Gerät am USB, Port angeben): `scripts/flash.sh fs|fw|all <Port>`. Das Skript schreibt in den Flash des Geräts und fragt vorher eine Bestätigung ab. Es ist am echten Gerät **noch nie gelaufen**; vor dem ersten Einsatz die Hinweise im Skript und in `docs/hardware.md` lesen. Das Skript sucht `mklittlefs` und `esptool` im Werkzeugordner des installierten ESP32-Cores (Standardort unter macOS).

## Admin-PIN (wichtig, das Repo ist öffentlich)

Die PIN für den Admin-Modus steht **nicht** im Repo. Sie liegt in `firmware/topf/config.local.h`. Die Datei ist gitignored und darf **nie** committet werden.

```bash
cp firmware/topf/config.local.h.example firmware/topf/config.local.h
# dann in config.local.h ADMIN_PIN ändern (4–8 Ziffern), danach kompilieren und flashen
```

- Fehlt die Datei, gilt am Gerät die Standard-PIN `0000` und die Firmware warnt auf der seriellen Schnittstelle. Diese PIN ist öffentlich bekannt. Auch den Testwert aus `firmware/test/admin_test.cpp` nicht als echte PIN nehmen.
- Eine ungültige PIN (nicht 4–8 Ziffern) bricht den Build ab.
- Nach 3 falschen PINs ist der Login 30 s gesperrt.
- Ehrlich: Das WLAN ist offen und HTTP unverschlüsselt. Die PIN schützt nur vor versehentlichem Verstellen, nicht vor Angreifern. Die Pumpensicherheit lässt sich auch mit PIN nicht umgehen.

## Dokumentation

| Datei | Inhalt |
| --- | --- |
| [`docs/demo-ablauf.md`](docs/demo-ablauf.md) | Schritt-für-Schritt-Anleitung für die Vorführung, mit Notfällen |
| [`docs/admin-modus.md`](docs/admin-modus.md) | Konzept und Sicherheitsmodell des Admin-Modus |
| [`docs/api.md`](docs/api.md) | Vertrag zwischen App und Firmware (REST-API, v1.2) |
| [`docs/hardware.md`](docs/hardware.md) | Pins, Hotspot, Pumpensicherheit, Partitionen, Compile und Flashen, Prüfstatus |
| [`docs/design-spec.md`](docs/design-spec.md) | Design aus Figma: Farben, Komponenten, Screens |
| [`docs/design-gap.md`](docs/design-gap.md) | Abgleich Design und Gerät, was der Lite wirklich kann |
| [`docs/qa.md`](docs/qa.md) | Prüfprotokoll (bisher ohne Gerät) |
| [`HANDOVER.md`](HANDOVER.md) | aktueller Stand, Befehle, Fallstricke |
| [`TASKS.md`](TASKS.md) | Aufgabenliste |
| [`AGENTS.md`](AGENTS.md) | Arbeitsregeln für Mitwirkende und Agenten |
