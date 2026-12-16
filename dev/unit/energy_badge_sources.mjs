// Room energy badge and top consumers: Energy sources of HA's energy settings stay out, statistics are found by
// translation_key, a device with only statistics gives no consumer.
//   node dev/unit/energy_badge_sources.mjs
// Same rules in both places (shared helpers in scripts/local/00-finder.js). All ids and names made up.
// @deckt: custom_components/casora/panel/casora-panel-basis.js#fillBadges, custom_components/casora/scripts/casora-core.js#_casoraAutoConsumers, custom_components/casora/scripts/local/00-finder.js#casoraEnergySourceTest, custom_components/casora/scripts/local/00-finder.js#casoraPowerStat
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
const src = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
window.__casoraPanelInternals = { TILE_TYPES: [], clone: (x) => JSON.parse(JSON.stringify(x)) };
new Function(src('custom_components/casora/panel/casora-panel-basis.js'))();
const core = src('custom_components/casora/scripts/casora-core.js');
const c0 = core.indexOf('// 07.10.2026: Größte Verbraucher');
new Function(core.slice(c0, core.indexOf('// ── Performance mode', c0)))();
new Function(src('custom_components/casora/scripts/local/00-finder.js').split('// ── Is this entity a plant?')[0])();
const B = window.casoraBasis;

const hass = { states: {}, entities: {}, devices: {}, areas: { tech: { area_id: 'tech', name: 'Technik' } } };
const dev = (id) => { hass.devices[id] = { id, name: id, area_id: 'tech' }; };
const ent = (id, d, w, name, tk, extra = {}) => {
  hass.entities[id] = { entity_id: id, device_id: d, area_id: null, platform: 'demo', translation_key: tk };
  hass.states[id] = { entity_id: id, state: String(w), attributes: { device_class: 'power', unit_of_measurement: 'W', friendly_name: name, ...extra } };
};
const setPrefs = async (sources) => {
  hass.callWS = () => Promise.resolve({ energy_sources: sources, device_consumption: [] });
  await window.casoraEnergyPrefs.load(hass, true);
};
// fillBadges memoizes by the prefs object: every change of the made-up house goes with setPrefs.
const badge = () => { const t = [{ name: 'Technik', vars: {} }]; B.fillBadges(hass, t); return (t[0].vars.energy_entities || []).slice().sort(); };
const top = () => window._casoraAutoConsumers(hass, hass.states, { area: 'tech', max: 50 }).top.map((x) => x.id).sort();
const both = (want, msg) => { assert.deepEqual(badge(), want, 'badge: ' + msg); assert.deepEqual(top(), want, 'top: ' + msg); };

// Hybrid inverter with word-free names: its solar source takes the whole device out; a plug stays.
dev('d_hyb'); dev('d_plug');
ent('sensor.hyb_a', 'd_hyb', 2400, 'Panel Strings', 'power');
ent('sensor.hyb_r', 'd_hyb', 2350, 'R Power', 'power');
ent('sensor.hyb_rate', 'd_hyb', 900, 'Live Charge Rate', 'power');
ent('sensor.plug_a', 'd_plug', 40, 'Kettle', 'power');
// A meter device with a clamp: the grid source's power sensor is out, the device's other sensor stays.
dev('d_clamps');
ent('sensor.clamp_a', 'd_clamps', 500, 'Clamp A', 'power');
ent('sensor.clamp_b', 'd_clamps', 30, 'Clamp B', 'power');
await setPrefs([{ type: 'solar', stat_rate: 'sensor.hyb_a' }, { type: 'grid', stat_rate: 'sensor.clamp_a' }]);
both(['sensor.clamp_b', 'sensor.plug_a'], 'solar source takes its device out, grid source only its sensor');

// An inverter whose solar source is a device-less kWh helper: the name words still keep it out.
ent('sensor.inv_x', 'd_hyb', 2000, 'Solar Inverter Out', 'power');
await setPrefs([{ type: 'solar', stat_energy_from: 'sensor.helper_kwh' }]);
assert.ok(!badge().includes('sensor.inv_x') && !top().includes('sensor.inv_x'), 'words still apply');
delete hass.states['sensor.inv_x']; delete hass.entities['sensor.inv_x'];
for (const id of ['sensor.hyb_a', 'sensor.hyb_r', 'sensor.hyb_rate', 'sensor.clamp_a', 'sensor.clamp_b']) { delete hass.states[id]; delete hass.entities[id]; }

// A meter device with Dutch names: the peak and the average win by words in the id only without a translation_key.
dev('d_yl');
ent('sensor.yl_a', 'd_yl', 900, 'Gemiddelde piek', 'average_peak');
ent('sensor.yl_b', 'd_yl', 300, 'Vermogen', 'active_power_w');
ent('sensor.yl_c', 'd_yl', 800, 'Maandpiek', 'month_peak');
await setPrefs([]);
both(['sensor.plug_a', 'sensor.yl_b'], 'active power, never a peak');
// The same meter as grid source: no consumer from this device.
await setPrefs([{ type: 'grid', stat_rate: 'sensor.yl_b' }]);
both(['sensor.plug_a'], 'grid source power sensor and its peaks: no consumer');
delete hass.states['sensor.yl_b']; delete hass.entities['sensor.yl_b'];
await setPrefs([]);
both(['sensor.plug_a'], 'a device with only statistics gives no consumer');
for (const id of ['sensor.yl_a', 'sensor.yl_c']) { delete hass.states[id]; delete hass.entities[id]; }

// Statistic words in id and name, no translation_key: a device with only such sensors gives no consumer.
dev('d_words');
ent('sensor.words_avg', 'd_words', 20, 'Average power', undefined);
ent('sensor.words_peak', 'd_words', 90, 'Peak power', undefined);
await setPrefs([]);
both(['sensor.plug_a'], 'only statistic words, no translation_key: no consumer');
for (const id of ['sensor.words_avg', 'sensor.words_peak']) { delete hass.states[id]; delete hass.entities[id]; }

// "Max" in a name of a power sensor with translation_key power is a name, not a statistic.
dev('d_lamp');
ent('sensor.lamp_peak_x', 'd_lamp', 5, 'Lamp second', 'peak_power');
ent('sensor.max_lamp', 'd_lamp', 12, 'Max lamp', 'power');
await setPrefs([]);
both(['sensor.max_lamp', 'sensor.plug_a'], 'translation_key power is a consumer');
console.log('ok energy_badge_sources');
