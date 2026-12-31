// Seekable progress bar in the media popup (owner 01.11.2026): a knob at the position, drag / tap / keys call
// media_player.media_seek, and the bar keeps the target until HA reports it; one accent from the cover for ring, bar,
// knob glow and play button.
//   node dev/unit/np_seek.mjs
// Checks without a browser: (1) _casoraNPSeekMark (casora-np-progress) holds the target, runs on while playing, is not
// pulled back by a stale report, clears on a report near the target or after the timeout; (2) the media popups'
// body draws the slider with knob only with SEEK (bit 2) and a duration; (3) the seek block (casora-np-seek) calls
// media_seek with seek_position from the keys (End, arrows) and paints the target; (4) the soft media CSS gives ring,
// bar and play button the same cover colour; (5) a held drag survives the timer of an earlier seek and a replaced bar.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { ENT, heldDrag, makeBar, makeDispatch, makeDocL, makeFinger, makeObservers, makeRoot } from './lib/seek_drag.mjs';

const root = new URL('../../custom_components/casora/scripts/', import.meta.url);
const core = fs.readFileSync(new URL('casora-core.js', root), 'utf8');
const near = (x, y, msg) => assert.ok(Math.abs(x - y) < 0.01, msg + ': ' + x + ' vs ' + y);
const block = (name) => {
  const a = core.indexOf('// ' + name + ':start'), b = core.indexOf('// ' + name + ':end');
  assert.ok(a > 0 && b > a, 'block ' + name + ' missing');
  return core.slice(a, b);
};

// ── (1) pending seek ───────────────────────────────────────────────────────
const w = { dispatchEvent: () => {} };
w.window = w;
new Function('window', 'CustomEvent', block('casora-np-progress'))(w, class {});
assert.equal(typeof w._casoraNPSeekMark, 'function', '_casoraNPSeekMark');
const P = w._casoraNPPos, E = ENT;
const T0 = Date.parse('2026-11-01T12:00:00Z');
const realNow = Date.now;
let fake = T0;
Date.now = () => fake;
const at0 = new Date(T0 - 2000).toISOString();
const states = { [E]: { attributes: { media_position: 11, media_position_updated_at: at0 } } };
w._casoraNPSeekMark(E, 100, states);
// Same report as at the seek: the target, running on while it plays.
near(P({ entity: E, pos: 11, dur: 129, posAt: at0, playing: true }, T0 + 1000).pos, 101, 'target runs on');
// A periodic report from before the seek landed (old place): still the target, no jump back.
near(P({ entity: E, pos: 12, dur: 129, posAt: T0 + 1500, playing: true }, T0 + 2000).pos, 102, 'stale report ignored');
// Paused: the target stands.
w._casoraNPSeekMark(E, 60, states);
near(P({ entity: E, pos: 11, dur: 129, posAt: at0, playing: false }, T0 + 3000).pos, 60, 'paused target');
// HA reports a position near the target: HA's value wins from then on.
w._casoraNPSeekMark(E, 100, states);
near(P({ entity: E, pos: 100.5, dur: 129, posAt: T0 + 500, playing: true }, T0 + 1000).pos, 101, 'reported near target');
assert.equal(w._casoraNPSkips[E], undefined, 'pending cleared after the report');
// Nothing reported in time: after the timeout HA's (old) value comes back.
w._casoraNPSeekMark(E, 100, states);
near(P({ entity: E, pos: 11, dur: 129, posAt: T0, playing: false }, T0 + w._casoraNPSeekMs + 100).pos, 11, 'timeout');
// ⏮/⏭ keep their old rule (any new report counts).
w._casoraNPSkipMark(E, states);
near(P({ entity: E, pos: 11, dur: 129, posAt: at0, playing: false }, T0 + 500).pos, 0, 'skip restart');
near(P({ entity: E, pos: 12, dur: 129, posAt: T0 + 400, playing: false }, T0 + 500).pos, 12, 'skip cleared by any report');
Date.now = realNow;

// ── (2) markup of the media popup ────────────────────────────────────────
const tpl = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));
const bodyOf = (outer) => {
  const i = outer.indexOf('custom_fields: { body: "[[[');
  assert.ok(i > 0, 'body field');
  let j = i + 'custom_fields: { body: '.length + 1;
  while (outer[j] !== '"' || outer[j - 1] === '\\') j++;
  const lit = new Function('return ' + outer.slice(i + 'custom_fields: { body: '.length, j + 1))();
  return lit.replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
};
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const win = { _casoraUI: { tokens: { font: 'x', ink: '#000', ink2: '#111', ink3: '#222', fill2: '#eee' }, esc: esc, soft: () => false },
  _casoraNPPos: P, _casoraNPSeekMark: () => {}, casoraTr: (x) => x };
