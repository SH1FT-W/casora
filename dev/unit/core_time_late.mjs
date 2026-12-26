// casora-core.js loads casora-time.js itself (it is not a Lovelace resource) and defines nothing until it is there.
// Here the file arrives late: until then the header clock does not exist yet (so nothing can draw it and throw),
// and once the file is in, the clock draws with the Display zone. When the file fails to load, core defines three
// device-zone helpers and the callers (saver, "Seit", popup timeline, lock view) still run.   node dev/unit/core_time_late.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#casora-time,casoraClockText,casoraClockDate,_sinceText custom_components/casora/scripts/casora-time.js#casoraTimeZone,casoraDayStart custom_components/casora/scripts/local/01-basis.js#hhmm
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { coreCut, CORE_URL, timeSource, loadCoreSince, CLOCK_FROM } from './lib/core_clock.mjs';
import { loadDayWord } from './lib/day_word.mjs';
import { loadSaver } from './lib/saver_box.mjs';

process.env.TZ = 'America/New_York';

const loadBlock = coreCut('// casora-time:begin', '// casora-time:end');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

const hass = { locale: { time_zone: 'server' }, config: { time_zone: 'Asia/Tokyo' } };
const window = {};
const document = { querySelector: (s) => (s === 'home-assistant' ? { hass } : null) };
const loc = { href: 'https://ha.example/lovelace/0' };
let arrive = null, asked = null;
window._casoraTimeImport = (url) => { asked = url; return new Promise((r) => { arrive = r; }); };
const run = new AsyncFunction('window', 'document', 'location', loadBlock);
let done = false;
const started = run(window, document, loc).then(() => { done = true; });

await new Promise((r) => setTimeout(r, 20));
assert.equal(done, false, 'core waits while casora-time.js is on its way');
assert.equal(window.casoraClockText, undefined, 'the clock is not defined yet, so nothing can draw it');
assert.equal(asked, new URL('./casora-time.js' + new URL(CORE_URL).search, CORE_URL).href, "the file is fetched next to core, with core's own ?v=");
assert.equal(asked, 'https://ha.example/casora_scripts/casora-time.js?v=22');

// The file arrives: its code runs, then core goes on.
new Function('window', 'document', timeSource)(window, document);
arrive({});
await started;
assert.equal(typeof window.casoraClockText, 'function', 'the clock is defined after the file arrived');
const at = new Date(Date.UTC(2026, 10, 11, 13, 5));   // 22:05 in Tokyo
assert.equal(window.casoraClockText(hass, false, at), '22:05', 'and uses the Display zone');
// Left out (undefined) the hass is the root hass, so the Display zone applies (it was the device zone before the
// helper); null means no hass, the device zone.
assert.equal(window.casoraClockText(undefined, false, at), '22:05', 'no hass argument: the root hass decides');
assert.equal(window.casoraClockText(null, false, at), '08:05', 'null: the device zone');

// A failed load does not stop core: it logs once, defines its own device-zone helpers, and everything that calls
// them still runs (the clock, the tile's "Seit", the screensaver, the popup timeline's hhmm).
const w2 = { casoraLocale: () => 'de-DE', matchMedia: () => ({ matches: false }) };
let logged = 0;
const err = console.error; console.error = () => { logged++; };
w2._casoraTimeImport = () => Promise.reject(new Error('404'));
await new AsyncFunction('window', 'document', 'location', loadBlock)(w2, document, loc);
console.error = err;
assert.equal(logged, 1, 'a failed load is logged once and core carries on');
assert.equal(w2.casoraTimeZone(hass), undefined, 'degraded: the device zone, even with profile "server"');
assert.equal(w2.casoraDayKey(Date.UTC(2026, 0, 15, 23, 30)), '2026-01-15', 'degraded day key: the device day (New York)');
const w3 = { casoraTimeZone: () => 'Asia/Tokyo', casoraDayKey: () => 'mine' };
w3._casoraTimeImport = () => Promise.reject(new Error('404'));
console.error = () => {};
await new AsyncFunction('window', 'document', 'location', loadBlock)(w3, document, loc);
console.error = err;
assert.equal(w3.casoraTimeZone(), 'Asia/Tokyo', 'a helper that is already there is kept');
assert.equal(w3.casoraDayKey(0), 'mine', 'both of them');
new Function('window', coreCut('  function ago(', '  var ALARM_WORD = '))(w2);
assert.equal(w2.casoraAgo(Date.now() - 90 * 60000), 'vor 90 Min.', 'degraded relative time: whole minutes, no throw');

