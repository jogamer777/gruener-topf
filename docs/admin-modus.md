# Admin-Modus (PIN) für das Demo-Gerät

**Ziel:** Bei der Vorführung ohne echte Pflanze, Wasser und Wartezeit Ereignisse auslösen und alle Faktoren einstellen.
**Status:** Konzept, noch nicht gebaut (siehe `TASKS.md`, Abschnitt Admin-Modus).

## Sicherheitsmodell (ehrlich)
- Die PIN wird **auf dem ESP** geprüft: `POST /api/admin/login {pin}` → Token (Zufallswert im RAM, 30 min gültig, Neustart löscht es). Admin-Endpunkte verlangen den Header `X-Admin-Token`.
- 3 falsche PINs → 30 s Sperre.
- Der Hotspot ist offen und HTTP unverschlüsselt: Das ist ein **Demo-Schutz gegen versehentliches Verstellen, kein echter Schutz** gegen Angreifer in WLAN-Reichweite.
- **Die PIN steht nicht im Repo (öffentlich!).** Sie liegt in `firmware/topf/config.local.h` (gitignored). Vorlage: `config.local.h.example`. Fehlt die Datei, nutzt die Firmware eine dokumentierte Standard-PIN und warnt beim Start auf der seriellen Schnittstelle.
- Admin darf **nie** die Hardware-Sicherheit umgehen: Pumpen-Zeitlimit (10 s), Mindestpause zwischen Gießvorgängen, LED-Stromlimit.
- Im Simulationsmodus zeigt die App überall „Demo-Modus aktiv“ (`sim.active` im State). Echte Sensorwerte bleiben im Admin-State sichtbar.

## Einstieg in der App
`/demo` („Einstellungen (Demo)“, Figma-Node `2008:362`) → Zeile „Admin-Modus“ → `/admin` (4-stellige PIN) → `/admin/panel`.

## Funktionen im Panel
1. **Faktoren überschreiben:** Bodenfeuchte %, Tankinhalt ml, Gerätetemperatur, Health, Uhrzeit/Lichtplan. Je Faktor „echt“ oder „simuliert“; „Alles zurück auf echt“.
2. **Ereignisse (Presets):** Tank Warnung · Tank leer · Pflanze durstig · Pflanze kritisch · alles stabil · Gießen fertig · Mitteilung testen · Sensor offline simulieren · App-Offline-Banner (nur App).
3. **Geräteaktionen mit Limit:** Tank „voll“, Lichtplan setzen, Zeit neu senden, LED-Test (kurz), Gießen.
4. **Kalibrierung:** Gießschwelle, `ML_PER_SECOND`, Sensor-Rohwerte trocken/nass, LED-Helligkeitslimit; in Preferences gespeichert, „Werkseinstellung“-Knopf.

## Geplante Endpunkte (Vertrag v1.2, ergänzt AD-FW in `docs/api.md`)
`POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/state`, `POST /api/admin/sim` (Teilmengen; `null` = zurück auf echt), `POST /api/admin/event {name}`, `POST /api/admin/config`, `POST /api/admin/reset`. `GET /api/state` bekommt `sim:{active, fields[]}`.

## Reihenfolge
F und E0 zuerst mergen → AD-FW → AD-UI → QA-Admin.
