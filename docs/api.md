# API-Vertrag App ⇄ Firmware (v1.1)

Dieser Vertrag gilt zwischen der React-App (`app/src/api/**`) und der ESP-Firmware (`firmware/topf/**`).
Änderungen zuerst hier, dann im Code, und in `TASKS.md` vermerken.

**v1.1 ist rückwärtskompatibel zu v1:** Es kommen nur neue Felder und Endpunkte dazu, kein v1-Feld ändert seine Bedeutung. Eine App, die nur v1 kennt, funktioniert weiter. Ausnahmen mit Verhaltensänderung (Gießen) stehen bei `POST /api/water`.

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
| Authentifizierung | keine (Demo-Gerät im offenen Hotspot; jeder im WLAN kann steuern, deshalb die Gießgrenzen unten) |
| Body-Größe | höchstens 512 Bytes (v1.1), sonst `413` |

Zahlen sind JSON-Zahlen. Felder mit Prozentwerten sind ganzzahlig und liegen in 0–100.

## Endpunkte

### `GET /api/state`

Liefert den kompletten Zustand.

```json
{
  "fw": "0.2.0",
  "uptimeS": 1234,
  "moisturePct": 62,
  "rawMoisture": 2210,
  "tankMl": 340,
  "tankCapacityMl": 400,
  "portionMl": 60,
  "tankPct": 85,
  "tempC": 24.3,
  "tempSource": "chip",
  "health": 88,
  "pumpOn": false,
  "pumpRemainingS": 0,
  "waterLockS": 0,
  "lastWateredAgoMin": 125,
  "lastWateredMl": 60,
  "timeSet": true,
  "localMinutes": 785,
  "light": { "enabled": true, "fromMin": 480, "toMin": 1200, "on": true },
  "settings": {
    "rimlight":    { "value": 60, "auto": true },
    "moisture":    { "value": 35, "auto": true },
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
| `tankCapacityMl` | number | Tankgröße in ml. Am Lite **400** (nutzbare Menge im Tankeinsatz, nicht die 0,9 l aus dem Figma-Design) |
| `portionMl` | number | *(v1.1)* Menge pro Gießvorgang in ml. Am Lite **60** (nicht die 150 ml aus dem Design) |
| `tankPct` | int 0–100 | `tankMl / tankCapacityMl` |
| `tempC` | number oder `null` | Temperatur in °C; `null`, wenn es keinen Wert gibt |
| `tempSource` | `"chip"` oder `"none"` | Der Lite hat keinen Temperatursensor: `"chip"` = Chip-Temperatur (nur grober Näherungswert), `"none"` = kein Wert (`tempC` dann `null`) |
| `health` | int 0–100 | Pflanzen-Gesundheit, von der Firmware aus Feuchte und Tank abgeleitet |
| `pumpOn` | bool | Pumpe läuft gerade |
| `pumpRemainingS` | int | *(v1.1)* Restlaufzeit der Pumpe in Sekunden (aufgerundet, 0 wenn sie aus ist), für den Fortschritt „Pumpe läuft …“ |
| `waterLockS` | int | *(v1.1)* Sekunden, bis wieder gegossen werden darf (Mindestpause und Gießbudget, siehe `POST /api/water`); 0 = jetzt möglich |
| `lastWateredAgoMin` | int oder `null` | *(v1.1)* Minuten seit dem letzten Gießen (Pumpenende, egal ob App, Taster oder Automatik). `null` = seit dem Einschalten noch nicht gegossen (der Wert überlebt keinen Neustart, siehe unten) |
| `lastWateredMl` | int oder `null` | *(v1.1)* Menge des letzten Gießens in ml (aus der tatsächlichen Laufzeit berechnet), `null` wie oben |
| `timeSet` | bool | *(v1.1)* `true`, sobald die App seit dem Einschalten per `POST /api/time` die Uhrzeit gesetzt hat |
| `localMinutes` | int 0–1439 oder `null` | *(v1.1)* Aktuelle lokale Uhrzeit des Geräts in Minuten seit Mitternacht; `null`, wenn `timeSet` `false` ist |
| `light` | object | *(v1.1)* Lichtplan der Leuchtstäbe, siehe unten |
| `settings` | object | Einstellungen, siehe unten |

#### Einstellungen (`settings`)

Jede Einstellung hat `{ "value": int, "auto": bool }`. `auto: true` bedeutet, die Firmware regelt selbst; `value` bleibt dann der Sollwert.

| Schlüssel | Bedeutung am Lite | Bereich |
| --- | --- | --- |
| `rimlight` | Helligkeit der **Leuchtstäbe** in % (der LED-Ring bleibt Tank-/Statusanzeige mit fester Helligkeit). `auto: true` = Stäbe folgen dem Lichtplan, `auto: false` = dauerhaft an (manuell, `value` 0 = aus) | 0–100 |
| `moisture` | **Bodenfeuchte-Schwelle** in %: unter diesem Wert gilt die Erde als trocken (LED orange). `auto: true` = der Topf gießt dann selbst eine Portion (mit Pause), `auto: false` = nur auf Befehl/Taster. In der App ist das die „Luftfeuchtigkeit“ aus dem Design (der Lite hat keinen Luftfeuchtesensor). Standard 35 | 0–100 |
| `temperature` | Soll-Temperatur in °C. **Nur gespeichert, ohne Wirkung** (keine Heizung/Kühlung). `tempC` ist die Chip-Temperatur des Geräts, nicht das Raumklima; `auto` hat hier keine Funktion | 10–35 |

#### Lichtplan (`light`, v1.1)

Ein täglicher Zeitraum im Gerät (kein Wochenplan). Alle Zeiten sind **lokale Minuten seit Mitternacht** (0–1439); 08:00 = `480`, 20:00 = `1200`.

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `enabled` | bool | Plan aktiv. `false` = die Leuchtstäbe haben keine Zeitsteuerung (`on` ist dann immer `true`). Standard `true` |
| `fromMin` | int 0–1439 | Beginn der Lichtphase, Standard `480` (08:00) |
| `toMin` | int 0–1439 | Ende der Lichtphase (exklusiv), Standard `1200` (20:00) |
| `on` | bool | **Lichtphase gerade aktiv** (reine Planfrage, unabhängig von Helligkeit und `rimlight.auto`). `true`, wenn `enabled` `false` ist, wenn `timeSet` `false` ist („immer an“, bis die Uhrzeit bekannt ist) oder wenn `localMinutes` im Zeitraum liegt |

Regeln:
- Liegt `fromMin` hinter `toMin`, geht die Lichtphase über Mitternacht (22:00–06:00 = `1320`, `360`: an von 22:00 bis 05:59).
- `fromMin == toMin` bedeutet „ganztägig Licht“ (`on` immer `true`).
- Die Dunkelphase ist der Rest des Tages (`toMin` bis `fromMin`); die App berechnet daraus Wochenansicht und Dauer. Das Gerät kennt keine einzelnen Wochentage.

**Wirkung am Gerät:** Die Leuchtstäbe (D8) leuchten, wenn `rimlight.auto == true` und `light.on == true`, oder wenn `rimlight.auto == false` (dann **manuell**, Plan ignoriert), jeweils mit der Helligkeit `rimlight.value` in %. Der LED-Ring (Tank-/Statusanzeige) ist davon unabhängig und hat eine feste Helligkeit.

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

### `POST /api/time` (v1.1)

Setzt die Uhrzeit des Geräts. Der Topf hat keine Uhr und im Hotspot kein Internet; die App sendet deshalb die Handy-Uhrzeit.

Body: `{ "epochMs": 1765800000000, "utcOffsetMin": 60 }`

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `epochMs` | number | UTC-Zeit in Millisekunden seit 1970 (`Date.now()`). Gültig: 2020-01-01 bis 2100-01-01, sonst `400` |
| `utcOffsetMin` | number | Abstand der Handy-Ortszeit zu UTC in Minuten **östlich positiv** (`-new Date().getTimezoneOffset()`, Deutschland Winter `60`, Sommer `120`). Wird auf ganze Zahlen gerundet und auf −720…840 begrenzt |

- Antwort `200`: der **neue komplette State** (`timeSet: true`, `localMinutes` gesetzt).
- `epochMs` oder `utcOffsetMin` fehlt oder ist keine Zahl: `400`.
- Die Zeit liegt nur im RAM. **Nach einem Neustart ist sie weg** (`timeSet: false`); der Lichtplan läuft dann wie „immer an“, bis die App erneut sendet. Die App soll die Zeit bei jedem Verbinden und danach alle paar Minuten (oder wenn `timeSet` `false` ist bzw. `localMinutes` mehr als 2 min von der Handy-Zeit abweicht) senden. Sommer-/Winterzeit liefert die App über `utcOffsetMin`.
- Das Gerät treibt die Zeit selbst mit seinem Quarz weiter (Abweichung im Bereich weniger Sekunden pro Tag).

### `POST /api/light` (v1.1)

Body: Teilmenge von `{ "enabled": bool, "fromMin": int, "toMin": int }`. Nur genannte Felder ändern sich.

```json
{ "fromMin": 480, "toMin": 1200 }
{ "enabled": false }
```

- Antwort `200`: der **neue komplette State**.
- `fromMin`/`toMin` werden auf ganze Zahlen gerundet und serverseitig auf **0–1439 geklemmt** (kein Fehler). `enabled` muss ein Bool, `fromMin`/`toMin` müssen Zahlen sein, sonst `400`. Unbekannte Schlüssel werden ignoriert.
- Der Plan wird in `Preferences` gespeichert und übersteht den Neustart (nur die Uhrzeit nicht).

### `GET /api/history` (v1.1, optional)

Kleiner Kurzzeitverlauf aus dem RAM des Geräts. Er ist **nicht** Teil von `/api/state` (kleiner Poll) und wird von der App nur bei Bedarf geholt (z. B. beim Öffnen der Bodenfeuchte-Seite).

```json
{
  "intervalS": 300,
  "sampleAgoS": 112,
  "moisture": [41, 41, 40, 62, 61],
  "waterings": [ { "agoMin": 125, "ml": 60, "source": "auto" } ]
}
```

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `intervalS` | int | Abstand der Messpunkte, **300** (5 min) |
| `sampleAgoS` | int oder `null` | Sekunden seit dem jüngsten Punkt in `moisture` (`null`, wenn noch keiner da ist) |
| `moisture` | int[] | Bodenfeuchte in % (0–100), **ältester zuerst**, höchstens **48 Punkte (4 h)**. Der jüngste Punkt liegt `sampleAgoS` zurück, davor je `intervalS` |
| `waterings` | object[] | Die letzten bis zu **8** Gießvorgänge, **älteste zuerst**: `agoMin` (Minuten her), `ml` (Menge, aus der Laufzeit berechnet), `source` (`"app"`, `"button"` oder `"auto"`) |

Der Puffer liegt nur im RAM (≈ 100 Bytes) und ist nach einem Neustart leer. Die Messpunkte entstehen alle 5 min aus dem aktuellen Feuchtewert (der Sensor selbst misst alle 5 s).

**Was die App selbst sammelt (`localStorage`, nicht im Gerät):** Alles, was länger als 4 h zurückreicht oder Uhrzeiten braucht, also die 7-Tage-Kurve der Healthbar („+3 % seit letzter Woche“), Mitteilungen/Banner mit Uhrzeit („Pflanze gegossen 14:02“, aus Zustandswechseln von `tankMl`, `lastWateredAgoMin`, `health`), „noch X Tage Wasser“ (aus dem Verbrauch der Gießvorgänge), Wochenansicht des Lichtzyklus (aus `light`, alle Tage gleich) und der Zeitpunkt des letzten erfolgreichen Abrufs für „offline seit …“. Diese Daten gehören nicht in den ESP (RAM, Flash-Verschleiß, keine Uhr) und werden in der UI nicht als Sensorhistorie des Geräts ausgegeben.

### `POST /api/water`

Startet die Pumpe.

Body (v1.1 **optional**): `{}`, leer, oder `{ "seconds": 3 }`.

- **Ohne `seconds` (v1.1, Standard):** genau **eine Portion** (`portionMl` = 60 ml). Die Firmware leitet die Laufzeit daraus ab (`portionMl / ML_PER_SECOND`, mit 10 ml/s also 6 s). Das ist der vorgesehene Aufruf der App.
- **Mit `seconds` (v1, bleibt gültig):** Pumpe läuft so viele Sekunden, aufgerundet auf ganze Sekunden. `seconds` muss eine Zahl > 0 sein, sonst `400`. Die Firmware begrenzt hart auf **maximal 10 s** (größere Werte werden auf 10 gekappt, kein Fehler).
- In jedem Fall gilt: Die Pumpe läuft nie ohne Zeitlimit (nach Ablauf schaltet die Firmware selbst ab, zusätzlich ein unabhängiger Hardware-Timer) und nie länger, als der Tank noch reicht.
- Antwort `200`: `{ "ok": true, "pumpOn": true, "seconds": 6, "ml": 60 }` (`seconds` und `ml` sind die tatsächlich geplante Laufzeit bzw. Menge, v1.1).
- Ist der Tank leer: `409` mit `{ "ok": false, "error": "Tank ist leer" }`.
- **Schutz gegen schnelle Wiederholung (v1.1, Verhaltensänderung gegenüber v1):**
  - Läuft die Pumpe schon, wird der Aufruf **nicht** mehr zu einer Verlängerung: Antwort `200` mit `pumpOn: true`, die Restzeit bleibt unverändert (v1 setzte sie neu, so ließ sich die Pumpe mit vielen Aufrufen dauerhaft laufen lassen).
  - Nach jedem Pumpenende (auch nach `/api/water/stop`) gilt eine **Mindestpause von 5 s**.
  - Zusätzlich gilt ein **Gießbudget** für App und Taster: höchstens 240 ml je 10 min (das Budget füllt sich gleichmäßig wieder auf). Die Automatik (Bodenfeuchte-Schwelle) hat ihre eigene Pause (20 min) und ist davon nicht betroffen.
  - Ist eine Sperre aktiv: `429` mit `Retry-After`-Header und `{ "ok": false, "error": "Bitte kurz warten", "retryAfterS": 4 }`. `waterLockS` im State zeigt dieselbe Restzeit, die App kann den Button damit sperren.
- Während des Gießens sinkt `tankMl` (Schätzung über Förderrate × Laufzeit); der Tank ist **berechnet, nicht gemessen** (siehe `docs/hardware.md`, Kalibrierung `ML_PER_SECOND`).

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
| `400` | Body fehlt (wo er nötig ist), ist kein gültiges JSON oder hat falsche Typen |
| `413` | *(v1.1)* Body größer als 512 Bytes |
| `404` | unbekannter Pfad unter `/api/` |
| `405` | falsche Methode |
| `409` | Aktion im aktuellen Zustand nicht möglich (z. B. Tank leer) |
| `429` | *(v1.1)* Gießen gesperrt (Mindestpause oder Budget), mit `Retry-After` und `retryAfterS` |
| `500` | unerwarteter Fehler |

Erfolgreiche Antworten von `/api/water*` enthalten `ok: true`. Antworten, die den State liefern, enthalten kein `ok`-Feld.

## Statische App und Captive-Portal

- Die Firmware startet den WLAN-Access-Point `Gruener-Topf` (IP `192.168.4.1`) und liefert die App aus LittleFS aus (`/` → `index.html`, Assets gzip-komprimiert, `Content-Encoding: gzip`).
- Die App nutzt `HashRouter` (`/#/...`). Der Server muss deshalb nur `/` und die Assets kennen.
- **Captive-Portal:** Ein DNS-Server beantwortet jede Anfrage mit `192.168.4.1`. Die üblichen Erkennungs-URLs (`/generate_204`, `/gen_204`, `/hotspot-detect.html`, `/library/test/success.html`, `/connecttest.txt`, `/ncsi.txt`, `/fwlink`, `/canonical.html`) werden per `302` auf `http://192.168.4.1/` umgeleitet, damit das Handy beim Verbinden die App automatisch öffnet.
- Unbekannte Pfade, die nicht mit `/api/` beginnen, antworten ebenfalls mit `302` auf `http://192.168.4.1/`. Unbekannte Pfade unter `/api/` antworten mit `404` und JSON-Fehler.
- Das Netz hat **kein Internet**. Manche Handys melden das und wollen zu Mobilfunk wechseln; das ist ein bekannter Effekt und für die Demo unkritisch (Hinweis „Verbunden lassen“ bestätigen).

