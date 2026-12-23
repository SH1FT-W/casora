// @deckt: custom_components/casora/scripts/local/46-screensaver.js#DRAW.linie,DRAW.woche,DRAW.kalender,S.barTones,CSS
// Day line: a Bar has the color of its calendar (the tones on the night ground, darker shades of them on the day
// ground, every one with enough contrast), and a Bar cut by the window's edge ends square there.
//   node dev/unit/screensaver_dayline_colors.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadDayWord } from './lib/day_word.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
loadSaverClock(win);   // the Display zone helpers (casora-time.js), which the dashboard core loads first
loadDayWord(win);
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = win._casoraSaver;

const hass = { locale: { time_format: '24' }, themes: { darkMode: false }, states: {} };
const at = (d, h, m) => +new Date(2026, 10, d, h, m || 0);
const ev = (title, cal, d, h, m, mins) => ({ title, cal, start: at(d, h, m), end: at(d, h, m) + mins * 60000, allDay: false });
const CALS = ['calendar.a', 'calendar.b', 'calendar.c'];
const draw = (events, now, cals = CALS) => S.html('linie', S.context({ hass, now: new Date(now), vars: {}, sun: null, wx: null, rooms: [], cals, events }));
const segs = (html) => [...html.matchAll(/<div class="(cs-seg[^"]*)" style="([^"]*)"/g)].map((x) => ({ cls: x[1], st: x[2] }));

