// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/01-basis.js#_casoraPillPlace,_casoraPillRight
// Issue #268: on a desktop/tablet with a mouse (Casora theme) the room bar ran under the round Now Playing button
// (wave) while music played: at 844 px the bar ended 9 px inside the wave. The narrow bar kept a fixed 232 px on the
// right, the wave widens the right-hand cluster. Expected: the bar ends with a gap before the wave, with or without it.
// Players and the Now Playing row of the room cards are faked in this browser only.
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish, usePage } from './lib.mjs';

const dash = await casoraDashboard((d) => /"casora_room"/.test(JSON.stringify(d.config)));
await need('a Casora dashboard with a room card', dash);

for (const [W, H] of [[844, 1100], [1024, 768], [1440, 900]]) {
  const IDS = ['media_player.qa_welle_1', 'media_player.qa_welle_2', 'media_player.qa_welle_3'];
  const { page, context } = await open({ width: W, height: H, dark: false, theme: 'Casora', scale: 1 });
  usePage(page);
  // Wiedergabe in den Raumkarten einschalten, mit drei eigenen Playern (nur in diesem Browser).
  await context.addInitScript((ids) => {
    const fix = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(fix); return; }
      if (o.variables && [].concat(o.template || []).includes('casora_room')) {
        o.variables.show_now_playing = true;
        ids.forEach((id, i) => { o.variables['media_player_' + (i + 1)] = id; });
      }
      for (const k in o) fix(o[k]);
    };
    const add = WebSocket.prototype.addEventListener;
    WebSocket.prototype.addEventListener = function (t, fn, opt) {
      if (t !== 'message') return add.call(this, t, fn, opt);
      return add.call(this, t, function (ev) {
        if (typeof ev.data === 'string' && ev.data.includes('"casora_room"') && ev.data.includes('"views"')) {
          try { const d = JSON.parse(ev.data); fix(d); ev = new MessageEvent('message', { data: JSON.stringify(d) }); } catch (e) { /* unverändert */ }
        }
        return fn.call(this, ev);
      }, opt);
    };
  }, IDS);
  await dashboard(page, dash.url);

  const now = new Date().toISOString();
  const player = (title, i) => ({ state: 'playing', attributes: { friendly_name: 'QA Lautsprecher ' + i, media_title: title,
    media_artist: 'QA', media_duration: 300, media_position: 60, media_position_updated_at: now, media_content_type: 'music',
    supported_features: 4127295, volume_level: 0.3 } });
  await fakeStates(page, { [IDS[0]]: player('Erster Titel', 1), [IDS[1]]: player('Zweiter Titel', 2), [IDS[2]]: player('Dritter Titel', 3) }, { sticky: true });
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    const wave = window.__pierce('.np-head-wave').find(vis);
    const host = window.__pierce('casora-nav-bar').find((b) => b.isConnected);
    const bar = host && host.shadowRoot && host.shadowRoot.querySelector('.bar');
    const w = wave && wave.getBoundingClientRect(), b = bar && bar.getBoundingClientRect();
    return { wave: w ? { l: Math.round(w.left), r: Math.round(w.right), t: Math.round(w.top), b: Math.round(w.bottom) } : null,
      bar: b ? { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) } : null };
  });
  await need(W + ' px: the wave shows while music plays', m.wave && m.bar, m);
  const sameRow = m.wave.b > m.bar.t && m.wave.t < m.bar.b;
  await check(W + ' px: the room bar ends before the wave, with a gap', !sameRow || m.bar.r + 8 <= m.wave.l, m);
  await context.close();
}
await finish();
