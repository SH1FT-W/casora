// Weich-Wiedergabe: a tap on an active player opens its Player popup on Home (room card), on the phone and in the
// wave menu, through the call that opens a device's own popup, without looking for a visible tile first. The popup
// carries the player's entity, so its gear leads to the player's tile (or to the settings when there is none).
//   node dev/unit/np_player_popup_tap.mjs
// Part 1, through the seam window._casoraNPSoft._open (09-weich-wiedergabe.js) with the call stubbed: the arguments of
// window._casoraNotifyOpenViaCard(entity, done, null, noTile, checked, popupOnly), and what a callback answer does.
// Part 2, the real openViaCard and guard (01-basis.js, casora-core.js) with the dashboard scripts loaded: the popup
// that opens, its _entity, a player hidden for this user, a tile whose tap switches. Part 3, the activity rows: their
// hidden tile on Home, the casora_game popup elsewhere (openRec), the guard for a hidden entity. Part 4, the templates:
// the Player popup body exists once (casora_media), and the primary's tap is openRec(variables.src).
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
// The same guard as casora-core.js (casoraNoEval): a text shaped "[[[ … ]]]" gets a zero-width space in front.
win.casoraNoEval = (v) => (typeof v === 'string' && /^\s*\[\[\[/.test(v) ? '\u200b' + v : v);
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

step('phone: a game row opens its casora_game popup with the entity, the guard on', () => {
  NP._open({ kind: 'phone', card: noTile, list: [activity('psn1', 'sensor.psn_1')] }, 'psn1');
  assert.equal(calls.length, 1, 'one call');
  assert.equal(calls[0][0], 'sensor.psn_1', 'the row\'s entity');
  assert.equal(calls[0][2].template, 'casora_game', 'the game template');
  assert.equal(calls[0][2].entity, 'sensor.psn_1', 'with the entity');
  assert.equal(calls[0][2].variables.game, 'Spiel', 'the title, guarded');
  assert.equal(calls[0][2].variables.art_url, '', 'the picture, guarded (none here)');
  assert.equal(calls[0][3], true, 'noTile');
  assert.equal(calls[0][4], false, 'checked false: the guard for hidden devices runs');
  assert.equal(calls[0][5], true, 'popupOnly: the popup carries its entity (openViaCard adds _entity only then), as from a tile');
});

step('phone: a game row whose title is shaped as a template gets it guarded, not run', () => {
  NP._open({ kind: 'phone', card: noTile, list: [Object.assign(activity('psn2', 'sensor.psn_2'), { title: '[[[ window.__pwned = 1 ]]]', art: '[[[ 1 ]]]' })] }, 'psn2');
  assert.equal(calls.length, 1, 'one call');
  assert.equal(calls[0][2].variables.game, '\u200b[[[ window.__pwned = 1 ]]]', 'the title keeps a zero-width space in front');
  assert.equal(calls[0][2].variables.art_url, '\u200b[[[ 1 ]]]', 'the picture too');
});

step('wave menu: a game row opens its casora_game popup (no hidden card of the wave needed)', () => {
  NP._open({ kind: 'wave', card: null, list: [activity('psn1', 'sensor.psn_1')] }, 'psn1');
  assert.equal(calls.length, 1, 'one call');
  assert.equal(calls[0][2].template, 'casora_game', 'the game template');
});

// A record of kind 'player' whose entity is no media_player (media_player_1..10 is taken from the card config without a
// domain check, casora-core.js) is not a Player popup: the call is not made, the HA dialog of the entity opens instead.
step('openRec: a player record with a non-media entity opens the HA dialog, no player call', () => {
  NP.openRec({ key: 'mp9', kind: 'player', entity: 'light.not_a_player', title: 'Lampe' });
  assert.equal(calls.length, 0, 'openViaCard is not called');
  assert.deepEqual(more, ['light.not_a_player'], 'the HA dialog of the entity');
});

// (4) The templates: the Player popup body exists once, in casora_media; the primary's tap calls openRec.
const TPL = JSON.parse(fs.readFileSync(new URL('dashboards/casora/button_card_templates.json', ROOT), 'utf8'));
const popupsOf = (node, out = []) => {
  if (Array.isArray(node)) node.forEach((x) => popupsOf(x, out));
  else if (node && typeof node === 'object') {
    if (node.casora_popup && typeof node.casora_popup.content === 'string') out.push(node.casora_popup.content);
    Object.values(node).forEach((x) => popupsOf(x, out));
  }
  return out;
};
// The marker "const _cine =" is in the Player popup body once and in no other popup: counted over every template (a
// second copy anywhere, also inside casora_media, makes it 2), in the source and in the built bundle.
const BODY_MARK = 'const _cine =';
const countBody = (tpls) => Object.keys(tpls).reduce((n, k) => n + popupsOf(tpls[k]).reduce((m, c) => m + c.split(BODY_MARK).length - 1, 0), 0);
const BUILT = JSON.parse(fs.readFileSync(new URL('custom_components/casora/panel/casora-templates.json', ROOT), 'utf8')).templates;
step('templates: the Player popup body exists once, in casora_media (source and built bundle)', () => {
  assert.equal(countBody(TPL), 1, 'the body occurs once in the source');
  assert.equal(countBody(BUILT), 1, 'the body occurs once in the built bundle');
  assert.ok(popupsOf(TPL.casora_media).some((c) => c.includes(BODY_MARK)), 'and that one is casora_media');
});
// The primary's tap is the real JavaScript from the JSON, run with variables.src as the card gives it.
const tapBody = (name) => {
  const js = TPL[name].tap_action.javascript;
  const m = /^\s*\[\[\[([\s\S]*)\]\]\]\s*$/.exec(js || '');
  assert.ok(m, name + ': the tap is one [[[ ]]] script');
  return m[1];
};
const runPrimaryTap = (src) => new Function('window', 'variables', tapBody('casora_now_playing_primary'))(win, { src });
step('primary tap: no popup copy of its own, it calls openRec', () => {
  assert.equal(TPL.casora_now_playing_primary.tap_action.casora_popup, undefined, 'no casora_popup in the tap');
  assert.equal(TPL.casora_now_playing_primary.tap_action.action, 'javascript', 'a javascript tap');
  assert.match(tapBody('casora_now_playing_primary'), /_casoraNPSoft\?\.openRec\(variables\.src\)/, 'calls openRec');
});
step('primary tap with a player record: the openViaCard call of the player', () => {
  runPrimaryTap(player('mp1', 'media_player.a'));
  assert.equal(calls.length, 1, 'one call');
  assert.equal(calls[0][0], 'media_player.a', 'the player entity');
  assert.equal(calls[0][2], null, 'no config');
  assert.equal(calls[0][3], true, 'noTile');
  assert.equal(calls[0][5], true, 'popupOnly');
});
step('primary tap with src null: nothing happens', () => {
  runPrimaryTap(null);
  assert.equal(calls.length, 0, 'no call');
  assert.equal(taps.length, 0, 'no tap');
  assert.equal(more.length, 0, 'no HA dialog');
});

// (5) The phone's carousel (designs without the Casora look): a tap on a card that is cut off at the edge scrolls it into
// view, and the card does not get the tap. When the row cannot move any further (one card, a few px wider
// than the row's inner edges, or the last card with the row at its end), the card gets the tap. The code is the real block from the template.
const RAIL = /const scroller = [^\n]*\n([\s\S]*?)\n\s*\/\* ── NP PROBE/.exec(JSON.stringify(TPL.casora_mobile_now_playing).replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
assert.ok(RAIL, 'the carousel tap code is in casora_mobile_now_playing');
const railTap = (type, { scrollWidth, left, right, at = 0 }) => {
  const on = {}; let stopped = 0, scrolled = 0;
  const slot = { id: 'media1', getBoundingClientRect: () => ({ left, right, width: right - left }) };
  const scroller = { scrollWidth, clientWidth: 385, scrollLeft: at, scrollTo: () => { scrolled++; }, addEventListener: (t, f) => { on[t] = f; },
    getBoundingClientRect: () => ({ left: 4, right: 389 }) };
  new Function('scroller', 'getComputedStyle', RAIL[1])(scroller, () => ({ paddingLeft: '16px', paddingRight: '16px' }));
  on.touchstart({ touches: [{ clientX: 100, clientY: 300 }] });
  on[type]({ type, composedPath: () => [slot, scroller], changedTouches: [{ clientX: 100, clientY: 300 }], cancelable: true, preventDefault: noop, stopPropagation: () => { stopped++; } });
  return { stopped, scrolled };
};
for (const type of ['touchend', 'click']) {
  step('carousel: the only card, wider than the row\'s inner edges, gets the ' + type, () =>
    assert.deepEqual(railTap(type, { scrollWidth: 385, left: 20, right: 381 }), { stopped: 0, scrolled: 0 }));
  step('carousel: a card cut off at the edge of a row that scrolls still comes into view first (' + type + ')', () =>
    assert.deepEqual(railTap(type, { scrollWidth: 730, left: 363, right: 698 }), { stopped: 1, scrolled: 1 }));
  step('carousel: the last card with the row at its end gets the ' + type, () =>
    assert.deepEqual(railTap(type, { scrollWidth: 706, left: 44, right: 379, at: 321 }), { stopped: 0, scrolled: 0 }));
}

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
  // A game sensor hidden for user B: a game row of it opens nothing for user A.
  { type: 'custom:button-card', template: 'casora_game', entity: 'sensor.qa_game_b', visibility: [{ condition: 'user', users: ['B'] }] },
] }], button_card_templates: { casora_media: { tap_action: { action: 'fire-dom-event', casora_popup: { title: 'QA Media', content: 'qa' } } } } };
const SENSOR = (n) => ({ entity_id: n, state: 'playing', attributes: { friendly_name: 'QA ' + n }, last_changed: '2026-11-04T08:00:00Z', context: {} });
const PLAYER = (n) => ({ entity_id: n, state: 'playing', attributes: { friendly_name: 'QA ' + n.slice(13) }, last_changed: '2026-11-04T08:00:00Z', context: {} });
const hass = { user: { id: 'A' }, states: { 'sensor.qa_game_a': SENSOR('sensor.qa_game_a'), 'sensor.qa_game_b': SENSOR('sensor.qa_game_b'), 'media_player.qa_e': PLAYER('media_player.qa_e'),  'media_player.qa_a': PLAYER('media_player.qa_a'), 'media_player.qa_b': PLAYER('media_player.qa_b'), 'media_player.qa_c': PLAYER('media_player.qa_c'), 'media_player.qa_d': PLAYER('media_player.qa_d') }, language: 'de', locale: { language: 'de' },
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

await realStep('real: a game row of a sensor hidden for this user opens nothing and no HA dialog',
  () => NPR._open({ kind: 'phone', card: noTile, list: [activity('g2', 'sensor.qa_game_b')] }, 'g2'),
  () => {
    assert.equal(opened.length, 0, 'no popup');
    assert.deepEqual(realMore, [], 'no HA dialog');
    assert.equal(made.filter((c) => c.cfg && c.cfg.entity === 'sensor.qa_game_b').length, 0, 'no game card built');
  });
await realStep('real: a visible game row builds its casora_game card with the entity',
  () => NPR._open({ kind: 'phone', card: noTile, list: [activity('g1', 'sensor.qa_game_a')] }, 'g1'),
  () => {
    const c = made.filter((x) => x.cfg && x.cfg.entity === 'sensor.qa_game_a').pop();
    assert.ok(c, 'the game card was built');
    assert.equal(c.cfg.template, 'casora_game', 'the game template');
    assert.equal(c.cfg.variables.game, 'Spiel', 'the title');
  });

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('np_player_popup_tap: all checks ok');
process.exit(0);
