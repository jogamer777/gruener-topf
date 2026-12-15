#include "net.h"
#include "api.h"
#include "config.h"
#include <WiFi.h>
#include <DNSServer.h>
#include <WebServer.h>
#include <LittleFS.h>

static const IPAddress AP_IP(192, 168, 4, 1);
static const IPAddress AP_MASK(255, 255, 255, 0);
static const char *AP_URL = "http://192.168.4.1/";

static DNSServer dns;
static WebServer server(80);
static bool fsOk = false;

// Platzhalter, falls LittleFS keine App enthält
static const char PLATZHALTER[] PROGMEM =
  "<!DOCTYPE html><html lang=\"de\"><head><meta charset=\"utf-8\">"
  "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
  "<title>Grüner Topf</title>"
  "<style>body{font-family:sans-serif;background:#f3f7f1;color:#1f3a24;margin:0;padding:2rem;text-align:center}"
  "a{color:#2f7d3b}</style></head><body>"
  "<h1>Grüner Topf</h1><p>App noch nicht hochgeladen.</p>"
  "<p><a href=\"/api/state\">/api/state</a> liefert die aktuellen Messwerte.</p>"
  "</body></html>";

static void redirectToApp() {
  server.sendHeader("Location", AP_URL, true);
  server.sendHeader("Cache-Control", "no-store");
  server.send(302, "text/plain", "");
}

static String mimeFuer(const String &p) {
  static const struct { const char *ext; const char *mime; } tabelle[] = {
    {".html", "text/html; charset=utf-8"}, {".css", "text/css"}, {".js", "application/javascript"},
    {".mjs", "application/javascript"}, {".json", "application/json"}, {".svg", "image/svg+xml"},
    {".png", "image/png"}, {".jpg", "image/jpeg"}, {".jpeg", "image/jpeg"}, {".webp", "image/webp"},
    {".gif", "image/gif"}, {".ico", "image/x-icon"}, {".woff2", "font/woff2"}, {".woff", "font/woff"},
    {".ttf", "font/ttf"}, {".txt", "text/plain"}, {".webmanifest", "application/manifest+json"},
  };
  for (const auto &e : tabelle) if (p.endsWith(e.ext)) return e.mime;
  return "application/octet-stream";
}

// Sendet <pfad> bzw. <pfad>.gz (mit Content-Encoding: gzip) aus LittleFS. true, wenn gesendet.
static bool sendFile(String pfad) {
  if (!fsOk || pfad.indexOf("..") >= 0) return false;
  if (pfad.endsWith("/")) pfad += "index.html";
  String gz = pfad + ".gz";
  bool istGz = LittleFS.exists(gz);
  if (!istGz && !LittleFS.exists(pfad)) return false;
  File f = LittleFS.open(istGz ? gz : pfad, "r");
  if (!f || f.isDirectory()) return false;
  bool html = pfad.endsWith(".html");
  server.sendHeader("Cache-Control", html ? "no-cache" : "public, max-age=3600");
  // WebServer::streamFile setzt "Content-Encoding: gzip" selbst, wenn der Dateiname auf .gz endet.
  server.streamFile(f, mimeFuer(pfad));   // Content-Type der entpackten Datei
  f.close();
  return true;
}


static void sendIndexOderPlatzhalter() {
  if (sendFile("/index.html")) return;
  server.sendHeader("Cache-Control", "no-cache");
  server.send_P(200, "text/html; charset=utf-8", PLATZHALTER);
}

static void handleNotFound() {
  String uri = server.uri();
  if (uri.startsWith("/api/")) {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    if (server.method() == HTTP_OPTIONS) { apiPreflight(server); return; }
    server.send(404, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"Unbekannter Pfad\"}");
    return;
  }
  // Vorhandene Dateien ausliefern (nur für die App-Host-Adresse), alles andere -> 302 auf die App (Captive Portal, docs/api.md)
  String host = server.hostHeader();
  bool eigenerHost = host.length() == 0 || host == "192.168.4.1";
  if (eigenerHost && (server.method() == HTTP_GET || server.method() == HTTP_HEAD) && sendFile(uri)) return;
  redirectToApp();
}

void netBegin() {
  fsOk = LittleFS.begin(true);   // true: leere/neue Partition formatieren
  if (!fsOk) Serial.println("LittleFS konnte nicht gemountet werden");

  WiFi.persistent(false);
  WiFi.mode(WIFI_AP);
  WiFi.softAPConfig(AP_IP, AP_IP, AP_MASK);
  const char *pw = AP_PASSWORD;
  bool offen = strlen(pw) < 8;   // leer oder zu kurz für WPA2 -> offen
  WiFi.softAP(AP_SSID, offen ? nullptr : pw, AP_CHANNEL, 0, AP_MAX_CLIENTS);
  Serial.printf("Hotspot \"%s\" (%s) auf %s\n", AP_SSID, offen ? "offen" : "WPA2", WiFi.softAPIP().toString().c_str());

  dns.setErrorReplyCode(DNSReplyCode::NoError);
  dns.start(53, "*", AP_IP);   // alle Namen -> 192.168.4.1

  // Übliche Captive-Portal-Prüfpfade (Android, iOS/macOS, Windows, Firefox)
  const char *captive[] = { "/generate_204", "/gen_204", "/hotspot-detect.html", "/library/test/success.html",
                            "/connecttest.txt", "/ncsi.txt", "/fwlink", "/redirect", "/canonical.html", "/success.txt" };
  for (const char *p : captive) server.on(p, redirectToApp);

  apiRegister(server);
  server.on("/", HTTP_GET, sendIndexOderPlatzhalter);
  server.onNotFound(handleNotFound);
  server.begin();
}

void netUpdate() {
  dns.processNextRequest();
  server.handleClient();
}
