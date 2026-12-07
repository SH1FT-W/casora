// The v3 popup of a fan or air purifier on a wide screen put the dial and the Verlauf left and only the short Status
// list right: the right column ended far above the left. popup-richtlinien-v3 §2 gives a popup with only one section
// one column, 552 wide; these popups build their own grid, so they take it directly. Also §7.1: the one Verlauf sits
// under the wheel (stage → Verlauf → Status), as on the phone. The phone and the classic popup stay as they were.
// A long Status list (3 rows or more) stays right of stage and Verlauf, 900 wide (§2 rule B, owner 07.12.2026): in one
// column it fell below the edge of a 900 high window.
//   node dev/unit/fan_popup_one_column.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_air_purifier,casora_fan
import fs from 'node:fs';
import assert from 'node:assert/strict';

const T = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));
const body = (s) => String(s).trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
globalThis.localStorage = { getItem: () => null };

const FAN = 'fan.example_purifier', FILTER = 'sensor.example_purifier_filter_life', PM = 'sensor.example_purifier_pm2_5';
const AQ = 'sensor.example_purifier_air_quality', POWER = 'sensor.example_purifier_power';
function content(k, width, withStatus, v3 = true, pmOnly = false, extra = []) {
  const states = { [FAN]: { entity_id: FAN, state: 'on', attributes: { supported_features: 57, percentage: 40 } } };
  const entities = { [FAN]: { entity_id: FAN, device_id: 'd1' } };
  if (withStatus || pmOnly) {
    states[PM] = { entity_id: PM, state: '7', attributes: { unit_of_measurement: 'µg/m³', device_class: 'pm25' } };
    entities[PM] = { entity_id: PM, device_id: 'd1' };
  }
  if (withStatus) {
    states[FILTER] = { entity_id: FILTER, state: '42', attributes: { unit_of_measurement: '%' } };
    entities[FILTER] = { entity_id: FILTER, device_id: 'd1' };
  }
  if (extra.includes('aq')) { states[AQ] = { entity_id: AQ, state: 'good', attributes: {} }; entities[AQ] = { entity_id: AQ, device_id: 'd1' }; }
  if (extra.includes('power')) { states[POWER] = { entity_id: POWER, state: '18', attributes: { unit_of_measurement: 'W' } }; entities[POWER] = { entity_id: POWER, device_id: 'd1' }; }
  const hass = { states, entities, devices: {}, areas: {} };
  const UI = { soft: () => v3, v3: () => v3, stage: () => '', esc: String, label: String };
  const window = { _casoraUI: UI, innerWidth: width, _hpChartCfg: () => ({ series: [{}] }), _hpChartTitle: () => '' };
  return new Function('window', 'states', 'hass', 'variables', 'entity', body(T[k].tap_action.casora_popup.content))
    .call({ _config: {} }, window, states, hass, {}, states[FAN]);
}
const flat = (c) => [c].concat((c.cards || []).flatMap(flat));
// The popup's sections in reading order: its parts, and the Verlauf card (the PM2,5 chart).
const parts = (c) => flat(c).map((x) => (x.variables && x.variables.part) || (/hp-ct/.test(x.custom_fields?.body) ? 'chart' : null)).filter(Boolean);

for (const k of ['casora_air_purifier', 'casora_fan']) {
  for (const withStatus of [true, false]) {
    const wide = content(k, 1200, withStatus);
    assert.equal(wide.casora_cols, 1, `${k}: wide v3 popup is one column (552)${withStatus ? '' : ', also without Status'}`);
    assert.ok(!flat(wide).some((c) => c.type === 'grid'), `${k}: no two-column grid`);
    assert.deepEqual(parts(wide), withStatus ? ['hero', 'seg', 'chart', 'status'] : ['hero', 'seg'], `${k}: stage → Verlauf → Status`);
  }
  // PM2,5 alone is the Verlauf, not a Status row: no empty Status section under it.
  assert.deepEqual(parts(content(k, 1200, false, true, true)), ['hero', 'seg', 'chart'], `${k}: no empty Status for PM2,5 alone`);
  // The phone keeps its own stack and width, in the same order.
  const phone = content(k, 700, true);
  assert.deepEqual(parts(phone), ['hero', 'seg', 'chart', 'status'], `${k}: phone order unchanged`);
  assert.equal(phone.casora_cols, undefined, `${k}: phone width unchanged`);
  // The classic popup keeps its two columns.
  const classic = content(k, 1200, true, false);
  assert.ok(flat(classic).some((c) => c.type === 'grid'), `${k}: classic popup keeps its grid`);
  assert.equal(classic.casora_cols, undefined, `${k}: classic popup width unchanged`);
  // Two Status rows still fit: one column, 552.
  const two = content(k, 1200, true, true, false, ['aq']);
  assert.equal(two.casora_cols, 1, `${k}: two Status rows, one column (552)`);
  assert.ok(!flat(two).some((c) => c.type === 'grid'), `${k}: two Status rows, no grid`);
  // Three Status rows: two columns, 900 – stage and Verlauf left, Status right.
  const three = content(k, 1200, true, true, false, ['aq', 'power']);
  assert.equal(three.casora_cols, undefined, `${k}: three Status rows keep 900 (no casora_cols 1)`);
  const grid = flat(three).find((c) => c.type === 'grid');
  assert.ok(grid && grid.columns === 2, `${k}: three Status rows, two columns`);
  assert.deepEqual(parts(grid.cards[0]), ['seg', 'chart'], `${k}: left column stage → Verlauf`);
  assert.deepEqual(parts(grid.cards[1]), ['status'], `${k}: right column Status only`);
  // The phone keeps one column also with three rows.
  const phone3 = content(k, 700, true, true, false, ['aq', 'power']);
  assert.ok(!flat(phone3).some((c) => c.type === 'grid'), `${k}: phone with three Status rows has no grid`);
  assert.deepEqual(parts(phone3), ['hero', 'seg', 'chart', 'status'], `${k}: phone order with three Status rows`);
}
console.log('fan_popup_one_column: ok');
