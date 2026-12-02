// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/panel/casora-panel-popups.js#_cpOpen,_cpClose,_cpExtract,withRoom, custom_components/casora/panel/casora-panel-types.js#casoraStudioRoomOf, custom_components/casora/scripts/casora-core.js#roomLabelOf,_casoraRoomLabelOf,casora-popup
// Issue #279 (comment 01.12.2026): in the Studio, room „Waschküche“, tile „Waschmaschine“, the popup preview said
// „ZUHAUSE“ above the title; the same popup on the dashboard says „WASCHKÜCHE“. The popup's label is the dashboard's
// room of the tile's entity (window._casoraRoomOf reads the open dashboard's config), else its HA area. The preview's
// popup had no tile behind it (its source card is taken down once the popup is built, so no _ringSrc and no label at
// all), and the Studio has no dashboard open for the lookup. Expected: the preview names the
// room being edited, as the dashboard does – also a room's badge (the energy badge said „Zuhause“ too, the dashboard
// the room); a tile on Home keeps „Zuhause“; closing the preview hands window._casoraRoomOf back. Nothing is saved.
import { open, usePage, studio, studioRetry, studioDashboard, fakeStates, check, need, finish } from './lib.mjs';

const dash = process.env.CASORA_QA_DASH || await studioDashboard();
await need('Casora dashboard for the Studio', dash);
const { page } = await open({ dark: false, width: 1440, height: 1000 });
usePage(page);
await studioRetry(page, dash, () => studio(page, dash));

// A washing machine without an HA area (a state only in this page, no registry entry).
await fakeStates(page, {
  'sensor.qa_r946_washer': { state: 'running', attributes: { friendly_name: 'QA Waschmaschine' } },
}, { sticky: true });

await page.evaluate(() => { window.__qaRoomOfBefore = window._casoraRoomOf; });
const TILE = { type: 'custom:button-card', template: 'casora_waschmaschine', entity: 'sensor.qa_r946_washer', name: 'QA Waschmaschine' };
// The label and title of the preview popup for a selection (tile added to room i, or a badge group) in room i.
const preview = async (i, sel) => {
  await page.evaluate(([i, sel, TILE]) => {
    const p = window.__panel();
    if (p._cpLayer) p._cpClose();
    const rooms = p._state.compact.rooms;
    rooms.forEach((r) => { r.tiles = (r.tiles || []).filter((x) => x.entity !== TILE.entity); });
    p._room = i;
    p._bOpen = true;
    if (sel === 'tile') {
      const tile = JSON.parse(JSON.stringify(TILE));
      rooms[i].tiles = rooms[i].tiles.concat([tile]);
      p._rebuildPreview();
      p._select({ group: 'tiles', key: p._tileKey(tile) });
    } else p._select({ group: 'badges', key: sel, label: sel });
  }, [i, sel, TILE]);
  await page.waitForTimeout(2000);
  await page.evaluate(async () => { const p = window.__panel(); p._cpDismissed = null; const t = p._cpTarget && p._cpTarget(); if (t && !p._cpLayer) await p._cpOpen(t); });
  let got = null;
  for (let k = 0; k < 30; k++) {
    got = await page.evaluate(() => {
      const p = window.__panel();
      const pop = p._cpLayer && p._cpLayer.querySelector('casora-popup');
      return pop ? { brow: (pop._headerEyebrow || {}).textContent || '', title: (pop._headerTitle || {}).textContent || '' } : null;
    });
    if (got && got.title) break;
    await page.waitForTimeout(500);
  }
  return got;
};
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

const where = await page.evaluate(() => {
  const rooms = window.__panel()._state.compact.rooms || [];
  const i = rooms.findIndex((r, k) => k > 0 && r && r.path !== 'home' && String(r.name || '').trim());
  return i < 0 ? null : { i, name: rooms[i].name, home: rooms.findIndex((r) => r && r.path === 'home') };
});
await need('a room besides Home', where, where);
const room = where.name;

const tile = await studioRetry(page, dash, () => preview(where.i, 'tile'));
await need('the washing machine popup is open in the preview', tile && tile.title, tile);
await check('preview: the label names the room being edited („' + room + '“), not „Zuhause“', same(tile.brow, room), { room, ...tile });

const badge = await preview(where.i, 'Energy');
await need('the room\'s energy badge popup is open in the preview', badge && badge.title, badge);
await check('preview: the room\'s energy badge names the room too', same(badge.brow, room), { room, ...badge });

const home = await preview(where.home < 0 ? 0 : where.home, 'tile');
await need('the washing machine popup on Home', home && home.title, home);
await check('preview: on Home the label stays „Zuhause“', same(home.brow, 'Zuhause'), home);

const after = await page.evaluate((id) => {
  const p = window.__panel();
  p._cpClose(true);
  p._state.compact.rooms.forEach((r) => { r.tiles = (r.tiles || []).filter((x) => x.entity !== id); });
  p._rebuildPreview();
  return { restored: window._casoraRoomOf === window.__qaRoomOfBefore };
}, TILE.entity);
// The dashboard's own lookup after the preview: never the Studio's rooms.
await check('closing the preview hands window._casoraRoomOf back', after.restored, after);
await finish();
