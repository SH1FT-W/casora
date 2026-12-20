// @deckt: custom_components/casora/scripts/local/46-screensaver.js#wakeEntity,wakeExcept,wakeHeld,presenceMode,nearEntity,presenceOn,presenceOff,_screenOff,_roomEmpty,show,wakeScreen,wakePhase,wakeMsg,wakeEdge,screenSwitch,_screenOn,hide,nightSpot,nightHtml,wake,wakeNow,_wakeSync,vars
// Wake on presence (46-screensaver.js): a binary_sensor picked in the Studio (casora_screensaver_wake) ends the
// screensaver when it turns on. By day Home shows, at night (22–5) only a dimmed clock. One subscribe_entities
// subscription for that sensor, none while nothing is picked or on a phone; the outside API is
// window.casoraScreensaver.wake(reason).
//   node dev/unit/screensaver_wake.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SRC = read('custom_components/casora/scripts/local/46-screensaver.js');
let clock = Date.parse('2026-11-22T14:00:00');
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(clock); }
  static now() { return clock; }
}

// A small page: one dashboard (hui-root), a hass with a connection that records subscriptions.
const boot = ({ search = '?casora_saver=1', tablet = false, vars = {}, fully = null } = {}) => {
  const subs = [], calls = [], pushed = [], timers = [];
  const el = () => {
    const e = { style: {}, children: [], attrs: {}, isConnected: true, innerHTML: '', removed: false,
      appendChild(c) { e.children.push(c); return c; }, addEventListener() {}, setAttribute(k, v) { e.attrs[k] = v; },
      remove() { e.removed = true; }, querySelector: () => null, querySelectorAll: () => [], getRootNode: () => doc, firstElementChild: null };
    return e;
  };
  const conn = {
    subscribeMessage(cb, msg) {
      const s = { cb, msg, closed: false };
      subs.push(s);
      return Promise.resolve(() => { s.closed = true; });
    },
  };
  const hass = { states: { 'binary_sensor.hall_motion': { state: 'off', attributes: {} }, 'switch.tab_screen': { state: 'off', attributes: {} } },
    entities: { 'switch.tab_screen': { platform: 'fully_kiosk', translation_key: 'screen_on', area_id: 'hall' }, 'binary_sensor.hall_motion': { area_id: 'hall' } }, devices: {}, locale: { time_format: '24' }, themes: {},
    connection: conn, callService: (d, s, data) => { calls.push([d, s, data]); return Promise.resolve(); } };
  const cfg = { views: [{ path: 'home', cards: [{ variables: Object.assign({ casora_screensaver_kind: 'wort' }, vars) }] }, { path: 'kitchen', cards: [] }] };
  const rootEl = { isConnected: true, lovelace: { editMode: false, config: cfg } };
  const doc = { nodeType: 9, hidden: false, body: el(), head: el(), getElementById: () => null, createElement: el, addEventListener() {},
    querySelector: (t) => (t === 'hui-root' ? rootEl : t === 'home-assistant' ? { hass } : null), querySelectorAll: () => [] };
  const loc = { search, pathname: '/casora-dash/kitchen' };
  const win = { matchMedia: () => ({ matches: false }), addEventListener() {}, dispatchEvent() {}, casoraIsWallTablet: () => tablet };
  loadSaverClock(win);
  if (fully) win.fully = fully;
  win.document = doc;
  const box = { window: win, document: doc, console, Intl, Date: FakeDate, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, Promise,
    setInterval: (fn) => { timers.push(fn); return timers.length; }, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, location: loc,
    history: { pushState: (s, t, u) => { pushed.push(u); loc.pathname = u; } }, CustomEvent: class { constructor(type) { this.type = type; } } };
  vm.createContext(box);
  vm.runInContext(SRC, box);
  const loop = timers[timers.length - 1];
  return { S: win._casoraSaver, win, doc, cfg, hass, subs, calls, pushed, loop, loc };
};
const tick = () => new Promise((ok) => setImmediate(ok));

