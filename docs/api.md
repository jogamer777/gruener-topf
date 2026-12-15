# API-Vertrag App ⇄ Firmware (v1)

Dieser Vertrag gilt zwischen der React-App (`app/src/api/**`) und der ESP-Firmware (`firmware/topf/**`).
Änderungen zuerst hier, dann im Code, und in `TASKS.md` vermerken.

## Grundlagen

| Thema | Wert |
| --- | --- |
| Hotspot-SSID | `Gruener-Topf` (offen, kein Passwort; Entscheidung steht noch aus, siehe `TASKS.md`) |
| IP des Topfs | `192.168.4.1` (App unter `http://192.168.4.1/`) |
| Basis-URL | relativ, also `/api/...` (App und API kommen vom selben Host) |
| Format | JSON, UTF-8, `Content-Type: application/json` (auch bei Fehlern) |
| Polling | App ruft `GET /api/state` alle **2 s** ab |
| Timeout | App bricht Anfragen nach 4 s ab und zeigt „offline“ |
| CORS | Nur für die Entwicklung nötig (Vite-Mock läuft auf demselben Origin, daher meist gar nicht). Die Firmware darf `Access-Control-Allow-Origin: *` senden, muss aber nicht. |
| Authentifizierung | keine (Demo-Gerät im eigenen Hotspot) |

Zahlen sind JSON-Zahlen. Felder mit Prozentwerten sind ganzzahlig und liegen in 0–100.

## Endpunkte

### `GET /api/state`

Liefert den kompletten Zustand.

```json
{
  "fw": "0.1.0",
  "uptimeS": 1234,
  "moisturePct": 62,
  "rawMoisture": 2210,
  "tankMl": 420.5,
  "tankCapacityMl": 500,
  "tankPct": 84,
  "tempC": 24.3,
  "tempSource": "chip",
  "health": 88,
  "pumpOn": false,
  "settings": {
    "rimlight":    { "value": 60, "auto": false },
    "moisture":    { "value": 50, "auto": true },
    "temperature": { "value": 22, "auto": true }
  }
}
```

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `fw` | string | Firmware-Version |
| `uptimeS` | int | Sekunden seit Start |
| `moisturePct` | int 0–100 | Bodenfeuchte, kalibriert (100 = nass) |
| `rawMoisture` | int | Roh-ADC-Wert des Sensors (für Kalibrierung/Debug) |
| `tankMl` | number | geschätzter Tankinhalt in ml |
| `tankCapacityMl` | number | Tankgröße in ml |
| `tankPct` | int 0–100 | `tankMl / tankCapacityMl` |
| `tempC` | number oder `null` | Temperatur in °C; `null`, wenn es keinen Wert gibt |
| `tempSource` | `"chip"` oder `"none"` | Der Lite hat keinen Temperatursensor: `"chip"` = Chip-Temperatur (nur grober Näherungswert), `"none"` = kein Wert (`tempC` dann `null`) |
| `health` | int 0–100 | Pflanzen-Gesundheit, von der Firmware aus Feuchte und Tank abgeleitet |
| `pumpOn` | bool | Pumpe läuft gerade |
| `settings` | object | Einstellungen, siehe unten |

#### Einstellungen (`settings`)

Jede Einstellung hat `{ "value": int, "auto": bool }`. `auto: true` bedeutet, die Firmware regelt selbst; `value` bleibt dann der Sollwert.

| Schlüssel | Bedeutung am Lite | Bereich |
| --- | --- | --- |
| `rimlight` | Helligkeit der LEDs (Ring und Leuchtstäbe) in % | 0–100 |
| `moisture` | Soll-Bodenfeuchte in % | 0–100 |
| `temperature` | Soll-Temperatur in °C (am Lite nur Anzeige/Demo, ohne Wirkung) | 10–35 |

### `POST /api/settings`

Body: teilweise `settings`-Struktur. Nur die genannten Schlüssel werden geändert; in jedem Schlüssel dürfen `value` und/oder `auto` stehen.

```json
{ "rimlight": { "value": 40 } }
{ "moisture": { "auto": false, "value": 35 } }
```

- Antwort `200`: der **neue komplette State** (wie `GET /api/state`).
- Werte werden serverseitig **auf min/max begrenzt** (kein Fehler) und auf ganze Zahlen gerundet: `rimlight` 0–100, `moisture` 0–100, `temperature` 10–35.
- Unbekannte Schlüssel werden ignoriert. Ein `value`, das keine Zahl ist, oder ein `auto`, das kein bool ist, ergibt `400`.
- Einstellungen sollen den Neustart überstehen (`Preferences`).

### `POST /api/water`

Body: `{ "seconds": 3 }`. Startet die Pumpe für `seconds` Sekunden.

