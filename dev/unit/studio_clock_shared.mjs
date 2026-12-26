// The Studio preview clock is the dashboard's clock code, not a copy (one Display zone source, casora-time.js):
//  - the preview draws time and date through window.casoraClockText / casoraClockDate (a stub shows it);
//  - it reads exactly like the casora-clock element of the dashboard, browser zone New York, Home Assistant zone
//    Amsterdam, profile server and local, 12h and 24h, with and without suffix and time sensor;
//  - the Studio waits for casora-time.js before its first draw, like the icon table; a failed load is tried again.
//   node dev/unit/studio_clock_shared.mjs
// @deckt: custom_components/casora/panel/casora-panel.js#_roomMap,_load,casoraTimeReady,studioClockLine,studioTimeText custom_components/casora/scripts/casora-time.js#casoraClockText,casoraClockDate
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadPanel } from './lib/testhaus.mjs';
import { loadCoreClock, loadSaverClock } from './lib/core_clock.mjs';

process.env.TZ = 'America/New_York';
const RealDate = Date;
let instant = '2026-01-15T05:05:00Z';   // 06:05 in Amsterdam, 00:05 in New York
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [instant])); }
  static now() { return new RealDate(instant).getTime(); }
};
assert.equal(new Date().getTimezoneOffset(), 300, 'the browser stands in New York');

const { P, I } = await loadPanel();

// The dashboard side: core's casora-clock element on its own window, over the same casora-time.js.
const dashWin = { casoraLocale: () => 'nl' };
const root = { hass: null };
let ClockElement = null;
class FakeElement { constructor() { this.dataset = {}; this.textContent = ''; this.innerHTML = ''; } }
loadCoreClock(dashWin, { querySelector: () => root }, { withElement: true, env: {
  customElements: { get: () => null, define: (n, d) => { if (n === 'casora-clock') ClockElement = d; } }, HTMLElement: FakeElement, setTimeout: () => 0, clearTimeout: () => {} } });
const dashLine = (hass, use12, suffix) => {
  root.hass = hass;
  const el = new ClockElement();
  el.dataset.h12 = use12 ? '1' : ''; el.dataset.suffix = suffix;
  el._tick();
  return el.textContent;
};

class Element {
  constructor() {
    this.style = { setProperty() {} }; this.dataset = {}; this.children = [];
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
    this.nodes = new Map(); this.textContent = '';
  }
  appendChild(c) { this.children.push(c); return c; }
  insertBefore(c) { return this.appendChild(c); }
  querySelector(sel) { if (!this.nodes.has(sel)) this.nodes.set(sel, new Element()); return this.nodes.get(sel); }
  querySelectorAll() { return []; }
  addEventListener() {} setAttribute() {} toggleAttribute() {} remove() {} closest() { return null; }
}
document.createElement = () => new Element();
document.querySelector = (s) => (s === 'home-assistant' ? { hass: panel._hass } : null);
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
globalThis.dispatchEvent = () => {};
globalThis.CustomEvent = class {};
const room = { path: 'home', name: 'Home', tiles: [], variables: { show_date: true } };
const hassFor = (zone, states = {}) => ({ states, locale: { language: 'nl', time_zone: zone }, config: { time_zone: 'Europe/Amsterdam' } });
const panel = Object.assign(Object.create(P), {
  _state: { compact: { rooms: [room] } }, _room: 0, _miniSize: 'desktop', _hass: hassFor('server'),
  classList: { contains: () => false }, shadowRoot: { querySelector: () => null },
  _closeSceneMenu() {}, _sizeAllowed: (x) => x, _scenesOn: () => false,
  _roomShown: () => 'Home', _miniModel: () => [], _badgeOrder: () => [],
  _wireRowScroll() {}, _paintBadge: () => new Element(), _applyMiniSort() {},
  _smartSortOn: () => false, _gOn: () => {},
});
const draw = () => panel._roomMap().children[0].children[0].querySelector('.mini-time');

// Load the shared helper the way the Studio does before its first draw (see the load tests below).
loadSaverClock(globalThis);
assert.equal(typeof window.casoraClockText, 'function', 'casora-time.js defines the clock text');
window.casoraLocale = () => 'nl';

// 1. Behaviour: the preview formats through the shared helper, not a rule of its own.
const realText = window.casoraClockText, realDate = window.casoraClockDate;
window.casoraClockText = (h, use12) => 'STUB-' + (use12 ? '12' : '24');
window.casoraClockDate = () => 'STUB-DATE';
room.variables.time_suffix = 'x'; room.variables.use_12h = true;
let t = draw();
assert.equal(t.textContent, 'STUB-12 X', 'time: the shared text, then the suffix, uppercased');
assert.equal(t.children[0].textContent, 'STUB-DATE', 'date: the shared date');
window.casoraClockText = realText; window.casoraClockDate = realDate;
delete room.variables.time_suffix;

