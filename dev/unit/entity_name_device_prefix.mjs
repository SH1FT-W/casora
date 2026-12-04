// @deckt: custom_components/casora/scripts/casora-core.js#casoraEntityName,custom_components/casora/scripts/local/38-search.js#_casoraSearch,custom_components/casora/scripts/local/34-entity-list.js#_casoraEntityList,custom_components/casora/scripts/local/43-aufgaben.js#_casoraAufgaben
// Since HA 2026.11 a user-given entity name carries the device's name in front of it in friendly_name
// ("Flur" + "Fußbodenheizung Flur" → "Flur Fußbodenheizung Flur"). window.casoraEntityName (casora-core.js) is the one
// place that decides what Casora shows: the entity's own name when the friendly name is exactly "<device> <own name>"
// and the own name already holds the device's name as whole word(s); everything else stays as HA says it
// ("Flur Thermostat": the device says where it is). Display only. All devices and names are invented.
//   node dev/unit/entity_name_device_prefix.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const rd = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + p, import.meta.url), 'utf8');
const core = rd('casora-core.js');
const a = core.indexOf('// casora-entity-name:begin'), b = core.indexOf('// casora-entity-name:end');
assert.ok(a > 0 && b > a, 'helper block exists');
const helper = core.slice(a, b);

const st = (n) => ({ state: 'on', attributes: n == null ? {} : { friendly_name: n } });
const states = {
  'climate.flur': st('Flur Fußbodenheizung Flur'),            // doubled: device + user name that holds the device
  'climate.case': st('flur FUSSBODENHEIZUNG Flur'),           // the same, other case
  'climate.regler': st('Flur Thermostat'),                    // not doubled: the device is the only place word
  'climate.main': st('Wohnzimmer'),                           // device's main entity: no own name
  'light.frei': st('Stehlampe'),                              // no device
  'light.byuser': st('Bad oben Spiegel Bad oben'),            // name_by_user is what HA puts in front, several words
  'light.part': st('Flur Flurlicht'),                         // "Flur" only as part of a word: not doubled
  'light.old': st('Deckenlampe Flur'),                        // up to HA 2026.10: the user's name alone
  'light.other': st('Flur Lampe am Flur hinten'),             // friendly name is not "<device> <own name>"
  'light.dash': st('Küche Licht Küche-Insel'),                // whole word next to a hyphen
  'sensor.noname': st(null),
};
const entities = {
  'climate.flur': { device_id: 'd1', name: 'Fußbodenheizung Flur' },
  'climate.case': { device_id: 'd1', name: 'Fussbodenheizung FLUR' },
  'climate.regler': { device_id: 'd1', name: 'Thermostat' },
  'climate.main': { device_id: 'd2' },
  'light.frei': { name: 'Stehlampe' },
  'light.byuser': { device_id: 'd3', name: 'Spiegel Bad oben' },
  'light.part': { device_id: 'd1', name: 'Flurlicht' },
  'light.old': { device_id: 'd1', name: 'Deckenlampe Flur' },
  'light.other': { device_id: 'd1', name: 'Lampe Flur' },
  'light.dash': { device_id: 'd4', name: 'Licht Küche-Insel' },
  'sensor.noname': { device_id: 'd1', name: 'Flur' },
};
const devices = { d1: { name: 'Flur' }, d2: { name: 'Wohnzimmer' }, d3: { name: 'Hue 7', name_by_user: 'Bad oben' }, d4: { name: 'Küche' } };
const hass = { states, entities, devices };

// ── The helper ───────────────────────────────────────────────────────────────────────────────────────────────
let live = hass;
const w = {};
new Function('window', 'document', helper)(w, { querySelector: (s) => (s === 'home-assistant' && live ? { hass: live } : null) });
const N = w.casoraEntityName;
assert.equal(typeof N, 'function');
assert.equal(N(hass, 'climate.flur', states), 'Fußbodenheizung Flur', 'doubled: the own name');
assert.equal(N(hass, 'climate.case', states), 'Fussbodenheizung FLUR', 'case does not matter; the own name as stored');
assert.equal(N(hass, 'climate.regler', states), 'Flur Thermostat', 'not doubled: the device stays');
assert.equal(N(hass, 'climate.main', states), 'Wohnzimmer', 'main entity');
assert.equal(N(hass, 'light.frei', states), 'Stehlampe', 'no device');
assert.equal(N(hass, 'light.byuser', states), 'Spiegel Bad oben', 'name_by_user is the device name');
assert.equal(N(hass, 'light.part', states), 'Flur Flurlicht', 'whole words only');
assert.equal(N(hass, 'light.old', states), 'Deckenlampe Flur', 'HA 2026.10 form: unchanged');
assert.equal(N(hass, 'light.other', states), 'Flur Lampe am Flur hinten', 'not exactly device + own name: unchanged');
assert.equal(N(hass, 'light.dash', states), 'Licht Küche-Insel');
assert.equal(N(hass, 'sensor.noname', states), 'sensor.noname', 'no friendly name: the id');
assert.equal(N(hass, 'sensor.gone', states), 'sensor.gone', 'no state: the id');
assert.equal(N(hass, 'climate.flur'), 'Fußbodenheizung Flur', 'states from hass');
assert.equal(N(null, 'climate.flur', states), 'Fußbodenheizung Flur', 'hass from the home-assistant element');
assert.equal(N(null, 'climate.flur'), 'Fußbodenheizung Flur', 'hass and states from the element');
// Missing registry.
assert.equal(N({ states }, 'climate.flur', states), 'Flur Fußbodenheizung Flur', 'no hass.entities: unchanged');
assert.equal(N({ states, entities }, 'climate.flur', states), 'Flur Fußbodenheizung Flur', 'no hass.devices: unchanged');
assert.equal(N({ states, entities, devices: {} }, 'climate.flur', states), 'Flur Fußbodenheizung Flur', 'device unknown: unchanged');
live = null;
assert.equal(N(null, 'climate.flur', states), 'Flur Fußbodenheizung Flur', 'no hass anywhere: unchanged');
const w2 = {};
new Function('window', helper)(w2);   // no document at all (a unit test's bare window)
assert.equal(w2.casoraEntityName(null, 'climate.flur', states), 'Flur Fußbodenheizung Flur');
live = hass;
// .of: a friendly name the caller read itself.
assert.equal(N.of(hass, 'climate.flur', 'Flur  Fußbodenheizung Flur '), 'Fußbodenheizung Flur', 'spacing does not matter');
assert.equal(N.of(hass, 'climate.regler', 'Flur Thermostat'), 'Flur Thermostat');
assert.equal(N.of(hass, 'climate.flur', ''), '', 'nothing in, nothing out (the caller has its own fallback)');
assert.equal(N.of(hass, 'climate.flur', undefined), '');
assert.equal(N.of(hass, null, 'Flur Fußbodenheizung Flur'), 'Flur Fußbodenheizung Flur', 'no id: unchanged');
// .own: for callers that cut more (heating popup rows).
assert.equal(N.own(hass, 'climate.regler', 'Flur Thermostat'), 'Thermostat');
assert.equal(N.own(hass, 'light.old', 'Deckenlampe Flur'), '');
assert.equal(N.own(hass, 'climate.main', 'Wohnzimmer'), '');

