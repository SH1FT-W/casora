// Energy periods are cut in the Home zone: the same statistics give the same bars, names and sums with the browser in
// New York, Tokyo and Amsterdam (Home zone Amsterdam), with both profiles, on both clock changes (23 and 25 hours) and
// at the turn of the year. Energy page, smart meter, usage today / this month, the washing machine's „Dieser Monat“.
//   node dev/unit/energy_home_zone.mjs
// @deckt: custom_components/casora/scripts/casora-time.js#casoraHomeDayStart custom_components/casora/scripts/local/48-energie-verlauf.js#plan,sec,periodText,UP.span,UP.sums custom_components/casora/scripts/local/50-smart-meter.js#SM.sec custom_components/casora/scripts/casora-chart.js#_stack custom_components/casora/scripts/local/02-devices.js#_casoraLaundry
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { runPerZone } from './lib/zone_runner.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

if (await runPerZone(import.meta.url, ['America/New_York', 'Asia/Tokyo', 'Europe/Amsterdam'], 'energy_home_zone', { parallel: true })) process.exit(0);

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + p, import.meta.url), 'utf8');
const H = 36e5;
let NOW = 0, HASS = null;
Date.now = () => NOW;
globalThis.window = globalThis;
const node = (tag) => ({ tag, attrs: {}, kids: [], style: {}, appendChild(k) { this.kids.push(k); }, setAttribute(k, v) { this.attrs[k] = v; },
  getAttribute(k) { return this.attrs[k]; }, remove() {} });
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass: HASS } : null), addEventListener() {},
  head: { appendChild() {} }, createElement: node, createElementNS: (ns, tag) => node(tag) };
globalThis.addEventListener = () => {};
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null, define() {} };
window.innerWidth = 1200;
window.casoraLocale = () => 'de';
loadSaverClock(window, { document });
let Chart = null;
new Function('window', 'customElements', 'HTMLElement', 'document', read('casora-chart.js'))(
  window, { get: () => null, define: (n, c) => { Chart = c; } }, class {}, document);
for (const f of ['48-energie-verlauf.js', '50-smart-meter.js']) new Function(read('local/' + f))();
const block = (file, start) => {
  const src = read(file), a = src.indexOf(start), b = src.indexOf('\n})();', a);
  assert.ok(a > 0 && b > a, 'block found: ' + start);
  new Function(src.slice(a, b + 6))();
};
block('local/00-finder.js', '(function () {\n  if (window.casoraLaundryFind) return;');
block('local/02-devices.js', '(function () {\n  if (window._casoraLaundry) return;');
const EV = window._casoraEnergyHistory, SM = window._casoraSmartMeter, UP = window.casoraUsagePeriod, L = window._casoraLaundry;

const got = {};
window._casoraUI = { group: (rows, head) => { got.group = { rows, head }; return ''; }, stage: (kind, o) => { got.stage = o; return ''; },
  segments: () => '', esc: (t) => String(t), soft: () => true };
window._hpPlantCfg = {};
const tick = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };

// Amsterdam wall time → instant, with 2026's clock changes written out.
const ams = (y, m, d, h = 0) => {
  const w = Date.UTC(y, m - 1, d, h);
  return w - (w >= Date.UTC(2026, 2, 29, 2) && w < Date.UTC(2026, 9, 25, 3) ? 2 : 1) * H;
};
// Recorder statistics cut as Home Assistant in Amsterdam cuts them: each day's change is its day of the month, each
// hour's change its place in the day (1, 2, …).
function statistics(y, m, d) {
  const days = [], hours = [];
  for (let back = 45; back >= 0; back--) {
    const x = new Date(Date.UTC(y, m - 1, d - back));
    days.push({ start: ams(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()), change: x.getUTCDate() });
  }
  for (let t = ams(y, m, d), i = 1; t <= NOW; t += H, i++) hours.push({ start: t, change: i });
  return { day: days, hour: hours };
}
const answer = (msg, rowsOf) => {
  const out = {};
  for (const id of msg.statistic_ids) out[id] = rowsOf(id, msg.period).filter((r) => r.start >= Date.parse(msg.start_time) && r.start < Date.parse(msg.end_time));
  return Promise.resolve(out);
};

