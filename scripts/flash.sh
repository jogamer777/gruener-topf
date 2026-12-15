#!/usr/bin/env bash
# Grüner Topf – Firmware und/oder LittleFS-Image (App) auf den XIAO ESP32-S3 flashen.
#
# ACHTUNG: Dieses Skript schreibt in den Flash des echten Geräts.
#          NUR NACH AUSDRÜCKLICHER BESTÄTIGUNG DURCH DIE NUTZERIN/DEN NUTZER ausführen,
#          und nur, wenn das Gerät am USB hängt. Es wurde bisher NICHT ausgeführt (nur das
#          Bauen des Images mit mklittlefs wurde getestet).
#
# Aufruf:
#   scripts/flash.sh <fs|fw|all> <serieller-Port>
# Beispiele:
#   scripts/flash.sh fs  /dev/cu.usbmodem101    # nur die App (firmware/data -> LittleFS)
#   scripts/flash.sh fw  /dev/cu.usbmodem101    # nur die Firmware (Bootloader, Partitionen, App)
#   scripts/flash.sh all /dev/cu.usbmodem101    # beides
# Nur bauen, nichts schreiben (ungefährlich):
#   scripts/flash.sh build-fs                   # erzeugt firmware/build/littlefs.bin
#
# Der Offset und die Größe des LittleFS-Images werden aus firmware/topf/partitions.csv gelesen
# (Zeile mit Subtype "spiffs" – so heißt die Daten-Partition auch bei LittleFS).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SKETCH="$ROOT/firmware/topf"
DATA="$ROOT/firmware/data"          # Ausgabe von scripts/build-web.sh (gzip)
BUILD="$ROOT/firmware/build"        # gitignored
PARTS="$SKETCH/partitions.csv"
FQBN="esp32:esp32:XIAO_ESP32S3:CDCOnBoot=cdc,PartitionScheme=default_8MB"   # partitions.csv im Sketch überschreibt das Schema
CORE_VER="3.3.12"
PKG="$HOME/Library/Arduino15/packages/esp32"
MKLITTLEFS="$(ls -d "$PKG"/tools/mklittlefs/*/mklittlefs 2>/dev/null | sort | tail -1)"
ESPTOOL="$(ls -d "$PKG"/tools/esptool_py/*/esptool 2>/dev/null | sort | tail -1)"
BOOT_APP0="$PKG/hardware/esp32/$CORE_VER/tools/partitions/boot_app0.bin"

MODE="${1:-}"
PORT="${2:-}"

# Offset und Größe der Daten-Partition aus partitions.csv (Spalten: Name,Type,SubType,Offset,Size)
read -r FS_OFFSET FS_SIZE < <(awk -F',' '!/^#/ && $3 ~ /spiffs/ { gsub(/ /, "", $4); gsub(/ /, "", $5); print $4, $5 }' "$PARTS")
[ -n "${FS_OFFSET:-}" ] || { echo "Keine spiffs-Partition in $PARTS gefunden" >&2; exit 1; }

build_fs() {
  [ -x "$MKLITTLEFS" ] || { echo "mklittlefs nicht gefunden unter $PKG/tools/mklittlefs" >&2; exit 1; }
  [ -d "$DATA" ] || { echo "$DATA fehlt – zuerst scripts/build-web.sh ausführen" >&2; exit 1; }
  mkdir -p "$BUILD"
  # Seitengröße 256, Blockgröße 4096 = Arduino-ESP32-Standard für LittleFS
  "$MKLITTLEFS" -c "$DATA" -p 256 -b 4096 -s "$((FS_SIZE))" "$BUILD/littlefs.bin"
  echo "LittleFS-Image: $BUILD/littlefs.bin (Offset $FS_OFFSET, Größe $((FS_SIZE)) Bytes)"
}

build_fw() {
  arduino-cli compile --fqbn "$FQBN" --output-dir "$BUILD/fw" "$SKETCH"
}

confirm() {
  [ -n "$PORT" ] || { echo "Port fehlt (z. B. /dev/cu.usbmodem101)" >&2; exit 1; }
  [ -e "$PORT" ] || { echo "Port $PORT existiert nicht – hängt das Gerät am USB?" >&2; exit 1; }
  echo "WARNUNG: Es wird in den Flash des Geräts an $PORT geschrieben (Modus: $MODE)."
  echo "Nur nach Bestätigung, Gerät am USB, Pumpe nicht in Betrieb."
  read -r -p "Zum Fortfahren JA eintippen: " antwort
  [ "$antwort" = "JA" ] || { echo "Abgebrochen."; exit 1; }
}

flash_fs() {
  "$ESPTOOL" --chip esp32s3 --port "$PORT" --baud 921600 write-flash "$FS_OFFSET" "$BUILD/littlefs.bin"
}

flash_fw() {
  # Offsets wie im Arduino-ESP32-Core für ESP32-S3: Bootloader 0x0, Partitionen 0x8000, boot_app0 0xe000, App 0x10000
  "$ESPTOOL" --chip esp32s3 --port "$PORT" --baud 921600 --before default-reset --after hard-reset write-flash \
    -z --flash-mode keep --flash-freq keep --flash-size keep \
    0x0 "$BUILD/fw/topf.ino.bootloader.bin" \
    0x8000 "$BUILD/fw/topf.ino.partitions.bin" \
    0xe000 "$BOOT_APP0" \
    0x10000 "$BUILD/fw/topf.ino.bin"
}

case "$MODE" in
  build-fs) build_fs ;;
  fs)  build_fs; confirm; flash_fs ;;
  fw)  build_fw; confirm; flash_fw ;;
  all) build_fw; build_fs; confirm; flash_fw; flash_fs ;;
  *)   sed -n '2,19p' "$0"; exit 1 ;;
esac
