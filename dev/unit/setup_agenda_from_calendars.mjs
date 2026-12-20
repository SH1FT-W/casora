// Auto-setup adds the Agenda tile (casora_calendar) on Home when the shared calendar rule (window.casoraCalendars, real
// finder script) returns a calendar HA still has. rules() lets the rule see the saved settings and hands the list to
// plan(). Table: one row per branch of the rule. Made-up ids.   node dev/unit/setup_agenda_from_calendars.mjs
// @deckt: custom_components/casora/panel/casora-panel-basis.js#rules,plan custom_components/casora/scripts/local/00-finder.js#casoraCalendars
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const noop = () => {};
let Panel = null;
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), construct: () => stub() });
globalThis.window = globalThis;
globalThis.location = { pathname: '/' };
globalThis.matchMedia = (q) => ({ matches: /reduced-motion/.test(q), addEventListener: noop });
globalThis.addEventListener = noop;
globalThis.removeEventListener = noop;
globalThis.setTimeout = () => 0;
globalThis.requestAnimationFrame = () => 0;
globalThis.fetch = () => Promise.reject(new Error('offline'));
globalThis.HTMLElement = class {};
globalThis.innerWidth = 1400;
globalThis.innerHeight = 900;
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, configurable: true });
globalThis.customElements = { get: () => Panel, define: (n, c) => { Panel = c; }, whenDefined: () => new Promise(noop) };
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"');
const info = console.info;
console.info = noop;
globalThis.document = stub();
new Function(fix(read('custom_components/casora/panel/casora-panel-types.js')))();
new Function(fix(read('custom_components/casora/panel/casora-panel.js')))();
globalThis.customElements.whenDefined = () => Promise.resolve();
new Function(fix(read('custom_components/casora/panel/casora-panel-basis.js')))();
await new Promise((r) => setImmediate(r));
console.info = info;

const B = window.casoraBasis;
loadSaverClock(window);   // casoraHomeWall
const loadFinder = () => new Function(read('custom_components/casora/scripts/local/00-finder.js'))();
loadFinder();

