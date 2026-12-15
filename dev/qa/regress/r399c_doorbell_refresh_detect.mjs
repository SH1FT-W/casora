// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#casoraCamRefresh,casoraCamMode,casoraCamDetectAt,casoraCamShouldFetch custom_components/casora/panel/casora-panel-types.js
// #399 (maintainer's decision): the doorbell tile's „Bild auffrischen“ gets „Nur bei Erkennung“ next to „Nie“. Expected:
// one still when the tile appears, no fetch on a timer or a token change (like „Nie“, r625), and exactly one new still
// when a detection of the doorbell comes in. The Studio offers the choice at the doorbell tile.
// Creates a neutral camera and detection state and the dashboard qa-klingel-erkennung, and removes them. The
// doorbell's detection entities are pinned in the browser (casoraCamDetectIds); stills come from page.route.
import zlib from 'node:zlib';
import { open, usePage, studio, casoraDashboard, dashboard, check, need, finish, atFinish } from './lib.mjs';

const pic = (id, t) => `/api/camera_proxy/${id}?token=${t}`;

// Small PNG with a gradient (a one-colour picture counts as a placeholder in the Casora theme).
const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
const crc = (b) => { let r = 0xffffffff; for (const x of b) r = T[(r ^ x) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(seed, w = 64, h = 36) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (x * 255 / w + seed) & 255; raw[o + 1] = y * 255 / h; raw[o + 2] = 128; }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih),
    chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const URL_PATH = 'qa-klingel-erkennung';
const CAM = 'camera.qa_erk_klingel', DET = 'binary_sensor.qa_erk_person';
const src = await casoraDashboard();
await need('a Casora dashboard as template', src);
const roomView = src.config.views.find((v, i) => i > 0 && ((v.cards || [])[0] || {}).template === 'casora_room');
await need('a room view', roomView);

const S = { [CAM]: { token: 't1', n: 0 } };
const route = async (r) => {
  const u = new URL(r.request().url());
  const s = S[decodeURIComponent(u.pathname.split('/').pop())];
  if (!s) return r.continue();
  s.n++;
  if (u.searchParams.get('token') !== s.token) return r.fulfill({ status: 401, body: '' });
  return r.fulfill({ status: 200, contentType: 'image/png', body: png(s.n * 37) });
};

const { page } = await open({ width: 1440, height: 900, dark: true, theme: 'Casora' });
usePage(page);
await page.route('**/api/camera_proxy/**', route);
await page.addInitScript(([cam, det]) => {
  const pin = () => { if (!window.casoraCamDetectIds || window.casoraCamDetectIds.qa) return;
    const own = window.casoraCamDetectIds; window.casoraCamDetectIds = (h, id) => (id === cam ? [det] : own(h, id)); window.casoraCamDetectIds.qa = true; };
  setInterval(pin, 50);
}, [CAM, DET]);
const H = (fn, arg) => page.evaluate(fn, arg);
await dashboard(page, src.url + '/' + (src.config.views[0].path || '0'));
const setState = (id, state, attributes) => H(async ([i, s, a]) => {
  await document.querySelector('home-assistant').hass.callApi('POST', 'states/' + i, { state: s, attributes: a });
}, [id, state, attributes]);
const camState = (token) => setState(CAM, 'idle', { friendly_name: 'QA Klingel', access_token: token, entity_picture: pic(CAM, token) });
const detState = (on) => setState(DET, on ? 'on' : 'off', { friendly_name: 'QA Klingel Person', device_class: 'motion' });
const cleanup = () => H(async ([u, ids]) => {
  const h = document.querySelector('home-assistant').hass;
  for (const d of await h.callWS({ type: 'lovelace/dashboards/list' }))
    if (d.url_path === u) await h.callWS({ type: 'lovelace/dashboards/delete', dashboard_id: d.id });
  for (const id of ids) { try { await h.callApi('DELETE', 'states/' + id); } catch (e) { /* already gone */ } }
}, [URL_PATH, [CAM, DET]]);
await cleanup();
atFinish(cleanup);
await camState('t1');
await detState(false);

