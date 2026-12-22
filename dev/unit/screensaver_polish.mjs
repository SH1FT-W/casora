// @deckt: custom_components/casora/scripts/local/46-screensaver.js
// Display faults of the screensavers found in the round of December 2026, one check each.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
loadSaverClock(win);
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
const src = read('custom_components/casora/scripts/local/46-screensaver.js');
vm.runInContext(src, box);
const S = win._casoraSaver;

const now = new Date(2026, 10, 13, 13, 42);
const at = (d, hh, mm = 0) => +new Date(2026, 10, d, hh, mm);
const hass = { states: {}, locale: { language: 'de', first_weekday: 'monday', time_format: '24' } };
const ctx = (o) => S.context({ hass, now, vars: {}, sun: { rise: at(13, 7, 30), set: at(13, 16, 30), nextRise: at(14, 7, 32), prevSet: at(12, 16, 31) }, rooms: [], cals: ['calendar.a', 'calendar.b'], events: [], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, ...o });
const ev = (title, d, hh, len = 1, o = {}) => ({ title, start: at(d, hh), end: at(d, hh + len), allDay: false, cal: 'calendar.a', ...o });

// Sky: the path stretches with the box, sun and moon do not. No circle inside a stretched picture.
for (const n of [now, new Date(2026, 10, 13, 22, 0)]) {
  const h = S.html('himmel', ctx({ now: n }));
  const stretched = h.match(/<svg[^>]*preserveAspectRatio="none".*?<\/svg>/gs) || [];
  assert.ok(stretched.length && !stretched.some((x) => /<circle|cs-lit/.test(x)), 'sky: no sun or moon in the stretched picture (' + n.getHours() + ' h)');
  assert.ok(/class="cs-(sun|moon)"/.test(h), 'sky: sun or moon is drawn (' + n.getHours() + ' h)');
}

// Month: a day says how many appointments it does not name, also in a month of six weeks.
const five = [1, 2, 3, 4, 5].map((i) => ev('T' + i, 25, 8 + i));
const month = S.html('kalender', ctx({ kind: 'kalender', events: five }));
const cell = month.split('<div class="cs-kag">')[0].split('<div class="cs-kd').find((c) => /<b>25<\/b>/.test(c));
const named = (cell.match(/<em data-no-i18n>/g) || []).length, more = Number((cell.match(/cs-kmore">\+(\d+)/) || [])[1] || 0);
assert.equal(named + more, 5, 'month: named and counted appointments make all five');
assert.ok(cell.indexOf('cs-kmore') < cell.indexOf('<em'), 'month: the count stands beside the number, not below the titles');
assert.ok(/<div class="cs-kag">.*T1.*T2/s.test(month), 'month: the coming appointments follow for a tall tablet');

// Week: nothing is dropped without a word, no "0 …", and an appointment over several days stands on each.
let h = S.html('woche', ctx({ events: [1, 2, 3, 4, 5].map((i) => ev('T' + i, 14, 8 + i)) }));
assert.ok(/cs-emore">\+2</.test(h) && /5 Termine/.test(h) && !/0 Abholungen/.test(h), 'week: two more are said, all five counted, no "0 pickups"');
h = S.html('woche', ctx({ events: [ev('Urlaub', 12, 0, 0, { end: at(16, 0), allDay: true })] }));
assert.equal((h.match(/Urlaub/g) || []).length, 3, 'week: a holiday that began yesterday stands on today and the two days after');
assert.ok(/1 Termin</.test(h), 'week: and counts once');
h = S.html('woche', ctx({}));
assert.ok(/Nichts geplant/.test(h) && !/0 Termine/.test(h), 'week: empty');

// Day line: the shared pick knows nothing yet, the line still names the appointment it draws.
win.casoraCountdown = () => 'in 4 Std.';
win._casoraCalendar = { next: () => null };
h = S.html('linie', ctx({ kind: 'linie', events: [ev('Einkaufen', 13, 18)] }));
assert.ok(/Einkaufen/.test(h) && !/Heute nichts mehr/.test(h), 'day line: no "nothing more today" above a coming appointment');

// Day names: Portuguese has no short ones, all seven are cut alike; a long word for today gives way to the day's name.
win.casoraLocale = () => 'pt-PT';
win.casoraTr = (t) => (t === 'Heute' ? "aujourd'hui" : t);
h = S.html('woche', ctx({}));
const caps = [...h.matchAll(/class="cs-cap">([^<]*)</g)].map((m) => m[1]);
assert.ok(caps.length === 7 && caps.every((x) => x.length === 3), 'week: day names fit beside the number (' + caps + ')');
delete win.casoraLocale;
delete win.casoraTr;

// Weather standing up keeps its clock.
assert.ok(!/cs-wetter \.cs-corner\{display:none/.test(src), 'weather, portrait: the clock stays');
console.log('ok screensaver_polish');
