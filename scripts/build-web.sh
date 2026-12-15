#!/usr/bin/env bash
# Baut die React-App und legt sie gzip-komprimiert in firmware/data/ ab (LittleFS-Image des ESP).
# Aufruf: bash scripts/build-web.sh   (aus beliebigem Verzeichnis)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/app"
OUT="$ROOT/firmware/data"
BUDGET=$((1536 * 1024))   # 1,5 MB (Summe aller Dateien in firmware/data/)

echo "==> App bauen (npm ci, lint, build)"
cd "$APP"
npm ci
npm run lint
npm run build

echo "==> Nach firmware/data/ kopieren"
rm -rf "$OUT"
mkdir -p "$OUT"
cp -R "$APP/dist/." "$OUT/"

echo "==> Komprimieren (gzip -9, außer .webp/.woff2/.png)"
while IFS= read -r -d '' f; do
  case "$f" in
    *.webp|*.woff2|*.png|*.gz) continue ;;
  esac
  gzip -9 -n -c "$f" > "$f.gz"
  rm "$f"
done < <(find "$OUT" -type f -print0)

echo "==> Dateien in firmware/data/"
total=0
printf '%10s  %s\n' "Bytes" "Datei"
while IFS= read -r -d '' f; do
  size=$(wc -c < "$f" | tr -d ' ')
  total=$((total + size))
  printf '%10d  %s\n' "$size" "${f#"$OUT"/}"
done < <(find "$OUT" -type f -print0 | sort -z)
printf '%10d  %s\n' "$total" "SUMME (Budget: $BUDGET)"

if [ "$total" -gt "$BUDGET" ]; then
  echo "FEHLER: firmware/data/ ist $total Bytes groß, Budget ist $BUDGET Bytes (1,5 MB). Bilder/Schriften/Bundle verkleinern." >&2
  exit 1
fi
echo "OK: Größenbudget eingehalten ($total von $BUDGET Bytes)."
