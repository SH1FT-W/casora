// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.advice
// @deckt: custom_components/casora/scripts/local/13-schloss.js#L.when
// @deckt: custom_components/casora/scripts/casora-chart.js#C.hm
// The Tanken tip time, the lock popup time and the chart hour label (energy history, smart meter) follow the profile's
// 12/24-hour setting (hass.locale.time_format) like every other Casora time; with the profile on "language" they keep
// what the language shows.
//   node dev/unit/profile_time_format.mjs
process.env.TZ = 'Europe/Berlin';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock, assertTimeList } from './lib/core_clock.mjs';

const read = (f) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + f, import.meta.url), 'utf8');
let lang = 'en', fmt = 'language';
// The lock's history (the popup's VERLAUF · Heute) reads this lock's state from hass.
const LOCK = { 'lock.front': { entity_id: 'lock.front', state: 'locked', attributes: {}, last_changed: new Date(Date.now() - 3600000).toISOString() } };
const root = { get hass() { return { locale: { language: lang, time_format: fmt }, states: LOCK }; } };
const doc = { addEventListener() {}, querySelector: () => root };
const win = globalThis.window = globalThis;
win.casoraLocale = () => lang;
win.casoraTr = (s) => s;
win.addEventListener = () => {};
globalThis.document = doc;
loadSaverClock(win, { document: doc });
new Function(read('local/12-tanken.js'))();
new Function('window', 'document', read('local/13-schloss.js'))(win, doc);
new Function('window', 'customElements', read('casora-chart.js'))(win, undefined);
const K = win._casoraTank, L = win._casoraLockView, C = win.casoraChart;
const nb = (s) => s.replace(/[  ]/g, ' ');

// Evening is cheaper from 19:00 (the tip time); a lock event at 19:05 today.
const day = Array.from({ length: 24 }, (_, h) => (h >= 19 && h <= 22 ? 1.69 : 1.75));
const tip = () => nb(K.advice({ price: 1.749, typical: day, hour: 15, tank: 40, range: 300, learn: 0, fuel: 'E10', low: 1.69 }).eyebrow);
const today = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
const lock = (h, m) => nb(L.when(today(h, m)));
const hm = () => nb(C.hm(new Date(2026, 5, 1, 19, 0).getTime()));

for (const [f, tipText, hmText] of [['24', 'Heute ab 19:00', '19:00'], ['12', 'Heute ab 7:00 PM', '7:00 PM'], ['language', 'Heute ab 7:00 PM', '7:00 PM']]) {
  lang = 'en'; fmt = f;
  assert.equal(tip(), tipText, `tip, en, profile ${f}`);
  assert.equal(hm(), hmText, `chart hour, en, profile ${f}`);
  assert.equal(lock(19, 5), hmText.replace(':00', ':05'), `lock time, en, profile ${f}`);
}
lang = 'en'; fmt = '24';
assert.equal(lock(0, 14), '00:14', 'lock time just after midnight, 24 h');
assert.match(nb(C.hm(new Date(2026, 5, 1, 0, 14).getTime())), /^00:14$/, 'chart time just after midnight, 24 h');
// Regression: the profile on "language" keeps the language's format.
lang = 'de'; fmt = 'language';
assert.equal(nb(K.advice({ price: 1.749, typical: day, hour: 15, tank: 40, range: 300, learn: 0, fuel: 'E10', low: 1.69 }).eyebrow), 'Heute ab 19 Uhr', 'German tip keeps "19 Uhr"');
assert.equal(hm(), '19:00', 'German chart hour');
assert.equal(lock(19, 5), '19:05', 'German lock time');
lang = 'en-GB'; assert.equal(hm(), '19:00', 'en-GB chart hour stays 24 h');
lang = 'de'; fmt = '12'; assert.equal(hm(), '7:00 PM', 'German profile 12 h');
// The popup's history for today ("VERLAUF · Heute"): the list holds the time column once (casoraTimeList), each row is a subgrid row of it.
win._casoraUI = { label: (t) => '<div>' + t + '</div>', group: () => '' };
const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
const todays = (n) => Array.from({ length: n }, (_, i) => ({ t: midnight.getTime() + (i + 1) * 600000, s: i % 2 ? 'unlocked' : 'locked', tr: null }));
assertTimeList(win, L.html('lock.front', todays(3), false), 3, 'lock');
assertTimeList(win, L.html('lock.front', [], false), 0, 'lock without rows');
console.log('ok profile_time_format');
