// @deckt: custom_components/casora/scripts/local/46-screensaver.js, custom_components/casora/scripts/local/47-media-extra.js
// A timer that rebuilds Intl objects on every tick holds native ICU memory that V8 frees late (the screensaver redraw:
// a browser renderer peaked at 1.2 GB over 50000 ticks, 0.2 GB with one format per language and options).
// All scripts/local/*.js load into one sandbox window with a fake clock. Every timer they start while loading (and
// the ones the drivers below start) runs 20 ticks; after its first tick no Intl object may be built again.
// The screensaver's language change must still switch the text.
//   node dev/unit/timer_no_new_intl.mjs
process.env.TZ = 'Europe/Berlin';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const DIR = new URL('../../custom_components/casora/scripts/local/', import.meta.url);
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.js')).sort();

// Scripts that contain Intl and start timers, but only inside a tile or popup the sandbox does not build.
const NOT_DRIVEN = {
  '12-tanken.js': 'poll starts when the fuel popup opens (popup DOM)',
  '13-schloss.js': 'poll starts in the lock popup view (popup DOM)',
  '23-frigate.js': 'sweep starts when a Frigate tile mounts (tile DOM and a subscription)',
};

let clock = +new Date(2026, 10, 26, 14, 0);
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(clock); }
  static now() { return clock; }
}
let built = 0;
const counted = (C) => new Proxy(C, { construct(t, a, n) { built++; return Reflect.construct(t, a, n); }, apply(t, self, a) { built++; return Reflect.apply(t, self, a); } });
const IntlCounting = Object.create(Intl);
for (const k of ['DateTimeFormat', 'NumberFormat', 'RelativeTimeFormat', 'PluralRules', 'Collator', 'ListFormat']) IntlCounting[k] = counted(Intl[k]);

// A stand-in for anything the scripts touch in the page: every property is another stand-in, every call returns one.
// `over` gives the few properties that must be real.
const any = (over = {}) => new Proxy(function () {}, {
  get: (t, k) => k in over ? over[k] : k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === 'then' ? () => any() : any(),
  apply: () => any(), construct: () => any(), set: () => true });

let locale = 'de-DE';
let hass = null;
const timers = [];
let cur = '';
const ha = any({ get hass() { return hass; } });
const win = {
  Intl: IntlCounting, Date: FakeDate, console, Math, JSON, Object, Array, Promise, RegExp, Error, Map, Set, Symbol, String, Number, parseFloat, parseInt, isFinite, isNaN,
  encodeURIComponent, decodeURIComponent, URL, URLSearchParams,
  document: any({ nodeType: 9, querySelector: (s) => s === 'home-assistant' ? ha : any() }),
  navigator: { language: 'de-DE', userAgent: '' }, location: { search: '', pathname: '/', href: '', hash: '' },
  localStorage: any(), sessionStorage: any(), customElements: any(), getComputedStyle: () => any(), matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: () => 0, addEventListener() {}, removeEventListener() {}, fetch: () => Promise.reject(new Error('no network')),
  HTMLElement: class {}, Element: class {}, Node: class {}, Event: class {}, CustomEvent: class {}, Image: class {}, Audio: class {}, Blob: class {}, WebSocket: class {},
  MutationObserver: class { observe() {} disconnect() {} }, ResizeObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} },
  performance: { now: () => clock },
  casoraLocale: () => locale,
  setInterval: (f) => (timers.push({ f, every: true, file: cur }), timers.length), setTimeout: (f) => (timers.push({ f, every: false, file: cur }), timers.length),
  clearInterval() {}, clearTimeout() {},
};
win.window = win.globalThis = win.self = win.top = win.parent = win;
vm.createContext(win);
for (const f of files) {
  cur = f;
  vm.runInContext(fs.readFileSync(new URL(f, DIR), 'utf8'), win, { filename: f, timeout: 5000 });
}

// ── Driver: the screensaver's redraw timers (calendar, sky, calendar over two weeks) ──────────────────────────
cur = '46-screensaver.js';
const S = win._casoraSaver;
const sun = { rise: +new Date(2026, 10, 26, 6, 44), set: +new Date(2026, 10, 26, 18, 50) };
const events = [{ cal: 'a', title: 'x', start: +new Date(2026, 10, 26, 15, 0), end: +new Date(2026, 10, 26, 16, 0) }];
const saverHass = { states: {}, locale: { language: 'de' }, language: 'de' };
const hosts = [['himmel', {}], ['kalender', {}], ['kalender', { casora_screensaver_calendar_range: '2w' }]].map(([kind, vars]) => {
  const host = { isConnected: true, innerHTML: '', firstElementChild: null, getRootNode: () => ({}) };
  S.mount(host, kind, { every: 5000, context: () => ({ hass: saverHass, now: new FakeDate(), vars, sun, rooms: [], cals: ['a'], events, bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null }) });
  return host;
});

