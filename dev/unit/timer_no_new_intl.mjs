// @deckt: custom_components/casora/scripts/local/46-screensaver.js, custom_components/casora/scripts/local/47-media-extra.js
// A timer that rebuilds Intl objects on every tick holds native ICU memory that V8 frees late (the screensaver redraw:
// a browser renderer peaked at 1.2 GB over 50000 ticks, 0.2 GB with one format per language and options).
// All scripts/local/*.js load into one sandbox window with a fake clock. Every timer they start while loading (and
// the ones the drivers below start) runs 20 ticks; after its first tick no Intl object may be built again.
// Every timer call site in a script with Intl is either driven here, listed in NOT_DRIVEN with its reason, or marked in
// the script itself: a comment `// timer-intl: <reason>` on the line directly above the call (the reason must not be empty).
// The screensaver's language change must still switch the text.
//   node dev/unit/timer_no_new_intl.mjs
process.env.TZ = 'Europe/Berlin';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { timeSource } from './lib/core_clock.mjs';

const DIR = new URL('../../custom_components/casora/scripts/local/', import.meta.url);
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.js')).sort();

// Timers the sandbox does not start, per script: one reason each (no line numbers: they move with every edit). A script
// that mentions Intl has all its timer call sites accounted for: driven here + listed here = all of them.
const NOT_DRIVEN = {
  '01-basis.js': [
    'scene colour watch: delayed repaints after a scene event (needs a live subscription)',
    'popup title card: off-screen card stage (popup DOM)',
    'popup title card: removal 1.5 s later',
    'popup title card: fallback if the card never reports back',
    'chart tap tick: started when a popup chart slot mounts',
    'chart init: retry loop until the chart exists',
    'chart init: first try',
    'stage card: delayed start (card DOM)',
    'stage card: tick after the card is made',
    'stage chart: delayed start (popup DOM)',
    'stage chart: retry loop',
    'stage chart: first try',
    'reopen of a chart: delayed start (popup DOM)',
    'assistant request: timeout, started when a question is sent',
    'assistant recording: time limit, started when recording starts',
    'assistant recording stop: cleanup delay',
    'assistant window watch: started when the assistant window opens',
    'assistant window: wait loop until its log exists',
    'badge rows: retry until the card has rendered',
    'badge row drag: settle after the first move',
    'badge row drag: second settle',
    'badge row drag: removes the click eater after a real drag',
    'badge row: first measurement after mount',
    'startup of a feature: delayed start inside a callback',
    'resume check after the page was hidden: started by a visibility event',
    'resume check after a page restore: started by a pageshow event',
    'resize: remeasure after the last resize event',
  ],
  '06-kalender.js': [
    'repaint after a change: started by a calendar event',
    'popup watch: started when the calendar popup opens (popup DOM)',
    'popup focus: started when the calendar popup opens (popup DOM)',
    'reload after an edit: started by a save in the popup',
    'second kick when the local scripts are loaded: only after another script set the flag',
  ],
  '12-tanken.js': [
    'map load timeout: only when the fuel popup loads the map',
    'popup wait: starts when the fuel popup opens (popup DOM)',
    'separator scan: starts in the fuel popup render',
    'poll: starts when the fuel popup opens (popup DOM)',
  ],
  '13-schloss.js': [
    'poll: starts in the lock popup view (popup DOM)',
    'refetch after a move: starts inside the lock poll',
  ],
  '23-frigate.js': [
    'download link removal: started by a download click',
    'download link removal, second: started by a download click',
    'retry gap: started when a tile asks again too early',
    'redraw delay: started when a tile mounts',
    'sweep, repeat: started inside a sweep',
    'sweep, every 2 s: starts when a Frigate tile mounts (tile DOM and a subscription)',
    'sweep, first run: starts when a Frigate tile mounts',
    'look, repeat: loops until the tile player exists',
    'look, repeat in the else branch: same loop',
    'stream probe timeout: started when a tile mounts',
    'stream wait timeout: started when a tile mounts',
    'look after a streams event: started by the player',
    'look after a delay: started when a tile mounts',
    'message reset: started when a tile shows a message',
    'player tick: started when the player mounts',
    'player tick, every 10 s: started when the player mounts',
    'overlay hide: started when the player shows its overlay',
    'seek delay: started by a click on the timeline',
    'chip fix: started when chips are built (four delays from one line)',
    'recording view retry: started when the recording view opens',
    'scroll into view: started when a tile is picked',
    'chip fix after a change: started by a tile event',
    'look after a change: started by a tile event',
  ],
  '46-screensaver.js': [
    'camera picture refresh: builds only a URL, no Intl',
    'fade-out after a touch: only hides the layer',
    'fade-out after a wake: only hides the layer',
    'redraw after a music button: started by a tap, runs the redraw the driven timers cover',
  ],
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

// The call site of a timer: the first stack frame inside one of the scripts (the vm filename is the script name).
const site = () => (new Error().stack.match(/\(?(\d\d-[\w-]+\.js:\d+:\d+)\)?/) || [])[1] || 'unknown';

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
  setInterval: (f) => (timers.push({ f, every: true, file: cur, site: site() }), timers.length), setTimeout: (f) => (timers.push({ f, every: false, file: cur, site: site() }), timers.length),
  clearInterval() {}, clearTimeout() {},
};
win.window = win.globalThis = win.self = win.top = win.parent = win;
vm.createContext(win);
// The Display zone helpers come first, as core loads them before any local module.
cur = 'casora-time.js';
vm.runInContext(timeSource, win, { filename: cur, timeout: 5000 });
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

