// #308: two storages (each with its own solar input and battery) in HA's energy settings, no grid source. Casora
// showed one combination: the first battery's charge level and nothing for the second, and the battery and solar
// pages of the energy popup did not open (they took a role only with exactly one sensor).
//   node dev/unit/energy_multi_units.mjs
// Expected: every solar source and battery counts – the flow and the quick-choice tiles show the summed power and one
// combined level (by capacity when HA knows every battery's, else the mean); the battery and solar pages open with
// the sum and list each source with name, power and level. The level sensor from the settings (stat_soc) comes before
// the search on the device. With one battery and one solar source everything stays as before. All IDs made up.
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraEnergyBatterySoc,casoraEnergyUnits,casoraEnergySocMix,custom_components/casora/scripts/local/05-weich-mehr.js#flowSources,flowSoc,flowTaps,flowE1,flowValues,quick3Subs,custom_components/casora/scripts/local/20-energie-fokus.js#peers,model,heroVal,unitsHtml,build,sec,custom_components/casora/scripts/local/46-screensaver.js#energy
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
const src = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/local/' + p, import.meta.url), 'utf8');
new Function(src('00-finder.js'))();
new Function(src('05-weich-mehr.js'))();
new Function(src('20-energie-fokus.js'))();
const E = window._casoraSoftEnergy, FO = window._casoraEnergyFocus;

const st = (v, unit, dc, name) => ({ state: String(v), attributes: { unit_of_measurement: unit, device_class: dc, friendly_name: name } });
const states = {
  'sensor.storage_a_input_power': st(120, 'W', 'power', 'Storage A Total Input Power'),
  'sensor.storage_b_input_power': st(180, 'W', 'power', 'Storage B Total Input Power'),
  // HA's battery power: positive = discharging.
  'sensor.storage_a_output_power': st(50, 'W', 'power', 'Storage A Total Output Power'),
  'sensor.storage_b_output_power': st(0, 'W', 'power', 'Storage B Total Output Power'),
  'sensor.storage_a_battery_percentage': st(24, '%', null, 'Storage A Battery Percentage'),
  'sensor.storage_b_battery_percentage': st(99, '%', null, 'Storage B Battery Percentage'),
  // A battery-class sensor on the same id stem the device search would rank first; the settings' sensor wins.
  'sensor.storage_b_backup_battery': st(100, '%', 'battery', 'Storage B Backup Battery'),
  'sensor.storage_a_daily_pv': st(0.4, 'kWh', 'energy'), 'sensor.storage_b_daily_pv': st(0.6, 'kWh', 'energy'),
  'sensor.storage_a_daily_discharge': st(0.2, 'kWh', 'energy'), 'sensor.storage_a_daily_charge': st(0.5, 'kWh', 'energy'),
  'sensor.storage_b_daily_discharge': st(0.1, 'kWh', 'energy'), 'sensor.storage_b_daily_charge': st(0.7, 'kWh', 'energy'),
  'sensor.house_consumption': st(43, 'W', 'power', 'House consumption'),
};
const devOf = (id) => (/storage_a/.test(id) ? 'dev_a' : /storage_b/.test(id) ? 'dev_b' : null);
const entities = {};
for (const id of Object.keys(states)) entities[id] = { entity_id: id, device_id: devOf(id) };
const devices = { dev_a: { id: 'dev_a', name: 'Storage A' }, dev_b: { id: 'dev_b', name: 'Storage B' } };

const solar = (k) => ({ type: 'solar', stat_energy_from: 'sensor.storage_' + k + '_daily_pv', stat_rate: 'sensor.storage_' + k + '_input_power' });
const battery = (k, extra) => ({ type: 'battery', stat_energy_from: 'sensor.storage_' + k + '_daily_discharge',
  stat_energy_to: 'sensor.storage_' + k + '_daily_charge', stat_rate: 'sensor.storage_' + k + '_output_power',
  power_config: { stat_rate: 'sensor.storage_' + k + '_output_power' }, stat_soc: 'sensor.storage_' + k + '_battery_percentage', ...extra });
let prefs;
const hass = { states, entities, devices, callWS: () => Promise.resolve(prefs) };
const useP = async (p) => { prefs = p; await window.casoraEnergyPrefs.load(hass, true); };
const TWO = { energy_sources: [solar('a'), solar('b'), battery('a'), battery('b')], device_consumption: [] };

// ── Finder ──────────────────────────────────────────────────────────────────
await useP(TWO);
assert.equal(window.casoraEnergyBatterySoc(hass, 'sensor.storage_b_output_power'), 'sensor.storage_b_battery_percentage',
  "the settings' charge level sensor (stat_soc) before the device search");
