// @deckt: custom_components/casora/scripts/local/46-screensaver.js#DRAW.woche,DRAW.kalender,DRAW.linie,DRAW.land,S.events,S.monthGrid,S.twoWeekGrid,S.spanText,S.sample,isNight,wakeNow custom_components/casora/scripts/casora-time.js#casoraDayStart
// The screensaver's DAYS follow the Display zone too, not only its clock: the week view's columns and "today", the
// month grid, the day line's hour ticks and the calendar request all count days and hours in Home Assistant's zone
// when the profile says "server". One test process per browser zone (the zone must be set before any Date is made).
//   node dev/unit/saver_display_zone_days.mjs
import assert from 'node:assert/strict';
import { runPerZone } from './lib/zone_runner.mjs';

// browser zone -> Home Assistant's zone
const HA = { 'America/New_York': 'Europe/Amsterdam', UTC: 'Asia/Kolkata', 'Australia/Sydney': 'Europe/Amsterdam', 'Europe/Amsterdam': 'Europe/Amsterdam' };
if (await runPerZone(import.meta.url, Object.keys(HA), 'saver_display_zone_days', { parallel: true })) process.exit(0);
const browser = process.env.CASORA_ZONE_CHILD, haZone = HA[browser];
const { loadDayWord } = await import('./lib/day_word.mjs');
const { loadSaverClock } = await import('./lib/core_clock.mjs');
const { loadSaver } = await import('./lib/saver_box.mjs');
const { calendarConnectionFromApi } = await import('./lib/calendar_window.mjs');

const win = { matchMedia: () => ({ matches: false }), casoraLocale: () => 'de-DE' };
loadDayWord(win);
loadSaverClock(win);
const S = loadSaver(win);
const HOUR = 3600e3;
const hass = (profile) => calendarConnectionFromApi({ states: {}, language: 'de', locale: { language: 'de', time_format: '24', time_zone: profile }, config: { time_zone: haZone },
  callApi: (m, path) => { calls.push(path); return Promise.resolve([]); } });
const calls = [];
const ctx = (h, now, o) => S.context({ hass: h, now: new Date(now), vars: {}, sun: null, rooms: [], cals: [], events: [], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, ...o });
const ev = (title, startIso, endIso) => ({ title, start: Date.parse(startIso), end: Date.parse(endIso), allDay: false });
// The columns of the week view: { cap, n, today, times: [clock texts] }.
const columns = (html) => [...html.matchAll(/<div class="cs-col( cs-today)?">(.*?)(?=<div class="cs-col[ "]|$)/gs)].map((m) => ({
  today: !!m[1], cap: m[2].match(/class="cs-cap">([^<]*)</)[1], n: Number(m[2].match(/class="cs-n">(\d+)</)[1]),
  times: [...m[2].matchAll(/<b data-no-i18n>([^<]*)<\/b><span>([^<]*)</g)].map((x) => x[1] + ' ' + x[2]) }));

