// Issue #224 (and #157): the room list (phone's Rooms sheet, and since #224 the room bar's Home on tablet and display)
// groups the rooms by HA floor when the house has floors: one heading per floor in HA's order, rooms without a floor
// last under "Weitere Räume"; no floors, no room on a floor or all on one floor: the plain list. Home in the room bar
// goes Home away from Home and opens the list on Home.
//   node dev/unit/room_list_floors.mjs
// @deckt: custom_components/casora/scripts/local/04-navigation.js#casoraRoomFloors,casoraRoomArea,casoraGroupRoomItems,_items,casoraRoomSheet
// @deckt: custom_components/casora/scripts/casora-core.js#_homeTap,_roomItems
import fs from 'node:fs';
import assert from 'node:assert/strict';

const nav = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/04-navigation.js', import.meta.url), 'utf8');
const a = nav.indexOf('// casora-room-floors:start'), b = nav.indexOf('// casora-room-floors:end');
assert.ok(a > 0 && b > a, 'room-floors block found');
const W = { casoraTr: (x) => (x === 'Weitere Räume' ? 'Other rooms' : x) };
new Function('window', nav.slice(a, b))(W);

const areas = {
  wohnzimmer: { area_id: 'wohnzimmer', name: 'Wohnzimmer', floor_id: 'eg' },
  kueche: { area_id: 'kueche', name: 'Küche', floor_id: 'eg' },
  a1b2: { area_id: 'a1b2', name: 'Schlafzimmer', floor_id: 'og' },
  bad: { area_id: 'bad', name: 'Badezimmer', floor_id: 'og' },
  keller: { area_id: 'keller', name: 'Keller', floor_id: 'ug' },
  garten: { area_id: 'garten', name: 'Garten', floor_id: null },
};
// HA's order (Settings > Areas, floor_registry/reorder): OG first here on purpose, not sorted by level.
const floors = {
  og: { floor_id: 'og', name: 'Obergeschoss', level: 1 },
  eg: { floor_id: 'eg', name: 'Erdgeschoss', level: 0 },
  ug: { floor_id: 'ug', name: 'Keller', level: -1 },
};
const hass = { areas, floors };

// Area of a room: area name or id equal to one of its names (umlauts folded), names before ids.
assert.equal(W.casoraRoomArea(hass, ['Küche']), 'kueche', 'area by name');
assert.equal(W.casoraRoomArea(hass, ['Kueche']), 'kueche', 'folded umlaut');
assert.equal(W.casoraRoomArea(hass, ['x', 'schlafzimmer']), 'a1b2', 'second name, area name with a random id');
assert.equal(W.casoraRoomArea(hass, ['Werkstatt']), null, 'unknown room: no area');

const room = (key, name) => ({ key: 'room_' + key, label: name, names: [name, key] });
const rooms = [room('wohnzimmer', 'Wohnzimmer'), room('schlafzimmer', 'Schlafzimmer'), room('kueche', 'Küche'),
  room('bad', 'Bad'), room('werkstatt', 'Werkstatt'), room('keller', 'Keller'), room('garten', 'Garten')];
const g = W.casoraRoomFloors(hass, rooms);
assert.deepEqual(g.map((x) => x.title), ['Obergeschoss', 'Erdgeschoss', 'Keller', 'Other rooms'], 'floors in HA order, rest last (translated)');
assert.deepEqual(g.map((x) => x.rooms.map((r) => r.label)),
  [['Schlafzimmer', 'Bad'], ['Wohnzimmer', 'Küche'], ['Keller'], ['Werkstatt', 'Garten']], 'rooms keep their order inside a floor');

// Flat items for the sheet: a header row in front of each group.
const items = W.casoraGroupRoomItems(hass, rooms);
assert.deepEqual(items.map((x) => x.header || x.label),
  ['Obergeschoss', 'Schlafzimmer', 'Bad', 'Erdgeschoss', 'Wohnzimmer', 'Küche', 'Keller', 'Keller', 'Other rooms', 'Werkstatt', 'Garten']);

// Ungrouped: no floors, no room on a floor, everything on one floor.
assert.equal(W.casoraRoomFloors({ areas }, rooms), null, 'no floors: plain list');
assert.equal(W.casoraRoomFloors({ areas, floors: {} }, rooms), null, 'empty floors: plain list');
assert.equal(W.casoraRoomFloors(hass, [room('werkstatt', 'Werkstatt'), room('garten', 'Garten')]), null, 'no room on a floor');
assert.equal(W.casoraRoomFloors(hass, [room('wohnzimmer', 'Wohnzimmer'), room('kueche', 'Küche')]), null, 'one floor only');
assert.equal(W.casoraGroupRoomItems({ areas }, rooms), rooms, 'ungrouped items come back as they were');
// A floor_id whose floor is gone counts as no floor.
assert.equal(W.casoraRoomFloors({ areas: { x: { name: 'Wohnzimmer', floor_id: 'weg' } }, floors }, [room('w', 'Wohnzimmer')]), null);

// The phone sheet reads its rooms through the grouping (same list as the room bar).
assert.match(nav, /casoraGroupRoomItems \? window\.casoraGroupRoomItems\(h, rs\) : rs/, 'phone _items(rooms) groups');
assert.match(nav, /window\.casoraRoomSheet = \{/, 'shared sheet for the room bar');
assert.match(nav, /window\.casoraGroupRoomItems\(hs, o\.items \|\| \[\]\)/, 'the room bar\'s list is grouped the same way');

// Room bar: _homeTap goes Home away from Home and toggles the sheet on Home.
const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const m = /\n    _homeTap\(route, btn, kbd\) \{([\s\S]*?)\n    \}\n/.exec(core);
assert.ok(m, '_homeTap found');
const homeTap = new Function('route', 'btn', 'kbd', m[1]);
const log = [];
let open = false;
globalThis.window = {
  casoraRoomSheet: {
    isOpen: () => open, close: () => { open = false; log.push('close'); },
    open: (o) => { open = true; log.push('open:' + o.items.length + ':' + o.kbd); },
  },
};
const btn = {};
const bar = (active) => ({ _els: [{ btn }, { btn: {} }], _activeIdx: active, _activate: () => log.push('home'),
  _closeMenu: () => log.push('menu-closed'), _roomItems: () => [{}, {}, {}], style: { removeProperty() {} } });
homeTap.call(bar(1), {}, btn, false);
assert.deepEqual(log.splice(0), ['home'], 'away from Home: goes Home');
homeTap.call(bar(0), {}, btn, false);
assert.deepEqual(log.splice(0), ['menu-closed', 'open:3:false'], 'on Home: opens the list');
homeTap.call(bar(0), {}, btn, false);
assert.deepEqual(log.splice(0), ['close'], 'on Home with the list open: closes it');
homeTap.call(bar(0), {}, btn, true);
assert.deepEqual(log.splice(0), ['menu-closed', 'open:3:true'], 'keyboard: list opens with focus inside');
delete globalThis.window.casoraRoomSheet;
homeTap.call(bar(0), {}, btn, false);
assert.deepEqual(log.splice(0), ['home'], 'without the sheet: as before');
assert.match(core, /window\.casoraTap\(btn, \(\) => btn,/, 'Home taps through casoraTap (finger, mouse, keys)');

console.log('room_list_floors: ok');
