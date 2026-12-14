// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/56-weather-station.js#_casoraWeatherStation custom_components/casora/scripts/local/00-finder.js#casoraWeatherStationFind custom_components/casora/scripts/casora-core.js#compassSvg custom_components/casora/scripts/casora-chart.js#_quiet dashboards/casora/button_card_templates.json#casora_weather_station custom_components/casora/panel/casora-panel-types.js#CASORA_TILE_TYPES
// Card request 383: a weather station of any make as one tile with a popup. The station is made up and lives only in this
// browser: one device with single sensors, its history answered here. Nothing but the two check dashboards is saved.
// Expected, desktop and phone (WebKit):
//   - tile: „14,2° · Wind 14 km/h SW“ on teal with the needle in the wind, rain first on blue, storm gusts first on orange
//   - popup: compass with letters, knob and the arc of the last hour; rain of 24 hours with its columns, week and month;
//     the Verlauf; readings with today's range, dew point, trend, words; every reading opens its history page
//   - on the phone: stage, rain, Verlauf, readings; nothing wider than the popup
//   - calm: no direction; without a wind sensor the temperature takes the stage; without rain sensors no rain
//   - offline: „Nicht verfügbar“, no NaN, no „unknown“
//   - Studio: the tile type is in the Add tile list
// Pictures: R9744_SHOTS=<folder>.
import { open, casoraDashboards, dashboard, studio, check, need, finish, usePage, atFinish, stable, fakeStates } from './lib.mjs';
import { ws } from '../ws.mjs';

const SHOTS = process.env.R9744_SHOTS;
const P = 'sensor.demo_wx_';
const at = (state, name, unit, dc, sc) => ({ state: String(state), attributes: { friendly_name: 'Demo Station ' + name, ...(unit ? { unit_of_measurement: unit } : {}), ...(dc ? { device_class: dc } : {}), ...(sc ? { state_class: sc } : {}) } });
const FAKE = {
  [P + 'wind']: at(14, 'Wind speed', 'km/h', 'wind_speed', 'measurement'),
  [P + 'gust']: at(28, 'Wind gust', 'km/h', 'wind_speed', 'measurement'),
  [P + 'dir']: at(225, 'Wind direction', '°', 'wind_direction'),
  [P + 'temp']: at(14.2, 'Outdoor temperature', '°C', 'temperature', 'measurement'),
  [P + 'hum']: at(71, 'Outdoor humidity', '%', 'humidity', 'measurement'),
  [P + 'press']: at(1013, 'Pressure', 'hPa', 'atmospheric_pressure', 'measurement'),
  [P + 'rate']: at(0, 'Rain rate', 'mm/h', 'precipitation_intensity', 'measurement'),
  [P + 'total']: at(503.2, 'Total rain', 'mm', 'precipitation', 'total_increasing'),
  [P + 'week']: at(11.4, 'Weekly rain', 'mm', 'precipitation', 'total_increasing'),
  [P + 'month']: at(38.6, 'Monthly rain', 'mm', 'precipitation', 'total_increasing'),
  [P + 'uv']: at(3, 'UV index', 'UV index', null, 'measurement'),
  [P + 'sun']: at(412, 'Solar radiation', 'W/m²', 'irradiance', 'measurement'),
};
const ALL = Object.keys(FAKE), WIND = [P + 'wind', P + 'gust', P + 'dir'], RAIN = ['rate', 'total', 'week', 'month'].map((x) => P + x);
const DEVICE = 'qa-weather-station';

