// Loader casora-local.js (Ladezeit stages 1.3 and 3.1), run in a fake page without HA:
//  - the settings file is fetched only when the integration said there is one, with its version key
//    (cacheable), never with ?t= while a remembered answer names the key; without any remembered answer
//    (first open here) the old unversioned request stays;
//  - the modules never wait for the settings WebSocket;
//  - the start modules (00, 01, 04, 02, 03, 09) run first, then "casora-local-started" (the phone's veil goes),
//    then the others in order with a yield in between, then "casora-local-loaded" as before;
//  - a changed file key in the fresh answer loads the new file and redraws once.
//   node dev/unit/lader_stufen.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Own small fake clock: setTimeout only collects the callbacks; advance(ms) runs the due ones in time order, so the
// test does not sleep. Nothing here reads the real clock.
const realClear = globalThis.clearTimeout;
const FAKE = Symbol('fake timer');
let fakeNow = 0;
const fakeQueue = [];
globalThis.setTimeout = (fn, ms = 0, ...args) => {
  const t = { fn, args, at: fakeNow + (Number(ms) || 0), dead: false, [FAKE]: true };
  fakeQueue.push(t);
  return t;
};
globalThis.clearTimeout = (t) => (t && t[FAKE] ? (t.dead = true) : realClear(t));
const advance = async (ms) => {
  const end = fakeNow + ms;
  await new Promise((r) => setImmediate(r));
  for (let due; (due = fakeQueue.filter((t) => !t.dead && t.at <= end).sort((a, b) => a.at - b.at)[0]); ) {
    fakeQueue.splice(fakeQueue.indexOf(due), 1);
    fakeNow = Math.max(fakeNow, due.at);
    due.fn(...due.args);
    await new Promise((r) => setImmediate(r));
  }
  fakeNow = end;
};
// Runs the fake clock in steps until the page's loader has finished (its promise settles).
const settle = async (p) => {
  let done = false;
  p.then(() => { done = true; });
  for (let i = 0; i < 200 && !done; i++) await advance(20);
  return p;
};

const SRC = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-local.js', import.meta.url), 'utf8');
const ROW = fs.readFileSync(new URL('../../custom_components/casora/scripts/smart-row.js', import.meta.url), 'utf8');
// Number of local modules in the loader's list (one per '00-name' entry), not a fixed number.
const NMOD = (SRC.match(/^\s*'\d\d[a-z]?-[a-z0-9-]+',?\s*$/gm) || []).length;
const BASE = 'http://ha.test/casora_scripts/casora-local.js?v=123';

