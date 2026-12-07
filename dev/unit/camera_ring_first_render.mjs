// @deckt: dashboards/casora/button_card_templates.json#casora_camera, custom_components/casora/scripts/casora-core.js#casoraCameraAlert
// Regression: the plain camera tile (no listed triggers) must show "Hat geklingelt" for a short press of a Reolink-style
// doorbell sensor even when the first render had no entity registry (hass.entities) or no doorbell rule yet. button-card
// redraws only for monitored states, and the bell is read only once the registry and the rule are there, so the helper
// asks for one redraw when they arrive. Without that redraw a press in the first seconds is missed until the next
// picture refresh (default 10 s) or, with refresh "Never", until the next minute tick.
// The fake button-card host follows the installed button-card: states is a proxy that monitors every dotted key read,
// a new hass redraws only when a monitored state changed identity. Timers (picture refresh, the helper's poll) run on
// a small clock in the order of their due times.
//   node dev/unit/camera_ring_first_render.mjs
import assert from 'node:assert/strict';
import { loadCameraAlert } from './_detection_rule.mjs';
import fs from 'node:fs';

const templates = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url)));
const finderSrc = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/00-finder.js', import.meta.url), 'utf8');
globalThis.window = globalThis;
globalThis.document = { documentElement: {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });

const CAM = 'camera.testgarten_view';
const BELL = 'binary_sensor.testbinklingel_ding';
const TIME = 'sensor.time';
const REG = {
  [CAM]: { device_id: 'dev_cam' },
  [BELL]: { device_id: 'dev_cam', platform: 'reolink', translation_key: 'visitor' },
};
const RING = 'Hat geklingelt';
const T0 = Date.parse('2026-01-01T12:00:00Z');
let now = T0;
Date.now = () => now;

const timers = new Map();
let timerId = 1;
globalThis.setInterval = (fn, ms) => { const id = timerId++; timers.set(id, { at: now + ms, every: ms, fn }); return id; };
globalThis.clearInterval = (id) => { timers.delete(id); };
globalThis.setTimeout = (fn, ms) => { const id = timerId++; timers.set(id, { at: now + ms, every: 0, fn }); return id; };
globalThis.clearTimeout = (id) => { timers.delete(id); };

const stateDisplay = templates.casora_camera.state_display.trim().slice(3, -3);
const render = new Function('hass', 'states', 'entity', 'variables', stateDisplay);

// A fresh page: the helper is global; the doorbell rule comes from the finder, now or at a later time (ruleAt).
const freshPage = (withRule) => {
  for (const k of ['casoraCameraAlert', '_casoraListedCameraAlerts', 'casoraIsDoorbell', 'casoraIsReolinkVisitor', 'casoraDevice', 'casoraDeviceEntities', 'casoraRings']) delete window[k];
  window.CASORA_SETTINGS = { cameras: [] };
  timers.clear();
  loadCameraAlert();
  if (withRule) new Function(finderSrc)();
};

// The fake card: the states proxy monitors what the template reads, a new hass redraws only for a changed monitored state.
class FakeButtonCard {
  constructor(refreshS) {
    this.refreshS = refreshS;
    this.monitored = [CAM];
    this.hass = null;
    this._hass = null;
    this.pHass = null;
    this.text = null;
    this.renders = 0;
    this.controller = null;
    this.isConnected = true;
    this._hcPic = true;
    this._hcAt = now;
    this.pStates = new Proxy({}, {
      get: (_, key) => {
        if (typeof key === 'string' && key.includes('.') && !this.monitored.includes(key)) this.monitored.push(key);
        return this.hass?.states?.[key];
      },
    });
  }
  addController(controller) { this.controller = controller; }
  requestUpdate() { this.draw(); }
  setHass(hass) {
    const old = this.hass;
    this.hass = hass;
    this._hass = hass;
    this.pHass = { ...hass, states: this.pStates };
    if (!old || this.monitored.some((id) => old.states[id] !== hass.states[id])) this.draw();
  }
  draw() {
    this.renders++;
    this.text = render.call(this, this.pHass, this.pStates, this.hass.states[CAM], { alert_window_minutes: 5, refresh_s: this.refreshS });
  }
}

const iso = (t) => new Date(t).toISOString();
const bell = (on, t) => ({ entity_id: BELL, state: on ? 'on' : 'off', last_changed: iso(t), attributes: {} });
const time = (hhmm) => ({ entity_id: TIME, state: hhmm, attributes: {} });
const next = (prev, patch = {}, extra = {}) => ({ ...prev, ...extra, states: { ...prev.states, ...patch } });

