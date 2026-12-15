# Admin-Modus (PIN) für das Demo-Gerät

**Ziel:** Bei der Vorführung ohne echte Pflanze, Wasser und Wartezeit Ereignisse auslösen und alle Faktoren einstellen.
**Status:** Vertrag und Firmware gebaut (Vertrag v1.2 in `docs/api.md`, Firmware 0.3.0, Mock und TypeScript-Client `app/src/api/{client,useAdmin,types}.ts`). **Am Gerät noch nicht getestet.** Die Oberfläche (`/admin`, `/admin/panel`) baut AD-UI gegen diesen Vertrag (siehe `TASKS.md`).

## Sicherheitsmodell (ehrlich)
- Die PIN wird **auf dem ESP** geprüft: `POST /api/admin/login {pin}` → Token (16 Zufallsbytes im RAM, 30 min gültig, höchstens 2 gleichzeitig, Neustart löscht sie). Admin-Endpunkte verlangen den Header `X-Admin-Token`.
- 3 falsche PINs → 30 s Sperre für das ganze Gerät (nicht je Client).
- Der Hotspot ist offen und HTTP unverschlüsselt: Das ist ein **Demo-Schutz gegen versehentliches Verstellen, kein echter Schutz** gegen Angreifer in WLAN-Reichweite.
- **Die PIN steht nicht im Repo (öffentlich!).** Sie liegt in `firmware/topf/config.local.h` (gitignored). Vorlage: `config.local.h.example`. Fehlt die Datei, nutzt die Firmware die Standard-PIN `0000` und warnt beim Start auf der seriellen Schnittstelle. Der Mock (nur Entwicklung) kennt die Test-PIN `0000`.
- Admin darf **nie** die Hardware-Sicherheit umgehen: Pumpen-Zeitlimit (10 s), Mindestpause zwischen Gießvorgängen, LED-Stromlimit.
- Im Simulationsmodus zeigt die App überall „Demo-Modus aktiv“ (`sim.active` im State). Echte Sensorwerte bleiben im Admin-State sichtbar.
- **Auto-Gießen ist im Sim-Modus gesperrt:** Solange irgendein Faktor simuliert ist, gießt die Automatik nicht (simulierte Bodenfeuchte darf die Pumpe nie auslösen). Manuelles Gießen bleibt mit allen Limits möglich. Der simulierte Tank kann das Gießen nur zusätzlich sperren, nie freigeben.
- Die Simulation liegt nur im RAM und ist nach einem Neustart weg; die Kalibrierung bleibt in `Preferences`.

## Einstieg in der App
`/demo` („Einstellungen (Demo)“, Figma-Node `2008:362`) → Zeile „Admin-Modus“ → `/admin` (4-stellige PIN) → `/admin/panel`.

## Funktionen im Panel
1. **Faktoren überschreiben:** Bodenfeuchte %, Tankinhalt ml, Gerätetemperatur, Health, Uhrzeit/Lichtplan. Je Faktor „echt“ oder „simuliert“; „Alles zurück auf echt“.
2. **Ereignisse (Presets):** Tank Warnung · Tank leer · Pflanze durstig · Pflanze kritisch · alles stabil · Gießen fertig · Mitteilung testen · Sensor offline simulieren · App-Offline-Banner (nur App).
3. **Geräteaktionen mit Limit:** Tank „voll“, Lichtplan setzen, Zeit neu senden, LED-Test (kurz), Gießen.
4. **Kalibrierung:** Gießschwelle, `ML_PER_SECOND`, Sensor-Rohwerte trocken/nass, LED-Helligkeitslimit; in Preferences gespeichert, „Werkseinstellung“-Knopf.

## Endpunkte (Vertrag v1.2, umgesetzt)
Alle Einzelheiten (Fehlercodes, Wertebereiche, Preset-Tabelle) stehen in `docs/api.md`, Abschnitt „Admin-Modus (v1.2)“:
`POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/state`, `POST /api/admin/sim` (Teilmengen; `null` = zurück auf echt), `POST /api/admin/event {name}`, `POST /api/admin/config`, `POST /api/admin/reset` (`scope` `sim`/`config`/`all`), `POST /api/admin/tank/fill`, `POST /api/admin/led-test`. `GET /api/state` bekommt `moistureValid`, `sim:{active, fields[]}` und `notice:{seq, kind}|null` (jüngstes Ereignis, ca. 20 s sichtbar, die App zeigt jedes `seq` einmal).

**Abweichungen vom ursprünglichen Konzept:** „Zeit neu senden“ und „Lichtplan setzen“ laufen weiter über die normalen Endpunkte `POST /api/time` und `POST /api/light` (kein Admin-Token nötig); „Gießen“ ebenso über `POST /api/water` (keine Umgehung der Limits). „App-Offline-Banner“ ist nur eine App-Funktion und braucht keinen Endpunkt. Eine simulierte Uhrzeit (`localMinutes`) steht fest und läuft nicht weiter.

## Reihenfolge
F und E0 zuerst mergen → AD-FW → AD-UI → QA-Admin.
