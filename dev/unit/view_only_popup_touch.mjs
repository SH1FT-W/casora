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
assert.match(read('custom_components/casora/scripts/local/03-popups.js'), /data-casora-act="" data-lps-tap=/,
  'the nested soft-light icon advertises the action collision');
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

const lpsOpenRow = element({ casoraMi: 'light.fixture', lpsTap: '{"a":"mi","id":"light.fixture"}' }, 'lps-row', 'DIV');
const lpsActIcon = element({ casoraAct: '', lpsTap: '{"a":"toggle","id":"light.fixture"}' }, 'lps-ic', 'DIV');
assert.equal(mouseClick(lpsOpenRow).immediateStopped, undefined, 'an actual LPS opening row remains available');
assert.equal(mouseClick(lpsActIcon).immediateStopped, true, 'the LPS action child colliding with an opening row is blocked');
assert.equal(notices.length, 1, 'the colliding LPS action child shows one hint');
notices.length = 0;
const localOpen = element({ casoraOpen: '', casoraMoreTg: '' }, 'hui-row', 'DIV');
assert.equal(mouseClick(localOpen).immediateStopped, undefined, 'local popup expansion remains available');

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

console.log('view_only_popup_touch: ok');
