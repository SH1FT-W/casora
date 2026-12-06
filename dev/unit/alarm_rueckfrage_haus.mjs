// Arm warning vs. the security badge: the badge counts the house's door and window contacts (the "house list"),
// the Arm warning read only each room's security devices, so "Doors 3 open" on the dashboard came with no question.
// Expected: the question reads the room list plus the house list, each contact once; away-only contacts (#141)
// follow the arm mode (Away and Vacation count them, Home, Night and Custom bypass do not), never the presence;
// tilted and merged contacts are judged like the badge; a contact the arming user may not see is neither named nor
// counted, also from the house list and before any card has rendered; locks and gates stay.
//   node dev/unit/alarm_rueckfrage_haus.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#casoraArmIds,casoraArmWarnings,casoraConfirmArm,guard custom_components/casora/scripts/local/00-finder.js#casoraArmContacts
import assert from 'node:assert/strict';
import { testhaus } from './lib/testhaus.mjs';
import { armEnv } from './lib/arm_warning_env.mjs';

const env = armEnv();
const { w, hass, set } = env;

const DOORS = ['binary_sensor.patio_left', 'binary_sensor.patio_right', 'binary_sensor.front_door'];
const NAMES = { 'binary_sensor.patio_left': 'Patio left', 'binary_sensor.patio_right': 'Patio right', 'binary_sensor.front_door': 'Front door' };
const reset = () => {
  env.states = {};
  env.hass.entities = {};
  w.casoraEntityUsersFrom({ show_security: true });
  DOORS.forEach((id) => set(id, 'off', { device_class: 'door', friendly_name: NAMES[id] }));
  set('binary_sensor.guest_window', 'off', { device_class: 'window', friendly_name: 'Guest window' });
  set('binary_sensor.air_window', 'off', { device_class: 'window', friendly_name: 'Air window' });
  set('person.alex', 'home');
  set('alarm_control_panel.house', 'disarmed');
  globalThis.CASORA_SETTINGS = {};
};
const device = (dev, ...ids) => ids.forEach((id) => { env.hass.entities[id] = { device_id: dev }; });
const open = (...ids) => ids.forEach((id) => { env.states[id].state = 'on'; });
const room = (v) => ({ type: 'custom:button-card', template: 'casora_room', variables: { show_security: true, ...v } });
const cfgOf = (v) => ({ views: [{ cards: [room(v)] }] });
const listed = cfgOf({ security_entity_1: 'binary_sensor.guest_window' });
// The house list has its own order: compare as sets.
const eq = (got, want, msg) => assert.deepEqual([...got].sort(), [...want].sort(), msg);
const warn = (cfg, svc, user = hass.user) => w.casoraArmWarnings(hass, w.casoraArmIds(cfg, user, hass, svc));

// 1) Doors no room lists, but the badge counts: the question names them.
reset(); open(...DOORS);
eq(warn(listed, 'alarm_arm_away'), ['Patio left offen', 'Patio right offen', 'Front door offen'], 'unlisted doors are named');
reset();
eq(warn(listed, 'alarm_arm_away'), [], 'nothing open: no question');

// 2) One listed window and three unlisted doors: all four are counted, never only the window.
reset(); open(...DOORS, 'binary_sensor.guest_window');
eq(warn(listed, 'alarm_arm_away'), ['3 Türen offen', '1 Fenster offen']);
eq(warn(listed, 'alarm_arm_night'), ['3 Türen offen', '1 Fenster offen'], 'Night too: not presence');

// 3) Each contact once, also when a room lists it and the house list has it, and when a group lists it too.
reset(); open('binary_sensor.guest_window', 'binary_sensor.front_door');
eq(warn(listed, 'alarm_arm_away'), ['Guest window offen', 'Front door offen']);
eq(warn(cfgOf({ security_entity_1: 'binary_sensor.guest_window', security_entity_2: 'binary_sensor.front_door' }), 'alarm_arm_away'),
  ['Guest window offen', 'Front door offen'], 'listed and in the house list: once');
set('binary_sensor.all_windows', 'on', { friendly_name: 'Windows', entity_id: ['binary_sensor.guest_window', 'binary_sensor.air_window'] });
eq(warn(cfgOf({ security_entity_1: 'binary_sensor.all_windows' }), 'alarm_arm_away'), ['Guest window offen', 'Front door offen'], 'a group in a room, the member in the house list: once');

