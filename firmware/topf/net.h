// Grüner Topf – WLAN-Hotspot, Captive-Portal-DNS, Webserver mit LittleFS
#pragma once

void netBegin();
// Nicht-blockierend: bedient DNS und HTTP; in jedem loop() aufrufen.
void netUpdate();
