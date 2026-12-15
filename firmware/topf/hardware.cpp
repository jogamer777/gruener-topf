#include "hardware.h"
#include "config.h"
#include "logic.h"
#include <FastLED.h>
#include <Preferences.h>
#include <esp_timer.h>
#include <sys/time.h>
#include <time.h>

// ---------- Zustand ----------
static CRGB led[RING];
static CRGB stab[STAEBE];   // alle Stäbe hängen parallel an D8 und zeigen stab[0]
static Preferences speicher;

static Settings settings;
static float tankMl;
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

static void setzeFeuchteAusRoh(int roh) {
  feuchteRoh = roh;
  feuchte = constrain(map(roh, SENSOR_TROCKEN, SENSOR_NASS, 0, 100), 0, 100);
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
  float ml = gelaufen / 1000.0f * ML_PER_SECOND;
  tankMl = max(0.0f, tankMl - ml);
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

unsigned long hwPortionMs() { return logic::portionMs(PORTION_ML, ML_PER_SECOND, MAX_PUMPZEIT_MS); }

unsigned long hwWaterLockS() {
  budgetAktualisieren();
  unsigned long pause = pauseAktiv ? logic::msUntil(millis(), pauseBis) : 0;
  return logic::waterLockSeconds(pause, budgetMl, PORTION_ML, WATER_BUDGET_ML, WATER_BUDGET_WINDOW_MS);
}

PumpResult hwPumpStart(unsigned long ms, WaterSource quelle, unsigned long *effectiveMs) {
  if (pumpeAn) return PUMP_RUNNING;          // nie verlängern: sonst ließe sich die Pumpe mit vielen Aufrufen dauerlaufen
  if (tankMl <= 0) return PUMP_TANK_EMPTY;   // Trockenlauf vermeiden
  if (ms > MAX_PUMPZEIT_MS) ms = MAX_PUMPZEIT_MS;
  unsigned long tankMs = (unsigned long)(tankMl / ML_PER_SECOND * 1000);
  if (ms > tankMs) ms = tankMs;
  if (ms == 0) return PUMP_TANK_EMPTY;
  if (pauseAktiv && logic::msUntil(millis(), pauseBis) > 0) return PUMP_LOCKED;
  float ml = ms / 1000.0f * ML_PER_SECOND;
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

bool hwTimeSet() { return zeitGesetzt; }
int hwLocalMinutes() { return zeitGesetzt ? logic::localMinutesOf((int64_t)time(nullptr), utcOffsetMin) : -1; }

LightPlan hwGetLight() { return lichtPlan; }

void hwSetLight(const LightPlan &p) {
  LightPlan neu = { p.enabled, logic::clampInt(p.fromMin, 0, 1439), logic::clampInt(p.toMin, 0, 1439) };
  bool geaendert = neu.enabled != lichtPlan.enabled || neu.fromMin != lichtPlan.fromMin || neu.toMin != lichtPlan.toMin;
  lichtPlan = neu;
  if (geaendert) speichereLicht();
}

bool hwLightOn() {
  return logic::lightPhaseOn(lichtPlan.enabled, zeitGesetzt, hwLocalMinutes(), lichtPlan.fromMin, lichtPlan.toMin);
}

// ---------- Kurzzeitverlauf ----------
static void verlaufUpdate() {
  unsigned long jetzt = millis();
  if (verlaufHatPunkt && jetzt - letzterVerlaufspunkt < HISTORY_INTERVAL_MS) return;
  feuchteVerlauf.push((uint8_t)constrain(feuchte, 0, 100));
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

float hwTankMl() { return tankMl; }
int hwTankPct() { return clampInt((int)lroundf(tankMl * 100.0f / TANK_ML), 0, 100); }
int hwMoisturePct() { return feuchte; }
int hwMoistureRaw() { return feuchteRoh; }
float hwChipTempC() { return temperatureRead(); }

int hwHealth() {
  int ziel = max(1, settings.moisture.value);
  int feuchteScore = min(100, feuchte * 100 / ziel);   // Sollwert erreicht = 100
  return clampInt((int)lroundf(0.7f * feuchteScore + 0.3f * hwTankPct()), 0, 100);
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

// ---------- LEDs ----------
static void zeigeFuellstand() {
  int n = ceil(RING * tankMl / TANK_ML);
  for (int i = 0; i < RING; i++) led[i] = i < n ? CRGB(0, 60, 255) : CRGB(8, 8, 8);
}

static void lichtUpdate() {
  unsigned long jetzt = millis();
  if (jetzt - letztesLicht < 20) return;   // ca. 50 Bilder/s
  letztesLicht = jetzt;

  // Ring = Tank-/Statusanzeige mit fester Helligkeit; rimlight.value regelt nur die Leuchtstäbe (Farbe vorskaliert).
  // Leuchtstäbe: rimlight.auto = Lichtplan, sonst dauerhaft an (value 0 = aus).
  int ringHell = RING_BRIGHTNESS;
  if (pumpeAn && ringHell > LED_BRIGHTNESS_PUMPE) ringHell = LED_BRIGHTNESS_PUMPE;  // nie Pumpe + volle Helligkeit
  FastLED.setBrightness(ringHell);
  bool staebeAn = !settings.rimlight.autoMode || hwLightOn();
  uint8_t staebeHell = staebeAn ? (uint8_t)(settings.rimlight.value * 255 / 100) : 0;

  bool leer = tankMl < PORTION_ML;
  if (pumpeAn) {
    fadeToBlackBy(led, RING, 60);   // blaues Lauflicht, solange die Pumpe läuft
    led[(jetzt / 50) % RING] = CRGB(0, 120, 255);
    fill_solid(stab, STAEBE, CRGB(0, 40, 120));
    nscale8(stab, STAEBE, staebeHell);
  } else {
    if (jetzt < anzeigeBis) {
      zeigeFuellstand();
    } else {
      CRGB f = leer ? CRGB(255, 0, 0)                              // Tank leer
             : feuchte < settings.moisture.value ? CRGB(255, 110, 0)  // Erde trocken
             : CRGB(0, 180, 40);                                   // alles gut
      f.nscale8(beatsin8(leer ? 40 : 10, 60, 200));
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
static void automatikUpdate() {
  if (!settings.moisture.autoMode || pumpeAn) return;
  bool pauseVorbei = !schonGegossen || millis() - letztesGiessen > PAUSE_MS;
  if (feuchte < settings.moisture.value && pauseVorbei && millis() > 10000 && tankMl >= PORTION_ML) {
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
  FastLED.setMaxPowerInVoltsAndMilliamps(5, 500);

  speicher.begin("topf", false);
  tankMl = constrain(speicher.getFloat("tank", TANK_ML), 0.0f, TANK_ML);
  settings.rimlight    = { speicher.getUChar("rl", DEFAULT_RIMLIGHT),    speicher.getBool("rla", true) };
  settings.moisture    = { speicher.getUChar("mo", DEFAULT_MOISTURE),    speicher.getBool("moa", true) };
  settings.temperature = { speicher.getUChar("te", DEFAULT_TEMPERATURE), speicher.getBool("tea", true) };
  hwApplySettings(settings);   // geklemmt übernehmen
  lichtPlan.enabled = speicher.getBool("lie", true);
  lichtPlan.fromMin = logic::clampInt(speicher.getUShort("lif", DEFAULT_LIGHT_FROM_MIN), 0, 1439);
  lichtPlan.toMin = logic::clampInt(speicher.getUShort("lit", DEFAULT_LIGHT_TO_MIN), 0, 1439);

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