// The loader as a function: import() and import.meta.url replaced, run with top-level await inside.
const body = SRC.replace(/import\.meta\.url/g, '__META').replace(/\bimport\(/g, '__imp(');
const AsyncFn = Object.getPrototypeOf(async function () {}).constructor;

// A page with one Casora hui-root (for the calm first load): its shadow root keeps the <style> the loader puts in,
// and lists the button-cards given (cards, may grow during a test).
const page = (cfg, cards = []) => {
  const sr = {
    styles: new Map(), view: { querySelectorAll: () => [] },
    querySelector(s) { return s === 'hui-view' ? this.view : (this.styles.get(s.slice(1)) || null); },
    querySelectorAll(s) { return s === '*' || s === 'button-card' ? cards : []; },
    appendChild(el) { this.styles.set(el.id, el); el.owner = this; },
  };
  return { sr, cards, root: { isConnected: true, shadowRoot: sr, lovelace: { config: cfg, editMode: false } } };
};
const styleEl = () => ({
  id: '', textContent: '', setAttribute() {}, getRootNode() { return this.owner; },
  remove() { if (this.owner && this.owner.styles.get(this.id) === this) this.owner.styles.delete(this.id); },
});
// A button-card whose updateComplete is settled by the test (finish.ok / finish.fail); kicked and updates count the redraws.
const card = () => {
  const c = { localName: 'button-card', shadowRoot: null, kicked: 0, updates: 0 };
  c.requestUpdate = () => { c.updates++; };
  c.updateComplete = new Promise((ok, fail) => { c.finish = { ok, fail }; });
  return c;
};

async function run({ cache, ws, files = {}, slim = false, pg = null, ready = null, kick = undefined, frames = null }) {
  const log = [];          // order of imports and events
  const store = new Map();
  if (cache !== undefined) store.set('casora.settings.cache', JSON.stringify(cache));
  const listeners = {};
  let resolveWs;
  const wsAnswer = new Promise((r) => { resolveWs = r; });
  const kicks = [];
  const win = {
    _casoraFilter: {},
    casoraKickAll: (reason) => kicks.push(reason),
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
    dispatchEvent: (e) => { log.push('event:' + e.type); (listeners[e.type] || []).slice().forEach((f) => f(e)); return true; },
    _casoraHomeSlim: slim || undefined,
    casoraTrState: ready ? () => (ready.v ? (ready.redraw === false ? 'source' : 'redraw') : 'wait') : undefined,
    casoraKick: kick,
  };
  const hass = { connection: {}, callWS: () => (ws === 'never' ? new Promise(() => {}) : wsAnswer) };
  const doc = {
    querySelector: (s) => (s === 'home-assistant' ? { hass } : null),
    querySelectorAll: (s) => (pg && !pg.late && s === 'hui-root' ? [pg.root] : []),
    createElement: () => (pg ? styleEl() : { style: {}, setAttribute() {} }),
    head: { appendChild() {} },
  };
  const imp = async (url) => {
    const u = String(url);
    log.push('import:' + u.replace('http://ha.test', ''));
    const m = /einstellungen\.js\?(.*)$/.exec(u);
    if (m && files[m[1]] !== undefined) win.CASORA_SETTINGS = files[m[1]];
    return {};
  };
  const ls = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  // A yield: one message through a channel (a task of its own).
  class FakeChannel {
    constructor() {
      const self = this;
      this.port1 = { onmessage: null };
      this.port2 = { postMessage: () => { log.push('idle'); setTimeout(() => self.port1.onmessage && self.port1.onmessage({}), 0); } };
    }
  }
  const fn = new AsyncFn('window', 'document', 'localStorage', 'customElements', 'performance', 'location', '__imp', '__META', 'Event', 'MutationObserver', 'setTimeout', 'MessageChannel', body);
  const ce = { get: () => true, define() {}, whenDefined: () => new Promise(() => {}) };
  const loc = { search: '' };
  const Ev = class { constructor(t) { this.type = t; } };
  // The header-hide block uses matchMedia and a few globals of a page.
  win.matchMedia = () => ({ matches: false, addEventListener() {} });
  // The calm first load runs its frame check with requestAnimationFrame (bare name, so a global). No frames run here:
  // the 50 ms tick does the work, as in a background tab. With frames (an array), the test runs them itself.
  globalThis.requestAnimationFrame = (f) => (frames ? frames.push(f) : 0);
  globalThis.window = win;
  // The header-hide block polls a few times with timers: only short timers run here.
  // (The calm first load, when a page is given, needs its 3 s limit and 30 s give-up to run as well.)
  const st = (f, ms) => (ms > 50 && !pg ? 0 : setTimeout(f, ms));
  const done = fn(win, doc, ls, ce, { now: () => 0 }, loc, imp, BASE, Ev, class { observe() {} }, st, FakeChannel);
  return { done, log, win, kicks, store, answer: (r) => resolveWs(r), listeners };
}

const mods = (log) => log.filter((x) => x.startsWith('import:/casora_scripts/local/')).map((x) => x.replace(/^import:\/casora_scripts\/local\/|\.js\?v=123$/g, ''));
const fileReqs = (log) => log.filter((x) => x.includes('einstellungen.js'));

// Calm first load first: its loops keep ticking on the shared window until their GIVE_UP, so no other run comes before.
// Cards drawn before the language is in are drawn again once it is; the cards show when that redraw has drawn them.
const CALM = 'casora-calm-first-load';
const CFG = { button_card_templates: { casora_room: {} } };
const kickStub = (c) => { c.kicked++; };
// 7g) Phrases come after the cards were drawn (another language): the redraw of those cards waits for the language, then they show.
{
  const c1 = card(), c2 = card();
  const ready = { v: false };
  const pg = page(CFG, [c1, c2]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready, kick: kickStub });
  await advance(120);
  assert.ok(pg.sr.styles.has(CALM), 'calm: hidden while the language is not there');
  assert.equal(c1.kicked + c1.updates, 0, 'calm: no redraw before the language is there');
  ready.v = true;
  await advance(60);
  assert.equal(c1.kicked, 1, 'calm: the card is drawn again once');
  assert.equal(c2.kicked, 1, 'calm: every card is drawn again once');
  assert.ok(pg.sr.styles.has(CALM), 'calm: not shown before the redraw has drawn them');
  c1.finish.ok(); await advance(20);
  assert.ok(pg.sr.styles.has(CALM), 'calm: one card drawn is not enough');
  c2.finish.ok(); await advance(20);
  assert.ok(!pg.sr.styles.has(CALM), 'calm: shown once every card has drawn in the language');
  await settle(t.done);
}
// 7h) A card that rejects counts as drawn; the others still have to draw.
{
  const c1 = card(), c2 = card();
  const ready = { v: false };
  const pg = page(CFG, [c1, c2]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready, kick: kickStub });
  ready.v = true; await advance(60);
  c1.finish.fail(new Error('x')); await advance(20);
  assert.ok(pg.sr.styles.has(CALM), 'calm: a rejected card does not end the wait for the others');
  c2.finish.ok(); await advance(20);
  assert.ok(!pg.sr.styles.has(CALM), 'calm: shown when the others have drawn');
  await settle(t.done);
}
// 7i) Phrases before HA's language (no hass): the wait holds the cards; once the language is ready, they are drawn again.
{
  const c1 = card();
  const ready = { v: false };
  const pg = page(CFG, [c1]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready, kick: kickStub });
  await advance(800);
  assert.ok(pg.sr.styles.has(CALM), 'calm: held while there is no language');
  ready.v = true; await advance(60);
  assert.equal(c1.kicked, 1, 'calm: drawn again when the language is ready');
  c1.finish.ok(); await advance(20);
  assert.ok(!pg.sr.styles.has(CALM), 'calm: shown after that redraw');
  await settle(t.done);
}
// 7j) Cards drawn while the language is still missing, the language comes later: they are drawn again too.
{
  const c1 = card();
  const ready = { v: false };
  const pg = page(CFG, []);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready, kick: kickStub });
  await advance(300);
  pg.cards.push(c1);
  await advance(300);
  ready.v = true; await advance(60);
  assert.equal(c1.kicked, 1, 'calm: a card drawn before the language is drawn again');
  c1.finish.ok(); await advance(20);
  assert.ok(!pg.sr.styles.has(CALM), 'calm: shown after the redraw');
  await settle(t.done);
}
// 7k) Core not loaded yet (no casoraKick): the card gets requestUpdate, the same redraw.
{
  const c1 = card();
  const ready = { v: false };
  const pg = page(CFG, [c1]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready });
  ready.v = true; await advance(60);
  assert.equal(c1.updates, 1, 'calm: requestUpdate when casoraKick is not there');
  assert.equal(c1.kicked, 0, 'calm: no casoraKick used');
  c1.finish.ok(); await advance(20);
  assert.ok(!pg.sr.styles.has(CALM), 'calm: shown after the redraw without the core');
  await settle(t.done);
}
// 7l) A card that never finishes updating: the 3 s limit shows the cards.
{
  const c1 = card();
  const ready = { v: false };
  const pg = page(CFG, [c1]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready, kick: kickStub });
  ready.v = true; await advance(60);
  await advance(2800);
  assert.ok(pg.sr.styles.has(CALM), 'calm: still held before the limit');
  await advance(300);
  assert.ok(!pg.sr.styles.has(CALM), 'calm: shown at the 3 s limit');
  await settle(t.done);
}
// 7o) German, the source text: cards drawn before the language is ready are not drawn again; they show at once.
{
  const c1 = card();
  const pg = page(CFG, [c1]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready: { v: true, redraw: false }, kick: kickStub });
  await advance(120);
  assert.equal(c1.kicked + c1.updates, 0, 'calm: German card not drawn again');
  assert.ok(!pg.sr.styles.has(CALM), 'calm: German cards shown at once');
  await settle(t.done);
}
// 7r) A long task draws the cards and holds the timers back: the language is seen in the next animation frame, before it
// paints, so German cards show in that frame and other languages are drawn again in it (no timer runs in this case).
for (const redraw of [false, true]) {
  const c1 = card(), frames = [], ready = { v: false, redraw };
  const pg = page(CFG, [c1]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready, kick: kickStub, frames });
  const paint = () => frames.splice(0).forEach((f) => f());
  paint();
  assert.ok(pg.sr.styles.has(CALM), 'calm: hidden in the frame before the language');
  ready.v = true;
  paint();
  assert.equal(c1.kicked, redraw ? 1 : 0, 'calm: the frame after a long task draws the cards again, German ones not');
  if (redraw) { c1.finish.ok(); await advance(20); }
  assert.ok(!pg.sr.styles.has(CALM), 'calm: the cards show without waiting for a timer');
  await settle(t.done);
}
// 7m) Language ready from the start (German, or phrases in before the loader): nothing to wait for, shown at once.
{
  const pg = page(CFG, []);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready: { v: true }, kick: kickStub });
  await advance(120);
  assert.ok(!pg.sr.styles.has(CALM), 'calm: language ready at once, shown');
  await settle(t.done);
}
// 7n) casora-i18n.js: until button-card's patch is in, the readiness says 'wait', so no card drawn before can keep German.
{
  const FakeCard = class {};
  FakeCard.prototype._unsafeHTMLorNot = function (x) { return x; };
  let defined = null;
  const ce = { get: () => FakeCard, define() {}, whenDefined: () => new Promise((r) => { defined = r; }) };
  const hass = { language: 'de', locale: { language: 'de' } };
  globalThis.window = { customElements: ce, addEventListener() {}, dispatchEvent() {} };
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.addEventListener = () => {};
  globalThis.document = {
    readyState: 'complete', hidden: false,
    querySelector: (q) => (q === 'home-assistant' ? { hass } : null),
    querySelectorAll: () => [], addEventListener() {}, getElementById: () => null,
    createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} },
  };
  const I18N = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-i18n.js', import.meta.url), 'utf8');
  try { new Function('customElements', 'MutationObserver', I18N)(ce, class { observe() {} }); } catch (e) { /* no browser */ }
  assert.equal(typeof window.casoraTrState, 'function', 'readiness is there');
  assert.equal(window.casoraTrState(), 'wait', 'calm: no patch yet, so not ready (German is not enough)');
  defined(FakeCard);
  await new Promise((r) => setImmediate(r));
  assert.equal(window.casoraTrState(), 'source', 'calm: patched and German: ready, no redraw');
}
// 7p) The time limit counts from the first hide: a dashboard that comes late gets its full 3 s from its first hide.
{
  const c1 = card();
  const pg = page(CFG, [c1]);
  pg.late = true;
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready: { v: false }, kick: kickStub });
  await advance(2000);
  assert.ok(!pg.sr.styles.has(CALM), 'late: nothing hidden before the dashboard comes');
  pg.late = false;
  await advance(100);
  assert.ok(pg.sr.styles.has(CALM), 'late: hidden once the dashboard is there');
  await advance(2500);
  assert.ok(pg.sr.styles.has(CALM), 'late: still held 2.5 s after the first hide (the limit is 3 s from it)');
  await advance(600);
  assert.ok(!pg.sr.styles.has(CALM), 'late: shown at 3 s after the first hide');
  await settle(t.done);
}
// 7q) During the redraw, edit mode ends the wait at once.
{
  const c1 = card();
  const pg = page(CFG, [c1]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready: { v: true }, kick: kickStub });
  await advance(60);
  assert.equal(c1.kicked, 1, 'redraw: the card is drawn again');
  assert.ok(pg.sr.styles.has(CALM), 'redraw: still waiting for the card');
  pg.root.lovelace.editMode = true;
  await advance(120);
  assert.ok(!pg.sr.styles.has(CALM), 'redraw: edit mode ends the wait at once');
  await settle(t.done);
}
// 7r) During the redraw, leaving the Casora dashboard ends the wait at once.
{
  const c1 = card();
  const pg = page(CFG, [c1]);
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', pg, ready: { v: true }, kick: kickStub });
  await advance(60);
  assert.ok(pg.sr.styles.has(CALM), 'redraw: still waiting for the card');
  pg.root.lovelace.config = { button_card_templates: {} };
  await advance(120);
  assert.ok(!pg.sr.styles.has(CALM), 'redraw: another dashboard ends the wait at once');
  await settle(t.done);
}