// ── Call site: search results (38-search.js) ────────────────────────────────────────────────────────────────
const box = {
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { querySelector: () => null, addEventListener() {}, getElementById: () => null, documentElement: { style: { setProperty() {} }, scrollTop: 0 } },
  addEventListener() {}, scrollY: 0, history: { pushState() {} }, location: { pathname: '/qa-haus/home' },
  CustomEvent: class {}, setTimeout, clearInterval, setInterval, customElements: { get: () => null },
};
box.window = box;
vm.createContext(box);
vm.runInContext(helper, box);
vm.runInContext(rd('local/38-search.js'), box);
const S = box._casoraSearch;
const tile = (t, e, name) => ({ type: 'custom:button-card', template: t, entity: e, ...(name ? { name } : {}) });
const cfg = { views: [{ path: 'flur', cards: [{ type: 'custom:button-card', template: 'casora_room', name: 'Flur' }, { type: 'vertical-stack', cards: [] },
  { type: 'custom:casora-smart-row', cards: [tile('casora_thermostat', 'climate.flur'), tile('casora_thermostat', 'climate.regler'), tile('casora_light', 'light.byuser', 'Spiegel')] }] }] };
const idx = S.index(cfg, hass, { id: 'u' }, { url: 'qa-haus' });
const dev = (id) => JSON.parse(JSON.stringify(idx.devices.find((x) => x.id === id) || null));
assert.equal(dev('climate.flur').name, 'Fußbodenheizung Flur', 'search result: the doubled device name is gone');
assert.deepEqual(dev('climate.flur').alias, ['Flur Fußbodenheizung Flur'], 'still found by HA\'s full name');
assert.equal(dev('climate.regler').name, 'Flur Thermostat');
assert.equal(dev('light.byuser').name, 'Spiegel', 'a name in the card config wins');
assert.equal(S.query(idx, 'fußboden').devices[0].item.id, 'climate.flur');

// ── Call site: rows of the entity list popup (34-entity-list.js), hass not passed ───────────────────────────
const doc = { addEventListener() {}, querySelector: (s) => (s === 'home-assistant' ? { hass } : null) };
const w3 = {};
new Function('window', 'document', helper)(w3, doc);
new Function('window', 'document', rd('local/34-entity-list.js'))(w3, doc);
const L = w3._casoraEntityList;
assert.equal(L.nameOf(states['climate.flur'], 'climate.flur'), 'Fußbodenheizung Flur', 'entity list row');
assert.equal(L.nameOf(states['climate.regler'], 'climate.regler'), 'Flur Thermostat');
assert.equal(L.nameOf(states['light.frei'], 'light.frei'), 'Stehlampe');

// ── Call site: to-do lists (43-aufgaben.js) ─────────────────────────────────────────────────────────────────
const w4 = { addEventListener() {} };
new Function('window', 'document', helper)(w4, doc);
// The module waits for the popup store with a timer: none here, the test must end.
new Function('window', 'document', 'setTimeout', rd('local/43-aufgaben.js'))(w4, doc, () => 0);
const T = w4._casoraAufgaben || w4._casoraTodo || Object.values(w4).find((x) => x && typeof x.nameOf === 'function' && x !== w4.casoraEntityName);
assert.ok(T && typeof T.nameOf === 'function', 'to-do module loaded');
const todo = { 'todo.kueche': st('Küche Einkauf Küche') };
const hassT = { states: todo, entities: { 'todo.kueche': { device_id: 'k', name: 'Einkauf Küche' } }, devices: { k: { name: 'Küche' } } };
doc.querySelector = (s) => (s === 'home-assistant' ? { hass: hassT } : null);
assert.equal(T.nameOf(todo, 'todo.kueche'), 'Einkauf Küche', 'to-do list name');
console.log('ok entity_name_device_prefix');
