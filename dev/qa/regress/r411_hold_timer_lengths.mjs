// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/22-halten.js custom_components/casora/scripts/casora-core.js#_casoraHoldTimers custom_components/casora/panel/casora-panel.js
// #411: own timer lengths in the quick menu (hold on a tile). Empty = 15 min, 30 min, 1 h, 2 h as before; with
// hold_timers the menu shows those (desktop from the room card, phone from casora_mobile_bg) and starts the timer with
// the length tapped. The Studio has the field under Tapping & tablet › Hold and sort tiles. Nothing is saved, no timer starts.
import { open, dashboard, casoraDashboards, studio, check, need, finish, usePage } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === (process.env.CASORA_QA_DASH || 'qa-arbeit')) || all.find((d) => !d.mobile);
const phone = all.find((d) => d.mobile && desk && d.url === desk.url + '-mobile');
await need('Casora dashboard with phone layout', desk && phone, all.map((d) => d.url));
const SHOT = process.env.R411_SHOT;

const set = (page, value) => page.evaluate((value) => {
  const root = window.__pierce('ha-panel-lovelace')[0], ll = root && root.lovelace;
  if (!ll || !ll.config) return false;
  const cfg = JSON.parse(JSON.stringify(ll.config));
  const put = (o, d) => {
    if (!o || typeof o !== 'object' || d > 14) return;
    if (Array.isArray(o)) { o.forEach((x) => put(x, d + 1)); return; }
    const t = [].concat(o.template || []);
    if (t.includes('casora_room') || t.includes('casora_mobile_bg')) o.variables = { ...(o.variables || {}), hold_timers: value };
    Object.keys(o).forEach((k) => { if (k !== 'variables') put(o[k], d + 1); });
  };
  put(cfg.views, 0);
  root.lovelace = Object.assign(Object.create(Object.getPrototypeOf(ll)), ll, { config: cfg });
  return true;
}, value);
const spot = (page) => page.evaluate(() => {
  const ha = document.querySelector('home-assistant').hass;
  const b = window.__pierce('button-card').find((x) => { const id = (x._config || {}).entity || '', r = x.getBoundingClientRect();
    return [].concat((x._config || {}).template || []).includes('casora_light') && ha.states[id] && /^(on|off)$/.test(ha.states[id].state) && r.width > 60 && r.height > 60; });
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height * 0.7, id: b._config.entity };
});
const menu = async (page) => {
  let p = await spot(page);
  if (!p) return null;
  await page.waitForTimeout(700); p = await spot(page);
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(1100); await page.mouse.up();
  await page.waitForTimeout(1200);
  return page.evaluate(() => { const m = document.querySelector('casora-hold-menu');
    return m ? [...m.shadowRoot.querySelectorAll('[data-k="timer"]')].map((x) => x.textContent.trim()) : null; });
};
const close = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(700); };
const has = (got, re) => !!got && got.length === re.length && re.every((r, i) => r.test(got[i]));

const views = desk.config.views, path = (views.find((v) => /"casora_light"/.test(JSON.stringify(v))) || {}).path;
for (const [name, size, url] of [['desktop', { width: 1440, height: 900 }, desk.url + '/' + (path || '0')], ['phone', { width: 393, height: 852, mobile: true }, phone.url]]) {
  const { page } = await open({ ...size, dark: false, theme: 'Casora' });
  usePage(page);
  await dashboard(page, url);
  await need(name + ': a light tile to hold', await spot(page), null);
  await set(page, null); await page.waitForTimeout(2500);
  const std = await menu(page);
  await check(name + ': default lengths as before', has(std, [/^15 /, /^30 /, /^1 /, /^2 /]), std);
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}-default.png` });
  await close(page);
  await set(page, '1h, 2h, 4h, 8h'); await page.waitForTimeout(2500);
  const own = await menu(page);
  await check(name + ': own lengths 1, 2, 4 and 8 hours', has(own, [/^1 /, /^2 /, /^4 /, /^8 /]), own);
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}-own.png` });
  // Tap „8 h“: the call is caught, no timer starts.
  await page.evaluate(() => {
    window.__qaSent = [];
    const conn = document.querySelector('home-assistant').hass.connection, orig = conn.sendMessagePromise.bind(conn);
    conn.sendMessagePromise = (m) => { if (m && m.type === 'call_service' && m.domain === 'casora') { window.__qaSent.push(m); return Promise.resolve({ context: {}, response: {} }); } return orig(m); };
  });
  const b = await page.evaluate(() => { const r = [...document.querySelector('casora-hold-menu').shadowRoot.querySelectorAll('[data-k="timer"]')].pop().getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.click(b.x, b.y); await page.waitForTimeout(1000);
  const sent = await page.evaluate(() => window.__qaSent.map((m) => [m.service, (m.service_data || {}).minutes]));
  await check(name + ': a tap on 8 h starts 480 minutes', JSON.stringify(sent) === '[["set_timer",480]]', sent);
  await close(page);
}
{
  const { page } = await open({ width: 1440, height: 1000, dark: false });
  usePage(page);
  await studio(page, desk.url);
  await page.evaluate(() => window.__panel()._csShow('n-use')); await page.waitForTimeout(1500);
  const f = await page.evaluate(() => { const i = [...window.__panel().shadowRoot.querySelectorAll('#pane input')].find((x) => /15, 30, 1h, 2h/.test(x.placeholder || ''));
    if (!i) return null; i.scrollIntoView({ block: 'center' }); i.value = '1h, 2h, 4h, 8h'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
    return { value: i.value }; });
  await page.waitForTimeout(800);
  if (SHOT) await page.screenshot({ path: `${SHOT}/studio.png` });
  const val = await page.evaluate(() => JSON.stringify(window.__panel()._state.compact.rooms.map((r) => (r.variables || {}).hold_timers)));
  await check('Studio: the field writes hold_timers to the dashboard draft', !!f && /1h, 2h, 4h, 8h/.test(val), { f, val });
}
await finish();
