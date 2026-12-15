// Host-Test für den Admin-Modus (v1.2/v1.3): firmware/topf/admin_auth.h, sim.h und die Teile von logic.h, die dazugehören.
// Ohne Gerät, ohne Framework. Bauen und starten:
//   c++ -std=c++17 -Wall -Wextra -o /tmp/admin_test firmware/test/admin_test.cpp && /tmp/admin_test
// Die PIN "4711" unten ist ein Testwert, nicht die PIN eines Geräts.
#include "../topf/admin_auth.h"
#include "../topf/logic.h"
#include "../topf/sim.h"
#include <initializer_list>
#include <stdio.h>
#include <string.h>

static int failures = 0, checks = 0;
#define CHECK(cond) do { checks++; if (!(cond)) { failures++; printf("FEHLER %s:%d  %s\n", __FILE__, __LINE__, #cond); } } while (0)
#define CHECK_EQ(a, b) do { checks++; long long _a = (long long)(a), _b = (long long)(b); \
  if (_a != _b) { failures++; printf("FEHLER %s:%d  %s = %lld, erwartet %lld\n", __FILE__, __LINE__, #a, _a, _b); } } while (0)
#define CHECK_NEAR(a, b) do { checks++; double _a = (a), _b = (b); \
  if (fabs(_a - _b) > 1e-4) { failures++; printf("FEHLER %s:%d  %s = %f, erwartet %f\n", __FILE__, __LINE__, #a, _a, _b); } } while (0)

using namespace adminauth;

// ---------- Hilfen ----------
static uint32_t rngState = 12345;
static void testRandom(uint8_t *buf, size_t n) {   // deterministisch, aber je Aufruf anders
  for (size_t i = 0; i < n; i++) { rngState = rngState * 1664525u + 1013904223u; buf[i] = (uint8_t)(rngState >> 24); }
}

static const char *PIN = "4711";
static LoginResult tryPin(Auth &a, const char *pin, uint32_t now) { return a.login(pin, strlen(pin), PIN, now); }
static uint32_t checkTok(Auth &a, const char *t, uint32_t now) { return a.check(t, strlen(t), now); }

// ---------- PIN-Format ----------
static_assert(pinFormatOk("0000"), "Standard-PIN muss gültig sein");
static_assert(pinFormatOk("12345678"), "8 Ziffern sind gültig");
static_assert(!pinFormatOk("123"), "3 Ziffern sind zu kurz");
static_assert(!pinFormatOk("123456789"), "9 Ziffern sind zu lang");
static_assert(!pinFormatOk("12a4"), "Buchstaben sind ungültig");
static_assert(!pinFormatOk(""), "leer ist ungültig");

static void testPinFormat() {
  CHECK(pinFormatOk("4711"));
  CHECK(pinFormatOk("000000"));
  CHECK(!pinFormatOk("12 34"));
  CHECK(!pinFormatOk("-123"));
  CHECK(!pinFormatOk("１２３４"));   // Nicht-ASCII-Ziffern
}

static void testConstTime() {
  CHECK(constTimeEquals("abc", 3, "abc", 3));
  CHECK(!constTimeEquals("abc", 3, "abd", 3));
  CHECK(!constTimeEquals("abc", 3, "ab", 2));       // Präfix ist nicht gleich
  CHECK(!constTimeEquals("ab", 2, "abc", 3));
  CHECK(constTimeEquals("", 0, "", 0));
  CHECK(!constTimeEquals("", 0, "a", 1));
  char lang[CMP_LEN + 2];
  memset(lang, 'x', sizeof lang);
  CHECK(!constTimeEquals(lang, CMP_LEN + 1, lang, CMP_LEN + 1));   // zu lang: nie gleich
  CHECK(constTimeEquals(lang, CMP_LEN, lang, CMP_LEN));
  CHECK(!constTimeEquals("a\0b", 3, "a\0c", 3));    // nicht bei NUL stehen bleiben
}

// ---------- Login, Sperre ----------
static void testLogin() {
  Auth a(testRandom);
  LoginResult r = tryPin(a, "4711", 1000);
  CHECK_EQ(r.status, LOGIN_OK);
  CHECK_EQ(r.expiresInS, 1800);
  CHECK_EQ(strlen(r.token), 32);
  for (int i = 0; i < 32; i++) CHECK((r.token[i] >= '0' && r.token[i] <= '9') || (r.token[i] >= 'a' && r.token[i] <= 'f'));
  CHECK_EQ(checkTok(a, r.token, 2000), 1799);

  // zwei Logins liefern verschiedene Tokens
  LoginResult r2 = tryPin(a, "4711", 3000);
  CHECK(strcmp(r.token, r2.token) != 0);

  // falsche PIN: attemptsLeft zählt 2, 1, dann Sperre
  Auth b(testRandom);
  r = tryPin(b, "0000", 0);
  CHECK_EQ(r.status, LOGIN_WRONG); CHECK_EQ(r.attemptsLeft, 2); CHECK_EQ(r.token[0], 0);
  r = tryPin(b, "1111", 10);
  CHECK_EQ(r.status, LOGIN_WRONG); CHECK_EQ(r.attemptsLeft, 1);
  r = tryPin(b, "2222", 20);
  CHECK_EQ(r.status, LOGIN_LOCKED); CHECK_EQ(r.retryAfterS, 30);   // die dritte falsche PIN sperrt sofort
  CHECK(b.locked(21));
}

static void testSperre() {
  Auth a(testRandom);
  tryPin(a, "1", 0); tryPin(a, "2", 0);
  LoginResult r = tryPin(a, "3", 1000);   // Sperre ab t = 1000 ms bis 31000
  CHECK_EQ(r.status, LOGIN_LOCKED);

  // Während der Sperre wird auch die RICHTIGE PIN abgewiesen, Wartezeit läuft herunter
  r = tryPin(a, "4711", 11000);
  CHECK_EQ(r.status, LOGIN_LOCKED); CHECK_EQ(r.retryAfterS, 20);
  r = tryPin(a, "4711", 30999);
  CHECK_EQ(r.status, LOGIN_LOCKED); CHECK_EQ(r.retryAfterS, 1);
  CHECK_EQ(r.token[0], 0);

  // Nach Ablauf: Zähler beginnt neu bei 3
  r = tryPin(a, "9999", 31000);
  CHECK_EQ(r.status, LOGIN_WRONG); CHECK_EQ(r.attemptsLeft, 2);
  CHECK(!a.locked(31001));

  // Nach der Sperre geht die richtige PIN
  Auth b(testRandom);
  tryPin(b, "1", 0); tryPin(b, "2", 0); tryPin(b, "3", 0);
  CHECK(b.locked(29999));
  CHECK_EQ(tryPin(b, "4711", 30000).status, LOGIN_OK);

  // Ein erfolgreicher Login setzt den Zähler zurück
  Auth c(testRandom);
  tryPin(c, "1", 0); tryPin(c, "2", 0);
  CHECK_EQ(tryPin(c, "4711", 0).status, LOGIN_OK);
  LoginResult r3 = tryPin(c, "3", 0);
  CHECK_EQ(r3.status, LOGIN_WRONG); CHECK_EQ(r3.attemptsLeft, 2);

  // Zähler gilt global: Fehlversuche von „verschiedenen Clients“ (es gibt nur einen Zähler) sperren zusammen
  Auth d(testRandom);
  tryPin(d, "1", 0);        // Client A
  tryPin(d, "2", 5);        // Client B
  CHECK_EQ(tryPin(d, "3", 9).status, LOGIN_LOCKED);   // Client C

  // Falsche/kaputte Eingaben zählen als Fehlversuch (kein Format-Orakel, keine Ausnahme)
  Auth e(testRandom);
  CHECK_EQ(e.login("", 0, PIN, 0).status, LOGIN_WRONG);
  char lang[CMP_LEN + 10];
  memset(lang, '1', sizeof lang);
  CHECK_EQ(e.login(lang, sizeof lang, PIN, 0).status, LOGIN_WRONG);
  CHECK_EQ(e.login("47110", 5, PIN, 0).status, LOGIN_LOCKED);   // Länge 5 ≠ 4, dritter Fehlversuch
  CHECK_EQ(e.login("471", 3, "4711", 40000).status, LOGIN_WRONG);   // Präfix der PIN reicht nicht

  // millis()-Überlauf mitten in der Sperre
  Auth f(testRandom);
  uint32_t t0 = 0xFFFFFFFFu - 5000;
  tryPin(f, "1", t0); tryPin(f, "2", t0);
  CHECK_EQ(tryPin(f, "3", t0).status, LOGIN_LOCKED);
  CHECK_EQ(tryPin(f, "4711", t0 + 10000).status, LOGIN_LOCKED);   // läuft über 0 hinweg
  CHECK_EQ(tryPin(f, "4711", t0 + 30000).status, LOGIN_OK);
}

// ---------- Token ----------
static void testToken() {
  Auth a(testRandom);
  LoginResult r = tryPin(a, "4711", 5000);
  const uint32_t start = 5000;
  CHECK_EQ(checkTok(a, r.token, start), 1800);
  CHECK_EQ(checkTok(a, r.token, start + TOKEN_TTL_MS - 1), 1);              // letzte Millisekunde, aufgerundet
  CHECK_EQ(checkTok(a, r.token, start + TOKEN_TTL_MS - 1000), 1);
  CHECK_EQ(checkTok(a, r.token, start + TOKEN_TTL_MS - 1001), 2);
  CHECK_EQ(checkTok(a, r.token, start + TOKEN_TTL_MS), 0);                  // genau 30 min: abgelaufen
  CHECK_EQ(checkTok(a, r.token, start + TOKEN_TTL_MS + 1), 0);
  CHECK_EQ(a.tokenCount(start + TOKEN_TTL_MS + 1), 0);                      // Platz ist frei
  // Frist ist fest: Benutzung verlängert sie nicht
  Auth b(testRandom);
  r = tryPin(b, "4711", 0);
  CHECK_EQ(checkTok(b, r.token, 1000 * 60 * 29), 60);
  CHECK_EQ(checkTok(b, r.token, 1000 * 60 * 29 + 30000), 30);
  CHECK_EQ(checkTok(b, r.token, 1000 * 60 * 30), 0);

  // Falsche, leere, zu lange, fast richtige Tokens
  r = tryPin(b, "4711", 0);
  char fast[40];
  strcpy(fast, r.token);
  fast[31] = fast[31] == 'a' ? 'b' : 'a';
  CHECK_EQ(checkTok(b, fast, 10), 0);
  CHECK_EQ(checkTok(b, "", 10), 0);
  CHECK_EQ(checkTok(b, "00000000000000000000000000000000", 10), 0);   // Nullplatz darf nie passen
  r.token[31] = '\0';
  CHECK_EQ(checkTok(b, r.token, 10), 0);                                // gekürzt
  char lang[100];
  memset(lang, 'a', sizeof lang);
  CHECK_EQ(b.check(lang, sizeof lang, 10), 0);

  // millis()-Überlauf: Token vor dem Überlauf ausgestellt
  Auth c(testRandom);
  uint32_t t0 = 0xFFFFFFFFu - 1000;
  r = tryPin(c, "4711", t0);
  CHECK_EQ(checkTok(c, r.token, t0 + 5000), 1795);                     // nach dem Überlauf noch gültig
  CHECK_EQ(checkTok(c, r.token, t0 + TOKEN_TTL_MS + 1), 0);
}

static void testMaxTokens() {
  Auth a(testRandom);
  LoginResult t1 = tryPin(a, "4711", 0);
  LoginResult t2 = tryPin(a, "4711", 1000);
  CHECK_EQ(a.tokenCount(1000), 2);
  CHECK(checkTok(a, t1.token, 2000) > 0 && checkTok(a, t2.token, 2000) > 0);
  LoginResult t3 = tryPin(a, "4711", 2000);   // dritter Login verdrängt den ältesten
  CHECK_EQ(a.tokenCount(2000), 2);
  CHECK_EQ(checkTok(a, t1.token, 2500), 0);
  CHECK(checkTok(a, t2.token, 2500) > 0);
  CHECK(checkTok(a, t3.token, 2500) > 0);
  LoginResult t4 = tryPin(a, "4711", 3000);   // jetzt ist t2 der älteste
  CHECK_EQ(checkTok(a, t2.token, 3500), 0);
  CHECK(checkTok(a, t3.token, 3500) > 0);
  CHECK(checkTok(a, t4.token, 3500) > 0);

  // Abgelaufene Tokens belegen keinen Platz
  Auth b(testRandom);
  LoginResult x = tryPin(b, "4711", 0);
  LoginResult y = tryPin(b, "4711", 10);
  LoginResult z = tryPin(b, "4711", TOKEN_TTL_MS + 100);   // x und y sind abgelaufen
  CHECK_EQ(checkTok(b, x.token, TOKEN_TTL_MS + 200), 0);
  CHECK_EQ(checkTok(b, y.token, TOKEN_TTL_MS + 200), 0);
  CHECK(checkTok(b, z.token, TOKEN_TTL_MS + 200) > 0);
  CHECK_EQ(b.tokenCount(TOKEN_TTL_MS + 200), 1);

  // Logout
  Auth c(testRandom);
  LoginResult p = tryPin(c, "4711", 0);
  LoginResult q = tryPin(c, "4711", 0);
  CHECK(c.logout(p.token, strlen(p.token), 100));
  CHECK_EQ(checkTok(c, p.token, 200), 0);
  CHECK(checkTok(c, q.token, 200) > 0);                      // das andere Token bleibt
  CHECK(!c.logout(p.token, strlen(p.token), 300));           // zweites Mal: nichts zu tun
  CHECK(!c.logout("abc", 3, 300));
}

// ---------- Simulation ----------
using namespace sim;

static void testSimKlemmen() {
  Sim s;
  SimPatch p;
  p.opMoisture = OP_SET; p.moisturePct = 150;
  p.opTank = OP_SET; p.tankMl = 900;
  p.opTemp = OP_SET; p.tempC = 100;
  p.opHealth = OP_SET; p.health = -20;
  p.opTime = OP_SET; p.localMinutes = 2000;
  applyPatch(s, p, 400);
  CHECK_EQ(s.moisturePct, 100); CHECK_NEAR(s.tankMl, 400); CHECK_NEAR(s.tempC, 60); CHECK_EQ(s.health, 0); CHECK_EQ(s.localMinutes, 1439);
  CHECK(s.active());

  p.moisturePct = -3; p.tankMl = -5; p.tempC = -99; p.health = 130; p.localMinutes = -1;
  applyPatch(s, p, 400);
  CHECK_EQ(s.moisturePct, 0); CHECK_NEAR(s.tankMl, 0); CHECK_NEAR(s.tempC, -10); CHECK_EQ(s.health, 100); CHECK_EQ(s.localMinutes, 0);

  // Runden: ganze Zahlen bzw. eine Nachkommastelle
  p.moisturePct = 40.6; p.tankMl = 123.456; p.tempC = 21.44; p.health = 66.5; p.localMinutes = 480.4;
  applyPatch(s, p, 400);
  CHECK_EQ(s.moisturePct, 41); CHECK_NEAR(s.tankMl, 123.5); CHECK_NEAR(s.tempC, 21.4); CHECK_EQ(s.health, 67); CHECK_EQ(s.localMinutes, 480);

  // Tankgröße bestimmt die Obergrenze
  applyPatch(s, SimPatch(), 400);
  p = SimPatch(); p.opTank = OP_SET; p.tankMl = 300;
  applyPatch(s, p, 250);
  CHECK_NEAR(s.tankMl, 250);

  // NaN landet an der Untergrenze, nie in einem undefinierten Wert
  p = SimPatch(); p.opMoisture = OP_SET; p.moisturePct = NAN; p.opTemp = OP_SET; p.tempC = NAN;
  applyPatch(s, p, 400);
  CHECK_EQ(s.moisturePct, 0); CHECK_NEAR(s.tempC, -10);
}

static void testSimNullRueckfall() {
  Sim s;
  CHECK(!s.active());
  SimPatch p;
  p.opMoisture = OP_SET; p.moisturePct = 20;
  p.opTank = OP_SET; p.tankMl = 50;
  p.opOffline = OP_SET;
  applyPatch(s, p, 400);
  const char *namen[6];
  int n = s.fieldNames(namen, 6);
  CHECK_EQ(n, 3); CHECK(strcmp(namen[0], "moisturePct") == 0); CHECK(strcmp(namen[1], "tankMl") == 0); CHECK(strcmp(namen[2], "sensorOffline") == 0);
  CHECK(s.active());

  // Teilmenge: ein Feld auf null, die anderen bleiben
  SimPatch q;
  q.opTank = OP_CLEAR;
  applyPatch(s, q, 400);
  CHECK(!s.hasTank); CHECK(s.hasMoisture); CHECK_EQ(s.moisturePct, 20); CHECK(s.sensorOffline);
  CHECK_EQ(s.fieldNames(namen, 6), 2);

  // Felder, die nicht im Patch stehen, ändern sich nie
  SimPatch leer;
  applyPatch(s, leer, 400);
  CHECK(s.hasMoisture && s.sensorOffline && !s.hasTank);

  // sensorOffline: false entspricht null (OP_CLEAR)
  SimPatch off;
  off.opOffline = OP_CLEAR;
  applyPatch(s, off, 400);
  CHECK(!s.sensorOffline);

  // Alles auf null: nichts mehr aktiv
  SimPatch alle;
  alle.opMoisture = alle.opTank = alle.opTemp = alle.opHealth = alle.opOffline = alle.opTime = OP_CLEAR;
  applyPatch(s, alle, 400);
  CHECK(!s.active()); CHECK_EQ(s.fieldNames(namen, 6), 0);

  // Löschen eines nie gesetzten Faktors schadet nicht; clear() setzt alles zurück
  p.opTime = OP_SET; p.localMinutes = 600;
  applyPatch(s, p, 400);
  CHECK(s.hasTime && s.active());
  s.clear();
  CHECK(!s.active() && !s.hasMoisture && !s.hasTank && !s.hasTime && !s.sensorOffline);
}

// ---------- Presets ----------
static int feldMaske(const Sim &s) {
  return (s.hasMoisture ? 1 : 0) | (s.hasTank ? 2 : 0) | (s.hasTemp ? 4 : 0) | (s.hasHealth ? 8 : 0) | (s.sensorOffline ? 16 : 0) | (s.hasTime ? 32 : 0);
}
enum { M = 1, T = 2, TE = 4, H = 8, O = 16, TI = 32 };

// Wirksame Werte, bei denen kein Preset etwas abräumen muss (voller Tank, nasse Erde)
static const Effective NEUTRAL = { 1e9f, 100 };
static const float PORTION = 60;

static void testPresets() {
  const float C = 400;
  Sim s;
  // tank_warning
  applyPreset(s, P_TANK_WARNING, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), T); CHECK_NEAR(s.tankMl, 100);
  // tank_empty (nur Tank, überschreibt die Warnung)
  applyPreset(s, P_TANK_EMPTY, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), T); CHECK_NEAR(s.tankMl, 0);
  // thirsty: Standardschwelle 35 -> 25 %, Health 55
  s = Sim(); applyPreset(s, P_THIRSTY, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), M | H); CHECK_EQ(s.moisturePct, 25); CHECK_EQ(s.health, 55);
  s = Sim(); applyPreset(s, P_THIRSTY, 5, C, NEUTRAL, PORTION);
  CHECK_EQ(s.moisturePct, 0);                                  // nie negativ
  s = Sim(); applyPreset(s, P_THIRSTY, 60, C, NEUTRAL, PORTION);
  CHECK_EQ(s.moisturePct, 50);
  // critical
  s = Sim(); applyPreset(s, P_CRITICAL, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), M | H); CHECK_EQ(s.moisturePct, 10); CHECK_EQ(s.health, 20);
  // stable: max(65, T+20), min 100; Tank 75 %, Health 90
  s = Sim(); applyPreset(s, P_STABLE, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), M | T | H); CHECK_EQ(s.moisturePct, 65); CHECK_NEAR(s.tankMl, 300); CHECK_EQ(s.health, 90);
  s = Sim(); applyPreset(s, P_STABLE, 60, C, NEUTRAL, PORTION);
  CHECK_EQ(s.moisturePct, 80);
  s = Sim(); applyPreset(s, P_STABLE, 95, C, NEUTRAL, PORTION);
  CHECK_EQ(s.moisturePct, 100);
  // watered: max(70, T+30), Health 85, Pumpe/Tank unberührt
  s = Sim(); applyPreset(s, P_WATERED, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), M | H); CHECK_EQ(s.moisturePct, 70); CHECK_EQ(s.health, 85);
  s = Sim(); applyPreset(s, P_WATERED, 50, C, NEUTRAL, PORTION);
  CHECK_EQ(s.moisturePct, 80);
  s = Sim(); applyPreset(s, P_WATERED, 90, C, NEUTRAL, PORTION);
  CHECK_EQ(s.moisturePct, 100);
  // notify_test: setzt nichts
  s = Sim(); applyPreset(s, P_NOTIFY_TEST, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), 0); CHECK(!s.active());
  s = Sim(); s.hasTemp = true; s.tempC = 30;
  applyPreset(s, P_NOTIFY_TEST, 35, C, NEUTRAL, PORTION);                         // vorhandene Simulation bleibt
  CHECK_EQ(feldMaske(s), TE); CHECK_NEAR(s.tempC, 30);
  // sensor_offline
  s = Sim(); applyPreset(s, P_SENSOR_OFFLINE, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(feldMaske(s), O);

  // Presets, die die Bodenfeuchte setzen, heben einen simulierten Sensorausfall auf
  const Preset mitFeuchte[] = { P_THIRSTY, P_CRITICAL, P_STABLE, P_WATERED };
  for (Preset p : mitFeuchte) {
    s = Sim(); applyPreset(s, P_SENSOR_OFFLINE, 35, C, NEUTRAL, PORTION);
    applyPreset(s, p, 35, C, NEUTRAL, PORTION);
    CHECK(!s.sensorOffline);
  }
  // tank_* lassen Bodenfeuchte, Health, Temperatur und Zeit unberührt
  s = Sim(); s.hasMoisture = true; s.moisturePct = 77; s.hasHealth = true; s.health = 42; s.hasTime = true; s.localMinutes = 100;
  applyPreset(s, P_TANK_EMPTY, 35, C, NEUTRAL, PORTION);
  CHECK_EQ(s.moisturePct, 77); CHECK_EQ(s.health, 42); CHECK_EQ(s.localMinutes, 100);
  // Temperatur und Uhrzeit setzt KEIN Preset
  for (int i = 0; i < PRESET_COUNT; i++) {
    s = Sim(); applyPreset(s, (Preset)i, 35, C, NEUTRAL, PORTION);
    CHECK((feldMaske(s) & (TE | TI)) == 0);
  }
  // Tankgröße geht ein
  s = Sim(); applyPreset(s, P_TANK_WARNING, 35, 200, NEUTRAL, PORTION);
  CHECK_NEAR(s.tankMl, 50);

  // Namen: acht, eindeutig, Rundreise, keine Treffer für Unbekanntes
  CHECK_EQ(PRESET_COUNT, 8);
  for (int i = 0; i < PRESET_COUNT; i++) {
    Preset out = PRESET_COUNT;
    const char *name = presetName((Preset)i);
    CHECK(presetFromName(name, strlen(name), &out)); CHECK_EQ(out, i);
    for (int j = i + 1; j < PRESET_COUNT; j++) CHECK(strcmp(name, presetName((Preset)j)) != 0);
  }
  Preset x;
  CHECK(!presetFromName("tank", 4, &x));
  CHECK(!presetFromName("tank_warning2", 13, &x));
  CHECK(!presetFromName("tank_warning", 11, &x));   // zu kurz abgeschnitten
  CHECK(!presetFromName("", 0, &x));
  CHECK(!presetFromName("TANK_EMPTY", 10, &x));
}