// 1) Remembered, stored settings: no file request at all; the modules run while the WebSocket never answers.
{
  const t = await run({ cache: { stored: true, settings: { scenes: { exclude: ['scene.a'] } }, file: 'k1' }, ws: 'never' });
  await settle(t.done);
  assert.deepEqual(fileReqs(t.log), [], 'stored settings: the file is not fetched');
  assert.deepEqual(t.win.CASORA_SETTINGS, { scenes: { exclude: ['scene.a'] } }, 'remembered settings in force');
  assert.equal(mods(t.log).length, NMOD, 'all modules ran without the WebSocket');
  assert.ok(Array.isArray(t.win._casoraLocalLoaded), 'loader finished');
}

// 2) Remembered: a file with version key → versioned (cacheable) request, never ?t=.
{
  const t = await run({ cache: { stored: false, settings: {}, file: 'abc-1' }, ws: 'never', files: { 'v=abc-1': { waste: { a: 1 } } } });
  await settle(t.done);
  assert.deepEqual(fileReqs(t.log), ['import:/casora_assets/einstellungen.js?v=abc-1'], 'versioned file URL');
  assert.deepEqual(t.win.CASORA_SETTINGS, { waste: { a: 1 } }, 'file settings in force');
}

// 3) Remembered: no file → no request.
{
  const t = await run({ cache: { stored: false, settings: {}, file: null }, ws: 'never' });
  await settle(t.done);
  assert.deepEqual(fileReqs(t.log), [], 'no file, no request');
}

