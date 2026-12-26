// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#_casoraTextZoom,hui-dl-cap
// Issue #461 (picture of the reporter): in the thermostat's dial on a phone "Target temperature" takes two lines and the
// second one was cut in half (the dial's column shrank the caption). Every line shows whole, inside the ring, above the
// value. English and French, three phone widths; plain, and with Android's larger font (text zoom 120 and 130 %), where it was cut. CASORA_SHOTS=<dir>: writes pictures.
import { open, casoraDashboard, dashboard, check, need, finish } from './lib.mjs';

const SHOTS = process.env.CASORA_SHOTS || '';
const dash = await casoraDashboard((d) => !d.mobile);
await need('Casora phone dashboard', dash && dash.phone);
for (const lang of ['en', 'fr']) {
  const { page } = await open({ width: 412, height: 860, mobile: true, dark: true, theme: 'Casora', lang });
  await dashboard(page, dash.phone.url, 2);
  for (const [width, zoom] of [[360, 100], [393, 100], [360, 120], [393, 120], [412, 120], [360, 130], [412, 130]]) {
    await page.setViewportSize({ width, height: 860 });
    const r = await page.evaluate(async (zoom) => {
      const ha = document.querySelector('home-assistant'), UI = window._casoraUI, tr = window.casoraTr || ((x) => x);
      window.__pierce('.qa-r9757').forEach((x) => x.remove());
      const box = document.createElement('div'); box.className = 'qa-r9757';
      box.style.cssText = 'position:fixed;left:0;top:80px;width:100vw;padding:0 14px;box-sizing:border-box;z-index:99990;background:#292622;';
      // Stands in for Android's font size: enlarges text, not boxes.
      document.documentElement.style.setProperty('-webkit-text-size-adjust', zoom + '%');
      if (window._casoraTextZoom) window._casoraTextZoom();
      const key = { data: {}, domain: 'climate', service: 'set_temperature' };
      box.innerHTML = UI.stage('value', { heat: true, current: 69.8, min: 45, max: 95, step: 0.5, caption: tr('Zieltemperatur'), value: 68, unit: '°F', foot: tr('Jetzt') + ' 69.8 °F',
        minus: { svc: key, step: 0.5 }, plus: { svc: key, step: 0.5 } });
      ha.shadowRoot.appendChild(box);
      await new Promise((ok) => setTimeout(ok, 900));
      const cap = box.querySelector('.hui-dl-cap'), kids = [...box.querySelector('.hui-dl-c').children].map((x) => x.getBoundingClientRect());
      const g = document.createRange(); g.selectNodeContents(cap);
      const lines = [...new Set([...g.getClientRects()].map((x) => Math.round(x.top)))].length;
      const svg = box.querySelector('.hui-dl svg').getBoundingClientRect(), cx = svg.left + svg.width / 2, cy = svg.top + svg.width / 2, R = svg.width * 137 / 420;
      const far = Math.max(...[...g.getClientRects()].flatMap((q) => [[q.left, q.top + 3], [q.right, q.top + 3]]).map(([x, y]) => Math.hypot(x - cx, y - cy)));
      return { text: cap.textContent, lines, hidden: Math.max(...[...box.querySelectorAll('.hui-dl-cap, .hui-dl-w2')].map((x) => x.scrollHeight - x.clientHeight)), wide: cap.scrollWidth - cap.clientWidth, over: Math.max(...kids.slice(1).map((k, i) => Math.round(kids[i].bottom - k.top))), ringRoom: Math.round(R - far), foot: Math.round(box.querySelector('.hui-dl-w2').getBoundingClientRect().height), factor: getComputedStyle(document.documentElement).getPropertyValue('--casora-text-zoom') };
    }, zoom);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/dial-${lang}-${width}-${zoom}.png`, clip: { x: 0, y: 60, width, height: 420 } });
    await check(`${lang} ${width} px, text ${zoom} %: every line shows whole, inside the ring, over nothing`, !!r.text && r.text !== 'Zieltemperatur' && r.hidden <= 2 && r.wide <= 1 && r.over <= 1 && r.foot >= 14 && r.ringRoom >= 0, r);
  }
  await page.context().browser().close();
}
await finish();