static void testNotice() {
  Notice n;
  CHECK(!n.fresh(0));
  n.fire(P_TANK_EMPTY, 1000);
  CHECK_EQ(n.seq, 1); CHECK_EQ(n.kind, P_TANK_EMPTY);
  CHECK(n.fresh(1000)); CHECK(n.fresh(1000 + NOTICE_TTL_MS - 1)); CHECK(!n.fresh(1000 + NOTICE_TTL_MS));
  n.fire(P_NOTIFY_TEST, 5000);    // jedes Ereignis erhöht seq, auch dasselbe Preset erneut
  CHECK_EQ(n.seq, 2); CHECK_EQ(n.kind, P_NOTIFY_TEST);
  n.fire(P_NOTIFY_TEST, 6000);
  CHECK_EQ(n.seq, 3);
  CHECK(n.fresh(6000 + 19999)); CHECK(!n.fresh(6000 + 20000));
  Notice w;                       // Überlauf von millis()
  w.fire(P_STABLE, 0xFFFFFFFFu - 100);
  CHECK(w.fresh(5000)); CHECK(!w.fresh(25000));
}

// ---------- Kalibrierung ----------
static Calibration werk() { return Calibration{ 2800, 1300, 10.0f, 500, 35 }; }

static void testKalibrierung() {
  Calibration c = werk();
  CalPatch p;
  // Wertebereiche
  p.hasDry = true; p.dry = 99999; p.hasWet = true; p.wet = -5; p.hasMl = true; p.ml = 99; p.hasLed = true; p.led = 9999; p.hasThr = true; p.thr = 250;
  CHECK(applyCalPatch(c, p));
  CHECK_EQ(c.dryRaw, 4095); CHECK_EQ(c.wetRaw, 0); CHECK_NEAR(c.mlPerSecond, 20); CHECK_EQ(c.ledMaxMa, 500); CHECK_EQ(c.thresholdPct, 100);

  c = werk();
  p = CalPatch(); p.hasMl = true; p.ml = 0.5; p.hasLed = true; p.led = 1; p.hasThr = true; p.thr = -7;
  CHECK(applyCalPatch(c, p));
  CHECK_NEAR(c.mlPerSecond, 2.0); CHECK_EQ(c.ledMaxMa, 50); CHECK_EQ(c.thresholdPct, 0);
  CHECK_EQ(c.dryRaw, 2800); CHECK_EQ(c.wetRaw, 1300);   // nicht genannte Werte bleiben

  // LED-Strom nie über die harte Grenze (500 mA)
  c = werk();
  for (double led : { 500.0, 501.0, 1000.0, 1e9 }) {
    p = CalPatch(); p.hasLed = true; p.led = led;
    CHECK(applyCalPatch(c, p)); CHECK(c.ledMaxMa <= LED_MA_HARD_MAX); CHECK_EQ(c.ledMaxMa, 500);
  }
  CHECK_EQ(LED_MA_HARD_MAX, 500);

  // Rundung
  c = werk();
  p = CalPatch(); p.hasDry = true; p.dry = 2800.6; p.hasMl = true; p.ml = 9.87; p.hasLed = true; p.led = 249.5; p.hasThr = true; p.thr = 35.5;
  CHECK(applyCalPatch(c, p));
  CHECK_EQ(c.dryRaw, 2801); CHECK_NEAR(c.mlPerSecond, 9.9); CHECK_EQ(c.ledMaxMa, 250); CHECK_EQ(c.thresholdPct, 36);

  // Abstand trocken/nass: mindestens 200, alles oder nichts
  c = werk();
  p = CalPatch(); p.hasDry = true; p.dry = 1400;                         // 1400 - 1300 = 100 < 200
  CHECK(!applyCalPatch(c, p));
  CHECK_EQ(c.dryRaw, 2800);
  p = CalPatch(); p.hasDry = true; p.dry = 1500;                         // genau 200: erlaubt
  CHECK(applyCalPatch(c, p)); CHECK_EQ(c.dryRaw, 1500);
  c = werk();
  p = CalPatch(); p.hasDry = true; p.dry = 3000; p.hasWet = true; p.wet = 2900;   // Abstand 100
  p.hasMl = true; p.ml = 5; p.hasThr = true; p.thr = 50;
  CHECK(!applyCalPatch(c, p));
  CHECK_EQ(c.dryRaw, 2800); CHECK_EQ(c.wetRaw, 1300); CHECK_NEAR(c.mlPerSecond, 10); CHECK_EQ(c.thresholdPct, 35);   // nichts übernommen
  p = CalPatch(); p.hasWet = true; p.wet = 2700;                         // nass über trocken
  CHECK(!applyCalPatch(c, p));
  p = CalPatch(); p.hasDry = true; p.dry = 3000; p.hasWet = true; p.wet = 2700;
  CHECK(applyCalPatch(c, p)); CHECK_EQ(c.dryRaw, 3000); CHECK_EQ(c.wetRaw, 2700);

  // Leerer Patch ändert nichts
  c = werk();
  CHECK(applyCalPatch(c, CalPatch()));
  CHECK_EQ(c.dryRaw, 2800); CHECK_EQ(c.thresholdPct, 35);
}

