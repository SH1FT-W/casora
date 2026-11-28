// @deckt: dashboards/casora/button_card_templates.json#casora_camera,dashboards/casora/button_card_templates.json#casora_camera_alert_helper
// The plain camera tile of a camera without listed triggers shows "Hat geklingelt" after a doorbell press of its
// own device: a Ring-style event (device class doorbell or the name rule) or a binary sensor that the shared
// window.casoraIsDoorbell rule accepts (Reolink visitor sensor, mock platform included, or an occupancy sensor
// with a doorbell-like name; a binary sensor with only device class doorbell does not ring). The sensor going
// off is no new ring. Offline, Aus and Zeichnet auf are not replaced, "Kein Bild" is. Motion, unrelated
// entities and other cameras show nothing.
//   node dev/unit/camera_unlisted_ring.mjs
import assert from 'node:assert/strict';
import './_detection_rule.mjs';
import fs from 'node:fs';

const templates = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url)));
globalThis.window = globalThis;
globalThis.document = { documentElement: {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => (name === '--casora-tile-fallback-name' ? '1' : '') });
// The shared doorbell rule of the bell rows and the Studio list: the real 00-finder.js (window.casoraIsDoorbell).
new Function(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/00-finder.js', import.meta.url), 'utf8'))();
assert.equal(typeof window.casoraIsDoorbell, 'function', 'the finder exposes the shared doorbell rule');
const realNow = Date.now;
let now = Date.parse('2026-01-01T12:00:00Z');
Date.now = () => now;
const pending = [];
globalThis.setTimeout = (fn, delay) => pending.push({ fn, at: now + delay });
globalThis.clearTimeout = () => {};

const helper = (name) => {
  const own = templates[name]?.variables?.casora_camera_alert_helper;
  if (own) return own.value;
  for (const parent of templates[name]?.template || []) { const v = helper(parent); if (v) return v; }
  return null;
};
const render = new Function('hass', 'states', 'entity', 'variables', templates.casora_camera.state_display.trim().slice(3, -3));

const camera = 'camera.testgarten_view';
const idle = { entity_id: camera, state: 'idle' };
const iso = (t) => new Date(t).toISOString();
const MIN = 60000;
const RING = 'Hat geklingelt';

// One tile on a fresh house: the helper's per-sensor memory and the settings start empty.
const tile = (entities, states, cameras = []) => {
  delete window.casoraCameraAlert;
  delete window._casoraListedCameraAlerts;
  new Function('hass', 'states', 'entity', 'variables', helper('casora_camera').trim().slice(3, -3))({}, {}, {}, {});
  window.CASORA_SETTINGS = { cameras };
  const hass = { states, entities: { [camera]: { device_id: 'dev_cam' }, ...entities } };
  const card = { _hcPic: true, _hcAt: now, isConnected: true, addController() {}, requestUpdate() {} };
  return (entity = idle) => render.call(card, hass, states, entity, { alert_window_minutes: 5 });
};

// Ring style: an event entity on the camera's device.
for (const [name, id, attributes] of [
  ['device class, name does not match', 'event.testgarten_klingel', { device_class: 'doorbell' }],
  ['name rule, no device class', 'event.testring_ding', {}],
]) {
  const states = { [id]: { state: 'unknown', attributes } };
  const show = tile({ [id]: { device_id: 'dev_cam' } }, states);
  assert.notEqual(show(), RING, `${name}: quiet before the ring`);
  states[id] = { state: iso(now), attributes };
  assert.equal(show(), RING, `${name}: shows the alert after a ring`);
  now += 4 * MIN;
  assert.equal(show(), RING, `${name}: still inside the window`);
  now += 2 * MIN;
  assert.notEqual(show(), RING, `${name}: restores the state text after expiry`);
  assert.equal(show(), 'Online', `${name}: the current state text`);
  now = Date.parse('2026-01-01T12:00:00Z');
}

// Reolink style: a binary sensor on the camera's device that the shared doorbell rule accepts.
for (const [name, entry, attributes] of [
  ['visitor rule (Reolink)', { platform: 'reolink', translation_key: 'visitor' }, {}],
  ['visitor rule (mock platform)', { platform: 'casora_mock', translation_key: 'visitor' }, {}],
  ['occupancy with a doorbell name', {}, { device_class: 'occupancy' }],
]) {
  const id = 'binary_sensor.testbinklingel_ding';
  const states = { [id]: { state: 'off', last_changed: iso(now - 600000), attributes } };
  const show = tile({ [id]: { device_id: 'dev_cam', ...entry } }, states);
  assert.notEqual(show(), RING, `${name}: quiet while off`);
  now += 10 * MIN; // outside HA's start window
  states[id] = { state: 'off', last_changed: iso(now - 1000), attributes };
  show();
  states[id] = { state: 'on', last_changed: iso(now), attributes };
  assert.equal(show(), RING, `${name}: shows the alert while pressed`);
  now += 3000;
  states[id] = { state: 'off', last_changed: iso(now), attributes };
  assert.equal(show(), RING, `${name}: the sensor going off keeps the alert`);
  now += 6 * MIN;
  assert.equal(show(), 'Online', `${name}: restores the state text after expiry`);
  states[id] = { state: 'off', last_changed: iso(now), attributes };
  assert.equal(show(), 'Online', `${name}: the sensor going off is not a new ring`);
  now = Date.parse('2026-01-01T12:00:00Z');
}

// Things that must not alert.
{
  const ev = 'event.testring_motion', other = 'event.testgarten_klingel', bin = 'binary_sensor.testgarten_doorbell_name';
  const states = {
    [ev]: { state: iso(now), attributes: {} },
    [other]: { state: iso(now), attributes: { event_type: 'ring' } },
    [bin]: { state: 'off', last_changed: iso(now - 600000), attributes: {} },
    'event.foreign_ding': { state: iso(now), attributes: { device_class: 'doorbell' } },
    // Not a doorbell for the shared rule (bell rows, Studio list): a binary sensor with only the device class.
    'binary_sensor.testgarten_klingel': { state: 'off', last_changed: iso(now - 600000), attributes: { device_class: 'doorbell' } },
  };
  const show = tile({
    [ev]: { device_id: 'dev_cam' }, [other]: { device_id: 'dev_cam' }, [bin]: { device_id: 'dev_cam' },
    'event.foreign_ding': { device_id: 'dev_other' }, 'binary_sensor.testgarten_klingel': { device_id: 'dev_cam' },
  }, states);
  show();
  now += 10 * MIN;
  states[bin] = { state: 'on', last_changed: iso(now), attributes: {} };
  states[ev] = { state: iso(now), attributes: {} };
  states['binary_sensor.testgarten_klingel'] = { state: 'on', last_changed: iso(now), attributes: { device_class: 'doorbell' } };
  assert.equal(show(), 'Online', 'motion, a classless event, a binary sensor named like a bell, a binary sensor with only the device class doorbell (the shared rule does not count it) and a doorbell of another device show nothing');
  now = Date.parse('2026-01-01T12:00:00Z');
}

// State line precedence.
{
  const id = 'event.testgarten_klingel', attributes = { device_class: 'doorbell' };
  const states = { [id]: { state: iso(now), attributes } };
  const show = tile({ [id]: { device_id: 'dev_cam' } }, states);
  assert.equal(show({ entity_id: camera, state: 'unavailable' }), 'Offline', 'Offline is not replaced');
  assert.equal(show({ entity_id: camera, state: 'off' }), 'Aus', 'Aus is not replaced');
  assert.equal(show({ entity_id: camera, state: 'recording' }), 'Zeichnet auf', 'Zeichnet auf is not replaced');
  const card = { _hcPic: false, isConnected: true, addController() {}, requestUpdate() {} };
  const hass = { states, entities: { [camera]: { device_id: 'dev_cam' }, [id]: { device_id: 'dev_cam' } } };
  assert.equal(render.call(card, hass, states, idle, {}), RING, 'the alert replaces "Kein Bild"');
  states[id] = { state: 'unknown', attributes };
  assert.equal(render.call(card, hass, states, idle, {}), 'Kein Bild', 'without a ring "Kein Bild" stays');
}

// The listed-trigger path of the tile is unchanged: its own triggers decide, not the doorbell of the device.
{
  const id = 'event.testring_ding', trigger = 'binary_sensor.testgarten_person';
  const states = {
    [id]: { state: iso(now), attributes: {} },
    [trigger]: { state: 'off', attributes: { friendly_name: 'Garten Person' } },
  };
  const show = tile({ [id]: { device_id: 'dev_cam' } }, states, [{ entity_id: camera, detection_triggers: [trigger] }]);
  assert.equal(show(), RING, 'a listed camera still shows the ring of its device through the shared helper');
  states[trigger] = { state: 'on', last_changed: iso(now), attributes: { friendly_name: 'Garten Person' } };
  assert.equal(show(), RING, 'ring beats a listed detection as before');
}
// One scan of the entity registry per update, however many entities it holds.
{
  const id = 'binary_sensor.testbinklingel_ding';
  const states = { [id]: { state: 'off', last_changed: iso(now - 600000), attributes: {} } };
  let scans = 0;
  const entities = new Proxy({ [camera]: { device_id: 'dev_cam' }, [id]: { device_id: 'dev_cam', platform: 'reolink', translation_key: 'visitor' } },
    { ownKeys(target) { scans += 1; return Reflect.ownKeys(target); } });
  delete window.casoraCameraAlert;
  new Function('hass', 'states', 'entity', 'variables', helper('casora_camera').trim().slice(3, -3))({}, {}, {}, {});
  window.CASORA_SETTINGS = { cameras: [] };
  const card = { _hcPic: true, _hcAt: now, isConnected: true, addController() {}, requestUpdate() {} };
  render.call(card, { states, entities }, states, idle, { alert_window_minutes: 5 });
  assert.equal(scans, 1, 'the unlisted tile scans the registry once per update');
}
// The existing alert expiry (the helper's per-card timer, #319): sensor.time unusable gives one timer per card that
// ends the alert with its window; a second update replaces it, a usable sensor.time needs no timer.
{
  const id = 'event.testgarten_klingel', attributes = { device_class: 'doorbell' };
  const timers = new Map();
  let next = 1;
  // The real unusable-clock rule of casora-core.js.
  const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
  const from = core.indexOf('window.casoraTimeUnusable = function');
  new Function(core.slice(from, core.indexOf('\n    };', from) + 7))();
  globalThis.setTimeout = (fn, delay) => { timers.set(next, { fn, delay }); return next++; };
  globalThis.clearTimeout = (n) => timers.delete(n);
  for (const [clock, expected] of [[{ state: 'unavailable' }, 1], [{ state: '12:00' }, 0]]) {
    timers.clear();
    const states = { [id]: { state: iso(now - 2 * MIN), attributes }, 'sensor.time': clock };
    const hass = { states, entities: { [camera]: { device_id: 'dev_cam' }, [id]: { device_id: 'dev_cam' } } };
    delete window.casoraCameraAlert;
    new Function('hass', 'states', 'entity', 'variables', helper('casora_camera').trim().slice(3, -3))({}, {}, {}, {});
    window.CASORA_SETTINGS = { cameras: [] };
    const card = { _hcPic: true, _hcAt: now, isConnected: true, addController() {}, requestUpdate() {} };
    assert.equal(render.call(card, hass, states, idle, { alert_window_minutes: 5 }), RING);
    render.call(card, hass, states, idle, { alert_window_minutes: 5 });
    assert.equal(timers.size, expected, `sensor.time ${clock.state}: ${expected} pending timer(s) after two updates`);
    if (expected) assert.equal([...timers.values()][0].delay, MIN, 'the existing timer re-checks within a minute (capped at 60 s)');
  }
}
Date.now = realNow;
console.log('camera_unlisted_ring: ok');
