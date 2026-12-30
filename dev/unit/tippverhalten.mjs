// Hemma round #12: tap behaviour per tile „Normal / Ask first / View only“. An old confirm_toggle reads as „Ask first“
// (no migration, nothing lost); View only swallows every switching action of its tile (the icon opens the popup like a
// tap on the tile) and, while its popup is open, taps on the popup's controls.
//   node dev/unit/tippverhalten.mjs
// @deckt: custom_components/casora/panel/casora-panel-b-mehr.js#tapModeOf,setTapMode custom_components/casora/scripts/casora-core.js#casoraTapMode,casoraViewOnly,viewOwner,viewGuard,viewBlockedTarget,casoraBlockViewTouch,fire,fromCfg custom_components/casora/scripts/local/58-keyboard.js
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/' + p, import.meta.url), 'utf8');

// ── Studio: mapping and the one writer ──────────────────────────────────────────────
const win = {};
new Function('window', read('panel/casora-panel-b-mehr.js'))(win);
const M = win.__casoraStudioMehr;
assert.equal(M.tapModeOf(undefined), '', 'no variables: Normal');
assert.equal(M.tapModeOf({ confirm_toggle: true }), 'ask', 'saved confirm_toggle: Ask first, as before');
assert.equal(M.tapModeOf({ view_only: true }), 'view');
assert.equal(M.tapModeOf({ view_only: true, confirm_toggle: true }), 'view', 'View only wins');
let t = { entity: 'switch.ofen', variables: { confirm_toggle: true, hold_mode: 'menu' } };
M.setTapMode(t, 'view');
assert.deepEqual(t.variables, { hold_mode: 'menu', view_only: true }, 'View only replaces the question, keeps the rest');
M.setTapMode(t, 'ask');
assert.deepEqual(t.variables, { hold_mode: 'menu', confirm_toggle: true }, 'Ask first writes the old key');
M.setTapMode(t, '');
assert.deepEqual(t.variables, { hold_mode: 'menu' });
t = { entity: 'switch.ofen', variables: { view_only: true } };
M.setTapMode(t, '');
assert.equal(t.variables, undefined, 'empty variables go');
const mehr = read('panel/casora-panel-b-mehr.js');
assert.ok(/this\._combo\(tapModeOf\(V\), \["", "ask", "view"\]/.test(mehr), 'Studio offers the three as one choice');

// ── casora-core ─────────────────────────────────────────────────────────────────────
const core = read('scripts/casora-core.js');
const i = core.indexOf('(function () {\n  if (window.__casoraAskFirst)');
const blk = core.slice(i, core.indexOf('})();\n', i) + 6);
const states = { 'switch.ofen': { state: 'off', attributes: { friendly_name: 'Ofen' } }, 'switch.pumpe': { state: 'off', attributes: {} } };
const listeners = {};
const notices = [];
const w = {
  addEventListener(type, fn, cap) { (listeners[type] = listeners[type] || []).push({ fn, cap }); },
  casoraHaptic() {}, casoraNotice: (d) => notices.push(d.message), location: { pathname: '/x' },
};
const calls = [];
let serviceResult;
const documentListeners = {};
const doc = {
  querySelector: () => ({ hass: { states, callService: (...args) => { calls.push(args); return serviceResult; } } }),
  addEventListener(type, fn) { (documentListeners[type] ||= []).push(fn); },
  removeEventListener() {},
};
class CE { constructor(type, init) { this.type = type; this.detail = init.detail; } }
new Function('window', 'document', 'WeakSet', 'CustomEvent', 'setTimeout', blk)(w, doc, WeakSet, CE, () => {});

assert.equal(w.casoraTapMode({ confirm_toggle: true }), 'ask');
assert.equal(w.casoraTapMode({ view_only: true, confirm_toggle: true }), 'view');
assert.equal(w.casoraTapMode(null), 'normal');
const parts = w.__casoraAskFirstParts;
const got = parts.fromCfg({ views: [{ cards: [
  { entity: 'switch.ofen', variables: { view_only: true } },
  { entity: 'switch.pumpe', variables: { confirm_toggle: true } },
  { entity: 'cover.alle', variables: { view_only: true, covers: ['cover.a'] } },
] }] });
assert.deepEqual(got.views, ['switch.ofen', 'cover.alle', 'cover.a']);
assert.deepEqual(got.ids, ['switch.pumpe'], 'a View only tile asks nothing (it switches nothing)');

// hass-action from a View only tile.
const hassAction = listeners['hass-action'].find((l) => l.cap).fn;
const fire = (cfg, action = 'tap') => {
  const sent = [];
  const target = { dispatchEvent: (e) => { sent.push(e); } };
  let stopped = false;
  const ev = { detail: { config: cfg, action }, composedPath: () => [target, { _config: cfg }], stopImmediatePropagation: () => { stopped = true; }, target };
  hassAction(ev);
  return { stopped, sent };
};
const oven = { entity: 'switch.ofen', variables: { view_only: true }, tap_action: { action: 'more-info' }, icon_tap_action: { action: 'toggle' } };
let r = fire({ ...oven, tap_action: { action: 'toggle' } });
assert.ok(r.stopped, 'a switching tap of a View only tile is swallowed');
assert.equal(r.sent.length, 0, 'tap itself switches: nothing else happens');
assert.equal(notices.length, 1, 'it says why');
const cfgIcon = { ...oven };
r = (() => {
  const sent = [];
  const target = { dispatchEvent: (e) => { sent.push(e); } };
  let stopped = false;
  // button-card sends the icon's action with the tile's config; switching() reads icon_tap_action.
  hassAction({ detail: { config: cfgIcon, action: 'icon_tap' }, composedPath: () => [target, { _config: cfgIcon }], stopImmediatePropagation: () => { stopped = true; }, target });
  return { stopped, sent };
})();
assert.ok(r.stopped, 'icon tap does not toggle');
assert.equal(r.sent.length, 1, 'icon tap opens what the tile opens');
assert.equal(r.sent[0].detail.action, 'tap');
// A normal tile is untouched; an „Ask first“ tile still asks (stops the event for its question).
r = fire({ entity: 'switch.pumpe', tap_action: { action: 'toggle' } });
assert.ok(!r.stopped, 'Normal: switches');

// The popup guard: controls blocked, opening rows, ✕ and charts not.
const guard = listeners.click.find((l) => l.cap).fn;
const el = (attrs = {}, cls = '', tag = 'div') => ({ nodeType: 1, tagName: tag, className: cls, classList: { contains: (c) => cls.split(' ').includes(c) },
  hasAttribute: (a) => a in attrs, getAttribute: (a) => attrs[a] ?? null });
const pop = { isConnected: true, hasAttribute: (a) => a === 'view-only' || a === 'open' };
w.casoraPopup = { element: pop };
const content = el({}, 'content');
const click = (...inner) => {
  let blocked = false;
  guard({ type: 'click', composedPath: () => [...inner, content, pop], preventDefault() {}, stopImmediatePropagation() { blocked = true; } });
  return blocked;
};
assert.ok(click(el({ 'data-casora-svc': '{}' })), 'a service button: blocked');
assert.ok(click(el({ role: 'switch' }), el({ 'data-casora-mi': 'switch.x' }, 'hui-row')), 'a switch inside an opening row: blocked');
assert.ok(click(el({}, 'hui-dl-knob')), 'anything else in the content (the dial): blocked');
assert.ok(!click(el({}, 'hui-sub'), el({ 'data-casora-mi': 'sensor.x' }, 'hui-row')), 'a row that opens a device: allowed');
assert.ok(!click(el({}, '', 'casora-chart')), 'reading a chart: allowed');
let blocked = false;
guard({ type: 'click', composedPath: () => [el({}, 'header-close'), pop], preventDefault() {}, stopImmediatePropagation() { blocked = true; } });
assert.ok(!blocked, '✕ closes');
guard({ type: 'click', composedPath: () => [el({}, 'header-switch'), pop], preventDefault() {}, stopImmediatePropagation() { blocked = true; } });
assert.ok(blocked, 'the head switch: blocked (and hidden)');
// A page button (Move here) is a view tap, but with the control mark (data-casora-act) the guard blocks it in a View only popup.
assert.ok(!click(el({ 'data-casora-page': 'musicMove|a|b' })), 'a page button: allowed');
assert.ok(click(el({ 'data-casora-page': 'musicMove|a|b', 'data-casora-act': '' }), el({}, 'hui-row')), 'a page button with the control mark: blocked');
assert.ok(!click(el({ 'data-casora-more-tg': '', 'data-kl-tone-disclosure': '' })), 'View only allows opening the ringtone choices');
w.casoraPopup = { element: { hasAttribute: (a) => a === 'open' } };
assert.ok(!click(el({ 'data-casora-svc': '{}' })), 'a normal popup is untouched');

// Dispatch the same touch sequence as the Sound popup, including its document action listener.
const uiStart = core.indexOf('(function () {\n  if (window._casoraUI)');
new Function('window', 'document', core.slice(uiStart, core.indexOf('\n})();', uiStart) + 6))(w, doc);
new Function('window', 'document', 'setTimeout', read('scripts/local/58-keyboard.js'))(w, doc, () => {});
const volumeMarkup = w._casoraUI.slider({ bar: true, label: 'Lautstärke', ariaLabel: 'Entry · Lautstärke',
  value: 25, icon: 'attention2', svc: { nativeUnits: true, scale: [0, 4, 1] } });
assert.match(volumeMarkup, /aria-label="Entry · Lautstärke"/);
assert.match(volumeMarkup, /class="hui-sl-number">1<\/span> \/ 4/);
assert.doesNotMatch(volumeMarkup, /class="hui-sl-ink"/, 'numeric slider has one visible label');
assert.match(volumeMarkup, /\/casora_assets\/icons\/attention2\.svg/);
const legacyVolumeMarkup = w._casoraUI.slider({ bar: true, label: 'Sprechen', ariaLabel: 'Sprechen',
  value: 50, svc: { scale: [0, 20, 2] } });
assert.match(legacyVolumeMarkup,
  /role="slider" tabindex="0" aria-label="Sprechen" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"/);
assert.match(legacyVolumeMarkup, /Sprechen · 50 %/);
assert.match(w._casoraUI.segments([{ label: '15 Min.', keyboard: true, pressed: true }]),
  /data-casora-key="" role="button" tabindex="0" aria-pressed="true"/);
assert.match(w._casoraUI.group([{ label: 'Aus', keyboard: true, expanded: false }]),
  /data-casora-key="" role="button" tabindex="0" aria-expanded="false"/);
delete w.casoraConfirmSpec;
const dispatch = (type, path, x = 0, isTrusted = true, key, keyOptions = {}) => {
  let stopped = false;
  const event = {
    type, key, ...keyOptions, detail: type === 'click' && isTrusted ? 1 : 0, isTrusted, clientX: x, clientY: 0, touches: [{ clientX: x, clientY: 0 }],
    composedPath: () => path,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { stopped = true; },
  };
  for (const { fn } of listeners[type] || []) {
    fn(event);
    if (stopped) return;
  }
  for (const fn of documentListeners[type] || []) {
    fn(event);
    if (stopped) return;
  }
};
const chime = (value, cls) => {
  const spec = { domain: 'number', service: 'set_value', data: { value }, target: { entity_id: 'number.chime_silent_time' } };
  const encoded = JSON.stringify(spec);
  return { ...el({ 'data-casora-svc': encoded }, cls), dataset: { casoraSvc: encoded } };
};
const touch = (path, move = false) => {
  dispatch('touchstart', path);
  if (move) dispatch('touchmove', path, 30);
  dispatch('touchend', path);
};
w.casoraPopup.element = pop;
const preset = chime(15, 'hui-sg');
const end = chime(0, 'hui-row');
const presetPath = [preset, content, pop];
const endPath = [end, content, pop];
let touchEnds = 0;
doc.addEventListener('touchend', () => { touchEnds++; });
notices.length = 0;
const forwardedPath = [content, pop];
dispatch('touchstart', presetPath);
dispatch('touchstart', forwardedPath, 0, false);
dispatch('touchend', presetPath);
assert.equal(touchEnds, 1, 'blocking a service leaves later touch cleanup listeners running');
dispatch('touchend', forwardedPath, 0, false);
assert.deepEqual(calls, [], 'View only: a touch-only preset sends no service');
assert.deepEqual(notices, ['Nur ansehen – hier wird nichts geschaltet'], 'a blocked touch and its forwarded copy show one notice');
dispatch('click', presetPath);
assert.deepEqual(calls, [], 'View only: the click echo still sends no service');
assert.equal(notices.length, 1, 'the click echo does not repeat the notice');
touch(endPath);
assert.deepEqual(calls, [], 'View only: touch-only End sends no service');
assert.equal(notices.length, 2, 'blocked End says why immediately');
touch(presetPath, true);
assert.deepEqual(calls, [], 'scrolling over the control sends no service');
assert.equal(notices.length, 2, 'scrolling over the control adds no notice');

const normal = w.casoraPopup.element = { isConnected: true, hasAttribute: (a) => a === 'open' };
const normalPath = [preset, content, normal];
delete w._casoraLastScrollTs;
touch(normalPath);
dispatch('click', normalPath);
assert.deepEqual(calls, [['number', 'set_value', { value: 15 }, { entity_id: 'number.chime_silent_time' }]],
  'Normal: one write for the touch and its click echo');
const toneSpec = JSON.stringify({ domain: 'select', service: 'select_option',
  data: { option: 'tone_2' }, target: { entity_id: 'select.visitor_tone' } });
let keyboardClicks = 0;
const keyboardTone = {
  ...el({ 'data-casora-key': '', 'data-casora-svc': toneSpec }, 'hui-row'),
  dataset: { casoraSvc: toneSpec },
  click() {
    keyboardClicks++;
    dispatch('click', [this, content, w.casoraPopup.element], 0, false);
  },
};
for (const key of ['Enter', ' ']) {
  const clicksBefore = keyboardClicks;
  w.casoraPopup.element = pop;
  dispatch('keydown', [keyboardTone, content, pop], 0, true, key);
  assert.equal(keyboardClicks, clicksBefore, 'View only blocks activation before synthesizing a click');
  assert.equal(calls.length, 1, 'View only blocks a ringtone choice from the keyboard');

  w.casoraPopup.element = normal;
  delete w._casoraUILastTap;
  const path = [keyboardTone, content, normal];
  for (const option of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey', 'repeat']) {
    dispatch('keydown', path, 0, true, key, { [option]: true });
    assert.equal(keyboardClicks, clicksBefore, key + ' with ' + option + ' does not activate a ringtone');
  }
  dispatch('keydown', path, 0, true, key);
  assert.equal(keyboardClicks, clicksBefore + 1, 'Normal receives one activation');
  assert.equal(calls.length, 2, 'Normal sends one service call');
  assert.deepEqual(calls.pop(), ['select', 'select_option', { option: 'tone_2' }, { entity_id: 'select.visitor_tone' }]);
}

// View only can still expand and collapse the list with the same keyboard listener.
let disclosureOpen = false;
let expanded = 'false';
const disclosureBox = {
  classList: { contains: () => disclosureOpen, toggle: (_, value) => { disclosureOpen = value; } },
  getAttribute: () => 'kl-tone:select.visitor_tone',
  hasAttribute: () => false,
};
const disclosure = {
  ...el({ 'data-casora-key': '', 'data-casora-more-tg': '', 'data-kl-tone-disclosure': '' }, 'hui-row'),
  dataset: { casoraMoreTg: '' },
  closest: () => disclosureBox,
  setAttribute: (name, value) => { if (name === 'aria-expanded') expanded = value; },
  click() { dispatch('click', [this, content, pop], 0, false); },
};
w.casoraPopup.element = pop;
for (const [key, expected] of [['Enter', true], [' ', false]]) {
  delete w._casoraUILastTap;
  dispatch('keydown', [disclosure, content, pop], 0, true, key);
  assert.equal(disclosureOpen, expected, 'View only allows toggling the ringtone choices');
  assert.equal(expanded, String(expected), 'the disclosure exposes its new state');
}
delete w._casoraUILastTap;
touch([disclosure, content, pop]);
assert.equal(disclosureOpen, true, 'View only also allows disclosure by touch');
assert.equal(w.casoraBlockViewTouch([el({ 'data-casora-pick': 'station' }), content, pop], false), true,
  'Tanken pick rows no longer inherit the chime disclosure exception');
assert.equal(w.casoraBlockViewTouch([el({ 'data-kl-tone-disclosure': '', 'data-casora-svc': toneSpec }), content, pop], false), true,
  'a service attribute takes precedence over the disclosure exception');
touch([keyboardTone, content, pop]);
dispatch('click', [keyboardTone, content, pop]);
assert.equal(calls.length, 1, 'opening the list and tapping a choice in View only sends no service call');
w.casoraPopup.element = normal;

// Drag the number slider through the shared action listeners, and reject the write.
const volSpec = JSON.stringify({ domain: 'number', service: 'set_value', field: 'value',
  scale: [0, 4, 1], target: { entity_id: 'number.chime_volume' }, nativeUnits: true });
const fill = { style: { width: '75%' } };
const valueLabel = {};
const volume = {
  ...el({ 'data-casora-slider': volSpec, role: 'slider' }), dataset: { casoraSlider: volSpec, casoraAxis: 'x', casoraLabel: 'Lautstärke' },
  isConnected: true, classList: { add() {}, remove() {}, contains: () => false }, setAttribute() {},
  getBoundingClientRect: () => ({ left: 0, width: 100 }),
  getRootNode: () => doc,
  querySelector: (q) => q === '.hui-sl-fill' ? fill : null,
  querySelectorAll: (q) => q === '.hui-sl-number' ? [valueLabel] : [],
};
globalThis.requestAnimationFrame = () => 1;
const volumePath = [volume, content, normal];
w.casoraPopup.element = pop;
const keyGuard = listeners.keydown.find((l) => l.cap).fn;
let blockedVolumeKey = false;
keyGuard({ type: 'keydown', key: 'ArrowRight', composedPath: () => [volume, content, pop],
  preventDefault() {}, stopImmediatePropagation() { blockedVolumeKey = true; } });
assert.ok(blockedVolumeKey, 'View only also blocks slider adjustment keys');
w.casoraPopup.element = normal;
let failVolume;
serviceResult = new Promise((_, reject) => { failVolume = reject; });
dispatch('pointerdown', volumePath, 38);
dispatch('pointerup', volumePath);
assert.deepEqual(calls.at(-1), ['number', 'set_value', { value: 2 }, { entity_id: 'number.chime_volume' }]);
assert.equal(Number(valueLabel.textContent), 2);
failVolume(new Error('Unavailable'));
await serviceResult.catch(() => {});
assert.equal(fill.style.width, '75%', 'a failed write restores the previous volume');
serviceResult = undefined;
delete globalThis.requestAnimationFrame;
calls.pop();
const speakerSpec = JSON.stringify({ domain: 'number', service: 'set_value', field: 'value',
  scale: [0, 20, 2], target: { entity_id: 'number.doorbell_speaker' } });
const speakerFill = { style: { width: '50%' } };
const speakerAttrs = { 'data-casora-slider': speakerSpec, role: 'slider', 'aria-valuenow': '50' };
const speaker = {
  ...volume, ...el(speakerAttrs), classList: volume.classList,
  dataset: { casoraSlider: speakerSpec, casoraAxis: 'x' },
  setAttribute: (name, value) => { speakerAttrs[name] = value; },
  querySelector: (q) => q === '.hui-sl-fill' ? speakerFill : null,
  querySelectorAll: () => [],
};
dispatch('keydown', volumePath, 0, true, 'ArrowLeft');
dispatch('keydown', [speaker, content, normal], 0, true, 'ArrowRight');
assert.equal(speakerAttrs['aria-valuenow'], '60', 'the legacy slider still announces a percentage after a device step');
await new Promise((resolve) => setTimeout(resolve, 450));
assert.deepEqual(calls.splice(-2), [
  ['number', 'set_value', { value: 2 }, { entity_id: 'number.chime_volume' }],
  ['number', 'set_value', { value: 12 }, { entity_id: 'number.doorbell_speaker' }],
], 'using the keyboard on adjacent sliders preserves both independent writes');

// Use the document touch dispatcher for confirm controls and sub-page navigation too.
w.casoraPopup.element = pop;
delete w._casoraUILastTap;
const pages = [];
w._casoraPages = { musicMove: (arg) => pages.push(arg), details: (arg) => pages.push(arg) };
const page = (name, attrs = {}) => ({
  ...el({ 'data-casora-page': name, ...attrs }, 'hui-row'), dataset: { casoraPage: name },
});
let armed = false;
const arm = el({ 'data-casora-arm': '' }, 'hui-row');
arm.dataset = { casoraArm: '' };
arm.classList.toggle = () => { armed = !armed; };
const confirm = {
  ...el({ 'data-casora-cf': preset.dataset.casoraSvc }, 'hui-cf'),
  dataset: { casoraCf: preset.dataset.casoraSvc },
};
const moveHere = page('musicMove|a|b', { 'data-casora-act': '' });
for (const [label, control, assertBlocked] of [
  ['confirm arm', arm, () => assert.equal(armed, false)],
  ['confirm row', confirm, () => assert.equal(calls.length, 1)],
  ['marked page action', moveHere, () => assert.deepEqual(pages, [])],
]) {
  const path = [el(), control, content, pop];
  const endsBefore = touchEnds;
  notices.length = 0;
  touch(path);
  assertBlocked();
  assert.equal(notices.length, 1, label + ': the touch says why immediately');
  assert.equal(touchEnds, endsBefore + 1, label + ': touch cleanup still runs');
  dispatch('click', [control, content, pop]);
  assertBlocked();
  assert.equal(notices.length, 1, label + ': the click echo does not repeat the notice');
}
notices.length = 0;
touch([page('details|a'), content, pop]);
assert.deepEqual(pages, ['a'], 'View only: an ordinary sub-page still opens by touch');
assert.deepEqual(notices, [], 'ordinary navigation does not show a read-only notice');

// The popup knows from its tile.
assert.ok(/this\.toggleAttribute\('view-only', on\)/.test(core) && /tr\('Nur ansehen'\)/.test(core), 'popup marks itself and says „Nur ansehen“');
assert.ok(/if \(this\.hasAttribute\('view-only'\)\) \{ b\.hidden = true;/.test(core), 'no main switch in the head');
console.log('ok – tap behaviour');
