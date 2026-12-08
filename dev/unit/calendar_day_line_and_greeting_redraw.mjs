// The day-line screensaver's headline and the greeting line, fed by the shared calendar pick.
//  1. The day line shows timed events only: a running all-day event (or a filtered one) does not lead, the next
//     timed event does; a running timed event that only the Screensaver filter hides does not lead either; the headline uses the settings of the line it heads (the Studio's draft).
//  2. The greeting is redrawn when the shared cache arrives, not only the calendar tile.
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.dayLine,custom_components/casora/scripts/local/06-kalender.js#kickTiles,K.repaint,custom_components/casora/scripts/local/00-finder.js#casoraHomeNext
//   node dev/unit/calendar_day_line_and_greeting_redraw.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars, finderSrc } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));
const now = new Date(2054, 10, 13, 10).getTime();
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}

// One calendar: a running all-day event in the state, plus a timed appointment at 15:00 in the list.
function page(title, settings = {}, timed = false) {
  const states = { 'calendar.mock_a': { state: 'on', attributes: timed
    ? { message: title, start_time: '2054-11-13 09:00:00', end_time: '2054-11-13 12:00:00', all_day: false }
    : { message: title, start_time: '2054-11-13 00:00:00', end_time: '2054-11-14 00:00:00', all_day: true } } };
  const events = [timed ? { summary: title, start: { dateTime: '2054-11-13T09:00:00' }, end: { dateTime: '2054-11-13T12:00:00' } }
    : { summary: title, start: { date: '2054-11-13' }, end: { date: '2054-11-14' } },
    { summary: 'Tandarts', start: { dateTime: '2054-11-13T15:00:00' }, end: { dateTime: '2054-11-13T16:00:00' } }];
  const hass = { states, locale: { language: 'de' }, callApi: () => Promise.resolve(events) };
  const ha = { hass, shadowRoot: { querySelectorAll: () => [] } };
  const kicks = [];
  const win = { casoraSettings: () => settings, addEventListener() {}, casoraKickAll: (reason, wants) => kicks.push(wants) };
  // The dashboard loads these Display-zone helpers before the calendar module.
  win.casoraWall = () => ({ year: 2054, month: 11, day: 13 });
  win.casoraCalendarWindow = () => ({ s: new ClockDate(2054, 10, 1), e: new ClockDate(2054, 11, 25) });
  win.casoraWasteWindowKey = () => '2054-11-13';
  loadCalendars(win);
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: ClockDate, setTimeout: () => 0, console });
  loadDayWordIn(ctx);
  vm.runInContext(read('06a-kalender-filter.js'), ctx);
  vm.runInContext(read('06-kalender.js'), ctx);
  vm.runInContext(finderSrc.slice(finderSrc.indexOf('// casora-home-next:start'), finderSrc.indexOf('// casora-home-next:end')), ctx);
  vm.runInContext(read('46-screensaver.js'), ctx);
  return { win, hass, states, kicks };
}
const timedList = [{ title: 'Tandarts', start: new Date(2054, 10, 13, 15).getTime(), end: new Date(2054, 10, 13, 16).getTime(), allDay: false, cal: 'calendar.mock_a' }];

// 1a. A running all-day "Feiertag", no filter: the day line leads with the timed "Tandarts".
{
  const p = page('Feiertag');
  p.win._casoraCalendar.next(p.states, { calendars: [{ entity: 'calendar.mock_a' }] });
  await settle();
  const m = p.win._casoraSaver.dayLine(timedList, now, { hass: p.hass, cals: ['calendar.mock_a'] });
  assert.equal(m.lead && m.lead.title, 'Tandarts', 'an all-day event does not take the headline');
  assert.equal(m.lead && m.lead.cal, 'calendar.mock_a', 'the lead carries its calendar');
}
// 1b. A filtered all-day "Naam vrij": the same.
{
  const p = page('Naam vrij', { calendar_filter: 'naam vrij' });
  p.win._casoraCalendar.next(p.states, { calendars: [{ entity: 'calendar.mock_a' }] });
  await settle();
  const m = p.win._casoraSaver.dayLine(timedList, now, { hass: p.hass, cals: ['calendar.mock_a'] });
  assert.equal(m.lead && m.lead.title, 'Tandarts', 'a filtered all-day event does not take the headline');
}
// 1c. A Studio draft filter ("tandarts") is not in the saved settings: the headline follows the draft.
{
  const p = page('Feiertag');
  p.win._casoraCalendar.next(p.states, { calendars: [{ entity: 'calendar.mock_a' }] });
  await settle();
  const m = p.win._casoraSaver.dayLine([], now, { hass: p.hass, cals: ['calendar.mock_a'], settings: { calendar_filter: 'tandarts' } });
  assert.equal(m.lead, null, 'the headline follows the draft filter');
}
// 1d. A running timed "Naam vrij" that only the Screensaver filter matches: the day line skips it too.
{
  const p = page('Naam vrij', { calendar_filter_screensaver: 'naam vrij' }, true);
  p.win._casoraCalendar.next(p.states, { calendars: [{ entity: 'calendar.mock_a' }] });
  await settle();
  const m = p.win._casoraSaver.dayLine(timedList, now, { hass: p.hass, cals: ['calendar.mock_a'] });
  assert.equal(m.lead && m.lead.title, 'Tandarts', 'a running event hidden by the Screensaver filter does not take the headline');
}
console.log('ok the day line leads with the next timed event (all-day and filtered ones do not lead)');

// 2. The greeting drawn before the cache is ready is redrawn when the cache arrives.
{
  const p = page('Naam vrij', { calendar_filter: 'naam vrij' });
  const vars = { casora_greeting_next: true };
  const draw = () => p.win.casoraHomeNext({ states: p.states, locale: p.hass.locale }, vars, new ClockDate());
  assert.equal(draw(), '', 'before the cache: the filtered state event leaves nothing to show');
  await settle();
  const card = { _config: { name: '[[[ return window.casoraHomeNext ? window.casoraHomeNext(hass, variables) : ""; ]]]' } };
  const room = { _config: { custom_fields: { n: '[[[ const nx = window.casoraHomeNext ? window.casoraHomeNext(hass, variables) : ""; return nx; ]]]' } } };
  const other = { _config: { name: 'Lampe' } };
  assert.ok(p.kicks.some((w) => w(card) && w(room)), 'the cache arriving redraws the greeting cards');
  assert.ok(!p.kicks.some((w) => w(other)), 'other cards are left alone');
  assert.equal(draw(), 'Heute 15:00 Tandarts', 'the redrawn greeting shows the timed event');
}
console.log('ok the greeting is redrawn when the cache arrives');
