// Auto-setup, the Studio's pickers and the cards decide the Pulse and football tiles by one shared rule each
// (window.casoraPulseInstalled, window.casoraTeamTracker, real finder script). Table: house shape x {auto-setup plan,
// Studio picker, card}: no disagreement. Guard: casoraAssist.suggest follows the shared rule, not a private check.
// Made-up ids.   node dev/unit/setup_tile_rules.mjs
// @deckt: custom_components/casora/panel/casora-panel-assist.js#suggest custom_components/casora/scripts/local/00-finder.js#casoraPulseInstalled,casoraTeamTracker
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadPanel } from './lib/panel_env.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const Panel = await loadPanel();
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

// Guard: a house with every tile type suggest can add. Each emitted type must be in ONE map: decided by the device's
// domain alone (BY_DOMAIN), by a shared finder (the global it asks), or the named exception. A new private platform
// or name check on any type is not in the map, so this fails. The shared rules are also stubbed: suggest follows them.
const DOMAIN = ['thermostat', 'vacuum', 'casora_lawn_mower', 'casora_alarm', 'lock', 'cover', 'media', 'casora_camera', 'humidifier', 'light'];
const SHARED = { casora_washer: 'casoraLaundryFind', casora_dryer: 'casoraLaundryFind', casora_dishwasher: 'casoraLaundryFind',
  casora_oven: 'casoraOvenFind', casora_fridge: 'casoraFridgeFind', casora_coffee: '__casoraCoffeeAnchors',
  casora_3d_printer: 'casoraDevice', casora_pulse: 'casoraPulseInstalled', casora_football: 'casoraTeamTracker' };
const EXCEPTION = { air_purifier: 'a plain fan tile has no data rule to share: found by its device name' };
const big = (() => {
  const devices = { d: { id: 'd', area_id: 'k' } }, entities = { 'light.k': { device_id: 'd', area_id: 'k' } }, states = { 'light.k': st('light.k') };
  const add = (id, name, platform, ents) => {
    devices[id] = { id, name, area_id: 'k' };
    ents.forEach(([dom, key, state]) => {
      const eid = dom + '.' + id + '_' + (key || 'main');
      entities[eid] = { entity_id: eid, device_id: id, area_id: 'k', platform, translation_key: key };
      states[eid] = Object.assign(st(eid), { state: state || 'on' });
    });
  };
  const hc = [['sensor', 'operation_state'], ['sensor', 'program_progress']];
  add('wash', 'Unit A', 'home_connect', hc.concat([['sensor', 'washer_temperature']]));
  add('dry', 'Unit B', 'home_connect', hc.concat([['sensor', 'drying_target']]));
  add('dish', 'Unit C', 'home_connect', hc.concat([['select', 'select_rinse_aid']]));
  add('oven', 'Unit D', 'home_connect', hc.concat([['sensor', 'oven_current_cavity_temperature']]));
  add('fridge', 'Unit E', 'liebherr', [['sensor', 'top_zone'], ['sensor', 'bottom_zone']]);
  add('print', 'Unit F', 'bambu_lab', [['sensor', 'print_status']]);
  add('coffee', 'Unit G', 'jura', [['sensor', 'machine_status']]);
  add('purifier', 'Air purifier', 'x', [['fan', null]]);
  [['climate', 'thermostat'], ['vacuum'], ['lawn_mower'], ['alarm_control_panel'], ['lock'], ['cover'], ['media_player'], ['camera'],
    ['humidifier']].forEach(([dom], i) => add('o' + i, 'Unit H' + i, 'x', [[dom, null]]));
  add('lamp', 'Unit L', 'x', [['light', null]]);
  entities[PS] = pulse('problems'); states[PS] = st(PS);
  entities[FB] = { platform: 'teamtracker' }; states[FB] = st(FB, TT);
  return { states, entities, devices, areas: { k: { area_id: 'k', name: 'Kitchen' } }, language: 'en' };
})();
const types = I.TILE_TYPES.filter((t) => !t.hidden);
const home = [{ name: 'Home', path: 'home', tiles: [] }];
const emitted = new Set(window.casoraAssist.suggest(big, home, types).map((x) => x.type));
for (const t of Object.keys(SHARED).concat(['casora_camera'])) assert.ok(emitted.has(t), t + ' is in the house: ' + [...emitted]);
for (const t of emitted) {
  assert.ok(DOMAIN.includes(t) || t in SHARED || t in EXCEPTION, t + ' is decided by a private check: use a shared rule');
}
for (const t of Object.keys(SHARED)) assert.ok(window[SHARED[t]], t + ': its shared rule is a global of the finder');
// The two rules this ticket made shared: suggest follows them, whatever the house looks like.
const flip = { casora_pulse: ['casoraPulseInstalled', mk({}, {})], casora_football: ['casoraTeamTracker', mk({ [FB]: {} }, { [FB]: { platform: 'template' } })] };
const emits = (hass, id) => window.casoraAssist.suggest(hass, home, types).some((x) => x.type === id);
for (const [id, [rule, bare]] of Object.entries(flip)) {
  const real = window[rule];
  window[rule] = () => false;
  assert.ok(!emits(big, id), id + ' follows ' + rule + ' (false)');
  window[rule] = () => true;
  assert.ok(emits(bare, id), id + ' follows ' + rule + ' (true)');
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
// rules() loads the finder even when the settings call fails.
{
  const real = [window.casoraPulseInstalled, window.casoraTeamTracker];
  delete window.casoraPulseInstalled; delete window.casoraTeamTracker;
  let asked = 0;
  window.casoraImportScript = async (path) => { asked += path === 'local/00-finder.js'; [window.casoraPulseInstalled, window.casoraTeamTracker] = real; };
  await window.casoraBasis.rules({ callWS: async () => { throw new Error('offline'); } });
  assert.equal(asked, 1, 'finder asked for once');
  assert.ok(window.casoraPulseInstalled, 'finder loaded although the settings call failed');
  delete window.casoraImportScript;
}
console.log('ok setup_tile_rules');
