// The Agenda tile counts down in words under 2 hours, with the Day line's rule and phrases (casoraCountdown).
// @deckt: custom_components/casora/scripts/local/06-kalender.js#K.tile,K.tileForms, custom_components/casora/scripts/local/00-finder.js#casoraCountdown, custom_components/casora/scripts/local/46-screensaver.js#DRAW.linie
//   node dev/unit/calendar_tile_countdown.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn } from './lib/calendar_window.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
let now = new Date(2054, 10, 13, 10, 0, 30).getTime();
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}

// The tile's text for one calendar state; the delays of the module's timers go to `timers`.
const timers = [];
let use12 = false;
function tile(state, a, short) {
  return forms(state, a)[short ? 'short' : 'full'];
}
function forms(state, a) {
  const states = { 'calendar.mock_a': { state, attributes: a } };
  const ha = { hass: { states, callApi: () => new Promise(() => {}) }, shadowRoot: { querySelectorAll: () => [] } };
  const win = { casoraSettings: () => ({}), addEventListener() {} };
  loadCalendars(win);
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: ClockDate, setTimeout: (fn, ms) => { timers.push([fn, ms]); return 0; }, console });
  loadDayWordIn(ctx);
  loadCalendarWindowIn(ctx);
  vm.runInContext(read('06a-kalender-filter.js'), ctx);
  vm.runInContext(read('06-kalender.js'), ctx);
  win.casoraUse12 = () => use12;   // the profile's clock
  return win._casoraCalendar.tileForms(states, { calendars: [{ entity: 'calendar.mock_a' }] });
}
const ev = (start, end, allDay = false) => ({ message: 'Termin', start_time: start, end_time: end, all_day: allDay });

assert.equal(tile('on', ev('2054-11-13 09:00:00', '2054-11-13 10:55:00')), 'Jetzt · Termin · noch 55 Min.', 'running, under 2 h left');
assert.equal(tile('on', ev('2054-11-13 09:00:00', '2054-11-13 11:20:00')), 'Jetzt · Termin · noch 1 Std. 20 Min.', 'running, 1 h 20 min left');
assert.equal(tile('on', ev('2054-11-13 09:00:00', '2054-11-13 12:00:00')), 'Jetzt · Termin', 'running, exactly 2 h left: today\'s text');
assert.equal(tile('on', ev('2054-11-13 09:00:00', '2054-11-13 13:00:00')), 'Jetzt · Termin', 'running, over 2 h left');
assert.equal(tile('off', ev('2054-11-13 10:40:00', '2054-11-13 11:00:00')), 'in 40 Min. · Termin', 'next, 40 min away');
assert.equal(tile('off', ev('2054-11-13 11:20:00', '2054-11-13 12:00:00')), 'in 1 Std. 20 Min. · Termin', 'next, 1 h 20 min away');
assert.equal(tile('off', ev('2054-11-13 12:00:00', '2054-11-13 13:00:00')), 'Heute 12:00 · Termin', 'next, exactly 2 h away: today\'s text');
assert.equal(tile('off', ev('2054-11-13', '2054-11-14', true)), 'Heute · Termin', 'all-day: unchanged');
assert.equal(tile('on', ev('2054-11-13', '2054-11-14', true)), 'Heute · Termin', 'running all-day: unchanged');
// A tile too narrow for the title keeps the countdown (the short form casoraStateFit takes), or else says when.
assert.equal(tile('on', ev('2054-11-13 09:00:00', '2054-11-13 10:55:00'), true), 'Jetzt · noch 55 Min.', 'short form, running');
assert.equal(tile('off', ev('2054-11-13 10:40:00', '2054-11-13 11:00:00'), true), 'in 40 Min.', 'short form, next');
assert.equal(tile('off', ev('2054-11-13 12:00:00', '2054-11-13 13:00:00'), true), '12:00', 'short form, today from 2 h on: the time alone');
assert.equal(tile('off', ev('2054-11-13', '2054-11-14', true), true), 'Heute', 'short form, all-day: the day alone');
assert.equal(tile('on', ev('2054-11-13', '2054-11-14', true), true), 'Heute', 'short form, running all-day: the day alone');
assert.equal(tile('on', ev('2054-11-13 09:00:00', '2054-11-13 13:00:00'), true), '', 'short form: none for a running event without countdown');
// Where the short form says when, 12 hours (the clock is Friday 13.11.2054). "Morgen 9:00 AM" and a date with a time
// were cut and hid AM or PM: tomorrow takes the weekday, a date stands alone. 24 hours and the full line: as ever.
const at9 = (day) => ev(`2054-11-${day} 09:00:00`, `2054-11-${day} 10:00:00`);
for (const [day, short24, short12] of [
  ['13', '22:00', '10:00 PM'],
  ['14', 'Morgen 09:00', 'Sa 9:00 AM'],
  ['15', 'So 09:00', 'So 9:00 AM'],
  ['19', 'Do 09:00', 'Do 9:00 AM'],
  ['20', '20. Nov. 09:00', '20. Nov.'],
]) {
  const e = day === '13' ? ev('2054-11-13 22:00:00', '2054-11-13 23:00:00') : at9(day);
  assert.equal(tile('off', e, true), short24, `short form, 24 hours, ${day}.11.`);
  use12 = true;
  assert.equal(tile('off', e, true), short12, `short form, 12 hours, ${day}.11.`);
  use12 = false;
}
for (const clock of [false, true]) {
  use12 = clock;
  assert.equal(tile('off', ev('2054-11-14', '2054-11-15', true), true), 'Morgen', 'short form, all-day tomorrow');
}
assert.equal(tile('off', at9('14')), 'Morgen 9:00 AM · Termin', 'full line, 12 hours: tomorrow stays');
assert.equal(tile('off', at9('20')), '20. Nov. 9:00 AM · Termin', 'full line, 12 hours: date and time stay');
use12 = false;
// The countdown moves with the clock: the tile is redrawn at the next whole minute (10:00:30 now), not only at midnight.
const before = timers.length;
timers.find((t) => t[1] === 0)[0]();
assert.equal(timers[before][1], 31000, 'redraw one second after the next minute starts');

