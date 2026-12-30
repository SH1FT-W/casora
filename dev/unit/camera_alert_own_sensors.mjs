// @deckt: custom_components/casora/scripts/casora-core.js#casoraCameraAlert
// #399: the cameras line of the security badge (and the phone's „Kameras“ tile) stayed „Ruhig“ while a Reolink camera
// saw a person: only event.* entities and the listed triggers counted, never the camera's own binary sensors.
// Also the doorbell tile: two minutes after a ring, whoever is at the door now goes first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadCameraAlert } from './_detection_rule.mjs';

loadCameraAlert();
const realNow = Date.now;
let now = realNow();
Date.now = () => now;
const iso = (ms) => new Date(ms).toISOString();
const cam = 'camera.zoom', motion = 'binary_sensor.zoom_motion', person = 'binary_sensor.zoom_person', ring = 'binary_sensor.zoom_visitor';
const hass = { entities: { [cam]: { device_id: 'd' }, [motion]: { device_id: 'd' }, [person]: { device_id: 'd', translation_key: 'person' },
  [ring]: { device_id: 'd', translation_key: 'visitor' } } };
const st = (s, at) => ({ state: s, last_changed: iso(at), attributes: {} });
const states = { [cam]: { state: 'idle', attributes: {} }, [motion]: st('off', now - 9e6), [person]: st('off', now - 9e6), [ring]: st('off', now - 9e6) };
window.casoraCamDetectIds = (h, id) => (id === cam ? [ring, motion, person] : []);
window.casoraIsDoorbell = (h, id) => id === ring;
window._casoraKlingel = { kindOf: (k) => (k === 'person' ? 'person' : null), label: () => 'Person' };
const alert = (ringOnly) => window.casoraCameraAlert(hass, states, [cam], 5, null, ringOnly);
const fresh = () => { delete window._casoraListedCameraAlerts; };

window.CASORA_SETTINGS = {};
assert.equal(alert(), '', 'nothing detected: no alert');
states[motion] = st('on', now);
assert.equal(alert(), 'Bewegung erkannt', 'the own motion sensor counts');
now += 3000; states[person] = st('on', now);
assert.equal(alert(), 'Person erkannt', 'a person says more than motion');
now += 60000; states[motion] = st('off', now); states[person] = st('off', now);
assert.equal(alert(), 'Person erkannt', 'it stays for the window after the detection');
now += 6 * 60000;
assert.equal(alert(), '', 'and is gone after it');
fresh(); states[motion] = st('off', now - 1000);
assert.equal(alert(), '', 'a sensor only seen off is no detection');
states[ring] = st('on', now);
assert.equal(alert(), 'Hat geklingelt', 'the ring of a doorbell that has no event entity');
states[ring] = st('off', now);
fresh(); states[motion] = st('on', now);
assert.equal(alert(true), '', 'the plain camera tile shows rings only, as before');
window.CASORA_SETTINGS = { cameras: [{ entity_id: cam, detection_triggers: ['binary_sensor.other'] }] };
assert.equal(alert(), '', 'listed triggers stay the only ones of their camera');
Date.now = realNow;

// The doorbell tile's text (24-klingel.js): the ring for 2 min., then a live detection goes first.
const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/24-klingel.js', import.meta.url), 'utf8');
const a = src.indexOf('  // The tile shows the ring itself'), b = src.indexOf('\n  };', src.indexOf('  KL.tileText = function', a)) + 5;
const KL = { label: () => 'Person', ago: () => 'vor 4 Min.' };
new Function('KL', 'FRESH', 'clock', 'who', src.slice(a, b))(KL, 120000, () => '14:23', () => 'Person erkannt');
const T = 1e9;
assert.equal(KL.tileText({ ring: T - 60000, live: ['person'] }, T), 'Hat geklingelt');
assert.equal(KL.tileText({ ring: T - 240000, live: [] }, T), 'Geklingelt · vor 4 Min.');
assert.equal(KL.tileText({ ring: T - 240000, live: ['person'] }, T), 'Person erkannt', 'a person at the door after 4 min.');
// The gear: the badge's popup and the phone's derived tile lead to the security badge.
const tpl = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url)));
assert.equal(tpl.casora_badge_camera_group.tap_action.casora_popup.gear, 'badge:security');
const gear = new Function('variables', tpl.casora_cameras.tap_action.casora_popup.gear.replace(/^\[\[\[|\]\]\]\s*$/g, ''));
assert.equal(gear({ casora_derived: 'cameras' }), 'badge:security');
assert.equal(gear({}), undefined, 'a tile set by hand keeps its own editor');
console.log('camera_alert_own_sensors: ok');
