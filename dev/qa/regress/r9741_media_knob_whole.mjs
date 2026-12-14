// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#cinema
// Reported 14.12.2026 (cinema stage, light): at 0:00 the knob of the progress bar was cut in half by the content's
// edge. Expected (phone WebKit 393, desktop 1440): at the start and at the end the whole knob with its ring is
// visible, nothing around it clips, and the bar keeps the width of the times below it.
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
  el.setConfig({ type: 'custom:button-card', template: 'casora_media', entity: id });
  el.hass = ha.hass; old.parentNode.insertBefore(el, old);
  await new Promise((r) => setTimeout(r, 700));
  el.addEventListener('hass-action', (ev) => { ev.stopPropagation(); window.casoraPopup.open(ev.detail.config.tap_action.casora_popup); }, { capture: true, once: true });
  el._handleAction({ detail: { action: 'tap' } }, { isIcon: false });
  await new Promise((r) => setTimeout(r, 2200));
  el.remove();
}, id);
// The knob with its 4 px ring against every clipping box around it (through the shadow roots).
const knob = (page) => page.evaluate(() => {
  const s = window.casoraPopup.surface, one = (q) => window.__pierce(q, s).find((n) => n.getBoundingClientRect().width > 0);
  const k = one('.hm-knob'), t = one('.hm-prog .hm-track'), w = one('.hm-times');
  if (!k) return null;
  const r = k.getBoundingClientRect(), cut = [];
  for (let n = k.parentNode; n && n !== document; n = n.assignedSlot || n.parentNode || n.host) {
    if (n.nodeType === 11) { n = n.host; }
    const c = getComputedStyle(n), q = n.getBoundingClientRect();
    if (c.overflowX === 'visible' || !q.width) { if (n === s) break; continue; }
    if (r.left - 4 < q.left - .5 || r.right + 4 > q.right + .5) cut.push([n.localName, n.id || n.className, c.overflowX, Math.round(q.left - r.left + 4), Math.round(r.right + 4 - q.right)].join(' '));
    if (n === s) break;
  }
  const tr = t.getBoundingClientRect(), wr = w.getBoundingClientRect();
  return { cut, at: Math.round(r.left + r.width / 2 - tr.left), width: Math.round(tr.width), times: Math.round(wr.width), left: Math.round(tr.left - wr.left) };
});

for (const [dev, o] of [['phone', { width: 393, height: 852, mobile: true, safari: true }], ['desktop', { width: 1440, height: 900 }]]) {
  const { page } = await open({ theme: 'Casora', dark: false, ...o });
  usePage(page);
  await dashboard(page, desk.url);
  const id = await page.evaluate(() => Object.values(document.querySelector('home-assistant').hass.states).filter((s) => s.entity_id.startsWith('media_player.') && !/playstation|xbox/i.test(s.attributes.friendly_name || s.entity_id)).map((s) => s.entity_id)[0]);
  await need(dev + ': a player', id, id);
  const pic = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 450; const x = c.getContext('2d'); x.fillStyle = '#b5446e'; x.fillRect(0, 0, 450, 450); return c.toDataURL('image/png'); });
  for (const [stage, cover] of [['cinema', pic], ['wheel', null]]) {
    for (const [place, pos] of [['start', 0], ['end', 185]]) {
      await fakeStates(page, { [id]: { state: 'paused', attributes: { volume_level: .45, supported_features: 1 | 2 | 4 | 16 | 32 | 16384, entity_picture: cover, entity_picture_local: null, source_list: [], device_class: null,
        media_content_type: 'music', media_title: 'Beispiel', media_artist: 'Band', media_duration: 185, media_position: pos, media_position_updated_at: new Date().toISOString() } } }, { sticky: true });
      await openMedia(page, id);
      const r = await knob(page);
      await need(`${dev} ${stage} ${place}: the knob`, r, r);
      if (process.env.R9741_SHOTS) await page.screenshot({ path: `${process.env.R9741_SHOTS}/r9741-${dev}-${stage}-${place}.png` });
      await check(`${dev} ${stage} ${place}: the whole knob is visible`, !r.cut.length, r);
      await check(`${dev} ${stage} ${place}: the knob sits on the bar's ${place}, the bar is as wide as the times`,
        Math.abs(r.at - (pos ? r.width : 0)) <= 1 && r.left === 0 && r.width === r.times, r);
    }
  }
  await page.context().close();
}
await finish();