- `seconds` muss eine Zahl > 0 sein. Die Firmware begrenzt hart auf **maximal 10 s** (größere Werte werden auf 10 gekappt, kein Fehler).
- Die Pumpe läuft nie ohne Zeitlimit; nach Ablauf schaltet die Firmware selbst ab.
- Läuft die Pumpe schon, wird die Restzeit auf den neuen Wert gesetzt (nicht addiert).
- Antwort `200`: `{ "ok": true, "pumpOn": true }`.
- Ist der Tank leer: `409` mit `{ "ok": false, "error": "Tank ist leer" }`.
- Während des Gießens sinkt `tankMl` (Schätzung über Förderrate × Laufzeit).

### `POST /api/water/stop`

Kein Body nötig. Stoppt die Pumpe sofort.

- Antwort `200`: `{ "ok": true, "pumpOn": false }` (auch, wenn sie schon aus war).

### `POST /api/tank/refill`

Kein Body nötig. Setzt den Tank auf voll (`tankMl = tankCapacityMl`), z. B. nachdem der Tank von Hand aufgefüllt wurde.

- Antwort `200`: neuer kompletter State.

### Fehler

Fehler haben immer die Form `{ "ok": false, "error": "Text" }` (deutscher Klartext) mit passendem HTTP-Status:

| Status | Wann |
| --- | --- |
| `400` | Body fehlt, ist kein gültiges JSON oder hat falsche Typen |
| `404` | unbekannter Pfad unter `/api/` |
| `405` | falsche Methode |
| `409` | Aktion im aktuellen Zustand nicht möglich (z. B. Tank leer) |
| `500` | unerwarteter Fehler |

Erfolgreiche Antworten von `/api/water*` enthalten `ok: true`. Antworten, die den State liefern, enthalten kein `ok`-Feld.

## Statische App und Captive-Portal

- Die Firmware startet den WLAN-Access-Point `Gruener-Topf` (IP `192.168.4.1`) und liefert die App aus LittleFS aus (`/` → `index.html`, Assets gzip-komprimiert, `Content-Encoding: gzip`).
- Die App nutzt `HashRouter` (`/#/...`). Der Server muss deshalb nur `/` und die Assets kennen.
- **Captive-Portal:** Ein DNS-Server beantwortet jede Anfrage mit `192.168.4.1`. Die üblichen Erkennungs-URLs (`/generate_204`, `/gen_204`, `/hotspot-detect.html`, `/library/test/success.html`, `/connecttest.txt`, `/ncsi.txt`, `/fwlink`, `/canonical.html`) werden per `302` auf `http://192.168.4.1/` umgeleitet, damit das Handy beim Verbinden die App automatisch öffnet.
- Unbekannte Pfade, die nicht mit `/api/` beginnen, antworten ebenfalls mit `302` auf `http://192.168.4.1/`. Unbekannte Pfade unter `/api/` antworten mit `404` und JSON-Fehler.
- Das Netz hat **kein Internet**. Manche Handys melden das und wollen zu Mobilfunk wechseln; das ist ein bekannter Effekt und für die Demo unkritisch (Hinweis „Verbunden lassen“ bestätigen).

## Entwicklung ohne Hardware (Mock)

`app/vite.mock.ts` exportiert `mockApi()`, ein Vite-Plugin (`apply: 'serve'`), das alle Endpunkte im Speicher nachbildet: leicht schwankende Sensorwerte, Pumpe schaltet nach `seconds` selbst ab, Tank sinkt beim Gießen.

Start mit der eigenen Test-Konfiguration (ändert `vite.config.ts` nicht):

```bash
./scripts/dev.sh            # = cd app && npx vite --config vite.mock.config.ts
```

Einbindung in die reguläre `app/vite.config.ts` (gehört Agent D, wird beim Merge ergänzt) – zwei Zeilen:

```ts
import { mockApi } from './vite.mock.ts'        // oben bei den Imports
// ...
plugins: [react(), babel(...), tailwindcss(), mockApi()],   // im plugins-Array
```

Mit `apply: 'serve'` landet der Mock nie im Produktions-Build.

Beispiel:

```bash
curl -s http://localhost:5173/api/state
curl -s -X POST -H 'Content-Type: application/json' -d '{"rimlight":{"value":40}}' http://localhost:5173/api/settings
curl -s -X POST -H 'Content-Type: application/json' -d '{"seconds":3}' http://localhost:5173/api/water
```

## Änderungshistorie

- v1: Erstfassung. Gegenüber dem Entwurf v0 ergänzt: Fehlertabelle, `409` bei leerem Tank, Captive-Portal-Details, Rundung/Begrenzung, `tempSource`-Semantik.
