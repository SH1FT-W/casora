// @zustand: arbeit
// @parallel: allein   (sets player states via REST in the test HA - other tests would see them)
// @deckt: dashboards/casora/button_card_templates.json#casora_room custom_components/casora/scripts/local/10-weich-welle.js#playSig,forgetEnded,autoOpen
// Issue #373: a scene started on Home also starts a player (Music Assistant); the player only appeared after switching
// to a room and back. Two causes:
//  1. Media row (Now Playing off): opened on entering a view, on Home itself only by helfer.py and only when nothing
//     else played in the house and the house-wide helper stood on "none"; never with the scenes row open.
//  2. Now Playing on: a list closed by hand stayed closed for the same title, even when the playback had ended and
//     started anew; the memory went by slot (mp2 on Home, mp1 in the room), so the room opened it.
// Expected: the player shows on Home by itself. Closing by hand still holds while the playback runs.
import { open, casoraDashboards, dashboard, check, need, finish, atFinish, usePage, BASE } from './lib.mjs';
import { tokens } from '../ws.mjs';

const dash = (await casoraDashboards()).find((d) => d.url === 'qa-arbeit');
await need('dashboard qa-arbeit', dash);
const P = 'media_player.qa_scene_ma', O = 'media_player.qa_other', ROW = 'input_select.casora_expanded_row';
const { access_token: TK } = await tokens();
const headers = { Authorization: 'Bearer ' + TK, 'Content-Type': 'application/json' };
const api = (path, method, body) => fetch(BASE + '/api/' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
const set = (id, state, attributes = {}) => api('states/' + id, 'POST', { state, attributes });
const helper = (option) => api('services/input_select/select_option', 'POST', { entity_id: ROW, option });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const A = { friendly_name: 'MA Lautsprecher', supported_features: 4127295 };
const M = { ...A, media_title: 'Scene Song', media_artist: 'QA Band', media_content_type: 'music', media_duration: 200, media_position: 0 };
// Like Music Assistant: several steps, the title after the state.
const start = async () => {
  await set(P, 'idle', A); await wait(200);
  await set(P, 'buffering', A); await wait(400);
  await set(P, 'playing', M);
};

// Quiet house to begin with; everything is put back at the end.
const were = (await (await api('states', 'GET')).json())
  .filter((s) => s.entity_id.startsWith('media_player.') && ['playing', 'buffering', 'paused', 'on'].includes(s.state));
atFinish(async () => {
  for (const s of were) await set(s.entity_id, s.state, s.attributes);
  for (const id of [P, O]) await api('states/' + id, 'DELETE');
  await helper('none');
});
for (const s of were) await set(s.entity_id, 'idle', s.attributes);

// The test player is slot 2 on Home and slot 1 in the room (only in this browser).
const inject = ({ P, np }) => {
  const fix = (o, view) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach((x) => fix(x, view)); return; }
    if (o.variables && [].concat(o.template || []).includes('casora_room')) {
      for (let i = 1; i <= 10; i++) delete o.variables['media_player_' + i];
      o.variables.show_now_playing = np;
      if (view === 'home') { o.variables.media_player_1 = 'media_player.qa_none'; o.variables.media_player_2 = P; }
      if (view === 'buero') o.variables.media_player_1 = P;
    }
    for (const k in o) fix(o[k], view);
  };
  const add = WebSocket.prototype.addEventListener;
  WebSocket.prototype.addEventListener = function (t, fn, opt) {
    if (t !== 'message') return add.call(this, t, fn, opt);
    return add.call(this, t, function (ev) {
      if (typeof ev.data === 'string' && ev.data.includes('"views"') && ev.data.includes('"casora_room"')) {
        try {
          const d = JSON.parse(ev.data);
          for (const m of [].concat(d)) if (m.result && m.result.views) m.result.views.forEach((v) => fix(v, v.path));
          ev = new MessageEvent('message', { data: JSON.stringify(d) });
        } catch (e) { /* unchanged */ }
      }
      return fn.call(this, ev);
    }, opt);
  };
};
const shown = (pg) => pg.evaluate(() => window.__pierce('.t').some((e) => {
  if (!/Scene Song/.test(e.textContent)) return false;
  const r = e.getBoundingClientRect();
  if (r.width < 5 || r.height < 5 || r.bottom < 0 || r.top > innerHeight || getComputedStyle(e).visibility === 'hidden') return false;
  for (let n = e; n; n = n.parentElement || (n.getRootNode() && n.getRootNode().host)) {
    const c = getComputedStyle(n);
    if (c.display === 'none' || c.opacity === '0') return false;
  }
  return true;
}));
const until = async (pg, want, ms = 7000) => { const t = Date.now(); let v; do { v = await shown(pg); if (v === want) break; await wait(250); } while (Date.now() - t < ms); return v; };
const home = async (np) => {
  await set(P, 'off', A);
  await wait(500);
  await helper('none');
  const o = await open({ width: 1440, height: 900, dark: true, theme: 'Casora', scale: 1, welleAuto: true });
  usePage(o.page);
  await o.context.addInitScript(inject, { P, np });
  await dashboard(o.page, dash.url + '/home');
  return o;
};
const center = (pg, tpl) => pg.evaluate((tpl) => {
  const b = window.__pierce('button-card').find((x) => x._config && [].concat(x._config.template || []).includes(tpl) && x.getBoundingClientRect().width > 0);
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}, tpl);

