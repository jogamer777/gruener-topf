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
LED-Strom: `FastLED.setMaxPowerInVoltsAndMilliamps(5, 500)`. Während die Pumpe läuft, wird die LED-Helligkeit (Ring und Stäbe) auf 40 % (102/255) begrenzt.
Taster-Gießen unterliegt denselben Sperren wie die API (Mindestpause, Gießbudget, siehe unten); ist es gesperrt, zeigt der Ring 5 s den Füllstand.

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
- Einstellungen am Lite (ehrlich, was wirklich etwas bewirkt):
  - `rimlight.value`: Helligkeit der **Leuchtstäbe** (D8) in %. Der **LED-Ring (D5) bleibt Tank-/Statusanzeige** mit fester Helligkeit (`RING_BRIGHTNESS`, 255). Das entspricht dem Vorschlag in `docs/design-gap.md`, Abschnitt 3 (Punkt 4); bisher skalierte `rimlight` den Ring mit. Gesamthelligkeit und Strom bleiben durch das FastLED-Limit (5 V, 500 mA) und die 40-%-Grenze bei laufender Pumpe begrenzt.
  - `rimlight.auto`: **wirkt jetzt.** `true` = Stäbe folgen dem Lichtplan (außerhalb der Lichtphase aus), `false` = dauerhaft an mit `rimlight.value` (0 = aus). Solange die Uhrzeit nicht gesetzt ist, ist der Plan „immer an“.
  - `moisture.value`: Schwelle in %, unter der die Erde als trocken gilt (Ring orange, Auto-Gießen). In der App die „Luftfeuchtigkeit“ aus dem Design (der Lite misst nur die Bodenfeuchte). `moisture.auto = true` (Standard, wie Legacy) schaltet das automatische Gießen ein (eine Portion, Pause `PAUSE_MS` 20 min), `false` aus.
  - `temperature.value` / `temperature.auto`: **nur gespeichert, ohne jede Wirkung** (keine Heizung/Kühlung); `auto` hat keine Funktion. `tempC` ist die **Chip-Temperatur** (`temperatureRead()`), kein Raumklima und in der App als „Gerätetemperatur · Demo“ zu kennzeichnen.
- **Uhrzeit:** Der Topf hat keine RTC und kein Internet. Die App sendet bei jedem Verbinden `POST /api/time` (`epochMs`, `utcOffsetMin`); die Firmware setzt die Systemzeit per `settimeofday()` und merkt sich den Offset im RAM. Nach Stromverlust ist die Zeit weg (`timeSet:false`), bis die App sie erneut sendet; der Quarz des ESP32 driftet nur Sekunden pro Tag. Sommer-/Winterzeit steckt im Offset der App.
- **Lichtplan:** ein täglicher Zeitraum (`light.fromMin`…`toMin`, lokale Minuten, auch über Mitternacht, Standard 08:00–20:00) mit `enabled`; gespeichert in `Preferences` (`lie`, `lif`, `lit`). Ohne bekannte Uhrzeit oder bei `enabled:false` gilt „immer an“. Einen Wochenplan gibt es im Gerät nicht (die App rechnet die Wochenansicht aus dem Tagesplan).
- **Tank und Portion:** 400 ml Tank (`TANK_ML`), 60 ml pro Gießvorgang (`PORTION_ML`), beides in `config.h` und als `tankCapacityMl`/`portionMl` im State. Die Laufzeit kommt aus der Förderleistung `ML_PER_SECOND` (Legacy-Wert **10 ml/s**, also 6 s je Portion). `POST /api/water` ohne Body gießt eine Portion, `seconds` (v1) bleibt möglich. Eine `static_assert` in `config.h` bricht den Build ab, wenn eine Portion länger als `MAX_PUMPZEIT_MS` (10 s) dauern würde.
  **Kalibrieren:** Taster kurz (6 s pumpen), Menge in einem Messbecher auffangen, ml durch 6 teilen, Ergebnis als `ML_PER_SECOND` eintragen. Der Tank wird weiter nur berechnet (Laufzeit × `ML_PER_SECOND`), nicht gemessen; „Tank wieder voll“ per App oder Taster (2 s).
