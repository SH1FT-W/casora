// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/47-media-extra.js#_casoraCamTimeline
// #399: on a phone the camera popup's events plate („Heute · 21 Ereignisse“) put „Person erkannt  14:44 · gerade eben
// Aufnahmen ↗“ in one row that did not shrink: „Aufnahmen ↗“ ran over the plate's right edge. The time now gives way
// (ellipsis), the word and the link stay whole inside the plate. Made-up events, only in the browser; phone, dark.
import { open, casoraDashboard, dashboard, check, need, finish, usePage } from './lib.mjs';

const dash = await casoraDashboard();
await need('a Casora dashboard', dash);
const shot = process.env.R399_SHOT;
for (const width of [393, 360, 320]) {
  const { page } = await open({ width, height: 800, mobile: true, dark: true, theme: 'Casora' });
  usePage(page);
  await dashboard(page, dash.url, 3);
  const cam = await page.evaluate(() => {
    const h = document.querySelector('home-assistant').hass;
    const F = window._casoraFrigate;
    return Object.keys(h.states).find((id) => /^camera\./.test(id) && !(F && F.is && F.is(h, id))) || null;
  });
  await need('a non-Frigate camera in the test house', cam);
  await page.evaluate(() => {
    const C = window._casoraCamTimeline, now = Date.now();
    C.sources = () => [{ id: 'binary_sensor.qa_r399_person', kind: 'person' }];
    C.media = () => '/media-browser/browser';
    C.load = (h, id, cb) => cb({ list: [{ at: now - 10000, kind: 'person' }, { at: now - 3 * 3600000, kind: 'motion' }] });
  });
  const opened = await page.evaluate(async (cam) => {
    const ha = document.querySelector('home-assistant');
    const h = await window.loadCardHelpers();
    const el = h.createCardElement({ type: 'custom:button-card', template: 'casora_camera', entity: cam, name: 'QA Kamera', variables: {} });
    el.hass = ha.hass;
    el.style.cssText = 'position:fixed;left:10px;top:300px;width:200px;height:150px;z-index:99990;';
    ha.shadowRoot.appendChild(el);
    await new Promise((res) => setTimeout(res, 1500));
    el.addEventListener('hass-action', (ev) => { const act = ev.detail && ev.detail.config && ev.detail.config.tap_action;
      if (act && act.casora_popup && window.casoraPopup) { ev.stopPropagation(); window.casoraPopup.open(Object.assign({}, act.casora_popup, { src: el })); } }, { capture: true, once: true });
    el._handleAction({ detail: { action: 'tap' } }, { isIcon: false });
    for (let i = 0; i < 40; i++) {
      if (window.casoraPopup && window.casoraPopup.surface && window.__pierce('.ctl-go', window.casoraPopup.surface).length) return true;
      await new Promise((res) => setTimeout(res, 250));
    }
    return false;
  }, cam);
  await need(width + ': camera popup shows the events plate with „Aufnahmen“', opened);
  await page.waitForTimeout(800);
  const m = await page.evaluate(() => {
    const go = window.__pierce('.ctl-go', window.casoraPopup.surface).find((x) => x.getBoundingClientRect().width > 0);
    if (!go) return null;
    go.scrollIntoView({ block: 'center' });
    const plate = go.closest('.ctl'), row = go.parentNode;
    const r = (el) => { const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right) }; };
    return { plate: r(plate), go: r(go), w: r(row.querySelector('.ctl-w')), t: r(row.querySelector('.ctl-t')),
      goText: go.textContent, rowOver: row.scrollWidth > row.clientWidth + 1, pad: parseFloat(getComputedStyle(plate).paddingRight) };
  });
  await need(width + ': plate measured', m, m);
  if (shot) await page.screenshot({ path: shot + '-' + width + '.png' });
  await check(width + ': „Aufnahmen ↗“ ends inside the plate', m.go.r <= m.plate.r - m.pad + 1, m);
  await check(width + ': the row does not overflow', !m.rowOver, m);
  await check(width + ': word, time and link do not overlap', m.w.r <= m.t.l + 1 && m.t.r <= m.go.l + 1, m);
  await page.context().close();
}
await finish();
