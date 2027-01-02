// #502: two events on one day: the line under the Home greeting names both, not only the one whose calendar is listed first.
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraHomeNext,custom_components/casora/scripts/local/06-kalender.js#K.next,custom_components/casora/scripts/local/06a-kalender-filter.js#casoraCalendarAlso
//   node dev/unit/greeting_same_day_events.mjs
process.env.TZ = 'UTC';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars, finderSrc } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn, calendarConnectionFromApi } from './lib/calendar_window.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const now = Date.UTC(2054, 10, 13, 10);
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
const all = (message, from, to, on = true) => ({ state: on ? 'on' : 'off', attributes: { message, start_time: `${from} 00:00:00`, end_time: `${to} 00:00:00`, all_day: true } });
const at = (message, start, end, on = false) => ({ state: on ? 'on' : 'off', attributes: { message, start_time: start, end_time: end, all_day: false } });

// The line for these calendars, in this order; settings: the saved settings; bins: the waste part.
function line(list, { settings = {}, bins = [] } = {}) {
  const states = Object.fromEntries(list.map((s, i) => [`calendar.mock_${i}`, s]));
  const hass = { states, locale: { language: 'de', time_format: '24' }, callApi: () => Promise.reject(new Error('no fetch in this test')) };
  calendarConnectionFromApi(hass);
  const ha = { hass, shadowRoot: { querySelectorAll: () => [] } };
  const cals = Object.keys(states).map((entity) => ({ entity }));
  const win = { casoraSettings: () => ({ calendars: cals, ...settings }), addEventListener() {}, matchMedia: () => ({ matches: false }), casoraLocale: () => 'de-DE' };
  loadSaverClock(win);
  loadCalendars(win);
  win.casoraDevice = { waste: () => ({ today: '2054-11-13', bins }) };
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: ClockDate, setTimeout: () => 0, console, Intl });
  loadDayWordIn(ctx);
  loadCalendarWindowIn(ctx);
  vm.runInContext(read('06a-kalender-filter.js'), ctx);
  vm.runInContext(read('06-kalender.js'), ctx);
  vm.runInContext(finderSrc.slice(finderSrc.indexOf('// casora-calendars:start'), finderSrc.indexOf('// casora-home-next:end')), ctx);
  return { text: win.casoraHomeNext(hass, { casora_greeting_next: true }, new ClockDate()), tile: win._casoraCalendar.tile(states, { calendars: cals }) };
}

const holiday = all('Feiertag', '2054-11-13', '2054-11-14'), wedding = all('Hochzeitstag', '2054-11-13', '2054-11-14');
assert.equal(line([holiday, wedding]).text, 'Heute Feiertag, Hochzeitstag', 'both all-day events of today');
assert.equal(line([wedding, holiday]).text, 'Heute Hochzeitstag, Feiertag', 'the order of the calendars only sets the order');
assert.equal(line([holiday, wedding], { bins: [{ label: 'Bio', days: 1 }] }).text, 'Heute Feiertag, Hochzeitstag · Morgen Bio', 'next to the waste part');
assert.equal(line([all('Urlaub', '2054-11-10', '2054-11-20'), wedding]).text, 'Heute Urlaub, Hochzeitstag', 'a longer event running today too');
const tomorrow = (n) => all(n, '2054-11-14', '2054-11-15', false);
assert.equal(line([tomorrow('Feiertag'), tomorrow('Hochzeitstag')]).text, 'Morgen Feiertag, Hochzeitstag', 'both of tomorrow');
assert.equal(line([holiday, tomorrow('Hochzeitstag')]).text, 'Heute Feiertag', 'another day stays out');
assert.equal(line([holiday, at('Zahnarzt', '2054-11-13 15:00:00', '2054-11-13 16:00:00')]).text, 'Heute Feiertag, 15:00 Zahnarzt', 'the timed event of an all-day day, with its time');
assert.equal(line([at('Zahnarzt', '2054-11-13 15:00:00', '2054-11-13 16:00:00'), at('Elternabend', '2054-11-13 15:00:00', '2054-11-13 17:00:00')]).text,
  'Heute 15:00 Zahnarzt, Elternabend', 'two that start together');
assert.equal(line([at('Zahnarzt', '2054-11-13 15:00:00', '2054-11-13 16:00:00'), at('Sport', '2054-11-13 18:00:00', '2054-11-13 19:00:00')]).text,
  'Heute 15:00 Zahnarzt', 'a later timed event is still not the next one');
assert.equal(line([holiday, all('feiertag ', '2054-11-13', '2054-11-14')]).text, 'Heute Feiertag', 'the same title in two calendars once');
assert.equal(line([holiday, wedding, all('A', '2054-11-13', '2054-11-14'), all('B', '2054-11-13', '2054-11-14')]).text, 'Heute Feiertag, Hochzeitstag, A +1', 'three, then a count');
assert.equal(line([holiday, wedding], { settings: { calendar_filter: 'Hochzeitstag' } }).text, 'Heute Feiertag', 'a filtered title stays out');
assert.equal(line([holiday, wedding]).tile, 'Heute · Feiertag', 'the Agenda tile keeps its one event');
console.log('ok greeting_same_day_events');
