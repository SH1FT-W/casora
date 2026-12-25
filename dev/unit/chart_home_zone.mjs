// Charts and time zones (casora-chart.js, 27-chart.js): bars and the heatmap are Home Assistant's hours, days and months
// (Home zone), a line's axis and reading follow the Display zone. The browser in New York, Tokyo and Amsterdam draws the
// same (Home zone Amsterdam); profile "local" moves the line only. Both clock changes (23 and 25 hours) and the year.
//   node dev/unit/chart_home_zone.mjs
// @deckt: custom_components/casora/scripts/casora-chart.js#C.days,C.starts,C.heatStarts,C.heat,C.xTicks,C.zoneWhen,_early,_line,_bars,_heat custom_components/casora/scripts/local/27-chart.js#M.at,M.summarize,M.stats
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { runPerZone } from './lib/zone_runner.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

if (await runPerZone(import.meta.url, ['America/New_York', 'Asia/Tokyo', 'Europe/Amsterdam'], 'chart_home_zone', { parallel: true })) process.exit(0);

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + p, import.meta.url), 'utf8');
const H = 36e5, ms = (iso) => Date.parse(iso);
let NOW = 0;
Date.now = () => NOW;
const SERVER = { locale: { time_zone: 'server' }, config: { time_zone: 'Europe/Amsterdam' }, states: {}, entities: {} };
const LOCAL = { ...SERVER, locale: { time_zone: 'local' } };
let HASS = SERVER;
const node = (tag) => ({ tag, attrs: {}, kids: [], style: {}, appendChild(k) { this.kids.push(k); }, insertBefore() {}, querySelectorAll: () => [],
  setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, remove() {} });
globalThis.window = globalThis;
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass: HASS } : null), addEventListener() {}, createElement: node, createElementNS: (ns, tag) => node(tag) };
window.casoraLocale = () => 'de';
window.casoraEsc = String;
let Chart = null;
new Function('window', 'customElements', 'HTMLElement', 'document', read('casora-chart.js'))(window, { get: () => null, define: (n, c) => { Chart = c; } }, class {}, document);
const C = window.casoraChart;

// The chart is a resource of its own: here before casora-time.js it draws nothing and looks again.
{
  const real = globalThis.setTimeout, waits = [];
  globalThis.setTimeout = (f) => { waits.push(f); return 1; };
  const loads = [], me = Object.assign(Object.create(Chart.prototype), { _c: { series: [] }, _load: (f) => loads.push(f) });
  Chart.prototype._draw.call(me); Chart.prototype._draw.call(me);
  globalThis.setTimeout = real;
  assert.equal(waits.length, 1, 'one look again, not one per call');
  waits[0]();
  assert.deepEqual(loads, [true], 'then it loads');
}
loadSaverClock(window, { document });
new Function(read('local/27-chart.js'))();
const M = window._casoraChartCard;
const iso = (list) => list.map((t) => new Date(t).toISOString().slice(0, 16));

// Bucket edges.
{
  const now = ms('2026-10-26T00:30:00+01:00');   // Monday at the house, Sunday in New York
  assert.deepEqual(iso(C.starts(now, 'day', 3, SERVER)), ['2026-10-23T22:00', '2026-10-24T22:00', '2026-10-25T23:00'], 'days: 24.10., 25.10. (25 hours), 26.10.');
  assert.deepEqual(iso(C.starts(ms('2026-03-30T00:30:00+02:00'), 'day', 3, SERVER)), ['2026-03-27T23:00', '2026-03-28T23:00', '2026-03-29T22:00'], '29.03. has 23 hours');
  assert.deepEqual(iso(C.starts(ms('2027-01-01T00:30:00+01:00'), 'month', 3, SERVER)), ['2026-10-31T23:00', '2026-11-30T23:00', '2026-12-31T23:00'], 'months across the turn of the year');
  assert.deepEqual(iso(C.starts(now, 'hour', 2, SERVER)), ['2026-10-25T22:00', '2026-10-25T23:00']);
  assert.deepEqual(C.starts(now, 'day', 3, LOCAL), C.starts(now, 'day', 3, SERVER), 'the profile does not move statistics');
}

