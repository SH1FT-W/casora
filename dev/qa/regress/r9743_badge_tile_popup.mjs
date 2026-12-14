// @zustand: arbeit
// @deckt: custom_components/casora/scripts/local/29-eigene-badges.js#_casoraCustomBadge custom_components/casora/scripts/casora-core.js#casoraTileByRef custom_components/casora/scripts/local/01-basis.js#openViaCard custom_components/casora/panel/casora-panel.js#_badgeTileRow,_popupTiles,_tilePopup,syncPairTiles
// Wish (issue #376): an own badge opens the popup of an existing tile, also one whose tile brings its own casora_popup
// with a content expression from the user's JavaScript module. The test puts such a tile and an own badge into a room,
// picks the tile in the Studio by hand (tap "Popup of a tile") and saves. Expected on the desktop and on the phone: a tap
// on the badge opens what a tap on the tile opens (same title, content with the tile's variables, entity and states); a
// popup edited afterwards and a tile moved in its room take effect without touching the badge; a tile withheld from this
// user stays closed; with the tile deleted a tap does nothing, without an error, and the Studio says "Tile missing".
// Entities come from the house at run time. The dashboards are restored at the end.
// Pictures: CASORA_BP376_BILDER=<folder> (Studio choice, popup on the phone and on the desktop).
import fs from 'node:fs';
import { open, usePage, studio, casoraDashboard, dashboard, stable, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const BILDER = process.env.CASORA_BP376_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });

const c = await ws();
const S = await c.cmd({ type: 'get_states' });
const temp = S.filter((s) => s.entity_id.startsWith('sensor.') && s.attributes.device_class === 'temperature' && isFinite(parseFloat(s.state)))
  .sort((a, b) => a.entity_id.localeCompare(b.entity_id))[0];
await need('a temperature sensor in the house', temp);
const dash = await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard with its phone counterpart', dash && dash.phone);
const load = (url) => c.cmd({ type: 'lovelace/config', url_path: url, force: true });
const write = (url, config) => c.cmd({ type: 'lovelace/config/save', url_path: url, config });
const d0 = await load(dash.url), m0 = await load(dash.phone.url);
let restored = false;
atFinish(async () => {
  if (restored) return;
  restored = true;
  await write(dash.url, d0);
  await write(dash.phone.url, m0);
  c.close();
});
// Every place in a config that fits, as [object].
const find = (cfg, fit) => { const out = []; (function walk(o) { if (!o || typeof o !== 'object') return; if (!Array.isArray(o) && fit(o)) out.push(o); Object.values(o).forEach(walk); })(cfg.views); return out; };

// The user's module (a resource in real life), here in every page of the test.
const MODULE = () => {
  window.qaTasks = { popup: (states, hass, variables, entity) => ({ type: 'markdown',
    content: 'QA-Inhalt ' + variables.qa_word + ' | ' + (entity.entity_id === variables.qa_entity ? 'entity' : '-') + ' | ' + (states[entity.entity_id] ? 'states' : '-') + ' | ' + (hass && hass.user ? 'hass' : '-') }) };
};
const WANT = 'QA-Inhalt Moos | entity | states | hass';
const errors = [];
const page = async (opts) => {
  const o = await open({ dark: true, ...opts });
  await o.page.addInitScript(MODULE);
  o.page.on('pageerror', (e) => errors.push(String(e)));
  usePage(o.page);
  return o;
};

