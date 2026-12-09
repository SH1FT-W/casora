// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.dayLine,DRAW.linie,CSS
// Day line: the headline says "when" in plain words, and appointments that overlap sit in lanes (lane 0 on the
// line, then below, above, below ...) instead of lying on top of each other.
//   node dev/unit/screensaver_dayline_lanes.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { phrases } from './lib/i18n_phrases.mjs';
import { loadDayWord } from './lib/day_word.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
loadDayWord(win);   // casoraDayWord, which the headline calls (00-finder.js)
loadSaverClock(win);   // the Display zone helpers (casora-time.js), which the dashboard core loads first
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = win._casoraSaver;

const hass = { locale: { time_format: '24' }, themes: { darkMode: false }, states: {} };
const at = (d, h, m) => +new Date(2026, 10, d, h, m || 0);
const ev = (title, d, h, m, mins) => ({ title, start: at(d, h, m), end: at(d, h, m) + mins * 60000, allDay: false });
const draw = (events, now) => S.html('linie', S.context({ hass, now: new Date(now), vars: {}, sun: null, wx: null, rooms: [], cals: [], events }));
const subOf = (events, now) => draw(events, now).match(/class="cs-sum cs-accent"><b>.*?<\/b>(.*?)<\/div>/)[1];

// A translator as the browser builds it, per language.
const translator = (lang) => {
  const w2 = { __casoraI18nPhrases: phrases() };
  const doc = { querySelector: (q) => (q === 'home-assistant' ? { hass: { locale: { language: lang } } } : null), addEventListener() {} };
  try { new Function('window', 'document', 'customElements', 'MutationObserver', read('custom_components/casora/scripts/casora-i18n.js'))(w2, doc, { whenDefined: () => new Promise(() => {}), get: () => null }, class { observe() {} }); } catch (e) { /* no DOM */ }
  assert.equal(typeof w2.casoraTr, 'function');
  return w2.casoraTr;
};

// 1. The text table (Fri 20.11.2026 is "today"; Mon 23.11. is a later day).
const hour = (h, m, mins) => [ev('Termin', 20, h, m, mins)];
const TABLE = [
  // [events, now, German, English, Dutch]
  [hour(18, 0, 60), at(20, 18, 5), 'noch 55 Min.', '55 min left', 'nog 55 min'],
  [hour(18, 0, 120), at(20, 18, 40), 'noch 1 Std. 20 Min.', '1 h 20 min left', 'nog 1 u 20 min'],
  [hour(18, 0, 120), at(20, 19, 0), 'noch 1 Std.', '1 h left', 'nog 1 u'],
  [hour(18, 0, 60), at(20, 18, 55), 'endet in 5 Min.', 'ends in 5 min', 'eindigt over 5 min'],
  [hour(18, 0, 60), at(20, 18, 0), 'beginnt jetzt', 'starting now', 'begint nu'],
  [hour(14, 0, 330), at(20, 15, 0), 'bis 19:30', 'until 19:30', 'tot 19:30'],
  [hour(22, 0, 480), at(20, 23, 0), 'bis Sa 06:00', 'until Sat 06:00', 'tot za 06:00'],
  [hour(18, 45, 45), at(20, 18, 20), 'in 25 Min.', 'in 25 min', 'over 25 min'],
  [hour(20, 0, 45), at(20, 18, 30), 'in 1 Std. 30 Min.', 'in 1 h 30 min', 'over 1 u 30 min'],
  [hour(20, 0, 45), at(20, 19, 0), 'in 1 Std.', 'in 1 h', 'over 1 u'],
  [hour(19, 20, 45), at(20, 13, 0), 'um 19:20', 'at 19:20', 'om 19:20'],
  [[ev('Termin', 21, 9, 0, 45)], at(20, 21, 30), 'Morgen um 09:00', 'Tomorrow at 09:00', 'Morgen om 09:00'],
  [[ev('Termin', 23, 10, 0, 60)], at(21, 10, 0), 'Montag um 10:00', 'Monday at 10:00', 'Maandag om 10:00'],
];
for (const [events, now, de] of TABLE) assert.equal(subOf(events, now), de, 'German: ' + de);
for (const [lang, locale, col] of [['en', 'en-GB', 3], ['nl', 'nl-NL', 4]]) {
  win.casoraTr = translator(lang);
  win.casoraLocale = () => locale;
  // The runtime sets a no-break space between a number and its unit.
  try { for (const row of TABLE) assert.equal(subOf(row[0], row[1]).replace(/[\u00a0\u202f]/g, ' '), row[col], lang + ': ' + row[2]); } finally { delete win.casoraTr; delete win.casoraLocale; }
}
// 12-hour clocks: the "at" text still finds its pattern.
{
  win.casoraTr = translator('en');
  win.casoraLocale = () => 'en-US';
  const h12 = { ...hass, locale: { time_format: '12' } };
  const sub = S.html('linie', S.context({ hass: h12, now: new Date(at(20, 13, 0)), vars: {}, sun: null, wx: null, rooms: [], cals: [], events: hour(19, 20, 45) })).match(/class="cs-sum cs-accent"><b>.*?<\/b>(.*?)<\/div>/)[1];
  delete win.casoraTr; delete win.casoraLocale;
  assert.match(sub, /^at 7:20\s?PM$/, '12 h clock: ' + sub);
}