// 4) Away-only (#141): by arm mode, not by presence (a person is home here).
reset(); open('binary_sensor.air_window');
globalThis.CASORA_SETTINGS = { contacts: { away_only: ['binary_sensor.air_window'] } };
eq(warn(listed, 'alarm_arm_away'), ['Air window offen'], 'Away counts it with a person home');
eq(warn(listed, 'alarm_control_panel.alarm_arm_away'), ['Air window offen'], 'a full service name works too');
eq(warn(listed, 'alarm_arm_vacation'), ['Air window offen'], 'Vacation is like Away');
eq(warn(listed, 'alarm_arm_night'), [], 'Night leaves it out');
eq(warn(listed, 'alarm_arm_home'), [], 'Home leaves it out');
eq(warn(listed, 'alarm_arm_custom_bypass'), [], 'Custom bypass is like Home');
set('person.alex', 'not_home');
eq(warn(listed, 'alarm_arm_home'), [], 'Home leaves it out, nobody home too');
set('person.alex', 'home'); env.states['alarm_control_panel.house'].state = 'armed_away';
eq(warn(listed, 'alarm_arm_night'), [], 'Night leaves it out, also while armed away');
globalThis.CASORA_SETTINGS = { contacts: { away_only: ['binary_sensor.air_window'], hidden: ['binary_sensor.air_window'] } };
eq(warn(listed, 'alarm_arm_away'), [], 'hidden in the settings: never');

// 5) Hidden from user "kind" ("Who sees this?"): not named, not counted; named for the admin.
reset(); open(...DOORS);
const hiddenCfg = cfgOf({ security_entity_1: 'binary_sensor.guest_window', casora_entity_users: { 'binary_sensor.front_door': ['admin'] } });
eq(warn(hiddenCfg, 'alarm_arm_away', { id: 'kind' }), ['Patio left offen', 'Patio right offen'], 'kind: not named');
eq(warn(hiddenCfg, 'alarm_arm_away', { id: 'admin' }), ['Patio left offen', 'Patio right offen', 'Front door offen'], 'admin: named');
open('binary_sensor.guest_window', 'binary_sensor.air_window');
eq(warn(hiddenCfg, 'alarm_arm_away', { id: 'kind' }), ['2 Türen offen', '2 Fenster offen'], 'kind: not counted');
eq(warn(hiddenCfg, 'alarm_arm_away', { id: 'admin' }), ['3 Türen offen', '2 Fenster offen'], 'admin: counted');

// 5b) Tilted and merged contacts follow the badge: a house-only window that is tilted is named, a merged contact is
// judged by its combined sensor.
reset();
set('binary_sensor.loft_window', 'off', { device_class: 'window', friendly_name: 'Loft window' });
set('binary_sensor.loft_window_tilt', 'on', { device_class: 'window', friendly_name: 'Loft window tilt' });
device('loft', 'binary_sensor.loft_window', 'binary_sensor.loft_window_tilt');
eq(warn(listed, 'alarm_arm_away'), ['Loft window gekippt'], 'house-only window, tilted');
reset();
set('binary_sensor.den_window', 'off', { device_class: 'window', friendly_name: 'Den window contact' });
set('binary_sensor.den_window_combined', 'on', { device_class: 'window', friendly_name: 'Den window', tilt: false });
device('den', 'binary_sensor.den_window', 'binary_sensor.den_window_combined');
eq(warn(listed, 'alarm_arm_away'), ['Den window offen'], 'merged contact: the combined sensor says open');
env.states['binary_sensor.den_window_combined'].attributes.tilt = true;
eq(warn(listed, 'alarm_arm_away'), ['Den window gekippt'], 'merged contact: the combined sensor says tilted');
env.states['binary_sensor.den_window_combined'].state = 'off';
eq(warn(listed, 'alarm_arm_away'), [], 'merged contact: the combined sensor says closed');

// A merged contact from the settings (notify.contact_merged), its combined sensor no member of the house list.
reset();
set('binary_sensor.pantry_a', 'off', { device_class: 'window', friendly_name: 'Pantry window a' });
set('binary_sensor.pantry_b', 'off', { device_class: 'window', friendly_name: 'Pantry window b' });
set('binary_sensor.pantry_both', 'on', { friendly_name: 'Pantry window', tilt: false });
globalThis.CASORA_SETTINGS = { notify: { contact_merged: { 'binary_sensor.pantry_both': ['binary_sensor.pantry_a', 'binary_sensor.pantry_b'] } } };
eq(warn(listed, 'alarm_arm_away'), ['Pantry window offen'], 'merged in the settings: the combined sensor says open');