// Pure pieces.
{
  const { S } = boot({ search: '?casora_saver=0' });
  assert.equal(S.wakeEntity({}), '', 'nothing picked: off');
  assert.equal(S.wakeEntity({ casora_screensaver_wake: 'binary_sensor.hall_motion' }), 'binary_sensor.hall_motion');
  assert.equal(S.wakeEntity({ casora_screensaver_wake: 'light.hall' }), '', 'only binary sensors');
  assert.equal(S.wakeScreen({}), true, 'screen on by default');
  assert.equal(S.wakeScreen({ casora_screensaver_wake_screen: false }), false);
  assert.deepEqual([4, 5, 10, 11, 16, 17, 21, 22, 23, 0].map(S.wakePhase),
    ['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night', 'night']);
  const id = 'binary_sensor.hall_motion';
  assert.equal(S.wakeMsg({ a: { [id]: { s: 'off', a: {} } } }, id), 'off', 'first message: the current state');
  assert.equal(S.wakeMsg({ c: { [id]: { '+': { s: 'on', lc: 1 } } } }, id), 'on', 'a change');
  assert.equal(S.wakeMsg({ c: { [id]: { '+': { a: { x: 1 } } } } }, id), null, 'attributes only: no state');
  assert.equal(S.wakeMsg({ r: [id] }, id), 'unavailable');
  assert.equal(S.wakeMsg({ c: { 'binary_sensor.other': { '+': { s: 'on' } } } }, id), null);
  // Fully Kiosk's screen switch: the only one; with several the one in the sensor's area; none = leave it.
  const ent = (area, extra) => Object.assign({ platform: 'fully_kiosk', translation_key: 'screen_on', area_id: area }, extra);
  const st = { 'switch.a_screen': { state: 'off' }, 'switch.b_screen': { state: 'off' }, [id]: { state: 'off' } };
  assert.equal(S.screenSwitch({ entities: { 'switch.a_screen': ent('hall'), [id]: { area_id: 'hall' } }, states: st }, id), 'switch.a_screen');
  // Review 26.11.: the only Fully tablet in the house is not this tablet when the sensor hangs elsewhere (or nowhere).
  assert.equal(S.screenSwitch({ entities: { 'switch.a_screen': ent('hall') }, states: st }, id), null, 'sensor without a room: none');
  assert.equal(S.screenSwitch({ entities: { 'switch.a_screen': ent('hall'), [id]: { area_id: 'kitchen' } }, states: st }, id), null, 'the only one, other room: none');
  // Only a real off → on wakes, not unavailable/unknown → on, and not again within the gap.
  assert.equal(S.wakeEdge('off', 'on', 0, 1e9), true);
  assert.equal(S.wakeEdge('unavailable', 'on', 0, 1e9), false, 'unavailable → on (restart, dropout)');
  assert.equal(S.wakeEdge('unknown', 'on', 0, 1e9), false);
  assert.equal(S.wakeEdge(null, 'on', 0, 1e9), false, 'the first message');
  assert.equal(S.wakeEdge('on', 'on', 0, 1e9), false);
  assert.equal(S.wakeEdge('off', 'on', 1e9 - 10000, 1e9), false, 'flicker within the gap');
  assert.equal(S.wakeEdge('off', 'on', 1e9 - S.WAKE_GAP, 1e9), true, 'after the gap');
  assert.equal(S.screenSwitch({ entities: { 'switch.a_screen': ent('hall'), 'switch.b_screen': ent('kitchen'), [id]: { area_id: 'kitchen' } }, states: st }, id), 'switch.b_screen');
  assert.equal(S.screenSwitch({ entities: { 'switch.a_screen': ent('hall'), 'switch.b_screen': ent('kitchen') }, states: st }, id), null, 'several, none in the room: none');
  assert.equal(S.screenSwitch({ entities: { 'switch.a_screen': { platform: 'other' } }, states: st }, id), null, 'not Fully Kiosk');
  assert.equal(S.screenSwitch(null, id), null);
  // The night clock: the time only, dim; it moves every ten minutes, not between.
  const t0 = Date.parse('2026-11-22T23:00:00');
  const h = S.nightHtml(new Date(t0 + 7 * 60000), { locale: { time_format: '24' } });
  assert.match(h, />23:07</);
  assert.match(h, /opacity:\.3/);
  assert.deepEqual(S.nightSpot(t0), S.nightSpot(t0 + 9 * 60000), 'stands still within ten minutes');
  assert.notDeepEqual(S.nightSpot(t0), S.nightSpot(t0 + 10 * 60000), 'moves after ten');
  assert.equal(S.vars({ views: [{ cards: [{ variables: { casora_screensaver_wake: id, casora_screensaver_wake_screen: false } }] }] }).casora_screensaver_wake_screen, false);
}