// The Day line's headline for the same clock: both callers take their words from casoraCountdown, so they agree.
const saverWin = { matchMedia: () => ({ matches: false }) };
loadSaverClock(saverWin);
loadDayWordIn(vm.createContext({ window: saverWin }));
const saver = vm.createContext({ window: saverWin, console, Intl, Date: ClockDate, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } });
vm.runInContext(read('46-screensaver.js'), saver);
const S = saverWin._casoraSaver;
const hass = { locale: { time_format: '24' }, themes: { darkMode: false }, states: {} };
const stamp = (s) => +new Date(s.replace(' ', 'T'));
function dayLine(start, end) {
  const events = [{ title: 'Termin', start: stamp(start), end: stamp(end), allDay: false, cal: 'a' }];
  const html = S.html('linie', S.context({ hass, now: new Date(now), vars: {}, sun: null, wx: null, rooms: [], cals: ['a'], events }));
  return html.match(/class="cs-sum cs-accent"><b>(.*?)<\/b>(.*?)<\/div>/)[2];
}
const both = (clock, state, start, end) => {
  now = stamp(clock);
  const e = ev(start, end), words = dayLine(start, end), text = tile(state, e);
  return [text, words];
};
// Second 45 of a minute, and the 2 h edge: the same words.
assert.deepEqual(both('2054-11-13 10:00:45', 'off', '2054-11-13 11:20:00', '2054-11-13 12:00:00'), ['in 1 Std. 20 Min. · Termin', 'in 1 Std. 20 Min.'], 'second 45');
assert.deepEqual(both('2054-11-13 10:00:45', 'off', '2054-11-13 12:00:00', '2054-11-13 13:00:00'), ['Heute 12:00 · Termin', 'um 12:00'], '2 h edge at second 45');
assert.deepEqual(both('2054-11-13 10:00:45', 'off', '2054-11-13 11:59:00', '2054-11-13 13:00:00'), ['in 1 Std. 59 Min. · Termin', 'in 1 Std. 59 Min.'], 'just under 2 h at second 45');
// Across midnight (23:00, event 00:30): the Day line says tomorrow's time, so the tile does too.
assert.deepEqual(both('2054-11-13 23:00:00', 'off', '2054-11-14 00:30:00', '2054-11-14 01:30:00'), ['Morgen 00:30 · Termin', 'Morgen um 00:30'], 'next event on the next day');
console.log('ok calendar_tile_countdown');