// 5c) No room has security devices: the house list alone asks. The "Who sees this?" map comes from the dashboard
// config, not from what a card rendered before; without any map the cards' own is used (fail closed).
reset(); open(...DOORS);
const bare = (map) => ({ views: [{ cards: [{ type: 'custom:button-card', template: 'casora_room',
  variables: { show_climate: true, ...(map ? { casora_entity_users: map } : {}) } }] }] });
eq(warn(bare(), 'alarm_arm_away'), ['Patio left offen', 'Patio right offen', 'Front door offen'], 'no security rooms: still asks');
eq(warn(bare({ 'binary_sensor.front_door': ['admin'] }), 'alarm_arm_away', { id: 'kind' }), ['Patio left offen', 'Patio right offen'], 'kind: from the config map');
eq(warn(bare({ 'binary_sensor.front_door': ['admin'] }), 'alarm_arm_away', { id: 'admin' }), ['Patio left offen', 'Patio right offen', 'Front door offen']);
w.casoraEntityUsersFrom({ casora_entity_users: { 'binary_sensor.front_door': ['admin'] } });
eq(warn(bare(), 'alarm_arm_away', { id: 'kind' }), ['Patio left offen', 'Patio right offen'], 'no map in the config: the cards\' map still hides it');
w.casoraEntityUsersFrom({ show_security: true });

// 6) Locks and gates stay as they were, also beside the house list.
reset(); open('binary_sensor.front_door');
set('lock.back', 'unlocked', { friendly_name: 'Back door lock' });
set('cover.garage', 'open', { device_class: 'garage', friendly_name: 'Garage' });
const lockCfg = cfgOf({ security_locks: ['lock.back'], security_entity_1: 'cover.garage' });
eq(warn(lockCfg, 'alarm_arm_away'), ['Front door offen', 'Garage offen', 'Back door lock entriegelt']);
set('lock.back', 'locked', env.states['lock.back'].attributes);
env.states['cover.garage'].state = 'closed';
eq(warn(lockCfg, 'alarm_arm_away'), ['Front door offen']);

// 7) The mode reaches the question from the service call (guard path): Away asks, Night does not.
reset(); open('binary_sensor.air_window');
globalThis.CASORA_SETTINGS = { contacts: { away_only: ['binary_sensor.air_window'] } };
w._casoraLovelaceCfg = () => listed;
const sent = [];
const conn = { sendMessagePromise(msg) { sent.push(msg.service); return Promise.resolve({ context: {} }); } };
w.__casoraArmGuard(conn);
const send = async (service, yes) => {
  env.host = null;
  const p = conn.sendMessagePromise({ type: 'call_service', domain: 'alarm_control_panel', service, service_data: { entity_id: 'alarm_control_panel.house' } });
  await Promise.resolve();
  const asked = !!env.host;
  if (env.host) env.host.parts[yes ? '.yes' : '.no'].onclick();
  await p;
  return asked;
};
assert.equal(await send('alarm_arm_away', true), true, 'Away asks about the away-only window');
assert.equal(await send('alarm_arm_night'), false, 'Night does not');
assert.equal(await send('alarm_arm_home'), false, 'Home does not');
assert.deepEqual(sent, ['alarm_arm_away', 'alarm_arm_night', 'alarm_arm_home']);