const run = (code, attrs, st) => new Function('window', 'entity', 'states', 'hass', 'variables', 'user', code)(win,
  { entity_id: E, state: st || 'playing', attributes: attrs }, {}, { states: {} }, {}, {});
const base = { media_title: 'T', media_artist: 'A', media_duration: 129, media_position: 11, media_position_updated_at: new Date().toISOString(), volume_level: 0.4 };
for (const k of ['casora_media']) {
  const code = bodyOf(tpl[k].tap_action.casora_popup.content);
  const seek = run(code, Object.assign({}, base, { supported_features: 2 | 1 | 16 | 32 | 4 | 16384 }));
  assert.match(seek, /<div class="hm-prog seek"><div class="hm-seek" role="slider" tabindex="0" aria-label="Wiedergabeposition"/, k + ': slider');
  assert.match(seek, /aria-valuemin="0" aria-valuemax="129" aria-valuenow="11"/, k + ': aria values');
  assert.match(seek, /data-np-seek="media_player\.qa" data-np-dur="129"/, k + ': seek data');
  assert.match(seek, /<i class="hm-knob"><\/i><\/div><\/div><\/div><div class="hm-times">/, k + ': knob inside the fill');
  assert.match(seek, /\.hm-knob\{/, k + ': knob style');
  // No SEEK bit: read-only bar as before.
  const ro = run(code, Object.assign({}, base, { supported_features: 1 | 16 | 32 | 4 | 16384 }));
  assert.ok(ro.indexOf('<div class="hm-prog"><div class="hm-track">') > -1, k + ': read-only bar');
  assert.ok(!/role="slider"|class="hm-knob"/.test(ro), k + ': no slider without SEEK');
  // No duration: no bar, no slider.
  const nd = run(code, Object.assign({}, base, { media_duration: null, supported_features: 2 | 1 | 16 | 32 }));
  assert.ok(!/role="slider"|class="hm-knob"/.test(nd), k + ': no slider without a duration');
}

// ── (3) seek block: keys call media_seek ─────────────────────────────────
const L = {};
const calls = [];
const cls = () => { const s = new Set(); return { add: (c) => s.add(c), remove: (c) => s.delete(c), contains: (c) => s.has(c), toggle: () => {} }; };
const fill = { dataset: { npEnt: E, npPos: '11', npDur: '129', npAt: String(T0), npPlay: '0' }, style: {}, closest: () => null };
const lbl = { dataset: {}, textContent: '0:11' };
const prog = { querySelector: (q) => (q === '.hm-pos' ? lbl : null) };
const attrs = {};
const el = { dataset: { npSeek: E, npDur: '129' }, classList: cls(), isConnected: true, getRootNode: () => null,
  setAttribute: (k, v) => { attrs[k] = v; }, closest: (q) => (q === '.hm-prog' ? prog : null),
  querySelector: (q) => (/hm-fill/.test(q) ? fill : null) };
el.classList.add('hm-seek');
const doc = { addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); },
  querySelector: (q) => (q === 'home-assistant' ? { hass: { states: {}, callService: (...x) => calls.push(x) } } : null) };
const w2 = Object.assign({}, w, { _casoraNPSeekUI: false, casoraHaptic: () => {}, _casoraNPBarSync: () => {} });
w2.window = w2;
new Function('window', 'document', block('casora-np-seek'))(w2, doc);
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'keydown']) assert.ok(L[t] && L[t].length, 'listens to ' + t);
const key = (k) => { let prevented = false; L.keydown[0]({ key: k, composedPath: () => [el], preventDefault: () => { prevented = true; }, stopPropagation: () => {} }); return prevented; };
const timers = [];
const realST = globalThis.setTimeout;
globalThis.setTimeout = (f, ms) => { timers.push([f, ms]); return timers.length; };
assert.ok(key('End'), 'End handled');
assert.equal(lbl.textContent, '2:09', 'target time shown while choosing');
assert.equal(lbl.dataset.npHold, '1', 'label held from the 1-s tick');
assert.equal(attrs['aria-valuenow'], '129');
assert.equal(fill.style.width, '100.00%');
timers.splice(timers.findIndex((t) => t[1] === 400), 1)[0][0]();
assert.deepEqual(calls.at(-1), ['media_player', 'media_seek', { seek_position: 129 }, { entity_id: E }], 'End seeks to the end');
assert.ok(timers.some((t) => t[1] > 10000), 'bars re-synced after the pending time');
// Arrow left: 5 s back from what the bar shows – the pending target (paused at 129 s → 124 s), not HA's old 11 s.
assert.ok(key('ArrowLeft'));
timers.splice(timers.findIndex((t) => t[1] === 400), 1)[0][0]();
assert.deepEqual(calls.at(-1)[2], { seek_position: 124 }, 'arrow left −5 s from the pending target');
assert.ok(!key('a'), 'other keys pass');
globalThis.setTimeout = realST;

