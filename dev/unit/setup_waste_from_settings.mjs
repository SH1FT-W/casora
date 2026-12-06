// Auto-setup's waste check also counts the waste source picked in Casora's settings (waste.calendar, waste.sensors as
// map or list), if HA has that entity. Table: house shape + waste settings -> waste tile on Home yes/no. Made-up ids.
//   node dev/unit/setup_waste_from_settings.mjs
// @deckt: custom_components/casora/panel/casora-panel-basis.js#hasWaste,rules,plan custom_components/casora/scripts/local/00-finder.js#casoraWasteSource
import assert from 'node:assert/strict';
import { loadPanel } from './lib/testhaus.mjs';

await loadPanel();
const B = window.casoraBasis;

const st = (id, state) => ({ entity_id: id, state, attributes: { friendly_name: id } });
const house = (ids) => {
  const states = { 'light.k': st('light.k', 'off') };
  ids.forEach((id) => { states[id] = st(id, '3'); });   // day counts, no daysTo
  return { states, entities: { 'light.k': { device_id: 'd', area_id: 'k' } }, devices: { d: { id: 'd', area_id: 'k' } },
    areas: { k: { area_id: 'k', name: 'Kitchen' } }, language: 'en' };
};
const cases = [
  ['sensors as a map', ['sensor.bin_paper_days'], { sensors: { 'sensor.bin_paper_days': 'Paper' } }, true],
  ['sensors as a list', ['sensor.bin_paper_days'], { sensors: ['sensor.bin_paper_days'] }, true],
  ['only a calendar', ['calendar.pickup_schedule'], { calendar: 'calendar.pickup_schedule' }, true],
  ['sensor setting, entity missing in HA', [], { sensors: { 'sensor.bin_paper_days': 'Paper' } }, false],
  ['calendar setting, entity missing in HA', [], { calendar: 'calendar.pickup_schedule' }, false],
  ['empty settings, unrelated entities', ['sensor.bin_paper_days', 'calendar.pickup_schedule'], {}, false],
];
for (const [name, ids, waste, want] of cases) {
  const p = B.plan(house(ids), ['Kitchen'], Object.assign({}, B.DEFAULTS, { waste }));
  assert.equal(p.rooms[0].items.some((x) => x.type === 'casora_trash'), want, name);
}
// Without any waste key on the rules the answer is as before.
assert.ok(!B.plan(house(['sensor.bin_paper_days']), ['Kitchen'], Object.assign({}, B.DEFAULTS)).rooms[0].items.some((x) => x.type === 'casora_trash'));
// rules() also tries to load the finder script (not available here).
window.casoraImportScript = () => Promise.reject(new Error('offline'));
// rules() carries the waste section of the one settings call.
const r = await B.rules({ callWS: async () => ({ settings: { waste: { calendar: 'calendar.pickup_schedule' } } }) });
assert.deepEqual(r.waste, { calendar: 'calendar.pickup_schedule' }, 'rules carries waste');
console.log('ok setup_waste_from_settings');
