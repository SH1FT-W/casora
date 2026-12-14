// @deckt: custom_components/casora/scripts/local/01-basis.js#casoraLightTileCall,_casoraLampsCall,casoraLightBadgeCall custom_components/casora/scripts/local/03-popups.js#headFor dashboards/casora/button_card_templates.json#casora_light,casora_entity
// Owner decision (07.12.2026, after #361): a light tile with its own list of two or more lamps (variables.lights)
// switches the whole list on icon tap and on its switch, like the light badge: one lamp on -> all off, else all on.
// It switched only its entity (the first lamp) with casora.light_smart_toggle, so a tile whose first lamp was
// unavailable did nothing on tap. One lamp, no list or an HA group as entity: smart toggle as before.
// All devices invented.   node dev/unit/light_tile_list_toggle.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const body = (s) => String(s).trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
// A plain value (no [[[ … ]]]) is used as it is, as button-card does.
const run = (tpl, c) => (typeof tpl !== 'string' || !/^\s*\[\[\[/.test(tpl) ? tpl
  : new Function('entity', 'states', 'hass', 'variables', body(tpl))(c.entity, c.states, c.hass, c.variables));

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
const basis = read('custom_components/casora/scripts/local/01-basis.js');
const b0 = basis.indexOf('window._casoraLightScope = function');
new Function(basis.slice(b0, basis.indexOf('window.casoraRoomTempOf = function', b0)))();
window._casoraHouseLights = () => ({ rooms: [], ids: [], subs: [] });

const L = T.casora_light;
const st = (s, attrs) => ({ state: s, attributes: attrs || {} });
const tile = (S, eid, extra) => {
  const variables = { ...(extra || {}) };
  const c = { entity: { entity_id: eid, ...S[eid] }, states: S, hass: { states: S }, variables };
  // button-card evaluates the variables first; the actions read them.
  for (const k of ['toggle_service', 'toggle_service_data', 'toggle_state']) variables[k] = run(L.variables[k], c);
  return c;
};
const tap = (c) => ({ service: run(L.icon_tap_action.service, c), data: run(L.icon_tap_action.service_data, c) });
const five = ['light.demo_a', 'light.demo_b', 'light.demo_c', 'light.demo_d', 'light.demo_e'];

// List tile, one lamp on: everything off; the switch reads "on".
{
  const S = Object.fromEntries(five.map((id) => [id, st('off')]));
  S['light.demo_c'] = st('on');
  const c = tile(S, five[0], { lights: five });
  assert.deepEqual(tap(c), { service: 'light.turn_off', data: { entity_id: five } }, 'any on: all off');
  assert.equal(c.variables.toggle_state, 'on', 'switch shows any lamp on, not the (off) first lamp');
}
// List tile, all off: everything on; the switch reads "off".
{
  const S = Object.fromEntries(five.map((id) => [id, st('off')]));
  const c = tile(S, five[0], { lights: five });
  assert.deepEqual(tap(c), { service: 'light.turn_on', data: { entity_id: five } }, 'all off: all on');
  assert.equal(c.variables.toggle_state, 'off');
}
// The case behind the decision: first lamp unavailable - the others still switch (HA skips the unavailable one).
{
  const S = Object.fromEntries(five.map((id) => [id, st('off')]));
  S['light.demo_a'] = st('unavailable');
  const c = tile(S, five[0], { lights: five });
  const t = tap(c);
  assert.equal(t.service, 'light.turn_on');
  for (const id of five.slice(1)) assert.ok(t.data.entity_id.includes(id), id + ' switches');
  S['light.demo_d'] = st('on');
  assert.equal(tap(tile(S, five[0], { lights: five })).service, 'light.turn_off', 'unavailable first lamp, another on: all off');
}
// The switch card (nested, casora_entity) takes the same service and data from the variables.
{
  const ta = T.casora_entity.custom_fields.toggle.card.tap_action;
  const S = Object.fromEntries(five.map((id) => [id, st('off')]));
  const c = tile(S, five[0], { lights: five });
  assert.equal(run(ta.service, c), 'light.turn_on', 'switch: same service as the icon');
  assert.deepEqual(run(ta.service_data, c), { entity_id: five }, 'switch: the whole list');
  const sw = T.casora_entity.custom_fields.toggle.card.custom_fields.svg;
  assert.ok(sw.includes('(!variables.toggle_entity && (variables.lock_state || variables.toggle_state)) || states[toggleTarget]?.state'),
    'switch drawing follows toggle_state');
}
// Unchanged: one lamp, a one-lamp list, and an HA group as the tile's entity keep casora.light_smart_toggle.
{
  const S = { 'light.demo_a': st('on'), 'light.demo_b': st('off'), 'light.demo_grp': st('on', { entity_id: ['light.demo_a', 'light.demo_b'] }) };
  for (const [eid, vars, why] of [['light.demo_a', {}, 'no list'], ['light.demo_a', { lights: ['light.demo_a'] }, 'one-lamp list'],
    ['light.demo_grp', { lights: ['light.demo_a', 'light.demo_b'] }, 'HA group entity']]) {
    const c = tile(S, eid, vars);
    assert.deepEqual(tap(c), { service: 'casora.light_smart_toggle', data: { light_entity: eid } }, why + ': smart toggle');
    assert.equal(c.variables.toggle_state, null, why + ': the switch reads the entity');
  }
}
// The badge keeps its rule (shared _casoraLampsCall).
{
  const S = { 'light.demo_a': st('off'), 'light.demo_b': st('on') };
  const sel = { entity_id: 'input_select.casora_expanded_row', state: 'none' };
  assert.deepEqual(window.casoraLightBadgeCall(sel, S, { states: S }, { entity_1: 'light.demo_a', entity_2: 'light.demo_b' }),
    { service: 'light.turn_off', data: { entity_id: ['light.demo_a', 'light.demo_b'] } });
}
// The popup's main switch ON (headFor): a tile entity that is one of the room's lamps switches the lamps as one list; any
// other tile entity (a group, a separate room entity) keeps casora.light_smart_toggle. It used to switch only that lamp.
{
  const pop = read('custom_components/casora/scripts/local/03-popups.js');
  const pa = pop.lastIndexOf('(function () {', pop.indexOf('if (window._casoraLightSoft) return;'));
  const calls = [];
  const S = {};
  const hass = { states: S, services: { casora: { light_smart_toggle: {} } }, callService: (d, s, data, target) => calls.push([d, s, data, target]) };
  globalThis.document = { querySelector: () => ({ hass }), documentElement: {} };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'soft' });
  window.addEventListener = () => {};
  new Function('window', 'document', pop.slice(pa, pop.indexOf('\n})();', pa) + 6))(window, document);
  const ids = ['light.demo_a', 'light.demo_b', 'light.demo_c'];
  const head = (rid, flat) => window._casoraLightSoft.headFor({ gid: 'light.demo_all', init: -1, flat: { rid, lights: ids, ...flat } }, hass);
  const reset = () => { for (const id of ids) S[id] = st('off'); S['light.demo_grp'] = st('off', { entity_id: ids }); S['light.demo_empty'] = st('off', { entity_id: [] }); S['light.demo_room'] = st('off'); calls.length = 0; };
  // The call the tile makes for the same room, as the head's [domain, service, data, target] row.
  const tileRow = (rid) => {
    const c = window.casoraLightTileCall({ entity_id: rid }, S, hass, { lights: ids });
    const [d, s] = c.service.split('.');
    return c.service === 'casora.light_smart_toggle' ? [d, s, c.data, undefined] : [d, s, {}, c.data];
  };
  for (const [rid, why] of [['light.demo_a', 'no group'], ['light.demo_grp', 'group'], ['light.demo_empty', 'empty group']]) {
    reset();
    head(rid).toggle(false);
    assert.deepEqual(calls, [tileRow(rid)], why + ': the head makes the call the tile makes');
  }
  reset();
  head('light.demo_a').toggle(false);
  assert.deepEqual(calls, [['light', 'turn_on', {}, { entity_id: ids }]], 'no group: one turn_on for all lamps');
  reset();
  S['light.demo_a'] = st('unavailable');
  head('light.demo_a').toggle(false);
  assert.deepEqual(calls, [['light', 'turn_on', {}, { entity_id: ids }]], 'first lamp unavailable: the list still goes out');
  reset();
  head('light.demo_room').toggle(false);
  assert.deepEqual(calls, [['casora', 'light_smart_toggle', { light_entity: 'light.demo_room' }, undefined]], 'separate room entity, not a lamp, no entity_id list: old road');
  reset();
  head('light.demo_grp').toggle(false);
  assert.deepEqual(calls, [['casora', 'light_smart_toggle', { light_entity: 'light.demo_grp' }, undefined]], 'group: smart toggle on the group');
}
console.log('light_tile_list_toggle: ok');
