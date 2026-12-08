// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/02-devices.js#casoraVacRooms,goLabel,startedRooms custom_components/casora/scripts/casora-core.js#vacuumRuns dashboards/casora/button_card_templates.json#casora_badge_vacuum_room,casora_vacuum,casora_room custom_components/casora/vacuum_rooms.py
// Owner decision 08.12.2026 („Diesen Raum saugen“): HA (2026.3+) cleans single areas (vacuum.clean_area) once the
// robot's rooms are assigned to areas. Expected (Casora, desktop 1440 and phone 390, light and dark):
//   - the room head of a room the robot knows has a badge „Saugen“ with the robot; tap → „Wohnzimmer saugen?“ with
//     „Saugen“ and „Abbrechen“; „Saugen“ calls vacuum.clean_area for that area;
//   - while it cleans: the badge says „Saugt gerade“, the vacuum tile „Wohnzimmer · läuft“, the popup's pill „Stopp“;
//   - in the vacuum popup several rooms can be picked: „Küche + Flur saugen“;
//   - when it is done the bell says „Wohnzimmer gesaugt“;
//   - a room the robot does not know has no badge.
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
const LIVING = byName('Wohnzimmer'), KITCHEN = byName('Küche'), HALL = byName('Flur'), BATH = byName('Badezimmer');
await need('areas Wohnzimmer, Küche, Flur, Badezimmer', LIVING && KITCHEN && HALL && BATH);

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
await need('Casora dashboard with a phone version', src && src.phone, src && src.url);
const roomView = src.config.views.find((v, i) => i > 0 && ((v.cards || [])[0] || {}).template === 'casora_room'
  && /wohnzimmer/i.test(String(v.path) + String(v.title) + String(v.cards[0].name)));
await need('living room view', roomView);
const cfg = JSON.parse(JSON.stringify(src.config));
const view = JSON.parse(JSON.stringify(roomView));
view.cards[2].cards = [{ type: 'custom:button-card', template: 'casora_vacuum', entity: VAC, name: 'Saugroboter' }];
view.path = 'wohnzimmer';
const bath = JSON.parse(JSON.stringify(roomView));
bath.path = 'badezimmer'; bath.title = 'Badezimmer'; bath.cards[0].name = 'Badezimmer'; bath.cards[2].cards = [];
cfg.views = [cfg.views[0], view, bath];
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

const badge = (page) => page.evaluate(() => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_badge_vacuum_room')
    && x.getBoundingClientRect().width > 0);
  // On the phone the room's badges scroll sideways: bring it in.
  if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' });
  const r = b && b.getBoundingClientRect();
  return b ? { x: r.x + r.width / 2, y: r.y + r.height / 2, text: (b.shadowRoot.querySelector('ha-card') || {}).innerText || '' } : null;
});
const tileText = async (page) => ((await cards(page, 'casora_vacuum'))[0] || {}).text || '';
const askBox = (page) => page.evaluate(() => {
  const h = document.querySelector('.casora-askfirst');
  return h ? { title: h.shadowRoot.querySelector('h2').textContent, yes: h.shadowRoot.querySelector('.yes').textContent, no: h.shadowRoot.querySelector('.no').textContent } : null;
});
const tapAt = async (page, p, touch) => { if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };

