// Nano-Licht: Ein Arduino Nano lässt WS2812B-LEDs dauerhaft im gleichen warmweißen Licht leuchten
// wie die Leuchtstäbe des Haupttopfs (firmware/topf/hardware.cpp: CRGB(200, 120, 50), volle Helligkeit).
// Kein WLAN, keine App: Strom an = Licht an.
//
// Anschluss (WS2812B, 5 V):
//   LED DIN  -> Nano D6 (am besten über einen 330-Ω-Widerstand)
//   LED 5V   -> Nano 5V
//   LED GND  -> Nano GND (gemeinsame Masse ist Pflicht)
//
// Bibliothek: FastLED (Bibliotheksverwalter). Board: „Arduino Nano“
// (bei Klonen ggf. Prozessor „ATmega328P (Old Bootloader)“).
#include <FastLED.h>

const int PIN_LED  = 6;     // Datenleitung (D6)
const int NUM_LEDS = 4;     // Anzahl der LEDs: an die eigene Kette/Stäbe anpassen
// Stromlimit: Über USB liefert der Nano höchstens etwa 500 mA. Bei eigenem 5-V-Netzteil darf der Wert höher sein.
const int MAX_MA   = 450;

// Gleiche Farbe wie die Leuchtstäbe des Haupttopfs („warmes Licht“)
const CRGB WARMWEISS(200, 120, 50);

CRGB leds[NUM_LEDS];

void setup() {
  delay(200);   // Versorgung stabil werden lassen
  FastLED.addLeds<WS2812B, PIN_LED, GRB>(leds, NUM_LEDS);   // wie im Topf: WS2812B, Farbreihenfolge GRB
  FastLED.setMaxPowerInVoltsAndMilliamps(5, MAX_MA);         // dimmt automatisch, falls zu viele LEDs zu viel ziehen
  FastLED.setBrightness(255);                                // maximale Helligkeit
  fill_solid(leds, NUM_LEDS, WARMWEISS);
  FastLED.show();
}

void loop() {
  // Regelmäßig neu senden, damit eine kurze Störung auf der Datenleitung nicht dauerhaft bleibt
  FastLED.show();
  delay(1000);
}
