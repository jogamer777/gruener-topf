# Demo-Ablauf: Vorführung des Grünen Topfs

Schritt-für-Schritt-Anleitung für eine Vorführung vor Publikum mit dem Lite-Gerät (XIAO ESP32-S3) und einem Handy.

> **Wichtiger Hinweis (Stand dieser Anleitung):** Firmware und Admin-Modus sind **am echten Gerät noch nicht getestet**.
> Geprüft sind bisher nur der Build, die Host-Tests der Logik und die App mit der Mock-API (siehe `docs/hardware.md`, Abschnitt „Status der Prüfungen“).
> Hotspot, Captive-Portal, Pumpe, LEDs, Admin-Endpunkte und Kalibrierung müssen vor der ersten echten Vorführung einmal vollständig durchgespielt werden.
> Diese Anleitung beschreibt das geplante Verhalten laut `docs/api.md` und `docs/admin-modus.md`.

Kurzfassung: **Vortag** alles flashen und testen → **10 Minuten vorher** Topf an, Handy verbinden, Admin kurz testen, Einrichtung zurücksetzen → **Vorführung** von der Einrichtung bis zu den Ereignissen → **danach** „Alles echt“ und „Abmelden“.

## 1. Vorbereitung am Vortag

Befehle stehen im `README.md` und in `HANDOVER.md` (Abschnitt „Befehle“). Flashen nur mit dem Gerät am USB und mit Bedacht: `scripts/flash.sh` schreibt in den Flash.

- [ ] **Admin-PIN gesetzt:** `firmware/topf/config.local.h` aus `config.local.h.example` angelegt und eine eigene PIN (4–8 Ziffern) eingetragen. Die Datei ist gitignored und wird **nie** committet.
      Fehlt die Datei, gilt am Gerät die Standard-PIN `0000`. Die steht im öffentlichen Repo und schützt nichts. Auch den Testwert aus dem Host-Test (`firmware/test/admin_test.cpp`) nicht verwenden.
- [ ] **Firmware gebaut und geflasht** (`arduino-cli compile …`, dann `scripts/flash.sh fw <Port>`), erst **nach** dem Anlegen von `config.local.h`.
- [ ] **App gebaut und ins LittleFS geflasht:** `bash scripts/build-web.sh`, `bash scripts/check-offline.sh`, dann `scripts/flash.sh fs <Port>`.
- [ ] **Einmal komplett durchgespielt:** WLAN `Gruener-Topf` erscheint, App öffnet sich, Gießen, LED-Test, Admin-Login und alle Ereignisse funktionieren.
- [ ] **Pumpe kalibriert:** Taster kurz drücken (6 s Pumpe), Menge im Messbecher auffangen, ml durch 6 teilen, Wert im Admin-Panel unter „Kalibrierung“ → Pumpe ml/s speichern. Der Standard 10 ml/s ist nur ein Startwert.
- [ ] **Sensor kalibriert** (optional): Rohwert trocken (Luft) und nass (Wasserglas) im Admin-Panel ablesen und unter „Kalibrierung“ eintragen.
- [ ] **Tank gefüllt** und als voll gemeldet (Taster 2 s halten oder „Tank voll“ im Admin-Panel). Der Tank wird nur **berechnet**, nicht gemessen.
- [ ] **Topf mit Erde oder Untersetzer:** Beim Gießen fließt echtes Wasser (60 ml je Portion).
- [ ] **Handy:** Akku voll, Ladekabel eingepackt, Bildschirmsperre und Energiesparmodus aus, Bildschirmhelligkeit hoch, Benachrichtigungen anderer Apps stumm („Nicht stören“).
- [ ] **Stromversorgung des Topfs** (USB-Netzteil oder Powerbank) und Ersatzkabel eingepackt.
- [ ] PIN **nicht** auf einen Zettel am Topf schreiben. Das WLAN ist offen, die PIN ist nur ein Schutz gegen versehentliches Verstellen.

## 2. Zehn Minuten vorher