// ── Studio ──
const s = await page({ width: 1440, height: 1000 });
const pg = s.page;
await studio(pg, dash.url);
const room = await pg.evaluate(([entity]) => {
  const p = window.__panel(), I = window.__casoraPanelInternals || {};
  const rooms = p._state.compact.rooms;
  const i = rooms.findIndex((r, k) => k > 0 && !(I.isHomeRoom && I.isHomeRoom(r)) && r.path && (r.tiles || []).length);
  if (i < 0) return null;
  const r = rooms[i];
  r.tiles.push({ type: 'custom:button-card', template: 'casora_entity', entity, name: 'QA Aufgaben', variables: { qa_word: 'Moos', qa_entity: entity },
    tap_action: { action: 'fire-dom-event', casora_popup: { title: 'QA Aufgaben heute', variant: 'v3', dismissable: true,
      content: '[[[ return window.qaTasks.popup(states, hass, variables, entity); ]]]' } } });
  r.variables = r.variables || {};
  r.variables.custom_badges = [{ name: 'QA Faellig', template: 'jetzt', source: 'template' }];
  p._markDirty();
  return { i, path: r.path, name: r.name };
}, [temp.entity_id]);
await need('a room besides Home with tiles', room);
const boxRow = (re) => `(() => { const b = window.__pierce('.ownbadge').pop(); return b && [...b.querySelectorAll('.row')].find((r) => { const l = r.querySelector(':scope > label'); return l && ${re}.test(l.textContent.trim()); }); })()`;
const rowText = () => pg.evaluate(`(() => { const r = ${boxRow('/^(Kachel|Tile)$/')}; const v = r && r.querySelector('.scval'); return v ? v.textContent.trim() : null; })()`);
const clickIn = async (re, sel) => {
  const h = await pg.evaluateHandle(`(() => { const r = ${boxRow(re)}; return r ? r.querySelector('${sel}') : null; })()`);
  const el = h.asElement();
  if (!el) return false;
  await el.scrollIntoViewIfNeeded();
  await el.click();
  await pg.waitForTimeout(450);
  return true;
};
const option = async (re) => {
  const h = await pg.evaluateHandle((src) => window.__pierce('.combo-menu .combo-opt').filter((x) => x.getClientRects().length)
    .find((x) => new RegExp(src).test(((x.querySelector('.lbl') || x).textContent || '').trim())) || null, re);
  const el = h.asElement();
  if (!el) return false;
  await el.scrollIntoViewIfNeeded();
  await el.click();
  await pg.waitForTimeout(500);
  return true;
};
// The room's section "Own badges". The Studio opens a tile added just now by itself (a moment later), so wait for that.
const ownBadges = async () => {
  await pg.waitForTimeout(2500);
  await pg.evaluate((i) => {
    const p = window.__panel();
    p._room = i;
    if (p._renderTabs) p._renderTabs();
    p._bOpen = true;
    p._select({ group: 'badges', key: 'Own badges', label: 'Own badges' });
  }, room.i);
  await need('the own badge in the Studio', await stable(pg, () => window.__pierce('.ownbadge').filter((b) => b.getClientRects().length).length, null, { until: (v) => v === 1 }));
};
await ownBadges();
await check('Studio: the tap offers "Popup of a tile"', await clickIn('/^(Beim Antippen|On tap)$/', 'input') && await option('^(Popup einer Kachel|Popup of a tile)$'));
await check('Studio: no tile chosen yet', /^(Kachel wählen|Choose a tile)$/.test(await rowText() || ''), await rowText());
await check('Studio: the tile is picked from the list', await clickIn('/^(Kachel|Tile)$/', 'button.badgetile') && await option('^QA Aufgaben'));
await check('Studio: the row names the tile and its room', /^QA Aufgaben · /.test(await rowText() || ''), await rowText());
if (BILDER) {
  await pg.evaluate(() => window.__pierce('.ownbadge .badgetile')[0].scrollIntoView({ block: 'center' }));
  await pg.waitForTimeout(1200);
  await pg.screenshot({ path: BILDER + '/studio-choice.png' });
}
await check('Studio: a draft, nothing saved yet', !JSON.stringify(await load(dash.url)).includes('tile_popup'));
const save = async (label) => need('Studio saved: ' + label, (await pg.evaluate(() => window.__panel()._save())) !== false);
await save('the choice');
const badgeOf = (cfg) => (find(cfg, (o) => Array.isArray(o.custom_badges) && o.custom_badges.some((b) => b.name === 'QA Faellig'))[0] || { custom_badges: [{}] }).custom_badges[0];
const marked = (cfg, ref) => find(cfg, (o) => o.type === 'custom:button-card' && (o.variables || {}).casora_tile_ref === ref);
const d1 = await load(dash.url), m1 = await load(dash.phone.url);
const badge = badgeOf(d1);
await check('saved: the badge carries the mark alone, no copy of the popup', badge.tap === 'tile_popup' && !!badge.tile && !JSON.stringify(badge).includes('qaTasks'), badge);
await check('saved: exactly one tile with that mark, on the desktop and on the phone', marked(d1, badge.tile).length === 1 && marked(m1, badge.tile).length === 1,
  { desktop: marked(d1, badge.tile).length, phone: marked(m1, badge.tile).length });

