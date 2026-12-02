// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/panel/casora-panel.js#_chipPicker,chipDropIndex,chipMove custom_components/casora/panel/casora-panel-popups.js#_popupCardsRows
// Issue #279: the entity chips in the Studio can be dragged into a new order. A tile gets three popup entities
// (Tile › Popup › „Entities in popup“). Expected: dragging the first chip behind the last (real mouse, the chips may
// wrap) gives the order 2, 3, 1 in the draft only; after saving, the stored tile and the dashboard's popup content
// (casoraPopupExtras of the real tile) have that order, and so has the Studio's popup preview. Then the keyboard:
// Alt+ArrowLeft on the last chip moves it one place to the left (2, 1, 3), saved likewise. The × does not start a
// drag. Writes the dashboard (test HA only) and restores it.
import { open, usePage, studio, studioRetry, casoraDashboard, dashboard, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const dash = await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard with a room', dash);
const conf = async () => { const c = await ws(); const r = await c.cmd({ type: 'lovelace/config', url_path: dash.url }); c.close(); return r; };
const d0 = await conf();
let restored = false;
const restore = async () => { if (restored) return; restored = true; const c = await ws(); await c.cmd({ type: 'lovelace/config/save', url_path: dash.url, config: d0 }); c.close(); };
atFinish(restore);

const { page } = await open({ dark: true, width: 1440, height: 1000 });
usePage(page);
await studioRetry(page, dash.url, () => studio(page, dash.url));

// A room tile with an entity, three switch-like entities of the house as its popup entities (a draft, then saved).
const setup = () => page.evaluate(async () => {
  const p = window.__panel();
  const h = p._hass;
  const pick = Object.keys(h.states).filter((id) => /^(script|switch|input_boolean)\./.test(id)).sort().slice(0, 3);
  const rooms = p._state.compact.rooms;
  let at = null;
  rooms.forEach((r, ri) => (r.tiles || []).forEach((t) => {
    if (!at && ri > 0 && t && typeof t.entity === 'string' && /^(light|switch)\./.test(t.entity) && !pick.includes(t.entity)) at = { ri, t };
  }));
  if (!at || pick.length < 3) return { err: 'no tile or entities', pick };
  at.t.variables = Object.assign({}, at.t.variables, { popup_extra_entities: pick, qa_r9600: 1 });
  if (p._room !== at.ri) { p._room = at.ri; p._renderTabs(); }
  p._bOpen = true;
  p._renderForm();
  p._select({ group: 'tiles', key: p._tileKey(at.t) });
  await new Promise((r) => setTimeout(r, 1200));
  const tab = [...p.shadowRoot.querySelectorAll('.tiletabs [data-tab="popup"]')].find((x) => x.getClientRects().length);
  if (tab) { tab.click(); await new Promise((r) => setTimeout(r, 800)); }
  return { pick, entity: at.t.entity, tab: !!tab };
});
const s = await studioRetry(page, dash.url, setup);
await need('a room tile and three entities of the house, Popup tab open', s && !s.err && s.tab, s);
const [A, B, C] = s.pick;

// The chips of „Entities in popup“: the picker that holds exactly our three.
const chips = () => page.evaluate((pick) => {
  const p = window.__panel();
  const w = [...p.shadowRoot.querySelectorAll('.inspector .chipwrap')].find((x) => {
    const ids = [...x.querySelectorAll('.chip')].map((c) => c.title.split('\n')[0]);
    return ids.length === 3 && pick.every((id) => ids.includes(id)) && x.getClientRects().length;
  });
  if (!w) return null;
  w.scrollIntoView({ block: 'center' });
  return [...w.querySelectorAll('.chip')].map((c) => {
    const r = c.getBoundingClientRect(), x = c.querySelector('button').getBoundingClientRect();
    return { id: c.title.split('\n')[0], sortable: c.classList.contains('sortable'), tab: c.tabIndex,
      x: r.x + 12, y: r.y + r.height / 2, right: r.right, bx: x.x + x.width / 2, by: x.y + x.height / 2 };
  });
}, s.pick);
const draft = () => page.evaluate((entity) => {
  const p = window.__panel();
  for (const r of p._state.compact.rooms) for (const t of r.tiles || []) if (t && t.entity === entity && t.variables && t.variables.qa_r9600) return t.variables.popup_extra_entities;
  return null;
}, s.entity);
const stored = async () => {
  const cfg = await conf();
  let hit = null;
  const walk = (o) => { if (!o || typeof o !== 'object' || hit) return; if (o.variables && o.variables.qa_r9600) { hit = o.variables.popup_extra_entities; return; } Object.values(o).forEach(walk); };
  walk(cfg);
  return hit;
};
const save = () => studioRetry(page, dash.url, () => page.evaluate(() => window.__panel()._save()));

let c0 = await chips();
await need('three chips in „Entities in popup“', c0 && c0.length === 3, c0);
await check('the chips are sortable and reachable by Tab', c0.every((c) => c.sortable && c.tab === 0), c0);

// The × does not start a drag: press on it, move, let go off the button: nothing changes.
await page.mouse.move(c0[0].bx, c0[0].by);
await page.mouse.down();
await page.mouse.move(c0[2].right + 20, c0[2].y, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(400);
await check('pressing the × and moving does not reorder', JSON.stringify(await draft()) === JSON.stringify([A, B, C]), await draft());

// Drag the first chip behind the last with the real mouse.
c0 = await chips();
await page.mouse.move(c0[0].x, c0[0].y);
await page.mouse.down();
await page.mouse.move(c0[0].x + 3, c0[0].y, { steps: 2 });
await page.mouse.move(c0[2].right + 15, c0[2].y, { steps: 14 });
await page.waitForTimeout(250);
// Picture mid-drag: CASORA_R9600_BILD=<file.png>.
if (process.env.CASORA_R9600_BILD) await page.screenshot({ path: process.env.CASORA_R9600_BILD });
await page.mouse.up();
await page.waitForTimeout(700);
await check('after the drag the draft is 2, 3, 1', JSON.stringify(await draft()) === JSON.stringify([B, C, A]), { got: await draft(), want: [B, C, A] });
const c1 = await chips();
await check('the chips show the new order', c1 && c1.map((c) => c.id).join() === [B, C, A].join(), c1 && c1.map((c) => c.id));
await check('not saved before „Save“ (draft only)', JSON.stringify(await stored()) !== JSON.stringify([B, C, A]), await stored());
await need('saved', await save());
await check('saved tile: 2, 3, 1', JSON.stringify(await stored()) === JSON.stringify([B, C, A]), await stored());

// The Studio's popup preview lists the entity rows in that order.
const previewRows = () => page.evaluate(async () => {
  const p = window.__panel();
  p._cpDismissed = null;
  if (p._cpSync) p._cpSync();
  for (let k = 0; k < 20; k++) {
    const pop = p._cpLayer && p._cpLayer.querySelector('casora-popup');
    if (pop) {
      const rows = window.__pierce('*', pop.shadowRoot || pop).filter((e) => /-entity-row$/.test(e.localName))
        .map((e) => (e.config || e._config || {}).entity).filter(Boolean);
      // A toggle row wraps a generic row with the same entity: count each once.
      if (rows.length) return [...new Set(rows)];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
});
const pv = await previewRows();
await check('popup preview: rows 2, 3, 1', JSON.stringify(pv) === JSON.stringify([B, C, A]), pv);

// Keyboard: Alt+ArrowLeft on the last chip.
await page.evaluate(() => { const p = window.__panel(); if (p._cpLayer && p._cpClose) p._cpClose(true); });
await page.waitForTimeout(500);
const focused = await page.evaluate((id) => {
  const c = [...window.__panel().shadowRoot.querySelectorAll('.inspector .chip.sortable')].find((x) => x.title.split('\n')[0] === id && x.getClientRects().length);
  if (!c) return false;
  c.focus();
  return true;
}, A);
await need('last chip focusable', focused);
await page.keyboard.press('Alt+ArrowLeft');
await page.waitForTimeout(500);
await check('Alt+ArrowLeft: the draft is 2, 1, 3', JSON.stringify(await draft()) === JSON.stringify([B, A, C]), await draft());
const still = await page.evaluate(() => { const a = window.__panel().shadowRoot.activeElement; return a && a.classList.contains('chip') ? a.title.split('\n')[0] : null; });
await check('the moved chip keeps the focus', still === A, still);
await need('saved again', await save());
await check('saved tile: 2, 1, 3', JSON.stringify(await stored()) === JSON.stringify([B, A, C]), await stored());

// The dashboard's popup content comes from the real tile (casoraPopupExtras), in the stored order.
const dp = await open({ dark: true, width: 1440, height: 1000 });
usePage(dp.page);
const view = (d0.views || []).find((v) => JSON.stringify(v).includes('"' + s.entity + '"'));
await dashboard(dp.page, dash.url + '/' + ((view && view.path) || ''), 2);
const extra = await dp.page.evaluate((entity) => {
  const b = window.__pierce('button-card').find((x) => x._config && x._config.entity === entity && x._config.variables && x._config.variables.qa_r9600);
  const e = b && window.casoraPopupExtras && window.casoraPopupExtras(b);
  return e && e.cards && e.cards[0] ? e.cards[0].entities : null;
}, s.entity);
await check('dashboard popup: entities 2, 1, 3', JSON.stringify(extra) === JSON.stringify([B, A, C]), extra);

await restore();
await finish();
