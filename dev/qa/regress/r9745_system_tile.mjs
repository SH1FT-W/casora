// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/57-system.js#S.popup,S.sec,S.scan,S.tileState,S.offline,S.batteries custom_components/casora/scripts/local/08-weich-kompakt.js#U.stageActs,U.backupFact,B.row custom_components/casora/scripts/local/03-popups.js#X.backupRow,X.repairRows dashboards/casora/button_card_templates.json#casora_system,casora_popup_system,casora_badge_system custom_components/casora/panel/casora-panel-types.js#CASORA_TILE_TYPES dev/casora_mock/repairs.py
// System tile and popup (maintainer 16.12.2026): the house's own health in one place. Expected, desktop and phone:
//   - the tile names the two most important („1 Problem · 2 Updates“), the badge counts problems and updates
//   - a tap opens „System“: the head line says the same, the ring „N Hinweise“; the sections in their order, each
//     only with content: Probleme (HA's repairs), the Updates list, Batterien under 20 %, Offline (over an hour),
//     System (Home Assistant's versions)
//   - with nothing to report the tile says „Alles in Ordnung“
//   - Studio: „System“ is in the Add tile list; selected, it offers the five sections and the battery limit
// A critical repair is filed through the test mock (casora_mock.repair_create) and removed at the end; updates, a weak
// battery and an offline device are faked in the browser only. Pictures: R9745_SHOTS=<folder>.
import { open, casoraDashboards, dashboard, studio, check, need, finish, usePage, atFinish, stable, fakeStates, call } from './lib.mjs';
import { ws, tokens } from '../ws.mjs';

const SHOTS = process.env.R9745_SHOTS;
const { access_token: tok } = await tokens();
const CRIT = { domain: 'rpi_power', issue_id: 'qa_r9745_under_voltage' };
const BAT = 'sensor.qa_r9745_rauchmelder_flur_batterie';
const BAT_NAME = 'QA Rauchmelder Flur';
const UPD = ['Alpha Testupdate', 'Gamma Zusatzmodul'];

// ── Check dashboards: a copy with the tile in the longest row of Casora tiles, first ──
const tplOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? [].concat(x.template || []) : []);
const isTile = (x) => x && x.type === 'custom:button-card' && tplOf(x).some((t) => /^casora_/.test(t) && t !== 'casora_room' && !/^casora_popup/.test(t));
const withTile = (cfg) => {
  const c = JSON.parse(JSON.stringify(cfg));
  let best = null;
  c.views.forEach((v, vi) => {
    (function walk(x) {
      if (!x || typeof x !== 'object') return;
      const n = Array.isArray(x) ? x.filter(isTile).length : 0;
      if (n && (!best || n > best.n)) best = { n, list: x, view: v.path || vi };
      Object.keys(x).forEach((k) => walk(x[k]));
    })(v);
  });
  if (best) best.list.splice(best.list.findIndex(isTile), 0, { type: 'custom:button-card', template: 'casora_system' });
  return { config: c, view: best ? best.view : null };
};
const all = await casoraDashboards();
const D = all.filter((d) => !d.mobile).map((d) => withTile(d.config)).find((d) => d.view !== null);
const M = all.filter((d) => d.mobile).map((d) => withTile(d.config)).find((d) => d.view !== null);
await need('dashboards with a Casora tile', D && M, all.map((d) => d.url));
const c = await ws();
const made = ['qa-system', 'qa-system-mobile'];
const drop = async (k) => {
  const list = await k.cmd({ type: 'lovelace/dashboards/list' });
  for (const u of made) { const d = list.find((x) => x.url_path === u); if (d) await k.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); }
};
await drop(c);
for (const [i, cfg] of [D.config, M.config].entries()) {
  await c.cmd({ type: 'lovelace/dashboards/create', url_path: made[i], title: 'QA System', mode: 'storage', show_in_sidebar: false, require_admin: false });
  await c.cmd({ type: 'lovelace/config/save', url_path: made[i], config: cfg });
}
const unfile = () => call(tok, 'casora_mock', 'repair_delete', CRIT);
atFinish(async () => {
  await unfile();
  const c2 = await ws();
  await drop(c2);
  c2.close();
  c.close();
});
const file = async () => { await unfile();
  return call(tok, 'casora_mock', 'repair_create', { ...CRIT, severity: 'critical', is_fixable: false, translation_key: 'under_voltage_detected' }); };

