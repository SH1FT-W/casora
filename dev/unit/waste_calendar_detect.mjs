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

let apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
const appointmentCases = [
  ['GFT', 'PMD'],
  ['GFT', 'PMD', 'Dentist', 'Visit'],
  ['GFT', 'Dentist', 'Visit', 'Lunch'],
];
let checkNormal = true, apiCalls = 0, deferredFetch = null;
const hass = {
  config: { time_zone: 'Europe/Amsterdam' },
  locale: { time_zone: 'server' },
  states: { 'calendar.mock_waste': { state: 'off', attributes: { message: 'GFT', start_time: '2026-12-09 00:00:00' } } },
  entities: {},
  callApi: async (_method, path) => {
    apiCalls++;
    assert.match(path, /^calendars\/calendar\.mock_waste\?start=/);
    if (checkNormal) {
      const query = new URLSearchParams(path.slice(path.indexOf('?') + 1));
      assert.equal(query.get('start'), normalStart, 'the fetch starts at the Display-zone window');
      assert.equal(query.get('end'), normalEnd, 'the fetch ends at the Display-zone window');
    }
    return deferredFetch ? deferredFetch() : apiEvents;
  },
};
window.casoraSettings = () => ({ calendars: [{ entity: 'calendar.mock_waste' }] });
const normal = window.casoraCalendarWindow(hass);
const normalStart = normal.s.toISOString(), normalEnd = normal.e.toISOString();
const realWaste = window.casoraDevice.waste, realScan = window.casoraWasteScan;
window.casoraDevice.waste = () => ({ bins: [{ label: 'GFT', days: 1 }] });
window.casoraWasteScan = () => Promise.resolve(false);
assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)), 'Morgen 00:00 GFT · Morgen GFT',
  'before fetching, a bin-like title remains an appointment in the state fallback');
window.casoraDevice.waste = realWaste;
window.casoraWasteScan = realScan;
const before = window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10));
assert.match(before, /GFT/, 'before fetching, a calendar is still an appointment');
await window.casoraWasteScan(hass, ['calendar.mock_waste']);
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), true, 'the fetched calendar is detected');
await new Promise((resolve) => setImmediate(resolve));
let cardRefreshes = 0;
window.casoraKickAll = (_reason, predicate) => {
  cardRefreshes++;
  assert.equal(predicate({ _config: { state_display: 'window._casoraCalendar.tile()' } }), true, 'scan refresh uses the shared calendar-card predicate');
};
window._casoraWasteCals['calendar.mock_waste'].ts = 0;
assert.equal(await window.casoraWasteScan(hass, ['calendar.mock_waste']), false, 'a repeated matching verdict is unchanged');
assert.equal(cardRefreshes, 0, 'an unchanged verdict does not redraw calendar cards');
delete window.casoraKickAll;
assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)), '', 'the greeting skips it after fetch');
window.casoraDevice.waste = () => ({ bins: [{ label: 'GFT', days: 1 }] });
assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)), 'Morgen GFT',
  'an explicitly detected Waste calendar is skipped once, not repeated as an appointment');
window.casoraDevice.waste = realWaste;
await new Promise((resolve) => setImmediate(resolve));

for (const summaries of appointmentCases) {
  apiEvents = summaries.map((summary) => ({ summary }));
  window._casoraWasteCals['calendar.mock_waste'].ts = 0;
  await window.casoraWasteScan(hass, ['calendar.mock_waste']);
  assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false, 'two, tied, and minority bin titles do not detect a Waste calendar');
  window.casoraDevice.waste = () => ({ bins: [{ label: 'GFT', days: 1 }] });
  assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)), 'Morgen 00:00 GFT · Morgen GFT', 'non-majority same-bin titles stay appointments in the state fallback');
}
window.casoraDevice.waste = realWaste;
await new Promise((resolve) => setImmediate(resolve));
apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
window._casoraWasteCals['calendar.mock_waste'].ts = 0;
await window.casoraWasteScan(hass, ['calendar.mock_waste']);