const cal = (id, name) => ({ entity_id: id, state: 'off', attributes: { friendly_name: name || id } });
const mk = (cals, entities) => {
  const states = { 'light.k': cal('light.k', 'light.k') };
  cals.forEach(([id, name]) => { states[id] = cal(id, name); });
  return { states, entities: Object.assign({ 'light.k': { device_id: 'd', area_id: 'k' } }, entities || {}),
    devices: { d: { id: 'd', area_id: 'k' } }, areas: { k: { area_id: 'k', name: 'Kitchen' } }, language: 'en' };
};
const hasTile = (p) => p.rooms[0].items.some((x) => x.type === 'casora_calendar');
const run = async (hass, settings) => {
  delete window.CASORA_SETTINGS;
  const r = await B.rules(Object.assign(hass, { callWS: async () => ({ settings }) }));
  const plan = B.plan(hass, ['Kitchen'], r);
  // The shared rule, asked as the Studio would after a settings save, filtered to entities HA still has.
  window.CASORA_SETTINGS = settings;
  const rule = (window.casoraCalendars ? window.casoraCalendars(hass, {}) : []).filter((c) => hass.states[c.entity]);
  delete window.CASORA_SETTINGS;
  return { plan, rule };
};
const rows = [
// A picked calendar counts even when the automatic list would skip it (hidden here).
  ['picked calendars', mk([['calendar.family_x', 'Family']], { 'calendar.family_x': { hidden_by: 'user' } }), { calendars: ['calendar.family_x'] }, true],
  ['picked calendars, all gone', mk([]), { calendars: ['calendar.gone_x'] }, false],
  ['automatic list, plain calendar', mk([['calendar.family_x', 'Family']]), {}, true],
  ['waste platform only', mk([['calendar.pickup_x', 'Pickups']], { 'calendar.pickup_x': { platform: 'waste_collection_schedule' } }), {}, false],
  ['waste name only', mk([['calendar.pickup_x', 'Waste collection schedule Home']]), {}, false],
  ['known only as waste setting', mk([['calendar.pickup_x', 'Pickups']]), { waste: { calendar: 'calendar.pickup_x' } }, false],
  ['holiday platform only', mk([['calendar.days_x', 'Days']], { 'calendar.days_x': { platform: 'holiday' } }), {}, false],
  ['workday platform only', mk([['calendar.days_x', 'Days']], { 'calendar.days_x': { platform: 'workday' } }), {}, false],
  ['hidden only', mk([['calendar.family_x', 'Family']], { 'calendar.family_x': { hidden_by: 'user' } }), {}, false],
  ['disabled only', mk([['calendar.family_x', 'Family']], { 'calendar.family_x': { disabled_by: 'user' } }), {}, false],
  ['no calendars', mk([]), {}, false],
];
for (const [name, hass, settings, want] of rows) {
  const { plan, rule } = await run(hass, settings);
  assert.equal(hasTile(plan), want, name);
  assert.equal(hasTile(plan), rule.length > 0, name + ': agrees with the shared rule');
}
// No calendars: the plan is the plan without the change (rules() with no calendar result).
{
  const hass = mk([]);
  const { plan } = await run(hass, {});
  const base = B.plan(hass, ['Kitchen'], Object.assign({}, B.DEFAULTS));
  assert.deepEqual(plan, base, 'no calendars: plan as before');
}
// The tile sits directly after the waste tile, with the translated existing label, at the end of Home.
{
  const hass = mk([['calendar.family_x', 'Family']]);
  hass.states['sensor.bin_x'] = { entity_id: 'sensor.bin_x', state: '3', attributes: { friendly_name: 'sensor.bin_x' } };
  const { plan } = await run(hass, { waste: { sensors: { 'sensor.bin_x': 'Paper' } } });
  const items = plan.rooms[0].items, i = items.findIndex((x) => x.type === 'casora_calendar');
  assert.ok(i > 0 && items[i - 1].type === 'casora_trash', 'directly after the waste tile');
  assert.equal(i, items.length - 1, 'last on Home');
  assert.deepEqual([items[i].key, items[i].name, items[i].label, items[i].on], ['home:calendar', 'Calendar', 'Calendar', true]);
}
// Rule not loadable: no tile, no throw.
{
  delete window.casoraCalendars;
  window.casoraImportScript = () => Promise.reject(new Error('offline'));
  const { plan } = await run(mk([['calendar.family_x', 'Family']]), {}).catch((e) => assert.fail('threw: ' + e));
  assert.ok(!hasTile(plan), 'rule not loadable: no tile');
  delete window.casoraImportScript;
  delete window.casoraDevice; // the finder skips a second load while this global is set
  loadFinder();
}
// rules() leaves the settings global as it found it, and the shared rule still reads the settings rules() just read.
{
  const hass = mk([['calendar.family_x', 'Family']]);
  const ask = (settings) => B.rules(Object.assign(hass, { callWS: async () => ({ settings }) }));
  delete window.CASORA_SETTINGS;
  const r = await ask({ calendars: ['calendar.family_x'] });
  assert.deepEqual(r.calendars.map((c) => c.entity), ['calendar.family_x'], 'unset before: row still answers from the read settings');
  assert.ok(!('CASORA_SETTINGS' in window) || window.CASORA_SETTINGS === undefined, 'unset before: unset after');
  const old = { calendars: ['calendar.other_x'] };
  window.CASORA_SETTINGS = old;
  const r2 = await ask({ calendars: ['calendar.family_x'] });
  assert.deepEqual(r2.calendars.map((c) => c.entity), ['calendar.family_x'], 'set before: row uses the settings rules() read');
  assert.equal(window.CASORA_SETTINGS, old, 'set before: same object after');
  delete window.CASORA_SETTINGS;
}
// The room picker calls plan() with DEFAULTS only: no tile there.
assert.ok(!hasTile(B.plan(mk([['calendar.family_x', 'Family']]), ['Kitchen'], Object.assign({}, B.DEFAULTS))), 'room picker unchanged');
console.log('ok setup_agenda_from_calendars');
