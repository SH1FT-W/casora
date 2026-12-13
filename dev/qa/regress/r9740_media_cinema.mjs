// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#cinema,cinemaOn,_syncCinema,_placeCinema
// Owner wish (13.12.2026, iPhone, film on the Apple TV): the film's cover was cut to a small disc in an empty volume
// wheel. Expected (phone WebKit 393 light and dark, desktop 1440): a player that plays something with a cover (film and
// music) opens with the cover behind the head up to the popup's edge, title below it, volume as a bar; the next title
// without a cover keeps the keys where they are; scrolled down, the head has the popup's own colours again; a popup
// opened idle keeps the wheel when a cover comes; closed and opened without a cover, nothing of the old cover is left.
//   R9740_SHOTS=<dir>: pictures.
import { open, casoraDashboards, dashboard, check, need, finish, usePage, fakeStates } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === 'qa-arbeit') || all.find((d) => !d.mobile);
await need('a Casora dashboard', desk, all.map((d) => d.url));

const openMedia = (page, id) => page.evaluate(async (id) => {
  const ha = document.querySelector('home-assistant');
  try { window.casoraPopup.close(); } catch (e) { /* closed */ }
  await new Promise((r) => setTimeout(r, 700));
  const old = window.__pierce('button-card').find((b) => { const q = b.getBoundingClientRect(); return q.width > 120 && q.height > 60 && q.top > 60; });
  const el = document.createElement('button-card');
  el.setConfig(Object.assign({ type: 'custom:button-card', template: 'casora_media', entity: id }, window.__r9740 || {}));
  el.hass = ha.hass; old.parentNode.insertBefore(el, old);
  await new Promise((r) => setTimeout(r, 700));
  el.addEventListener('hass-action', (ev) => { ev.stopPropagation(); window.casoraPopup.open(ev.detail.config.tap_action.casora_popup); }, { capture: true, once: true });
  el._handleAction({ detail: { action: 'tap' } }, { isIcon: false });
  await new Promise((r) => setTimeout(r, 2200));
  el.remove();
}, id);
const look = (page) => page.evaluate(() => {
  const p = window.casoraPopup.element, s = p.surface.getBoundingClientRect(), c = p._cinema, cr = c.getBoundingClientRect();
  const one = (q) => window.__pierce(q, p.surface).find((n) => n.getBoundingClientRect().width > 0);
  const t = one('.hm-t'), k = one('.hm-b.lg'), v = one('.hm-vol');
  return { on: p.hasAttribute('cinema') && getComputedStyle(c).display !== 'none', past: p.hasAttribute('cinema-past'), opacity: getComputedStyle(c).opacity,
    top: Math.round(cr.top - s.top), wide: Math.round(s.width - cr.width), img: c.querySelector('.fg').naturalWidth, bottom: Math.round(cr.bottom - s.top),
    title: t ? Math.round(t.getBoundingClientRect().top - s.top) : null, key: k ? Math.round(k.getBoundingClientRect().top) : null, vol: v ? v.textContent.replace(/\s+/g, ' ').trim() : null,
    wheel: !!one('.hui-dl-cover'), head: getComputedStyle(p._headerTitle).color };
});

for (const [dev, o] of [['phone light', { width: 393, height: 852, mobile: true, safari: true, dark: false }], ['phone dark', { width: 393, height: 852, mobile: true, safari: true, dark: true }], ['desktop', { width: 1440, height: 900, dark: false }]]) {
  const { page } = await open({ theme: 'Casora', ...o });
  usePage(page);
  await dashboard(page, desk.url);
  if (process.env.R9740_TAP) await page.evaluate((t) => { window.__r9740 = { tap_action: t }; }, JSON.parse((await import('node:fs')).readFileSync('custom_components/casora/panel/casora-templates.json', 'utf8')).templates.casora_media.tap_action);
  const id = await page.evaluate(() => Object.values(document.querySelector('home-assistant').hass.states).filter((s) => s.entity_id.startsWith('media_player.') && !/playstation|xbox/i.test(s.attributes.friendly_name || s.entity_id)).map((s) => s.entity_id)[0]);
  await need(dev + ': a player', id, id);
  const pic = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 450; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 450, 600); x.fillStyle = '#b5446e'; x.fillRect(120, 150, 210, 260); return c.toDataURL('image/png'); });
  const base = { volume_level: .35, supported_features: 1 | 2 | 4 | 16 | 32 | 16384, entity_picture: pic, entity_picture_local: null, source_list: [], device_class: null, media_title: 'Beispiel', media_duration: 3000, media_position: 600, media_position_updated_at: new Date().toISOString() };
  const set = (state, a) => fakeStates(page, { [id]: { state, attributes: { ...base, ...a } } }, { sticky: true });
  for (const [what, a] of [['film', { media_content_type: 'video', app_name: 'Prime Video' }], ['music', { media_content_type: 'music', app_name: 'Music', media_artist: 'Band' }]]) {
    await set('playing', a);
    await openMedia(page, id);
    const r = await look(page);
    if (process.env.R9740_SHOTS) await page.screenshot({ path: `${process.env.R9740_SHOTS}/r9740-${dev.replace(' ', '-')}-${what}.png` });
    await check(`${dev} ${what}: cover at the popup's edge, over its width, no wheel`, r.on && r.top === 0 && r.wide <= 1 && r.img > 0 && !r.wheel, r);
    await check(`${dev} ${what}: title right below the cover, volume as a bar, white head`, r.title >= r.bottom - 4 && r.title <= r.bottom + 24 && /35/.test(r.vol || '') && r.head === 'rgb(255, 255, 255)', r);
    if (what !== 'music') continue;
    await set('playing', { ...a, entity_picture: null, media_title: 'Zweiter' });
    await page.waitForTimeout(2600);
    const n = await look(page);
    await check(`${dev}: next title without a cover → old cover gone, keys stay`, n.opacity === '0' && !n.wheel && Math.abs(n.key - r.key) <= 1 && (dev === 'phone dark' || n.head !== 'rgb(255, 255, 255)'), { r, n });
    await set('playing', a);
    await page.waitForTimeout(1500);
    const b = await look(page);
    await check(`${dev}: a cover again → shown again`, b.opacity === '1' && Math.abs(b.key - r.key) <= 1, b);
  }
  if (dev === 'phone light') {
    await page.evaluate(() => { const p = window.casoraPopup.element; const f = document.createElement('div'); f.style.cssText = 'height:900px;flex:none'; p.container.appendChild(f); p.content.scrollTop = 330; });
    await page.waitForTimeout(600);
    const sc = await look(page);
    await check(`${dev}: scrolled → cover gone, head in the popup's colours`, sc.past && sc.opacity === '0' && sc.head !== 'rgb(255, 255, 255)', sc);
  }
  await set('idle', { entity_picture: null });
  await openMedia(page, id);
  const i = await look(page);
  await check(`${dev}: opened idle → wheel, nothing left of the old cover`, i.wheel && !i.on, i);
  await set('playing', { media_content_type: 'music' });
  await page.waitForTimeout(1500);
  const w = await look(page);
  await check(`${dev}: play in the open popup → the wheel stays`, w.wheel && !w.on, w);
}
await finish();
