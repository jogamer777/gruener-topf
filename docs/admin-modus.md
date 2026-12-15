# Admin-Modus (PIN) für das Demo-Gerät

**Ziel:** Bei der Vorführung ohne echte Pflanze, Wasser und Wartezeit Ereignisse auslösen und alle Faktoren einstellen.
**Status:** Vertrag und Firmware gebaut (Vertrag v1.2 in `docs/api.md`, Firmware 0.3.0, Mock und TypeScript-Client `app/src/api/{client,useAdmin,types}.ts`). Oberfläche `/admin` (PIN) und `/admin/panel` gebaut (AD-UI), gegen den Mock geprüft (`docs/qa.md`). **Am Gerät noch nicht getestet.**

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
`/demo` („Einstellungen (Demo)“, Figma-Node `2008:362`) → Zeile „Admin-Modus“ → `/admin` (PIN, 4–8 Ziffern) → `/admin/panel`.

## Funktionen im Panel
1. **Faktoren überschreiben:** Bodenfeuchte %, Tankinhalt ml, Gerätetemperatur, Health, Uhrzeit/Lichtplan. Je Faktor „echt“ oder „simuliert“; „Alles zurück auf echt“.
2. **Ereignisse (Presets):** Tank Warnung · Tank leer · Pflanze durstig · Pflanze kritisch · alles stabil · Gießen fertig · Mitteilung testen · Sensor offline simulieren · App-Offline-Banner (nur App).
3. **Geräteaktionen mit Limit:** Tank „voll“, Lichtplan setzen, Zeit neu senden, LED-Test (kurz), Gießen.
4. **Kalibrierung:** Gießschwelle, `ML_PER_SECOND`, Sensor-Rohwerte trocken/nass, LED-Helligkeitslimit; in Preferences gespeichert, „Werkseinstellung“-Knopf.

## Oberfläche (AD-UI)
- `/admin`: Ziffernblock (4–8 Ziffern, Haken bestätigt, Tastatur geht auch). Falsche PIN zeigt die Restversuche, nach der Sperre zählt die Seite die Wartezeit herunter. Mit gültigem Token geht es direkt ins Panel.
- `/admin/panel`, Karten von oben: **Status** („Demo-Modus aktiv“ mit den simulierten Faktoren / „Alle Werte echt“, „Alles echt“, „Abmelden“) · **Ereignisse** (8 Presets + Schalter „App offline zeigen“) · **Werte simulieren** (je Faktor Schalter echt/simuliert, darunter Regler bzw. Uhrzeit; „Sensor offline“ als Schalter) · **Topf** (Tank voll, LED-Test, Uhrzeit = Handy-Zeit neu senden, Lichtplan, Zur Bewässerung) · **Kalibrierung** (Formular, „Speichern“ erst nach Änderung, Prüfung trocken − nass ≥ 200, „Werkseinstellung“ mit Nachfrage) · **Vorführung** („Einrichtung neu starten“ mit Nachfrage → `resetOnboarding()` und `/`).
- Jede Aktion meldet sich unten kurz („Tank Warnung ausgelöst“, Fehler rot, z. B. „Pumpe läuft“). Nach Ablauf des Tokens (401) geht es zurück zur PIN.
- Chip **„Demo-Modus aktiv“** unter der Live-Aktivität auf allen Seiten mit Insel, solange `sim.active` oder „App offline zeigen“ an ist; Tippen öffnet das Panel.
- Schalter **„Demo-Hinweis ausblenden“** (Statuskarte): verbirgt den Chip auf allen Seiten, damit simulierte Werte in der Vorführung echt wirken (`lib/demoChip.ts`, `localStorage` `gt.demo.hideChip`, bleibt auch nach Schließen des Tabs). Gilt nur für dieses Handy; andere Handys im Hotspot zeigen den Chip weiter. Die Statuskarte im Panel nennt die Simulation trotzdem, und die Automatik gießt weiterhin nicht.
- „App offline zeigen“ (`lib/demoOffline.ts`, `sessionStorage`) wirkt nur in dieser App: `DeviceStateProvider` meldet offline, das Polling läuft weiter.
- Code: `pages/admin/{AdminLogin,AdminPanel}.tsx`, `components/admin/*`, `api/useAdmin.ts` (Aktionen liefern `{ ok, error }`).

## Endpunkte (Vertrag v1.2, umgesetzt)
Alle Einzelheiten (Fehlercodes, Wertebereiche, Preset-Tabelle) stehen in `docs/api.md`, Abschnitt „Admin-Modus (v1.2)“:
`POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/state`, `POST /api/admin/sim` (Teilmengen; `null` = zurück auf echt), `POST /api/admin/event {name}`, `POST /api/admin/config`, `POST /api/admin/reset` (`scope` `sim`/`config`/`all`), `POST /api/admin/tank/fill`, `POST /api/admin/led-test`. `GET /api/state` bekommt `moistureValid`, `sim:{active, fields[]}` und `notice:{seq, kind}|null` (jüngstes Ereignis, ca. 20 s sichtbar, die App zeigt jedes `seq` einmal).

**Abweichungen vom ursprünglichen Konzept:** „Zeit neu senden“ und „Lichtplan setzen“ laufen weiter über die normalen Endpunkte `POST /api/time` und `POST /api/light` (kein Admin-Token nötig); „Gießen“ ebenso über `POST /api/water` (keine Umgehung der Limits). „App-Offline-Banner“ ist nur eine App-Funktion und braucht keinen Endpunkt. Eine simulierte Uhrzeit (`localMinutes`) steht fest und läuft nicht weiter.

## Reihenfolge
F und E0 zuerst mergen → AD-FW → AD-UI → QA-Admin.
