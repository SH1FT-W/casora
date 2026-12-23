// Golden rows for the three calendar readers: one fake Home Assistant answer gives the waste check, the waste tile and
// the meal plan the same output, and each asks Home Assistant once. The device is not in Home Assistant's zone.
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraWasteScan,casoraWasteJudge custom_components/casora/scripts/local/06-abfall-fetch.js custom_components/casora/scripts/local/03-popups.js#R.loadCal
//   node dev/unit/calendar_readers_golden.mjs
process.env.TZ = 'Pacific/Auckland'; // Home Assistant is in Amsterdam below
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadDayWord } from './lib/day_word.mjs';
import { calendarConnectionFromApi } from './lib/calendar_window.mjs';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/local/' + p, import.meta.url), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));

const events = new EventTarget(), kicked = [];
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.addEventListener = events.addEventListener.bind(events);
globalThis.dispatchEvent = events.dispatchEvent.bind(events);
globalThis.localStorage = { getItem: () => null, setItem() {} };
new Function(read('../casora-time.js'))(window);
new Function(read('00-finder.js'))();
new Function(read('06-abfall-fetch.js'))();
window.casoraKickAll = (reason) => kicked.push(reason);
window.casoraDevice.keyAny = () => 'calendar.mock_meal';
loadDayWord(window);

const WASTE = 'calendar.mock_waste', MEAL = 'calendar.mock_meal';
const answer = { [WASTE]: [], [MEAL]: [] };
const requests = [];
const hass = {
  config: { time_zone: 'Europe/Amsterdam' }, locale: { time_zone: 'server' }, entities: {}, devices: {},
  states: { [WASTE]: { state: 'off', attributes: {} }, [MEAL]: { state: 'off', attributes: {} } },
  callApi: async (_m, path) => { requests.push(path); return answer[path.split('?')[0].replace('calendars/', '')]; },
};
calendarConnectionFromApi(hass);
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass, shadowRoot: null } : null) };
// Days at the house, counted from Home Assistant's today.
const iso = (n) => { const w = window.casoraHomeWall(new Date(window.casoraHomeDayStart(Date.now(), hass, n) + 43200000), hass); return w.year + '-' + String(w.month).padStart(2, '0') + '-' + String(w.day).padStart(2, '0'); };
const allDay = (summary, n) => ({ summary, start: { date: iso(n) }, end: { date: iso(n + 1) } });
answer[WASTE] = [allDay('GFT', 0), allDay('PMD', 2), allDay('Restafval', 399)];
answer[MEAL] = [
  { ...allDay('Lasagne', 3), description: 'Total Time: 3600' },
  { summary: 'Kürbissuppe', description: 'Total Time: 1800', start: { dateTime: iso(1) + 'T12:00:00Z' }, end: { dateTime: iso(1) + 'T13:00:00Z' } },
];
const query = (path, k) => Date.parse(new URLSearchParams(path.slice(path.indexOf('?') + 1)).get(k));
const askedFor = (id, days) => requests.filter((p) => p.startsWith('calendars/' + id + '?') && Math.round((query(p, 'end') - query(p, 'start')) / 86400000) === days);
const midnight = window.casoraHomeDayStart(Date.now(), hass);

// Waste check: three of three titles are bin words, so the calendar is a Waste calendar; a repeat scan changes nothing.
assert.equal(await window.casoraWasteScan(hass, [WASTE]), true, 'waste check: the first scan changes the verdict');
assert.equal(window.casoraWasteCalendar(hass, WASTE, null), true, 'waste check: verdict');
assert.equal(await window.casoraWasteScan(hass, [WASTE]), false, 'waste check: a repeat scan is unchanged');

// Waste tile: the events ahead are kept for the tile and the popups; bins and countdown come from them.
for (let i = 0; i < 3; i++) window._casoraTrashFetch(hass, WASTE);
await settle();
assert.equal(window._casoraTrashCal.id, WASTE, 'waste tile: stored for the calendar');
assert.deepEqual(window._casoraTrashCal.ev.map((e) => e.summary), ['GFT', 'PMD', 'Restafval'], 'waste tile: events');
const waste = () => window.casoraDevice.waste(hass, { trash_calendar: WASTE });
assert.deepEqual(waste().bins.map((b) => [b.label, b.days]), [['GFT', 0], ['PMD', 2], ['Restafval', 399]], 'waste tile: a pickup today at the house counts, whatever the device\'s zone');
const [asked] = askedFor(WASTE, 400);
assert.equal(askedFor(WASTE, 400).length, 1, 'waste tile: one 400-day request, however often it renders');
// Home Assistant's whole today is inside the window, and the 399th day ahead.
assert.ok(query(asked, 'start') <= midnight && query(asked, 'start') >= midnight - 86400000, 'waste tile: the window starts at most a day before Home Assistant\'s midnight');
assert.ok(query(asked, 'end') >= midnight + 399 * 86400000, 'waste tile: the window reaches 399 days ahead');

