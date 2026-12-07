// @zustand: arbeit
// @parallel: ui
// @deckt: dashboards/casora/button_card_templates.json#casora_trash custom_components/casora/scripts/local/00-finder.js#waste
// PR #366 (own bin types): the own icon of a bin type (mdi) filled the whole circle of the waste tile, while the
// ready-made glyphs of all tiles take --casora-icon-mask-scale of it. Expected: the own icon as large as the glyph of
// a standard tile next to it, quiet and active (on duty, pickup tomorrow), on desktop and phone.
// Made-up bin sensor and duty sensor (fakeStates, this browser only); the own bin type is set in this browser only.
// R953_BILD=<dir>: pictures of the tile next to its neighbour (desktop quiet/active, phone active).
import fs from 'node:fs';
import path from 'node:path';
import { open, casoraDashboards, dashboard, check, need, finish, usePage, fakeStates } from './lib.mjs';

const all = await casoraDashboards();
const tileOf = (o) => {
  if (!o || typeof o !== 'object') return null;
  if ([].concat(o.template || []).includes('casora_trash')) return o;
  for (const x of Object.values(o)) { const t = tileOf(x); if (t) return t; }
  return null;
};
const desk = all.find((d) => !d.mobile && !/importiert/.test(d.url) && tileOf(d.config));
await need('Casora-Dashboard mit Abfall-Kachel', desk);
const ymd = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const TEX = 'sensor.qa_r953_textil', DUTY = 'binary_sensor.qa_r953_dienst';
const FAKE = {
  [TEX]: { state: '1', attributes: { friendly_name: 'QA Textil', [ymd(1)]: 'QA Textil' } },
  [DUTY]: { state: 'on', attributes: { friendly_name: 'QA Dienst' } },
};
const BASE = JSON.parse(JSON.stringify(tileOf(desk.config)));
const tileWith = (duty) => Object.assign({}, BASE, { variables: Object.assign({}, BASE.variables,
  { trash_sensors: { [TEX]: 'Textilsammlung' }, trash_duty_entity: duty ? DUTY : null, trash_duty_months: duty ? null : [] }) });
const OWN = { list: [{ words: ['textil'], color: 'var(--casora-color-pink, #ff4d70)', icon: 'mdi:tshirt-crew' }] };
const DIR = process.env.R953_BILD;
if (DIR) fs.mkdirSync(DIR, { recursive: true });

// Builds the tile in front of a standard tile with a glyph and measures both glyphs (svg of the own icon, the
// ready-made picture of a neighbour on the default glyph size, the same box as the waste tile's own picture).
const measure = (pg, tile, id) => pg.evaluate(async ([tile, id]) => {
  const ha = document.querySelector('home-assistant');
  window.__pierce('button-card').filter((b) => /^qa-r953-/.test(b.id)).forEach((b) => b.remove());
  const other = window.__pierce('button-card').find((b) => { const x = b.getBoundingClientRect();
    const img = b.shadowRoot && b.shadowRoot.querySelector('#img-cell img');
    // A tile on the default glyph size (lights, locks and the car set their own --casora-icon-mask-scale).
    const scale = img && getComputedStyle(img.parentNode).getPropertyValue('--casora-icon-mask-scale').trim();
    return x.width > 100 && x.height > 50 && x.top > 60 && img && img.getBoundingClientRect().width > 0
      && (scale === '' || scale === '60%') && ![].concat((b._config || {}).template || []).includes('casora_trash'); });
  if (!other) return null;
  const el = document.createElement('button-card');
  el.id = id;
  el.setConfig(Object.assign({ type: 'custom:button-card' }, tile));
  el.hass = ha.hass;
  other.parentNode.insertBefore(el, other);
  el.scrollIntoView({ block: 'center' });
  await new Promise((res) => setTimeout(res, 1500));
  const svgOf = (n) => { if (!n) return null; if (String(n.tagName).toLowerCase() === 'svg') return n;
    for (const c of [...(n.shadowRoot ? n.shadowRoot.children : []), ...n.children]) { const s = svgOf(c); if (s) return s; } return null; };
  const sr = el.shadowRoot, cell = sr && sr.querySelector('#img-cell'), svg = svgOf(sr && sr.querySelector('#icon'));
  const W = window.casoraDevice.waste(ha.hass, tile.variables);
  const c = cell && cell.getBoundingClientRect(), s = svg && svg.getBoundingClientRect();
  const o = other.shadowRoot.querySelector('#img-cell img').getBoundingClientRect();
  return { icon: W.next && W.next.icon, active: !!(W.duty !== false && W.days != null && W.days <= 1),
    own: s ? Math.round(s.width * 10) / 10 : null, cell: c ? Math.round(c.width * 10) / 10 : null,
    centred: !!(s && c && Math.abs((s.left + s.width / 2) - (c.left + c.width / 2)) < 1.5 && Math.abs((s.top + s.height / 2) - (c.top + c.height / 2)) < 1.5),
    neighbour: Math.round(o.width * 10) / 10 };
}, [tile, id]);
const pic = async (pg, id, name) => {
  if (!DIR) return;
  // The tile and its neighbour, in page coordinates (the phone page scrolls the window).
  const box = await pg.evaluate((id) => {
    const el = window.__pierce('button-card').find((b) => b.id === id), n = el && el.nextElementSibling;
    if (!el || !n) return null;
    // Phone: the tiles stand two by two, the row shows the neighbours; desktop: the tile and the one below it.
    const a = el.getBoundingClientRect(), phone = window.innerWidth < 600;
    const b = phone ? { left: 8, right: window.innerWidth - 8, top: a.top, bottom: a.bottom } : n.getBoundingClientRect();
    const x = Math.min(a.left, b.left) - 8, y = Math.min(a.top, b.top) - 8;
    return { x: Math.max(0, x + window.scrollX), y: Math.max(0, y + window.scrollY),
      width: Math.max(a.right, b.right) - x + 8, height: Math.max(a.bottom, b.bottom) - y + 8,
      state: (el.shadowRoot.querySelector('#state') || {}).textContent };
  }, id);
  if (box) await pg.screenshot({ path: path.join(DIR, name + '.png'), clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
};
const same = (m) => m && m.own && Math.abs(m.own - m.neighbour) <= 0.5 && m.centred;

for (const [label, opts] of [['Desktop', { dark: false, theme: 'Casora', width: 1440, height: 900 }],
  ['Handy', { dark: false, theme: 'Casora', width: 393, height: 852, mobile: true }]]) {
  const o = await open(opts);
  usePage(o.page);
  await dashboard(o.page, desk.url, 3);
  await o.page.evaluate((own) => { window.CASORA_SETTINGS = Object.assign({}, window.CASORA_SETTINGS, { bin_types: own }); }, OWN);
  await fakeStates(o.page, FAKE, { sticky: true });
  for (const duty of [false, true]) {
    const m = await measure(o.page, tileWith(duty), 'qa-r953-' + (duty ? 'on' : 'off'));
    await need(label + ': Kachel mit eigenem Symbol neben einer Standard-Kachel', m && m.icon === 'mdi:tshirt-crew', m);
    await check(label + (duty ? ' (dran, aktiv)' : ' (ruhig)') + ': eigenes Symbol so groß wie das Standard-Symbol, mittig', same(m) && m.active === duty, m);
    if (label === 'Desktop') await pic(o.page, 'qa-r953-' + (duty ? 'on' : 'off'), duty ? 'nachher-dran-kachel' : 'nachher-kachel');
    else if (duty) await pic(o.page, 'qa-r953-on', 'nachher-dran-kachel-handy');
  }
}
await finish();
