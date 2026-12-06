// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/01-basis.js
// Reported (#338, Edge on Windows, window 1800 px wide): the live desktop dashboard had no room nav bar, the
// clock sat halfway down the left side and Now Playing ran under the HA sidebar; the Studio preview was right.
// Cause: desktop rules (nav conditional, #time, #now_playing in casora_room; pill/clock helpers in 01-basis.js)
// needed (hover: hover) and (pointer: fine), the tablet rules stop at 1600 px. A PC whose browser reports no
// hover (touch screen, pen, some Windows setups) and is wider than 1600 px matched neither.
// Expected: wider than 1600 px is desktop whatever the pointer reports: nav bar at the top, clock in the top
// row. The primary pointer/hover is set through Chromium's blink settings. Nothing is saved.
import { open, usePage, casoraDashboard, dashboard, check, need, finish } from './lib.mjs';

const dash = await casoraDashboard();
await need('Casora dashboard', dash);
const view = dash.config.views[0].path || '0';

const look = (pg) => pg.evaluate(() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'
      ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null; };
  const nav = window.__pierce('casora-nav-bar').map((n) => box(n.shadowRoot && n.shadowRoot.querySelector('.bar'))).find(Boolean) || null;
  const room = window.__pierce('button-card').find((b) => [].concat((b._config || {}).template || []).includes('casora_room')
    && b.getBoundingClientRect().width > 0);
  const time = box(room && room.shadowRoot && room.shadowRoot.querySelector('#time'));
  return { hover: matchMedia('(hover: hover)').matches, fine: matchMedia('(pointer: fine)').matches, nav, time, h: innerHeight };
});

const CASES = [
  ['no hover, fine pointer', '--blink-settings=primaryPointerType=4,primaryHoverType=1'],
  ['no pointer, no hover', '--blink-settings=primaryPointerType=1,primaryHoverType=1'],
  ['mouse', null],
];
for (const [label, arg] of CASES) {
  const o = await open({ width: 1800, height: 1264, scale: 1, dark: false, args: arg ? [arg] : [] });
  usePage(o.page);
  await dashboard(o.page, dash.url + '/' + view);
  const r = await look(o.page);
  if (arg) await need(`${label}: browser reports no hover`, !r.hover, r);
  await check(`1800 px, ${label}: room nav bar shown at the top`, !!(r.nav && r.nav.y < 120), r);
  await check(`1800 px, ${label}: clock in the top row, not down the left side`, !!(r.time && r.time.y < 120), r);
  await o.browser.close();
}
await finish();
