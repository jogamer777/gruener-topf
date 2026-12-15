// Host-Test für firmware/topf/logic.h (ohne Gerät, ohne Framework).
// Bauen und starten: c++ -std=c++17 -Wall -Wextra -o /tmp/logic_test firmware/test/logic_test.cpp && /tmp/logic_test
#include "../topf/logic.h"
#include <stdio.h>

static int failures = 0, checks = 0;
#define CHECK(cond) do { checks++; if (!(cond)) { failures++; printf("FEHLER %s:%d  %s\n", __FILE__, __LINE__, #cond); } } while (0)
#define CHECK_EQ(a, b) do { checks++; long long _a = (long long)(a), _b = (long long)(b); \
  if (_a != _b) { failures++; printf("FEHLER %s:%d  %s = %lld, erwartet %lld\n", __FILE__, __LINE__, #a, _a, _b); } } while (0)

using namespace logic;

static void testZeit() {
  const int64_t mittag = 1797336000LL;   // 2026-12-15 12:00:00 UTC
  CHECK_EQ(localMinutesOf(mittag, 0), 12 * 60);
  CHECK_EQ(localMinutesOf(mittag, 60), 13 * 60);        // Winterzeit Deutschland
  CHECK_EQ(localMinutesOf(mittag, 120), 14 * 60);       // Sommerzeit
  CHECK_EQ(localMinutesOf(mittag, -300), 7 * 60);       // UTC-5
  CHECK_EQ(localMinutesOf(mittag, 345), 12 * 60 + 345);   // UTC+5:45 (Nepal): 17:45
  CHECK_EQ(localMinutesOf(mittag + 30, 0), 12 * 60);    // Sekunden zählen nicht
  CHECK_EQ(localMinutesOf(mittag + 59, 0), 12 * 60);
  CHECK_EQ(localMinutesOf(mittag + 60, 0), 12 * 60 + 1);
  const int64_t spaet = 1797377400LL;                   // 2026-12-15 23:30:00 UTC
  CHECK_EQ(localMinutesOf(spaet, 0), 23 * 60 + 30);
  CHECK_EQ(localMinutesOf(spaet, 60), 30);              // über Mitternacht: 00:30
  CHECK_EQ(localMinutesOf(spaet, 840), (23 * 60 + 30 + 840) % 1440);
  CHECK_EQ(localMinutesOf(0, -60), 23 * 60);            // 1970-01-01 00:00 UTC bei UTC-1 = 23:00
  CHECK_EQ(localMinutesOf(-30, 0), 23 * 60 + 59);       // 30 s vor 1970: negative Zeit rundet ab
  for (int off = UTC_OFFSET_MIN_MIN; off <= UTC_OFFSET_MIN_MAX; off += 15)
    for (int64_t t = mittag; t < mittag + 3 * 86400; t += 997) {
      int m = localMinutesOf(t, off);
      if (m < 0 || m > 1439) { CHECK(false); break; }
    }

  CHECK(epochMsValid(1797336000000.0));
  CHECK(epochMsValid(EPOCH_MS_MIN));
  CHECK(epochMsValid(EPOCH_MS_MAX));
  CHECK(!epochMsValid(EPOCH_MS_MIN - 1));
  CHECK(!epochMsValid(EPOCH_MS_MAX + 1));
  CHECK(!epochMsValid(0));
  CHECK(!epochMsValid(-1e12));
  CHECK(!epochMsValid(1e18));
  CHECK(!epochMsValid(NAN));
  CHECK(!epochMsValid(INFINITY));

  CHECK_EQ(clampUtcOffset(60), 60);
  CHECK_EQ(clampUtcOffset(59.6), 60);
  CHECK_EQ(clampUtcOffset(-720), -720);
  CHECK_EQ(clampUtcOffset(-5000), -720);
  CHECK_EQ(clampUtcOffset(5000), 840);
  CHECK_EQ(clampUtcOffset(NAN), 0);
}

static void testKlemmen() {
  CHECK_EQ(clampMinute(480), 480);
  CHECK_EQ(clampMinute(0), 0);
  CHECK_EQ(clampMinute(1439), 1439);
  CHECK_EQ(clampMinute(1440), 1439);
  CHECK_EQ(clampMinute(99999), 1439);
  CHECK_EQ(clampMinute(-1), 0);
  CHECK_EQ(clampMinute(-1e9), 0);
  CHECK_EQ(clampMinute(479.6), 480);
  CHECK_EQ(clampMinute(NAN), 0);
  CHECK_EQ(clampInt(150, 0, 100), 100);
  CHECK_EQ(clampInt(-5, 10, 35), 10);
  CHECK_EQ(clampInt(22, 10, 35), 22);
}

static void testLichtplan() {
  const int a = 8 * 60, b = 20 * 60;
  // Tagesplan 08:00–20:00, Zeitraum [from, to)
  CHECK(!lightPhaseOn(true, true, 0, a, b));
  CHECK(!lightPhaseOn(true, true, a - 1, a, b));
  CHECK(lightPhaseOn(true, true, a, a, b));
  CHECK(lightPhaseOn(true, true, 12 * 60, a, b));
  CHECK(lightPhaseOn(true, true, b - 1, a, b));
  CHECK(!lightPhaseOn(true, true, b, a, b));
  CHECK(!lightPhaseOn(true, true, 1439, a, b));
  // über Mitternacht 22:00–06:00
  const int n1 = 22 * 60, n2 = 6 * 60;
  CHECK(lightPhaseOn(true, true, n1, n1, n2));
  CHECK(lightPhaseOn(true, true, 23 * 60 + 59, n1, n2));
  CHECK(lightPhaseOn(true, true, 0, n1, n2));
  CHECK(lightPhaseOn(true, true, n2 - 1, n1, n2));
  CHECK(!lightPhaseOn(true, true, n2, n1, n2));
  CHECK(!lightPhaseOn(true, true, 12 * 60, n1, n2));
  CHECK(!lightPhaseOn(true, true, n1 - 1, n1, n2));
  // Sonderfälle: from == to = ganztägig, Plan aus = immer an, ohne Uhrzeit immer an
  CHECK(lightPhaseOn(true, true, 0, 480, 480));
  CHECK(lightPhaseOn(true, true, 1000, 480, 480));
  CHECK(lightPhaseOn(false, true, 3 * 60, a, b));
  CHECK(lightPhaseOn(true, false, 3 * 60, a, b));
  CHECK(lightPhaseOn(true, false, -1, a, b));
  // Grenzwerte 00:00 und 23:59
  CHECK(lightPhaseOn(true, true, 0, 0, 1439));
  CHECK(lightPhaseOn(true, true, 1438, 0, 1439));
  CHECK(!lightPhaseOn(true, true, 1439, 0, 1439));
  // Ende 00:00 (von 20:00 bis Mitternacht = [1200, 0) über Mitternacht bis 00:00)
  CHECK(lightPhaseOn(true, true, 1200, 1200, 0));
  CHECK(lightPhaseOn(true, true, 1439, 1200, 0));
  CHECK(!lightPhaseOn(true, true, 0, 1200, 0));
  CHECK(!lightPhaseOn(true, true, 600, 1200, 0));
}

static void testGiessgrenzen() {
  const float cap = 240;
  const unsigned long win = 10UL * 60 * 1000;
  // Budget füllt sich gleichmäßig: nach 150 s sind 60 ml da
  CHECK_EQ((int)budgetRefilled(0, 150000, cap, win), 60);
  CHECK_EQ((int)budgetRefilled(0, win, cap, win), 240);
  CHECK_EQ((int)budgetRefilled(200, win, cap, win), 240);   // nie über Kapazität
  CHECK_EQ((int)budgetRefilled(100, 0, cap, win), 100);
  // Sperrzeit: Pause 3,2 s, Budget reicht -> 4 s (aufgerundet)
  CHECK_EQ(waterLockSeconds(3200, 240, 60, cap, win), 4);
  CHECK_EQ(waterLockSeconds(0, 240, 60, cap, win), 0);
  CHECK_EQ(waterLockSeconds(0, 60, 60, cap, win), 0);         // genau genug Budget
  CHECK_EQ(waterLockSeconds(0, 0, 60, cap, win), 150);        // 60 ml brauchen 150 s
  CHECK_EQ(waterLockSeconds(0, 30, 60, cap, win), 75);
  CHECK_EQ(waterLockSeconds(5000, 0, 60, cap, win), 150);     // die längere Wartezeit gewinnt
  CHECK_EQ(waterLockSeconds(200000, 240, 60, cap, win), 200);
  // Vier Portionen am Stück sind erlaubt, die fünfte nicht
  float b = cap;
  int erlaubt = 0;
  for (int i = 0; i < 10; i++) { if (b >= 60) { b -= 60; erlaubt++; } }
  CHECK_EQ(erlaubt, 4);

  // Portion: 60 ml bei 10 ml/s = 6 s; begrenzt auf das Zeitlimit
  CHECK_EQ(portionMs(60, 10, 10000), 6000);
  CHECK_EQ(portionMs(60, 5, 10000), 10000);
  CHECK_EQ(portionMs(60, 0, 10000), 0);
  CHECK_EQ(portionMs(60, 12.5f, 10000), 4800);

  // msUntil, auch beim Überlauf von millis()
  CHECK_EQ(msUntil(1000, 6000), 5000);
  CHECK_EQ(msUntil(6000, 1000), 0);
  CHECK_EQ(msUntil(6000, 6000), 0);
  const unsigned long fast = 0xFFFFFFFFUL - 1000;
  CHECK_EQ(msUntil(fast, fast + 5000), 5000);               // Ziel hinter dem Überlauf (Zahl läuft über)
  CHECK_EQ(msUntil(fast + 5000, fast), 0);
}

static void testRing() {
  Ring<int, 4> r;
  CHECK_EQ(r.count, 0);
  r.push(1); r.push(2);
  CHECK_EQ(r.count, 2);
  CHECK_EQ(r.at(0), 1);
  CHECK_EQ(r.at(1), 2);
  r.push(3); r.push(4);
  CHECK_EQ(r.count, 4);
  CHECK_EQ(r.at(0), 1);
  CHECK_EQ(r.at(3), 4);
  r.push(5);                     // ältester (1) fällt heraus
  CHECK_EQ(r.count, 4);
  CHECK_EQ(r.at(0), 2);
  CHECK_EQ(r.at(3), 5);
  for (int i = 6; i <= 20; i++) r.push(i);
  CHECK_EQ(r.at(0), 17);
  CHECK_EQ(r.at(3), 20);
}

int main() {
  testZeit();
  testKlemmen();
  testLichtplan();
  testGiessgrenzen();
  testRing();
  printf("%d Prüfungen, %d Fehler\n", checks, failures);
  return failures == 0 ? 0 : 1;
}
