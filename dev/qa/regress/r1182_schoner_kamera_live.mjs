// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#openCam,wake
// Cameras screensaver: tapping a stream-capable camera opens its Live picture with a visible picture, and a tap on
// the picture returns to the Cameras screensaver (not the dashboard).
// HA's ha-camera-stream reads hass from Lit context; the screensaver layer hangs on document.body, outside
// <home-assistant>’s context tree, so it has to answer those context requests itself.
import { open, usePage, studioDashboard, dashboard, check, need, finish, fakeStates } from './lib.mjs';

const CAM = 'camera.testkamera';
const dash = await studioDashboard();
await need('Dashboard fürs Studio', dash);

const o = await open({ width: 1440, height: 900, dark: false });
const page = o.page;
usePage(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await dashboard(page, dash + '?casora_saver=1');
// The made-up camera reports stream support; the mock camera's capabilities are empty, so HA's player uses its
// MJPEG still fallback. Without the context it cannot even get that far and renders nothing.
await fakeStates(page, { [CAM]: { state: 'idle', attributes: { supported_features: 2, access_token: 'qa' } } }, { sticky: true });
await page.evaluate((camera) => {
  const saver = window._casoraSaver;
  const dashboardVars = saver.vars;
  // Override only this page's screensaver settings, leaving the HA dashboard untouched.
  saver.vars = (config) => ({
    ...dashboardVars(config),
    casora_screensaver_kind: 'kameras',
    casora_screensaver_cameras: [camera],
  });
  saver.hide();
  saver.start();
}, CAM);
const tile = page.locator(`.cs-sv-layer .cs-cam[data-cam="${CAM}"]`);
await tile.click();
await page.waitForFunction((camera) => {
  const image = document.querySelector('.cs-sv-cam ha-camera-stream')?.shadowRoot?.querySelector('img');
  const rect = image?.getBoundingClientRect();
  return rect?.width > 0 && rect.height > 0
    && image.getAttribute('src')?.includes(`/api/camera_proxy_stream/${camera}?token=qa`);
}, CAM);
const live = await page.evaluate(() => {
  const box = document.querySelector('.cs-sv-cam');
  const stream = box && box.querySelector('ha-camera-stream');
  const img = stream && stream.shadowRoot && stream.shadowRoot.querySelector('img');
  return { box: !!box, back: !!box?.querySelector('.cs-sv-back'), stream: !!stream, img: !!img,
    src: img?.getAttribute('src') || '', shadow: (stream?.shadowRoot?.innerHTML || '').slice(0, 200) };
});
await check('Stream-Kamera: Livebild zeigt ein Bild', live.box && live.back && live.stream && live.img
  && live.src.includes(`/api/camera_proxy_stream/${CAM}?token=qa`), JSON.stringify(live));
// A tap on the picture (the way back to the cameras): the Live picture closes, the Cameras screensaver stays.
// The picture lives in ha-camera-stream's shadow root, as in the real house; a tap there must count as the box's.
const tap = await page.evaluate(() => {
  const img = document.querySelector('.cs-sv-cam ha-camera-stream')?.shadowRoot?.querySelector('img');
  const r = img?.getBoundingClientRect();
  return r && r.width && r.height ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
});
await need('Livebild zum Antippen', tap);
await page.mouse.click(tap.x, tap.y);
await page.waitForFunction(() => !document.querySelector('.cs-sv-cam'));
const back = await page.evaluate(() => {
  const lyr = document.querySelector('.cs-sv-layer');
  return { box: !!document.querySelector('.cs-sv-cam'), layer: !!lyr, shown: window._casoraSaver.shown(),
    tile: !!document.querySelector('.cs-sv-layer .cs-cam') };
});
await check('Tippen aufs Livebild: zurück zu den Kameras, Schoner bleibt',
  !back.box && back.layer && back.shown && back.tile, JSON.stringify(back));
await check('keine Seitenfehler', errors.length === 0, errors.join(' | '));
await finish();