// ── Dashboard ──
const dk = await page({ width: 1440, height: 1000, theme: 'Casora' });
const ph = await page({ width: 393, height: 852, mobile: true, safari: true, scale: 2, theme: 'Casora' });
const key = 'room_' + String(room.name || room.path).trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
const show = async (o, phone) => {
  usePage(o.page);
  await dashboard(o.page, phone ? dash.phone.url + '/home' : dash.url + '/' + room.path, 2);
  if (!phone) return;
  await o.page.evaluate(() => window.casoraPhoneRoom && window.casoraPhoneRoom.refresh && window.casoraPhoneRoom.refresh());
  await o.page.waitForTimeout(1500);
  await o.page.evaluate((k) => window._casoraFilter.set(k), key);
  await o.page.waitForTimeout(1200);
};
const at = (what) => {
  const tpl = (x) => [].concat((x._config || {}).template || []);
  // Not the unseen copy at -9999 px that a badge tap builds (openViaCard); it stays a moment after the popup closed.
  const b = window.__pierce('button-card').find((x) => x.getBoundingClientRect().width > 0 && x.getBoundingClientRect().x > -5000 && (what === 'badge'
    ? tpl(x).includes('casora_badge_custom') && /QA Faellig/.test(x.shadowRoot ? x.shadowRoot.textContent : '')
    : (x._config || {}).name === 'QA Aufgaben' && !tpl(x).some((n) => /badge/.test(n))));
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const r = b.getBoundingClientRect();
  return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
};
const POPUP = () => {
  const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
  if (!pop) return null;
  const md = window.__pierce('ha-markdown').map((m) => (m.textContent || '') + ((m.shadowRoot && m.shadowRoot.textContent) || '')).find((t) => /QA-Inhalt/.test(t)) || '';
  return { title: ((pop.shadowRoot.querySelector('.header-title') || {}).textContent || '').replace(/[\s​]+/g, ' ').trim(), text: (/QA-Inhalt.*/.exec(md.replace(/\s+/g, ' ')) || [''])[0].trim() };
};
const tap = async (o, phone, what, wait = 9000) => {
  await stable(o.page, at, what, { max: 15000, until: (v) => !!v });
  await o.page.waitForTimeout(900);   // a tile row scrolls to its tile smoothly
  const p = await o.page.evaluate(at, what);
  await need((phone ? 'phone' : 'desktop') + ': ' + what + ' on the page', p);
  if (phone) await o.page.touchscreen.tap(p.x, p.y); else await o.page.mouse.click(p.x, p.y);
  return stable(o.page, POPUP, null, { max: wait, until: (v) => !!v && /QA-Inhalt/.test(v.text) });
};
const close = async (o) => { await o.page.evaluate(() => window.casoraPopup && window.casoraPopup.close()); await o.page.waitForTimeout(900); };
const both = [[dk, false, 'desktop'], [ph, true, 'phone']];
for (const [o, phone, name] of both) {
  await show(o, phone);
  const b = await tap(o, phone, 'badge');
  await check(name + ": the badge opens the tile's popup", b && b.title === 'QA Aufgaben heute', b);
  await check(name + ": the content expression ran with the tile's variables, entity, states and hass", b && b.text === WANT, b);
  if (BILDER) { await o.page.waitForTimeout(700); await o.page.screenshot({ path: BILDER + '/popup-' + name + '.png' }); }
  await close(o);
  const t = await tap(o, phone, 'tile');
  await check(name + ': the same as a tap on the tile itself', JSON.stringify(t) === JSON.stringify(b), { tile: t, badge: b });
  await close(o);
}

// ── The tile edited and moved: the badge follows ──
usePage(pg);
await pg.evaluate((i) => {
  const p = window.__panel(), l = p._state.compact.rooms[i].tiles;
  const n = l.findIndex((t) => t.name === 'QA Aufgaben');
  const [t] = l.splice(n, 1);
  t.tap_action.casora_popup.title = 'QA Neuer Titel';
  l.unshift(t);
  p._markDirty();
}, room.i);
await save('the edited tile');
for (const [o, phone, name] of both) {
  await show(o, phone);
  const b = await tap(o, phone, 'badge');
  await check(name + ': popup edited and tile moved, the badge shows it', b && b.title === 'QA Neuer Titel' && b.text === WANT, b);
  await close(o);
}

// ── Withheld from this user ──
const d2 = await load(dash.url);
const hid = JSON.parse(JSON.stringify(d2));
marked(hid, badge.tile)[0].visibility = [{ condition: 'user', users: ['qa-somebody-else'] }];
await write(dash.url, hid);
await show(dk, false);
await dk.page.evaluate(() => { window.__qaNotes = []; window.addEventListener('hass-notification', (e) => window.__qaNotes.push((e.detail || {}).message || ''), true); });
const h = await tap(dk, false, 'badge', 3000);
const notes = await dk.page.evaluate(() => window.__qaNotes);
await check("desktop: a tile this user may not see stays closed, with the bell's note", !h && notes.length === 1, { h, notes });
await write(dash.url, d2);

// ── The tile deleted ──
usePage(pg);
await studio(pg, dash.url);
await pg.evaluate((i) => {
  const p = window.__panel(), r = p._state.compact.rooms[i];
  r.tiles = r.tiles.filter((t) => t.name !== 'QA Aufgaben');
  p._markDirty();
}, room.i);
await ownBadges();
await check('Studio: "Tile missing" on the badge', /^(Kachel fehlt|Tile missing)$/.test(await rowText() || ''), await rowText());
if (BILDER) { await pg.evaluate(() => window.__pierce('.ownbadge .badgetile')[0].scrollIntoView({ block: 'center' })); await pg.waitForTimeout(800); await pg.screenshot({ path: BILDER + '/studio-tile-missing.png' }); }
await save('without the tile');
const left = [marked(await load(dash.url), badge.tile).length, marked(await load(dash.phone.url), badge.tile).length];
await check('saved: the tile is gone on the desktop and on the phone', left[0] === 0 && left[1] === 0, left);
for (const [o, phone, name] of both) {
  await show(o, phone);
  errors.length = 0;
  const b = await tap(o, phone, 'badge', 3000);
  await check(name + ': tile deleted, the tap does nothing', !b, b);
  await check(name + ': no error in the dashboard', errors.length === 0, errors.slice(0, 3));
}
await finish();
