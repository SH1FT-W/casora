// Energy tile activation compares the displayed power sensor in watts on the Dashboard and in Studio.
//   node dev/unit/energy_active_units.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const templates = JSON.parse(read('dashboards/casora/button_card_templates.json'));
globalThis.window = {};
const body = (expr) => String(expr).trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
const core = read('custom_components/casora/scripts/casora-core.js');
const offlineStart = core.indexOf('// casora-offline:start');
const offlineEnd = core.indexOf('// casora-offline:end', offlineStart);
assert.ok(offlineStart >= 0 && offlineEnd > offlineStart, 'Dashboard offline helper block found');
new Function('window', core.slice(offlineStart, offlineEnd).replace('// casora-offline:start', ''))(window);
const reading = (value, unit, deviceClass = 'power') => {
  const attributes = { unit_of_measurement: unit };
  if (deviceClass) attributes.device_class = deviceClass;
  return { state: String(value), attributes };
};
const defaultVars = {
  high_threshold: templates.casora_energy.variables.high_threshold,
  release_threshold: templates.casora_energy.variables.release_threshold,
};
const mergeRules = (before, additions) => {
  const merged = [...before];
  for (const rule of additions || []) {
    const sameId = rule.id == null ? -1 : merged.findIndex((existing) => existing.id === rule.id);
    if (sameId < 0) merged.push(rule);
    else merged[sameId] = { ...merged[sameId], ...rule,
      styles: { ...merged[sameId].styles, ...rule.styles } };
  }
  return merged;
};
const rulesFor = (name, seen = new Set()) => {
  assert.ok(!seen.has(name), `template inheritance has no cycle at ${name}`);
  const next = new Set(seen).add(name);
  const template = templates[name];
  assert.ok(template, `template ${name} exists`);
  let rules = [];
  for (const parent of template.template || []) rules = mergeRules(rules, rulesFor(parent, next));
  return mergeRules(rules, template.state);
};
const dashboardRules = rulesFor('casora_energy');
const energyRule = templates.casora_energy.state[0];
const reset = templates.casora_energy.styles?.card?.[0]?.['--casora-energy-reset'];
assert.ok(dashboardRules.every((rule) => rule.operator === 'template'), 'fixture models every merged Dashboard state rule');
const runDashboard = ({ card, power = card, entityPower, variables = defaultVars, active = false }) => {
  const states = { 'sensor.card': reading(...card), 'sensor.power': reading(...power) };
  const cardEntity = { entity_id: 'sensor.card', ...states['sensor.card'] };
  const cardState = { _casoraEnergyActive: active };
  cardState._config = { entity: 'sensor.card' };
  const vars = entityPower ? { ...variables, entity_power: entityPower } : variables;
  if (reset) new Function('states', 'entity', 'variables', body(reset)).call(cardState, states, cardEntity, vars);
  let matchedRule = null;
  for (const rule of dashboardRules) {
    if (rule.operator !== 'template') continue;
    const matches = new Function('window', 'states', 'entity', 'variables', body(rule.value))
      .call(cardState, window, states, cardEntity, vars);
    if (matches) { matchedRule = rule; break; }
  }
  const result = matchedRule === energyRule;
  return { result, active: cardState._casoraEnergyActive, matchedRule };
};
const unitsAt = (value, result) => [
  [value, 'W', result], [value / 1000, 'kW', result], [value / 1e6, 'MW', result],
  [value / 1e9, 'GW', result], [value * 1000, 'mW', result],
];
const assertDecisions = (check, cases, surface) => {
  for (const [value, unit, expected] of cases) {
    assert.equal(check(value, unit), expected, `${surface}: ${value} ${unit}`);
  }
};

// Dashboard activation, inclusive high threshold, and the explicit displayed sensor.
assertDecisions((value, unit) => runDashboard({ card: [5, 'W'], power: [value, unit], entityPower: 'sensor.power' }).result,
  [[3.5, 'kW', true], [5000, 'mW', false], ...unitsAt(1000, true), ...unitsAt(999, false)], 'Dashboard');
assert.equal(runDashboard({ card: [10, 'W'], power: [1000, 'W'], entityPower: 'sensor.power' }).result, true);
assert.equal(runDashboard({ card: [1000, 'W'], power: [5, 'W'], entityPower: 'sensor.power' }).result, false,
  'override sensor, not the card entity, drives activation');
assert.equal(runDashboard({ card: [2000, 'W'], power: [5000, '%', 'measurement'], entityPower: 'sensor.power' }).result, false,
  'non-power override is not read for activation');
assert.equal(runDashboard({ card: [5, 'W'], power: [2, 'kW', null], entityPower: 'sensor.power' }).result, true,
  'unit-only kW override is accepted when device_class is missing');
assert.equal(runDashboard({ card: [2000, 'W'], power: [1000000, 'mW', null], entityPower: 'sensor.power' }).result, false,
  'unit-only mW override matches the dashboard display eligibility');

