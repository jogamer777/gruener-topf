#include "hardware.h"
#include "config.h"
#include "logic.h"
#include <FastLED.h>
#include <Preferences.h>
#include <esp_random.h>
#include <esp_timer.h>
#include <sys/time.h>
#include <time.h>

// ---------- Zustand ----------
static CRGB led[RING];
static CRGB stab[STAEBE];   // alle Stäbe hängen parallel an D8 und zeigen stab[0]
static Preferences speicher;

static Settings settings;
static float tankMl;                // ECHTER (berechneter) Tank; die Anzeige nutzt hwTankMl() (ggf. simuliert)

// Admin-Modus: Simulation (nur RAM), Kalibrierung (Preferences), Mitteilung, LED-Test
static sim::Sim simState;
static sim::Calibration cal = { SENSOR_TROCKEN, SENSOR_NASS, ML_PER_SECOND, sim::LED_MA_HARD_MAX, GIESSEN_UNTER };
static sim::Notice notice;
static bool ledTestAktiv = false;
static unsigned long ledTestStart = 0;
static unsigned long blitzBis = 0;   // kurzes weißes Aufblitzen (Preset notify_test)
static int feuchte = 100;      // Prozent
static int feuchteRoh = 0;

static unsigned long letzteMessung = 0, letztesGiessen = 0, anzeigeBis = 0, letztesLicht = 0;
static bool schonGegossen = false;

// Messung ohne delay(): 20 Einzelmesswerte im Abstand von 5 ms
static bool messungLaeuft = false;
static int messungN = 0;
static long messungSumme = 0;
static unsigned long messungLetzterSample = 0;

// Pumpe
static bool pumpeAn = false;
static bool pumpeFreigegeben = false;   // v1.3: Admin-Freigabe, NICHT gespeichert – nach jedem Neustart aus
static unsigned long pumpeStart = 0, pumpeDauer = 0;
static volatile bool pumpeFailsafe = false;   // vom esp_timer gesetzt
static esp_timer_handle_t failsafeTimer = nullptr;

static WaterSource pumpeQuelle = SRC_APP;
static float pumpeGeplantMl = 0, pumpeBudgetAbgebucht = 0;
static bool pauseAktiv = false;            // Mindestpause nach Pumpenende
static unsigned long pauseBis = 0;
static float budgetMl = WATER_BUDGET_ML;   // Gießbudget (App/Taster), füllt sich über WATER_BUDGET_WINDOW_MS auf
static unsigned long budgetStand = 0;

// Zeit (vom Handy, nur RAM)
static bool zeitGesetzt = false;
static int utcOffsetMin = 0;

// Lichtplan der Leuchtstäbe
static LightPlan lichtPlan = { true, DEFAULT_LIGHT_FROM_MIN, DEFAULT_LIGHT_TO_MIN };

// Kurzzeitverlauf im RAM
static logic::Ring<uint8_t, HISTORY_SIZE> feuchteVerlauf;
static logic::Ring<WateringEntry, WATERINGS_SIZE> giessLog;
static unsigned long letzterVerlaufspunkt = 0;
static bool verlaufHatPunkt = false;

// Taster
static bool tasterUnten = false, tasterLangErledigt = false;
static unsigned long tasterSeit = 0;

