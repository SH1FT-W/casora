// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/12-tanken-zuhause.js#_casoraFuelPrices custom_components/casora/scripts/local/12-tanken.js#K.open,K.pick,picksHtml,K.price dashboards/casora/button_card_templates.json#casora_fuel_prices
// Fuel prices tile (Home fuel types), end to end: the tile is placed on a copy of the check dashboard, its face is read,
// a tap opens the popup with the Tanken view, and with two or three types the Schnellwahl above the view switches the
// type at once. The test house has no Home fuel type sensors: they are faked in the browser only (invented stations,
// nothing is saved in HA). Without the tile (template and module) the card is an error card: no face, no popup, red.
// Expected, desktop and phone:
//   - three types: the face is the chips „E5 1,792 € · E10 1,742 € · Diesel 1,642 €“ or, when they do not fit, the count
//     form „1,642 € · Diesel +2“ (one of the two shows, nothing overflows); a dash type reads „E10 –“
//   - tap: the popup shows the Tanken view (cheapest list, station list) and a Schnellwahl with E5 · E10 · Diesel in that
//     order, E5 chosen, its price in the head; a tap on Diesel moves the choice and the head to the Diesel price
//   - two types: the Schnellwahl has two tiles; one type: no Schnellwahl, the face is „1,742 € · E10“
import { open, casoraDashboards, dashboard, check, need, finish, atFinish, stable, fakeStates } from './lib.mjs';
import { ws } from '../ws.mjs';

// ── Check dashboards: a copy with the Fuel prices tile right behind the first tile of a Casora dashboard ──
// Any Casora tile will do as the anchor (not the room header, not a popup template): the gate's own qa-arbeit has other tiles than the saved one.
const tplOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? [].concat(x.template || []) : []);
const isTile = (x) => x && x.type === 'custom:button-card' && tplOf(x).some((t) => /^casora_/.test(t) && t !== 'casora_room' && !/^casora_popup/.test(t));
const has = (d) => (d.config.views || []).some((v) => { let found = false; (function walk(x) { if (found || !x || typeof x !== 'object') return; if (Array.isArray(x) ? x.some(isTile) : false) { found = true; return; } Object.values(x).forEach(walk); })(v); return found; });
const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && has(d));
const phone = all.find((d) => d.mobile && has(d));
await need('dashboards with a Casora tile', desk && phone, all.map((d) => d.url));
const withTile = (cfg) => {
  const c = JSON.parse(JSON.stringify(cfg));
  let view = null;
  c.views.forEach((v, vi) => {
    (function walk(x) {
      if (view !== null || !x || typeof x !== 'object') return;
      if (Array.isArray(x)) {
        const i = x.findIndex(isTile);
        if (i >= 0) { x.splice(i + 1, 0, { type: 'custom:button-card', template: 'casora_fuel_prices' }); view = v.path || vi; return; }
        x.forEach(walk);
        return;
      }
      Object.keys(x).forEach((k) => walk(x[k]));
    })(v);
  });
  return { config: c, view };
};
const made = [];
const c = await ws();
const save = async (url, cfg, title) => {
  const list = await c.cmd({ type: 'lovelace/dashboards/list' });
  if (!list.some((d) => d.url_path === url)) {
    await c.cmd({ type: 'lovelace/dashboards/create', url_path: url, title, mode: 'storage', show_in_sidebar: false, require_admin: false });
  }
  await c.cmd({ type: 'lovelace/config/save', url_path: url, config: cfg });
  made.push(url);
};
const D = withTile(desk.config), M = withTile(phone.config);
await need('Fuel prices tile placed', D.view !== null && M.view !== null);
await save('qa-fuel', D.config, 'QA Fuel');
await save('qa-fuel-mobile', M.config, 'QA Fuel mobile');
atFinish(async () => {
  const c2 = await ws();
  const list = await c2.cmd({ type: 'lovelace/dashboards/list' });
  for (const u of made) { const d = list.find((x) => x.url_path === u); if (d) await c2.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); }
  c2.close();
});
c.close();

// ── Faked Home fuel type sensors: invented stations around a public place ──
const CENTER = [50.11, 8.682];
const station = (n, p, o, x, y) => ({ n, b: n, p, o, d: Math.round(Math.hypot(x, y) * 10) / 10, x, y,
  lat: +(CENTER[0] + y / 110.57).toFixed(4), lng: +(CENTER[1] + x / (111.32 * Math.cos(CENTER[0] * Math.PI / 180))).toFixed(4) });