// 24 hour bars: one real hour each, also across both clock changes (before: an empty spring bar, one autumn bar held two
// hours). The last bar is the running hour; in a half-hour zone it starts on that zone's whole hour.
{
  const KOLKATA = { ...SERVER, config: { time_zone: 'Asia/Kolkata' } };
  const cases = [
    // name, now, hass, first bar, last bar (UTC)
    ['spring day', '2026-03-29T12:10:00+02:00', SERVER, '2026-03-28T11:00', '2026-03-29T10:00'],
    ['just after the spring change', '2026-03-29T03:10:00+02:00', SERVER, '2026-03-28T02:00', '2026-03-29T01:00'],
    ['autumn day', '2026-10-25T12:10:00+01:00', SERVER, '2026-10-24T12:00', '2026-10-25T11:00'],
    ['first 02:00 in autumn', '2026-10-25T02:10:00+02:00', SERVER, '2026-10-24T01:00', '2026-10-25T00:00'],
    ['second 02:00 in autumn', '2026-10-25T02:10:00+01:00', SERVER, '2026-10-24T02:00', '2026-10-25T01:00'],
    ['normal day', '2026-12-08T00:30:45.500+01:00', SERVER, '2026-12-07T00:00', '2026-12-07T23:00'],
    ['half-hour zone', '2026-12-08T10:10:00+05:30', KOLKATA, '2026-12-07T05:30', '2026-12-08T04:30'],
  ];
  const got = cases.map(([name, now, hass]) => {
    const s = C.starts(ms(now), 'hour', 24, hass);
    return [name, s.length, ...iso([s[0], s[23]]), [...new Set(s.slice(1).map((t, i) => (t - s[i]) / H))].join()];
  });
  assert.deepEqual(got, cases.map(([name, , , first, last]) => [name, 24, first, last, '1']), '[case, bars, first, last, hours per bar]');
}

// Heatmap: the hour's column at the house; the doubled 02:00 shares a cell, the skipped one has none.
{
  const pts = (from, to) => { const out = []; for (let t = ms(from); t < ms(to); t += H) out.push([t, new Date(t + 2 * H).getUTCHours()]); return out; };
  const g = C.heat(pts('2026-10-25T00:00:00+02:00', '2026-10-26T00:00:00+01:00'), ms('2026-10-26T00:30:00+01:00'), 'hour', 2, 'mean', false, SERVER);
  assert.equal(g.count, 24, '25 buckets, two of them at 02:00');
  assert.equal(new Date(g.rows[0].cells[3].t).toISOString(), '2026-10-25T02:00:00.000Z', '03:00 after the change');
  assert.equal(g.rows[1].cells[1], null, 'the hours of today that are still to come');
  const s = C.heat(pts('2026-03-29T00:00:00+01:00', '2026-03-30T00:00:00+02:00'), ms('2026-03-30T00:30:00+02:00'), 'hour', 2, 'mean', false, SERVER);
  assert.equal(s.rows[0].cells[2], null, '02:00 does not exist on 29.03.');
  assert.equal(s.rows[0].cells.filter(Boolean).length, 23);
  const y = C.heat([[ms('2026-12-01T00:00:00+01:00'), 5]], ms('2026-12-22T12:00:00+01:00'), 'day', 12, 'sum', false, SERVER);
  assert.equal(y.rows[11].cells[0].v, 5, 'the year: the first of the month in its own row');
  assert.equal(y.rows[10].cells[30], null, 'November has 30 days');
}

