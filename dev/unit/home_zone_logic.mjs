// What Casora decides by the clock or the calendar (heating plan, fuel tip, dishwasher, matchday, cups, meter readings,
// recipe week, due dates, waste word) runs on Home Assistant's clock: the browser in New York or Tokyo gives the same
// answers as the browser in Amsterdam (Home zone Amsterdam), also around both clock changes.
//   node dev/unit/home_zone_logic.mjs
// @deckt: custom_components/casora/scripts/casora-time.js#casoraHomeDayTime custom_components/casora/scripts/local/31-velair.js#V.weekday,V.at custom_components/casora/scripts/local/12-tanken.js#adviceFor,dayPoints custom_components/casora/scripts/local/11-fussball.js#before,K.shows,K.active,K.shownUntil custom_components/casora/scripts/local/25-coffee.js#K.today custom_components/casora/scripts/local/00-finder.js#dayStart custom_components/casora/scripts/local/03-popups.js#R.next,R.loadCal,B.read custom_components/casora/scripts/local/43-aufgaben.js#T.dueWord custom_components/casora/scripts/local/02-devices.js#D.delayFor
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { runPerZone } from './lib/zone_runner.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';
import { bareWindow } from './lib/local_env.mjs';
import { calendarConnectionFromApi } from './lib/calendar_window.mjs';

if (await runPerZone(import.meta.url, ['America/New_York', 'Asia/Tokyo', 'Europe/Amsterdam'], 'home_zone_logic', { parallel: true })) process.exit(0);

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + p, import.meta.url), 'utf8');
const RealDate = Date;
let NOW = 0;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
const config = { time_zone: 'Europe/Amsterdam', country: 'NL' };
// Profile "local": the Display zone is the browser's, so only the Home zone gives equal answers in all three browsers.
const HASS = { locale: { time_zone: 'local', language: 'de' }, language: 'de', config, states: {}, entities: {}, devices: {}, areas: {} };
bareWindow();
globalThis.document.querySelector = (s) => (s === 'home-assistant' ? { hass: HASS } : null);
window.casoraLocale = () => 'de-DE';
loadSaverClock(window, { document: globalThis.document });
const block = (file, start) => {
  const src = read(file), a = src.indexOf(start), b = src.indexOf('\n})();', a);
  assert.ok(a > 0 && b > a, 'block found: ' + start);
  new Function(src.slice(a, b + 6))();
};
for (const f of ['00-finder.js', '11-fussball.js', '25-coffee.js', '31-velair.js', '43-aufgaben.js']) new Function(read('local/' + f))();
block('local/02-devices.js', '(function () {\n  if (window._casoraLaundry) return;');
block('local/02-devices.js', '(function () {\n  if (window._casoraDish ||');
block('local/03-popups.js', '// ── Küche: Rezept der Woche');
block('local/03-popups.js', '(function () {\n  if (window._casoraBike) return;');
const at = (iso) => { NOW = RealDate.parse(iso); return new Date(NOW); };

// Heating plan (Velair): weekday and slot at 23:30 on Sunday and at 00:30 on Monday, both sides of both clock changes.
{
  const V = window._casoraVelair;
  const block1 = (start, temperature) => ({ start, action: 'set_temperature', temperature });
  const day = (a, b) => [block1('00:00', a), block1('23:00', b)];
  const plan = { monday: day(11, 12), tuesday: day(13, 14), wednesday: day(15, 16), thursday: day(17, 18), friday: day(19, 20), saturday: day(21, 22), sunday: day(23, 24) };
  assert.equal(V.weekday(at('2026-12-06T23:30:00+01:00')), 'sunday');
  assert.equal(V.weekday(at('2026-12-07T00:30:00+01:00')), 'monday');
  assert.equal(V.weekday(at('2026-03-29T23:30:00+02:00')), 'sunday', 'the 23-hour day');
  assert.equal(V.weekday(at('2026-10-25T23:30:00+01:00')), 'sunday', 'the 25-hour day');
  const temp = (iso) => (V.at(plan, at(iso)).now || {}).temperature;
  assert.deepEqual([temp('2026-12-06T22:30:00+01:00'), temp('2026-12-06T23:30:00+01:00'), temp('2026-12-07T00:30:00+01:00')], [23, 24, 11]);
}

