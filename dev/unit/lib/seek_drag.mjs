// Fake popup bars for the seek drag tests (np_seek.mjs, np_seek_skip.mjs): a .hm-seek bar with its fill and time label,
// the root it sits in (the popup, the card or the document), and touch / mouse input sent to it. A root answers a
// .hm-seek query with its connected bars, a .hm-fill query with their fills, and any other query with nothing.
export const ENT = 'media_player.qa';

export function makeRoot() {
  return {
    bars: [],
    querySelectorAll(sel) {
      const live = this.bars.filter((b) => b.isConnected);
      if (/hm-fill/.test(sel)) return live.map((b) => b.fill);
      return /hm-seek/.test(sel) ? live : [];
    },
  };
}

// Bar with `dur` seconds, the player at `pos` seconds reported at `at` (ms), paused unless playing is '1'.
export function makeBar(root, { dur = 100, pos = 20, at, playing = '0' } = {}) {
  const listeners = {}, classes = new Set(['hm-seek']);
  const label = { dataset: {}, textContent: '' };
  const fill = { dataset: { npEnt: ENT, npPos: String(pos), npDur: String(dur), npAt: String(at), npPlay: playing },
    style: {}, isConnected: true };
  const prog = { querySelector: (q) => (q === '.hm-pos' ? label : null) };
  const bar = {
    dataset: { npSeek: ENT, npDur: String(dur) }, isConnected: true, listeners: listeners,
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    addEventListener(t, fn) { (listeners[t] ||= []).push(fn); },
    removeEventListener(t, fn) { listeners[t] = (listeners[t] || []).filter((x) => x !== fn); },
    setAttribute(k, v) { this[k] = v; }, getAttribute: () => null, hasAttribute: () => false, focus() {}, getRootNode: () => root,
    getBoundingClientRect: () => ({ left: 0, width: bar.isConnected ? 100 : 0 }),
    querySelector: (q) => (q.startsWith('.hm-fill') ? fill : bar),
    closest: (q) => (q === '.hm-prog' ? prog : bar),
  };
  fill.closest = () => bar;
  bar.fill = fill;
  root.bars.push(bar);
  return { bar: bar, fill: fill, label: label, classes: classes };
}

// Listeners of a document stand-in: docL[type] = [{ fn, capture }]. add takes the addEventListener arguments.
export function makeDocL() {
  const docL = {};
  const add = (type, fn, opts) => {
    (docL[type] ||= []).push({ fn: fn, capture: opts === true || !!(opts && opts.capture) });
  };
  return { docL: docL, add: add };
}

// Sends an event to a target. A connected target reaches the document's capture listeners first, then its own.
export function makeDispatch(docL) {
  return function dispatch(type, target, extra = {}) {
    const e = Object.assign({ type: type, target: target, cancelable: true, composedPath: () => [target],
      preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} }, extra);
    if (target.isConnected) (docL[type] || []).filter((l) => l.capture).forEach((l) => l.fn(e));
    (target.listeners[type] || []).slice().forEach((fn) => fn(e));
  };
}

// One finger (touch) or the mouse on a bar: down / move / up at a clientX.
export function makeFinger(dispatch, bar, kind) {
  const one = (x) => [{ identifier: 1, clientX: x, clientY: 10 }];
  if (kind === 'touch') {
    return {
      down: (x) => dispatch('touchstart', bar, { touches: one(x) }),
      move: (x) => dispatch('touchmove', bar, { touches: one(x) }),
      up: () => dispatch('touchend', bar, { touches: [] }),
    };
  }
  return {
    down: (x) => dispatch('pointerdown', bar, { pointerType: 'mouse', button: 0, clientX: x }),
    move: (x) => dispatch('pointermove', bar, { pointerType: 'mouse', clientX: x }),
    up: (x) => dispatch('pointerup', bar, { pointerType: 'mouse', clientX: x }),
  };
}

// The gesture of the seek tests: a first drag seeks to 40 s; 5 s later a second drag starts at 10 s and is held at 50 s.
// at(ms) sets the clock to ms after the first press.
export function heldDrag(finger, at) {
  finger.down(10); finger.move(40); finger.up(40);
  at(5000);
  finger.down(10); finger.move(50);
  return finger;
}

// MutationObserver stand-in: notify(root) runs the observers that observe that root.
export function makeObservers() {
  const all = [];
  class FakeObserver {
    constructor(fn) { this.fn = fn; this.roots = []; all.push(this); }
    observe(root) { this.roots.push(root); }
    disconnect() { this.roots = []; }
  }
  return {
    FakeObserver: FakeObserver,
    notify(root) { all.forEach((o) => { if (o.roots.includes(root)) o.fn([]); }); },
    active: () => all.filter((o) => o.roots.length).length,
  };
}
