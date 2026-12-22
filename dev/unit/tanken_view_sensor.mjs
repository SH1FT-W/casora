// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.viewHtml,K.open,K.openFor,K.carSensor
// Tanken view opens from a Tanken sensor id into the popup it is given (prefactor, no behaviour change). The car popup
// path does the car lookup and hands over the sensor id; the view itself never looks up a car device.
//   node dev/unit/tanken_view_sensor.mjs
// Fake hass and popup only ("tanken_fresh" style): no browser, no jsdom.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const SRC = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/12-tanken.js', import.meta.url), 'utf8');
const SID = 'sensor.casora_tanken_home_e10';
const STATES = {
  [SID]: { entity_id: SID, state: '1.749', last_updated: '2026-12-01T10:00:00+00:00',
    attributes: { fuel: 'e10', origin: 'home', source: 'fuel_prices', stations: [], typical: null, learn_days_left: 0, updated: null } },
};

// Minimal element stand-in: appendChild records, everything else is inert.
const el = (over = {}) => Object.assign({
  children: [], style: {}, dataset: {}, classList: { contains: () => false }, hidden: false, className: '',
  innerHTML: '', textContent: '', isConnected: true, scrollTop: 0, offsetWidth: 0, offsetHeight: 0, offsetLeft: 0, offsetTop: 0,
  appendChild(c) { this.children.push(c); return c; }, remove() {}, setAttribute() {}, getAttribute: () => null,
  removeAttribute() {}, toggleAttribute() {}, hasAttribute: () => false, addEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }),
}, over);

// A popup as the view sees it: a shadow root with the content container, close button, surface and title.
function fakePop() {
  const parts = { '.content .container': el(), '.header-close': el(), '.surface': el(), '.header-title': el({ textContent: 'Auto' }), '.content': el() };
  return { shadowRoot: { querySelector: (s) => parts[s] || null }, parts, hasAttribute: (a) => a === 'open', toggleAttribute() {},
    style: { getPropertyValue: () => '', removeProperty() {}, setProperty() {} } };
}

const win = globalThis;
loadSaverClock(win);
const hassDoc = { querySelector: () => ({ hass: { entities: {}, locale: { language: 'de' }, states: STATES } }) };
win.window = win;
win.document = Object.assign(hassDoc, { createElement: () => el(), addEventListener() {} });
win.addEventListener = () => {};
win.removeEventListener = () => {};
win.requestAnimationFrame = () => 0;
win.innerWidth = 800;
win.MutationObserver = class { observe() {} disconnect() {} };
win.casoraPopup = undefined;
win._casoraUI = { line: (a, b) => `<line>${a}</line>`, label: (x) => `<label>${x}</label>`, group: () => '<group/>',
  segments: () => '<seg/>', tokens: {} };
win._casoraCar = undefined;
new Function(SRC)();
const K = win._casoraTank;

// 1) The view draws from a sensor id, with no car device anywhere (no _casoraCar, no car entities).
const html = K.viewHtml(SID, STATES, 'guenstig', false, 0, {});
// A fuel_prices sensor: 2 decimals here, 3 once the view's three-decimals rule for the Fuel Prices integration is in; both are right.
const PRICE = /ab (1,75|1,749) €/;
assert.match(html, PRICE, 'the view shows the price of the sensor it was given');

// 1b) Opens into the popup it is given: the box lands in that popup, not in the open casoraPopup.
const given = fakePop();
assert.equal(K.open(SID, given, () => ({})), true, 'opens into the given popup');
assert.equal(given.parts['.content .container'].children.length, 1, 'the view box is appended to the given popup');
K.leave(true);

// 2) The car popup path still opens the view: lookup by the car device, then the sensor id is handed over.
win._casoraHH = { on: () => true };
const car = { map: () => ({ a: 'car_x' }), read: () => ({ tank: 40, range: 300 }) };
win._casoraCar = car;
win.document = Object.assign({ querySelector: () => ({ hass: { entities: { car_x: { device_id: 'D' } }, states: {
  [SID]: { ...STATES[SID], attributes: { ...STATES[SID].attributes, car_device_id: 'D' } } }, locale: { language: 'de' } } }) },
  { createElement: () => el(), addEventListener() {} });
const carRow = K.row('p', { [SID]: { ...STATES[SID], attributes: { ...STATES[SID].attributes, car_device_id: 'D' } } });
assert.ok(carRow.includes('data-casora-tank="p"'), 'the car popup row carries the car prefix for the tap');
const carPop = fakePop();
win.casoraPopup = { element: carPop };
assert.equal(K.openFor('p'), true, 'the car popup path opens the view in the open popup');
assert.equal(carPop.parts['.content .container'].children.length, 1, 'the car path draws into that popup');
K.leave(true);
win.casoraPopup = undefined;

// 3) The view never reads a car: with a car module that throws on every call, the sensor view still works.
win._casoraCar = { map() { throw new Error('view looked up a car'); }, read() { throw new Error('view read a car'); } };
assert.match(K.viewHtml(SID, STATES, 'guenstig', false, 0, {}), PRICE, 'the view renders without the car module');
const quiet = fakePop();
assert.equal(K.open(SID, quiet, () => ({})), true);
K.leave(true);

console.log('ok tanken_view_sensor');
