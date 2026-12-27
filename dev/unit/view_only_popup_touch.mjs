// @deckt: custom_components/casora/scripts/casora-core.js#viewGuard,viewTouchStart,viewTouchMove,viewTouchFinish,fire custom_components/casora/scripts/local/47-media-extra.js#_casoraMediaGroup
// View-only popup touch: a control inside a View-only popup sends nothing and shows one hint. An opening row, a map,
// a sheet swipe and a copy of an allowed finger still work. Covers the window guard and sheet-drag forwarding (casora-core),
// the control markers (VIEW_CTL, alarm included), opening routes, copies, and a lost touchend.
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

// Keeps the real casora-popup class so the sheet drag handlers can be built below (see the real-handler block).
const definedElements = {};
globalThis.customElements = { ...globalThis.customElements, define: (name, cls) => { definedElements[name] = cls; } };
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
const moreHtml = window._casoraUI.more('view-only-test', '', { keep: true });
assert.match(moreHtml, /data-casora-open=""/, 'the rendered expander header is an opening-only route');
const armedRow = {
  entity: 'light.fixture', svc: { domain: 'light', service: 'turn_on', target: { entity_id: 'light.fixture' } },
  confirm: 'Confirm', action: 'On',
  actionLive: { domain: 'light', service: 'turn_on', target: { entity_id: 'light.fixture' } },
};
const originalGetComputedStyle = globalThis.getComputedStyle;
const renderedGroups = {};
for (const layout of ['legacy', 'soft']) {
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => layout === 'soft' ? 'soft' : '' });
  window._casoraUI.soft(true);
  renderedGroups[layout] = window._casoraUI.group([armedRow], 'Fixture');
}
if (originalGetComputedStyle) globalThis.getComputedStyle = originalGetComputedStyle;
else delete globalThis.getComputedStyle;
window._casoraUI.soft(true);
const renderedLiveActions = Object.values(renderedGroups).map((html) => {
  const tags = [...html.matchAll(/<div\b[^>]*data-casora-live="act"[^>]*>/g)].map(([tag]) => tag);
  assert.equal(tags.length, 1, 'each renderer emits one live armed action');
  return tags[0].match(/(?:^|\s)data-casora-act(?==|\s|>)/g)?.length || 0;
});
assert.equal(renderedLiveActions[0], 1, 'legacy renderer emits only one action marker on a live armed action');
assert.equal(renderedLiveActions[1], 1, 'soft renderer emits only one action marker on a live armed action');
const popupSource = read('custom_components/casora/scripts/casora-core.js');
assert.match(popupSource, /--casora-view-popup-touch-action:\s*none;/, 'editable popup host defaults to no control panning');
assert.match(popupSource, /:host\(\[view-only\]\)\s*\{\s*--casora-view-popup-touch-action:\s*pan-y;/,
  'View-only popup host permits vertical native scrolling');
assert.match(read('custom_components/casora/scripts/local/13-schloss.js'), /data-casora-open="" data-csl-more=/,
  'the lock history route stays opening-only');
assert.match(read('custom_components/casora/scripts/local/02-devices.js'), /data-casora-open="" data-casora-more-tg=/,
  'the dishwasher program expansion stays opening-only');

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
const dispatch = (type, path, extra = {}) => {
  const ev = {
    type, target: path[0], detail: 0,
    cancelable: true,
    touches: type === 'touchstart' ? [{ identifier: 1, clientX: 8, clientY: 9 }]
      : type === 'touchmove' ? [{ identifier: 1, clientX: 40, clientY: 9 }] : [],
    changedTouches: [{ identifier: 1, clientX: 8, clientY: 9 }],
    composedPath: () => path,
    preventDefault() { this.prevented = true; },
    stopPropagation() { this.propagationStopped = true; },
    stopImmediatePropagation() { this.immediateStopped = true; },
    ...extra,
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
const mouseClick = (target) => {
  const path = pathFor(target);
  dispatch('pointerdown', path, { pointerType: 'mouse' });
  dispatch('mousedown', path, { button: 0 });
  return dispatch('click', path, { detail: 1, pointerType: 'mouse' });
};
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
  dispatch('touchmove', pathFor(target), {
    touches: [{ identifier: 1, clientX: 40, clientY: 9 }],
    changedTouches: [{ identifier: 1, clientX: 40, clientY: 9 }],
  });
  return dispatch('touchend', pathFor(target));
};
const fingerJitter = async (target) => {
  window._casoraUILastTap = 0;
  window._casoraLastScrollTs = 0;
  dispatch('touchstart', pathFor(target));
  dispatch('touchmove', pathFor(target), {
    touches: [{ identifier: 1, clientX: 18, clientY: 9 }],
    changedTouches: [{ identifier: 1, clientX: 18, clientY: 9 }],
  });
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
const multiTouchPath = (type, path, touches, changedTouches, extra = {}) =>
  dispatch(type, path, { touches, changedTouches, ...extra });

const moveButton = element({ casoraPage: 'musicMove|media_player.source|media_player.target', casoraAct: '' });
assert.equal(mouseClick(moveButton).immediateStopped, true, 'mouse Move here is blocked');
assert.equal(sent.length, 0, 'mouse Move here sends nothing');
assert.equal(notices.length, 1, 'mouse Move here shows one hint');
const coffeeStart = element({ casoraMi: 'coffee-start:fixture|espresso', casoraAct: '' });
assert.equal(mouseClick(coffeeStart).immediateStopped, true, 'a routed pseudo-entity mutation is blocked by its action marker');
const routedOpen = element({ casoraOpen: '', casoraVroom: 'room-fixture' });
assert.equal(mouseClick(routedOpen).immediateStopped, undefined, 'an explicitly marked custom opening route remains available');
notices.length = 0;
const nestedRow = element({ casoraMi: 'coffee-start:fixture|espresso' }, 'hui-row', 'DIV');
const nestedSvc = element({ casoraSvc: JSON.stringify(groupService) }, '', 'BUTTON');
const nestedPath = [nestedSvc, nestedRow, content, popup];
const nestedMouse = dispatch('click', nestedPath, { detail: 1, pointerType: 'mouse' });
assert.equal(nestedMouse.immediateStopped, true, 'a data-casora-svc child inside an opening row is blocked for a mouse');
assert.equal(notices.length, 1, 'the nested data-casora-svc mouse click shows one hint');
notices.length = 0;
const nestedFinger = await tapPath(nestedPath);
assert.equal(nestedFinger.immediateStopped, true, 'a data-casora-svc child inside an opening row is blocked for a finger');
assert.equal(sent.length, 0, 'a finger on the nested data-casora-svc child sends nothing');
assert.equal(notices.length, 1, 'the nested data-casora-svc finger tap shows one hint');
notices.length = 0;
for (const marker of ['data-casora-cf', 'data-casora-arm', 'data-casora-slider', 'data-casora-act']) {
  const child = element({}, '', 'BUTTON');
  child.hasAttribute = (name) => name === marker;
  child.getAttribute = (name) => name === marker ? '' : null;
  assert.equal(dispatch('click', [child, nestedRow, content, popup], { detail: 1, pointerType: 'mouse' }).immediateStopped, true,
    `a ${marker} child inside an opening row is blocked`);
}
notices.length = 0;
await fingerTap(moveButton);
assert.equal(sent.length, 0, 'View-only finger tap on Move here sends nothing');
assert.equal(notices.length, 1, 'View-only finger tap on Move here shows one hint');
notices.length = 0;
const copiedTouch = { identifier: 41, clientX: 8, clientY: 9 };
multiTouchPath('touchstart', pathFor(moveButton), [copiedTouch], [copiedTouch], {
  isTrusted: true, timeStamp: 1000,
});
const duplicateTouchStart = dispatch('touchstart', pathFor(moveButton), {
  isTrusted: false, timeStamp: 1001,
  touches: [copiedTouch], changedTouches: [copiedTouch],
});
assert.equal(duplicateTouchStart.immediateStopped, true, 'a button-card redispatch for a blocked finger stays shielded');
const copiedTouchEnd = multiTouchPath('touchend', pathFor(moveButton), [], [copiedTouch]);
assert.equal(copiedTouchEnd.immediateStopped, true, 'the original finger end stays shielded after the redispatch');
assert.equal(notices.length, 1, 'a same-id untrusted redispatch does not become multi-touch or lose its tap hint');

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
assert.match(sliderHtml, /touch-action:var\(--casora-view-popup-touch-action, none\)/,
  'the production slider CSS uses the scoped host policy with the editable none fallback');
const globalGetComputedStyle = globalThis.getComputedStyle;
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
window._casoraUI.soft(true);
const verticalSliderHtml = window._casoraUI.slider({
  value: 40, svc: { domain: 'light', service: 'turn_on', target: { entity_id: 'light.test' } },
});
if (globalGetComputedStyle) globalThis.getComputedStyle = globalGetComputedStyle;
else delete globalThis.getComputedStyle;
window._casoraUI.soft(true);
assert.match(verticalSliderHtml, /cursor:ns-resize;touch-action:var\(--casora-view-popup-touch-action, none\)/,
  'the production vertical slider CSS uses the scoped host policy with the editable none fallback');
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
dispatch('touchstart', pathFor(slider));
const sliderScroll = dispatch('touchmove', pathFor(slider), {
  touches: [{ identifier: 1, clientX: 8, clientY: 80 }],
  changedTouches: [{ identifier: 1, clientX: 8, clientY: 80 }],
});
assert.equal(sliderScroll.prevented, undefined, 'a vertical slider gesture does not cancel native sheet scrolling');
assert.equal(sliderScroll.immediateStopped, true, 'a vertical slider gesture still cannot reach the slider action route');
dispatch('touchend', pathFor(slider));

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
dispatch('click', pathFor(wasteSwitch), {
  detail: 1, pointerType: 'touch', sourceCapabilities: { firesTouchEvents: true },
});
assert.equal(notices.length, 1, 'a touch-generated click echo does not show a second hint');
mouseClick(wasteSwitch);
assert.equal(notices.length, 2, 'a real mouse click after touch is not swallowed as a stale click echo');
notices.length = 0;
const standaloneTouchClick = dispatch('click', pathFor(moveButton), {
  detail: 1, pointerType: 'touch', sourceCapabilities: { firesTouchEvents: true },
});
assert.equal(standaloneTouchClick.immediateStopped, true, 'a standalone touch click remains blocked');
assert.equal(notices.length, 1, 'a standalone blocked touch click shows its View-only hint');
notices.length = 0;
dispatch('touchstart', pathFor(wasteSwitch));
const uncancelableEnd = dispatch('touchend', pathFor(wasteSwitch), { cancelable: false });
assert.equal(uncancelableEnd.prevented, undefined, 'a non-cancelable touchend is not passed to preventDefault');
assert.equal(uncancelableEnd.immediateStopped, true, 'a non-cancelable touchend still blocks action listeners');

notices.length = 0;
const cancelledTouch = { identifier: 52, clientX: 8, clientY: 9 };
multiTouchPath('touchstart', pathFor(wasteSwitch), [cancelledTouch], [cancelledTouch]);
const cancelEnd = multiTouchPath('touchcancel', pathFor(wasteSwitch), [], [cancelledTouch]);
assert.equal(cancelEnd.immediateStopped, true, 'cancelling a blocked finger still shields its local route');
assert.equal(notices.length, 0, 'touchcancel cleans up without announcing a tap');
await fingerTap(wasteSwitch);
assert.equal(notices.length, 1, 'a fresh touch after cancellation starts a clean gesture');

notices.length = 0;
const touchOne = { identifier: 11, clientX: 8, clientY: 9 };
const touchTwo = { identifier: 22, clientX: 90, clientY: 90 };
const mixedNav = element({ casoraPage: 'openTest|allowed' });
multiTouchPath('touchstart', pathFor(wasteSwitch), [touchOne], [touchOne]);
multiTouchPath('touchstart', pathFor(mixedNav), [touchOne, touchTwo], [touchTwo]);
multiTouchPath('touchend', pathFor(wasteSwitch), [touchTwo], [touchOne]);
const allowedSecondEnd = multiTouchPath('touchend', pathFor(mixedNav), [], [touchTwo]);
assert.equal(allowedSecondEnd.immediateStopped, undefined, 'ending an allowed second finger preserves its opening route');
assert.equal(wasteSent.length, 0, 'a second allowed finger cannot release a blocked local switch route');
assert.equal(notices.length, 0, 'a mixed two-finger gesture does not leave a stale switch hint');
const allowedFirst = element({ casoraPage: 'openTest|allowed-first' });
const firstAllowedTouch = { identifier: 31, clientX: 20, clientY: 20 };
const secondBlockedTouch = { identifier: 32, clientX: 30, clientY: 30 };
multiTouchPath('touchstart', pathFor(allowedFirst), [firstAllowedTouch], [firstAllowedTouch]);
multiTouchPath('touchstart', pathFor(wasteSwitch), [firstAllowedTouch, secondBlockedTouch], [secondBlockedTouch]);
const allowedEnd = multiTouchPath('touchend', pathFor(allowedFirst), [secondBlockedTouch], [firstAllowedTouch]);
assert.equal(allowedEnd.immediateStopped, undefined, 'ending an allowed finger does not cancel its unrelated touchend');
const blockedEnd = multiTouchPath('touchend', pathFor(wasteSwitch), [], [secondBlockedTouch]);
assert.equal(blockedEnd.immediateStopped, true, 'the blocked finger still cannot reach its local action');
assert.equal(wasteSent.length, 0, 'a blocked second finger cannot invoke its local action');
assert.equal(notices.length, 0, 'a reversed mixed two-finger gesture does not leave a stale hint');
await fingerTap(wasteSwitch);
assert.equal(wasteSent.length, 0, 'a later single touch remains protected after the mixed gesture');
assert.equal(notices.length, 1, 'a later single touch produces exactly one hint');
notices.length = 0;

// A lost touchend (the popup redrew the element under the finger) must not leave a stale finger behind.
notices.length = 0;
const lostTouch = { identifier: 81, clientX: 8, clientY: 9 };
multiTouchPath('touchstart', pathFor(moveButton), [lostTouch], [lostTouch]);
await fingerTap(moveButton);
assert.equal(notices.length, 1, 'a touchstart after a lost touchend starts a fresh gesture and shows exactly one hint');
notices.length = 0;

// Button-card copies: a finger that starts on an opening row, then an untrusted same-id copy from an outer path
// without a marker, then the trusted touchend. The copy reuses the allowed decision: nothing stopped, no hint.
notices.length = 0;
sent.length = 0;
const copyPages = [];
window._casoraPages = { ...(window._casoraPages || {}), openTest: (arg) => copyPages.push(arg) };
const copyRow = element({ casoraPage: 'openTest|copy-row' }, 'hui-row', 'DIV');
const outerCopy = element({}, '', 'DIV');
const copyA = { identifier: 91, clientX: 8, clientY: 9 };
const startA = dispatch('touchstart', [copyRow, content, popup], { isTrusted: true, timeStamp: 3000, touches: [copyA], changedTouches: [copyA] });
const copyStartA = dispatch('touchstart', [outerCopy, content, popup], { isTrusted: false, timeStamp: 3001, touches: [copyA], changedTouches: [copyA] });
const endA = dispatch('touchend', [copyRow, content, popup], { isTrusted: true, timeStamp: 3100, touches: [], changedTouches: [copyA] });
assert.equal(startA.immediateStopped, undefined, 'a trusted finger on an opening row is not stopped');
assert.equal(copyStartA.immediateStopped, undefined, 'the button-card copy of an allowed finger is not stopped');
assert.equal(copyStartA.prevented, undefined, 'the button-card copy of an allowed finger is not prevented');
assert.equal(endA.immediateStopped, undefined, 'the trusted touchend of an allowed finger is not stopped');
assert.equal(notices.length, 0, 'an allowed finger shows no View-only hint');
assert.deepEqual(copyPages, ['copy-row'], 'the opening row opens for a finger behind a button-card copy');

notices.length = 0;
copyPages.length = 0;
const copyCtl = element({ casoraSvc: JSON.stringify(groupService) }, '', 'BUTTON');
const copyCtlRow = element({ casoraPage: 'openTest|copy-ctl' }, 'hui-row', 'DIV');
const copyB = { identifier: 92, clientX: 8, clientY: 9 };
const startB = dispatch('touchstart', [copyCtl, copyCtlRow, content, popup], { isTrusted: true, timeStamp: 4000, touches: [copyB], changedTouches: [copyB] });
const copyStartB = dispatch('touchstart', [outerCopy, content, popup], { isTrusted: false, timeStamp: 4001, touches: [copyB], changedTouches: [copyB] });
const endB = dispatch('touchend', [copyCtl, copyCtlRow, content, popup], { isTrusted: true, timeStamp: 4100, touches: [], changedTouches: [copyB] });
assert.equal(startB.immediateStopped, true, 'a control inside an opening row is blocked for a finger');
assert.equal(copyStartB.immediateStopped, true, 'the button-card copy of a blocked control finger stays blocked');
assert.equal(endB.immediateStopped, true, 'the touchend of a blocked control finger stays blocked');
assert.equal(notices.length, 1, 'a control inside an opening row shows exactly one hint');
assert.equal(sent.length, 0, 'a control inside an opening row sends nothing');
assert.deepEqual(copyPages, [], 'the control inside the row does not open the row');

// A new finger never inherits the decision of an old one: a finished gesture, and a lost touchend whose identifier comes back.
notices.length = 0;
const reuse = { identifier: 93, clientX: 8, clientY: 9 };
dispatch('touchstart', [copyRow, content, popup], { isTrusted: true, timeStamp: 5000, touches: [reuse], changedTouches: [reuse] });
dispatch('touchend', [copyRow, content, popup], { isTrusted: true, timeStamp: 5050, touches: [], changedTouches: [reuse] });
const blockedAfter = dispatch('touchstart', pathFor(moveButton), { isTrusted: true, timeStamp: 5100, touches: [reuse], changedTouches: [reuse] });
const blockedAfterEnd = dispatch('touchend', pathFor(moveButton), { isTrusted: true, timeStamp: 5150, touches: [], changedTouches: [reuse] });
assert.equal(blockedAfter.immediateStopped, true, 'a new finger after an allowed gesture is judged on its own: blocked here');
assert.equal(blockedAfterEnd.immediateStopped, true, 'the touchend of that new blocked finger is stopped');
assert.equal(notices.length, 1, 'the new blocked finger shows its own hint');
notices.length = 0;
copyPages.length = 0;
window._casoraUILastTap = 0;
const allowedAfter = dispatch('touchstart', [copyRow, content, popup], { isTrusted: true, timeStamp: 5200, touches: [reuse], changedTouches: [reuse] });
const allowedAfterEnd = dispatch('touchend', [copyRow, content, popup], { isTrusted: true, timeStamp: 5250, touches: [], changedTouches: [reuse] });
assert.equal(allowedAfter.immediateStopped, undefined, 'a new finger after a blocked gesture is judged on its own: allowed here');
assert.equal(allowedAfterEnd.immediateStopped, undefined, 'the touchend of that new allowed finger is not stopped');
assert.deepEqual(copyPages, ['copy-row'], 'the new allowed finger opens its row');
assert.equal(notices.length, 0, 'the new allowed finger shows no hint');

notices.length = 0;
const lostId = { identifier: 94, clientX: 8, clientY: 9 };
dispatch('touchstart', pathFor(moveButton), { isTrusted: true, timeStamp: 6000, touches: [lostId], changedTouches: [lostId] });
const reusedAllowed = dispatch('touchstart', [copyRow, content, popup], { isTrusted: true, timeStamp: 6100, touches: [lostId], changedTouches: [lostId] });
const reusedAllowedEnd = dispatch('touchend', [copyRow, content, popup], { isTrusted: true, timeStamp: 6150, touches: [], changedTouches: [lostId] });
assert.equal(reusedAllowed.immediateStopped, undefined, 'a trusted touchstart with a reused identifier replaces a lost blocked finger');
assert.equal(reusedAllowedEnd.immediateStopped, undefined, 'its touchend is not judged by the lost finger');
assert.equal(notices.length, 0, 'the lost blocked finger does not produce a hint for the new allowed finger');
notices.length = 0;

// House lights list (03-popups.js, room rows): the row opens the room, its round icon and switch stay blocked.
notices.length = 0;
const houseRoomRow = element({ casoraOpen: '', lpsTap: '{"a":"room","gid":"light.all","idx":0,"name":"Two"}' }, 'lps-row', 'DIV');
const houseRoomIcon = element({ casoraAct: '', lpsTap: '{"a":"scope","ids":["light.a","light.b"]}' }, 'lps-ic', 'DIV');
const houseRoomSwitch = element({ lpsTap: '{"a":"scope","ids":["light.a","light.b"]}' }, 'lps-sw', 'DIV');
houseRoomSwitch.getAttribute = (name) => (name === 'role' ? 'switch' : null);
assert.equal(mouseClick(houseRoomRow).immediateStopped, undefined, 'a mouse on a house room row opens it');
assert.equal(mouseClick(houseRoomIcon).immediateStopped, true, 'a mouse on the round icon of a house room stays blocked');
assert.equal(mouseClick(houseRoomSwitch).immediateStopped, true, 'a mouse on the switch of a house room stays blocked');
assert.equal(notices.length, 2, 'the two blocked house room controls show one hint each');
notices.length = 0;
const houseRoomFinger = await tapPath(pathFor(houseRoomRow));
assert.equal(houseRoomFinger.immediateStopped, undefined, 'a finger on a house room row opens it');
assert.equal(notices.length, 0, 'a finger on a house room row shows no hint');
const houseIconFinger = await tapPath(pathFor(houseRoomIcon));
assert.equal(houseIconFinger.immediateStopped, true, 'a finger on the round icon of a house room stays blocked');
const houseSwitchFinger = await tapPath(pathFor(houseRoomSwitch));
assert.equal(houseSwitchFinger.immediateStopped, true, 'a finger on the switch of a house room stays blocked');
assert.equal(notices.length, 2, 'the finger on the icon and the switch each show one hint');
notices.length = 0;

// Media detail (casora-core.js mediaRow): the overlay opens for a finger; its back button and its backdrop close it.
const mediaHtml = window._casoraUI.mediaRow([{ title: 'Film', image: null }], 'Medien', { tiles: true });
assert.match(mediaHtml, /<div class="hui-mov" data-casora-open="" hidden>/, 'the media detail overlay is an opening route for a finger');
notices.length = 0;
const mediaOverlay = element({ casoraOpen: '' }, 'hui-mov', 'DIV');
mediaOverlay.classList = { contains: (name) => name === 'hui-mov', add() {}, remove() {}, toggle() {} };
const mediaBack = element({}, 'hui-mback', 'DIV');
const mediaBackClick = dispatch('click', [mediaBack, mediaOverlay, content, popup], { detail: 1, pointerType: 'mouse' });
assert.equal(mediaBackClick.immediateStopped, undefined, 'a mouse on the media detail back button is not blocked');
const mediaBackTap = await tapPath([mediaBack, mediaOverlay, content, popup]);
assert.equal(mediaBackTap.immediateStopped, undefined, 'a finger on the media detail back button is not blocked');
const mediaBackdropClick = dispatch('click', [mediaOverlay, content, popup], { detail: 1, pointerType: 'mouse' });
assert.equal(mediaBackdropClick.immediateStopped, undefined, 'a mouse on the media detail backdrop is not blocked');
const mediaBackdropTap = await tapPath([mediaOverlay, content, popup]);
assert.equal(mediaBackdropTap.immediateStopped, undefined, 'a finger on the media detail backdrop is not blocked');
assert.equal(notices.length, 0, 'closing the media detail shows no View-only hint');
notices.length = 0;

// Light popup colour segment „Farbe“ (03-popups.js) opens the colour wheel page and sends nothing; the wheel's own ring
// and the library page's own taps stay blocked (they carry no marker).
notices.length = 0;
const farbe = element({ casoraWheel: 'light.a', casoraOpen: '' }, 'hui-sg', 'DIV');
assert.equal(mouseClick(farbe).immediateStopped, undefined, 'a mouse on the Farbe segment opens the wheel page');
assert.equal((await tapPath(pathFor(farbe))).immediateStopped, undefined, 'a finger on the Farbe segment opens the wheel page');
assert.equal(notices.length, 0, 'the Farbe segment shows no View-only hint');
// Stand-ins: the real wheel page is not rendered here. This only checks that a ring without a marker inside a page is blocked.
const wheelPage = element({}, '', 'CASORA-COLOR-WHEEL');
const wheelRing = element({}, 'hl-rb', 'DIV');
assert.equal(dispatch('click', [wheelRing, wheelPage, content, popup], { detail: 1, pointerType: 'mouse' }).immediateStopped, true,
  'a mouse on the colour wheel ring stays blocked');
assert.equal((await tapPath([wheelRing, wheelPage, content, popup])).immediateStopped, true,
  'a finger on the colour wheel ring stays blocked');
notices.length = 0;

// Media library row (59-media-library.js) opens the library page; a control in that page stays blocked.
const libraryHtml = window._casoraMediaLibrary.rowHtml('media_player.a');
assert.match(libraryHtml, /^<div data-casora-library="[^"]*" data-casora-open="" role="button"/,
  'the media library row is an opening route for a finger');
const libraryRow = element({ casoraLibrary: 'media_player.a', casoraOpen: '' }, '', 'DIV');
assert.equal(mouseClick(libraryRow).immediateStopped, undefined, 'a mouse on the media library row opens the library');
assert.equal((await tapPath(pathFor(libraryRow))).immediateStopped, undefined, 'a finger on the media library row opens the library');
assert.equal(notices.length, 0, 'the media library row shows no View-only hint');
// Stand-ins: the real library page is not rendered here. This only checks that a play control without a marker is blocked.
const libraryHost = element({}, '', 'CASORA-MEDIA-LIBRARY');
const libraryPlay = element({}, 'track-play', 'BUTTON');
assert.equal((await tapPath([libraryPlay, libraryHost, content, popup])).immediateStopped, true,
  'a finger on a play control inside the media library page stays blocked');
assert.equal(notices.length, 1, 'the blocked play control shows one hint');
notices.length = 0;

// Alarm moon and its menu rows, taken from the real stage render (07-weich-spezial.js): nothing sends, one hint per tap.
sent.length = 0;
const alarmStates = {
  'alarm_control_panel.home': { state: 'disarmed', attributes: { supported_features: 1 | 2 | 4 | 16 | 32, friendly_name: 'Alarm' } },
};
const alarmStage = window._casoraAlarmSoft.stage('alarm_control_panel.home', alarmStates);
const renderedElement = (pattern, tagName) => {
  const tag = alarmStage.match(pattern)[0];
  const dataset = {};
  for (const [, key, value] of tag.matchAll(/ data-casora-([a-z-]+)="([^"]*)"/g)) {
    dataset[('casora-' + key).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = value.replace(/&quot;/g, '"');
  }
  return element(dataset, '', tagName);
};
const alarmMoon = renderedElement(/<div class="hui-moon"[^>]*aria-label="Mehr[^"]*"[^>]*>/, 'DIV');
const alarmRow = renderedElement(/<i data-casora-mm-i="0"[^>]*>/, 'I');
const alarmMoonPath = [alarmMoon, content, popup];
const alarmRowPath = [alarmRow, alarmMoon, content, popup];
assert.equal(alarmMoon.dataset.casoraOpen, undefined, 'the Mehr moon of the alarm is not an opening route: its menu stays blocked');
notices.length = 0;
assert.equal(mouseClick(alarmMoon).immediateStopped, true, 'a mouse on the alarm Mehr moon is blocked');
assert.equal(notices.length, 1, 'a mouse on the alarm Mehr moon shows one hint');
notices.length = 0;
assert.equal((await tapPath(alarmMoonPath)).immediateStopped, true, 'a finger on the alarm Mehr moon is blocked');
assert.equal(notices.length, 1, 'a finger on the alarm Mehr moon shows one hint');
notices.length = 0;
assert.equal((await tapPath(alarmRowPath)).immediateStopped, true, 'a finger on an alarm menu row is blocked');
assert.equal(notices.length, 1, 'a finger on an alarm menu row shows one hint');
assert.equal(sent.length, 0, 'the alarm moon and its menu row send no service');
notices.length = 0;
const openParent = element({ casoraOpen: '' }, 'hui-row', 'DIV');
const alarmInOpen = element({ casoraAlarm: '{"domain":"alarm_control_panel","service":"alarm_arm_away"}' }, '', 'DIV');
assert.equal((await tapPath([alarmInOpen, openParent, content, popup])).immediateStopped, true,
  'a data-casora-alarm control inside a data-casora-open parent is blocked');
assert.equal(notices.length, 1, 'the alarm control inside an opening parent shows one hint');
notices.length = 0;

// Button-card's copy of an allowed finger's touchend, from an outer path with no marker, is not stopped (the window guard
// decided the real touch; the sheet's gesture ends on the real touchend).
const endCopy = { identifier: 95, clientX: 8, clientY: 9 };
const endCopyRow = element({ casoraPage: 'openTest|end-copy' }, 'hui-row', 'DIV');
dispatch('touchstart', [endCopyRow, content, popup], { isTrusted: true, timeStamp: 7000, touches: [endCopy], changedTouches: [endCopy] });
dispatch('touchstart', [outerCopy, content, popup], { isTrusted: false, timeStamp: 7001, touches: [endCopy], changedTouches: [endCopy] });
const endCopyEnd = dispatch('touchend', [outerCopy, content, popup], { isTrusted: false, timeStamp: 7100, touches: [], changedTouches: [endCopy] });
assert.equal(endCopyEnd.immediateStopped, undefined, 'the untrusted touchend copy of an allowed finger is not stopped');
assert.equal(notices.length, 0, 'the untrusted touchend copy of an allowed finger shows no hint');
dispatch('touchend', [endCopyRow, content, popup], { isTrusted: true, timeStamp: 7150, touches: [], changedTouches: [endCopy] });
notices.length = 0;

const lpsOpenRow = element({ casoraMi: 'light.fixture', lpsTap: '{"a":"mi","id":"light.fixture"}' }, 'lps-row', 'DIV');
const lpsActIcon = element({ casoraAct: '', lpsTap: '{"a":"toggle","id":"light.fixture"}' }, 'lps-ic', 'DIV');
assert.equal(mouseClick(lpsOpenRow).immediateStopped, undefined, 'an actual LPS opening row remains available');
assert.equal(mouseClick(lpsActIcon).immediateStopped, true, 'the LPS action child colliding with an opening row is blocked');
assert.equal(notices.length, 1, 'the colliding LPS action child shows one hint');
notices.length = 0;
// Rows and tiles that only open or show: a finger works as in Stable, and a control inside them stays blocked.
notices.length = 0;
const chartRow = element({ hpMetric: 'sensor.chart' }, 'hui-row', 'DIV');
assert.equal(mouseClick(chartRow).immediateStopped, undefined, 'a mouse on a chart-switch row (data-hp-metric) is not blocked');
await fingerTap(chartRow);
assert.equal(notices.length, 0, 'a finger on a chart-switch row shows no View-only hint');
const chartSwitch = element({}, '', 'HA-SWITCH');
assert.equal(dispatch('click', [chartSwitch, chartRow, content, popup], { detail: 1, pointerType: 'mouse' }).immediateStopped, true,
  'a switch inside a chart-switch row stays blocked');
assert.equal(notices.length, 1, 'the mouse on the switch inside a chart-switch row shows one hint');
notices.length = 0;
assert.equal((await tapPath([chartSwitch, chartRow, content, popup])).immediateStopped, true,
  'a finger on a switch inside a chart-switch row stays blocked');
assert.equal(notices.length, 1, 'the finger on the switch inside a chart-switch row shows one hint');
notices.length = 0;
const summaryRow = element({}, '', 'SUMMARY');
await fingerTap(summaryRow);
assert.equal(notices.length, 0, 'a finger on a details summary shows no View-only hint');
const haMap = element({}, '', 'HA-MAP');
haMap.localName = 'ha-map';
const maplibre = element({}, 'maplibregl-map', 'DIV');
const leaflet = element({}, 'leaflet-container', 'DIV');
for (const mapEl of [haMap, maplibre, leaflet]) {
  const mapTouch = await tapPath(pathFor(mapEl));
  assert.equal(mapTouch.immediateStopped, undefined, 'a finger on a map is not blocked, so the map pans');
  await fingerSwipe(mapEl);
}
assert.equal(notices.length, 0, 'panning a map shows no View-only hint');
const mediaTile = element({ casoraMedia: '0' }, 'hui-m', 'DIV');
await fingerTap(mediaTile);
assert.equal(notices.length, 0, 'a finger on a media tile (it shows its detail) shows no View-only hint');
notices.length = 0;

const localOpen = element({ casoraOpen: '', casoraMoreTg: '' }, 'hui-row', 'DIV');
assert.equal(mouseClick(localOpen).immediateStopped, undefined, 'local popup expansion remains available');

notices.length = 0;
const nav = element({ casoraPage: 'openTest|allowed' });
let opened = '';
window._casoraPages = { openTest: (arg) => { opened = arg; } };
await fingerTap(nav);
assert.equal(opened, 'allowed', 'opening-only popup navigation remains available');
assert.equal(notices.length, 0, 'opening-only navigation shows no View-only hint');

notices.length = 0;
const contentBlank = element({}, 'blank');
await fingerSwipe(contentBlank);
assert.equal(notices.length, 0, 'scrolling in popup content shows no View-only hint');
await fingerJitter(moveButton);
assert.equal(notices.length, 1, 'movement within the 10px touch slop remains a blocked tap and shows its hint');
notices.length = 0;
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

// Swipe down to close the phone sheet from blocked content: the guard hands the finger to the sheet's own handlers.
const sheetCalls = [];
let sheetDragging = false;
popup._sheetDrag = {
  start: (e) => sheetCalls.push(['start', e.type]),
  move: (e) => sheetCalls.push(['move', e.type]),
  end: (e) => sheetCalls.push(['end', e.type]),
  dragging: () => sheetDragging,
};
assert.match(popupSource, /addEventListener\('touchmove', viewTouchMove, \{ capture: true, passive: false \}\)/,
  'the View-only touchmove guard is registered non-passive so the sheet drag can preventDefault');
notices.length = 0;
const sheetPath = pathFor(moveButton);
const sheetStart = dispatch('touchstart', sheetPath);
const sheetMove = dispatch('touchmove', sheetPath, {
  touches: [{ identifier: 1, clientX: 8, clientY: 60 }],
  changedTouches: [{ identifier: 1, clientX: 8, clientY: 60 }],
});
const sheetEnd = dispatch('touchend', sheetPath);
assert.deepEqual(sheetCalls, [['start', 'touchstart'], ['move', 'touchmove'], ['end', 'touchend']],
  'a finger swipe on blocked content reaches the sheet start, move and end once each');
assert.equal(sheetStart.immediateStopped, true, 'the forwarded touchstart is still shielded from local routes');
assert.equal(sheetMove.immediateStopped, true, 'the forwarded touchmove is still shielded from local routes');
assert.equal(sheetMove.prevented, undefined, 'the guard itself never preventDefaults a touchmove');
assert.equal(sheetEnd.immediateStopped, true, 'the forwarded touchend is still shielded from local routes');
assert.equal(notices.length, 0, 'a swipe that moves the sheet shows no View-only hint');

sheetCalls.length = 0;
notices.length = 0;
await fingerTap(moveButton);
assert.deepEqual(sheetCalls, [['start', 'touchstart'], ['end', 'touchend']], 'a tap on blocked content ends the sheet gesture once');
assert.equal(notices.length, 1, 'a tap on blocked content still shows its hint');

sheetCalls.length = 0;
notices.length = 0;
sheetDragging = true;
dispatch('touchstart', sheetPath);
dispatch('touchmove', sheetPath, {
  touches: [{ identifier: 1, clientX: 8, clientY: 17 }],
  changedTouches: [{ identifier: 1, clientX: 8, clientY: 17 }],
});
dispatch('touchend', sheetPath);
sheetDragging = false;
assert.equal(notices.length, 0, 'a sheet drag under the touch slop still shows no hint');

sheetCalls.length = 0;
const cancelSheetTouch = { identifier: 61, clientX: 8, clientY: 9 };
multiTouchPath('touchstart', sheetPath, [cancelSheetTouch], [cancelSheetTouch]);
multiTouchPath('touchcancel', sheetPath, [], [cancelSheetTouch]);
assert.deepEqual(sheetCalls, [['start', 'touchstart'], ['end', 'touchcancel']], 'a cancelled blocked finger ends the sheet gesture once');

sheetCalls.length = 0;
const twoA = { identifier: 71, clientX: 8, clientY: 9 }, twoB = { identifier: 72, clientX: 80, clientY: 9 };
multiTouchPath('touchstart', sheetPath, [twoA], [twoA]);
multiTouchPath('touchstart', sheetPath, [twoA, twoB], [twoB]);
assert.deepEqual(sheetCalls, [['start', 'touchstart']], 'a second finger on blocked content does not start a sheet drag');
multiTouchPath('touchend', sheetPath, [twoA], [twoB]);
multiTouchPath('touchend', sheetPath, [], [twoA]);
assert.deepEqual(sheetCalls, [['start', 'touchstart'], ['end', 'touchend'], ['end', 'touchend']],
  'each ended blocked finger reaches the sheet end once');

sheetCalls.length = 0;
dispatch('click', sheetPath, { detail: 1, pointerType: 'mouse' });
assert.deepEqual(sheetCalls, [], 'mouse clicks never reach the sheet drag handlers');
popup._sheetDrag = null;

// The real _bindSheetDrag handlers on a fake sheet: the same forwarding, with the real drag code behind it.
const Popup = definedElements['casora-popup'];
assert.equal(typeof Popup?.prototype?._bindSheetDrag, 'function', 'the real casora-popup class is loaded for the sheet test');
const realPopup = {
  attrs: new Set(['open', 'view-only']),
  hasAttribute(name) { return this.attrs.has(name); },
  setAttribute(name) { this.attrs.add(name); },
  _isSheet: () => true, _dismissable: true, close() {},
};
const realSurface = { style: {}, offsetHeight: 400, addEventListener() {} };
const realContent = element({}, 'content', 'DIV');
realContent.scrollTop = 0;
Popup.prototype._bindSheetDrag.call(realPopup, realSurface, element({}, 'grab', 'DIV'), realContent);
const savedPopup = window.casoraPopup.element;
window.casoraPopup.element = realPopup;
const realPath = [moveButton, realContent, realPopup];
const realMoveAt = (y) => ({
  touches: [{ identifier: 1, clientX: 8, clientY: y }], changedTouches: [{ identifier: 1, clientX: 8, clientY: y }],
});
notices.length = 0;
dispatch('touchstart', realPath);
const realDragStep = dispatch('touchmove', realPath, realMoveAt(17));
dispatch('touchmove', realPath, realMoveAt(150));
assert.equal(realDragStep.prevented, true, 'the real sheet drag preventDefaults its own touchmove, from the guard route');
dispatch('touchend', realPath);
assert.equal(realPopup.attrs.has('swipe-out'), true, 'swiping down on blocked content closes the phone sheet');
assert.equal(notices.length, 0, 'the closing swipe on blocked content shows no View-only hint');
realPopup.attrs.delete('swipe-out');
notices.length = 0;
dispatch('touchstart', realPath);
dispatch('touchend', realPath);
assert.equal(realPopup.attrs.has('swipe-out'), false, 'a tap on blocked content does not close the sheet');
assert.equal(notices.length, 1, 'a tap on blocked content on the real sheet still shows its hint');
window.casoraPopup.element = savedPopup;

console.log('view_only_popup_touch: ok');
