// Issue #377 (owner, 11.12.2026): an alarm that is over vanished from the bell with its live row. Now it stays:
// „Rauch erkannt, 11:05 bis 11:09“ under the detector's name, calm (not red), until it is swiped away or removed with
// „Alle entfernen“, also after a reload. While the alarm lasts only the live row shows. A restart (unavailable) does
// not end an alarm. A triggered alarm panel the same, without a second „ausgelöst“ row from the logbook.
// @deckt: custom_components/casora/scripts/casora-core.js#settleEnded,endedRow,settleSeen,standing,collect custom_components/casora/scripts/casora-time.js#casoraUse12
//   node dev/unit/glocke_alarm_vorbei.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const start = core.indexOf('(function () {\n  if (window._casoraNotify) return;');
assert.ok(start > 0, 'notify module found');
const mod = core.slice(start, core.indexOf('\n})();', start) + 6)
  .replace('    open: open,', '    open: open, _hide: hideRows, _hideAll: hideAll,');
assert.ok(mod.includes('_hide: hideRows'), 'test hooks in place');

const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const smoke = (state, min) => ({ entity_id: 'binary_sensor.smoke', state, last_changed: ago(min), last_updated: ago(min),
  attributes: { friendly_name: 'Rauchmelder Flur', device_class: 'smoke' } });
const panel = (state, min) => ({ entity_id: 'alarm_control_panel.home', state, last_changed: ago(min), last_updated: ago(min),
  attributes: { friendly_name: 'Alarmanlage' } });

let states = { 'binary_sensor.smoke': smoke('off', 300), 'alarm_control_panel.home': panel('armed_away', 300) };
let logbook = [];
const hass = { callWS: (m) => Promise.resolve(m.type === 'logbook/get_events' ? logbook : m.type === 'history/history_during_period' ? {} : []),
  entities: {}, devices: {}, areas: {}, locale: { time_format: '24' } };
Object.defineProperty(hass, 'states', { get: () => states });

const store = { casora_notify_read_v1: String(Date.now() - 60 * 60000) };
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
globalThis.document = {
  readyState: 'complete', hidden: false,
  querySelector: (q) => (q === 'home-assistant' ? { hass } : null),
  querySelectorAll: () => [], addEventListener: () => {}, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
};
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.setInterval = () => 0;
window.casoraSecurityIcon = () => 'shield_alarm';
loadSaverClock(window);
const hm = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
window.casoraClockText = (h, use12, d) => hm(d);
const realTimeout = globalThis.setTimeout;
// A page load: a fresh module on the same localStorage.
const load = () => {
  delete window._casoraNotify;
  globalThis.setTimeout = () => 0;
  try { new Function(mod)(); } finally { globalThis.setTimeout = realTimeout; }
  return window._casoraNotify;
};
let N = load();
const tick = () => new Promise((r) => realTimeout(r, 5));
const W = () => Number(store.casora_notify_read_v1);
const ended = (eid) => N.rows.filter((r) => String(r.id).startsWith('casora:ended:' + eid + '@'));

// Smoke: on 4 minutes ago, the bell sees it live.
states['binary_sensor.smoke'] = smoke('on', 4);
await N.refresh();
assert.ok(N.rows.some((r) => r.id === 'casora:safety:binary_sensor.smoke'), 'live smoke row');
assert.equal(ended('binary_sensor.smoke').length, 0, 'while the alarm lasts: no ended row');
// A restart while it lasts does not end it.
states['binary_sensor.smoke'] = smoke('unavailable', 0);
await N.refresh();
assert.equal(ended('binary_sensor.smoke').length, 0, 'unavailable does not end the alarm');
states['binary_sensor.smoke'] = { ...smoke('on', 0) };
await N.refresh();
N.markAll();
await tick();
// Over now, after the bell was read.
states['binary_sensor.smoke'] = smoke('off', 0);
await N.refresh();
assert.ok(!N.rows.some((r) => r.id === 'casora:safety:binary_sensor.smoke'), 'live row gone');
let e = ended('binary_sensor.smoke');
assert.equal(e.length, 1, 'ended alarm stays');
const from = hm(new Date(Date.now() - 4 * 60000)), to = hm(new Date(Date.parse(states['binary_sensor.smoke'].last_changed)));
assert.equal(e[0].label, `Rauch erkannt, ${from} bis ${to}`, 'label with start and end');
assert.equal(e[0].sub, 'Rauchmelder Flur', 'detector name below');
assert.notEqual(e[0].tone, 'bad', 'calm, not red');
assert.ok(!/[–—]/.test(e[0].label), 'no dashes');
// The end is newer than the last read: it counts.
assert.ok(e[0].when > W(), 'ended alarm counts as new');
assert.equal(N.count, 1, 'dot for the ended alarm');

// Reload: still there, same text.
N = load();
await N.refresh();
e = ended('binary_sensor.smoke');
assert.equal(e.length, 1, 'ended alarm survives a reload');
assert.equal(e[0].label, `Rauch erkannt, ${from} bis ${to}`);