const otherMonth = { s: new Date(normal.s.getFullYear(), normal.s.getMonth() - 2, 1), e: new Date(normal.e.getFullYear(), normal.e.getMonth() - 1, 1) };
window.casoraWasteJudge(hass, 'calendar.mock_waste', [{ summary: 'Dentist' }], otherMonth, true);
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), true, 'a popup-month fetch cannot replace the verdict');
const realWall = window.casoraWall;
window.casoraWall = () => ({ year: 2026, month: 12, day: 8 });
const stableSpan = window.casoraCalendarWindow(hass);
window.casoraWasteJudge(hass, 'calendar.mock_waste', apiEvents, stableSpan, true);
assert.equal(+stableSpan.e, +window.casoraCalendarWindow(hass).e, 'the selected dates keep the default window endpoints stable');
window.casoraWall = () => ({ year: 2026, month: 12, day: 9 });
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false, 'a new Display calendar day invalidates the verdict even when the window endpoints stay put');
window.casoraWall = realWall;
const defaultWindow = window.casoraCalendarWindow;
window.casoraCalendarWindow = () => ({ s: new Date(normal.s.getTime() + 86400000), e: new Date(normal.e.getTime() + 86400000) });
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false, 'a shifted default date window cannot reuse a stale verdict');
window.casoraCalendarWindow = defaultWindow;
checkNormal = false;
apiEvents = [{ summary: 'Dentist' }];
const shiftedZone = { ...hass, config: { time_zone: 'Pacific/Auckland' } };
const callsBeforeZoneShift = apiCalls;
await window.casoraWasteScan(shiftedZone, ['calendar.mock_waste']);
assert.equal(apiCalls, callsBeforeZoneShift + 1, 'a Display-zone change gets a new scan throttle key');
assert.equal(window.casoraWasteCalendar(shiftedZone, 'calendar.mock_waste', null), false, 'a zone shift does not reuse the old verdict');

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
window.casoraDevice.waste = () => ({ bins: [{ label: 'GFT', days: 1 }] });
assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)),
  'Morgen 00:00 GFT · Morgen GFT', 'the calendar-module path keeps a same-bin title as an appointment without a positive verdict');
window.casoraDevice.waste = realWaste;

for (const summaries of appointmentCases) {
  apiEvents = summaries.map((summary) => ({ summary }));
  window._casoraWasteCals['calendar.mock_waste'].ts = 0;
  window._casoraCalendar.load(hass, { calendars });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false, 'the calendar module keeps two, tied, and minority titles negative');
  window.casoraDevice.waste = () => ({ bins: [{ label: 'GFT', days: 1 }] });
  assert.equal(window.casoraHomeNext(hass, { casora_greeting_next: true }, new Date(2026, 11, 8, 10)), 'Morgen 00:00 GFT · Morgen GFT', 'non-majority same-bin titles stay appointments in the calendar-module path');
}
window.casoraDevice.waste = realWaste;

checkNormal = false;
apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
window.casoraWasteJudge(hass, 'calendar.mock_waste', apiEvents, normal, true);
const displayWall = window.casoraWall(new Date(), hass);
window._casoraCalendar.month = new Date(displayWall.year, displayWall.month - 1, 1);
apiEvents = [{ summary: 'Dentist' }];
window._casoraCalendar.load(hass, { calendars }, true);
await new Promise((resolve) => setImmediate(resolve));
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), true,
  'a popup fetch for the current month cannot replace the verdict even when its span matches the default window');
apiEvents = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
window._casoraCalendar.month = new Date(normal.s.getFullYear(), normal.s.getMonth() - 2, 1);
window._casoraCalendar.load(hass, { calendars });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), true, 'a real popup-month fetch cannot change the normal-window verdict');

hass.states['calendar.configured'] = { state: 'off', attributes: {} };
hass.states['calendar.other'] = { state: 'off', attributes: {} };
assert.equal(window.casoraWasteCalendar(hass, 'calendar.configured', 'calendar.configured'), true, 'a configured Waste calendar is recognized');
assert.equal(window.casoraWasteCalendar(hass, 'calendar.other', null), false, 'an unrelated calendar has no warning');