// 8) Invariant, Away and Vacation, over many generated houses (plain, tilt-sensor and merged contacts, groups, rooms or
// none, away-only, hidden in the settings, hidden from "kind" by the config map, persons home or away, empty card map):
//  a) every door and window the badge counts as open or tilted for the user (casoraHouseContactsOf + casoraContactsEntity,
//     persons gone so that away-only ones count) is named or counted: at least, and exactly when no room lists contacts;
//  b) nothing hidden from the user counts: closing the hidden contacts does not change the warning.
{
  let seed = 852;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 16) % n; };
  const countOf = (parts) => parts.reduce((n, p) => {
    const m = p.match(/^(\d+) (Tür|Türen|Fenster|Tor|Tore) (offen|gekippt)$/);
    return n + (m ? +m[1] : /(offen|gekippt)$/.test(p) ? 1 : 0);
  }, 0);
  const badgeCount = (user, map) => {
    // The badge memoizes per hass object (button-card hands it a new one per update): a fresh one per house.
    const hh = { ...hass, states: env.states };
    const v = { place: 'home', casora_entity_users: map };
    return ['door', 'window'].reduce((n, kind) => {
      const list = globalThis.casoraHouseContactsOf(hh, v, kind, user, 'home');
      return n + (list.length ? globalThis.casoraContactsEntity(hh, null, { contacts: list, contacts_kind: kind }).attributes.casora_open : 0);
    }, 0);
  };
  const seen = { open: 0, tilt: 0, combined: 0, hiddenOpen: 0, bare: 0, exact: 0 };
  for (let h = 0; h < 400; h++) {
    reset();
    const ids = [], related = {};
    for (let i = 0; i < 2 + rnd(9); i++) {
      const id = 'binary_sensor.contact_' + i, kind = rnd(2) ? 'door' : 'window', variant = rnd(4), on = rnd(2), tilted = rnd(2);
      set(id, on ? 'on' : 'off', { device_class: kind, friendly_name: 'Contact ' + i });
      related[id] = [];
      if (variant >= 2) {
        set(id + '_tilt', tilted ? 'on' : 'off', { device_class: kind, friendly_name: 'Contact ' + i + ' tilt' });
        device('dev_' + i, id, id + '_tilt');
        related[id].push(id + '_tilt');
      }
      if (variant === 3) {
        set(id + '_combined', on || tilted ? 'on' : 'off', { device_class: kind, friendly_name: 'Contact ' + i + ' combined', tilt: !!tilted });
        device('dev_' + i, id + '_combined');
        related[id].push(id + '_combined');
        seen.combined++;
      }
      if (variant >= 2) seen.tilt++;
      ids.push(id);
    }
    set('person.alex', rnd(2) ? 'home' : 'not_home');
    // A settings or "Who sees this?" entry for a merged contact names its combined sensor too (the one the tile shows).
    const pick = () => ids.filter(() => rnd(4) === 0).flatMap((id) => [id, ...related[id].filter((x) => x.endsWith('_combined'))]);
    const hidden = pick(), awayOnly = pick(), blocked = pick();
    globalThis.CASORA_SETTINGS = { contacts: { hidden, away_only: awayOnly } };
    const grouped = ids.filter((id) => !blocked.includes(id) && rnd(3) === 0);
    set('binary_sensor.group', 'on', { friendly_name: 'Group', entity_id: grouped });
    const entries = ids.filter(() => rnd(3) === 0).concat(grouped.length > 1 && rnd(2) ? ['binary_sensor.group'] : []).slice(0, 8);
    const map = Object.fromEntries(blocked.map((id) => [id, ['admin']]));
    const v = { security_locks: [], casora_entity_users: map };
    entries.forEach((id, i) => { v['security_entity_' + (i + 1)] = id; });
    // One in five houses has no room with security devices: the map then sits in a room without them.
    const noRooms = rnd(5) === 0;
    const cfg = noRooms ? { views: [{ cards: [{ type: 'custom:button-card', template: 'casora_room',
      variables: { show_climate: true, casora_entity_users: map } }] }] } : cfgOf(v);
    seen.bare += noRooms;
    const user = { id: rnd(2) ? 'admin' : 'kind' };
    const roomEntries = noRooms ? 0 : entries.length;
    const person = env.states['person.alex'].state;
    env.states['person.alex'].state = 'not_home';
    const expected = badgeCount(user, map);
    env.states['person.alex'].state = person;
    for (const svc of ['alarm_arm_away', 'alarm_arm_vacation']) {
      w.casoraEntityUsersFrom({ show_security: true });
      const parts = warn(cfg, svc, user), got = countOf(parts);
      const msg = `house ${h} ${svc}: the badge counts ${expected} open or tilted, the warning ${JSON.stringify(parts)}`;
      if (roomEntries) assert.ok(got >= expected, msg); else assert.equal(got, expected, msg);
      seen.exact += !roomEntries;
      if (user.id === 'kind' && blocked.length) {
        const keep = JSON.stringify(env.states);
        blocked.forEach((id) => [id, ...(related[id] || [])].forEach((x) => { env.states[x] = { ...env.states[x], state: 'off', attributes: { ...env.states[x].attributes, ...('tilt' in env.states[x].attributes ? { tilt: false } : {}) } }; }));
        assert.deepEqual(warn(cfg, svc, user), parts, `house ${h} ${svc}: a contact hidden from "kind" changed the warning`);
        env.states = JSON.parse(keep);
      }
    }
    seen.open += expected;
    seen.hiddenOpen += blocked.filter((id) => env.states[id].state === 'on').length;
  }
  assert.ok(seen.open > 400 && seen.tilt > 100 && seen.combined > 50 && seen.hiddenOpen > 50 && seen.bare > 40 && seen.exact > 100,
    'the generated houses really cover open, tilted, merged, hidden and room-less cases: ' + JSON.stringify(seen));
}