// One page load at T0 (times in seconds after load). registryAt: when hass.entities arrives (0 = at the first render).
// ruleAt: when the doorbell rule arrives (0 = at page start). The bell is pressed at pressStart for pressDur seconds.
// sensor.time ticks at 60 s; the picture refresh runs every refreshS seconds (0 = Never), its fetch lands 0.5 s after each tick.
// Returns the time at which the tile first showed the ring after the press started, or null.
function runPage({ registryAt = 0, ruleAt = 0, pressStart, pressDur = 3, refreshS = 10 }) {
  freshPage(ruleAt === 0);
  const card = new FakeButtonCard(refreshS);
  const base = { states: { [CAM]: { entity_id: CAM, state: 'idle', attributes: {} }, [BELL]: bell(false, T0 - 3600 * 1000), [TIME]: time('12:00') } };
  let h = registryAt === 0 ? { ...base, entities: REG } : base;
  now = T0;
  card.setHass(h);
  const ev = [];
  if (registryAt > 0) ev.push({ t: registryAt * 1000, fn: () => { h = next(h, {}, { entities: REG }); card.setHass(h); } });
  if (ruleAt > 0) ev.push({ t: ruleAt * 1000, fn: () => new Function(finderSrc)() });
  ev.push({ t: pressStart * 1000, fn: () => { h = next(h, { [BELL]: bell(true, now) }); card.setHass(h); } });
  ev.push({ t: (pressStart + pressDur) * 1000, fn: () => { h = next(h, { [BELL]: bell(false, now) }); card.setHass(h); } });
  ev.push({ t: 60000, fn: () => { h = next(h, { [TIME]: time('12:01') }); card.setHass(h); } });
  if (refreshS > 0) for (let k = 1; k * refreshS * 1000 <= 70000; k++) ev.push({ t: k * refreshS * 1000 + 500, fn: () => card.draw() });
  ev.sort((a, b) => a.t - b.t);

  let shownAt = null;
  const check = () => {
    if (shownAt === null && now - T0 >= pressStart * 1000 && card.text === RING) shownAt = (now - T0) / 1000;
  };
  let i = 0;
  for (;;) {
    // Next due item: a scripted event, or a timer of the helper or the refresh (the earliest; events first on a tie).
    let due = null;
    for (const [id, t] of timers) if (!due || t.at < due.t.at) due = { id, t };
    const scripted = ev[i];
    if (scripted && (!due || scripted.t <= due.t.at - T0)) {
      i++;
      now = T0 + scripted.t;
      scripted.fn();
    } else if (due && due.t.at - T0 <= 70000) {
      now = due.t.at;
      if (due.t.every) due.t.at += due.t.every;
      else timers.delete(due.id);
      due.t.fn();
    } else {
      break;
    }
    check();
  }
  return shownAt;
}

const rows = [
  { name: '3 s press at +2 s, registry at +1 s, refresh 10 s', o: { registryAt: 1, pressStart: 2 }, want: true },
  { name: '3 s press at +5 s, registry at +1 s, refresh 10 s', o: { registryAt: 1, pressStart: 5 }, want: true },
  { name: '3 s press at +20 s, registry at +1 s, refresh Never', o: { registryAt: 1, pressStart: 20, refreshS: 0 }, want: true },
  { name: '3 s press at +2 s, doorbell rule at +1 s', o: { ruleAt: 1, pressStart: 2 }, want: true },
  { name: 'control: registry at first render, 3 s press at +2 s', o: { pressStart: 2 }, want: true },
  { name: 'control: registry at +1 s, 3 s press at +20 s (after the first refresh)', o: { registryAt: 1, pressStart: 20 }, want: true },
];

console.log('Row                                                                  Result');
const failed = [];
for (const r of rows) {
  const shown = runPage(r.o);
  const result = shown === null ? 'missed' : `shown at +${shown} s`;
  console.log(`${r.name.padEnd(70)}  ${result}`);
  if ((shown !== null) !== r.want) failed.push(r.name);
}
// Wait rows: a plain tile that renders before the registry or the doorbell rule is there waits for them with one poll
// timer per card, kept by the card's controller. Driven directly: timers, redraws and the controller calls.
const RING_POLL = 500;
const ringTimers = () => [...timers.values()].filter((t) => t.every === RING_POLL).length;
const advance = (toMs) => {
  for (;;) {
    let due = null;
    for (const [id, t] of timers) if (t.at - T0 <= toMs && (!due || t.at < due.t.at)) due = { id, t };
    if (!due) break;
    now = due.t.at;
    if (due.t.every) due.t.at += due.t.every;
    else timers.delete(due.id);
    due.t.fn();
  }
  now = T0 + toMs;
};
// A card that has rendered once: no entities when entities is null, otherwise the given registry.
const waitCard = (entities, withRule = true) => {
  freshPage(withRule);
  const card = new FakeButtonCard(10);
  now = T0;
  const base = { states: { [CAM]: { entity_id: CAM, state: 'idle', attributes: {} }, [BELL]: bell(false, T0 - 3600 * 1000), [TIME]: time('12:00') } };
  card.setHass(entities ? { ...base, entities } : base);
  return card;
};
const expectWait = (name, ok, detail = '') => {
  console.log(`${name.padEnd(70)}  ${ok ? 'ok' : `FAIL ${detail}`}`);
  if (!ok) failed.push(name);
};

