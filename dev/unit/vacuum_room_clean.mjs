// @deckt: custom_components/casora/scripts/local/02-devices.js#casoraVacRooms,goLabel,startedRooms
// Clean one room (owner 08.12.2026, „Diesen Raum saugen“). The room badge shows only when a vacuum maps the room's HA
// area (sensor.casora_vacuum_rooms, vacuum_rooms.py); tap asks „Wohnzimmer saugen?“ and calls vacuum.clean_area with
// cleaning_area_id; while the room is cleaned the badge says „Saugt gerade“ and its question sends the robot home.
// The vacuum tile says „Wohnzimmer · läuft“, the popup's pill „Stopp“ (return_to_base), the bell „Wohnzimmer gesaugt“.
// A robot that supports CLEAN_AREA but has no rooms: the Studio hint (needsMapping). Made-up devices and names.
//   node dev/unit/vacuum_room_clean.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > -1 && j > i, 'block: ' + a); return src.slice(i, j); };

const calls = [];
const asks = [];
let answer = true;
const hass = {
  areas: { living: { area_id: 'living', name: 'Wohnzimmer' }, kitchen: { area_id: 'kitchen', name: 'Küche' },
    hall: { area_id: 'hall', name: 'Flur' }, bath: { area_id: 'bath', name: 'Bad' } },
  states: {},
  callService: (d, s, data, target) => { calls.push([d + '.' + s, data, target]); },
};
const window = { casoraAsk: (w) => { asks.push(w); return Promise.resolve(answer); } };
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass } : null) };
const src = read('custom_components/casora/scripts/local/02-devices.js');
new Function('window', 'document', cut(src, '// ── Clean one room', '// ── Notifications'))(window, globalThis.document);
const R = window.casoraVacRooms;
assert.ok(R, 'module loaded');

const FULL = 4 | 8 | 16 | 4096 | 8192 | 16384;
const vac = (state, f = FULL) => ({ entity_id: 'x', state, attributes: { supported_features: f, friendly_name: 'Robo' } });
const sensor = (areas, active = {}, runs = {}) => ({ state: String(Object.keys(areas).length), attributes: { areas, active, runs } });
const set = (s) => { hass.states = s; };

// No sensor, no mapping: no badge.
set({ 'vacuum.robo': vac('docked') });
assert.equal(R.badge(hass, 'living').show, false, 'without the sensor no badge');
set({ 'vacuum.robo': vac('docked'), [R.SENSOR]: sensor({}) });
assert.equal(R.badge(hass, 'living').show, false, 'without a mapping no badge');
assert.equal(R.needsMapping(hass.states, 'vacuum.robo'), true, 'Studio hint: supports rooms, none assigned');
set({ 'vacuum.old': vac('docked', 4 | 8 | 16 | 4096 | 8192), [R.SENSOR]: sensor({}) });
assert.equal(R.needsMapping(hass.states, 'vacuum.old'), false, 'no hint for a robot that cannot clean rooms');

