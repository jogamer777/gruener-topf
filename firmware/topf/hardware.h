// Grüner Topf – Hardware: Sensor, Pumpe, LEDs, Taster, Tank, Einstellungen
// Alles ist nicht-blockierend: hwUpdate() wird in jedem loop() aufgerufen.
#pragma once
#include <Arduino.h>
#include "sim.h"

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

enum PumpResult { PUMP_OK, PUMP_TANK_EMPTY, PUMP_RUNNING, PUMP_LOCKED, PUMP_DISABLED };   // DISABLED: v1.3, Admin-Freigabe fehlt
enum WaterSource { SRC_APP, SRC_BUTTON, SRC_AUTO };

struct WateringEntry {
  unsigned long endMs;   // millis() beim Pumpenende
  uint16_t ml;
  uint8_t source;        // WaterSource
};

void hwBegin();
void hwUpdate();

// Sensor / Tank: WIRKSAME Werte (bei aktiver Admin-Simulation die simulierten, sonst die echten).
// Anzeige (LEDs, GET /api/state) folgt diesen Werten; Pumpe und Automatik richten sich nach den echten (siehe unten).
int   hwMoisturePct();
int   hwMoistureRaw();      // 0, wenn der Sensor als offline simuliert wird
bool  hwMoistureValid();    // false nur bei simuliertem Sensor-Ausfall
float hwTankMl();
int   hwTankPct();
float hwChipTempC();
int   hwHealth();           // 0–100, aus Bodenfeuchte (relativ zum Sollwert) und Tank (oder simuliert)

// Echte Werte (ohne Simulation) für GET /api/admin/state
int   hwRealMoisturePct();
int   hwRealMoistureRaw();
float hwRealTankMl();
int   hwRealTankPct();
float hwRealTempC();
int   hwRealHealth();
int   hwRealLocalMinutes();  // -1, wenn die Uhrzeit nie gesetzt wurde

// Pumpe (immer mit hartem Zeitlimit MAX_PUMPZEIT_MS und unabhängigem Failsafe-Timer).
// `ms` = gewünschte Laufzeit (wird auf MAX_PUMPZEIT_MS und den Resttank begrenzt). Läuft die Pumpe schon, passiert nichts
// (PUMP_RUNNING, keine Verlängerung). Mindestpause und Gießbudget gelten für App und Taster (PUMP_LOCKED), nicht für SRC_AUTO.
PumpResult hwPumpStart(unsigned long ms, WaterSource source, unsigned long *effectiveMs);
unsigned long hwPortionMs();          // Laufzeit einer Portion (PORTION_ML / Förderleistung), höchstens MAX_PUMPZEIT_MS
float hwMlPerSecond();                // Förderleistung (Kalibrierung, Standard ML_PER_SECOND)
void hwPumpStop();
// v1.3: Pumpe freigegeben? Nach jedem Neustart false (nicht gespeichert). false stoppt eine laufende Pumpe sofort.
bool hwPumpEnabled();
void hwSetPumpEnabled(bool an);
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

// ---------- Admin-Modus (v1.2, docs/api.md) ----------
// Simulation: nur RAM, überlebt keinen Neustart. Presets lösen nie die Pumpe aus.
// Sicherheit: Pumpenlimits (10 s, Pause, Budget, LED-Strom) gelten unverändert. Solange hwSim().active() gilt,
// gießt die Automatik NICHT (logic::autoWaterAllowed); der simulierte Tank kann das Gießen nur zusätzlich sperren.
const sim::Sim &hwSim();
void hwSimPatch(const sim::SimPatch &p);
void hwSimClear();
void hwAdminEvent(sim::Preset p);                    // setzt Sim-Felder, löst notice aus, Anzeige am Gerät
bool hwNotice(uint32_t *seq, sim::Preset *kind);     // true, solange das jüngste Ereignis frisch ist (20 s)
void hwAdminTankFill();                              // echter Tank voll, simulierter (falls aktiv) auch
bool hwAutoWaterBlocked();                           // true, solange simuliert wird

sim::Calibration hwGetCalibration();
bool hwApplyCalibration(const sim::CalPatch &p);     // klemmt, alles oder nichts, speichert in Preferences
void hwResetConfig();                                // Werkseinstellung: Kalibrierung, Einstellungen, Lichtplan
bool hwLedTest(int *remainingS);                     // startet den Farbdurchlauf (5 s); false, solange die Pumpe läuft
sim::RingMode hwRingMode();                          // v1.3: was der LED-Ring gerade zeigt (für den Admin-State)

// Einstellungen (Werte werden geklemmt und in Preferences gespeichert)
Settings hwGetSettings();
void hwApplySettings(const Settings &s);
