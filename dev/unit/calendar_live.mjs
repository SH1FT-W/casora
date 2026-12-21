// The calendar store follows Home Assistant's calendar subscription: a push reaches the Agenda tile and the Day line,
// the window moves at midnight of the Display zone (also on a clock-change day) with the new subscription open before the
// old one closes, a subscription that fails is tried again after a short delay, an error push keeps the last events (as
// a first push: no events), only the latest few windows per calendar stay subscribed, and a reconnect subscribes again. The seam is the fake hass with its websocket connection.
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraCalendarEvents,custom_components/casora/scripts/local/06-kalender.js#loadCache,K.next,custom_components/casora/scripts/local/46-screensaver.js#S.events
//   node dev/unit/calendar_live.mjs
process.env.TZ = 'UTC';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn, fakeCalendarConnection } from './lib/calendar_window.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));
const timed = (summary, start, end) => ({ summary, start: { dateTime: start }, end: { dateTime: end } });
const state = (message, start, end) => ({ state: 'off', attributes: { message, start_time: start, end_time: end, all_day: false } });

// One Casora page per case: the calendar popup/tile code and the screensaver on one window and one fake connection.
function page({ now, zone = 'UTC', answer = () => [], states = { 'calendar.mock_a': state('Zahnarzt', '2054-11-13 15:00:00', '2054-11-13 16:00:00') } }) {
  const clock = { now }, timers = [];
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock.now])); }
    static now() { return clock.now; }
  }
  const fake = fakeCalendarConnection(answer);
  const hass = { states, connection: fake.connection, locale: { language: 'de', time_format: '24', time_zone: 'server' }, config: { time_zone: zone } };
  const ha = { hass, shadowRoot: { querySelectorAll: () => [] } };
  const win = { casoraSettings: () => ({}), matchMedia: () => ({ matches: false }), casoraLocale: () => 'de-DE' };
  loadSaverClock(win);
  loadCalendars(win);
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ha, getElementById: () => ({}), head: { appendChild() {} }, createElement: () => ({ style: {} }) }, Date: ClockDate, setTimeout: (fn, ms) => timers.push({ fn, ms }), setInterval: () => 0, clearInterval() {}, console, Intl, location: { search: '', pathname: '/' } });
  loadDayWordIn(ctx);
  loadCalendarWindowIn(ctx);
  vm.runInContext(read('06a-kalender-filter.js'), ctx);
  vm.runInContext(read('06-kalender.js'), ctx);
  vm.runInContext(read('46-screensaver.js'), ctx);
  const ids = ['calendar.mock_a'], variables = { calendars: [{ entity: 'calendar.mock_a' }] };
  const K = win._casoraCalendar, S = win._casoraSaver;
  // What the Agenda tile and the Day line show now: the tile asks through K.sec, the Day line through S.events.
  const tile = () => { K.sec('up', hass.states, hass, variables); const n = K.next(hass.states, variables); return n && n.name; };
  const line = () => S.events(hass, ids, 8).map((e) => e.title).join(',');
  // A mounted screensaver (its context asks S.events at every redraw) repaints when the store tells it of a push.
  S.mount({ isConnected: true, innerHTML: '', firstElementChild: null, getRootNode() { return null; } }, 'wort', { context: () => { line(); return { now: new ClockDate(clock.now), vars: {} }; } });
  // The timers the page set: fire(ms) runs the ones set for that delay (the store's retry after a failed subscribe).
  const fire = (ms) => timers.filter((t) => t.ms === ms).splice(0).forEach((t) => { timers.splice(timers.indexOf(t), 1); t.fn(); });
  return { clock, fire, fake, hass, win, K, S, ids, tile, line };
}

