// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/panel/casora-panel-popups.js#_popupCardsRows,putExtraNames custom_components/casora/scripts/casora-core.js#casoraPopupExtras,_buildExtra custom_components/casora/scripts/local/18-ziele.js#openMeasure,casoraRoute
// Issue #402: entities added to a tile's popup in the Studio (Tile › Popup › „Entities in popup“) always showed their
// Home Assistant name. Now each gets an optional name of its own (Tile › Popup › „Name“ under the entities, empty =
// HA's name), stored with the tile as variables.popup_extra_names beside the id list.
// Expected: typing a name in the Studio changes the draft only; after saving the tile stores
// popup_extra_names { <sensor>: <name> } and the id list unchanged. On the dashboard (desktop, then phone dark with the
// names set in the tile's config) the popup row of the named sensor shows the own name, the unnamed row HA's name;
// tapping the named row opens the sensor's page titled with the own name, also after switching the period.
// Writes the dashboard (test HA only) and restores it. Pictures: CASORA_R402_BILDER=<folder>.
import fs from 'node:fs';
import path from 'node:path';
import { open, usePage, studio, studioRetry, casoraDashboard, casoraDashboards, dashboard, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const BILDER = process.env.CASORA_R402_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });
const NAME = 'Wohlfühlwert';

const dash = await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard with a room', dash);
const conf = async () => { const c = await ws(); const r = await c.cmd({ type: 'lovelace/config', url_path: dash.url }); c.close(); return r; };
const d0 = await conf();
let restored = false;
const restore = async () => { if (restored) return; restored = true; const c = await ws(); await c.cmd({ type: 'lovelace/config/save', url_path: dash.url, config: d0 }); c.close(); };
atFinish(restore);

// ── Studio: the name is a draft until saved ─────────────────────────────────────
const { page } = await open({ dark: true, width: 1440, height: 1000 });
usePage(page);
await studioRetry(page, dash.url, () => studio(page, dash.url));
const setup = () => page.evaluate(async () => {
  const p = window.__panel();
  const h = p._hass;
  const num = (id) => h.states[id].attributes.unit_of_measurement && isFinite(parseFloat(h.states[id].state));
  const sensor = Object.keys(h.states).filter((id) => id.startsWith('sensor.') && num(id)).sort()[0];
  const other = Object.keys(h.states).filter((id) => /^(switch|script|input_boolean)\./.test(id)).sort()[0];
  let at = null;
  p._state.compact.rooms.forEach((r, ri) => (r.tiles || []).forEach((t) => {
    if (!at && ri > 0 && t && typeof t.entity === 'string' && /^(light|switch)\./.test(t.entity) && t.entity !== other) at = { ri, t };
  }));
  if (!at || !sensor || !other) return { err: 'no tile or entities', sensor, other };
  at.t.variables = Object.assign({}, at.t.variables, { popup_extra_entities: [sensor, other], qa_r402: 1 });
  if (p._room !== at.ri) { p._room = at.ri; p._renderTabs(); }
  p._bOpen = true;
  p._renderForm();
  p._select({ group: 'tiles', key: p._tileKey(at.t) });
  await new Promise((r) => setTimeout(r, 1200));
  const tab = [...p.shadowRoot.querySelectorAll('.tiletabs [data-tab="popup"]')].find((x) => x.getClientRects().length);
  if (tab) { tab.click(); await new Promise((r) => setTimeout(r, 800)); }
  return { sensor, other, entity: at.t.entity, tab: !!tab,
    haName: h.states[sensor].attributes.friendly_name || sensor, otherName: h.states[other].attributes.friendly_name || other };
});
const s = await studioRetry(page, dash.url, setup);
await need('a room tile, a sensor and a switch, Popup tab open', s && !s.err && s.tab, s);