// 1b. "um <clock>" in every language, 12 h and 24 h: no German "um" is left (a 12 h clock prints "p.m." or "p. m." after the digits).
{
  const locales = { en: 'en-GB', nl: 'nl-NL', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', pl: 'pl-PL', pt: 'pt-PT', nb: 'nb-NO' };
  const cases = [[hour(19, 20, 45), at(20, 16, 0)], [[ev('Termin', 21, 9, 0, 45)], at(20, 21, 30)], [[ev('Termin', 23, 10, 0, 60)], at(21, 10, 0)]];
  for (const lang of Object.keys(locales)) {
    win.casoraTr = translator(lang);
    win.casoraLocale = () => locales[lang];
    try {
      for (const fmt of ['12', '24']) for (const [events, now] of cases) {
        const sub = S.html('linie', S.context({ hass: { ...hass, locale: { time_format: fmt } }, now: new Date(now), vars: {}, sun: null, wx: null, rooms: [], cals: [], events })).match(/class="cs-sum cs-accent"><b>.*?<\/b>(.*?)<\/div>/)[1];
        assert.ok(!/(^| )um /.test(sub), lang + ' ' + fmt + ' h: no German "um" left: "' + sub + '"');
      }
    } finally { delete win.casoraTr; delete win.casoraLocale; }
  }
}

// 2. Lanes: where the numbers come from (CSS and model agree, so a CSS change breaks this test, not the screen).
// The CSS writes units as u(n) = n/8.2 cqmin; a square box is 820 units wide.
const cq = (s) => Number(s) * 8.2;
const body = S.CSS.match(/\.cs-sv \.cs-body\{position:absolute;left:([\d.]+)cqmin;right:([\d.]+)cqmin/);
const seg = S.CSS.match(/\.cs-sv \.cs-seg\{[^}]*min-width:([\d.]+)cqmin[^}]*box-shadow:0 0 0 ([\d.]+)cqmin/);
const bodyW = 820 - cq(body[1]) - cq(body[2]);
const minW = (cq(seg[1]) + 2 * cq(seg[2])) / bodyW * 100;
assert.ok(Math.abs(S.LINE.minW - minW) < 0.01, 'LINE.minW ' + S.LINE.minW + ' = min-width + two rings in % of the body in a square box: ' + minW.toFixed(3));
assert.ok(S.LINE.laneGap > 0 && S.LINE.maxLanes === 11);
const occ = (it) => { const a = Math.max(0, it.x), b = Math.min(100, it.x2); return [a, Math.max(b, a + S.LINE.minW) + S.LINE.laneGap]; };

// A few fixed cases.
{
  const m = S.dayLine([ev('A', 20, 14, 0, 60), ev('B', 20, 14, 30, 60), ev('C', 20, 15, 30, 30), ev('D', 20, 14, 10, 2)], at(20, 13, 0));
  assert.deepEqual([...m.items.map((i) => i.e.title + i.lane)], ['A0', 'D1', 'B2', 'C0'], 'greedy: the first free lane');
  assert.equal(m.lanes, 3);
  assert.equal(S.dayLine([], at(20, 13, 0)).lanes, 0);
  const many = Array.from({ length: 14 }, (_, i) => ev('T' + i, 20, 14, i, 90));
  const mm = S.dayLine(many, at(20, 13, 0));
  assert.equal(mm.lanes, 11, 'at most 11 lanes');
  assert.deepEqual([...mm.items.map((i) => i.lane)], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, -1, -1, -1], 'beyond that: no bar');
  const html = draw(many, at(20, 13, 0));
  assert.equal((html.match(/class="cs-seg/g) || []).length, 11, 'eleven bars drawn');
  assert.equal(((html.split('<div class="cs-lay cs-wide">')[1].split('<div class="cs-lay')[0]).match(/class="cs-r/g) || []).length, 4, 'every plate row stays (4 rows fit)');
}

// 3. The lane geometry, per lane count (u from the line's centre; up is positive).
const stemAt = Number(S.CSS.match(/\.cs-stem\{[^}]*bottom:calc\(var\(--cs-ly\) \+ ([\d.]+)cqmin/)[1]) * 8.2;
const tickAt = Number(S.CSS.match(/\.cs-tick\{[^}]*top:calc\(100% - var\(--cs-ly\) \+ ([\d.]+)cqmin/)[1]) * 8.2;
const bodyBottom = [...S.CSS.matchAll(/\.cs-sv\.cs-linie \.cs-body\{top:[\d.]+cqmin;bottom:([\d.]+)cqmin;[^}]*--cs-ly:calc\(([\d.]+)cqmin/g)].map((m) => cq(m[1]) + cq(m[2]));
assert.equal(bodyBottom.length, 2, 'wide and tall have their line height');
// The line itself drops by --cs-pu; plates and stems add it back, so they stand where they stood without lanes.
assert.equal((S.CSS.match(/--cs-ly:calc\([^;]*- var\(--cs-pu, 0cqmin\)\);/g) || []).length, 2, 'wide and tall: the line drops by --cs-pu');
assert.match(S.CSS, /\.cs-ev\{[^}]*var\(--cs-ly\) \+ [\d.]+cqmin \+ var\(--cs-pu/);
assert.match(S.CSS, /\.cs-stem\{[^}]*var\(--cs-ly\) \+ [\d.]+cqmin \+ var\(--cs-pu/);
const checked = new Set();
const checkGeometry = (n) => {
  if (checked.has(n)) return;
  checked.add(n);
  const L = S.lanePlace(n), bars = Array.from({ length: n }, (_, k) => L.at(k));
  const sorted = bars.map((b) => [b.bottom, b.bottom + b.height]).sort((a, b) => a[0] - b[0]);
  sorted.forEach((b, i) => { assert.ok(b[1] > b[0], n + ' lanes: a bar has height'); if (i) assert.ok(b[0] - sorted[i - 1][1] >= 6 - 1e-9, n + ' lanes: >= 6u between neighbours, so the 3u rings never meet'); });
  assert.ok(Math.max(...sorted.map((b) => b[1])) <= stemAt + L.plateUp + 1e-9, n + ' lanes: no bar above where the stems start');
  const tickTop = tickAt + L.tickDown;
  assert.ok(Math.min(...sorted.map((b) => b[0])) >= -tickTop + 1e-9, n + ' lanes: no bar below the hour numbers');
  for (const lyMin of bodyBottom) assert.ok(tickTop + 22 * 1.2 <= lyMin - L.plateUp, n + ' lanes: the line drops by plateUp, and the hour numbers (moved down too) stay inside the box');
};
for (let n = 1; n <= 11; n++) checkGeometry(n);
assert.equal(JSON.stringify(S.lanePlace(0).at(0)), JSON.stringify({ bottom: -8, height: 16 }), 'lane 0 is today\'s bar');
assert.equal(S.lanePlace(0).plateUp, 0);
assert.equal(S.lanePlace(0).tickDown, 0);

// 4. 1000 random days: no bar lies on or touches another in its lane.
{
  let seed = 4711;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const now = at(20, 12, 0);
  let maxSeen = 0;
  for (let day = 0; day < 1000; day++) {
    const n = 1 + Math.floor(rnd() * 24);
    const events = Array.from({ length: n }, (_, i) => {
      const start = now + Math.round((rnd() * 22 - 5) * 60) * 60000, k = rnd();
      const mins = k < 0.25 ? 1 + Math.floor(rnd() * 5) : k < 0.8 ? 10 + Math.floor(rnd() * 110) : 180 + Math.floor(rnd() * 600);
      return { title: 'E' + i, start, end: start + mins * 60000, allDay: false };
    });
    const m = S.dayLine(events, now);
    assert.ok(m.lanes <= 11);
    maxSeen = Math.max(maxSeen, m.lanes);
    const byLane = {};
    m.items.forEach((it) => { assert.equal(typeof it.lane, 'number'); if (it.lane >= 0) (byLane[it.lane] = byLane[it.lane] || []).push(occ(it)); });
    assert.equal(Math.max(0, ...Object.keys(byLane).map((k) => Number(k) + 1)), m.lanes, 'lanes counts the lanes used');
    for (const spans of Object.values(byLane)) {
      spans.sort((a, b) => a[0] - b[0]);
      spans.forEach((s, i) => { if (i) assert.ok(s[0] >= spans[i - 1][1] - 1e-9, 'day ' + day + ': bars in one lane do not touch'); });
    }
    // As drawn, in units, in the tall layout (a 9:16 box is 820 units wide: cqmin is its width) and in wide boxes
    // (the wider, the more room): a bar is at least 16 wide and carries a 3 ring; the rings of two bars never touch.
    for (const aspect of [9 / 16, 3 / 4, 1, 4 / 3, 16 / 9, 21 / 9]) {
      const bw = 820 * Math.max(1, aspect) - 2 * cq(body[1]), byLaneU = {};
      m.items.forEach((it) => { if (it.lane >= 0) (byLaneU[it.lane] = byLaneU[it.lane] || []).push([Math.max(0, it.x) / 100 * bw, Math.min(100, it.x2) / 100 * bw]); });
      for (const spans of Object.values(byLaneU)) {
        spans.sort((a, b) => a[0] - b[0]);
        spans.forEach(([a], i) => { if (i) assert.ok(a - 3 > Math.max(spans[i - 1][1], spans[i - 1][0] + 16) + 3, 'day ' + day + ', box ' + aspect.toFixed(2) + ': the rings of two bars do not touch'); });
      }
    }
    // Only an appointment with all 11 lanes taken goes without a bar.
    m.items.forEach((it) => { if (it.lane < 0) assert.equal(m.lanes, 11); });
    checkGeometry(m.lanes || 1);
  }
  assert.ok(maxSeen >= 4, 'the random days reach several lanes (' + maxSeen + ')');
}

// 5. A running appointment's bar: solid up to now, light after it; a bar that is not running stays plain.
{
  const html = draw([ev('Läuft', 20, 11, 0, 120), ev('Später', 20, 16, 0, 60)], at(20, 12, 0));
  const segs = [...html.matchAll(/<div class="cs-seg[^"]*" style="([^"]*)"/g)].map((x) => x[1]);
  assert.equal(segs.length, 2);
  assert.match(segs[0], /linear-gradient\(90deg, var\(--cs-b\) 50\.00%, color-mix\(in srgb, var\(--cs-b\) 40%, var\(--cs-gr\)\) 50\.00%\)/, 'half of it is over: ' + segs[0]);
  assert.ok(!/gradient/.test(segs[1]));
}
// 6. Plates and hour numbers move only when lanes need room.
{
  const plain = draw([ev('A', 20, 14, 0, 60)], at(20, 13, 0)).match(/class="cs-body" style="([^"]*)"/)[1];
  assert.ok(!/--cs-pu:[1-9]/.test(plain) && !/--cs-td:[1-9]/.test(plain), 'one lane: nothing moves: ' + plain);
  const three = draw([ev('A', 20, 14, 0, 60), ev('B', 20, 14, 10, 60), ev('C', 20, 14, 20, 60)], at(20, 13, 0)).match(/class="cs-body" style="([^"]*)"/)[1];
  assert.match(three, /--cs-pu:[1-9][\d.]*cqmin/, 'a lane above: the line drops (the plates add it back)');
  assert.match(three, /--cs-td:[1-9][\d.]*cqmin/, 'a lane below: the hour numbers move down');
  assert.match(S.CSS, /\.cs-tick\{[^}]*var\(--cs-td/);
}
console.log('ok screensaver_dayline_lanes');
