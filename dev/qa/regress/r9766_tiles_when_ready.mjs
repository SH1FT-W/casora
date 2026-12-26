// @zustand: arbeit
// @parallel: allein   (sets a player's state in Home Assistant for the phone case, restored at the end)
// @deckt: custom_components/casora/scripts/smart-row.js#disconnectedCallback,_init,casora-smart-row
// Page load: the tiles of a row were built, but stayed paused at opacity 0 until the browser was idle (at most 0.5 s;
// it never is while the modules start) and then faded in for 0.4 s: over a second of waiting for tiles that were there.
// Expected: on a page load the tiles show as soon as they are built and sorted, without an entrance; a room change
// keeps its entrance. Here the browser never reports idle, so a row that waits for it never shows. Nothing is saved.
// Phone with a player playing: the now-playing list used to be drawn after the cover had opened, so the tiles below
// jumped down. Expected: the list is drawn before the tiles show, and no tile moves 8 px or more after it showed.
// Also: no tile of a sorted row is visible before its first sort, and the dashboard URL works without a view path.
import { open, casoraDashboard, check, need, finish, usePage, atFinish, BASE } from './lib.mjs';
import { tokens } from '../ws.mjs';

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

// Phone with a player playing (the now-playing list must be drawn before the cover opens, see smart-row.js).
// Five fresh page loads. Tiles are the wrappers under the cover (data-boot-veil); a tile that showed and then moved
// 8 px or more without an order change is a jump. drawnLate: a tile under the cover was already showing when the list was drawn.
const npPlayer = (() => {
  let id = null;
  const walk = (o) => { if (!o || typeof o !== 'object' || id) return; if (Array.isArray(o)) return o.forEach(walk);
    if ([].concat(o.template || []).includes('casora_mobile_now_playing') && o.variables) {
      id = Object.entries(o.variables).find(([k, v]) => /^media_player_\d+$/.test(k) && v)?.[1] || null;
    }
    for (const k in o) walk(o[k]); };
  walk(dash.phone.config);
  return id;
})();
await need('a player on the phone now-playing card', npPlayer);
const { access_token: TK } = await tokens();
const haState = (id, method = 'GET', body) => fetch(BASE + '/api/states/' + id, { method,
  headers: { Authorization: 'Bearer ' + TK, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  .then((r) => (method === 'GET' ? r.json() : r.ok));
const original = await haState(npPlayer);
atFinish(async () => { if (original && original.state) await haState(npPlayer, 'POST', { state: original.state, attributes: original.attributes }); });
await haState(npPlayer, 'POST', { state: 'playing', attributes: { ...(original && original.attributes), friendly_name: 'Wiedergabe QA',
  media_title: 'Titel QA', media_artist: 'Interpret QA', media_duration: 300, media_position: 60,
  media_position_updated_at: new Date().toISOString(), media_content_type: 'music' } });

const jumpsInit = () => {
  window.__jumps = 0; window.__drawnLate = false;
  const base = new Map();
  window.__timeline = [];
  const at = (t) => window.__timeline.push(Math.round(performance.now()) + ' ' + t);
  window.addEventListener('casora-np-phone-drawn', () => {
    at('drawn');
    window.__drawnLate = [...(window._casoraSmartRows || [])].some((r) => (r._wrappers || []).some((w) => w.dataset.bootVeil === '1' && w.dataset.shown === '1'));
  });
  const shownOf = (w) => {
    const card = w.firstElementChild;
    const ha = card && card.localName === 'button-card' && card.shadowRoot && card.shadowRoot.querySelector('ha-card');
    return !!ha && ha.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  let lastBoot = null;
  const frame = () => {
    for (const r of [...(window._casoraSmartRows || [])].filter((x) => x.isConnected)) {
      // Only the outer Home row has a cover; the inner rows would flip the timeline on every frame.
      const bootNow = r.hasAttribute('casora-boot');
      if ((r._config?.cards || []).some((c) => c?.type === 'custom:casora-filter-overlay') && bootNow !== lastBoot) { lastBoot = bootNow; at(bootNow ? 'cover up' : 'cover open'); }
      for (const w of (r._wrappers || [])) {
        if (!w.isConnected || w.dataset.bootVeil !== '1') continue;
        const b = w.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const shown = shownOf(w);
        if (shown) w.dataset.shown = '1';
        const prev = base.get(w);
        if (!shown) continue;
        if (!prev || prev.order !== w.style.order) { base.set(w, { top: b.top, left: b.left, order: w.style.order }); continue; }
        if (Math.abs(b.top - prev.top) >= 8 || Math.abs(b.left - prev.left) >= 8) {
          window.__jumps++;
          base.set(w, { top: b.top, left: b.left, order: prev.order });
        }
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
{
  const { page, context } = await open(phoneSize);
  usePage(page);
  await context.addInitScript(jumpsInit);
  const url = `${BASE}/${dash.phone.url}/${firstView(dash.phone)}`;
  const runs = [];
  for (let n = 0; n < 5; n++) {
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => [...(window._casoraSmartRows || [])].some((r) => (r._wrappers || []).some((w) => w.dataset.shown === '1')),
      null, { timeout: 60000, polling: 100 }).catch(() => {});
    await page.waitForFunction(() => window._casoraNPPhoneDrawn === true, null, { timeout: 30000, polling: 100 }).catch(() => {});
    await page.waitForTimeout(1500);
    runs.push(await page.evaluate(() => ({ jumps: window.__jumps, drawnLate: window.__drawnLate,
      playing: [...(window._casoraSmartRows || [])].some((r) => (r._cards || []).some((c) => c && c.hasAttribute && c.hasAttribute('data-casora-np') && !c.hasAttribute('data-casora-np-empty'))),
      timeline: window.__timeline.slice(0, 12) })));
  }
  await check('phone, player playing: the list is drawn and shows in every load', runs.every((r) => r.playing), runs);
  await check('phone, player playing: no tile moves 8 px or more after it showed', runs.every((r) => r.jumps === 0), runs);
  await check('phone, player playing: the list is drawn before the tiles show', runs.every((r) => !r.drawnLate), runs);
  await context.close();
}
await finish();