{
  const card = waitCard(null, false);
  const r0 = card.renders;
  advance(70000);
  expectWait('rule never arrives: no timer and no redraw after the cap', ringTimers() === 0 && card.renders === r0, `timers ${ringTimers()}, redraws ${card.renders - r0}`);
}
{
  const card = waitCard(null, true);
  const r0 = card.renders;
  advance(70000);
  expectWait('registry never arrives: no timer and no redraw after the cap', ringTimers() === 0 && card.renders === r0, `timers ${ringTimers()}, redraws ${card.renders - r0}`);
}
{
  const card = waitCard({}, true);
  advance(5000);
  const waiting = ringTimers() === 1;
  const r0 = card.renders;
  card.setHass({ ...card.hass, entities: REG });
  advance(5500);
  expectWait('empty registry keeps waiting, then one redraw when the camera is listed', waiting && ringTimers() === 0 && card.renders - r0 === 1, `waiting ${waiting}, timers ${ringTimers()}, redraws ${card.renders - r0}`);
}
{
  const card = waitCard({ [BELL]: REG[BELL] }, true);
  advance(5000);
  expectWait('partial registry without the camera keeps waiting', ringTimers() === 1, `timers ${ringTimers()}`);
}
{
  const card = waitCard(null, true);
  for (let i = 0; i < 100; i++) card.draw();
  expectWait('100 renders while waiting: one timer per card', ringTimers() === 1, `timers ${ringTimers()}`);
}
{
  const card = waitCard(null, true);
  const r0 = card.renders;
  card.isConnected = false;
  card.controller.hostDisconnected();
  const timersAtOnce = ringTimers();
  advance(5000);
  expectWait('disconnect: timer gone at once, no redraw', timersAtOnce === 0 && ringTimers() === 0 && card.renders === r0, `timers ${timersAtOnce}, redraws ${card.renders - r0}`);
}
{
  const card = waitCard(null, true);
  card.isConnected = false;
  card.controller.hostDisconnected();
  card.isConnected = true;
  card.controller.hostConnected();
  advance(1000);
  expectWait('reconnect while still missing: re-armed once', ringTimers() === 1, `timers ${ringTimers()}`);
}
{
  const card = waitCard(null, false);
  advance(70000);
  card.isConnected = false;
  card.controller.hostDisconnected();
  card.isConnected = true;
  card.controller.hostConnected();
  advance(5000);
  expectWait('after the cap, reconnect does not re-arm', ringTimers() === 0, `timers ${ringTimers()}`);
}
{
  // The cap counts the waiting time in total: a disconnect and reconnect does not start another 60 s.
  const card = waitCard(null, true);
  advance(50000);
  card.isConnected = false;
  card.controller.hostDisconnected();
  card.isConnected = true;
  card.controller.hostConnected();
  advance(61000);
  expectWait('disconnect at 50 s, reconnect: gives up at 60 s in total', ringTimers() === 0, `timers ${ringTimers()}`);
}
{
  // A listed-trigger caller passes no ringOnly: the card's controller never arms the wait.
  const card = new FakeButtonCard(10);
  freshPage(true);
  const base = { states: { [CAM]: { entity_id: CAM, state: 'idle', attributes: {} }, [BELL]: bell(false, T0 - 3600 * 1000), [TIME]: time('12:00') } };
  card.hass = base; card._hass = base; card.pHass = { ...base, states: card.pStates };
  window.casoraCameraAlert(card.pHass, card.pStates, [CAM], 5, card);
  expectWait('listed-trigger caller (no ringOnly): no wait timer', ringTimers() === 0, `timers ${ringTimers()}`);
}
{
  // The cameras group calls the helper without a card.
  freshPage(true);
  const base = { states: { [CAM]: { entity_id: CAM, state: 'idle', attributes: {} }, [BELL]: bell(false, T0 - 3600 * 1000), [TIME]: time('12:00') } };
  window.casoraCameraAlert({}, base.states, [CAM], 5);
  expectWait('cameras group call (no card): no wait timer', ringTimers() === 0, `timers ${ringTimers()}`);
}
assert.deepEqual(failed, [], 'rows that do not match the expected result');
console.log('ok');
