// Weich-Wiedergabe: a tap on an active player opens its Player popup on Home (room card), on the phone and in the
// wave menu, through the call that opens a device's own popup, without looking for a visible tile first.
//   node dev/unit/np_player_popup_tap.mjs
// Checks without a browser, through the seam window._casoraNPSoft._open (09-weich-wiedergabe.js): (1) a media player
// opens through window._casoraNotifyOpenViaCard(entity, done, null, noTile) on Home, phone and wave menu, also when a
// hidden tile exists (its tap is not used); (2) done(false) falls back to the HA dialog, done(true) (a player hidden for
// this user, the guard answered) opens nothing; (3) an activity row (game, Discord, PSN) keeps what it opened before: its
// hidden tile on Home, the now-playing primary popup on the phone.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../../custom_components/casora/scripts/', import.meta.url);
const win = { addEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false }) };
const ctx = vm.createContext({ window: win, document: {}, setTimeout: () => 0, setInterval: () => 0, clearInterval() {},
  requestAnimationFrame() {}, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, console });
win.window = win;
vm.runInContext(fs.readFileSync(new URL('local/09-weich-wiedergabe.js', root), 'utf8'), ctx);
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

step('home: a hidden player (done(true)) opens nothing', () => {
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

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('np_player_popup_tap: all checks ok');
