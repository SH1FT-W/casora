// @zustand: arbeit
// @parallel: allein   (saves the dashboard and its phone layout, both are restored at the end)
// @deckt: custom_components/casora/scripts/filter-overlay.js#setConfig custom_components/casora/scripts/casora-core.js#casoraRoomKey,casoraNavRooms custom_components/casora/phone_badges.py
// #396: with Cyrillic room names the phone showed one red "Configuration error" card per room on every page and only the
// first room opened: the room pages build their key from a-z0-9 only, nothing was left of "Кухня". Expected on a layout
// saved by the old Studio (nav keys "room_"): no error card, and every room in the bar's list opens its own page.
import { open, usePage, casoraDashboard, dashboard, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const dash = await casoraDashboard();
await need('Casora dashboard with a phone layout', dash && dash.phone);
const NAMES = ['Кухня', 'Ванная комната', 'Спальня 1', 'Спальня 2', 'Гостиная'];
const oldKey = (n) => 'room_' + n.toLowerCase().replace(/[^a-z0-9]+/g, '');

const save = async (map) => { const c = await ws(); try { for (const [u, cfg] of Object.entries(map)) await c.cmd({ type: 'lovelace/config/save', url_path: u, config: cfg }); } finally { c.close(); } };
const orig = { [dash.url]: dash.config, [dash.phone.url]: dash.phone.config };
const next = JSON.parse(JSON.stringify(orig));
const kids = next[dash.phone.url].views[0].cards;
const pages = [];
(function walk(o) { if (!o || typeof o !== 'object') return; if (o.type === 'custom:casora-filter-overlay' && o.room !== undefined && !/^(scenes|szenen)$/i.test(o.room)) pages.push(o); Object.values(o).forEach(walk); })(kids);
await need('room pages on the phone', pages.length >= 2, pages.map((p) => p.room));
const rename = new Map(pages.slice(0, NAMES.length).map((p, i) => [p.room, NAMES[i]]));
(function walk(o) {
  if (!o || typeof o !== 'object') return;
  if (o.type === 'custom:casora-filter-overlay' && rename.has(o.room)) { o.room = rename.get(o.room); delete o.filter_category; }
  else if (['casora_mobile_header', 'casora_room'].includes(o.template) && rename.has(o.name)) o.name = rename.get(o.name);
  if (o.type === 'custom:casora-mobile-nav') (o.rooms || []).forEach((r) => { if (rename.has(r.name)) { r.name = rename.get(r.name); r.key = oldKey(r.name); } });
  Object.values(o).forEach(walk);
})(next);
atFinish(() => save(orig));
await save(next);

const { page } = await open({ width: 393, height: 852, mobile: true, dark: true });
usePage(page);
await dashboard(page, dash.phone.url);
await page.waitForTimeout(3000);
const errors = () => page.evaluate(() => window.__pierce('hui-error-card, hui-error-badge, hui-error-heading-badge').filter((e) => e.getBoundingClientRect().height > 0).length);
await check('Home without an error card', (await errors()) === 0, await errors());

const names = [...rename.values()];
const seen = [];
for (const n of names) {
  const key = await page.evaluate((n) => { const nav = window.__pierce('casora-mobile-nav')[0]; const r = nav._rooms.find((x) => x.name === n); if (!r) return null; nav._set(r.key); return r.key; }, n);
  await page.waitForTimeout(1800);
  const open1 = await page.evaluate(() => window.__pierce('casora-filter-overlay').map((o) => o._config).filter((c) => c && c.room !== undefined
    && c.filter_category === document.querySelector('home-assistant').hass.states['input_select.casora_mobile_filter']?.state).map((c) => c.room));
  const shown = await page.evaluate((n) => window.__pierce('button-card').some((b) => { const c = b._config || {}, r = b.getBoundingClientRect();
    return [].concat(c.template || []).includes('casora_mobile_header') && c.name === n && r.width > 0 && r.height > 0 && r.top >= 0 && r.top < 400; }), n);
  seen.push({ n, key, open1, shown, errors: await errors() });
}
if (process.env.R396_SHOTS) await page.screenshot({ path: process.env.R396_SHOTS + '/r396-room.png' });
await check('every room has a key of its own', new Set(seen.map((s) => s.key)).size === names.length, seen);
await check('every room opens its own page, without an error', seen.every((s) => s.open1.length === 1 && s.open1[0] === s.n && !s.errors), seen);
await finish();
