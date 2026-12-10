// #308 (second round, 10.12.2026): the energy popup looked as if a layer lay over the flow and its circles took no
// tap, "at random". Cause: the house sensor of the tile was unavailable for a moment; the stage then became inert
// (.hui-stage.na: half opacity, no pointer events) and the big number a dash, although the flow under it still had
// every value (solar, grid, battery, the house derived from them).
// Expected: while a sensor of the flow has a value the stage is not inert, and the number is the one of the flow's
// house circle (when that is known); inert as before only when the flow's sensors are gone as well, and in a popup
// without a flow (one sensor, its chart) when that sensor is unavailable.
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

// Nothing has a value (the whole plant offline): the dash and inert, as before.
const none = Object.fromEntries(Object.keys(states).map((id) => [id, st('unavailable')]));
E.stage3(C, none, hass);
assert.equal(got.value, '—');
assert.equal(got.state, 'na');
// One sensor of the flow is enough for a live stage.
E.stage3(C, { ...none, 'sensor.solar_b': st(45) }, hass);
assert.equal(got.state, null);

// The reporter's kind of house: two solar inputs, two batteries and the grid from HA's energy settings. There an
// unavailable solar or battery sensor counts as 0 W in the flow (a sleeping inverter, #44), so with every sensor gone
// the flow's house would be „0 W“: the number stays a dash then, and comes back with the first sensor that has a value.
const FH = { solar: ['sensor.solar_a', 'sensor.solar_b'], solarHa: true, batHa: ['sensor.bat_a', 'sensor.bat_b'], gridHa: ['sensor.grid'],
  socs: [{ id: 'sensor.soc_a' }, { id: 'sensor.soc_b' }], home: 'sensor.home', has: { solar: true, battery: true, grid: true, co2: false } };
const sh = { 'sensor.solar_a': st(100), 'sensor.solar_b': st(45), 'sensor.bat_a': st(-100), 'sensor.bat_b': st(-45), 'sensor.grid': st(244),
  'sensor.soc_a': st(20, '%'), 'sensor.soc_b': st(24, '%'), 'sensor.home': st('unavailable') };
const CH = { home: 'sensor.home', fs: FH };
E.stage3(CH, sh, hass);
assert.equal(got.value + ' ' + got.unit, '244 W', 'settings: the house from grid, solar and both batteries');
assert.equal(got.state, null);
// One battery and one solar input gone: the rest still adds up (solar 45 W into battery B, the grid to the house).
E.stage3(CH, { ...sh, 'sensor.bat_a': st('unavailable'), 'sensor.solar_a': st('unavailable') }, hass);
assert.equal(got.value + ' ' + got.unit, '244 W');
// The grid gone as well: a house with a grid is not known without it (the flow would say 0 W: all solar goes into
// the batteries).
E.stage3(CH, { ...sh, 'sensor.grid': st('unavailable') }, hass);
assert.equal(got.value, '—', 'house and grid gone: a dash');
assert.equal(got.state, null);
// An island (no grid in the settings): solar and the batteries are the house.
const FI = { ...FH, gridHa: undefined, has: { solar: true, battery: true, grid: false, co2: false } };
E.stage3({ home: 'sensor.home', fs: FI }, { ...sh, 'sensor.solar_a': st(300), 'sensor.bat_a': st(0), 'sensor.bat_b': st(50) }, hass);
assert.equal(got.value + ' ' + got.unit, '395 W', 'island: solar 345 W and 50 W from the battery');
E.stage3({ home: 'sensor.home', fs: FI }, Object.fromEntries(Object.keys(sh).map((id) => [id, st('unavailable')])), hass);
assert.equal(got.value, '—', 'island with every sensor gone: a dash');
assert.equal(got.state, 'na');
const dead = Object.fromEntries(Object.keys(sh).map((id) => [id, st('unavailable')]));
assert.equal(E.flowE1Model(E.flowValues(FH, dead)).nodes.home.w, 0, 'the flow itself reads sleeping sources as 0 W');
E.stage3(CH, dead, hass);
assert.equal(got.value, '—', 'every sensor gone: a dash, not 0 W');
assert.equal(got.state, 'na', 'every sensor gone: inert');
E.stage3(CH, { ...dead, 'sensor.grid': st(520) }, hass);
assert.equal(got.value + ' ' + got.unit, '520 W', 'the first sensor back: the number is back');
// A sensor of the house missing altogether (removed, not yet loaded): like one without a value.
const gone = { ...sh }; delete gone['sensor.home'];
E.stage3(CH, gone, hass);
assert.equal(got.value + ' ' + got.unit, '244 W');
assert.equal(got.state, null);

// Without a flow the stage is that one sensor: inert while it is unavailable, as before.
E.stage3({ home: 'sensor.home' }, { 'sensor.home': st('unavailable') }, hass);
assert.equal(got.state, 'na');
assert.equal(got.value, '—');
E.stage3({ home: 'sensor.home' }, { 'sensor.home': st(310) }, hass);
assert.equal(got.state, null);
assert.equal(got.value + ' ' + got.unit, '310 W');

console.log('energy_stage_house_offline: ok');
