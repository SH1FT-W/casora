// Content verdicts use the current Bin types and only the normal Display-zone window.
//   node dev/unit/waste_calendar_detect.mjs
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraWasteContent,casoraWasteJudge,casoraWasteScan
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const store = {};
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
new Function(read('custom_components/casora/scripts/casora-time.js'))(window);
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();

assert.equal(typeof window.casoraWasteContent, 'function', 'the content verdict is available');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Restafval']), true, 'Dutch Bin type words match');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Restafval', 'Dentist']), true, 'three of four is a strict majority');
assert.equal(window.casoraWasteContent(['GFT', 'PMD']), false, 'two events are not enough');
assert.equal(window.casoraWasteContent(['GFT', 'Dentist']), false, 'two events are not enough even when all match');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Dentist', 'Visit']), false, 'exactly half is not a majority');
assert.equal(window.casoraWasteContent(['Dentist', 'Visit', 'Lunch']), false, 'a minority stays appointments');

let apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
let checkNormal = true;
const hass = {
  config: { time_zone: 'Europe/Amsterdam' },
  states: { 'calendar.mock_waste': { state: 'off', attributes: { message: 'GFT', start_time: '2026-12-09 00:00:00' } } },
  entities: {},
  callApi: async (_method, path) => {
    assert.match(path, /^calendars\/calendar\.mock_waste\?start=/);
    if (checkNormal) {
      const query = new URLSearchParams(path.slice(path.indexOf('?') + 1));
      assert.equal(query.get('start'), normalStart, 'the fetch starts at the Display-zone window');
      assert.equal(query.get('end'), normalEnd, 'the fetch ends at the Display-zone window');
    }
    return apiEvents;
  },
};
window.casoraSettings = () => ({ calendars: [{ entity: 'calendar.mock_waste' }] });
const normal = window.casoraCalendarWindow(hass);
const normalStart = normal.s.toISOString(), normalEnd = normal.e.toISOString();
const before = window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10));
assert.match(before, /GFT/, 'before fetching, a calendar is still an appointment');
await window.casoraWasteScan(hass, ['calendar.mock_waste']);
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), true, 'the fetched calendar is detected');
assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)), '', 'the greeting skips it after fetch');

const otherMonth = { s: new Date(normal.s.getFullYear(), normal.s.getMonth() - 2, 1), e: new Date(normal.e.getFullYear(), normal.e.getMonth() - 1, 1) };
window.casoraWasteJudge(hass, 'calendar.mock_waste', [{ summary: 'Dentist' }], otherMonth);
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), true, 'a popup-month fetch cannot replace the verdict');

new Function('window', read('custom_components/casora/scripts/local/06a-kalender-filter.js'))(window);
const oldTimeout = globalThis.setTimeout;
globalThis.setTimeout = () => 0;
try { new Function(read('custom_components/casora/scripts/local/06-kalender.js'))(); }
finally { globalThis.setTimeout = oldTimeout; }
apiEvents = [{ summary: 'Dentist' }];
const calendars = [{ entity: 'calendar.mock_waste' }];
window._casoraCalendar.load(hass, { calendars });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false, 'the normal calendar fetch updates a negative verdict');
assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)), 'Morgen 00:00 GFT', 'a negative verdict keeps the appointment');

checkNormal = false;
apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
window._casoraCalendar.month = new Date(normal.s.getFullYear(), normal.s.getMonth() - 2, 1);
window._casoraCalendar.load(hass, { calendars });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false, 'a real popup-month fetch cannot change the normal-window verdict');

hass.states['calendar.configured'] = { state: 'off', attributes: {} };
hass.states['calendar.other'] = { state: 'off', attributes: {} };
assert.equal(window.casoraWasteCalendar(hass, 'calendar.configured', 'calendar.configured'), true, 'a configured Waste calendar is recognized');
assert.equal(window.casoraWasteCalendar(hass, 'calendar.other', null), false, 'an unrelated calendar has no warning');
console.log('waste calendar content detection ok');
