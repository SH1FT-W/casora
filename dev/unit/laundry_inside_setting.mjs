// @deckt: custom_components/casora/scripts/casora-core.js#_casoraLaundryInside,_casoraLaundryInsideOf custom_components/casora/scripts/local/02-devices.js#_casoraLaundry,inside,state
// "Laundry still inside" as a dashboard setting (Studio › Washer and dryer, laundry_inside): until unloaded (default),
// gone after 2/4/8 hours, or never. Gone means a plain "Done": no reminder row, no "Unloaded" button, tile not lit.
//   node dev/unit/laundry_inside_setting.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// 1. The reader in casora-core.js (like hold_timers, #411): desktop room views and the phone shell.
const core = read('custom_components/casora/scripts/casora-core.js');
const a = core.indexOf('(function () {\n  if (window._casoraHoldWatch) return;');
const w = { addEventListener() {} };
new Function('window', 'document', 'setTimeout', core.slice(a, core.indexOf('})();\n', a) + 6))(w, { querySelector: () => null, querySelectorAll: () => [] }, () => {});
const of = (v) => w._casoraLaundryInsideOf({ views: [{ cards: [{ template: 'casora_room', variables: { laundry_inside: v } }] }] });
assert.equal(of(''), null, 'empty: until unloaded');
assert.equal(of(undefined), null);
assert.equal(of('2h'), 120);
assert.equal(of('8h'), 480);
assert.equal(of('off'), 0, 'never');
assert.equal(of('soon'), null, 'unknown: until unloaded');
assert.equal(w._casoraLaundryInsideOf({ views: [{ cards: [{ type: 'x', cards: [{ template: ['casora_mobile_bg'], variables: { laundry_inside: '4h' } }] }] }] }), 240, 'phone layout');
const tpl = JSON.parse(read('dashboards/casora/button_card_templates.json'));
for (const t of ['casora_room', 'casora_mobile_bg']) assert.ok('laundry_inside' in tpl[t].variables, t + ' declares laundry_inside (mirrored to the phone)');

// 2. The washer state (02-devices.js): WashData "clean" 3 hours old.
const src = read('custom_components/casora/scripts/local/02-devices.js');
const hass = { entities: {}, devices: {}, states: {}, areas: {} };
globalThis.window = globalThis;
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass } : null), addEventListener() {}, head: { appendChild() {} }, createElement: () => ({ style: {} }) };
globalThis.addEventListener = () => {};
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null, define() {} };
const b = src.indexOf('(function () {\n  if (window._casoraLaundry) return;');
new Function(src.slice(b, src.indexOf('\n})();', b) + 6))();
const L = window._casoraLaundry;
const ID = 'sensor.mock_washer_state';
hass.states[ID] = { entity_id: ID, state: 'clean', attributes: {}, last_changed: new Date(Date.now() - 3 * 3600e3).toISOString() };
const kind = () => L.state(hass.states, ID)[3];
const lit = () => L.tileActive({ entity_id: ID }, {}, hass.states);

window._casoraLaundryInside = null;
assert.equal(kind(), 'clean', 'default: the reminder stays until unloaded');
assert.equal(lit(), true, 'and lights the tile');
assert.equal(L.tile({ entity_id: ID }, {}, hass.states), 'Fertig · Wäsche drin');
window._casoraLaundryInside = 240;
assert.equal(kind(), 'clean', '4 h: still there after 3 h');
window._casoraLaundryInside = 120;
assert.equal(kind(), 'done', '2 h: gone after 3 h');
assert.equal(lit(), false, 'tile no longer lit');
assert.equal(L.tile({ entity_id: ID }, {}, hass.states), 'Fertig', 'a plain Done');
window._casoraLaundryInside = 0;
hass.states[ID].last_changed = new Date().toISOString();
assert.equal(kind(), 'done', 'never: gone right away');
hass.states[ID].state = 'running';
assert.equal(kind(), 'run', 'other states unchanged');
console.log('laundry_inside_setting: ok');
