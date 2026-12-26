// The phone's first load covers the Home row until the now-playing list is drawn (smart-row.js, _bootSetup).
//   node dev/unit/boot_wait_now_playing.mjs
// Before this, the cover opened before 09-weich-wiedergabe.js drew the list, so the tiles below jumped down ~141 px
// in about one of three loads. Expected: the cover waits while the row holds a casora_mobile_now_playing card, the soft
// design is on and something plays, until module 09 reports its first phone render (window._casoraNPPhoneDrawn and the
// event casora-np-phone-drawn); no wait with nothing playing, another design or no such card; BOOT_MAX_MS stays the
// upper limit. The cover opens without a fade: no casora-boot-out attribute, the dots go at once.
// @deckt: custom_components/casora/scripts/smart-row.js#_bootSetup,_bootRelease,_bootCheck,casora-smart-row
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/smart-row.js', import.meta.url), 'utf8');

// A fresh page for each case: the module's top level runs against these stand-ins.
function page({ soft = true, playing = true, nowPlaying = true, slim = true, loaded = true } = {}) {
  const timers = [], listeners = {};
  const win = {
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); }, removeEventListener() {},
    dispatchEvent() {}, matchMedia: () => ({ matches: false }), innerWidth: 393,
    requestIdleCallback: () => 0, _casoraSoft: () => soft,
    _casoraNP: (states, V) => { win._npCfg = V; return playing ? [{ key: 'p1' }] : []; },
    _casoraHomeSlim: slim, _casoraLocalLoaded: loaded,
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

  const cfg = { show_media_player_1: true, media_player_1: 'media_player.qa' };
  const cards = [
    { type: 'custom:casora-filter-overlay' },
    { type: 'custom:button-card', template: 'casora_mobile_header' },
    ...(nowPlaying ? [{ type: 'custom:button-card', template: 'casora_mobile_now_playing', variables: { cfg } }] : []),
    { type: 'custom:casora-smart-row' },
  ];
  const attrs = new Set();
  const row = Object.create(RowClass.prototype);
  const removed = [];
  Object.assign(row, {
    _config: { cards }, _hass: { states: { 'media_player.qa': { state: playing ? 'playing' : 'idle' } } },
    hasAttribute: (a) => attrs.has(a), setAttribute: (a) => attrs.add(a), removeAttribute: (a) => attrs.delete(a),
    shadowRoot: { querySelectorAll: () => ({ forEach: (fn) => removed.push(fn) }) },
    parentNode: { localName: 'hui-root', lovelace: { config: { views: [{ cards: [{ type: 'custom:casora-mobile-nav' }] }] } } },
    _rowAttrs: attrs,
  });
  const fire = (t) => (listeners[t] || []).forEach((fn) => fn());
  const booted = () => attrs.has('casora-boot');
  return { win, row, timers, listeners, fire, booted, attrs, cfg, removed };
}
const bootMax = (p) => p.timers.find((t) => t.ms === 8000);

// 1) Playing, the list not drawn yet: the cover waits; the drawn signal opens it.
{
  const p = page();
  p.row._bootSetup();
  assert.ok(p.booted(), 'playing and not drawn: the cover is up');
  assert.equal(p.win._npCfg, p.cfg, 'the list is asked with the card\'s variables.cfg');
  p.fire('casora-local-loaded');
  assert.ok(p.booted(), 'the loader being done alone does not open the cover while the list is missing');
  p.win._casoraNPPhoneDrawn = true;
  p.fire('casora-np-phone-drawn');
  assert.ok(!p.booted(), 'after the drawn signal the cover opens');
}

// 2) Nothing playing: no extra wait.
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

// 8) Module 09 reports its first phone render (the list is drawn) with the flag and the event.
const nps = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/09-weich-wiedergabe.js', import.meta.url), 'utf8');
assert.ok(nps.includes("window._casoraNPPhoneDrawn = true;") && nps.includes("new Event('casora-np-phone-drawn')"), '09 sets the flag and fires the event');

console.log('boot_wait_now_playing: ok');
