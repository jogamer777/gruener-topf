// Grüner Topf – Admin-Modus: Simulation, Ereignis-Presets, Kalibrierung, Mitteilung (reine Logik).
// Ohne Arduino-Abhängigkeit, damit firmware/test/admin_test.cpp sie am Host prüfen kann. Vertrag: docs/api.md (v1.2).
// Die Simulation liegt NUR im RAM (überlebt keinen Neustart); die Kalibrierung wird von hardware.cpp in Preferences gespeichert.
#pragma once
#include <math.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

namespace sim {

inline double clampD(double v, double lo, double hi) { return !(v == v) ? lo : (v < lo ? lo : (v > hi ? hi : v)); }
inline int roundClampInt(double v, int lo, int hi) { return (int)lround(clampD(v, lo, hi)); }
inline float round1Clamp(double v, double lo, double hi) { return (float)(lround(clampD(v, lo, hi) * 10.0) / 10.0); }

// ---------- Wertebereiche der Simulation ----------
constexpr int MOISTURE_MIN = 0, MOISTURE_MAX = 100;
constexpr double TEMP_MIN = -10, TEMP_MAX = 60;
constexpr int HEALTH_MIN = 0, HEALTH_MAX = 100;
constexpr int MINUTES_MIN = 0, MINUTES_MAX = 1439;

// Teiländerung je Faktor: nichts / setzen / zurück auf echt (null)
enum FieldOp : uint8_t { OP_NONE, OP_SET, OP_CLEAR };

struct Sim {
  bool hasMoisture = false; int moisturePct = 0;
  bool hasTank = false;     float tankMl = 0;
  bool hasTemp = false;     float tempC = 0;
  bool hasHealth = false;   int health = 0;
  bool sensorOffline = false;
  bool hasTime = false;     int localMinutes = 0;
  bool appOffline = false;   // v1.3: alle Apps zeigen den Topf als offline (nur Anzeige)

  bool active() const { return hasMoisture || hasTank || hasTemp || hasHealth || sensorOffline || hasTime || appOffline; }

