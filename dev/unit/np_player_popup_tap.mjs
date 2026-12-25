// Weich-Wiedergabe: a tap on an active player opens its Player popup on Home (room card), on the phone and in the
// wave menu, through the call that opens a device's own popup, without looking for a visible tile first. The popup
// carries the player's entity, so its gear leads to the player's tile (or to the settings when there is none).
//   node dev/unit/np_player_popup_tap.mjs
// Part 1, through the seam window._casoraNPSoft._open (09-weich-wiedergabe.js) with the call stubbed: the arguments of
// window._casoraNotifyOpenViaCard(entity, done, null, noTile, checked, popupOnly), and what a callback answer does.
// Part 2, the real openViaCard and guard (01-basis.js, casora-core.js) with the dashboard scripts loaded: the popup
// that opens, its _entity, a player hidden for this user, a tile whose tap switches. Part 3, the activity rows keep
// what they opened before (their hidden tile on Home, the now-playing primary popup on the phone).
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadDashboardScripts } from './lib/dashboard_scripts.mjs';
import { noop, withStub } from './lib/dom_env.mjs';

const ROOT = new URL('../../', import.meta.url);
const scriptsDir = new URL('custom_components/casora/scripts/', ROOT);

// ── Part 1: the call contract, with the call stubbed ────────────────────────────────────────────────────────────────
const win = { addEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false }) };
const ctx = vm.createContext({ window: win, document: {}, setTimeout: () => 0, setInterval: () => 0, clearInterval() {},
  requestAnimationFrame() {}, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, console });
win.window = win;
vm.runInContext(fs.readFileSync(new URL('local/09-weich-wiedergabe.js', scriptsDir), 'utf8'), ctx);
const NP = win._casoraNPSoft;
assert.equal(typeof NP._open, 'function', '_casoraNPSoft._open is the test seam');

// What the page offers: a hidden tile (its ha-card takes the tap), a Home room card that holds the tile of a key, and
// the phone's own ref. The openViaCard call and the HA dialog are recorded, not run.
const taps = [], calls = [], more = [];
const tile = () => ({ shadowRoot: { querySelector: (s) => (s === 'ha-card' ? { dispatchEvent: (ev) => taps.push(ev.detail.action) } : null) } });
const roomCard = (key) => ({ shadowRoot: { getElementById: (id) => (id === 'badges_media' ? { querySelector: () => ({
  shadowRoot: { getElementById: (x) => (x === key ? { querySelector: tile } : null) } }) } : null) } });
const noTile = { shadowRoot: { getElementById: () => null } };
win._casoraNPRef = (rec) => 'np:' + rec.key;
win._casoraNotifyOpenViaCard = (...args) => { calls.push(args); };
win.casoraPopup = { moreInfo: (id) => more.push(id) };
const reset = () => { taps.length = 0; calls.length = 0; more.length = 0; };

const player = (key, entity) => ({ key, kind: 'player', entity, title: 'Lied', mtitle: 'Lied', subtitle: 'Band', playing: true });
const activity = (key, entity) => ({ key, kind: 'activity', entity, title: 'Spiel', subtitle: '', playing: true });

let failed = 0;
const step = (name, f) => {
  reset();
  try { f(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ': ' + e.message); }
};

// (1) Home, wide screen (kind room): a player with a hidden tile in the room card still opens its own popup.
step('home: a player with a hidden tile opens its own popup', () => {
  NP._open({ kind: 'room', card: roomCard('mp1'), list: [player('mp1', 'media_player.a')] }, 'mp1');
  assert.equal(taps.length, 0, 'the hidden tile is not tapped for a player');
  assert.equal(calls.length, 1, 'openViaCard is called once');
  assert.equal(calls[0][0], 'media_player.a', 'openViaCard gets the player entity');
  assert.equal(calls[0][2], null, 'no config is built in the tap');
  assert.equal(calls[0][3], true, 'the visible-tile search is skipped (noTile)');
  assert.equal(calls[0][5], true, 'popupOnly: the tile of the dashboard may not switch the player');
});

