// A casora_light tile whose entity is its first lamp showed „Offline“ when only that lamp was unavailable, while its own
// count said „4 uit · 1 offline“. With a lamp list (variables.lights, two or more) the tile is offline only when all of
// them are, then „Alle offline“ (variables.offline_members, like the Cameras tile). Without a list the own entity decides.
//   node dev/unit/licht_offline_members.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#casoraTileOfflineMembers,casoraTileOffline dashboards/casora/button_card_templates.json#casora_entity,casora_light
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const core = read('custom_components/casora/scripts/casora-core.js');
const a = core.indexOf('// casora-offline:start'), b = core.indexOf('// casora-offline:end');
new Function(core.slice(a, b))();
const T = JSON.parse(read('custom_components/casora/panel/casora-templates.json')).templates;
const body = (s) => s.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');
const st = T.casora_entity.state.find((x) => x.id === 'casora_offline');
const run = (src, entity, states, variables, hass = {}) => new Function('entity', 'states', 'variables', 'hass', body(src))(entity, states, variables, hass);

const lamp = (id, state) => ({ entity_id: id, state, attributes: {}, last_changed: new Date(Date.now() - 90 * 60000).toISOString() });
const ids = ['light.example_a', 'light.example_b', 'light.example_c', 'light.example_d', 'light.example_e'];
const states = (bad) => Object.fromEntries(ids.map((id) => [id, lamp(id, bad.includes(id) ? 'unavailable' : 'on')]));
// The tile's variable, evaluated like button-card does, then the state's value / state_display.
const tile = (S, lights) => {
  const variables = { lights };
  variables.offline_members = run(T.casora_light.variables.offline_members || '[[[ return null; ]]]', S[ids[0]], S, variables);
  return { variables, offline: run(st.value, S[ids[0]], S, variables), text: run(st.state_display, S[ids[0]], S, variables) };
};

{ const S = states([ids[0]]); assert.equal(tile(S, ids).offline, false, 'first lamp unavailable, four work: not offline'); }
{ const t = tile(states(ids), ids); assert.equal(t.offline, true); assert.equal(t.text, 'Alle offline'); }
{ const S = states(ids.slice(1)); assert.equal(tile(S, ids).offline, false, 'only the last lamp works: not offline'); }
// No list, or one lamp: the own entity decides, as before.
for (const lights of [undefined, [], [ids[0]]]) {
  assert.equal(tile(states([ids[0]]), lights).offline, true, 'own entity unavailable: offline');
  assert.equal(tile(states([]), lights).offline, false, 'own entity works: not offline');
  assert.match(tile(states([ids[0]]), lights).text, /Offline/);
  assert.notEqual(tile(states([ids[0]]), lights).text, 'Alle offline');
}
console.log('ok light tile: offline only when every listed lamp is offline');
