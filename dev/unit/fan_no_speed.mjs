// A fan or air purifier with presets but no speed (no SET_SPEED, feature 1; e.g. supported_features 56 = preset mode,
// turn off, turn on): the tile said on while the popup's dial said „Aus“ (the speed slider at 0), its levels 1 · 2 · 3
// called fan.set_percentage, which HA refuses, and a filter sensor in hours read „718 %“.
// Runs both popups' template code with a recording UI.
//   node dev/unit/fan_no_speed.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_air_purifier,casora_fan custom_components/casora/scripts/casora-core.js#casoraPresetLabel
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadPresetLabel } from './lib/preset_label.mjs';

const T = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));
const body = (s) => String(s).trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
globalThis.localStorage = { getItem: () => null };
// The popups' preset words (casoraPresetLabel, casora-core.js): „sleep“ reads „Schlafen“.
const helpers = {};
loadPresetLabel(helpers);

const FAN = 'fan.example_purifier';
// Draw a popup: its content builds the inner cards, each card's body draws one part. v3: the current popup; else
// the classic one (localStorage casora_popup_variant 'a').
function draw(k, fan, sensors, v3 = true) {
  const states = { [FAN]: { entity_id: FAN, ...fan } };
  const entities = { [FAN]: { entity_id: FAN, device_id: 'd1' } };
  for (const [id, st, unit, cat] of sensors) {
    states[id] = { entity_id: id, state: st, attributes: { unit_of_measurement: unit } };
    entities[id] = { entity_id: id, device_id: 'd1', entity_category: cat || null };
  }
  const hass = { states, entities, devices: {}, areas: {}, formatEntityAttributeValue: (e, a, v) => String(v) };
  const calls = [];
  const rec = (name) => (...a) => (calls.push([name, ...a]), '');
  const UI = { soft: () => v3, v3: () => v3, esc: String, label: String, hero: rec('hero'), stage: v3 ? rec('stage') : undefined,
    segments: rec('segments'), group: rec('group'), settings: () => '', row: { toggle: () => '' } };
  const window = { _casoraUI: UI, innerWidth: 400, casoraLocale: () => 'de-DE', casoraPresetLabel: helpers.casoraPresetLabel };
  const run = (src, vars) => new Function('window', 'states', 'hass', 'variables', 'entity', body(src))
    .call({ _config: {} }, window, states, hass, vars, states[FAN]);
  const cards = (c) => [c].concat((c.cards || []).flatMap(cards));
  const parts = cards(run(T[k].tap_action.casora_popup.content, {})).filter((c) => c.variables && c.variables.part);
  for (const p of parts) run(p.custom_fields.body, p.variables);
  return {
    stage: calls.find((c) => c[0] === 'stage'),
    svc: JSON.stringify(calls),
    filter: calls.filter((c) => c[0] === 'group').flatMap((c) => c[1]).find((r) => r.label === 'Filter'),
  };
}

const presets = ['gentle', 'sleep', 'turbo'];
const noSpeed = { state: 'on', attributes: { supported_features: 56, preset_modes: presets, preset_mode: 'sleep', percentage: null } };
const speed = { state: 'on', attributes: { supported_features: 57, preset_modes: presets, preset_mode: null, percentage: 66 } };

for (const k of ['casora_air_purifier', 'casora_fan']) {
  // No speed: the status dial with the tile's word, the presets as moons, no set_percentage anywhere.
  const a = draw(k, noSpeed, []);
  assert.equal(a.stage[1], 'status', k + ': a fan without speed gets the status dial');
  assert.equal(a.stage[2].text, 'Schlafen', k + ': the dial says the preset, not „Aus“');
  assert.equal(a.stage[2].tone, 'good', k + ': on is the good tone');
  assert.deepEqual(a.stage[2].moons.map((m) => m.svc.data.preset_mode), presets, k + ': the presets are the moons');
  assert.doesNotMatch(a.svc, /set_percentage/, k + ': no control sets a percentage');
  const on = draw(k, { state: 'on', attributes: { ...noSpeed.attributes, preset_mode: null } }, []);
  assert.equal(on.stage[2].text, 'An', k + ': on without a preset says „An“');
  const off = draw(k, { state: 'off', attributes: { ...noSpeed.attributes, preset_mode: null } }, []);
  assert.equal(off.stage[2].text, 'Aus', k + ': off says „Aus“');
  assert.equal(off.stage[2].tone, 'off', k + ': off is the off tone');
  // The classic popup: the presets, no levels.
  const c = draw(k, noSpeed, [], false);
  assert.doesNotMatch(c.svc, /set_percentage/, k + ': classic popup, no levels');
  assert.match(c.svc, /"preset_mode":"turbo"/, k + ': classic popup keeps the presets');

  // With speed: the slider and 1 · 2 · 3 as before.
  const b = draw(k, speed, []);
  assert.equal(b.stage[1], 'slider', k + ': a fan with speed keeps the slider');
  assert.deepEqual(b.stage[2].seg.slice(0, 3).map((s) => s.svc.data.percentage), [33, 66, 100], k + ': levels 1 · 2 · 3');

  // Filter: hours as hours without a bar; the diagnostic lifetime sensor is not the filter; a % sensor as before and first.
  const lifetime = ['sensor.example_purifier_filter_total_lifetime', '2160', 'h', 'diagnostic'];
  const remaining = ['sensor.example_purifier_filter_remaining', '718', 'h'];
  const pct = ['sensor.example_purifier_filter_life', '42', '%'];
  const h = draw(k, noSpeed, [lifetime, remaining]).filter;
  assert.equal(h.value, '718 h', k + ': a filter in hours reads hours');
  assert.equal(h.bar, undefined, k + ': no percent bar for hours');
  assert.equal(h.entity, remaining[0], k + ': not the diagnostic lifetime sensor');
  assert.equal(draw(k, noSpeed, [lifetime]).filter, undefined, k + ': a diagnostic hours sensor alone is no filter row');
  const p = draw(k, noSpeed, [remaining, pct]).filter;
  assert.equal(p.value, '42 %', k + ': a % filter as before');
  assert.equal(p.bar, 0.42, k + ': with its bar');
  assert.equal(p.entity, pct[0], k + ': a % filter wins over hours');
  // A filter sensor with a text state or without a unit has no reading in a unit: it does not take the hours row.
  const text = ['sensor.example_purifier_filter_state', 'ok', 'h'];
  const bare = ['sensor.example_purifier_filter_count', '3'];
  assert.equal(draw(k, noSpeed, [text, bare, remaining]).filter.entity, remaining[0], k + ': text or unitless filter sensors give way');

  // No speed and more than 4 presets: too many for moons, so the presets sit under the status dial.
  const five = ['auto', 'gentle', 'sleep', 'turbo', 'eco'];
  const m = draw(k, { state: 'on', attributes: { ...noSpeed.attributes, preset_modes: five } }, []);
  assert.equal(m.stage[2].moons, null, k + ': no moons for 5 presets');
  assert.deepEqual(m.stage[2].seg.map((s) => s.svc.data.preset_mode), five, k + ': all 5 presets under the dial');
}
console.log('fan_no_speed: ok');
