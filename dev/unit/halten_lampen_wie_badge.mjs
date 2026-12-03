// The hold menu of a light group reads its lamps from the same rule as the light badge (casoraLightLamps), so both
// see the same lamps: (a) a nested group whose members are all gone, (b) an old-style group that holds a switch.
// Both are made-up states (a HA light group holds only lights, and one with no members left is unavailable); they are
// where the hold menu's old copy of the rule differed, so the test goes red with that copy.
//   node dev/unit/halten_lampen_wie_badge.mjs
// @deckt: custom_components/casora/scripts/local/01-basis.js#casoraLightLamps,_casoraLightScope custom_components/casora/scripts/local/22-halten.js#model
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/local/' + p, import.meta.url), 'utf8');
const cut = (src, from, to, what) => {
  const a = src.indexOf(from);
  assert.ok(a > -1, 'marker not found: ' + what);
  const b = src.indexOf(to, a);
  assert.ok(b > -1, 'end marker not found: ' + what);
  return src.slice(a, b);
};
const states = {};
const hass = { states, entities: {}, devices: {}, areas: {}, callService: () => {} };
globalThis.window = globalThis;
globalThis.document = { querySelector: () => ({ hass }), documentElement: {}, addEventListener: () => {} };
globalThis.addEventListener = () => {};
globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'soft' });
globalThis.casoraLocale = () => 'de-DE';
const pop = read('03-popups.js');
const lightFrom = pop.lastIndexOf('(function () {', pop.indexOf('if (window._casoraLightSoft) return;'));
assert.ok(pop.indexOf('if (window._casoraLightSoft) return;') > -1 && lightFrom > -1, 'marker not found: light popup block of 03-popups.js');
new Function(cut(pop.slice(lightFrom), '(function () {', '\n})();', 'end of the light popup block of 03-popups.js') + '\n})();')();
new Function(cut(read('01-basis.js'), 'window._casoraLightScope = function', 'window.casoraRoomTempOf = function', '_casoraLightScope in 01-basis.js'))();
new Function(read('22-halten.js'))();
const H = window._casoraHold;

const put = (id, state, bri, extra) => {
  states[id] = { entity_id: id, state, attributes: { friendly_name: id, supported_color_modes: ['brightness'], ...(bri != null ? { brightness: bri } : {}), ...extra } };
};
const holdValue = (g) => H.model(states[g], { states, timers: {} }).quick.find((q) => q.label === 'Helligkeit').value;
const badgeValue = (g) => ' · ' + window.casoraLightLevel(window._casoraLightTallyIds(states[g], states, hass, {}), states) + ' %';

// (a) A group inside the group whose members no longer exist: the badge counts it as a lamp, so does the hold menu.
put('light.qa_kitchen', 'on', 74);
put('light.qa_ghost_group', 'on', 255, { entity_id: ['light.qa_gone_1', 'light.qa_gone_2'] });
put('light.qa_nested', 'on', 255, { entity_id: ['light.qa_kitchen', 'light.qa_ghost_group', 'light.qa_gone_3'] });
assert.deepEqual(window.casoraLightLamps('light.qa_nested', states), ['light.qa_kitchen', 'light.qa_ghost_group']);
assert.equal(holdValue('light.qa_nested'), badgeValue('light.qa_nested'), 'nested group with a missing member');

// (b) An old-style group that holds a switch: only light entities are lamps.
put('light.qa_desk', 'on', 51);
put('switch.qa_plug', 'on', 255);
put('light.qa_old', 'on', 255, { entity_id: ['light.qa_desk', 'switch.qa_plug'] });
assert.deepEqual(window.casoraLightLamps('light.qa_old', states), ['light.qa_desk']);
assert.equal(holdValue('light.qa_old'), badgeValue('light.qa_old'), 'old-style group with a switch');
assert.equal(holdValue('light.qa_old'), ' · 20 %');
console.log('halten_lampen_wie_badge: ok');
