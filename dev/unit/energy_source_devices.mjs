// #331: the sensors of a solar inverter or battery are no household consumers.
//   node dev/unit/energy_source_devices.mjs
// A hybrid inverter brings power sensors whose names say nothing of solar or battery ("R Power", the output on one
// phase; "Live Charge Rate"), so the name rules of window._casoraAutoConsumers (casora-core.js) let them through and
// the energy popup listed them under "Verbraucher". Now a sensor that is a solar or battery source (the popup's own
// fields, or HA's energy settings) takes its whole device out of the search; a grid sensor only itself.
// @deckt: custom_components/casora/scripts/casora-core.js#_casoraAutoConsumers, custom_components/casora/scripts/local/05-weich-mehr.js#_casoraSoftEnergy
import fs from 'node:fs';
import assert from 'node:assert/strict';

const rd = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
globalThis.window = globalThis;
const core = rd('custom_components/casora/scripts/casora-core.js');
for (const [from, to] of [['// 06.10.2026: Leistung eines Raums', '})();'], ['// 07.10.2026: Größte Verbraucher', '// ── Performance mode']]) {
  const a = core.indexOf(from), b = core.indexOf(to, a);
  assert.ok(a > 0 && b > a, 'core part missing: ' + from);
  new Function(core.slice(a, b + (to === '})();' ? 5 : 0)))();
}
globalThis.document = { querySelector: () => null };
new Function(rd('custom_components/casora/scripts/local/00-finder.js').split('// ── Is this entity a plant?')[0])();
const groups = [];
window._casoraUI = {
  label: (t) => '[' + t + ']', group: (rows) => { groups.push(rows); return 'G' + rows.length; },
  more: (id, html, o) => 'M(' + (o && o.label) + ')', hero: () => 'H', soft: () => false,
};
window.casoraVisibleIdsNow = (ids) => ids;
new Function(rd('custom_components/casora/scripts/local/05-weich-mehr.js'))();
const E = window._casoraSoftEnergy, pick = window._casoraAutoConsumers;

// An inverter and its storage unit as two devices (the search lists one sensor per device, the report had two).
const house = () => {
  const hass = { states: {}, entities: {}, devices: {}, areas: {} };
  const dev = (id, name) => { hass.devices[id] = { id, name, area_id: null }; };
  const ent = (id, d, w, name, a = {}) => {
    hass.entities[id] = { entity_id: id, device_id: d, area_id: null, platform: 'demo' };
    hass.states[id] = { entity_id: id, state: String(w), attributes: { device_class: 'power', unit_of_measurement: 'W', friendly_name: name, ...a } };
  };
  hass.ent = ent;
  dev('d_hyb', 'Hybrid H1');
  ent('sensor.hybrid_pv_power', 'd_hyb', 2400, 'Hybrid PV Power');
  ent('sensor.hybrid_load_power', 'd_hyb', 1300, 'Hybrid Load Power');
  ent('sensor.hybrid_r_power', 'd_hyb', 2350, 'Hybrid R Power');
  ent('sensor.hybrid_today', 'd_hyb', 12, 'Hybrid Today', { device_class: 'energy', unit_of_measurement: 'kWh' });
  dev('d_bms', 'Hybrid BMS');
  ent('sensor.hybrid_bat_power', 'd_bms', -900, 'Hybrid Bat Power');
  ent('sensor.hybrid_live_charge_rate', 'd_bms', 900, 'Hybrid Live Charge Rate', { device_class: undefined });
  dev('d_ev', 'Wallbox');
  ent('sensor.wallbox_power', 'd_ev', 0, 'Wallbox Power');
  dev('d_wm', 'Waschmaschine');
  ent('sensor.washer_power', 'd_wm', 480, 'Waschmaschine Power');
  return hass;
};
const top = (hass, o) => pick(hass, hass.states, Object.assign({ max: 50 }, o)).top.map((x) => x.id);
const INVERTER = ['sensor.hybrid_r_power', 'sensor.hybrid_live_charge_rate'];
const render = (card, hass) => {
  const code = card.card.custom_fields.c.replace(/^\[\[\[\n/, '').replace(/\n\]\]\]$/, '');
  return new Function('states', 'hass', code)(hass.states, hass);
};

