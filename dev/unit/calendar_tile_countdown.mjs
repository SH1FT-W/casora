// The Agenda tile counts down in words under 2 hours, with the Day line's rule and phrases (casoraCalendarCountdown).
// @deckt: custom_components/casora/scripts/local/06-kalender.js#K.tile, custom_components/casora/scripts/local/00-finder.js#casoraCountdown, custom_components/casora/scripts/local/46-screensaver.js#DRAW.linie
//   node dev/unit/calendar_tile_countdown.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn } from './lib/calendar_window.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const now = new Date(2054, 10, 13, 10, 0, 30).getTime();
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}

// The tile's text for one calendar state; the delays of the module's timers go to `timers`.
const timers = [];
function tile(state, a, short) {
  const states = { 'calendar.mock_a': { state, attributes: a } };
  const ha = { hass: { states, callApi: () => new Promise(() => {}) }, shadowRoot: { querySelectorAll: () => [] } };
  const win = { casoraSettings: () => ({}), addEventListener() {} };
  loadCalendars(win);
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: ClockDate, setTimeout: (fn, ms) => { timers.push([fn, ms]); return 0; }, console });
  loadDayWordIn(ctx);
  loadCalendarWindowIn(ctx);
  vm.runInContext(read('06a-kalender-filter.js'), ctx);
  vm.runInContext(read('06-kalender.js'), ctx);
  return win._casoraCalendar.tile(states, { calendars: [{ entity: 'calendar.mock_a' }] }, short);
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
// A tile too narrow for the title keeps the countdown (the short form casoraStateFit takes); without a countdown there is none.
assert.equal(tile('on', ev('2054-11-13 09:00:00', '2054-11-13 10:55:00'), true), 'Jetzt · noch 55 Min.', 'short form, running');
assert.equal(tile('off', ev('2054-11-13 10:40:00', '2054-11-13 11:00:00'), true), 'in 40 Min.', 'short form, next');
assert.equal(tile('off', ev('2054-11-13 12:00:00', '2054-11-13 13:00:00'), true), '', 'short form: none from 2 h on');
// The countdown moves with the clock: the tile is redrawn at the next whole minute (10:00:30 now), not only at midnight.
const before = timers.length;
timers.find((t) => t[1] === 0)[0]();
assert.equal(timers[before][1], 31000, 'redraw one second after the next minute starts');
console.log('ok calendar_tile_countdown');