// 4) First open (nothing remembered): the old unversioned request, the modules do not wait for the WebSocket.
{
  const t = await run({ cache: undefined, ws: 'never' });
  await settle(t.done);
  const f = fileReqs(t.log);
  assert.equal(f.length, 1, 'one file request');
  assert.match(f[0], /einstellungen\.js\?t=\d+$/, 'unversioned the first time');
  assert.equal(mods(t.log).length, NMOD, 'modules ran without the WebSocket');
}

// 5) Order: start modules, then casora-local-started (+ one redraw), then the rest with a yield before each.
{
  const START = ['00-finder', '01-basis', '04-navigation', '02-devices', '03-popups', '09-weich-wiedergabe'];
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never' });
  await settle(t.done);
  const m = mods(t.log);
  assert.deepEqual(m.slice(0, START.length), START, 'start modules first, the now-playing list among them');
  const iStart = t.log.indexOf('event:casora-local-started');
  const iFirstLate = t.log.findIndex((x) => x.includes('/local/' + m[START.length] + '.js'));
  const iLastStart = t.log.findIndex((x) => x.includes('/local/' + START[START.length - 1] + '.js'));
  assert.ok(iLastStart < iStart && iStart < iFirstLate, 'casora-local-started between the start modules and the rest');
  assert.equal(t.log.filter((x) => x === 'idle').length, NMOD - START.length, 'a yield before every late module');
  assert.ok(t.log.indexOf('event:casora-local-loaded') > t.log.lastIndexOf('idle'), 'casora-local-loaded after the last module');
  assert.deepEqual(t.win._casoraLocalStarted, START, 'start flag names the start modules');
  assert.deepEqual(t.kicks, ['modules-loaded'], 'no veil: one redraw at the end only');
  assert.deepEqual(m, t.win.casoraLocalModules.all, 'every module once, in the list order');
}

