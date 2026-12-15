// Grüner Topf – reine Logik ohne Arduino-Abhängigkeit (Zeit, Lichtplan, Gießgrenzen, Ringpuffer).
// Wird von hardware.cpp/api.cpp genutzt und von firmware/test/logic_test.cpp am Host getestet.
#pragma once
#include <stdint.h>
#include <math.h>

namespace logic {

inline int clampInt(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

// ---------- Zeit ----------
const double EPOCH_MS_MIN = 1577836800000.0;   // 2020-01-01T00:00:00Z
const double EPOCH_MS_MAX = 4102444800000.0;   // 2100-01-01T00:00:00Z
const int UTC_OFFSET_MIN_MIN = -720;
const int UTC_OFFSET_MIN_MAX = 840;

inline bool epochMsValid(double epochMs) { return epochMs >= EPOCH_MS_MIN && epochMs <= EPOCH_MS_MAX; }

// Rundet auf ganze Minuten und klemmt auf -720…840
inline int clampUtcOffset(double min) {
  if (!(min == min)) return 0;   // NaN
  if (min < UTC_OFFSET_MIN_MIN) return UTC_OFFSET_MIN_MIN;
  if (min > UTC_OFFSET_MIN_MAX) return UTC_OFFSET_MIN_MAX;
  return (int)lround(min);
}

// Lokale Minuten seit Mitternacht (0–1439) aus UTC-Sekunden und Offset (Minuten, östlich positiv)
inline int localMinutesOf(int64_t epochS, int utcOffsetMin) {
  int64_t minutes = epochS / 60;
  if (epochS < 0 && epochS % 60 != 0) minutes -= 1;   // Abrunden für negative Zeiten
  int64_t m = (minutes + utcOffsetMin) % 1440;
  if (m < 0) m += 1440;
  return (int)m;
}

// ---------- Lichtplan ----------
// Minuten seit Mitternacht, geklemmt auf 0–1439 (Eingabe darf beliebig groß sein)
inline int clampMinute(double v) {
  if (!(v == v)) return 0;
  if (v < 0) return 0;
  if (v > 1439) return 1439;
  return (int)lround(v);
}

// true = Lichtphase. Ohne Plan (disabled) oder ohne bekannte Uhrzeit: immer an. from == to: ganztägig an.
// Zeitraum [from, to); liegt from hinter to, geht er über Mitternacht.
inline bool lightPhaseOn(bool enabled, bool timeSet, int localMin, int fromMin, int toMin) {
  if (!enabled || !timeSet) return true;
  if (fromMin == toMin) return true;
  if (fromMin < toMin) return localMin >= fromMin && localMin < toMin;
  return localMin >= fromMin || localMin < toMin;
}

// ---------- Gießgrenzen ----------
// Budget (ml), das sich über das Fenster gleichmäßig wieder auffüllt (Token-Bucket)
inline float budgetRefilled(float budgetMl, unsigned long elapsedMs, float capacityMl, unsigned long windowMs) {
  float b = budgetMl + (float)elapsedMs / (float)windowMs * capacityMl;
  return b > capacityMl ? capacityMl : b;
}

// Sekunden bis wieder gegossen werden darf: längere Wartezeit aus Mindestpause und Budget für `neededMl`
inline unsigned long waterLockSeconds(unsigned long pauseRemainingMs, float budgetMl, float neededMl,
                                      float capacityMl, unsigned long windowMs) {
  unsigned long waitMs = pauseRemainingMs;
  if (budgetMl < neededMl) {
    unsigned long b = (unsigned long)ceilf((neededMl - budgetMl) / capacityMl * (float)windowMs);
    if (b > waitMs) waitMs = b;
  }
  return (waitMs + 999) / 1000;
}

// Restzeit bis `until` (wrap-sicher, 0 wenn schon vorbei)
inline unsigned long msUntil(unsigned long now, unsigned long until) {
  long d = (long)(until - now);
  return d > 0 ? (unsigned long)d : 0;
}

// Dauer einer Portion in ms: Menge / Förderleistung, auf `maxMs` begrenzt
inline unsigned long portionMs(float portionMl, float mlPerSecond, unsigned long maxMs) {
  if (mlPerSecond <= 0) return 0;
  unsigned long ms = (unsigned long)lroundf(portionMl / mlPerSecond * 1000.0f);
  return ms > maxMs ? maxMs : ms;
}

// ---------- Sensor, Health, Automatik (v1.2) ----------
// Bodenfeuchte in % (0–100) aus dem Roh-ADC-Wert: dryRaw (trocken, 0 %) → wetRaw (nass, 100 %), geklemmt.
// Entspricht dem früheren map()/constrain(); dryRaw == wetRaw ergibt 0 (kein Teilen durch null).
inline int moisturePctFromRaw(int raw, int dryRaw, int wetRaw) {
  if (dryRaw == wetRaw) return 0;
  long long pct = ((long long)(raw - dryRaw) * 100) / (wetRaw - dryRaw);
  return clampInt(pct < -1000 ? -1000 : (pct > 1000 ? 1000 : (int)pct), 0, 100);
}

// Health 0–100: 70 % Bodenfeuchte relativ zur Gießschwelle (Schwelle erreicht = 100), 30 % Tankfüllung
inline int healthOf(int moisturePct, int thresholdPct, int tankPct) {
  int ziel = thresholdPct < 1 ? 1 : thresholdPct;
  int feuchteScore = moisturePct * 100 / ziel;
  if (feuchteScore > 100) feuchteScore = 100;
  return clampInt((int)lroundf(0.7f * (float)feuchteScore + 0.3f * (float)tankPct), 0, 100);
}

// Darf die Automatik jetzt eine Portion gießen? Sicherheitsregel: NIE, solange ein Faktor simuliert ist
// (simulierte Bodenfeuchte darf die Pumpe nicht auslösen). Entscheidend sind nur echte Werte.
inline bool autoWaterAllowed(bool simActive, bool autoMode, bool pumpOn, int realMoisturePct, int thresholdPct,
                             bool pauseOver, unsigned long uptimeMs, float realTankMl, float portionMl) {
  if (simActive) return false;
  if (!autoMode || pumpOn) return false;
  return realMoisturePct < thresholdPct && pauseOver && uptimeMs > 10000 && realTankMl >= portionMl;
}

// ---------- Ringpuffer (älteste fallen heraus) ----------
template <typename T, int N>
struct Ring {
  T items[N];
  int count = 0;   // belegte Plätze (0…N)
  int head = 0;    // nächster Schreibplatz

  void push(const T &v) {
    items[head] = v;
    head = (head + 1) % N;
    if (count < N) count++;
  }
  // i = 0 ist der älteste Eintrag
  const T &at(int i) const { return items[(head - count + i + 2 * N) % N]; }
};

}  // namespace logic