step('home: two players on, the second one opens', () => {
  NP._open({ kind: 'room', card: roomCard('mp2'), list: [player('mp1', 'media_player.a'), player('mp2', 'media_player.b')] }, 'mp2');
  assert.equal(calls.length, 1, 'one call');
  assert.equal(calls[0][0], 'media_player.b', 'the tapped player opens');
});

step('home without a tile: done(false) falls back to the HA dialog of the player', () => {
  NP._open({ kind: 'room', card: noTile, list: [player('mp1', 'media_player.a')] }, 'mp1');
  assert.equal(calls.length, 1, 'openViaCard is called');
  calls[0][1](false);
  assert.deepEqual(more, ['media_player.a'], 'the HA dialog of the player');
});

step('home: the callback with done(true) (player hidden for this user) opens no HA dialog', () => {
  NP._open({ kind: 'room', card: noTile, list: [player('mp1', 'media_player.a')] }, 'mp1');
  calls[0][1](true);
  assert.deepEqual(more, [], 'no dialog');
});

// (1) Phone and wave menu: the same call; neither the phone's card config nor the wave's tile is used for a player.
step('phone: a player opens through openViaCard, no now-playing config', () => {
  NP._open({ kind: 'phone', card: noTile, list: [player('mp1', 'media_player.a')] }, 'mp1');
  assert.equal(calls.length, 1, 'openViaCard is called once');
  assert.equal(calls[0][0], 'media_player.a', 'openViaCard gets the player entity');
  assert.equal(calls[0][2], null, 'no casora_now_playing_primary config for a player');
  assert.equal(calls[0][3], true, 'the visible-tile search is skipped');
  assert.equal(calls[0][5], true, 'popupOnly');
});

step('wave menu: a player with a tile in the wave opens through openViaCard', () => {
  NP._open({ kind: 'wave', card: null, original: () => tile(), list: [player('mp1', 'media_player.a')] }, 'mp1');
  assert.equal(taps.length, 0, 'the wave tile is not tapped for a player');
  assert.equal(calls.length, 1, 'openViaCard is called once');
  assert.equal(calls[0][0], 'media_player.a', 'openViaCard gets the player entity');
});

// (3) Activity rows keep what they opened.
step('home: a game row still taps its hidden tile', () => {
  NP._open({ kind: 'room', card: roomCard('activity_discord'), list: [activity('discord', 'sensor.discord_game')] }, 'discord');
  assert.equal(taps.length, 1, 'its tile is tapped');
  assert.equal(calls.length, 0, 'openViaCard is not called');
});

step('phone: a game row opens the now-playing primary popup, as before', () => {
  NP._open({ kind: 'phone', card: noTile, list: [activity('psn1', 'sensor.psn_1')] }, 'psn1');
  assert.equal(calls.length, 1, 'one call');
  assert.equal(calls[0][0], null, 'no entity in the call');
  assert.equal(calls[0][2].template, 'casora_now_playing_primary', 'the now-playing primary template');
  assert.equal(calls[0][4], true, 'checked: no guard, as before');
});