if (browser === 'America/New_York') {
  // 00:30 on Sunday 6 December in Amsterdam; New York is still on Saturday the 5th (18:30).
  const NOW = Date.UTC(2026, 11, 5, 23, 30);
  const h = hass('server');
  const events = [ev('Nachtschicht', '2026-12-05T23:30:00Z', '2026-12-06T01:30:00Z'), ev('Frueh', '2026-12-06T23:10:00Z', '2026-12-07T00:00:00Z')];
  const cols = columns(S.html('woche', ctx(h, NOW, { events })));
  assert.equal(cols.length, 7);
  assert.deepEqual(cols.map((c) => c.n), [6, 7, 8, 9, 10, 11, 12], 'the columns are Amsterdam days');
  assert.deepEqual(cols.map((c) => c.today), [true, false, false, false, false, false, false], 'Sunday is today');
  assert.equal(cols[0].cap, 'Heute');
  assert.equal(cols[1].cap, 'Mo', 'weekday names of the Display zone');
  assert.deepEqual(cols[0].times, ['Nachtschicht 00:30'], 'an event just after midnight sits in Sunday');
  assert.deepEqual(cols[1].times, ['Frueh 00:10'], 'and one 00:10 on Monday in Monday');
  // The device zone (profile "local") still counts New York days.
  const loc = columns(S.html('woche', ctx(hass('local'), NOW, { events })));
  assert.deepEqual(loc.map((c) => c.n), [5, 6, 7, 8, 9, 10, 11], 'profile local: the device days');

  // Waste pickups: the tile counts days in the Home zone (Sunday is today there), and the week view shows those counts
  // as they are, whatever the profile says: the pickup stands in today's column.
  win.casoraDevice = { waste: () => ({ bins: [{ label: 'Restmuell', days: 0 }, { label: 'Papier', days: 2 }] }) };
  const binCols = (profile) => columns(S.html('woche', S.context({ hass: hass(profile), now: new Date(NOW), vars: {}, sun: null, rooms: [], events: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null })));
  const withBins = (cs) => cs.map((c, i) => [i, c.times.length]).filter((x) => x[1]).map((x) => x[0]);
  assert.deepEqual(withBins(binCols('server')), [0, 2], 'server profile: Sunday (today) and Tuesday');
  assert.deepEqual(binCols('server')[0].times, ['Restmuell Abholung']);
  assert.deepEqual(withBins(binCols('local')), [0, 2], 'local profile: the same, no shift');
  delete win.casoraDevice;

  // Month grid: today's cell is the 6th, and the request starts at Amsterdam midnight.
  const month = S.html('kalender', ctx(h, NOW, { kind: 'kalender' }));
  assert.deepEqual([...month.matchAll(/class="cs-kd cs-ktoday"><b>(\d+)</g)].map((m) => m[1]), ['6'], 'month: the Amsterdam day is marked');
  assert.match(month, /class="cs-km">Dezember</);
  assert.equal(S.monthGrid(new Date(NOW), h).start.getTime(), Date.UTC(2026, 10, 29, 23), 'the grid starts on Monday 30 November, Amsterdam midnight');
  assert.equal(S.twoWeekGrid(new Date(NOW), h).start.getTime(), Date.UTC(2026, 11, 6 - 7, 23), 'two weeks: this week from Monday the 30th');
  calls.length = 0;
  S.events(h, ['calendar.a'], 8, NOW);
  assert.equal(decodeURIComponent(calls[0]), 'calendars/calendar.a?start=2026-12-05T23:00:00.000Z&end=2026-12-13T23:00:00.000Z', 'request: Sunday midnight in Amsterdam, 8 days');
  calls.length = 0;
  S.events(h, ['calendar.a'], 8, Date.UTC(2026, 11, 5, 12));   // Saturday noon Amsterdam, 06:00 New York
  assert.match(decodeURIComponent(calls[0]), /start=2026-12-04T23:00:00.000Z&end=2026-12-12T23:00:00.000Z/);

  // Day line: ticks on full hours of Amsterdam (21:30 .. 15:30), midnight carries the day's name.
  const line = S.html('linie', ctx(h, NOW));
  assert.deepEqual([...line.matchAll(/class="cs-tick[^"]*"[^>]*>([^<]*)</g)].map((m) => m[1]), ['So', '3', '6', '9', '12', '15'], 'ticks: Amsterdam hours');
}

if (browser === 'UTC') {
  // Asia/Kolkata is UTC+5:30: a full hour there is half past in the device zone.
  const NOW = Date.UTC(2026, 11, 6, 0, 40);   // 06:10 in Kolkata
  const h = hass('server');
  const line = S.html('linie', ctx(h, NOW));
  const ticks = [...line.matchAll(/class="cs-tick[^"]*" style="left:([\d.]+)%">([^<]*)</g)].map((m) => [m[2], Number(m[1])]);
  assert.deepEqual(ticks.map((t) => t[0]), ['6', '9', '12', '15', '18', '21'], 'ticks: Kolkata hours');
  const from = NOW - 3 * HOUR, to = NOW + 15 * HOUR, at12 = Date.UTC(2026, 11, 6, 6, 30);   // 12:00 Kolkata
  assert.equal(ticks[2][1], Number(((at12 - from) / (to - from) * 100).toFixed(2)), 'and stand at the instant of Kolkata noon');
  // Kolkata day: 06:10 on Sunday the 6th there, 00:40 UTC.
  const cols = columns(S.html('woche', ctx(h, NOW, { events: [ev('Frueh', '2026-12-06T00:10:00Z', '2026-12-06T01:00:00Z')] })));
  assert.deepEqual(cols.map((c) => c.n), [6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(cols[0].times, ['Frueh 05:40']);
  // 00:10 on the 7th in Kolkata is still the 6th on the device (18:40 UTC).
  assert.equal(columns(S.html('woche', ctx(h, Date.UTC(2026, 11, 6, 18, 40))))[0].n, 7, 'Kolkata is a day ahead of the device');
}

if (browser === 'Australia/Sydney') {
  // 22:30 on Saturday the 5th in Amsterdam is already Sunday morning in Sydney.
  const NOW = Date.UTC(2026, 11, 5, 21, 30);
  const cols = columns(S.html('woche', ctx(hass('server'), NOW, { events: [ev('Spaet', '2026-12-05T22:00:00Z', '2026-12-05T23:00:00Z')] })));
  assert.deepEqual(cols.map((c) => c.n), [5, 6, 7, 8, 9, 10, 11], 'Amsterdam days, not Sydney days');
  assert.deepEqual(cols[0].times, ['Spaet 23:00'], 'an event at 23:00 Saturday in Amsterdam is in Saturday');
}

if (browser === 'Europe/Amsterdam') {
  // Clock-change days (29 March: 23 hours, 25 October: 25 hours): whole calendar days, seven different consecutive dates.
  for (const [name, now, numbers, events, times] of [
    ['spring day first', Date.UTC(2026, 2, 28, 23, 30), [29, 30, 31, 1, 2, 3, 4], [ev('A', '2026-03-29T00:30:00Z', '2026-03-29T01:00:00Z'), ev('B', '2026-03-29T22:30:00Z', '2026-03-29T23:00:00Z')], [['A 01:30'], ['B 00:30']]],
    ['week with the spring day', Date.UTC(2026, 2, 26, 11), [26, 27, 28, 29, 30, 31, 1], [ev('B', '2026-03-29T22:30:00Z', '2026-03-29T23:00:00Z')], [[], [], [], [], ['B 00:30']]],
    ['autumn day first', Date.UTC(2026, 9, 24, 22, 30), [25, 26, 27, 28, 29, 30, 31], [ev('A', '2026-10-25T00:30:00Z', '2026-10-25T01:00:00Z'), ev('B', '2026-10-25T23:30:00Z', '2026-10-26T00:00:00Z')], [['A 02:30'], ['B 00:30']]],
    ['week with the autumn day', Date.UTC(2026, 9, 23, 11), [23, 24, 25, 26, 27, 28, 29], [ev('B', '2026-10-25T23:30:00Z', '2026-10-26T00:00:00Z')], [[], [], [], ['B 00:30']]],
  ]) {
    const cols = columns(S.html('woche', ctx(hass('server'), now, { events })));
    assert.deepEqual(cols.map((c) => c.n), numbers, name + ': seven consecutive dates');
    times.forEach((t, i) => assert.deepEqual(cols[i].times, t, name + ': column ' + i));
  }
}
console.log('saver_display_zone_days ' + browser + ' -> ' + haZone + ': ok');
