#!/usr/bin/env bash
# Prüft firmware/data/ (nach Entpacken der .gz) auf externe http(s)://-Referenzen.
# Der Hotspot hat kein Internet: nichts darf von extern geladen werden.
# Aufruf: bash scripts/check-offline.sh [verzeichnis]   (Standard: firmware/data)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="${1:-$ROOT/firmware/data}"
[ -d "$DATA" ] || { echo "FEHLER: $DATA existiert nicht (erst scripts/build-web.sh ausführen)." >&2; exit 2; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Entpacken (.gz) bzw. kopieren
while IFS= read -r -d '' f; do
  rel="${f#"$DATA"/}"
  mkdir -p "$TMP/$(dirname "$rel")"
  case "$f" in
    *.gz) gzip -dc "$f" > "$TMP/${rel%.gz}" ;;
    *.webp|*.woff2|*.png|*.jpg) ;;   # Binärdateien
    *) cp "$f" "$TMP/$rel" ;;
  esac
done < <(find "$DATA" -type f -print0)

# Whitelist: reine Namespace-/Textstrings, die der Browser nie lädt
#  - w3.org: SVG/XLink/MathML-Namespaces
#  - react.dev/errors, reactrouter.com: Hinweistexte in Fehlermeldungen von React/React Router
#  - http://localhost: Dummy-Basis für URL-Parsing in React Router
#  - tailwindcss.com: Lizenz-Kommentar im CSS
WHITELIST='^https?://(www\.w3\.org/|react\.dev/errors|reactrouter\.com/|localhost$|tailwindcss\.com$)'

hits="$(grep -rhoE "https?://[A-Za-z0-9._~:/?#@!$&'()*+,;=%-]*" "$TMP" | sort -u | grep -Ev "$WHITELIST" || true)"

if [ -n "$hits" ]; then
  echo "FEHLER: externe Referenzen gefunden:" >&2
  echo "$hits" >&2
  echo "Dateien:" >&2
  grep -rlE "https?://" "$TMP" | sed "s#^$TMP/##" >&2
  exit 1
fi
echo "OK: keine externen http(s)://-Referenzen in $DATA."
