// #308 (second round, 10.12.2026): the energy popup looked as if a layer lay over the flow and its circles took no
// tap, "at random". Cause: the house sensor of the tile was unavailable for a moment; the stage then became inert
// (.hui-stage.na: half opacity, no pointer events) and the big number a dash, although the flow under it still had
// every value (solar, grid, battery, the house derived from them).
// Expected: with the flow as the stage it is never inert, and the number is the one of the flow's house circle; a
// popup without a flow (one sensor, its chart) stays inert when that sensor is unavailable.
//   node dev/unit/energy_stage_house_offline.mjs
// @deckt: custom_components/casora/scripts/local/05-weich-mehr.js#_casoraSoftEnergy
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
globalThis.window = globalThis;
new Function(read('custom_components/casora/scripts/local/05-weich-mehr.js'))();
const E = window._casoraSoftEnergy;
assert.equal(typeof E.stage3, 'function');

let got = null;
window._casoraUI = { stage: (kind, o) => { got = o; return 'S'; } };
// The flow's HTML needs a document; the stage's own options are what is checked here.
E.flow = () => '';
const hass = { locale: { language: 'de' }, language: 'de' };
const st = (v, u) => ({ state: String(v), attributes: { unit_of_measurement: u || 'W' } });
const F = { solar: ['sensor.solar_a', 'sensor.solar_b'], grid: 'sensor.grid', chg: 'sensor.charge', dis: 'sensor.discharge',
  soc: 'sensor.soc', home: 'sensor.home', has: { solar: true, battery: true, grid: true, co2: false } };
const states = { 'sensor.solar_a': st(100), 'sensor.solar_b': st(45), 'sensor.grid': st(244), 'sensor.charge': st(145),
  'sensor.discharge': st(0), 'sensor.soc': st(22, '%'), 'sensor.home': st(244) };
const C = { home: 'sensor.home', fs: F };

// The house sensor has a value: its number, the stage is live.
E.stage3(C, states, hass);
assert.equal(got.value + ' ' + got.unit, '244 W');
assert.equal(got.state, null);

// Unavailable (and unknown): the flow's house value (grid 244 W to the house, solar 145 W into the battery).
for (const dead of ['unavailable', 'unknown']) {
  const s2 = { ...states, 'sensor.home': st(dead) };
  assert.equal(E.flowE1Model(E.flowValues(F, s2)).nodes.home.w, 244, 'the flow derives the house');
  E.stage3(C, s2, hass);
  assert.equal(got.state, null, dead + ': the stage with the flow is not inert');
  assert.equal(got.value + ' ' + got.unit, '244 W', dead + ': the number of the house circle');
}

// Nothing has a value: the dash, still not inert (the circles open their sensors).
const none = Object.fromEntries(Object.keys(states).map((id) => [id, st('unavailable')]));
E.stage3(C, none, hass);
assert.equal(got.value, '—');
assert.equal(got.state, null);

// Without a flow the stage is that one sensor: inert while it is unavailable, as before.
E.stage3({ home: 'sensor.home' }, { 'sensor.home': st('unavailable') }, hass);
assert.equal(got.state, 'na');
assert.equal(got.value, '—');
E.stage3({ home: 'sensor.home' }, { 'sensor.home': st(310) }, hass);
assert.equal(got.state, null);
assert.equal(got.value + ' ' + got.unit, '310 W');

console.log('energy_stage_house_offline: ok');
