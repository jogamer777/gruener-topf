// Grüner Topf – Admin-Login: PIN-Prüfung, Sperre und Tokens (reine Logik ohne Arduino-Abhängigkeit).
// Wird von api.cpp genutzt und von firmware/test/admin_test.cpp am Host getestet.
// Die PIN selbst steht NICHT im Repo (config.local.h, gitignored). Tokens liegen nur im RAM.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <string.h>

namespace adminauth {

constexpr uint32_t TOKEN_TTL_MS = 30UL * 60 * 1000;   // Token 30 min gültig (feste Frist ab Login)
constexpr int MAX_TOKENS = 2;                          // höchstens 2 gleichzeitige Tokens
constexpr int MAX_ATTEMPTS = 3;                        // so viele falsche PINs in Folge, dann Sperre
constexpr uint32_t LOCK_MS = 30UL * 1000;              // Sperre 30 s, zählt global (nicht je Client)
constexpr int TOKEN_BYTES = 16;
constexpr int TOKEN_HEX_LEN = 32;
constexpr int PIN_MIN_LEN = 4;
constexpr int PIN_MAX_LEN = 8;
constexpr size_t CMP_LEN = 64;                         // feste Vergleichslänge (konstante Zeit)

// Gültiges PIN-Format: 4–8 Ziffern (auch zur Compile-Zeit prüfbar, siehe config.h)
constexpr bool pinFormatOk(const char *pin) {
  int n = 0;
  for (; pin[n] != '\0'; n++) {
    if (pin[n] < '0' || pin[n] > '9') return false;
    if (n >= PIN_MAX_LEN) return false;
  }
  return n >= PIN_MIN_LEN;
}

// Vergleich in konstanter Zeit: läuft immer über CMP_LEN Zeichen, ohne vorzeitigen Abbruch.
inline bool constTimeEquals(const char *a, size_t la, const char *b, size_t lb) {
  if (la > CMP_LEN || lb > CMP_LEN) return false;
  uint8_t diff = (uint8_t)(la ^ lb);
  for (size_t i = 0; i < CMP_LEN; i++) {
    uint8_t ca = i < la ? (uint8_t)a[i] : 0;
    uint8_t cb = i < lb ? (uint8_t)b[i] : 0;
    diff |= (uint8_t)(ca ^ cb);
  }
  return diff == 0;
}

// Restzeit bis `until` in ms (wrap-sicher bei millis()-Überlauf), 0 wenn schon vorbei
inline uint32_t remainingMs(uint32_t now, uint32_t until) {
  int32_t d = (int32_t)(until - now);
  return d > 0 ? (uint32_t)d : 0;
}

// Füllt `n` Zufallsbytes (auf dem ESP aus esp_random())
typedef void (*RandomFill)(uint8_t *buf, size_t n);

enum LoginStatus { LOGIN_OK, LOGIN_WRONG, LOGIN_LOCKED };

struct LoginResult {
  LoginStatus status = LOGIN_WRONG;
  int attemptsLeft = 0;           // bei LOGIN_WRONG: verbleibende Versuche
  uint32_t retryAfterS = 0;       // bei LOGIN_LOCKED: Wartezeit
  uint32_t expiresInS = 0;        // bei LOGIN_OK
  char token[TOKEN_HEX_LEN + 1] = { 0 };   // bei LOGIN_OK
};

class Auth {
 public:
  explicit Auth(RandomFill rnd) : rnd_(rnd) {}

  // `pin`/`pinLen`: Eingabe des Clients (beliebige Bytes, höchstens CMP_LEN), `expected`: die gesetzte PIN.
  LoginResult login(const char *pin, size_t pinLen, const char *expected, uint32_t now) {
    LoginResult r;
    unlockIfExpired(now);
    if (locked_) {
      r.status = LOGIN_LOCKED;
      r.retryAfterS = secondsUp(remainingMs(now, lockUntil_));
      return r;
    }
    if (constTimeEquals(pin, pinLen, expected, strlen(expected))) {
      fails_ = 0;
      issueToken(now, r);
      r.status = LOGIN_OK;
      r.expiresInS = TOKEN_TTL_MS / 1000;
      return r;
    }
    fails_++;
    if (fails_ >= MAX_ATTEMPTS) {   // die dritte falsche PIN sperrt sofort
      locked_ = true;
      lockUntil_ = now + LOCK_MS;
      r.status = LOGIN_LOCKED;
      r.retryAfterS = LOCK_MS / 1000;
      return r;
    }
    r.status = LOGIN_WRONG;
    r.attemptsLeft = MAX_ATTEMPTS - fails_;
    return r;
  }

