// Content verdicts use the current Bin types and only the normal Display-zone window.
//   node dev/unit/waste_calendar_detect.mjs
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraWasteContent,casoraWasteJudge,casoraWasteScan
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { calendarConnectionFromApi } from './lib/calendar_window.mjs';
import { loadClockTexts } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const store = {};
globalThis.window = globalThis;
let homeAssistant = null;
globalThis.document = { querySelector: () => homeAssistant };
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = () => {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
new Function(read('custom_components/casora/scripts/casora-time.js'))(window);
loadClockTexts(window);
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();

assert.equal(typeof window.casoraWasteContent, 'function', 'the content verdict is available');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Restafval']), true, 'Dutch Bin type words match');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Restafval', 'Dentist']), true, 'three of four is a strict majority');
assert.equal(window.casoraWasteContent(['GFT', 'PMD']), false, 'two events are not enough');
assert.equal(window.casoraWasteContent(['GFT', 'Dentist']), false, 'two events are not enough even when all match');
assert.equal(window.casoraWasteContent(['GFT', 'PMD', 'Dentist', 'Visit']), false, 'exactly half is not a majority');
assert.equal(window.casoraWasteContent(['Dentist', 'Visit', 'Lunch']), false, 'a minority stays appointments');
window.CASORA_SETTINGS = { bin_types: { list: [{ words: ['textil'], color: '#123456' }, { words: ['textil'], color: '#654321' }] } };
assert.equal(window.casoraWasteContent(['TEXTILSAMMLUNG', 'Textil', 'textil']), true, 'Studio words match case-insensitively');
// A pickup tomorrow, so the test does not age out with the calendar.
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
window._casoraTrashCal = { id: 'calendar.mock_waste', ev: [{ summary: 'TEXTILSAMMLUNG', start: { date: day(1) }, end: { date: day(2) } }] };
assert.equal(window.casoraDevice.waste({ states: { 'calendar.mock_waste': { state: 'off', attributes: {} } }, entities: {}, devices: {} },
  { trash_calendar: 'calendar.mock_waste' }).bins[0].color, '#123456', 'the tile and content matcher keep Studio order');
window.CASORA_SETTINGS = {};
delete window._casoraTrashCal;

// The Waste tile's bin rows stay in use for the greeting: a pickup is "Bio" tomorrow.
window.casoraDevice.waste = () => ({ today: '2026-12-08', bins: [{ label: 'Bio', days: 1 }] });
const id = 'calendar.mock_waste';
const greet = () => window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10));
const appointment = 'Morgen 00:00 GFT · Morgen Bio';

const ev = (summary) => ({ summary, start: { date: '2026-12-09' }, end: { date: '2026-12-10' } });
let apiEvents = ['GFT', 'PMD', 'Restafval'].map(ev);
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
calendarConnectionFromApi(hass);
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
  apiEvents = summaries.map(ev); hass.pushCalendar(id, apiEvents); // the store follows a push
  delete window._casoraWasteCals[id];
  await scan();
  assert.equal(verdict(), false, 'two, tied, and minority titles do not detect a Waste calendar');
  assert.equal(greet(), appointment, 'a negative verdict keeps the appointment in the greeting');
}

// Popup-month fetch: a judgement for another span cannot change the verdict.
apiEvents = ['GFT', 'PMD', 'Restafval'].map(ev); hass.pushCalendar(id, apiEvents);
delete window._casoraWasteCals[id];
await scan();
const otherMonth = { s: new Date(normal.s.getFullYear(), normal.s.getMonth() - 2, 1), e: new Date(normal.e.getFullYear(), normal.e.getMonth() - 1, 1) };
assert.equal(window.casoraWasteJudge(hass, id, [{ summary: 'Dentist' }], otherMonth), false, 'a popup-month judgement is rejected');
assert.equal(verdict(), true, 'a popup-month fetch cannot replace the verdict');

// The verdict belongs to the fetched window: a new Display day inside the same window keeps it (no greeting flicker).
// The window's end follows today + 32 days late in the month, so pick another day of this month that keeps the same
// window (a fixed date expired with the calendar); without one there is no such day to check today.
const today = realWall(new Date(), hass);
const sameWindow = (wall) => {
  window.casoraWall = () => wall;
  const w = window.casoraCalendarWindow(hass);
  window.casoraWall = realWall;
  return +w.s === +normal.s && +w.e === +normal.e;
};
const other = Array.from({ length: 31 }, (_, i) => ({ year: today.year, month: today.month, day: i + 1 }))
  .find((w) => w.day !== today.day && new Date(Date.UTC(w.year, w.month - 1, w.day)).getUTCMonth() === today.month - 1 && sameWindow(w));
if (other) {
  window.casoraWall = () => other;
  assert.equal(verdict(), true, 'a new Display day in the same window keeps the verdict');
  window.casoraWall = realWall;
}

// A shifted default window cannot reuse the verdict.
const defaultWindow = window.casoraCalendarWindow;
window.casoraCalendarWindow = () => ({ s: new Date(normal.s.getTime() + 86400000), e: new Date(normal.e.getTime() + 86400000) });
assert.equal(verdict(), false, 'a shifted default date window cannot reuse a stale verdict');
window.casoraCalendarWindow = defaultWindow;

// A failed read keeps the last verdict (a window the store has not read yet, here another Display zone).
const kept = { ...window._casoraWasteCals[id] };
const callsBeforeFailure = apiCalls;
failNext = true;
checkNormal = false;
assert.equal(await window.casoraWasteScan({ ...hass, config: { time_zone: 'America/New_York' } }, [id]), false, 'a failed read reports no change');
assert.equal(apiCalls, callsBeforeFailure + 1, 'a new window is read');
assert.deepEqual(window._casoraWasteCals[id], kept, 'the last verdict is kept after a failed read');

// A pending read is reused: a redraw while it is in flight does not fire a second request.
const resolvers = [];
pendingFetch = () => new Promise((resolve) => resolvers.push(resolve));
const callsBefore = apiCalls;
const tokyo = { ...hass, config: { time_zone: 'Asia/Tokyo' } };
const first = scan(tokyo), second = scan(tokyo);
assert.equal(apiCalls, callsBefore + 1, 'a pending read is reused, not repeated');
apiEvents = ['GFT', 'PMD', 'Restafval'].map(ev);
resolvers[0](apiEvents);
await Promise.all([first, second]);
pendingFetch = null;
assert.equal(verdict(tokyo), true, 'the settled read sets the verdict of its window');

// A Display-zone change is a different window: the verdict of the other zone is not reused.
checkNormal = false;
apiEvents = [ev('Dentist')];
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
process.exit(0); // a failed subscribe leaves the store's retry timer pending