// ── Part 2: the real openViaCard and guard ──────────────────────────────────────────────────────────────────────────
// The dashboard scripts load into this process. The guard reads the dashboard config through hass.callWS, the card
// that openViaCard builds is a fake that keeps its config and fires its tap, and casoraPopup.open records the popup.
const DASH = { views: [{ path: 'home', cards: [
  // Player B has a tile with the Player popup; player C's tile is shown to user B only; player D's tile has a tap
  // that is no popup (a template or event in a real house): the row must not run that tap.
  { type: 'custom:button-card', template: 'casora_media', entity: 'media_player.qa_b',
    tap_action: { action: 'fire-dom-event', casora_popup: { title: 'QA tile B', content: 'qa' } } },
  { type: 'custom:button-card', template: 'casora_media', entity: 'media_player.qa_c', visibility: [{ condition: 'user', users: ['B'] }],
    tap_action: { action: 'fire-dom-event', casora_popup: { title: 'QA tile C', content: 'qa' } } },
  { type: 'custom:button-card', template: 'casora_media', entity: 'media_player.qa_d', tap_action: { action: 'fire-dom-event' } },
] }], button_card_templates: { casora_media: { tap_action: { action: 'fire-dom-event', casora_popup: { title: 'QA Media', content: 'qa' } } } } };
const PLAYER = (n) => ({ entity_id: n, state: 'playing', attributes: { friendly_name: 'QA ' + n.slice(13) }, last_changed: '2026-11-04T08:00:00Z', context: {} });
const hass = { user: { id: 'A' }, states: { 'media_player.qa_e': PLAYER('media_player.qa_e'),  'media_player.qa_a': PLAYER('media_player.qa_a'), 'media_player.qa_b': PLAYER('media_player.qa_b'), 'media_player.qa_c': PLAYER('media_player.qa_c'), 'media_player.qa_d': PLAYER('media_player.qa_d') }, language: 'de', locale: { language: 'de' },
  config: { unit_system: { temperature: '°C' }, components: [] },
  connection: { subscribeEvents: () => Promise.resolve(noop), subscribeMessage: () => Promise.resolve(noop) },
  callWS: async (m) => (m.type === 'lovelace/config' ? DASH : []), callService: () => Promise.resolve() };
const ha = { hass, dispatchEvent: noop };
let stops = 0;
const made = [];   // every card openViaCard built, with its config
const makeCard = () => { const c = withStub({ style: {}, listeners: {}, cfg: null,
  setConfig(c) { this.cfg = JSON.parse(JSON.stringify(c)); },
  addEventListener(t, f) { this.listeners[t] = f; },
  removeEventListener(t) { delete this.listeners[t]; },
  remove: noop,
  // As button-card: the template's tap action, the card's own one over it.
  _handleAction() { const f = this.listeners['hass-action']; const tpl = DASH.button_card_templates[[].concat(this.cfg.template || [])[0]] || {};
    if (f) f({ detail: { config: Object.assign({}, tpl, this.cfg) }, stopPropagation() { stops++; } }); } }); made.push(c); return c; };
globalThis.document = withStub({ querySelector: (q) => (q === 'home-assistant' ? ha : null),
  createElement: (tag) => (tag === 'button-card' ? makeCard() : withStub({ style: {} })), body: { appendChild: noop } });
{
  const k = ['info', 'warn', 'log', 'error', 'debug'], saved = k.map((x) => console[x]);
  k.forEach((x) => { console[x] = noop; });
  let loadFailed;
  try { loadFailed = await loadDashboardScripts((p) => fs.readFileSync(new URL(p, ROOT), 'utf8'), ROOT); } finally { k.forEach((x, i) => { console[x] = saved[i]; }); }
  assert.deepEqual(loadFailed, [], 'dashboard scripts load');
}
const opened = [];
const realMore = [];
window.casoraPopup.open = (d) => opened.push(d);
window.casoraPopup.moreInfo = (id) => realMore.push(id);
globalThis.location = { pathname: '/qa-arbeit/home', search: '', hash: '', origin: 'http://ha.local' };
const NPR = window._casoraNPSoft;
const realStep = async (name, f, check) => {
  opened.length = 0; realMore.length = 0; stops = 0;
  f();
  await new Promise((r) => setTimeout(r, 600));
  try { check(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ': ' + e.message); }
};

await realStep('real: a player without a tile opens its Player popup, without an entity (its gear goes to the settings)',
  () => NPR._open({ kind: 'room', card: noTile, list: [player('mp1', 'media_player.qa_a')] }, 'mp1'),
  () => {
    assert.equal(opened.length, 1, 'one popup');
    assert.equal(opened[0]._entity, undefined, 'no tile to lead to: no entity, the gear keeps the settings');
    assert.deepEqual(realMore, [], 'no HA dialog');
  });
await realStep('real: the phone, a player without a tile: the same popup, without an entity',
  () => NPR._open({ kind: 'phone', card: noTile, list: [player('mp1', 'media_player.qa_a')] }, 'mp1'),
  () => {
    assert.equal(opened.length, 1, 'one popup');
    assert.equal(opened[0]._entity, undefined, 'no tile to lead to: no entity');
  });