- **Kurzzeitverlauf (RAM, `GET /api/history`):** Bodenfeuchte alle 5 min in einem Ringpuffer mit 48 Werten (48 Bytes, 4 h) und die letzten 8 Gießvorgänge (je 8 Bytes). Nach einem Neustart leer. Alles Längere sammelt die App in `localStorage` (siehe `docs/api.md`).
- `health` = `round(0,7 · min(100, moisturePct · 100 / moisture.value) + 0,3 · tankPct)`.
- Gespeichert wird in `Preferences` (Namespace `topf`): `tank` (Legacy-Schlüssel), `rl/rla`, `mo/moa`, `te/tea`, Lichtplan `lie/lif/lit`, Kalibrierung (v1.2) `cdry`, `cwet`, `mlps`, `ledma` (Gießschwelle = `mo`). **Nicht** gespeichert (nur RAM, bewusst, Flash-Verschleiß): Uhrzeit, Verlauf, Gießprotokoll, Gießbudget, Admin-Simulation, Tokens, PIN-Sperre.

## Admin-Modus und Sicherheit (v1.2, Firmware 0.3.0)

Konzept: `docs/admin-modus.md`, Vertrag: `docs/api.md` (Abschnitt „Admin-Modus“). Dateien: `admin_auth.h` (PIN, Sperre, Tokens), `sim.h` (Simulation, Presets, Kalibrierungsgrenzen), `logic.h` (Bodenfeuchte aus Rohwert, Health, Auto-Gießen-Regel), Handler in `api.cpp`, Anwendung in `hardware.cpp`. Alles Rechnerische ist ohne Arduino gebaut und per Host-Test geprüft (`firmware/test/admin_test.cpp`).

### Die ehrliche Sicherheitsbeschreibung

- **Das WLAN ist offen, HTTP ist unverschlüsselt.** PIN und Token gehen im Klartext durch die Luft; wer im Funkbereich mitliest oder sich mit dem Hotspot verbindet, kann sie sehen. Die PIN ist ein **Demo-Schutz gegen versehentliches Verstellen** (Besucher, die „mal auf Admin tippen“), **kein** Schutz gegen Angreifer. Wer Admin-Rechte erlangt, kann Kalibrierung und Anzeige verstellen, aber **nicht** die Pumpen-Sicherheit aushebeln (siehe unten).
- Ein Hotspot-Passwort (`AP_PASSWORD` in `config.local.h`, mindestens 8 Zeichen) verschlüsselt den Funkverkehr (WPA2) und ist die einzige echte Verbesserung; bewusst nicht Standard, weil die Vorführung ohne Eingabe funktionieren soll (Entscheidung steht aus).
- **Die PIN steht nicht im Repo (öffentlich!).** Sie liegt in `firmware/topf/config.local.h` (gitignored). Einrichten:
  ```bash
  cp firmware/topf/config.local.h.example firmware/topf/config.local.h
  # dann in config.local.h die PIN ändern (4–8 Ziffern) und neu kompilieren/flashen
  ```
  Fehlt die Datei, gilt die Standard-PIN `0000` und die Firmware gibt beim Start auf der seriellen Schnittstelle eine **Warnung** aus (ohne die PIN auszugeben). Eine ungültige PIN (nicht 4–8 Ziffern) bricht den Build per `static_assert` ab. Die PIN landet im Flash-Image des Geräts (nicht verschlüsselt); den Flash nicht weitergeben, wenn die PIN geheim bleiben soll.
- **PIN-Prüfung:** Vergleich in konstanter Zeit (`constTimeEquals`, feste Vergleichslänge). Nach **3 Fehlversuchen** gilt eine Sperre von **30 s** für das ganze Gerät (der Zähler ist global, nicht je Client; die dritte falsche PIN antwortet schon mit `423`). Eine Sperre und der Zähler liegen im RAM, ein Neustart hebt sie auf (wer den Stecker ziehen kann, hat ohnehin physischen Zugriff).
- **Token:** 16 Byte aus `esp_random()` (echter Zufall, solange das WLAN-Funkmodul läuft), als 32 Hex-Zeichen, nur im RAM, **30 min** ab Login gültig (feste Frist), höchstens **2 gleichzeitig** (ein dritter Login verdrängt den ältesten), Vergleich in konstanter Zeit. Der Header `X-Admin-Token` wird dafür vom `WebServer` gesammelt (`collectHeaders`).
- **Keine Geheimnisse in Logs:** PIN und Token werden nie auf `Serial` ausgegeben. Es erscheinen nur Ereignisse wie „Admin: Login“, „falsche PIN“, „gesperrt“, „Ereignis tank_warning“.

