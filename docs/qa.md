# QA – Prüfprotokoll

*Stand: 2026-12-15 (nach Merge von P1-Polish und AD-UI).* Bei jeder größeren Änderung neu laufen lassen und hier eintragen.

**Wichtig:** Alles unten lief **ohne Gerät** (Mock-API im Vite-Dev-Server, Host-Tests, Headless-Browser). Firmware, Hotspot, Pumpe und LEDs sind am echten XIAO **noch nicht** getestet (siehe `docs/hardware.md`, „Status der Prüfungen“).

## 1. Automatische Prüfungen

| Prüfung | Befehl | Ergebnis |
| --- | --- | --- |
| TypeScript | `cd app && npx tsc -b` | ✅ ohne Fehler |
| Lint | `cd app && npm run lint` | ✅ 0 Warnungen (die alte `Math.random`-Warnung ist mit `ui/circles` entfernt) |
| Web-Build + Größenbudget | `bash scripts/build-web.sh` | ✅ 365 595 Bytes von 1 572 864 |
| Keine Internet-Referenzen | `bash scripts/check-offline.sh` | ✅ |
| Host-Test Logik | `firmware/test/logic_test.cpp` | ✅ 100 Prüfungen, 0 Fehler |
| Host-Test Admin | `firmware/test/admin_test.cpp` | ✅ 1620 Prüfungen, 0 Fehler |
| Firmware kompilieren | `arduino-cli compile …` (siehe HANDOVER) | ⚠️ in dieser Runde **nicht gelaufen** (kein `arduino-cli` auf dem Rechner). HANDOVER führt den Befehl als „verifiziert“ (frühere Runde); `firmware/topf/` wurde in dieser Runde nicht geändert |
| Test-PIN nicht im Build | `zcat < firmware/data/assets/index-*.js.gz \| grep -c "Test-PIN"` | ✅ 0 (der Hinweis steht nur im Dev-Server) |

## 2. QA-Admin gegen den Mock (`scripts/qa-admin.mjs`)

Aufruf: `bash scripts/dev.sh --port 5197 --strictPort &` und dann `node scripts/qa-admin.mjs http://localhost:5197`. Ergebnis: **37 OK, 0 FAIL**.

| Bereich | Geprüft | Ergebnis |
| --- | --- | --- |
| Anmeldung | Test-PIN → Token (32 Hex, 1800 s); PIN als Zahl → 400; ohne/falsches Token → 401 | ✅ |
| Fehlversuche | 401 mit `attemptsLeft` 2, dann 1 (auch bei falschem Format), 3. Versuch → 423 mit `Retry-After`/`retryAfterS` | ✅ |
| Sperre | Richtige PIN während der Sperre → 423; bestehende Tokens bleiben gültig; nach Ablauf klappt das Login (Oberfläche, siehe 3.) | ✅ |
| Simulation | Werte werden geklemmt (0–100, Tank ≤ 400, −10–60 °C), Health gerundet; falscher Typ → 400 und nichts übernommen; `null` → echt | ✅ |
| Presets | alle 8 setzen die Werte aus `docs/api.md`, je ein neues `notice.seq` mit passendem `kind`, Pumpe bleibt aus | ✅ |
| Sensor offline | `moistureValid: false`, `moisturePct` bleibt eine Zahl | ✅ |
| Grenzen unter Simulation | simulierter Tank leer → `POST /api/water` 409; `autoWaterBlocked`; simulierte trockene Erde (5 %, Automatik an) startet **keine** Pumpe; `seconds: 60` → 10 s; LED-Test bei laufender Pumpe → 409; Gießen direkt nach Stopp → 429 | ✅ |
| Kalibrierung | trocken − nass < 200 → 400; `ledMaxMa` 900 → 500; `mlPerSecond` auf eine Nachkommastelle; Gießschwelle = `settings.moisture.value`; `reset all` → Werkseinstellung | ✅ |
| Abmelden, Body-Grenze | Logout → Token ungültig (401); Body > 512 Bytes → 413 | ✅ |
| Token-Ablauf (30 min), höchstens 2 Tokens | nur im Host-Test (`admin_test.cpp`) geprüft, nicht gegen den Mock (30 min Wartezeit) | ✅ Host-Test |

## 3. Oberfläche (Headless-Chrome, 390 × 844, gegen den Mock)