const field = () => page.evaluate((id) => {
  const p = window.__panel();
  const inp = [...p.shadowRoot.querySelectorAll('.inspector input[data-extra-name]')].find((x) => x.dataset.extraName === id && x.getClientRects().length);
  if (!inp) return null;
  inp.scrollIntoView({ block: 'center' });
  const row = inp.parentNode, lab = row.querySelector('label');
  const r = inp.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, placeholder: inp.placeholder, value: inp.value,
    label: lab ? lab.textContent.replace(/\s+/g, ' ').trim() : '', count: p.shadowRoot.querySelectorAll('.inspector input[data-extra-name]').length };
}, s.sensor);
const f0 = await field();
await need('a name field for the sensor', f0, f0);
await check('one name field per entity', f0.count === 2, f0.count);
await check('placeholder and row show Home Assistant\'s name', f0.placeholder === s.haName && f0.label.includes(s.haName), f0);
await page.mouse.click(f0.x, f0.y);
await page.keyboard.type(NAME);
await page.keyboard.press('Tab');
await page.waitForTimeout(600);
const draft = () => page.evaluate((entity) => {
  const p = window.__panel();
  for (const r of p._state.compact.rooms) for (const t of r.tiles || []) if (t && t.entity === entity && t.variables && t.variables.qa_r402) return t.variables;
  return null;
}, s.entity);
const stored = async () => {
  const cfg = await conf();
  let hit = null;
  const walk = (o) => { if (!o || typeof o !== 'object' || hit) return; if (o.variables && o.variables.qa_r402) { hit = o.variables; return; } Object.values(o).forEach(walk); };
  walk(cfg);
  return hit;
};
const dv = await draft();
await check('the draft holds the name', dv && dv.popup_extra_names && dv.popup_extra_names[s.sensor] === NAME
  && JSON.stringify(dv.popup_extra_entities) === JSON.stringify([s.sensor, s.other]), dv);
await check('not stored before saving', !((await stored()) || {}).popup_extra_names, await stored());
if (BILDER) {
  const f1 = await field();
  await page.screenshot({ path: path.join(BILDER, 'studio-name.png'), clip: { x: Math.max(0, f1.x - 520), y: Math.max(0, f1.y - 330), width: 820, height: 480 } });
}
await need('saved', await studioRetry(page, dash.url, () => page.evaluate(() => window.__panel()._save())));
const sv = await stored();
await check('saved tile: names map beside the unchanged id list', sv && JSON.stringify(sv.popup_extra_names) === JSON.stringify({ [s.sensor]: NAME })
  && JSON.stringify(sv.popup_extra_entities) === JSON.stringify([s.sensor, s.other]), sv);