const TILE = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_system') && x.getBoundingClientRect().width > 20);
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const q = (s) => { const e = b.shadowRoot.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const r = b.getBoundingClientRect(), st = b.shadowRoot.querySelector('#state');
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, box: [r.x, r.y, r.width, r.height], name: q('#name'), face: q('#state'),
    inside: !!st && st.getBoundingClientRect().right <= r.right + 1 };
};
const POPUP = () => {
  const P = window.casoraPopup, s = P && P.surface;
  if (!s) return null;
  const root = P.element.shadowRoot, t = (e) => (e ? e.textContent.replace(/[\s ]+/g, ' ').trim() : '');
  const hs = root.querySelector('.header-status');
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const text = window.__pierce('ha-card', s).filter(vis).map((x) => x.innerText || '').join('\n').replace(/[ \t ]+/g, ' ');
  const stage = window.__pierce('[data-casora-stage]', s)[0];
  return { title: t(root.querySelector('.header-title')), status: hs && !hs.hidden ? t(hs) : '', text,
    stage: stage ? t(stage) : '', go: window.__pierce('[data-casora-go]', s).map((e) => e.getAttribute('data-casora-go')),
    width: Math.round(s.getBoundingClientRect().width) };
};
const until = async (pg, fn, ok, max = 20000) => {
  let v;
  for (const t0 = Date.now(); Date.now() - t0 < max; await pg.waitForTimeout(250)) {
    v = await pg.evaluate(fn).catch(() => null);
    if (v && ok(v)) return v;
  }
  return v;
};

