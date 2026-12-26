// Page load: a tile is released before the theme's variables arrive, so its height changes after it shows. HA's
// default "transition: all" on ha-card would glide that change (200 px to 160 px, the tiles move 40 px). On a page
// load the release sets "transition: none" on each tile's ha-card; when the page load ends that inline value goes
// again, but only if it is still ours. A room change keeps HA's transition.
//   node dev/unit/tile_page_load_glide.mjs
// @deckt: custom_components/casora/scripts/smart-row.js#_init,_endPageLoad,casora-smart-row
import fs from 'node:fs';
import assert from 'node:assert/strict';

const HA_DEFAULT = 'all 0.3s';

// Just enough DOM for the row's build: an element with inline style, children and a shadow root.
class Style {
  setProperty(n, v) { this[n] = v; }
  removeProperty(n) { const old = this[n] ?? ''; delete this[n]; return old; }
  getPropertyValue(n) { return this[n] ?? ''; }
}
class El {
  constructor(tag = 'div') {
    this.localName = tag; this.style = new Style(); this.dataset = {}; this.children = [];
    this.firstElementChild = null; this.shadowRoot = null; this._attrs = new Set(); this._q = {};
    this.isConnected = true; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  appendChild(c) { this.children.push(c); this.firstElementChild ??= c; return c; }
  insertBefore(c) { return this.appendChild(c); }
  set innerHTML(v) { this.children = []; this.firstElementChild = null; }
  get innerHTML() { return ''; }
  setAttribute(n) { this._attrs.add(n); }
  hasAttribute(n) { return this._attrs.has(n); }
  removeAttribute(n) { this._attrs.delete(n); }
  toggleAttribute(n, on) { if (on) this._attrs.add(n); else this._attrs.delete(n); }
  addEventListener() {} removeEventListener() {} remove() {} focus() {}
  querySelector(s) { return this._q[s] ?? null; }
  querySelectorAll() { return []; }
  getElementById() { return null; }
  contains() { return false; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  get clientWidth() { return 0; } get scrollWidth() { return 0; }
  get offsetWidth() { return 0; } get offsetHeight() { return 0; }
  scrollTo() {}
  attachShadow() { this.shadowRoot = new El('shadow-root'); return this.shadowRoot; }
}

// A tile as the theme leaves it: a button-card whose shadow root holds HA's ha-card with HA's default transition
// (a stylesheet value: the inline style sits above it, removing the inline style shows it again).
const tile = () => {
  const ha = new El('ha-card');
  const card = new El('button-card');
  card.shadowRoot = new El('shadow-root');
  card.shadowRoot._q['ha-card'] = ha;
  ha.haDefault = HA_DEFAULT;
  return { card, ha };
};
const computedTransition = (ha) => ha.style.transition ?? ha.haDefault;

// One page: its own module state (pageLoad, loadPath) and its own virtual clock.
function page({ loaded }) {
  const timers = [];
  const idle = [];
  let now = 0;
  const win = {
    addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }), innerWidth: 1280,
    location: { pathname: '/casora/home' }, _casoraLocalLoaded: loaded,
    requestIdleCallback: (fn) => { idle.push(fn); return 0; },
    loadCardHelpers: async () => ({ createCardElement: () => tile().card }),
  };
  const sandbox = {
    window: win,
    document: { body: null, addEventListener() {}, documentElement: new El('html'), createElement: (t) => new El(t) },
    customElements: { define: (n, c) => { sandbox.RowClass = c; }, get: () => null, whenDefined: () => new Promise(() => {}) },
    HTMLElement: class extends El {},
    getComputedStyle: () => ({ display: 'block', overflowX: 'auto', scrollPaddingLeft: '0px', getPropertyValue: () => '' }),
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    setTimeout: (fn, ms = 0) => { timers.push({ fn, at: now + ms }); return timers.length; },
    clearTimeout() {},
    ResizeObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    performance: { now: () => now }, Date: { now: () => now },
    Event: class { constructor(t) { this.type = t; } }, CustomEvent: class { constructor(t) { this.type = t; } },
  };
  new Function(...Object.keys(sandbox), fs.readFileSync(new URL('../../custom_components/casora/scripts/smart-row.js', import.meta.url), 'utf8'))(...Object.values(sandbox));
  assert.ok(sandbox.RowClass, 'casora-smart-row defined');
  // Lets the awaited steps of the build run before the next timer fires.
  const settle = () => new Promise((r) => setImmediate(r));
  // Runs the timers due up to `until` in order of their time.
  const drive = async (until = Infinity) => {
    for (;;) {
      await settle();
      timers.sort((a, b) => a.at - b.at);
      if (!timers.length || timers[0].at > until) return;
      const t = timers.shift();
      now = Math.max(now, t.at);
      t.fn();
    }
  };
  const drainIdle = () => { while (idle.length) idle.shift()(); };
  // A row built the way the page builds it: connected, two tiles, registered as connectedCallback does.
  const row = new sandbox.RowClass();
  row.isConnected = true;
  row._hass = { states: {} };
  row.setConfig({ cards: [{ type: 'custom:button-card' }, { type: 'custom:button-card' }] });
  win._casoraSmartRows = new Set([row]);
  return { row, drive, drainIdle, win, now: () => now };
}