// Meal plan: the 7 days as dishes, sorted by day, with the time from the description.
const src = read('03-popups.js');
const a = src.indexOf('// ── Küche: Rezept der Woche'), b = src.indexOf('\n})();', a);
assert.ok(a > -1 && b > a, 'recipe module found');
window._casoraUI = { v3: () => true, esc: String };
window._casoraHH = { on: () => true, label: (t) => t, layout: (o) => o };
window.casoraSvc = () => ({});
window.casoraDevice.keyAny = () => MEAL;
vm.runInContext(src.slice(a, b + 6), vm.createContext({ window, document, setTimeout, console, Date, JSON, Math }));
const R = window._casoraRecipe;
for (let i = 0; i < 3; i++) R.loadCal(hass);
await settle();
assert.deepEqual(R.cal.list.map((x) => [x.name, x.min, x.when.toISOString().slice(0, 10)]), [['Kürbissuppe', 30, iso(1)], ['Lasagne', 60, iso(3)]], 'meal plan: rows');
assert.equal(R.cal.err, false, 'meal plan: no error');
assert.equal(askedFor(MEAL, 7).length, 1, 'meal plan: one 7-day request, however often it renders');
assert.equal(query(askedFor(MEAL, 7)[0], 'start'), midnight, 'meal plan: the window starts at Home Assistant\'s midnight');

// A change Home Assistant pushes reaches the waste tile without a render asking first: stored, and the tiles redrawn.
window._casoraWasteCals = {};
kicked.length = 0;
hass.pushCalendar(WASTE, [allDay('PMD', 1), allDay('GFT', 3)]);
await settle();
assert.deepEqual(waste().bins.map((b) => [b.label, b.days]), [['GFT', 3], ['PMD', 1]], 'push: the waste tile counts from the new events');
assert.ok(kicked.includes('calendar'), 'push: the tiles are redrawn');
kicked.length = 0;
hass.pushCalendar(MEAL, [{ ...allDay('Pizza', 2) }]);
await settle();
assert.deepEqual(kicked, [], 'push: another calendar does not redraw the tiles');
assert.deepEqual(R.cal.list.map((x) => x.name), ['Pizza'], 'push: the meal plan shows it without waiting for a render');

// A new window whose first push is an error (here after a reconnect) is a failed read: every reader keeps what it had.
answer[WASTE] = [allDay('GFT', 0), allDay('PMD', 2), allDay('Restafval', 3)];
hass.pushCalendar(WASTE, answer[WASTE]);
await settle();
await window.casoraWasteScan(hass, [WASTE]);
assert.equal(window.casoraWasteCalendar(hass, WASTE, null), true, 'before the error: a Waste calendar');
const rows = window._casoraTrashCal.ev;
answer[WASTE] = answer[MEAL] = null;
hass.readyCalendar();
const changed = await window.casoraWasteScan(hass, [WASTE]);
await settle();
assert.equal(window._casoraTrashCal.ev, rows, 'first push an error: the waste tile keeps its events');
assert.equal(changed, false, 'first push an error: the waste check reports no change');
assert.equal(window.casoraWasteCalendar(hass, WASTE, null), true, 'first push an error: the waste check keeps its verdict');
assert.deepEqual(R.cal.list.map((x) => x.name), ['Pizza'], 'first push an error: the meal plan keeps its list');
assert.equal(R.cal.err, true, 'first push an error: the meal plan notes it');
// The next good push reaches all three.
hass.pushCalendar(WASTE, [allDay('Dentist', 1)]);
hass.pushCalendar(MEAL, [allDay('Risotto', 1)]);
await settle();
assert.deepEqual(window._casoraTrashCal.ev.map((e) => e.summary), ['Dentist'], 'good push: the waste tile');
await window.casoraWasteScan(hass, [WASTE]);
assert.equal(window.casoraWasteCalendar(hass, WASTE, null), false, 'good push: the waste check');
assert.deepEqual(R.cal.list.map((x) => x.name), ['Risotto'], 'good push: the meal plan');
assert.equal(R.cal.err, false, 'good push: the meal plan has no error');
console.log('calendar_readers_golden: ok');
process.exit(0);