// Draws a stack and reads it back: the names under the bars, and what a tap on each bar says.
function draw(stack) {
  const svg = node('svg'), said = [];
  let show = null;
  const me = Object.assign(Object.create(Chart.prototype), { _c: { stack, legend: false, height: 160 }, _h: HASS, _head: () => ({}), _svg: () => svg, _grid: () => [],
    _bind: (s, n, f) => { show = f; }, _say: (ro, v, u, when) => said.push(when), _h12: () => false, _release() {}, _empty() {} });
  me._stack(node('div'), 1100);
  stack.starts.forEach((t, i) => show(i));
  return { names: svg.kids.filter((k) => k.tag === 'text' && k.textContent !== 'Ø').map((k) => k.textContent), taps: said };
}
// The clock of „Stand …“ and „Heute bis …“ is a shown time, not a period: cut off.
const period = (s) => s.replace(/\u00a0/g, ' ').replace(/(Stand|Heute bis) \d\d:\d\d( Uhr)?/, '$1');

// The page's stage (after its request) for one range: name, total and every bar.
async function stageOf(mod, sec, chart, range) {
  mod.setRange(range);
  got.stage = null; window._hpPlantCfg = {};
  sec(); await tick(); sec();
  const stack = window._hpPlantCfg[chart].stack;
  return { total: got.stage.value, trend: period(got.stage.trend), bars: stack.series[0].vals, ...draw(stack) };
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const two = (n) => String(n).padStart(2, '0') + ':00';

// hours: the clock of each hour of today; nowHour: hours so far; week: its seven [day of month, month, weekday].
const CASES = [
  { name: '23 hour day', today: [2026, 3, 29, 12], hours: [0, 1, ...seq(3, 23)], nowHour: 12,
    week: seq(23, 29).map((d, i) => [d, 'März', (i + 1) % 7]), today_i: 6, monthDays: 31, month: 'März', monthName: 'März 2026',
    avg: { day: '6,0', week: '25,5', month: '14,5' }, sum: { day: '78,0', week: '182', month: '435' } },
  { name: '25 hour day', today: [2026, 10, 25, 12], hours: [0, 1, 2, 2, ...seq(3, 23)], nowHour: 14,
    week: seq(19, 25).map((d, i) => [d, 'Oktober', (i + 1) % 7]), today_i: 6, monthDays: 31, month: 'Oktober', monthName: 'Oktober 2026',
    avg: { day: '7,0', week: '21,5', month: '12,5' }, sum: { day: '105', week: '154', month: '325' } },
  { name: 'turn of the year', today: [2027, 1, 1, 0.5], hours: seq(0, 23), nowHour: 1,
    week: [[28, 'Dezember', 1], [29, 'Dezember', 2], [30, 'Dezember', 3], [31, 'Dezember', 4], [1, 'Januar', 5], [2, 'Januar', 6], [3, 'Januar', 0]],
    today_i: 4, monthDays: 31, month: 'Januar', monthName: 'Januar 2027',
    avg: { day: null, week: '29,5', month: null }, sum: { day: '1,0', week: '119', month: '1,0' } },
];

let run = 0;
for (const C of CASES) for (const profile of ['local', 'server']) {
  const msg = `${process.env.TZ}, ${C.name}, profile ${profile}`;
  const [y, m, d, h] = C.today, id = 'sensor.m' + ++run, grid = 'sensor.grid' + run;
  NOW = ams(y, m, d, Math.floor(h)) + (h % 1) * H;
  const stats = statistics(y, m, d);
  HASS = { config: { time_zone: 'Europe/Amsterdam' }, locale: { time_zone: profile, language: 'de', first_weekday: 'monday' },
    states: { [id]: { state: String(d), attributes: { unit_of_measurement: 'kWh', state_class: 'total_increasing', last_reset: 'x' } } } };
  let daily = stats.day.map((r) => Object.assign({ state: r.change }, r));
  HASS.callWS = (q) => answer(q, (sid, per) => (per === 'hour' ? stats.hour : daily));
  window.casoraEnergyPrefs = () => ({ energy_sources: [{ type: 'grid', stat_energy_from: grid }], device_consumption: [{ stat_consumption: id }] });

  // What each range must show.
  const n = C.monthDays, inMonth = (i) => (i < d ? i + 1 : null);
  const want = {
    day: { total: C.sum.day, trend: ['Heute bis', C.avg.day && `Ø ${C.avg.day} kWh pro Stunde`].filter(Boolean).join(' · '),
      bars: C.hours.map((x, i) => (i < C.nowHour ? i + 1 : null)), names: C.hours.filter((x) => C.hours.length < 25 || x % 3 === 0).map(two),   // 25 bars: every third hour has its name
      taps: C.hours.map((x) => `Heute, ${two(x)} Uhr`) },
    week: { total: C.sum.week, trend: ['Diese Woche · Stand', C.avg.week && `Ø ${C.avg.week} kWh pro Tag`].filter(Boolean).join(' · '),
      bars: C.week.map((w, i) => (i <= C.today_i ? w[0] : null)), names: C.week.map((w, i) => (i === C.today_i ? 'Heute' : WD[w[2]])),
      taps: C.week.map((w, i) => (i === C.today_i ? 'Heute' : `${WDL[w[2]]}, ${w[0]}. ${w[1]}`)) },
    month: { total: C.sum.month, trend: [`${C.monthName} · Stand`, C.avg.month && `Ø ${C.avg.month} kWh pro Tag`].filter(Boolean).join(' · '),
      bars: seq(0, n - 1).map(inMonth), names: seq(1, n).filter((x) => x === 1 || x % 2 === 0).map(String),
      taps: seq(1, n).map((x) => (x === d ? 'Heute' : `${WDL[new Date(Date.UTC(y, m - 1, x)).getUTCDay()]}, ${x}. ${C.month}`)) },
  };

  // Energy page and the energy popup's section „Energie“.
  for (const range of ['day', 'week', 'month']) {
    const page = await stageOf(EV, () => EV.sec('stage', null, HASS.states, HASS, null), 'ev:stack', range);
    assert.deepEqual(page, want[range], `energy page, ${range}: ${msg}`);
    EV.sec('flows', null, HASS.states, HASS, null);
    assert.equal(period(got.group.head), 'Energie · ' + want[range].trend.split(' · Ø')[0], `section „Energie“ name, ${range}: ${msg}`);
    assert.deepEqual(got.group.rows.map((r) => period(r.value)), Array(2).fill(want[range].total + ' kWh'), `section „Energie“ sums, ${range}: ${msg}`);
  }

  // Smart meter: a daily counter; today comes from the sensor itself (its day of the month).
  const meter = { id, vars: { elec_energy_entity: id } };
  for (const range of ['day', 'week', 'month']) {
    const sm = await stageOf(SM, () => SM.sec('stage', meter, HASS.states, HASS, null), 'sm:stack', range);
    const w = { ...want[range], trend: want[range].trend.replace(' · Stand', '') };
    if (range === 'day') { w.total = d + ',0'; w.trend = w.trend.replace(/ · Ø \S+/, ' · Ø ' + C.avg.day); }
    assert.deepEqual(sm, w, `smart meter, ${range}: ${msg}`);
  }

  // Usage today / this month of a running meter.
  const total = 'sensor.total' + run;
  let state = 10000;
  daily = stats.day.map((r) => ({ ...r, state: (state += r.change) }));
  HASS.states[total] = { state: String(state), attributes: { unit_of_measurement: 'kWh', state_class: 'total_increasing' } };
  UP.value(HASS, total, 'day'); await tick();
  assert.deepEqual([UP.value(HASS, total, 'day'), UP.value(HASS, total, 'month')], [d, d * (d + 1) / 2], `usage today / this month: ${msg}`);

  // Washing machine: a cycle half an hour before the month began in Amsterdam, one half an hour (or a quarter) after.
  const first = ams(y, m, 1);
  const c = { st: 'sensor.washer' + run };
  L.data[c.st] = { ready: true, cycles: [first - H / 2, first + H / 4].map((t) => ({ start_time: new Date(t).toISOString(), duration: 3600 })) };
  L.inner('stats3', c, HASS.states);
  assert.equal(got.group.rows.find((r) => r.label === 'Dieser Monat').value, '1 Durchgang', `washing machine, this month: ${msg}`);
}
console.log('energy_home_zone: ok in ' + process.env.TZ);