// 5b) Phone Home with a veil: the cards are drawn once more when the start modules are there.
{
  const t = await run({ cache: { stored: true, settings: {} }, ws: 'never', slim: true });
  await settle(t.done);
  assert.deepEqual(t.kicks, ['modules-started', 'modules-loaded'], 'veil: redraw after the start modules and at the end');
}

// 6) Fresh answer names a new file key: the new file runs, the tiles are drawn once more.
{
  const t = await run({ cache: { stored: false, settings: {}, file: 'old' }, files: { 'v=old': { a: 1 }, 'v=new': { a: 2 } } });
  await settle(t.done);
  t.answer({ stored: false, settings: {}, file: 'new' });
  await advance(20);
  assert.ok(fileReqs(t.log).includes('import:/casora_assets/einstellungen.js?v=new'), 'new file version loaded');
  assert.deepEqual(t.win.CASORA_SETTINGS, { a: 2 }, 'new file settings in force');
  assert.ok(t.kicks.includes('settings'), 'redraw for the changed settings');
  assert.equal(JSON.parse(t.store.get('casora.settings.cache')).file, 'new', 'key remembered for the next open');
}

// 7) Same answer as remembered: no second redraw, no second file request.
{
  const t = await run({ cache: { stored: false, settings: {}, file: 'k' }, files: { 'v=k': { a: 1 } } });
  await settle(t.done);
  t.answer({ stored: false, settings: {}, file: 'k' });
  await advance(20);
  assert.equal(fileReqs(t.log).length, 1, 'file fetched once');
  assert.ok(!t.kicks.includes('settings'), 'no redraw when nothing changed');
}

