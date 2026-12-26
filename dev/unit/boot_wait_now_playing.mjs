// The phone's first load covers the Home row until the now-playing list is drawn (smart-row.js, _bootSetup).
//   node dev/unit/boot_wait_now_playing.mjs
// Before this, the cover opened before 09-weich-wiedergabe.js drew the list, so the tiles below jumped down ~141 px
// in about one of three loads. Expected: the cover waits while the row's casora_mobile_now_playing card is not drawn
// yet or plays something, until module 09 reports its first phone render (window._casoraNPPhoneDrawn and the event
// casora-np-phone-drawn); no wait with nothing playing, another design or no such card; BOOT_MAX_MS stays the upper
// limit. The cover opens without a fade: no casora-boot-out attribute, the dots go at once.
// The card is shaped like a dashboard card (template and media_player_1, no cfg). Its attributes are the ones the
// template sets, read from the template source, so a rename there fails this test.
// @deckt: custom_components/casora/scripts/smart-row.js#_bootSetup,_bootRelease,_bootCheck,casora-smart-row
import fs from 'node:fs';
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

// Real-like stand-in for the list helper: it reads the card's own media_player flags, as the template's cfg does.
const realNP = (states, V) => Object.keys(V).filter((k) => /^show_media_player_\d+$/.test(k) && V[k])
  .map((k) => V[k.replace('show_', '')]).filter((e) => e && states[e] && states[e].state === 'playing')
  .map((e) => ({ key: e }));

// A page for each case. The NP card is built, rendered and playing unless the case says otherwise.
function page({ soft = true, nowPlaying = true, slim = true, built = true, card = 'rendered', playing = true, cards = null } = {}) {
  const timers = [], listeners = {};
  const win = {
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); }, removeEventListener() {},
    dispatchEvent() {}, matchMedia: () => ({ matches: false }), innerWidth: 393,
    requestIdleCallback: () => 0, _casoraSoft: () => soft, _casoraNP: realNP,
    _casoraHomeSlim: slim, _casoraLocalLoaded: true,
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

  const states = { 'media_player.qa': { state: playing ? 'playing' : 'idle' } };
  const npCfg = { template: 'casora_mobile_now_playing', variables: { media_player_1: 'media_player.qa' } };
  const cfgs = cards || [
    { type: 'custom:casora-filter-overlay' },
    { type: 'custom:button-card', template: 'casora_mobile_header' },
    ...(nowPlaying ? [{ type: 'custom:button-card', ...npCfg }] : []),
    { type: 'custom:casora-smart-row' },
  ];
  // The element as the template leaves it: connected, rendered (data-casora-np) and, with nothing playing, empty.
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
    _config: { cards: cfgs }, _hass: { states },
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

// 9) A card the row does not show (disabled or deferred, so null in _cards): no wait.
{
  const p = page({ card: 'null' });
  p.row._bootSetup();
  assert.ok(!p.booted(), 'card not on the page: no cover from the list');
}

// 10) Module 09 reports its first phone render, also for an empty list, with the flag and the event.
assert.ok(nps.includes('window._casoraNPPhoneDrawn = true;') && nps.includes("new Event('casora-np-phone-drawn')"),
  '09 sets the flag and fires the event');
assert.ok(/\n\s*discover\(\);\n[\s\S]*\[600, 5000\]/.test(nps), '09 runs discover() at once, before the 600/5000 ms passes');

console.log('boot_wait_now_playing: ok');
