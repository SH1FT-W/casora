// One rule for "is this entity a waste source?": casoraWasteSource (scripts/local/00-finder.js). Auto-setup, the waste
// tile, the "Add tile" suggestion, the greeting and the Studio picker all ask it; none has a name-word list of its own.
// Part 1: the rule on its own, a table of entity shapes. Part 2: one wiring case per caller. Made-up ids.
//   node dev/unit/waste_source_one_rule.mjs
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraWasteSource,waste,casoraCalendars custom_components/casora/panel/casora-panel.js#_entityList custom_components/casora/panel/casora-panel-basis.js#hasWaste custom_components/casora/panel/casora-panel-b-ux.js#_uxDevices
import assert from 'node:assert/strict';
import { loadPanel } from './lib/testhaus.mjs';

const { P } = await loadPanel();
const F = (...a) => window.casoraWasteSource(...a);
let failed = 0;
const t = async (name, fn) => {
  try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ': ' + String(e.message).split('\n')[0]); }
};

const st = (id, state, a) => ({ entity_id: id, state, attributes: { friendly_name: id, ...a } });
const WCS = { platform: 'waste_collection_schedule' };
const hass = (list, entities) => {
  const states = {};
  list.forEach(([id, state, a]) => { states[id] = st(id, state, a); });
  return { states, entities: entities || {}, devices: {}, areas: {}, language: 'en' };
};

// ── Part 1: the shape table ──────────────────────────────────────────────────
const D = 'on Thu, 12.11.2026';
const shapes = [
  // [name, state/attributes, registry entry, settings, wanted]
  ['WCS sensor by platform', ['sensor.bin_a', D, {}], WCS, null, true],
  ['WCS calendar by platform', ['calendar.pickups', 'off', {}], WCS, null, true],
  ['WCS sensor by default name only', ['sensor.x', D, { friendly_name: 'Waste Collection Schedule Paper' }], null, null, true],
  ['WCS calendar by default name only', ['calendar.x', 'off', { friendly_name: 'Waste Collection Schedule' }], null, null, true],
  ['sensor with daysTo', ['sensor.x', '2', { daysTo: 2 }], null, null, true],
  ['day-count template sensor', ['sensor.x', '3', {}], null, null, false],
  ['date-state sensor', ['sensor.x', '2026-11-12', {}], null, null, false],
  ['calendar from another integration', ['calendar.family', 'off', {}], { platform: 'google' }, null, false],
  ['German waste name on a calendar', ['calendar.muellabfuhr', 'off', { friendly_name: 'Abfallkalender' }], { platform: 'remote_calendar' }, null, false],
  ['English waste name on a calendar', ['calendar.waste_pickup', 'off', { friendly_name: 'Trash pickup' }], { platform: 'remote_calendar' }, null, false],
  ['Dutch waste name on a calendar', ['calendar.afval', 'off', { friendly_name: 'Afvalkalender' }], { platform: 'remote_calendar' }, null, false],
  ['German waste name on a sensor', ['sensor.restmuell', '4', { friendly_name: 'Restmüll' }], null, null, false],
  ['hidden WCS sensor, not named', ['sensor.bin_a', D, {}], { ...WCS, hidden: true }, null, false],
  ['hidden WCS calendar, not named', ['calendar.pickups', 'off', {}], { ...WCS, hidden: true }, null, false],
  ['hidden_by set on a WCS sensor', ['sensor.bin_a', D, {}], { ...WCS, hidden_by: 'user' }, null, false],
  ['diagnostic WCS sensor', ['sensor.bin_a', D, {}], { ...WCS, entity_category: 'diagnostic' }, null, false],
  ['disabled_by set, state left over', ['sensor.bin_a', D, {}], { ...WCS, disabled_by: 'user' }, null, false],
  ['hidden WCS sensor named in settings', ['sensor.bin_a', D, {}], { ...WCS, hidden: true }, { sensors: ['sensor.bin_a'] }, true],
  ['hidden daysTo sensor named in settings', ['sensor.x', '2', { daysTo: 2 }], { hidden: true }, { sensors: { 'sensor.x': 'Paper' } }, true],
  ['sensor named in settings as a map', ['sensor.x', '3', {}], null, { sensors: { 'sensor.x': 'Paper' } }, true],
  ['sensor named in settings as a list', ['sensor.x', '3', {}], null, { sensors: ['sensor.x'] }, true],
  ['calendar named in settings', ['calendar.x', 'off', {}], null, { calendar: 'calendar.x' }, true],
  ['another sensor next to the named one', ['sensor.y', '3', {}], null, { sensors: { 'sensor.x': 'Paper' } }, false],
];
for (const [name, [id, state, a], reg, cfg, want] of shapes) {
  await t('shape: ' + name, () => assert.equal(F(hass([[id, state, a]], reg ? { [id]: reg } : {}), id, cfg), want));
}
await t('shape: disabled (HA gives it no state)', () => assert.equal(F({ states: {}, entities: { 'sensor.x': { ...WCS, disabled_by: 'user' } } }, 'sensor.x', null), false));
await t('shape: missing, also when settings name it', () => assert.equal(F({ states: {}, entities: {} }, 'sensor.x', { sensors: ['sensor.x'], calendar: 'sensor.x' }), false));