Werkzeug: `puppeteer-core` mit eigenem Wegwerf-Profil (gstack `/browse` war auf diesem Rechner nicht installiert). „Bild“ = Bildschirmfoto angesehen, „Text“ = Ergebnis aus dem Skript (URL, Statustext, Wert am Mock).

| Ablauf | Beleg | Ergebnis |
| --- | --- | --- |
| `/demo` → „Admin-Modus“ → `/admin` (Ziffernblock, Tab Regulation aktiv) | Bild | ✅ |
| Falsche PIN → „Falsche PIN. Noch 2 Versuche.“ | Bild | ✅ |
| 3 Fehlversuche → „Zu viele Fehlversuche. Bitte N s warten.“, Ziffernblock gesperrt, zählt herunter; nach Ablauf Login möglich | Text | ✅ |
| Richtige PIN → `/admin/panel` (alle Karten) | Bild | ✅ |
| Neuladen behält die Anmeldung (sessionStorage) | Text | ✅ |
| Ereignis „Tank Warnung“ → Rückmeldung unten, Mitteilungs-Banner, Live-Aktivität „< 1 Tag“, Chip „Demo-Modus aktiv“ unter der Insel | Bild | ✅ |
| Bodenfeuchte simulieren, Regler auf 17 → `GET /api/state` meldet 17 | Bild + Text | ✅ |
| Chip auf `/monitoring` sichtbar, Tippen öffnet `/admin/panel` | Bild + Text | ✅ |
| „Sensor offline“ → Kachel „–“ + „Sensor offline“, Bodenfeuchte-Seite ohne Zahl mit Hinweis, Healthbar-Faktor „Sensor offline“ 0 %, Mitteilung „Bodensensor offline“ | Bild | ✅ |
| „App offline zeigen“ → Kacheln gedimmt, Mitteilung „Topf offline“ | Bild | ✅ |
| Kalibrierung trocken 2800 / nass 2700 → Fehlermeldung, nichts gesendet | Bild | ✅ |
| „Alles echt“ → Chip weg, „Alle Werte echt“ | Bild | ✅ |
| „Demo-Hinweis ausblenden“ → Chip auf `/monitoring` weg (auch nach Neuladen), Statuskarte nennt Simulation weiter; Schalter aus → Chip wieder da | Bild + Text | ✅ |
| „Abmelden“ → `/demo`, Token gelöscht | Text | ✅ |
| `/admin/panel` ohne Token → `/admin` (ohne Meldung); Token wird ungültig (401) → zurück zur PIN mit „Anmeldung abgelaufen“ | Text | ✅ |
| „Einrichtung neu starten“ | – | nicht im Durchlauf (setzt Onboarding-Flag zurück, schaltet „App offline zeigen“ aus) |

**Beobachtung:** „Alles echt“ (oder das Ende einer Simulation) kann eine abgeleitete Mitteilung auslösen, z. B. „Wassertank aufgefüllt“, weil die App den Wechsel vom simulierten zum echten Wert wie einen echten Zustandswechsel auswertet. Für die Vorführung harmlos, siehe `docs/demo-ablauf.md`.

**Noch offen:** systematischer Vergleich aller Seiten mit den Figma-Bildern in `docs/figma-screens/` (Aufgabe G) und ein Test auf echten Handys (iOS Safari, Android Chrome) im Hotspot.

## 4. Keine PIN im öffentlichen Verlauf

`git log --all -p` nach `ADMIN_PIN`, `"pin"` und PIN-Zuweisungen durchsucht:
- `firmware/topf/config.local.h` ist gitignored und war nie im Repo.
- Die Vorlage `config.local.h.example` enthält nur den Platzhalter `0000`; der Mock kennt nur `0000`.
- `firmware/test/admin_test.cpp` nutzt `"4711"` als gekennzeichneten **Testwert**. **Diese Zahl nicht als echte Geräte-PIN verwenden.**
- Sonst keine PIN-Werte im Verlauf. ✅

## 5. Am Gerät noch zu prüfen (nur mit Freigabe, XIAO am USB)

PIN aus `config.local.h` wirkt (Standard-PIN-Warnung verschwindet), 3 Fehlversuche → Sperre, Admin-Ereignisse ändern die LED-Ringfarbe (siehe Preset-Tabelle in `docs/api.md`), LED-Test bleibt unter dem Stromlimit, Automatik gießt bei Simulation nicht, Simulation ist nach Neustart weg, Kalibrierung bleibt nach Neustart.