// 2. The preview reads exactly like the dashboard element, in every zone / format / suffix combination.
const instants = ['2026-01-15T05:05:00Z', '2026-01-15T00:05:00Z', '2026-01-15T11:00:00Z', '2026-01-15T23:30:00Z', '2026-07-01T22:30:00Z'];
let n = 0;
for (const at of instants) {
  instant = at;
  for (const zone of ['server', 'local']) {
    for (const use12 of [false, true]) {
      for (const suffix of ['', 'home']) {
        panel._hass = hassFor(zone);
        Object.assign(room.variables, { use_12h: use12, time_suffix: suffix });
        const got = draw();
        const hass = panel._hass;
        assert.equal(got.textContent, dashLine(hass, use12, suffix), `time ${at} ${zone} 12h=${use12} suffix="${suffix}"`);
        assert.equal(got.children[0].textContent, dashWin.casoraClockDate(hass, new Date()), `date ${at} ${zone}`);
        n++;
      }
    }
  }
}
// Anchors: the two zones really differ.
instant = '2026-01-15T05:05:00Z';
panel._hass = hassFor('server'); Object.assign(room.variables, { use_12h: false, time_suffix: '' });
assert.equal(draw().textContent, '06:05', 'server profile: Amsterdam');
panel._hass = hassFor('local');
assert.equal(draw().textContent, '00:05', 'local profile: New York');
// A time sensor shows its own time; unusable sensor.time falls back to the shared clock (same as the dashboard line).
panel._hass = hassFor('server', { 'sensor.time': { state: '17:42' } });
assert.equal(draw().textContent, '17:42', 'time sensor: its own time');
panel._hass = hassFor('server', { 'sensor.time': { state: 'unavailable' } });
assert.equal(draw().textContent, dashLine(panel._hass, false, ''), 'unusable sensor.time: the dashboard clock');

// 3. Studio waits for casora-time.js before the first draw; the load is shared and a failure is retried.
const savedClock = [window.casoraClockText, window.casoraClockDate, window.casoraTimeZone];
const clearTime = () => { delete window.casoraClockText; delete window.casoraClockDate; };
clearTime();
const asked = [];
let mode = 'hang', release = null;
window.casoraImportScript = (path) => {
  if (path !== 'casora-time.js') return Promise.resolve();   // the icon table
  asked.push(path);
  if (mode === 'fail') return Promise.reject(new Error('offline'));
  return new Promise((resolve) => { release = () => { window.casoraClockText = savedClock[0]; window.casoraClockDate = savedClock[1]; resolve(); }; });
};
const ready = I.casoraTimeReady;
assert.equal(typeof ready, 'function', 'casoraTimeReady is exported');
// A failed dashboard load leaves core's stand-in clock text in the page: the Studio still loads the file.
window.casoraClockText = () => '';
mode = 'fail';
await ready();
assert.deepEqual(asked, ['casora-time.js'], 'core\'s stand-in does not count as loaded');
asked.length = 0;
clearTime();
const seen = [];
const loader = Object.assign(Object.create(P), {
  _dashUrl: 'casora', _loadSeq: 0, _state: null, _wireLeaveGuard() {},
  async _gateOnReqs() { seen.push(typeof window.casoraClockText); return true; },
});
// Failed load: not fatal, the Studio goes on with an empty clock.
mode = 'fail';
await loader._load();
assert.deepEqual(asked, ['casora-time.js'], 'the load was tried');
assert.equal(seen.at(-1), 'undefined', 'a failed load does not stop the Studio; the clock stays empty');
Object.assign(room.variables, { use_12h: false, time_suffix: 'home' });
panel._hass = hassFor('server', {});
assert.equal(draw().textContent, '', 'no helper: an empty time, no error');
// The next load tries again; _load does not draw before the helper arrived.
mode = 'hang';
seen.length = 0;
const done = loader._load();
await new Promise((r) => setImmediate(r));
assert.equal(asked.length, 2, 'the next load tries again');
assert.deepEqual(seen, [], '_load has not gone on while casora-time.js is on its way');
const other = ready();   // a second caller (the screensaver preview) shares that load
assert.equal(asked.length, 2, 'one import for both callers');
release();
await done; await other;
assert.deepEqual(seen, ['function'], '_load went on once the shared clock was there');
// Nothing is imported once it is there.
await ready();
assert.equal(asked.length, 2, 'no import when the helper is present');

console.log(`studio_clock_shared: ok (${n} preview/dashboard combinations)`);