// WCAG relative luminance and contrast ratio.
const lum = (rgb) => { const c = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// 1. The tones: one per calendar, five of each kind, the night ones are upstream's own.
const T = S.barTones;
assert.equal(T.night.length, T.day.length, 'a day shade for every night tone');
assert.equal(new Set([...T.night, ...T.day]).size, T.night.length * 2, 'no two tones alike');

// 2. Contrast, from the code's own values: the grounds are read from the CSS, not copied here.
const rule = (sel) => S.CSS.match(new RegExp(sel.replace(/\./g, '\\.') + '\\{([^}]*)\\}'))[1];
const grounds = (css) => {
  const g = css.match(/linear-gradient\(160deg, (#[0-9A-Fa-f]{6}) 0%, (#[0-9A-Fa-f]{6}) 100%\)/);
  const ln = css.match(/--cs-ln:(#[0-9A-Fa-f]{6})/);
  assert.ok(ln, 'the line has its own color, --cs-ln');
  return { ends: [g[1], g[2]].map(rgbOf), ring: rgbOf(css.match(/--cs-gr:(#[0-9A-Fa-f]{6})/)[1]), line: rgbOf(ln[1]) };
};
const NIGHT = grounds(rule('.cs-sv.cs-linie')), DAY = grounds(rule('.cs-sv.cs-linie.cs-light'));
// A Bar is ringed by the ground color (cs-seg box-shadow), so what it meets is the ground, and the ring. It also lies
// on the line (--cs-ln), so the line is one more partner: every tone must read against it.
const check = (tones, g, name) => tones.forEach((hex, i) => {
  const bar = rgbOf(hex);
  [...g.ends, g.ring, g.line].forEach((bg, k) => assert.ok(contrast(bar, bg) >= 3, name + ' tone ' + i + ' ' + hex + ' against the ' + ['ground start', 'ground end', 'ring', 'line'][k] + ': ' + contrast(bar, bg).toFixed(2)));
});
check(T.night, NIGHT, 'night');
check(T.day, DAY, 'day');

// 2b. The ring is what keeps a Bar apart from the line under it: it is drawn in the ground color (--cs-gr, which both
// grounds define and the contrast check above reads), and it has a width.
{
  const seg = rule('.cs-sv .cs-seg');
  assert.match(seg, /box-shadow:0 0 0 [^;]*[1-9][^;]* var\(--cs-gr\)/, 'a Bar is ringed in the ground color: ' + seg);
  assert.ok(NIGHT.ring && DAY.ring, 'both grounds define --cs-gr');
}
// 3. Each Bar has the color of its calendar; two appointments of one calendar share it.
{
  const html = draw([ev('A1', 'calendar.a', 20, 14, 0, 30), ev('B1', 'calendar.b', 20, 16, 0, 30), ev('A2', 'calendar.a', 20, 18, 0, 30)], at(20, 13, 0));
  const s = segs(html).map((x) => [x.st.match(/--cs-n:(#[0-9A-Fa-f]{6})/)[1], x.st.match(/--cs-d:(#[0-9A-Fa-f]{6})/)[1]]);
  assert.equal(s.length, 3);
  assert.deepEqual(s[0], s[2], 'one calendar, one color');
  assert.notDeepEqual(s[0], s[1], 'two calendars, two colors');
  assert.deepEqual(s[0], [T.night[0], T.day[0]]);
  assert.deepEqual(s[1], [T.night[1], T.day[1]]);
  assert.match(S.CSS, /\.cs-sv \.cs-seg\{[^}]*--cs-b:var\(--cs-n, var\(--ink\)\)[^}]*background:var\(--cs-b\)/, 'by night the night tone, else ink');
  assert.match(S.CSS, /\.cs-sv\.cs-light \.cs-seg\{--cs-b:var\(--cs-d, var\(--ink\)\)\}/, 'by day the darker shade');
}
// 4. Without a known calendar a Bar or Band stays ink; Plates, the Week and the Calendar take the first color.
{
  const s = segs(draw([ev('A', 'calendar.zzz', 20, 14, 0, 30)], at(20, 13, 0)))[0];
  assert.ok(!/--cs-n|--cs-d/.test(s.st), 'ink: ' + s.st);
  const events = [ev('A', 'calendar.zzz', 20, 14, 0, 30), { ...ev('Day', 'calendar.zzz', 20, 0, 0, 24 * 60), allDay: true }];
  assert.match(draw(events, at(20, 13, 0)), /<div class="cs-band[^"]*" style="(?![^"]*--cs-[nd])/, 'an unknown Band is ink too');
  for (const kind of ['linie', 'woche', 'kalender']) {
    const html = S.html(kind, S.context({ hass, now: new Date(at(20, 13, 0)), vars: {}, sun: null, wx: null, rooms: [], cals: CALS, events, bins: [], daily: [] }));
    assert.deepEqual([...new Set(html.match(/--cs-c:#[0-9A-F]{6}/gi))], ['--cs-c:' + T.night[0]], kind + ': the first color');
  }
}
// 5. A Bar cut by the window's edge ends square there; where it really ends it stays round. (Over 24 h it would be a Band.)
{
  const now = at(20, 12, 0);
  const html = draw([ev('Early', 'calendar.a', 20, 0, 0, 12 * 60 + 60), ev('Late', 'calendar.a', 20, 20, 0, 24 * 60), ev('Inside', 'calendar.a', 20, 13, 0, 30), ev('Both', 'calendar.b', 20, 6, 0, 23 * 60)], now);
  const [early, both, inside, late] = segs(html).map((x) => x.cls);
  assert.match(early, /\bcs-cl\b/); assert.ok(!/cs-cr/.test(early), 'ends inside: round on the right: ' + early);
  assert.match(late, /\bcs-cr\b/); assert.ok(!/cs-cl/.test(late), 'starts inside: round on the left: ' + late);
  assert.ok(!/cs-c[lr]/.test(inside), 'inside: both ends round');
  assert.match(both, /cs-cl/); assert.match(both, /cs-cr/);
  assert.match(S.CSS, /\.cs-seg\.cs-cl\{[^}]*border-top-left-radius:0;border-bottom-left-radius:0/);
  assert.match(S.CSS, /\.cs-seg\.cs-cr\{[^}]*border-top-right-radius:0;border-bottom-right-radius:0/);
}
console.log('ok screensaver_dayline_colors');