// ---------- Logik drumherum ----------
static void testLogik() {
  using namespace logic;
  // Bodenfeuchte aus Rohwert wie das frühere map()/constrain(): trocken 2800 = 0 %, nass 1300 = 100 %
  CHECK_EQ(moisturePctFromRaw(2800, 2800, 1300), 0);
  CHECK_EQ(moisturePctFromRaw(1300, 2800, 1300), 100);
  CHECK_EQ(moisturePctFromRaw(2050, 2800, 1300), 50);
  CHECK_EQ(moisturePctFromRaw(4095, 2800, 1300), 0);     // trockener als „Luft“
  CHECK_EQ(moisturePctFromRaw(0, 2800, 1300), 100);      // nasser als „Wasser“
  CHECK_EQ(moisturePctFromRaw(2000, 2800, 1300), 53);
  CHECK_EQ(moisturePctFromRaw(1500, 1500, 1500), 0);     // kein Teilen durch null
  CHECK_EQ(moisturePctFromRaw(2000, 3000, 1000), 50);    // andere Kalibrierung
  for (int roh = 0; roh <= 4095; roh += 7) {
    int m = moisturePctFromRaw(roh, 2800, 1300);
    CHECK(m >= 0 && m <= 100);
    CHECK_EQ(m, clampInt((int)((long)(roh - 2800) * 100 / (1300 - 2800)), 0, 100));   // entspricht map()+constrain()
  }

  // Health wie bisher: 70 % Feuchte relativ zur Schwelle + 30 % Tank
  CHECK_EQ(healthOf(35, 35, 100), 100);
  CHECK_EQ(healthOf(100, 35, 0), 70);
  CHECK_EQ(healthOf(0, 35, 0), 0);
  CHECK_EQ(healthOf(20, 40, 50), (int)lroundf(0.7f * 50 + 0.3f * 50));
  CHECK_EQ(healthOf(50, 0, 100), 100);                   // Schwelle 0 teilt nicht durch null

  // Auto-Gießen: Normalfall ist erlaubt ...
  CHECK(autoWaterAllowed(false, true, false, 20, 35, true, 60000, 300, 60));
  // ... aber NIE im Sim-Modus, egal wie alle anderen Bedingungen stehen (Sicherheitsregel)
  CHECK(!autoWaterAllowed(true, true, false, 20, 35, true, 60000, 300, 60));
  CHECK(!autoWaterAllowed(true, true, false, 0, 100, true, 1000000, 400, 60));
  for (int feuchte = 0; feuchte <= 100; feuchte += 10)
    for (int schwelle = 0; schwelle <= 100; schwelle += 10)
      CHECK(!autoWaterAllowed(true, true, false, feuchte, schwelle, true, 99999, 400, 60));
  // Die übrigen Bedingungen bleiben wirksam
  CHECK(!autoWaterAllowed(false, false, false, 20, 35, true, 60000, 300, 60));   // Automatik aus
  CHECK(!autoWaterAllowed(false, true, true, 20, 35, true, 60000, 300, 60));     // Pumpe läuft
  CHECK(!autoWaterAllowed(false, true, false, 35, 35, true, 60000, 300, 60));    // Erde nicht trocken
  CHECK(!autoWaterAllowed(false, true, false, 20, 35, false, 60000, 300, 60));   // Pause läuft
  CHECK(!autoWaterAllowed(false, true, false, 20, 35, true, 9000, 300, 60));     // erste 10 s nach dem Start
  CHECK(!autoWaterAllowed(false, true, false, 20, 35, true, 60000, 59, 60));     // Tank reicht nicht für eine Portion
}