// Nothing picked: no subscription at all (idle cost zero).
{
  const p = boot();
  p.loop(); p.loop();
  assert.equal(p.subs.length, 0, 'no pick, no subscription');
  assert.equal(typeof p.win.casoraScreensaver.wake, 'function', 'outside API');
  assert.equal(p.win.casoraScreensaver.wake('doorbell'), false, 'nothing on show');
}

// A phone (not a wall tablet, no ?casora_saver=1): never subscribes.
{
  const p = boot({ search: '', tablet: false, vars: { casora_screensaver_wake: 'binary_sensor.hall_motion' } });
  p.loop();
  assert.equal(p.subs.length, 0, 'phone: no subscription');
}

// A wall tablet with a pick: one subscription for that entity only; by day the saver ends and Home shows.
{
  const p = boot({ search: '', tablet: true, vars: { casora_screensaver_wake: 'binary_sensor.hall_motion' } });
  p.loop(); p.loop();
  await tick();
  assert.equal(p.subs.length, 1, 'exactly one subscription, also after more ticks');
  assert.deepEqual(JSON.parse(JSON.stringify(p.subs[0].msg)), { type: 'subscribe_entities', entity_ids: ['binary_sensor.hall_motion'] });
  const fire = (s) => p.subs[0].cb(s === 'a' ? { a: { 'binary_sensor.hall_motion': { s: 'on' } } } : { c: { 'binary_sensor.hall_motion': { '+': { s } } } });
  // The first message is the current state: on already, nothing wakes.
  p.S.show(p.cfg);
  fire('a');
  assert.equal(p.S.shown(), true, 'the current state wakes nothing');
  fire('off');
  fire('on');
  assert.equal(p.S.shown(), false, 'off → on ends the screensaver');
  assert.deepEqual([...p.pushed], ['/casora-dash/home'], 'and goes to Home');
  assert.deepEqual(JSON.parse(JSON.stringify(p.calls)), [['switch', 'turn_on', { entity_id: 'switch.tab_screen' }]], 'Fully Kiosk screen on');
  assert.equal(p.S._lastWake.reason, 'presence');
  // The sensor stays on: no new edge, nothing happens.
  fire('on');
  assert.equal(p.pushed.length, 1, 'on → on is no new wake');
  // Night: a dimmed clock instead of the dashboard.
  clock = Date.parse('2026-11-22T23:30:00');
  fire('off');
  fire('on');
  assert.equal(p.S.shown(), true, 'at night the night clock shows');
  p.loop();
  assert.equal(p.S.shown(), true, 'stays through the idle loop (no screensaver time needed)');
  fire('off'); fire('on');
  assert.equal(p.S.shown(), true, 'a second wake keeps the night clock');
  assert.equal(p.win.casoraScreensaver.wake('doorbell'), true, 'the outside wake ends it');
  assert.equal(p.S.shown(), false);
  // The pick goes: the subscription ends, nothing new.
  p.cfg.views[0].cards[0].variables.casora_screensaver_wake = '';
  p.loop();
  assert.equal(p.subs[0].closed, true, 'unsubscribed');
  assert.equal(p.subs.length, 1);
}

