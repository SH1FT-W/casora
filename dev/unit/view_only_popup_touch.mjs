// @deckt: custom_components/casora/scripts/casora-core.js#viewGuard,fire custom_components/casora/scripts/local/47-media-extra.js#_casoraMediaGroup
// View only blocks popup control taps from a mouse and a finger, while the finger's popup tap
// dispatcher remains the real movement-aware route used when button-card consumes the click echo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadDashboardScripts } from './lib/dashboard_scripts.mjs';
import { withStub } from './lib/dom_env.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, ROOT), 'utf8');
const listeners = { window: new Map(), document: new Map() };
const add = (where) => (type, fn, options) => {
  const entries = listeners[where].get(type) || [];
  entries.push({ fn, options });
  listeners[where].set(type, entries);
};

const sent = [], notices = [];
const wasteSent = [];
const hass = {
  states: {
    'media_player.source': {
      state: 'playing',
      attributes: { group_members: ['media_player.source', 'media_player.target'], supported_features: 524288 },
    },
    'media_player.target': {
      state: 'playing',
      attributes: { group_members: ['media_player.source', 'media_player.target'], supported_features: 524288 },
    },
  },
  entities: {
    'media_player.source': { platform: 'music_assistant' },
    'media_player.target': { platform: 'music_assistant' },
  },
  devices: {},
  areas: {},
  callService: (...args) => { sent.push(args); return Promise.resolve(); },
};
const ha = { hass };
const document = withStub({
  addEventListener: add('document'),
  querySelector: (selector) => selector === 'home-assistant' ? ha : null,
});
globalThis.document = document;
globalThis.addEventListener = add('window');
globalThis.removeEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.setTimeout = () => 0;
globalThis.clearTimeout = () => {};
globalThis.setInterval = () => 0;
globalThis.clearInterval = () => {};
globalThis.requestAnimationFrame = () => 0;

const failedLoads = await loadDashboardScripts(read, ROOT);
assert.deepEqual(failedLoads, [], 'dashboard scripts load through the shared unit runtime loader');
hass.connection = { sendMessagePromise: (message) => { wasteSent.push(message); return Promise.resolve({}); } };
window.casoraNotice = (notice) => notices.push(notice.message);
window.casoraHaptic = () => {};
window.casoraPopup = {
  current: { title: 'source' },
  element: {
    nodeType: 1,
    tagName: 'CASORA-POPUP',
    hasAttribute: (name) => name === 'open' || name === 'view-only',
    classList: { contains: () => false },
  },
};
window._casoraNotifyOpenViaCard = () => {};

const targetRow = { id: 'media_player.target', on: true, self: false };
const moveHtml = window._casoraMediaGroup.moveHtml('media_player.source', targetRow);
assert.match(moveHtml, /data-casora-page="musicMove\|media_player\.source\|media_player\.target"/);
assert.match(moveHtml, /data-casora-act=""/);
const groupService = window._casoraMediaGroup.rowSvc('media_player.source', targetRow);

const element = (dataset = {}, className = '', tagName = 'BUTTON') => {
  const attrs = new Set(Object.keys(dataset).map((key) => 'data-' + key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())));
  return {
    nodeType: 1, tagName, dataset, className,
    classList: { contains: (name) => className.split(/\s+/).includes(name) },
    hasAttribute: (name) => attrs.has(name),
    getAttribute: (name) => name === 'role' ? null : attrs.has(name)
      ? dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] ?? '' : null,
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
  };
};
const content = element({}, 'content', 'DIV');
const popup = window.casoraPopup.element;
const pathFor = (target) => [target, content, popup];
const dispatch = (type, path) => {
  const ev = {
    type, target: path[0], detail: 0,
    touches: type === 'touchstart' ? [{ clientX: 8, clientY: 9 }]
      : type === 'touchmove' ? [{ clientX: 40, clientY: 9 }] : [],
    changedTouches: [{ clientX: 8, clientY: 9 }],
    composedPath: () => path,
    preventDefault() { this.prevented = true; },
    stopPropagation() { this.propagationStopped = true; },
    stopImmediatePropagation() { this.immediateStopped = true; },
  };
  for (const { fn, options } of listeners.window.get(type) || []) {
    if (options !== true && !options?.capture) continue;
    fn(ev);
    if (ev.immediateStopped) return ev;
  }
  for (const { fn, options } of listeners.document.get(type) || []) {
    if (options !== true && !options?.capture) continue;
    fn(ev);
    if (ev.immediateStopped) return ev;
  }
  return ev;
};
const mouseClick = (target) => dispatch('click', pathFor(target));
const tick = () => new Promise((resolve) => setImmediate(resolve));
const fingerTap = async (target) => {
  window._casoraUILastTap = 0;
  window._casoraLastScrollTs = 0;
  dispatch('touchstart', pathFor(target));
  dispatch('touchend', pathFor(target));
  await tick();
};
const fingerSwipe = async (target) => {
  window._casoraUILastTap = 0;
  window._casoraLastScrollTs = 0;
  dispatch('touchstart', pathFor(target));
  dispatch('touchmove', pathFor(target));
  return dispatch('touchend', pathFor(target));
};
const tapPath = async (path) => {
  window._casoraUILastTap = 0;
  window._casoraLastScrollTs = 0;
  dispatch('touchstart', path);
  const ended = dispatch('touchend', path);
  await tick();
  return ended;
};