// ---------- v1.3: Ring-Anzeige und reihenfolgeunabhängige Presets ----------
// Nachbildung von hardware.cpp: wirksame Werte = Simulation, sonst echt.
struct Echt { float tankMl; int moisturePct; };
static Effective wirksam(const Sim &s, Echt e) { return { s.hasTank ? s.tankMl : e.tankMl, s.hasMoisture ? s.moisturePct : e.moisturePct }; }
static RingMode ringNach(const Sim &s, Echt e, int T, float C) {
  Effective w = wirksam(s, e);
  RingInput in;
  in.tankMl = w.tankMl; in.portionMl = PORTION; in.tankPct = (int)lroundf(w.tankMl * 100.0f / C);
  in.moistureValid = !s.sensorOffline; in.moisturePct = w.moisturePct; in.thresholdPct = T;
  in.health = s.hasHealth ? s.health : logic::healthOf(w.moisturePct, T, in.tankPct);
  return ringMode(in);
}
static void preset(Sim &s, Preset p, Echt e, int T, float C) { applyPreset(s, p, T, C, wirksam(s, e), PORTION); }

static void testRing() {
  // Vorrang
  RingInput in; in.tankMl = 300; in.portionMl = 60; in.tankPct = 75; in.moisturePct = 60; in.thresholdPct = 35; in.health = 90;
  CHECK_EQ(ringMode(in), RING_OK);
  RingInput t = in; t.tankPct = 25; CHECK_EQ(ringMode(t), RING_LOW);
  t = in; t.moisturePct = 20; CHECK_EQ(ringMode(t), RING_DRY);
  t.health = 39; CHECK_EQ(ringMode(t), RING_CRITICAL);
  t.moistureValid = false; CHECK_EQ(ringMode(t), RING_SENSOR);
  t.tankMl = 59; CHECK_EQ(ringMode(t), RING_EMPTY);
  t.level = true; CHECK_EQ(ringMode(t), RING_LEVEL);
  t.flash = true; CHECK_EQ(ringMode(t), RING_FLASH);
  t.pump = true; CHECK_EQ(ringMode(t), RING_PUMP);
  t.ledTest = true; CHECK_EQ(ringMode(t), RING_TEST);
  // Puls: nur „alles gut“ lässt sich beruhigen, Warnungen pulsieren immer
  CHECK_EQ(ringLook(RING_OK, true).bpm, 10); CHECK_EQ(ringLook(RING_OK, false).bpm, 0);
  for (RingMode m : { RING_EMPTY, RING_SENSOR, RING_CRITICAL, RING_DRY, RING_LOW }) {
    CHECK(ringLook(m, false).bpm > 0); CHECK_EQ(ringLook(m, false).bpm, ringLook(m, true).bpm);
  }
  CHECK_EQ(ringLook(RING_OK, false).g, 180);
  CHECK(strcmp(ringName(RING_OK), "ok") == 0); CHECK(strcmp(ringName(RING_CRITICAL), "critical") == 0);

  // Jedes Preset nach jedem anderen, bei verschiedenen echten Lagen und Schwellen: der Ring zeigt die Ereignisfarbe.
  const float C = 400;
  const RingMode erwartet[PRESET_COUNT] = { RING_LOW, RING_EMPTY, RING_DRY, RING_CRITICAL, RING_OK, RING_OK /* nach den 5 s Füllstand */, RING_OK, RING_SENSOR };
  const Echt lagen[] = { { 400, 60 }, { 0, 60 }, { 30, 5 }, { 400, 5 }, { 100, 40 }, { 59, 90 } };
  const int schwellen[] = { 20, 35, 60 };
  for (Echt e : lagen) for (int T : schwellen) for (int a = 0; a < PRESET_COUNT; a++) for (int b = 0; b < PRESET_COUNT; b++) {
    Sim s;
    preset(s, (Preset)a, e, T, C);
    preset(s, (Preset)b, e, T, C);
    RingMode r = ringNach(s, e, T, C);
    if ((Preset)b == P_NOTIFY_TEST) {
      Sim vorher; preset(vorher, (Preset)a, e, T, C);
      CHECK_EQ(r, ringNach(vorher, e, T, C));                 // notify_test ändert nichts (nur Blitz)
    } else if ((Preset)b == P_WATERED || (Preset)b == P_STABLE) {
      CHECK(r == RING_OK || r == RING_LOW);                         // grün; gelb nur, wenn der Tank wirklich unter 30 % ist
      Effective w = wirksam(s, e);
      CHECK_EQ(r == RING_LOW, w.tankMl * 100.0f / C < 29.5f);
      if ((Preset)b == P_STABLE) CHECK_EQ(r, RING_OK);
    } else {
      CHECK_EQ(r, erwartet[b]);
    }
  }
  // tank_warning hebt nur zu trockene Erde an, nasse bleibt echt
  Sim s; preset(s, P_TANK_WARNING, { 400, 80 }, 35, C);
  CHECK(!s.hasMoisture);
  s = Sim(); preset(s, P_TANK_WARNING, { 400, 10 }, 35, C);
  CHECK(s.hasMoisture); CHECK_EQ(s.moisturePct, 65);
  // Pflanzen-Presets füllen den Tank nur auf, wenn er sonst rot wäre
  s = Sim(); preset(s, P_THIRSTY, { 200, 60 }, 35, C);
  CHECK(!s.hasTank);
  s = Sim(); preset(s, P_TANK_EMPTY, { 400, 60 }, 35, C); preset(s, P_THIRSTY, { 400, 60 }, 35, C);
  CHECK(s.hasTank); CHECK_NEAR(s.tankMl, 300);
}