// Dishwasher: a typed time is one of the clock on the screen (here the browser's); the clock change does not shift it.
{
  const D = window._casoraDish, now = new RealDate(2026, 9, 24, 21, 0).getTime();   // the evening before Amsterdam's 25-hour day
  const want = new RealDate(2026, 9, 25, 6, 30).getTime();
  assert.equal(D.delayFor('06:30', now, { unit: 60, step: 1 }).at, want, 'tomorrow 06:30 on that clock');
}

// Football: matchday and "until noon of the next day" by the day of the house.
{
  const K = window._casoraFootball;
  const sensor = (state, date, changed) => ({ entity_id: 'sensor.team', state, last_changed: changed || date,
    attributes: { sport_path: 'soccer', league_path: 'x.1', league_name: 'X', event_id: '1', date, team_homeaway: 'home', team_name: 'A', team_abbr: 'A', opponent_name: 'B', opponent_abbr: 'B', team_id: '1', opponent_id: '2' } });
  const pre = sensor('PRE', '2026-12-06T20:00:00+01:00');
  const md = { show_when_match: 'matchday' };
  assert.equal(K.shows(pre, md, at('2026-12-05T23:50:00+01:00')), false, 'the evening before');
  assert.equal(K.shows(pre, md, at('2026-12-06T00:10:00+01:00')), true, 'from midnight of the house');
  assert.equal(K.active(pre, {}, at('2026-12-05T23:50:00+01:00')), false);
  assert.equal(K.active(pre, {}, at('2026-12-06T00:10:00+01:00')), true);
  const info = (d) => K.info(sensor('POST', d));
  assert.equal(K.shownUntil(info('2026-12-06T20:00:00+01:00'), {}), RealDate.parse('2026-12-07T12:00:00+01:00'));
  assert.equal(K.shownUntil(info('2026-10-24T20:00:00+02:00'), {}), RealDate.parse('2026-10-25T12:00:00+01:00'), 'noon after the 25-hour night');
}

// Cups today and the meter reading at midnight: the history request starts at the house's midnight.
{
  const asked = [];
  Object.assign(HASS, { states: { 'sensor.cups': { entity_id: 'sensor.cups', state: '12', attributes: {} } },
    callApi: (m, p) => { asked.push(p.match(/period\/([^?]+)/)[1]); return Promise.resolve([]); } });
  at('2026-10-25T23:30:00+01:00');
  window._casoraCoffee.today(HASS, { anchor: 'a', counters: [{ id: 'sensor.cups' }] }, null);
  window.casoraDevice.dayStart('sensor.cups');
  assert.deepEqual(asked, ['2026-10-24T22:00:00.000Z', '2026-10-24T22:00:00.000Z'], 'midnight of the 25-hour day');
}

// Recipe week: the calendar's days are the house's; the request covers seven of them, 25 hours included.
{
  const R = window._casoraRecipe;
  const id = 'calendar.cookidoo_week_plan';
  HASS.entities = { [id]: { entity_id: id, platform: 'cookidoo', translation_key: 'meal_plan' } };
  const st = (d) => { HASS.states = { [id]: { entity_id: id, state: 'off', attributes: { message: 'Soup', start_time: d } } }; return R.next(HASS.states); };
  at('2026-12-06T23:30:00+01:00');
  assert.ok(st('2026-12-12 00:00:00'), 'six days ahead: in the plan');
  assert.equal(st('2026-12-13 00:00:00'), null, 'seven days ahead: not');
  at('2026-12-07T00:30:00+01:00');
  assert.ok(st('2026-12-13 00:00:00'), 'after midnight it is six days ahead');
  at('2026-10-20T00:30:00+02:00');
  let path = null;
  HASS.callApi = (m, p) => { path = decodeURIComponent(p); return Promise.resolve([]); };
  calendarConnectionFromApi(HASS);   // the meal plan reads the calendar store
  window.dispatchEvent = () => {};
  R.loadCal(HASS);
  assert.match(path, /start=2026-10-19T22:00:00/, 'from the house\'s midnight');
  assert.match(path, /end=2026-10-26T23:00:00/, 'seven days on, across the clock change');
}