Vorbereitung und Vorführung im **selben Browser und Tab** machen: Die Admin-Anmeldung und der Stand der Einrichtung liegen im Speicher des Browsers.

1. **Topf einschalten.** Der LED-Ring zeigt nach dem Start den Zustand (grün = alles gut).
2. **Handy mit dem WLAN `Gruener-Topf` verbinden** (offenes Netz, kein Passwort).
   - Meldet das Handy „Kein Internet“, **verbunden bleiben** wählen. Das Netz hat absichtlich kein Internet.
   - Mobile Daten ausschalten, damit das Handy nicht ins Mobilfunknetz wechselt.
3. **App öffnen:** Meist öffnet sich die App von selbst über das Captive-Portal. Sonst im Browser die Adresse `192.168.4.1` eingeben.
   Vermutung (am Gerät noch nicht geprüft): Im normalen Browser bleibt die App eher offen als im kleinen Captive-Portal-Fenster. Beim Probelauf am Vortag klären.
4. **Admin-Modus kurz testen:**
   1. Regulation → Zahnrad („Einstellungen (Demo)“) → Zeile „Admin-Modus“.
   2. PIN eingeben, Haken-Taste drücken. Das Panel `/admin/panel` öffnet sich.
   3. Uhrzeit prüfen: Unter „Werte simulieren“ steht bei „Uhrzeit des Topfs“ die echte Zeit (die App sendet die Handy-Uhrzeit selbst). Steht dort „nicht gesetzt“: Karte „Topf“ → „Uhrzeit“.
   4. „Tank Warnung“ tippen: Banner erscheint, Chip „Demo-Modus aktiv“ unter der Live-Aktivität, Ring am Topf gelb.
   5. „Alles echt“ tippen. Der Knopf ist nur aktiv, solange etwas simuliert wird. Die Statuskarte zeigt danach „Alle Werte echt“.
5. **Automatik bedenken:** Ohne Simulation gießt der Topf selbst, sobald der Sensor trockene Erde misst (auch wenn er in der Luft steckt). Sensor in feuchte Erde stecken oder unter Regulation → Bewässerung „Automatisch gießen“ ausschalten. Achtung: „Einrichtung abschließen“ im Onboarding schaltet die Automatik wieder ein.
6. **Nicht gießen zum Testen**, oder nur einmal: Probe-Gießen zieht vom Gießbudget ab (siehe Notfälle).
7. **Checkliste** (Panel ist noch offen):

   | Prüfen | Soll |
   | --- | --- |
   | Statuskarte im Admin-Panel | „Alle Werte echt“, kein Chip „Demo-Modus aktiv“ |
   | Ring am Topf | grün (oder orange, wenn die Erde wirklich trocken ist) |
   | Tank | voll gemeldet |
   | Handy | Bildschirmsperre aus, Akku voll |

8. **Frisch anmelden:** Die Admin-Anmeldung gilt fest **30 min** ab Login, auch wenn sie benutzt wird (Restzeit oben im Panel: „Angemeldet · noch … min“). Deshalb direkt vor dem Start „Abmelden“ und sofort wieder mit der PIN anmelden. Dann reichen die 30 min für die Vorführung.
9. **Als Letztes die Einrichtung zurücksetzen:** Im Panel unter „Vorführung“ → „Einrichtung neu starten“ und bestätigen. Die App springt ins Onboarding und wartet dort auf das Publikum.
   Das gilt nur für **dieses** Handy. Der Topf behält seine Werte, die Anmeldung bleibt bestehen.

## 3. Ablauf der Vorführung

Faustregel für die Reihenfolge: **erst echt, dann simuliert.** Echtes Gießen vor den Ereignissen zeigen, denn nach „Tank leer“ ist Gießen gesperrt.

### 3.1 Onboarding (Einrichtung)

1. „Einrichtung starten“ tippen.
2. **Verbinden:** Die App prüft die Verbindung zum Topf, die drei Schritte haken nacheinander ab.
   Findet sie den Topf 10 s lang nicht, erscheint die Fehlerseite (siehe Notfälle).