  // Namen der simulierten Faktoren (wie in docs/api.md), Rückgabe = Anzahl
  int fieldNames(const char **out, int max) const {
    int n = 0;
    if (hasMoisture && n < max) out[n++] = "moisturePct";
    if (hasTank && n < max) out[n++] = "tankMl";
    if (hasTemp && n < max) out[n++] = "tempC";
    if (hasHealth && n < max) out[n++] = "health";
    if (sensorOffline && n < max) out[n++] = "sensorOffline";
    if (hasTime && n < max) out[n++] = "localMinutes";
    if (appOffline && n < max) out[n++] = "appOffline";
    return n;
  }
  void clear() { *this = Sim(); }
};

struct SimPatch {
  FieldOp opMoisture = OP_NONE, opTank = OP_NONE, opTemp = OP_NONE, opHealth = OP_NONE, opOffline = OP_NONE, opTime = OP_NONE;
  FieldOp opAppOffline = OP_NONE;   // v1.3
  double moisturePct = 0, tankMl = 0, tempC = 0, health = 0, localMinutes = 0;   // nur bei OP_SET gültig
};

// Wendet eine Teilmenge an und klemmt auf die Wertebereiche (kein Fehler). OP_CLEAR = zurück auf echt.
inline void applyPatch(Sim &s, const SimPatch &p, float tankCapacityMl) {
  if (p.opMoisture == OP_SET) { s.hasMoisture = true; s.moisturePct = roundClampInt(p.moisturePct, MOISTURE_MIN, MOISTURE_MAX); }
  if (p.opMoisture == OP_CLEAR) s.hasMoisture = false;
  if (p.opTank == OP_SET) { s.hasTank = true; s.tankMl = round1Clamp(p.tankMl, 0, tankCapacityMl); }
  if (p.opTank == OP_CLEAR) s.hasTank = false;
  if (p.opTemp == OP_SET) { s.hasTemp = true; s.tempC = round1Clamp(p.tempC, TEMP_MIN, TEMP_MAX); }
  if (p.opTemp == OP_CLEAR) s.hasTemp = false;
  if (p.opHealth == OP_SET) { s.hasHealth = true; s.health = roundClampInt(p.health, HEALTH_MIN, HEALTH_MAX); }
  if (p.opHealth == OP_CLEAR) s.hasHealth = false;
  if (p.opOffline == OP_SET) s.sensorOffline = true;
  if (p.opOffline == OP_CLEAR) s.sensorOffline = false;
  if (p.opTime == OP_SET) { s.hasTime = true; s.localMinutes = roundClampInt(p.localMinutes, MINUTES_MIN, MINUTES_MAX); }
  if (p.opTime == OP_CLEAR) s.hasTime = false;
  if (p.opAppOffline == OP_SET) s.appOffline = true;
  if (p.opAppOffline == OP_CLEAR) s.appOffline = false;
}

// ---------- Ereignis-Presets (docs/api.md, POST /api/admin/event) ----------
enum Preset : uint8_t {
  P_TANK_WARNING, P_TANK_EMPTY, P_THIRSTY, P_CRITICAL, P_STABLE, P_WATERED, P_NOTIFY_TEST, P_SENSOR_OFFLINE, PRESET_COUNT
};

inline const char *presetName(Preset p) {
  static const char *const names[PRESET_COUNT] = { "tank_warning", "tank_empty", "thirsty", "critical",
                                                   "stable", "watered", "notify_test", "sensor_offline" };
  return p < PRESET_COUNT ? names[p] : "";
}

inline bool presetFromName(const char *name, size_t len, Preset *out) {
  for (int i = 0; i < PRESET_COUNT; i++) {
    const char *n = presetName((Preset)i);
    if (strlen(n) == len && strncmp(n, name, len) == 0) { *out = (Preset)i; return true; }
  }
  return false;
}

// Wirksame Werte VOR dem Preset (Simulation, sonst echt). Damit räumt ein Preset Ring-Zustände mit höherem Vorrang ab.
struct Effective {
  float tankMl;
  int moisturePct;
};

inline int stableMoisture(int T) { return T + 20 > 65 ? (T + 20 > 100 ? 100 : T + 20) : 65; }

// Setzt die in docs/api.md (v1.3) genannten Sim-Felder (andere bleiben unberührt). T = Gießschwelle in %, C = Tankgröße in ml,
// portionMl = eine Portion. Nach dem Preset zeigt der Ring (ringMode) die Farbe des Ereignisses, egal welches Preset davor lief.
// Presets lösen NIE die Pumpe aus.
inline void applyPreset(Sim &s, Preset p, int thresholdPct, float tankCapacityMl, Effective eff, float portionMl) {
  SimPatch pt;
  const int T = thresholdPct;
  const double C = tankCapacityMl;
  const bool tankLeer = eff.tankMl < portionMl;   // Ring wäre rot (Vorrang vor allen Pflanzen-Zuständen)
  switch (p) {
    case P_TANK_WARNING:
      pt.opTank = OP_SET; pt.tankMl = 0.25 * C; pt.opOffline = OP_CLEAR;
      if (eff.moisturePct < T) { pt.opMoisture = OP_SET; pt.moisturePct = stableMoisture(T); }   // sonst orange statt gelb
      break;
    case P_TANK_EMPTY:   pt.opTank = OP_SET; pt.tankMl = 0; break;
    case P_THIRSTY:
      pt.opMoisture = OP_SET; pt.moisturePct = T - 10 < 0 ? 0 : T - 10;
      pt.opHealth = OP_SET; pt.health = 55; pt.opOffline = OP_CLEAR; break;
    case P_CRITICAL:
      pt.opMoisture = OP_SET; pt.moisturePct = 10;
      pt.opHealth = OP_SET; pt.health = 20; pt.opOffline = OP_CLEAR; break;
    case P_STABLE:
      pt.opMoisture = OP_SET; pt.moisturePct = stableMoisture(T);
      pt.opTank = OP_SET; pt.tankMl = 0.75 * C;
      pt.opHealth = OP_SET; pt.health = 90; pt.opOffline = OP_CLEAR; break;
    case P_WATERED:
      pt.opMoisture = OP_SET; pt.moisturePct = T + 30 > 70 ? (T + 30 > 100 ? 100 : T + 30) : 70;
      pt.opHealth = OP_SET; pt.health = 85; pt.opOffline = OP_CLEAR; break;
    case P_NOTIFY_TEST: break;
    case P_SENSOR_OFFLINE: pt.opOffline = OP_SET; break;
    default: break;
  }
  if (tankLeer && (p == P_THIRSTY || p == P_CRITICAL || p == P_WATERED || p == P_SENSOR_OFFLINE)) {
    pt.opTank = OP_SET; pt.tankMl = 0.75 * C;
  }
  applyPatch(s, pt, tankCapacityMl);
}

// ---------- LED-Ring (v1.3): was der Ring zeigt, Reihenfolge = Vorrang ----------
enum RingMode : uint8_t { RING_TEST, RING_PUMP, RING_FLASH, RING_LEVEL, RING_EMPTY, RING_SENSOR, RING_CRITICAL, RING_DRY, RING_LOW, RING_OK, RING_MODE_COUNT };

inline const char *ringName(RingMode m) {
  static const char *const names[RING_MODE_COUNT] = { "test", "pump", "flash", "level", "empty", "sensor", "critical", "dry", "low", "ok" };
  return m < RING_MODE_COUNT ? names[m] : "";
}

struct RingInput {
  bool ledTest = false, pump = false, flash = false, level = false;   // zeitlich begrenzte Anzeigen
  float tankMl = 0, portionMl = 0;                                     // wirksam (ggf. simuliert)
  int tankPct = 0;
  bool moistureValid = true;
  int moisturePct = 0, thresholdPct = 0, health = 100;
};

inline RingMode ringMode(const RingInput &in) {
  if (in.ledTest) return RING_TEST;
  if (in.pump) return RING_PUMP;
  if (in.flash) return RING_FLASH;
  if (in.level) return RING_LEVEL;
  if (in.tankMl < in.portionMl) return RING_EMPTY;
  if (!in.moistureValid) return RING_SENSOR;
  if (in.moisturePct < in.thresholdPct) return in.health < 40 ? RING_CRITICAL : RING_DRY;
  if (in.tankPct < 30) return RING_LOW;
  return RING_OK;
}

// Farbe und Puls der Statuszustände (RING_EMPTY … RING_OK). bpm = 0: ruhig mit Helligkeit `still`.
struct RingLook {
  uint8_t r, g, b;
  uint8_t bpm;
};
constexpr uint8_t RING_STILL_SCALE = 130;   // ruhiges Grün: etwa Mitte des Pulsbereichs 60–200

inline RingLook ringLook(RingMode m, bool idlePulse) {
  switch (m) {
    case RING_EMPTY:    return { 255, 0, 0, 40 };
    case RING_SENSOR:   return { 160, 0, 255, 20 };
    case RING_CRITICAL: return { 255, 110, 0, 40 };
    case RING_DRY:      return { 255, 110, 0, 10 };
    case RING_LOW:      return { 255, 190, 0, 10 };
    case RING_OK:       return { 0, 180, 40, (uint8_t)(idlePulse ? 10 : 0) };
    default:         return { 0, 0, 0, 0 };   // zeitlich begrenzte Anzeigen zeichnet hardware.cpp selbst
  }
}

// ---------- Mitteilung (notice in GET /api/state) ----------
constexpr uint32_t NOTICE_TTL_MS = 20UL * 1000;   // so lange bleibt ein Ereignis in /api/state sichtbar

struct Notice {
  uint32_t seq = 0;         // steigt bei jedem Ereignis (RAM, nach Neustart wieder bei 1 beginnend)
  Preset kind = P_NOTIFY_TEST;
  uint32_t until = 0;
  bool has = false;

