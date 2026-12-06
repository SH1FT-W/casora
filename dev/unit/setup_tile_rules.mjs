// Auto-setup, the Studio's pickers and the cards decide the Pulse and football tiles by one shared rule each
// (window.casoraPulseInstalled, window.casoraTeamTracker, real finder script). Table: house shape x {auto-setup plan,
// Studio picker, card}: no disagreement. Guard: casoraAssist.suggest follows the shared rule, not a private check.
// Made-up ids.   node dev/unit/setup_tile_rules.mjs
// @deckt: custom_components/casora/panel/casora-panel-assist.js#suggest custom_components/casora/scripts/local/00-finder.js#casoraPulseInstalled,casoraTeamTracker
import fs from 'node:fs';
import assert from 'node:assert/strict';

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
new Function(fix(read('custom_components/casora/panel/casora-panel-assist.js')))();
await new Promise((r) => setImmediate(r));
console.info = info;


const B = window.casoraBasis, P = Panel.prototype, I = window.__casoraPanelInternals;
const read2 = (p) => new Function(read(p))();
read2('custom_components/casora/scripts/local/00-finder.js');
read2('custom_components/casora/scripts/local/11-fussball.js');
read2('custom_components/casora/scripts/local/14-pulse.js');
const type = (id) => I.TILE_TYPES.find((t) => t.id === id);

const st = (id, a) => ({ entity_id: id, state: 'on', attributes: Object.assign({ friendly_name: id }, a) });
const TT = { sport_path: 'soccer', team_abbr: 'AAA', opponent_abbr: 'BBB' };
const mk = (sensors, entities) => {
  const states = { 'light.k': st('light.k') };
  Object.keys(sensors).forEach((id) => { states[id] = st(id, sensors[id]); });
  return { states, entities: Object.assign({ 'light.k': { device_id: 'd', area_id: 'k' } }, entities),
    devices: { d: { id: 'd', area_id: 'k' } }, areas: { k: { area_id: 'k', name: 'Kitchen' } }, language: 'en' };
};
const pulse = (key, extra) => Object.assign({ platform: 'pulse', translation_key: key }, extra);
const plan = async (hass) => B.plan(hass, ['Kitchen'], await B.rules(Object.assign(hass, { callWS: async () => ({ settings: {} }) })));
const onHome = (p, t) => p.rooms[0].items.filter((x) => x.type === t);
const picker = (hass, id, eid) => { const t = type(id); return t.onlyIf ? !!t.onlyIf(hass)
  : P._tileCandidates.call(Object.assign(Object.create(P), { _hass: hass, _state: { compact: { rooms: [{ path: 'home', name: 'Home', tiles: [] }] } }, _room: 0 }), t, { path: 'home', name: 'Home' }).some((c) => c.id === eid && c.keyHit); };

// Pulse: auto-setup, the type's onlyIf and the card (P.installed) answer alike; [name, house, installed].
const PS = 'sensor.pulse_problems_x', PD = 'sensor.pulse_dev_status_x';
const pulseRows = [
  ['no Pulse', mk({}, {}), false],
  ['problems sensor only', mk({ [PS]: {} }, { [PS]: pulse('problems') }), true],
  ['monitored sensor only', mk({ [PS]: {} }, { [PS]: pulse('monitored') }), true],
  ['devices, no problems sensor', mk({ [PD]: {} }, { [PD]: pulse('status', { device_id: 'p1' }) }), true],
  ['status entity without a device', mk({ [PD]: {} }, { [PD]: pulse('status') }), false],
  ['other Pulse entity only', mk({ [PD]: {} }, { [PD]: pulse('other', { device_id: 'p1' }) }), false],
];
for (const [name, hass, want] of pulseRows) {
  const items = onHome(await plan(hass), 'casora_pulse');
  assert.equal(items.length > 0, want, name + ': auto-setup');
  assert.equal(picker(hass, 'casora_pulse'), want, name + ': Studio picker');
  assert.equal(window._casoraPulse.installed(hass), want, name + ': card');
  if (items.length) assert.equal(items[0].tile.entity || '', name === 'problems sensor only' ? PS : '', name + ': main entity');
}

// Football: auto-setup and the Studio's main-entity finder; the card sees the state only, so its row is the attributes.
const FB = 'sensor.team_x';
const footRows = [
  ['attributes, no platform', mk({ [FB]: TT }, { [FB]: { platform: 'template' } }), true, true],
  ['platform and attributes', mk({ [FB]: TT }, { [FB]: { platform: 'teamtracker' } }), true, true],
  ['platform, no attributes', mk({ [FB]: {} }, { [FB]: { platform: 'teamtracker' } }), true, false],
  ['plain sensor', mk({ [FB]: {} }, { [FB]: { platform: 'template' } }), false, false],
];
for (const [name, hass, want, cardSees] of footRows) {
  assert.equal(onHome(await plan(hass), 'casora_football').length > 0, want, name + ': auto-setup');
  assert.equal(picker(hass, 'casora_football', FB), want, name + ': Studio picker');
  assert.equal(window._casoraFootball.is(hass.states[FB]), cardSees, name + ': card');
}

// Guard: suggest follows the shared rule of each tile type it emits, so no private platform or name check can decide
// it. The air purifier is the one exception: a plain fan tile has no data to share, so it is found by name.
const GUARDED = { casora_pulse: 'casoraPulseInstalled', casora_football: 'casoraTeamTracker' };
const EXCEPTIONS = { '@air_purifier': 'plain fan tile: no data rule to share, found by device name' };
assert.deepEqual(Object.keys(EXCEPTIONS), ['@air_purifier']);
const houses = { casora_pulse: [mk({ [PS]: {} }, { [PS]: pulse('problems') }), mk({}, {})],
  casora_football: [mk({ [FB]: TT }, { [FB]: { platform: 'teamtracker' } }), mk({ [FB]: {} }, { [FB]: { platform: 'template' } })] };
const types = I.TILE_TYPES.filter((t) => !t.hidden);
const emits = (hass, id) => window.casoraAssist.suggest(hass, [{ name: 'Home', path: 'home', tiles: [] }], types).some((x) => x.type === id);
for (const [id, rule] of Object.entries(GUARDED)) {
  const real = window[rule];
  const [fits, misses] = houses[id];
  for (const [hass, answer] of [[fits, false], [misses, true]]) {
    window[rule] = () => answer;
    assert.equal(emits(hass, id), answer, id + ' follows ' + rule + ' (' + answer + ')');
  }
  window[rule] = real;
}
// Rule not loadable: the rows stay out and nothing throws.
{
  const real = [window.casoraPulseInstalled, window.casoraTeamTracker];
  delete window.casoraPulseInstalled; delete window.casoraTeamTracker;
  window.casoraImportScript = () => Promise.reject(new Error('offline'));
  const p = await plan(pulseRows[3][1]).catch((e) => assert.fail('threw: ' + e));
  assert.ok(!onHome(p, 'casora_pulse').length && !onHome(p, 'casora_football').length, 'rule not loadable: no tile');
  delete window.casoraImportScript;
  [window.casoraPulseInstalled, window.casoraTeamTracker] = real;
}
console.log('ok setup_tile_rules');
