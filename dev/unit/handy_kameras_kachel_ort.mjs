// @deckt: custom_components/casora/panel/casora-panel.js#syncCamerasMobile
// Issue #339: on the phone, the derived "Cameras" tile (syncCamerasMobile) went into the room of the FIRST camera
// in Home's Security list, even when the other cameras stand elsewhere (cameras in office and hall -> tile in office).
// Expected: all cameras in one room -> that room's section; several rooms or a camera without a room -> Home.
// A tile placed by an earlier sync moves when the rule says otherwise, without leaving a copy behind.
// node dev/unit/handy_kameras_kachel_ort.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel.js', import.meta.url), 'utf8');
function grab(re) {
  const m = re.exec(src);
  assert.ok(m, 'not found: ' + re);
  return src.slice(m.index, src.indexOf('\n}', m.index) + 2);
}
const one = (re) => { const m = re.exec(src); assert.ok(m, 'not found: ' + re); return m[0]; };
const { syncCamerasMobile } = new Function([
  one(/^const isFavoritesName = .*$/m),
  one(/^const isFav = (?:.|\n)*?;$/m),
  one(/^const sameRoomName = (?:.|\n)*?;$/m),
  grab(/^function casoraAreaOf\(/m),
  grab(/^function syncCamerasMobile\(/m),
  'return { syncCamerasMobile };',
].join('\n'))();

const hass = {
  language: 'de',
  areas: { office: { name: 'Office' }, hall: { name: 'Hall' } },
  devices: { d1: { area_id: 'hall' } },
  entities: {
    'camera.a': { area_id: 'office' },
    'camera.b': { device_id: 'd1' },
    'camera.c': { area_id: 'office' },
    'camera.d': {},
  },
};
const pairWith = (cams) => ({
  desktop: { compact: { rooms: [
    { path: 'home', name: 'Home', variables: { security_cameras: cams } },
    { path: 'office', name: 'Office' }, { path: 'hall', name: 'Hall' }] } },
  mobile: { compact: { rooms: [
    { name: 'Favorites', variables: { favorites: true }, tiles: [] },
    { name: 'Office', tiles: [] }, { name: 'Hall', tiles: [] }] } },
  link: { links: [{ room: 0, section: 0, overview: true }, { room: 1, section: 1, overview: false },
    { room: 2, section: 2, overview: false }] },
});
const isDerived = (t) => t && t.variables && t.variables.casora_derived === 'cameras';
const where = (pair) => pair.mobile.compact.rooms
  .flatMap((s) => (s.tiles || []).filter(isDerived).map(() => s.name));

let fails = 0;
const t = (name, fn) => {
  try { fn(); console.log('  ok   ' + name); } catch (e) { fails++; console.log('  FAIL ' + name + '\n       ' + e.message); }
};

t('cameras in two rooms -> Home', () => {
  const p = pairWith(['camera.a', 'camera.b']);
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Favorites']);
});
t('a camera without a room -> Home', () => {
  const p = pairWith(['camera.a', 'camera.d']);
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Favorites']);
});
t('all cameras in one room -> that room', () => {
  const p = pairWith(['camera.a', 'camera.c']);
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Office']);
});
t('tile from an earlier sync moves to Home once a camera of another room joins', () => {
  const p = pairWith(['camera.a']);
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Office']);
  p.desktop.compact.rooms[0].variables.security_cameras = ['camera.a', 'camera.b'];
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Favorites']);
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Favorites'], 'a second sync keeps one tile');
});
t('tile in Home moves into the room once all cameras are there', () => {
  const p = pairWith(['camera.a', 'camera.b']);
  syncCamerasMobile(p, hass);
  p.desktop.compact.rooms[0].variables.security_cameras = ['camera.b'];
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Hall']);
});
t('Home is the linked overview section, not simply the first one', () => {
  const p = pairWith(['camera.a', 'camera.b']);
  p.mobile.compact.rooms.unshift({ name: 'Garden', tiles: [] });
  p.link.links = [{ room: 0, section: 1, overview: true }, { room: 1, section: 2, overview: false },
    { room: 2, section: 3, overview: false }];
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Favorites']);
});
t('a tile added by hand still stops the derived one', () => {
  const p = pairWith(['camera.a', 'camera.b']);
  syncCamerasMobile(p, hass);
  p.mobile.compact.rooms[2].tiles.push({ type: 'custom:button-card', template: 'casora_cameras', entity: 'camera.a' });
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), []);
});
const own = (id, extra = {}) => ({ type: 'custom:button-card', template: 'casora_camera', entity: id,
  variables: { cameras: [id] }, ...extra });
const cond = (card) => ({ type: 'conditional',
  conditions: [{ condition: 'state', entity: 'person.a', state_not: 'home' }], card });
t('own tiles for every camera in that section stop the derived one, conditional ones too', () => {
  const p = pairWith(['camera.a', 'camera.b']);
  syncCamerasMobile(p, hass);
  p.mobile.compact.rooms[0].tiles.push(cond(own('camera.a')), own('camera.b', { template: ['casora_camera', 'x'] }));
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), []);
  assert.equal(p.mobile.compact.rooms[0].tiles.length, 2, 'the own tiles stay');
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), [], 'and it does not come back with the next sync');
});
t('a camera without an own tile there keeps the derived one', () => {
  const p = pairWith(['camera.a', 'camera.b']);
  p.mobile.compact.rooms[0].tiles.push(cond(own('camera.a')));
  p.mobile.compact.rooms[2].tiles.push(own('camera.b'));
  syncCamerasMobile(p, hass);
  assert.deepEqual(where(p), ['Favorites']);
});

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('handy_kameras_kachel_ort: all ok');
