// @deckt: custom_components/casora/panel/casora-panel-types.js#casoraStudioRoomOf custom_components/casora/panel/casora-panel-popups.js#_cpOpen,_cpClose,_cpExtract,withRoom custom_components/casora/scripts/local/01-basis.js#_casoraRoomOf custom_components/casora/scripts/casora-core.js#_casoraRoomLabelOf,casora-popup
// #279: the Studio's popup preview said „ZUHAUSE“ above a washing machine in the room „Waschküche“, the dashboard
// „WASCHKÜCHE“. The popup's label is the dashboard's room of the tile's entity (window._casoraRoomOf, read from the
// open dashboard's config), else its HA area; the Studio has no dashboard open, and its preview popup had no tile
// behind it at all (no _ringSrc, so no label). While the preview is open the lookup reads the rooms being edited and
// answers like the dashboard's for the same rooms; the preview reads the label from its source card and hands it over.
//   node dev/unit/studio_popup_room_label.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
globalThis.window = globalThis;

// A made-up house: Home (its tiles are no room), two rooms, one device in both rooms, room tiles (casora_room).
const tile = (entity, template = 'casora_switch') => ({ type: 'custom:button-card', template, entity });
const rooms = [
  { name: 'Home', path: 'home', tiles: [tile('sensor.demo_washer'), tile('light.demo_home_only')] },
  { name: 'Waschküche', path: 'waschkueche', tiles: [tile('sensor.demo_washer', 'casora_waschmaschine'), tile('switch.demo_both'),
    { type: 'vertical-stack', cards: [tile('sensor.demo_dryer')] }, tile('light.demo_room_tile', 'casora_room')] },
  { name: 'Bad', path: 'bad', tiles: [tile('switch.demo_both'), tile('fan.demo_bad')] },
];
const ids = ['sensor.demo_washer', 'light.demo_home_only', 'switch.demo_both', 'sensor.demo_dryer', 'light.demo_room_tile', 'fan.demo_bad', 'switch.demo_none'];

// The dashboard's lookup over the same rooms as views (first view Home, a room tile on top of each room).
const basis = read('custom_components/casora/scripts/local/01-basis.js');
const r0 = basis.indexOf('window._casoraRoomOf = function');
assert.ok(r0 > -1);
const cfg = { views: rooms.map((r) => ({ title: r.name, path: r.path,
  cards: [{ type: 'custom:button-card', template: 'casora_room', name: r.name }].concat(r.tiles) })) };
let dashCfg = cfg;
window._casoraLovelaceCfg = () => dashCfg;
new Function(basis.slice(r0, basis.indexOf('/* Lights of a tile spread over the whole house', r0)))();
const onDash = ids.map((id) => window._casoraRoomOf(id));
assert.deepEqual(onDash, ['Waschküche', null, null, 'Waschküche', null, 'Bad', null], 'dashboard reference');

// The Studio: no dashboard, the dashboard's lookup knows no room.
dashCfg = null;
window._casoraRoomOfCfg = null;
const real = window._casoraRoomOf;
assert.equal(real('sensor.demo_washer'), null, 'without a dashboard the washer has no room (the bug)');

const types = read('custom_components/casora/panel/casora-panel-types.js');
const t0 = types.indexOf('const studioRoomOf = (rooms) =>'), t1 = types.indexOf('// A thermostat\'s room temperature', t0);
assert.ok(t0 > -1 && t1 > t0, 'casoraStudioRoomOf in casora-panel-types.js');
new Function('const names = (t) => (Array.isArray(t) ? t : t ? [t] : []);\n' + types.slice(t0, t1))();
let open = true;
window.casoraStudioRoomOf.on(() => (open ? rooms : null));
assert.deepEqual(ids.map((id) => window._casoraRoomOf(id)), onDash, 'preview lookup = dashboard lookup');
// Edited in place (a tile added to the room) counts at once.
rooms[2].tiles.push(tile('switch.demo_none'));
assert.equal(window._casoraRoomOf('switch.demo_none'), 'Bad', 'a tile added while editing');
// A preview that went away without off(): the dashboard's lookup answers.
open = false;
assert.equal(window._casoraRoomOf('sensor.demo_washer'), null);
window.casoraStudioRoomOf.off();
assert.equal(window._casoraRoomOf, real, 'restored');
// Not ours any more (the dashboard module loaded meanwhile): off() leaves it.
window.casoraStudioRoomOf.on(() => rooms);
const later = () => 'x';
window._casoraRoomOf = later;
window.casoraStudioRoomOf.off();
assert.equal(window._casoraRoomOf, later, 'a lookup set meanwhile stays');
window._casoraRoomOf = real;

// The preview swaps the lookup before it builds the popup and gives it back when it closes.
const pop = read('custom_components/casora/panel/casora-panel-popups.js');
const o0 = pop.indexOf('P._cpOpen = async function'), c0 = pop.indexOf('P._cpClose = function');
assert.ok(o0 > -1 && c0 > o0);
const openSrc = pop.slice(o0, c0);
assert.ok(openSrc.indexOf('casoraStudioRoomOf.on(') > -1 && openSrc.indexOf('casoraStudioRoomOf.on(') < openSrc.indexOf('pop.open(cfg)'),
  'the preview swaps the lookup before the popup opens');
assert.ok(pop.slice(c0, c0 + 1200).includes('casoraStudioRoomOf.off()'), 'and gives it back when it closes');
// The preview's popup has no tile behind it: the label is read from the source card before it goes and handed over.
assert.ok(/withRoom\(popupOf\(el\), el\)/.test(pop) && /withRoom\(pop, c\)/.test(pop), 'tiles and badges hand their label over');
const core = read('custom_components/casora/scripts/casora-core.js');
assert.ok(core.includes('window._casoraRoomLabelOf = roomLabelOf;'), 'casora-core exposes roomLabelOf');
assert.ok(/this\._ringSrc \? roomLabelOf\(this\._ringSrc\) : \(this\._srcRoom \|\| ''\)/.test(core), 'the frame falls back to the handed label');
assert.ok(core.includes("typeof data.casora_room_label === 'string'"), 'open() takes casora_room_label');
console.log('studio_popup_room_label: ok');
