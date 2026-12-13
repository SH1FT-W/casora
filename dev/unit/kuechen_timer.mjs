// Kitchen timer (tile casora_kitchen_timer, 54-kuechen-timer.js): durations, which timer leads (finished first, then
// the soonest end, paused after running), the tile's word, „Fertig“ only for 15 minutes and until „OK“ (on every device:
// the shared list casora/notify_hidden), adding time with timer.change only where HA allows it (2026.12, or within the
// duration), the bell's rows, the screensaver plate, the dial's draft, when a finish may wake the dashboard and sound.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './lib/core_clock.mjs';

const LOCAL = new URL('../../custom_components/casora/scripts/local/', import.meta.url).pathname;
const store = {};
const win = {};
const box = { window: win, console, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
vm.createContext(box);
vm.runInContext(fs.readFileSync(LOCAL + '54-kuechen-timer.js', 'utf8'), box);
const K = win._casoraKitchenTimer;
loadSaverClock(win);   // the real casoraUse12

// „Fertig um“ follows the profile: 12 → "2:30 PM", 24 → "14:30".
const t1430 = new Date(2026, 11, 8, 14, 30).getTime();
assert.equal(K.clock(t1430, { locale: { time_format: '12' } }), '2:30 PM');
assert.equal(K.clock(t1430, { locale: { time_format: '24' } }), '14:30');

// parse / hms / fmt
assert.equal(K.parse('0:10:00'), 600000);
assert.equal(K.parse('1:04:12'), 3852000);
assert.equal(K.parse('1 day, 0:05:00'), 86700000);
assert.equal(K.parse('0:00:05.250000'), 5000);
assert.equal(K.parse(''), null);
assert.equal(K.parse('abc'), null);
assert.equal(K.hms(270000), '0:04:30');
assert.equal(K.hms(3852000), '1:04:12');
assert.equal(K.fmt(252000), '4:12');
assert.equal(K.fmt(251001), '4:12', 'rounds up: 0:00 only at the end');
assert.equal(K.fmt(3852000), '1:04:12');
assert.equal(K.fmt(-5), '0:00');

const NOW = Date.parse('2026-12-08T18:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
const active = (leftMs, dur, name) => ({ state: 'active', last_changed: iso(NOW - 1000),
  attributes: { friendly_name: name, duration: dur, remaining: dur, finishes_at: iso(NOW + leftMs), last_transition: 'started' } });
const paused = (rem, dur, name) => ({ state: 'paused', last_changed: iso(NOW - 1000), attributes: { friendly_name: name, duration: dur, remaining: rem } });
const idle = (dur, name, tr, agoMs) => ({ state: 'idle', last_changed: iso(NOW - (agoMs || 0)),
  attributes: { friendly_name: name, duration: dur, remaining: dur, last_transition: tr || 'cancelled' } });
const H = (states, extra) => Object.assign({ states, entities: {}, config: { version: '2026.11.0' } }, extra || {});

// Nothing: no timers / all idle.
let sc = K.scan(H({}), null, NOW);
assert.equal(K.tileState(sc), 'Kein Timer');
assert.equal(K.active(sc), false);
sc = K.scan(H({ 'timer.pasta': idle('0:10:00', 'Pasta') }), null, NOW);
assert.equal(K.tileState(sc), 'Bereit');
assert.equal(sc.lead, null);
assert.equal(K.target(sc).id, 'timer.pasta', 'a new timer starts on the first idle helper');
assert.equal(K.saverHtml(sc), '', 'no plate over the screensaver when nothing runs');

// Two running, one paused: the soonest end leads, paused last; +N counts the rest.
const run = {
  'timer.pasta': active(600000, '0:12:00', 'Pasta'),
  'timer.eggs': active(252000, '0:04:30', 'Eggs'),
  'timer.rice': paused('0:02:00', '0:15:00', 'Rice'),
  'timer.tea': idle('0:03:00', 'Tea'),
};
sc = K.scan(H(run), null, NOW);
assert.deepEqual([...sc.running.map((x) => x.id)], ['timer.eggs', 'timer.pasta', 'timer.rice']);
assert.equal(sc.lead.id, 'timer.eggs');
assert.equal(sc.lead.left, 252000);
assert.equal(sc.lead.end, NOW + 252000);
assert.equal(K.tileState(sc), '4:12 +2');
assert.equal(K.tileName(sc), 'Eggs');
assert.equal(K.active(sc), true);
assert.ok(Math.abs(K.share(sc.lead, NOW) - 252 / 270) < 1e-9);
assert.match(K.tileHtml(sc), /<casora-countdown[^>]*data-end="\d+"[^>]*>4:12<\/casora-countdown>/);
assert.match(K.ringHtml(sc), /stroke-dasharray:93\.33 100/);
assert.match(K.saverHtml(sc), /Eggs.*4:12.*\+2/);

// Only the Studio's list counts when there is one.
sc = K.scan(H(run), { timers: ['timer.rice', 'timer.gone'] }, NOW);
assert.deepEqual([...sc.all.map((x) => x.id)], ['timer.rice']);
assert.equal(K.tileState(sc), 'Pausiert · 2:00');
// Hidden helpers stay out.
sc = K.scan(H(run, { entities: { 'timer.eggs': { hidden: true } } }), null, NOW);
assert.equal(sc.lead.id, 'timer.pasta');

// #381: the screensaver plate, the bell and „Fertig“ follow what the open dashboard's tiles list, not every helper.
{
  const tile = (timers) => ({ type: 'custom:button-card', template: ['casora_kitchen_timer'], ...(timers ? { variables: { timers } } : {}) });
  const dash = (...cards) => ({ views: [{ cards: [{ type: 'grid', cards }] }], button_card_templates: { x: tile(['timer.no']) } });
  const list = (cfg) => { const v = K.dashVars(cfg); return v && [...v.timers]; };
  assert.deepEqual(list(dash(tile(['timer.eggs']))), ['timer.eggs']);
  assert.deepEqual(list(dash(tile(['timer.eggs']), tile(['timer.tea']))), ['timer.eggs', 'timer.tea'], 'several tiles: their timers together');
  assert.deepEqual(list({ views: [{ sections: [{ cards: [tile(['timer.tea'])] }] }] }), ['timer.tea'], 'a sections view too');
  assert.equal(list(dash(tile(['timer.eggs']), tile())), null, 'a tile without a list shows every timer');
  assert.equal(list(dash({ type: 'markdown' })), null, 'no tile: every timer, as before');
  assert.equal(list(null), null, 'no dashboard open');
  const done = { 'timer.eggs': idle('0:04:30', 'Eggs', 'finished', 60000), 'timer.airing': idle('0:10:00', 'Airing', 'finished', 60000) };
  const labels = () => [...K.bellRows(H(done), NOW).map((r) => r.label)].sort();
  assert.deepEqual(labels(), ['Airing ist fertig', 'Eggs ist fertig']);
  const cfg = dash(tile(['timer.eggs']));
  win._casoraLovelaceCfg = () => cfg;
  assert.deepEqual(labels(), ['Eggs ist fertig'], 'the bell leaves an automation timer out');
  assert.equal(K.scan(H({ 'timer.airing': active(60000, '0:10:00', 'Airing') }), K.dashVars(), NOW).lead, null, 'no plate for it either');
  delete win._casoraLovelaceCfg;
}

// Finished: leads, „Fertig“ for 15 minutes, gone after „OK“ on this device.
const fin = { ...run, 'timer.eggs': idle('0:04:30', 'Eggs', 'finished', 60000) };
sc = K.scan(H(fin), null, NOW);
assert.equal(sc.lead.id, 'timer.eggs');
assert.equal(sc.lead.done, true);
assert.equal(K.tileState(sc), 'Fertig +2');
assert.equal(K.color(sc).includes('green'), true);
assert.match(K.saverHtml(sc), /kt-sv done/);
const bell = K.bellRows(H(fin), NOW);
assert.equal(bell.length, 1);
assert.equal(bell[0].label, 'Eggs ist fertig');
assert.equal(bell[0].entity, 'timer.eggs');
assert.deepEqual([...bell[0].opens], ['casora_kitchen_timer']);
assert.equal(K.scan(H(fin), null, NOW + 15 * 60000).done.length, 0, 'after 15 minutes no longer „Fertig“');
const cancelled = { ...run, 'timer.eggs': idle('0:04:30', 'Eggs', 'cancelled', 60000) };
assert.equal(K.scan(H(cancelled), null, NOW).done.length, 0, 'a stopped timer is not finished');
// „OK“: the tap marks this finish as seen (localStorage), a later finish shows again.
const okNode = { getAttribute: (k) => ({ 'data-kt': 'ok', 'data-kt-id': 'timer.eggs' })[k] };
assert.equal(K.tap(okNode, H(fin)), true);
assert.equal(K.scan(H(fin), null, NOW).done.length, 0);
assert.match(store.casora_kitchen_timer, /timer\.eggs/);
const later = { ...run, 'timer.eggs': idle('0:04:30', 'Eggs', 'finished', 1000) };
assert.equal(K.scan(H(later), null, NOW).done.length, 1);

// Adding time: timer.change only where HA takes it; else the tap restarts with the new time left.
const eggs = K.item('timer.eggs', run['timer.eggs'], NOW, null);
assert.equal(K.changeOk(H({}), eggs, 60000), false, '2026.11: beyond the duration fails');
assert.equal(K.changeOk(H({}), { left: 100000, total: 270000 }, 60000), true, 'within the duration it works');
assert.equal(K.changeOk(H({}, { config: { version: '2026.12.0' } }), eggs, 300000), true);
assert.equal(K.changeOk(H({}, { config: { version: '2027.1.0' } }), eggs, 300000), true);
let add = K.addItem(H({}, { config: { version: '2026.12.1' } }), eggs, 5);
assert.equal(add.svc.service, 'change');
assert.equal(add.svc.data.duration, '0:05:00');
add = K.addItem(H({}), eggs, 5);
assert.equal(add.svc, undefined);
assert.equal(add.attrs['data-kt'], 'add');
const calls = [];
const addNode = { getAttribute: (k) => ({ 'data-kt': 'add', 'data-kt-id': 'timer.eggs', 'data-kt-min': '1' })[k] };
const CtxDate = vm.runInContext('Date', box), realNow = CtxDate.now;
CtxDate.now = () => NOW;
try { K.tap(addNode, H(run, { callService: (d, s, data) => calls.push([d, s, { ...data }]) })); } finally { CtxDate.now = realNow; }
assert.deepEqual(calls, [['timer', 'start', { entity_id: 'timer.eggs', duration: '0:05:12' }]], '2026.11: restart with left + 1 min');
assert.equal(K.addItem(H({}), K.item('timer.rice', run['timer.rice'], NOW, null), 1).dis, true, 'paused: no adding');

// The draft for a new timer: − / + change it locally (no service), within 1 … DRAFT_MAX.
const teaIdle = { 'timer.tea': idle('0:03:00', 'Tea') };
const tea = K.scan(H(teaIdle), null, NOW).idle[0];
assert.equal(K.draft(tea), 3);
const step = (d) => ({ getAttribute: (k) => ({ 'data-kt': 'step', 'data-kt-id': 'timer.tea', 'data-kt-d': String(d) })[k] });
K.tap(step(-5), H(teaIdle));
assert.equal(K.draft(tea), 1);
K.tap(step(5), H(teaIdle));
assert.equal(K.draft(tea), 6);

// „Nochmal“ starts the last running duration again, not the helper's configured one.
K.scan(H({ 'timer.tea': active(400000, '0:08:00', 'Tea') }), null, NOW);
assert.equal(K.lastDuration(K.item('timer.tea', idle('0:03:00', 'Tea', 'finished', 1000), NOW, null)), 480000);

// ── „OK“ on every device: device A writes the finish into the shared list, device B reads it from there ──
const device = () => {
  const st = {}, w = {};
  const b = { window: w, console, localStorage: { getItem: (k) => st[k] ?? null, setItem: (k, v) => { st[k] = String(v); } } };
  vm.createContext(b);
  vm.runInContext(fs.readFileSync(LOCAL + '54-kuechen-timer.js', 'utf8'), b);
  return w._casoraKitchenTimer;
};
const conn = () => {
  const c = { sent: [], subs: [] };
  c.subscribeMessage = (cb, msg) => { c.subs.push({ cb, msg }); return Promise.resolve(() => {}); };
  c.sendMessagePromise = (msg) => { c.sent.push(JSON.parse(JSON.stringify(msg))); return Promise.resolve({}); };
  c.push = (v) => c.subs.forEach((x) => x.cb(v));
  return c;
};
const A = device(), B = device();
const cA = conn(), cB = conn();
const hA = H(fin, { connection: cA }), hB = H(fin, { connection: cB });
A.listen(hA); B.listen(hB);
assert.equal(cA.subs[0].msg.type, 'casora/notify_hidden/subscribe');
const doneAt = A.scan(hA, null, NOW).lead.doneAt;
const key = A.seenKey('timer.eggs', doneAt);
assert.equal(key, bell[0].id, 'the key is the bell row\'s id (a shared bell hides it too)');
// „OK“ before the list came: nothing is written (it would wipe the list), this device hides it at once.
A.dismiss(hA, 'timer.eggs');
assert.equal(cA.sent.length, 0);
assert.equal(A.scan(hA, null, NOW).done.length, 0);
cA.push({ all: 5, rows: { 'other-message': 123 } });
assert.equal(cA.sent.length, 1);
assert.equal(cA.sent[0].type, 'casora/notify_hidden/set');
assert.equal(cA.sent[0].all, 5, 'Remove all stays as it was');
assert.equal(cA.sent[0].rows['other-message'], 123, 'the other removed messages stay');
assert.equal(cA.sent[0].rows[key], doneAt);
// Device B: still finished until the list says otherwise, then not.
assert.equal(B.scan(hB, null, NOW).done.length, 1);
cB.push(cA.sent[0]);
assert.equal(B.scan(hB, null, NOW).done.length, 0, 'OK on device A clears device B');
// A later finish of the same timer is a new key: it shows again everywhere.
const fin2 = { ...run, 'timer.eggs': idle('0:04:30', 'Eggs', 'finished', 1000) };
assert.equal(B.scan(H(fin2, { connection: cB }), null, NOW).done.length, 1);

// ── The dial's draft (casora-dial-local) ──
const C = device();
const teaC = C.scan(H(teaIdle), null, NOW).idle[0];
assert.equal(C.dialSet('timer.tea', 24.6), true);
assert.equal(C.draft(teaC), 25);
C.dialSet('timer.tea', 0);
assert.equal(C.draft(teaC), 1);
C.dialSet('timer.tea', 999);
assert.equal(C.draft(teaC), C.DRAFT_MAX);
assert.equal(C.dialSet('timer.tea', 'x'), false);

// ── When a finish may come to the front ──
const ok = { dash: true, hidden: false, studio: false, editing: false, typing: false };
assert.equal(C.frontOk(ok), true);
for (const k of ['hidden', 'studio', 'editing', 'typing']) assert.equal(C.frontOk({ ...ok, [k]: true }), false, k);
assert.equal(C.frontOk({ ...ok, dash: false }), false, 'not on a Casora dashboard');
// The tone: Studio switch (on unless false), and only after a touch on the page (autoplay rules).
assert.equal(C.soundOn(), true);
assert.equal(C.beep(), false, 'no touch yet: silent');
win._casoraNotify = { timerSound: false };
assert.equal(K.soundOn(), false, 'Studio switch off');
win._casoraNotify = { timerSound: true };
assert.equal(K.soundOn(), true);

console.log('kuechen_timer: ok');