// ── Part 2: one wiring case per caller ───────────────────────────────────────
// Tile: a bin hidden in HA and not named in the settings is not found by itself, as everywhere else.
await t('tile does not count a hidden WCS sensor', () => {
  const h = hass([['sensor.bin_a', '2', { friendly_name: 'Paper', daysTo: 2 }]], { 'sensor.bin_a': { ...WCS, hidden: true } });
  assert.equal(window.casoraDevice.waste(h, {}).bins.length, 0);
});
// Greeting and calendar tile: the waste calendar is no appointment, any other calendar is, whatever its name says.
await t('casoraCalendars: waste calendar out, a calendar named like waste stays', () => {
  const h = hass([['calendar.pickups', 'off', {}], ['calendar.muellabfuhr', 'off', {}], ['calendar.family', 'off', {}]],
    { 'calendar.pickups': WCS, 'calendar.muellabfuhr': { platform: 'remote_calendar' }, 'calendar.family': { platform: 'google' } });
  window.casoraSettings = () => ({});
  try { assert.deepEqual(window.casoraCalendars(h, null).map((c) => c.entity), ['calendar.family', 'calendar.muellabfuhr']); } finally { delete window.casoraSettings; }
});
// Auto-setup: a waste tile on Home only for a real waste source.
const B = window.casoraBasis;
const house = (list, entities) => {
  const h = hass([['light.k', 'off', {}], ...list], { 'light.k': { device_id: 'd', area_id: 'k' }, ...entities });
  h.devices = { d: { id: 'd', area_id: 'k' } };
  h.areas = { k: { area_id: 'k', name: 'Kitchen' } };
  return h;
};
const planHasWaste = (h, waste) => B.plan(h, ['Kitchen'], Object.assign({}, B.DEFAULTS, { waste })).rooms[0].items.some((x) => x.type === 'casora_trash');
const muell = [['calendar.muellabfuhr', 'off', { friendly_name: 'Müllabfuhr' }]], muellReg = { 'calendar.muellabfuhr': { platform: 'remote_calendar' } };
await t('auto-setup: a calendar named like waste from another integration gets no waste tile', () => assert.equal(planHasWaste(house(muell, muellReg), {}), false));
await t('auto-setup: the same calendar named in the waste settings does', () => assert.equal(planHasWaste(house(muell, muellReg), { calendar: 'calendar.muellabfuhr' }), true));
await t('auto-setup: a hidden WCS calendar gets none', () => assert.equal(planHasWaste(house(muell, { 'calendar.muellabfuhr': { ...WCS, hidden: true } }), {}), false));
await t('auto-setup: a WCS calendar does', () => assert.equal(planHasWaste(house(muell, { 'calendar.muellabfuhr': WCS }), {}), true));
// "Add tile" suggestion: the same answer.
const suggestsWaste = (h, cfg) => {
  const p = Object.create(P);
  p._hass = h; p._room = 0; p._state = { compact: { rooms: [{ path: 'home', name: 'Home', tiles: [], variables: {} }] } };
  window.CASORA_SETTINGS = cfg ? { waste: cfg } : undefined;
  try { return p._uxDevices().some((c) => c.type === 'casora_trash'); } finally { delete window.CASORA_SETTINGS; }
};
await t('suggestion: a calendar named like waste from another integration is not offered', () => assert.equal(suggestsWaste(house(muell, muellReg)), false));
await t('suggestion: a WCS calendar is, a hidden one is not', () => {
  assert.equal(suggestsWaste(house(muell, { 'calendar.muellabfuhr': WCS })), true);
  assert.equal(suggestsWaste(house(muell, { 'calendar.muellabfuhr': { ...WCS, hidden: true } })), false);
});
await t('suggestion: a hidden calendar named in the waste settings is offered', () =>
  assert.equal(suggestsWaste(house(muell, { 'calendar.muellabfuhr': { ...muellReg['calendar.muellabfuhr'], hidden: true } }), { calendar: 'calendar.muellabfuhr' }), true));