// ── (4) one cover accent for ring, bar, knob and play button ─────────────
const soft = fs.readFileSync(new URL('local/07-weich-spezial.js', root), 'utf8');
const w3 = { _casoraNPSoft: { tintOf: () => 'hsl(270,60%,40%)' }, addEventListener: () => {}, _casoraAlarmTap: true };
w3.window = w3;
new Function('window', 'CSS', soft)(w3, undefined);
const css = w3._casoraMediaSoft.css('/pic.jpg');
assert.ok(css.indexOf('.hui-stage{--casora-popup-accent:hsl(270,60%,40%);}') > -1, 'ring (dial) takes the cover colour');
assert.ok(css.indexOf('.hm-wrap{--hm-acc:hsl(270,60%,40%);}') > -1, 'bar, knob and play take the cover colour');
assert.ok(/\.hm-fill\{background:var\(--hm-acc\);\}/.test(css), 'bar fill uses the accent');
assert.ok(/\.hm-b\.lg\{width:72px;height:72px;background:var\(--hm-acc\);/.test(css), 'play button uses the accent');
assert.ok(!/\.hm-b\.lg\{background:hsl/.test(css), 'no separate play colour');
// Contrast: a light cover colour turns the play icon dark, a dark one keeps it white.
w3._casoraNPSoft.tintOf = () => 'hsl(60,70%,52%)';
assert.ok(/\.hm-b\.lg > div\{background-color:var\(--casora-popup-ui-on-ink, #000\) !important;\}<\/style>$/.test(w3._casoraMediaSoft.css('/b.jpg')), 'dark icon on a light colour');
w3._casoraNPSoft.tintOf = () => 'hsl(270,60%,40%)';
assert.ok(!/#000\) !important;\}<\/style>$/.test(w3._casoraMediaSoft.css('/c.jpg')), 'white icon on a dark colour');
// ── (5) a held seek drag: an old timer, a re-rendered bar, a second finger, a lost release ─────────
// Fixture: one paused player (20 s of 100 s), a bar in the popup and one in the card. The bars and the touch / mouse
// input come from lib/seek_drag.mjs. The fake MutationObserver fires only for the root it observes and not after
// disconnect(). A touch on a detached bar reaches only that bar's own listeners, a touch on a connected bar reaches the
// document too. A detached bar has no width. Expected numbers are literals.
const listening = (b) => ['touchmove', 'touchend', 'touchcancel'].some((t) => (b.listeners[t] || []).length > 0);
function makeDragFixture() {
  const N0 = T0 + 60000;
  let now = N0;
  Date.now = () => now;
  const services = [], timers = [];
  const { docL, add } = makeDocL();
  const obs = makeObservers();
  const popup = makeRoot(), card = makeRoot();
  let cur = makeBar(popup, { at: N0 });
  const other = makeBar(card, { at: N0 });
  const hass = { states: { [E]: { attributes: { media_position: 20, media_position_updated_at: new Date(N0).toISOString() } } },
    callService: (...a) => services.push(a) };
  const ww = { casoraHaptic() {} };
  new Function('window', 'CustomEvent', block('casora-np-progress'))(ww, class {});
  ww._casoraNPBarsFor = () => [cur.fill, other.fill];
  const dispatch = makeDispatch(docL);
  const doc = { addEventListener: add, querySelector: () => ({ hass: hass }) };
  new Function('window', 'document', 'setTimeout', 'MutationObserver', block('casora-np-seek'))(ww, doc,
    (fn) => { timers.push({ fn: fn }); }, obs.FakeObserver);
  const f = {
    N0: N0, cur: () => cur, other: other, services: services, timers: timers, dispatch: dispatch, ww: ww, hass: hass,
    finger: (kind) => makeFinger(dispatch, cur.bar, kind),
    at: (ms) => { now = N0 + ms; },
    activeObservers: obs.active,
    syncBars: () => ww._casoraNPSyncBarsUnlessDragging(E),
    // The bar leaves the DOM and no new one comes into the root.
    remove() { const old = cur.bar; old.isConnected = false; obs.notify(popup); return old; },
    // A new bar of `dur` seconds comes into the root (the popup re-rendered with another song).
    add(dur = 100) { cur = makeBar(popup, { at: N0, dur: dur }); obs.notify(popup); return cur; },
    // The popup replaces the bar: the old one leaves, the new one of `dur` seconds comes.
    replace(dur = 100) { const old = f.remove(); f.add(dur); return old; },
    seekThenHold(kind) { return heldDrag(f.finger(kind), f.at); },
  };
  return f;
}
// Old timer of the first seek fires during the held second drag; release at 50 s; the last timer lets the line follow.
const oldTimerDuringHeldDrag = (kind) => {
  const f = makeDragFixture();
  const g = f.seekThenHold(kind);
  f.at(10100); f.timers[0].fn();
  assert.equal(f.cur().fill.style.width, '50.00%', kind + ': the line stays at 50%');
  assert.equal(f.cur().label.textContent, '0:50', kind + ': the time stays at 0:50');
  assert.ok(f.cur().classes.has('drag'), kind + ': still dragging');
  assert.equal(f.other.fill.style.width, '20.00%', kind + ': another bar of the player syncs');
  f.at(10200); g.up(50);
  assert.deepEqual(f.services.at(-1), ['media_player', 'media_seek', { seek_position: 50 }, { entity_id: E }], kind + ': release seeks to 50');
  f.at(20300); f.timers.at(-1).fn();
  assert.equal(f.cur().fill.style.width, '20.00%', kind + ': after a later timer the line follows the player');
  assert.equal(f.cur().label.textContent, '0:20', kind + ': the time follows the player');
};
// After the release the line follows the player: HA reports 52 with a timestamp on the fixture clock (N0 + 10.2 s),
// the pending seek to 50 is replaced by that report, and one second later the bar shows 53.
const followsPlaybackAfterRelease = (kind) => {
  const f = makeDragFixture();
  const N0 = f.N0;
  const g = f.seekThenHold(kind);
  f.at(10200); g.up(50);
  assert.equal(f.services.at(-1)[2].seek_position, 50, kind + ': release seeks to 50');
  f.hass.states[E].attributes.media_position = 52;
  f.hass.states[E].attributes.media_position_updated_at = new Date(N0 + 10200).toISOString();
  f.cur().fill.dataset.npPos = '52';
  f.cur().fill.dataset.npAt = String(N0 + 10200);
  f.cur().fill.dataset.npPlay = '1';
  f.at(11200);
  f.syncBars();
  assert.equal(f.cur().fill.style.width, '53.00%', kind + ': one second after the report the line shows 53%');
};
// The shared bar sync calls `after` with the .hm-seek of each bar it syncs, and not with a bar under a drag.
const syncAfterSkipsDrag = () => {
  const f = makeDragFixture();
  f.seekThenHold('touch');
  const seen = [];
  f.ww._casoraNPSyncBarsUnlessDragging(E, (seek) => seen.push(seek));
  assert.equal(seen.length, 1, 'sync: after runs once, for the bar not under the drag');
  assert.ok(seen[0] === f.other.bar, 'sync: after gets the other bar');
};
// The popup replaces the bar under a still finger: the new bar shows the drag; a move and a release that reach only
// the detached bar still paint and seek once.
const replacedUnderFinger = () => {
  const f = makeDragFixture();
  f.seekThenHold('touch');
  const old = f.replace();
  assert.ok(f.cur().classes.has('drag'), 'replaced: the new bar keeps drag without a move');
  assert.equal(f.cur().fill.style.width, '50.00%', 'replaced: the new bar shows 50% without a move');
  assert.equal(f.cur().label.textContent, '0:50', 'replaced: the new bar shows 0:50 without a move');
  f.dispatch('touchmove', old, { touches: [{ identifier: 1, clientX: 70, clientY: 10 }] });
  assert.equal(f.cur().fill.style.width, '70.00%', 'replaced: a move that reaches only the detached bar paints');
  f.dispatch('touchend', old, { touches: [] });
  assert.equal(f.services.length, 2, 'replaced: exactly one media_seek for the release');
  assert.deepEqual(f.services[1][2], { seek_position: 70 }, 'replaced: seeks to 70');
};
// A new length keeps the place on the line: 50 % of a 100 s bar is 30 s of a 60 s bar. The touch releases with the
// finger on the original bar, the mouse on the new one.
const replacedToOtherLength = (kind) => {
  const f = makeDragFixture();
  const g = f.seekThenHold(kind);
  const before = f.services.length;
  f.replace(60);
  assert.ok(f.cur().classes.has('drag'), kind + ': the new bar keeps drag');
  assert.equal(f.cur().fill.style.width, '50.00%', kind + ': the new bar keeps the place, 50% of 60 s');
  assert.equal(f.cur().label.textContent, '0:30', kind + ': the time shows 0:30');
  if (kind === 'touch') g.up(); else f.finger('mouse').up(50);
  assert.equal(f.services.length - before, 1, kind + ': one media_seek on release');
  assert.deepEqual(f.services.at(-1), ['media_player', 'media_seek', { seek_position: 30 }, { entity_id: E }], kind + ': seeks to 30');
};
// The bar leaves, the finger moves on, and a 60 s bar comes under the still hold: the place stays at 50 % of it.
const laterLongerBar = (kind) => {
  const f = makeDragFixture();
  const g = f.seekThenHold(kind);
  f.remove();
  if (kind === 'touch') g.move(55);
  else f.dispatch('pointermove', f.other.bar, { pointerType: 'mouse', clientX: 55 });
  f.add(60);
  assert.ok(f.cur().classes.has('drag'), kind + ': the new bar keeps drag');
  assert.equal(f.cur().fill.style.width, '50.00%', kind + ': the place stays at 50% of 60 s');
  assert.equal(f.cur().label.textContent, '0:30', kind + ': the time shows 0:30');
  const before = f.services.length;
  if (kind === 'touch') g.up(); else f.finger('mouse').up(50);
  assert.equal(f.services.length - before, 1, kind + ': one media_seek on release');
  assert.deepEqual(f.services.at(-1), ['media_player', 'media_seek', { seek_position: 30 }, { entity_id: E }], kind + ': seeks to 30');
};
// The bar leaves and no new one comes: the release sends nothing, drops the drag and leaves no listener or observer.
const barGoneNoSeek = (kind) => {
  const f = makeDragFixture();
  const g = f.seekThenHold(kind);
  const oldLabel = f.cur().label;
  assert.equal(oldLabel.dataset.npHold, '1', kind + ': the time label is held while dragging');
  const old = f.remove();
  const before = f.services.length;
  if (kind === 'touch') g.up();
  else f.dispatch('pointerup', f.other.bar, { pointerType: 'mouse', clientX: 50 });
  assert.equal(f.services.length, before, kind + ': no media_seek when no bar is left');
  assert.ok(!old.classList.contains('drag'), kind + ': the drag class is dropped');
  assert.equal(oldLabel.dataset.npHold, undefined, kind + ': the held time label is released');
  assert.ok(!listening(old), kind + ': no touch listener left on the bar');
  assert.equal(f.activeObservers(), 0, kind + ': no observer left');
};
// Finger down at 40 %, the bar goes away, the first move past the slop comes in that gap, a 60 s bar appears and the
// finger lifts without another move: one seek to the held place, 24 s (40 % of 60 s), and the line stays at 40 %.
const touchDownThenGone = () => {
  const f = makeDragFixture();
  const g = f.finger('touch');
  g.down(40);
  f.remove();
  g.move(50);
  f.add(60);
  const shown = f.cur().fill.style.width;
  const before = f.services.length;
  g.up();
  assert.equal(f.services.length - before, 1, 'touch down then gone: one media_seek on release');
  assert.deepEqual(f.services.at(-1), ['media_player', 'media_seek', { seek_position: 24 }, { entity_id: E }], 'touch down then gone: seeks to 24');
  assert.equal(shown, '40.00%', 'touch down then gone: the line is at 40% of 60 s');
};
// A tap on a connected bar with no move seeks to where the finger went down: 30 s.
const tapConnectedBar = () => {
  const f = makeDragFixture();
  const g = f.finger('touch');
  g.down(30); g.up(30);
  assert.equal(f.services.length, 1, 'tap: one media_seek');
  assert.deepEqual(f.services[0], ['media_player', 'media_seek', { seek_position: 30 }, { entity_id: E }], 'tap: seeks to 30');
};
// The duration of the same bar changes during the hold (100 s to 60 s): the release seeks to the held place, 30 s.
const durationChangesInHold = (kind) => {
  const f = makeDragFixture();
  const g = f.seekThenHold(kind);
  f.cur().bar.dataset.npDur = '60';
  f.cur().fill.dataset.npDur = '60';
  const before = f.services.length;
  g.up(50);
  assert.equal(f.services.length - before, 1, kind + ': one media_seek on release');
  assert.deepEqual(f.services.at(-1), ['media_player', 'media_seek', { seek_position: 30 }, { entity_id: E }], kind + ': seeks to 30');
};
// A second finger cancels the held drag: no seek, the drag class and the time hold are gone.
const secondFingerCancels = () => {
  const f = makeDragFixture();
  const g = f.seekThenHold('touch');
  f.dispatch('touchstart', f.cur().bar, { touches: [{ identifier: 1, clientX: 50, clientY: 10 }, { identifier: 2, clientX: 80, clientY: 10 }] });
  assert.ok(!f.cur().classes.has('drag'), 'second finger: the second finger drops the drag');
  assert.equal(f.cur().label.dataset.npHold, undefined, 'second finger: the time label hold is gone');
  // The first seek (40 s) is still pending at 5 s, so the bar shows that target, not the player's 20 s.
  assert.equal(f.cur().fill.style.width, '40.00%', 'second finger: the line goes back to the pending seek target at 40%');
  g.up();
  assert.equal(f.services.length, 1, 'second finger: no seek after the cancel');
};
// Press at 60, release lost, then a press on the player's other bar: the first bar goes back to the player's 20 s and
// the new press seeks, once.
const lostMouseRelease = () => {
  const f = makeDragFixture();
  const mouse = (type, x) => f.dispatch(type, f.other.bar, { pointerType: 'mouse', button: 0, clientX: x });
  f.finger('mouse').down(60);
  mouse('pointerdown', 80);
  assert.ok(!f.cur().classes.has('drag'), 'lost release: the first bar is no longer dragged');
  assert.equal(f.cur().fill.style.width, '20.00%', 'lost release: the first bar is in step again');
  mouse('pointerup', 80);
  assert.equal(f.services.length, 1, 'lost release: one seek');
  assert.deepEqual(f.services[0][2], { seek_position: 80 }, 'lost release: the new press seeks to 80');
};
// The same replacement during a mouse drag: the new bar shows the held place without a move.
const replacedUnderMouse = () => {
  const f = makeDragFixture();
  f.seekThenHold('mouse');
  f.replace();
  assert.ok(f.cur().classes.has('drag'), 'mouse: the new bar keeps drag without a move');
  assert.equal(f.cur().fill.style.width, '50.00%', 'mouse: the new bar shows 50% without a move');
};
// After a release and after a cancel: no listener left on the bar, no observer active.
const noLeftovers = () => {
  const f = makeDragFixture();
  const g = f.seekThenHold('touch');
  assert.ok(listening(f.cur().bar), 'cleanup: the bar listens while held');
  g.up(50);
  assert.ok(!listening(f.cur().bar), 'cleanup: no listener on the bar after release');
  assert.equal(f.activeObservers(), 0, 'cleanup: no observer after release');
  const h = makeDragFixture();
  h.seekThenHold('touch');
  h.dispatch('touchcancel', h.cur().bar, { touches: [] });
  assert.ok(!listening(h.cur().bar), 'cleanup: no listener on the bar after cancel');
  assert.equal(h.activeObservers(), 0, 'cleanup: no observer after cancel');
};
const dragCases = [
  () => oldTimerDuringHeldDrag('touch'), () => oldTimerDuringHeldDrag('mouse'),
  () => followsPlaybackAfterRelease('touch'), () => followsPlaybackAfterRelease('mouse'),
  syncAfterSkipsDrag, replacedUnderFinger, replacedUnderMouse,
  () => replacedToOtherLength('touch'), () => replacedToOtherLength('mouse'),
  () => laterLongerBar('touch'), () => laterLongerBar('mouse'),
  () => barGoneNoSeek('touch'), () => barGoneNoSeek('mouse'),
  () => durationChangesInHold('touch'), () => durationChangesInHold('mouse'),
  touchDownThenGone, tapConnectedBar,
  secondFingerCancels, lostMouseRelease, noLeftovers,
];
for (const fn of dragCases) {
  const nowBefore = Date.now;
  try { fn(); } finally { Date.now = nowBefore; }
}
console.log('ok np_seek');
