// @deckt: custom_components/casora/scripts/local/46-screensaver.js#html,context,use12,zoneHM,dateText,hm,shownDayName,spanText custom_components/casora/scripts/casora-core.js#casoraClockText,casoraClockDate
// The screensaver redraws every few seconds; a new Intl.DateTimeFormat per redraw holds native ICU memory that V8
// frees late (a browser renderer peaked at 1.2 GB over 50000 redraws, 0.2 GB with one object per locale and options).
// After the first redraw no format object may be built again, and a language change must still switch the text.
//   node dev/unit/screensaver_format_cache.mjs
process.env.TZ = 'Europe/Berlin';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadDayWord } from './lib/day_word.mjs';
import { loadSaverClock, loadCoreClock } from './lib/core_clock.mjs';
import { loadSaver } from './lib/saver_box.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
let built = 0, parsed = 0;
class CountingDateTimeFormat extends Intl.DateTimeFormat {
  constructor(...a) { super(...a); built++; }
  formatToParts(...a) { parsed++; return super.formatToParts(...a); }
}
const CountingIntl = Object.create(Intl, { DateTimeFormat: { value: CountingDateTimeFormat } });
let locale = 'de-DE';
const win = { matchMedia: () => ({ matches: false }), casoraLocale: () => locale };
loadSaverClock(win, { intl: CountingIntl });
loadDayWord(win);
const S = loadSaver(win, { intl: CountingIntl });
let now = new Date(2026, 10, 26, 8, 13);
const sun = { rise: +new Date(2026, 10, 26, 6, 44), set: +new Date(2026, 10, 26, 18, 50) };
let hass = { states: {}, locale: { language: 'de' }, language: 'de' };
const events = [{ cal: 'a', title: 'x', start: +new Date(2026, 10, 26, 9, 0), end: +new Date(2026, 10, 26, 10, 0) }];
const ctx = (vars) => S.context({ hass, now, vars, sun, rooms: [], cals: ['a'], events, bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null });
const draw = () => [S.html('himmel', ctx({})), S.html('kalender', ctx({})), S.html('kalender', ctx({ casora_screensaver_calendar_range: '2w' }))];

const first = draw();
const after = built;
assert.ok(after > 0, 'the redraw builds format objects at all (' + after + ')');
for (let i = 0; i < 50; i++) draw();
assert.equal(built, after, 'no new format object after the first redraw (' + (built - after) + ' more in 50 redraws)');
assert.deepEqual(draw(), first, 'the cache leaves the output as it was');

// The zone's wall clock (casora-time.js) is read by formatToParts, the dearest call there is: a redraw of the same
// instant asks for none, and a redraw one second later only for that second (the day starts and ticks stay cached).
parsed = 0;
for (let i = 0; i < 20; i++) draw();
assert.equal(parsed, 0, 'the same instant again: no formatToParts (' + parsed + ' in 20 redraws)');
const t0 = +now;
for (const kind of ['woche', 'kalender', 'linie', 'wort']) {
  S.html(kind, ctx({}));
  parsed = 0;
  for (let i = 1; i <= 20; i++) { now = new Date(t0 + (kind.length * 1000 + i) * 1000); S.html(kind, ctx({})); }
  assert.ok(parsed / 20 <= 3, kind + ': at most 3 formatToParts per redraw when the time moves (' + parsed / 20 + ')');
}
now = new Date(t0);

// Another language: new text, not the cached German one.
locale = 'en-US';
const en = draw();
assert.notEqual(en[0], first[0], 'the English redraw differs from the German one');
assert.match(en[0], /Thursday/, 'English weekday');
assert.match(first[0], /Donnerstag/, 'German weekday');
assert.match(en[1], /November/);
const afterEn = built;
for (let i = 0; i < 20; i++) draw();
assert.equal(built, afterEn, 'English redraws are cached too');
locale = 'de-DE';
assert.deepEqual(draw(), first, 'back to German: the German text again');

// Profile "server" (the config zone, not the device's): the same, no new format object per redraw.
hass = { states: {}, locale: { language: 'de', time_zone: 'server' }, language: 'de', config: { time_zone: 'Asia/Tokyo' } };
const serverFirst = draw();
assert.match(serverFirst[0], /class="cs-time">16:13</, 'server profile: Tokyo clock (08:13 Berlin is 16:13 there)');
const afterServer = built;
for (let i = 0; i < 50; i++) draw();
assert.equal(built, afterServer, 'server profile: no new format object after the first redraw (' + (built - afterServer) + ' more in 50 redraws)');
assert.deepEqual(draw(), serverFirst, 'server profile: the cache leaves the output as it was');

// The header clock and its date line (core) cache their formatters too, on profile "server".
const coreWin = { casoraLocale: () => 'de-DE' };
loadCoreClock(coreWin, { querySelector: () => null }, { env: { Intl: CountingIntl } });
const clockCall = () => [coreWin.casoraClockText(hass, false, now), coreWin.casoraClockText(hass, true, now), coreWin.casoraClockDate(hass, now)];
const clockFirst = clockCall();
assert.deepEqual(clockFirst, ['16:13', '4:13 PM', 'Donnerstag, 26. November'], 'server profile: Tokyo clock text and date');
const afterClock = built;
for (let i = 0; i < 50; i++) clockCall();
assert.equal(built, afterClock, 'casoraClockText / casoraClockDate: no new format object per call (' + (built - afterClock) + ' more in 50 calls)');
console.log('ok screensaver_format_cache');