// ---------- Hilfen ----------
static int clampInt(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

static void speichereTank() { speicher.putFloat("tank", tankMl); }

static void speichereLicht() {
  speicher.putBool("lie", lichtPlan.enabled);
  speicher.putUShort("lif", lichtPlan.fromMin);
  speicher.putUShort("lit", lichtPlan.toMin);
}

static void speichereEinstellungen() {
  speicher.putUChar("rl", settings.rimlight.value);
  speicher.putBool("rla", settings.rimlight.autoMode);
  speicher.putUChar("mo", settings.moisture.value);
  speicher.putBool("moa", settings.moisture.autoMode);
  speicher.putUChar("te", settings.temperature.value);
  speicher.putBool("tea", settings.temperature.autoMode);
}

static int messeFeuchteEinmalBlockierend() {  // nur für setup()
  long summe = 0;
  for (int i = 0; i < 20; i++) { summe += analogRead(PIN_FEUCHTE); delay(5); }
  return summe / 20;
}

static void berechneFeuchte() { feuchte = logic::moisturePctFromRaw(feuchteRoh, cal.dryRaw, cal.wetRaw); }

static void setzeFeuchteAusRoh(int roh) {
  feuchteRoh = roh;
  berechneFeuchte();
  Serial.printf("Rohwert %d  Feuchte %d %%  Tank (berechnet) %.0f ml\n", roh, feuchte, tankMl);
}

static void sensorUpdate() {
  unsigned long jetzt = millis();
  if (!messungLaeuft) {
    if (jetzt - letzteMessung > 5000) {
      letzteMessung = jetzt;
      messungLaeuft = true; messungN = 0; messungSumme = 0; messungLetzterSample = 0;
    }
    return;
  }
  if (jetzt - messungLetzterSample < 5) return;
  messungLetzterSample = jetzt;
  messungSumme += analogRead(PIN_FEUCHTE);
  if (++messungN >= 20) {
    messungLaeuft = false;
    setzeFeuchteAusRoh(messungSumme / 20);
  }
}

// ---------- Pumpe ----------
static void IRAM_ATTR failsafeCallback(void *) {
  // Läuft im esp_timer-Task, unabhängig von loop(): Pumpe hart abschalten.
  analogWrite(PIN_PUMPE, 0);
  pumpeFailsafe = true;
}

static void pumpeBeenden() {
  if (!pumpeAn) return;
  analogWrite(PIN_PUMPE, 0);
  esp_timer_stop(failsafeTimer);   // Fehler (Timer nicht aktiv) ist hier unkritisch
  pumpeFailsafe = false;
  pumpeAn = false;
  unsigned long jetzt = millis();
  unsigned long gelaufen = jetzt - pumpeStart;
  if (gelaufen > pumpeDauer) gelaufen = pumpeDauer;
  float ml = gelaufen / 1000.0f * cal.mlPerSecond;
  tankMl = max(0.0f, tankMl - ml);
  if (simState.hasTank) simState.tankMl = max(0.0f, simState.tankMl - ml);   // simulierter Tank sinkt mit
  speichereTank();
  // Bei vorzeitigem Stopp nur die tatsächlich geflossene Menge auf das Budget anrechnen
  if (pumpeBudgetAbgebucht > ml) budgetMl = min(WATER_BUDGET_ML, budgetMl + (pumpeBudgetAbgebucht - ml));
  pumpeBudgetAbgebucht = 0;
  giessLog.push(WateringEntry{ jetzt, (uint16_t)lroundf(ml), (uint8_t)pumpeQuelle });
  pauseAktiv = true;
  pauseBis = jetzt + WATER_MIN_PAUSE_MS;
  letztesGiessen = jetzt;
  schonGegossen = true;
  anzeigeBis = jetzt + 5000;   // danach 5 s Füllstand zeigen
}

static void pumpeUpdate() {
  if (!pumpeAn) return;
  if (pumpeFailsafe || millis() - pumpeStart >= pumpeDauer) pumpeBeenden();
}

static void budgetAktualisieren() {
  unsigned long jetzt = millis();
  budgetMl = logic::budgetRefilled(budgetMl, jetzt - budgetStand, WATER_BUDGET_ML, WATER_BUDGET_WINDOW_MS);
  budgetStand = jetzt;
}

unsigned long hwPortionMs() { return logic::portionMs(PORTION_ML, cal.mlPerSecond, MAX_PUMPZEIT_MS); }
float hwMlPerSecond() { return cal.mlPerSecond; }

unsigned long hwWaterLockS() {
  budgetAktualisieren();
  unsigned long pause = pauseAktiv ? logic::msUntil(millis(), pauseBis) : 0;
  return logic::waterLockSeconds(pause, budgetMl, PORTION_ML, WATER_BUDGET_ML, WATER_BUDGET_WINDOW_MS);
}

PumpResult hwPumpStart(unsigned long ms, WaterSource quelle, unsigned long *effectiveMs) {
  if (!pumpeFreigegeben) return PUMP_DISABLED;   // gilt für App, Taster und Automatik
  if (pumpeAn) return PUMP_RUNNING;          // nie verlängern: sonst ließe sich die Pumpe mit vielen Aufrufen dauerlaufen
  // Trockenlauf vermeiden: es zählt der kleinere von echtem und simuliertem Tank (ein simulierter Tank kann das Gießen
  // nur zusätzlich sperren, nie freigeben)
  float tankGrenze = simState.hasTank ? min(tankMl, simState.tankMl) : tankMl;
  if (tankGrenze <= 0) return PUMP_TANK_EMPTY;
  if (ms > MAX_PUMPZEIT_MS) ms = MAX_PUMPZEIT_MS;
  unsigned long tankMs = (unsigned long)(tankGrenze / cal.mlPerSecond * 1000);
  if (ms > tankMs) ms = tankMs;
  if (ms == 0) return PUMP_TANK_EMPTY;
  if (pauseAktiv && logic::msUntil(millis(), pauseBis) > 0) return PUMP_LOCKED;
  float ml = ms / 1000.0f * cal.mlPerSecond;
  if (quelle != SRC_AUTO) {                  // Automatik hat ihre eigene Pause (PAUSE_MS)
    budgetAktualisieren();
    if (budgetMl < ml) return PUMP_LOCKED;
    budgetMl -= ml;
    pumpeBudgetAbgebucht = ml;
  }
  pumpeQuelle = quelle;
  pumpeGeplantMl = ml;
  pumpeDauer = ms;
  pumpeStart = millis();
  pumpeFailsafe = false;
  pumpeAn = true;
  analogWrite(PIN_PUMPE, PUMPE_PWM);
  esp_timer_start_once(failsafeTimer, (uint64_t)(ms + 300) * 1000ULL);
  if (effectiveMs) *effectiveMs = ms;
  return PUMP_OK;
}

void hwPumpStop() { pumpeBeenden(); }

bool hwPumpEnabled() { return pumpeFreigegeben; }
void hwSetPumpEnabled(bool an) {
  pumpeFreigegeben = an;
  if (!an && pumpeAn) pumpeBeenden();
  Serial.printf("Admin: Pumpe %s\n", an ? "freigegeben" : "ausgeschaltet");
}
bool hwPumpOn() { return pumpeAn; }

int hwPumpRemainingS() {
  if (!pumpeAn) return 0;
  unsigned long vergangen = millis() - pumpeStart;
  if (vergangen >= pumpeDauer) return 0;
  return (int)((pumpeDauer - vergangen + 999) / 1000);
}

bool hwLastWatering(int *agoMin, int *ml) {
  if (giessLog.count == 0) return false;
  const WateringEntry &e = giessLog.at(giessLog.count - 1);
  if (agoMin) *agoMin = (int)((millis() - e.endMs) / 60000UL);
  if (ml) *ml = e.ml;
  return true;
}

int hwWateringCount() { return giessLog.count; }
WateringEntry hwWatering(int i) { return giessLog.at(i); }

// ---------- Zeit und Lichtplan ----------
bool hwSetTime(double epochMs, int offsetMin) {
  if (!logic::epochMsValid(epochMs)) return false;
  struct timeval tv;
  tv.tv_sec = (time_t)(epochMs / 1000.0);
  tv.tv_usec = (suseconds_t)(fmod(epochMs, 1000.0) * 1000.0);
  if (settimeofday(&tv, nullptr) != 0) return false;
  utcOffsetMin = logic::clampInt(offsetMin, logic::UTC_OFFSET_MIN_MIN, logic::UTC_OFFSET_MIN_MAX);
  zeitGesetzt = true;
  return true;
}

int hwRealLocalMinutes() { return zeitGesetzt ? logic::localMinutesOf((int64_t)time(nullptr), utcOffsetMin) : -1; }
// Wirksam: simulierte Uhrzeit (steht fest) oder echte
bool hwTimeSet() { return simState.hasTime || zeitGesetzt; }
int hwLocalMinutes() { return simState.hasTime ? simState.localMinutes : hwRealLocalMinutes(); }

LightPlan hwGetLight() { return lichtPlan; }

void hwSetLight(const LightPlan &p) {
  LightPlan neu = { p.enabled, logic::clampInt(p.fromMin, 0, 1439), logic::clampInt(p.toMin, 0, 1439) };
  bool geaendert = neu.enabled != lichtPlan.enabled || neu.fromMin != lichtPlan.fromMin || neu.toMin != lichtPlan.toMin;
  lichtPlan = neu;
  if (geaendert) speichereLicht();
}

bool hwLightOn() {
  return logic::lightPhaseOn(lichtPlan.enabled, hwTimeSet(), hwLocalMinutes(), lichtPlan.fromMin, lichtPlan.toMin);
}

// ---------- Kurzzeitverlauf ----------
static void verlaufUpdate() {
  unsigned long jetzt = millis();
  if (verlaufHatPunkt && jetzt - letzterVerlaufspunkt < HISTORY_INTERVAL_MS) return;
  feuchteVerlauf.push((uint8_t)constrain(hwMoisturePct(), 0, 100));
  letzterVerlaufspunkt = jetzt;
  verlaufHatPunkt = true;
}

int hwHistoryCount() { return feuchteVerlauf.count; }
int hwHistoryMoisture(int i) { return feuchteVerlauf.at(i); }
long hwHistorySampleAgoS() { return verlaufHatPunkt ? (long)((millis() - letzterVerlaufspunkt) / 1000UL) : -1; }

// ---------- Tank ----------
void hwTankRefill() {
  tankMl = TANK_ML;
  speichereTank();
  anzeigeBis = millis() + 5000;
}

// Wirksame Werte (Simulation überschreibt echte); die echten bleiben über hwReal*() erreichbar
float hwRealTankMl() { return tankMl; }
int hwRealTankPct() { return clampInt((int)lroundf(tankMl * 100.0f / TANK_ML), 0, 100); }
int hwRealMoisturePct() { return feuchte; }
int hwRealMoistureRaw() { return feuchteRoh; }
float hwRealTempC() { return temperatureRead(); }
int hwRealHealth() { return logic::healthOf(feuchte, settings.moisture.value, hwRealTankPct()); }

float hwTankMl() { return simState.hasTank ? simState.tankMl : tankMl; }
int hwTankPct() { return clampInt((int)lroundf(hwTankMl() * 100.0f / TANK_ML), 0, 100); }
int hwMoisturePct() { return simState.hasMoisture ? simState.moisturePct : feuchte; }
int hwMoistureRaw() { return simState.sensorOffline ? 0 : feuchteRoh; }
bool hwMoistureValid() { return !simState.sensorOffline; }
float hwChipTempC() { return simState.hasTemp ? simState.tempC : temperatureRead(); }

int hwHealth() {
  if (simState.hasHealth) return simState.health;
  return logic::healthOf(hwMoisturePct(), settings.moisture.value, hwTankPct());
}

// ---------- Einstellungen ----------
Settings hwGetSettings() { return settings; }

void hwApplySettings(const Settings &s) {
  Settings neu = s;
  neu.rimlight.value = clampInt(neu.rimlight.value, 0, 100);
  neu.moisture.value = clampInt(neu.moisture.value, 0, 100);
  neu.temperature.value = clampInt(neu.temperature.value, 10, 35);
  bool geaendert = neu.rimlight.value != settings.rimlight.value || neu.rimlight.autoMode != settings.rimlight.autoMode
                || neu.moisture.value != settings.moisture.value || neu.moisture.autoMode != settings.moisture.autoMode
                || neu.temperature.value != settings.temperature.value || neu.temperature.autoMode != settings.temperature.autoMode;
  settings = neu;
  if (geaendert) speichereEinstellungen();
}

// ---------- Admin-Modus (v1.2) ----------
static void speichereKalibrierung() {
  speicher.putUShort("cdry", cal.dryRaw);
  speicher.putUShort("cwet", cal.wetRaw);
  speicher.putFloat("mlps", cal.mlPerSecond);
  speicher.putUShort("ledma", cal.ledMaxMa);
  speicher.putBool("rpuls", cal.ringIdlePulse);   // v1.3
  speicher.putBool("dhint", cal.demoHint);        // v1.3
}

static void ladeKalibrierung() {
  sim::CalPatch p;
  p.hasDry = p.hasWet = p.hasMl = p.hasLed = true;
  p.dry = speicher.getUShort("cdry", SENSOR_TROCKEN);
  p.wet = speicher.getUShort("cwet", SENSOR_NASS);
  p.ml = speicher.getFloat("mlps", ML_PER_SECOND);
  p.led = speicher.getUShort("ledma", sim::LED_MA_HARD_MAX);
  p.hasPulse = p.hasHint = true;
  p.pulse = speicher.getBool("rpuls", true);
  p.hint = speicher.getBool("dhint", true);
  sim::Calibration neu = { SENSOR_TROCKEN, SENSOR_NASS, ML_PER_SECOND, sim::LED_MA_HARD_MAX, settings.moisture.value };
  if (sim::applyCalPatch(neu, p)) cal = neu;   // ungültig gespeichert (z. B. beschädigt): Werkseinstellung
  cal.thresholdPct = settings.moisture.value;
}

const sim::Sim &hwSim() { return simState; }
void hwSimPatch(const sim::SimPatch &p) { sim::applyPatch(simState, p, TANK_ML); }
void hwSimClear() { simState.clear(); }
bool hwAutoWaterBlocked() { return simState.active(); }

void hwAdminEvent(sim::Preset p) {
  // Wirksame Werte vor dem Preset: damit räumt es Ring-Zustände mit höherem Vorrang ab (docs/api.md v1.3)
  sim::Effective vorher = { hwTankMl(), hwMoisturePct() };
  sim::applyPreset(simState, p, settings.moisture.value, TANK_ML, vorher, PORTION_ML);
  unsigned long jetzt = millis();
  notice.fire(p, jetzt);
  if (p == sim::P_WATERED) anzeigeBis = jetzt + 5000;      // wie nach echtem Gießen: 5 s Füllstand (Pumpe läuft NICHT)
  if (p == sim::P_NOTIFY_TEST) blitzBis = jetzt + 1500;
  Serial.printf("Admin: Ereignis %s\n", sim::presetName(p));
}

bool hwNotice(uint32_t *seq, sim::Preset *kind) {
  if (!notice.fresh(millis())) return false;
  if (seq) *seq = notice.seq;
  if (kind) *kind = notice.kind;
  return true;
}

void hwAdminTankFill() {
  hwTankRefill();
  if (simState.hasTank) simState.tankMl = TANK_ML;
}

sim::Calibration hwGetCalibration() {
  sim::Calibration c = cal;
  c.thresholdPct = settings.moisture.value;
  return c;
}

bool hwApplyCalibration(const sim::CalPatch &p) {
  sim::Calibration neu = hwGetCalibration();
  if (!sim::applyCalPatch(neu, p)) return false;
  cal = neu;
  if (neu.thresholdPct != settings.moisture.value) {   // Gießschwelle = settings.moisture.value
    settings.moisture.value = neu.thresholdPct;
    speichereEinstellungen();
  }
  speichereKalibrierung();
  FastLED.setMaxPowerInVoltsAndMilliamps(5, cal.ledMaxMa);   // nie über 500 mA (sim::LED_MA_HARD_MAX)
  berechneFeuchte();   // neue Kalibrierung gilt sofort für den letzten Rohwert
  return true;
}

void hwResetConfig() {
  hwSetPumpEnabled(false);   // v1.3: Werkseinstellung = Pumpe aus
  cal = { SENSOR_TROCKEN, SENSOR_NASS, ML_PER_SECOND, sim::LED_MA_HARD_MAX, GIESSEN_UNTER };
  speichereKalibrierung();
  FastLED.setMaxPowerInVoltsAndMilliamps(5, cal.ledMaxMa);
  berechneFeuchte();
  Settings werks;
  werks.rimlight = { DEFAULT_RIMLIGHT, true };
  werks.moisture = { DEFAULT_MOISTURE, true };
  werks.temperature = { DEFAULT_TEMPERATURE, true };
  hwApplySettings(werks);
  hwSetLight({ true, DEFAULT_LIGHT_FROM_MIN, DEFAULT_LIGHT_TO_MIN });
}

bool hwLedTest(int *remainingS) {
  if (pumpeAn) return false;
  unsigned long jetzt = millis();
  if (!ledTestAktiv || jetzt - ledTestStart >= LED_TEST_MS) {   // läuft schon ein Test, nicht neu starten
    ledTestAktiv = true;
    ledTestStart = jetzt;
  }
  unsigned long rest = LED_TEST_MS - (jetzt - ledTestStart);
  if (remainingS) *remainingS = (int)((rest + 999) / 1000);
  return true;
}

// ---------- LEDs ----------
static bool ledTestLaeuft(unsigned long jetzt) { return ledTestAktiv && !pumpeAn && jetzt - ledTestStart < LED_TEST_MS; }

// Was der Ring zeigt (sim::ringMode, am Host getestet). Folgt den wirksamen (ggf. simulierten) Werten.
static sim::RingMode ringJetzt(unsigned long jetzt) {
  sim::RingInput in;
  in.ledTest = ledTestLaeuft(jetzt);
  in.pump = pumpeAn;
  in.flash = jetzt < blitzBis;
  in.level = jetzt < anzeigeBis;
  in.tankMl = hwTankMl();
  in.portionMl = PORTION_ML;
  in.tankPct = hwTankPct();
  in.moistureValid = hwMoistureValid();
  in.moisturePct = hwMoisturePct();
  in.thresholdPct = settings.moisture.value;
  in.health = hwHealth();
  return sim::ringMode(in);
}

sim::RingMode hwRingMode() { return ringJetzt(millis()); }

static void zeigeFuellstand() {
  int n = ceil(RING * hwTankMl() / TANK_ML);
  for (int i = 0; i < RING; i++) led[i] = i < n ? CRGB(0, 60, 255) : CRGB(8, 8, 8);
}

// Admin-LED-Test: 5 Schritte à 1 s (rot, grün, blau, warmweiß, Regenbogen), Ring und Stäbe, nicht blockierend
static void zeigeLedTest(unsigned long jetzt) {
  unsigned long vergangen = jetzt - ledTestStart;
  int schritt = (int)(vergangen / (LED_TEST_MS / 5));
  CRGB f;
  switch (schritt) {
    case 0: f = CRGB(255, 0, 0); break;
    case 1: f = CRGB(0, 255, 0); break;
    case 2: f = CRGB(0, 0, 255); break;
    case 3: f = CRGB(255, 180, 80); break;
    default: f = CHSV((uint8_t)(vergangen / 8), 255, 255); break;
  }
  if (schritt >= 4) {
    for (int i = 0; i < RING; i++) led[i] = CHSV((uint8_t)(vergangen / 8 + i * 255 / RING), 255, 255);
  } else {
    fill_solid(led, RING, f);
  }
  fill_solid(stab, STAEBE, f);
}

static void lichtUpdate() {
  unsigned long jetzt = millis();
  if (jetzt - letztesLicht < 20) return;   // ca. 50 Bilder/s
  letztesLicht = jetzt;

  // LED-Test endet nach LED_TEST_MS und sofort, wenn die Pumpe läuft (Pumpe und volle LEDs nie gleichzeitig)
  if (ledTestAktiv && (pumpeAn || jetzt - ledTestStart >= LED_TEST_MS)) ledTestAktiv = false;

  // Ring = Tank-/Statusanzeige mit fester Helligkeit; rimlight.value regelt nur die Leuchtstäbe (Farbe vorskaliert).
  // Leuchtstäbe: rimlight.auto = Lichtplan, sonst dauerhaft an (value 0 = aus).
  int ringHell = RING_BRIGHTNESS;
  if (pumpeAn && ringHell > LED_BRIGHTNESS_PUMPE) ringHell = LED_BRIGHTNESS_PUMPE;  // nie Pumpe + volle Helligkeit
  if (ledTestAktiv && ringHell > LED_BRIGHTNESS_TEST) ringHell = LED_BRIGHTNESS_TEST;
  FastLED.setBrightness(ringHell);

  if (ledTestAktiv) {
    zeigeLedTest(jetzt);
    FastLED.show();
    return;
  }

  bool staebeAn = !settings.rimlight.autoMode || hwLightOn();
  uint8_t staebeHell = staebeAn ? (uint8_t)(settings.rimlight.value * 255 / 100) : 0;

  // Die Anzeige folgt den wirksamen (ggf. simulierten) Werten, damit Ereignisse am Gerät sichtbar sind.
  sim::RingMode modus = ringJetzt(jetzt);
  if (modus == sim::RING_PUMP) {
    fadeToBlackBy(led, RING, 60);   // blaues Lauflicht, solange die Pumpe läuft
    led[(jetzt / 50) % RING] = CRGB(0, 120, 255);
    fill_solid(stab, STAEBE, CRGB(0, 40, 120));
    nscale8(stab, STAEBE, staebeHell);
  } else {
    if (modus == sim::RING_FLASH) {
      fill_solid(led, RING, CRGB(120, 120, 120));   // Preset notify_test: kurzes Aufblitzen
    } else if (modus == sim::RING_LEVEL) {
      zeigeFuellstand();
    } else {
      sim::RingLook look = sim::ringLook(modus, cal.ringIdlePulse);
      CRGB f(look.r, look.g, look.b);
      f.nscale8(look.bpm > 0 ? beatsin8(look.bpm, 60, 200) : sim::RING_STILL_SCALE);   // bpm 0: ruhig (Admin-Schalter)
      fill_solid(led, RING, f);
    }
    fill_solid(stab, STAEBE, CRGB(200, 120, 50));   // warmes Licht
    nscale8(stab, STAEBE, staebeHell);
  }
  FastLED.show();
}

// ---------- Taster ----------
// Kurz: Vorführ-Gießen (während der Pumpe: Stopp). 2 s halten: „Tank ist wieder voll“.
static void tasterUpdate() {
  bool unten = digitalRead(PIN_TASTER) == LOW;
  unsigned long jetzt = millis();
  if (unten && !tasterUnten) {
    tasterUnten = true; tasterLangErledigt = false; tasterSeit = jetzt;
  } else if (unten && tasterUnten && !tasterLangErledigt && jetzt - tasterSeit >= 2000) {
    tasterLangErledigt = true;
    hwTankRefill();
  } else if (!unten && tasterUnten) {
    tasterUnten = false;
    if (!tasterLangErledigt && jetzt - tasterSeit > 40) {
      if (pumpeAn) hwPumpStop();
      else if (tankMl < PORTION_ML) anzeigeBis = jetzt + 5000;
      else if (hwPumpStart(hwPortionMs(), SRC_BUTTON, nullptr) != PUMP_OK) anzeigeBis = jetzt + 5000;   // gesperrt: Füllstand zeigen
    }
  }
}

// ---------- Automatik ----------
// Sicherheitsregel: Im Sim-Modus gießt die Automatik NIE (logic::autoWaterAllowed), und sie entscheidet nur nach den
// ECHTEN Werten (feuchte, tankMl), nie nach simulierten.
static void automatikUpdate() {
  if (!pumpeFreigegeben) return;   // v1.3: ohne Admin-Freigabe gießt auch die Automatik nie
  bool pauseVorbei = !schonGegossen || millis() - letztesGiessen > PAUSE_MS;
  if (logic::autoWaterAllowed(simState.active(), settings.moisture.autoMode, pumpeAn, feuchte, settings.moisture.value,
                              pauseVorbei, millis(), tankMl, PORTION_ML)) {
    hwPumpStart(hwPortionMs(), SRC_AUTO, nullptr);
  }
}

// ---------- setup / loop ----------
void hwBegin() {
  pinMode(PIN_PUMPE, OUTPUT); digitalWrite(PIN_PUMPE, LOW);
  pinMode(PIN_TASTER, INPUT_PULLUP);
  analogReadResolution(12);

  const esp_timer_create_args_t args = { .callback = &failsafeCallback, .arg = nullptr,
                                          .dispatch_method = ESP_TIMER_TASK, .name = "pump_failsafe",
                                          .skip_unhandled_events = false };
  esp_timer_create(&args, &failsafeTimer);

  FastLED.addLeds<WS2812B, PIN_RING, GRB>(led, RING);
  FastLED.addLeds<WS2812B, PIN_STAEBE, GRB>(stab, STAEBE);   // runde WS2812B-Module (GRB). Mit PL9823: RGB
  FastLED.setMaxPowerInVoltsAndMilliamps(5, sim::LED_MA_HARD_MAX);

  speicher.begin("topf", false);
  tankMl = constrain(speicher.getFloat("tank", TANK_ML), 0.0f, TANK_ML);
  settings.rimlight    = { speicher.getUChar("rl", DEFAULT_RIMLIGHT),    speicher.getBool("rla", true) };
  settings.moisture    = { speicher.getUChar("mo", DEFAULT_MOISTURE),    speicher.getBool("moa", true) };
  settings.temperature = { speicher.getUChar("te", DEFAULT_TEMPERATURE), speicher.getBool("tea", true) };
  hwApplySettings(settings);   // geklemmt übernehmen
  lichtPlan.enabled = speicher.getBool("lie", true);
  lichtPlan.fromMin = logic::clampInt(speicher.getUShort("lif", DEFAULT_LIGHT_FROM_MIN), 0, 1439);
  lichtPlan.toMin = logic::clampInt(speicher.getUShort("lit", DEFAULT_LIGHT_TO_MIN), 0, 1439);

  ladeKalibrierung();   // nach den Einstellungen (Gießschwelle = settings.moisture.value)
  notice.seed(esp_random());   // v1.3: seq nach dem Neustart zufällig (Handys vergleichen auf Ungleichheit)
  FastLED.setMaxPowerInVoltsAndMilliamps(5, cal.ledMaxMa);
  setzeFeuchteAusRoh(messeFeuchteEinmalBlockierend());
  verlaufUpdate();   // erster Verlaufspunkt direkt nach dem Start
}

void hwUpdate() {
  tasterUpdate();
  sensorUpdate();
  pumpeUpdate();
  automatikUpdate();
  verlaufUpdate();
  lichtUpdate();
}
