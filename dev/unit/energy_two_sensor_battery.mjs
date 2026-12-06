// #308: a storage with its own solar input has no signed battery power sensor, only what comes in (solar) and what
// goes out (to the house). HA's battery dialog takes those as "two sensors" (power_config stat_rate_from = discharge,
// stat_rate_to = charge), makes a net power sensor itself (discharge minus charge, sensor.energy_battery_…_net_power)
// and writes it into stat_rate. This is the prefs answer of HA 2026.11 for two such storages (checked in a test HA),
// with made-up ids. Expected: Casora reads HA's net sensors (negative = charging), so with more solar than the house
// takes the flow says "Akku lädt" and the dots run solar → battery and solar → house; with the storage's output
// sensor alone as battery power (never negative) the battery only ever discharges.
//   node dev/unit/energy_two_sensor_battery.mjs
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraEnergyPowers,casoraEnergyUnits,casoraEnergyBatterySoc,custom_components/casora/scripts/local/05-weich-mehr.js#flowSources,flowValues,flowE1Model
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
const src = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/local/' + p, import.meta.url), 'utf8');
new Function(src('00-finder.js'))();
new Function(src('05-weich-mehr.js'))();
const E = window._casoraSoftEnergy;

const st = (v, unit, dc, name) => ({ state: String(v), attributes: { unit_of_measurement: unit, device_class: dc, friendly_name: name } });
const net = (k) => 'sensor.energy_battery_storage_' + k + '_output_power_storage_' + k + '_input_power_net_power';
const states = {
  'sensor.storage_a_input_power': st(270, 'W', 'power', 'Storage A Total Input Power'),
  'sensor.storage_a_output_power': st(100, 'W', 'power', 'Storage A Total Output Power'),
  'sensor.storage_b_input_power': st(60, 'W', 'power', 'Storage B Total Input Power'),
  'sensor.storage_b_output_power': st(0, 'W', 'power', 'Storage B Total Output Power'),
  // HA's own sensors: discharge minus charge.
  [net('a')]: st('-170.0', 'W', 'power', 'Battery Power'),
  [net('b')]: st('-60.0', 'W', 'power', 'Battery Power'),
  'sensor.storage_a_level': st(80, '%', 'battery', 'Storage A Level'),
  'sensor.storage_b_level': st(93, '%', 'battery', 'Storage B Level'),
  'sensor.house_consumption': st(94, 'W', 'power', 'House consumption'),
};
const solar = (k) => ({ type: 'solar', stat_energy_from: 'sensor.storage_' + k + '_pv_today', stat_rate: 'sensor.storage_' + k + '_input_power', config_entry_solar_forecast: null });
const battery = (k, power) => ({ type: 'battery', stat_energy_from: 'sensor.storage_' + k + '_discharged_today', stat_energy_to: 'sensor.storage_' + k + '_charged_today',
  stat_soc: 'sensor.storage_' + k + '_level', name: 'Storage ' + k.toUpperCase(), ...power });
const two = (k) => battery(k, { power_config: { stat_rate_from: 'sensor.storage_' + k + '_output_power', stat_rate_to: 'sensor.storage_' + k + '_input_power' }, stat_rate: net(k) });
const out = (k) => battery(k, { power_config: { stat_rate: 'sensor.storage_' + k + '_output_power' }, stat_rate: 'sensor.storage_' + k + '_output_power' });
let prefs;
const hass = { states, entities: {}, devices: {}, callWS: () => Promise.resolve(prefs) };
const useP = async (p) => { prefs = p; await window.casoraEnergyPrefs.load(hass, true); };
const flow = () => {
  const F = E.flowSources({ home: 'sensor.house_consumption' }, hass, states, true), v = E.flowValues(F, states), m = E.flowE1Model(v);
  const dots = {};
  Object.keys(m.edges).forEach((k) => { if (m.edges[k].on) dots[k] = Math.round(m.edges[k].w); });
  return { F, v, m, dots };
};

// Two sensors per battery: HA's net sensors are the battery power.
await useP({ energy_sources: [solar('a'), solar('b'), two('a'), two('b')], device_consumption: [] });
assert.deepEqual(window.casoraEnergyPowers(hass).battery, [net('a'), net('b')], "the batteries' power: HA's net sensors");
assert.deepEqual(window.casoraEnergyPowers(hass).solar, ['sensor.storage_a_input_power', 'sensor.storage_b_input_power']);
assert.deepEqual(window.casoraEnergyUnits(hass, 'battery').map((u) => [u.name, u.power, u.soc]),
  [['Storage A', net('a'), 'sensor.storage_a_level'], ['Storage B', net('b'), 'sensor.storage_b_level']], 'each battery with its level sensor');
{
  const { v, m, dots } = flow();
  assert.deepEqual([v.solar, v.chg, v.dis, v.home], [330, 230, 0, 94], 'solar summed, both batteries charging');
  assert.equal(m.nodes.battery.label, 'Akku lädt');
  assert.equal(m.nodes.battery.w, 230);
  assert.deepEqual(dots, { sh: 94, sb: 230 }, 'dots: solar → house and solar → battery, none from the battery');
}
// The same storages with their output sensor alone as battery power (never negative): the battery only discharges and
// covers the house by itself, no dot leaves the solar circle (what the reporter saw).
await useP({ energy_sources: [solar('a'), solar('b'), out('a'), out('b')], device_consumption: [] });
{
  const { v, m, dots } = flow();
  assert.deepEqual([v.solar, v.chg, v.dis], [330, 0, 100]);
  assert.equal(m.nodes.battery.label, 'Akku entlädt');
  assert.deepEqual(dots, { bh: 100 });
}
console.log('energy_two_sensor_battery: ok');
