// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/05-standard-medien.js#_casoraMediaHead custom_components/casora/scripts/casora-core.js#_syncHeadSwitch,headSwitchIds
// Issue #239 (carsten862, Yamaha MusicCast receiver, states off/playing …, supported_features with TURN_ON and
// TURN_OFF, no device class): Casora had no full on/off path for a player that can be switched.
//   1. Tile (desktop, toggle and progress ring on): off it showed the switch to turn on; once playing the progress ring
//      (pause) took the corner and nothing turned the player off.
//   2. Media popup: neither on nor off – the head switch was kept for TVs and receivers by device class only.
//   3. Phone: no on/off at all (the phone tile has no corner; the icon is play/pause, so the popup's switch is the way).
// Expected (owner 30.11.2026): the popup head has the switch for every player by supported_features – on needs TURN_OFF
// (256), off needs TURN_ON (128) – on desktop and phone; switching off goes there. The tile keeps the pause ring in the
// corner while playing (as before); its switch, where it shows (off, idle), is drawn on in every state but off/standby
// (idle was drawn off while a tap turned the player off). A player without either (Sonos, Music Assistant without power)
// stays as it was: no tile switch, the ring while playing, no head switch.
// The test house's speakers are found by class (no ids here); states are faked in the browser only and service calls are
// recorded, not sent.
import { open, casoraDashboard, dashboard, check, need, finish, usePage, fakeStates } from './lib.mjs';

const dash = await casoraDashboard();
await need('ein Casora-Dashboard', dash);

// PAUSE 1, VOLUME_SET 4, VOLUME_MUTE 8, PREVIOUS 16, NEXT 32, TURN_ON 128, TURN_OFF 256, VOLUME_STEP 1024,
// SELECT_SOURCE 2048, STOP 4096, PLAY 16384.
const BASE = 1 | 4 | 8 | 16 | 32 | 1024 | 2048 | 4096 | 16384;
const POWER = BASE | 128 | 256, ON_ONLY = BASE | 128, NONE = BASE;

const tile = (page, id) => page.evaluate(async (id) => {
  const ha = document.querySelector('home-assistant');
  try { window.casoraPopup && window.casoraPopup.close(); } catch (e) { /* closed */ }
  ha.shadowRoot.getElementById('qa-r629')?.remove();
  const h = await window.loadCardHelpers();
  const el = h.createCardElement({ type: 'custom:button-card', template: 'casora_media', entity: id, name: 'Mediaplayer',
    variables: { show_toggle: true, show_progress: true } });
  el.id = 'qa-r629'; el.hass = ha.hass;
  el.style.cssText = 'position:fixed;left:20px;top:300px;width:200px;height:140px;z-index:99990;';
  ha.shadowRoot.appendChild(el);
  await new Promise((r) => setTimeout(r, 1500));
  const R = el.shadowRoot, vis = (n) => !!n && getComputedStyle(n).display !== 'none' && n.getBoundingClientRect().width > 0;
  const tg = R && R.getElementById('toggle'), pr = R && R.getElementById('progress');
  const r = tg && tg.getBoundingClientRect();
  return { toggle: vis(tg), ring: vis(pr), on: window['_casora_toggle_' + id], at: r ? [r.left + r.width / 2, r.top + r.height / 2] : null };
}, id);

const popup = async (page) => {
  await page.mouse.click(120, 400);
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(300);
    const s = await page.evaluate(() => {
      const p = window.casoraPopup && window.casoraPopup.element;
      if (!p || !p.hasAttribute('open') || !p._headerSwitch) return null;
      const b = p._headerSwitch;
      return { soft: p.hasAttribute('soft'), hs: !b.hidden && b.getBoundingClientRect().width > 0, checked: b.getAttribute('aria-checked'), disabled: b.disabled };
    });
    if (s) { await page.waitForTimeout(500); return page.evaluate(() => { const b = window.casoraPopup.element._headerSwitch; return { hs: !b.hidden && b.getBoundingClientRect().width > 0, checked: b.getAttribute('aria-checked'), disabled: b.disabled }; }); }
  }
  return null;
};
const calls = (page) => page.evaluate(() => window.__qaCalls.splice(0));
const close = (page) => page.evaluate(async () => { try { window.casoraPopup.close(); } catch (e) { /* closed */ } await new Promise((r) => setTimeout(r, 500)); });

