// layout-offsets.js keeps the sidebar and --casora-extras-h (the cards under the tile row).
// Expected: tile rows come from the registry (window._casoraSmartRows) with zero full page walks; without the
// registry one walk per pass; the extras height is the card plus its margins; the observer watches the tile row,
// its column and the page; a tile row that shows up late is polled (250 ms, 20 times at most) and the poll stops
// once it is found; phone portrait watches nothing.
//   node dev/unit/layout_offsets_registry.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/layout-offsets.js', import.meta.url), 'utf8');

// One tile row in a column, a card under it (60 px high, margins 8 and 12 px): extras = 80 px.
function load({ portrait = false, registry = true } = {}) {
  let walks = 0;
  const props = {}, observed = [], ROs = [], timers = [], ivs = [], cleared = [], frames = [], listeners = {};
  const card = { localName: 'div', isConnected: true, parentElement: null, children: [], _h: 60,
    getBoundingClientRect() { return { width: 800, height: this._h, top: 0, bottom: this._h, left: 0, right: 800 }; },
    _cs: { display: 'block', visibility: 'visible', marginTop: '8px', marginBottom: '12px' } };
  const row = { localName: 'casora-smart-row', isConnected: true, _scrollMode: false, parentElement: null,
    getBoundingClientRect: () => ({ width: 800, height: 120, top: 0, bottom: 120, left: 0, right: 800 }) };
  const col = { localName: 'div', parentElement: null, children: [row, card] };
  row.parentElement = col; card.parentElement = col;
  const html = { style: { setProperty: (k, v) => { props[k] = v; } } };
  const document = {
    documentElement: html, body: null, readyState: 'complete',
    querySelector: () => null,
    querySelectorAll: (sel) => { if (sel === '*') { walks++; return [row, col, card]; } return []; },
    addEventListener() {},
  };
  const window = {
    innerWidth: 1440, innerHeight: 900,
    matchMedia: () => ({ matches: portrait }),
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
    _casoraSmartRows: registry ? new Set([row]) : undefined,
  };
  class RO { constructor(cb) { this.cb = cb; ROs.push(this); } observe(el) { observed.push(el); } disconnect() {} }
  const ctx = vm.createContext({
    window, document, ResizeObserver: RO, MutationObserver: class { observe() {} },
    getComputedStyle: (el) => (el && el._cs) || { display: 'block', visibility: 'visible', marginTop: '0', marginBottom: '0' },
    requestAnimationFrame: (f) => frames.push(f),
    setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, clearTimeout() {},
    setInterval: (f) => { ivs.push(f); return ivs.length; },
    clearInterval: (id) => cleared.push(id),
    Promise, Math, parseFloat, isNaN,
  });
  vm.runInContext(src, ctx);
  const flush = () => new Promise((r) => setImmediate(r)); // the one-walk memo lasts until the next microtask
  return {
    window, row, card, col, html, props, observed, ROs, ivs, cleared, listeners, flush,
    walks: () => walks,
    runTimers: (ms) => { for (const [f, t] of timers.filter(([, t]) => t === ms)) f(); },
    async pass() {
      listeners.resize.forEach((f) => f());
      while (frames.length) frames.shift()();
      await flush();
    },
  };
}

// 1. From the registry: no page walk, the extras height from the card and its margins, the watch on row, column and page.
{
  const p = load();
  p.runTimers(200);
  assert.equal(p.props['--casora-extras-h'], '80px', 'card 60 px + margins 8 and 12');
  assert.ok([p.row, p.col, p.html].every((el) => p.observed.includes(el)), 'tile row, its column and the page are watched');
  for (let i = 0; i < 5; i++) await p.pass();
  assert.equal(p.walks(), 0, 'rows from the registry: no page walk');
  // The card grows: the observer on the column calls back, the height follows one frame later.
  p.card._h = 100;
  p.ROs[0].cb();
  await p.pass();
  assert.equal(p.props['--casora-extras-h'], '120px', 'a card that grows is followed');
  assert.equal(p.walks(), 0);
}

// 2. Without the registry (older scripts): the rows are found in one walk per pass.
{
  const p = load({ registry: false });
  p.runTimers(200);
  assert.equal(p.props['--casora-extras-h'], '80px');
  await p.flush();
  for (let i = 0; i < 3; i++) {
    const before = p.walks();
    await p.pass();
    assert.equal(p.walks() - before, 1, `pass ${i + 1}: one walk`);
  }
}

// 3. A tile row that is not there yet: polled every 250 ms, stopped once it is found.
{
  const p = load();
  p.window._casoraSmartRows.clear();
  p.runTimers(200);
  assert.equal(p.props['--casora-extras-h'], '0px', 'no tile row: no extras');
  const poll = p.ivs.length; // the sidebar poll came first, the extras poll is the last one started at 200 ms
  for (let i = 0; i < 3; i++) p.ivs[poll - 1]();
  assert.ok(!p.cleared.includes(poll), 'still polling while the row is missing');
  p.window._casoraSmartRows.add(p.row);
  p.ivs[poll - 1]();
  assert.ok(p.cleared.includes(poll), 'poll stops once the row is found');
  assert.equal(p.props['--casora-extras-h'], '80px');
}

// 4. The poll gives up after 20 tries.
{
  const p = load();
  p.window._casoraSmartRows.clear();
  p.runTimers(200);
  const poll = p.ivs.length;
  for (let i = 0; i < 19; i++) p.ivs[poll - 1]();
  assert.ok(!p.cleared.includes(poll), 'the 19th try is still polled');
  p.ivs[poll - 1]();
  assert.ok(p.cleared.includes(poll), 'stops at the 20th try');
}

// 5. Phone portrait: no extras, nothing watched, no poll for the tile row (the sidebar poll stays).
{
  const p = load({ portrait: true });
  p.runTimers(200);
  assert.equal(p.props['--casora-extras-h'], undefined);
  assert.equal(p.observed.length, 0, 'nothing observed');
  assert.equal(p.ivs.length, 1, 'only the sidebar poll');
}

// 6. Into a room without tiles: the last room's extra cards no longer count.
{
  const p = load();
  p.runTimers(200);
  assert.equal(p.props['--casora-extras-h'], '80px');
  p.listeners['location-changed'].forEach((f) => f({})); // a listener always gets an event
  p.window._casoraSmartRows.clear();
  p.runTimers(400);
  assert.equal(p.props['--casora-extras-h'], '0px', 'a room without tiles has no extras');
}

console.log('ok layout_offsets_registry');
