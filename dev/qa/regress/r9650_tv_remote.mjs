// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/53-tv-remote.js custom_components/casora/scripts/local/00-finder.js#casoraTvRemoteFind dev/casora_mock/tv_remote.py
// New (card request #269): the community card "TV remote" – a TV of HA's Android TV Remote integration, with the
// HACS card Firemote in its popup when it is installed. The test house has a made-up box "Teststreamer": its remote
// under platform androidtv_remote and the ADB media player under androidtv on the same device (dev/casora_mock/tv_remote.py).
// Expected:
//   - Studio: "TV remote" is offered (androidtv_remote in the registry) and suggests the test remote
//   - tile (copies qa-tvr / qa-tvr-mobile on the home page): "An · Netflix"
//   - without Firemote (fallback): v3 popup with the own pad (d-pad, OK, back, home …), the section "Apps" with the four
//     apps (Netflix highlighted) and the row "Volle Fernbedienung mit Firemote"; desktop two columns, phone one column
//   - desktop: OK sends remote.send_command DPAD_CENTER, Startseite HOME (the tile follows: "An · Startseite"), the app
//     row "YouTube" starts it (remote.turn_on activity), the head switch turns the TV off (tile "Aus")
//   - with Firemote (a stand-in custom element firemote-card defined only in this test's page): the popup hosts it in the
//     stage with entity = the ADB player, android_tv_remote_entity = the remote and a scale; no pad, no app list
//   Everything changed is put back at the end (casora_mock.tv_remote_reset).
// Pictures: CASORA_TVR_BILDER=<folder> stores tile and popups per view (preview images of the card).
import fs from 'node:fs';
import { open, studio, casoraDashboards, dashboard, check, need, finish, atFinish, stable, usePage } from './lib.mjs';
import { ws } from '../ws.mjs';

const BILDER = process.env.CASORA_TVR_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });
const REM = 'remote.teststreamer', ADB = 'media_player.teststreamer_adb';

const c = await ws();
const stateOf = async () => (await c.cmd({ type: 'get_states' })).find((s) => s.entity_id === REM) || null;
const reset = async (cc) => cc.cmd({ type: 'call_service', domain: 'casora_mock', service: 'tv_remote_reset', service_data: {} });
await need('test TV box with Android TV Remote in the house', await stateOf(), REM);
await reset(c);
atFinish(async () => { const c2 = await ws(); await reset(c2); c2.close(); });
const waitState = async (ok, n = 24) => {
  let s = null;
  for (let i = 0; i < n; i++) { s = await stateOf(); if (s && ok(s)) return s; await new Promise((r) => setTimeout(r, 300)); }
  return s;
};

// ── Studio: the card is offered and suggests the remote ──
const all = await casoraDashboards();
const anchored = (d) => /"template":(?:\[[^\]]*)?"casora_(?:recipe|battery)"/.test(JSON.stringify((d.config.views || [])[0] || {}));
const desk = all.find((d) => !d.mobile && (d.config.views || []).length > 1 && anchored(d));
const phone = all.find((d) => d.mobile && anchored(d));
await need('Casora dashboards', desk && phone, all.map((d) => d.url));
{
  const o = await open({ width: 1600, height: 1000, dark: true });
  usePage(o.page);
  await studio(o.page, desk.url);
  const cand = await o.page.evaluate(() => {
    window.casoraCommunityOn = new Set([...(window.casoraCommunityOn || []), 'casora_tv_remote']);
    const p = window.__panel(), I = window.__casoraPanelInternals;
    const type = I.TILE_TYPES.find((t) => t.id === 'casora_tv_remote');
    if (!type) return null;
    return { offered: !type.onlyIf || type.onlyIf(p._hass),
      list: p._tileCandidates(type, p._state.compact.rooms[0]).map((x) => x.id) };
  });
  await check('Studio: TV remote is offered (platform androidtv_remote in the registry)', cand && cand.offered, cand);
  await check('Studio: the test remote is suggested', cand && cand.list.includes(REM), cand);
  await o.browser.close().catch(() => {});
}

