// @deckt: custom_components/casora/scripts/casora-redirect.js
// The soft keyboard shrinks an Android WebView to ~1097x318, the height query matches and the redirect
// closed the popup the user was typing in. Expected: no switch while a text field has focus (also inside a
// shadow root); after focusout it checks again. Without focus the redirect works as before.
//   node dev/unit/redirect_keep_focus.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-redirect.js', import.meta.url), 'utf8');

function setup({ toggle = 'on' } = {}) {
  const timers = [];
  const docHandlers = {};
  const mq = { matches: false, handlers: [], addEventListener(_, f) { this.handlers.push(f); } };
  const hass = {
    states: { 'input_boolean.casora_dashboard_redirect': { state: toggle } },
    panels: { 'house-test': {}, 'house-test-mobile': {} },
  };
  const doc = {
    readyState: 'complete', activeElement: null,
    querySelector: () => ({ hass }),
    addEventListener: (type, f) => { docHandlers[type] = f; },
  };
  const win = {
    matchMedia: () => mq,
    location: { pathname: '/house-test/home' },
    history: { replaceState: (_s, _t, url) => { win.location.pathname = url; } },
    dispatchEvent() {}, addEventListener() {},
  };
  const box = { window: win, document: doc, Event: class {}, setTimeout: (f) => timers.push(f), console };
  vm.createContext(box);
  vm.runInContext(src, box);
  const flush = () => { while (timers.length) timers.shift()(); };
  const resize = (small) => { mq.matches = small; mq.handlers.forEach((f) => f()); flush(); };
  return { win, doc, docHandlers, resize, flush };
}

// No focus: a small window switches to the mobile dashboard and back, as before.
{
  const t = setup();
  t.resize(true);
  assert.equal(t.win.location.pathname, '/house-test-mobile/home');
  t.resize(false);
  assert.equal(t.win.location.pathname, '/house-test/home');
}
// Toggle off: nothing switches.
{
  const t = setup({ toggle: 'off' });
  t.resize(true);
  assert.equal(t.win.location.pathname, '/house-test/home');
}
// A focused text field: the keyboard shrinks the window, the dashboard stays; on focusout it switches.
for (const [name, el] of [
  ['input', { tagName: 'INPUT', type: 'text' }],
  ['textarea', { tagName: 'TEXTAREA' }],
  ['contenteditable', { tagName: 'DIV', isContentEditable: true }],
  ['input in a shadow root', { tagName: 'CASORA-POPUP', shadowRoot: { activeElement: { tagName: 'INPUT', type: 'search' } } }],
]) {
  const t = setup();
  t.doc.activeElement = el;
  t.resize(true);
  assert.equal(t.win.location.pathname, '/house-test/home', name + ': stays while focused');
  t.doc.activeElement = null;
  t.docHandlers.focusout();
  t.flush();
  assert.equal(t.win.location.pathname, '/house-test-mobile/home', name + ': switches after focusout');
}
// A focused checkbox opens no keyboard: the redirect still works.
{
  const t = setup();
  t.doc.activeElement = { tagName: 'INPUT', type: 'checkbox' };
  t.resize(true);
  assert.equal(t.win.location.pathname, '/house-test-mobile/home');
}
console.log('redirect_keep_focus: ok');
