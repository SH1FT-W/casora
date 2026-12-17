// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#casoraCameraAlert,casoraPopupGear custom_components/casora/panel/casora-panel.js#_badgeFromRoute
// #399: the cameras line of the security badge says what the camera's own sensors detect (Reolink has no event
// entities) instead of „Ruhig“, and the gear of its popup opens the security badge in the Studio, not the first camera.
// Creates two neutral cameras, one motion sensor and the dashboard qa-kamera-badge, and removes them. The camera's
// detection entities are pinned in the browser (casoraCamDetectIds).
import { open, usePage, casoraDashboard, dashboard, check, need, finish, atFinish } from './lib.mjs';

const URL_PATH = 'qa-kamera-badge';
const CAMS = ['camera.qa_badge_a', 'camera.qa_badge_b'], DET = 'binary_sensor.qa_badge_motion';
const src = await casoraDashboard();
await need('a Casora dashboard as template', src);
const roomView = src.config.views.find((v, i) => i > 0 && ((v.cards || [])[0] || {}).template === 'casora_room');
await need('a room view', roomView);
const { page } = await open({ width: 1440, height: 900, dark: true, theme: 'Casora' });
usePage(page);
await page.addInitScript(([cam, det]) => {
  setInterval(() => { if (!window.casoraCamDetectIds || window.casoraCamDetectIds.qa) return;
    const own = window.casoraCamDetectIds; window.casoraCamDetectIds = (h, id) => (id === cam ? [det] : own(h, id)); window.casoraCamDetectIds.qa = true; }, 50);
}, [CAMS[1], DET]);
const H = (fn, arg) => page.evaluate(fn, arg);
await dashboard(page, src.url + '/' + (src.config.views[0].path || '0'));
const setState = (id, state, attributes) => H(async ([i, s, a]) => {
  await document.querySelector('home-assistant').hass.callApi('POST', 'states/' + i, { state: s, attributes: a });
}, [id, state, attributes]);
const cleanup = () => H(async ([u, ids]) => {
  const h = document.querySelector('home-assistant').hass;
  for (const d of await h.callWS({ type: 'lovelace/dashboards/list' }))
    if (d.url_path === u) await h.callWS({ type: 'lovelace/dashboards/delete', dashboard_id: d.id });
  for (const id of ids) { try { await h.callApi('DELETE', 'states/' + id); } catch (e) { /* already gone */ } }
}, [URL_PATH, [...CAMS, DET]]);
await cleanup();
atFinish(cleanup);
for (const id of CAMS) await setState(id, 'idle', { friendly_name: id });
await setState(DET, 'off', { friendly_name: 'QA Bewegung', device_class: 'motion' });

const cfg = JSON.parse(JSON.stringify(src.config));
const view = JSON.parse(JSON.stringify(roomView));
view.path = 'raum';
Object.assign(view.cards[0].variables = view.cards[0].variables || {}, { show_security: true, show_security_inline: true, security_cameras: CAMS, security_cameras_label: 'QA Kameras' });
view.cards[2].cards = [{ type: 'custom:button-card', template: 'casora_camera', entity: CAMS[0], name: 'QA Kachel' }];
cfg.views = [view];
await H(async ([u, c]) => {
  const h = document.querySelector('home-assistant').hass;
  await h.callWS({ type: 'lovelace/dashboards/create', url_path: u, title: 'QA Kamera Badge', mode: 'storage', require_admin: false, show_in_sidebar: false });
  await h.callWS({ type: 'lovelace/config/save', url_path: u, config: c });
}, [URL_PATH, cfg]);
await dashboard(page, URL_PATH + '/raum', 1);
await page.waitForTimeout(2500);

const sub = () => H((cams) => {
  const b = window.__pierce('button-card').find((x) => x._config && [].concat(x._config.template || []).includes('casora_badge_camera_group')
    && x.shadowRoot && x.getBoundingClientRect().width > 0);
  const s = b && b.shadowRoot.querySelector('.badge-sub');
  return s ? s.textContent.trim() : b ? '(no line)' : null;
}, CAMS);
const until = async (re) => { let v; for (const t0 = Date.now(); Date.now() - t0 < 8000; await page.waitForTimeout(250)) { v = await sub(); if (re.test(v || '')) break; } return v; };
const quiet = await until(/Ruhig|Quiet/);
await check('nothing detected: „Ruhig“', /Ruhig|Quiet/.test(quiet || ''), quiet);
await setState(DET, 'on', { friendly_name: 'QA Bewegung', device_class: 'motion' });
const hit = await until(/Bewegung erkannt|Motion detected/);
await check('the second camera sees motion: the line says so', /Bewegung erkannt|Motion detected/.test(hit || ''), hit);
if (process.env.R399_SHOT) await page.screenshot({ path: process.env.R399_SHOT + '-badge.png' });

// The gear of the badge's popup.
await H(() => {
  const b = window.__pierce('button-card').find((x) => x._config && [].concat(x._config.template || []).includes('casora_badge_camera_group')
    && x.shadowRoot && x.getBoundingClientRect().width > 0);
  (b.shadowRoot.querySelector('ha-card') || b).setAttribute('data-qa', 'cambadge');
});
await page.locator('[data-qa="cambadge"]').click();
await page.waitForTimeout(1500);
const gear = page.locator('.header-gear:visible').first();
await need('the popup with its gear', await gear.count());
await gear.click();
await page.waitForFunction(() => location.pathname.startsWith('/casora-studio'), null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(9000);
const st = await H(() => { const p = window.__panel && window.__panel(); return { path: location.pathname, search: location.search, sel: p && p._sel }; });
await check('the gear opens the security badge in the Studio', st.sel && st.sel.group === 'badges' && st.sel.key === 'Security' && !/badge=/.test(st.search), st);
await finish();
