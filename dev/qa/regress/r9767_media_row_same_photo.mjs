// @zustand: arbeit
// @parallel: ui
// @deckt: dashboards/casora/button_card_templates.json#casora_room
// The media row (Now Playing off) stayed closed on Home after a visit to a room with the same photo as Home, while a
// player was playing; a reload brought it back. The room card opens or closes the row when a view is entered, and took
// two views with the same photo (or both without one) for the same view. Expected: every view change counts; a row
// closed by hand stays closed until the next one. Config and states are changed in this browser only.
import { open, casoraDashboards, dashboard, fakeStates, stable, check, need, finish } from './lib.mjs';

const dash = (await casoraDashboards()).find((d) => !d.mobile && (d.config.views || []).length > 1);
await need('Casora dashboard with a room', dash);
const [home, room] = dash.config.views.map((v, i) => v.path || String(i));
const P = 'media_player.qa_same_photo';

const { page } = await open({ width: 1280, height: 800 });
await dashboard(page, dash.url + '/' + home);
await fakeStates(page, { [P]: { state: 'playing', attributes: { friendly_name: 'QA player', media_title: 'Song' } } }, { sticky: true });
// Home and the room get one photo; only Home has a player.
await need('config changed in the page', await page.evaluate((P) => {
  const root = window.__pierce('ha-panel-lovelace')[0], ll = root && root.lovelace;
  if (!ll || !ll.config) return false;
  const config = JSON.parse(JSON.stringify(ll.config));
  const put = (o, view) => {
    if (!o || typeof o !== 'object') return;
    if (o.variables && [].concat(o.template || []).includes('casora_room')) {
      for (let i = 1; i <= 10; i++) delete o.variables['media_player_' + i];
      Object.assign(o.variables, { image: 'home-demo', show_now_playing: false }, view === 0 ? { media_player_1: P } : {});
    }
    Object.values(o).forEach((x) => put(x, view));
  };
  config.views.slice(0, 2).forEach(put);
  root.lovelace = Object.assign(Object.create(Object.getPrototypeOf(ll)), ll, { config });
  return true;
}, P));
await page.waitForTimeout(1500);

const row = () => {
  const el = window.__pierce('#badges_media').find((e) => e.getBoundingClientRect().width > 0);
  return { picked: window._casoraRow.get(), shows: !!el && getComputedStyle(el).visibility === 'visible' };
};
// Waits for the wanted row (the pick is an async call), else reports what stands there after 6 s.
const until = (want) => stable(page, row, null, { quiet: 2500, until: (v) => v.picked === want && v.shows === (want === 'media') });
const pick = (option) => page.evaluate((option) => document.querySelector('home-assistant').hass.callWS({ type: 'call_service', domain: 'input_select',
  service: 'select_option', service_data: { entity_id: 'input_select.casora_expanded_row', option } }), option);
const visit = (path) => page.evaluate((path) => { history.pushState(null, '', path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, path);
const go = async (view, want) => {
  await visit(`/${dash.url}/${view}`);
  return until(want);
};

let r = await go(room, 'none');
await check('the room without a player closes the media row', r.picked === 'none' && !r.shows, r);
r = await go(home, 'media');
await check('back Home the media row shows again', r.picked === 'media' && r.shows, r);
await pick('none');
await fakeStates(page, { [P]: { state: 'playing', attributes: { media_title: 'Next song' } } }, { sticky: true });
r = await stable(page, row);
await check('closed by hand it stays closed on Home, also at the next song', r.picked === 'none' && !r.shows, r);
await go(room, 'none');
r = await go(home, 'media');
await check('after the next view change it shows again', r.picked === 'media' && r.shows, r);
await go(room, 'none');
await fakeStates(page, { [P]: { state: 'idle' } }, { sticky: true });
await pick('media'); // opened by hand in the room, so that closing on Home is Home's own doing
r = await go(home, 'none');
await check('with nothing playing Home closes it', r.picked === 'none' && !r.shows, r);
// Settings and back is no view change. Last, because Home Assistant builds the dashboard anew there (without the config above).
await pick('lights');
const roomCards = () => window.__pierce('button-card').filter((b) => [].concat((b._config || {}).template || []).includes('casora_room') && b.getBoundingClientRect().width > 0).length;
await visit('/config/dashboard');
await need('settings on screen', await stable(page, () => !!window.__pierce('ha-config-dashboard').length, null, { max: 30000, until: (v) => v }));
await visit(`/${dash.url}/${home}`);
await need('Home on screen again', await stable(page, roomCards, null, { max: 30000, until: (n) => n > 0 }));
r = await stable(page, row, null, { quiet: 2500 });
await check('a row opened by hand stays open after a visit to the settings', r.picked === 'lights', r);
await finish();