  // Restgültigkeit des Tokens in Sekunden (aufgerundet, mindestens 1), 0 wenn ungültig/abgelaufen.
  // Prüft alle Plätze ohne vorzeitigen Abbruch (konstante Zeit je Platz).
  uint32_t check(const char *token, size_t len, uint32_t now) {
    uint32_t best = 0;
    for (int i = 0; i < MAX_TOKENS; i++) {
      Slot &s = slots_[i];
      uint32_t rem = s.used ? remainingMs(now, s.expires) : 0;
      if (s.used && rem == 0) wipe(s);   // abgelaufen
      bool eq = constTimeEquals(token, len, s.hex, TOKEN_HEX_LEN);
      if (eq && s.used && rem > 0) best = rem;
    }
    return best == 0 ? 0 : secondsUp(best);
  }

  // Verwirft das Token (false, wenn es nicht (mehr) gültig war)
  bool logout(const char *token, size_t len, uint32_t now) {
    if (check(token, len, now) == 0) return false;
    for (int i = 0; i < MAX_TOKENS; i++) {
      Slot &s = slots_[i];
      if (s.used && constTimeEquals(token, len, s.hex, TOKEN_HEX_LEN)) wipe(s);
    }
    return true;
  }

  int tokenCount(uint32_t now) {
    int n = 0;
    for (int i = 0; i < MAX_TOKENS; i++) {
      Slot &s = slots_[i];
      if (s.used && remainingMs(now, s.expires) == 0) wipe(s);
      if (s.used) n++;
    }
    return n;
  }

  bool locked(uint32_t now) {
    unlockIfExpired(now);
    return locked_;
  }

 private:
  struct Slot {
    bool used = false;
    uint32_t expires = 0;
    char hex[TOKEN_HEX_LEN + 1] = { 0 };
  };

  static uint32_t secondsUp(uint32_t ms) { return (ms + 999) / 1000; }

  static void wipe(Slot &s) {
    s.used = false;
    memset(s.hex, 0, sizeof s.hex);
  }

  void unlockIfExpired(uint32_t now) {
    if (locked_ && remainingMs(now, lockUntil_) == 0) {
      locked_ = false;
      fails_ = 0;
    }
  }

  void issueToken(uint32_t now, LoginResult &r) {
    // Platz suchen: erst abgelaufene aufräumen, dann einen freien nehmen, sonst den ältesten ersetzen
    int idx = -1;
    uint32_t oldest = 0xFFFFFFFFu;
    for (int i = 0; i < MAX_TOKENS; i++) {
      Slot &s = slots_[i];
      if (s.used && remainingMs(now, s.expires) == 0) wipe(s);
      if (!s.used) { idx = i; break; }
      uint32_t rem = remainingMs(now, s.expires);   // älteste = kleinste Restzeit (alle haben dieselbe Frist)
      if (rem < oldest) { oldest = rem; idx = i; }
    }
    uint8_t raw[TOKEN_BYTES];
    rnd_(raw, sizeof raw);
    static const char DIGITS[] = "0123456789abcdef";
    Slot &s = slots_[idx];
    for (int i = 0; i < TOKEN_BYTES; i++) {
      s.hex[2 * i] = DIGITS[raw[i] >> 4];
      s.hex[2 * i + 1] = DIGITS[raw[i] & 15];
    }
    s.hex[TOKEN_HEX_LEN] = '\0';
    s.used = true;
    s.expires = now + TOKEN_TTL_MS;
    memcpy(r.token, s.hex, sizeof r.token);
    memset(raw, 0, sizeof raw);
  }

  RandomFill rnd_;
  Slot slots_[MAX_TOKENS];
  int fails_ = 0;
  bool locked_ = false;
  uint32_t lockUntil_ = 0;
};

}  // namespace adminauth
