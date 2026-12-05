// @deckt: custom_components/casora/scripts/local/53-tablet-battery.js
// Wall tablet battery: off unless turned on, where the level comes from (Studio pick, Fully Kiosk Browser's own
// interface, the only Fully tablet of the integration), charging, the level word, the markup and the bell entry
// (only when low and not charging; the general battery entry leaves out the same sensor).
//   node dev/unit/tablet_battery.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const SRC = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/53-tablet-battery.js', import.meta.url), 'utf8');
const load = (win, doc) => {
  // setInterval is swallowed: the 30 s poll must not keep the test alive.
  new Function('window', 'document', 'setInterval', SRC)(win, doc, () => 0);
  return win._casoraTabletBattery;
};
const J = (x) => JSON.parse(JSON.stringify(x));

// ── Pure helpers (no document) ──
const B = load({}, undefined);
assert.equal(B.enabled({}), false, 'off by default');
assert.equal(B.enabled({ casora_tablet_battery: false }), false);
assert.equal(B.enabled({ casora_tablet_battery: true }), true);
assert.equal(B.enabled({ casora_tablet_battery: 'true' }), true);
assert.equal(B.attach({}, { casora_tablet_battery: true }, {}), '0', 'without a document attach does nothing');

const st = (state, dc, extra = {}) => ({ state, attributes: { device_class: dc, ...extra } });
const hass = (states, entities = {}) => ({ states, entities });
const one = hass({
  'sensor.wall_battery': st('64', 'battery'),
  'binary_sensor.wall_plugged_in': st('off', 'plug'),
  'sensor.remote_battery': st('9', 'battery'),
}, {
  'sensor.wall_battery': { platform: 'fully_kiosk', device_id: 'd1', translation_key: 'battery' },
  'binary_sensor.wall_plugged_in': { platform: 'fully_kiosk', device_id: 'd1', translation_key: 'plugged_in' },
  'sensor.remote_battery': { platform: 'zha', device_id: 'd2' },
});
assert.equal(B.fullySensor(one), 'sensor.wall_battery', 'the only Fully tablet');
const two = hass({ ...one.states, 'sensor.hall_battery': st('50', 'battery') },
  { ...one.entities, 'sensor.hall_battery': { platform: 'fully_kiosk', device_id: 'd3' } });
assert.equal(B.fullySensor(two), '', 'two Fully tablets: which one is this? none');
assert.equal(B.fullySensor(hass({})), '');

// Source order: Studio pick, then Fully's own interface, then the integration.
assert.deepEqual(J(B.read(one, {}, null)), { pct: 64, charging: false, entity: 'sensor.wall_battery', via: 'sensor' }, 'automatic: the integration');
const fully = (lvl, plug) => ({ getBatteryLevel: () => lvl, isPlugged: () => plug });
assert.deepEqual(J(B.read(one, {}, fully(37, true))), { pct: 37, charging: true, entity: '', via: 'fully' }, 'inside Fully: its own level');
assert.deepEqual(J(B.read(one, { casora_tablet_battery_entity: 'sensor.remote_battery' }, fully(37, true))),
  { pct: 9, charging: false, entity: 'sensor.remote_battery', via: 'sensor' }, 'the Studio pick wins');
assert.equal(B.read(one, { casora_tablet_battery_entity: 'sensor.gone' }, fully(37, false)).via, 'fully', 'a missing pick falls back');
assert.equal(B.read(one, {}, { getBatteryLevel: () => { throw new Error('no'); } }).via, 'sensor', 'Fully refusing: the integration');
assert.equal(B.read(one, {}, fully(-1, false)).via, 'sensor', 'Fully without a level (-1): the integration');
assert.equal(B.read(two, {}, null), null, 'two tablets, nothing picked, not in Fully: nothing');
assert.equal(B.read(hass({ 'sensor.wall_battery': st('unavailable', 'battery') }), { casora_tablet_battery_entity: 'sensor.wall_battery' }, null), null);
// Charging from the device's plugged-in sensor.
const plugged = hass({ ...one.states, 'binary_sensor.wall_plugged_in': st('on', 'plug') }, one.entities);
assert.equal(B.read(plugged, {}, null).charging, true);

