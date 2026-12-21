// The calendar popup asks for the month's events in the Display zone: casoraCalendarWindow (00-finder.js) gives the
// bounds, the popup requests exactly those instants, and cached events are reused only for the same instant bounds.
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraCalendarWindow,custom_components/casora/scripts/local/06-kalender.js#loadCache,K.load
//   node dev/unit/calendar_popup_display_zone.mjs
process.env.TZ = 'UTC';   // the browser (device) zone; Home Assistant's zone comes from the user's profile
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadCalendars } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn, calendarConnectionFromApi } from './lib/calendar_window.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

// Sat 12 Dec 2026, 13:00 UTC (14:00 in Amsterdam, CET).
const NOW = Date.UTC(2026, 11, 12, 13);
// A Date class whose "now" is the given instant (the popup's clock).
const clockAt = (now) => class extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
};

const CALENDAR = 'calendar.mock_a';
const bounds = (path) => { const u = new URL('http://ha/' + path); return [u.searchParams.get('start'), u.searchParams.get('end')]; };

// One popup. profile 'server' = Home Assistant's zone (Europe/Amsterdam), 'local' = the browser's zone.
function popup(profile, now = NOW) {
  const requests = [];
  const hass = {
    states: { [CALENDAR]: { state: 'off', attributes: {} } },
    locale: { language: 'en', time_zone: profile },
    config: { time_zone: 'Europe/Amsterdam' },
    callApi: (method, path) => { requests.push(path); return Promise.resolve([]); },
  };
  calendarConnectionFromApi(hass);
  const variables = { calendars: [{ entity: CALENDAR }] };
  const ha = { hass, shadowRoot: { querySelectorAll: () => [] } };
  const win = { casoraSettings: () => ({}), addEventListener() {} };
  loadCalendars(win);
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: clockAt(now), setTimeout: () => 0, console });
  loadDayWordIn(ctx);
  loadCalendarWindowIn(ctx);
  vm.runInContext(read('06a-kalender-filter.js'), ctx);
  vm.runInContext(read('06-kalender.js'), ctx);
  const K = win._casoraCalendar;
  // Shows a month (a local midnight, as the chevrons set it) and loads it; returns the requests that load made.
  async function show(month) {
    K.month = month;
    const before = requests.length;
    K.load(hass, variables);
    await settle();
    return requests.slice(before);
  }
  return { show, hass };
}

// Month cursors are wall dates: the first of the month at 00:00 UTC, whatever zone the browser is in.
const month = (y, m) => new Date(Date.UTC(y, m, 1));
const DEC = month(2026, 11), NOV = month(2026, 10), OCT = month(2026, 9), JAN = month(2027, 0);
const FEB = month(2027, 1), MAR = month(2027, 2);
const DEC_BOUNDS = ['2026-11-29T23:00:00.000Z', '2027-01-12T23:00:00.000Z'];

// 1. Request bounds: the Display zone's days, a month edge (grid from the month before), both DST changes
//    (28 Oct 2026 is inside Sep-Jan, 28 Mar 2027 inside Mar-Apr); device mode follows the browser.
{
  const cases = [
    ['Dec 2026: grid starts Mon 30 Nov, lookahead ends 13 Jan', 'server', DEC, DEC_BOUNDS],
    ['Oct 2026: starts before the autumn change (CEST start)', 'server', OCT, ['2026-09-27T22:00:00.000Z', '2027-01-12T23:00:00.000Z']],
    ['Feb 2027: the week of today starts the window', 'server', FEB, ['2026-12-06T23:00:00.000Z', '2027-03-14T23:00:00.000Z']],
    ['Mar 2027: the window ends after the spring change (CEST end)', 'server', MAR, ['2026-12-06T23:00:00.000Z', '2027-04-11T22:00:00.000Z']],
    ['device mode: the browser zone (UTC)', 'local', DEC, ['2026-11-30T00:00:00.000Z', '2027-01-13T00:00:00.000Z']],
  ];
  for (const [name, profile, month, expected] of cases) {
    const [path] = await popup(profile).show(month);
    assert.deepEqual(bounds(path), expected, name);
  }
  console.log('ok request bounds follow the Display zone (5 cases)');
}

