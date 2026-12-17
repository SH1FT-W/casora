// @deckt: custom_components/casora/scripts/local/57-system.js custom_components/casora/scripts/local/47-media-extra.js#_casoraCamTimeline
// Through button-card's state proxy every read subscribes the card to that entity. The System badge and tile and the
// camera badge (#399) read the whole house for what they show and redrew on every change anywhere (gate: r341, r926).
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + p, import.meta.url), 'utf8');
const old = new Date(Date.now() - 3 * 3600e3).toISOString();
const states = {}, entities = {}, devices = { cam: { name: 'Camera' }, gone: { name: 'Plug' } };
const add = (id, state, attributes = {}, reg = {}) => { states[id] = { entity_id: id, state, attributes, last_changed: old }; entities[id] = reg; };
for (let i = 0; i < 200; i++) add('sensor.other_' + i, '1', {}, { device_id: 'd' + i });
add('update.core', 'on'); add('update.app', 'off');
add('sensor.remote_battery', '8', { device_class: 'battery' });
add('switch.plug', 'unavailable', {}, { device_id: 'gone' });
add('camera.door', 'idle', {}, { device_id: 'cam' });
add('binary_sensor.door_motion', 'off', { device_class: 'motion' }, { device_id: 'cam' });
add('sensor.time', '12:00'); add('sun.sun', 'above_horizon');
const root = { states, entities, devices };
globalThis.window = { addEventListener() {}, CASORA_SETTINGS: {} };
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass: root } : null), addEventListener() {} };
new Function(read('local/57-system.js'))();
const S = window._casoraSystem;

let seen;
const proxied = () => { seen = new Set(); return new Proxy(states, { get: (t, k) => { if (typeof k === 'string') seen.add(k); return t[k]; } }); };
const card = () => { const p = proxied(); return [{ states: p, entities, devices }, p]; };
{
  const [hass, p] = card();
  const s = (S.badgeScan || ((h, st) => S.scan(h, st, {})))(hass, p);
  assert.equal(s.badge, 1, 'the update counts');
  assert.deepEqual([...seen].sort(), ['update.app', 'update.core'], 'the badge watches the updates only');
}
for (const round of ['fresh', 'remembered']) {
  const [hass, p] = card();
  const s = S.scan(hass, p, {});
  assert.deepEqual([s.count.batteries, s.count.offline], [1, 1], 'tile: weak battery and offline device found');
  assert.deepEqual([...seen].sort(), ['sensor.remote_battery', 'sensor.time', 'switch.plug', 'update.app', 'update.core'], 'tile, ' + round);
}
{
  const saved = states['sensor.time']; delete states['sensor.time'];
  const [hass, p] = card(); S.scan(hass, p, {});
  assert.ok(seen.has('sun.sun'), 'without sensor.time the sun brings the next look');
  states['sensor.time'] = saved;
}
{
  // Another house (other registry, e.g. the Studio preview): its own states count.
  const s = S.scan({ states: {}, entities: {}, devices: {} }, {}, {});
  assert.equal(s.hints, 0, 'another house is not mixed with this one');
}
{
  const src = read('local/47-media-extra.js');
  const a = src.indexOf("  var MOTION_DC ="), b = src.indexOf('\n  };', src.indexOf('  C.sources = ')) + 5;
  const sources = new Function('reg', 'var C = {};' + src.slice(a, b) + 'return C.sources;')((h, id) => h.entities[id] || {});
  const [hass] = card();
  assert.deepEqual(sources(hass, 'camera.door'), [{ id: 'binary_sensor.door_motion', kind: 'motion' }]);
  assert.ok([...seen].every((id) => /door/.test(id)), 'the camera badge watches its own device only: ' + seen.size);
}
console.log('badges_watch_own_entities: ok');
