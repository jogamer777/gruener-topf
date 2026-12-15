# AGENTS.md – Regeln für alle Claude-Instanzen und Subagenten

Projekt: **Grüner Topf** (smarter Pflanztopf, Schulprojekt, Demo-Gerät „Lite“ mit XIAO ESP32-S3).
Ziel: Der Topf spannt ein WLAN auf und liefert die App (React) selbst aus. Ein Vorführgerät verbindet sich und steuert den Topf.

## Sprache
Antworten, Doku und UI-Texte auf **Deutsch** mit korrekten Umlauten. Code-Bezeichner bleiben englisch/original.

## Arbeitsweise
1. Zuerst `HANDOVER.md` und `TASKS.md` lesen. Der Stand dort ist die Wahrheit, nicht der Chat.
2. Ein Agent = ein Branch (`agent/<name>`), kleine Commits, nach jedem Schritt `git push`.
3. Nach jedem abgeschlossenen Schritt in `TASKS.md` abhaken und committen (damit eine neue Instanz sofort weitermacht).
4. Befehle und Fallstricke, die du herausfindest, gehören in `HANDOVER.md` (Abschnitt „Befehle“ / „Fallstricke“).
5. Dateien zweier paralleler Agenten dürfen sich nicht überschneiden. Zuständigkeiten:
   - Frontend: `app/src/**`
   - Firmware: `firmware/topf/**`
   - Vertrag & Doku: `docs/**`, `scripts/**`
6. Commit-Nachrichten: kurz, deutsch oder englisch, Präfix `app:`, `fw:`, `docs:`, `build:`.
   Letzte Zeile jeder Commit-Nachricht: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`

## Verträge (nicht eigenmächtig brechen)
- `docs/api.md` ist der Vertrag zwischen App und Firmware. Änderungen dort zuerst, dann Code, und in `TASKS.md` vermerken.
- `docs/design-spec.md` ist die Design-Wahrheit aus Figma. Abweichungen begründen.

## Harte Regeln
- **Datenschutz:** Kein Chatverlauf, keine E-Mail-Adresse, keine Passwörter, keine Tokens, keine privaten Pfade/Namen im Repo. Figma-Token nur lokal (`.env`, gitignored).
- **Browser:** Zum Testen von Webseiten gstack `/browse` benutzen, **nie** `mcp__claude-in-chrome__*`.
- **Hardware:** Flashen, Pumpe laufen lassen und alles, was am echten Gerät etwas bewegt, nur nach ausdrücklicher Bestätigung der Nutzerin/des Nutzers und wenn das Gerät am USB hängt. Pumpe nie ohne Zeitlimit.
- **Keine Internet-Ressourcen in der App:** Der Hotspot hat kein Internet. Schriften, Bilder und Skripte müssen lokal im Build liegen.
- **Größenbudget:** `firmware/data/` (gzip) unter 1,5 MB. Der Build bricht sonst ab.
- Build-Python: `python3.11` (nicht `python3`). Browser-Tests: nur 390-px-Breite als Hauptziel (Smartphone).