// 2. The visible month and its request agree: each chevron step requests its own bounds.
{
  const p = popup('server');
  const steps = [
    [DEC, DEC_BOUNDS],
    [NOV, ['2026-10-25T23:00:00.000Z', '2027-01-12T23:00:00.000Z']],
    [JAN, ['2026-12-06T23:00:00.000Z', '2027-02-07T23:00:00.000Z']],
  ];
  for (const [month, expected] of steps) {
    const [path] = await p.show(month);
    assert.ok(path, 'a step with new bounds issues a request: ' + month.toISOString());
    assert.deepEqual(bounds(path), expected, 'month ' + month.toISOString() + ' requests its own bounds');
  }
  // Back to December: the store still holds that window, so the step reads it instead of asking again.
  assert.deepEqual(await p.show(DEC), [], 'back to December reads the stored answer');
  console.log('ok each month step requests its own bounds, back to December reads the store');
}

// 3. Cached events are not reused for different instant bounds, but are for the same ones.
{
  // Display zone New York: the month starts 30 Nov 05:00 UTC. Then the device zone (UTC) on the same calendar dates:
  // 30 Nov 00:00 UTC. A key of calendar dates alone would reuse the events; the instants differ, so it must fetch again.
  const p = popup('server');
  p.hass.config.time_zone = 'America/New_York';
  assert.deepEqual(bounds((await p.show(DEC))[0]), ['2026-11-30T05:00:00.000Z', '2027-01-13T05:00:00.000Z'], 'New York bounds');
  assert.deepEqual(await p.show(DEC), [], 'same bounds, same states: the cached events are reused');
  p.hass.locale.time_zone = 'local';
  const [path] = await p.show(DEC);
  assert.deepEqual(bounds(path), ['2026-11-30T00:00:00.000Z', '2027-01-13T00:00:00.000Z'], 'same dates, other instants: refetch');
  console.log('ok cache reused for equal bounds only');
}

// 4. The lookahead counts from today's Display-zone date. Browser (UTC) 31 Dec 23:30 is Amsterdam 1 Jan 00:30: another
//    month. The popup month is passed explicitly (December); the end is 2 Feb in Amsterdam, 1 Feb in UTC.
{
  const [path] = await popup('server', Date.UTC(2026, 11, 31, 23, 30)).show(DEC);
  assert.deepEqual(bounds(path), ['2026-11-29T23:00:00.000Z', '2027-02-01T23:00:00.000Z'], 'lookahead from 1 Jan in Amsterdam');
  console.log('ok lookahead uses the Display-zone date across a month change');
}

// 5. A window bound on each DST change day, with its exact instant. Midnight is CEST on 25 Oct 2026 (UTC+2) and CET on
//    28 Mar 2027 (UTC+1); the clock changes later that morning. The lookahead ends on the change day.
{
  const SEP = month(2026, 8);
  const [autumn] = await popup('server', Date.UTC(2026, 8, 23, 12)).show(SEP);
  assert.deepEqual(bounds(autumn), ['2026-08-30T22:00:00.000Z', '2026-10-24T22:00:00.000Z'], 'bound on 25 Oct 2026 (CEST)');
  const [spring] = await popup('server', Date.UTC(2027, 1, 24, 12)).show(FEB);
  assert.deepEqual(bounds(spring), ['2027-01-31T23:00:00.000Z', '2027-03-27T23:00:00.000Z'], 'bound on 28 Mar 2027 (CET)');
  console.log('ok window bounds on both DST change days');
}

// 6. Device mode with a browser zone that is not UTC: the bounds are New York midnights, not Amsterdam's. The zone is set
//    for this case only; process.env.TZ takes effect at runtime in Node.
{
  process.env.TZ = 'America/New_York';
  try {
    const [path] = await popup('local').show(DEC);
    assert.deepEqual(bounds(path), ['2026-11-30T05:00:00.000Z', '2027-01-13T05:00:00.000Z'], 'device mode: New York midnights');
    console.log('ok device mode follows a non-UTC browser zone');
  } finally {
    process.env.TZ = 'UTC';
  }
}
