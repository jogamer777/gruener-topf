// Smart-Pflanztopf, einfacher Prototyp (Seeed XIAO ESP32-S3)
// Echt:   Bodenfeuchte messen, giessen, LED-Ring und Leuchtstaebe
// Gefakt: Fuellstand. Er wird nicht gemessen, sondern aus der Pumpzeit berechnet.
// Taster kurz: Vorfuehr-Giessen   Taster 2 s halten: "Tank ist wieder voll"
#include <FastLED.h>
#include <Preferences.h>

const int PIN_FEUCHTE = D3, PIN_PUMPE = D4, PIN_RING = D5, PIN_STAEBE = D8, PIN_TASTER = D9;

// ---------- Hier anpassen ----------
const int   SENSOR_TROCKEN = 2800;    // Messwert in trockener Luft (Serieller Monitor)
const int   SENSOR_NASS    = 1300;    // Messwert im Wasserglas
const int   GIESSEN_UNTER  = 35;      // Prozent Feuchte
const float ML_PRO_SEK     = 10.0;    // auslitern: Taster kurz = 6 s pumpen, ml messen, durch 6 teilen
const float TANK_ML        = 400;     // nutzbare Menge im Tankeinsatz
const float PORTION_ML     = 60;
const int   PUMPE_PWM      = 150;     // 0-255; die Pumpe ist fuer 3 V gebaut, darum nicht 255
const unsigned long PAUSE_MS = 20UL * 60 * 1000;   // fuer Vorfuehrungen 2UL * 60 * 1000, nicht kuerzer
// -----------------------------------

const int RING = 15;                  // LEDs im Streifen
const unsigned long MAX_PUMPZEIT_MS = 15000;
CRGB led[RING];
CRGB stab[4];                         // alle 4 Staebe haengen parallel an D8 und zeigen stab[0]
Preferences speicher;
float tankMl;
int feuchte = 100;
unsigned long letzteMessung = 0, letztesGiessen = 0, anzeigeBis = 0;
bool schonGegossen = false;

int messeFeuchte() {
  long summe = 0;
  for (int i = 0; i < 20; i++) { summe += analogRead(PIN_FEUCHTE); delay(5); }
  int roh = summe / 20;
  int p = constrain(map(roh, SENSOR_TROCKEN, SENSOR_NASS, 0, 100), 0, 100);
  Serial.printf("Rohwert %d  Feuchte %d %%  Tank (berechnet) %.0f ml\n", roh, p, tankMl);
  return p;
}

void setzeStaebe(CRGB f) { fill_solid(stab, 4, f); }

void zeigeFuellstand() {
  int n = ceil(RING * tankMl / TANK_ML);
  for (int i = 0; i < RING; i++) led[i] = i < n ? CRGB(0, 60, 255) : CRGB(8, 8, 8);
}

void speichereTank() { speicher.putFloat("tank", tankMl); }

void giessen() {
  if (tankMl < PORTION_ML) return;    // Trockenlauf vermeiden
  unsigned long dauer = min((unsigned long)(PORTION_ML / ML_PRO_SEK * 1000), MAX_PUMPZEIT_MS);
  unsigned long start = millis();
  analogWrite(PIN_PUMPE, PUMPE_PWM);
  while (millis() - start < dauer) {  // blaues Lauflicht, solange die Pumpe laeuft
    fadeToBlackBy(led, RING, 60);
    led[(millis() / 50) % RING] = CRGB(0, 120, 255);
    setzeStaebe(CRGB(0, 40, 120));
    FastLED.show();
    delay(20);
  }
  analogWrite(PIN_PUMPE, 0);
  tankMl = max(0.0f, tankMl - dauer / 1000.0f * ML_PRO_SEK);
  speichereTank();
  letztesGiessen = millis();
  schonGegossen = true;
  anzeigeBis = millis() + 5000;       // danach 5 s Fuellstand zeigen
}

void taster() {
  if (digitalRead(PIN_TASTER) == HIGH) return;
  unsigned long start = millis();
  while (digitalRead(PIN_TASTER) == LOW && millis() - start < 2000) delay(10);
  unsigned long gedrueckt = millis() - start;
  if (gedrueckt >= 2000) {
    tankMl = TANK_ML; speichereTank(); anzeigeBis = millis() + 5000;
    zeigeFuellstand(); FastLED.show();
    while (digitalRead(PIN_TASTER) == LOW) delay(10);
  } else if (gedrueckt > 40) {
    if (tankMl < PORTION_ML) anzeigeBis = millis() + 5000; else giessen();
  }
}

void licht() {
  if (millis() < anzeigeBis) { zeigeFuellstand(); }
  else {
    CRGB f = tankMl < PORTION_ML ? CRGB(255, 0, 0)          // Tank leer
           : feuchte < GIESSEN_UNTER ? CRGB(255, 110, 0)    // Erde trocken
           : CRGB(0, 180, 40);                              // alles gut
    f.nscale8(beatsin8(tankMl < PORTION_ML ? 40 : 10, 60, 200));
    fill_solid(led, RING, f);
  }
  setzeStaebe(CRGB(200, 120, 50));    // warmes Licht
  FastLED.show();
}

void setup() {
  pinMode(PIN_PUMPE, OUTPUT); digitalWrite(PIN_PUMPE, LOW);
  pinMode(PIN_TASTER, INPUT_PULLUP);
  Serial.begin(115200);
  analogReadResolution(12);
  FastLED.addLeds<WS2812B, PIN_RING, GRB>(led, RING);
  FastLED.addLeds<WS2812B, PIN_STAEBE, GRB>(stab, 4);   // runde WS2812B-Module (GRB). Mit PL9823: RGB
  FastLED.setMaxPowerInVoltsAndMilliamps(5, 500);
  speicher.begin("topf", false);
  tankMl = speicher.getFloat("tank", TANK_ML);
  feuchte = messeFeuchte();
}

void loop() {
  taster();
  if (millis() - letzteMessung > 5000) { letzteMessung = millis(); feuchte = messeFeuchte(); }
  bool pauseVorbei = !schonGegossen || millis() - letztesGiessen > PAUSE_MS;
  if (feuchte < GIESSEN_UNTER && pauseVorbei && millis() > 10000) giessen();
  licht();
  delay(20);
}
