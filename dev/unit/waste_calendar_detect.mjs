// Content verdicts use the current Bin types and only the normal Display-zone window.
//   node dev/unit/waste_calendar_detect.mjs
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraWasteContent,casoraWasteJudge,casoraWasteScan
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const store = {};
globalThis.window = globalThis;
let homeAssistant = null;
globalThis.document = { querySelector: () => homeAssistant };
globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
new Function(read('custom_components/casora/scripts/casora-time.js'))(window);
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();

assert.equal(typeof window.casoraWasteContent, 'function', 'the content verdict is available');
assert.equal(typeof window.casoraIsCalendarCard, 'function', 'calendar refresh selection is shared');
assert.equal(window.casoraIsCalendarCard({ _config: { state_display: 'window._casoraCalendar.tile()' } }), true, 'calendar cards are refresh targets');
assert.equal(window.casoraIsCalendarCard({ _config: { name: '[[[ return casoraHomeNext() ]]]' } }), true, 'greeting cards are refresh targets');
assert.equal(window.casoraIsCalendarCard({ _config: { custom_fields: { n: '[[[ return casoraHomeNext() ]]]' } } }), true, 'greeting subcards are refresh targets');
assert.equal(window.casoraIsCalendarCard({ _config: { name: 'ordinary' } }), false, 'unrelated cards are not refresh targets');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Restafval']), true, 'Dutch Bin type words match');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Restafval', 'Dentist']), true, 'three of four is a strict majority');
assert.equal(window.casoraWasteContent(['GFT', 'PMD']), false, 'two events are not enough');
assert.equal(window.casoraWasteContent(['GFT', 'Dentist']), false, 'two events are not enough even when all match');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Dentist', 'Visit']), false, 'exactly half is not a majority');
assert.equal(window.casoraWasteContent(['Dentist', 'Visit', 'Lunch']), false, 'a minority stays appointments');
window.CASORA_SETTINGS = { bin_types: { list: [{ words: ['textil'], color: '#123456' }, { words: ['textil'], color: '#654321' }] } };
assert.equal(window.casoraWasteContent(['TEXTILSAMMLUNG', 'Textil', 'textil']), true, 'Studio words match case-insensitively');
window._casoraTrashCal = { id: 'calendar.mock_waste', ev: [{ summary: 'TEXTILSAMMLUNG', start: { date: '2026-12-09' }, end: { date: '2026-12-10' } }] };
assert.equal(window.casoraDevice.waste({ states: { 'calendar.mock_waste': { state: 'off', attributes: {} } }, entities: {}, devices: {} },
  { trash_calendar: 'calendar.mock_waste' }).bins[0].color, '#123456', 'the tile and content matcher keep Studio order');
window.CASORA_SETTINGS = {};
delete window._casoraTrashCal;

// The Waste tile's bin rows stay in use for the greeting: a pickup is "Bio" tomorrow.
window.casoraDevice.waste = () => ({ bins: [{ label: 'Bio', days: 1 }] });
const id = 'calendar.mock_waste';
const greet = () => window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10));
const appointment = 'Morgen 00:00 GFT · Morgen Bio';

let apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
let apiCalls = 0, failNext = false, pendingFetch = null, checkNormal = true;
const hass = {
  config: { time_zone: 'Europe/Amsterdam' },
  locale: { time_zone: 'server' },
  states: { [id]: { state: 'off', attributes: { message: 'GFT', start_time: '2026-12-09 00:00:00' } } },
  entities: {},
  callApi: async (_method, path) => {
    apiCalls++;
    assert.match(path, /^calendars\/calendar\.mock_waste\?start=/);
    if (checkNormal) {
      const query = new URLSearchParams(path.slice(path.indexOf('?') + 1));
      assert.equal(query.get('start'), normalStart, 'the fetch starts at the Display-zone window');
      assert.equal(query.get('end'), normalEnd, 'the fetch ends at the Display-zone window');
    }
    if (failNext) { failNext = false; throw new Error('offline'); }
    return pendingFetch ? pendingFetch() : apiEvents;
  },
};
window.casoraSettings = () => ({ calendars: [{ entity: id }] });
const normal = window.casoraCalendarWindow(hass);
const normalStart = normal.s.toISOString(), normalEnd = normal.e.toISOString();
const realWall = window.casoraWall;
const scan = (h = hass) => window.casoraWasteScan(h, [id]);
const verdict = (h = hass) => window.casoraWasteCalendar(h, id, null);

// Before the first fetch there is no verdict: the calendar is still an appointment.
const realScan = window.casoraWasteScan;
window.casoraWasteScan = () => Promise.resolve(false);
assert.equal(greet(), appointment, 'before the first fetch, the calendar is still an appointment');
window.casoraWasteScan = realScan;

