// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/layout-offsets.js#noEntryAnimation custom_components/casora/scripts/filter-overlay.js#_dismiss,_animIn,_animOut,_runBlurFade custom_components/casora/scripts/casora-core.js#casoraRoomAtOnce
// User report: on a room switch the page builds up in steps. Tablet and desktop: photo, then the title fades in, then
// the tiles slide in, also on every return. Phone: the room page rises and fades, Home springs back.
// Studio "Animate room changes" (animate_rooms, on by default), run in both states:
//  on (the default, unset): the room changes move as on the Stable base, the photo, title and tiles included.
//  off: a room (and Home) stands there at once. The first load, the popups and the phone pages that are no room
//       (lights, climate) keep their animation in both states, and a swipe from Home fades in the room photo.
// The setting is changed in the page only, as the config of the open dashboard; nothing is saved.
import { open, casoraDashboards, dashboard, check, need, finish, usePage } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && (d.config.views || []).length > 1), phone = all.find((d) => d.mobile);
await need('Casora dashboard with a room, and a phone dashboard', desk && phone);

// Every animation and transition that starts, shadow roots included, with how long it takes.
const watch = () => {
  const log = window.__moves = [], seen = new WeakSet();
  const on = (e) => {
    if (seen.has(e)) return;
    seen.add(e);
    const el = e.composedPath()[0], run = e.type === 'transitionrun';
    if (run && !/^(opacity|transform|clip-path)$/.test(e.propertyName)) return;
    const cs = getComputedStyle(el, e.pseudoElement || null);
    const ms = Math.max(...(run ? cs.transitionDuration : cs.animationDuration).split(',').map((x) => parseFloat(x) * 1000));
    const bar = e.composedPath().some((x) => x.localName === 'casora-nav-bar' || /hmn-/.test(String(x.className || '')));
    if (ms > 20 && !bar) log.push(`${run ? e.propertyName : e.animationName} ${ms}ms ${el.localName}${el.id ? '#' + el.id : ''}${el.matches('[data-casora-filter-blur], [data-casora-room-bg-twin]') ? ' photo' : ''}`);
  };
  const listen = (r) => ['animationstart', 'transitionrun'].forEach((t) => r.addEventListener(t, on, true));
  listen(document);
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (o) { const r = attach.call(this, o); listen(r); return r; };
};
const during = async (page, act, arg) => {
  await page.evaluate(() => { window.__moves.length = 0; });
  await page.evaluate(act, arg);
  await page.waitForTimeout(3000); // a phone page starts to move up to 1 s after the tap
  return page.evaluate(() => window.__moves.slice());
};
const ENTRY = /casoraFadeIn|heroNameFade|casoraRoomParallax/;
// The setting in this page only (null = unset = the default, on): in the open dashboard, and in every dashboard config
// the page fetches later, because HA loads it again when the dashboard is opened from the sidebar.
const setAtOnce = (page, value) => page.evaluate((value) => {
  const apply = (config) => {
    const cfg = JSON.parse(JSON.stringify(config));
    const put = (o, d) => {
      if (!o || typeof o !== 'object' || d > 14) return;
      if (Array.isArray(o)) { o.forEach((x) => put(x, d + 1)); return; }
      const t = [].concat(o.template || []);
      if (t.includes('casora_room') || t.includes('casora_mobile_bg')) o.variables = { ...(o.variables || {}), animate_rooms: value };
      Object.keys(o).forEach((k) => { if (k !== 'variables') put(o[k], d + 1); });
    };
    put(cfg.views, 0);
    return cfg;
  };
  const conn = document.querySelector('home-assistant').hass.connection, send = conn.sendMessagePromise.bind(conn);
  conn.sendMessagePromise = (m) => (m && m.type === 'lovelace/config' ? send(m).then(apply) : send(m));
  const root = window.__pierce('ha-panel-lovelace')[0], ll = root && root.lovelace;
  if (!ll || !ll.config) return false;
  root.lovelace = Object.assign(Object.create(Object.getPrototypeOf(ll)), ll, { config: apply(ll.config) });
  return true;
}, value);
// Asked after a wait: the view gets the new config only when the panel has rendered.
const readAtOnce = (page) => page.evaluate(() => window.casoraRoomAtOnce());