// 9) The same invariant over the made-up test house (dev/casora_mock, public part) with more contacts: open every door and window,
// and the warning must hold every one the badge's house list reports, whatever the rooms list.
{
  const th = testhaus({ publicOnly: true });
  env.states = th.states;
  Object.assign(hass, { entities: th.entities, devices: th.devices, areas: th.areas });
  globalThis.CASORA_SETTINGS = {};
  // The public part has one contact of its own; three more made-up ones, as in the cases above.
  DOORS.forEach((id) => set(id, 'off', { device_class: 'door', friendly_name: NAMES[id] }));
  const house = globalThis.casoraHouseContacts(hass);
  assert.ok(house.length >= 4 && house.includes('binary_sensor.testheizraum_window_open'), 'the test house has door and window contacts');
  house.forEach((id) => { env.states[id].state = 'on'; });
  for (const entries of [{}, { security_entity_1: house[0] }, { security_entity_1: house[1], security_entity_2: house[2] }]) {
    const parts = warn(cfgOf({ security_locks: [], ...entries }), 'alarm_arm_away');
    const got = parts.reduce((n, p) => n + (/^(\d+) /.test(p) ? +p.match(/^(\d+) /)[1] : 1), 0);
    assert.equal(got, house.length, 'every open contact of the house list is named or counted: ' + JSON.stringify(parts));
  }
}

// 10) Doors and windows carry the badge's row name (casoraContactRowName), not the "<device> <entity part>" friendly name;
// an own name from Settings > Doors and windows comes first. Locks keep their naming.
reset();
set('binary_sensor.kitchen_left', 'on', { device_class: 'window', friendly_name: 'Kitchen Left window' });
device('dev_kitchen', 'binary_sensor.kitchen_left');
env.hass.devices.dev_kitchen = { name: 'Kitchen' };
set('binary_sensor.hall_door', 'on', { device_class: 'door', friendly_name: 'Hall Contact door' });
globalThis.CASORA_SETTINGS = { contacts: { names: { 'binary_sensor.hall_door': 'Hall entrance' } } };
const rowLabel = (id) => w.casoraContactRowName(hass, id).label;
assert.notEqual(rowLabel('binary_sensor.kitchen_left'), 'Kitchen Left window', 'setup: the row name differs from the doubled name');
assert.equal(rowLabel('binary_sensor.hall_door'), 'Hall entrance');
eq(warn(listed, 'alarm_arm_away'), [rowLabel('binary_sensor.kitchen_left') + ' offen', 'Hall entrance offen'], 'named as in the badge rows');
// Invariant: each named door or window equals its badge row label.
{
  const got = warn(listed, 'alarm_arm_away');
  ['binary_sensor.kitchen_left', 'binary_sensor.hall_door'].forEach((id) => assert.ok(got.includes(rowLabel(id) + ' offen'), id));
}
// A lock keeps its friendly name.
set('lock.front', 'unlocked', { friendly_name: 'Front lock' });
eq(w.casoraArmWarnings(hass, ['lock.front']), ['Front lock entriegelt']);
// Without the badge's function the old naming stays.
{
  const f = w.casoraContactRowName; delete w.casoraContactRowName;
  eq(w.casoraArmWarnings(hass, ['binary_sensor.kitchen_left']), ['Kitchen Left window offen'], 'fallback');
  w.casoraContactRowName = f;
}

console.log('alarm_rueckfrage_haus: ok');
