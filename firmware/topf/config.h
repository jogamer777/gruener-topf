// Grüner Topf – zentrale Konstanten (Pins, Kalibrierung, WLAN)
// Werte stammen 1:1 aus firmware/legacy/Topf_Lite.ino, sofern nicht anders vermerkt.
#pragma once
#include <Arduino.h>

#define FW_VERSION "0.1.0"

// ---------- WLAN (Hotspot) ----------
#define AP_SSID "Gruener-Topf"
// Leer = offenes WLAN (Vorführung). Falls gesetzt, mindestens 8 Zeichen (WPA2-Vorgabe).
#ifndef AP_PASSWORD
#define AP_PASSWORD ""
#endif
#define AP_MAX_CLIENTS 4
#define AP_CHANNEL 1

// ---------- Pins (XIAO ESP32-S3) ----------
const int PIN_FEUCHTE = D3;   // Bodenfeuchtesensor (analog, ADC1)
const int PIN_PUMPE   = D4;   // Pumpe (PWM)
const int PIN_RING    = D5;   // LED-Ring, 15 LEDs, WS2812B (GRB)
const int PIN_STAEBE  = D8;   // Leuchtstäbe, 4 LEDs, WS2812B (GRB), parallel geschaltet
const int PIN_TASTER  = D9;   // Taster gegen GND (INPUT_PULLUP)

// ---------- Kalibrierung / Verhalten (Legacy) ----------
const int   SENSOR_TROCKEN = 2800;   // Rohwert in trockener Luft
const int   SENSOR_NASS    = 1300;   // Rohwert im Wasserglas
const int   GIESSEN_UNTER  = 35;     // Standard-Schwelle in % Bodenfeuchte (Einstellung „moisture“)
const float ML_PRO_SEK     = 10.0;   // Förderleistung der Pumpe
const float TANK_ML        = 400;    // nutzbare Menge im Tankeinsatz (Tank wird nur berechnet)
const float PORTION_ML     = 60;     // Menge pro automatischem/Tasten-Gießen
const int   PUMPE_PWM      = 150;    // 0–255; Pumpe ist für 3 V gebaut
const unsigned long PAUSE_MS = 20UL * 60 * 1000;  // Sperrzeit zwischen automatischen Güssen (Vorführung: 2UL * 60 * 1000)

// Neu gegenüber Legacy: hartes Zeitlimit pro Pumpenlauf (Legacy: 15 s)
const unsigned long MAX_PUMPZEIT_MS = 10000;
// LED-Helligkeit (0–255) während die Pumpe läuft (≈ 40 %)
const int LED_BRIGHTNESS_PUMPE = 102;

const int RING = 15;      // LEDs im Ring
const int STAEBE = 4;     // LEDs in den Stäben

// ---------- Standardwerte der Einstellungen ----------
const int DEFAULT_RIMLIGHT    = 100;  // Legacy: volle Helligkeit
const int DEFAULT_MOISTURE    = GIESSEN_UNTER;
const int DEFAULT_TEMPERATURE = 22;   // Sollwert, reine Anzeige (Lite hat keine Heizung)