### Hardware-Sicherheit gilt unverändert auch im Admin-Modus

- Pumpen-Zeitlimit **10 s** je Lauf, Failsafe-Timer, **Mindestpause 5 s**, **Gießbudget 240 ml / 10 min** und `409` bei leerem Tank gelten für jeden Aufruf. Es gibt **keinen** Admin-Endpunkt, der die Pumpe startet, verlängert oder diese Grenzen umgeht; die Presets (`watered` usw.) pumpen nie.
- **Auto-Gießen ist im Sim-Modus gesperrt** (Sicherheitsregel): Solange irgendein Faktor simuliert ist (`sim.active`), gießt die Automatik nicht von selbst (`logic::autoWaterAllowed`, im Host-Test abgesichert). Hintergrund: Eine simulierte trockene Erde darf nie die echte Pumpe auslösen. Außerdem entscheidet die Automatik ohnehin nur nach **echten** Werten. Manuelles Gießen (App, Taster) bleibt mit allen Limits möglich. Nach `reset` (`sim`) arbeitet die Automatik wieder.
- **Tank:** Für Laufzeit und Trockenlaufschutz zählt der **kleinere** von echtem (berechnetem) und simuliertem Tank. Ein simulierter Tank kann das Gießen nur sperren, nie freigeben. Beim Gießen sinkt auch der simulierte Tank mit.
- **LED-Stromlimit:** FastLED `setMaxPowerInVoltsAndMilliamps(5, ledMaxMa)`; `ledMaxMa` ist über die Kalibrierung auf 50–**500** mA begrenzt (harte Obergrenze `LED_MA_HARD_MAX`), Standard 500. Der **LED-Test** (`POST /api/admin/led-test`) läuft nicht blockierend, höchstens 5 s (`static_assert` in `config.h`), mit 40 % Helligkeit, und endet sofort, sobald die Pumpe läuft; er startet nicht, solange sie läuft.
- **Kalibrierung klemmt:** Trocken-/Nass-Rohwert 0–4095 mit mindestens 200 Abstand, `mlPerSecond` 2–20 (die Portion bleibt auf 10 s begrenzt, ein kleiner Wert liefert dann weniger als 60 ml), Gießschwelle 0–100. Ungültige Kombinationen werden abgelehnt (`400`), nichts wird übernommen. Eine zu hoch eingestellte Förderleistung (`mlPerSecond`) verkürzt die Laufzeit und streckt damit rechnerisch Gießbudget und Tank: Der Wert muss mit einem Messbecher stimmen (siehe Kalibrieren oben).
- **Simulation nur im RAM:** Sie überlebt keinen Neustart, die Kalibrierung schon. Die LED-Anzeige (Ring-Farben, Tank-Füllstand, Lichtplan) folgt den simulierten Werten, damit Ereignisse am Gerät sichtbar sind: Ring rot = Tank leer, violett = Sensor offline, orange = Erde trocken (schneller bei Health < 40), gelb = Tank unter 30 %, grün = alles gut.

## Pumpensicherheit

- Jeder Pumpenlauf ist auf **10 s** begrenzt (`MAX_PUMPZEIT_MS`, Legacy: 15 s) und auf die Restmenge im (berechneten) Tank.
- Zusätzlich ein unabhängiger `esp_timer` als Failsafe (schaltet 300 ms nach Ablauf hart ab, auch wenn `loop()` hängt).
- Stopp per API (`/api/water/stop`) oder Tastendruck. Der Tank (400 ml) ist **berechnet** (Pumpzeit × `ML_PER_SECOND`), nicht gemessen.
- `loop()` blockiert nie: Sensor (20 Messwerte im 5-ms-Takt), Taster, Pumpe, LED-Animation und Webserver laufen als Zustandsautomaten.
- **Schutz der offenen API** (der Hotspot hat kein Passwort, jeder im WLAN kann `POST /api/water` senden):
  - Läuft die Pumpe schon, **verlängert** ein weiterer Aufruf sie nicht mehr (v1 setzte die Restzeit neu, mit vielen Aufrufen lief die Pumpe dann dauerhaft). Das Limit von 10 s pro Lauf gilt damit auch bei beliebig vielen schnellen Requests.
  - **Mindestpause 5 s** nach jedem Pumpenende (`WATER_MIN_PAUSE_MS`), für App, Taster und Automatik.
  - **Gießbudget:** App und Taster zusammen höchstens 240 ml je 10 min (`WATER_BUDGET_ML`, `WATER_BUDGET_WINDOW_MS`, füllt sich gleichmäßig auf, bei Stopp wird nur die tatsächlich gepumpte Menge angerechnet). Das sind 4 Portionen am Stück, danach eine Portion je 2,5 min. Die Automatik hat ihre eigene Pause (20 min). Eine Sperre meldet die API mit `429`, `Retry-After` und `waterLockS`. In der Vorführung reicht das Budget für viele Gießvorgänge hintereinander; wer mehr braucht, erhöht die Konstanten in `config.h`.
  - Der Tank begrenzt die Gesamtmenge zusätzlich (leer = `409`).
  - **POST-Body höchstens 512 Bytes** (`MAX_BODY_BYTES`), sonst `413`.
