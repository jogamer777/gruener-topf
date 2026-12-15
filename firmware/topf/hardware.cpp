#include "hardware.h"
#include "config.h"
#include <FastLED.h>
#include <Preferences.h>
#include <esp_timer.h>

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

// Taster
static bool tasterUnten = false, tasterLangErledigt = false;
static unsigned long tasterSeit = 0;

// ---------- Hilfen ----------
static int clampInt(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

static void speichereTank() { speicher.putFloat("tank", tankMl); }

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
  unsigned long gelaufen = millis() - pumpeStart;
  if (gelaufen > pumpeDauer) gelaufen = pumpeDauer;
  tankMl = max(0.0f, tankMl - gelaufen / 1000.0f * ML_PRO_SEK);
  speichereTank();
  letztesGiessen = millis();
  schonGegossen = true;
  anzeigeBis = millis() + 5000;   // danach 5 s Füllstand zeigen
}

static void pumpeUpdate() {
  if (!pumpeAn) return;
  if (pumpeFailsafe || millis() - pumpeStart >= pumpeDauer) pumpeBeenden();
}

PumpResult hwPumpStart(unsigned long seconds, unsigned long *effectiveMs) {
  if (pumpeAn) pumpeBeenden();   // Restzeit neu setzen: bisherigen Lauf abrechnen, dann neu starten
  if (tankMl <= 0) return PUMP_TANK_EMPTY;   // Trockenlauf vermeiden
  unsigned long ms = seconds * 1000UL;
  if (ms > MAX_PUMPZEIT_MS) ms = MAX_PUMPZEIT_MS;
  unsigned long tankMs = (unsigned long)(tankMl / ML_PRO_SEK * 1000);
  if (ms > tankMs) ms = tankMs;
  if (ms == 0) return PUMP_TANK_EMPTY;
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

  int hell = settings.rimlight.value * 255 / 100;
  if (pumpeAn && hell > LED_BRIGHTNESS_PUMPE) hell = LED_BRIGHTNESS_PUMPE;  // nie Pumpe + volle Helligkeit
  FastLED.setBrightness(hell);

  bool leer = tankMl < PORTION_ML;
  if (pumpeAn) {
    fadeToBlackBy(led, RING, 60);   // blaues Lauflicht, solange die Pumpe läuft
    led[(jetzt / 50) % RING] = CRGB(0, 120, 255);
    fill_solid(stab, STAEBE, CRGB(0, 40, 120));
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
      else hwPumpStart((unsigned long)ceil(PORTION_ML / ML_PRO_SEK), nullptr);
    }
  }
}

// ---------- Automatik ----------
static void automatikUpdate() {
  if (!settings.moisture.autoMode || pumpeAn) return;
  bool pauseVorbei = !schonGegossen || millis() - letztesGiessen > PAUSE_MS;
  if (feuchte < settings.moisture.value && pauseVorbei && millis() > 10000 && tankMl >= PORTION_ML) {
    hwPumpStart((unsigned long)ceil(PORTION_ML / ML_PRO_SEK), nullptr);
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
  tankMl = speicher.getFloat("tank", TANK_ML);
  settings.rimlight    = { speicher.getUChar("rl", DEFAULT_RIMLIGHT),    speicher.getBool("rla", true) };
  settings.moisture    = { speicher.getUChar("mo", DEFAULT_MOISTURE),    speicher.getBool("moa", true) };
  settings.temperature = { speicher.getUChar("te", DEFAULT_TEMPERATURE), speicher.getBool("tea", true) };
  hwApplySettings(settings);   // geklemmt übernehmen

  setzeFeuchteAusRoh(messeFeuchteEinmalBlockierend());
}

void hwUpdate() {
  tasterUpdate();
  sensorUpdate();
  pumpeUpdate();
  automatikUpdate();
  lichtUpdate();
}
