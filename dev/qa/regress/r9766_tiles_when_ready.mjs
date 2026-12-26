// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/smart-row.js#disconnectedCallback
// Page load: the tiles of a row were built, but stayed paused at opacity 0 until the browser was idle (at most 0.5 s;
// it never is while the modules start) and then faded in for 0.4 s: over a second of waiting for tiles that were there.
// Expected: on a page load the tiles show as soon as they are built and sorted, without an entrance; a room change
// keeps its entrance. Here the browser never reports idle, so a row that waits for it never shows. Nothing is saved.
import { open, casoraDashboard, check, need, finish, usePage, BASE } from './lib.mjs';

const dash = await casoraDashboard((d) => d.url === (process.env.CASORA_QA_DASH || 'qa-arbeit')) || await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard', dash);

// The tiles in view of every row: shown (no opacity 0 above them), still paused, entrance seen since the last reset.
const init = () => {
  const idle = window.requestIdleCallback;
  window.requestIdleCallback = () => 0;
  window.__idleBack = () => { window.requestIdleCallback = idle; };
  window.__entrance = 0; window.__moved = 0; window.__shown = false;
  const rows = () => [...(window._casoraSmartRows || [])].filter((r) => r.isConnected);
  window.__tiles = () => rows().flatMap((r) => (r._wrappers || []).map((w) => {
    const card = w.firstElementChild;
    const ha = card && card.localName === 'button-card' && card.shadowRoot && card.shadowRoot.querySelector('ha-card');
    const b = w.getBoundingClientRect();
    if (!ha || !b.width || !b.height || b.right <= 0 || b.left >= innerWidth || b.bottom <= 0 || b.top >= innerHeight) return null;
    const an = ha.getAnimations().filter((a) => /^casoraFadeIn/.test(a.animationName || ''));
    return { ha, w, order: w.style.order, shown: ha.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      moving: an.some((a) => a.playState === 'running') };
  }).filter(Boolean));
  const last = new Map();
  const frame = () => {
    for (const t of window.__tiles()) {
      if (t.moving) window.__entrance++;
      if (!window.__shown && t.shown && last.has(t.w) && last.get(t.w) !== t.order) window.__moved++;
      if (t.shown) last.set(t.w, t.order);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

const cases = [['tablet', dash.url, { width: 1280, height: 800, touch: true }]];
if (dash.phone) cases.push(['phone', dash.phone.url, { width: 393, height: 852, mobile: true, touch: true }]);
for (const [name, url, size] of cases) {
  const { page, context } = await open(size);
  usePage(page);
  await context.addInitScript(init);
  await page.goto(`${BASE}/${url}/${dash.config.views[0].path || '0'}`, { waitUntil: 'commit' });
  const shown = await page.waitForFunction(() => { const t = window.__tiles && window.__tiles(); return t && t.length >= 2 && t.every((x) => x.shown); },
    null, { timeout: 25000, polling: 100 }).then(() => true, () => false);
  await check(`${name}: the tiles show although the browser is never idle`, shown, await page.evaluate(() => window.__tiles().map((t) => t.shown)));
  const r = await page.evaluate(() => { window.__shown = true; return { entrance: window.__entrance, moved: window.__moved }; });
  await check(`${name}: no entrance on a page load`, r.entrance === 0, r);
  await check(`${name}: no tile changed its place after it showed`, r.moved === 0, r);
  if (name !== 'tablet') continue;
  const tiles = (x) => (!x || typeof x !== 'object' ? 0 : (/smart-row/.test(x.type || '') ? (x.cards || []).length : 0)
    + Object.values(x).reduce((n, y) => n + tiles(y), 0));
  const room = (dash.config.views || []).slice(1).find((v) => v.path && tiles(v) > 1);
  await need('a room with tiles', room);
  await page.evaluate((p) => { window.__idleBack(); window.__entrance = 0; history.pushState(null, '', p); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, `/${url}/${room.path}`);
  const seen = await page.waitForFunction(() => window.__entrance > 0, null, { timeout: 15000, polling: 100 }).then(() => true, () => false);
  await check('a room change keeps its entrance', seen);
  await page.waitForTimeout(1500);
  await page.evaluate((p) => { window.__entrance = 0; history.pushState(null, '', p); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, `/${url}/${dash.config.views[0].path || '0'}`);
  const back = await page.waitForFunction(() => window.__entrance > 0, null, { timeout: 15000, polling: 100 }).then(() => true, () => false);
  await check('back on Home the entrance is there too', back);
}
await finish();
