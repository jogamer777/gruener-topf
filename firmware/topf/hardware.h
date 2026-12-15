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

struct LightPlan {
  bool enabled;
  int fromMin;   // 0–1439, lokale Minuten seit Mitternacht
  int toMin;     // 0–1439
};

enum PumpResult { PUMP_OK, PUMP_TANK_EMPTY, PUMP_RUNNING, PUMP_LOCKED };
enum WaterSource { SRC_APP, SRC_BUTTON, SRC_AUTO };

struct WateringEntry {
  unsigned long endMs;   // millis() beim Pumpenende
  uint16_t ml;
  uint8_t source;        // WaterSource
};

void hwBegin();
void hwUpdate();

// Sensor / Tank
int   hwMoisturePct();
int   hwMoistureRaw();
float hwTankMl();
int   hwTankPct();
float hwChipTempC();
int   hwHealth();           // 0–100, aus Bodenfeuchte (relativ zum Sollwert) und Tank

// Pumpe (immer mit hartem Zeitlimit MAX_PUMPZEIT_MS und unabhängigem Failsafe-Timer).
// `ms` = gewünschte Laufzeit (wird auf MAX_PUMPZEIT_MS und den Resttank begrenzt). Läuft die Pumpe schon, passiert nichts
// (PUMP_RUNNING, keine Verlängerung). Mindestpause und Gießbudget gelten für App und Taster (PUMP_LOCKED), nicht für SRC_AUTO.
PumpResult hwPumpStart(unsigned long ms, WaterSource source, unsigned long *effectiveMs);
unsigned long hwPortionMs();          // Laufzeit einer Portion (PORTION_ML / ML_PER_SECOND)
void hwPumpStop();
bool hwPumpOn();
int hwPumpRemainingS();               // aufgerundet, 0 wenn aus
unsigned long hwWaterLockS();         // Sekunden bis wieder gegossen werden darf (0 = jetzt)
bool hwLastWatering(int *agoMin, int *ml);   // false, wenn seit dem Einschalten nicht gegossen

// Uhrzeit (kommt vom Handy, liegt nur im RAM)
bool hwSetTime(double epochMs, int utcOffsetMin);
bool hwTimeSet();
int  hwLocalMinutes();                // 0–1439 oder -1, wenn die Zeit nicht gesetzt ist

// Lichtplan der Leuchtstäbe (persistent)
LightPlan hwGetLight();
void hwSetLight(const LightPlan &p);  // klemmt auf 0–1439 und speichert
bool hwLightOn();                     // Lichtphase laut Plan (immer an ohne Uhrzeit/Plan)

// Kurzzeitverlauf (RAM): Bodenfeuchte alle HISTORY_INTERVAL_MS, letzte Gießvorgänge
int  hwHistoryCount();
int  hwHistoryMoisture(int i);        // i = 0 ist der älteste
long hwHistorySampleAgoS();           // Alter des jüngsten Punkts, -1 wenn leer
int  hwWateringCount();
WateringEntry hwWatering(int i);      // i = 0 ist der älteste

// Tank
void hwTankRefill();

// Einstellungen (Werte werden geklemmt und in Preferences gespeichert)
Settings hwGetSettings();
void hwApplySettings(const Settings &s);
