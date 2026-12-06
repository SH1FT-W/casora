// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/03-popups.js#deep,brandSweep,P.open custom_components/casora/scripts/local/05-standard-medien.js#deep,measure,P.open
// Opening or closing a popup must not walk the page outside the popup: no querySelectorAll('*') on a root (the
// document or a shadow root) that is neither the popup host nor inside it. Before: every open walked document.body
// and the whole HA tree about ten times (media split-height `measure` at 1.2/3/6 s, `brandSweep` at 0.3/1/2.5/5 s,
// each 3-6 whole walks). Searches for something inside the popup start at the popup, like core's alignCols/deepAll.
//
// What counts, no list of function names:
//  - BY CAUSE: a call counts only in "popup context": synchronously inside casoraPopup.open/close, or inside a
//    setTimeout callback that was set in popup context (a timer set by such a timer is in context too). Idle timers
//    the popup did not start (clock guard, drawer ticker, idle-return poll) are never in context.
//  - ON ROOTS: a call counts only when `this` is a Document or a ShadowRoot outside the open popup. A call on one
//    element (the popup head's `_tileWord` reads the opening tile's #state node) is not a walk. A walk that starts at
//    document.body still counts: its recursion goes through shadow roots.
//  - NOT FOLLOWED: work that goes on outside a timer callback (a fetch's .then, an observer, requestAnimationFrame,
//    setInterval). brandSweep's finished icon fetch re-sweeps the whole tree that way, once per new brand domain; this
//    test cannot see it.
// The updates popup is not opened here: its update-row sweep and brand sweep still search the whole HA tree,
// because the same list also renders in the compact tile outside any popup.
//
// Timing: the popup's delayed timers run up to 6 s after open. Instead of sleeping that long, the test notes
// every setTimeout set in popup context and waits until each of them has fired; then the call counter must stay
// unchanged for a short quiet time (stable()).
import { open, casoraDashboard, dashboard, check, need, stable, finish } from './lib.mjs';

const d = await casoraDashboard((x) => /casora_badge_energy_group|casora_room/.test(JSON.stringify(x.config.views || [])));
await need('Casora-Dashboard', d, null);
const views = (d.config.views || []).map((v, i) => v.path || String(i));
const view = views.includes('woonkamer') ? 'woonkamer' : views[1];
await need('Dashboard mit Raum-Ansicht', view, views);

const { page, context } = await open({ width: 1440, height: 900, theme: 'Casora' });
await context.addInitScript(() => {
  const Q = window.__qa = { ctx: 0, phase: 'idle', log: [], t: { set: 0, done: 0 } };
  Error.stackTraceLimit = 40;
  const inside = (n) => {
    const p = window.casoraPopup; const hosts = [p && p.element, p && p.shown].filter(Boolean);
    for (let k = 0; n && k < 200; k++) { if (hosts.includes(n)) return true; n = n.parentNode || n.host; }
    return false;
  };
  for (const P of [Document.prototype, Element.prototype, DocumentFragment.prototype]) {
    const q = P.querySelectorAll;
    P.querySelectorAll = function (s) {
      if (s === '*' && Q.ctx > 0 && (this.nodeType === 9 || this instanceof ShadowRoot) && !inside(this)) {
        const fr = (new Error().stack || '').split('\n').slice(2).map((x) => x.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+/g, '').replace(/\?[^:)]*/g, ''));
        Q.log.push({ phase: Q.phase, stack: fr });
      }
      return q.call(this, s);
    };
  }
  // Timers set in popup context: counted when they fire or are cleared (a debounce that is cleared never fires).
  const st = window.setTimeout, ct = window.clearTimeout, live = new Set();
  window.setTimeout = function (f, ...a) {
    let id;
    if (Q.ctx > 0 && typeof f === 'function') {
      Q.t.set++; const g = f;
      f = function () { live.delete(id); Q.ctx++; try { return g.apply(this, arguments); } finally { Q.ctx--; Q.t.done++; } };
      id = st.call(this, f, ...a); live.add(id);
      return id;
    }
    return st.call(this, f, ...a);
  };
  window.clearTimeout = function (id) {
    if (live.delete(id)) Q.t.done++;
    return ct.call(this, id);
  };
});

await dashboard(page, d.url + '/' + view);
await page.waitForTimeout(4000); // start-up timers after loading are over

// casoraPopup.open/close entered: popup context (ctx), in which calls count and timers are noted.
await page.evaluate(() => {
  const P = window.casoraPopup, Q = window.__qa;
  for (const [name, phase] of [['open', 'open'], ['close', 'close']]) {
    const o = P[name];
    P[name] = function () {
      Q.phase = phase; Q.ctx++;
      try { return o.apply(this, arguments); } finally { Q.ctx--; }
    };
  }
});

const roots = await page.evaluate(() => { let n = 1; (function w(r) { r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) { n++; w(e.shadowRoot); } }); })(document); return n; });
const TRIG = { energy: 'casora_badge_energy_group', light: 'casora_light', climate: 'casora_thermostat' };

// Waits until every timer set in popup context has fired and the call counter is quiet. Open always sets
// timers (the media and brand wrappers); none noted means the recorder missed open, and the check fails.
const settle = async (what, mustSet) => {
  const ran = await page.waitForFunction((m) => (!m || window.__qa.t.set > 0) && window.__qa.t.done >= window.__qa.t.set,
    mustSet, { timeout: 15000 }).then(() => true, () => false);
  await need(`${what}: its timers have run`, ran, await page.evaluate(() => window.__qa.t));
  await stable(page, () => window.__qa.log.length, null, { max: 3000, quiet: 700 });
};
const outside = (phase) => page.evaluate((phase) => {
  const named = (f) => !/^(walk|deep) /.test(f);
  return window.__qa.log.filter((e) => e.phase === phase).map((e) => e.stack.filter(named).slice(0, 2).join(' < '));
}, phase);
const label = (what, calls) => `${what}: no call outside the popup (${calls.length}; ${(calls.length / roots).toFixed(1)} walks of ${roots} shadow roots)`;

for (const kind of Object.keys(TRIG)) {
  const at = await page.evaluate((tpl) => { const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes(tpl) && x.getBoundingClientRect().width > 20);
    if (!b) return null; b.scrollIntoView({ block: 'center', inline: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, TRIG[kind]);
  await need(`${kind}: tile on the view`, at, view);
  await page.evaluate(() => { const Q = window.__qa; Q.log.length = 0; Q.t.set = Q.t.done = 0; });
  await page.waitForTimeout(300);
  await page.mouse.click(at.x, at.y);
  const shown = await page.waitForFunction(() => !!(window.casoraPopup && window.casoraPopup.surface), null, { timeout: 8000 }).then(() => true, () => false);
  await need(`${kind}: popup opens`, shown, null);
  await settle(`${kind} open`, true);
  const o = await outside('open');
  await check(label(`${kind} open`, o), o.length === 0, [...new Set(o)].slice(0, 6));

  await page.evaluate(() => { const Q = window.__qa; Q.t.set = Q.t.done = 0; window.casoraPopup.close(); });
  await settle(`${kind} close`, false);
  const c = await outside('close');
  await check(label(`${kind} close`, c), c.length === 0, [...new Set(c)].slice(0, 6));
}

await finish();