static void testAppOfflineUndSchalter() {
  Sim s;
  SimPatch p; p.opAppOffline = OP_SET;
  applyPatch(s, p, 400);
  CHECK(s.appOffline && s.active());
  const char *namen[8]; int n = s.fieldNames(namen, 8);
  CHECK_EQ(n, 1); CHECK(strcmp(namen[0], "appOffline") == 0);
  p.opAppOffline = OP_CLEAR; applyPatch(s, p, 400);
  CHECK(!s.appOffline && !s.active());
  s.appOffline = true; s.clear(); CHECK(!s.appOffline);   // „Alles echt“ räumt es ab
  // Kein Preset berührt appOffline
  for (int i = 0; i < PRESET_COUNT; i++) {
    s = Sim(); s.appOffline = true; applyPreset(s, (Preset)i, 35, 400, NEUTRAL, PORTION); CHECK(s.appOffline);
  }
  // Anzeige-Schalter: Standard an, einzeln umschaltbar, Rest bleibt
  Calibration c = werk();
  CHECK(c.ringIdlePulse && c.demoHint);
  CalPatch cp; cp.hasPulse = true; cp.pulse = false;
  CHECK(applyCalPatch(c, cp)); CHECK(!c.ringIdlePulse && c.demoHint); CHECK_EQ(c.dryRaw, 2800);
  CalPatch hp; hp.hasHint = true; hp.hint = false;
  CHECK(applyCalPatch(c, hp)); CHECK(!c.ringIdlePulse && !c.demoHint);
  CalPatch kaputt; kaputt.hasDry = true; kaputt.dry = 1000; kaputt.hasPulse = true; kaputt.pulse = true;   // alles oder nichts
  CHECK(!applyCalPatch(c, kaputt)); CHECK(!c.ringIdlePulse);
  // notice.seq nach Neustart zufällig, unter 1 000 000
  Notice no; no.seed(4000000123u); no.fire(P_STABLE, 0);
  CHECK_EQ(no.seq, 124); CHECK(no.seq < 1000001);
}

int main() {
  testPinFormat();
  testConstTime();
  testLogin();
  testSperre();
  testToken();
  testMaxTokens();
  testSimKlemmen();
  testSimNullRueckfall();
  testPresets();
  testNotice();
  testKalibrierung();
  testLogik();
  testRing();
  testAppOfflineUndSchalter();
  printf("%d Prüfungen, %d Fehler\n", checks, failures);
  return failures == 0 ? 0 : 1;
}