// ── Dashboards: copies with the tile on the home page ──
const TILES = [{ type: 'custom:button-card', template: 'casora_tv_remote', entity: REM, name: 'Wohnzimmer-TV', variables: {} }];
const withTiles = (cfg) => {
  const o = JSON.parse(JSON.stringify(cfg));
  let done = false;
  (function walk(x) {
    if (done || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) {
      const i = x.findIndex((y) => y && typeof y === 'object' && [].concat(y.template || []).some((n) => n === 'casora_recipe' || n === 'casora_battery'));
      if (i >= 0) { x.splice(i + 1, 0, ...JSON.parse(JSON.stringify(TILES))); done = true; return; }
      x.forEach(walk);
      return;
    }
    Object.keys(x).forEach((k) => walk(x[k]));
  })(o.views[0]);
  return done ? o : null;
};
const made = [];
const save = async (url, cfg, title) => {
  const list = await c.cmd({ type: 'lovelace/dashboards/list' });
  if (!list.some((d) => d.url_path === url)) {
    await c.cmd({ type: 'lovelace/dashboards/create', url_path: url, title, mode: 'storage', show_in_sidebar: false, require_admin: false });
  }
  await c.cmd({ type: 'lovelace/config/save', url_path: url, config: cfg });
  made.push(url);
};
const D = withTiles(desk.config), M = withTiles(phone.config);
await need('tiles inserted', D && M);
await save('qa-tvr', D, 'QA TV-Fernbedienung');
await save('qa-tvr-mobile', M, 'QA TV-Fernbedienung Handy');
atFinish(async () => {
  const c2 = await ws();
  const list = await c2.cmd({ type: 'lovelace/dashboards/list' });
  for (const u of made) { const d = list.find((x) => x.url_path === u); if (d) await c2.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); }
  c2.close();
});