for (const [state, value, atOnce] of [['on (the default)', null, false], ['off', false, true]]) {
  {
    const { page, context } = await open({ width: 1097, height: 685, touch: true });
    usePage(page);
    await context.addInitScript(watch);
    const paths = desk.config.views.map((v, i) => v.path || String(i));
    await dashboard(page, desk.url + '/' + paths[0]);
    await page.waitForTimeout(2500);
    const first = await page.evaluate(() => window.__moves.filter((x) => /heroNameFade|casoraFadeIn/.test(x)));
    await check(`tablet ${state}: the first load keeps its entry animation`, first.length > 0, first);
    await setAtOnce(page, value); await page.waitForTimeout(500);
    await need(`tablet ${state}: the setting is read`, (await readAtOnce(page)) === atOnce);
    const go = (path) => { history.pushState(null, '', path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); };
    // Opened from the sidebar the address has no view yet: HA adds it with an own location-changed (replace), no room switch.
    await page.evaluate(go, '/profile');
    await page.waitForTimeout(1500);
    await page.evaluate((path) => { window.__moves.length = 0; history.pushState(null, '', path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, '/' + desk.url);
    await page.waitForTimeout(2500);
    const bare = await page.evaluate(() => window.__moves.filter((x) => /heroNameFade|casoraFadeIn/.test(x)));
    await check(`tablet ${state}: opened from the sidebar it keeps its entry animation too`, bare.length > 0, bare);
    await need(`tablet ${state}: the setting is still there`, (await readAtOnce(page)) === atOnce);
    for (const [label, p] of [['a room', paths[1]], ['back Home', paths[0]], ['the room again', paths[1]]]) {
      const m = (await during(page, go, '/' + desk.url + '/' + p)).filter((x) => ENTRY.test(x));
      if (atOnce) await check(`tablet ${state}: ${label} stands there at once`, !m.length, m);
      else await check(`tablet ${state}: ${label} moves as before`, m.length > 0, m);
    }
  }
  {
    const { page, context } = await open({ width: 393, height: 852, mobile: true, touch: true });
    usePage(page);
    await context.addInitScript(watch);
    await dashboard(page, phone.url + '/' + (phone.config.views[0].path || '0'));
    await page.waitForTimeout(2500);
    await setAtOnce(page, value); await page.waitForTimeout(500);
    await need(`phone ${state}: the setting is read`, (await readAtOnce(page)) === atOnce);
    const rooms = await page.evaluate(() => window.__pierce('casora-filter-overlay').map((o) => o._config).filter((c) => c && c.room).map((c) => c.filter_category));
    await need('two rooms on the phone', rooms.length > 1, rooms);
    const set = (key) => window._casoraFilter.set(key);
    // Frames in between: the page left is no longer whole, and the next page is not there yet.
    await page.evaluate(() => {
      window.__seen = (el) => !!el && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      window.__home = window.__pierce('.card-wrapper button-card')
        .filter((c) => window.__seen(c) && c.getClientRects().length && c.getBoundingClientRect().top < innerHeight);
    });
    await need('cards on the phone Home', await page.evaluate(() => window.__home.length > 0));
    const between = (key) => page.evaluate(async (key) => {
      const overlays = window.__pierce('casora-filter-overlay'), open = overlays.find((o) => o._showing);
      // Home is whole when its cards show and no room photo lies over them.
      const covered = () => window.__pierce('[data-casora-filter-blur]').some(window.__seen);
      const whole = (o) => (o ? window.__seen(o._titleEl) : window.__home.every(window.__seen) && !covered());
      const next = overlays.find((o) => o._config.filter_category === key);
      // After the frame's own callbacks: what is really painted.
      const painted = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; requestAnimationFrame(() => c.port2.postMessage(0)); });
      let n = 0;
      window._casoraFilter.set(key);
      for (const t0 = performance.now(); performance.now() - t0 < 3000;) {
        await painted();
        if (!whole(open) && !whole(next)) n++;
      }
      return n;
    }, key);
    // At once only. Known gap, on purpose: with the switch on, the phone still shows a half-empty page between Home and a
    // room for a moment. That is the Stable base's motion, and "on" must stay exactly that path, so the at-once fix
    // (same-frame step, filter-overlay.js _frameScheduler) is not applied there.
    if (atOnce) {
      for (const [label, key] of [['Home and a room', rooms[0]], ['two rooms', rooms[1]], ['the room and Home', 'all']]) {
        const n = await between(key);
        await check(`phone ${state}: no half page between ${label}`, n === 0, n);
      }
    }
    for (const [label, key] of [['a room', rooms[0]], ['another room', rooms[1]], ['the first room again', rooms[0]], ['back Home', 'all']]) {
      // Back Home: a late first frame lets Casora's 560/700 ms clean-up timers win (on the Stable base too), so they are held back here.
      const hold = key === 'all' && !atOnce;
      if (hold) await page.evaluate(() => { const st = window.setTimeout; window.__st = st;
        window.setTimeout = (fn, ms, ...a) => st.call(window, fn, ms >= 500 && ms < 4000 ? ms + 3000 : ms, ...a); });
      const m = await during(page, set, key);
      if (hold) { await page.evaluate(() => { window.setTimeout = window.__st; }); await page.waitForTimeout(1500); }
      if (atOnce) await check(`phone ${state}: ${label} stands there at once`, !m.length, m);
      else await check(`phone ${state}: ${label} moves as before`, m.length > 0, m);
      if (key === 'all') continue;
      // The rooms share one sub-badge row: the page that closes must not hide it in the page that opens.
      const row = await page.evaluate((key) => {
        const o = window.__pierce('casora-filter-overlay').find((x) => x._config.filter_category === key), w = o._subBadgesWrapper;
        return { inPage: !!w && o._contentEl.contains(w), opacity: w && getComputedStyle(w).opacity };
      }, key);
      await check(`phone ${state}: ${label} shows its sub-badge row`, row.inPage && row.opacity === '1', row);
    }
    const room = await page.evaluate(() => window.__pierce('casora-filter-overlay').some((o) => o._showing));
    await check(`phone ${state}: Home is open again, no room page left`, !room);
    // A swipe marks <html> while it switches (40-swipe-rooms.js): then the room photo fades in. Off: nothing else moves.
    const swiped = await during(page, (key) => {
      document.documentElement.classList.add('casora-room-swap');
      setTimeout(() => document.documentElement.classList.remove('casora-room-swap'), 450);
      window._casoraFilter.set(key);
    }, rooms[0]);
    if (atOnce) await check(`phone ${state}: a swipe from Home fades in the room photo, title and tiles stand there at once`,
      swiped.length > 0 && swiped.every((x) => / photo$/.test(x)), swiped);
    else await check(`phone ${state}: a swipe from Home fades in the room photo`, swiped.some((x) => / photo$/.test(x)), swiped);
    await during(page, set, 'all');
    const lights = await during(page, set, 'lights');
    await check(`phone ${state}: a page that is no room keeps its animation`, lights.length > 0, lights);
  }
}
await finish();