for (const [tag, o, url, view, mobile] of [
  ['Desktop', { width: 1440, height: 1000, scale: 2, dark: false }, 'qa-system', D.view, false],
  ['Phone dark', { width: 393, height: 852, mobile: true, safari: true, scale: 3, dark: true }, 'qa-system-mobile', M.view, true],
  ['Phone light', { width: 393, height: 852, mobile: true, safari: true, scale: 3, dark: false }, 'qa-system-mobile', M.view, true],
]) {
  const { page } = await open({ ...o, theme: 'Casora' });
  usePage(page);
  const errs = [];
  const RELOAD = /access control checks|Importing a module script failed|Failed to load Lovelace resource \S+button-card\.js/;
  page.on('pageerror', (e) => { const t = String((e && e.message) || e); if (!RELOAD.test(t)) errs.push(t); });
  page.on('console', (m) => { if (m.type() === 'error' && !RELOAD.test(m.text()) && /_casoraSystem|57-system|TypeError/i.test(m.text())) errs.push(m.text()); });
  const tap = (at) => (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
  const slug = tag.toLowerCase().replace(/\s+/g, '_');
  await need(tag + ': critical test repair filed', await file() === 200);
  await dashboard(page, url + '/' + view, 3);
  await page.waitForFunction(() => window.casoraRepairs && window.casoraRepairs.list().some((i) => i.issue_id === 'qa_r9745_under_voltage'), null, { timeout: 15000 }).catch(() => {});

  // ── Fake: two updates, a weak battery, a device offline for three hours ──
  const pick = await page.evaluate(() => {
    const h = document.querySelector('home-assistant').hass;
    const upd = Object.keys(h.states).filter((id) => id.startsWith('update.')).sort();
    // A device with one or two main entities (no category), all with a state; switches and lights first.
    const by = {};
    Object.keys(h.entities).forEach((id) => { const e = h.entities[id];
      if (e && e.device_id && !e.hidden && !e.entity_category && h.states[id] && !/\.casora_/.test(id)) (by[e.device_id] = by[e.device_id] || []).push(id); });
    const devs = Object.keys(by).filter((d) => h.devices[d] && !h.devices[d].disabled_by && by[d].length <= 2
      && by[d].every((id) => h.states[id].state !== 'unavailable'))
      .sort((a, b) => Number(!by[b].some((id) => /^(switch|light)\./.test(id))) - Number(!by[a].some((id) => /^(switch|light)\./.test(id))) || a.localeCompare(b));
    const d = devs[0];
    // Main entities the house itself has unavailable (the arbeit state's two Reolink cameras): once the test HA has run
    // for over an hour, the tile counts them as offline too and every count here is off by them (gate 26.12.37).
    const stale = [].concat(...Object.values(by)).filter((id) => h.states[id].state === 'unavailable');
    return { upd, stale, dev: d ? { id: d, name: h.devices[d].name_by_user || h.devices[d].name, ids: by[d] } : null };
  });
  await need(tag + ': update entities and a device to take offline', pick.upd.length >= 2 && pick.dev, pick);
  const three = new Date(Date.now() - 3 * 3600000).toISOString();
  const patch = {};
  pick.upd.forEach((id, i) => { patch[id] = i < 2
    ? { state: 'on', attributes: { title: UPD[i], installed_version: '1.0.0', latest_version: '1.1.0', in_progress: false, supported_features: 1, release_summary: '', skipped_version: null } }
    : { state: 'off', attributes: { in_progress: false, release_summary: '' } }; });
  const now = new Date().toISOString();
  pick.stale.forEach((id) => { patch[id] = { state: 'unavailable', attributes: {}, last_changed: now }; });
  patch[BAT] = { state: '9', attributes: { device_class: 'battery', unit_of_measurement: '%', friendly_name: BAT_NAME + ' Batterie' } };
  pick.dev.ids.forEach((id) => { patch[id] = { state: 'unavailable', attributes: {}, last_changed: three }; });
  await fakeStates(page, patch, { sticky: true });
  const N = await page.evaluate(() => window.casoraRepairs.count());
  const want = (N === 1 ? '1 Problem' : N + ' Probleme') + ' · 2 Updates';

  // ── Tile ──
  let m = await until(page, TILE, (t) => t.face.startsWith(want));
  await need(tag + ': the tile is on the page', m);
  await check(tag + ': the tile names problems and updates („' + want + '“), nothing cut off', m.name === 'System' && m.face.startsWith(want) && m.inside, { m, want });
  if (SHOTS) {
    await page.waitForTimeout(1200);
    const [x, y, w, h] = (await page.evaluate(TILE)).box;
    await page.screenshot({ path: `${SHOTS}/tile_hints_${slug}.png`, clip: { x: Math.max(0, x - 24), y: Math.max(0, y - 24), width: w + 48, height: h + 48 } });
  }

  // ── Popup ──
  for (let t = 0; t < 4 && !(await page.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface))); t++) {
    await tap(await page.evaluate(TILE));
    await page.waitForTimeout(1200);
  }
  let p = await until(page, POPUP, (v) => v.text.includes(BAT_NAME) && v.text.includes(pick.dev.name) && /Probleme · \d/i.test(v.text), 25000);
  p = await stable(page, POPUP, null, { quiet: 1000, max: 8000 }) || p;
  await need(tag + ': the tap opens the popup', p);
  await check(tag + ': title „System“, the head line the same two as the tile', p.title === 'System' && p.status === want, { title: p.title, status: p.status });
  const hints = N + 2 + 1 + 1;
  await check(tag + ': the ring counts every hint and has the backup or nothing else under it', new RegExp(hints + ' Hinweise').test(p.stage), p.stage);
  const at = (re) => p.text.search(re);
  const order = [/Probleme · \d/i, /Verfügbare Updates · 2/i, /Batterien unter 20\s*%\s*·\s*\d/i, /Offline · \d/i, /\nSystem\n/i].map(at);
  await check(tag + ': sections in their order: Probleme, Updates, Batterien, Offline, System', order.every((x, i) => x > -1 && (!i || x > order[i - 1])), { order, text: p.text.slice(0, 1500) });
  await check(tag + ': the critical repair under Probleme, leading to HA\'s repairs', /Kritisch/.test(p.text) && p.go.includes('/config/repairs'), p.go);
  await check(tag + ': both updates under Updates', UPD.every((u) => p.text.includes(u)), p.text.slice(0, 1500));
  await check(tag + ': the weak battery with 9 %', new RegExp(BAT_NAME + '[\\s\\S]{0,40}9\\s*%').test(p.text), p.text.slice(0, 1500));
  await check(tag + ': the device offline for 3 hours, leading to its device page', p.text.includes(pick.dev.name) && /Offline · seit 3 Std\./.test(p.text)
    && p.go.includes('/config/devices/device/' + pick.dev.id), { name: pick.dev.name, go: p.go });
  await check(tag + ': Home Assistant\'s version under System', /Home Assistant[\s\S]{0,20}Core \d{4}\.\d+/.test(p.text), p.text.slice(-600));
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/popup_top_${slug}.png` });
    await page.evaluate(() => { const s = window.casoraPopup.surface; const sc = [s, ...window.__pierce('*', s)].filter((e) => e.scrollHeight > e.clientHeight + 4);
      sc.forEach((e) => { e.scrollTop = e.scrollHeight; }); });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/popup_end_${slug}.png` });
  }
  await page.evaluate(() => window.casoraPopup && window.casoraPopup.close());
  await page.waitForTimeout(600);

  // ── Badge: problems and updates ──
  const badge = await page.evaluate(async () => {
    const ha = document.querySelector('home-assistant');
    const el = document.createElement('button-card');
    el.setConfig({ type: 'custom:button-card', template: ['casora_badge_system'], variables: { enabled: true } });
    el.hass = ha.hass;
    el.style.cssText = 'position:fixed;left:16px;top:120px;z-index:9999;';
    el.id = 'qa-r9745-badge';
    document.body.appendChild(el);
    await new Promise((r) => setTimeout(r, 1500));
    const card = el.shadowRoot && el.shadowRoot.querySelector('ha-card');
    const r = el.getBoundingClientRect();
    return { text: card ? card.innerText.replace(/\s+/g, ' ').trim() : '', shown: getComputedStyle(el).display !== 'none', box: [r.x, r.y, r.width, r.height] };
  });
  await check(tag + ': the badge says „System“ and the problems and updates', badge.shown && badge.text.includes('System') && badge.text.includes(want), badge);
  if (SHOTS && badge.box[2] > 0) await page.screenshot({ path: `${SHOTS}/badge_${slug}.png`, clip: { x: 0, y: badge.box[1] - 16, width: Math.min(393, badge.box[2] + 40), height: badge.box[3] + 32 } });
  await page.evaluate(() => { const e = document.getElementById('qa-r9745-badge'); if (e) e.remove(); });

  // ── Nothing to report: „Alles in Ordnung“ ──
  const calm = {};
  pick.upd.forEach((id) => { calm[id] = { state: 'off', attributes: { in_progress: false, release_summary: '' } }; });
  calm[BAT] = null;
  pick.dev.ids.forEach((id) => { calm[id] = { state: 'on', attributes: {}, last_changed: new Date().toISOString() }; });
  await fakeStates(page, calm, { sticky: true });
  await unfile();
  await page.waitForFunction(() => window.casoraRepairs && !window.casoraRepairs.list().some((i) => i.issue_id === 'qa_r9745_under_voltage'), null, { timeout: 15000 }).catch(() => {});
  const own = await page.evaluate(() => window.casoraRepairs.count());
  // The test house may bring repairs of its own (Casora's own notice about kept scripts): then the tile, as a user would,
  // switches the section „Probleme“ off – the tile is redrawn with that setting.
  if (own) await page.evaluate(() => { const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_system'));
    if (b) b.setConfig(Object.assign({}, b._config, { variables: Object.assign({}, b._config.variables, { system_problems: false }) })); });
  const calm1 = await until(page, TILE, (t) => t.face.startsWith('Alles in Ordnung'), 15000) || {};
  await check(tag + ': with nothing to report „Alles in Ordnung“', String(calm1.face).startsWith('Alles in Ordnung'), { calm1, own });
  if (SHOTS) {
    await page.waitForTimeout(1200);
    const [x, y, w, h] = (await page.evaluate(TILE)).box;
    await page.screenshot({ path: `${SHOTS}/tile_ok_${slug}.png`, clip: { x: Math.max(0, x - 24), y: Math.max(0, y - 24), width: w + 48, height: h + 48 } });
  }
  await check(tag + ': no errors in the console', errs.length === 0, errs.slice(0, 3));

  // ── Studio: offered in the Add tile list; its settings switch the sections ──
  if (!mobile) {
    await studio(page, 'qa-system');
    const hit = await page.evaluate(async () => {
      const b = window.__pierce('.addbar.tileadd button.scadd')[0];
      if (!b) return 'no button';
      b.scrollIntoView({ block: 'center' });
      b.click();
      await new Promise((r) => setTimeout(r, 1500));
      const menu = window.__pierce('.combo-menu').find((x) => x.getClientRects().length);
      const out = menu ? [...menu.querySelectorAll('.combo-opt')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((x) => /^\W*System/.test(x) && /Updates/.test(x)) : 'no menu';
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return out;
    });
    await check('Studio: „System“ is in the Add tile list', Array.isArray(hit) && hit.length === 1, hit);
    const pane = await page.evaluate(async () => {
      const p = window.__panel();
      let at = null;
      p._state.compact.rooms.forEach((r, ri) => (r.tiles || []).forEach((t) => { if (!at && [].concat(t.template || []).includes('casora_system')) at = { ri, key: p._tileKey(t) }; }));
      if (!at) return null;
      p._room = at.ri;
      p._sel = null;
      p._select({ group: 'tiles', key: at.key });
      await new Promise((r) => setTimeout(r, 900));
      const root = p.shadowRoot;
      const sum = [...root.querySelectorAll('#pane .advsum')].find((b) => /Bereiche im Popup/.test(b.textContent));
      if (sum && !sum.closest('.adv.open')) sum.click();
      await new Promise((r) => setTimeout(r, 600));
      return { text: (root.querySelector('#pane') || {}).innerText || '' };
    });
    await check('Studio: the tile offers the five sections and the battery limit',
      !!pane && ['Probleme', 'Updates', 'Batterien', 'Batterie-Grenze', 'Offline', 'Systemwerte'].every((w) => pane.text.includes(w)), pane && pane.text.slice(0, 900));
    if (SHOTS) {
      const box = await page.evaluate(() => { const e = window.__panel().shadowRoot.querySelector('#pane'); if (!e) return null;
        const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, 1000 - r.y) }; });
      if (box) await page.screenshot({ path: `${SHOTS}/studio_settings.png`, clip: box });
    }
  }
  await page.context().close();
}
await finish();
