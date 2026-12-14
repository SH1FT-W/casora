// Own badge with the tap "Popup of a tile" (#376) without HA: the Studio marks the picked tile (casora_tile_ref) and stores
// only that mark on the badge; the dashboard finds the tile by it wherever it went, respects its "Who sees this?", and
// does nothing when the tile is gone. A copied tile has no mark, the phone's copy of a marked tile follows its tap.
// All devices and names are invented.   node dev/unit/badge_tile_popup.mjs
// @deckt: 29-eigene-badges.js#_casoraCustomBadge, casora-core.js#casoraTileByRef, casora-panel.js#_badgeTileRow,_popupTiles,_tilePopup,syncPairTiles
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadPanel } from './lib/panel_env.mjs';

const src = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const Panel = await loadPanel();
const P = Panel.prototype, I = window.__casoraPanelInternals;

// ── Finding the tile in the dashboard's config ─────────────────────────────────
const m = /  window\.casoraTileByRef = (function \(cfg, ref, uid\) \{[\s\S]*?\n  \});\n/.exec(src('custom_components/casora/scripts/casora-core.js'));
assert.ok(m, 'casoraTileByRef');
const byRef = new Function('return ' + m[1])();
const POPUP = { title: 'Example', content: '[[[ return window.exampleModule.popup(states, hass); ]]]' };
const tile = (extra) => ({ type: 'custom:button-card', template: 'casora_entity', entity: 'sensor.example_task', name: 'Example',
  tap_action: { action: 'fire-dom-event', casora_popup: POPUP }, variables: { casora_tile_ref: 't1' }, ...extra });
const other = { type: 'custom:button-card', template: 'casora_entity', entity: 'sensor.example_task' };
const only = (...users) => [{ condition: 'user', users }];
const cfg = (cards, view) => ({ views: [{ cards: [other] }, { cards, ...(view || {}) }] });
assert.deepEqual(byRef(cfg([{ type: 'x', cards: [other, tile()] }]), 't1', 'A'), { card: tile(), hidden: false }, 'the marked tile, not one of the same device');
assert.equal(byRef(cfg([{ type: 'conditional', conditions: [], card: tile({ entity: 'sensor.example_new', name: 'New' }) }]), 't1', 'A').card.name, 'New', 'renamed, other device, in a condition');
assert.equal(byRef(cfg([other]), 't1', 'A'), null, 'deleted');
assert.equal(byRef(cfg([tile()]), '', 'A'), null);
assert.equal(byRef(null, 't1', 'A'), null);
assert.equal(byRef(cfg([tile({ visibility: only('A') })]), 't1', 'B').hidden, true, 'only for A');
assert.equal(byRef(cfg([tile({ visibility: only('A') })]), 't1', 'A').hidden, false);
assert.equal(byRef(cfg([{ type: 'conditional', conditions: only('A'), card: tile() }]), 't1', 'B').hidden, true, 'user condition of a conditional card');
assert.equal(byRef(cfg([tile()], { visible: [{ user: 'A' }] }), 't1', 'B').hidden, true, 'room only for A');
assert.equal(byRef(cfg([tile()], { visible: false }), 't1', 'B').hidden, false, 'room put away for everyone: as the bell');
const hostedCard = { type: 'custom:button-card', entity: 'sensor.example_task', tap_action: { action: 'fire-dom-event', casora_popup: POPUP } };
const hosted = { type: 'custom:button-card', template: 'casora_custom', variables: { casora_tile_ref: 't1' }, custom_fields: { card: hostedCard } };
assert.equal(byRef(cfg([hosted]), 't1', 'A').card, hostedCard, 'a hosted card brings its own popup');