// Swipe: gone, also after a reload.
N._hide([e[0]]);
assert.equal(ended('binary_sensor.smoke').length, 0, 'gone after swipe');
N = load();
await N.refresh();
assert.equal(ended('binary_sensor.smoke').length, 0, 'stays gone after a reload');

// A second alarm of the same detector: new live row, then its own ended row.
await tick();
states['binary_sensor.smoke'] = smoke('on', 0);
await N.refresh();
assert.equal(ended('binary_sensor.smoke').length, 0, 'second alarm live: no ended row of it yet');
await tick();
states['binary_sensor.smoke'] = smoke('off', 0);
await N.refresh();
assert.equal(ended('binary_sensor.smoke').length, 1, 'second alarm ended');
// „Alle entfernen“: gone.
N._hideAll();
assert.equal(ended('binary_sensor.smoke').length, 0, 'gone after „Alle entfernen“');

// Alarm panel: triggered, then disarmed. The logbook's „ausgelöst“ is not a second row next to the ended one.
await tick();
states['alarm_control_panel.home'] = panel('triggered', 0);
const tOn = Date.parse(states['alarm_control_panel.home'].last_changed) / 1000;
logbook = [{ entity_id: 'alarm_control_panel.home', state: 'triggered', when: tOn }];
await N.refresh();
assert.ok(N.rows.some((r) => r.id === 'casora:alarm:alarm_control_panel.home'), 'live alarm row');
await tick();
states['alarm_control_panel.home'] = panel('disarmed', 0);
logbook = [...logbook, { entity_id: 'alarm_control_panel.home', state: 'disarmed', when: Date.now() / 1000 }];
await N.refresh();
const a = ended('alarm_control_panel.home');
assert.equal(a.length, 1, 'ended alarm panel stays');
assert.match(a[0].label, /^Alarm ausgelöst, \d\d:\d\d bis \d\d:\d\d$/);
const flat = N.rows.flatMap((r) => (r.members && r.members.length ? r.members : [r]));
assert.ok(flat.some((r) => r.label === 'Alarm deaktiviert'), 'the logbook rows are read');
assert.ok(!flat.some((r) => r.entity === 'alarm_control_panel.home' && r.label === 'Alarm ausgelöst'), 'no second „ausgelöst“ row from the logbook');

// 22.12.2026: an alarm at night, no browser open. Before: missing in the morning. The integration hands it over.
delete store.casora_notify_hidden;  // „Alle entfernen“ from above reaches further back than this alarm
let push = null;
hass.connection = { sendMessagePromise: () => Promise.resolve({}),
  subscribeMessage: (cb, m) => { if (m.type === 'casora/past_alarms/subscribe') push = cb; return Promise.resolve(() => {}); } };
states['binary_sensor.leak'] = { entity_id: 'binary_sensor.leak', state: 'off', last_changed: ago(0), attributes: { friendly_name: 'Wassermelder Keller', device_class: 'moisture' } };
N = load();
await N.refresh();
assert.ok(push, 'the bell asks for past alarms');
const s0 = ago(200), e0 = ago(190);
push({ alarms: [{ entity: 'binary_sensor.leak', kind: 'water', start: s0, end: e0 }] });
await N.refresh();
let l = ended('binary_sensor.leak');
assert.equal(l.length, 1, 'the alarm nobody saw is in the bell');
assert.equal(l[0].label, `Wasser erkannt, ${hm(new Date(s0))} bis ${hm(new Date(e0))}`);
assert.equal(l[0].sub, 'Wassermelder Keller');
N._hide([l[0]]);
await N.refresh();
assert.equal(ended('binary_sensor.leak').length, 0, 'removed: stays gone');
// An alarm this browser saw itself does not come twice when the server reports it too.
states['binary_sensor.leak'] = { ...states['binary_sensor.leak'], state: 'on', last_changed: ago(3) };
await N.refresh();
states['binary_sensor.leak'] = { ...states['binary_sensor.leak'], state: 'off', last_changed: ago(1) };
await N.refresh();
push({ alarms: [{ entity: 'binary_sensor.leak', kind: 'water', start: ago(3.01), end: ago(1) }] });
await N.refresh();
assert.equal(ended('binary_sensor.leak').length, 1, 'one alarm, one row');
// #369: tampering (doorbell, window sensor, keypad) is a row too, orange and not above the dangers.
states = { 'binary_sensor.bell_tamper': { entity_id: 'binary_sensor.bell_tamper', state: 'on', last_changed: ago(1), last_updated: ago(1),
  attributes: { friendly_name: 'Klingel', device_class: 'tamper' } } };
await N.refresh();
const tr = N.rows.find((r) => r.id === 'casora:safety:binary_sensor.bell_tamper');
assert.ok(tr && tr.label === 'Manipulation erkannt' && tr.sub === 'Klingel' && tr.tone === 'warn' && !tr.rank, 'tamper row');
console.log('glocke_alarm_vorbei: ok');