// The screen switch is left alone when the Studio switch is off.
{
  clock = Date.parse('2026-11-22T09:00:00');
  const p = boot({ search: '', tablet: true, vars: { casora_screensaver_wake: 'binary_sensor.hall_motion', casora_screensaver_wake_screen: false } });
  p.loop();
  await tick();
  p.S.show(p.cfg);
  p.subs[0].cb({ a: { 'binary_sensor.hall_motion': { s: 'off' } } });
  p.subs[0].cb({ c: { 'binary_sensor.hall_motion': { '+': { s: 'on' } } } });
  assert.equal(p.S.shown(), false, 'morning: woken');
  assert.equal(p.calls.length, 0, 'screen switch untouched');
}


// Review 26.11.: a tablet in use is left alone. No screensaver on show: only after the screensaver time untouched.
{
  clock = Date.parse('2026-11-23T10:00:00');
  const p = boot({ search: '', tablet: true, vars: { casora_screensaver: '5', casora_screensaver_wake: 'binary_sensor.hall_motion' } });
  p.loop();
  await tick();
  const fire = (s) => p.subs[0].cb({ c: { 'binary_sensor.hall_motion': { '+': { s } } } });
  p.subs[0].cb({ a: { 'binary_sensor.hall_motion': { s: 'off' } } });
  clock += 3 * 60000; // reading a recipe for three minutes, no touch
  fire('on');
  assert.deepEqual([...p.pushed], [], 'in use (3 of 5 minutes): stays on the recipe');
  assert.equal(p.S.shown(), false);
  assert.equal(p.calls.length, 0, 'no screen switch either');
  clock += 3 * 60000; fire('off'); fire('on');
  assert.deepEqual([...p.pushed], ['/casora-dash/home'], 'idle past the screensaver time: Home');
  // A camera's live picture opened from the screensaver: the viewer's own motion does not close it.
  clock += 60000;
  p.S.show(p.cfg);
  const lyr = p.doc.body.children[p.doc.body.children.length - 1];
  let closed = 0;
  lyr._close = () => { closed++; };
  fire('off'); fire('on');
  assert.equal(p.S.shown(), true, 'live camera: the screensaver stays');
  assert.equal(closed, 0, 'and the camera stays open');
  lyr._close = null;
  clock += 60000; fire('off'); fire('on');
  assert.equal(p.S.shown(), false, 'without the camera it wakes');
  // unavailable → on (HA restart, dropout) and a flicker within the gap wake nothing.
  clock += 60000;
  p.S.show(p.cfg);
  fire('unavailable'); fire('on');
  assert.equal(p.S.shown(), true, 'unavailable → on: no wake');
  fire('off'); fire('on');
  assert.equal(p.S.shown(), false, 'a real off → on wakes');
  p.S.show(p.cfg);
  clock += 5000; fire('off'); fire('on');
  assert.equal(p.S.shown(), true, 'again within 30 s: no wake');
}