// ── Check dashboards: a copy with the tile behind the first Casora tile of the longest row ──
const tplOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? [].concat(x.template || []) : []);
const isTile = (x) => x && x.type === 'custom:button-card' && tplOf(x).some((t) => /^casora_/.test(t) && t !== 'casora_room' && !/^casora_popup/.test(t));
const withTile = (cfg) => {
  const c = JSON.parse(JSON.stringify(cfg));
  let best = null;
  c.views.forEach((v, vi) => {
    (function walk(x) {
      if (!x || typeof x !== 'object') return;
      const n = Array.isArray(x) ? x.filter(isTile).length : 0;
      if (n && (!best || n > best.n)) best = { n, list: x, view: v.path || vi };
      Object.keys(x).forEach((k) => walk(x[k]));
    })(v);
  });
  if (best) best.list.splice(best.list.findIndex(isTile) + 1, 0, { type: 'custom:button-card', template: 'casora_weather_station', entity: P + 'wind' });
  return { config: c, view: best ? best.view : null };
};
const all = await casoraDashboards();
const D = all.filter((d) => !d.mobile).map((d) => withTile(d.config)).find((d) => d.view !== null);
const M = all.filter((d) => d.mobile).map((d) => withTile(d.config)).find((d) => d.view !== null);
await need('dashboards with a Casora tile', D && M, all.map((d) => d.url));
const c = await ws();
const made = ['qa-wetterstation', 'qa-wetterstation-mobile'];
const drop = async (k) => {
  const list = await k.cmd({ type: 'lovelace/dashboards/list' });
  for (const u of made) { const d = list.find((x) => x.url_path === u); if (d) await k.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); }
};
await drop(c);
for (const [i, cfg] of [D.config, M.config].entries()) {
  await c.cmd({ type: 'lovelace/dashboards/create', url_path: made[i], title: 'QA Wetterstation', mode: 'storage', show_in_sidebar: false, require_admin: false });
  await c.cmd({ type: 'lovelace/config/save', url_path: made[i], config: cfg });
}
atFinish(async () => { const c2 = await ws(); await drop(c2); c2.close(); c.close(); });

