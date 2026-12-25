// Einheiten aus dem Sensor statt fest eingebaut (Runde 06.10.2026).
//   node dev/unit/einheiten.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
// Templates take the escaper from window (casoraEsc) with a local fallback.
globalThis.window = globalThis.window || globalThis;
const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
// Quelle statt Paket: das Paket ist seit 1.3 ohne Einrückung/Kommentare (tools/js_schlank.py), die
// Ausschnitte unten suchen nach Einrückung.
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const strings = (o) => typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [];
const tpl = (name) => strings(T[name]).join('\n');
const mod = (p) => read('custom_components/casora/scripts/local/' + p);
const st = (state, unit) => ({ state: String(state), attributes: unit ? { unit_of_measurement: unit } : {} });

// B-JS-02: „Einspeisung gesamt“ – Zähler in kWh nicht noch einmal durch 1000 (Standard + Weich).
{
  const m = tpl('casora_popup_energy').match(/expTot = (num\(C\.exportTotal\) == null \? null : [^;]+);/);
  assert.ok(m, 'Standard: Umrechnung vorhanden');
  const run = (s) => new Function('num', 'C', 'states', 'return ' + m[1])((id) => parseFloat(s.state), { exportTotal: 'x' }, { x: s }) / 1000;
  assert.equal(run(st(1234, 'kWh')), 1234, 'Standard: 1234 kWh bleibt 1234 kWh');
  assert.equal(run(st(1500, 'Wh')), 1.5, 'Standard: 1500 Wh → 1,5 kWh');
  assert.equal(run(st(2, 'MWh')), 2000, 'Standard: 2 MWh → 2000 kWh');
  const w = mod('05-weich-mehr.js').match(/if \(expTot != null\) (expTot \*= [^;]+);/);
  assert.ok(w, 'Weich: Umrechnung vorhanden');
  const runW = (s) => new Function('expTot', 'C', 'states', w[1] + '; return expTot')(parseFloat(s.state), { exportTotal: 'x' }, { x: s }) / 1000;
  assert.equal(runW(st(1234, 'kWh')), 1234, 'Weich: 1234 kWh');
  assert.equal(runW(st(1500, 'Wh')), 1.5, 'Weich: 1500 Wh');
}
console.log('ok B-JS-02');

// The aquarium tile wrote "77.0 °C" for a sensor in °F (found with #461).
{
  const src = T.casora_aquarium.state_display.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');
  const run = (states) => new Function('variables', 'states', src)({ entity_freshwater: 'sensor.a', entity_saltwater: 'sensor.b' }, states);
  const plain = (s) => s.replace(/<[^>]*>/g, '').replace(/,/g, '.');
  assert.match(plain(run({ 'sensor.a': st(77, '°F'), 'sensor.b': st(78, '°F') })), /77\.0 – 78\.0 °F/);
  assert.match(plain(run({ 'sensor.a': st(25, '°C') })), /25\.0 °C/);
  assert.match(plain(run({ 'sensor.a': st(25) })), /25\.0 °C/, 'no unit: °C as before');
}
console.log('ok aquarium tile unit');

// B-TPL-03: Energie-Popup – Leistung in kW/MW wird in W umgerechnet (Hauptwert, Stufe, Solar/Akku/Netz).
{
  const c = tpl('casora_popup_energy');
  const def = c.match(/const _sumW = \(id\) => \{[\s\S]*?n; \};/);
  assert.ok(def, '_sumW gefunden');
  const states = { p: st(2.5, 'kW'), w: st(800, 'W'), m: st(0.003, 'MW') };
  const safeNum = (id) => parseFloat(states[id].state);
  const sumW = new Function('safeNum', 'states', def[0] + ' return _sumW;')(safeNum, states);
  assert.equal(sumW('p'), 2500); assert.equal(sumW('w'), 800); assert.equal(sumW('m'), 3000);
  assert.ok(!/const power = powerId \? safeNum\(powerId\)/.test(c) && /const power = powerId \? _sumW\(powerId\)/.test(c), 'Hauptwert über _sumW');
  for (const k of ['solarPowerId', 'battPowerId', 'netzPowerId']) assert.ok(c.includes(`const p = _sumW(${k});`) && !c.includes(`const p = safeNum(${k});`), k);
  // The tier (statusLabel) reads the same power; its own copy for the nested cards (_powerScore) went with the
  // renderer without window._casoraUI (HACS review 5).
  assert.ok(/const statusLabel = power >= tExtreme/.test(c) && !c.includes('_powerScore'), 'Stufe aus der umgerechneten Leistung');
}
console.log('ok B-TPL-03');

// B-TPL-04: Energie-Badge – Wh-Zähler nicht 1000-fach zu groß, kW-Sensor nicht als W.
{
  const name = T.casora_badge_energy.name;
  const body = name.replace(/^\[\[\[/, '').replace(/\]\]\]\s*$/, '');
  const run = (state, unit, dc) => new Function('variables', 'entity', 'states', 'hass', body)(
    {}, { entity_id: 'sensor.x', state: String(state), attributes: { unit_of_measurement: unit, device_class: dc } }, {}, { locale: { language: 'de' } });
  assert.match(run(1500, 'Wh', 'energy'), /1,5 kWh/, 'Wh → kWh');
  assert.match(run(12, 'kWh', 'energy'), />12 kWh</, 'kWh bleibt');
  assert.match(run(2.5, 'kW', 'power'), /2,5 kW/, 'kW-Sensor → 2,5 kW');
  assert.match(run(800, 'W', 'power'), />800 W</, 'W bleibt');
}
console.log('ok B-TPL-04');

