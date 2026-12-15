#include "api.h"
#include "config.h"
#include "hardware.h"

// ---------- minimale JSON-Hilfen (ohne externe Bibliothek) ----------
// Sucht "key" als Objektschlüssel und liefert einen Zeiger auf den Beginn des Wertes
// (nach dem Doppelpunkt, ohne Leerraum) oder nullptr. Für unsere flachen Anfragen genügt das.
static const char *jsonFindValue(const char *json, const char *key) {
  if (!json) return nullptr;
  String needle = String("\"") + key + "\"";
  const char *p = json;
  while ((p = strstr(p, needle.c_str())) != nullptr) {
    const char *q = p + needle.length();
    while (*q == ' ' || *q == '\t' || *q == '\r' || *q == '\n') q++;
    if (*q == ':') {
      q++;
      while (*q == ' ' || *q == '\t' || *q == '\r' || *q == '\n') q++;
      return q;
    }
    p = q;  // war ein Stringwert, weitersuchen
  }
  return nullptr;
}

// Liefert den Teilstring eines Objekts {...} ab p (mit passender Klammer), sonst leer.
static String jsonObjectAt(const char *p) {
  if (!p || *p != '{') return "";
  int tiefe = 0;
  for (const char *q = p; *q; q++) {
    if (*q == '{') tiefe++;
    else if (*q == '}' && --tiefe == 0) return String(p).substring(0, q - p + 1);
  }
  return "";
}

// Zahl (nur Dezimalschreibweise) ab p. Gibt false zurück, wenn dort keine Zahl steht.
static bool jsonNumberAt(const char *p, double *out) {
  if (!p || !(*p == '-' || (*p >= '0' && *p <= '9'))) return false;
  if (p[0] == '0' && (p[1] == 'x' || p[1] == 'X')) return false;   // kein Hex
  char *ende = nullptr;
  double v = strtod(p, &ende);
  if (ende == p || !isfinite(v)) return false;
  if (v > 1e6) v = 1e6;     // vor dem Runden begrenzen, damit kein int-Überlauf entsteht
  if (v < -1e6) v = -1e6;
  *out = v;
  return true;
}

static bool jsonBoolAt(const char *p, bool *out) {
  if (!p) return false;
  if (strncmp(p, "true", 4) == 0) { *out = true; return true; }
  if (strncmp(p, "false", 5) == 0) { *out = false; return true; }
  return false;
}

// Grobe Prüfung: Body ist ein JSON-Objekt {...}
static bool jsonLooksLikeObject(String body) {
  body.trim();
  return body.length() >= 2 && body[0] == '{' && body[body.length() - 1] == '}';
}

// Übernimmt {"value":n,"auto":b} in eine Einstellung; Teilmengen erlaubt, Schlüssel fehlt = keine Änderung.
// Rückgabe false bei falschen Typen (-> 400).
static bool parseSetting(const char *scope, const char *key, Setting &s) {
  const char *p = jsonFindValue(scope, key);
  if (!p) return true;
  if (*p != '{') return false;
  String obj = jsonObjectAt(p);
  if (obj.length() == 0) return false;
  double num;
  bool b;
  const char *v = jsonFindValue(obj.c_str(), "value");
  if (v) { if (!jsonNumberAt(v, &num)) return false; s.value = (int)lround(num); }
  const char *a = jsonFindValue(obj.c_str(), "auto");
  if (a) { if (!jsonBoolAt(a, &b)) return false; s.autoMode = b; }
  return true;
}

// ---------- Antworten ----------
static void sendJson(WebServer &server, int code, const String &body) {
  server.sendHeader("Cache-Control", "no-store");
  server.sendHeader("Access-Control-Allow-Origin", "*");   // Dev: Vite-Server auf anderem Port
  server.send(code, "application/json; charset=utf-8", body);
}

static void sendError(WebServer &server, int code, const char *msg) {
  sendJson(server, code, String("{\"ok\":false,\"error\":\"") + msg + "\"}");
}

static String settingJson(const Setting &s) {
  return String("{\"value\":") + s.value + ",\"auto\":" + (s.autoMode ? "true" : "false") + "}";
}