## Entwicklung ohne Hardware (Mock)

`app/vite.mock.ts` exportiert `mockApi()`, ein Vite-Plugin (`apply: 'serve'`), das alle Endpunkte im Speicher nachbildet: leicht schwankende Sensorwerte, Pumpe schaltet nach `seconds` bzw. nach einer Portion (6 s) selbst ab, Tank sinkt beim Gießen. Der Mock kennt auch Uhrzeit, Lichtplan, `/api/history`, Mindestpause und Gießbudget.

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
- v1.1: Neu `POST /api/time`, `POST /api/light`, `GET /api/history`; neue State-Felder `portionMl`, `pumpRemainingS`, `waterLockS`, `lastWateredAgoMin`, `lastWateredMl`, `timeSet`, `localMinutes`, `light`; `tankCapacityMl` am Lite = 400, `portionMl` = 60; `POST /api/water` ohne Body = eine Portion, Antwort mit `seconds`/`ml`, kein Verlängern bei laufender Pumpe, `429` bei Mindestpause (5 s) und Gießbudget (240 ml / 10 min), `413` bei zu großem Body. Bedeutung von `rimlight` (nur Leuchtstäbe, `auto` = Lichtplan) und `moisture` (Bodenfeuchte-Schwelle) sowie `temperature` (nur gespeichert) präzisiert; `fw` = `0.2.0`.
