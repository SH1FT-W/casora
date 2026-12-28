// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#openCam
// Cameras screensaver: tapping a stream-capable camera opens its Live picture with a visible picture.
// HA's ha-camera-stream reads hass from Lit context; the screensaver layer hangs on document.body, outside
// <home-assistant>’s context tree, so it has to answer those context requests itself.
import { ws } from '../ws.mjs';
import { open, usePage, studioDashboard, dashboard, check, need, finish, atFinish, fakeStates } from './lib.mjs';

const CAM = 'camera.testkamera';
const dash = await studioDashboard();
await need('Dashboard fürs Studio', dash);
const c = await ws();
const before = await c.cmd({ type: 'lovelace/config', url_path: dash });
atFinish(async () => { await c.cmd({ type: 'lovelace/config/save', url_path: dash, config: before }); c.close(); });

const o = await open({ width: 1440, height: 900, dark: false });
const page = o.page;
usePage(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
const wait = (ms) => page.waitForTimeout(ms);

const cfg = JSON.parse(JSON.stringify(before));
for (const v of cfg.views || []) {
  const h = (v.cards || [])[0];
  if (h && h.variables) {
    h.variables.casora_screensaver_kind = 'kameras';
    h.variables.casora_screensaver_cameras = [CAM];
  }
}
await c.cmd({ type: 'lovelace/config/save', url_path: dash, config: cfg });
await dashboard(page, dash + '?casora_saver=1');
// The made-up camera reports stream support; the mock camera's capabilities are empty, so HA's player uses its
// MJPEG still fallback. Without the context it cannot even get that far and renders nothing.
await fakeStates(page, { [CAM]: { state: 'idle', attributes: { supported_features: 2, access_token: 'qa' } } }, { sticky: true });
await page.evaluate(() => window._casoraSaver.start());
await wait(2500);
const tile = await page.evaluate((p) => !!document.querySelector(`.cs-sv-layer .cs-cam[data-cam="${p}"]`), CAM);
await need('Kamera im Schoner', tile);
await page.evaluate((p) => document.querySelector(`.cs-sv-layer .cs-cam[data-cam="${p}"]`).click(), CAM);
await wait(1200);
const live = await page.evaluate(() => {
  const box = document.querySelector('.cs-sv-cam');
  const stream = box && box.querySelector('ha-camera-stream');
  const img = stream && stream.shadowRoot && stream.shadowRoot.querySelector('img');
  return { box: !!box, back: !!box?.querySelector('.cs-sv-back'), stream: !!stream, img: !!img,
    src: img?.getAttribute('src') || '', shadow: (stream?.shadowRoot?.innerHTML || '').slice(0, 200) };
});
await check('Stream-Kamera: Livebild zeigt ein Bild', live.box && live.back && live.stream && live.img
  && live.src.includes(`/api/camera_proxy_stream/${CAM}?token=qa`), JSON.stringify(live));
await check('keine Seitenfehler', errors.length === 0, errors.join(' | '));
await finish();
