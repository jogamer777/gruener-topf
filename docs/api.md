# API-Vertrag App ⇄ Firmware (v1.3)

Dieser Vertrag gilt zwischen der React-App (`app/src/api/**`) und der ESP-Firmware (`firmware/topf/**`).
Änderungen zuerst hier, dann im Code, und in `TASKS.md` vermerken.

**v1.2 ist rückwärtskompatibel zu v1.1 und v1:** Es kommen nur neue Felder in `GET /api/state` (`moistureValid`, `sim`, `notice`) und der neue Bereich `/api/admin/*` dazu (siehe „Admin-Modus“ weiter unten, Konzept in `docs/admin-modus.md`). Keine bestehende Bedeutung ändert sich; eine App, die nur v1/v1.1 kennt, funktioniert weiter.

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
| Authentifizierung | keine für `/api/*` außer `/api/admin/*` (Demo-Gerät im offenen Hotspot; jeder im WLAN kann steuern, deshalb die Gießgrenzen unten). `/api/admin/*` verlangt seit v1.2 den Header `X-Admin-Token` (PIN-Login, siehe „Admin-Modus“); das ist ein Demo-Schutz, kein Schutz vor Angreifern im WLAN |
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
  },
  "moistureValid": true,
  "sim": { "active": false, "fields": [] },
  "notice": null
}
```

Alle Werte in `GET /api/state` sind die **wirksamen** Werte: Ist im Admin-Modus ein Faktor simuliert (`sim.active`), steht hier der simulierte Wert (Bodenfeuchte, Tank, Temperatur, Health, Uhrzeit); die echten Werte sieht nur `GET /api/admin/state`.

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
| `pumpEnabled` | bool | *(v1.3)* Pumpe im Admin-Modus freigegeben. **Nach jedem Neustart `false`** (Vorführgerät: gießt nie ungewollt). Bei `false` gießen weder App noch Taster noch Automatik; die App sperrt „Jetzt gießen“ und zeigt „Pumpe ausgeschaltet“. Fehlt das Feld (ältere Firmware), gilt `true` |
| `pumpRemainingS` | int | *(v1.1)* Restlaufzeit der Pumpe in Sekunden (aufgerundet, 0 wenn sie aus ist), für den Fortschritt „Pumpe läuft …“ |
| `waterLockS` | int | *(v1.1)* Sekunden, bis wieder gegossen werden darf (Mindestpause und Gießbudget, siehe `POST /api/water`); 0 = jetzt möglich |
| `lastWateredAgoMin` | int oder `null` | *(v1.1)* Minuten seit dem letzten Gießen (Pumpenende, egal ob App, Taster oder Automatik). `null` = seit dem Einschalten noch nicht gegossen (der Wert überlebt keinen Neustart, siehe unten) |
| `lastWateredMl` | int oder `null` | *(v1.1)* Menge des letzten Gießens in ml (aus der tatsächlichen Laufzeit berechnet), `null` wie oben |
| `timeSet` | bool | *(v1.1)* `true`, sobald die App seit dem Einschalten per `POST /api/time` die Uhrzeit gesetzt hat |
| `localMinutes` | int 0–1439 oder `null` | *(v1.1)* Aktuelle lokale Uhrzeit des Geräts in Minuten seit Mitternacht; `null`, wenn `timeSet` `false` ist |
| `light` | object | *(v1.1)* Lichtplan der Leuchtstäbe, siehe unten |
| `settings` | object | Einstellungen, siehe unten |
| `moistureValid` | bool | *(v1.2)* `false`, wenn die Bodenfeuchte nicht verwertbar ist (Admin-Simulation `sensorOffline`). `moisturePct` behält dann den zuletzt gültigen bzw. simulierten Wert (bleibt eine Zahl, damit ältere Apps nicht brechen), `rawMoisture` ist `0`. Die App soll bei `false` statt der Zahl „Sensor offline“ o. ä. zeigen. Im Normalbetrieb immer `true` |
| `sim` | object | *(v1.2)* `{ "active": bool, "fields": string[], "hint": bool }`. `active` = mindestens ein Faktor ist simuliert; `fields` nennt sie (`moisturePct`, `tankMl`, `tempC`, `health`, `sensorOffline`, `localMinutes`, *(v1.3)* `appOffline`). Die App zeigt bei `active && hint` überall „Demo-Modus aktiv“. *(v1.3)* `hint` = `config.demoHint` (Admin-Schalter „Demo-Hinweis ausblenden“, gilt für **alle** Handys; fehlt das Feld, gilt `true`). Steht `appOffline` in `fields`, zeigt **jede** App den Topf als offline (Vorführung), obwohl sie ihn weiter abfragt. Solange `active` gilt, gießt die Automatik **nicht** (Sicherheitsregel, siehe Admin-Modus) |
| `notice` | object oder `null` | *(v1.2)* Ereignis für App-Mitteilungen: `{ "seq": int, "kind": string }`, siehe „Mitteilungen (`notice`)“ unten; sonst `null` |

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

Body: `{ "epochMs": 1797336000000, "utcOffsetMin": 60 }`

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
- *(v1.3)* Ist die Pumpe nicht freigegeben (`pumpEnabled: false`): `403` mit `{ "ok": false, "error": "Pumpe ist ausgeschaltet (Admin-Modus)" }`. Dieselbe Sperre gilt für den Taster (zeigt dann 5 s den Füllstand) und die Automatik.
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
| `401` | *(v1.2)* Admin: Token fehlt, ist falsch oder abgelaufen (`/api/admin/*`); bei `login` falsche PIN, mit `attemptsLeft` |
| `423` | *(v1.2)* `POST /api/admin/login` gesperrt (3 Fehlversuche), mit `Retry-After` und `retryAfterS` |
| `404` | unbekannter Pfad unter `/api/` |
| `405` | falsche Methode |
| `409` | Aktion im aktuellen Zustand nicht möglich (z. B. Tank leer) |
| `429` | *(v1.1)* Gießen gesperrt (Mindestpause oder Budget), mit `Retry-After` und `retryAfterS` |
| `500` | unerwarteter Fehler |

Erfolgreiche Antworten von `/api/water*` enthalten `ok: true`. Antworten, die den State liefern, enthalten kein `ok`-Feld (das gilt auch für die Admin-State-Antworten).

## Admin-Modus (v1.2)

Für die Vorführung ohne echte Pflanze: Faktoren simulieren, Ereignisse auslösen, Kalibrierung. Konzept: `docs/admin-modus.md`. Alle Endpunkte unter `/api/admin/` außer `login` verlangen den Header `X-Admin-Token: <token>`; fehlt er oder ist das Token falsch/abgelaufen: `401` `{ "ok": false, "error": "Admin-Anmeldung nötig" }`. Body höchstens 512 Bytes (`413`), `Content-Type: application/json` bei POST.

**Sicherheitsmodell (ehrlich):** Das WLAN ist offen und HTTP unverschlüsselt. PIN und Token laufen im Klartext durchs Netz; wer mitliest, kann beides erfahren. Die PIN ist ein **Demo-Schutz gegen versehentliches Verstellen**, kein Schutz gegen Angreifer in WLAN-Reichweite. Die PIN steht nie im Repo (Firmware: `config.local.h`, siehe `docs/hardware.md`); der Mock kennt die Test-PIN `0000`.

**Hardware-Sicherheit gilt unverändert auch im Admin-Modus:** Pumpen-Zeitlimit 10 s je Lauf (`MAX_PUMPZEIT_MS`), Mindestpause 5 s, Gießbudget 240 ml / 10 min, Resttank und Failsafe-Timer, LED-Stromlimit (höchstens 500 mA). Kein Admin-Endpunkt startet die Pumpe oder umgeht eine dieser Grenzen; gegossen wird weiter nur über `POST /api/water` und den Taster. **Simulation und Automatik:** Solange irgendein Faktor simuliert ist (`sim.active`), gießt die Automatik (`moisture.auto`) **nicht** von selbst, damit simulierte Bodenfeuchte nie die Pumpe auslöst. Manuelles Gießen (App, Taster) bleibt mit allen Limits möglich. Für Laufzeit und Trockenlaufschutz zählt außerdem immer der **kleinere** von echtem (berechnetem) und simuliertem Tank: ein simulierter Tank kann das Gießen nur zusätzlich einschränken (`tankMl: 0` → `409`), nie freigeben.

### `POST /api/admin/login`

Body: `{ "pin": "1234" }`. `pin` muss ein **Text** sein (kein Zahlentyp, sonst gehen führende Nullen verloren; Zahl oder fehlend: `400`). Gültige PIN: 4–8 Ziffern.

- `200`: `{ "ok": true, "token": "<32 Hex-Zeichen>", "expiresInS": 1800 }`. Das Token (16 Zufallsbytes, hex) liegt nur im RAM des Topfs, ist **30 min ab Login** gültig (feste Frist, keine Verlängerung durch Benutzung; danach `401`, die App fragt die PIN erneut) und geht beim Neustart verloren. Es gibt höchstens **2 gleichzeitige Tokens**; bei einem dritten Login wird das älteste verworfen.
- `401`: falsche PIN (auch eine PIN mit falschem Format): `{ "ok": false, "error": "Falsche PIN", "attemptsLeft": 2 }`.
- `423`: gesperrt, mit Header `Retry-After` und `{ "ok": false, "error": "Zu viele Fehlversuche, bitte warten", "retryAfterS": 30 }`. Nach **3 falschen PINs in Folge** (die dritte antwortet schon mit `423`) gilt eine Sperre von **30 s**; während der Sperre wird auch die richtige PIN abgewiesen. Der Zähler gilt **global für das Gerät**, nicht je Client; nach Ablauf der Sperre und nach einem erfolgreichen Login beginnt er neu bei 3. Ein Neustart des Topfs setzt ihn ebenfalls zurück.
- PIN und Token werden von der Firmware nie ausgegeben oder protokolliert (auch nicht auf der seriellen Schnittstelle).

### `POST /api/admin/logout`

Header `X-Admin-Token`, kein Body. Verwirft dieses Token. Antwort `200` `{ "ok": true }`.

### `GET /api/admin/state`

Echte und simulierte Werte getrennt (Header `X-Admin-Token`):

```json
{
  "expiresInS": 1712,
  "real": {
    "moisturePct": 62, "rawMoisture": 2210, "tankMl": 340.0, "tankPct": 85,
    "tempC": 24.3, "health": 88, "timeSet": true, "localMinutes": 785
  },
  "sim": {
    "active": true,
    "fields": ["moisturePct", "tankMl"],
    "moisturePct": 20, "tankMl": 40.0, "tempC": null, "health": null,
    "sensorOffline": false, "localMinutes": null, "appOffline": false
  },
  "config": {
    "moistureDryRaw": 2800, "moistureWetRaw": 1300, "mlPerSecond": 10.0,
    "ledMaxMa": 500, "waterThresholdPct": 35, "ringIdlePulse": true, "demoHint": true, "pumpEnabled": false
  },
  "autoWaterBlocked": true,
  "ring": "ok"
}
```

- `real`: was der Topf ohne Simulation meldet (`health` aus den echten Werten berechnet, `localMinutes` aus der von der App gesendeten Uhrzeit oder `null`).
- `sim`: `active`/`fields` wie in `GET /api/state`; je Faktor der simulierte Wert oder `null` (= echt). `sensorOffline` ist `true`, solange der Sensor als offline simuliert wird, sonst `false`; ebenso *(v1.3)* `appOffline`.
- `config`: die gespeicherte Kalibrierung und die Schalter (siehe `POST /api/admin/config`; `pumpEnabled` ist nicht gespeichert).
- `autoWaterBlocked`: `true` solange `sim.active` (Automatik gesperrt).
- `ring` *(v1.3)*: was der LED-Ring gerade zeigt (gleiche Logik wie die LEDs, damit die Vorführung ohne Blick auf den Topf prüfbar ist). Reihenfolge = Vorrang:

  | `ring` | Anzeige |
  | --- | --- |
  | `test` | LED-Test (Farbdurchlauf) |
  | `pump` | blaues Lauflicht, Pumpe läuft |
  | `flash` | 1,5 s weißes Aufblitzen (`notify_test`) |
  | `level` | 5 s Füllstand (blau) nach Gießen, `watered`, Tank voll oder gesperrtem Taster |
  | `empty` | rot, schnell pulsierend: wirksamer Tank unter einer Portion |
  | `sensor` | violett pulsierend: Sensor offline |
  | `critical` | orange, schnell: Erde trockener als die Gießschwelle und Health unter 40 |
  | `dry` | orange, langsam: Erde trockener als die Gießschwelle |
  | `low` | gelb, langsam: Tank unter 30 % |
  | `ok` | grün: alles gut; pulsiert langsam bei `config.ringIdlePulse`, sonst ruhig |
- `expiresInS`: Restgültigkeit des verwendeten Tokens.
- Die Antworten aller folgenden POST-Endpunkte (`sim`, `event`, `config`, `reset`, `tank/fill`) sind genau dieser Admin-State (ohne `ok`).

### `POST /api/admin/sim`

Body: Teilmenge von

| Feld | Typ | Wertebereich (wird geklemmt, kein Fehler) | Wirkung |
| --- | --- | --- | --- |
| `moisturePct` | int | 0–100 | Bodenfeuchte in `GET /api/state` (Health, LED-Farbe und Gieß-Entscheidung der App folgen) |
| `tankMl` | number | 0–`tankCapacityMl` (400) | Tankinhalt; `tankPct` folgt; die Pumpe zieht beim Gießen die gepumpte Menge auch vom simulierten Wert ab |
| `tempC` | number | −10–60 | Gerätetemperatur (`tempC`) |
| `health` | int | 0–100 | Health fest; ohne diesen Wert wird Health aus der (simulierten) Bodenfeuchte und dem (simulierten) Tank berechnet |
| `sensorOffline` | bool | `true`/`false` | `true`: `moistureValid:false` (siehe State); `false` = wie `null` |
| `appOffline` | bool | `true`/`false` | *(v1.3)* `true`: alle Apps zeigen den Topf als offline (nur Anzeige, der Topf bleibt erreichbar; Automatik ist wie bei jeder Simulation gesperrt); `false` = wie `null` |
| `localMinutes` | int | 0–1439 | Uhrzeit des Geräts in Minuten seit Mitternacht: `timeSet` ist dann `true`, der Lichtplan folgt ihr. Die simulierte Uhrzeit steht **fest** (läuft nicht weiter), die echte Uhrzeit bleibt unberührt |

- **`null` = dieser Faktor geht zurück auf echt.** Nicht genannte Felder ändern sich nicht. `{}` ändert nichts (`200`).
- Falscher Typ (z. B. Text statt Zahl, Zahl statt `bool`): `400`, es wird **nichts** übernommen (alles oder nichts). Unbekannte Schlüssel werden ignoriert. Zahlen werden gerundet (außer `tankMl`, `tempC`: eine Nachkommastelle) und geklemmt.
- Die Simulation liegt **nur im RAM** und ist nach einem Neustart weg.
- Antwort `200`: Admin-State.

```json
{ "moisturePct": 20, "tankMl": null }
```

### `POST /api/admin/event`

Body: `{ "name": "<preset>" }`. Setzt die unten genannten Sim-Felder (andere bleiben unberührt) und löst eine Mitteilung (`notice`, `kind` = Preset-Name) aus. *(v1.3)* Damit der Ring **unabhängig von der Reihenfolge** die Farbe des Ereignisses zeigt, räumt ein Preset außerdem Zustände ab, die mit höherem Vorrang davorliegen würden (siehe „setzt zusätzlich“). Unbekannter Name: `400` mit den gültigen Namen im Text. `T` = `config.waterThresholdPct` (Standard 35), `C` = `tankCapacityMl` (400).

| `name` | setzt (Sim-Felder) | Wirkung am Gerät (`ring`) |
| --- | --- | --- |
| `tank_warning` | `tankMl = 0,25 · C` (100 ml, 25 %), `sensorOffline` zurück; **setzt zusätzlich** `moisturePct = min(100, max(65, T + 20))`, falls die wirksame Bodenfeuchte unter `T` liegt | `low`: gelb pulsierend |
| `tank_empty` | `tankMl = 0` | `empty`: rot, schnell pulsierend; `POST /api/water` antwortet `409 Tank ist leer` |
| `thirsty` | `moisturePct = max(0, T − 10)` (Standard 25), `health = 55`, `sensorOffline` zurück | `dry`: orange |
| `critical` | `moisturePct = 10`, `health = 20`, `sensorOffline` zurück | `critical`: orange, schnell pulsierend |
| `stable` | `moisturePct = min(100, max(65, T + 20))` (Standard 65), `tankMl = 0,75 · C` (300 ml), `health = 90`, `sensorOffline` zurück | `ok`: grün |
| `watered` | `moisturePct = min(100, max(70, T + 30))` (Standard 70), `health = 85`, `sensorOffline` zurück. **Pumpt nicht** | 5 s `level`, danach `ok` |
| `notify_test` | keine | 1,5 s `flash`, danach wie vorher; nur die Mitteilung |
| `sensor_offline` | `sensorOffline = true` | `sensor`: violett pulsierend |

*(v1.3)* **Setzt zusätzlich bei `thirsty`, `critical`, `watered`, `sensor_offline`:** liegt der wirksame Tank unter einer Portion (`portionMl`), wird `tankMl = 0,75 · C` simuliert, sonst bliebe der Ring rot. Ergebnis: Nach jedem Preset zeigt der Ring die Farbe aus der Tabelle, egal welches Preset davor lief (am Host geprüft, `firmware/test/admin_test.cpp`).

Die Presets lösen **nie** die Pumpe aus. Antwort `200`: Admin-State.

### `POST /api/admin/config`

Kalibrierung und Schalter, in `Preferences` gespeichert (übersteht den Neustart, anders als die Simulation; Ausnahme `pumpEnabled`). Body: Teilmenge von

| Feld | Typ | Wertebereich (geklemmt) | Standard | Bedeutung |
| --- | --- | --- | --- | --- |
| `moistureDryRaw` | int | 0–4095 | 2800 | Roh-ADC-Wert in trockener Luft (0 % Feuchte) |
| `moistureWetRaw` | int | 0–4095 | 1300 | Roh-ADC-Wert im Wasserglas (100 % Feuchte) |
| `mlPerSecond` | number | 2,0–20,0 | 10,0 | Förderleistung der Pumpe in ml/s (Laufzeit einer Portion, berechneter Tank, `ml`-Angaben). Die Portion bleibt auf 10 s begrenzt |
| `ledMaxMa` | int | 50–500 | 500 | Stromlimit der LEDs in mA (FastLED bei 5 V). **500 ist die harte Obergrenze**, größere Werte werden auf 500 geklemmt |
| `waterThresholdPct` | int | 0–100 | 35 | Gießschwelle in %; identisch mit `settings.moisture.value` (beide Wege ändern denselben Wert) |
| `ringIdlePulse` | bool | – | `true` | *(v1.3)* Ring pulsiert im Zustand „alles gut“ (`ring: ok`); `false` = ruhig grün. Warnfarben pulsieren immer |
| `pumpEnabled` | bool | – | `false` | *(v1.3)* Pumpe freigeben. **Wird nicht gespeichert:** nach jedem Neustart und nach `reset config` wieder `false`. `false` stoppt eine laufende Pumpe sofort |
| `demoHint` | bool | – | `true` | *(v1.3)* Apps zeigen bei aktiver Simulation „Demo-Modus aktiv“ (`sim.hint` in `GET /api/state`); `false` blendet den Hinweis auf **allen** Handys aus |

- Es muss gelten `moistureDryRaw − moistureWetRaw ≥ 200`, sonst `400` `{ "ok": false, "error": "…" }` und **nichts** wird übernommen (alles oder nichts).
- Falscher Typ (auch Zahl statt `bool`): `400`, nichts wird übernommen. Unbekannte Schlüssel werden ignoriert. Zahlen werden gerundet (`mlPerSecond`: eine Nachkommastelle).
- Die Bodenfeuchte wird sofort mit der neuen Kalibrierung aus dem letzten Rohwert neu berechnet.
- Antwort `200`: Admin-State.

### `POST /api/admin/reset`

Body optional: `{ "scope": "sim" | "config" | "all" }` (Standard `all`).

| `scope` | Wirkung |
| --- | --- |
| `sim` | alle simulierten Faktoren zurück auf echt („Alles zurück auf echt“) |
| `config` | Werkseinstellung: Kalibrierung und Anzeige-Schalter (Werte der Tabelle oben), `settings` (Leuchtstäbe 100 %/auto, Gießschwelle 35 %/auto, Soll-Temperatur 22 °C/auto) und Lichtplan (an, 08:00–20:00) |
| `all` | beides |

Nicht betroffen: Tankstand (physikalisch), Uhrzeit von der App, laufende Pumpe, offene Tokens. Antwort `200`: Admin-State.

### `POST /api/admin/tank/fill`

Kein Body. Setzt den **echten** Tank auf voll und, falls `tankMl` simuliert ist, auch den simulierten Wert auf `tankCapacityMl` (die Simulation bleibt aktiv). Antwort `200`: Admin-State. (`POST /api/tank/refill` bleibt das Gegenstück ohne Admin-Token für den echten Tank.)

### `POST /api/admin/led-test`

Kein Body. Startet einen Farbdurchlauf auf Ring und Leuchtstäben (rot, grün, blau, warmweiß, Regenbogen, je 1 s, **insgesamt 5 s**, danach wieder die normale Anzeige). Er läuft nicht blockierend, ist auf 40 % Helligkeit begrenzt und bleibt unter dem LED-Stromlimit (`ledMaxMa`, höchstens 500 mA).

- `200`: `{ "ok": true, "durationS": 5 }`. Läuft schon ein Test, startet er nicht neu: `{ "ok": true, "durationS": <Restsekunden> }`.
- `409` `{ "ok": false, "error": "Pumpe läuft" }`, solange die Pumpe läuft (Pumpe und volle LEDs nie gleichzeitig). Startet die Pumpe während des Tests, endet er sofort.

### Mitteilungen (`notice`, in `GET /api/state`)

Für die App-Mitteilungen („Tank fast leer“, „Pflanze durstig“ …). `notice` ist `{ "seq": int, "kind": string }`, solange das jüngste Ereignis **höchstens 20 s** zurückliegt, sonst `null`. `seq` zählt bei **jedem** Ereignis (Admin-Event) hoch, `kind` ist der Preset-Name (`tank_warning`, `tank_empty`, `thirsty`, `critical`, `stable`, `watered`, `notify_test`, `sensor_offline`). Das Fenster von 20 s lässt jedem Gerät im Hotspot mit dem 2-s-Polling genug Zeit, es zu sehen; die App zeigt jedes Ereignis **einmal** und merkt sich dafür das zuletzt gezeigte `seq`. Da `seq` im RAM zählt, beginnt es *(v1.3)* nach einem Neustart bei einem **zufälligen** Wert (sonst würde ein Handy, das zuletzt `seq 1` gesehen hat, das erste neue Ereignis verschlucken). Die App vergleicht auf **Ungleichheit** zum gemerkten Wert (nicht auf „größer“), und nur, solange `notice` nicht `null` ist. Es gibt **einen** Platz: Zwei Ereignisse innerhalb von 2 s (ein Abfrage-Takt) überschreiben sich, ein zweites Handy sieht dann nur das letzte. Im Admin-Panel deshalb Ereignisse nicht schneller als etwa alle 3 s auslösen. Echte Gerätezustände (Tank wirklich fast leer o. ä.) erzeugen **kein** `notice`; dafür leitet die App wie bisher selbst Mitteilungen aus Zustandswechseln ab.

## Statische App und Captive-Portal

- Die Firmware startet den WLAN-Access-Point `Gruener-Topf` (IP `192.168.4.1`) und liefert die App aus LittleFS aus (`/` → `index.html`, Assets gzip-komprimiert, `Content-Encoding: gzip`).
- Die App nutzt `HashRouter` (`/#/...`). Der Server muss deshalb nur `/` und die Assets kennen.
- **Captive-Portal:** Ein DNS-Server beantwortet jede Anfrage mit `192.168.4.1`. Die üblichen Erkennungs-URLs (`/generate_204`, `/gen_204`, `/hotspot-detect.html`, `/library/test/success.html`, `/connecttest.txt`, `/ncsi.txt`, `/fwlink`, `/redirect`, `/canonical.html`, `/success.txt`) werden per `302` auf `http://192.168.4.1/` umgeleitet, damit das Handy beim Verbinden die App automatisch öffnet.
- Unbekannte Pfade, die nicht mit `/api/` beginnen, antworten ebenfalls mit `302` auf `http://192.168.4.1/`. Unbekannte Pfade unter `/api/` antworten mit `404` und JSON-Fehler.
- Das Netz hat **kein Internet**. Manche Handys melden das und wollen zu Mobilfunk wechseln; das ist ein bekannter Effekt und für die Demo unkritisch (Hinweis „Verbunden lassen“ bestätigen).

## Entwicklung ohne Hardware (Mock)

`app/vite.mock.ts` exportiert `mockApi()`, ein Vite-Plugin (`apply: 'serve'`), das alle Endpunkte im Speicher nachbildet: leicht schwankende Sensorwerte, Pumpe schaltet nach `seconds` bzw. nach einer Portion (6 s) selbst ab, Tank sinkt beim Gießen. Der Mock kennt auch Uhrzeit, Lichtplan, `/api/history`, Mindestpause und Gießbudget sowie den kompletten Admin-Bereich (v1.2) mit denselben Antworten, Fehlern, Wertebereichen und Presets. **Test-PIN `0000` gilt nur im Mock** (die echte PIN steht lokal in `firmware/topf/config.local.h`).

Start mit der eigenen Test-Konfiguration (ändert `vite.config.ts` nicht):

```bash
./scripts/dev.sh            # = cd app && npx vite (Mock-API über mockApi() in vite.config.ts)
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
- v1.2: Neu der Admin-Modus (`POST /api/admin/login|logout|sim|event|config|reset|tank/fill|led-test`, `GET /api/admin/state`, Header `X-Admin-Token`, Fehler `401`/`423`); `GET /api/state` bekommt `moistureValid`, `sim{active,fields}` und `notice{seq,kind}|null`. Sicherheitsregeln (Pumpen-Zeitlimit, Pause, Budget, LED-Limit) gelten unverändert, die Automatik gießt bei aktiver Simulation nicht. `fw` = `0.3.0`.
- v1.3: `config.ringIdlePulse` (Ring pulsiert bei „alles gut“ oder leuchtet ruhig) und `config.demoHint` → `sim.hint` (Demo-Hinweis für alle Handys); Sim-Feld `appOffline` (alle Apps zeigen offline); `ring` im Admin-State; `pumpEnabled` (State und Admin-Config, Standard aus, nicht gespeichert, `POST /api/water` → `403`); Presets räumen höherrangige Ring-Zustände ab (Ring zeigt unabhängig von der Reihenfolge die Ereignisfarbe); `notice.seq` startet nach dem Neustart zufällig. `fw` = `0.4.0`.
