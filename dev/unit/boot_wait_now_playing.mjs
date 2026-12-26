// The phone's first load covers the Home row until the now-playing list is drawn (smart-row.js, _bootSetup).
//   node dev/unit/boot_wait_now_playing.mjs
// Before this, the cover opened before 09-weich-wiedergabe.js drew the list, so the tiles below jumped down ~141 px
// in about one of three loads. Expected: the cover waits while the row's casora_mobile_now_playing card is not drawn
// yet or plays something, until module 09 reports its first phone render (window._casoraNPPhoneDrawn and the event
// casora-np-phone-drawn); no wait with nothing playing, another design, no such card, or no module 09 at all (then
// casora-local-loaded opens the cover); BOOT_MAX_MS stays the upper limit. The cover opens without a fade: no
// casora-boot-out attribute, the dots go at once.
// The card is shaped like a dashboard card (template and media_player_1, no cfg). Its attributes are the ones the
// template sets, read from the template source, so a rename there fails this test.
// Case 10 runs 09's own mount() in a vm context with a small DOM stand-in, so the flag and the event are proven by
// the code that sets them.
// @deckt: custom_components/casora/scripts/smart-row.js#_bootSetup,_bootRelease,_bootCheck,npPending,casora-smart-row
// @deckt: custom_components/casora/scripts/local/09-weich-wiedergabe.js#mount,render
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../../', import.meta.url);
const src = fs.readFileSync(new URL('custom_components/casora/scripts/smart-row.js', root), 'utf8');
const nps = fs.readFileSync(new URL('custom_components/casora/scripts/local/09-weich-wiedergabe.js', root), 'utf8');
const tpl = JSON.parse(fs.readFileSync(new URL('dashboards/casora/button_card_templates.json', root), 'utf8'))
  .casora_mobile_now_playing;
const tplJs = JSON.stringify(tpl);
// The template's own lines: its marker attribute and its empty-state toggle.
const ATTR = /setAttribute\('([^']+)', ''\);\s*this\.toggleAttribute\('([^']+)', !shown\)/.exec(tplJs.replace(/\\n/g, '\n'));
assert.ok(ATTR, 'template sets data-casora-np and toggles its empty attribute');
const [, NP, NP_EMPTY] = ATTR;

// A page for each case. The NP card is built, rendered and playing unless the case says otherwise.
// npSoft: module 09 is loaded (window._casoraNPSoft); loaded: casora-local-loaded has happened.
function page({ soft = true, nowPlaying = true, slim = true, built = true, card = 'rendered', playing = true, cards = null,
  npSoft = true, loaded = true } = {}) {
  const timers = [], listeners = {};
  const win = {
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); }, removeEventListener() {},
    dispatchEvent() {}, matchMedia: () => ({ matches: false }), innerWidth: 393,
    requestIdleCallback: () => 0, _casoraSoft: () => soft,
    _casoraHomeSlim: slim, _casoraLocalLoaded: loaded, _casoraNPSoft: npSoft ? {} : undefined,
  };
  let RowClass = null;
  const sandbox = {
    window: win,
    document: { body: null, addEventListener() {}, documentElement: { style: { setProperty() {} } }, createElement: () => ({ style: {} }) },
    customElements: { define: (n, c) => { RowClass = c; }, get: () => null, whenDefined: () => new Promise(() => {}) },
    HTMLElement: class {}, getComputedStyle: () => ({ display: 'block', getPropertyValue: () => '' }),
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
    ResizeObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { observe() {} },
    performance: { now: () => 0 },
    Event: class { constructor(t) { this.type = t; } },
  };
  new Function(...Object.keys(sandbox), src)(...Object.values(sandbox));
  assert.ok(RowClass, 'casora-smart-row defined');

  const npCfg = { template: 'casora_mobile_now_playing', variables: { media_player_1: 'media_player.qa' } };
  const cfgs = cards || [
    { type: 'custom:casora-filter-overlay' },
    { type: 'custom:button-card', template: 'casora_mobile_header' },
    ...(nowPlaying ? [{ type: 'custom:button-card', ...npCfg }] : []),
    { type: 'custom:casora-smart-row' },
  ];
  // The element as the template leaves it: connected, rendered (data-casora-np) and, with nothing playing, empty.
  // 'unbuilt': connected, but the template has not rendered into it yet.
  const mkEl = (state) => {
    const a = new Set();
    const el = { isConnected: true, hasAttribute: (n) => a.has(n) };
    if (state !== 'unbuilt') {
      a.add(NP);
      if (!playing && state === 'rendered') a.add(NP_EMPTY);
    }
    return el;
  };
  const attrs = new Set();
  const row = Object.create(RowClass.prototype);
  const removed = [];
  const npIdx = cfgs.findIndex((c) => c && c.template === 'casora_mobile_now_playing');
  const cardsBuilt = built ? cfgs.map((c, i) => (i === npIdx && card !== 'null' ? mkEl(card === 'unbuilt' ? 'unbuilt' : 'rendered') : null)) : undefined;
  Object.assign(row, {
    _config: { cards: cfgs }, _hass: {},
    hasAttribute: (a) => attrs.has(a), setAttribute: (a) => attrs.add(a), removeAttribute: (a) => attrs.delete(a),
    shadowRoot: { querySelectorAll: () => ({ forEach: (fn) => removed.push(fn) }) },
    parentNode: { localName: 'hui-root', lovelace: { config: { views: [{ cards: [{ type: 'custom:casora-mobile-nav' }] }] } } },
  });
  if (cardsBuilt) row._cards = cardsBuilt;
  const fire = (t) => (listeners[t] || []).forEach((fn) => fn());
  const booted = () => attrs.has('casora-boot');
  return { win, row, timers, fire, booted, attrs, removed };
}
const bootMax = (p) => p.timers.find((t) => t.ms === 8000);