for (const [dev, size] of [['Desktop', { width: 1440, height: 900 }], ['Handy', { width: 393, height: 852, mobile: true }]]) {
  const { page } = await open({ ...size, dark: false, theme: 'Casora' });
  usePage(page);
  await dashboard(page, dash.url, 3);
  const ids = await page.evaluate(() => {
    const S = document.querySelector('home-assistant').hass.states;
    return Object.keys(S).filter((k) => k.startsWith('media_player.') && S[k].attributes.device_class === 'speaker').sort().slice(0, 3);
  });
  await need(dev + ': drei Testlautsprecher', ids.length === 3, ids);
  const [P, S, O] = ids;
  // Service calls are recorded and answered here; nothing reaches the test house.
  await page.evaluate(() => {
    window.__qaCalls = [];
    const conn = document.querySelector('home-assistant').hass.connection;
    const orig = conn.sendMessagePromise.bind(conn);
    conn.sendMessagePromise = (m) => {
      if (m && m.type === 'call_service' && m.domain === 'media_player') { window.__qaCalls.push(m.service); return Promise.resolve({ context: { id: 'qa' } }); }
      return orig(m);
    };
  });
  const fake = (id, state, feats, extra) => fakeStates(page, { [id]: { state, attributes: { device_class: null, supported_features: feats, volume_level: state === 'off' ? null : 0.44,
    media_title: state === 'playing' ? 'Sister Of Charity' : null, media_artist: null, entity_picture: null, entity_picture_local: null, media_content_type: state === 'playing' ? 'music' : null, ...(extra || {}) } } }, { sticky: true });

  // ── Receiver with TURN_ON and TURN_OFF (#239) ──
  await fake(P, 'off', POWER);
  let t = await tile(page, P);
  if (dev === 'Desktop') await check(`${dev} Receiver aus: Kachel hat den Schalter (aus)`, t.toggle && t.on === false, t);
  let p = await popup(page);
  await check(`${dev} Receiver aus: Popup-Kopf hat den Ein-Schalter`, p && p.hs && p.checked === 'false' && !p.disabled, p);
  if (p && p.hs) {
    await calls(page);
    await page.evaluate(() => window.casoraPopup.element._headerSwitch.click());
    await page.waitForTimeout(500);
    const c = await calls(page);
    await check(`${dev} Receiver aus: Kopfschalter schaltet ein (turn_on)`, c.includes('turn_on'), c);
  }
  await close(page);

  await fake(P, 'playing', POWER);
  t = await tile(page, P);
  if (dev === 'Desktop') await check(`${dev} Receiver spielt: Pause-Ring in der Ecke wie bisher`, t.ring && !t.toggle, t);
  p = await popup(page);
  await check(`${dev} Receiver spielt: Popup-Kopf hat den Aus-Schalter (an)`, p && p.hs && p.checked === 'true', p);
  if (p && p.hs) {
    await calls(page);
    await page.evaluate(() => window.casoraPopup.element._headerSwitch.click());
    await page.waitForTimeout(500);
    const c = await calls(page);
    await check(`${dev} Receiver spielt: Kopfschalter schaltet aus (turn_off)`, c.includes('turn_off'), c);
  }
  await close(page);

  if (dev === 'Desktop') {
    // On but not playing (idle after switching on): the switch is drawn on, a tap turns it off.
    await fake(P, 'idle', POWER);
    t = await tile(page, P);
    await check(`${dev} Receiver bereit: Kachelschalter steht auf an`, t.toggle && t.on === true, t);
    if (t.toggle && t.at) {
      await calls(page);
      await page.mouse.click(t.at[0], t.at[1]);
      await page.waitForTimeout(600);
      const c = await calls(page);
      await check(`${dev} Receiver bereit: Kachelschalter schaltet aus (turn_off)`, c.includes('turn_off'), c);
    }
  }

  // ── Speaker without power (Sonos, Music Assistant): unchanged ──
  await fake(S, 'playing', NONE);
  t = await tile(page, S);
  if (dev === 'Desktop') await check(`${dev} Lautsprecher ohne Ein/Aus spielt: kein Schalter, Ring mit Pause wie bisher`, !t.toggle && t.ring, t);
  p = await popup(page);
  await check(`${dev} Lautsprecher ohne Ein/Aus spielt: kein Kopfschalter`, p && !p.hs, p);
  await close(page);
  await fake(S, 'idle', NONE);
  t = await tile(page, S);
  if (dev === 'Desktop') await check(`${dev} Lautsprecher ohne Ein/Aus bereit: kein Schalter`, !t.toggle && !t.ring, t);
  p = await popup(page);
  await check(`${dev} Lautsprecher ohne Ein/Aus bereit: kein Kopfschalter`, p && !p.hs, p);
  await close(page);

  // ── Only TURN_ON: switching on is offered, switching off is not ──
  await fake(O, 'off', ON_ONLY);
  await tile(page, O);
  p = await popup(page);
  await check(`${dev} nur TURN_ON, aus: Kopfschalter zum Einschalten`, p && p.hs && p.checked === 'false' && !p.disabled, p);
  await close(page);
  await fake(O, 'playing', ON_ONLY);
  t = await tile(page, O);
  if (dev === 'Desktop') await check(`${dev} nur TURN_ON, spielt: kein Aus-Schalter, Ring wie bisher`, !t.toggle && t.ring, t);
  p = await popup(page);
  await check(`${dev} nur TURN_ON, spielt: kein Kopfschalter (Ausschalten geht nicht)`, p && !p.hs, p);
  await close(page);
  await page.evaluate(() => document.querySelector('home-assistant').shadowRoot.getElementById('qa-r629')?.remove());
}
await finish();
