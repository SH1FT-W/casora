// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/charging.py custom_components/casora/scripts/local/45-charging.js#X.tile,X.popup,X.tileText,X.body dashboards/casora/button_card_templates.json#casora_charging custom_components/casora/panel/casora-panel-types.js#CASORA_TILE_TYPES
// Issue 375: the chargers nearby without a car, for example for visitors: a tile „Ladesäulen“ of its own that opens the
// list of the car popup. The house of this test has no car (every entity of the test car is taken out in the browser).
// Expected, desktop and phone:
//   - no key: the tile says „Nicht eingerichtet“, its popup where to set it up
//   - the service refuses (wrong key): the tile says „Nicht verfügbar“, the popup names the reason
//   - with a key: „10 in der Nähe“; a tap opens „Ladesäulen“ around home with the list, the switch works, nothing about a
//     battery, the footer has the time of the answer; Casora is asked for the list without a car
//   - Studio: „Chargers nearby“ is in the Add tile list
// The chargers come from the test house's fake Open Charge Map (dev/casora_mock/openchargemap.py); the key is removed again
// at the end. Pictures: R9742_SHOTS=<folder>.
import { open, casoraDashboards, dashboard, studio, check, need, finish, usePage, atFinish, stable, fakeStates } from './lib.mjs';
import { ws } from '../ws.mjs';

const KEY = '12345678-abcd-4ef0-9876-0123456789ab', BAD = '00000000-0000-0000-0000-000000000000';
const SHOTS = process.env.R9742_SHOTS;

// ── Check dashboards: a copy with the tile in the longest row of Casora tiles, behind the first one ──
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
  if (best) best.list.splice(best.list.findIndex(isTile) + 1, 0, { type: 'custom:button-card', template: 'casora_charging' });
  return { config: c, view: best ? best.view : null };
};
const all = await casoraDashboards();
const D = all.filter((d) => !d.mobile).map((d) => withTile(d.config)).find((d) => d.view !== null);
const M = all.filter((d) => d.mobile).map((d) => withTile(d.config)).find((d) => d.view !== null);
await need('dashboards with a Casora tile', D && M, all.map((d) => d.url));
const c = await ws();
const made = ['qa-laden', 'qa-laden-mobile'];
const drop = async (k) => {
  const list = await k.cmd({ type: 'lovelace/dashboards/list' });
  for (const u of made) { const d = list.find((x) => x.url_path === u); if (d) await k.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); }
};
await drop(c);
for (const [i, cfg] of [D.config, M.config].entries()) {
  await c.cmd({ type: 'lovelace/dashboards/create', url_path: made[i], title: 'QA Laden', mode: 'storage', show_in_sidebar: false, require_admin: false });
  await c.cmd({ type: 'lovelace/config/save', url_path: made[i], config: cfg });
}
const setKey = (key) => c.cmd({ type: 'casora/charging/set', key });
atFinish(async () => {
  const c2 = await ws();
  await c2.cmd({ type: 'casora/charging/set', key: '' });
  await drop(c2);
  c2.close();
  c.close();
});

const TILE = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_charging') && x.getBoundingClientRect().width > 20);
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const q = (s) => { const e = b.shadowRoot.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const r = b.getBoundingClientRect(), st = b.shadowRoot.querySelector('#state');
  const icon = b.shadowRoot.querySelector('#icon');
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, box: [r.x, r.y, r.width, r.height], name: q('#name'), face: q('#state'),
    inside: !!st && st.getBoundingClientRect().right <= r.right + 1, icon: icon ? icon.getAttribute('src') || getComputedStyle(icon).webkitMaskImage : '' };
};
const POPUP = () => {
  const P = window.casoraPopup, s = P && P.surface;
  if (!s) return null;
  const boxes = window.__pierce('[data-casora-charge-box]').filter((e) => e.getBoundingClientRect().height > 0), box = boxes[0];
  const root = P.element.shadowRoot, t = (e) => (e ? e.textContent.replace(/[\s ]+/g, ' ').trim() : '');
  const hs = root.querySelector('.header-status'), r = s.getBoundingClientRect(), gear = root.querySelector('.header-gear');
  return { title: t(root.querySelector('.header-title')), status: hs && !hs.hidden ? t(hs) : '', boxes: boxes.length, text: t(box), gear: !!gear && !gear.hidden,
    rows: box ? [...box.querySelectorAll('.ch-list [data-casora-go]')].map(t) : [], segs: box ? [...box.querySelectorAll('.hui-sg')].map((e) => t(e) + (e.classList.contains('on') ? '*' : '')) : [],
    src: box ? t(box.querySelector('.ch-src')) : '', scale: !!(box && box.querySelector('.ch-scale')), width: Math.round(r.width),
    why: !!box && [...box.querySelectorAll('.ch-why')].some((e) => e.scrollWidth > e.clientWidth + 1), over: !!box && box.scrollWidth > box.clientWidth + 1 };
};
const SEG = (label) => {
  const el = window.__pierce('[data-casora-charge-box] .hui-sg').find((e) => e.textContent.trim() === label && e.getBoundingClientRect().width > 0);
  if (!el) return null;
  el.scrollIntoView({ block: 'center' });
  const q = el.getBoundingClientRect();
  return { x: q.x + q.width / 2, y: q.y + q.height / 2 };
};

