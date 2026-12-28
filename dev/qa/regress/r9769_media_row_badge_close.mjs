// @zustand: arbeit
// @parallel: ui
// @deckt: dashboards/casora/button_card_templates.json#casora_room
// On a desktop/tablet room page (Home and a room), a playing player of that page opens the media row under the
// badges. Tapping a light group badge opens the lights row (the media row hides); tapping the same badge again closes
// the lights row and must bring the media row back. With no player on the page it stays closed, and a media row closed
// by hand stays closed on the current page. Config and states are changed in this browser only.
import { open, casoraDashboards, dashboard, fakeStates, stable, check, need, finish, usePage } from './lib.mjs';

const dash = (await casoraDashboards()).find((d) => !d.mobile && (d.config.views || []).filter((v) => /"casora_room"/.test(JSON.stringify(v))).length > 1);
await need('Casora dashboard with Home and a room', dash);
const roomViews = (dash.config.views || []).map((v, i) => ({ v, path: v.path || String(i) }))
  .filter(({ v }) => /"casora_room"/.test(JSON.stringify(v)));
await need('two room views', roomViews.length > 1);
const home = roomViews[0], room = roomViews[1];
const P_HOME = 'media_player.qa_row_home', P_ROOM = 'media_player.qa_row_room';
const L_A = 'light.qa_row_a', L_B = 'light.qa_row_b';

const { page } = await open({ width: 1280, height: 800 });
usePage(page);
await dashboard(page, dash.url + '/' + home.path);

const injected = await page.evaluate(({ homePath, roomPath, P_HOME, P_ROOM, L_A, L_B }) => {
  const root = window.__pierce('ha-panel-lovelace')[0], ll = root && root.lovelace;
  if (!ll || !ll.config) return false;
  const config = JSON.parse(JSON.stringify(ll.config));
  const setRoom = (view, P, image) => {
    const fix = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(fix); return; }
      if (o.variables && [].concat(o.template || []).includes('casora_room')) {
        const v = o.variables;
        for (let i = 1; i <= 10; i++) { delete v['media_player_' + i]; delete v['light_entity_' + i]; }
        for (let i = 1; i <= 2; i++) delete v['psn_' + i];
        for (const k of ['media_entity_1', 'media_entity_2', 'media_entity_3', 'media_entity_4', 'media_entity_5', 'media_entity_6']) delete v[k];
        Object.assign(v, { image, show_now_playing: false, show_media: true, media_player_1: P,
          show_discord: false, show_steam: false,
          show_lights: true, light_rooms_auto: false, light_group_entity: null,
          light_entity_1: L_A, light_entity_2: L_B });
      }
      Object.values(o).forEach(fix);
    };
    fix(view);
  };
  const hv = config.views.find((v, i) => (v.path || String(i)) === homePath);
  const rv = config.views.find((v, i) => (v.path || String(i)) === roomPath);
  if (!hv || !rv) return false;
  setRoom(hv, P_HOME, 'home-demo');
  setRoom(rv, P_ROOM, 'livingroom-demo');
  root.lovelace = Object.assign(Object.create(Object.getPrototypeOf(ll)), ll, { config });
  return true;
}, { homePath: home.path, roomPath: room.path, P_HOME, P_ROOM, L_A, L_B });
await need('Home and room cards switched to the QA player and lamps', injected);

const lights = { [L_A]: { state: 'off', attributes: { friendly_name: 'QA Lamp A' } },
  [L_B]: { state: 'off', attributes: { friendly_name: 'QA Lamp B' } } };
const playing = (title) => ({ [P_HOME]: { state: 'playing', attributes: { friendly_name: 'QA player Home', media_title: title, media_artist: 'QA Artist' } },
  [P_ROOM]: { state: 'playing', attributes: { friendly_name: 'QA player Room', media_title: title, media_artist: 'QA Artist' } } });
await fakeStates(page, { ...lights, ...playing('QA Song') }, { sticky: true });

const row = () => {
  const el = window.__pierce('#badges_media').find((e) => e.getBoundingClientRect().width > 0);
  return { picked: window._casoraRow.get(), shows: !!el && getComputedStyle(el).visibility === 'visible' };
};
const until = (want, max = 8000) => stable(page, row, null, { max, quiet: 2000,
  until: (v) => v.picked === want && v.shows === (want === 'media') });