// ── Dashboard: the badge's tap ──────────────────────────────────────────────────
const listeners = {};
const configs = {};
let opened = [], notes = 0;
globalThis.addEventListener = (n, f) => { listeners[n] = f; };
globalThis.customElements = { get: () => null, define() {}, whenDefined: () => Promise.resolve() };
globalThis.document = { querySelector: () => ({ hass: { user: { id: 'B' }, callWS() {}, states: {} } }) };
new Function(src('custom_components/casora/scripts/local/29-eigene-badges.js'))();
const CB = window._casoraCustomBadge;
window.casoraTileByRef = byRef;
window.casoraHiddenNote = () => { notes++; };
window._casoraCfgOnce = (h, url) => (configs[url] ? Promise.resolve(configs[url]) : Promise.reject(new Error('no such dashboard')));
window._casoraNotifyOpenViaCard = (id, done, card, noTile, checked, popupOnly) => { opened.push({ id, card, popupOnly }); done(true); };
const badge = { name: 'Due', template: 'x', tap: 'tile_popup', tile: 't1' };
for (const place of ['room', 'phone']) {
  assert.deepEqual(CB.tap(badge, place), { action: 'fire-dom-event', casora_tile_popup: 't1', haptic: 'light' });
}
assert.deepEqual(CB.tap({ ...badge, tile: undefined }, 'room'), { action: 'none' }, 'no tile chosen yet');
assert.equal(CB.cardConfig(badge, 0, 'room', 'x').template, 'casora_badge_custom', 'the plain badge, nothing of the popup in it');

configs['example-home'] = cfg([tile()]);
globalThis.location = { pathname: '/example-home/home' };
assert.equal(await CB.openTile('t1'), true);
assert.deepEqual(opened, [{ id: 'sensor.example_task', card: tile(), popupOnly: true }], "the tile's own config, only its popup");
globalThis.location = { pathname: '/example-home-mobile/home' };
configs['example-home-mobile'] = cfg([other]);
opened = [];
assert.equal(await CB.openTile('t1'), true, 'a tile the phone does not carry: from the desktop dashboard');
assert.equal(opened.length, 1);
configs['example-home-mobile'] = cfg([tile({ name: 'Phone' })]);
opened = [];
await CB.openTile('t1');
assert.equal(opened[0].card.name, 'Phone', "the phone's own tile first");
opened = [];
configs['example-home'] = cfg([other]); configs['example-home-mobile'] = cfg([other]);
assert.equal(await CB.openTile('t1'), false, 'deleted tile: nothing, no error');
delete configs['example-home'];
assert.equal(await CB.openTile('t1'), false, 'no counterpart: no error');
configs['example-home-mobile'] = cfg([tile({ visibility: only('A') })]);
assert.equal(await CB.openTile('t1'), false, 'hidden for this user');
assert.deepEqual([opened.length, notes], [0, 1], 'a short note instead of the popup');
let stopped = 0;
opened = [];
configs['example-home-mobile'] = cfg([tile()]);
listeners['ll-custom']({ detail: { casora_tile_popup: 't1' }, stopPropagation() { stopped++; } });
listeners['ll-custom']({ detail: { casora_filter: 'x' }, stopPropagation() { stopped++; } });
await new Promise((r) => setImmediate(r));
assert.deepEqual([opened.length, stopped], [1, 1], 'the tap event opens it, other events pass');

// ── Phone sync ──────────────────────────────────────────────────────────────────
{
  const room = tile({ variables: { size: 'auto' } });
  const pair = { desktop: { compact: { rooms: [{ name: 'Home', path: 'home', tiles: [room] }] } }, mobile: { compact: { rooms: [{ name: 'Home', tiles: [] }] } },
    link: { links: [{ room: 0, section: 0, overview: true }] } };
  const phone = () => pair.mobile.compact.rooms[0].tiles;
  I.syncPairTiles(pair);
  room.variables.casora_tile_ref = 't1';
  room.tap_action.casora_popup = { ...POPUP, title: 'Edited' };
  I.syncPairTiles(pair);
  assert.equal(phone().length, 1);
  assert.equal(phone()[0].variables.casora_tile_ref, 't1', 'the mark reaches the phone');
  assert.equal(phone()[0].variables.casora_from_room, true);
  assert.equal(phone()[0].tap_action.casora_popup.title, 'Edited', 'so does an edited popup');
}