// Mapped: the badge in the mapped rooms only.
set({ 'vacuum.robo': vac('docked'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living', 'kitchen'] }) });
assert.deepEqual(R.badge(hass, 'living'), { show: true, busy: false, vid: 'vacuum.robo', title: 'Saugen', sub: 'Robo' });
assert.equal(R.badge(hass, 'bath').show, false, 'unmapped room: no badge');
assert.equal(R.needsMapping(hass.states, 'vacuum.robo'), false);
set({ 'vacuum.robo': vac('unavailable'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living'] }) });
assert.equal(R.badge(hass, 'living').show, false, 'robot offline: no badge');

// Room of a dashboard room: area id, phone filter slug, else the name.
set({ 'vacuum.robo': vac('docked'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living', 'kitchen'] }) });
assert.equal(R.roomArea(hass, [null, 'room_kitchen']), 'kitchen');
assert.equal(R.roomArea(hass, ['living']), 'living');

// Tap: ask, then clean the area.
await R.tap(hass, 'living');
assert.equal(asks[0].title, 'Wohnzimmer saugen?');
assert.equal(asks[0].yes, 'Saugen');
assert.deepEqual(calls[0], ['vacuum.clean_area', { cleaning_area_id: ['living'] }, { entity_id: 'vacuum.robo' }]);
answer = false;
await R.tap(hass, 'living');
assert.equal(calls.length, 1, 'Abbrechen sends nothing');
answer = true;

// Cleaning the living room: badge, tile, the robot's areas.
const now = new Date().toISOString();
set({ 'vacuum.robo': vac('cleaning'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living', 'kitchen'] }, { 'vacuum.robo': { areas: ['living'], at: now } }) });
assert.deepEqual(R.badge(hass, 'living'), { show: true, busy: true, vid: 'vacuum.robo', title: 'Saugt gerade', sub: 'Robo' });
assert.equal(R.badge(hass, 'kitchen').busy, false, 'the other room is not being cleaned');
assert.equal(R.tileWord(hass, 'vacuum.robo'), 'Wohnzimmer · läuft');
await R.tap(hass, 'living');
assert.equal(asks[asks.length - 1].title, 'Wohnzimmer wird gesaugt');
assert.deepEqual(calls[calls.length - 1], ['vacuum.return_to_base', {}, { entity_id: 'vacuum.robo' }], 'while cleaning: back to the dock');
// Docked mid-run (mop wash): no „Saugt gerade“, nothing on the tile.
set({ 'vacuum.robo': vac('docked'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living'] }, { 'vacuum.robo': { areas: ['living'], at: now } }) });
assert.equal(R.badge(hass, 'living').busy, false);
assert.equal(R.tileWord(hass, 'vacuum.robo'), '');

// Texts.
assert.equal(R.goText(hass, ['kitchen']), 'Küche saugen');
assert.equal(R.goText(hass, ['kitchen', 'hall']), 'Küche + Flur saugen');
assert.equal(R.goText(hass, ['kitchen', 'hall', 'bath']), '3 Räume saugen');
assert.equal(R.doneText(hass, ['living']), 'Wohnzimmer gesaugt');
assert.equal(R.doneText(hass, ['kitchen', 'hall']), 'Küche und Flur gesaugt');
assert.equal(R.doneText(hass, ['kitchen', 'hall', 'bath']), 'Küche, Flur und Bad gesaugt');
assert.equal(R.doneText(hass, []), '');

// The bell: the run that started this cleaning (call a moment before the robot moved), not an older one.
const t0 = Date.parse('2026-12-08T10:00:00Z');
const at = (ms) => new Date(t0 + ms).toISOString();
set({ [R.SENSOR]: sensor({}, {}, { 'vacuum.robo': [{ areas: ['kitchen'], at: at(-20000) }, { areas: ['bath'], at: at(-3 * 3600e3) }] }) });
assert.deepEqual(R.runAreas(hass.states, 'vacuum.robo', t0), ['kitchen']);
assert.deepEqual(R.runAreas(hass.states, 'vacuum.robo', t0 + 3600e3), [], 'a cleaning without a clean_area call: no rooms');
set({ [R.SENSOR]: sensor({}, {}, { 'vacuum.robo': [{ areas: [], at: at(-5000) }] }) });
assert.deepEqual(R.runAreas(hass.states, 'vacuum.robo', t0), [], 'a plain start: no rooms');
// Resumed within the quiet time (one cleaning in the bell): the rooms of every start until it docked.
set({ [R.SENSOR]: sensor({}, {}, { 'vacuum.robo': [{ areas: ['kitchen'], at: at(-5000) }, { areas: ['hall', 'kitchen'], at: at(1200e3) }] }) });
assert.deepEqual(R.runAreas(hass.states, 'vacuum.robo', t0, t0 + 1800e3), ['kitchen', 'hall']);
assert.deepEqual(R.runAreas(hass.states, 'vacuum.robo', t0, t0 + 600e3), ['kitchen'], 'a start after it docked is not this cleaning');
set({ [R.SENSOR]: sensor({}, {}, { 'vacuum.robo': [{ areas: ['kitchen'], at: at(-5000) }, { areas: [], at: at(1200e3) }] }) });
assert.deepEqual(R.runAreas(hass.states, 'vacuum.robo', t0, t0 + 1800e3), [], 'then the whole home: no room words');

// The bell uses it (casora-core.js) and keeps the old words as the fallback.
const core = read('custom_components/casora/scripts/casora-core.js');
assert.ok(/VR\.doneText\(hass, VR\.runAreas\(hass\.states, id, d\.start, d\.when\)\)/.test(core) && /rooms \|\| name \+ ' hat fertig gereinigt'/.test(core),
  'bell: room words with the old fallback');

// Every language has the new words.
for (const l of ['en', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'nb']) {
  const P = JSON.parse(read('custom_components/casora/translations/dashboard/phrases/' + l + '.json'));
  assert.ok(P.exact['Saugt gerade'], l + ': Saugt gerade');
  const pats = P.patterns.map((p) => p[0]);
  for (const k of ['^(.+) saugen\\?$', '^(.+) wird gesaugt$', '^(.+) saugen$', '^(.+) gesaugt$', '^(.+) und (.+) gesaugt$']) assert.ok(pats.includes(k), l + ': ' + k);
  assert.ok(pats.indexOf('^(.+) saugen\\?$') < pats.indexOf('^(.+) saugen$'), l + ': the question before the plain pattern');
  assert.ok(pats.indexOf('^(\\d+) Räume saugen$') < pats.indexOf('^(.+) saugen$'), l + ': the count before the plain pattern');
  assert.ok(pats.indexOf('^(.+) und (.+) gesaugt$') < pats.indexOf('^(.+) gesaugt$'), l + ': two rooms before one');
}
console.log('ok vacuum_room_clean');
