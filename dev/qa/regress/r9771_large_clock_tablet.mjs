// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/casora-core.js#_casoraClockSize dashboards/casora/button_card_templates.json#casora_room
// Reported 31.12.2026 (iPad): with Settings › Clock on "Large" the clock sat about 10 px lower than the room bar, on a Mac
// it was level with it. Tablets place the clock by its top edge, so the bigger text only grew downwards.
// Expected: the large clock's middle is the room bar's middle on tablets (both ways round) and on the desktop; the small
// clock stays where it was.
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
const first = dash.config.views[0].path || '0';
// Middle of the time's line (the first line when the date is shown) and of the room bar.
const look = (page) => page.evaluate(() => {
  const vis = (s) => window.__pierce(s).find((e) => e.getBoundingClientRect().width > 0);
  const el = vis('.casora-clock-date > span:first-child') || vis('casora-clock') || vis('#time');
  const host = vis('casora-nav-bar') || window.__pierce('casora-nav-bar').find((e) => e.isConnected);
  const bar = host && host.shadowRoot && host.shadowRoot.querySelector('.bar');
  if (!el) return null;
  const range = document.createRange(); range.selectNodeContents(el);
  const r = range.getBoundingClientRect(), b = bar && bar.getBoundingClientRect();
  return { clock: r.top + r.height / 2, top: r.top, h: r.height, bar: b ? b.top + b.height / 2 : null };
});

const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
const SCREENS = [
  { name: 'tablet landscape', width: 1180, height: 820, touch: true },
  { name: 'tablet portrait', width: 820, height: 1180, touch: true },
  { name: 'desktop', width: 1440, height: 900 },
];
for (const mode of ['small', 'large', 'large with date']) {
  await set({ ...(mode === 'small' ? {} : { time_size: 'large' }), ...(mode === 'large with date' ? { show_date: true } : {}) });
  for (const s of SCREENS) {
    const { page } = await open({ width: s.width, height: s.height, ...(s.touch ? { mobile: true, touch: true, userAgent: IPAD } : {}), dark: false, theme: 'Casora' });
    usePage(page);
    await dashboard(page, dash.url + '/' + first, 2);
    const m = await look(page);
    await shot(mode + ' ' + s.name);
    await page.context().close();
    if (!m || m.bar == null) { await check(`${s.name}, ${mode}: clock and bar found`, false); continue; }
    if (mode === 'small') { await check(`${s.name}, small: within 5 px of the bar's middle`, Math.abs(m.clock - m.bar) <= 5, m); continue; }
    await check(`${s.name}, ${mode}: really large`, m.h >= 29, m);
    await check(`${s.name}, ${mode}: middle at the bar's middle`, Math.abs(m.clock - m.bar) <= 2 && m.top >= 0, m);
  }
}
await finish();