// 7b) Remembered answer without the key (older Casora) and a file: it runs unversioned once; the first stamped
//     answer names the same file – no second run, no redraw.
{
  const t = await run({ cache: { stored: false, settings: {} }, files: {} });
  await settle(t.done);
  t.answer({ stored: false, settings: {}, file: 'k9' });
  await advance(20);
  assert.equal(fileReqs(t.log).length, 1, 'file ran once');
  assert.match(fileReqs(t.log)[0], /\?t=\d+$/, 'the unversioned request');
  assert.ok(!t.kicks.includes('settings'), 'no redraw on account of the key');
}

// 7c) Stored settings removed in the Studio, no file: Casora's defaults again, drawn once more.
{
  const t = await run({ cache: { stored: true, settings: { a: 1 }, file: null } });
  await settle(t.done);
  t.answer({ stored: false, settings: {}, file: null });
  await advance(20);
  assert.equal(t.win.CASORA_SETTINGS, undefined, 'stored settings gone');
  assert.ok(t.kicks.includes('settings'), 'redraw');
}

// 7d) The file went away: its settings go too.
{
  const t = await run({ cache: { stored: false, settings: {}, file: 'k' }, files: { 'v=k': { a: 1 } } });
  await settle(t.done);
  t.answer({ stored: false, settings: {}, file: null });
  await advance(20);
  assert.equal(t.win.CASORA_SETTINGS, undefined, 'file settings gone');
  assert.ok(t.kicks.includes('settings'), 'redraw');
}

// 7e) Nothing remembered (first open, private mode) and the answer is Casora's defaults: no redraw.
{
  const t = await run({ cache: undefined });
  await settle(t.done);
  t.answer({ stored: false, settings: {}, file: null });
  await advance(20);
  assert.ok(!t.kicks.includes('settings'), 'defaults as started: no redraw');
}