// B-JS-03: FBH-/Thermostat-Popup – Einheit und Standardbereich aus HA (°F), nicht fest °C / 5…30.
{
  const src = mod('03-popups.js');
  const a = src.indexOf('(function () {\n  if (window._casoraFbh) return;');
  const b = src.indexOf('\n})();', a);
  const load = (unit) => {
    const w = { addEventListener() {}, _casoraUI: { tokens: { font: 'x', ink: '#000', ink2: '#111', ink3: '#222' } } };
    const doc = { querySelector: () => ({ hass: { config: { unit_system: { temperature: unit } } } }) };
    new Function('window', 'document', src.slice(a, b + 6))(w, doc);
    return w._casoraFbh;
  };
  const F = load('°F');
  const states = { 'climate.bad': { state: 'heat', attributes: { temperature: 70, current_temperature: 68 } } };
  // At the target the status says „Bereit“ (V5, 14.11.2026); the unit shows where the line names a temperature.
  assert.equal(F.status({ id: 'climate.bad' }, states), 'Bereit');
  assert.equal(F.status({ id: 'climate.bad' }, { 'climate.bad': { state: 'auto', attributes: { temperature: 70 } } }), 'Automatik · 70,0 °F');
  const html = F.stepper(['climate.bad'], 70, {}, 'Ziel', true);
  assert.ok(html.includes('<span> °F</span>') && !html.includes('°C'), 'Stepper in °F');
  const bar = JSON.parse(html.match(/data-fb-bar="([^"]+)"/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual([bar.lo, bar.hi], [41, 86], 'Standardbereich in °F');
  assert.ok(load('°C').stepper(['climate.bad'], 21, {}, 'Ziel', true).includes('<span> °C</span>'), '°C bleibt °C');
}
console.log('ok B-JS-03');

// B-JS-04: Aquarium, 3D-Drucker, Auto-Außentemperatur, Lüften, Netzwerk-Temperatur – Einheit des
// Sensors bzw. von HA; fest eingebautes „ °C“ nur noch als Rückfall.
for (const f of ['02-devices.js', '03-popups.js', '05-standard-medien.js', '05-weich-mehr.js']) {
  const bad = mod(f).split('\n').filter((l) => /' °C'|'°C',|<span> °C</.test(l) && !/\|\| '°C'/.test(l));
  assert.deepEqual(bad, [], f + ': fest eingebautes °C');
}
{
  const src = mod('03-popups.js');
  assert.ok(src.includes("outUnit: unit('aussentemperatur') || '°C'") && src.includes("fmtN(r.out, 1) + ' ' + (r.outUnit || '°C')"), 'Auto: Außentemperatur mit Einheit');
}
console.log('ok B-JS-04');

// B-JS-05: Kosten bei Haushaltsgeräten in der Währung von Home Assistant, nicht immer Euro.
{
  const src = mod('02-devices.js');
  const m = src.match(/  var eur = function \(n\) \{[\s\S]*?\n  \};/);
  assert.ok(m, 'eur gefunden');
  const make = (cur) => new Function('window', 'document', m[0] + ' return eur;')({}, { querySelector: () => ({ hass: { config: { currency: cur } } }) });
  assert.match(make('CHF')(0.42), /CHF/);
  assert.match(make(undefined)(0.42), /€/);
  assert.match(make('XXXX-kaputt')(0.42), /€/, 'unbekannte Währung → Euro');
}
console.log('ok B-JS-05');

// B-TPL-08: Wetter-Popup – Niederschlag in precipitation_unit, Windrichtung auf Englisch NE/SE.
{
  const c = tpl('casora_weather');
  assert.ok(!/\) \+ ' mm' :/.test(c) && (c.match(/precipitation_unit \|\| 'mm'/g) || []).length === 2, 'Niederschlag mit Einheit');
  const wd = c.match(/const WD = [\s\S]*?\n    \|\| \[[^\]]+\];/);
  assert.ok(wd, 'WD je Sprache');
  const dir = (lang, deg) => new Function('hass', wd[0] + ' return WD[Math.round(' + deg + ' / 45) % 8];')({ locale: { language: lang } });
  assert.equal(dir('en', 45), 'NE'); assert.equal(dir('en', 135), 'SE'); assert.equal(dir('de', 45), 'NO');
  assert.equal(dir('es', 225), 'SO'); assert.equal(dir('es', 270), 'O'); assert.equal(dir('fr', 270), 'W');
}
console.log('ok B-TPL-08');

// B-TPL-03/04 (Nachtrag): Energie-Gruppenbadge und Weich-Energie-Popup rechnen kW → W.
{
  const name = T.casora_badge_energy_group.name;
  assert.ok(name.includes('const power = eid ? _toW(eid) : _sum;'), 'Gruppenbadge: einzelner Sensor über _toW');
  const run = (state, unit) => new Function('variables', 'entity', 'states', 'hass', name.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, ''))(
    { entity_power: 'sensor.p' }, { entity_id: 'sensor.p' }, { 'sensor.p': st(state, unit) }, { locale: { language: 'de' } });
  assert.match(run(2.5, 'kW'), /2,5 kW/);
  assert.match(run(442, 'W'), /442 W/);
  const w = mod('05-weich-mehr.js');
  assert.ok(w.includes('var p = watt(states, C.home), grid = watt(states, C.grid);'), 'Weich-Popup: Leistung über watt()');
}
console.log('ok B-TPL-03/04 Nachtrag');
