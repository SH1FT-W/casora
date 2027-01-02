// Golden rows: one fake Home Assistant answer gives the popup day list, the Agenda tile pick, the greeting, the Day line,
// the Week and the Calendar screensaver the same rows as before the one calendar store. And one request per calendar
// and window, however many views (or screensaver slots) ask for it.
// @deckt: custom_components/casora/scripts/local/06-kalender.js#loadCache,K.next,K.html,custom_components/casora/scripts/local/46-screensaver.js#S.events,DRAW.linie,DRAW.woche,DRAW.kalender,custom_components/casora/scripts/local/00-finder.js#casoraHomeNext,casoraCalendarEvents
//   node dev/unit/calendar_store_golden.mjs
process.env.TZ = 'UTC';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars, finderSrc } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn, calendarConnectionFromApi } from './lib/calendar_window.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));
const now = Date.UTC(2054, 10, 13, 10);
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}

const timed = (summary, start, end) => ({ summary, start: { dateTime: start }, end: { dateTime: end } });
const answer = {
  'calendar.mock_a': [
    timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z'),
    { summary: 'Feiertag', start: { date: '2054-11-13' }, end: { date: '2054-11-14' } },
    timed('Familie', '2054-11-13T18:00:00Z', '2054-11-13T19:00:00Z'),
  ],
  'calendar.mock_b': [
    timed('Familie', '2054-11-13T18:00:00Z', '2054-11-13T19:00:00Z'),
    timed('Sport', '2054-11-14T09:00:00Z', '2054-11-14T10:00:00Z'),
  ],
};
const states = {
  'calendar.mock_a': { state: 'on', attributes: { message: 'Feiertag', start_time: '2054-11-13 00:00:00', end_time: '2054-11-14 00:00:00', all_day: true } },
  'calendar.mock_b': { state: 'off', attributes: { message: 'Familie', start_time: '2054-11-13 18:00:00', end_time: '2054-11-13 19:00:00', all_day: false } },
};
const requests = [];
const hass = { states, locale: { language: 'de', time_format: '24' }, callApi: (m, path) => { requests.push(path); return Promise.resolve(answer[path.split('?')[0].replace('calendars/', '')] || []); } };
calendarConnectionFromApi(hass);
const variables = { calendars: [{ entity: 'calendar.mock_a' }, { entity: 'calendar.mock_b' }] };
const ha = { hass, shadowRoot: { querySelectorAll: () => [] } };
const win = { casoraSettings: () => ({}), addEventListener() {}, matchMedia: () => ({ matches: false }), casoraLocale: () => 'de-DE' };
loadSaverClock(win);
loadCalendars(win);
const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: ClockDate, setTimeout: () => 0, setInterval: () => 0, clearInterval() {}, console, Intl, location: { search: '', pathname: '/' } });
loadDayWordIn(ctx);
loadCalendarWindowIn(ctx);
vm.runInContext(read('06a-kalender-filter.js'), ctx);
vm.runInContext(read('06-kalender.js'), ctx);
vm.runInContext(finderSrc.slice(finderSrc.indexOf('// casora-home-next:start'), finderSrc.indexOf('// casora-home-next:end')), ctx);
vm.runInContext(read('46-screensaver.js'), ctx);
const K = win._casoraCalendar, S = win._casoraSaver;
const ids = ['calendar.mock_a', 'calendar.mock_b'];

K.load(hass, variables);
S.events(hass, ids, 8);
const grid = S.monthGrid(new ClockDate(), hass);
S.events(hass, ids, 35, grid.start);
await settle();

const seen = (html) => (html.match(/Zahnarzt|Feiertag|Familie|Sport/g) || []).join(',');
const view = (kind, events) => S.html(kind, S.context({ hass, now: new ClockDate(), vars: {}, sun: null, rooms: [], cals: ids, events, bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, kind }));

// Popup day list: both Familie rows stay (the popup does not merge), all-day first, then by time.
K.sel = '2054-11-13';
const popup = [...K.html('day', variables).matchAll(/class="hcal-tm"[^>]*>([^<]*)<\/div><div class="hcal-tx"><div class="hcal-tt">([^<]*)</g)].map((m) => `${m[1]} ${m[2]}`);
assert.deepEqual(popup, ['ganztägig Feiertag', '15:00 Zahnarzt', '18:00 Familie', '18:00 Familie'], 'popup day list');
// Agenda tile pick and greeting: the running all-day event.
assert.equal(K.next(states, variables).name, 'Feiertag', 'Agenda tile pick');
assert.equal(win.casoraHomeNext({ states }, { casora_greeting_next: true }, new ClockDate()), 'Heute Feiertag, 15:00 Zahnarzt', 'greeting: the all-day event and the next timed one of its day (#502)');
// Screensavers merge the same appointment of two calendars once. The Day line draws the all-day event as a Band, once.
assert.equal(seen(view('linie', S.events(hass, ids, 8))), 'Zahnarzt,Feiertag,Zahnarzt,Familie,Zahnarzt,Familie', 'Day line');
assert.equal(seen(view('woche', S.events(hass, ids, 8))), 'Feiertag,Zahnarzt,Familie,Sport', 'Week');
// The month's cells, and under them the list of the coming appointments (tall tablets only).
const [cells, agenda] = view('kalender', S.events(hass, ids, 35, grid.start)).split('<div class="cs-kag">');
assert.equal(seen(cells), 'Feiertag,Sport', 'Calendar');
assert.equal(seen(agenda), 'Feiertag,Zahnarzt,Familie,Sport', 'Calendar: coming appointments');
console.log('ok golden rows per view');

// One request per calendar and window since the start: a slot that asks for one of the calendars alone reuses the answer.
S.events(hass, [ids[0]], 8);
await settle();
const perPath = {};
requests.forEach((p) => { perPath[p] = (perPath[p] || 0) + 1; });
assert.ok(Object.values(perPath).every((n) => n === 1), 'each calendar and window is asked once: ' + JSON.stringify(perPath));
console.log('ok one request per calendar and window');