// A page load: the build runs while the page is still loading. Tiles are released with no transition, and the
// inline value goes once the page load has ended (SETTLE_MS after the loader is done).
{
  const p = page({ loaded: true });
  const build = p.row._init();
  await p.drive(9000);
  await build;
  const has = p.row._wrappers.map((w) => w.firstElementChild.shadowRoot.querySelector('ha-card'));
  assert.equal(p.row._noEntrance, true, 'page load: the tiles are released without an entrance');
  for (const ha of has) assert.equal(ha.style.transition, 'none', 'page load: the tile has no transition when released');

  // The theme sets its own value before the page load ends: that value stays.
  has[0].style.transition = 'opacity 1s';
  await p.drive(10000);
  assert.equal(p.now(), 10000, 'the page load ends after SETTLE_MS');
  assert.equal(has[0].style.transition, 'opacity 1s', 'a value the theme set meanwhile is not removed');
  assert.equal(has[1].style.transition, undefined, 'after the page load the inline value is gone');
  assert.equal(computedTransition(has[1]), HA_DEFAULT, 'after the page load the tile has HA default transition again');
}
console.log('ok page load: no transition, gone after the page load');

// A room change (the page load is over before the row builds): HA's transition stays, nothing is set.
{
  const p = page({ loaded: true });
  await p.drive(10000);
  const build = p.row._init();
  await p.drive();
  p.drainIdle();
  await p.drive();
  await build;
  const has = p.row._wrappers.map((w) => w.firstElementChild.shadowRoot.querySelector('ha-card'));
  assert.notEqual(p.row._noEntrance, true, 'room change: the tiles keep their entrance');
  for (const ha of has) assert.notEqual(ha.style.transition, 'none', 'room change: no transition is set on the tile');
  for (const ha of has) assert.equal(computedTransition(ha), HA_DEFAULT, 'room change: HA default transition');
}
console.log('ok room change: never sets it');

// The row leaves the page (room change) before the page load ended: window._casoraSmartRows no longer holds it, so
// endPageLoad would never reach it. Its tiles keep no inline transition, and the cached view comes back with HA's.
{
  const p = page({ loaded: true });
  const build = p.row._init();
  await p.drive(9000);
  await build;
  const has = p.row._wrappers.map((w) => w.firstElementChild.shadowRoot.querySelector('ha-card'));
  assert.equal(has[0].style.transition, 'none', 'page load: the tile has no transition when released');
  p.row.disconnectedCallback();
  for (const ha of has) assert.notEqual(ha.style.transition, 'none', 'left before the page load ended: no transition is left on the tile');
  for (const ha of has) assert.equal(computedTransition(ha), HA_DEFAULT, 'left before the page load ended: HA default transition');
  await p.drive(10000);
  for (const ha of has) assert.equal(computedTransition(ha), HA_DEFAULT, 'still HA default transition after the page load ended');
}
console.log('ok left before the page load ended: transition back');
console.log('tile_page_load_glide: ok');
