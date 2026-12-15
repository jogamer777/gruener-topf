// QA-Admin gegen den Mock (Vertrag v1.3, docs/api.md). Ohne Gerät. Aufruf: bash scripts/dev.sh --port 5197 --strictPort & node scripts/qa-admin.mjs http://localhost:5197
// Achtung: löst absichtlich die PIN-Sperre (30 s) aus und setzt den Mock zurück (reset all).
const base = process.argv[2] ?? 'http://localhost:5197'
let pass = 0
let fail = 0
const check = (name, cond, extra = '') => {
  if (cond) pass++
  else fail++
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra ? ` – ${extra}` : ''}`)
}
async function call(path, { method = 'GET', body, token, raw } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers['X-Admin-Token'] = token
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) })
  let data = null
  try {
    data = await res.json()
  } catch {}
  return { status: res.status, data, headers: res.headers }
}
const login = (pin) => call('/api/admin/login', { method: 'POST', body: { pin } })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// --- Anmeldung, Fehlversuche, Sperre ---
let r = await login('0000')
check('Login mit Test-PIN', r.status === 200 && /^[0-9a-f]{32}$/.test(r.data.token) && r.data.expiresInS === 1800, JSON.stringify(r.data))
const t = r.data.token
await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'all' } })

r = await call('/api/admin/login', { method: 'POST', body: { pin: 0 } })
check('PIN als Zahl -> 400', r.status === 400)
r = await call('/api/admin/state')
check('Admin-State ohne Token -> 401', r.status === 401)
r = await call('/api/admin/state', { token: 'f'.repeat(32) })
check('Admin-State mit falschem Token -> 401', r.status === 401)

r = await login('1111')
check('1. Fehlversuch -> 401, attemptsLeft 2', r.status === 401 && r.data.attemptsLeft === 2, JSON.stringify(r.data))
r = await login('12')
check('2. Fehlversuch (falsches Format) -> 401, attemptsLeft 1', r.status === 401 && r.data.attemptsLeft === 1, JSON.stringify(r.data))
r = await login('2222')
check('3. Fehlversuch -> 423 mit Retry-After', r.status === 423 && r.data.retryAfterS > 0 && r.headers.get('retry-after') !== null, JSON.stringify(r.data))
r = await login('0000')
check('Richtige PIN während der Sperre -> 423', r.status === 423)
r = await call('/api/admin/state', { token: t })
check('Bestehendes Token bleibt während der Sperre gültig', r.status === 200)

// --- Simulation ---
r = await call('/api/admin/sim', { method: 'POST', token: t, body: { moisturePct: 150, tankMl: 9999, tempC: -50, health: 42.6 } })
check('Sim klemmt Werte', r.status === 200 && r.data.sim.moisturePct === 100 && r.data.sim.tankMl === 400 && r.data.sim.tempC === -10 && r.data.sim.health === 43, JSON.stringify(r.data.sim))
let s = (await call('/api/state')).data
check('State zeigt sim.active + simulierte Werte', s.sim.active && s.moisturePct === 100 && s.tankMl === 400 && s.health === 43)
r = await call('/api/admin/sim', { method: 'POST', token: t, body: { moisturePct: 'x', health: 10 } })
check('Sim falscher Typ -> 400, nichts übernommen', r.status === 400 && (await call('/api/state')).data.health === 43)
r = await call('/api/admin/sim', { method: 'POST', token: t, body: { moisturePct: null, tankMl: null, tempC: null, health: null } })
check('Sim null -> echt', r.status === 200 && !r.data.sim.active && r.data.sim.fields.length === 0)

// --- Presets ---
const expect = {
  tank_warning: (a) => a.sim.tankMl === 100,
  tank_empty: (a) => a.sim.tankMl === 0,
  thirsty: (a) => a.sim.moisturePct === 25 && a.sim.health === 55,
  critical: (a) => a.sim.moisturePct === 10 && a.sim.health === 20,
  stable: (a) => a.sim.moisturePct === 65 && a.sim.tankMl === 300 && a.sim.health === 90,
  watered: (a) => a.sim.moisturePct === 70 && a.sim.health === 85,
  notify_test: () => true,
  sensor_offline: (a) => a.sim.sensorOffline === true,
}
let lastSeq = 0
for (const [name, ok] of Object.entries(expect)) {
  await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'sim' } })
  r = await call('/api/admin/event', { method: 'POST', token: t, body: { name } })
  s = (await call('/api/state')).data
  const seqOk = s.notice && s.notice.kind === name && s.notice.seq !== lastSeq
  lastSeq = s.notice?.seq ?? lastSeq
  check(`Preset ${name}`, r.status === 200 && ok(r.data) && seqOk && !s.pumpOn, JSON.stringify({ sim: r.data.sim, notice: s.notice }))
}
s = (await call('/api/state')).data
check('sensor_offline -> moistureValid false, moisturePct bleibt Zahl', s.moistureValid === false && typeof s.moisturePct === 'number')
r = await call('/api/admin/event', { method: 'POST', token: t, body: { name: 'gibtsnicht' } })
check('Unbekanntes Preset -> 400', r.status === 400)

// --- v1.3: Pumpe standardmäßig aus ---
s = (await call('/api/state')).data
check('Pumpe nach Werkseinstellung aus (pumpEnabled false)', s.pumpEnabled === false)
r = await call('/api/water', { method: 'POST', body: {} })
check('Gießen ohne Freigabe -> 403', r.status === 403 && /ausgeschaltet/.test(r.data.error), JSON.stringify(r.data))
r = await call('/api/admin/config', { method: 'POST', token: t, body: { pumpEnabled: 'ja' } })
check('pumpEnabled falscher Typ -> 400', r.status === 400)
r = await call('/api/admin/config', { method: 'POST', token: t, body: { pumpEnabled: true } })
check('Pumpe freigeben', r.status === 200 && r.data.config.pumpEnabled === true && (await call('/api/state')).data.pumpEnabled === true)

// --- Grenzen unter Simulation ---
await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'sim' } })
await call('/api/admin/event', { method: 'POST', token: t, body: { name: 'tank_empty' } })
r = await call('/api/water', { method: 'POST', body: {} })
check('Simulierter Tank leer -> Gießen 409', r.status === 409, JSON.stringify(r.data))
r = await call('/api/admin/state', { token: t })
check('autoWaterBlocked bei Simulation', r.data.autoWaterBlocked === true)

await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'sim' } })
await call('/api/admin/sim', { method: 'POST', token: t, body: { moisturePct: 5 } })
const auto = (await call('/api/state')).data.settings.moisture.auto
await sleep(2500)
s = (await call('/api/state')).data
check('Simulierte trockene Erde startet keine Automatik', auto === true && s.pumpOn === false && s.moisturePct === 5, JSON.stringify({ auto, pumpOn: s.pumpOn }))

await call('/api/admin/sim', { method: 'POST', token: t, body: { tankMl: 400 } })
await call('/api/admin/tank/fill', { method: 'POST', token: t })
r = await call('/api/water', { method: 'POST', body: { seconds: 60 } })
check('Gießen mit seconds 60 wird auf 10 s begrenzt', r.status === 200 && (r.data.seconds ?? 10) <= 10, JSON.stringify(r.data))
r = await call('/api/admin/led-test', { method: 'POST', token: t })
check('LED-Test während Pumpe -> 409', r.status === 409, JSON.stringify(r.data))
const before = (await call('/api/state')).data.pumpRemainingS
r = await call('/api/water', { method: 'POST', body: {} })
const after = (await call('/api/state')).data.pumpRemainingS
check('Zweites Gießen während Pumpe läuft verlängert nicht', before > 0 && after <= before, `vorher ${before} s, nachher ${after} s, Antwort ${r.status}`)
await call('/api/water/stop', { method: 'POST' })
r = await call('/api/water', { method: 'POST', body: {} })
check('Gießen direkt nach Stopp -> 429 (Mindestpause)', r.status === 429 && r.data.retryAfterS > 0, `${r.status} ${JSON.stringify(r.data)}`)
await sleep(5200)
r = await call('/api/water', { method: 'POST', body: {} })
const lief = r.status === 200 && (await call('/api/state')).data.pumpOn
r = await call('/api/admin/config', { method: 'POST', token: t, body: { pumpEnabled: false } })
s = (await call('/api/state')).data
check('Pumpe ausschalten stoppt eine laufende Pumpe sofort', lief && s.pumpOn === false && s.pumpEnabled === false, JSON.stringify({ lief, pumpOn: s.pumpOn }))

// --- Kalibrierung ---
r = await call('/api/admin/config', { method: 'POST', token: t, body: { moistureDryRaw: 1500, moistureWetRaw: 1400 } })
check('Kalibrierung trocken - nass < 200 -> 400', r.status === 400)
r = await call('/api/admin/config', { method: 'POST', token: t, body: { ledMaxMa: 900, mlPerSecond: 7.25 } })
check('Kalibrierung klemmt ledMaxMa auf 500, rundet ml/s', r.status === 200 && r.data.config.ledMaxMa === 500 && r.data.config.mlPerSecond === 7.3, JSON.stringify(r.data.config))
r = await call('/api/admin/config', { method: 'POST', token: t, body: { waterThresholdPct: 44 } })
s = (await call('/api/state')).data
check('Gießschwelle = settings.moisture.value', s.settings.moisture.value === 44)
r = await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'all' } })
check('Reset all -> Werkseinstellung', r.status === 200 && r.data.config.ledMaxMa === 500 && r.data.config.mlPerSecond === 10 && !r.data.sim.active, JSON.stringify(r.data.config))

// --- v1.3: Anzeige-Schalter, App offline für alle Handys, Ring ---
r = await call('/api/admin/state', { token: t })
s = (await call('/api/state')).data
check('v1.3 Standard: ringIdlePulse und demoHint an, sim.hint true', r.data.config.ringIdlePulse === true && r.data.config.demoHint === true && s.sim.hint === true, JSON.stringify(r.data.config))
r = await call('/api/admin/config', { method: 'POST', token: t, body: { ringIdlePulse: false } })
check('ringIdlePulse aus', r.status === 200 && r.data.config.ringIdlePulse === false && r.data.config.demoHint === true)
r = await call('/api/admin/config', { method: 'POST', token: t, body: { demoHint: 0, ringIdlePulse: true } })
check('Schalter als Zahl -> 400, nichts übernommen', r.status === 400 && (await call('/api/admin/state', { token: t })).data.config.ringIdlePulse === false)
r = await call('/api/admin/config', { method: 'POST', token: t, body: { demoHint: false } })
s = (await call('/api/state')).data
check('demoHint aus -> sim.hint false für alle Handys', r.status === 200 && s.sim.hint === false)
r = await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'config' } })
check('Reset config -> Schalter wieder an, Pumpe aus', r.data.config.ringIdlePulse === true && r.data.config.demoHint === true && r.data.config.pumpEnabled === false)
r = await call('/api/admin/sim', { method: 'POST', token: t, body: { appOffline: true } })
s = (await call('/api/state')).data
check('appOffline -> sim.fields, active, Automatik gesperrt', s.sim.active && s.sim.fields.includes('appOffline') && r.data.sim.appOffline === true && r.data.autoWaterBlocked === true, JSON.stringify(s.sim))
r = await call('/api/admin/sim', { method: 'POST', token: t, body: { appOffline: 'ja' } })
check('appOffline falscher Typ -> 400', r.status === 400)
r = await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'sim' } })
check('„Alles echt“ räumt appOffline ab', r.data.sim.appOffline === false && !r.data.sim.active)

// Ring: jedes Preset nach jedem anderen -> Ring zeigt die Ereignisfarbe (unabhängig von der Reihenfolge)
await sleep(5200)   // Füllstandsanzeige vom Gieß-Test oben abwarten
const RING = { tank_warning: 'low', tank_empty: 'empty', thirsty: 'dry', critical: 'critical', stable: 'ok', sensor_offline: 'sensor' }
const wrong = []
for (const a of Object.keys(RING)) {
  for (const b of Object.keys(RING)) {
    await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'sim' } })
    await call('/api/admin/event', { method: 'POST', token: t, body: { name: a } })
    r = await call('/api/admin/event', { method: 'POST', token: t, body: { name: b } })
    if (r.data.ring !== RING[b]) wrong.push(`${a}→${b}: ${r.data.ring}`)
  }
}
check('Ring nach 36 Preset-Paaren immer in der Ereignisfarbe', wrong.length === 0, wrong.join(', '))
await call('/api/admin/event', { method: 'POST', token: t, body: { name: 'tank_empty' } })
r = await call('/api/admin/event', { method: 'POST', token: t, body: { name: 'notify_test' } })
check('notify_test -> flash', r.data.ring === 'flash')
await sleep(1700)
r = await call('/api/admin/state', { token: t })
check('nach dem Blitz wieder wie vorher (empty)', r.data.ring === 'empty', r.data.ring)
r = await call('/api/admin/event', { method: 'POST', token: t, body: { name: 'watered' } })
check('watered nach tank_empty -> erst Füllstand', r.data.ring === 'level' && r.data.sim.tankMl === 300, JSON.stringify({ ring: r.data.ring, tank: r.data.sim.tankMl }))
await sleep(5200)
r = await call('/api/admin/state', { token: t })
check('… danach grün statt rot', r.data.ring === 'ok', r.data.ring)
await call('/api/admin/reset', { method: 'POST', token: t, body: { scope: 'all' } })

// --- Tokens ---
let t2 = await login('0000')
if (t2.status === 423) {
  console.log(`     (Sperre läuft noch ${t2.data.retryAfterS} s, warte …)`)
  await sleep((t2.data.retryAfterS + 1) * 1000)
  t2 = await login('0000')
}
check('Login nach Ablauf der Sperre möglich', t2.status === 200, `${t2.status}`)
r = await call('/api/admin/logout', { method: 'POST', token: t })
r = await call('/api/admin/state', { token: t })
check('Nach Logout -> 401', r.status === 401)
r = await call('/api/admin/state', { body: undefined, token: undefined })
r = await call('/api/admin/sim', { method: 'POST', token: 'x', body: '{"moisturePct":' + '1'.repeat(600) + '}', raw: true })
check('Body > 512 Bytes -> 413 (oder 401 ohne Token)', r.status === 413 || r.status === 401, `${r.status}`)

console.log(`\n${pass} OK, ${fail} FAIL`)
process.exit(fail ? 1 : 0)
