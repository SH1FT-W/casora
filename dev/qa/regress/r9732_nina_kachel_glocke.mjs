// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/01-basis.js#casoraWarnings,isWarnSource dashboards/casora/button_card_templates.json#casora_weather_warning,casora_popup_weather_warning
// NINA since HA 2026.11: the warning slot (binary_sensor, translation_key warning) carries only `id`; headline,
// severity, sender and area sit in diagnostic sensors of the region's device. The weather warning tile and the bell
// read the slot's attributes only and showed a generic „Wetterwarnung“ at the lowest level. A tile on slot 1, slot 1
// Orkanböen (severe), slot 2 a fire (minor). Expected (desktop and phone 393): the tile says „Orkanböen“, its popup
// shows both headlines, the bell has „Wetterwarnung: Orkanböen“ with „Unwetter“ and „Wetterwarnung: Großbrand …“.
// The entities are made up and live only in the browser; the tile sits in copies of the test dashboards, removed at
// the end. Pictures: NINA_BILDER=<folder>.
import fs from 'node:fs';
import { open, usePage, casoraDashboards, dashboard, check, need, finish, atFinish, stable } from './lib.mjs';
import { ws } from '../ws.mjs';

const BILDER = process.env.NINA_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });
const ID = (n) => 'binary_sensor.qa_nina_ort_warnung_' + n;

const tplOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? [].concat(x.template || []) : []);
const withTile = (cfg) => {
  const c = JSON.parse(JSON.stringify(cfg));
  let done = false;
  (function walk(x) {
    if (done || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) {
      for (let i = 0; i < x.length && !done; i++) {
        if (x[i] && x[i].type === 'custom:button-card' && tplOf(x[i]).some((t) => /^casora_(light|switch|thermostat|cover|media|recipe|battery)/.test(t))) {
          x.splice(i, 0, { type: 'custom:button-card', template: 'casora_weather_warning', entity: ID(1), variables: { sensors: [] } });
          done = true;
          return;
        }
        walk(x[i]);
      }
      return;
    }
    Object.keys(x).forEach((k) => walk(x[k]));
  })(c.views[0]);
  return { config: c, view: c.views[0].path || 0, done };
};
const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && withTile(d.config).done);
const phone = all.find((d) => d.mobile && withTile(d.config).done);
await need('Dashboards mit Platz für die Warn-Kachel', desk && phone, all.map((d) => d.url));
const made = [];
const save = async (url, cfg, title) => {
  const c = await ws();
  try {
    const list = await c.cmd({ type: 'lovelace/dashboards/list' });
    if (!list.some((d) => d.url_path === url)) {
      await c.cmd({ type: 'lovelace/dashboards/create', url_path: url, title, mode: 'storage', show_in_sidebar: false, require_admin: false });
      made.push(url);
    }
    await c.cmd({ type: 'lovelace/config/save', url_path: url, config: cfg });
  } finally { c.close(); }
};
atFinish(async () => {
  const c = await ws();
  try {
    const list = await c.cmd({ type: 'lovelace/dashboards/list' });
    for (const u of made) { const d = list.find((x) => x.url_path === u); if (d) await c.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); }
  } finally { c.close(); }
});
const D = withTile(desk.config), M = withTile(phone.config);
await save('qa-nina2611', D.config, 'QA NINA 2026.11');
await save('qa-nina2611-mobile', M.config, 'QA NINA 2026.11 Handy');

// ── NINA in the HA 2026.11+ shape ──
const scenario = () => {
  const now = Date.now(), iso = (h) => new Date(now + h * 3600000).toISOString();
  const entities = {}, states = {};
  const put = (id, state, attributes, reg) => {
    states[id] = { entity_id: id, state, attributes, context: { id: 'qa' }, last_changed: iso(-1), last_updated: iso(-1) };
    entities[id] = { entity_id: id, platform: 'nina', device_id: 'qa_nina_ort', area_id: null, labels: [], entity_category: null, ...reg };
  };
  const W = {
    1: { headline: 'Amtliche WARNUNG vor ORKANBÖEN', severity: 'severe', sender: 'Deutscher Wetterdienst', affected_areas: 'Teststadt' },
    2: { headline: 'Gefahreninformation: Großbrand in Teststadt-Nord', severity: 'minor', sender: 'Leitstelle Teststadt', affected_areas: 'Teststadt' },
  };
  for (let n = 1; n <= 3; n++) {
    put(ID(n), W[n] ? 'on' : 'off', W[n] ? { id: 'qa.nina.' + n, device_class: 'safety', friendly_name: 'QA Ort Warnung ' + n }
      : { device_class: 'safety', friendly_name: 'QA Ort Warnung ' + n }, { translation_key: 'warning' });
    for (const k of ['headline', 'severity', 'sender', 'affected_areas', 'more_info_url']) {
      put('sensor.qa_nina_ort_' + k + '_' + n, W[n] && W[n][k] ? W[n][k] : 'unknown', { friendly_name: 'QA Ort ' + k + ' ' + n },
        { translation_key: k, entity_category: 'diagnostic' });
    }
  }
  return { entities, devices: { qa_nina_ort: { id: 'qa_nina_ort', name: 'QA Ort', area_id: null, entry_type: 'service' } }, states };
};
const inject = (pg) => pg.evaluate((sc) => {
  const ha = document.querySelector('home-assistant');
  const merge = (obj) => {
    if (!obj) return obj;
    const o = { ...obj };
    if (obj.entities) o.entities = { ...obj.entities, ...sc.entities };
    if (obj.devices) o.devices = { ...obj.devices, ...sc.devices };
    if (obj.states) o.states = { ...obj.states, ...sc.states };
    return o;
  };
  const orig = ha.__qaNinaOrig || ha._updateHass;
  ha.__qaNinaOrig = orig;
  ha._updateHass = function (obj) { return orig.call(this, merge(obj)); };
  const h = ha.hass;
  orig.call(ha, merge({ entities: h.entities, devices: h.devices, states: h.states }));
}, scenario());

