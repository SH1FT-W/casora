// casoraTap (#307): the shared tap helper in casora-core. One finger tap fires exactly once (the click echo after
// it is swallowed), a swipe or a second finger does not fire, a mouse click and Enter/Space fire, other targets and
// other keys do not, off() removes every listener.
//   node dev/unit/casora_tap.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const a = core.indexOf('// casora-tap:start'), b = core.indexOf('// casora-tap:end');
assert.ok(a > 0 && b > a, 'casora-tap block found');
const window = {};
new Function('window', core.slice(a, b))(window);
assert.equal(typeof window.casoraTap, 'function', 'window.casoraTap defined');

let now = 1_000_000;
const realNow = Date.now;
Date.now = () => now;

const mkRoot = () => {
  const L = {};
  return {
    L,
    addEventListener(t, fn) { (L[t] = L[t] || []).push(fn); },
    removeEventListener(t, fn) { L[t] = (L[t] || []).filter((f) => f !== fn); },
    fire(t, ev) { (L[t] || []).forEach((f) => f(ev)); },
  };
};
const el = (sel) => ({ nodeType: 1, matches: (s) => s === sel });
const target = el('[data-x]'), other = el('.other');
const ev = (type, path, extra = {}) => {
  const e = { type, cancelable: true, prevented: false, stopped: false, composedPath: () => path,
    preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
  return Object.assign(e, extra);
};
const touch = (x, y) => ({ clientX: x, clientY: y });

const root = mkRoot();
const hits = [];
const off = window.casoraTap(root, '[data-x]', (hit, e) => hits.push([hit, e.type]));

// Finger tap: touchend fires once and is cancelled; the click echo right after it is swallowed.
root.fire('touchstart', { touches: [touch(10, 10)] });
const te = ev('touchend', [target]);
root.fire('touchend', te);
assert.equal(hits.length, 1, 'finger tap fires on touchend');
assert.equal(hits[0][0], target, 'the hit is the matching element');
assert.ok(te.prevented && te.stopped, 'the handled touchend is cancelled');
now += 120;
const echo = ev('click', [target]);
root.fire('click', echo);
assert.equal(hits.length, 1, 'one tap = exactly one fire (click echo swallowed)');
assert.ok(echo.prevented && echo.stopped, 'the echo click is swallowed, not passed on');

// Small jitter (≤ 10 px) is still a tap.
now += 2000;
root.fire('touchstart', { touches: [touch(10, 10)] });
root.fire('touchmove', { touches: [touch(18, 16)] });
root.fire('touchend', ev('touchend', [target]));
assert.equal(hits.length, 2, 'a finger that moves a few px still taps');

// Swipe: more than 10 px → no fire; its click (if any) after the echo window counts as a click.
now += 2000;
root.fire('touchstart', { touches: [touch(10, 10)] });
root.fire('touchmove', { touches: [touch(10, 60)] });
const sw = ev('touchend', [target]);
root.fire('touchend', sw);
assert.equal(hits.length, 2, 'a swipe does not fire');
assert.ok(!sw.prevented, 'a swipe touchend is left alone (the page scrolls)');

// Second finger (pinch) → no fire.
now += 2000;
root.fire('touchstart', { touches: [touch(10, 10), touch(80, 80)] });
root.fire('touchend', ev('touchend', [target]));
assert.equal(hits.length, 2, 'a two-finger touch does not fire');

// touchcancel forgets the finger: a later touchend without its own touchstart does not fire.
root.fire('touchstart', { touches: [touch(10, 10)] });
root.fire('touchcancel', {});
root.fire('touchend', ev('touchend', [target]));
assert.equal(hits.length, 2, 'a cancelled touch does not fire');

// Mouse: a click with no finger tap before it fires.
now += 2000;
root.fire('click', ev('click', [target]));
assert.equal(hits.length, 3, 'a mouse click fires');
assert.equal(hits[2][1], 'click');

// A finger tap and a later, separate click both count (echo window is short).
root.fire('touchstart', { touches: [touch(10, 10)] });
root.fire('touchend', ev('touchend', [target]));
now += 1500;
root.fire('click', ev('click', [target]));
assert.equal(hits.length, 5, 'a click well after a finger tap is a tap of its own');

// Keyboard: Enter and Space fire, other keys do not.
const kEnter = ev('keydown', [target], { key: 'Enter' });
root.fire('keydown', kEnter);
root.fire('keydown', ev('keydown', [target], { key: ' ' }));
root.fire('keydown', ev('keydown', [target], { key: 'a' }));
assert.equal(hits.length, 7, 'Enter and Space fire, other keys do not');
assert.ok(kEnter.prevented, 'Space/Enter default (scroll, submit) is cancelled');

// Other targets: nothing fires, nothing is cancelled.
now += 2000;
root.fire('touchstart', { touches: [touch(10, 10)] });
const ot = ev('touchend', [other]);
root.fire('touchend', ot);
const oc = ev('click', [other]);
root.fire('click', oc);
assert.equal(hits.length, 7, 'taps elsewhere do not fire');
assert.ok(!ot.prevented && !oc.prevented && !oc.stopped, 'taps elsewhere are left alone');

// Function matcher: gets the path, its return value is the hit.
const r2 = mkRoot();
const got = [];
window.casoraTap(r2, (path) => (path.includes(other) ? 'key-1' : null), (hit) => got.push(hit), { keys: false });
r2.fire('click', ev('click', [other]));
r2.fire('keydown', ev('keydown', [other], { key: 'Enter' }));
assert.deepEqual(got, ['key-1'], 'function matcher hit is handed to fn; keys:false ignores Enter');
assert.ok(!r2.L.keydown, 'keys:false adds no keydown listener');

// off() removes every listener.
off();
assert.ok(Object.values(root.L).every((l) => l.length === 0), 'off() removes all listeners');
root.fire('click', ev('click', [target]));
assert.equal(hits.length, 7, 'no fire after off()');

Date.now = realNow;
console.log('ok casora_tap');
