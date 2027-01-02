// The calendar popup sorts appointments into days, reads their clock times and finds "today" in the Display zone, like the
// Day line and the Week screensaver. Browser in America/New_York, profile "server" = Europe/Amsterdam: a month edge and both
// Amsterdam clock-change days (25 Oct 2026, 25 hours; 28 Mar 2027, 23 hours). Device mode keeps the browser's zone.
// @deckt: custom_components/casora/scripts/local/06-kalender.js#onDay,row,monthHtml,K.html,loadCache
//   node dev/unit/calendar_popup_zone_days.mjs
process.env.TZ = 'America/New_York';   // the browser (device) zone
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadCalendars } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn, calendarConnectionFromApi } from './lib/calendar_window.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
const clockAt = (now) => class extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
};

const CALENDAR = 'calendar.mock_a';
const timed = (summary, start, end) => ({ summary, start: { dateTime: start }, end: { dateTime: end } });
const allDay = (summary, start, end) => ({ summary, start: { date: start }, end: { date: end } });

// One popup that shows `events` (Home Assistant's answer) at `now`. profile 'server' = Amsterdam, 'local' = the browser's zone.
async function popup(profile, now, events) {
  const hass = {
    states: { [CALENDAR]: { state: 'off', attributes: {} } },
    locale: { language: 'en', time_zone: profile, time_format: '24' },
    config: { time_zone: 'Europe/Amsterdam' },
    callApi: () => Promise.resolve(events),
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
  K.load(hass, variables);
  await settle();
  // The day's rows as "time name" ("ganztägig" for an all-day one), and the day-view texts.
  return {
    K,
    rows(day) {
      K.sel = day;
      const html = K.html('day', variables);
      return [...html.matchAll(/class="hcal-tm"[^>]*>([^<]*)<\/div><div class="hcal-tx"><div class="hcal-tt">([^<]*)</g)].map(m => `${m[1]} ${m[2]}`);
    },
  };
}

// Case table: [name, profile, now, events, { day: rows }]. Times are Amsterdam clock times; in New York they are 5-6 hours earlier.
const NOW = Date.UTC(2026, 11, 20, 12);
const cases = [
  ['month edge: 00:30 on 1 Jan is 1 Jan in Amsterdam (still 31 Dec in New York)', 'server', NOW,
    [timed('Late', '2027-01-01T00:30:00+01:00', '2027-01-01T01:30:00+01:00'), allDay('Holiday', '2027-01-01', '2027-01-02'),
      timed('Eve', '2026-12-31T23:30:00+01:00', '2027-01-01T00:00:00+01:00')],
    { '2026-12-31': ['23:30 Eve'], '2027-01-01': ['ganztägig Holiday', '00:30 Late'] }],
  ['autumn change 25 Oct 2026 (25 hours): both ends of the long day', 'server', Date.UTC(2026, 9, 20, 12),
    [timed('Night', '2026-10-25T00:30:00+02:00', '2026-10-25T01:30:00+02:00'), timed('Last', '2026-10-25T23:30:00+01:00', '2026-10-26T00:00:00+01:00'),
      timed('Next', '2026-10-26T00:10:00+01:00', '2026-10-26T01:00:00+01:00'), allDay('Fest', '2026-10-25', '2026-10-26')],
    { '2026-10-24': [], '2026-10-25': ['ganztägig Fest', '00:30 Night', '23:30 Last'], '2026-10-26': ['00:10 Next'] }],
  ['spring change 28 Mar 2027 (23 hours): both ends of the short day', 'server', Date.UTC(2027, 2, 20, 12),
    [timed('Early', '2027-03-28T01:30:00+01:00', '2027-03-28T02:30:00+01:00'), timed('Eve', '2027-03-28T23:30:00+02:00', '2027-03-29T00:00:00+02:00'),
      timed('Next', '2027-03-29T00:15:00+02:00', '2027-03-29T01:00:00+02:00'), allDay('Messe', '2027-03-28', '2027-03-29')],
    { '2027-03-27': [], '2027-03-28': ['ganztägig Messe', '01:30 Early', '23:30 Eve'], '2027-03-29': ['00:15 Next'] }],
  ['device mode: the browser zone, as before', 'local', NOW,
    [timed('Late', '2027-01-01T00:30:00+01:00', '2027-01-01T01:30:00+01:00'), allDay('Holiday', '2027-01-01', '2027-01-02')],
    { '2026-12-31': ['18:30 Late'], '2027-01-01': ['ganztägig Holiday'] }],
];
for (const [name, profile, now, events, days] of cases) {
  const p = await popup(profile, now, events);
  for (const [day, expected] of Object.entries(days)) assert.deepEqual(p.rows(day), expected, `${name}: ${day}`);
}
console.log(`ok popup days and times follow the Display zone (${cases.length} cases)`);
// Calendar navigation and day cells only show another day: opening routes for a finger.
{
  const cal = (await popup('server', Date.UTC(2027, 0, 1, 1), [])).K.html('month', { calendars: [{ entity: CALENDAR }] });
  assert.match(cal, /data-casora-open="" data-hcal="day:/, 'a calendar day cell opens its day');
  assert.match(cal, /data-casora-open="" data-hcal="[^"]*nav:1"/, 'the calendar navigation opens the next period');
}

// "Today" is the Display zone's day: 20:00 on 31 Dec in New York is 02:00 on 1 Jan in Amsterdam.
{
  const now = Date.UTC(2027, 0, 1, 1);   // 31 Dec 20:00 New York, 1 Jan 02:00 Amsterdam
  const mark = async (profile) => (await popup(profile, now, [])).K.html('month', { calendars: [{ entity: CALENDAR }] })
    .match(/class="hcal-d[^"]*\bt\b[^"]*" (?:data-casora-open="" )?data-hcal="day:([\d-]+)"/)[1];
  assert.equal(await mark('server'), '2027-01-01', 'server: today is 1 Jan');
  assert.equal(await mark('local'), '2026-12-31', 'device: today is 31 Dec');
}
console.log('ok today follows the Display zone');
