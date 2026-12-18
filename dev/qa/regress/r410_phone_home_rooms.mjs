// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/04-navigation.js#_slimHome custom_components/casora/scripts/smart-row.js#slimDeferIndices custom_components/casora/panel/casora-panel.js#markPhoneManaged
// #410: "Rooms instead of favourites" (Studio › Phone, phone_home_rooms on Home → home_rooms on the bottom bar card).
// Off (default): Home shows the favourites, no room section. On: no favourites, every room with its tiles in the order
// of the room menu (at most four tiles each, rooms without tiles left out), a tap on a room's name opens the room. Set in the browser only, nothing is saved.
import { open, dashboard, casoraDashboards, check, need, finish, usePage } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === (process.env.CASORA_QA_DASH || 'qa-arbeit')) || all.find((d) => !d.mobile);
const phone = all.find((d) => d.mobile && desk && d.url === desk.url + '-mobile');
await need('Casora phone dashboard', phone, all.map((d) => d.url));
const SHOT = process.env.R410_SHOT;

const set = (page, on) => page.evaluate((on) => {
  const root = window.__pierce('ha-panel-lovelace')[0], ll = root && root.lovelace;
  if (!ll || !ll.config) return false;
  const cfg = JSON.parse(JSON.stringify(ll.config));
  const put = (o, d) => {
    if (!o || typeof o !== 'object' || d > 14) return;
    if (Array.isArray(o)) { o.forEach((x) => put(x, d + 1)); return; }
    if (o.type === 'custom:casora-mobile-nav') { if (on) o.home_rooms = true; else delete o.home_rooms; }
    Object.keys(o).forEach((k) => put(o[k], d + 1));
  };
  put(cfg.views, 0);
  root.lovelace = Object.assign(Object.create(Object.getPrototypeOf(ll)), ll, { config: cfg });
  return true;
}, on);
// Headers drawn on Home, top to bottom: [name, favourites?].
const heads = (page) => page.evaluate(() => window.__pierce('button-card')
  .filter((b) => [].concat((b._config || {}).template || []).includes('casora_mobile_header') && !b.closest?.('casora-filter-overlay'))
  .map((b) => ({ b, r: b.getBoundingClientRect() })).filter((x) => x.r.height > 10 && x.r.width > 100)
  .sort((x, y) => x.r.y - y.r.y).map((x) => x.b._config.name));
const order = (page) => page.evaluate(() => { const n = window.__pierce('casora-mobile-nav')[0]; return ((n && n._rooms) || []).map((r) => r.name); });

const { page } = await open({ width: 393, height: 852, mobile: true, dark: false, theme: 'Casora' });
usePage(page);
await dashboard(page, phone.url);
const before = await heads(page);
await check('off: favourites, no room section (as before)', before.length === 1 && /^(Favoriten|Favorites)$/.test(before[0]), before);
await set(page, true); await page.waitForTimeout(5000);
const names = await order(page);
await page.evaluate(() => window.scrollTo(0, 0));
const on = await heads(page);
if (SHOT) await page.screenshot({ path: SHOT + '/410-on.png' });
const shown = names.filter((n) => on.includes(n));
await check('on: no favourites', !on.some((n) => /^(Favoriten|Favorites)$/.test(n)), on);
await check('on: the rooms in the order of the room menu', shown.length >= 3 && JSON.stringify(on.filter((n) => names.includes(n))) === JSON.stringify(shown), { on, names });
const rows = await page.evaluate(() => window.__pierce('casora-smart-row').filter((r) => r._homeCap && r.getBoundingClientRect().height > 10).map((r) => (r._wrappers || []).filter((w) => getComputedStyle(w).display !== 'none' && w.getBoundingClientRect().height > 10).length));
await check('on: at most four tiles per room (' + rows.join(', ') + ')', rows.length >= 3 && rows.every((n) => n >= 1 && n <= 4), rows);
const empty = await page.evaluate(() => { const n = window.__pierce('casora-mobile-nav')[0]; return ((n && n._rooms) || []).map((r) => r.name); });
await check('on: rooms without tiles stay out', !on.includes('Briefkasten') || !empty.includes('Briefkasten'), on);
const tiles = await page.evaluate(() => window.__pierce('button-card').filter((b) => { const r = b.getBoundingClientRect(); return r.height > 40 && r.y > 200 && [].concat((b._config || {}).template || []).some((t) => /^casora_(light|cover|lock|climate|entity|switch)/.test(t)); }).length);
await check('on: room tiles drawn', tiles >= 4, tiles);
// A tap on the second room's name opens that room.
const target = shown[1];
const p = await page.evaluate((n) => { const b = window.__pierce('button-card').find((x) => x._config && x._config.name === n && [].concat(x._config.template || []).includes('casora_mobile_header') && x.getBoundingClientRect().height > 10);
  b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + 60, y: r.y + r.height / 2 }; }, target);
await page.mouse.click(p.x, p.y); await page.waitForTimeout(2500);
const f = await page.evaluate(() => document.querySelector('home-assistant').hass.states['input_select.casora_mobile_filter'].state);
await check(`on: a tap on „${target}“ opens the room`, /^room_/.test(f), f);
if (SHOT) await page.screenshot({ path: SHOT + '/410-room.png' });
await page.evaluate(() => window._casoraFilter && window._casoraFilter.set && window._casoraFilter.set('all'));
await page.evaluate(() => document.querySelector('home-assistant').hass.callService('input_select', 'select_option', { entity_id: 'input_select.casora_mobile_filter', option: 'all' }));
await finish();
