// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.events,DRAW.woche,DRAW.kalender custom_components/casora/scripts/casora-time.js#casoraDayStart
// An all-day event is a DATE ("2026-12-10"), not an instant: it sits on that date in the Display zone whatever the
// browser's zone is. The calendar rows go through S.events (the real parsing) into the week view and the month grid;
// with the browser east of Home Assistant it used to land a day early, west of it the grid drew it in two cells.
// One test process per browser zone (the zone must be set before any Date is made).
//   node dev/unit/saver_allday_zone.mjs
import assert from 'node:assert/strict';
import { runPerZone } from './lib/zone_runner.mjs';

// browser zone -> Home Assistant's zone
const HA = { 'Europe/Amsterdam': 'America/New_York', 'America/New_York': 'Europe/Amsterdam', 'Australia/Sydney': 'Europe/Amsterdam', 'Pacific/Kiritimati': 'Pacific/Pago_Pago' };
if (await runPerZone(import.meta.url, Object.keys(HA), 'saver_allday_zone', { parallel: true })) process.exit(0);
const browser = process.env.CASORA_ZONE_CHILD;
const { loadDayWord } = await import('./lib/day_word.mjs');
const { loadSaverClock } = await import('./lib/core_clock.mjs');
const { loadSaver } = await import('./lib/saver_box.mjs');
const { calendarConnectionFromApi } = await import('./lib/calendar_window.mjs');

const win = { matchMedia: () => ({ matches: false }), casoraLocale: () => 'de-DE' };
loadDayWord(win);
loadSaverClock(win);
const S = loadSaver(win);
const rows = [{ summary: 'Geburtstag', start: { date: '2026-12-10' }, end: { date: '2026-12-11' } }];
// Tuesday 8 December at noon UTC: the 8th in every zone used here (Pago Pago 01:00, Kiritimati is the 9th but is not the Display zone).
const NOW = new Date(Date.UTC(2026, 11, 8, 12, 0));
const settle = () => new Promise((r) => setTimeout(r, 20));
const run = async (haZone) => {
  const hass = { states: {}, language: 'de', locale: { language: 'de', time_format: '24', time_zone: 'server' }, config: { time_zone: haZone }, callApi: () => Promise.resolve(rows) };
  calendarConnectionFromApi(hass);
  const ctx = (events, kind) => S.context({ hass, now: NOW, vars: {}, sun: null, rooms: [], cals: ['calendar.c'], events, bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, kind });
  const start = S.calGrid ? S.calGrid(NOW, hass, {}).start : S.monthGrid(NOW, hass).start;
  S.events(hass, ['calendar.c'], 8); S.events(hass, ['calendar.c'], 35, start); await settle();
  const week = S.html('woche', ctx(S.events(hass, ['calendar.c'], 8), 'woche'));
  const month = S.html('kalender', ctx(S.events(hass, ['calendar.c'], 35, start), 'kalender'));
  const cols = [...week.matchAll(/class="cs-n">(\d+)<.*?(?=class="cs-n">|$)/gs)].filter((m) => /Geburtstag/.test(m[0])).map((m) => m[1]);
  const cells = [...month.split('<div class="cs-kag">')[0].matchAll(/<div class="cs-kd[^"]*"><b>(\d+)<\/b>(.*?)(?=<div class="cs-kd|$)/gs)].filter((m) => /Geburtstag/.test(m[2])).map((m) => m[1]);
  return { cols, cells };
};
const haZone = HA[browser];
const got = await run(haZone);
assert.deepEqual(got.cols, ['10'], browser + ' -> ' + haZone + ': one week column, the 10th (' + got.cols + ')');
assert.deepEqual(got.cells, ['10'], browser + ' -> ' + haZone + ': one month cell, the 10th (' + got.cells + ')');
console.log('saver_allday_zone ' + browser + ' -> ' + haZone + ': ok');