3. **Pflanze wählen** und bestätigen.
4. **Wasser:** Anleitung zum Befüllen. „Als voll melden“ fragt noch einmal nach; nur bestätigen, wenn der Tank wirklich voll ist.
5. **Konfiguration:** Betriebsart wählen (empfohlen: Automatik), dann „Einrichtung abschließen“.
   Achtung: Das schreibt echt an den Topf (Lichtplan 08:00–20:00, Automatik für Licht, Gießen und Temperatur).

Erzählpunkt: Der Topf spannt sein eigenes WLAN auf und liefert die App selbst aus. Es gibt keinen Router und kein Internet.

### 3.2 Intro

Der Ladebalken füllt sich bis zum aktuellen Health-Wert der Pflanze, danach geht es von selbst zum Monitoring.

### 3.3 Monitoring

- **Healthbar:** Gesundheit der Pflanze aus Bodenfeuchte (70 %) und Tankstand (30 %).
- **Bodenfeuchte:** echter Sensor im Topf.
- **Wassertank:** berechnet aus der Pumpzeit, „noch X Gießvorgänge“.
- **Lichtzyklus:** täglicher Lichtplan der Leuchtstäbe.
- **Gerätetemperatur (Demo):** Chip-Temperatur, kein Raumklima. Ehrlich so ansagen.
- **Live-Aktivität** oben: antippen zeigt die Kurzinfos.

### 3.4 Regulation

- **Rimlight (Leuchtstäbe):** Regler im Modus „Manuell“ ändern, die Stäbe am Topf reagieren. Im Modus „Automatik“ folgen sie dem Lichtplan.
- **Bodenfeuchte:** Der Regler ist die Gießschwelle. Bei „Automatisch gießen“ gießt der Topf selbst, wenn die Erde trockener ist.
- **Gerätetemperatur:** Der Regler ist nur eine Demo und steuert nichts am Topf.

### 3.5 Gießen

1. Regulation → Bewässerung → „Jetzt gießen“. Die Pumpe läuft eine Portion (60 ml, ca. 6 s), die App zeigt den Fortschritt.
2. Erneutes Tippen während des Laufs stoppt die Pumpe.
3. Danach gilt eine Pause von 5 s. Das ist Absicht (Schutz der Pumpe), siehe Notfälle.

Alternative ohne Handy: Taster am Topf kurz drücken.

### 3.6 Ereignisse über das Admin-Panel

Regulation → Zahnrad → „Admin-Modus“ → Panel, Karte „Ereignisse“. Mit gültiger Anmeldung (Abschnitt 2, Schritt 8) geht es ohne PIN direkt ins Panel; sonst erst die PIN eingeben. Jedes Ereignis setzt simulierte Werte und schickt eine **Mitteilung (Banner) an alle verbundenen Handys** (außer im Onboarding). Die Pumpe läuft dabei nie.

Empfohlene Reihenfolge:

| Schritt | Knopf | Was das Publikum sieht |
| --- | --- | --- |
| 1 | **Tank Warnung** | Banner „Wassertank fast leer“, Tank 25 %, Live-Aktivität warnt, Ring gelb pulsierend |
| 2 | **Pflanze kritisch** | Banner „Pflanze kritisch“, Healthbar 20 %, Ring orange, schneller pulsierend |
| 3 | **Alles stabil** | Banner „Pflanze wieder stabil“, Healthbar 90 %, Tank 75 %, Ring grün |
| 4 | **Sensor offline** | Banner „Bodensensor offline“, Bodenfeuchte ohne Messwert, Ring violett pulsierend |
| 5 | Schalter **App offline zeigen** | Mitteilung „Topf offline“, Kacheln gedimmt, ohne dem Topf den Strom zu nehmen. Wirkt auf **allen** Handys im Hotspot (das Admin-Panel bleibt bedienbar). Danach wieder ausschalten |

