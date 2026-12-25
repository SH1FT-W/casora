// Issue #461: with Home Assistant set to Fahrenheit the thermostat popup wrote "68.0 °C". The unit, the limits and the step
// for a device that reports none, and the target an "off" thermostat starts at all follow Home Assistant's unit.
//   node dev/unit/thermostat_fahrenheit.mjs
// @deckt: custom_components/casora/scripts/local/01-basis.js#casoraThermoOnTarget,casoraTempUnit dashboards/casora/button_card_templates.json#casora_thermostat
import fs from 'node:fs';
import assert from 'node:assert/strict';

const rd = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
let UNIT = '°F', stages = [], heroes = [], groups = [], SOFT = true;
globalThis.window = globalThis;
globalThis.document = { querySelector: () => ({ hass: { config: { unit_system: { temperature: UNIT } } } }) };
globalThis.localStorage = { getItem: () => null };
window.casoraLocale = () => 'en-US';
const basis = rd('custom_components/casora/scripts/local/01-basis.js');
const b0 = basis.indexOf('window.casoraThermoOnTarget = function');
new Function(basis.slice(b0, basis.indexOf('window.casoraPopupTitle = function', b0)))();
window._casoraUI = {
  tokens: { ink: '#fff', ink2: '#fff', ink3: '#fff', font: 'x' }, soft: () => SOFT, esc: String,
  hero: (o) => { heroes.push(o); return ''; }, stage: (kind, o) => { stages.push(o); return ''; },
  group: (rows) => { groups.push(...rows); return ''; }, segments: () => '', quick: () => '',
};
window.casoraClimateActive = (e) => ({ heating: e.attributes.hvac_action === 'heating' });
const strip = (s) => s.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');
const tpl = JSON.parse(rd('custom_components/casora/panel/casora-templates.json')).templates.casora_thermostat;

const draw = (key, entity, states = {}, members = []) => {
  stages = []; heroes = []; groups = [];
  const all = { [entity.entity_id]: entity, ...states };
  const popup = new Function('entity', 'states', 'variables', 'hass', strip(tpl[key].casora_popup.content))(entity, all, {}, { entities: {}, devices: {}, areas: {} });
  const field = popup.cards[0].custom_fields.body;
  const html = new Function('entity', 'states', 'variables', strip(field))(entity, all, { members });
  return { html, stage: stages[0], hero: heroes[0], text: JSON.stringify([stages, heroes, groups]) + html };
};
const ent = (state, attributes) => ({ entity_id: 'climate.example', state, attributes: { hvac_modes: ['off', 'heat'], ...attributes } });

for (const key of ['tap_action', 'hold_action']) {
  for (const [unit, other, target, cur] of [['°F', '°C', 68, 69.8], ['°C', '°F', 20, 21.5]]) {
    UNIT = unit;
    for (const soft of [true, false]) {
      SOFT = soft;
      const r = draw(key, ent('heat', { temperature: target, current_temperature: cur, min_temp: target - 10, max_temp: target + 10, hvac_action: 'heating' }));
      assert.ok(r.text.includes(unit), `${key} ${unit} soft=${soft}: shows the unit`);
      assert.ok(!r.text.includes(other), `${key} ${unit} soft=${soft}: never the other unit`);
    }
    SOFT = true;
    const g = draw(key, ent('heat', { current_temperature: cur }), { 'climate.room': { entity_id: 'climate.room', state: 'heat', attributes: { temperature: target, current_temperature: cur, hvac_action: 'heating' } } }, ['climate.room']);
    assert.ok(g.text.includes(unit) && !g.text.includes(other), `${key} ${unit}: group and its rooms`);
  }
  // A device that reports neither limits nor a step nor a target.
  SOFT = true;
  UNIT = '°F';
  const bare = (current_temperature) => ({ ...ent('off', { current_temperature }), entity_id: 'climate.bare_' + UNIT });   // its own id: a target seen while on is remembered
  let s = draw(key, bare(60)).stage;
  assert.deepEqual([s.value, s.min, s.max, s.step, s.unit], [68, 41, 86, 1, '°F'], key + ': Fahrenheit defaults');
  UNIT = '°C';
  s = draw(key, bare(18)).stage;
  assert.deepEqual([s.value, s.min, s.max, s.step, s.unit], [20, 5, 30, 0.5, '°C'], key + ': Celsius defaults as before');
}

// The tile's switch: off at the frost guard goes on at 68 °F, not at 20 °F.
UNIT = '°F';
assert.equal(window.casoraThermoOnTarget({ entity_id: 'climate.f', state: 'off', attributes: { temperature: 41, min_temp: 41 } }), 68);
UNIT = '°C';
assert.equal(window.casoraThermoOnTarget({ entity_id: 'climate.c', state: 'off', attributes: { temperature: 5, min_temp: 5 } }), 20);
console.log('ok thermostat popup follows the temperature unit');
