// Grüner Topf – Firmware-Basis (Seeed XIAO ESP32-S3)
// Hotspot "Gruener-Topf", liefert die App aus LittleFS und steuert Sensor, Pumpe und LEDs per REST-API.
// Hardware-Logik stammt aus firmware/legacy/Topf_Lite.ino. loop() blockiert nie.
#include "config.h"
#include "hardware.h"
#include "net.h"

void setup() {
  Serial.begin(115200);
  // Admin-PIN nie ausgeben. Nur warnen, wenn die Standard-PIN aktiv ist (keine config.local.h oder dort noch der Platzhalter).
  if (strcmp(ADMIN_PIN, "0000") == 0) {
    Serial.println("WARNUNG: Admin-PIN ist die Standard-PIN 0000. Fuer echte Nutzung config.local.h anlegen (Vorlage: config.local.h.example).");
  }
  hwBegin();    // Pumpe zuerst auf LOW, dann Sensor, LEDs, Preferences
  netBegin();   // Hotspot, DNS, Webserver
}

void loop() {
  hwUpdate();
  netUpdate();
  delay(1);     // gibt anderen Tasks Zeit; kein blockierendes Warten
}