**Zwischen zwei Ereignissen etwa 10 s warten.** Das Banner steht 5 s, die App fragt den Topf alle 2 s ab, und der Topf meldet immer nur das jüngste Ereignis. Wer zwei Knöpfe schnell hintereinander tippt, sieht die Werte beider Ereignisse, aber unter Umständen nur ein Banner.

Weitere Knöpfe bei Bedarf: „Tank leer“ (Gießen gesperrt, Ring rot), „Pflanze durstig“ (Erde trocken), „Gießen fertig“ (ohne Pumpe), „Mitteilung testen“ (nur Banner, Ring blitzt weiß).

Gut zu wissen:

- Nach dem Auslösen zurück zum Monitoring gehen, damit das Publikum die geänderten Werte sieht. Das Banner erscheint auf jeder Seite (außer im Onboarding); Tippen darauf führt zur passenden Detailseite.
- Ein zweites Handy im Topf-WLAN (z. B. beim Publikum) zeigt dieselben Banner. Das wirkt gut, belegt aber einen der höchstens 4 Plätze im Hotspot.
- Tank-Banner erscheinen nur, wenn auf der Seite „Füllstand Wassertank“ die Mitteilungen eingeschaltet sind (Standard: an).
- Solange etwas simuliert wird, steht überall unter der Live-Aktivität der Chip **„Demo-Modus aktiv“**. Tippen darauf öffnet das Panel. Auch nach „Alles stabil“ bleibt der Chip an, das ist richtig: Die Werte sind weiter simuliert.
- Soll das Publikum den Chip nicht sehen: in der Statuskarte des Panels **„Demo-Hinweis ausblenden“** einschalten. Das gilt für **alle** Handys und bleibt am Topf gespeichert (auch nach Neustart). Zurück ins Panel dann über Regulation → Zahnrad → „Admin-Modus“. Nach der Vorführung wieder ausschalten.
- Karte „Topf“ zeigt **„Ring am Topf: …“**: was der LED-Ring gerade anzeigt. So sieht man auch ohne Blick auf den Topf, ob ein Ereignis angekommen ist. Der Schalter **„Ring pulsiert bei ‚alles gut‘“** macht das grüne Atmen ruhig (Warnfarben pulsieren weiter).
- Im Demo-Modus **gießt die Automatik nicht** (Sicherheitsregel). Manuelles Gießen bleibt mit allen Grenzen möglich.
- Unter „Werte simulieren“ lässt sich jeder Faktor einzeln einstellen (Schalter an, dann Regler): Bodenfeuchte, Wassertank, Healthbar, Gerätetemperatur, Uhrzeit des Topfs, Sensor offline.
- Karte „Topf“: „LED-Test“ (5 s Farbdurchlauf) ist ein guter Effekt am Gerät. Er startet nicht, solange die Pumpe läuft.

### Vollbild auf dem iPhone (empfohlen)

Safari kann Webseiten nicht im Vollbild zeigen. Die App lässt sich aber als Web-App auf den Home-Bildschirm legen und startet dann **ohne Safari-Leisten**. Die Live-Insel liegt dann wie im Figma genau auf der echten Dynamic Island, und die Tab-Leiste rückt über den Home-Balken.

1. Mit dem WLAN „Gruener-Topf“ verbinden und in **Safari** `http://192.168.4.1` öffnen (nicht im Anmelde-Fenster, das nach dem Verbinden aufgeht).
2. Teilen-Symbol → **„Zum Home-Bildschirm“** → „Als Web-App öffnen“ an lassen → Hinzufügen.
3. Ab jetzt die App über das Icon „Grüner Topf“ starten (das WLAN des Topfs muss verbunden sein).

Hinweise: Die Web-App hat einen **eigenen Speicher**, getrennt von Safari: Einrichtung, Admin-Anmeldung und Mitteilungsliste beginnen dort neu. Die Statusleiste (Uhrzeit, Akku) ist dort weiß auf hellem Hintergrund und daher schwer lesbar (Vorgabe von iOS für Vollbild-Web-Apps).

### Pumpe

