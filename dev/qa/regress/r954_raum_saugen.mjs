// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/02-devices.js#casoraVacRooms,goLabel,startedRooms custom_components/casora/scripts/casora-core.js#vacuumRuns dashboards/casora/button_card_templates.json#casora_vacuum,casora_room custom_components/casora/vacuum_rooms.py
// Owner decision 08.12.2026 („Diesen Raum saugen“): HA (2026.3+) cleans single areas (vacuum.clean_area) once the
// robot's rooms are assigned to areas. Rooms are picked in the vacuum popup; the room head has no vacuum badge (the
// owner dropped it the same day). Expected (Casora, desktop 1440 and phone 390, light and dark):
//   - the room shows no „Saugen“ badge;
//   - in the vacuum popup several rooms can be picked: „Küche + Flur saugen“; one room → „Wohnzimmer saugen“ starts
//     vacuum.clean_area for that area;
//   - while it cleans: the popup's pill „Stopp“, the vacuum tile „Wohnzimmer · läuft“ (phone: „Wohnzimmer“);
//   - when it is done the bell says „Wohnzimmer gesaugt“.
// The robot is the test house's vacuum with CLEAN_AREA; its mapping is written into the registry options like HA's own
// dialog does, and put back at the end. CASORA_SHOTS=<dir>: one picture per step and variant.
import fs from 'node:fs';
import { open, usePage, casoraDashboard, dashboard, cards, check, need, finish, atFinish, BASE } from './lib.mjs';
import { ws, tokens } from '../ws.mjs';

