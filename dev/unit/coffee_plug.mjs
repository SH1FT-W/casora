// Coffee machine tile with an optional hand-picked smart plug (25-coffee.js): the plug replaces the machine's own
// power switch everywhere the tile uses it (header switch, icon tap, hold menu, switching on before a drink).
// Devices and names are invented.
//   node dev/unit/coffee_plug.mjs
// @deckt: custom_components/casora/scripts/local/25-coffee.js#find,of,hold,start
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.localStorage = { getItem: () => null, setItem() {} };
new Function(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/25-coffee.js', import.meta.url), 'utf8'))();
const K = window._casoraCoffee;

const entities = {}, states = {};
const add = (id, state, { key = null, platform = 'home_connect', dev = 'd', attrs = {} } = {}) => {
  entities[id] = { entity_id: id, platform, device_id: dev, translation_key: key, entity_category: null };
  states[id] = { entity_id: id, state: String(state), attributes: attrs, last_changed: new Date().toISOString() };
};
const set = (id, v) => { states[id] = Object.assign({}, states[id], { state: String(v) }); };
const hass = (calls) => ({ states, entities, devices: {}, areas: {}, services: {}, callService: (d, sv, data) => { (calls || []).push([d, sv, data]); return Promise.resolve(); } });

const P = 'consumer_products_coffee_maker_program_beverage_';
const PROGS = [P + 'espresso', P + 'coffee'];
const M = 'sensor.testbarista_operation_state', SW = 'switch.testbarista_power', PLUG = 'switch.kaffeemuehle_steckdose';
add(SW, 'on', { key: 'power' });
add(M, 'ready', { key: 'operation_state', attrs: { device_class: 'enum' } });
add('select.testbarista_active_program', 'unknown', { key: 'active_program', attrs: { options: PROGS } });
add('select.testbarista_selected_program', PROGS[0], { key: 'selected_program', attrs: { options: PROGS } });
add('binary_sensor.testbarista_remote_start', 'on', { key: 'remote_start' });
add(PLUG, 'on', { platform: 'casora_mock', dev: 'plugdev' });
const H = hass();
const status = (plug) => { const c = K.find(H, M, plug); return [c, K.status(c, states)]; };
const head = (variables) => window._casoraHeadSwitchHooks
  .map((f) => f({ _config: { template: ['casora_coffee'], variables }, _stateObj: { entity_id: M } }, H)).find(Boolean);

// No plug (or the tile's own entity, or empty): exactly today's behaviour.
assert.equal(K.find(H, M).power, SW);
assert.equal(K.find(H, M, '').power, SW);
assert.equal(K.find(H, M, M).power, SW);
assert.deepEqual(head({}).entities, [SW]);
assert.deepEqual(head(undefined).entities, [SW]);
assert.equal(K.hold(H, M)[0].entity, SW);

// Plug set: it is the machine's power, and the plain lookup stays untouched (two tiles on one machine).
const plain = K.find(H, M), plugged = K.find(H, M, PLUG);
assert.equal(plugged.power, PLUG);
assert.equal(K.find(H, M).power, SW);
assert.notEqual(plain, plugged);
assert.equal(K.find(H, M, PLUG), plugged, 'cached per entity and plug');
assert.equal(plugged.anchor, plain.anchor);

// Header switch, icon tap, hold menu.
assert.deepEqual(head({ plug_entity: PLUG }).entities, [PLUG]);
assert.equal(K.iconService(...status(PLUG)), 'switch.turn_off');
const act = K.hold(H, M, PLUG)[0];
assert.deepEqual([act.t, act.svc, act.entity], ['Ausschalten', 'switch.turn_off', PLUG]);

// Tile status follows the plug: off plug + unavailable machine = "Aus", not offline; the memo is per plug too.
set(SW, 'unavailable'); set(M, 'unavailable');
let [c, s] = status(PLUG);
set(PLUG, 'off');
[c, s] = status(PLUG);
assert.equal(s.st, 'aus'); assert.equal(K.tileText(s), 'Aus');
assert.equal(K.of({ entity_id: M }, H, states, PLUG).st, 'aus');
assert.equal(K.of({ entity_id: M }, H, states).st, 'offline', 'tile without plug is unchanged');
assert.equal(K.iconService(c, s), 'switch.turn_on');
assert.equal(K.hold(H, M, PLUG)[0].svc, 'switch.turn_on');

// Plug unavailable: no icon tap, no hold on/off entry.
set(PLUG, 'unavailable');
[c, s] = status(PLUG);
assert.equal(K.iconService(c, s), null);
assert.ok(!K.hold(H, M, PLUG).some((x) => x.key === 'act'));

// Drink start switches the plug on first.
set(SW, 'on'); set(M, 'ready'); set(PLUG, 'off');
const calls = [];
const h2 = hass(calls);
await K.start(h2, K.find(h2, M, PLUG), PROGS[0], { wait: 30, step: 5, states: () => states });
assert.deepEqual(calls[0], ['switch', 'turn_on', { entity_id: PLUG }]);

// Popup: its clicks (start, via the registered hook) use the plug the popup was built with, else the machine switch.
globalThis.document = { querySelector: (q) => (q === 'home-assistant' ? { hass: hp } : null) };
globalThis.history = { pushState() {} };
window._casoraSoftKit = {}; window._casoraUI = {};
set(PLUG, 'off'); set(SW, 'off'); set(M, 'inactive');
const pcalls = [], hp = hass(pcalls);
let skew = 0;
const realNow = Date.now;
Date.now = () => realNow() + skew;
const click = async (plug) => {
  pcalls.length = 0; skew += 10000; // past the double-start guard
  try { K.popup({ entity_id: M }, states, hp, plug); } catch (e) { /* only the stub UI is missing; the plug is kept first */ }
  window._casoraMiHooks.forEach((f) => f('coffee-start:' + M + '|' + PROGS[0]));
  await new Promise((r) => setTimeout(r, 20));
  const on = pcalls.find((x) => x[1] === 'turn_on');
  window._casoraMiHooks.forEach((f) => f('coffee-unwait:' + M)); // stop the wait for "ready"
  await new Promise((r) => setTimeout(r, 1100));
  return on;
};
assert.deepEqual(await click(PLUG), ['switch', 'turn_on', { entity_id: PLUG }], 'popup with plug starts via the plug');
assert.deepEqual(await click(null), ['switch', 'turn_on', { entity_id: SW }], 'popup without plug: machine switch');
console.log('PASS coffee_plug');