assert.equal(window.casoraEnergyBatterySoc(hass, 'sensor.storage_a_output_power'), 'sensor.storage_a_battery_percentage');
assert.deepEqual(window.casoraEnergyUnits(hass, 'battery'), [
  { power: 'sensor.storage_a_output_power', name: 'Storage A', soc: 'sensor.storage_a_battery_percentage', capacity: null },
  { power: 'sensor.storage_b_output_power', name: 'Storage B', soc: 'sensor.storage_b_battery_percentage', capacity: null },
], 'both batteries, named after their device');
assert.deepEqual(window.casoraEnergyUnits(hass, 'solar'), [
  { power: 'sensor.storage_a_input_power', name: 'Storage A' }, { power: 'sensor.storage_b_input_power', name: 'Storage B' }]);
// A name set in HA's energy settings wins.
assert.equal(window.casoraEnergyUnits(hass, 'battery', { energy_sources: [battery('a', { name: 'Garage' })] })[0].name, 'Garage');
// Without a grid source the house is not their sum (what comes from the grid is not measured): no house list.
assert.equal(window.casoraEnergyHouse(hass), null, 'no grid: no house from the settings');

// The combined level.
const mix = window.casoraEnergySocMix;
assert.equal(mix([{ soc: 24 }, { soc: 99 }]), 61.5, 'no capacities: mean');
assert.equal(mix([{ soc: 24, capacity: 1 }, { soc: 99, capacity: 3 }]), 80.25, 'every capacity known: weighted');
assert.equal(mix([{ soc: 24, capacity: 1 }, { soc: 99, capacity: null }]), 61.5, 'one capacity missing: mean');
assert.equal(mix([{ soc: 24 }, { soc: null }]), 24, 'a battery without a level is left out');
assert.equal(mix([{ soc: null }]), null);
assert.equal(mix([]), null);

// ── Energy flow and quick choice (house popup: a house sensor, the settings fill in solar and battery) ─────────
const C0 = { home: 'sensor.house_consumption' };
let F = E.flowSources(C0, hass, states, true);
assert.deepEqual(F.batHa, ['sensor.storage_a_output_power', 'sensor.storage_b_output_power']);
assert.deepEqual(F.solar, ['sensor.storage_a_input_power', 'sensor.storage_b_input_power']);
assert.ok(E.flowSources.ids(F).includes('sensor.storage_b_battery_percentage'), "the second battery's level is watched");
let v = E.flowValues(F, states);
assert.deepEqual([v.solar, v.dis, v.chg, v.soc], [300, 50, 0, 61.5], 'summed power, combined level');
let m = E.flowE1Model(v);
assert.deepEqual([m.nodes.battery.soc, m.nodes.battery.w, m.nodes.battery.label], [61.5, 50, 'Akku entlädt']);
assert.equal(m.nodes.grid.show, false, 'no grid circle');
let q = E.quick3Subs(F, states, null);
assert.deepEqual([q.solar, q.battery, q.home], ['300 W', '62 %', '43 W'], 'tiles: sum and combined level');
// #308 follow-up: the flow's circles open the tiles' pages (the battery circle opened the first battery's sensor).
let tp = E.flowTaps(F, true);
assert.deepEqual(tp.battery, { page: 'energy-focus|battery' }, 'battery circle: the battery page');
assert.deepEqual(tp.solar, { page: 'energy-focus|solar' }, 'solar circle: the solar page');
assert.deepEqual(tp.home, { mi: 'sensor.house_consumption' }, 'house circle: its one sensor');
assert.equal(tp.grid, undefined, 'no grid circle');
// Without the quick choice's pages (Standard/Glass, the sub pages' own flow): the first sensor as before.
assert.deepEqual(E.flowTaps(F, false).battery, { mi: 'sensor.storage_a_output_power' });
// With HA's capacities the level follows the stored energy.
await useP({ energy_sources: [solar('a'), solar('b'), battery('a', { capacity: 2.24 }), battery('b', { capacity: 6.72 })] });
F = E.flowSources(C0, hass, states, true);
assert.equal(Math.round(E.flowValues(F, states).soc), 80, 'weighted by capacity');
await useP(TWO);

// ── Battery and solar pages ─────────────────────────────────────────────────
const rows = [];
window._casoraUI = { hero: (o) => o, esc: (s) => String(s), label: (t) => '[' + t + ']',
  group: (r, label) => { rows.push({ label, r }); return 'G'; } };