// What a drawn chart says: names under it and the reading while pointing.
const draw = (kind, cfg, hass, data) => {
  const svg = node('svg'), said = [];
  let show = null;
  const me = Object.assign(Object.create(Chart.prototype), { _c: { kind, legend: false, series: [{ entity: 'sensor.a', name: 'A' }], ...cfg }, _h: hass, _sel: 0, _data: data,
    _points: () => data.pts, _unit: () => 'x', _dec: () => 1, _h12: () => false, _head: () => ({}), _svg: () => svg, _grid: () => [], _release() {},
    _say: (ro, v, u, w) => said.push(w), _bind: (s, n, f) => { show = f; } });
  me['_' + ({ bar: 'bars', heat: 'heat', line: 'line' }[kind])](node('div'), 1100);
  return { names: svg.kids.filter((k) => k.tag === 'text').map((k) => k.textContent), read: (i) => { show(i); return said.pop(); } };
};
{
  NOW = ms('2026-12-08T00:30:00+01:00');
  const days = C.starts(NOW, 'day', 7, SERVER).map((t, i) => [t, i + 1]);
  for (const hass of [SERVER, LOCAL]) {
    HASS = hass;
    const b = draw('bar', { span: '7d', period: 'day' }, hass, { src: 'change', pts: days });
    assert.deepEqual(b.names.filter((x) => x !== 'Ø'), ['Mi', 'Do', 'Fr', 'Sa', 'So', 'Mo', 'Heute'], 'bar names');
    assert.equal(b.read(5), 'Montag, 7. Dezember');
    assert.equal(b.read(6), 'Heute bis 00:00 Uhr');
    const h = draw('heat', { span: '7d' }, hass, { src: 'change', pts: [[ms('2026-12-07T23:00:00+01:00'), 2], [ms('2026-12-02T00:00:00+01:00'), 1]] });
    assert.deepEqual(h.names.slice(0, 1), ['Mi'], 'first row');
    assert.equal(h.read(0), 'Mi 2.12., 00:00 Uhr');
    assert.equal(h.read(6 * 24 - 1), 'Gestern, 23:00 Uhr');
  }
}
// A line: the Display zone. Profile "server": the house's clock in every browser.
{
  NOW = ms('2026-12-08T06:30:00+01:00');
  HASS = SERVER;
  const pts = [[ms('2026-12-07T18:00:00+01:00'), 1], [ms('2026-12-08T00:10:00+01:00'), 2], [NOW, 3]];
  const l = draw('line', { span: '24h', y: {} }, SERVER, { src: 'history', raw: true, pts });
  assert.deepEqual(l.names, ['12:00', '18:00', 'Di'], 'full hours of the house and its day');
  assert.equal(l.read(0), 'Mo, 17:59 Uhr', 'the middle of the first bucket');
  HASS = LOCAL;
  const first = new Date(pts[0][0] - 1000);
  assert.match(draw('line', { span: '24h', y: {} }, LOCAL, { src: 'history', raw: true, pts }).read(0), new RegExp(String(first.getHours()).padStart(2, '0') + ':59 Uhr$'), 'profile "local": the browser\'s clock');
}
{
  const t = (a, b, w) => C.xTicks(ms(a), ms(b), w, SERVER);
  const hour = (x) => window.casoraWall(x.t, SERVER).hour;
  assert.deepEqual(t('2026-10-24T22:10:00+02:00', '2026-10-25T22:10:00+01:00', 500).map(hour), [0, 6, 12, 18], 'even hours across the 25-hour day');
  assert.ok(t('2026-03-28T22:10:00+01:00', '2026-03-29T08:00:00+02:00', 1100).every((x) => new Date(x.t).getUTCMinutes() === 0));
  assert.deepEqual(iso(t('2026-01-15T12:00:00+01:00', '2026-12-22T12:00:00+01:00', 1100).slice(0, 2).map((x) => x.t)), ['2026-01-31T23:00', '2026-02-28T23:00'], 'month starts');
}

// The chart popup's own sums and words (27-chart.js).
{
  HASS = SERVER;
  const now = ms('2026-12-08T00:30:00+01:00'), at = ms('2026-12-07T23:00:00+01:00');
  assert.equal(M.at(at, '24h', now, 'bar'), 'Gestern 23:00');
  assert.equal(M.at(at, '24h', now, 'line'), 'Gestern 23:00');
  assert.equal(M.at(ms('2026-12-07T00:00:00+01:00'), '7d', now), 'Gestern');
  assert.equal(M.at(ms('2026-12-05T00:00:00+01:00'), '7d', now), 'Sa');
  assert.equal(M.at(ms('2026-11-05T00:00:00+01:00'), '30d', now), '5.11');
  assert.equal(M.at(ms('2026-11-01T00:00:00+01:00'), '1y', now), 'November 2026');
  assert.equal(M.at(ms('2026-12-01T00:00:00+01:00'), '1y', now), 'Dieser Monat');
  const rows = [{ start: ms('2026-12-07T00:00:00+01:00'), change: 5 }, { start: ms('2026-12-08T00:00:00+01:00'), change: 2 }];
  const s = M.summarize(rows, 'total', '7d', now);
  assert.deepEqual([s.today, s.perDay], [2, 5], 'today is the house\'s day');
  let sent = null;
  NOW = ms('2026-10-27T12:00:00+01:00');
  HASS = { ...SERVER, states: { 'sensor.e': { entity_id: 'sensor.e', state: '1', attributes: { state_class: 'total_increasing', device_class: 'energy', unit_of_measurement: 'kWh' } } }, callWS: (m) => { sent = m; return Promise.resolve({}); } };
  HASS.connection = { sendMessagePromise: HASS.callWS };
  M.stats(HASS, 'sensor.e', '7d', null);
  assert.equal(sent && sent.start_time, '2026-10-20T22:00:00.000Z', 'a counter: the first of its seven bars, at the house\'s midnight across the clock change');
}
console.log('ok chart_home_zone ' + process.env.TZ);
