#include "api.h"
#include "config.h"
#include "hardware.h"
#include "logic.h"
#include "admin_auth.h"
#include "sim.h"
#include <esp_random.h>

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
static bool jsonNumberAt(const char *p, double *out, double maxAbs = 1e6) {
  if (!p || !(*p == '-' || (*p >= '0' && *p <= '9'))) return false;
  if (p[0] == '0' && (p[1] == 'x' || p[1] == 'X')) return false;   // kein Hex
  char *ende = nullptr;
  double v = strtod(p, &ende);
  if (ende == p || !isfinite(v)) return false;
  if (v > maxAbs) v = maxAbs;     // vor dem Runden begrenzen, damit kein int-Überlauf entsteht
  if (v < -maxAbs) v = -maxAbs;
  *out = v;
  return true;
}

static bool jsonBoolAt(const char *p, bool *out) {
  if (!p) return false;
  if (strncmp(p, "true", 4) == 0) { *out = true; return true; }
  if (strncmp(p, "false", 5) == 0) { *out = false; return true; }
  return false;
}

static bool jsonNullAt(const char *p) { return p && strncmp(p, "null", 4) == 0; }

// Textwert "..." ab p (ohne Escape-Auswertung). Kopiert höchstens cap-1 Zeichen nach out, `*len` ist die volle Länge
// bis zum schließenden Anführungszeichen. false, wenn dort kein Text steht oder er nicht abgeschlossen ist.
static bool jsonStringAt(const char *p, char *out, size_t cap, size_t *len) {
  if (!p || *p != '"') return false;
  p++;
  size_t n = 0;
  while (p[n] != '\0' && p[n] != '"') {
    if (n + 1 < cap) out[n] = p[n];
    n++;
  }
  if (p[n] != '"') return false;
  size_t kopiert = n + 1 < cap ? n : cap - 1;
  out[kopiert] = '\0';
  *len = n;
  return true;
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

// ["moisturePct","tankMl",…] der simulierten Faktoren
static String simFieldsJson() {
  const char *namen[8];   // v1.3: sieben mögliche Felder
  int n = hwSim().fieldNames(namen, 8);
  String j = "[";
  for (int i = 0; i < n; i++) { if (i) j += ","; j += String("\"") + namen[i] + "\""; }
  return j + "]";
}

static String stateJson() {
  Settings st = hwGetSettings();
  LightPlan lp = hwGetLight();
  char buf[96];
  String j;
  j.reserve(900);
  j += "{\"fw\":\"" FW_VERSION "\"";
  j += ",\"uptimeS\":" + String(millis() / 1000);
  j += ",\"moisturePct\":" + String(hwMoisturePct());
  j += ",\"rawMoisture\":" + String(hwMoistureRaw());
  snprintf(buf, sizeof buf, ",\"tankMl\":%.1f", hwTankMl());
  j += buf;
  snprintf(buf, sizeof buf, ",\"tankCapacityMl\":%.0f", TANK_ML);
  j += buf;
  snprintf(buf, sizeof buf, ",\"portionMl\":%.0f", PORTION_ML);
  j += buf;
  j += ",\"tankPct\":" + String(hwTankPct());
  snprintf(buf, sizeof buf, ",\"tempC\":%.1f", hwChipTempC());
  j += buf;
  j += ",\"tempSource\":\"chip\"";
  j += ",\"health\":" + String(hwHealth());
  j += String(",\"pumpOn\":") + (hwPumpOn() ? "true" : "false");
  j += String(",\"pumpEnabled\":") + (hwPumpEnabled() ? "true" : "false");   // v1.3
  j += ",\"pumpRemainingS\":" + String(hwPumpRemainingS());
  j += ",\"waterLockS\":" + String(hwWaterLockS());
  int agoMin, ml;
  if (hwLastWatering(&agoMin, &ml)) {
    j += ",\"lastWateredAgoMin\":" + String(agoMin) + ",\"lastWateredMl\":" + String(ml);
  } else {
    j += ",\"lastWateredAgoMin\":null,\"lastWateredMl\":null";
  }
  int lokal = hwLocalMinutes();
  j += String(",\"timeSet\":") + (hwTimeSet() ? "true" : "false");
  j += ",\"localMinutes\":" + (lokal >= 0 ? String(lokal) : String("null"));
  j += String(",\"light\":{\"enabled\":") + (lp.enabled ? "true" : "false");
  j += ",\"fromMin\":" + String(lp.fromMin) + ",\"toMin\":" + String(lp.toMin);
  j += String(",\"on\":") + (hwLightOn() ? "true" : "false") + "}";
  j += ",\"settings\":{\"rimlight\":" + settingJson(st.rimlight);
  j += ",\"moisture\":" + settingJson(st.moisture);
  j += ",\"temperature\":" + settingJson(st.temperature) + "}";
  // v1.2: Sensor gültig, Simulation, Mitteilung
  j += String(",\"moistureValid\":") + (hwMoistureValid() ? "true" : "false");
  j += ",\"sim\":{\"active\":" + String(hwSim().active() ? "true" : "false") + ",\"fields\":" + simFieldsJson() +
       ",\"hint\":" + (hwGetCalibration().demoHint ? "true" : "false") + "}";   // v1.3: Admin-Schalter, gilt für alle Handys
  uint32_t seq;
  sim::Preset kind;
  if (hwNotice(&seq, &kind)) j += ",\"notice\":{\"seq\":" + String(seq) + ",\"kind\":\"" + sim::presetName(kind) + "\"}";
  else j += ",\"notice\":null";
  j += "}";
  return j;
}

// Prüft die Methode. OPTIONS (CORS-Preflight) wird hier beantwortet. true = weiter im Handler.
static bool methodOk(WebServer &server, HTTPMethod erlaubt) {
  if (server.method() == HTTP_OPTIONS) { apiPreflight(server); return false; }
  if (server.method() != erlaubt) { sendError(server, 405, "Methode nicht erlaubt"); return false; }
  return true;
}

// Liest den Body. Größer als MAX_BODY_BYTES -> 413 (false). Der WebServer hat den Body zu diesem Zeitpunkt
// schon eingelesen (begrenzt durch RAM und 5 s Wartezeit); das Limit schützt die Auswertung und das Protokoll.
static bool readBody(WebServer &server, String &body) {
  body = server.arg("plain");
  if (body.length() > MAX_BODY_BYTES) { sendError(server, 413, "Body zu groß (höchstens 512 Bytes)"); return false; }
  return true;
}

// ---------- Handler (Vertrag: docs/api.md) ----------
static void handleState(WebServer &server) {
  if (!methodOk(server, HTTP_GET)) return;
  sendJson(server, 200, stateJson());
}

static void handleSettings(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  String body;
  if (!readBody(server, body)) return;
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

static void handleTime(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  String body;
  if (!readBody(server, body)) return;
  double epochMs, offset;
  if (!jsonLooksLikeObject(body) || !jsonNumberAt(jsonFindValue(body.c_str(), "epochMs"), &epochMs, 1e15) ||
      !jsonNumberAt(jsonFindValue(body.c_str(), "utcOffsetMin"), &offset)) {
    sendError(server, 400, "epochMs und utcOffsetMin müssen Zahlen sein");
    return;
  }
  if (!logic::epochMsValid(epochMs)) { sendError(server, 400, "epochMs liegt außerhalb 2020–2100"); return; }
  if (!hwSetTime(epochMs, logic::clampUtcOffset(offset))) { sendError(server, 500, "Uhrzeit konnte nicht gesetzt werden"); return; }
  sendJson(server, 200, stateJson());
}

static void handleLight(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  String body;
  if (!readBody(server, body)) return;
  if (!jsonLooksLikeObject(body)) { sendError(server, 400, "Ungültiger oder fehlender JSON-Body"); return; }
  LightPlan lp = hwGetLight();   // Arbeitskopie: bei Fehler wird nichts übernommen
  double num;
  bool b;
  const char *p = jsonFindValue(body.c_str(), "enabled");
  if (p) { if (!jsonBoolAt(p, &b)) { sendError(server, 400, "enabled muss true oder false sein"); return; } lp.enabled = b; }
  p = jsonFindValue(body.c_str(), "fromMin");
  if (p) { if (!jsonNumberAt(p, &num, 1e9)) { sendError(server, 400, "fromMin muss eine Zahl sein"); return; } lp.fromMin = logic::clampMinute(num); }
  p = jsonFindValue(body.c_str(), "toMin");
  if (p) { if (!jsonNumberAt(p, &num, 1e9)) { sendError(server, 400, "toMin muss eine Zahl sein"); return; } lp.toMin = logic::clampMinute(num); }
  hwSetLight(lp);
  sendJson(server, 200, stateJson());
}

static void handleHistory(WebServer &server) {
  if (!methodOk(server, HTTP_GET)) return;
  String j;
  j.reserve(400);
  j += "{\"intervalS\":" + String(HISTORY_INTERVAL_MS / 1000);
  long ago = hwHistorySampleAgoS();
  j += ",\"sampleAgoS\":" + (ago >= 0 ? String(ago) : String("null"));
  j += ",\"moisture\":[";
  for (int i = 0; i < hwHistoryCount(); i++) { if (i) j += ","; j += String(hwHistoryMoisture(i)); }
  j += "],\"waterings\":[";
  static const char *quellen[] = { "app", "button", "auto" };
  for (int i = 0; i < hwWateringCount(); i++) {
    WateringEntry e = hwWatering(i);
    if (i) j += ",";
    j += "{\"agoMin\":" + String((millis() - e.endMs) / 60000UL) + ",\"ml\":" + String(e.ml) +
         ",\"source\":\"" + quellen[e.source > 2 ? 0 : e.source] + "\"}";
  }
  j += "]}";
  sendJson(server, 200, j);
}

static void handleWater(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  String body;
  if (!readBody(server, body)) return;
  // v1.1: Body optional, ohne seconds eine Portion (PORTION_ML / ML_PER_SECOND). seconds (v1) bleibt gültig, max. 10 s.
  unsigned long ms = hwPortionMs();
  body.trim();
  if (body.length() > 0) {
    if (!jsonLooksLikeObject(body)) { sendError(server, 400, "Ungültiger JSON-Body"); return; }
    const char *p = jsonFindValue(body.c_str(), "seconds");
    if (p) {
      double sek;
      if (!jsonNumberAt(p, &sek) || sek <= 0) { sendError(server, 400, "seconds muss eine Zahl größer 0 sein"); return; }
      if (sek > 10) sek = 10;   // zusätzlich hartes Limit in hwPumpStart()
      ms = (unsigned long)ceil(sek) * 1000UL;
    }
  }
  unsigned long effektiv = 0;
  switch (hwPumpStart(ms, SRC_APP, &effektiv)) {
    case PUMP_OK: {
      char buf[96];
      snprintf(buf, sizeof buf, "{\"ok\":true,\"pumpOn\":true,\"seconds\":%.1f,\"ml\":%.0f}",
               effektiv / 1000.0f, effektiv / 1000.0f * hwMlPerSecond());
      sendJson(server, 200, buf);
      break;
    }
    case PUMP_RUNNING:   // läuft schon: nicht verlängern, idempotent beantworten
      sendJson(server, 200, "{\"ok\":true,\"pumpOn\":true}");
      break;
    case PUMP_LOCKED: {
      unsigned long warten = hwWaterLockS();
      if (warten == 0) warten = 1;
      server.sendHeader("Retry-After", String(warten));
      sendJson(server, 429, String("{\"ok\":false,\"error\":\"Bitte kurz warten\",\"retryAfterS\":") + warten + "}");
      break;
    }
    case PUMP_DISABLED:   // v1.3
      sendError(server, 403, "Pumpe ist ausgeschaltet (Admin-Modus)");
      break;
    default:
      sendError(server, 409, "Tank ist leer");
  }
}

// ---------- Admin-Modus (v1.2, Vertrag: docs/api.md) ----------
// PIN und Token werden NIE ausgegeben oder protokolliert (weder seriell noch in Antworten, außer dem neuen Token im Login).
static void fillRandom(uint8_t *buf, size_t n) {
  for (size_t i = 0; i < n; i += 4) {
    uint32_t r = esp_random();   // echter Zufall, solange das WLAN-Funkmodul läuft (Hotspot ist an)
    for (size_t j = 0; j < 4 && i + j < n; j++) buf[i + j] = (uint8_t)(r >> (8 * j));
  }
}

static adminauth::Auth adminAuth(fillRandom);

// Prüft den Header X-Admin-Token. true = gültig (Restgültigkeit in *expiresInS), sonst wurde schon 401 gesendet.
static bool requireAdmin(WebServer &server, uint32_t *expiresInS) {
  String token = server.header("X-Admin-Token");
  uint32_t rest = token.length() <= 64 ? adminAuth.check(token.c_str(), token.length(), millis()) : 0;
  if (rest == 0) { sendError(server, 401, "Admin-Anmeldung nötig"); return false; }
  if (expiresInS) *expiresInS = rest;
  return true;
}

static String adminStateJson(uint32_t expiresInS) {
  const sim::Sim &sm = hwSim();
  sim::Calibration c = hwGetCalibration();
  char buf[160];
  String j;
  j.reserve(800);
  j += "{\"expiresInS\":" + String(expiresInS);
  int lokal = hwRealLocalMinutes();
  snprintf(buf, sizeof buf, ",\"real\":{\"moisturePct\":%d,\"rawMoisture\":%d,\"tankMl\":%.1f,\"tankPct\":%d,\"tempC\":%.1f,\"health\":%d",
           hwRealMoisturePct(), hwRealMoistureRaw(), hwRealTankMl(), hwRealTankPct(), hwRealTempC(), hwRealHealth());
  j += buf;
  j += String(",\"timeSet\":") + (lokal >= 0 ? "true" : "false") + ",\"localMinutes\":" + (lokal >= 0 ? String(lokal) : String("null")) + "}";
  j += String(",\"sim\":{\"active\":") + (sm.active() ? "true" : "false") + ",\"fields\":" + simFieldsJson();
  j += ",\"moisturePct\":" + (sm.hasMoisture ? String(sm.moisturePct) : String("null"));
  j += ",\"tankMl\":" + (sm.hasTank ? String(sm.tankMl, 1) : String("null"));
  j += ",\"tempC\":" + (sm.hasTemp ? String(sm.tempC, 1) : String("null"));
  j += ",\"health\":" + (sm.hasHealth ? String(sm.health) : String("null"));
  j += String(",\"sensorOffline\":") + (sm.sensorOffline ? "true" : "false");
  j += ",\"localMinutes\":" + (sm.hasTime ? String(sm.localMinutes) : String("null"));
  j += String(",\"appOffline\":") + (sm.appOffline ? "true" : "false") + "}";
  snprintf(buf, sizeof buf, ",\"config\":{\"moistureDryRaw\":%d,\"moistureWetRaw\":%d,\"mlPerSecond\":%.1f,\"ledMaxMa\":%d,\"waterThresholdPct\":%d",
           c.dryRaw, c.wetRaw, c.mlPerSecond, c.ledMaxMa, c.thresholdPct);
  j += buf;
  j += String(",\"ringIdlePulse\":") + (c.ringIdlePulse ? "true" : "false") + ",\"demoHint\":" + (c.demoHint ? "true" : "false");
  j += String(",\"pumpEnabled\":") + (hwPumpEnabled() ? "true" : "false") + "}";
  j += String(",\"autoWaterBlocked\":") + (hwAutoWaterBlocked() ? "true" : "false");
  j += String(",\"ring\":\"") + sim::ringName(hwRingMode()) + "\"}";
  return j;
}

static void handleAdminLogin(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  String body;
  if (!readBody(server, body)) return;
  char pin[40];
  size_t laenge = 0;
  if (!jsonLooksLikeObject(body) || !jsonStringAt(jsonFindValue(body.c_str(), "pin"), pin, sizeof pin, &laenge)) {
    sendError(server, 400, "pin muss ein Text sein");
    return;
  }
  // Zu lange Eingaben (mehr als der Puffer) werden auf die Pufferlänge gekürzt: sie sind länger als jede PIN und scheitern in jedem Fall
  size_t pruefLaenge = laenge < sizeof pin ? laenge : sizeof pin - 1;
  adminauth::LoginResult r = adminAuth.login(pin, pruefLaenge, ADMIN_PIN, millis());
  memset(pin, 0, sizeof pin);
  switch (r.status) {
    case adminauth::LOGIN_OK:
      Serial.println("Admin: Login");
      sendJson(server, 200, String("{\"ok\":true,\"token\":\"") + r.token + "\",\"expiresInS\":" + r.expiresInS + "}");
      break;
    case adminauth::LOGIN_LOCKED: {
      Serial.println("Admin: Login gesperrt");
      server.sendHeader("Retry-After", String(r.retryAfterS));
      sendJson(server, 423, String("{\"ok\":false,\"error\":\"Zu viele Fehlversuche, bitte warten\",\"retryAfterS\":") + r.retryAfterS + "}");
      break;
    }
    default:
      Serial.println("Admin: falsche PIN");
      sendJson(server, 401, String("{\"ok\":false,\"error\":\"Falsche PIN\",\"attemptsLeft\":") + r.attemptsLeft + "}");
  }
}

static void handleAdminLogout(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  if (!requireAdmin(server, nullptr)) return;
  String token = server.header("X-Admin-Token");
  adminAuth.logout(token.c_str(), token.length(), millis());
  sendJson(server, 200, "{\"ok\":true}");
}

static void handleAdminState(WebServer &server) {
  if (!methodOk(server, HTTP_GET)) return;
  uint32_t rest;
  if (!requireAdmin(server, &rest)) return;
  sendJson(server, 200, adminStateJson(rest));
}

// Liest einen Zahlenwert, `null` = zurück auf echt. Rückgabe false bei falschem Typ.
static bool simNumber(const char *body, const char *key, sim::FieldOp &op, double &wert) {
  const char *p = jsonFindValue(body, key);
  if (!p) return true;
  if (jsonNullAt(p)) { op = sim::OP_CLEAR; return true; }
  if (!jsonNumberAt(p, &wert, 1e9)) return false;
  op = sim::OP_SET;
  return true;
}

static void handleAdminSim(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  uint32_t rest;
  if (!requireAdmin(server, &rest)) return;
  String body;
  if (!readBody(server, body)) return;
  if (!jsonLooksLikeObject(body)) { sendError(server, 400, "Ungültiger oder fehlender JSON-Body"); return; }
  sim::SimPatch pt;   // erst alles lesen, dann anwenden: bei einem Fehler ändert sich nichts
  const char *b = body.c_str();
  if (!simNumber(b, "moisturePct", pt.opMoisture, pt.moisturePct) || !simNumber(b, "tankMl", pt.opTank, pt.tankMl) ||
      !simNumber(b, "tempC", pt.opTemp, pt.tempC) || !simNumber(b, "health", pt.opHealth, pt.health) ||
      !simNumber(b, "localMinutes", pt.opTime, pt.localMinutes)) {
    sendError(server, 400, "Falscher Typ: Werte müssen Zahlen oder null sein");
    return;
  }
  const char *p = jsonFindValue(b, "sensorOffline");
  if (p) {
    bool v;
    if (jsonNullAt(p)) pt.opOffline = sim::OP_CLEAR;
    else if (jsonBoolAt(p, &v)) pt.opOffline = v ? sim::OP_SET : sim::OP_CLEAR;
    else { sendError(server, 400, "sensorOffline muss true, false oder null sein"); return; }
  }
  p = jsonFindValue(b, "appOffline");   // v1.3
  if (p) {
    bool v;
    if (jsonNullAt(p)) pt.opAppOffline = sim::OP_CLEAR;
    else if (jsonBoolAt(p, &v)) pt.opAppOffline = v ? sim::OP_SET : sim::OP_CLEAR;
    else { sendError(server, 400, "appOffline muss true, false oder null sein"); return; }
  }
  hwSimPatch(pt);
  sendJson(server, 200, adminStateJson(rest));
}

static void handleAdminEvent(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  uint32_t rest;
  if (!requireAdmin(server, &rest)) return;
  String body;
  if (!readBody(server, body)) return;
  char name[24];
  size_t laenge = 0;
  sim::Preset preset;
  if (!jsonLooksLikeObject(body) || !jsonStringAt(jsonFindValue(body.c_str(), "name"), name, sizeof name, &laenge) ||
      laenge >= sizeof name || !sim::presetFromName(name, laenge, &preset)) {
    sendError(server, 400, "name muss eines von tank_warning, tank_empty, thirsty, critical, stable, watered, notify_test, sensor_offline sein");
    return;
  }
  hwAdminEvent(preset);
  sendJson(server, 200, adminStateJson(rest));
}

static void handleAdminConfig(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  uint32_t rest;
  if (!requireAdmin(server, &rest)) return;
  String body;
  if (!readBody(server, body)) return;
  if (!jsonLooksLikeObject(body)) { sendError(server, 400, "Ungültiger oder fehlender JSON-Body"); return; }
  sim::CalPatch pt;
  const char *b = body.c_str();
  struct { const char *key; bool *has; double *val; } felder[] = {
    { "moistureDryRaw", &pt.hasDry, &pt.dry }, { "moistureWetRaw", &pt.hasWet, &pt.wet }, { "mlPerSecond", &pt.hasMl, &pt.ml },
    { "ledMaxMa", &pt.hasLed, &pt.led }, { "waterThresholdPct", &pt.hasThr, &pt.thr },
  };
  for (const auto &f : felder) {
    const char *p = jsonFindValue(b, f.key);
    if (!p) continue;
    if (!jsonNumberAt(p, f.val, 1e9)) { sendError(server, 400, "Falscher Typ: Kalibrierwerte müssen Zahlen sein"); return; }
    *f.has = true;
  }
  struct { const char *key; bool *has; bool *val; } schalter[] = {   // v1.3: Anzeige-Schalter
    { "ringIdlePulse", &pt.hasPulse, &pt.pulse }, { "demoHint", &pt.hasHint, &pt.hint },
  };
  for (const auto &f : schalter) {
    const char *p = jsonFindValue(b, f.key);
    if (!p) continue;
    if (!jsonBoolAt(p, f.val)) { sendError(server, 400, "Falscher Typ: ringIdlePulse und demoHint müssen true oder false sein"); return; }
    *f.has = true;
  }
  bool hatPumpe = false, pumpe = false;   // v1.3: nicht gespeichert, erst nach erfolgreicher Prüfung anwenden
  const char *pp = jsonFindValue(b, "pumpEnabled");
  if (pp) {
    if (!jsonBoolAt(pp, &pumpe)) { sendError(server, 400, "Falscher Typ: pumpEnabled muss true oder false sein"); return; }
    hatPumpe = true;
  }
  if (!hwApplyCalibration(pt)) {
    sendError(server, 400, "moistureDryRaw muss mindestens 200 über moistureWetRaw liegen");
    return;
  }
  if (hatPumpe) hwSetPumpEnabled(pumpe);
  sendJson(server, 200, adminStateJson(rest));
}

static void handleAdminReset(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  uint32_t rest;
  if (!requireAdmin(server, &rest)) return;
  String body;
  if (!readBody(server, body)) return;
  body.trim();
  bool simZurueck = true, konfigZurueck = true;   // Standard: all
  if (body.length() > 0) {
    if (!jsonLooksLikeObject(body)) { sendError(server, 400, "Ungültiger JSON-Body"); return; }
    const char *p = jsonFindValue(body.c_str(), "scope");
    if (p) {
      char scope[12];
      size_t laenge = 0;
      if (!jsonStringAt(p, scope, sizeof scope, &laenge) || laenge >= sizeof scope) { sendError(server, 400, "scope muss sim, config oder all sein"); return; }
      if (strcmp(scope, "sim") == 0) konfigZurueck = false;
      else if (strcmp(scope, "config") == 0) simZurueck = false;
      else if (strcmp(scope, "all") != 0) { sendError(server, 400, "scope muss sim, config oder all sein"); return; }
    }
  }
  if (simZurueck) hwSimClear();
  if (konfigZurueck) hwResetConfig();
  Serial.printf("Admin: Reset (%s%s)\n", simZurueck ? "sim" : "", konfigZurueck ? (simZurueck ? "+config" : "config") : "");
  sendJson(server, 200, adminStateJson(rest));
}

static void handleAdminTankFill(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  uint32_t rest;
  if (!requireAdmin(server, &rest)) return;
  hwAdminTankFill();
  sendJson(server, 200, adminStateJson(rest));
}

static void handleAdminLedTest(WebServer &server) {
  if (!methodOk(server, HTTP_POST)) return;
  if (!requireAdmin(server, nullptr)) return;
  int rest = 0;
  if (!hwLedTest(&rest)) { sendError(server, 409, "Pumpe läuft"); return; }
  sendJson(server, 200, String("{\"ok\":true,\"durationS\":") + rest + "}");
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
  server.on("/api/time", HTTP_ANY, [&server]() { handleTime(server); });
  server.on("/api/light", HTTP_ANY, [&server]() { handleLight(server); });
  server.on("/api/history", HTTP_ANY, [&server]() { handleHistory(server); });
  server.on("/api/water", HTTP_ANY, [&server]() { handleWater(server); });
  server.on("/api/water/stop", HTTP_ANY, [&server]() { handleWaterStop(server); });
  server.on("/api/tank/refill", HTTP_ANY, [&server]() { handleRefill(server); });
  // Admin-Modus (v1.2): verlangt den Header X-Admin-Token, den der WebServer dafür einsammeln muss
  static const char *kopfzeilen[] = { "X-Admin-Token" };
  server.collectHeaders(kopfzeilen, 1);
  server.on("/api/admin/login", HTTP_ANY, [&server]() { handleAdminLogin(server); });
  server.on("/api/admin/logout", HTTP_ANY, [&server]() { handleAdminLogout(server); });
  server.on("/api/admin/state", HTTP_ANY, [&server]() { handleAdminState(server); });
  server.on("/api/admin/sim", HTTP_ANY, [&server]() { handleAdminSim(server); });
  server.on("/api/admin/event", HTTP_ANY, [&server]() { handleAdminEvent(server); });
  server.on("/api/admin/config", HTTP_ANY, [&server]() { handleAdminConfig(server); });
  server.on("/api/admin/reset", HTTP_ANY, [&server]() { handleAdminReset(server); });
  server.on("/api/admin/tank/fill", HTTP_ANY, [&server]() { handleAdminTankFill(server); });
  server.on("/api/admin/led-test", HTTP_ANY, [&server]() { handleAdminLedTest(server); });
}

// CORS-Preflight (nur für die Entwicklung mit getrenntem Vite-Server)
void apiPreflight(WebServer &server) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Token");
  server.send(204);
}
