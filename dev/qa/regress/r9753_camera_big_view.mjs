// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/casora-core.js#stageZoom,_casoraPanZoom,_casoraStageZoom custom_components/casora/scripts/local/24-klingel.js#P._setBig,P._fit
// #399 (23.12.2026): the big camera view cut a picture that is not 16:9 at the top and bottom, it could not be moved or
// zoomed, the doorbell's picture did nothing on a click (only its small key), and with several cameras on the phone
// the full screen key after a tap on the picture led back to the overview with a still picture.
// Expected: the whole picture in its own shape; wheel, drag and double click zoom and move it; the doorbell opens big
// from its picture; on the phone the key opens the big view and closing it stays on the same camera.
// CASORA_SHOTS=<dir>: writes pictures. Builds the dashboard qa-kamera-zoom and removes it again.
import zlib from 'node:zlib';
import { open, usePage, casoraDashboard, dashboard, cards, check, need, finish, atFinish } from './lib.mjs';
import fs from 'node:fs';
import { ws } from '../ws.mjs';

const URL_PATH = 'qa-kamera-zoom';

// Small PNG with a colour gradient (not one colour, else it counts as a placeholder).
const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
const crc = (b) => { let r = 0xffffffff; for (const x of b) r = T[(r ^ x) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(w = 160, h = 120) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = x * 255 / w; raw[o + 1] = y * 255 / h; raw[o + 2] = 128; }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih),
    chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const STILL = png();
const SHOTS = process.env.CASORA_SHOTS || '';
const c0 = await ws();
const st = await c0.cmd({ type: 'get_states' });
const CAM = ['camera.testkamera', 'camera.testkamera_garten', 'camera.testdrucker_kamera']
  .find((id) => st.some((s) => s.entity_id === id && s.state !== 'unavailable'));
await need('Testkamera', CAM);
const src = await casoraDashboard();
await need('Casora-Dashboard als Vorlage', src);
const roomView = src.config.views.find((v, i) => i > 0 && ((v.cards || [])[0] || {}).template === 'casora_room');
await need('Raumansicht', roomView);
const cfg = JSON.parse(JSON.stringify(src.config));
const view = JSON.parse(JSON.stringify(roomView));
const CAM2 = ['camera.testhof', 'camera.testkamera_garten'].find((id) => id !== CAM && st.some((s) => s.entity_id === id && s.state !== 'unavailable'));
view.cards[2].cards = [{ type: 'custom:button-card', template: 'casora_camera', entity: CAM, name: 'QA Kamera' },
  { type: 'custom:button-card', template: 'casora_camera', entity: CAM, name: 'QA Zwei', variables: { cameras: [CAM, CAM2] } },
  { type: 'custom:button-card', template: 'casora_reolink_doorbell', entity: 'camera.testklingel_sub', name: 'QA Klingel' }];
view.path = 'raum';
cfg.views = [view];
// The templates of this checkout (the stored dashboard may still carry older ones).
Object.assign(cfg.button_card_templates || (cfg.button_card_templates = {}),
  JSON.parse(fs.readFileSync(new URL('../../../custom_components/casora/panel/casora-templates.json', import.meta.url), 'utf8')).templates);
const dl = await c0.cmd({ type: 'lovelace/dashboards/list' });
for (const d of dl) if (d.url_path === URL_PATH) await c0.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id });
await c0.cmd({ type: 'lovelace/dashboards/create', url_path: URL_PATH, title: 'QA Kamera Zoom', mode: 'storage', require_admin: false, show_in_sidebar: false });
await c0.cmd({ type: 'lovelace/config/save', url_path: URL_PATH, config: cfg });
atFinish(async () => {
  for (const d of await c0.cmd({ type: 'lovelace/dashboards/list' })) if (d.url_path === URL_PATH) await c0.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id });
  c0.close();
});