// Three bin-like titles: a verdict, the calendar leaves the greeting, and a repeat scan does not fetch again.
assert.equal(await scan(), true, 'the first scan changes the verdict');
assert.equal(verdict(), true, 'three of three is a Waste calendar');
assert.equal(greet(), 'Morgen Bio', 'a detected Waste calendar is left out of the greeting');
const callsAfterFirst = apiCalls;
assert.equal(await scan(), false, 'a repeated matching verdict is unchanged');
assert.equal(apiCalls, callsAfterFirst, 'a current verdict is not fetched again');

// Appointment titles: two, tied, and minority titles keep the calendar in the greeting.
for (const summaries of [['GFT', 'PMD'], ['GFT', 'PMD', 'Dentist', 'Visit'], ['GFT', 'Dentist', 'Visit', 'Lunch']]) {
  apiEvents = summaries.map((summary) => ({ summary }));
  delete window._casoraWasteCals[id];
  await scan();
  assert.equal(verdict(), false, 'two, tied, and minority titles do not detect a Waste calendar');
  assert.equal(greet(), appointment, 'a negative verdict keeps the appointment in the greeting');
}

// Popup-month fetch: a judgement for another span cannot change the verdict.
apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
delete window._casoraWasteCals[id];
await scan();
const otherMonth = { s: new Date(normal.s.getFullYear(), normal.s.getMonth() - 2, 1), e: new Date(normal.e.getFullYear(), normal.e.getMonth() - 1, 1) };
assert.equal(window.casoraWasteJudge(hass, id, [{ summary: 'Dentist' }], otherMonth), false, 'a popup-month judgement is rejected');
assert.equal(verdict(), true, 'a popup-month fetch cannot replace the verdict');

// Display-zone day: a new Display day makes the verdict stale even when the window endpoints stay put.
window.casoraWall = () => ({ year: 2026, month: 12, day: 9 });
assert.equal(verdict(), false, 'a new Display day makes the verdict stale');
window.casoraWall = realWall;
assert.equal(verdict(), true, 'back on the judged day, the verdict applies again');

// A shifted default window cannot reuse the verdict.
const defaultWindow = window.casoraCalendarWindow;
window.casoraCalendarWindow = () => ({ s: new Date(normal.s.getTime() + 86400000), e: new Date(normal.e.getTime() + 86400000) });
assert.equal(verdict(), false, 'a shifted default date window cannot reuse a stale verdict');
window.casoraCalendarWindow = defaultWindow;

// A failed fetch keeps the last verdict.
window.casoraWall = () => ({ year: 2026, month: 12, day: 9 });
const kept = { ...window._casoraWasteCals[id] };
failNext = true;
assert.equal(await scan(), false, 'a failed fetch reports no change');
assert.deepEqual(window._casoraWasteCals[id], kept, 'the last verdict is kept after a failed fetch');
window.casoraWall = realWall;

// A pending fetch is reused: a redraw while it is in flight does not fire a second request.
delete window._casoraWasteCals[id];
const resolvers = [];
pendingFetch = () => new Promise((resolve) => resolvers.push(resolve));
const callsBefore = apiCalls;
const first = scan(), second = scan();
assert.equal(apiCalls, callsBefore + 1, 'a pending fetch is reused, not repeated');
apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
resolvers[0](apiEvents);
await Promise.all([first, second]);
pendingFetch = null;
assert.equal(verdict(), true, 'the settled fetch sets the verdict');

// A Display-zone change is a different window: the verdict of the other zone is not reused.
checkNormal = false;
apiEvents = [{ summary: 'Dentist' }];
const shiftedZone = { ...hass, config: { time_zone: 'Pacific/Auckland' } };
const callsBeforeZoneShift = apiCalls;
await window.casoraWasteScan(shiftedZone, [id]);
assert.equal(apiCalls, callsBeforeZoneShift + 1, 'a Display-zone change fetches again');
assert.equal(verdict(shiftedZone), false, 'a zone shift does not reuse the old verdict');
checkNormal = true;

// Config-set and unrelated calendars.
hass.states['calendar.configured'] = { state: 'off', attributes: {} };
hass.states['calendar.other'] = { state: 'off', attributes: {} };
window.casoraDevice.waste = () => ({ bins: [] });
assert.equal(window.casoraWasteCalendar(hass, 'calendar.configured', 'calendar.configured'), true, 'a configured Waste calendar is recognized');
assert.equal(window.casoraWasteCalendar(hass, 'calendar.other', null), false, 'an unrelated calendar has no warning');

console.log('waste calendar content detection ok');