// Level words (fallback without casoraBattery: ≤ 10 crit, ≤ 20 low).
assert.equal(B.level({ pct: 64, charging: false }), 'ok');
assert.equal(B.level({ pct: 20, charging: false }), 'low');
assert.equal(B.level({ pct: 8, charging: false }), 'crit');
assert.equal(B.level({ pct: 8, charging: true }), 'charging');
assert.equal(B.level(null), 'unknown');

// Markup: the number, the level, a bolt while charging, the label escaped.
const h = B.html({ pct: 15, charging: false });
assert.match(h, /data-level="low"/);
assert.match(h, /<b data-no-i18n>15 %<\/b>/);
assert.match(h, /aria-label="Akku 15 %"/);
assert.doesNotMatch(h, /<path/, 'no bolt');
assert.match(B.html({ pct: 50, charging: true }), /<path/, 'bolt while charging');
assert.equal(B.html(null), '');

// The bell entry.
assert.equal(B.row({ pct: 21, charging: false }), null, 'above the threshold: none');
assert.equal(B.row({ pct: 5, charging: true }), null, 'charging: none');
const low = B.row({ pct: 15.4, charging: false, entity: 'sensor.wall_battery' }, 1000);
assert.deepEqual(J(low), { id: 'casora:tablet-battery', when: 1000, label: 'Tablet-Akku schwach', sub: 'Dieses Wandtablet laden', value: '15 %',
  icon: 'battery', tone: 'warn', entity: 'sensor.wall_battery', seen: ['tablet-battery|low'] });
const crit = B.row({ pct: 7, charging: false, entity: '' });
assert.equal(crit.label, 'Tablet-Akku fast leer');
assert.equal(crit.tone, 'bad');
assert.equal(crit.entity, null);

// ── With a document: the bell extension (wall tablets only, after the hero card attached) ──
const doc = { nodeType: 9, hidden: false, querySelector: () => null, createElement: () => ({}) };
const card = { isConnected: true, shadowRoot: null };
const mk = (tablet) => {
  const w = { document: doc, casoraIsWallTablet: () => tablet, fully: fully(12, false) };
  const T = load(w, doc);
  return { T, ext: w.CASORA_NOTIFY_EXTENSIONS[0] };
};
const general = { id: 'casora:battery', entity: 'sensor.wall_battery', label: 'Wall Akku fast leer' };
const other = { id: 'casora:other' };
{
  const { T, ext } = mk(true);
  assert.deepEqual(ext.standing(one, [other]), [other], 'before the hero card attached: nothing');
  T.attach(card, { casora_tablet_battery: true }, one);
  const rows = ext.standing(one, [other, general]);
  assert.equal(rows.length, 3, 'inside Fully (no entity): the general entry stays');
  assert.equal(rows[2].id, 'casora:tablet-battery');
  assert.equal(rows[2].value, '12 %');
}
{
  const { T, ext } = mk(true);
  T.attach(card, { casora_tablet_battery: true, casora_tablet_battery_entity: 'sensor.wall_battery' }, hass({ ...one.states, 'sensor.wall_battery': st('11', 'battery') }, one.entities));
  const h2 = hass({ ...one.states, 'sensor.wall_battery': st('11', 'battery') }, one.entities);
  const rows = ext.standing(h2, [other, general]);
  assert.deepEqual(rows.map((r) => r.id), ['casora:other', 'casora:tablet-battery'], 'same sensor: the general entry leaves it out');
}
{
  const { T, ext } = mk(true);
  T.attach(card, {}, one);
  assert.deepEqual(ext.standing(one, [other]), [other], 'setting off: no entry');
}
{
  const { T, ext } = mk(false);
  T.attach(card, { casora_tablet_battery: true }, one);
  assert.deepEqual(ext.standing(one, [other]), [other], 'not a wall tablet: no entry');
}
console.log('ok tablet_battery');