// Picker: waste sources first, then what the tile can read (a day count or a date); finder loaded when it opens.
const pickerHass = hass([
  ['sensor.a_temp', '21.5', { friendly_name: 'Temperature' }], ['sensor.b_days', '3', {}], ['sensor.c_date', '2026-11-12', {}],
  ['sensor.z_bin', D, {}], ['sensor.y_hidden', D, {}], ['calendar.aaa_family', 'off', {}], ['calendar.zzz_pickups', 'off', {}],
], { 'sensor.z_bin': WCS, 'sensor.y_hidden': { ...WCS, hidden: true }, 'calendar.zzz_pickups': WCS });
await t('picker: with the finder not loaded yet, it loads it and then lists waste sources first', async () => {
  const keep = window.casoraWasteSource;
  delete window.casoraWasteSource;
  let redrawn = 0, loads = 0;
  window.casoraImportScript = async () => { loads++; window.casoraWasteSource = keep; };   // the finder guards against a second load
  const p = Object.create(P);
  p._hass = pickerHass; p.isConnected = true; p._renderForm = () => { redrawn++; };
  try {
    p._entityList(['sensor'], null, 'waste');
    await new Promise((r) => setImmediate(r));
    assert.equal(loads, 1, 'finder loaded once');
    assert.equal(redrawn, 1, 'drawn again after the load');
    assert.deepEqual(P._entityList.call(p, ['sensor'], null, 'waste'), ['sensor.z_bin', 'sensor.b_days', 'sensor.c_date'], 'sources first; day count and date next; no temperature, no hidden');
    assert.deepEqual(P._entityList.call(p, ['calendar'], null, 'waste_calendar'), ['calendar.zzz_pickups', 'calendar.aaa_family'], 'waste calendars first, then all');
  } finally { delete window.casoraImportScript; window.casoraWasteSource = keep; }
});
await t('picker: a hidden sensor with a day count is not offered', () => {
  const h = hass([['sensor.h_days', '2', {}], ['sensor.h_dt', '2', { daysTo: 2 }], ['sensor.z_bin', D, {}]],
    { 'sensor.h_days': { hidden: true }, 'sensor.h_dt': { hidden: true }, 'sensor.z_bin': WCS });
  const p = Object.create(P); p._hass = h;
  assert.deepEqual(P._entityList.call(p, ['sensor'], null, 'waste'), ['sensor.z_bin']);
});
await t('picker: no diagnostic unitless sensor, no timestamp sensor; a plain day-count sensor stays', () => {
  const h = hass([['sensor.d_diag', '5', {}], ['sensor.t_ts', '2026-11-12T08:00:00+00:00', { device_class: 'timestamp' }],
    ['sensor.p_days', '3', {}], ['sensor.z_bin', D, {}]],
  { 'sensor.d_diag': { entity_category: 'diagnostic' }, 'sensor.z_bin': WCS });
  const p = Object.create(P); p._hass = h;
  assert.deepEqual(P._entityList.call(p, ['sensor'], null, 'waste'), ['sensor.z_bin', 'sensor.p_days']);
});
// A day count in the user's own unit word ("Tage", "jours", "dagen") is a countdown the tile reads; watts are not.
await t('picker: a day-count sensor with a localized day unit is offered, a power sensor is not', () => {
  const h = hass([['sensor.a_de', '3', { unit_of_measurement: 'Tage' }], ['sensor.b_fr', '2', { unit_of_measurement: 'jours' }],
    ['sensor.c_nl', '4', { unit_of_measurement: 'dagen' }], ['sensor.d_power', '150', { unit_of_measurement: 'W' }], ['sensor.z_bin', D, {}]],
  { 'sensor.z_bin': WCS });
  const p = Object.create(P); p._hass = h;
  assert.deepEqual(P._entityList.call(p, ['sensor'], null, 'waste'), ['sensor.z_bin', 'sensor.a_de', 'sensor.b_fr', 'sensor.c_nl']);
});
await t('picker: a change in the waste settings is not served from the memo', () => {
  const p = Object.create(P); p._hass = pickerHass;
  window.CASORA_SETTINGS = { waste: { sensors: [] } };
  try {
    assert.equal(P._entityList.call(p, ['sensor'], null, 'waste').includes('sensor.y_hidden'), false);
    window.CASORA_SETTINGS = { waste: { sensors: ['sensor.y_hidden'] } };
    assert.equal(P._entityList.call(p, ['sensor'], null, 'waste')[0], 'sensor.y_hidden');
  } finally { delete window.CASORA_SETTINGS; }
});
await t('picker: a hidden sensor named in the waste settings is offered', () => {
  window.CASORA_SETTINGS = { waste: { sensors: ['sensor.y_hidden'] } };
  try {
    const p = Object.create(P); p._hass = pickerHass;
    assert.equal(P._entityList.call(p, ['sensor'], null, 'waste')[0], 'sensor.y_hidden');
  } finally { delete window.CASORA_SETTINGS; }
});

if (failed) { console.log(failed + ' failed'); process.exit(1); }
console.log('ok waste_source_one_rule');
