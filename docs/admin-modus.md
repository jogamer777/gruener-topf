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
2. **Ereignisse (Presets):** Tank Warnung · Tank leer · Pflanze durstig · Pflanze kritisch · alles stabil · Gießen fertig · Mitteilung testen · Sensor offline simulieren · App-Offline-Banner (ab v1.3 für alle Handys, Sim-Feld `appOffline`).
3. **Geräteaktionen mit Limit:** Tank „voll“, Lichtplan setzen, Zeit neu senden, LED-Test (kurz), Gießen.
4. **Kalibrierung:** Gießschwelle, `ML_PER_SECOND`, Sensor-Rohwerte trocken/nass, LED-Helligkeitslimit; in Preferences gespeichert, „Werkseinstellung“-Knopf.

## Oberfläche (AD-UI)
- `/admin`: Ziffernblock (4–8 Ziffern, Haken bestätigt, Tastatur geht auch). Falsche PIN zeigt die Restversuche, nach der Sperre zählt die Seite die Wartezeit herunter. Mit gültigem Token geht es direkt ins Panel.
- `/admin/panel`, Karten von oben: **Status** („Demo-Modus aktiv“ mit den simulierten Faktoren / „Alle Werte echt“, „Alles echt“, „Abmelden“) · **Ereignisse** (8 Presets + Schalter „App offline zeigen“) · **Werte simulieren** (je Faktor Schalter echt/simuliert, darunter Regler bzw. Uhrzeit; „Sensor offline“ als Schalter) · **Topf** (Zeile „Ring am Topf: …“ aus `ring` im Admin-State, Schalter „Ring pulsiert bei ‚alles gut‘“, Tank voll, LED-Test, Uhrzeit = Handy-Zeit neu senden, Lichtplan, Zur Bewässerung) · **Kalibrierung** (Formular, „Speichern“ erst nach Änderung, Prüfung trocken − nass ≥ 200, „Werkseinstellung“ mit Nachfrage) · **Vorführung** („Einrichtung neu starten“ mit Nachfrage → `resetOnboarding()` und `/`).
- Jede Aktion meldet sich unten kurz („Tank Warnung ausgelöst“, Fehler rot, z. B. „Pumpe läuft“). Nach Ablauf des Tokens (401) geht es zurück zur PIN.
- Chip **„Demo-Modus aktiv“** oben mittig auf allen Seiten mit Tab-Leiste bzw. Kopfbereich, solange `sim.active && sim.hint` (auch bei „App offline zeigen“, das ist ein Sim-Feld); Tippen öffnet das Panel.
- **Ab v1.3 liegen alle Vorführ-Schalter am Topf und gelten für alle Handys im Hotspot** (vorher nur auf dem Admin-Handy, was beim Vorführen mit zweitem Handy nichts brachte):
  - **„Demo-Hinweis ausblenden“** (Statuskarte) → `config.demoHint` (Preferences, übersteht den Neustart, „Werkseinstellung“ schaltet ihn wieder an). Die App liest `sim.hint` aus `GET /api/state`. Die Statuskarte nennt die Simulation trotzdem, die Automatik gießt weiterhin nicht.
  - **„App offline zeigen“** (Ereignisse) → Sim-Feld `appOffline` (nur RAM, „Alles echt“ räumt es ab). `DeviceStateProvider` meldet dann offline, das Polling läuft weiter; das Admin-Panel bleibt bedienbar.
  - **„Pumpe freigeben“** (Topf) → `config.pumpEnabled`, **Standard aus und nicht gespeichert**: nach jedem Neustart wieder aus. Ohne Freigabe gießen weder App (`403`) noch Taster noch Automatik; die App sperrt „Jetzt gießen“ und zeigt „Pumpe ausgeschaltet“. Ausschalten stoppt eine laufende Pumpe sofort.
  - **„Ring pulsiert bei ‚alles gut‘“** (Topf) → `config.ringIdlePulse`. Aus = Ring leuchtet im Zustand „alles gut“ ruhig grün; Warnfarben pulsieren immer.
- Nur auf dem eigenen Handy wirkt weiter **„Einrichtung neu starten“** (Onboarding-Flag im `localStorage`). Auf einem Vorführ-Handy: Regulation → Zahnrad → „Einrichtung von vorne“.
- Code: `pages/admin/{AdminLogin,AdminPanel}.tsx`, `components/admin/*`, `api/useAdmin.ts` (Aktionen liefern `{ ok, error }`).

## Endpunkte (Vertrag v1.3, umgesetzt)
Alle Einzelheiten (Fehlercodes, Wertebereiche, Preset-Tabelle) stehen in `docs/api.md`, Abschnitt „Admin-Modus (v1.2)“:
`POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/state`, `POST /api/admin/sim` (Teilmengen; `null` = zurück auf echt), `POST /api/admin/event {name}`, `POST /api/admin/config`, `POST /api/admin/reset` (`scope` `sim`/`config`/`all`), `POST /api/admin/tank/fill`, `POST /api/admin/led-test`. `GET /api/state` bekommt `moistureValid`, `sim:{active, fields[]}` und `notice:{seq, kind}|null` (jüngstes Ereignis, ca. 20 s sichtbar, die App zeigt jedes `seq` einmal).

**Abweichungen vom ursprünglichen Konzept:** „Zeit neu senden“ und „Lichtplan setzen“ laufen weiter über die normalen Endpunkte `POST /api/time` und `POST /api/light` (kein Admin-Token nötig); „Gießen“ ebenso über `POST /api/water` (keine Umgehung der Limits). „App-Offline-Banner“ war bis v1.2 nur eine App-Funktion; seit v1.3 ist es das Sim-Feld `appOffline`, damit es alle Handys erreicht. Eine simulierte Uhrzeit (`localMinutes`) steht fest und läuft nicht weiter.

## Reihenfolge
F und E0 zuerst mergen → AD-FW → AD-UI → QA-Admin.