const FUELS = {
  e5: { price: '1.792', stations: [station('Station Nord E5', 1.792, true, 1.9, 2.0), station('Station Sued E5', 1.832, true, -1.1, -2.0)] },
  e10: { price: '1.742', stations: [station('Station Nord E10', 1.742, true, 1.9, 2.0), station('Station Sued E10', 1.782, true, -1.1, -2.0)] },
  diesel: { price: '1.642', stations: [station('Station Ost Diesel', 1.642, true, 3.0, 0.4), station('Station West Diesel', 1.682, true, -2.2, 1.0)] },
};
const sensor = (fuel, extra) => ({ state: FUELS[fuel].price, attributes: { fuel, origin: 'home', source: 'fuel_prices', radius_km: 5, center: CENTER,
  updated: new Date().toISOString(), count: FUELS[fuel].stations.length, stations: FUELS[fuel].stations, error: null, typical: null, learn_days_left: 0,
  low: 1.5, high: 1.9, unit_of_measurement: '€/L', ...extra } });
const ID = (f) => 'sensor.casora_tanken_zuhause_' + f;
const setTypes = (page, list, extra = {}) => fakeStates(page, Object.fromEntries(Object.keys(FUELS).map((f) => [ID(f), list.includes(f) ? sensor(f, extra[f]) : null])), { sticky: true });

const TILE = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_fuel_prices')
    && x.getBoundingClientRect().width > 20);
  if (!b) return null;
  b.scrollIntoView({ block: 'center' });
  const sr = b.shadowRoot, r = b.getBoundingClientRect();
  const st = sr.querySelector('#state');
  // The visible form: casoraStateFit shows .sf-f (chips) or .sf-s (count); a plain text has neither.
  const f = st && st.querySelector('.sf-f'), s = st && st.querySelector('.sf-s');
  const shown = f && getComputedStyle(f).display !== 'none' ? f : s && getComputedStyle(s).display !== 'none' ? s : st;
  const fit = st ? st.querySelector('casora-statefit') : null;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, face: shown ? shown.textContent.replace(/\s+/g, ' ').replace(/ ?\+/, ' +').trim() : '',
    overflow: fit ? fit.scrollWidth > fit.clientWidth + 1 : false, inside: st ? st.getBoundingClientRect().right <= r.right + 1 : false };
};
const CHIPS3 = 'E5 1,792 € · E10 1,742 € · Diesel 1,642 €', COUNT3 = '1,642 € · Diesel +2';