const TILE = (ent) => window.__pierce('button-card').filter((b) => [].concat((b._config || {}).template || []).join(' ') === 'casora_tv_remote'
  && (b._config || {}).entity === ent && b.getBoundingClientRect().width > 20).map((b) => {
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.6, w: r.width, h: r.height, left: r.x, top: r.y,
    state: (() => { const st = b.shadowRoot && b.shadowRoot.querySelector('#state'); const f = st && st.querySelector('.sf-f'); return ((f || st) || {}).textContent || ''; })() };
})[0] || null;
const POPUP = () => {
  const vis = (n) => n.getBoundingClientRect().height > 0;
  const box = (n) => { const r = n.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
  const fm = window.__pierce('firemote-card').find(vis);
  return {
    line: ((window.__pierce('.hui-line').filter(vis)[0] || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    labels: window.__pierce('.hui-slbl').filter(vis).map((n) => Object.assign({ t: n.textContent.replace(/\s+/g, ' ').trim() }, box(n))),
    rows: window.__pierce('.hui-srow').filter(vis).map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
    active: window.__pierce('.hui-srow').filter((r) => vis(r) && /active|on\b/.test(r.className)).map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
    keys: window.__pierce('[data-tvr-key]').filter(vis).map((n) => n.getAttribute('data-tvr-key')),
    stage: (() => { const n = window.__pierce('.hui-stage').find(vis); return n ? box(n) : null; })(),
    firemote: fm ? Object.assign(box(fm), { cfg: fm._cfg || null }) : null,
  };
};
const lab = (p, t) => p.labels.find((l) => l.t === t || l.t.indexOf(t) === 0);
// A stand-in for the HACS card Firemote: only this test's page defines it (the real card is not part of the repo).
const FAKE_FIREMOTE = () => {
  class FakeFiremote extends HTMLElement {
    setConfig(cfg) { if (!cfg || !cfg.entity) throw new Error('entity required'); this._cfg = JSON.parse(JSON.stringify(cfg)); window.__fmCfg = this._cfg; this._draw(); }
    set hass(h) { this._hass = h; }
    connectedCallback() { this._draw(); }
    _draw() {
      if (!this._cfg || this._drawn) return;
      this._drawn = true;
      const s = (this._cfg.scale || 100) / 100;
      const r = this.attachShadow({ mode: 'open' });
      const btn = (x, y, d) => `<span style="position:absolute;left:${x * s}px;top:${y * s}px;width:${d * s}px;height:${d * s}px;border-radius:50%;background:#3a3a3e"></span>`;
      r.innerHTML = `<div style="position:relative;width:${210 * s}px;height:${600 * s}px;border-radius:${100 * s}px;background:linear-gradient(#202124,#141416);box-shadow:0 0 0 1px #444 inset">`
        + `<span style="position:absolute;left:${35 * s}px;top:${70 * s}px;width:${140 * s}px;height:${140 * s}px;border-radius:50%;background:#2c2c30"></span>`
        + btn(75, 110, 60) + btn(40, 250, 46) + btn(124, 250, 46) + btn(40, 320, 46) + btn(124, 320, 46) + btn(82, 400, 46)
        + `<span style="position:absolute;left:0;right:0;top:${520 * s}px;text-align:center;color:#888;font:${13 * s}px sans-serif">Firemote</span></div>`;
    }
  }
  if (!customElements.get('firemote-card')) customElements.define('firemote-card', FakeFiremote);
};

const VIEWS = [
  ['Desktop dunkel', { width: 1440, height: 1000, scale: 1, dark: true }, 'qa-tvr', false, true, false],
  ['Handy dunkel', { width: 390, height: 844, mobile: true, safari: true, scale: 2, dark: true }, 'qa-tvr-mobile', true, false, false],
  ['Desktop Firemote', { width: 1440, height: 1000, scale: 1, dark: true }, 'qa-tvr', false, false, true],
];
if (BILDER) {
  VIEWS.push(['Tablet hell', { width: 1024, height: 768, scale: 2, dark: false }, 'qa-tvr', false, false, false]);
  VIEWS.push(['Tablet dunkel', { width: 1024, height: 768, scale: 2, dark: true }, 'qa-tvr', false, false, false]);
  VIEWS.push(['Tablet Firemote hell', { width: 1024, height: 768, scale: 2, dark: false }, 'qa-tvr', false, false, true]);
}
for (const [tag, o, url, mobile, act, withFm] of VIEWS) {
  await reset(c);
  const opened = await open({ ...o, theme: 'Casora' });
  const page = opened.page;
  usePage(page);
  await dashboard(page, url, 3);
  // Defined after the dashboard is up (the page is already loaded, an init script would only come with a reload).
  if (withFm) await page.evaluate(FAKE_FIREMOTE);
  const file = (n) => BILDER + '/' + tag.toLowerCase().replace(/\s+/g, '-') + '-' + n + '.png';
  const offen = () => page.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface)).catch(() => false);
  const tapAt = async (pt) => { if (mobile) await page.touchscreen.tap(pt.x, pt.y); else await page.mouse.click(pt.x, pt.y); };
  const tapSel = async (sel, text) => {
    const pt = await page.evaluate(([s, t]) => {
      const n = window.__pierce(s).find((x) => x.getBoundingClientRect().height > 0 && (!t || new RegExp(t).test(((x.getAttribute('aria-label') || '') + ' ' + x.textContent.replace(/\s+/g, ' ')).trim())));
      if (!n) return null; n.scrollIntoView({ block: 'center' }); const b = n.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }, [sel, text || null]);
    if (!pt) return false;
    await page.waitForTimeout(400);
    await tapAt(pt);
    return true;
  };

  const tile = await stable(page, TILE, REM, { until: (v) => v && v.state });
  await check(tag + ': tile shows on and the app', tile && tile.state.trim() === 'An · Netflix', tile && tile.state);
  if (BILDER && tile) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: file('kachel'), clip: { x: Math.max(0, tile.left - 40), y: Math.max(0, tile.top - 30), width: tile.w + 80, height: tile.h + 60 } });
    if (/^Tablet/.test(tag)) await page.screenshot({ path: file('dashboard') });
  }
  for (let t = 0; t < 4 && !(await offen()); t++) {
    await tapAt(tile);
    for (let w = 0; w < 24 && !(await offen()); w++) await page.waitForTimeout(250);
  }
  await need(tag + ': popup opens', await offen());

  if (withFm) {
    const p = await stable(page, POPUP, null, { until: (v) => v && v.firemote, max: 10000 });
    const cfg = await page.evaluate(() => window.__fmCfg || null);
    await check(tag + ': Firemote is hosted in the stage', p && p.firemote && p.stage && p.firemote.y >= p.stage.y - 2, p && { fm: p.firemote, stage: p.stage });
    await check(tag + ': Firemote gets the ADB player, the remote as helper and a scale', cfg && cfg.type === 'custom:firemote-card' && cfg.entity === ADB
      && cfg.android_tv_remote_entity === REM && cfg.device_family && cfg.device_type && cfg.scale >= 45 && cfg.scale <= 100, cfg);
    await check(tag + ': no own pad, no app list next to Firemote', p && p.keys.length === 0 && !lab(p, 'Apps'), p && { keys: p.keys, labels: p.labels });
    await check(tag + ': head says on and the app', p && /^An\b.*Netflix/.test(p.line), p && p.line);
    if (BILDER) { await page.waitForTimeout(800); await page.screenshot({ path: file('popup') }); }
    await opened.browser.close().catch(() => {});
    continue;
  }

  const p = await stable(page, POPUP, null, { until: (v) => v && v.keys.length >= 5 && v.rows.some((r) => /Firemote/.test(r)), max: 12000 });
  await check(tag + ': own pad with arrows, OK, back, home', p && ['up', 'down', 'left', 'right', 'ok', 'back', 'home'].every((k) => p.keys.includes(k)), p && p.keys);
  await check(tag + ': "Apps" with the four apps', p && lab(p, 'Apps') && ['YouTube', 'Netflix', 'Prime Video', 'Spotify'].every((a) => p.rows.some((r) => r.indexOf(a) === 0)), p && p.rows);
  await check(tag + ': row "Volle Fernbedienung mit Firemote"', p && p.rows.some((r) => /^Volle Fernbedienung mit Firemote/.test(r)), p && p.rows);
  await check(tag + ': head says on and the app', p && /^An\b.*Netflix/.test(p.line), p && p.line);
  if (mobile) await check(tag + ': one column (apps below the pad)', p && p.stage && lab(p, 'Apps') && lab(p, 'Apps').y > p.stage.y + 200, p && { stage: p.stage, labels: p.labels });
  else await check(tag + ': two columns (apps right of the pad)', p && p.stage && lab(p, 'Apps') && lab(p, 'Apps').x > p.stage.x + 200, p && { stage: p.stage, labels: p.labels });
  if (BILDER) { await page.waitForTimeout(700); await page.screenshot({ path: file('popup') }); }

  if (act) {
    await tapSel('[data-tvr-key="ok"]');
    let s = await waitState((x) => x.attributes.casora_mock_last_command === 'DPAD_CENTER');
    await check(tag + ': OK → remote.send_command DPAD_CENTER', s && s.attributes.casora_mock_last_command === 'DPAD_CENTER', s && s.attributes);
    await tapSel('[data-tvr-key="home"]');
    s = await waitState((x) => x.attributes.casora_mock_last_command === 'HOME');
    await check(tag + ': Startseite → remote.send_command HOME', s && s.attributes.casora_mock_last_command === 'HOME', s && s.attributes);
    const t2 = await stable(page, TILE, REM, { until: (v) => v && /Startseite/.test(v.state), max: 6000 });
    await check(tag + ': tile follows: "An · Startseite"', t2 && t2.state.trim() === 'An · Startseite', t2 && t2.state);
    await page.waitForTimeout(500);
    await tapSel('.hui-srow', '^YouTube');
    s = await waitState((x) => x.attributes.current_activity === 'YouTube');
    await check(tag + ': app row "YouTube" → remote.turn_on activity YouTube', s && s.attributes.current_activity === 'YouTube', s && s.attributes);
    const p2 = await stable(page, POPUP, null, { until: (v) => v && /YouTube/.test(v.line), max: 6000 });
    await check(tag + ': head follows the app', p2 && /YouTube/.test(p2.line), p2 && p2.line);
    // The head's switch turns the TV off.
    await page.waitForTimeout(500);
    const sw = await tapSel('.header-switch:not([hidden])');
    s = sw ? await waitState((x) => x.state === 'off') : null;
    await check(tag + ': head switch → remote.turn_off', s && s.state === 'off', { sw, state: s && s.state });
  }
  await opened.browser.close().catch(() => {});
}
c.close();
await finish();
