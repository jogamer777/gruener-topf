// Grüner Topf – Hardware: Sensor, Pumpe, LEDs, Taster, Tank, Einstellungen
// Alles ist nicht-blockierend: hwUpdate() wird in jedem loop() aufgerufen.
#pragma once
#include <Arduino.h>

struct Setting {
  int value;      // Wert (Bereich je Einstellung, siehe hwApplySettings)
  bool autoMode;  // „auto“-Schalter
};

struct Settings {
  Setting rimlight;     // 0–100: LED-Helligkeit in %
  Setting moisture;     // 0–100: Soll-Bodenfeuchte in %; auto = automatisches Gießen
  Setting temperature;  // 10–35: Soll-Temperatur in °C (nur gespeichert, keine Regelung)
};

enum PumpResult { PUMP_OK, PUMP_TANK_EMPTY };

void hwBegin();
void hwUpdate();

// Sensor / Tank
int   hwMoisturePct();
int   hwMoistureRaw();
float hwTankMl();
int   hwTankPct();
float hwChipTempC();
int   hwHealth();           // 0–100, aus Bodenfeuchte (relativ zum Sollwert) und Tank

// Pumpe (immer mit hartem Zeitlimit MAX_PUMPZEIT_MS). Läuft sie schon, wird die Laufzeit neu gesetzt (nicht addiert).
PumpResult hwPumpStart(unsigned long seconds, unsigned long *effectiveMs);
void hwPumpStop();
bool hwPumpOn();

// Tank
void hwTankRefill();

// Einstellungen (Werte werden geklemmt und in Preferences gespeichert)
Settings hwGetSettings();
void hwApplySettings(const Settings &s);
