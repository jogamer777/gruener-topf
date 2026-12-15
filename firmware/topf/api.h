// Grüner Topf – JSON-API (/api/*), Vertrag: docs/api.md
#pragma once
#include <WebServer.h>

// Registriert alle /api/*-Routen am übergebenen WebServer.
void apiRegister(WebServer &server);

// Antwort auf OPTIONS-Anfragen unter /api/ (CORS-Preflight).
void apiPreflight(WebServer &server);