// 1) Playing, the list not drawn yet: the cover waits; the drawn signal opens it.
{
  const p = page();
  p.row._bootSetup();
  assert.ok(p.booted(), 'playing and not drawn: the cover is up');
  p.fire('casora-local-loaded');
  assert.ok(p.booted(), 'the loader being done alone does not open the cover while the list is missing');
  p.win._casoraNPPhoneDrawn = true;
  p.fire('casora-np-phone-drawn');
  assert.ok(!p.booted(), 'after the drawn signal the cover opens');
}

// 2) Nothing playing (the card is rendered and empty): no extra wait.
{
  const p = page({ playing: false });
  p.row._bootSetup();
  assert.ok(!p.booted(), 'nothing playing: no cover from the list');
}

// 3) Another design (not soft): no extra wait.
{
  const p = page({ soft: false });
  p.row._bootSetup();
  assert.ok(!p.booted(), 'not soft: no cover from the list');
}

// 4) No now-playing card in the row: no extra wait.
{
  const p = page({ nowPlaying: false });
  p.row._bootSetup();
  assert.ok(!p.booted(), 'no now-playing card: no cover from the list');
}

// 5) The list was drawn before this row was set up: no wait.
{
  const p = page();
  p.win._casoraNPPhoneDrawn = true;
  p.row._bootSetup();
  assert.ok(!p.booted(), 'already drawn: no cover');
}

// 6) The list never reports: BOOT_MAX_MS opens the cover anyway.
{
  const p = page();
  p.row._bootSetup();
  assert.ok(p.booted(), 'waiting');
  assert.ok(bootMax(p), 'BOOT_MAX_MS timer is set');
  bootMax(p).fn();
  assert.ok(!p.booted(), 'after BOOT_MAX_MS the cover opens');
}

// 7) Opening has no fade: no casora-boot-out attribute, and the dots go at once (no 400 ms timer).
{
  const p = page();
  p.row._bootSetup();
  p.timers.length = 0;
  p.win._casoraNPPhoneDrawn = true;
  p.fire('casora-np-phone-drawn');
  assert.ok(!p.attrs.has('casora-boot-out'), 'no fade attribute');
  assert.equal(p.timers.filter((t) => t.ms === 400).length, 0, 'no delayed clean-up timer');
  assert.equal(p.removed.length, 1, 'the dots are removed at once');
}

