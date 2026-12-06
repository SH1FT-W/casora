// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#_casoraSaver,show,mediaTap,mediaCtl,S.playing,S.mediaCall,S.hold
// Music screensaver with buttons, on a wall tablet with touch (1180 × 820): the screensaver shows play/pause, next,
// previous and volume for the playing player (here a made-up one with every feature). A finger on a button calls the
// player's service and keeps the screensaver (like a camera); nothing reaches the dashboard underneath; a player paused
// from there stays on show with a play button (held); a tap anywhere else still wakes the dashboard.
// Pictures: R950_BILD=<folder> (light and dark).
import fs from 'node:fs';
import { ws } from '../ws.mjs';
import { open, ready, check, need, finish, atFinish, fakeStates } from './lib.mjs';

const DASH = process.env.CASORA_QA_DASH || 'qa-arbeit';
const BILD = process.env.R950_BILD || '';
const c = await ws();
const before = await c.cmd({ type: 'lovelace/config', url_path: DASH });
atFinish(async () => { await c.cmd({ type: 'lovelace/config/save', url_path: DASH, config: before }); c.close(); });
const cfg = JSON.parse(JSON.stringify(before));
for (const v of cfg.views || []) {
  const h = (v.cards || [])[0];
  if (h && h.variables) h.variables.casora_screensaver_kind = 'musik';
}
await c.cmd({ type: 'lovelace/config/save', url_path: DASH, config: cfg });

const ID = 'media_player.qa_r950';
// PAUSE 1 | VOLUME_SET 4 | PREVIOUS 16 | NEXT 32 | VOLUME_STEP 1024 | PLAY 16384
const FEAT = 1 | 4 | 16 | 32 | 1024 | 16384;
const now = new Date().toISOString();
const player = (state) => ({ [ID]: { state, last_changed: now, attributes: { friendly_name: 'Wohnzimmer', media_title: 'Golden Hour', media_artist: 'Casora Ensemble',
  supported_features: FEAT, volume_level: 0.4, media_duration: 228, media_position: 87, media_position_updated_at: now } } });

for (const dark of BILD ? [false, true] : [false]) {
  const { page } = await open({ width: 1180, height: 820, touch: true, scale: 2, dark,
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  await ready(page, '/' + DASH + '/home?casora_saver=1', () => window.__pierce && window.__pierce('button-card').length > 3 && !!window._casoraSaver);
  await page.waitForTimeout(2000);
  await fakeStates(page, player('playing'), { sticky: true });
  // Service calls are recorded, not sent (the player is made up); clicks outside the screensaver too.
  const spy = () => page.evaluate(() => {
    const h = document.querySelector('home-assistant');
    window.__r950 = window.__r950 || { calls: [], out: [] };
    if (!window.__r950c) {
      window.__r950c = true;
      const inLayer = (e) => (e.composedPath ? e.composedPath() : []).some((n) => n && n.classList && n.classList.contains('cs-sv-layer'));
      document.addEventListener('click', (e) => { if (!inLayer(e)) window.__r950.out.push('click'); }, true);
      window.addEventListener('hass-action', () => window.__r950.out.push('hass-action'), true);
    }
    h.hass.callService = (d, s, data) => { window.__r950.calls.push([d, s, data]); return Promise.resolve(); };
  });
  await spy();
  await page.evaluate(() => window._casoraSaver.start());
  await page.waitForFunction(() => !!document.querySelector('.cs-sv-layer .cs-sv[data-kind="musik"] .cs-mb'), null, { timeout: 15000 }).catch(() => {});
  const look = () => page.evaluate(() => {
    const L = document.querySelector('.cs-sv-layer');
    const sv = L && L.querySelector('.cs-sv');
    const btns = sv ? [...sv.querySelectorAll('.cs-mb')].map((b) => { const r = b.getBoundingClientRect(); return { act: b.dataset.act, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, main: b.classList.contains('cs-main') }; }) : [];
    return { layer: !!L, kind: sv ? sv.dataset.kind : '', btns, calls: window.__r950.calls.slice(), out: window.__r950.out.slice() };
  });
  let s = await look();
  await need('music screensaver with buttons shown', s.layer && s.kind === 'musik' && s.btns.length, s);
  if (!dark) {
    await check('buttons: previous, pause (the big one), next, volume down and up', JSON.stringify(s.btns.map((b) => b.act)) === JSON.stringify(['prev', 'pause', 'next', 'vol-', 'vol+'])
      && s.btns.find((b) => b.act === 'pause').main, s.btns.map((b) => b.act));
    // A finger hits them: at least 44 px (design rule for touch targets), the big one larger.
    await check('every button at least 44 × 44 px', s.btns.every((b) => b.w >= 44 && b.h >= 44), s.btns.map((b) => Math.round(b.w)));
  }
  if (BILD) {
    fs.mkdirSync(BILD, { recursive: true });
    await page.waitForTimeout(600);
    await page.screenshot({ path: BILD + '/musik-knoepfe-' + (dark ? 'dunkel' : 'hell') + '.png' });
  }
  if (dark) { await page.context().browser().close(); continue; }

  const tap = async (act) => { const b = (await look()).btns.find((x) => x.act === act); await page.touchscreen.tap(b.x, b.y); await page.waitForTimeout(700); };
  await tap('pause');
  s = await look();
  await check('pause: media_player.media_pause for the player', JSON.stringify(s.calls[0]) === JSON.stringify(['media_player', 'media_pause', { entity_id: ID }]), s.calls);
  await check('the screensaver stays after a button', s.layer && s.kind === 'musik', s);
  // The player pauses: it stays on show (held), now with a play button.
  await fakeStates(page, player('paused'), { sticky: true });
  await spy();
  await page.waitForFunction(() => !!document.querySelector('.cs-sv-layer .cs-mb[data-act="play"]'), null, { timeout: 8000 }).catch(() => {});
  s = await look();
  await check('paused from the screensaver: still the music, with play', s.kind === 'musik' && s.btns.some((b) => b.act === 'play' && b.main), s.btns.map((b) => b.act));
  await tap('play');
  await tap('next');
  await tap('vol+');
  s = await look();
  const names = s.calls.map((x) => x[1]);
  await check('play, next and louder call their services', JSON.stringify(names) === JSON.stringify(['media_pause', 'media_play', 'media_next_track', 'volume_set']) && s.calls[3][2].volume_level === 0.45, s.calls);
  await check('no button tap reached the dashboard underneath', s.out.length === 0, s.out);
  // Anywhere else (the cover) still wakes the dashboard.
  const cover = await page.evaluate(() => { const r = document.querySelector('.cs-sv-layer .cs-cover').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.touchscreen.tap(cover[0], cover[1]);
  await page.waitForFunction(() => !document.querySelector('.cs-sv-layer'), null, { timeout: 5000 }).catch(() => {});
  await check('a tap beside the buttons wakes the dashboard', !(await look()).layer);
  await check('the waking tap made no further service call', (await look()).calls.length === 4, (await look()).calls);
}
await finish();