const customRelease = { high_threshold: 1000, release_threshold: 800 };
assertDecisions((value, unit) => runDashboard({
  card: [0, 'W'], power: [value, unit], entityPower: 'sensor.power', variables: customRelease, active: true,
}).result, [...unitsAt(800, true), ...unitsAt(799, false)], 'Dashboard custom release');
assert.equal(runDashboard({ card: [0, 'W'], power: [900, 'W'], entityPower: 'sensor.power',
  variables: { high_threshold: 1000, release_threshold: null }, active: true }).result, true,
  'null release threshold keeps the 80% default');
assert.equal(runDashboard({ card: [0, 'W'], power: [799, 'W'], entityPower: 'sensor.power',
  variables: { high_threshold: 1000, release_threshold: null }, active: true }).result, false);
assert.equal(runDashboard({ card: [500, 'W'], variables: { high_threshold: null } }).result, true,
  'missing high threshold keeps expression fallback');
assert.equal(runDashboard({ card: [499, 'W'], variables: { high_threshold: null } }).result, false);
const cleared = runDashboard({ card: [0, 'W'], power: ['unknown', 'W'], entityPower: 'sensor.power', active: true });
assert.equal(cleared.result, false, 'invalid selected reading clears hysteresis');
assert.equal(runDashboard({ card: [0, 'W'], power: [900, 'W'], entityPower: 'sensor.power', active: cleared.active }).result, false,
  'in-band reading stays inactive after invalid reading');
assert.equal(runDashboard({ card: [1000, 'W'], power: ['unknown', 'W'], entityPower: 'sensor.power' }).result, false,
  'invalid override wins over a valid card entity');
assert.equal(runDashboard({ card: [1000, 'W'] }).result, true, 'without override, card entity stays the power source');

const energyDisplay = new Function('states', 'entity', 'variables', 'hass',
  body(templates.casora_energy.state_display));
assert.equal(energyDisplay({ 'sensor.power': reading(5000, 'mW') }, { entity_id: 'sensor.power' }, {},
  { locale: { language: 'de' } }), '5 W', 'display still rounds 5000 mW to 5 W');

