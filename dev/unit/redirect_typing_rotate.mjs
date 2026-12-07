// @deckt: custom_components/casora/scripts/casora-redirect.js#maybeRedirect,isTyping
// Review of #353: the focus guard blocked every switch while a text field had focus. Rotating a tablet to
// portrait (or narrowing a desktop window) while typing kept the desktop dashboard, and after blur no further
// media query change came, so it stayed there until the next navigation. Expected: only a height-only match
// (the soft keyboard) is held back; a narrow width switches, and so does the way back to the desktop.
//   node dev/unit/redirect_typing_rotate.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-redirect.js', import.meta.url), 'utf8');

// Both literal breakpoints in the file stay the same.
const widths = [...src.matchAll(/max-width: (\d+)px/g)].map((m) => m[1]);
assert.ok(widths.length >= 1 && widths.every((w) => w === widths[0]), 'one width breakpoint: ' + widths);

function setup(path = '/house-test/home') {
  const view = { w: 1097, h: 685 };
  const lists = [];
  const evalQuery = (q) => q.split(',').some((part) => {
    const w = /max-width: (\d+)px/.exec(part); const h = /max-height: (\d+)px/.exec(part);
    return (w && view.w <= +w[1]) || (h && view.h <= +h[1]);
  });
  const hass = {
    states: { 'input_boolean.casora_dashboard_redirect': { state: 'on' } },
    panels: { 'house-test': {}, 'house-test-mobile': {} },
  };
  const doc = { readyState: 'complete', activeElement: null, querySelector: () => ({ hass }), addEventListener() {} };
  const win = {
    matchMedia: (q) => {
      const mq = { q, handlers: [], get matches() { return evalQuery(q); }, addEventListener(_, f) { this.handlers.push(f); } };
      lists.push(mq); return mq;
    },
    location: { pathname: path },
    history: { replaceState: (_s, _t, url) => { win.location.pathname = url; } },
    dispatchEvent() {}, addEventListener() {},
  };
  const timers = [];
  const box = { window: win, document: doc, Event: class {}, setTimeout: (f) => timers.push(f), console };
  vm.createContext(box);
  vm.runInContext(src, box);
  const flush = () => { while (timers.length) timers.shift()(); };
  const resize = (w, h) => {
    const before = lists.map((l) => l.matches);
    view.w = w; view.h = h;
    lists.forEach((l, i) => { if (l.matches !== before[i]) l.handlers.forEach((f) => f()); });
    flush();
  };
  flush();
  return { win, doc, resize };
}
const field = { tagName: 'HA-TEXTFIELD', shadowRoot: { activeElement: { tagName: 'INPUT', type: 'text' } } };

// Keyboard on a landscape tablet: height only, stays (the #353 case).
{
  const t = setup();
  t.doc.activeElement = field;
  t.resize(1097, 318);
  assert.equal(t.win.location.pathname, '/house-test/home', 'keyboard: stays');
}
// Rotation to portrait while typing: the width says phone, switch.
{
  const t = setup();
  t.doc.activeElement = field;
  t.resize(1097, 318);
  t.resize(685, 700);
  assert.equal(t.win.location.pathname, '/house-test-mobile/home', 'rotation while typing: switches');
}
// Narrow desktop window while a search field has focus: switch.
{
  const t = setup();
  t.doc.activeElement = { tagName: 'INPUT', type: 'search' };
  t.resize(600, 900);
  assert.equal(t.win.location.pathname, '/house-test-mobile/home', 'narrow window while typing: switches');
}
// Back to the desktop while typing (wider window on the mobile dashboard): switch.
{
  const t = setup('/house-test-mobile/home');
  t.resize(600, 900);
  t.doc.activeElement = field;
  t.resize(1200, 900);
  assert.equal(t.win.location.pathname, '/house-test/home', 'wider window while typing: back to desktop');
}
console.log('redirect_typing_rotate: ok');
