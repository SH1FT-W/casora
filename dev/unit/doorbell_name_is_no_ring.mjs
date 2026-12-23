// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraRings,casoraIsDoorbell custom_components/casora/scripts/casora-core.js#casoraCameraAlert
// #399: a camera called "Doorbell" gives every sensor an ID starting with "doorbell_". Motion on it was shown and
// reported as "Hat geklingelt" (tile, badge, bell). The device's own name does not count, only what follows it.
//   node dev/unit/doorbell_name_is_no_ring.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadCameraAlert } from './_detection_rule.mjs';

const finder = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/00-finder.js', import.meta.url), 'utf8');
globalThis.document = { querySelector: () => null, addEventListener() {}, head: { appendChild() {} }, createElement: () => ({ style: {} }) };
globalThis.addEventListener = () => {};
new Function(finder)();
loadCameraAlert();

const now = Date.now();
const cam = 'camera.doorbell_fluent';
const reg = {}, states = {};
const add = (id, tk, dc, dev = 'd1') => { reg[id] = { device_id: dev, translation_key: tk, platform: 'casora_mock' };
  states[id] = { entity_id: id, state: 'off', last_changed: new Date(now - 3600000).toISOString(), attributes: { device_class: dc, friendly_name: id } }; };
add(cam, 'sub'); states[cam].state = 'idle';
add('binary_sensor.doorbell_bewegung', undefined, 'motion');
add('binary_sensor.doorbell_person', 'person');
add('binary_sensor.doorbell_person_occupancy', undefined, 'occupancy');
add('binary_sensor.doorbell_besucher', 'visitor');
add('binary_sensor.doorbell_doorbell', undefined, 'occupancy');
add('event.doorbell_ding', undefined);
add('event.doorbell_motion', undefined, 'motion');
const hass = { states, entities: reg, devices: { d1: { name: 'Doorbell' } } };

for (const [id, want] of [['binary_sensor.doorbell_bewegung', false], ['binary_sensor.doorbell_person', false],
  ['binary_sensor.doorbell_person_occupancy', false], ['event.doorbell_motion', false],
  ['binary_sensor.doorbell_besucher', true], ['binary_sensor.doorbell_doorbell', true], ['event.doorbell_ding', true]]) {
  assert.equal(window.casoraRings(hass, id), want, id);
  // The same without the device in the registry (name unknown).
  assert.equal(window.casoraRings({ ...hass, devices: {} }, id), want, id + ' without a device name');
}
assert.equal(window.casoraIsDoorbell(hass, 'binary_sensor.doorbell_person_occupancy'), false, 'a person is no press');
assert.equal(window.casoraIsDoorbell(hass, 'binary_sensor.doorbell_doorbell'), true, 'the button is');
// Words that only contain "ding".
add('binary_sensor.building_motion', undefined, 'motion', 'd2');
add('event.building_gate', undefined, undefined, 'd2');
assert.equal(window.casoraRings(hass, 'event.building_gate'), false, 'building is no ding');

// Listed as a detection trigger: the tile and badge name the detection, not a ring.
window.CASORA_SETTINGS = { cameras: [{ entity_id: cam, detection_triggers: ['binary_sensor.doorbell_bewegung', 'binary_sensor.doorbell_person'] }] };
const alert = () => window.casoraCameraAlert(hass, states, [cam], 5);
alert();
states['binary_sensor.doorbell_bewegung'] = { ...states['binary_sensor.doorbell_bewegung'], state: 'on', last_changed: new Date().toISOString() };
const word = alert();
assert.ok(word && !/geklingelt/.test(word), 'motion reads as a detection: ' + word);
console.log('doorbell_name_is_no_ring: ok');
