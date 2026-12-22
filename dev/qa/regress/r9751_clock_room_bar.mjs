// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/casora-core.js#navShownOf,_syncNames,_casoraClockSize custom_components/casora/panel/casora-panel.js
// #337 (wall tablet): a clock to read from across the room, a larger date, and a tablet without the room bar.
// Expected: "Large" makes clock and date bigger without touching the room bar, "Show room bar" off hides the bar and
// the tiles stay on the screen; without the settings everything as before.
import { open, usePage, dashboard, casoraDashboard, check, need, finish, atFinish, shot } from './lib.mjs';
import { ws } from '../ws.mjs';

const dash = (await casoraDashboard((d) => d.url === 'qa-arbeit')) || (await casoraDashboard());
await need('a Casora dashboard', dash);
const cmd = async (m) => { const c = await ws(); try { return await c.cmd(m); } finally { c.close(); } };
const before = await cmd({ type: 'lovelace/config', url_path: dash.url });
atFinish(() => cmd({ type: 'lovelace/config/save', url_path: dash.url, config: before }));
const set = async (vars) => {
  const conf = JSON.parse(JSON.stringify(before));
  conf.views.forEach((v) => { const h = (v.cards || [])[0]; if (!h || !h.variables) return;
    ['time_size', 'date_size', 'show_date', 'show_room_bar'].forEach((k) => delete h.variables[k]);
    Object.assign(h.variables, vars); });
  await cmd({ type: 'lovelace/config/save', url_path: dash.url, config: conf });
};
const look = () => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const vis = (s) => window.__pierce(s).filter((e) => e.getBoundingClientRect().width > 0)[0];
  const date = vis('.casora-clock-date > span:last-child'), clock = vis('.casora-clock-date > span:first-child'), bar = vis('casora-nav-bar .route.home') || vis('.route.home');
  const row = vis('smart-row, casora-smart-row, #entities');
  return { clock: clock && box(clock), size: clock && parseFloat(getComputedStyle(clock).fontSize), date: date && parseFloat(getComputedStyle(date).fontSize), bar: bar ? box(bar) : null, row: row && box(row), h: innerHeight };
});
const first = dash.config.views[0].path || '0';
const { page } = await open({ width: 1280, height: 800, dark: false, theme: 'Casora' });
usePage(page);

await set({ show_date: true });
await dashboard(page, dash.url + '/' + first, 3);
const a = await look();
await check('default: clock, date and room bar', !!a.clock && !!a.bar && a.size < 24, a);
await set({ show_date: true, time_size: 'large', date_size: 'large' });
await dashboard(page, dash.url + '/' + first, 3);
const b = await look();
await shot('large clock');
// Seen, not only measured.
const seen = async () => (await page.screenshot({ clip: { x: b.clock.l, y: b.clock.t, width: b.clock.w, height: b.clock.h } })).toString('base64');
const drawn = await seen();
await page.evaluate(() => window.__pierce('.casora-clock-date').forEach((e) => { e.style.visibility = 'hidden'; }));
await check('the clock is painted', drawn !== (await seen()));
await check('large: the clock at least 1.8 times as big', b.size >= a.size * 1.8, b);
await check('large date: 20 px', b.date === 20, b);
await check('the clock stays on the screen and clear of the room bar', b.clock.t >= 0 && b.clock.l >= 0 && b.clock.r <= b.bar.l, b);
await set({ show_room_bar: false });
await dashboard(page, dash.url + '/' + first, 3);
const c = await look();
await shot('no room bar');
await check('room bar hidden', !c.bar, c);
await check('the tiles stay where they are', !a.row || (c.row && Math.abs(c.row.t - a.row.t) < 4 && c.row.b <= c.h + 1), { a: a.row, c: c.row });
await finish();