// A push reaches the Agenda tile and the Day line together; nothing asks Home Assistant by REST any more.
{
  const p = page({ now: Date.UTC(2054, 10, 13, 10), answer: () => [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z')] });
  p.tile(); p.line(); await settle(); p.tile(); await settle();
  assert.equal(p.tile(), 'Zahnarzt', 'the tile shows the first answer');
  assert.equal(p.line(), 'Zahnarzt', 'the Day line shows the first answer');
  p.fake.push('calendar.mock_a', [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z'), timed('Sport', '2054-11-13T17:00:00Z', '2054-11-13T18:00:00Z')]);
  await settle();
  assert.equal(p.line(), 'Zahnarzt,Sport', 'the Day line shows the pushed event');
  p.fake.push('calendar.mock_a', [timed('Sport', '2054-11-13T14:00:00Z', '2054-11-13T18:00:00Z')]);
  await settle();
  assert.equal(p.tile(), 'Sport', 'the tile shows the pushed change (the calendar state did not change)');
  assert.equal(p.line(), 'Sport', 'and the Day line the same');
  assert.equal(p.fake.subs.length, 2, 'one subscription per window: the 8 days of the Day line and the popup month grid');
  assert.ok(p.fake.subs.every((s) => s.opts.resubscribe === false), 'the store itself subscribes again after a reconnect');
}
console.log('ok a push reaches the tile and the Day line');

// Midnight of the Display zone: the new window's subscription is open before the old one closes. Amsterdam, with the clock
// change of 25 October 2026 (a 25-hour day) in the middle.
for (const [name, before, after] of [
  ['an ordinary night', Date.UTC(2026, 9, 20, 21, 59), Date.UTC(2026, 9, 20, 22, 1)],
  ['the night of the clock change', Date.UTC(2026, 9, 25, 22, 59), Date.UTC(2026, 9, 25, 23, 1)],
]) {
  const log = [];
  const p = page({ now: before, zone: 'Europe/Amsterdam', answer: (e, s) => { log.push('open ' + s); return []; } });
  p.line(); await settle();
  assert.deepEqual(log.length, 1, name + ': one window open');
  const old = p.fake.subs[0];
  p.clock.now = after;
  p.line(); await settle(); p.line(); await settle();
  assert.equal(p.fake.subs.length, 2, name + ': the new day opens a new subscription');
  assert.ok(new Date(p.fake.subs[1].start) > new Date(old.start), name + ': the window moved');
  assert.equal(new Date(p.fake.subs[1].start).getTime(), new Date(old.start).getTime() + (name === 'an ordinary night' ? 86400000 : 90000000), name + ': a calendar day, 24 or 25 hours');
  assert.equal(old.closed, true, name + ': the old one is closed');
  assert.equal(p.fake.subs[1].closed, false, name + ': the new one stays open');
  assert.ok(old.closedAt > p.fake.subs[1].openedAt, name + ': the new one opened before the old one closed');
}
console.log('ok the window moves at midnight, also on a clock-change day');

// A subscribe that fails, whether the calendar is listed yet or not (Home Assistant's restart window), is tried again after a
// short delay, and the views show what the second try gets.
for (const listed of [false, true]) {
  const states = listed ? undefined : {};
  let fail = true;
  const p = page({ now: Date.UTC(2054, 10, 13, 10), states, answer: () => (fail ? Promise.reject({ code: 'not_found' }) : [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z')]) });
  p.line(); await settle(); p.line(); await settle();
  assert.equal(p.fake.subs.length, 1, 'listed ' + listed + ': not asked again and again');
  fail = false;
  p.fire(5000); await settle(); p.line(); await settle();
  assert.equal(p.fake.subs.length, 2, 'listed ' + listed + ': subscribed again after the delay');
  assert.equal(p.line(), 'Zahnarzt', 'listed ' + listed + ': and its events show');
}
console.log('ok a failed subscribe is tried again after a short delay');

// The full ladder: 5 s, then 15 s, then every 60 s; a success ends the retries.
{
  let fail = true;
  const steps = [5000, 15000, 60000];
  const p = page({ now: Date.UTC(2054, 10, 13, 10), answer: () => (fail ? Promise.reject({ code: 'not_found' }) : []) });
  p.line(); await settle();
  for (const ms of [...steps, 60000]) {
    const n = p.fake.subs.length;
    for (const other of steps.filter((o) => o !== ms)) { p.fire(other); await settle(); }
    assert.equal(p.fake.subs.length, n, 'no try before ' + ms + ' ms');
    p.fire(ms); await settle();
    assert.equal(p.fake.subs.length, n + 1, 'the next try comes after ' + ms + ' ms');
  }
  fail = false; p.fire(60000); await settle();
  const done = p.fake.subs.length; // the first subscribe, four failed retries, one success
  for (const ms of steps) p.fire(ms);
  await settle();
  assert.equal(p.fake.subs.length, done, 'a success sets no further retry');
}
console.log('ok the retry waits 5 s, 15 s, then every minute');

// Not found at subscribe time: the calendar appears in the states later, and the timer retry subscribes it.
{
  const states = {};
  let known = false;
  const p = page({ now: Date.UTC(2054, 10, 13, 10), states, answer: () => (known ? [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z')] : Promise.reject({ code: 'not_found' })) });
  p.line(); await settle(); p.tile(); await settle();
  assert.equal(p.line(), '', 'the Day line has no events yet');
  const before = p.fake.subs.length;
  known = true;
  states['calendar.mock_a'] = state('Zahnarzt', '2054-11-13 15:00:00', '2054-11-13 16:00:00');
  p.line(); await settle();
  assert.equal(p.fake.subs.length, before, 'the entity showing up alone does not subscribe again');
  p.fire(5000); await settle(); p.line(); await settle(); p.tile(); await settle();
  assert.ok(p.fake.subs.length > before, 'the retry subscribes the calendar');
  assert.equal(p.line(), 'Zahnarzt', 'the Day line gets its events');
  assert.equal(p.tile(), 'Zahnarzt', 'the tile too');
}
console.log('ok not found at subscribe time, the calendar appears later, the retry subscribes it and the views get its events');

// An error push (no list) keeps the last events on screen.
{
  const p = page({ now: Date.UTC(2054, 10, 13, 10), answer: () => [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z')] });
  p.tile(); p.line(); await settle(); p.tile(); await settle();
  p.fake.push('calendar.mock_a', null);
  await settle(); p.tile(); await settle();
  assert.equal(p.line(), 'Zahnarzt', 'the Day line keeps the last events');
  assert.equal(p.tile(), 'Zahnarzt', 'the tile keeps them too');
  assert.equal(p.K.err, false, 'and the popup shows no error');
}
// ... and a first push that is an error answers with no events: the views do not wait for it for ever.
{
  const p = page({ now: Date.UTC(2054, 10, 13, 10), answer: () => null });
  p.tile(); p.line(); await settle(); p.tile(); await settle();
  assert.equal(p.line(), '', 'the Day line shows no events');
  assert.equal(p.K.busy, false, 'the popup is not waiting');
  assert.equal(p.K.ev && p.K.ev.length, 0, 'it has an empty list');
  p.fake.push('calendar.mock_a', [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z')]);
  await settle(); p.tile(); await settle();
  assert.equal(p.line(), 'Zahnarzt', 'the next push with a list shows');
}
console.log('ok an error push keeps the last events');

// A reconnect drops every subscription at Home Assistant: the store subscribes again and shows what it gets.
{
  let events = [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z')];
  const p = page({ now: Date.UTC(2054, 10, 13, 10), answer: () => events });
  p.tile(); p.line(); await settle(); p.tile(); await settle();
  const before = p.fake.subs.length;
  events = [timed('Sport', '2054-11-13T17:00:00Z', '2054-11-13T18:00:00Z')];
  p.fake.ready();
  await settle(); p.line(); await settle(); p.tile(); await settle();
  assert.ok(p.fake.subs.length > before, 'subscribed again');
  assert.equal(p.line(), 'Sport', 'the Day line shows what Home Assistant says after the restart');
  assert.equal(p.tile(), 'Sport', 'the tile too');
}
console.log('ok a reconnect subscribes again');

// Views on different windows on screen together (tile and popup month grid, Day line 8 days, Calendar screensaver month)
// each keep their own subscription: asking in turn opens nothing again and closes nothing, and a push reaches all of them.
{
  const p = page({ now: Date.UTC(2054, 10, 13, 10), answer: () => [timed('Zahnarzt', '2054-11-13T15:00:00Z', '2054-11-13T16:00:00Z')] });
  const grid = p.S.monthGrid(new Date(p.clock.now), p.hass);
  const month = () => p.S.events(p.hass, p.ids, 35, grid.start).map((e) => e.title).join(',');
  for (let i = 0; i < 3; i++) { p.tile(); p.line(); month(); await settle(); }
  assert.equal(p.fake.subs.length, 3, 'three windows, three subscriptions, however often they ask in turn');
  assert.ok(p.fake.subs.every((s) => !s.closed), 'none closed');
  p.fake.push('calendar.mock_a', [timed('Sport', '2054-11-13T17:00:00Z', '2054-11-13T18:00:00Z')]);
  await settle(); p.tile(); p.line(); month(); await settle();
  assert.deepEqual([p.tile(), p.line(), month()], ['Sport', 'Sport', 'Sport'], 'a push reaches every window');
  assert.equal(p.fake.subs.length, 3, 'and nothing was opened again');
}
console.log('ok two views on two windows keep both');

// Browsing months in the popup does not keep every month subscribed: the latest few windows per calendar stay, the rest are
// closed; a window that failed is dropped with them, so it is not tried again.
{
  const p = page({ now: Date.UTC(2054, 10, 13, 10), answer: (e, s) => (s.startsWith('2054-03') ? Promise.reject({ code: 'not_found' }) : []) });
  const ask = (m) => { p.clock.now += 1000; return p.win.casoraCalendarEvents(p.hass, 'calendar.mock_a', { s: new Date(Date.UTC(2054, m, 1)), e: new Date(Date.UTC(2054, m + 1, 1)) }); };
  for (let m = 0; m < 12; m++) { ask(m); await settle(); }
  const open = p.fake.subs.filter((s) => s.openedAt && !s.closed);
  assert.equal(open.length, 4, 'four windows stay open after twelve months');
  assert.deepEqual(open.map((s) => s.start.slice(0, 10)), ['2054-11-13', '2054-10-01', '2054-11-01', '2054-12-01'], 'the Day line (it asks at every redraw) and the last three months browsed');
  const n = p.fake.subs.length;
  p.fire(5000); await settle();
  assert.equal(p.fake.subs.length, n, 'the failed March window is gone, not tried again');
}
console.log('ok only the latest windows per calendar stay subscribed');