static String stateJson() {
  Settings st = hwGetSettings();
  char buf[96];
  String j;
  j.reserve(480);
  j += "{\"fw\":\"" FW_VERSION "\"";
  j += ",\"uptimeS\":" + String(millis() / 1000);
  j += ",\"moisturePct\":" + String(hwMoisturePct());
  j += ",\"rawMoisture\":" + String(hwMoistureRaw());
  snprintf(buf, sizeof buf, ",\"tankMl\":%.1f", hwTankMl());
  j += buf;
  snprintf(buf, sizeof buf, ",\"tankCapacityMl\":%.0f", TANK_ML);
  j += buf;
  j += ",\"tankPct\":" + String(hwTankPct());
  snprintf(buf, sizeof buf, ",\"tempC\":%.1f", hwChipTempC());
  j += buf;
  j += ",\"tempSource\":\"chip\"";
  j += ",\"health\":" + String(hwHealth());
  j += String(",\"pumpOn\":") + (hwPumpOn() ? "true" : "false");
  j += ",\"settings\":{\"rimlight\":" + settingJson(st.rimlight);
  j += ",\"moisture\":" + settingJson(st.moisture);
  j += ",\"temperature\":" + settingJson(st.temperature) + "}}";
  return j;
}

// Prüft die Methode. OPTIONS (CORS-Preflight) wird hier beantwortet. true = weiter im Handler.
static bool methodOk(WebServer &server, HTTPMethod erlaubt) {
  if (server.method() == HTTP_OPTIONS) { apiPreflight(server); return false; }
  if (server.method() != erlaubt) { sendError(server, 405, "Methode nicht erlaubt"); return false; }
  return true;
}

// ---------- Handler (Vertrag: docs/api.md) ----------
static void handleState(WebServer &server) {
  if (!methodOk(server, HTTP_GET)) return;
  sendJson(server, 200, stateJson());
}

static void handleSettings(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  String body = server.arg("plain");
  if (!jsonLooksLikeObject(body)) { sendError(server, 400, "Ungültiger oder fehlender JSON-Body"); return; }
  Settings s = hwGetSettings();   // Arbeitskopie: bei Fehler wird nichts übernommen
  if (!parseSetting(body.c_str(), "rimlight", s.rimlight) ||
      !parseSetting(body.c_str(), "moisture", s.moisture) ||
      !parseSetting(body.c_str(), "temperature", s.temperature)) {
    sendError(server, 400, "Falscher Typ: value muss eine Zahl, auto ein Boolean sein");
    return;
  }
  hwApplySettings(s);   // klemmt (rimlight/moisture 0-100, temperature 10-35) und speichert
  sendJson(server, 200, stateJson());
}

static void handleWater(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  String body = server.arg("plain");
  double sek;
  if (!jsonLooksLikeObject(body) || !jsonNumberAt(jsonFindValue(body.c_str(), "seconds"), &sek) || sek <= 0) {
    sendError(server, 400, "seconds muss eine Zahl größer 0 sein");
    return;
  }
  unsigned long n = (unsigned long)ceil(sek);
  if (n > 10) n = 10;   // zusätzlich hartes Limit in hwPumpStart()
  if (hwPumpStart(n, nullptr) == PUMP_TANK_EMPTY) { sendError(server, 409, "Tank ist leer"); return; }
  sendJson(server, 200, "{\"ok\":true,\"pumpOn\":true}");
}

static void handleWaterStop(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  hwPumpStop();
  sendJson(server, 200, "{\"ok\":true,\"pumpOn\":false}");
}

static void handleRefill(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  hwTankRefill();
  sendJson(server, 200, stateJson());
}

void apiRegister(WebServer &server) {
  // HTTP_ANY, damit falsche Methoden mit 405 (statt 404) beantwortet werden
  server.on("/api/state", HTTP_ANY, [&server]() { handleState(server); });
  server.on("/api/settings", HTTP_ANY, [&server]() { handleSettings(server); });
  server.on("/api/water", HTTP_ANY, [&server]() { handleWater(server); });
  server.on("/api/water/stop", HTTP_ANY, [&server]() { handleWaterStop(server); });
  server.on("/api/tank/refill", HTTP_ANY, [&server]() { handleRefill(server); });
}

// CORS-Preflight (nur für die Entwicklung mit getrenntem Vite-Server)
void apiPreflight(WebServer &server) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  server.send(204);
}
