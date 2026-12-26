// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/smart-row.js#disconnectedCallback,_init,casora-smart-row
// Page load: the tiles of a row were built, but stayed paused at opacity 0 until the browser was idle (at most 0.5 s;
// it never is while the modules start) and then faded in for 0.4 s: over a second of waiting for tiles that were there.
// Expected: on a page load the tiles show as soon as they are built and sorted, without an entrance; a room change
// keeps its entrance. Here the browser never reports idle, so a row that waits for it never shows. Nothing is saved.
// Also: no tile of a sorted row is visible before its first sort, and the dashboard URL works without a view path.
import { open, casoraDashboard, check, need, finish, usePage, BASE } from './lib.mjs';

const dash = await casoraDashboard((d) => d.url === (process.env.CASORA_QA_DASH || 'qa-arbeit')) || await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard', dash);
await need('phone dashboard (-mobile) next to it', dash.phone);

// The first view's path of a dashboard config ('0' when HA gives the view no path).
const firstView = (d) => d.config.views[0].path || '0';
// Configured tiles of a dashboard config: the cards of every casora-smart-row in it.
const configuredTiles = (x) => (!x || typeof x !== 'object' ? 0 : (/smart-row/.test(x.type || '') ? (x.cards || []).length : 0)
  + Object.values(x).reduce((n, y) => n + configuredTiles(y), 0));

// The tiles in view of every row: shown (no opacity 0 above them), still paused, entrance seen since the last reset.
// unsorted: a tile of a sorted row whose wrapper has no style.order yet, i.e. it was shown before the first sort.
const init = () => {
  const idle = window.requestIdleCallback;
  window.requestIdleCallback = () => 0;
  window.__idleBack = () => { window.requestIdleCallback = idle; };
  window.__entrance = 0; window.__unsorted = 0; window.__sortedShown = 0;
  const rows = () => [...(window._casoraSmartRows || [])].filter((r) => r.isConnected);
  window.__tiles = () => rows().flatMap((r) => (r._wrappers || []).map((w) => {
    const card = w.firstElementChild;
    const ha = card && card.localName === 'button-card' && card.shadowRoot && card.shadowRoot.querySelector('ha-card');
    const b = w.getBoundingClientRect();
    if (!ha || !b.width || !b.height || b.right <= 0 || b.left >= innerWidth || b.bottom <= 0 || b.top >= innerHeight) return null;
    const an = ha.getAnimations().filter((a) => /^casoraFadeIn/.test(a.animationName || ''));
    return { ha, w, shown: ha.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      moving: an.some((a) => a.playState === 'running'), unsorted: !!r._sortEnabled && w.style.order === '' };
  }).filter(Boolean));
  const frame = () => {
    for (const t of window.__tiles()) {
      if (t.moving) window.__entrance++;
      if (t.shown && t.unsorted) window.__unsorted++;
      if (t.shown && !t.unsorted) window.__sortedShown++;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

// Goes to another path in the open page and waits until the entrance there has played out (no tile moving).
async function goTo(page, path) {
  await page.evaluate((p) => { window.__idleBack(); window.__entrance = 0; history.pushState(null, '', p); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, path);
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 15000, polling: 100 }).then(() => true, () => false);
  const seen = await wait(() => window.__entrance > 0);
  const ended = seen && await wait(() => window.__tiles().length > 0 && !window.__tiles().some((t) => t.moving));
  return { seen, ended };
}

const phoneSize = { width: 393, height: 852, mobile: true, touch: true };
const tabletSize = { width: 1280, height: 800, touch: true };
const cases = [
  { name: 'tablet', url: `${BASE}/${dash.url}/${firstView(dash)}`, size: tabletSize, room: true },
  { name: 'tablet without view path', url: `${BASE}/${dash.url}`, size: tabletSize },
  { name: 'phone', url: `${BASE}/${dash.phone.url}/${firstView(dash.phone)}`, size: phoneSize },
];
for (const c of cases) {
  const { page, context } = await open(c.size);
  usePage(page);
  await context.addInitScript(init);
  await page.goto(c.url, { waitUntil: 'commit' });
  const shown = await page.waitForFunction(() => { const t = window.__tiles && window.__tiles(); return t && t.length >= 2 && t.every((x) => x.shown); },
    null, { timeout: 60000, polling: 100 }).then(() => true, () => false);
  await check(`${c.name}: the tiles show although the browser is never idle`, shown, await page.evaluate(() => window.__tiles().map((t) => t.shown)));
  const r = await page.evaluate(() => ({ entrance: window.__entrance, unsorted: window.__unsorted, sortedShown: window.__sortedShown }));
  await check(`${c.name}: no entrance on a page load`, r.entrance === 0, r);
  await check(`${c.name}: no tile of a sorted row was shown before its first sort`, r.unsorted === 0 && r.sortedShown > 0, r);
  if (!c.room) continue;
  const room = (dash.config.views || []).slice(1).find((v) => v.path && configuredTiles(v) > 1);
  await need('a room with tiles', room);
  const toRoom = await goTo(page, `/${dash.url}/${room.path}`);
  await check('a room change keeps its entrance', toRoom.seen);
  await check('a room change: the entrance ends', toRoom.ended);
  const toHome = await goTo(page, `/${dash.url}/${firstView(dash)}`);
  await check('back on Home the entrance is there too', toHome.seen);
  await check('back on Home: the entrance ends', toHome.ended);
}
await finish();