// ── 1. Media row ──
for (const [label, other, raw] of [
  ['nothing else plays', 'off', 'none'],
  ['another player already runs in the house', 'playing', 'none'],
  ['the helper stands on „media“ from another device', 'off', 'media'],
]) {
  await set(O, other, { friendly_name: 'Other', media_title: 'x' });
  const o = await home(false);
  if (raw !== 'none') await helper(raw);
  await wait(800);
  await need('no player at first (' + label + ')', !(await shown(o.page)));
  await start();
  await check('media row on Home: player shows by itself, ' + label, await until(o.page, true));
  await o.context.close();
}
{ // The scene is picked in the scenes row of the badge bar; that call starts the player.
  await set(O, 'off', { friendly_name: 'Other' });
  const o = await home(false), pg = o.page;

  await pg.evaluate(() => {
    const c = document.querySelector('home-assistant').hass.connection, send = c.sendMessagePromise;
    c.sendMessagePromise = function (m) {
      if (m && m.type === 'call_service' && m.domain === 'scene') { window.__scene = m; return Promise.resolve({}); }
      return send.apply(this, arguments);
    };
  });
  const badge = await center(pg, 'casora_badge_scene_group');
  await need('scenes badge on Home', badge);
  await pg.mouse.click(badge.x, badge.y); await wait(2000);
  const pill = await center(pg, 'casora_badge_scene');
  await need('scene in the scenes row', pill);
  await pg.mouse.click(pill.x, pill.y); await wait(1000);
  const fired = await pg.evaluate(() => (window.__scene ? window.__scene.service : null));
  await check('tap on the scene starts it', fired === 'turn_on', fired);
  await start();
  await check('scene picked in the scenes row: player shows on Home', await until(pg, true));
  await o.context.close();
}
{ // Another row the user opened stays.
  const o = await home(false), pg = o.page;
  await pg.evaluate((e) => document.querySelector('home-assistant').hass.callService('input_select', 'select_option', { entity_id: e, option: 'lights' }), ROW);
  await wait(1000);
  await start(); await wait(3000);
  const row = await pg.evaluate(() => window._casoraRow.get());
  await check('an open lights row is not replaced', row === 'lights', row);
  await o.context.close();
}

// ── 2. Now Playing (wave list) ──
{
  const o = await home(true), pg = o.page;
  await start();
  await check('Now Playing on Home: list opens', await until(pg, true));
  await pg.keyboard.press('Escape');
  await check('closed by hand', (await until(pg, false)) === false);
  await wait(7000);
  await check('stays closed while the playback runs', !(await shown(pg)));
  await set(P, 'off', A); await wait(8000);
  await start();
  await check('ended and started again with the same title: list opens', await until(pg, true));
  await pg.keyboard.press('Escape');
  await until(pg, false);
  const go = (p) => pg.evaluate((p) => { history.pushState(null, '', p); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, p);
  await go('/' + dash.url + '/buero'); await wait(5000);
  await check('stays closed in the room of the same player', !(await shown(pg)));
  await o.context.close();
}
await finish();