// 7f) The answer arrives while the late modules still load: the redraw waits for casora-local-loaded.
{
  const t = await run({ cache: { stored: false, settings: {}, file: null } });
  t.answer({ stored: true, settings: { x: 1 } });
  await settle(t.done);
  await advance(20);
  assert.deepEqual(t.win.CASORA_SETTINGS, { x: 1 }, 'stored settings in force');
  assert.equal(t.kicks.filter((k) => k === 'settings').length, 1, 'one redraw');
  assert.ok(t.win._casoraLocalLoaded, 'loader finished');
}

// 8) smart-row lets the phone's veil go on the start modules.
assert.match(ROW, /window\._casoraLocalStarted \|\| window\._casoraLocalLoaded/, 'veil: start modules are enough');
assert.match(ROW, /addEventListener\('casora-local-started', this\._bootCheck\)/, 'veil listens for casora-local-started');

// 9) casora-preload.js: modulepreload links for the URLs in its own ?u=, Casora's scripts on this server only,
//    nothing on settings pages, nothing run.
const PRE = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-preload.js', import.meta.url), 'utf8');
const preRun = (pathname, w = {}, lang = 'de-DE') => {
  const links = [];
  const doc = { createElement: () => ({}), head: { appendChild: (l) => links.push(l) } };
  const loc = { pathname, href: 'http://ha.test' + pathname, origin: 'http://ha.test' };
  const u = '/casora_scripts/casora-i18n.js?v=1,/casora_scripts/casora-core.js?v=2,http://evil.test/casora_scripts/x.js,/local/y.js';
  const store = { 'casora.i18n.lang': null };
  new Function('window', 'document', 'location', 'localStorage', 'navigator', '__META', PRE.replace(/import\.meta\.url/g, '__META'))(
    w, doc, loc, { getItem: (k) => store[k] ?? null }, { language: lang },
    'http://ha.test/casora_scripts/casora-preload.js?v=5&u=' + u);
  return links;
};
// German is the source text: no phrase file. The modulepreloads are the same in every language.
const onDash = preRun('/dashboard-x/home');
assert.deepEqual(onDash.map((l) => [l.rel, l.href]), [['modulepreload', 'http://ha.test/casora_scripts/casora-i18n.js?v=1'],
  ['modulepreload', 'http://ha.test/casora_scripts/casora-core.js?v=2']], 'preload: own scripts with their ?v=, nothing else');
// Another language: its phrase file, with casora-i18n.js's ?v= and as a fetch (same credentials as its fetch()).
assert.deepEqual(preRun('/dashboard-x/home', {}, 'nl-NL').filter((l) => l.as === 'fetch').map((l) => [l.rel, l.as, l.crossOrigin, l.href]),
  [['preload', 'fetch', 'anonymous', '/casora_scripts/i18n/nl.json?v=1']], 'preload: the phrase file of the browser language, with the stamp');
// The same file as casora-i18n.js's pick(): a language without a file gets English, so nothing asks for a missing file.
const phraseFile = (lang) => preRun('/dashboard-x/home', {}, lang).filter((l) => l.as === 'fetch').map((l) => l.href);
assert.deepEqual(phraseFile('sv-SE'), ['/casora_scripts/i18n/en.json?v=1'], 'preload: a language without a phrase file gets English');
const FILES = fs.readdirSync(new URL('../../custom_components/casora/scripts/i18n/', import.meta.url)).map((f) => f.replace('.json', ''));
for (const l of FILES) assert.deepEqual(phraseFile(l), [`/casora_scripts/i18n/${l}.json?v=1`], `preload: ${l} has its own phrase file`);
assert.equal(preRun('/config/integrations').length, 0, 'preload: not on settings pages');
assert.equal(preRun('/casora-studio').length, 0, 'preload: not in the Studio');
assert.equal(preRun('/dashboard-x/home', { casoraEsc: () => '' }).length, 0, 'preload: not on a page that already runs Casora');
assert.ok(!/\bimport\(/.test(PRE), 'preload runs nothing');

console.log('ok lader_stufen');
process.exit(0); // the WebSocket of some runs never answers on purpose
