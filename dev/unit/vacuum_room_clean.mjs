// @deckt: custom_components/casora/scripts/local/02-devices.js#casoraVacRooms,goLabel,startedRooms
// Clean single rooms (owner 08.12.2026, „Diesen Raum saugen“). Which vacuum maps which HA area and which rooms it is
// cleaning comes from sensor.casora_vacuum_rooms (vacuum_rooms.py). The vacuum popup's room chips start
// vacuum.clean_area („Küche + Flur saugen“); while a room clean runs the tile says „Wohnzimmer · läuft“ and the popup's
// pill „Stopp“ (return_to_base); the bell says „Wohnzimmer gesaugt“. A robot that supports CLEAN_AREA but has no rooms:
// the Studio hint (needsMapping). No room-head badge (dropped by the owner, 08.12.2026). Made-up devices and names.
//   node dev/unit/vacuum_room_clean.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > -1 && j > i, 'block: ' + a); return src.slice(i, j); };

const hass = {
  areas: { living: { area_id: 'living', name: 'Wohnzimmer' }, kitchen: { area_id: 'kitchen', name: 'Küche' },
    hall: { area_id: 'hall', name: 'Flur' }, bath: { area_id: 'bath', name: 'Bad' } },
  states: {},
};
const window = {};
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass } : null) };
const src = read('custom_components/casora/scripts/local/02-devices.js');
new Function('window', 'document', cut(src, '// ── Clean one room', '// ── Notifications'))(window, globalThis.document);
const R = window.casoraVacRooms;
assert.ok(R, 'module loaded');

const FULL = 4 | 8 | 16 | 4096 | 8192 | 16384;
const vac = (state, f = FULL) => ({ entity_id: 'x', state, attributes: { supported_features: f, friendly_name: 'Robo' } });
const sensor = (areas, active = {}, runs = {}) => ({ state: String(Object.keys(areas).length), attributes: { areas, active, runs } });
const set = (s) => { hass.states = s; };

// Studio hint: a robot that supports rooms but has none assigned; none for a robot that cannot clean rooms.
set({ 'vacuum.robo': vac('docked'), [R.SENSOR]: sensor({}) });
assert.equal(R.needsMapping(hass.states, 'vacuum.robo'), true);
assert.deepEqual(R.areasOf(hass.states, 'vacuum.robo'), []);
set({ 'vacuum.robo': vac('docked') });
assert.equal(R.needsMapping(hass.states, 'vacuum.robo'), false, 'without Casora\'s sensor no hint');
set({ 'vacuum.old': vac('docked', 4 | 8 | 16 | 4096 | 8192), [R.SENSOR]: sensor({}) });
assert.equal(R.needsMapping(hass.states, 'vacuum.old'), false);
set({ 'vacuum.robo': vac('docked'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living', 'kitchen'] }) });
assert.equal(R.needsMapping(hass.states, 'vacuum.robo'), false);
assert.deepEqual(R.areasOf(hass.states, 'vacuum.robo'), ['living', 'kitchen'], 'the popup\'s room chips, in the user\'s order');

// Cleaning the living room: tile word and active areas; docked mid-run (mop wash): nothing.
const now = new Date().toISOString();
set({ 'vacuum.robo': vac('cleaning'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living', 'kitchen'] }, { 'vacuum.robo': { areas: ['living'], at: now } }) });
assert.deepEqual(R.activeAreas(hass.states, 'vacuum.robo'), ['living']);
assert.equal(R.tileWord(hass, 'vacuum.robo'), 'Wohnzimmer · läuft');
set({ 'vacuum.robo': vac('cleaning'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living', 'kitchen'] }, { 'vacuum.robo': { areas: ['kitchen', 'hall'], at: now } }) });
assert.equal(R.tileWord(hass, 'vacuum.robo'), 'Küche + Flur · läuft');
// Phone (owner 08.12.2026): the narrow tile shows only the room(s), „Küche +1“ for several; desktop/tablet unchanged.
assert.equal(R.tileWord(hass, 'vacuum.robo', true), 'Küche +1');
set({ 'vacuum.robo': vac('cleaning'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living'] }, { 'vacuum.robo': { areas: ['living'], at: now } }) });
assert.equal(R.tileWord(hass, 'vacuum.robo', true), 'Wohnzimmer');
assert.equal(R.tileWord(hass, 'vacuum.robo', false), 'Wohnzimmer · läuft');
set({ 'vacuum.robo': vac('cleaning'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living'] }, { 'vacuum.robo': { areas: ['living', 'kitchen', 'hall'], at: now } }) });
assert.equal(R.tileWord(hass, 'vacuum.robo', true), 'Wohnzimmer +2');
assert.equal(R.tileWord(hass, 'vacuum.robo'), '3 Räume · läuft');
// The tile asks for the phone form below 768 px (the dashboard's phone breakpoint).
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
assert.ok(/tileWord\(hass, entity\?\.entity_id, [^)]*matchMedia(?:\?\.)?\('\(max-width: 767px\)'\)\.matches/.test(T.casora_vacuum.state_display), 'tile: phone form below 768 px');
set({ 'vacuum.robo': vac('docked'), [R.SENSOR]: sensor({ 'vacuum.robo': ['living'] }, { 'vacuum.robo': { areas: ['living'], at: now } }) });
assert.deepEqual(R.activeAreas(hass.states, 'vacuum.robo'), []);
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
  const pats = P.patterns.map((p) => p[0]);
  for (const k of ['^(\\d+) Räume saugen$', '^(.+) saugen$', '^(.+) gesaugt$', '^(.+) und (.+) gesaugt$']) assert.ok(pats.includes(k), l + ': ' + k);
  assert.ok(pats.indexOf('^(\\d+) Räume saugen$') < pats.indexOf('^(.+) saugen$'), l + ': the count before the plain pattern');
  assert.ok(pats.indexOf('^(.+) und (.+) gesaugt$') < pats.indexOf('^(.+) gesaugt$'), l + ': two rooms before one');
}
console.log('ok vacuum_room_clean');
