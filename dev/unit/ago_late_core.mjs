// Core late: casora-local.js starts the modules after 15 s even without casora-core.js. A module's
// relative time is then empty instead of throwing, and core's casoraAgo takes over when it arrives.
//   node dev/unit/ago_late_core.mjs
import assert from 'node:assert/strict';
import { loadLocal } from './lib/local_env.mjs';
import { loadCoreAgo } from './lib/core_clock.mjs';

const window = loadLocal('00-finder.js');   // the first module casora-local.js runs
for (const f of ['15-person.js', '23-frigate.js', '24-klingel.js', '42-co.js', '47-media-extra.js', '50-smart-meter.js']) loadLocal(f);

const past = () => Date.now() - 5 * 60000;
const st = (state, attributes) => ({ state, attributes, last_changed: new Date(past()).toISOString() });
const hass = {
  states: { 'sensor.x1': st('4', { device_class: 'carbon_monoxide' }), 'button.x2': st(new Date(past()).toISOString(), {}) },
  entities: { 'sensor.x1': { device_id: 'd1' }, 'button.x2': { device_id: 'd1', translation_key: 'self_test_request' } },
  devices: { d1: { name: 'Detector A' } },
  areas: {},
};
window._casoraUI = { group: (rows) => rows, line: (word, bits) => bits.join() };   // the popup kit, as data
const selfTest = () => window._casoraCo.sec('device', { id: 'sensor.x1' }, hass.states, hass, null).find((r) => r.label === 'Selbsttest').sub;
const meterHead = () => window._casoraSmartMeter.sec('hero', { id: 'sensor.x1', vars: { elec_energy_entity: 'sensor.x1' } }, hass.states, hass, null);
const texts = () => [
  window._casoraPerson.ago(past()),
  window._casoraFrigate.ago(past(), Date.now()),
  window._casoraFrigate.ago(past(), Date.now(), true),
  window._casoraKlingel.ago(past(), Date.now()),
  window._casoraCamTimeline.ago(past()),
  selfTest(),
  meterHead(),
];

assert.deepEqual(texts(), ['', '', '', '', '', 'Letzter Test ', '']);
loadCoreAgo(window);
assert.deepEqual(texts(), ['vor 5 Min.', 'vor\u00a05\u00a0Min.', '5\u00a0Min.', 'vor\u00a05\u00a0Min.', 'vor 5 Min.', 'Letzter Test vor 5 Min.', 'vor 5 Min.']);
console.log('ago_late_core: ok');
