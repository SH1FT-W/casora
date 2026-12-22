// Issue #377 (follow-up 11.12.2026): a smoke detector that went off again showed its row in the bell, but no dot.
// The read marker of safety rows (casora_notify_seen_v1, key "<entity>|smoke") outlived the end of the alarm by
// two hours, so a second alarm within that time took the first alarm's time and counted as read.
// Expected: every new alarm (the sensor was off in between) is new; the same alarm across an HA restart
// (unavailable or missing for a while, then on again with a new last_changed) stays read. Same for a triggered
// alarm panel.
//   node dev/unit/glocke_alarm_wieder_neu.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const start = core.indexOf('(function () {\n  if (window._casoraNotify) return;');
assert.ok(start > 0, 'notify module found');
const mod = core.slice(start, core.indexOf('\n})();', start) + 6);

const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const smoke = (state, min) => ({ entity_id: 'binary_sensor.smoke', state, last_changed: ago(min), last_updated: ago(min),
  attributes: { friendly_name: 'Rauchmelder', device_class: 'smoke' } });
const panel = (state, min) => ({ entity_id: 'alarm_control_panel.home', state, last_changed: ago(min), last_updated: ago(min),
  attributes: { friendly_name: 'Alarmanlage' } });

let states = { 'binary_sensor.smoke': smoke('off', 300), 'alarm_control_panel.home': panel('armed_away', 300) };
const hass = { callWS: () => Promise.resolve([]), entities: {}, devices: {}, areas: {} };
Object.defineProperty(hass, 'states', { get: () => states });

// Read an hour ago.
const store = { casora_notify_read_v1: String(Date.now() - 60 * 60000) };
globalThis.window = globalThis;
loadSaverClock(window);
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
globalThis.document = {
  readyState: 'complete', hidden: false,
  querySelector: (q) => (q === 'home-assistant' ? { hass } : null),
  querySelectorAll: () => [], addEventListener: () => {}, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
};
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.setInterval = () => 0;
window.casoraSecurityIcon = () => 'window-open';
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = () => 0;
new Function(mod)();
globalThis.setTimeout = realTimeout;

const N = window._casoraNotify;
const tick = () => new Promise((r) => setTimeout(r, 5));
// Live rows only: an alarm that ended stays as a row of its own (glocke_alarm_vorbei.mjs).
const unreadIds = () => N.rows.filter((r) => r.when > Number(store.casora_notify_read_v1) && !String(r.id).startsWith('casora:ended:')).map((r) => r.id).sort();
const SMOKE = 'casora:safety:binary_sensor.smoke', ALARM = 'casora:alarm:alarm_control_panel.home';

const cases = [
  ['smoke', SMOKE, 'binary_sensor.smoke', (s, m) => smoke(s === 'on' ? 'on' : s === 'off' ? 'off' : s, m)],
  ['alarm', ALARM, 'alarm_control_panel.home', (s, m) => panel(s === 'on' ? 'triggered' : s === 'off' ? 'armed_away' : s, m)],
];
for (const [what, id, eid, make] of cases) {
  const set = (s) => { states[eid] = make(s, 0); };
  // 1. First alarm after the bell was read: new, the bell shows a dot.
  await tick(); set('on'); await N.refresh();
  assert.deepEqual(unreadIds(), [id], `${what}: first alarm is new`);
  assert.ok(N.count >= 1, `${what}: first alarm counts`);
  // The bell is opened and closed: read.
  await tick(); N.markAll(); await N.refresh();
  assert.equal(N.count, 0, `${what}: read after opening the bell`);
  // 2. Alarm over, a few minutes later it goes off again: new again (#377).
  await tick(); set('off'); await N.refresh();
  assert.ok(!N.rows.some((r) => r.id === id), `${what}: row gone when the alarm is over`);
  await tick(); set('on'); await N.refresh();
  assert.deepEqual(unreadIds(), [id], `${what}: second alarm within two hours is new (#377)`);
  assert.ok(N.count >= 1, `${what}: second alarm counts (#377)`);
  // 3. Read, then HA restarts while the alarm lasts: unavailable, then on with a new last_changed. Stays read.
  await tick(); N.markAll(); await N.refresh();
  assert.equal(N.count, 0, `${what}: second alarm read`);
  await tick(); set('unavailable'); await N.refresh();
  await tick(); set('on'); await N.refresh();
  assert.deepEqual(unreadIds(), [], `${what}: the same alarm across an HA restart stays read`);
  // An entity that loads late after a restart: missing for a few rounds, then back with a new time. Stays read.
  delete states[eid]; await N.refresh();
  await tick(); set('on'); await N.refresh();
  assert.deepEqual(unreadIds(), [], `${what}: an entity that loads late after a restart stays read`);
  set('off'); await N.refresh();
}
console.log('glocke_alarm_wieder_neu: ok');