const cfg = JSON.parse(JSON.stringify(src.config));
const view = JSON.parse(JSON.stringify(roomView));
view.cards[2].cards = [
  { type: 'custom:button-card', template: 'casora_reolink_doorbell', entity: CAM, name: 'QA Klingel', variables: { refresh_s: 'detect' } },
];
view.path = 'raum';
cfg.views = [view];
await H(async ([u, c]) => {
  const h = document.querySelector('home-assistant').hass;
  const l = await h.callWS({ type: 'lovelace/dashboards/list' });
  if (!l.some((d) => d.url_path === u)) await h.callWS({ type: 'lovelace/dashboards/create', url_path: u,
    title: 'QA Klingel Erkennung', mode: 'storage', require_admin: false, show_in_sidebar: false });
  await h.callWS({ type: 'lovelace/config/save', url_path: u, config: c });
}, [URL_PATH, cfg]);

const look = (id) => page.evaluate((i) => {
  const b = window.__pierce('button-card').find((x) => x._config && x._config.entity === i && x.shadowRoot
    && x.shadowRoot.querySelector('ha-card') && x.getBoundingClientRect().width > 0);
  if (!b) return null;
  const blob = (b.style.getPropertyValue('--casora-cam-img').match(/blob:[^")]+/) || [''])[0];
  return { shown: !!blob, blob };
}, id);

await dashboard(page, URL_PATH + '/raum', 1);
let first = null;
for (const t0 = Date.now(); Date.now() - t0 < 8000; await page.waitForTimeout(250)) { first = await look(CAM); if (first && first.shown) break; }
await check('„Nur bei Erkennung“: one still when the tile appears', first && first.shown && S[CAM].n >= 1, { ...first, fetches: S[CAM].n });
const n0 = S[CAM].n;
await page.waitForTimeout(12000);
S[CAM].token = 't2';
await camState('t2');
await page.waitForTimeout(4000);
await check('„Nur bei Erkennung“: no fetch on a timer or a token change', S[CAM].n === n0, { fetches: S[CAM].n - n0 });
await detState(true);
for (const t0 = Date.now(); Date.now() - t0 < 6000 && S[CAM].n === n0; await page.waitForTimeout(250)) { /* wait */ }
await page.waitForTimeout(3000);
const after = await look(CAM);
await check('a detection fetches exactly one new still', S[CAM].n === n0 + 1, { fetches: S[CAM].n - n0 });
await check('the new still is shown', after && after.shown && after.blob !== first.blob, after);
await detState(false);
await page.waitForTimeout(3000);
await check('the detection ending fetches nothing', S[CAM].n === n0 + 1, { fetches: S[CAM].n - n0 });

// Studio: the choice at the doorbell tile, next to „Nie“.
await studio(page, URL_PATH);
const st = await H(async () => {
  const p = window.__panel();
  p._room = 0; p._sel = null; p._renderTabs(); p._renderForm();
  await new Promise((r) => setTimeout(r, 600));
  const t = p._state.compact.rooms[0].tiles[0];
  p._bOpen = true;
  p._select({ group: 'tiles', key: p._tileKey(t), label: t.name || '' });
  await new Promise((r) => setTimeout(r, 1200));
  p.shadowRoot.querySelectorAll('#pane .tile.sel .adv:not(.open) .advsum').forEach((s) => s.click());
  await new Promise((r) => setTimeout(r, 500));
  const box = p.shadowRoot.querySelector('#pane .tile.sel') || p.shadowRoot;
  const inp = [...box.querySelectorAll('.combo input')].find((i) => /Erkennung|detection/i.test(i.value));
  if (inp) { inp.scrollIntoView({ block: 'center' }); inp.focus(); inp.click(); }
  await new Promise((r) => setTimeout(r, 600));
  return { value: inp ? inp.value : null, text: p.shadowRoot.textContent.replace(/\s+/g, ' ') };
});
if (process.env.R399_SHOT) await page.screenshot({ path: process.env.R399_SHOT + '-studio.png' });
await check('Studio: the doorbell tile shows „Nur bei Erkennung“', /Nur bei Erkennung|Only on detection/.test(st.value || ''), st.value);
await check('Studio: „Nie“ stays a choice', /\bNie\b|\bNever\b/.test(st.text), null);
await finish();