// Waits for a value that fits (the service may say „wait“ for ten seconds first), else the last one.
const until = async (pg, fn, ok, max = 45000) => {
  let v;
  for (const t0 = Date.now(); Date.now() - t0 < max; await pg.waitForTimeout(250)) {
    v = await pg.evaluate(fn).catch(() => null);
    if (v && ok(v)) return v;
  }
  return v;
};

for (const [tag, o, url, view, mobile] of [
  ['Desktop', { width: 1440, height: 1000, scale: 2, dark: false }, 'qa-laden', D.view, false],
  ['Phone', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: false }, 'qa-laden-mobile', M.view, true],
]) {
  const { page } = await open({ ...o, theme: 'Casora' });
  usePage(page);
  await page.route(/s2\/favicons/, (r) => r.abort());
  const errs = [];
  // WebKit reports files cut off by the reload as errors, and Home Assistant repeats that for button-card: not ours.
  // If button-card were really missing, the tile would not be there and the checks above would fail.
  const RELOAD = /access control checks|Importing a module script failed|Failed to load Lovelace resource \S+button-card\.js/;
  page.on('pageerror', (e) => { const t = String((e && e.message) || e); if (!RELOAD.test(t)) errs.push(t); });
  page.on('console', (m) => { if (m.type() === 'error' && !RELOAD.test(m.text()) && /button-card|_casoraCharge|TypeError/i.test(m.text())) errs.push(m.text()); });
  const tap = (at) => (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
  // Loads the page anew, without the test car, and records what is asked for the list.
  let first = true;
  const load = async () => {
    if (!first) await page.reload();
    first = false;
    await dashboard(page, url + '/' + view, 3);
    await page.evaluate(() => {
      const ha = document.querySelector('home-assistant'), conn = ha.hass.connection, orig = conn.sendMessagePromise;
      window.__asked = [];
      conn.sendMessagePromise = function (m) { if (m && m.type === 'casora/charging/list') window.__asked.push(m); return orig.apply(this, arguments); };
    });
    const car = await page.evaluate(() => Object.keys(document.querySelector('home-assistant').hass.states).filter((id) => /testlimousine/.test(id)));
    await fakeStates(page, Object.fromEntries(car.map((id) => [id, null])), { sticky: true });
    return car.length;
  };
  const face = (re) => until(page, TILE, (t) => re.test(t.face));
  const isOpen = () => page.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface)).catch(() => false);
  const openPopup = async (ok) => {
    for (let t = 0; t < 4 && !(await isOpen()); t++) {
      await tap(await page.evaluate(TILE));
      for (let w = 0; w < 16 && !(await isOpen()); w++) await page.waitForTimeout(250);
    }
    await until(page, POPUP, ok, 30000);
    return stable(page, POPUP, null, { quiet: 1000, max: 8000 });
  };
  const closePopup = async () => {
    await page.evaluate(() => window.casoraPopup && window.casoraPopup.close());
    for (let w = 0; w < 20 && (await isOpen()); w++) await page.waitForTimeout(250);
  };

  // ── No key ──
  await setKey('');
  const cars = await load();
  await check(tag + ': the test car was there and is taken out', cars > 0, cars);
  let m = await face(/Nicht eingerichtet/);
  await need(tag + ': the tile is on the page', m);
  await check(tag + ': no key: „Ladesäulen“, „Nicht eingerichtet“, with its symbol', m.name === 'Ladesäulen' && m.face === 'Nicht eingerichtet' && m.inside && /ev-charger/.test(m.icon), m);
  let p = await openPopup((v) => /Studio/.test(v.text));
  await check(tag + ': no key: the popup says where to set it up', p && p.title === 'Ladesäulen' && /Einstellen im Studio → Ladesäulen in der Nähe/.test(p.text) && p.rows.length === 0, p);
  await closePopup();

  // ── The service refuses ──
  await setKey(BAD);
  await load();
  m = await face(/Nicht verfügbar/);   // „wait“ first when the last request was seconds ago: the tile asks again by itself
  await check(tag + ': error answer: the tile says „Nicht verfügbar“', m && m.face === 'Nicht verfügbar', m);
  p = await openPopup((v) => /Schlüssel/.test(v.text));
  await check(tag + ': error answer: the popup names the reason, no list', p && /Ladesäulen gerade nicht abrufbar/.test(p.text) && /nimmt den Schlüssel nicht an/.test(p.text) && p.rows.length === 0, p);
  await closePopup();

  // ── With a key ──
  await setKey(KEY);
  await load();
  m = await face(/\d+ in der Nähe/);
  await check(tag + ': „10 in der Nähe“, nothing cut off', m && m.face === '10 in der Nähe' && m.inside, m);
  if (SHOTS) {
    await page.waitForTimeout(1500);
    const [x, y, w, h] = (await page.evaluate(TILE)).box;
    await page.screenshot({ path: `${SHOTS}/tile_${tag.toLowerCase()}.png` });
    await page.screenshot({ path: `${SHOTS}/tile_${tag.toLowerCase()}_close.png`, clip: { x: Math.max(0, x - 30), y: Math.max(0, y - 30), width: w + 60, height: h + 60 } });
  }
  p = await openPopup((v) => v.rows.length > 0);
  await need(tag + ': the tap opens the popup', p);
  await check(tag + ': the head says from how near, how many and around home', p.title === 'Ladesäulen' && /^ab 0,4 km/.test(p.status) && /10 Ladesäulen/.test(p.status), p.status);
  await check(tag + ': the list of ten, the nearest first, once', p.boxes === 1 && p.rows.length === 10 && /^Rathausplatz/.test(p.rows[0]) && !p.over, { boxes: p.boxes, rows: p.rows.length, first: p.rows[0], over: p.over });
  await check(tag + ': the card names the nearest fast charger and stays inside its width', p.why === false && /Nächster Schnelllader/i.test(p.text), p.why);
  await check(tag + ': no battery, no car', !p.scale && !/Akku|Auto\b/.test(p.text), p.text.slice(0, 200));
  const clock = await page.evaluate(() => { const h = document.querySelector('home-assistant').hass, d = window._casoraCharge.data['~home'];
    return window.casoraClockText(h, window.casoraUse12(h), new Date(d.updated)); });
  await check(tag + ': footer: around home, the time of the answer, the source', /Rund um Zuhause/.test(p.src) && p.src.includes('Stand ' + clock) && /Open Charge Map, CC BY 4\.0/.test(p.src), { src: p.src, clock });
  await check(tag + ': the gear is there', p.gear);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/popup_${tag.toLowerCase()}.png` });
  await tap(await page.evaluate(SEG, 'Kostenlos'));
  p = await until(page, POPUP, (v) => v.segs[2] === 'Kostenlos*', 8000);
  await check(tag + ': the switch shows the three free ones', p.segs[2] === 'Kostenlos*' && p.rows.length === 3, { segs: p.segs, rows: p.rows });
  const asked = await page.evaluate(() => window.__asked);
  await check(tag + ': Casora was asked for the list without a car, and not at every redraw', asked.length > 0 && asked.length <= 4 && asked.every((a) => !('device_id' in a)), asked);
  await closePopup();
  m = await page.evaluate(TILE);
  await check(tag + ': the tile keeps its number', m.face === '10 in der Nähe', m);
  await check(tag + ': no errors in the console', errs.length === 0, errs.slice(0, 3));

  // ── Studio: offered in the Add tile list ──
  if (!mobile) {
    await studio(page, 'qa-laden');
    const hit = await page.evaluate(async () => {
      const b = window.__pierce('.addbar.tileadd button.scadd')[0];
      if (!b) return 'no button';
      b.scrollIntoView({ block: 'center' });
      b.click();
      await new Promise((r) => setTimeout(r, 1500));
      const menu = window.__pierce('.combo-menu').find((x) => x.getClientRects().length);
      return menu ? [...menu.querySelectorAll('.combo-opt')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((x) => /Ladesäulen|Chargers/.test(x)) : 'no menu';
    });
    await check('Studio: the tile is in the Add tile list, with its description', Array.isArray(hit) && hit.length === 1 && /Zuhause|home/.test(hit[0]), hit);
  }
  await page.context().close();
}
await finish();