await realStep('real: a player with a tile opens the popup of that tile, with its entity',
  () => NPR._open({ kind: 'room', card: roomCard('mp2'), list: [player('mp2', 'media_player.qa_b')] }, 'mp2'),
  () => {
    assert.equal(opened.length, 1, 'one popup');
    assert.equal(opened[0].title, 'QA tile B', 'the popup of the dashboard tile');
    assert.equal(opened[0]._entity, 'media_player.qa_b', 'with the player entity');
  });
await realStep('real: a player hidden for this user (the guard answers) opens nothing and no HA dialog',
  () => NPR._open({ kind: 'room', card: noTile, list: [player('mp3', 'media_player.qa_c')] }, 'mp3'),
  () => {
    assert.equal(opened.length, 0, 'no popup');
    assert.deepEqual(realMore, [], 'no HA dialog');
  });
await realStep('real: a dashboard tile whose tap is no popup: the row stops that tap (popupOnly), then the HA dialog',
  () => NPR._open({ kind: 'room', card: noTile, list: [player('mp4', 'media_player.qa_d')] }, 'mp4'),
  () => {
    assert.ok(stops >= 1, 'the tap is stopped before the card acts on it');
    assert.equal(opened.length, 0, 'no popup from that tap');
    assert.deepEqual(realMore, ['media_player.qa_d'], 'falls back to the HA dialog of the player, as before');
  });

// Fix 8: the Studio's icon and volume of a player (CASORA_SETTINGS.media.players) reach the popup card of its row. The
// setting wins over the card's variables. A player without a setting keeps its card as it was.
DASH.views[0].cards[0].variables = { icon: 'mdi:tile-icon', volume_entity: 'number.tile_volume', size: 'auto' };
window.CASORA_SETTINGS = { media: { players: {
  'media_player.qa_a': { icon: 'mdi:qa-icon-a', volume_entity: 'number.qa_volume_a' },
  'media_player.qa_b': { icon: 'mdi:qa-icon-b', volume_entity: 'number.qa_volume_b' } } } };
const lastCard = (entity) => made.filter((c) => c.cfg && c.cfg.entity === entity).pop();
await realStep('setting: a row without a tile: its popup card carries the player\'s icon and volume entity',
  () => NPR._open({ kind: 'room', card: noTile, list: [player('mp1', 'media_player.qa_a')] }, 'mp1'),
  () => {
    const c = lastCard('media_player.qa_a');
    assert.ok(c, 'the popup card was built');
    assert.equal(c.cfg.variables && c.cfg.variables.icon, 'mdi:qa-icon-a', 'icon of the setting');
    assert.equal(c.cfg.variables && c.cfg.variables.volume_entity, 'number.qa_volume_a', 'volume entity of the setting');
  });
await realStep('setting: a row with a tile: the setting wins over the tile\'s icon and volume, its other variables stay',
  () => NPR._open({ kind: 'room', card: noTile, list: [player('mp2', 'media_player.qa_b')] }, 'mp2'),
  () => {
    const c = lastCard('media_player.qa_b');
    assert.ok(c, 'the tile\'s popup card was built');
    assert.equal(c.cfg.variables && c.cfg.variables.icon, 'mdi:qa-icon-b', 'icon of the setting, not the tile\'s');
    assert.equal(c.cfg.variables && c.cfg.variables.volume_entity, 'number.qa_volume_b', 'volume entity of the setting');
    assert.equal(c.cfg.variables && c.cfg.variables.size, 'auto', 'the tile\'s other variables');
  });
await realStep('setting: a player without one: its popup card is unchanged (no icon or volume added)',
  () => NPR._open({ kind: 'room', card: noTile, list: [player('mp5', 'media_player.qa_e')] }, 'mp5'),
  () => {
    const c = lastCard('media_player.qa_e');
    assert.ok(c, 'the popup card was built');
    assert.deepEqual(c.cfg, { type: 'custom:button-card', template: 'casora_media', entity: 'media_player.qa_e' });
  });

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('np_player_popup_tap: all checks ok');
process.exit(0);