const P = FO.peers(hass, {});
assert.equal(P.battery.power || null, null, 'no single battery sensor');
assert.equal((P.battery.units || []).length, 2, 'both batteries');
assert.equal((P.solar.units || []).length, 2, 'both solar sources');
const CB = FO.model(hass, 'battery', P, null);
let h = FO.sec('hero', CB, states, hass);
assert.equal(h.value, '62 %', 'battery page: combined level');
assert.equal(h.sub, 'Entlädt · 50 W', 'battery page: summed power');
// #308 follow-up: the page's head is the batteries' summed power (it showed the house's power of the tile behind).
// The v3 page lifts that line into the popup head and names its own sensor for the head's „Seit …“.
window._casoraUI.v3 = () => true; window._casoraUI.stage = () => 'S'; window._casoraUI.line = (m) => '<line>' + m;
const v3 = FO.build({ hass, states, variables: { energy_focus: 'battery' } });
assert.ok(JSON.stringify(v3).includes('sec(\\"head3\\"'), 'v3 battery page: its own head line');
assert.equal(v3._casoraHead, 'sensor.storage_a_battery_percentage', 'v3 battery page: head entity of the page');
assert.equal(FO.sec('head3', CB, states, hass), '<line>50 W', 'battery page head: summed power');
delete window._casoraUI.v3; delete window._casoraUI.stage; delete window._casoraUI.line;
const CS = FO.model(hass, 'solar', P, null);
assert.equal(FO.sec('hero', CS, states, hass).value, '300 W', 'solar page: sum');
// The list: each battery with name, power and level.
rows.length = 0;
FO.sec('units', CB, states, hass);
assert.equal(rows[0].label, 'Akkus');
assert.deepEqual(rows[0].r.map((x) => [x.label, x.value, x.sub]), [['Storage A', '50 W', 'Entlädt · 24 %'], ['Storage B', '0 W', '99 %']]);
rows.length = 0;
FO.sec('units', CS, states, hass);
assert.equal(rows[0].label, 'Solaranlagen');
assert.deepEqual(rows[0].r.map((x) => [x.label, x.value]), [['Storage A', '120 W'], ['Storage B', '180 W']]);
// The pages open (they returned nothing with two batteries / two solar sources).
const page = (focus) => FO.build({ hass, states, variables: { energy_focus: focus } });
assert.ok(page('battery'), 'battery page opens');
assert.ok(page('solar'), 'solar page opens');
assert.ok(JSON.stringify(page('battery')).includes('sec(\\"units\\"'), 'battery page lists the batteries');

// ── Screensaver (house from the settings needs a grid; with one, the combined level) ──────────────────────
new Function(src('46-screensaver.js'))();
{
  assert.ok(window._casoraSaver && window._casoraSaver.energy, 'screensaver loaded');
  states['sensor.grid_power'] = st(100, 'W', 'power', 'Grid');
  await useP({ energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.x', stat_rate: 'sensor.grid_power' }].concat(TWO.energy_sources) });
  assert.equal(window._casoraSaver.energy(hass).soc, 62, 'screensaver: combined level');
  delete states['sensor.grid_power'];
}

// ── One battery, one solar source: as before ────────────────────────────────
await useP({ energy_sources: [solar('a'), battery('a')] });
F = E.flowSources(C0, hass, states, true);
assert.equal(F.soc, 'sensor.storage_a_battery_percentage', 'one battery: its sensor');
assert.equal(F.socs, undefined, 'one battery: no combined level');
assert.deepEqual(E.quick3Subs(F, states, null).battery, '24 %');
tp = E.flowTaps(F, true);
assert.deepEqual([tp.battery, tp.solar], [{ mi: 'sensor.storage_a_battery_percentage' }, { mi: 'sensor.storage_a_input_power' }],
  'one battery, one solar source: the circles open their sensor as before');
const P1 = FO.peers(hass, {});
assert.deepEqual([P1.battery.power, P1.battery.soc, P1.solar.power, P1.battery.units, P1.solar.units],
  ['sensor.storage_a_output_power', 'sensor.storage_a_battery_percentage', 'sensor.storage_a_input_power', undefined, undefined]);
const C1 = FO.model(hass, 'battery', P1, null);
assert.deepEqual([C1.battUnits, C1.solarUnits], [null, null]);
assert.equal(FO.sec('hero', C1, states, hass).value, '24 %');
window._casoraUI.line = (m) => '<line>' + m;
assert.equal(FO.sec('head3', C1, states, hass), '<line>50 W', 'one battery: head is its power');
assert.ok(!JSON.stringify(FO.build({ hass, states, variables: { energy_focus: 'battery' } })).includes('sec(\\"units\\"'), 'one battery: no list');

console.log('energy_multi_units: ok');