// ── Dashboard: the popup rows and the page of the named row ─────────────────────
// Visible row names in the open popup's own cards, by entity.
const rowNames = (pg) => pg.evaluate(() => {
  const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
  const ex = p && p.shadowRoot.querySelector('.extra');
  if (!ex) return null;
  const out = {};
  window.__pierce('*', ex).filter((e) => /-entity-row$/.test(e.localName) && e.localName !== 'hui-generic-entity-row').forEach((e) => {
    const id = (e.config || e._config || {}).entity;
    const g = window.__pierce('hui-generic-entity-row', e.shadowRoot || e)[0];
    const info = g && g.shadowRoot && g.shadowRoot.querySelector('.info');
    if (id && info) out[id] = info.textContent.replace(/\s+/g, ' ').trim();
  });
  return out;
});
const openTile = async (pg, entity, phone) => {
  const pos = await pg.evaluate((id) => {
    const b = window.__pierce('button-card').find((x) => x._config && x._config.entity === id && x.getBoundingClientRect().width > 50);
    if (!b) return null;
    b.scrollIntoView({ block: 'center' });
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, entity);
  if (!pos) return false;
  await pg.waitForTimeout(500);
  if (phone) await pg.touchscreen.tap(pos.x, pos.y); else await pg.mouse.click(pos.x, pos.y);
  await pg.waitForTimeout(3000);
  return true;
};
const named = (pg, id) => pg.evaluate((eid) => {
  const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
  const ex = p.shadowRoot.querySelector('.extra');
  const e = window.__pierce('*', ex).find((x) => /-entity-row$/.test(x.localName) && x.localName !== 'hui-generic-entity-row' && (x.config || x._config || {}).entity === eid);
  const g = e && window.__pierce('hui-generic-entity-row', e.shadowRoot || e)[0];
  const info = g && g.shadowRoot && g.shadowRoot.querySelector('.info');
  if (!info) return null;
  info.scrollIntoView({ block: 'center' });
  const r = info.getBoundingClientRect();
  return { x: r.x + Math.min(30, r.width / 2), y: r.y + r.height / 2 };
}, id);
const title = (pg) => pg.evaluate(() => { const e = window.casoraPopup && window.casoraPopup.element; return e && e.hasAttribute('open') && e._headerTitle ? e._headerTitle.textContent.replace(/​/g, '').trim() : null; });

const dp = await open({ dark: true, width: 1440, height: 1000 });
usePage(dp.page);
const view = (d0.views || []).find((v) => JSON.stringify(v).includes('"' + s.entity + '"'));
await dashboard(dp.page, dash.url + '/' + ((view && view.path) || ''), 2);
await need('desktop: the tile opens its popup', await openTile(dp.page, s.entity, false));
const rn = await rowNames(dp.page);
await check('desktop: the named row shows the own name', rn && rn[s.sensor] && rn[s.sensor].startsWith(NAME) && !rn[s.sensor].includes(s.haName), rn);
await check('desktop: the unnamed row keeps Home Assistant\'s name', rn && rn[s.other] && rn[s.other].startsWith(s.otherName), rn);
if (BILDER) await dp.page.screenshot({ path: path.join(BILDER, 'popup-desktop.png') });
const at = await named(dp.page, s.sensor);
await need('desktop: the named row', at, at);
await dp.page.mouse.click(at.x, at.y);
await dp.page.waitForTimeout(2500);
await check('desktop: the sensor page carries the own name', (await title(dp.page)) === NAME, await title(dp.page));
if (BILDER) await dp.page.screenshot({ path: path.join(BILDER, 'page-desktop.png') });
// The period switch reopens the page: the name stays.
const pill = await dp.page.evaluate(() => {
  const p = window.casoraPopup.element;
  const el = window.__pierce('[data-casora-zspan]', p.shadowRoot || p).find((x) => /\|7d$/.test(x.getAttribute('data-casora-zspan')) && x.getClientRects().length);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
if (pill) {
  await dp.page.mouse.click(pill.x, pill.y);
  await dp.page.waitForTimeout(2000);
  await check('desktop: after switching to 7 days the title is still the own name', (await title(dp.page)) === NAME, await title(dp.page));
}

// Phone, dark: names from the tile's config (as the Studio stores them) on the phone dashboard.
const all = await casoraDashboards();
const mob = all.find((x) => x.mobile && (x.config.views || []).length);
if (mob) {
  const ph = await open({ width: 393, height: 852, mobile: true, dark: true, theme: 'Casora' });
  usePage(ph.page);
  await dashboard(ph.page, mob.url + '/' + (mob.config.views[0].path || '0'), 3);
  const tile = await ph.page.evaluate(([sensor, other, name]) => {
    const h = document.querySelector('home-assistant').hass;
    const b = window.__pierce('button-card').find((x) => {
      const c = x._config || {}, r = x.getBoundingClientRect();
      return /^(light|switch)\./.test(c.entity || '') && c.entity !== other && h.states[c.entity] && r.width > 60 && /casora/.test(JSON.stringify(c.template || ''));
    });
    if (!b) return null;
    b._config.variables = Object.assign({}, b._config.variables, { popup_extra_entities: [sensor, other], popup_extra_names: { [sensor]: name } });
    return b._config.entity;
  }, [s.sensor, s.other, NAME]);
  await need('phone: a light or switch tile', tile, tile);
  await need('phone: the tile opens its popup', await openTile(ph.page, tile, true));
  await ph.page.evaluate(() => { const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open')); const ex = p && p.shadowRoot.querySelector('.extra'); if (ex) ex.scrollIntoView({ block: 'start' }); });
  await ph.page.waitForTimeout(600);
  const pn = await rowNames(ph.page);
  await check('phone: the named row shows the own name', pn && pn[s.sensor] && pn[s.sensor].startsWith(NAME), pn);
  await check('phone: the unnamed row keeps Home Assistant\'s name', pn && pn[s.other] && pn[s.other].startsWith(s.otherName), pn);
  if (BILDER) await ph.page.screenshot({ path: path.join(BILDER, 'popup-phone-dark.png') });
  const pt = await named(ph.page, s.sensor);
  await need('phone: the named row', pt, pt);
  await ph.page.waitForTimeout(400);
  const pt2 = await named(ph.page, s.sensor);
  await ph.page.touchscreen.tap(pt2.x, pt2.y);
  await ph.page.waitForTimeout(2500);
  await check('phone: the sensor page carries the own name', (await title(ph.page)) === NAME, await title(ph.page));
  if (BILDER) await ph.page.screenshot({ path: path.join(BILDER, 'page-phone-dark.png') });
}

await restore();
await finish();