// 1. The report: HA's energy settings not set up, the tile names the house, solar and battery sensors of the inverter.
{
  const hass = house();
  // The name rules alone let the two through (the reason for the device rule).
  const bare = top(hass, { exclude: ['sensor.hybrid_load_power'] });
  assert.ok(INVERTER.every((id) => bare.includes(id)), 'without sources the names do not tell: ' + bare);
  const v = { entity_solar_power: 'sensor.hybrid_pv_power', entity_battery_power: 'sensor.hybrid_bat_power' };
  const card = E.build({ hass, states: hass.states, variables: v, powerId: 'sensor.hybrid_load_power', only: 'top' });
  assert.ok(card && card.card, 'the house lists its consumers');
  groups.length = 0;
  const out = render(card, hass);
  const rows = groups.pop().map((r) => r.entity);
  assert.deepEqual(rows, ['sensor.washer_power'], 'only the household: ' + out + ' ' + rows);
  // A source without a device (a template sensor) takes only itself out.
  hass.entities['sensor.hybrid_pv_power'].device_id = null;
  assert.deepEqual(top(hass, { sources: ['sensor.hybrid_pv_power', 'sensor.hybrid_bat_power'], exclude: ['sensor.hybrid_load_power'] }),
    ['sensor.hybrid_r_power', 'sensor.washer_power']);
}

// 2. HA's energy settings: solar with its meter only, the battery with a power sensor; the grid sensor sits on the
//    wallbox (its clamp): inverter and storage are out, the grid sensor too, the wallbox's own power stays.
{
  const hass = house();
  hass.ent('sensor.wallbox_supply_power', 'd_ev', 9000, 'Wallbox Supply Power');
  hass.states['sensor.wallbox_power'].state = '7000';
  hass.callWS = () => Promise.resolve({ energy_sources: [
    { type: 'grid', stat_rate: 'sensor.wallbox_supply_power', stat_energy_from: 'sensor.g_in' },
    { type: 'solar', stat_energy_from: 'sensor.hybrid_today' },
    { type: 'battery', stat_energy_from: 'sensor.b_out', stat_energy_to: 'sensor.b_in', stat_rate: 'sensor.hybrid_bat_power' },
  ], device_consumption: [] });
  await window.casoraEnergyPrefs.load(hass, true);
  assert.deepEqual(top(hass, {}), ['sensor.wallbox_power', 'sensor.washer_power']);
  // Settings without sources again: as before.
  hass.callWS = () => Promise.resolve({ energy_sources: [], device_consumption: [] });
  await window.casoraEnergyPrefs.load(hass, true);
  assert.ok(INVERTER.every((id) => top(hass, {}).includes(id)));
}

// 3. Sensors chosen in the Studio next to the tile's power sensor (the report: one wallbox): while the wallbox is
//    idle the template has no rows for it, and the search must not fill the list with other devices instead.
{
  const hass = house();
  const ctx = (v, more) => Object.assign({ hass, states: hass.states, variables: v, powerId: 'sensor.hybrid_load_power' }, more);
  const chosen = { power_entities: ['sensor.wallbox_power'] };
  assert.equal(E.build(ctx(chosen, { only: 'top' })), null, 'Standard look: no searched list, the template keeps its own rows');
  const soft = (v, fields) => { window._casoraUI.soft = () => true; try { return E.build(ctx(v, { fields: fields || {} })); } finally { window._casoraUI.soft = () => false; } };
  const txt = (card) => JSON.stringify(card);
  assert.ok(!/sensor\.washer_power|sensor\.hybrid_r_power/.test(txt(soft(chosen))), 'Casora look: nothing searched while the chosen ones are idle');
  // The wallbox charges: the template's rows are the list, as before.
  assert.ok(/WALLBOX-ROWS/.test(txt(soft(chosen, { top: 'WALLBOX-ROWS' }))));
  // Nothing chosen: the search as before.
  assert.ok(/sensor\.washer_power/.test(txt(soft({}))), 'without a chosen list the largest consumers are searched');
  // HA's individual devices do not replace a chosen list either.
  hass.ent('sensor.dryer_power', null, 700, 'Trockner Power');
  hass.ent('sensor.dryer_energy', null, 3, 'Trockner Energy', { device_class: 'energy', unit_of_measurement: 'kWh' });
  hass.callWS = () => Promise.resolve({ energy_sources: [], device_consumption: [{ stat_consumption: 'sensor.dryer_energy', stat_rate: 'sensor.dryer_power' }] });
  await window.casoraEnergyPrefs.load(hass, true);
  assert.ok(/sensor\.dryer_power/.test(txt(soft({}))), "HA's devices without a chosen list");
  assert.ok(!/sensor\.dryer_power/.test(txt(soft(chosen))), "a chosen list stays the list");
}
console.log('ok energy_source_devices');