// Bike service: days left by the house's calendar.
{
  const ID = 'date.bike_service', B = window._casoraBike;
  HASS.entities = { [ID]: { entity_id: ID, platform: 'ha_bosch_ebike', device_id: 'bike', translation_key: 'service_due_date' } };
  HASS.devices = { bike: { id: 'bike', name: 'Bike' } };
  HASS.states = { [ID]: { entity_id: ID, state: '2026-12-10', attributes: {} } };
  at('2026-12-06T23:30:00+01:00');
  assert.equal(B.read(HASS.states, ID).dueDays, 4);
  at('2026-12-07T00:30:00+01:00');
  assert.equal(B.read(HASS.states, ID).dueDays, 3);
}

// Tasks: a due date without a time is a day of the house.
{
  const T = window._casoraTasks;
  at('2026-12-06T23:30:00+01:00');
  assert.deepEqual(T.dueWord('2026-12-06'), { text: 'Heute', over: false }, 'a due date without a time');
  assert.deepEqual(T.dueWord('2026-12-07'), { text: 'Morgen', over: false });
  assert.equal(T.dueWord('2026-12-05').over, true);
  assert.deepEqual(T.dueWord('2026-12-24'), { text: '24.12.', over: false }, 'further off: the date itself');
  at('2026-12-07T00:30:00+01:00');
  assert.equal(T.dueWord('2026-12-06').over, true, 'after the house\'s midnight it is overdue');
}

// The fuel tip and its curve read the hour of the house.
{
  const src = read('local/12-tanken.js'), cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a > 0 && b > a, from); return src.slice(a, b); };
  const T = Array.from({ length: 24 }, (_, h) => 1.5 + h / 100);
  at('2026-12-06T20:30:00+01:00');
  const seen = [];
  new Function('K', cut('  var adviceFor = function', '  // ── Zeile im Auto-Popup') + 'adviceFor({ typical: 1 });')({ advice: (o) => seen.push(o.hour) });
  assert.deepEqual(seen, [20], 'the tip is worked out for 20 o\'clock');
  const pts = new Function(cut('  var dayPoints = function', '  var day = function') + 'return dayPoints;')()({ typical: T }, { ACC: 'now', GOOD: 'good' });
  assert.equal(pts.find((p) => p.color === 'now').tick, null);
  assert.equal(pts.findIndex((p) => p.color === 'now'), 20 - 6, 'the column of now');
  assert.equal(pts[0].t, RealDate.parse('2026-12-06T06:00:00+01:00'), 'the first column is 06:00 at the house');
  // The clock change: 06:00 stays 06:00 on the 23-hour day.
  at('2026-03-29T20:30:00+02:00');
  const spring = new Function(cut('  var dayPoints = function', '  var day = function') + 'return dayPoints;')()({ typical: T }, { ACC: 'now', GOOD: 'good' });
  assert.equal(spring[0].t, RealDate.parse('2026-03-29T06:00:00+02:00'));
}

// The helper itself: wall clock times on both clock changes (a time that is skipped moves on, a doubled one is its first).
{
  const T = window.casoraHomeDayTime, is = (day, min, iso) => assert.equal(T(day, min, HASS), RealDate.parse(iso), day + ' +' + min);
  is('2026-03-29', 0, '2026-03-29T00:00:00+01:00');
  is('2026-03-29', 150, '2026-03-29T03:30:00+02:00');
  is('2026-03-29', 1440, '2026-03-30T00:00:00+02:00');
  is('2026-10-25', 150, '2026-10-25T02:30:00+02:00');
  is('2026-10-25', 180, '2026-10-25T03:00:00+01:00');
  is('2026-10-25', -60, '2026-10-24T23:00:00+02:00');
  assert.equal(T(RealDate.parse('2026-12-06T23:30:00+01:00'), 60, HASS), RealDate.parse('2026-12-06T01:00:00+01:00'), 'the day of an instant');
}
console.log('ok home_zone_logic ' + process.env.TZ);