- **Restrisiko, bewusst nicht gelöst:** Der Arduino-`WebServer` liest den Body vollständig ein, bevor ein Handler läuft, und wartet dabei bis zu 5 s auf langsame Clients. Ein böswilliger Client im Hotspot kann `loop()` (Webserver, LEDs, Taster) damit kurz bremsen; die **Pumpe schaltet trotzdem sicher ab** (Failsafe-Timer ist unabhängig von `loop()`). Das Limit von 512 Bytes greift erst nach dem Einlesen und schützt die Auswertung, nicht den Empfang. Gegenmaßnahmen wären ein Hotspot-Passwort (`AP_PASSWORD`, Entscheidung: bleibt offen) oder ein asynchroner Server (zusätzliche Bibliothek).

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

Verbrauch beim letzten Build (Stand dieser Doku, Firmware 0.3.0):

| Bereich | Belegt | Maximum |
| --- | --- | --- |
| Programmspeicher | 1 022 936 Bytes (30 %) | 3 342 336 Bytes |
| RAM (globale Variablen) | 48 152 Bytes (14 %) | 327 680 Bytes |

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

- Verifiziert: Kompilieren ohne Fehler und ohne Warnungen im eigenen Code (Stand v1.3 / fw 0.4.0: 1 028 204 Bytes Programm, 48 248 Bytes RAM; v1.2 hatte 1 022 936 / 48 152; auch mit einer lokalen `config.local.h`, und der Build bricht bei ungültiger PIN ab); reine Logik (`firmware/topf/logic.h`: Zeitumrechnung, Lichtplan über Mitternacht, Klemmen, Gießgrenzen, Ringpuffer) per Host-Test `firmware/test/logic_test.cpp`; Admin-Logik (`admin_auth.h`, `sim.h`: Sperre nach 3 Fehlversuchen, Token-Ablauf und -Limit, Klemmen, Presets, `null`-Rückfall, Auto-Gießen-Sperre) per Host-Test `firmware/test/admin_test.cpp` (v1.3: 3258 Prüfungen, inkl. Ring-Anzeige `sim::ringMode` und jedes Preset nach jedem anderen); Partitionstabelle landet im Build (`partitions.csv`, Offsets wie oben); `mklittlefs` baut ein Image der richtigen Größe (5 111 808 Bytes) aus einem Dummy-Ordner; JSON-Hilfsfunktionen am Host getestet.
- **Geflasht:** v1.3 / fw 0.4.0 am 2026-12-15 (Firmware + LittleFS, Hashes verifiziert). Die Punkte unten sind damit prüfbar, aber noch nicht geprüft.
- **Nicht** auf dem Gerät getestet (Flashen ist ohne Bestätigung verboten): WLAN/Captive-Portal, Auslieferung aus LittleFS, Pumpe/Failsafe-Timer, LEDs (FastLED mit aktivem WLAN, getrennte Helligkeit von Ring und Stäben), Taster, Serial-Ausgabe, Chip-Temperatur, `settimeofday()` und die Zeitumrechnung am echten Chip, Lichtplan-Schaltpunkte, Gießsperren (`429`) und `ML_PER_SECOND` gegen die echte Pumpe (Kalibrierung ausstehend). Zusätzlich **nicht** am Gerät getestet (v1.2): das Sammeln des Headers `X-Admin-Token` im `WebServer`, alle `/api/admin/*`-Handler, `esp_random()`-Token, die Sperre und der Token-Ablauf in der Praxis, LED-Test und die neuen Ring-Farben (violett/gelb/Blitz), Kalibrierung in `Preferences` und der Neustart mit gespeicherter Kalibrierung.
