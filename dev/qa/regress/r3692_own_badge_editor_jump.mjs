// @zustand: arbeit
// @deckt: custom_components/casora/panel/casora-panel.js#selKeyOf,_jumpToEntry,_customBadgesField
// #369: in the Studio a click on a badge of the preview opens its editor. For own badges ("Own badges",
// custom_badges) nothing opened – the user had to click through to the section and scroll to the badge.
// Expected: a click on the sixth own badge opens "Own badges" with that badge's block in view (and marked).
// The badges live only in the Studio's memory, nothing is saved.
import { open, usePage, studio, casoraDashboard, check, need, finish } from './lib.mjs';

const dash = await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard', dash);
const { page } = await open({ width: 1440, height: 900, dark: true });
usePage(page);
await studio(page, dash.url);
// A draft left by an earlier run asks to be restored first: discard it, it would cover the preview.
await page.evaluate(() => {
  const b = window.__pierce('button').find((x) => /^(Verwerfen|Discard)$/.test(x.textContent.trim()) && x.getBoundingClientRect().width);
  if (b) b.click();
});
await page.waitForTimeout(600);
const room = await page.evaluate(async () => {
  const p = window.__panel(), I = window.__casoraPanelInternals || {};
  const rooms = p._state.compact.rooms;
  const i = rooms.findIndex((r, k) => k > 0 && r.path && !(I.isHomeRoom && I.isHomeRoom(r, rooms)));
  if (i < 0) return null;
  p._room = i;
  rooms[i].variables = rooms[i].variables || {};
  rooms[i].variables.custom_badges = [1, 2, 3, 4, 5, 6].map((n) => ({ name: 'QA Badge ' + n, template: 'QA ' + n }));
  if (p._renderTabs) p._renderTabs();
  p._renderForm();
  if (p._syncPreview) p._syncPreview();
  return { i, path: rooms[i].path };
});
await need('a room besides Home', room);
await page.waitForFunction(() => !!window.__panel().shadowRoot.querySelector('.card.map .pbadge[data-mk="b:custom:5"]'), null, { timeout: 15000 }).catch(() => {});
const box = await page.evaluate(() => {
  const el = window.__panel().shadowRoot.querySelector('.card.map .pbadge[data-mk="b:custom:5"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
});
await need('the sixth own badge in the preview', box && box.w > 0, box);
await page.mouse.click(box.x, box.y);
await page.waitForTimeout(700);
const seen = await page.evaluate(() => {
  const p = window.__panel();
  const sel = p._sel || {};
  const pane = p.$('pane');
  const blocks = [...pane.querySelectorAll('.ownbadge')];
  const b = pane.querySelector('.ownbadge[data-index="5"]');
  const sc = p._scroller();
  const vr = sc.getBoundingClientRect(), br = b ? b.getBoundingClientRect() : null;
  return { key: sel.key || null, entry: sel.entry, blocks: blocks.length,
    title: b ? (b.querySelector('.ownbadge-title') || {}).textContent : null,
    inView: !!br && br.height > 0 && br.top >= vr.top - 1 && br.top < vr.bottom - 40,
    top: br && Math.round(br.top), view: [Math.round(vr.top), Math.round(vr.bottom)], marked: !!b && b.classList.contains('jumped') };
});
console.log('  info  ', JSON.stringify(seen));
await check('A click on an own badge opens "Own badges"', seen.key === 'Own badges', seen);
await check('… at that badge\'s entry (sixth)', seen.entry === 5 && seen.title === 'QA Badge 6', seen);
await check('… its block is in view of the editor', seen.inView, seen);
await check('… and marked for a moment', seen.marked, seen);
await page.screenshot({ path: (process.env.CASORA_I369_BILDER || '/tmp/casora-qa') + '/studio-own-badge-jump.png' }).catch(() => {});
await finish();
