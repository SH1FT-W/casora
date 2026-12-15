// @deckt: custom_components/casora/scripts/casora-core.js#casoraPopupExtras,_buildExtra custom_components/casora/panel/casora-panel-popups.js#putExtraNames,_popupCardsRows custom_components/casora/scripts/local/18-ziele.js#openMeasure,casoraRoute
// Own names for the entities in a tile's popup (#402): the Studio stores them as variables.popup_extra_names
// { "<entity id>": "<name>" } beside the id list popup_extra_entities (older versions read the list alone);
// casoraPopupExtras hands a named row to the entities card as { entity, name }, an unnamed one stays the id.
//   node dev/unit/popup_extra_names.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// ── Studio: storage and cleanup ───────────────────────────────────────────────
const pop = read('custom_components/casora/panel/casora-panel-popups.js');
const part = pop.slice(pop.indexOf('// popup-extra-names:begin'), pop.indexOf('// popup-extra-names:end'));
assert.ok(part.length > 50, 'putExtraNames found');
const putExtraNames = new Function(part + '; return putExtraNames;')();

const v = { popup_extra_entities: ['switch.qa_boost', 'sensor.qa_temp'] };
putExtraNames(v, v.popup_extra_entities, 'switch.qa_boost', '  Boost  ');
assert.deepEqual(v.popup_extra_names, { 'switch.qa_boost': 'Boost' }, 'a name is stored trimmed, keyed by the entity');
assert.deepEqual(v.popup_extra_entities, ['switch.qa_boost', 'sensor.qa_temp'], 'the id list stays as it is');
putExtraNames(v, v.popup_extra_entities, 'sensor.qa_temp', 'Innen');
assert.deepEqual(v.popup_extra_names, { 'switch.qa_boost': 'Boost', 'sensor.qa_temp': 'Innen' });
putExtraNames(v, v.popup_extra_entities, 'sensor.qa_temp', '   ');
assert.deepEqual(v.popup_extra_names, { 'switch.qa_boost': 'Boost' }, 'empty = Home Assistant\'s name again');
// The entity leaves the list: its name goes along; no names left, no key.
v.popup_extra_entities = ['sensor.qa_temp'];
putExtraNames(v, v.popup_extra_entities, null);
assert.equal('popup_extra_names' in v, false, 'name of a removed entity dropped, empty map removed');
// Garbage in the stored map (hand-edited dashboard): only strings of listed entities stay.
const g = { popup_extra_names: { 'sensor.qa_temp': 5, 'light.qa_gone': 'Weg', 'switch.qa_boost': 'Boost' } };
putExtraNames(g, ['sensor.qa_temp', 'switch.qa_boost'], null);
assert.deepEqual(g.popup_extra_names, { 'switch.qa_boost': 'Boost' });
const arr = { popup_extra_names: ['x'] };
putExtraNames(arr, ['sensor.qa_temp'], null);
assert.equal('popup_extra_names' in arr, false, 'a list is no map');

// The Studio row: one "Name" field per entity, placeholder = HA's name, written through putExtraNames.
assert.ok(/advRow\("Name", input, who\)/.test(pop) && /putExtraNames\(v, ents, id, input\.value\)/.test(pop), 'Studio name rows');
assert.ok(/putExtraNames\(v, next, null\)/.test(pop), 'the chip picker drops names of removed entities');

// ── Dashboard: casoraPopupExtras ──────────────────────────────────────────────
const core = read('custom_components/casora/scripts/casora-core.js');
const src = core.slice(core.indexOf('window.casoraPopupExtras = function'), core.indexOf('window.casoraPopup = {'));
const w = {};
new Function('window', src)(w);
const card = (vars) => ({ _config: { variables: vars } });
const ex = w.casoraPopupExtras(card({ popup_extra_entities: ['switch.qa_boost', 'sensor.qa_temp', 'light.qa_lamp'],
  popup_extra_names: { 'switch.qa_boost': ' Boost ', 'light.qa_lamp': '', 'sensor.qa_other': 'Nicht gelistet' } }));
assert.deepEqual(ex.cards[0].entities, [{ entity: 'switch.qa_boost', name: 'Boost' }, 'sensor.qa_temp', 'light.qa_lamp'],
  'own name as { entity, name }, the rest stays the id');
assert.deepEqual(w.casoraPopupExtras(card({ popup_extra_entities: ['sensor.qa_temp'], popup_extra_names: ['x'] })).cards[0].entities,
  ['sensor.qa_temp'], 'a broken map changes nothing');
assert.deepEqual(w.casoraPopupExtras(card({ popup_extra_entities: ['sensor.qa_temp'] })).cards[0].entities, ['sensor.qa_temp'],
  'dashboards without names as before');
assert.equal(w.casoraPopupExtras(card({ popup_extra_names: { 'sensor.qa_temp': 'Innen' } })), null, 'names without entities show nothing');

// ── The page a named row opens carries the name ───────────────────────────────
assert.ok(/this\._extraNames = named/.test(core), 'the popup keeps the names of its own rows');
assert.ok(/window\.casoraRoute\(d\.entityId, own \? \{ name: own \} : undefined\)/.test(core), 'the route hands the name on');
const ziele = read('custom_components/casora/scripts/local/18-ziele.js');
assert.ok(/return Z\.openMeasure\(id, undefined, undefined, o && o\.name\)/.test(ziele), 'casoraRoute → openMeasure with the name');
assert.ok(/if \(own\) shortV = own;/.test(ziele) && /if \(own\) full = short = own;/.test(ziele), 'the page title is the own name');
assert.ok(/Z\._own && Z\._own\.id === v\[0\] \? Z\._own\.name : undefined/.test(ziele), 'the period switch keeps the name');
console.log('ok popup_extra_names');