// The clock text has a short stand-in (24 hours, device zone); the clock date has none, so the header clock (the HTML for
// the tile, the casora-clock element) stays empty without throwing and without a tick.
assert.equal(w2.casoraClockText(hass, false, at), '08:05', 'the stand-in: 24 hours in the device zone');
assert.equal(w2.casoraClockDate, undefined, 'no stand-in for the clock date');
{
  const ticks = [];
  let Element = null;
  class Base { constructor() { this.dataset = {}; this.textContent = 'x'; this.innerHTML = 'x'; } }
  const names = ['customElements', 'HTMLElement', 'setTimeout', 'clearTimeout', 'Intl'];
  new Function('window', 'document', ...names, coreCut(CLOCK_FROM, "    /* alt: the tile's own short form"))(w2, document,
    { get: () => null, define: (n, c) => { Element = c; } }, Base, (f) => { ticks.push(f); return 1; }, () => {}, Intl);
  for (const withDate of [false, true]) {
    const h = w2.casoraClockHtml(false, 'AM', withDate);
    assert.ok(h.startsWith('<casora-clock') && h.endsWith('</casora-clock>'), 'the element is still there');
    assert.doesNotMatch(h.replace(/<[^>]*>/g, ''), /\S/, 'withDate=' + withDate + ': nothing printed in it');
  }
  const el = new Element();
  el.dataset = { suffix: '', date: '1' };
  el.connectedCallback();
  assert.equal(el.textContent, 'x', 'the element draws nothing');
  assert.equal(el.innerHTML, 'x', 'with a date either');
  assert.equal(ticks.length, 0, 'and does not tick');
}
const NOW = Date.UTC(2026, 10, 11, 13, 5);
// The energy page still draws after a failed load: today's hours in the device zone, named under the bars.
{
  const src = (f) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + f, import.meta.url), 'utf8');
  const node = (tag) => ({ tag, kids: [], style: {}, appendChild(k) { this.kids.push(k); }, setAttribute() {} });
  const doc = { querySelector: () => null, createElement: node, createElementNS: (ns, tag) => node(tag) };
  let Chart = null;
  new Function('window', 'customElements', 'HTMLElement', 'document', src('casora-chart.js'))(w2, { get: () => null, define: (n, c) => { Chart = c; } }, class {}, doc);
  new Function('window', 'document', src('local/48-energie-verlauf.js'))(w2, doc);
  const plan = w2._casoraEnergyHistory.plan('day', NOW, 1, hass);
  assert.equal(plan.starts[0], Date.UTC(2026, 10, 11, 5), 'the day starts at New York midnight');
  const svg = node('svg');
  const me = Object.assign(Object.create(Chart.prototype), { _c: { legend: false, stack: { per: plan.per, starts: plan.starts, cur: plan.cur, series: [{ vals: plan.starts.map(() => 1) }] } },
    _head: () => ({}), _svg: () => svg, _grid: () => [], _bind() {}, _h12: () => false });
  me._stack(node('div'), 1100);
  const names = svg.kids.filter((k) => k.tag === 'text').map((k) => k.textContent);
  assert.deepEqual([names.length, names[0], names[23]], [24, '00:00', '23:00'], 'every hour has its bar name');
}
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const since = loadCoreSince(w2, document, { time: false });
globalThis.Date = FakeDate;
try { assert.equal(since({ last_changed: '2026-11-11T11:00:00Z' }), 'Seit 06:00', '"Seit" in the device zone'); } finally { globalThis.Date = RealDate; }

loadDayWord(w2);
const S = loadSaver(w2);
const html = S.html('himmel', S.context({ hass, now: new Date(NOW), vars: {}, sun: null, rooms: [], cals: [], events: [], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null }));
assert.match(html, /class="cs-time">08:05</, 'the screensaver draws in the device zone');  // 13:05 UTC is 08:05 in New York
// The day math has a fallback too: the week view (device-zone columns, "Heute" first) and the calendar request still draw.
assert.equal(w2.casoraDayStart(NOW, hass, 0), Date.UTC(2026, 10, 11, 5), 'degraded day start: New York midnight');
assert.equal(w2.casoraDayStart(Date.UTC(2026, 2, 7, 12), hass, 1), Date.UTC(2026, 2, 8, 5), 'degraded day start, a day on');
assert.equal(w2.casoraDayStart(Date.UTC(2026, 2, 7, 12), hass, 2), Date.UTC(2026, 2, 9, 4), 'whole days across the clock change (23 hours)');
assert.equal(w2.casoraDayStart('2026-03-08', hass), Date.UTC(2026, 2, 8, 5), 'degraded day start: a date key is that date at New York midnight');
assert.equal(w2.casoraDayStart('2026-03-09', hass), Date.UTC(2026, 2, 9, 4), 'degraded date key after the clock change');
assert.deepEqual(w2.casoraWall(NOW, hass), { year: 2026, month: 11, day: 11, hour: 8, minute: 5, second: 0 }, 'degraded wall clock: the device zone');
assert.equal(typeof w2.casoraShortDate, 'function', 'degraded: casoraShortDate exists, the "since" texts call it unguarded');
assert.match(w2.casoraShortDate(NOW, hass), /^11\. Nov/, 'degraded short date: day and month name in the device zone, the dashboard language');
const week = S.html('woche', S.context({ hass, now: new Date(NOW), vars: {}, sun: null, rooms: [], cals: [], events: [{ title: 'Ev', start: NOW + 3600e3, end: NOW + 7200e3, allDay: false }], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null }));
assert.deepEqual([...week.matchAll(/class="cs-n">(\d+)</g)].map((m) => Number(m[1])), [11, 12, 13, 14, 15, 16, 17], 'the week view draws seven device days after a failed load');
assert.match(week, /<b data-no-i18n>Ev<\/b><span>09:05</, 'with the event in today\'s column');