const moveButton = element({ casoraPage: 'musicMove|media_player.source|media_player.target', casoraAct: '' });
assert.equal(mouseClick(moveButton).immediateStopped, true, 'mouse Move here is blocked');
assert.equal(sent.length, 0, 'mouse Move here sends nothing');
assert.equal(notices.length, 1, 'mouse Move here shows one hint');
notices.length = 0;
await fingerTap(moveButton);
assert.equal(sent.length, 0, 'View-only finger tap on Move here sends nothing');
assert.equal(notices.length, 1, 'View-only finger tap on Move here shows one hint');

notices.length = 0;
const groupButton = element({ casoraSvc: JSON.stringify(groupService) }, 'hui-row');
assert.equal(mouseClick(groupButton).immediateStopped, true, 'mouse Play together row is blocked');
assert.equal(sent.length, 0, 'mouse Play together row sends nothing');
assert.equal(notices.length, 1, 'mouse Play together row shows one hint');
notices.length = 0;
await fingerTap(groupButton);
assert.equal(sent.length, 0, 'View-only finger tap on Play together row sends nothing');
assert.equal(notices.length, 1, 'View-only finger tap on Play together row shows one hint');

notices.length = 0;
const sliderHtml = window._casoraUI.slider({
  value: 40, bar: true, svc: { domain: 'light', service: 'turn_on', target: { entity_id: 'light.test' } },
});
const sliderPayload = sliderHtml.match(/data-casora-slider="([^"]+)"/)?.[1];
assert.ok(sliderPayload, 'the real popup slider renderer emits a slider target');
const slider = element({ casoraSlider: sliderPayload }, 'hui-sl', 'DIV');
const sliderEnd = await tapPath(pathFor(slider));
assert.equal(sent.length, 0, 'View-only finger tap on a slider sends no service');
assert.equal(notices.length, 1, 'View-only finger tap on a slider shows one hint');
assert.equal(sliderEnd.immediateStopped, true, 'the real popup slider touch is intercepted before its action route');
notices.length = 0;
const sliderSwipe = await fingerSwipe(slider);
assert.equal(sliderSwipe.immediateStopped, true, 'movement on the real popup slider is intercepted before its drag route');
assert.equal(sent.length, 0, 'View-only movement across the real popup slider sends no service');
assert.equal(notices.length, 0, 'movement across the real popup slider shows no hint');

notices.length = 0;
const waste = { today: '2026-12-27', days: 0, next: { label: 'Collection' } };
const wasteHtml = window._casoraWasteOut.rowHtml(hass, waste);
const wasteKey = window._casoraWasteOut.key(waste);
assert.match(wasteHtml, new RegExp(`data-casora-wasteout="${wasteKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
const wasteBox = element({ casoraWasteoutBox: '', casoraWasteoutW: JSON.stringify({ label: 'Collection', days: 0 }) }, 'box', 'DIV');
const wasteSwitch = element({ casoraWasteout: wasteKey }, '', 'DIV');
const wasteEnd = await tapPath([wasteSwitch, wasteBox, content, popup]);
assert.equal(wasteSent.length, 0, 'View-only touch on the actual local waste switch sends no write');
assert.equal(notices.length, 1, 'the actual local waste switch shows one View-only hint');
assert.equal(wasteEnd.immediateStopped, true, 'the actual local switch route is intercepted before casoraTap');
mouseClick(wasteSwitch);
assert.equal(notices.length, 1, 'a click echo after the actual local switch touch does not show a second hint');

notices.length = 0;
const nav = element({ casoraPage: 'openTest|allowed' });
let opened = '';
window._casoraPages = { openTest: (arg) => { opened = arg; } };
await fingerTap(nav);
assert.equal(opened, 'allowed', 'opening-only popup navigation remains available');
assert.equal(sent.length, 0, 'opening-only navigation sends no service');
assert.equal(notices.length, 0, 'opening-only navigation shows no View-only hint');

notices.length = 0;
const contentBlank = element({}, 'blank');
await fingerSwipe(contentBlank);
assert.equal(sent.length, 0, 'scrolling in popup content sends no service');
assert.equal(notices.length, 0, 'scrolling in popup content shows no View-only hint');
await fingerSwipe(moveButton);
assert.equal(sent.length, 0, 'moving a finger across Move here does not activate it');
assert.equal(notices.length, 0, 'moving a finger across Move here shows no View-only hint');

notices.length = 0;
const keyboard = {
  ...moveButton, type: 'keydown', key: 'Enter',
  composedPath: () => pathFor(moveButton),
  preventDefault() { this.prevented = true; },
  stopImmediatePropagation() { this.immediateStopped = true; },
};
for (const { fn, options } of listeners.window.get('keydown') || []) {
  if (options === true || options?.capture) fn(keyboard);
}
assert.equal(keyboard.immediateStopped, true, 'keyboard activation remains blocked');
assert.equal(notices.length, 1, 'keyboard activation shows one hint');

console.log('view_only_popup_touch: ok');