// In the page: the station's device and entities, and the history of its sensors.
const HOUSE = ({ ids, P, DEVICE }) => {
  const ha = document.querySelector('home-assistant');
  if (ha.__qaWx) return;
  ha.__qaWx = true;
  const ent = Object.fromEntries(ids.map((id) => [id, { entity_id: id, device_id: DEVICE, platform: 'demo', translation_key: null, labels: [] }]));
  const dev = { [DEVICE]: { id: DEVICE, name: 'Demo Station', name_by_user: null, manufacturer: 'Demo', model: 'WS-1', area_id: null, via_device_id: null, entry_type: null, disabled_by: null, identifiers: [], connections: [], labels: [], config_entries: [] } };
  const up = ha._updateHass;
  const mix = (o) => ({ ...o, ...(o.entities ? { entities: { ...o.entities, ...ent } } : {}), ...(o.devices ? { devices: { ...o.devices, ...dev } } : {}) });
  ha._updateHass = function (o) { return up.call(this, o ? mix(o) : o); };
  ha._updateHass({ entities: ha.hass.entities, devices: ha.hass.devices });
  const H = 3600, now = Date.now() / 1000, row = (h, s) => ({ s: String(s), lu: now - h * H });
  const temp = [12.9, 12.1, 11.5, 11, 10.5, 10.1, 9.7, 9.3, 9, 8.7, 8.4, 8.1, 8.2, 9, 10.3, 11.9, 13.2, 14.4, 15.3, 16, 16.4, 16.2, 15.4, 14.6];
  const hist = {
    [P + 'temp']: temp.map((v, i) => row(24 - i, v)), [P + 'wind']: temp.map((v, i) => row(24 - i, Math.round(6 + 9 * Math.abs(Math.sin(i / 4))))),
    [P + 'press']: [24, 18, 12, 8, 5, 3.5, 2, 1].map((h, i) => row(h, 1021 - i)), [P + 'sun']: [row(24, 0), row(1, 586), row(0.5, 430)],
    [P + 'dir']: [row(25, 230), row(0.9, 203), row(0.6, 252), row(0.3, 215)],
    // 3.2 mm within the last 24 hours.
    [P + 'total']: [row(25, 500), row(13.5, 500.2), row(12.5, 501), row(11.5, 502.3), row(10.5, 502.9), row(9.5, 503.1), row(4.5, 503.2)],
  };
  window.__wxHist = hist;
  const pick = (m, t) => Object.fromEntries((m.entity_ids || []).filter((id) => hist[id]).map((id) => {
    const st = t / 1000, l = hist[id], b = l.filter((x) => x.lu < st).pop();
    return [id, (b ? [{ ...b, lu: st }] : []).concat(l.filter((x) => x.lu >= st))];
  }));
  const conn = ha.hass.connection, send = conn.sendMessagePromise, sub = conn.subscribeMessage;
  const mine = (m) => m && (m.entity_ids || []).some((id) => ids.includes(id));
  conn.sendMessagePromise = function (m) { return m && m.type === 'history/history_during_period' && mine(m) ? Promise.resolve(pick(m, Date.parse(m.start_time))) : send.apply(this, arguments); };
  conn.subscribeMessage = function (cb, m) {
    if (m && m.type === 'history/stream' && mine(m)) { setTimeout(() => cb({ states: pick(m, Date.parse(m.start_time)), start_time: Date.parse(m.start_time) / 1000, end_time: Date.now() / 1000 }), 50); return Promise.resolve(() => Promise.resolve()); }
    return sub.apply(this, arguments);
  };
};
const TILE = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_weather_station') && x.getBoundingClientRect().width > 20);
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const q = (s) => { const e = b.shadowRoot.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const r = b.getBoundingClientRect(), st = b.shadowRoot.querySelector('#state'), full = st && st.querySelector('.sf-f'), card = b.shadowRoot.querySelector('ha-card');
  const pic = [...b.shadowRoot.querySelectorAll('*')].map((e) => [e.getAttribute('src'), e.getAttribute('style'), getComputedStyle(e).backgroundImage, getComputedStyle(e).webkitMaskImage].join(' ')).find((x) => /data:image\/svg/.test(x)) || '';
  let deco = ''; try { deco = decodeURIComponent(pic); } catch (e) { deco = pic; }
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, box: [r.x, r.y, r.width, r.height], name: q('#name'), face: full ? full.textContent.trim() : q('#state'), all: b.shadowRoot.textContent,
    cut: (() => { const f = st && st.querySelector('casora-statefit'); if (!f) return null; const s = [...f.children].find((x) => x.getClientRects().length); const g = document.createRange(); g.selectNodeContents(s); return Math.round((g.getBoundingClientRect().width - f.getBoundingClientRect().width) * 100) / 100; })(),
    shown: (() => { const f = st && st.querySelector('casora-statefit'), s = f && [...f.children].find((x) => x.getClientRects().length); return s ? s.textContent : ''; })(),
    inside: !!st && st.getBoundingClientRect().right <= r.right + 1, color: card ? getComputedStyle(card).getPropertyValue('--casora-icon-color-current') : '', needle: (deco.match(/rotate\((\d+)/) || [])[1] || null, cloud: /M7(%20| )15\.5/.test(deco) };
};
const POPUP = () => {
  const p = window.casoraPopup && window.casoraPopup.element;
  if (!p || !p.hasAttribute('open')) return null;
  const R = p.shadowRoot, vis = (n) => n.getClientRects && n.getClientRects().length, els = window.__pierce('*', R).filter(vis), t = (e) => (e ? e.textContent.replace(/[\s ]+/g, ' ').trim() : '');
  const has = (k) => els.filter((e) => e.classList && e.classList.contains(k));
  const stage = els.find((e) => e.getAttribute('data-casora-stage')), svg = stage && [...stage.querySelectorAll('svg')].find((s) => s.querySelector('.cl'));
  const y = (e) => (e ? Math.round(e.getBoundingClientRect().top) : null);
  const charts = els.filter((e) => e.nodeName === 'CASORA-CHART'), rain = els.find((e) => e.hasAttribute('data-casora-wx-rain')), plate = rain && rain.closest('.hui-plate');
  const verl = charts.find((x) => !rain || !rain.contains(x));
  const rows = has('hui-srow'), hs = R.querySelector('.header-status');
  const sr = window.casoraPopup.surface.getBoundingClientRect();
  return { title: t(R.querySelector('.header-title')), status: t(hs) || t(els.find((e) => /Brise|Windstille|Wind ·/.test(e.textContent) && !e.children.length)), stage: t(stage), compass: !!svg, letters: svg ? [...svg.querySelectorAll('.cl')].map(t) : [], knob: svg ? svg.querySelectorAll('.cn').length : 0,
    text: els.filter((e) => !e.children.length).map(t).join(' '), rain: t(plate), bars: rain ? window.__pierce('rect', rain).length : 0, rows: rows.map(t), chart: verl && verl.shadowRoot ? [...verl.shadowRoot.querySelectorAll('.sw button')].map((b) => t(b) + (b.querySelector('b') && b.querySelector('b').scrollWidth > b.querySelector('b').clientWidth ? ' CUT' : '')) : [], hours: verl && verl.shadowRoot ? [...verl.shadowRoot.querySelectorAll('svg text')].map(t).filter((x) => /^\d\d:00$/.test(x)).length : 0,
    order: { stage: y(stage), rain: y(rain), chart: y(charts.find((x) => !rain || !rain.contains(x))), rows: y(rows[0]) }, wide: els.filter((e) => e.getBoundingClientRect().right > sr.right + 1 && e.getBoundingClientRect().width > 1 && !e.closest('svg') && !e.matches('.scrim, .layer')).map((e) => e.nodeName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right - sr.right)) };
};
const until = async (pg, fn, ok, max = 20000) => {
  let v;
  for (const t0 = Date.now(); Date.now() - t0 < max; await pg.waitForTimeout(250)) {
    v = await pg.evaluate(fn).catch(() => null);
    if (v && ok(v)) return v;
  }
  return v;
};
const BAD = /NaN|undefined|unknown|unavailable|\bnull\b/;