const zoomEl = `(() => (window.__pierce('.hui-st-img[data-casora-zoom]') || []).find((e) => e.getBoundingClientRect().width > 0) || null)()`;
const info = (page) => page.evaluate((z) => {
  const el = eval(z), f = el && el.querySelector('.cam-stream-mount'), r = f && f.getBoundingClientRect();
  const box = el && el.querySelector('.casora-cam-pane, .cam-frame');
  return { big: !!(el && el.classList.contains('big')), ar: r && r.height ? Math.round(r.width / r.height * 100) / 100 : null, w: r && Math.round(r.width), h: r && Math.round(r.height),
    x: r && Math.round(r.left), y: r && Math.round(r.top), vw: innerWidth, vh: innerHeight, tf: box && box.style.transform, fs: !!document.fullscreenElement,
    popup: window.__pierce('casora-popup').some((p) => p.hasAttribute('open')),
    detail: window.__pierce('.cam-detail').filter((d) => d.style.display !== 'none').map((d) => d.dataset.cam)[0] || null };
}, zoomEl);
const middle = (page, sel) => page.evaluate((s) => { const e = eval(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, sel);
const pick = async (page, i) => { const t = (await cards(page, 'casora_camera'))[i]; await page.mouse.click(t.x + t.w / 2, t.y + t.h / 2); };
const still = (page) => page.route('**/api/camera_proxy/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: STILL }));

{ // Desktop
  const { page } = await open({ width: 1400, height: 800 });
  usePage(page); await still(page);
  await dashboard(page, URL_PATH + '/raum', 2);
  await pick(page, 0);
  await page.waitForFunction((z) => !!eval(z), zoomEl, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2500);
  let m = await middle(page, zoomEl); await page.mouse.click(m.x, m.y); await page.waitForTimeout(700);
  const a = await info(page);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/zoom-desktop.png' });
  await check('desktop: the whole picture in its own shape (4:3)', a.big && Math.abs(a.ar - 1.33) < 0.03 && a.h <= a.vh && a.w <= a.vw, a);
  await page.mouse.move(500, 300); await page.mouse.wheel(0, -400); await page.waitForTimeout(300);
  const b = await info(page);
  await check('desktop: the wheel zooms in', b.w > a.w * 1.2, b);
  await page.mouse.down(); await page.mouse.move(560, 340, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(200);
  const c = await info(page);
  await check('desktop: dragging moves the picture, the big view stays', c.big && (c.x !== b.x || c.y !== b.y), [b, c]);
  await page.mouse.dblclick(700, 400); await page.waitForTimeout(500);
  const d = await info(page);
  await check('desktop: a double click shows the whole picture again', d.big && Math.abs(d.w - a.w) < 3, d);
  await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  const e = await info(page);
  await check('desktop: Esc closes only the big view', !e.big && e.popup && !e.tf, e);
  await page.evaluate(() => window.__pierce('casora-popup').forEach((p) => p.hasAttribute('open') && p.close())); await page.waitForTimeout(900);
  // Doorbell: a click on the picture itself.
  const kl = (await cards(page, 'casora_reolink_doorbell'))[0];
  await need('doorbell tile', kl);
  await page.mouse.click(kl.x + kl.w / 2, kl.y + kl.h / 2);
  await page.waitForFunction(() => (window.__pierce('casora-klingel-live') || []).some((x) => x.shadowRoot && x.shadowRoot.querySelector('.fr').getBoundingClientRect().width > 50), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const fr = `window.__pierce('casora-klingel-live')[0].shadowRoot.querySelector('.fr')`;
  const big = () => page.evaluate(() => { const s = window.__pierce('casora-klingel-live')[0].shadowRoot, r = s.querySelector('.mt').getBoundingClientRect(); return { big: s.querySelector('.st').classList.contains('big'), w: Math.round(r.width), h: Math.round(r.height) }; });
  m = await middle(page, fr); await page.mouse.click(m.x, m.y); await page.waitForTimeout(700);
  const k = await big();
  await check('doorbell: a click on the picture opens it big', k.big, k);
  await page.mouse.move(700, 350); await page.mouse.wheel(0, -400); await page.waitForTimeout(300);
  const k2 = await big();
  if (SHOTS) await page.screenshot({ path: SHOTS + '/zoom-klingel.png' });
  await check('doorbell: the wheel zooms in', k2.w > k.w * 1.2, [k, k2]);
  await page.context().browser().close();
}
{ // Phone, several cameras: tap on the picture, close, then the full screen key.
  const { page } = await open({ mobile: true, width: 390, height: 844 });
  usePage(page); await still(page);
  await dashboard(page, URL_PATH + '/raum', 2);
  await pick(page, 1);
  await page.waitForFunction(() => window.__pierce('.casora-cam-tile').length > 1, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  let m = await middle(page, `window.__pierce('.casora-cam-tile')[0]`); await page.touchscreen.tap(m.x, m.y);
  await page.waitForTimeout(2500);
  const a = await info(page);
  await check('phone: a camera of the overview is open', !!a.detail && !a.big, a);
  m = await middle(page, zoomEl); await page.touchscreen.tap(m.x, m.y); await page.waitForTimeout(80);
  const k = await middle(page, `(${zoomEl}).querySelector('.cam-fs')`); await page.touchscreen.tap(k.x, k.y); await page.waitForTimeout(900);
  const b = await info(page);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/zoom-handy.png' });
  await check('phone: tap and then the key: one big view, the whole picture', b.big && Math.abs(b.ar - 1.33) < 0.03 && b.w <= b.vw, b);
  // Two fingers.
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [[180, 420], [210, 420]]);
  for (const o of [20, 40, 60, 80]) await touch('touchMove', [[180 - o, 420], [210 + o, 420]]);
  await touch('touchEnd', []); await page.waitForTimeout(400);
  const c = await info(page);
  await check('phone: two fingers zoom in', c.big && c.w > b.w * 1.5, c);
  const q = await page.evaluate((z) => { const r = eval(z).querySelector('.hui-st-zx').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, zoomEl);
  await page.touchscreen.tap(q.x, q.y); await page.waitForTimeout(1000);
  const d = await info(page);
  await check('phone: closing stays on the same camera in the popup', !d.big && !d.fs && d.popup && d.detail === a.detail, d);
  await page.context().browser().close();
}
await finish();