Die Pumpe ist **nach jedem Einschalten des Topfs aus** (Vorführgerät). Gießen geht erst, wenn im Admin-Panel unter „Topf“ **„Pumpe freigeben“** eingeschaltet ist; das gilt für App, Taster und Automatik. Vorher zeigt die Bewässerung „Pumpe ausgeschaltet“. Ausschalten stoppt eine laufende Pumpe sofort. Die Kalibrierung (Sensor trocken/nass, ml/s, LED-Limit) bleibt dagegen dauerhaft im Topf gespeichert, auch über Neustart und erneutes Flashen.

### Mit mehreren Handys (ein Admin-Handy, ein oder mehrere Vorführ-Handys)

Getestet mit drei Browsern gleichzeitig gegen den Mock (ein Admin, zwei Vorführ-Handys). Alle Handys fragen den Topf alle 2 s ab, der Topf ist die einzige Wahrheit:

- **Ereignisse, Werte, „App offline zeigen“, „Demo-Hinweis ausblenden“** kommen auf jedem Vorführ-Handy nach etwa 1–2 s an, jede Mitteilung genau einmal je Handy.
- **Ereignisse höchstens etwa alle 3 s auslösen.** Der Topf hält nur das jüngste Ereignis bereit; zwei Ereignisse innerhalb einer Abfrage (2 s) kommen auf den anderen Handys als **eines** an (das letzte). Werte und Ring stimmen trotzdem.
- **Gleichzeitig „Jetzt gießen“ auf zwei Handys:** Es läuft genau **eine** Portion, beide zeigen „Pumpe läuft“ (die Pumpe wird nie verlängert).
- **Gleichzeitig denselben Regler verstellen:** Der zuletzt gesendete Wert gilt; nach spätestens etwa 2 s zeigen alle Handys denselben Wert.
- **Pro Handy** bleiben: Mitteilungsliste und Glocken-Punkt, der Schalter „Benachrichtigung erhalten“ auf der Tank-Seite (ist er auf einem Vorführ-Handy aus, kommen dort keine Tank-Banner), Onboarding.
- **Gesperrter Bildschirm / App im Hintergrund:** Der Browser fragt dann nicht ab. Ein Ereignis, das länger als 20 s zurückliegt, erscheint danach nicht mehr als Banner; die Werte stimmen nach dem Aufwecken sofort wieder. Vorführ-Handys deshalb wach halten.
- **Admin-Anmeldung:** höchstens 2 gleichzeitig. Meldet sich ein drittes Handy an, fliegt das älteste raus (es landet wieder bei der PIN). Nur ein Handy als Admin benutzen.
- Höchstens 4 Handys gleichzeitig im Hotspot (Firmware-Grenze).

## 4. Aufräumen danach

Reihenfolge einhalten:

1. **„Alles echt“** im Panel tippen. Das schaltet auch „App offline zeigen“ aus. „Demo-Hinweis ausblenden“ von Hand wieder ausschalten (er bleibt sonst am Topf gespeichert). Statuskarte zeigt „Alle Werte echt“.
   Dabei kann noch ein Banner wie „Wassertank aufgefüllt“ oder „Pflanze wieder stabil“ erscheinen: Die App wertet den Sprung vom simulierten zum echten Wert wie einen echten Zustandswechsel aus. Das ist harmlos.
2. **„Abmelden“** tippen.
   Achtung: „Abmelden“ allein setzt die Simulation **nicht** zurück. Dann bleibt der Chip „Demo-Modus aktiv“ auf allen Handys an und die Automatik gießt nicht.
3. Für die nächste Vorführung: Abschnitt 2 erneut durchgehen. Dort wird mit „Einrichtung neu starten“ auch das Onboarding zurückgesetzt (nur auf diesem Handy; Vorführ-Handys über Regulation → Zahnrad → „Einrichtung von vorne“).
   Hinweis: „Einrichtung neu starten“ springt sofort ins Onboarding und verlässt das Panel. Deshalb vorher „Alles echt“ tippen.