// The night clock (a wake at night) starts its own redraw timer inside show(); its stage is a stand-in.
S.show({}, true);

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
const drivenSites = new Set(started.map((t) => t.site));
for (const t of started) {
  let f = t.f;
  for (let i = 0; i < 20 && typeof f === 'function'; i++) {
    clock += 5000;
    const mark = timers.length, before = built;
    f();
    await flush();
    const next = timers.splice(mark).pop();
    if (next) drivenSites.add(next.site);
    if (i > 0) assert.equal(built, before, t.file + ': tick ' + (i + 1) + ' of a ' + (t.every ? 'setInterval' : 'setTimeout') + ' built ' + (built - before) + ' new Intl object(s)');
    f = t.every ? f : next && next.f;
  }
  driven++;
}

// Every script with Intl: its timer call sites (as the static rule counts them) = driven here + listed above. A new
// timer in such a script fails until it is driven or listed; a listed timer that is driven now must come off the list.
for (const f of files) {
  const src = fs.readFileSync(new URL(f, DIR), 'utf8');
  const lines = src.split('\n');
  const MARK = /^\s*\/\/ timer-intl: \S/; // a whole comment line, with a reason
  const TIMER = /\bset(Interval|Timeout)\(/g;
  const code = (l) => !/^\s*\/\//.test(l); // a commented-out timer is no call site
  const calls = lines.map((l, i) => (code(l) && (l.match(TIMER) || []).length ? i + 1 : 0)).filter(Boolean);
  const total = lines.filter(code).reduce((n, l) => n + (l.match(TIMER) || []).length, 0);
  const hasIntl = /\bIntl\b/.test(src) && total > 0;
  lines.forEach((l, i) => { if (/^\s*\/\/ timer-intl:/.test(l)) assert.match(l, MARK, f + ':' + (i + 1) + ': a timer-intl marker needs a reason'); });
  const marked = calls.filter((n) => MARK.test(lines[n - 2] || '')).length;
  if (!hasIntl) { assert.ok(!NOT_DRIVEN[f], f + ' has no Intl or no timer: remove it from NOT_DRIVEN'); continue; }
  assert.ok(!calls.some((n) => MARK.test(lines[n - 2] || '') && [...drivenSites].some((x) => x.startsWith(f + ':' + n + ':'))), f + ': a marked timer is driven here now: take its marker off');
  const ran = [...drivenSites].filter((x) => x.startsWith(f + ':')).length;
  const listed = (NOT_DRIVEN[f] || []).length;
  assert.equal(ran + listed + marked, total, f + ': ' + total + ' timer call sites, ' + ran + ' driven, ' + listed + ' listed in NOT_DRIVEN, ' + marked + ' marked (a new timer: drive it, list it or mark it with the reason; a driven one: take it off the list or the marker)');
}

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
console.log('ok timer_no_new_intl (' + driven + ' timers, ' + Object.values(NOT_DRIVEN).flat().length + ' timers listed as not driven)');
