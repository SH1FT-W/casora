// @deckt: custom_components/casora/scripts/local/46-screensaver.js#openCam,_openCam,camHold,camHeld,hold,held,hide,mount,html
// Cameras screensaver: the Live picture says how to get back (pill "Zurück zu den Kameras"), the Cameras head says
// where a tap leads, and in mix mode the Cameras screensaver stays on show while a Live picture is open and for 60 s
// after it closes (its own slot: a held music player is not touched). All entities invented.
//   node dev/unit/screensaver_live_close.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SRC = read('custom_components/casora/scripts/local/46-screensaver.js');
const TURN = 300000; // a mix turn: five minutes on the wall clock
let clock = 1000 * TURN;
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(clock); }
  static now() { return clock; }
}
const el = () => {
  const e = { style: {}, children: [], attrs: {}, isConnected: true, innerHTML: '', className: '', removed: false,
    appendChild(c) { e.children.push(c); return c; }, addEventListener() {}, setAttribute(k, v) { e.attrs[k] = v; },
    remove() { e.removed = true; }, querySelector: () => null, querySelectorAll: () => [], getRootNode: () => doc, firstElementChild: null };
  return e;
};
const hass = { states: {
  'camera.example_door': { state: 'idle', attributes: { friendly_name: 'Door', entity_picture: '/p/door?token=x' } },
  'camera.example_yard': { state: 'idle', attributes: { friendly_name: 'Yard', entity_picture: '/p/yard?token=x' } } },
  entities: {}, devices: {}, locale: { time_format: '24' }, themes: {} };
const rootEl = { isConnected: true, lovelace: { editMode: false, config: { views: [{ path: 'home', cards: [{ variables: { casora_screensaver_kind: 'mix' } }] }] } } };
const doc = { nodeType: 9, hidden: false, body: el(), head: el(), getElementById: () => null, createElement: el, addEventListener() {},
  querySelector: (t) => (t === 'hui-root' ? rootEl : t === 'home-assistant' ? { hass } : null), querySelectorAll: () => [] };
const win = { matchMedia: () => ({ matches: false }), addEventListener() {}, dispatchEvent() {}, casoraIsWallTablet: () => false };
loadSaverClock(win);
win.document = doc;
const box = { window: win, document: doc, console, Intl, Date: FakeDate, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, Promise,
  setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, location: { search: '?casora_saver=1', pathname: '/home' },
  history: { pushState() {} }, CustomEvent: class { constructor(type) { this.type = type; } } };
vm.createContext(box);
vm.runInContext(SRC, box);
const S = win._casoraSaver;

// The Cameras head: where a tap on a camera and a tap elsewhere lead.
const cams = S.cameras(hass);
const h = S.html('kameras', S.context({ hass, now: new Date(clock), vars: {}, kind: 'kameras', cams }));
assert.ok(h.includes('Kamera antippen für das Livebild, woanders für das Dashboard'), 'cameras head: the new subline');
assert.ok(!h.includes('Tippen für das Livebild'), 'cameras head: the old subline is gone');

// The Live picture: a pill at the bottom with the back chevron and the German text (translated by the window layer,
// so it must not carry data-no-i18n); the name pill stays untranslated (an entity name).
S.show({ views: [] }, false);
const layer = doc.body.children[doc.body.children.length - 1];
S._openCam('camera.example_door');
const cam = layer.children[layer.children.length - 1];
const back = cam.children.find((c) => /cs-sv-back/.test(c.className));
assert.ok(back, 'live picture: the back pill exists');
assert.ok(/mdi:chevron-left/.test(back.innerHTML) && back.innerHTML.includes('Zurück zu den Kameras'), 'pill: chevron and text');
assert.ok(!('data-no-i18n' in back.attrs), 'pill: translated like any text');
assert.ok('data-no-i18n' in cam.children.find((c) => /cs-sv-cn/.test(c.className)).attrs, 'name pill: still left alone');
assert.equal(cam.attrs['data-sv-act'], 'close', 'a tap anywhere on the box still closes it');
cam._close();
S.camHold(null);

// The camera hold in mix mode: the alternation over wort (even turns) and kameras (odd turns).
const vars = { casora_screensaver_mix: ['wort', 'kameras'] };
const kindAt = (t) => { clock = t; const host = { ...el(), isConnected: true };
  const live = S.mount(host, 'mix', { kind: () => 'mix', context: () => ({ hass, now: new Date(t), vars }) }); const k = live.kind; live.destroy(); return k; };
const turn = 1001 * TURN; // odd: kameras
const next = turn + TURN; // even: wort
assert.equal(kindAt(turn + 100000), 'kameras');
assert.equal(kindAt(next + 1000), 'wort', 'no hold: the turn changes');
// A music hold set before stays as it is.
S.hold('media_player.example_room', turn);
const music = S.held(turn + 1);
assert.equal(music, 'media_player.example_room');
// The Live picture opens at 4:50 into the turn and closes at 4:55.
clock = turn + 290000; S.camHold(true, clock);
assert.equal(kindAt(next + 30000), 'kameras', 'open across the turn change: still the Cameras screensaver');
S.camHold(false, turn + 295000);
assert.equal(kindAt(turn + 295000 + 59000), 'kameras', '59 s after closing: still the Cameras screensaver');
assert.equal(kindAt(turn + 295000 + 61000), 'wort', 'after the hold: the alternation goes on');
assert.equal(S.held(turn + 2), music, 'the music hold is untouched');
// Hiding the screensaver lets the camera hold go.
S.camHold(true, next);
S.hide();
assert.equal(S.camHeld(next + 1000), false, 'hide: no hold left');
console.log('screensaver_live_close: ok');
