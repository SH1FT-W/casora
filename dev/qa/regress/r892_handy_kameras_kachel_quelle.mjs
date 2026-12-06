// @zustand: arbeit
// @parallel: allein   (changes Home's cameras only in the browser, saves nothing)
// @deckt: custom_components/casora/panel/casora-panel.js#_phoneMap,syncCamerasMobile
// Issue #204: on the phone, a room showed a "Cameras" tile with the home's cameras in its popup, and the Studio
// offered no way to edit or remove it. Casora builds that tile itself from Home › Security › Cameras
// (syncCamerasMobile, variables.casora_derived) and puts it into the room's section when all cameras are there (#339). It has
// no twin among the room tiles, so the phone preview marked it "phone layout only" and a tap led nowhere.
// Expected: tapping the tile in the phone preview opens Home's Security badge, where the cameras are set.
import { open, usePage, studio, casoraDashboard, check, need, finish } from './lib.mjs';

const dash = await casoraDashboard();
await need('Casora dashboard with a phone layout', dash && dash.phone);

const { page } = await open({ width: 1440, height: 900 });
usePage(page);
await studio(page, dash.url);

// #339: cameras from more than one room put the derived tile into Home's section, all in one room into that room's
// section (and a tile from an earlier sync moves along). Browser only, nothing is saved.
const prep = await page.evaluate(async () => {
  const p = window.__panel();
  const H = p._hass;
  const areaOf = (id) => { const r = H.entities[id] || {};
    const a = r.area_id || ((H.devices[r.device_id] || {}).area_id); return a ? (H.areas[a] || {}).name || null : null; };
  const byArea = {};
  Object.keys(H.states).filter((id) => id.startsWith('camera.')).forEach((id) => {
    const a = areaOf(id); if (a) (byArea[a] = byArea[a] || []).push(id); });
  const rooms = p._state.compact.rooms;
  const homeIdx = Math.max(0, rooms.findIndex((r) => r.path === 'home'));
  const home = rooms[homeIdx];
  const links = ((p._pair || {}).link || {}).links || [];
  const isDerived = (t) => t && t.variables && t.variables.casora_derived === 'cameras';
  const withTile = (cams) => {
    home.variables = { ...(home.variables || {}), security_cameras: cams };
    delete home.variables.show_security;
    const secs = (p._phoneState().compact.rooms || []);
    return secs.flatMap((s, i) => (s.tiles || []).filter(isDerived).map(() => i));
  };
  const named = (a) => links.some((l) => !l.overview && l.section !== null
    && String((((p._phoneState().compact.rooms || [])[l.section]) || {}).name || '').toLowerCase() === a.toLowerCase());
  const areas = Object.keys(byArea).filter(named);
  const room = areas.find((a) => byArea[a].length >= 2) || areas[0];
  const other = Object.keys(byArea).find((a) => a !== room);
  if (!room || !other) return { err: 'need cameras in two rooms with phone sections', byArea };
  const homeSec = (links.find((l) => l.overview && l.section !== null) || {}).section;
  const mixed = withTile([byArea[room][0], byArea[other][0]]);
  const roomCams = byArea[room].slice(0, 2);
  const single = withTile(roomCams);
  const secs = p._phoneState().compact.rooms;
  const target = secs[single[0]];
  const tile = target && target.tiles.find(isDerived);
  p._miniSize = 'phone';
  p._phoneFilter = 'room:' + (target || {}).name;
  p._room = rooms.findIndex((r) => r.name === (target || {}).name);
  if (p._room < 0) p._room = homeIdx === 0 ? 1 : 0;
  p._rebuildPreview();
  await new Promise((r) => setTimeout(r, 1500));
  return { homeIdx, homeSec, mixed, single, room, section: (target || {}).name, name: (tile || {}).name,
    roomSecOk: !!target && target.name.toLowerCase() === room.toLowerCase() };
});
await need('Home cameras in two rooms with phone sections', prep && !prep.err, prep);
await check('#339: cameras from two rooms -> one Cameras tile in Home\'s section',
  prep.mixed.length === 1 && prep.mixed[0] === prep.homeSec, prep);
await check('#339: cameras all in one room -> the tile moves into that room\'s section',
  prep.single.length === 1 && prep.roomSecOk, prep);
console.log('         section: ' + prep.section + ', tile: ' + prep.name);

const hit = await page.evaluate((name) => {
  const p = window.__panel();
  const els = window.__pierce('.mp-tiles .mtile', p.shadowRoot)
    .filter((el) => ((el.querySelector('.mname') || {}).textContent || '').trim() === name);
  if (!els.length) return null;
  const el = els[0];
  const info = { mk: el.dataset.mk || null, title: el.title || '' };
  el.click();
  return info;
}, prep.name);
await need('Cameras tile painted in the phone preview', hit, hit);
await page.waitForTimeout(800);
const sel = await page.evaluate(() => { const p = window.__panel(); return { sel: p._sel || null, room: p._room }; });
await check('Cameras tile does not claim to be on the phone layout only', !/phone layout only|nur im Handy-Layout/i.test(hit.title), hit);
await check('Tap on the Cameras tile opens Home › Security',
  !!sel.sel && sel.sel.group === 'badges' && sel.sel.key === 'Security' && sel.room === prep.homeIdx, { hit, sel });
await finish();