const b1 = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/01-basis.js', import.meta.url), 'utf8');
const hs = b1.indexOf('  function hhmm(iso, hass) {'), he = b1.indexOf('\n  }\n', hs);
assert.ok(hs > 0 && he > hs, 'hhmm in 01-basis.js');
const hhmm = new Function('window', 'return ' + b1.slice(hs, he + 4).trim())(w2);
assert.equal(hhmm('2026-11-11T13:05:00Z', { ...hass, locale: { ...hass.locale, time_format: '24' } }), '08:05', 'the popup timeline time, from the stand-in');
// The same for core's own timeline time (hmOf).
const hmOf = new Function('window', 'hassOf', 'return ' + coreCut('  function hmOf(ms) {', '  function dayStartOf(ms)').trim())(w2, () => hass);
assert.equal(hmOf(Date.UTC(2026, 10, 11, 13, 5)), '08:05', 'core timeline time, from the stand-in');
// The lock view and the clock helpers of the modules call the clock text directly: a time, no throw.
new Function('window', 'document', fs.readFileSync(new URL('../../custom_components/casora/scripts/local/13-schloss.js', import.meta.url), 'utf8'))(w2, document);
globalThis.Date = FakeDate;
try { assert.equal(w2._casoraLockView.when(NOW), '08:05', 'lock view time after a failed load'); } finally { globalThis.Date = RealDate; }
assert.equal(w2.casoraClockAt(NOW, hass), '08:05');
assert.equal(w2.casoraWallText(20, 15), '20:15');

// Core's fallback was there first (the dashboard's load failed), then the Studio loads the real file in the same page:
// the real helpers must win, or the Studio clock stays empty. casoraShortDate is not the sign of "real file loaded",
// core's fallback defines it too.
{
  const w5 = { casoraLocale: () => 'en-US' };
  w5._casoraTimeImport = () => Promise.reject(new Error('404'));
  console.error = () => {};
  await new AsyncFunction('window', 'document', 'location', loadBlock)(w5, document, loc);
  console.error = err;
  const fallbackShort = w5.casoraShortDate, fallbackCount = w5.casoraAgoCount;
  new Function('window', 'document', timeSource)(w5, document);
  assert.equal(typeof w5.casoraClockText, 'function', 'after the fallback, the real file still defines the clock text');
  assert.equal(w5.casoraClockText(hass, false, at), '22:05', 'the clock draws in the Display zone');
  assert.notEqual(w5.casoraShortDate, fallbackShort, "and the real short date replaces core's fallback");
  assert.notEqual(w5.casoraAgoCount, fallbackCount, "and the real count replaces core's fallback");
}

// An older casora-time.js (casoraTimeZone only) was loaded before: loading this one still defines the clock text and date,
// so a Studio load that waits for casoraClockText ends.
const w4 = { casoraTimeZone: () => 'Asia/Tokyo' };
new Function('window', 'document', timeSource)(w4, document);
assert.equal(typeof w4.casoraClockText, 'function', 'the clock text is defined although casoraTimeZone was already there');
assert.equal(typeof w4.casoraClockDate, 'function', 'and the clock date');
// A clock time of a day (dishwasher start, chart hours, calendar states): the device's clock too, across the clock change.
assert.equal(w2.casoraDayTime(NOW, 90, hass), Date.UTC(2026, 10, 11, 6, 30), 'degraded day time: 01:30 in New York');
assert.equal(w2.casoraDayTime('2026-03-08', 1440 + 60, hass), Date.UTC(2026, 2, 9, 5), 'degraded day time: past midnight of the 23-hour day');
assert.equal(w2.casoraHomeDayTime(NOW, 90, hass), w2.casoraDayTime(NOW, 90, hass), 'and the Home zone one');
console.log('core_time_late: ok');