for (const [tag, o, url, view, mobile] of [
  ['Desktop', { width: 1440, height: 1000, scale: 1, dark: false }, 'qa-fuel', D.view, false],
  ['Phone', { width: 375, height: 812, mobile: true, safari: true, scale: 2, dark: false }, 'qa-fuel-mobile', M.view, true],
]) {
  const { page } = await open({ ...o, theme: 'Casora' });
  await dashboard(page, url + '/' + view, 3);
  await setTypes(page, ['e5', 'e10', 'diesel']);

  // ── Face: three types ──
  let m = await stable(page, TILE, null, { max: 6000, until: (t) => /E5|Diesel/.test(t.face) });
  // A tile drawn before the sensors and the module were there only changes with the next hass update: send one more.
  if (!m || !/E5|Diesel/.test(m.face)) { await fakeStates(page, { [ID('e10')]: { ...sensor('e10'), state: 'unknown' } }, { sticky: true }); await setTypes(page, ['e5', 'e10', 'diesel']); m = await stable(page, TILE, null, { max: 20000, until: (t) => /E5|Diesel/.test(t.face) }); }
  await need(tag + ': the Fuel prices tile is on the page', m);
  console.log('  face (three types) ' + tag + ': ' + m.face);
  await check(tag + ': three types: the chips in the order E5, E10, Diesel, or the count form', m.face === CHIPS3 || m.face === COUNT3, m.face);
  await check(tag + ': three types: nothing overflows', !m.overflow && m.inside, m);
  // A type with no open station reads as a dash, the other chips stay.
  await fakeStates(page, { [ID('e10')]: { ...sensor('e10'), state: 'unknown' } }, { sticky: true });
  m = await stable(page, TILE, null, { max: 20000, until: (t) => /–|Diesel/.test(t.face) });
  await check(tag + ': a type with no open station: „E10 –“ between the chips, or the count form still names Diesel', m.face === 'E5 1,792 € · E10 – · Diesel 1,642 €' || m.face === COUNT3, m.face);
  await fakeStates(page, { [ID('e10')]: sensor('e10') }, { sticky: true });

  // ── Tap: the popup with the Tanken view and the Schnellwahl ──
  const offen = () => page.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface)).catch(() => false);
  const tap = async (at) => { if (mobile) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y); };
  const openPopup = async () => {
    for (let t = 0; t < 4 && !(await offen()); t++) {
      const at = (await page.evaluate(TILE)) || m;
      await tap(at);
      for (let w = 0; w < 24 && !(await offen()); w++) await page.waitForTimeout(250);
    }
    return offen();
  };
  const POPUP = () => {
    const quick = window.__pierce('[data-casora-quick]').filter((q) => q.getBoundingClientRect().height > 0)[0];
    const tiles = quick ? [].map.call(quick.querySelectorAll('.hui-qk'), (t) => { const r = t.getBoundingClientRect();
      return { text: (t.querySelector('b') || {}).textContent, on: t.getAttribute('aria-pressed') === 'true', x: r.x + r.width / 2, y: r.y + r.height / 2 }; }) : [];
    const status = window.__pierce('.header-status').find((n) => !n.hidden && n.getBoundingClientRect().height > 0);
    const head = ((status || window.__pierce('.hui-line')[0] || {}).textContent || '').replace(/\s+/g, ' ').trim();
    const vis = (q) => window.__pierce(q).filter((n) => n.getBoundingClientRect().height > 0);
    return { tiles, head, view: vis('.casora-tank-view').length, top: vis('.ct-top').length, list: vis('.ct-list').length,
      stations: vis('.ct-list .hui-srow').map((r) => r.textContent.replace(/\s+/g, ' ')).join(' | ') };
  };
  await need(tag + ': the tap opens the popup', await openPopup());
  // The popup's enter animation moves the tiles: wait until the measure stands still (a tap earlier hits the surface).
  let p = await stable(page, POPUP, null, { quiet: 1000, max: 20000 });
  await check(tag + ': the popup draws the Tanken view (cheapest three and the station list)', p.view === 1 && p.top > 0 && p.list > 0, p);
  await check(tag + ': Schnellwahl with E5, E10, Diesel in that order', p.tiles.map((t) => t.text).join('|') === 'E5|E10|Diesel', p.tiles);
  await check(tag + ': it starts on the first type: E5 chosen, its price in the head and its stations in the list',
    p.tiles[0] && p.tiles[0].on && !p.tiles[1].on && /1,792 €/.test(p.head) && /Station Nord E5/.test(p.stations) && !/Diesel/.test(p.stations), p);
  await need(tag + ': three Schnellwahl tiles to tap', p.tiles.length === 3, p);
  await tap(p.tiles[2]);
  p = await stable(page, POPUP, null, { until: (v) => v.tiles[2] && v.tiles[2].on, max: 8000 });
  await check(tag + ': a tap on Diesel switches the view at once (choice, head, stations)',
    p.tiles[2].on && !p.tiles[0].on && /1,642 €/.test(p.head) && /Station Ost Diesel/.test(p.stations) && !/Station Nord E5/.test(p.stations), p);
  await page.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
  for (let w = 0; w < 20 && (await offen()); w++) await page.waitForTimeout(250);

  // ── Two types: a Schnellwahl with two tiles; one type: none, and the one-line face ──
  await setTypes(page, ['e5', 'diesel']);
  m = await stable(page, TILE, null, { max: 20000, until: (t) => /Diesel/.test(t.face) });
  await check(tag + ': two types: chips or the count form', m.face === 'E5 1,792 € · Diesel 1,642 €' || m.face === '1,642 € · Diesel +1', m.face);
  await need(tag + ': two types: the popup opens', await openPopup());
  p = await stable(page, POPUP, null, { until: (v) => v.view > 0 && v.tiles.length > 0 });
  await check(tag + ': two types: the Schnellwahl has two tiles, E5 and Diesel', p.tiles.map((t) => t.text).join('|') === 'E5|Diesel' && p.tiles[0].on, p.tiles);
  await page.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
  for (let w = 0; w < 20 && (await offen()); w++) await page.waitForTimeout(250);
  await setTypes(page, ['e10']);
  m = await stable(page, TILE, null, { max: 20000, until: (t) => /E10/.test(t.face) });
  await check(tag + ': one type: the one-line face', m.face === '1,742 € · E10', m.face);
  await need(tag + ': one type: the popup opens', await openPopup());
  p = await stable(page, POPUP, null, { until: (v) => v.view > 0 && v.list > 0 });
  await check(tag + ': one type: the view, no Schnellwahl', p.view === 1 && p.tiles.length === 0, p);
}
await finish();
