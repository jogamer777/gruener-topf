// Grüner Topf – zentrale Konstanten (Pins, Kalibrierung, WLAN)
// Werte stammen 1:1 aus firmware/legacy/Topf_Lite.ino, sofern nicht anders vermerkt.
#pragma once
#include <Arduino.h>

#define FW_VERSION "0.3.0"

// ---------- Lokale Einstellungen (gitignored, Repo ist öffentlich!) ----------
// config.local.h überschreibt Werte dieser Datei (ADMIN_PIN, optional AP_PASSWORD). Vorlage: config.local.h.example.
// Fehlt sie, gilt die Standard-PIN 0000 und die Firmware warnt beim Start auf der seriellen Schnittstelle.
#if __has_include("config.local.h")
#include "config.local.h"
#endif
#include "admin_auth.h"
#ifndef ADMIN_PIN
#define ADMIN_PIN "0000"
#endif
static_assert(adminauth::pinFormatOk(ADMIN_PIN), "ADMIN_PIN muss aus 4 bis 8 Ziffern bestehen (config.local.h)");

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
// Förderleistung der Pumpe in ml pro Sekunde (Wert aus dem Legacy-Sketch). KALIBRIEREN: Taster kurz = 6 s pumpen
// (bei 10 ml/s = 60 ml), ausgegebene Menge in einen Messbecher auffangen, ml / 6 = neuer Wert. Davon hängen ab:
// Laufzeit einer Portion (/api/water ohne Body, Taster, Automatik), der berechnete Tank und die ml-Angaben der API.
#define ML_PER_SECOND 10.0f
constexpr float TANK_ML        = 400;    // nutzbare Menge im Tankeinsatz (Tank wird nur berechnet); API: tankCapacityMl
constexpr float PORTION_ML     = 60;     // Menge pro Gießvorgang (App, Taster, Automatik); API: portionMl
const int   PUMPE_PWM      = 150;    // 0–255; Pumpe ist für 3 V gebaut
const unsigned long PAUSE_MS = 20UL * 60 * 1000;  // Sperrzeit zwischen automatischen Güssen (Vorführung: 2UL * 60 * 1000)

// Neu gegenüber Legacy: hartes Zeitlimit pro Pumpenlauf (Legacy: 15 s)
constexpr unsigned long MAX_PUMPZEIT_MS = 10000;
// LED-Helligkeit (0–255) während die Pumpe läuft (≈ 40 %), gilt für Ring und Leuchtstäbe
const int LED_BRIGHTNESS_PUMPE = 102;
// Admin-LED-Test (POST /api/admin/led-test): Farbdurchlauf in 5 Schritten à 1 s, höchstens 5 s, Helligkeit wie bei laufender Pumpe.
// Das FastLED-Stromlimit (Kalibrierung ledMaxMa, höchstens 500 mA) gilt zusätzlich.
constexpr unsigned long LED_TEST_MS = 5000;
const int LED_BRIGHTNESS_TEST = 102;
static_assert(LED_TEST_MS <= 5000, "LED-Test darf höchstens 5 s dauern");
// Der LED-Ring ist Tank-/Statusanzeige mit fester Helligkeit (0–255); rimlight.value regelt nur die Leuchtstäbe
const int RING_BRIGHTNESS = 255;

// Pumpe darf eine Portion nicht länger als das harte Zeitlimit brauchen (sonst ML_PER_SECOND/PORTION_ML prüfen)
static_assert(PORTION_ML / ML_PER_SECOND * 1000.0f <= (float)MAX_PUMPZEIT_MS, "Portion braucht länger als MAX_PUMPZEIT_MS");

// Schutz der offenen API (jeder im Hotspot kann gießen), gilt für App und Taster, nicht für die Automatik
const unsigned long WATER_MIN_PAUSE_MS = 5000;               // Mindestpause nach jedem Pumpenende
const float         WATER_BUDGET_ML = 240;                   // höchstens so viel ml ...
const unsigned long WATER_BUDGET_WINDOW_MS = 10UL * 60 * 1000;   // ... je 10 min (füllt sich gleichmäßig auf)
const unsigned int  MAX_BODY_BYTES = 512;                    // größere POST-Bodys -> 413

// Kurzzeitverlauf im RAM (GET /api/history)
const unsigned long HISTORY_INTERVAL_MS = 5UL * 60 * 1000;   // ein Messpunkt alle 5 min
#define HISTORY_SIZE 48                                      // 48 Punkte = 4 h
#define WATERINGS_SIZE 8                                     // letzte Gießvorgänge

const int RING = 15;      // LEDs im Ring
const int STAEBE = 4;     // LEDs in den Stäben

// ---------- Standardwerte der Einstellungen ----------
const int DEFAULT_RIMLIGHT    = 100;  // Legacy: volle Helligkeit
const int DEFAULT_MOISTURE    = GIESSEN_UNTER;
const int DEFAULT_TEMPERATURE = 22;   // Sollwert, reine Anzeige (Lite hat keine Heizung)

// Lichtplan der Leuchtstäbe (Minuten seit Mitternacht lokal), Standard 08:00–20:00, wirkt erst nach POST /api/time
const int DEFAULT_LIGHT_FROM_MIN = 8 * 60;
const int DEFAULT_LIGHT_TO_MIN   = 20 * 60;