const realDayWall = window.casoraWall;
let finishFetch;
window.casoraWall = () => ({ year: 2026, month: 12, day: 8 });
window._casoraWasteCals['calendar.mock_waste'].ts = 0;
window._casoraWasteCals['calendar.other'] = { key: '', waste: null, ts: 0 };
const overlapCalls = [];
const overlapHass = {
  ...hass,
  callApi: (_method, path) => new Promise((resolve) => overlapCalls.push({ path, resolve })),
};
const inFlight = window.casoraWasteScan(overlapHass, ['calendar.mock_waste', 'calendar.other']);
assert.equal(overlapCalls.length, 2, 'the dashboard starts one request for each calendar');
assert.strictEqual(window.casoraWasteScan(overlapHass, ['calendar.other', 'calendar.mock_waste']), inFlight,
  'same-window callers with identical lists share the scan promise');
const joined = window.casoraWasteScan(overlapHass, ['calendar.mock_waste']);
assert.equal(overlapCalls.length, 2, 'the Studio scope joins overlapping calendar work without another request');
let joinedSettled = false;
joined.then(() => { joinedSettled = true; });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(joinedSettled, false, 'the overlapping Studio caller waits for the dashboard calendar verdict');
window.casoraWall = () => ({ year: 2026, month: 12, day: 9 });
const nextWindow = window.casoraWasteScan(overlapHass, ['calendar.mock_waste']);
assert.equal(overlapCalls.length, 3, 'a different current window starts its own request');
assert.notStrictEqual(nextWindow, joined, 'different windows do not join');
const events = ['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary }));
overlapCalls.slice(0, 2).forEach(({ resolve }) => resolve(events));
await Promise.all([inFlight, joined]);
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false,
  'a scan dispatched before midnight cannot commit after the Display day changes');
overlapCalls[2].resolve(events);
await nextWindow;
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), true,
  'the new Display-day scan can commit with stable endpoints');

window.casoraWall = () => ({ year: 2026, month: 12, day: 8 });
delete window._casoraWasteCals['calendar.mock_waste'];
hass.states['calendar.mock_waste'].last_updated = 'late-window-test';
const calendarCalls = apiCalls;
deferredFetch = () => new Promise((resolve) => { finishFetch = resolve; });
homeAssistant = { hass };
window._casoraCalendar.next(hass.states, { calendars }, null, new Date(2026, 11, 8, 10));
assert.equal(apiCalls, calendarCalls + 1, 'the calendar module starts its normal-window fetch');
window.casoraWall = () => ({ year: 2026, month: 12, day: 9 });
finishFetch(['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary })));
await new Promise((resolve) => setImmediate(resolve));
assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false,
  'the calendar module cannot commit a pre-midnight verdict after the Display day changes');
homeAssistant = null;
deferredFetch = null;
window.casoraWall = realDayWall;

const realNow = Date.now;
let now = realNow();
Date.now = () => now;
try {
  window.casoraWall = () => ({ year: 2026, month: 12, day: 8 });
  delete window._casoraWasteCals['calendar.mock_waste'];
  const stalledCalls = [];
  const stalledHass = {
    ...hass,
    callApi: (_method, path) => new Promise((resolve) => stalledCalls.push({ path, resolve })),
  };
  const stalled = window.casoraWasteScan(stalledHass, ['calendar.mock_waste']);
  assert.equal(stalledCalls.length, 1, 'a stalled calendar scan starts one request');
  now += 300001;
  const retry = window.casoraWasteScan(stalledHass, ['calendar.mock_waste']);
  assert.equal(stalledCalls.length, 2, 'a same-window stalled request expires after five minutes');
  stalledCalls[0].resolve(['GFT', 'PMD', 'Restafval'].map((summary) => ({ summary })));
  await stalled;
  assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false,
    'a replaced same-window request cannot commit its late verdict');
  assert.strictEqual(window.casoraWasteScan(stalledHass, ['calendar.mock_waste']), retry,
    'the replaced request cannot clear the current retry slot');
  stalledCalls[1].resolve([{ summary: 'Dentist' }]);
  await retry;
  assert.equal(window.casoraWasteCalendar(hass, 'calendar.mock_waste', null), false,
    'the current retry commits its verdict');
  assert.equal(window._casoraWasteCals['calendar.mock_waste'].waste, false,
    'the current retry replaces the stale verdict with its own result');
} finally {
  Date.now = realNow;
  window.casoraWall = realDayWall;
}

console.log('waste calendar content detection ok');
