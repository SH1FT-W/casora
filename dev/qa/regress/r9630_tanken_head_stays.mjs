// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#CasoraPopup,CasoraPopupHass,_paintSoft,_mirrorHead,_headFallback,_claimHead,_releaseHead custom_components/casora/scripts/local/12-tanken.js#K.open,K.leave
// #312: the car popup's fuel prices page („Tanken“) writes its title and status line once. While it stayed open, the
// car popup's own repaints put the car's head back: a change on <html> (theme switch, MutationObserver → _paintSoft)
// the title, a hass update (350 ms timer → _mirrorHead) the status line. Expected: the head stays „Tanken“ with the
// fuel status until ‹, then the car popup's title and status line come back.
// The fuel sensor is faked in the browser only (made-up stations), nothing is stored in HA.
import { open, casoraDashboards, dashboard, check, need, finish, fakeStates, usePage } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === 'qa-arbeit') || all.find((d) => !d.mobile);
await need('ein Casora-Dashboard', desk, all.map((d) => d.url));

const SID = 'sensor.casora_tanken_qa_testauto_e10';
const CENTER = [50.11, 8.682];
const stations = [
  { n: 'Freie Tankstelle Mühlweg', b: 'Freie', p: 1.689, o: true, d: 2.8 },
  { n: 'Autohof Nord', b: 'JET', p: 1.699, o: true, d: 4.6 },
  { n: 'Tankpunkt Südring', b: 'Tankpunkt', p: 1.719, o: true, d: 1.2 },
].map((s, i) => ({ ...s, lat: CENTER[0] + i / 300, lng: CENTER[1] }));
const sensor = (dev) => ({ state: '1.689', attributes: { car_device_id: dev, car_name: 'Testauto', fuel: 'e10',
  friendly_name: 'Testauto günstigster Preis Super E10', unit_of_measurement: '€/L', source: 'key', origin: 'home',
  radius_km: 5, center: null, updated: new Date().toISOString(), count: stations.length, stations, error: null,
  typical: null, low: null, high: null, days: 2, learn_days_left: 5 } });

// Car tile mounted in the browser (car found by its range sensor), service calls caught.
const mount = (pg) => pg.evaluate(async () => {
  const ha = document.querySelector('home-assistant');
  const conn = ha.hass.connection;
  if (!conn.__qaSend) {
    conn.__qaSend = conn.sendMessagePromise.bind(conn);
    conn.sendMessagePromise = (m) => (m && m.type === 'call_service' ? Promise.resolve({}) : conn.__qaSend(m));
  }
  const C = window._casoraCar;
  const anchor = C && C.id(null, 'reichweite_kombiniert', 'sensor');
  if (!anchor) return null;
  const old = window.__pierce('button-card').find((b) => { const r = b.getBoundingClientRect(); return r.width > 120 && r.width < 420 && r.height > 60 && r.top > 100; });
  const el = document.createElement('button-card');
  el.setConfig({ type: 'custom:button-card', template: 'casora_car', entity: anchor, name: 'Auto' });
  el.hass = ha.hass;
  if (old) old.parentNode.insertBefore(el, old); else document.body.appendChild(el);
  window.__qaTile = el;
  await new Promise((r) => setTimeout(r, 1000));
  return { anchor, dev: (ha.hass.entities[anchor] || {}).device_id || null };
});
const openPopup = async (pg) => {
  await pg.evaluate(() => {
    const el = window.__qaTile;
    el.hass = document.querySelector('home-assistant').hass;
    el.addEventListener('hass-action', (ev) => { const act = ev.detail && ev.detail.config && (ev.detail.config.icon_tap_action || ev.detail.config.tap_action);
      if (act && act.casora_popup && window.casoraPopup) { ev.stopPropagation(); window.casoraPopup.open(act.casora_popup); } }, { capture: true, once: true });
    el._handleAction({ detail: { action: 'tap' } }, { isIcon: !!el._hasIconActions });
  });
  for (let i = 0; i < 30; i++) {
    if (await pg.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface) && window.__pierce('.hui-srow', window.casoraPopup.surface).length > 0)) break;
    await pg.waitForTimeout(250);
  }
  await pg.waitForTimeout(900);
};
const head = (pg) => pg.evaluate(() => {
  const sr = window.casoraPopup.element.shadowRoot;
  const st = sr.querySelector('.header-status');
  return { title: sr.querySelector('.header-title').textContent.replace(/​/g, ''), status: st && !st.hidden ? st.textContent.replace(/\s+/g, ' ').trim() : '',
    view: window.__pierce('.casora-tank-view', window.casoraPopup.surface).some((e) => e.getBoundingClientRect().height > 0),
    soft: window.casoraPopup.element.hasAttribute('soft') };
});
const tap = (pg, sel) => pg.evaluate((sel) => {
  const el = window.__pierce(sel, window.casoraPopup.surface).find((e) => e.getBoundingClientRect().height > 0);
  if (!el) return false;
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
  return true;
}, sel);

const { page } = await open({ width: 1440, height: 900, theme: 'Casora' });
usePage(page);
await dashboard(page, desk.url);
const car = await mount(page);
await need('Auto im Testhaus', car && car.dev, car);
const real = await page.evaluate(() => Object.keys(document.querySelector('home-assistant').hass.states).filter((k) => k.startsWith('sensor.casora_tanken_')));
const none = Object.fromEntries(real.map((k) => [k, null]));
await fakeStates(page, { ...none, [SID]: sensor(car.dev) }, { sticky: true });
await openPopup(page);
const carHead = await head(page);
await need('Auto-Popup im Weich-Look mit Titel', carHead && carHead.soft && carHead.title && carHead.title !== 'Tanken', carHead);

await need('Zeile „Tanken“ im Auto-Popup', await tap(page, '.casora-tank-row, [data-casora-page^="tanken"]'));
await page.waitForTimeout(800);
const h0 = await head(page);
await check('Ansicht „Tanken“: Titel und Tank-Status im Kopf', h0.view && h0.title === 'Tanken' && /ab 1,69 €/.test(h0.status), h0);

// Theme switch / <html> attribute change: the popup repaints its frame (120 ms debounce).
await page.evaluate(() => document.documentElement.classList.toggle('qa-r9630'));
await page.waitForTimeout(600);
const h1 = await head(page);
await check('Änderung an <html>: Titel bleibt „Tanken“', h1.view && h1.title === 'Tanken', h1);

// hass update while the page is open: the 350 ms timer mirrors the head again.
await fakeStates(page, { [car.anchor]: { state: '321', attributes: {} } });
await page.waitForTimeout(900);
const h2 = await head(page);
await check('hass-Update: Statuszeile bleibt der Tank-Status', h2.view && h2.title === 'Tanken' && /ab 1,69 €/.test(h2.status), h2);

// ‹: the car popup's head again.
await tap(page, '.header-back');
await page.waitForTimeout(800);
const h3 = await head(page);
await check('Zurück: Titel und Statuszeile des Autos', !h3.view && h3.title === carHead.title && !/ab 1,69 €/.test(h3.status) && !!h3.status, { h3, carHead });
// After ‹ the car's head follows the car again.
await page.evaluate(() => document.documentElement.classList.toggle('qa-r9630'));
await page.waitForTimeout(600);
const h4 = await head(page);
await check('Zurück: Kopf folgt wieder dem Auto-Popup', h4.title === carHead.title, h4);

await page.evaluate(() => { document.documentElement.classList.remove('qa-r9630'); if (window.casoraPopup) window.casoraPopup.close(); });
await finish();
