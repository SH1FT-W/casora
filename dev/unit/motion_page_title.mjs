// @deckt: custom_components/casora/scripts/local/18-ziele.js#openMeasure,_casoraZiele
// #399: a doorbell's motion and person sensors (both motion class) opened sensor pages titled only „Doorbell“. The
// title keeps the sensor's own name when its device has more than one motion-class sensor (Z.motionSiblings);
// a device with one motion sensor keeps the device as title (r530). Browser check: r399_doorbell_sensor_titles.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/18-ziele.js', import.meta.url), 'utf8');
const a = src.indexOf('  var MOTION_DC = /^(motion|occupancy|presence)$/;');
const b = src.indexOf('  Z.motionSiblings = function (h, id) {');
assert.ok(a > 0 && b > a, 'Z.motionSiblings is defined in 18-ziele.js');
const body = src.slice(a, src.indexOf('\n  };', b) + 5);
const Z = {};
const reg = (h, id) => ((h && h.entities) || {})[id] || {};
new Function('Z', 'reg', body)(Z, reg);

const st = (dc) => ({ state: 'off', attributes: dc ? { device_class: dc } : {} });
const h = {
  states: {
    'binary_sensor.bell_motion': st('motion'), 'binary_sensor.bell_person': st('motion'), 'binary_sensor.bell_visitor': st(null),
    'binary_sensor.bell_pet': st('motion'), 'binary_sensor.hall_motion': st('occupancy'), 'sensor.hall_lux': st('illuminance'),
    'binary_sensor.loose': st('motion'),
  },
  entities: {
    'binary_sensor.bell_motion': { device_id: 'bell' }, 'binary_sensor.bell_person': { device_id: 'bell' },
    'binary_sensor.bell_visitor': { device_id: 'bell' }, 'binary_sensor.bell_pet': { device_id: 'bell', hidden_by: 'user' },
    'binary_sensor.hall_motion': { device_id: 'hall' }, 'sensor.hall_lux': { device_id: 'hall' },
    'binary_sensor.loose': {},
  },
};
assert.equal(Z.motionSiblings(h, 'binary_sensor.bell_motion'), 2, 'doorbell: motion and person (hidden pet and visitor without class do not count)');
assert.equal(Z.motionSiblings(h, 'binary_sensor.bell_person'), 2);
assert.equal(Z.motionSiblings(h, 'binary_sensor.hall_motion'), 1, 'one motion sensor on its device');
assert.equal(Z.motionSiblings(h, 'binary_sensor.bell_visitor'), 0, 'not a motion-class sensor');
assert.equal(Z.motionSiblings(h, 'sensor.hall_lux'), 0);
assert.equal(Z.motionSiblings(h, 'binary_sensor.loose'), 0, 'no device');
// openMeasure uses it: with siblings the device does not become the title.
assert.ok(/if \(devT && Z\.motionSiblings\(h, id\) > 1\) \{/.test(src), 'openMeasure keeps the sensor name with motion siblings');
console.log('motion_page_title: ok');