  void fire(Preset k, uint32_t now) { seq++; kind = k; until = now + NOTICE_TTL_MS; has = true; }
  // v1.3: nach dem Neustart zufällig beginnen (Handys vergleichen auf Ungleichheit; sonst ginge seq 1 verloren).
  // Unter 1 000 000, damit die Zahl in JSON/JavaScript sicher ganzzahlig bleibt.
  void seed(uint32_t zufall) { seq = zufall % 1000000UL; }
  bool fresh(uint32_t now) const { return has && (int32_t)(until - now) > 0; }
};

// ---------- Kalibrierung (POST /api/admin/config) ----------
constexpr int RAW_MIN = 0, RAW_MAX = 4095;
constexpr int MIN_RAW_SPAN = 200;              // dryRaw - wetRaw muss mindestens so groß sein
constexpr double ML_PER_S_MIN = 2.0, ML_PER_S_MAX = 20.0;
constexpr int LED_MA_MIN = 50;
constexpr int LED_MA_HARD_MAX = 500;           // harte Obergrenze (5-V-Versorgung), nie überschreiten
constexpr int THRESHOLD_MIN = 0, THRESHOLD_MAX = 100;

struct Calibration {
  int dryRaw;
  int wetRaw;
  float mlPerSecond;
  int ledMaxMa;
  int thresholdPct;   // identisch mit settings.moisture.value
  bool ringIdlePulse = true;   // v1.3: Ring pulsiert bei „alles gut“
  bool demoHint = true;        // v1.3: Apps zeigen „Demo-Modus aktiv“
};

struct CalPatch {
  bool hasDry = false, hasWet = false, hasMl = false, hasLed = false, hasThr = false;
  double dry = 0, wet = 0, ml = 0, led = 0, thr = 0;
  bool hasPulse = false, pulse = true, hasHint = false, hint = true;   // v1.3
};

// Wendet an, klemmt jeden Wert und prüft dryRaw - wetRaw >= MIN_RAW_SPAN. Alles oder nichts: bei Verstoß false, c bleibt unverändert.
inline bool applyCalPatch(Calibration &c, const CalPatch &p) {
  Calibration n = c;
  if (p.hasDry) n.dryRaw = roundClampInt(p.dry, RAW_MIN, RAW_MAX);
  if (p.hasWet) n.wetRaw = roundClampInt(p.wet, RAW_MIN, RAW_MAX);
  if (p.hasMl) n.mlPerSecond = round1Clamp(p.ml, ML_PER_S_MIN, ML_PER_S_MAX);
  if (p.hasLed) n.ledMaxMa = roundClampInt(p.led, LED_MA_MIN, LED_MA_HARD_MAX);
  if (p.hasThr) n.thresholdPct = roundClampInt(p.thr, THRESHOLD_MIN, THRESHOLD_MAX);
  if (p.hasPulse) n.ringIdlePulse = p.pulse;
  if (p.hasHint) n.demoHint = p.hint;
  if (n.dryRaw - n.wetRaw < MIN_RAW_SPAN) return false;
  c = n;
  return true;
}

}  // namespace sim