const pick = (option) => page.evaluate((option) => document.querySelector('home-assistant').hass.callWS({ type: 'call_service', domain: 'input_select',
  service: 'select_option', service_data: { entity_id: 'input_select.casora_expanded_row', option } }), option);
const visit = (path) => page.evaluate((path) => { history.pushState(null, '', path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, path);
const visibleRoomPlayer = () => {
  const rooms = window.__pierce('button-card').filter((b) => {
    const r = b.getBoundingClientRect();
    return r.width > 10 && r.height > 10 && [].concat((b._config || {}).template || []).includes('casora_room');
  });
  return rooms.length === 1 ? ((rooms[0]._config || {}).variables || {}).media_player_1 : null;
};
const go = async (view, want, P) => {
  await visit(`/${dash.url}/${view.path}`);
  await stable(page, visibleRoomPlayer, null, { max: 10000, until: (v) => v === P });
  return until(want);
};
const badge = () => {
  const b = window.__pierce('button-card').find((x) => {
    const r = x.getBoundingClientRect();
    return r.width > 10 && r.height > 10 && [].concat((x._config || {}).template || []).includes('casora_badge_light_group');
  });
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const tapBadge = async() => {
  const at = await stable(page, badge, null, { max: 8000, quiet: 300 });
  await need('light group badge on screen', at && at.x != null, at);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(500);
};
const openBadgeRow = async() => {
  await tapBadge();
  return stable(page, row, null, { max: 8000, quiet: 1800, until: (v) => v.picked === 'lights' && !v.shows });
};
const closeBadgeRow = async() => {
  await tapBadge();
  return stable(page, row, null, { max: 8000, quiet: 2200, until: (v) => v.picked === 'media' && v.shows });
};

// A media row closed by hand stays closed on the current page, also at the next song. Done before any
// view change, so this check does not depend on the view-cache fix of the view-cache change.
await pick('media');
let r = await until('media');
await check('Home: opening the media row by hand shows it', r.picked === 'media' && r.shows, r);
await pick('none');
r = await stable(page, row, null, { quiet: 2000 });
await check('a media row closed by hand stays closed', r.picked === 'none' && !r.shows, r);
await fakeStates(page, { [P_HOME]: { state: 'playing', attributes: { friendly_name: 'QA player Home', media_title: 'QA Next Song', media_artist: 'QA Artist' } } }, { sticky: true });
r = await stable(page, row, null, { quiet: 2000, max: 6000 });
await check('closed by hand it stays closed at the next song', r.picked === 'none' && !r.shows, r);

// Room page with its own player: media row opens; badge opens and closes; media row returns.
r = await go(room, 'media', P_ROOM);
await check('room: entering with a player opens the media row', r.picked === 'media' && r.shows, r);
r = await openBadgeRow();
await check('room: tapping the light badge opens its row and hides the media row', r.picked === 'lights' && !r.shows, r);
r = await closeBadgeRow();
await check('room: tapping the light badge again brings the media row back', r.picked === 'media' && r.shows, r);

// Home page with its own player: same.
r = await go(home, 'media', P_HOME);
await check('Home: entering with a player opens the media row', r.picked === 'media' && r.shows, r);
r = await openBadgeRow();
await check('Home: tapping the light badge opens its row and hides the media row', r.picked === 'lights' && !r.shows, r);
r = await closeBadgeRow();
await check('Home: tapping the light badge again brings the media row back', r.picked === 'media' && r.shows, r);

// With nothing playing on the current page, closing a badge row leaves every row closed.
await fakeStates(page, { [P_HOME]: { state: 'idle', attributes: { friendly_name: 'QA player Home', media_title: '' } } }, { sticky: true });
r = await openBadgeRow();
await tapBadge();
r = await stable(page, row, null, { max: 8000, quiet: 2000, until: (v) => v.picked === 'none' && !v.shows });
await check('Home with nothing playing: closing the badge row leaves none', r.picked === 'none' && !r.shows, r);
r = await openBadgeRow();
await tapBadge();
r = await stable(page, row, null, { max: 8000, quiet: 2000, until: (v) => v.picked === 'none' && !v.shows });
await check('Home with nothing playing: opening and closing again still leaves none', r.picked === 'none' && !r.shows, r);
await finish();