4. Tank nachfüllen und als voll melden („Tank voll“ oder Taster 2 s).
5. Topf ausschalten, wenn er nicht mehr gebraucht wird. Ein Neustart löscht ohnehin Simulation, Anmeldungen und PIN-Sperre (die Kalibrierung bleibt).

## 5. Notfälle und Fehlerbilder

| Fehlerbild | Ursache | Abhilfe |
| --- | --- | --- |
| **App lädt nicht** | Handy nicht im Topf-WLAN, Handy hat ins Mobilfunknetz gewechselt, Captive-Portal-Fenster geschlossen | WLAN `Gruener-Topf` prüfen, „Verbunden lassen“ bestätigen, mobile Daten aus, im Browser `192.168.4.1` eingeben |
| **Onboarding zeigt „Topf nicht gefunden“** | Topf nach 10 s nicht erreichbar | Strom und WLAN prüfen, näher an den Topf gehen, erneut versuchen |
| **Topf offline** (Offline-Banner in der App) | Topf ohne Strom, neu gestartet, Handy aus dem WLAN gefallen | Strom prüfen, „Erneut verbinden“, WLAN neu verbinden. Höchstens 4 Handys gleichzeitig im Hotspot. Ist nur „App offline zeigen“ an: im Panel ausschalten |
| **Pumpe läuft nicht: „Tank ist leer“** (HTTP 409) | Berechneter Tank leer, oder Ereignis „Tank leer“ simuliert | Tank füllen, „Tank voll“ (Panel) oder Taster 2 s. Bei Simulation „Alles echt“ |
| **Pumpe läuft nicht: „Bitte kurz warten“** | Sperre (HTTP 429): 5 s Mindestpause nach jedem Gießen, oder Gießbudget aufgebraucht | Wartezeit abwarten (der Knopf zeigt sie). Budget: höchstens **240 ml je 10 min** (4 Portionen am Stück, danach eine Portion je 2,5 min). Probe-Gießen zählt mit |
| **Pumpe stoppt nach 10 s** | Hartes Zeitlimit je Lauf | Gewollt, kein Fehler |
| **PIN gesperrt** | 3 falsche PINs in Folge | **30 s** warten, der Ziffernblock zählt herunter. Die Sperre gilt für das ganze Gerät. Ein Neustart des Topfs hebt sie auf |
| **„Anmeldung abgelaufen“** | Admin-Anmeldung gilt fest 30 min ab Login | PIN erneut eingeben. Höchstens 2 Anmeldungen gleichzeitig, eine dritte verdrängt die älteste |
| **LEDs flackern** | Am Gerät noch nicht geprüft (FastLED zusammen mit aktivem WLAN) | Keine erprobte Abhilfe. Stellschraube ist das LED-Stromlimit unter „Kalibrierung“ (höchstens 500 mA). Beobachtung in `HANDOVER.md` festhalten |
| **Uhrzeit fehlt nach Stromverlust** | Der Topf hat keine Uhr. Nach einem Neustart ist die Zeit weg, der Lichtplan gilt dann als **„immer an“** | App geöffnet lassen, sie sendet die Handy-Zeit selbst neu. Sonst im Panel unter „Topf“ → „Uhrzeit“ |
| **Ereignisse wirken nicht mehr** | Topf neu gestartet: Simulation und Anmeldung sind weg | Neu anmelden, Ereignis erneut auslösen |
| **Topf gießt von selbst** | Automatik bei trockener Erde (ohne Simulation), Pause 20 min zwischen zwei automatischen Portionen | Gewollt. Wer das nicht will: unter Regulation → Bewässerung „Automatisch gießen“ ausschalten |

## Siehe auch

- `docs/admin-modus.md`: Konzept und Sicherheitsmodell des Admin-Modus
- `docs/api.md`: Vertrag zwischen App und Firmware, Abschnitt „Admin-Modus (v1.2)“ und `POST /api/water`
- `docs/hardware.md`: Pins, Hotspot, Pumpensicherheit, Kalibrierung, Prüfstatus
- `HANDOVER.md`: aktueller Stand und Befehle
