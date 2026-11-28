// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#casoraCamRefresh,casoraCamFresh,casoraCamAge
// Issue #261: "Refresh image" could not be turned off. The tile fetched a still every 5 to 60 s and again on every
// token change (about every 5 min), so a battery doorbell (Reolink) woke up again and again. Expected with
// "Never" (refresh_s 0): one still when the tile appears, no fetch on a timer or a token change, the picture stays,
// the text does not turn into a warning. A tile without the setting still refreshes every 10 s.
// Creates a neutral camera state and the dashboard qa-kamera-nie, and removes both. Stills come from page.route.
import zlib from 'node:zlib';
import { open, usePage, casoraDashboard, dashboard, check, need, finish, atFinish } from './lib.mjs';

const URL_PATH = 'qa-kamera-nie';
const NEVER = 'camera.qa_nie_klingel', NORMAL = 'camera.qa_nie_normal';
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

const src = await casoraDashboard();
await need('a Casora dashboard as template', src);
const roomView = src.config.views.find((v, i) => i > 0 && ((v.cards || [])[0] || {}).template === 'casora_room');
await need('a room view', roomView);

const S = { [NEVER]: { token: 't1', n: 0 }, [NORMAL]: { token: 't1', n: 0 } };
const route = async (r) => {
  const u = new URL(r.request().url());
  const s = S[decodeURIComponent(u.pathname.split('/').pop())];
  if (!s) return r.continue();
  s.n++;
  if (u.searchParams.get('token') !== s.token) return r.fulfill({ status: 401, body: '' });
  return r.fulfill({ status: 200, contentType: 'image/png', body: png(s.n * 37) });
};

const { page } = await open({ width: 1440, height: 900, dark: false, theme: 'Casora' });
usePage(page);
await page.route('**/api/camera_proxy/**', route);
const H = (fn, arg) => page.evaluate(fn, arg);
await dashboard(page, src.url + '/' + (src.config.views[0].path || '0'));
const setState = (id, token) => H(async ([i, p, t]) => {
  await document.querySelector('home-assistant').hass.callApi('POST', 'states/' + i,
    { state: 'idle', attributes: { friendly_name: 'QA Bild', access_token: t, entity_picture: p } });
}, [id, pic(id, token), token]);
const cleanup = () => H(async ([u, ids]) => {
  const h = document.querySelector('home-assistant').hass;
  for (const d of await h.callWS({ type: 'lovelace/dashboards/list' }))
    if (d.url_path === u) await h.callWS({ type: 'lovelace/dashboards/delete', dashboard_id: d.id });
  for (const id of ids) { try { await h.callApi('DELETE', 'states/' + id); } catch (e) { /* already gone */ } }
}, [URL_PATH, [NEVER, NORMAL]]);
await cleanup();
atFinish(cleanup);
await setState(NEVER, 't1');
await setState(NORMAL, 't1');

const cfg = JSON.parse(JSON.stringify(src.config));
const view = JSON.parse(JSON.stringify(roomView));
view.cards[2].cards = [
  { type: 'custom:button-card', template: 'casora_doorbell', entity: NEVER, name: 'QA Akku', variables: { refresh_s: '0' } },
  { type: 'custom:button-card', template: 'casora_camera', entity: NORMAL, name: 'QA Normal' },
];
view.path = 'raum';
cfg.views = [view];
await H(async ([u, c]) => {
  const h = document.querySelector('home-assistant').hass;
  const l = await h.callWS({ type: 'lovelace/dashboards/list' });
  if (!l.some((d) => d.url_path === u)) await h.callWS({ type: 'lovelace/dashboards/create', url_path: u,
    title: 'QA Kamera nie', mode: 'storage', require_admin: false, show_in_sidebar: false });
  await h.callWS({ type: 'lovelace/config/save', url_path: u, config: c });
}, [URL_PATH, cfg]);

const look = (id) => page.evaluate((i) => {
  const b = window.__pierce('button-card').find((x) => x._config && x._config.entity === i && x.shadowRoot
    && x.shadowRoot.querySelector('ha-card') && x.getBoundingClientRect().width > 0);
  if (!b) return null;
  const c = b.shadowRoot.querySelector('ha-card');
  const st = b.shadowRoot.querySelector('#state');
  const probe = document.createElement('span'); probe.style.color = 'var(--casora-color-orange, #FF9230)';
  b.shadowRoot.appendChild(probe); const warnColor = getComputedStyle(probe).color; probe.remove();
  const blob = (b.style.getPropertyValue('--casora-cam-img').match(/blob:[^")]+/) || [''])[0];
  return { shown: !!blob, warn: !!st && getComputedStyle(st).color === warnColor, text: c.innerText.replace(/\s+/g, ' ').trim() };
}, id);

await dashboard(page, URL_PATH + '/raum', 1);
let first = null;
for (const t0 = Date.now(); Date.now() - t0 < 8000; await page.waitForTimeout(250)) { first = await look(NEVER); if (first && first.shown) break; }
await check('"Never": the tile shows one still when it appears', first && first.shown && S[NEVER].n >= 1, { ...first, fetches: S[NEVER].n });
const n0 = S[NEVER].n, m0 = S[NORMAL].n;
await page.waitForTimeout(12000);
S[NEVER].token = 't2';
await setState(NEVER, 't2');
await page.waitForTimeout(14000);
const after = await look(NEVER);
await check('"Never": no fetch on a timer or a token change (the battery camera sleeps)', S[NEVER].n === n0, { fetches: S[NEVER].n - n0 });
await check('"Never": the picture stays and the text is no warning', after && after.shown && !after.warn, after);
await check('without the setting the tile still refreshes every 10 s', S[NORMAL].n - m0 >= 2, { fetches: S[NORMAL].n - m0 });
await finish();