// Review 26.11.: at night a Fully Kiosk screen is only switched on dimmed; its brightness comes back afterwards.
{
  clock = Date.parse('2026-11-23T23:10:00');
  const log = [];
  let bright = 180;
  const fully = { turnScreenOn: () => log.push('on'), getScreenBrightness: () => bright, setScreenBrightness: (b) => { bright = b; log.push('b' + b); } };
  const p = boot({ search: '', tablet: true, vars: { casora_screensaver_wake: 'binary_sensor.hall_motion' }, fully });
  p.S.show(p.cfg);
  assert.equal(p.S.wakeNow(new Date(clock)), 'night');
  assert.deepEqual(log, ['b8', 'on'], 'dimmed first, then on');
  assert.equal(p.calls.length, 0, 'no service call on the device itself');
  p.S.hide();
  assert.equal(bright, 180, 'brightness back after the night clock');
  // Fully without brightness calls: the screen stays as it is at night.
  const log2 = [];
  const q = boot({ search: '', tablet: true, vars: { casora_screensaver_wake: 'binary_sensor.hall_motion' }, fully: { turnScreenOn: () => log2.push('on') } });
  q.S.show(q.cfg);
  q.S.wakeNow(new Date(clock));
  assert.deepEqual(log2, [], 'cannot dim: not switched on');
  assert.equal(q.S.shown(), true, 'the night clock still shows');
  // Only the integration's switch: at night it stays off (a full backlight is no night clock); by day it goes on.
  const r = boot({ search: '', tablet: true, vars: { casora_screensaver_wake: 'binary_sensor.hall_motion' } });
  r.S.show(r.cfg);
  r.S.wakeNow(new Date(clock));
  assert.equal(r.calls.length, 0, 'night: switch left off');
  r.S._screenOn(r.hass, 'binary_sensor.hall_motion', false);
  assert.deepEqual(JSON.parse(JSON.stringify(r.calls)), [['switch', 'turn_on', { entity_id: 'switch.tab_screen' }]], 'day: switch on');
}
// „Not when“ (casora_screensaver_wake_except): while the picked player plays or the switch is on, the sensor wakes
// nothing (a film in the living room); once it stops, the sensor wakes again.
{
  const { S } = boot({ search: '?casora_saver=0' });
  assert.equal(S.wakeExcept({}), '', 'nothing picked: always wake');
  assert.equal(S.wakeExcept({ casora_screensaver_wake_except: 'media_player.living_tv' }), 'media_player.living_tv');
  assert.equal(S.wakeExcept({ casora_screensaver_wake_except: 'input_boolean.cinema' }), 'input_boolean.cinema');
  assert.equal(S.wakeExcept({ casora_screensaver_wake_except: 'light.hall' }), '', 'only players and switches');
  assert.deepEqual(['playing', 'paused', 'buffering', 'on', 'idle', 'standby', 'off', 'unavailable'].map((s) => S.wakeHeld('media_player.tv', { state: s })),
    [true, true, true, true, false, false, false, false]);
  assert.deepEqual(['on', 'off', 'unavailable'].map((s) => S.wakeHeld('switch.cinema', { state: s })), [true, false, false]);
  assert.equal(S.wakeHeld('switch.cinema', undefined), false, 'entity gone: wake as usual');
  assert.equal(S.vars({ views: [{ cards: [{ variables: { casora_screensaver_wake_except: 'media_player.living_tv' } }] }] }).casora_screensaver_wake_except, 'media_player.living_tv');
}
{
  clock = Date.parse('2026-11-22T20:30:00');
  const p = boot({ search: '', tablet: true, vars: { casora_screensaver_wake: 'binary_sensor.hall_motion', casora_screensaver_wake_except: 'media_player.living_tv' } });
  p.hass.states['media_player.living_tv'] = { state: 'playing', attributes: {} };
  p.loop();
  await tick();
  const fire = (s) => p.subs[0].cb({ c: { 'binary_sensor.hall_motion': { '+': { s } } } });
  p.subs[0].cb({ a: { 'binary_sensor.hall_motion': { s: 'off' } } });
  p.S.show(p.cfg);
  fire('on');
  assert.equal(p.S.shown(), true, 'the film plays: the screensaver stays');
  assert.equal(p.calls.length, 0, 'and the screen is not switched on');
  assert.equal(p.pushed.length, 0, 'no jump to Home');
  p.hass.states['media_player.living_tv'] = { state: 'off', attributes: {} };
  clock += 10 * 60000;
  fire('off'); fire('on');
  assert.equal(p.S.shown(), false, 'TV off: the sensor wakes again');
}
// „When someone is in the room“ = „Show the screensaver“ (casora_screensaver_presence 'saver'): the room sensor brings
// the screensaver instead of the dashboard, nobody in the room makes the display dark (Fully: screen off), the near
// sensor (or a touch) shows the dashboard, and when the time is up in an empty room the display goes dark, not the saver.
{
  const { S } = boot({ search: '?casora_saver=0' });
  const W = 'binary_sensor.hall_motion';
  assert.equal(S.presenceMode({ casora_screensaver_wake: W }), false, 'default: the sensor wakes the dashboard');
  assert.equal(S.presenceMode({ casora_screensaver_presence: 'saver' }), false, 'no room sensor: off');
  assert.equal(S.presenceMode({ casora_screensaver_wake: W, casora_screensaver_presence: 'saver' }), true);
  assert.equal(S.nearEntity({ casora_screensaver_wake: W, casora_screensaver_near: 'binary_sensor.tab_cam' }), '', 'near only in that mode');
  assert.equal(S.nearEntity({ casora_screensaver_wake: W, casora_screensaver_presence: 'saver', casora_screensaver_near: 'binary_sensor.tab_cam' }), 'binary_sensor.tab_cam');
  assert.equal(S.nearEntity({ casora_screensaver_wake: W, casora_screensaver_presence: 'saver', casora_screensaver_near: 'camera.x' }), '');
}
{
  clock = Date.parse('2026-11-24T10:00:00');
  const screen = [];
  const fully = { turnScreenOn: () => screen.push('on'), turnScreenOff: (keep) => screen.push('off:' + keep) };
  const W = 'binary_sensor.hall_motion', N = 'binary_sensor.tab_cam';
  const p = boot({ search: '', tablet: true, fully, vars: { casora_screensaver: '5', casora_screensaver_wake: W, casora_screensaver_presence: 'saver', casora_screensaver_near: N } });
  const top = () => p.doc.body.children.filter((c) => !c.removed).slice(-1)[0];
  p.loop();
  await tick();
  assert.deepEqual(JSON.parse(JSON.stringify(p.subs[0].msg)), { type: 'subscribe_entities', entity_ids: [W, N] }, 'one subscription for both');
  const fire = (id, s) => p.subs[0].cb({ c: { [id]: { '+': { s } } } });
  p.subs[0].cb({ a: { [W]: { s: 'off' }, [N]: { s: 'off' } } });
  assert.equal(p.S.shown(), false, 'the first message changes nothing');
  clock += 10 * 60000; // nobody touched it for longer than the screensaver time
  fire(W, 'on');
  assert.equal(p.S.shown(), true, 'someone in the room: the screensaver');
  assert.notEqual(top()._dark, true, 'not the dark display');
  assert.equal(p.pushed.length, 0, 'no jump to the dashboard');
  assert.deepEqual(screen, ['on'], 'screen on');
  fire(N, 'on');
  assert.equal(p.S.shown(), false, 'close to the tablet: the screensaver ends');
  assert.deepEqual([...p.pushed], ['/casora-dash/home'], 'and Home shows');
  p.S.hide(); // the fade is over
  fire(W, 'off');
  assert.equal(p.S.shown(), true, 'nobody in the room: dark');
  assert.equal(top()._dark, true, 'the black layer');
  assert.deepEqual(screen, ['on', 'on', 'off:true'], 'Fully: screen off, kept running');
  clock += 60000;
  fire(W, 'on');
  assert.equal(p.S.shown(), true);
  assert.notEqual(top()._dark, true, 'back in the room: the screensaver again, not black');
  // The time is up while the dashboard shows: room empty → dark, someone there → the screensaver.
  p.S.hide();
  fire(W, 'off');
  p.S.hide();
  clock += 6 * 60000;
  p.loop();
  assert.equal(top()._dark, true, 'time up in an empty room: dark');
  p.S.hide();
  clock += 60000;
  fire(W, 'on');
  p.S.hide();
  clock += 6 * 60000;
  p.loop();
  assert.equal(p.S.shown(), true);
  assert.notEqual(top()._dark, true, 'time up with someone there: the screensaver');
}
console.log('screensaver_wake: ok');