const refresh = (pg) => pg.evaluate(() => window._casoraNotify && window._casoraNotify.refresh());
const BELL = () => { const r = window.__pierce('.casora-bell').map((e) => e.getBoundingClientRect()).find((r) => r.width > 0 && r.top >= 0 && r.bottom <= innerHeight);
  return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const MENU = () => window.__pierce('.casora-notify-menu .hui-srow').filter((r) => r.getBoundingClientRect().height > 0)
  .map((r) => r.textContent.replace(/\s+/g, ' ').trim());
const POPUP = () => {
  const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
  if (!p) return null;
  const parts = [];
  const walk = (n) => n.childNodes.forEach((c) => {
    if (c.nodeType === 3) { if (c.parentNode && c.parentNode.nodeName !== 'STYLE') parts.push(c.textContent); return; }
    if (c.nodeType !== 1 || c.nodeName === 'STYLE') return;
    if (c.shadowRoot) walk(c.shadowRoot);
    walk(c);
  });
  walk(p.shadowRoot);
  return parts.join(' ').replace(/\s+/g, ' ').slice(0, 4000);
};
const closePopup = async (pg) => {
  await pg.evaluate(() => window.__pierce('casora-popup').forEach((p) => p.hasAttribute('open') && p.close()));
  await pg.waitForTimeout(700);
};
const settle = (pg) => (BILDER ? pg.waitForTimeout(1600) : null);
const tap = (pg, mobile, at) => (mobile ? pg.touchscreen.tap(at.x, at.y) : pg.mouse.click(at.x, at.y));
const TILE = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_weather_warning') && x.getClientRects().length);
  if (!b) return null;
  b.scrollIntoView({ block: 'center' });
  const r = b.getBoundingClientRect();
  const parts = [];
  const walk = (n) => n.childNodes.forEach((c) => {
    if (c.nodeType === 3) { parts.push(c.textContent); return; }
    if (c.nodeType !== 1 || c.nodeName === 'STYLE' || getComputedStyle(c).display === 'none') return;
    if (c.shadowRoot) walk(c.shadowRoot);
    walk(c);
  });
  if (b.shadowRoot) walk(b.shadowRoot);
  return { x: Math.round(r.x + r.width * 0.7), y: Math.round(r.y + r.height * 0.75), text: parts.join(' ').replace(/\s+/g, ' ').trim() };
};

const VIEWS = [
  ['Desktop', { width: 1440, height: 1000, scale: 1, dark: false }, 'qa-nina2611', D.view, false],
  ['Handy', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: false }, 'qa-nina2611-mobile', M.view, true],
];
for (const [tag, o, url, view, mobile] of VIEWS) {
  const { page } = await open({ ...o, theme: 'Casora' });
  usePage(page);
  await dashboard(page, url + '/' + view, 3);
  const file = (n) => BILDER + '/nina-' + tag.toLowerCase() + '-' + n + '.png';
  await inject(page);
  await refresh(page);

  const at = await stable(page, TILE, null, { max: 15000, quiet: 800, until: (x) => !!x && /Orkanböen/.test(x.text) });
  await need(tag + ': Warn-Kachel sichtbar', at);
  await page.waitForTimeout(800);
  if (BILDER) await page.screenshot({ path: file('kachel') });
  await check(tag + ': Kachel nennt „Orkanböen“ (nicht „Wetterwarnung“)', /Orkanböen/.test(at.text), at.text);
  await tap(page, mobile, at);
  const pop = await stable(page, POPUP, null, { max: 12000, quiet: 1200, until: (t) => !!t && /ORKANBÖEN/.test(t) && /Großbrand/.test(t) });
  await check(tag + ': Popup zeigt beide NINA-Überschriften', !!pop && /WARNUNG vor ORKANBÖEN/.test(pop) && /Großbrand in Teststadt-Nord/.test(pop), pop);
  await settle(page);
  if (BILDER) await page.screenshot({ path: file('popup') });
  await closePopup(page);

  const bell = await page.evaluate(BELL);
  await need(tag + ': Glocke gefunden', bell);
  await tap(page, mobile, bell);
  const rows = await stable(page, MENU, null, { max: 8000, quiet: 800, until: (l) => l && l.some((t) => /Orkanböen/.test(t)) });
  await settle(page);
  if (BILDER) await page.screenshot({ path: file('glocke') });
  await check(tag + ': Glocke „Wetterwarnung: Orkanböen“ als Unwetter', !!rows && rows.some((t) => /Wetterwarnung: Orkanböen/.test(t) && /Unwetter/.test(t)), rows);
  await check(tag + ': Glocke „Wetterwarnung: Großbrand in Teststadt-Nord“', !!rows && rows.some((t) => /Wetterwarnung: Großbrand in Teststadt-Nord/.test(t)), rows);
  await page.context().browser().close().catch(() => {});
}

await finish();