// Ordered Dashboard updates: evaluate inherited rules in button-card order, stopping at first match.
const runDashboardSequence = (steps, { entityPower = false, startActive = false, variables = defaultVars } = {}) => {
  let active = startActive;
  return steps.map(({ card, power = card, expectedRule, expectedActive }) => {
    const result = runDashboard({ card, power, entityPower: entityPower ? 'sensor.power' : undefined, active, variables });
    const matched = result.matchedRule === energyRule ? 'energy-active' : result.matchedRule?.id || 'none';
    assert.equal(matched, expectedRule,
      `first matching Dashboard rule for card=${card[0]}, power=${power[0]} (matched ${matched}, memory ${result.active})`);
    assert.equal(result.active, expectedActive, `remembered Energy activity for card=${card[0]}, power=${power[0]}`);
    active = result.active;
    return { matched, active };
  });
};
runDashboardSequence([
  { card: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['unavailable', 'W'], expectedRule: 'casora_offline', expectedActive: false },
  { card: [900, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [1200, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['unavailable', 'W'], expectedRule: 'casora_offline', expectedActive: false },
  { card: [900, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['unknown', 'W'], expectedRule: 'none', expectedActive: false },
  { card: [900, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['not-a-number', 'W'], expectedRule: 'none', expectedActive: false },
]);
runDashboardSequence([
  { card: [0, 'W'], expectedRule: 'none', expectedActive: false },
  { card: ['unavailable', 'W'], expectedRule: 'casora_offline', expectedActive: false },
  { card: [900, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
]);
runDashboardSequence([
  { card: [1000, 'W'], power: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['unavailable', 'W'], power: [900, 'W'], expectedRule: 'casora_offline', expectedActive: true },
  { card: [900, 'W'], power: [900, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['unavailable', 'W'], power: [900, undefined, null], expectedRule: 'casora_offline', expectedActive: false },
  { card: [900, 'W'], power: [900, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [1000, 'W'], power: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
], { entityPower: true });
runDashboardSequence([
  { card: [1000, 'W'], power: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: [1000, 'W'], power: ['unavailable', 'W'], expectedRule: 'none', expectedActive: false },
  { card: [900, 'W'], power: [900, 'W'], expectedRule: 'none', expectedActive: false },
], { entityPower: true });
runDashboardSequence([
  { card: [1000, 'W'], power: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['unavailable', 'W'], power: ['unavailable', 'W'], expectedRule: 'casora_offline', expectedActive: false },
  { card: [900, 'W'], power: [900, 'W'], expectedRule: 'none', expectedActive: false },
], { entityPower: true });
runDashboardSequence([
  { card: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
  { card: ['unavailable', 'W'], expectedRule: 'casora_offline', expectedActive: false },
  { card: [799, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [800, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [999, 'W'], expectedRule: 'none', expectedActive: false },
  { card: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
], { variables: { high_threshold: 1000, release_threshold: 800 } });
for (const power of [
  ['unknown', 'W'], ['not-a-number', 'W'], [900, undefined, null], [900, '%', 'measurement'], [1e308, 'kW'],
]) {
  runDashboardSequence([
    { card: [1000, 'W'], power: [1000, 'W'], expectedRule: 'energy-active', expectedActive: true },
    { card: ['unavailable', 'W'], power, expectedRule: 'casora_offline', expectedActive: false },
  ], { entityPower: true });
}

// Studio uses the same selected sensor, but activation remains stateless.
const panel = read('custom_components/casora/panel/casora-panel.js');
const numStart = panel.indexOf('const numOf = (states, id) => {');
const numEnd = panel.indexOf('\n};', numStart);
assert.ok(numStart >= 0 && numEnd > numStart, 'Studio numeric reader found');
const numOf = new Function(`${panel.slice(numStart, numEnd + 3)}\nreturn numOf;`)();
const limitsStart = panel.indexOf('const ENERGY_LIMITS = ');
const limitsEnd = panel.indexOf(';', limitsStart) + 1;
assert.ok(limitsStart >= 0 && limitsEnd > limitsStart, 'Studio energy defaults found');
const energyLimits = new Function(`${panel.slice(limitsStart, limitsEnd)}\nreturn ENERGY_LIMITS;`)();
const activeStart = panel.indexOf('const tileActive = (kind, ent, V, states) => {');
const activeEnd = panel.indexOf('\n};', activeStart);
assert.ok(activeStart >= 0 && activeEnd > activeStart, 'Studio activation implementation found');
const tileActive = new Function('ENERGY_LIMITS', 'numOf', 'plantActive', 'networkWan', 'updateCount', 'gameActivity', 'batteryPack', `
  ${panel.slice(activeStart, activeEnd + 3)}
  return tileActive;
`)(energyLimits, numOf, () => false, () => ({ max: 0 }), () => 0, () => ({ active: false }), () => ({ low: false }));
const studio = ({ card, power = card, entityPower, highThreshold }) => {
  const states = { 'sensor.card': reading(...card), 'sensor.power': reading(...power) };
  const entity = { entity_id: 'sensor.card', ...states['sensor.card'] };
  const variables = { ...(highThreshold == null ? {} : { high_threshold: highThreshold }),
    ...(entityPower ? { entity_power: entityPower } : {}) };
  return tileActive('energy_tile', entity, variables, states);
};
assertDecisions((value, unit) => studio({ card: [5, 'W'], power: [value, unit], entityPower: 'sensor.power' }),
  [[3.5, 'kW', true], [5000, 'mW', false], ...unitsAt(1000, true), ...unitsAt(999, false)], 'Studio');
assert.equal(studio({ card: [1000, 'W'], power: [5, 'W'], entityPower: 'sensor.power' }), false,
  'Studio override sensor, not card entity, drives activation');
assert.equal(studio({ card: [2000, 'W'], power: [5000, '%', 'measurement'], entityPower: 'sensor.power' }), false,
  'Studio ignores a non-power override');
assert.equal(studio({ card: [5, 'W'], power: [2, 'kW', null], entityPower: 'sensor.power' }), true,
  'Studio accepts unit-only kW when device_class is missing');
assert.equal(studio({ card: [2000, 'W'], power: [1000000, 'mW', null], entityPower: 'sensor.power' }), false,
  'Studio rejects unit-only mW like the dashboard display');
assert.equal(studio({ card: [5, 'W'], power: [1000000, 'mW'], entityPower: 'sensor.power' }), true,
  'Studio accepts mW when device_class identifies power');
assert.equal(studio({ card: [1000, 'W'] }), true, 'Studio keeps card entity when no override exists');
assert.equal(studio({ card: ['unknown', 'W'], power: [1000, 'W'], entityPower: 'sensor.card' }), false,
  'invalid selected reading stays inactive');
assert.equal(studio({ card: [1500, 'W'], highThreshold: 2000 }), false, 'Studio honors custom watt threshold');
assert.equal(studio({ card: [2000, 'W'], highThreshold: 2000 }), true, 'Studio threshold is inclusive');

assert.equal(runDashboard({ card: [3.5, 'kW'] }).result, true, 'Dashboard normalizes kW locally');
assert.equal(studio({ card: [3.5, 'kW'] }), true, 'Studio normalizes kW locally');

// 1.001 kW times 1000 is 1000.9999999999999 in floats, so a 1001 W limit must still see 1.001 kW as active.
const limit1001 = { ...defaultVars, high_threshold: 1001 };
assertDecisions((value, unit) => runDashboard({ card: [5, 'W'], power: [value, unit], entityPower: 'sensor.power',
  variables: limit1001 }).result, [...unitsAt(1001, true), ...unitsAt(1000, false)], 'Dashboard 1001 W limit');
assertDecisions((value, unit) => runDashboard({ card: [0, 'W'], power: [value, unit], entityPower: 'sensor.power',
  variables: { high_threshold: 1200, release_threshold: 1001 }, active: true }).result,
  [...unitsAt(1001, true), ...unitsAt(1000, false)], 'Dashboard 1001 W release hold');
assertDecisions((value, unit) => studio({ card: [5, 'W'], power: [value, unit], entityPower: 'sensor.power',
  highThreshold: 1001 }), [...unitsAt(1001, true), ...unitsAt(1000, false)], 'Studio 1001 W limit');

console.log('ok energy_active_units');