for (const [tag, o, url, view, mobile] of [
  ['Desktop', { width: 1440, height: 1000, scale: 2, dark: false }, made[0], D.view, false],
  ['Phone', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: false }, made[1], M.view, true],
  ...(SHOTS ? [['Phone-dark', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: true }, made[1], M.view, true]] : []),
]) {
  const { page } = await open({ ...o, theme: 'Casora' });
  usePage(page);
  const errs = [];
  page.on('pageerror', (e) => { const t = String((e && e.message) || e); if (/Weather|weather|casora-chart|compass/.test(t + (e && e.stack))) errs.push(t); });
  const tap = (p) => (mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const load = async (states) => {
    await dashboard(page, url + '/' + view, 3);
    await page.evaluate(HOUSE, { ids: Object.keys(FAKE), P, DEVICE });
    await fakeStates(page, states, { sticky: true });
  };
  const set = (o2) => fakeStates(page, Object.fromEntries(Object.entries(o2).map(([k, v]) => [P + k, v === null ? null : { ...FAKE[P + k], state: String(v) }])), { sticky: true });
  const isOpen = () => page.evaluate(() => !!(window.casoraPopup && window.casoraPopup.element && window.casoraPopup.element.hasAttribute('open'))).catch(() => false);
  const openPopup = async (ok) => {
    for (let t = 0; t < 4 && !(await isOpen()); t++) { await tap(await page.evaluate(TILE)); for (let w = 0; w < 16 && !(await isOpen()); w++) await page.waitForTimeout(250); }
    await until(page, POPUP, ok);
    return stable(page, POPUP, null, { quiet: 1000, max: 8000 });
  };
  const closePopup = async () => {
    await page.evaluate(() => window.casoraPopup && window.casoraPopup.close());
    for (let w = 0; w < 20 && (await isOpen()); w++) await page.waitForTimeout(250);
    await page.waitForTimeout(500);
  };
  const shotTile = async (name) => {
    if (!SHOTS) return;
    await page.waitForTimeout(1200);
    const [x, y, w, h] = (await page.evaluate(TILE)).box;
    await page.screenshot({ path: `${SHOTS}/tile_${name}_${tag.toLowerCase()}.png`, clip: { x: Math.max(0, x - 30), y: Math.max(0, y - 30), width: w + 60, height: h + 60 } });
  };

  // ── Tile ──
  await load(FAKE);
  let m = await until(page, TILE, (t) => /Wind 14/.test(t.face) && t.needle);
  await need(tag + ': the tile is on the page', m);
  await check(tag + ': tile: temperature and wind, teal, the needle blows to the north-east', m.name === 'Wetterstation' && m.face === '14,2° · Wind 14 km/h SW' && /teal|4E9E95/i.test(m.color) && m.needle === '45' && m.inside, { ...m, all: undefined });
  await shotTile('normal');
  await set({ rate: 1.1, temp: 11.8 });
  m = await until(page, TILE, (t) => /Regen/.test(t.face));
  await check(tag + ': tile: rain first, blue, the cloud', m.face === 'Regen 1,1 mm/h · 11,8°' && /blue|5B8FC9/i.test(m.color) && m.cloud && m.inside, { ...m, all: undefined });
  await shotTile('rain');
  await set({ rate: 1.1, gust: 74, wind: 48, dir: 290, temp: 9.4 });
  m = await until(page, TILE, (t) => /Böen/.test(t.face));
  await check(tag + ': tile: storm gusts first, orange', m.face === 'Böen 74 km/h · 9,4°' && /orange|DE8A4E/i.test(m.color) && m.needle === '110' && m.inside, { ...m, all: undefined });
  await page.waitForTimeout(600);
  m = await page.evaluate(TILE);
  await check(tag + ': tile: the line is whole, on the phone its short form', m.cut <= 0.1 && m.shown === (mobile ? 'Böen 74 km/h' : 'Böen 74 km/h · 9,4°'), [m.shown, m.cut]);
  await shotTile('storm');

  // ── Popup with everything ──
  await set({ rate: 0, gust: 28, wind: 14, dir: 225, temp: 14.2 });
  await until(page, TILE, (t) => /Wind 14/.test(t.face));
  let p = await openPopup((v) => v.bars > 10 && v.rows.length >= 5 && /Höchstwert/.test(v.text));
  await need(tag + ': the tap opens the popup', p);
  await check(tag + ': head: the wind in words and the trend', p.title === 'Wetterstation' && /^Schwache Brise/.test(p.status) && /Luftdruck fällt/.test(p.status), [p.title, p.status]);
  await check(tag + ': compass with letters, knob, speed, direction and gusts', p.compass && p.letters.join('') === 'NOSW' && p.knob > 0 && /Wind.*14.*km\/h.*Südwest.*Böen bis 28/.test(p.stage), [p.letters, p.knob, p.stage]);
  await check(tag + ': rain of the last 24 hours with columns, week and month', /3,2 ?mm/.test(p.rain) && /letzte 24 Stunden/.test(p.rain) && /11,4 mm Woche/.test(p.rain) && /38,6 mm Monat/.test(p.rain) && p.bars >= 24, [p.rain, p.bars]);
  await check(tag + ': readings', [/^Temperatur.*Heute 8,1° bis 16,4°.*14,2°|^Temperatur.*Heute .*° bis .*°.*14,2°/, /^Luftfeuchte.*Taupunkt 9,0°.*71 ?%/, /^Luftdruck.*Fällt seit 3 Std\..*1\.?013 ?hPa/, /^UV-Index.*Mittel.*3/, /^Sonne.*412 ?W\/m²/].every((re) => p.rows.some((r) => re.test(r))), p.rows);
  await check(tag + ': the Verlauf with its choice, no name cut, hours below', p.chart.join() === 'Temperatur,Wind,Druck' && p.hours >= 3, [p.chart, p.hours]);
  await check(tag + ': nothing wider than the popup, no raw states', p.wide.length === 0 && !BAD.test(p.text), [p.wide, (p.text.match(BAD) || [])[0]]);
  if (mobile) await check(tag + ': order: stage, rain, Verlauf, readings', p.order.stage < p.order.rain && p.order.rain < p.order.chart && p.order.chart < p.order.rows, p.order);
  if (SHOTS) {
    if (mobile) {   // the whole content: a window as high as the sheet
      const h = await page.evaluate(() => Math.max(...window.__pierce('*', window.casoraPopup.element.shadowRoot).map((e) => e.scrollHeight || 0)));
      await page.screenshot({ path: `${SHOTS}/popup_${tag.toLowerCase()}_top.png` });
      await page.setViewportSize({ width: 393, height: Math.min(h + 160, 2400) });
      await page.waitForTimeout(1500);
    }
    await page.screenshot({ path: `${SHOTS}/popup_${tag.toLowerCase()}.png` });
    if (mobile) { await page.setViewportSize({ width: 393, height: 852 }); await page.waitForTimeout(800); }
  }
  // A reading opens its history page.
  const row = await page.evaluate(() => {
    const e = window.__pierce('.hui-srow', window.casoraPopup.element.shadowRoot).find((x) => /Luftfeuchte/.test(x.textContent) && x.getClientRects().length);
    if (!e) return null;
    e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  if (row) await tap(row);
  const page2 = await until(page, POPUP, (v) => !v.compass && /Luftfeuchte|Humidity|humidity/.test(v.title + v.text), 10000);
  await check(tag + ': a reading opens its history page', page2 && !page2.compass, page2 && [page2.title, page2.compass]);
  await closePopup();

  // ── Calm ──
  await set({ wind: 0, gust: 0 });
  m = await until(page, TILE, (t) => /Windstill/.test(t.face));
  await check(tag + ': calm: the tile says so, no needle', m.face === '14,2° · Windstill' && m.needle === null, { ...m, all: undefined });
  p = await openPopup((v) => v.compass);
  await check(tag + ': calm: no knob, no direction', p && p.compass && p.knob === 0 && /^Windstille/.test(p.status) && !/Südwest/.test(p.stage), p && [p.knob, p.status, p.stage]);
  await closePopup();

  // ── Offline ──
  await fakeStates(page, Object.fromEntries(ALL.map((id) => [id, { ...FAKE[id], state: 'unavailable' }])), { sticky: true });
  m = await until(page, TILE, (t) => /Nicht verfügbar|Offline/i.test(t.face));
  await check(tag + ': offline: the tile says so', m && /Nicht verfügbar|Offline/i.test(m.face) && !BAD.test(m.face), m && m.face);
  if (SHOTS) await shotTile('offline');
  p = await openPopup((v) => /Nicht verfügbar/.test(v.text));
  await check(tag + ': offline: the popup says so, without raw states', p && /Nicht verfügbar/.test(p.text) && !BAD.test(p.text), p && [p.status, p.stage, (p.text.match(BAD) || [])[0]]);
  p = await until(page, POPUP, (v) => /°C Zuletzt/.test(v.text));
  await check(tag + ': offline: the Verlauf calls its number the last one, not „Jetzt“', p && /°C Zuletzt/.test(p.text) && !/°C Jetzt/.test(p.text), p && (p.text.match(/\S+ °C \S+/) || [])[0]);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/popup_offline_${tag.toLowerCase()}.png` });
  await closePopup();

  // ── Without wind, without rain ──
  const only = async (gone, anchor) => {
    await fakeStates(page, { ...FAKE, ...Object.fromEntries(gone.map((id) => [id, null])) }, { sticky: true });
    return page.evaluate(async ({ anchor, gone }) => {
      const ha = document.querySelector('home-assistant'), h = { ...ha.hass, entities: { ...ha.hass.entities } };
      gone.forEach((id) => delete h.entities[id]);
      const m = window._casoraWeatherStation.popup({ entity_id: anchor }, h, {});
      const html = window._casoraWeatherStation.sec('stage', { id: anchor, vars: {} }, h.states, h, null);
      return { text: JSON.stringify(m), stage: html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), tile: window._casoraWeatherStation.tileState(h.states[anchor], h, h.states, {}) };
    }, { anchor, gone });
  };
  const nw = await only(WIND, P + 'total');
  await check(tag + ': without wind the temperature takes the stage', /Temperatur/.test(nw.stage) && /14,2/.test(nw.stage) && !/km\/h/.test(nw.stage) && nw.tile === '14,2° · 71 %', [nw.stage, nw.tile]);
  const nr = await only(RAIN, P + 'wind');
  await check(tag + ': without rain sensors no rain part', !/sec\(\\*"rain/.test(nr.text) && /sec\(\\*"readings/.test(nr.text), nr.text.slice(0, 300));
  await check(tag + ': no errors in the console', errs.length === 0, errs.slice(0, 3));

  // ── Studio ──
  if (!mobile) {
    await studio(page, made[0]);
    const hit = await page.evaluate(async () => {
      const b = window.__pierce('.addbar.tileadd button.scadd')[0];
      if (!b) return 'no button';
      b.scrollIntoView({ block: 'center' });
      b.click();
      await new Promise((r) => setTimeout(r, 1500));
      const menu = window.__pierce('.combo-menu').find((x) => x.getClientRects().length);
      return menu ? [...menu.querySelectorAll('.combo-opt')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((x) => /Wetterstation|Weather station/.test(x)) : 'no menu';
    });
    await check('Studio: the tile is in the Add tile list, with its description', Array.isArray(hit) && hit.length === 1 && /Regen|rain/.test(hit[0]), hit);
  }
  await page.context().close();
}
await finish();
