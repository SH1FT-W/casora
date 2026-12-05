// @deckt: custom_components/casora/scripts/local/46-screensaver.js#html,context,use12,dateText,hm,dayName,spanText
// The screensaver redraws every few seconds; a new Intl.DateTimeFormat per redraw holds native ICU memory that V8
// frees late (a browser renderer peaked at 1.2 GB over 50000 redraws, 0.2 GB with one object per locale and options).
// After the first redraw no format object may be built again, and a language change must still switch the text.
//   node dev/unit/screensaver_format_cache.mjs
process.env.TZ = 'Europe/Berlin';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
let built = 0;
class CountingDateTimeFormat extends Intl.DateTimeFormat {
  constructor(...a) { super(...a); built++; }
}
const CountingIntl = Object.create(Intl, { DateTimeFormat: { value: CountingDateTimeFormat } });
let locale = 'de-DE';
const win = { matchMedia: () => ({ matches: false }), casoraLocale: () => locale };
loadSaverClock(win);
const box = { window: win, console, Intl: CountingIntl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, Promise,
  setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = win._casoraSaver;
const now = new Date(2026, 10, 26, 8, 13);
const sun = { rise: +new Date(2026, 10, 26, 6, 44), set: +new Date(2026, 10, 26, 18, 50) };
const hass = { states: {}, locale: { language: 'de' }, language: 'de' };
const events = [{ cal: 'a', title: 'x', start: +new Date(2026, 10, 26, 9, 0), end: +new Date(2026, 10, 26, 10, 0) }];
const ctx = (vars) => S.context({ hass, now, vars, sun, rooms: [], cals: ['a'], events, bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null });
const draw = () => [S.html('himmel', ctx({})), S.html('kalender', ctx({})), S.html('kalender', ctx({ casora_screensaver_calendar_range: '2w' }))];

const first = draw();
const after = built;
assert.ok(after > 0, 'the redraw builds format objects at all (' + after + ')');
for (let i = 0; i < 50; i++) draw();
assert.equal(built, after, 'no new format object after the first redraw (' + (built - after) + ' more in 50 redraws)');
assert.deepEqual(draw(), first, 'the cache leaves the output as it was');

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
console.log('ok screensaver_format_cache');