const URL_PATH = 'qa-raum-saugen';
const SHOTS = process.env.CASORA_SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const pic = async (pg, name) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${name}.png` }); };

const c0 = await ws();
const states = async () => c0.cmd({ type: 'get_states' });
const stateOf = async (id) => (await states()).find((s) => s.entity_id === id);
const VAC = (await states()).find((s) => s.entity_id.startsWith('vacuum.') && (Number(s.attributes.supported_features) & 16384))?.entity_id;
await need('a vacuum with CLEAN_AREA in the test house', VAC);
const areas = await c0.cmd({ type: 'config/area_registry/list' });
const byName = (n) => (areas.find((a) => a.name === n) || {}).area_id;
const LIVING = byName('Wohnzimmer'), KITCHEN = byName('Küche'), HALL = byName('Flur');
await need('areas Wohnzimmer, Küche, Flur', LIVING && KITCHEN && HALL);

const reg0 = await c0.cmd({ type: 'config/entity_registry/get', entity_id: VAC });
const oldOpts = (reg0.options || {}).vacuum || {};
const setMapping = (m) => c0.cmd({ type: 'config/entity_registry/update', entity_id: VAC, options_domain: 'vacuum',
  options: { ...oldOpts, area_mapping: m, last_seen_segments: Object.keys(m).map((a) => ({ id: a, name: a })) } });
await setMapping({ [LIVING]: [LIVING], [KITCHEN]: [KITCHEN], [HALL]: [HALL] });
const tok = (await tokens()).access_token;
const put = async (state, extra = {}) => {
  const cur = await stateOf(VAC);
  await fetch(BASE + '/api/states/' + VAC, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, attributes: { ...cur.attributes, ...extra } }) });
};
const vac0 = await stateOf(VAC);
const until = async (fn, ms = 15000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 400)); } return false; };
const sensorAreas = async () => ((await stateOf('sensor.casora_vacuum_rooms'))?.attributes?.areas || {})[VAC] || [];
await need('sensor.casora_vacuum_rooms knows the mapping', await until(async () => (await sensorAreas()).includes(LIVING)), await sensorAreas());

// The Casora dashboard's living room view with the vacuum tile.
const src = await casoraDashboard();
await need('Casora dashboard', src);
const roomView = src.config.views.find((v, i) => i > 0 && ((v.cards || [])[0] || {}).template === 'casora_room'
  && /wohnzimmer/i.test(String(v.path) + String(v.title) + String(v.cards[0].name)));
await need('living room view', roomView);
const cfg = JSON.parse(JSON.stringify(src.config));
const view = JSON.parse(JSON.stringify(roomView));
view.cards[2].cards = [{ type: 'custom:button-card', template: 'casora_vacuum', entity: VAC, name: 'Saugroboter' }];
view.path = 'wohnzimmer';
cfg.views = [view];
Object.assign(cfg.button_card_templates || (cfg.button_card_templates = {}),
  JSON.parse(fs.readFileSync(new URL('../../../custom_components/casora/panel/casora-templates.json', import.meta.url), 'utf8')).templates);
const dropDash = async () => { for (const d of await c0.cmd({ type: 'lovelace/dashboards/list' })) if (d.url_path === URL_PATH) await c0.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); };
await dropDash();
await c0.cmd({ type: 'lovelace/dashboards/create', url_path: URL_PATH, title: 'QA Raum saugen', mode: 'storage', require_admin: false, show_in_sidebar: false });
await c0.cmd({ type: 'lovelace/config/save', url_path: URL_PATH, config: cfg });
atFinish(async () => {
  await dropDash();
  await c0.cmd({ type: 'config/entity_registry/update', entity_id: VAC, options_domain: 'vacuum', options: oldOpts }).catch(() => {});
  await put(vac0.state, { status: vac0.attributes.status }).catch(() => {});
  c0.close();
});

const tileText = async (page) => ((await cards(page, 'casora_vacuum'))[0] || {}).text || '';
const tapAt = async (page, p, touch) => { if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };
const noBadge = (page) => page.evaluate(() => !window.__pierce('button-card').some((x) => /vacuum_room/.test([].concat((x._config || {}).template || []).join(','))
  || (/^Saug(en|t gerade)$/.test(((x.shadowRoot && x.shadowRoot.querySelector('.badge-title')) || {}).textContent || ''))));

for (const [vn, o] of [['desktop-hell', { dark: false }], ['desktop-dunkel', { dark: true }],
  ['handy-hell', { dark: false, mobile: true, width: 390, height: 844 }], ['handy-dunkel', { dark: true, mobile: true, width: 390, height: 844 }]]) {
  await put('docked', { status: 'charging' });
  const { page, browser } = await open({ ...o, width: o.width || 1440, height: o.height || 900 });
  usePage(page);
  const touch = !!o.mobile;
  await dashboard(page, URL_PATH + '/wohnzimmer', 2);

  // The room: no vacuum badge in its head.
  await check(vn + ': the room has no Saugen badge', await noBadge(page));
  await pic(page, vn + '-1-raum');

  // The vacuum popup: pick Küche and Flur.
  const openPopup = async () => {
    const tile = (await cards(page, 'casora_vacuum'))[0];
    await need(vn + ': vacuum tile', tile);
    await page.evaluate((y) => window.scrollBy(0, y - 200), tile.y);
    await page.waitForTimeout(400);
    const t = (await cards(page, 'casora_vacuum'))[0];
    await tapAt(page, { x: t.x + t.w / 2, y: t.y + t.h / 2 }, touch);
    await page.waitForFunction(() => (window.__pierce('.hv-room') || []).some((e) => e.getBoundingClientRect().width > 0), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1200);
  };
  const chip = async (a) => {
    await page.evaluate((a) => { const e = window.__pierce('.hv-room').find((x) => x.getAttribute('data-area') === a); if (e) e.scrollIntoView({ block: 'center' }); }, a);
    await page.waitForTimeout(300);
    const r = await page.evaluate((a) => { const e = window.__pierce('.hv-room').find((x) => x.getAttribute('data-area') === a && x.getBoundingClientRect().width > 0);
      if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, a);
    await need(vn + ': room chip ' + a, r);
    await tapAt(page, r, touch);
    await page.waitForTimeout(400);
  };
  const goText = () => page.evaluate(() => { const e = (window.__pierce('.hv-go') || []).find((x) => x.getBoundingClientRect().width > 0); return e ? e.textContent : null; });
  await openPopup();
  await chip(KITCHEN); await chip(HALL);
  await check(vn + ': two rooms picked → „Küche + Flur saugen“', (await goText()) === 'Küche + Flur saugen', await goText());
  await page.evaluate(() => { const e = (window.__pierce('.hv-go') || []).find((x) => x.getBoundingClientRect().width > 0); if (e) e.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(300);
  await pic(page, vn + '-2-mehrere');

  // One room: Wohnzimmer → clean_area for it.
  await chip(KITCHEN); await chip(HALL); await chip(LIVING);
  await check(vn + ': one room picked → „Wohnzimmer saugen“', (await goText()) === 'Wohnzimmer saugen', await goText());
  const go = await page.evaluate(() => { const e = (window.__pierce('.hv-go') || []).find((x) => x.getBoundingClientRect().width > 0);
    if (!e) return null; e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
  await page.waitForTimeout(300);
  await tapAt(page, go, touch);
  const busy = await until(async () => (await stateOf(VAC)).state === 'cleaning');
  const act = (((await stateOf('sensor.casora_vacuum_rooms'))?.attributes?.active || {})[VAC] || {}).areas || [];
  await check(vn + ': „Wohnzimmer saugen“ → vacuum.clean_area for the living room, robot cleaning', busy && act.length === 1 && act[0] === LIVING, act);

  // Running: the popup's pill says Stopp.
  await page.waitForFunction(() => (window.__pierce('.hui-st-act, .hui-pill, [data-casora-svc]') || []).some((e) => /Stopp/.test(e.textContent)), null, { timeout: 15000 }).catch(() => {});
  const pill = await page.evaluate(() => (window.__pierce('.hui-st-act, .hui-pill, [data-casora-svc]') || []).map((e) => e.textContent.trim()).filter(Boolean));
  await check(vn + ': popup pill Stopp while the room is cleaned', pill.some((t) => /Stopp/.test(t)), pill.slice(0, 12));
  await page.evaluate(() => { const e = (window.__pierce('.hui-st-act, .hui-pill, [data-casora-svc]') || []).find((x) => /Stopp/.test(x.textContent)); if (e) e.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(400);
  await pic(page, vn + '-3-popup-laeuft');

  // The tile: Wohnzimmer · läuft.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  // The phone sheet does not close on Escape.
  await page.evaluate(() => { const p = window.casoraPopup; if (p && p.element && p.element.hasAttribute('open')) p.close(); });
  await page.waitForTimeout(1200);
  const tt = await tileText(page);
  // Phone (owner 08.12.2026): only the room, „Wohnzimmer“; desktop „Wohnzimmer · läuft“.
  if (touch) await check(vn + ': vacuum tile says Wohnzimmer (no „läuft“, no counter)', /Wohnzimmer/.test(tt) && !/läuft|\+\d/.test(tt), tt);
  else await check(vn + ': vacuum tile says Wohnzimmer · läuft', /Wohnzimmer · läuft/.test(tt), tt);
  await pic(page, vn + '-4-kachel-laeuft');

  // Done: back at the dock with a finished status → the bell names the room.
  await put('docked', { status: 'completed' });
  await page.waitForFunction(() => !!window._casoraNotify, null, { timeout: 30000 }).catch(() => {});
  let row = null;
  for (const s0 = Date.now(); Date.now() - s0 < 25000 && !row;) {
    await page.evaluate(() => window._casoraNotify.refresh());
    await page.waitForTimeout(1200);
    row = await page.evaluate(() => (window._casoraNotify.rows || []).find((r) => /gesaugt/.test(r.label)) || null);
  }
  await check(vn + ': bell „Wohnzimmer gesaugt“', row && row.label === 'Wohnzimmer gesaugt', row && row.label);
  if (SHOTS) {
    const at = await page.evaluate(() => {
      window._casoraNotify.close();
      if (window.casoraPopup && window.casoraPopup.element && window.casoraPopup.element.hasAttribute('open')) window.casoraPopup.close();
      const r = window.__pierce('button-card').filter((x) => [].concat((x._config || {}).template || []).includes('casora_notifications_button'))
        .concat(window.__pierce('.casora-bell')).map((e) => e.getBoundingClientRect()).find((q) => q.width > 0 && q.top >= 0 && q.bottom <= innerHeight);
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    });
    await page.waitForTimeout(800);
    if (at) { await tapAt(page, at, touch); await page.waitForTimeout(2000); await pic(page, vn + '-5-glocke'); }
  }
  await browser.close();
}
await finish();