// 8) The card is not built yet when the row sets up (the first build comes after _bootSetup): it counts as pending.
{
  const p = page({ built: false });
  p.row._bootSetup();
  assert.ok(p.booted(), 'not built yet: the cover waits for the list');
  p.win._casoraNPPhoneDrawn = true;
  p.fire('casora-np-phone-drawn');
  assert.ok(!p.booted(), 'built later: opens on the drawn signal');
}

// 8b) The card element exists but the template has not rendered into it yet (no data-casora-np): pending.
{
  const p = page({ card: 'unbuilt' });
  p.row._bootSetup();
  assert.ok(p.booted(), 'card not rendered yet: the cover waits for the list');
  p.win._casoraNPPhoneDrawn = true;
  p.fire('casora-np-phone-drawn');
  assert.ok(!p.booted(), 'rendered later: opens on the drawn signal');
}

// 9) A card the row does not show (disabled or deferred, so null in _cards): no wait.
{
  const p = page({ card: 'null' });
  p.row._bootSetup();
  assert.ok(!p.booted(), 'card not on the page: no cover from the list');
}

// 9b) Module 09 is not there and all modules are loaded: the list can never come, so the cover does not wait for it.
// The loader finishing (casora-local-loaded) opens the cover at once, not at BOOT_MAX_MS.
{
  const p = page({ npSoft: false, loaded: false });
  p.row._bootSetup();
  assert.ok(p.booted(), 'loader still starting: the cover is up');
  p.win._casoraLocalLoaded = true;
  p.fire('casora-local-loaded');
  assert.ok(!p.booted(), 'loader done, no module 09: the cover opens at casora-local-loaded');
}

// 10) Module 09's own mount() sets the flag and fires the event at its first phone render, also for an empty list,
// and only once. Run as written in 09 (vm), with a DOM stand-in that answers every lookup with an empty element.
{
  const events = [];
  const el = () => {
    const attrs = new Set();
    const o = {
      style: {}, dataset: {}, children: [], isConnected: true, parentNode: null, shadowRoot: null, localName: 'div',
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute: (n) => attrs.add(n), hasAttribute: (n) => attrs.has(n), removeAttribute: (n) => attrs.delete(n),
      toggleAttribute: (n, on) => (on ? attrs.add(n) : attrs.delete(n)), addEventListener() {}, removeEventListener() {},
      appendChild(c) { o.children.push(c); return c; }, removeChild() {}, remove() {}, focus() {}, innerHTML: '',
      attachShadow() { o.shadowRoot = el(); return o.shadowRoot; }, querySelector: () => el(), querySelectorAll: () => [],
      getElementById: () => el(), getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
      contains: () => false, insertBefore(c) { return o.appendChild(c); },
    };
    return o;
  };
  const win = { addEventListener() {}, removeEventListener() {}, dispatchEvent: (e) => events.push(e.type),
    matchMedia: () => ({ matches: false }), innerWidth: 393, _casoraSoft: () => true,
    _casoraNP: () => [], localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  win.window = win;
  const hass = { states: {} };
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ({ hass }), querySelectorAll: () => [],
    createElement: () => el(), body: el(), addEventListener() {} }, setTimeout: () => 0, setInterval: () => 0,
    clearInterval() {}, clearTimeout() {}, requestAnimationFrame: (f) => f(), CustomEvent: class { constructor(t) { this.type = t; } },
    Event: class { constructor(t) { this.type = t; } }, console });
  vm.runInContext(nps, ctx);
  const M = win._casoraNPSoft;
  assert.equal(typeof M.mount, 'function', '09 exposes mount');
  const cardEl = () => { const hc = el(); const card = el(); card.shadowRoot = { querySelector: (s) => (s === 'ha-card' ? hc : null), getElementById: () => null, appendChild() {} }; return card; };
  M.mount(cardEl(), { template: 'casora_mobile_now_playing', variables: {} }, 'phone');
  assert.equal(win._casoraNPPhoneDrawn, true, 'first phone render sets the flag, also for an empty list');
  assert.deepEqual(events, ['casora-np-phone-drawn'], 'and fires the event once');
  M.mount(cardEl(), { template: 'casora_mobile_now_playing', variables: {} }, 'phone');
  assert.deepEqual(events, ['casora-np-phone-drawn'], 'a second phone render does not fire it again');
}

console.log('boot_wait_now_playing: ok');