// ── Driver: the camera timeline in the camera popup (redraws every minute from its cache) ───────────────────
cur = '47-media-extra.js';
const day = +new Date(2026, 10, 26);
hass = {
  language: 'en', locale: { language: 'en' }, config: { components: [] },
  states: { 'camera.qa_door': { state: 'idle', attributes: {} }, 'binary_sensor.qa_door_motion': { state: 'off', attributes: { device_class: 'motion' } } },
  entities: { 'camera.qa_door': { device_id: 'd1' }, 'binary_sensor.qa_door_motion': { device_id: 'd1' } },
  callWS: async () => ({ 'binary_sensor.qa_door_motion': [{ s: 'off', lc: day / 1000 }, { s: 'on', lc: (day + 8 * 3600000) / 1000 }, { s: 'off', lc: (day + 8.1 * 3600000) / 1000 }, { s: 'on', lc: (day + 11 * 3600000) / 1000 }] }),
};
const camBox = { getAttribute: () => 'camera.qa_door', innerHTML: '', isConnected: true };
win._casoraCamTimeline.mount({ previousElementSibling: camBox });
const flush = () => new Promise((r) => setImmediate(r));
await flush();

// ── Tick every timer 20 times. A setTimeout that schedules the next one is a tick loop: its next callback is next tick ─
const started = timers.slice();
assert.ok(started.length > 20, 'the scripts start timers while loading (' + started.length + ')');
const firstHtml = hosts.map((h) => h.innerHTML);
let driven = 0;
for (const t of started) {
  let f = t.f;
  for (let i = 0; i < 20 && typeof f === 'function'; i++) {
    clock += 5000;
    const mark = timers.length, before = built;
    f();
    await flush();
    const next = timers.splice(mark).pop();
    if (i > 0) assert.equal(built, before, t.file + ': tick ' + (i + 1) + ' of a ' + (t.every ? 'setInterval' : 'setTimeout') + ' built ' + (built - before) + ' new Intl object(s)');
    f = t.every ? f : next && next.f;
  }
  driven++;
}
const ranBy = new Set(started.map((t) => t.file));

// Every script with Intl and a timer has a driven timer, or is listed above with its reason.
for (const f of files) {
  const src = fs.readFileSync(new URL(f, DIR), 'utf8');
  if (!/\bIntl\b/.test(src) || !/\bset(Interval|Timeout)\(/.test(src)) continue;
  assert.ok(ranBy.has(f) || NOT_DRIVEN[f], f + ' has Intl and timers: drive one, or list it in NOT_DRIVEN with the reason');
}
for (const f of Object.keys(NOT_DRIVEN)) assert.ok(!ranBy.has(f), f + ' is driven now: take it out of NOT_DRIVEN');

// The drivers reached the code they stand for: first ticks did build formats, and the text is the language's.
assert.ok(firstHtml.every((h) => h.length > 0), 'the screensaver drew its three screens');
assert.match(firstHtml[0], /Donnerstag/, 'German weekday');
assert.match(camBox.innerHTML, /ctl-m/, 'the timeline drew its marks');

// Another language: new text, not the cached German one; the English redraws are cached as well.
const draw = () => { clock += 5000; started.filter((t) => t.file === '46-screensaver.js').forEach((t) => t.f()); return hosts.map((h) => h.innerHTML); };
locale = 'en-US';
const en = draw();
assert.notEqual(en[0], firstHtml[0], 'the English redraw differs from the German one');
assert.match(en[0], /Thursday/, 'English weekday');
assert.match(en[1], /November/, 'English month');
const afterEn = built;
for (let i = 0; i < 20; i++) draw();
assert.equal(built, afterEn, 'English redraws build no new Intl object');
locale = 'de-DE';
assert.match(draw()[0], /Donnerstag/, 'back to German: the German text again');
console.log('ok timer_no_new_intl (' + driven + ' timers, ' + Object.keys(NOT_DRIVEN).length + ' scripts not driven)');
