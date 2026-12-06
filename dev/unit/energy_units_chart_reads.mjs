// #308: the battery and solar pages of the energy popup draw one chart series per source (two storages), the chart's
// switch picks one. With the second source picked, scrubbing moved the time under the page's number but the number
// stayed (the summed power, the combined level): the chart hands over only the picked series' reading, and the
// number listened to the first source's sensor alone. The pages' chart config now names that number (read_as), as
// the chart tile's popup does (#178), so the picked source reads along. One source: unchanged. All IDs made up.
//   node dev/unit/energy_units_chart_reads.mjs
// @deckt: custom_components/casora/scripts/local/20-energie-fokus.js#chartCfg,build
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
const rd = (p) => fs.readFileSync(new URL('../../custom_components/casora/' + p, import.meta.url), 'utf8');
new Function(rd('scripts/local/00-finder.js'))();
new Function(rd('scripts/local/05-weich-mehr.js'))();
new Function(rd('scripts/local/20-energie-fokus.js'))();
const FO = window._casoraEnergyFocus;

// The chart config helpers as in 01-basis.js.
window._hpPlantCfg = {}; window._hpPlantMeta = {};
window._hpChartCfg = (eid, label, span, color, height) => {
  window._hpPlantMeta[eid] = [label, span, color];
  return (window._hpPlantCfg[eid] = { type: 'custom:casora-chart', kind: 'line', span, height, series: [{ entity: eid, name: label, color }] });
};
window._hpSmooth = () => {};
window._casoraUI = { v3: () => true, esc: (s) => String(s), stage: (t, o) => o, hero: (o) => o, group: () => 'G', line: (m) => m,
  segments: () => '<div class="hui-seg"></div>' };
// The page's cards as plain objects (their code holds the model C).
window._casoraSoftEnergy.kit = { secCard: (watch, code) => ({ code }), layout: (o) => o, chartCard: (mc, extra) => ({ mc, extra }), call: () => '' };

const st = (v, unit, dc, name) => ({ state: String(v), attributes: { unit_of_measurement: unit, device_class: dc, friendly_name: name } });
const states = {
  'sensor.storage_a_input_power': st(0, 'W', 'power', 'Storage A Input Power'),
  'sensor.storage_b_input_power': st(0, 'W', 'power', 'Storage B Input Power'),
  'sensor.storage_a_output_power': st(50, 'W', 'power', 'Storage A Output Power'),
  'sensor.storage_b_output_power': st(50, 'W', 'power', 'Storage B Output Power'),
  'sensor.storage_a_level': st(98, '%', 'battery', 'Storage A Level'),
  'sensor.storage_b_level': st(98, '%', 'battery', 'Storage B Level'),
};
const entities = {};
for (const id of Object.keys(states)) entities[id] = { entity_id: id, device_id: /storage_a/.test(id) ? 'dev_a' : 'dev_b' };
const devices = { dev_a: { id: 'dev_a', name: 'Storage A' }, dev_b: { id: 'dev_b', name: 'Storage B' } };
const solar = (k) => ({ type: 'solar', stat_rate: 'sensor.storage_' + k + '_input_power' });
const battery = (k) => ({ type: 'battery', stat_rate: 'sensor.storage_' + k + '_output_power', stat_soc: 'sensor.storage_' + k + '_level' });
let prefs;
const hass = { states, entities, devices, callWS: () => Promise.resolve(prefs) };
const useP = async (p) => { prefs = p; await window.casoraEnergyPrefs.load(hass, true); };

// casora-chart's _hero, as the chart calls it while scrubbing (readout 'hero').
let Chart = null;
new Function('window', 'customElements', 'HTMLElement', 'document', rd('scripts/casora-chart.js'))(
  { casoraLocale: () => 'de', casoraTr: (s) => s, casoraEsc: (s) => String(s) }, { get: () => null, define: (n, c) => { Chart = c; } }, class {}, {});
const node = (attrs) => ({
  isConnected: true, textContent: 'orig', innerHTML: 'orig', _a: Object.assign({}, attrs), nextElementSibling: null,
  getAttribute(k) { return k in this._a ? this._a[k] : null; }, hasAttribute(k) { return k in this._a; },
  setAttribute(k, v) { this._a[k] = v; }, removeAttribute(k) { delete this._a[k]; },
});
// The page as built: its stage's number (data-casora-read = C.read) and the chart config it registered (C.chart).
const page = (focus) => {
  const out = FO.build({ hass, states, variables: { energy_focus: focus } });
  const C = JSON.parse(out.fields.stage.card.code.match(/"stage3", (\{.*\}), states, hass\)/)[1]);
  return { C, cfg: window._hpPlantCfg[C.chart] };
};
const scrub = (pg, vals) => {
  const num = node({ 'data-casora-read': pg.C.read, 'data-casora-read-bare': '' }), when = node({ 'data-casora-read-when': '' });
  Chart.prototype._hero.call({ _c: pg.cfg, _tg: [num, when], _touched: [] }, vals, 'Heute, 13:04 Uhr');
  return { num: num.textContent, when: when.textContent };
};

await useP({ energy_sources: [solar('a'), solar('b'), battery('a'), battery('b')] });
{
  const pg = page('solar');
  assert.deepEqual(pg.cfg.series.map((x) => x.entity), ['sensor.storage_a_input_power', 'sensor.storage_b_input_power'], 'one series per solar source');
  assert.notEqual(pg.cfg.switch, false, 'the chart keeps its switch');
  let r = scrub(pg, [{ entity: 'sensor.storage_b_input_power', text: '270 W', num: '270' }]);
  assert.equal(r.when, 'Heute, 13:04 Uhr', 'solar: the time reads along');
  assert.equal(r.num, '270', 'solar: the number shows the picked (second) source at that time');
  r = scrub(pg, [{ entity: 'sensor.storage_a_input_power', text: '627 W', num: '627' }]);
  assert.equal(r.num, '627', 'solar: the first source reads as before');
}
{
  const pg = page('battery');
  assert.deepEqual(pg.cfg.series.map((x) => x.entity), ['sensor.storage_a_level', 'sensor.storage_b_level'], 'one level series per battery');
  const r = scrub(pg, [{ entity: 'sensor.storage_b_level', text: '93 %', num: '93' }]);
  assert.equal(r.num, '93', 'battery: the number shows the picked (second) battery at that time');
}
// One source: one series, no read_as (the number is that sensor's own).
await useP({ energy_sources: [solar('a'), battery('a')] });
{
  const pg = page('solar');
  assert.equal(pg.cfg.series.length, 1);
  assert.equal(pg.cfg.read_as, undefined, 'one source: no read_as');
  assert.equal(scrub(pg, [{ entity: 'sensor.storage_a_input_power', text: '627 W', num: '627' }]).num, '627');
}
console.log('energy_units_chart_reads: ok');
