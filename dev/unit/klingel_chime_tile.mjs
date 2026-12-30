// @deckt: dashboards/casora/button_card_templates.json#casora_reolink_doorbell, custom_components/casora/scripts/local/24-klingel.js#KL.of
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { loadCameraAlert } from './_detection_rule.mjs';

const read = (path) => fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const templates = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const scripts = ['00-finder.js', '24-klingel.js'].map((name) => read('custom_components/casora/scripts/local/' + name));
const camera = 'camera.test_door';
const visitor = 'binary_sensor.test_visitor';
const detection = 'binary_sensor.test_detection';
const livePerson = 'binary_sensor.test_person';
const timer = 'number.test_silent_time';
const volume = 'number.test_volume';
const tone = 'select.test_tone';
const indicator = /role="img" aria-label="Innenklingel stumm"/g;

function dashboard(linked = true, template = 'casora_reolink_doorbell', toneAttributes = { options: ['off', 'tune_1', 'tune_2'] }) {
  let now = Date.parse('2026-01-01T12:00:00Z');
  globalThis.document = { querySelector: () => null, addEventListener() {} };
  window.CASORA_SETTINGS = { cameras: [{ entity_id: camera, detection_triggers: [detection] }] };
  delete window._casoraKlingel;
  delete window._casoraListedCameraAlerts;
  for (const script of scripts) new Function(script)();
  loadCameraAlert();
  const originalNow = Date.now;
  const originalInterval = setInterval;
  const stateDisplay = templates[template].state_display.trim().slice(3, -3);
  const render = new Function('states', 'entity', 'user', 'hass', 'variables', 'html', stateDisplay);
  const reg = (device_id, translation_key) => ({ device_id, translation_key, platform: 'reolink' });
  const chime = { model: 'Reolink Chime', identifiers: [['reolink', 'test']], via_device_id: linked ? 'door' : 'other' };
  const hass = {
    entities: {
      [camera]: reg('door', 'sub'), [visitor]: reg('door', 'visitor'),
      [livePerson]: reg('door', 'person'),
      [timer]: reg('hall', 'silent_time'), [volume]: reg('upstairs', 'volume'),
      [tone]: reg('upstairs', 'visitor_tone'),
    },
    devices: { hall: chime, upstairs: chime },
  };
  const current = {};
  const monitored = new Set([camera]);
  // button-card only redraws for state objects read by its templates.
  const states = new Proxy(current, { get(target, id) { monitored.add(id); return target[id]; } });
  const card = { isConnected: false, offsetWidth: 200 };
  let html;
  const update = (patch, minutes = 0) => {
    now += minutes * 60000;
    for (const [id, state] of Object.entries(patch)) {
      current[id] = { entity_id: id, state, last_changed: new Date(now).toISOString(), attributes: id === tone ? toneAttributes : {} };
    }
    if (Object.keys(patch).some((id) => monitored.has(id))) {
      Date.now = () => now;
      // The time-check lifecycle has its own tests; this card redraws on state updates only.
      globalThis.setInterval = (...args) => originalInterval(...args).unref();
      try {
        html = render.call(card, states, current[camera], {}, { ...hass, states },
          { alert_window_minutes: 5, refresh_s: 0 }, null);
      } finally {
        Date.now = originalNow;
        globalThis.setInterval = originalInterval;
      }
    }
    return html;
  };
  update({ [camera]: 'idle', [visitor]: 'off', [detection]: 'off', [livePerson]: 'off',
    [timer]: 'unknown', [volume]: 'unavailable', [tone]: 'unknown' });
  return update;
}

test('external silence transitions across two Indoor chimes without opening Sound', () => {
  const update = dashboard();
  assert.equal(update({}), 'Bereit');
  assert.equal(update({ [timer]: '30' }).match(indicator)?.length, 1, 'confirmed silent time');
  assert.equal(update({ [volume]: '0' }).match(indicator)?.length, 1, 'two silent devices, one indicator');
  assert.equal(update({ [timer]: '0' }).match(indicator)?.length, 1, 'volume alone');
  assert.equal(update({ [volume]: 'unavailable', [tone]: 'off' }).match(indicator)?.length, 1, 'Off alone');
  assert.equal(update({ [tone]: 'tune_1' }), 'Bereit', 'no confirmed cause remains');
});

test('Off counts as silent only when the select offers Off', () => {
  assert.equal(dashboard(true, 'casora_reolink_doorbell', { options: ['tune_1', 'tune_2'] })({ [tone]: 'off' }), 'Bereit', 'no Off option');
  assert.equal(dashboard(true, 'casora_reolink_doorbell', {})({ [tone]: 'off' }), 'Bereit', 'no options');
});

test('Camera alerts and Rings hide the indicator until they clear', () => {
  const update = dashboard();
  assert.match(update({ [volume]: '0' }), indicator);
  const detected = update({ [detection]: 'on' });
  assert.match(detected, /erkannt/);
  assert.doesNotMatch(detected, indicator);
  const ring = update({ [visitor]: 'on' });
  assert.match(ring, /Hat geklingelt/);
  assert.doesNotMatch(ring, indicator);
  assert.match(update({ [visitor]: 'off', [detection]: 'off' }, 11), indicator);
  assert.match(update({ [visitor]: 'on' }), /Hat geklingelt/);
  assert.match(update({ [volume]: '20' }), /Hat geklingelt/);
  assert.equal(update({ [visitor]: 'off' }, 11), 'Bereit');
});

test('ordinary live detection text keeps the muted bell', () => {
  const update = dashboard();
  const live = update({ [livePerson]: 'on', [volume]: '0' });
  assert.match(live, /Person erkannt/);
  assert.equal(live.match(indicator)?.length, 1);
});

test('a live detection during a ring older than 2 minutes keeps the muted bell; the ring text hides it', () => {
  window.casoraClockAt = (ms) => new Date(ms).toISOString().slice(11, 16);
  const update = dashboard();
  assert.match(update({ [volume]: '0' }), indicator);
  update({ [visitor]: 'on' });
  const ringing = update({ [volume]: '0' }, 3);
  assert.match(ringing, /Geklingelt/);
  assert.doesNotMatch(ringing, indicator);
  const live = update({ [livePerson]: 'on' });
  assert.match(live, /Person erkannt/);
  assert.equal(live.match(indicator)?.length, 1);
});

test('unlinked chimes leave doorbells and other cameras unchanged', () => {
  assert.equal(dashboard(false)({ [timer]: '30' }), 'Bereit');
  assert.equal(dashboard(true, 'casora_camera')({ [timer]: '30' }), 'Online');
});