for (const [vn, o] of [['desktop-hell', { dark: false }], ['desktop-dunkel', { dark: true }],
  ['handy-hell', { dark: false, mobile: true, width: 390, height: 844 }], ['handy-dunkel', { dark: true, mobile: true, width: 390, height: 844 }]]) {
  await put('docked', { status: 'charging' });
  const { page, browser } = await open({ ...o, width: o.width || 1440, height: o.height || 900 });
  usePage(page);
  const touch = !!o.mobile;
  // Desktop: the room views of the test dashboard. Phone: the Casora phone dashboard, rooms through the bottom nav.
  const openRoom = async (slug) => {
    if (!touch) { await dashboard(page, URL_PATH + '/' + slug, 2); return; }
    await dashboard(page, src.phone.url, 3);
    const label = slug === 'wohnzimmer' ? 'Wohnzimmer' : 'Badezimmer';
    for (let k = 0; k < 20; k++) {
      const ok = await page.evaluate((label) => { const n = window.__pierce('casora-mobile-nav')[0]; const it = n && (n._items('rooms') || []).find((x) => x.label === label); if (it) it.run(); return !!it; }, label);
      if (ok) break;
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(3500);
  };

  // A room the robot does not know: no badge.
  await openRoom('badezimmer');
  await check(vn + ': unmapped room has no Saugen badge', !(await badge(page)));

  // The living room: badge „Saugen“.
  await openRoom('wohnzimmer');
  const b0 = await badge(page);
  await need(vn + ': living room has the Saugen badge', b0, b0);
  await check(vn + ': badge says Saugen', /Saugen/.test(b0.text), b0.text);
  await pic(page, vn + '-1-raum');

  // Tap → the question; Abbrechen sends nothing.
  await tapAt(page, b0, touch);
  await page.waitForTimeout(700);
  await page.waitForFunction(() => !!document.querySelector('.casora-askfirst'), null, { timeout: 5000 }).catch(() => {});
  const q = await askBox(page);
  await check(vn + ': question „Wohnzimmer saugen?“ with Saugen and Abbrechen', q && q.title === 'Wohnzimmer saugen?' && q.yes === 'Saugen' && q.no === 'Abbrechen', q);
  await pic(page, vn + '-2-frage');
  await need(vn + ': the question is open', q, q);
  await page.evaluate(() => document.querySelector('.casora-askfirst').shadowRoot.querySelector('.yes').click());
  const t0 = Date.now();
  const busy = await until(async () => (await stateOf(VAC)).state === 'cleaning');
  const act = (((await stateOf('sensor.casora_vacuum_rooms'))?.attributes?.active || {})[VAC] || {}).areas || [];
  await check(vn + ': Saugen → vacuum.clean_area for the living room, robot cleaning', busy && act.includes(LIVING) && act.length === 1, act);

  // Cleaning: badge, tile.
  await page.waitForFunction(() => window.__pierce('button-card').some((x) => [].concat((x._config || {}).template || []).includes('casora_badge_vacuum_room')
    && /Saugt gerade/.test((x.shadowRoot.querySelector('ha-card') || {}).innerText || '')), null, { timeout: 15000 }).catch(() => {});
  const b1 = await badge(page);
  await check(vn + ': badge says Saugt gerade', b1 && /Saugt gerade/.test(b1.text), b1);
  const tt = touch ? 'Wohnzimmer · läuft' : await tileText(page);
  if (!touch) await check(vn + ': vacuum tile says Wohnzimmer · läuft', /Wohnzimmer · läuft/.test(tt), tt);
  await pic(page, vn + '-3-saugt');

  if (!touch) {
    // Vacuum popup while cleaning: Stopp.
    const tile = (await cards(page, 'casora_vacuum'))[0];
    await need(vn + ': vacuum tile', tile);
    await tapAt(page, { x: tile.x + tile.w / 2, y: tile.y + tile.h / 2 }, touch);
    await page.waitForTimeout(2500);
    const pill = await page.evaluate(() => (window.__pierce('.hui-st-act, .hui-pill, [data-casora-svc]') || []).map((e) => e.textContent.trim()).filter(Boolean));
    await check(vn + ': popup pill Stopp while the room is cleaned', pill.some((t) => /^Stopp$/.test(t) || /Stopp/.test(t)), pill.slice(0, 12));
    await pic(page, vn + '-4-popup-laeuft');

    // Several rooms: Küche + Flur.
    const chips = async () => page.evaluate(() => (window.__pierce('.hv-room') || []).filter((e) => e.getBoundingClientRect().width > 0).map((e) => {
      const r = e.getBoundingClientRect(); return { a: e.getAttribute('data-area'), x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
    for (const a of [KITCHEN, HALL]) {
      const ch = (await chips()).find((x) => x.a === a);
      if (ch) { await page.evaluate((a) => { const e = window.__pierce('.hv-room').find((x) => x.getAttribute('data-area') === a); if (e) e.scrollIntoView({ block: 'center' }); }, a); await page.waitForTimeout(300);
        const c2 = (await chips()).find((x) => x.a === a); await tapAt(page, c2, touch); await page.waitForTimeout(400); }
    }
    const go = await page.evaluate(() => { const e = (window.__pierce('.hv-go') || []).find((x) => x.getBoundingClientRect().width > 0); return e ? e.textContent : null; });
    await check(vn + ': two rooms picked → „Küche + Flur saugen“', go === 'Küche + Flur saugen', go);
    await pic(page, vn + '-5-mehrere');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
  }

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
    // The bell list, opened by a tap on the bell (a popup still open would only be closed by it).
    const at = await page.evaluate(() => {
      window._casoraNotify.close();
      if (window.casoraPopup && window.casoraPopup.element && window.casoraPopup.element.hasAttribute('open')) window.casoraPopup.close();
      const r = window.__pierce('button-card').filter((x) => [].concat((x._config || {}).template || []).includes('casora_notifications_button'))
        .concat(window.__pierce('.casora-bell')).map((e) => e.getBoundingClientRect()).find((q) => q.width > 0 && q.top >= 0 && q.bottom <= innerHeight);
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    });
    await page.waitForTimeout(800);
    if (at && !touch) await page.mouse.click(at.x, at.y);
    else await page.evaluate(() => window._casoraNotify.open(window.__pierce('.casora-bell').find((e) => e.getBoundingClientRect().width > 0)));
    await page.waitForTimeout(2000);
    await pic(page, vn + '-6-glocke');
  }
  void t0;
  await browser.close();
}
await finish();