// ── Studio ──────────────────────────────────────────────────────────────────────
class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.style = {}; this.dataset = {}; this.classList = { add() {}, remove() {}, toggle() {} }; }
  setAttribute(k, v) { this.attrs[k] = v; }
  appendChild(c) { this.children.push(c); return c; }
  prepend(c) { this.children.unshift(c); }
}
globalThis.document = { createElement: (t) => new El(t), querySelector: () => null };
const p = Object.create(P);
const t1 = tile({ variables: undefined }), light = { type: 'custom:button-card', template: 'casora_light', entity: 'light.example' };
delete t1.variables;
const rooms = [{ path: 'home', name: 'Home', tiles: [light] },
  { path: 'living', name: 'Living room', tiles: [{ type: 'conditional', conditions: [], card: t1 }, { type: 'custom:button-card', template: 'plain', entity: 'sensor.example_task' },
    { type: 'custom:button-card', template: 'casora_custom', custom_fields: { card: hostedCard } }, { type: 'custom:casora-swipe-card', cards: [clone(tile({ name: 'Page', variables: {} }))] }] }];
function clone(x) { return JSON.parse(JSON.stringify(x)); }
p._hass = { states: {} };
p._state = { compact: { rooms }, templates: { casora_light: { template: ['casora_popup_light'] }, casora_popup_light: {}, casora_entity: {}, plain: {}, casora_custom: { template: ['casora_entity'] } } };
p._roomLabel = (r) => r.name; p._prettyEntity = (id) => id;
let menu = null, stored = null;
p._menuAt = (a, items, pick) => { menu = { items, pick }; };
const rowOf = (label, control) => ({ label, control });
const row = (b) => { const [r, hint] = p._badgeTileRow(b, (ref) => { stored = ref; }, rowOf); return { btn: r.control, text: r.control.children[0].textContent, cls: r.control.children[0].className, hint: hint.textContent }; };
assert.equal(row({}).text, 'Choose a tile');
row({}).btn.onclick();
assert.deepEqual(menu.items.map((x) => x.group), ['Home', 'Living room', 'Living room', 'Living room'], 'tiles with a popup by room; a tile without one is not offered');
assert.equal(menu.items[1].label, 'Example');
menu.pick('1');
assert.ok(stored && t1.variables.casora_tile_ref === stored, 'the tile inside the condition carries the mark');
assert.equal(typeof stored, 'string', 'the badge stores the mark alone');
const first = stored;
row({ tile: first }).btn.onclick(); menu.pick('1');
assert.equal(stored, first, 'picked again (or by a second badge): the same mark');
rooms[0].tiles.push(rooms[1].tiles.shift());
t1.name = 'Renamed';
assert.equal(row({ tile: first }).text, 'Renamed · Home', 'moved to another room and renamed: still the tile');
const shell = rooms[0].tiles[1];
p._markDirty = p._renderForm = p._status = () => {};
p._copyTileMenu({}, rooms[0], shell); menu.pick('living');
assert.equal(JSON.stringify(rooms[1].tiles).includes(first), false, 'a copy is another tile: no mark');
assert.equal(t1.variables.casora_tile_ref, first, 'the original keeps it');
rooms[0].tiles.pop();
const gone = row({ tile: first });
assert.equal(gone.text, 'Tile missing'); assert.match(gone.cls, /gone/); assert.match(gone.hint, /no longer on the dashboard/);

// ── Translations ────────────────────────────────────────────────────────────────
for (const lang of ['de', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'nb', 'sk']) {
  const tr = JSON.parse(src('custom_components/casora/translations/panel/' + lang + '.json')).exact;
  for (const s of ['Popup of a tile', 'Choose a tile', 'Tile missing', 'Search tiles', row({}).hint, gone.hint]) assert.ok(tr[s], lang + ' translation missing for: ' + s);
}
console.log('badge_tile_popup: ok');
