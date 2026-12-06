// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/casora-core.js#inkOn,inkContrast,notifyTone,_casoraNotifyTone,_casoraInkOn,softIcon dashboards/casora/button_card_templates.json#casora_entity
// Reported by the owner (06.12.2026): in the notification list the symbol of a lock entry („… entriegelt“) was dark
// instead of white – as on every orange or yellow circle since the contrast rule of 26.11.2026 (open window, tilted
// door, weather warning), while red, teal and green rows were white. Decision 06.12.2026: a symbol on a coloured circle
// is always white – bell, tiles, badges and popups. The bell fills orange/yellow/green clearly darker so that white
// keeps 3 : 1; tiles and popups keep their circle colour.
// Expected (Casora, light and dark, desktop 1440): the bell has the row of the lock just unlocked; every row symbol on
// a coloured circle is white with at least 3 : 1; the lock popup opened from that row draws its symbols on coloured
// fills white (orange among them; a labelled button is text on a fill and keeps its contrast ink); lit tiles of the home view draw their symbol white and unmoved.
// The lock is unlocked by a real service call (lock rows come from the logbook) and put back at the end.
// Pictures: BELL9727_BILDER=<folder>.
import fs from 'node:fs';
import { open, casoraDashboards, dashboard, check, need, finish, usePage, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const BILDER = process.env.BELL9727_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });
const pic = async (pg, name) => { if (BILDER) await pg.screenshot({ path: BILDER + '/' + name + '.png' }); };

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === 'qa-arbeit') || all.find((d) => !d.mobile);
await need('a Casora dashboard', desk, all.map((d) => d.url));

// ── A lock that was just unlocked (real state change → logbook → bell row) ──
const c = await ws();
const lockSvc = (service, entity_id) => c.cmd({ type: 'call_service', domain: 'lock', service, service_data: { entity_id } });
const stateOf = async (id) => ((await c.cmd({ type: 'get_states' })).find((s) => s.entity_id === id) || {}).state;
const until = async (id, want) => { for (const t0 = Date.now(); Date.now() - t0 < 15000;) { if ((await stateOf(id)) === want) return true; await new Promise((r) => setTimeout(r, 400)); } return false; };
const locks = (await c.cmd({ type: 'get_states' })).filter((s) => /^lock\./.test(s.entity_id) && /^(locked|unlocked)$/.test(s.state));
await need('a lock in the test house', locks.length, locks.map((s) => s.entity_id));
const lock = locks.find((s) => s.state === 'locked') || locks[0];
const before = lock.state;
atFinish(async () => { try { await lockSvc(before === 'locked' ? 'lock' : 'unlock', lock.entity_id); } catch (e) { /* best effort */ } c.close(); });
if (before === 'unlocked') { await lockSvc('lock', lock.entity_id); await until(lock.entity_id, 'locked'); }
await lockSvc('unlock', lock.entity_id);
await need('the lock is unlocked', await until(lock.entity_id, 'unlocked'), lock.entity_id);

// In the page: colours as numbers (a 1-px canvas resolves color-mix(), which reports color(srgb …)), and the symbols
// in their circles under a root (a mask div or an ha-icon inside a filled parent).
const helpers = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  window.__px = (col) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = 'rgba(0,0,0,0)'; cx.fillStyle = col; cx.fillRect(0, 0, 1, 1); return Array.from(cx.getImageData(0, 0, 1, 1).data); };
  window.__symbolOf = (root) => {
    const g = root.querySelector('ha-icon') || [...root.querySelectorAll('div, span')].find((d) => /mask/.test(d.getAttribute('style') || ''));
    if (!g || !g.parentElement) return null;
    const cs = getComputedStyle(g);
    return { ink: window.__px(g.tagName === 'HA-ICON' ? cs.color : cs.backgroundColor), bg: window.__px(getComputedStyle(g.parentElement).backgroundColor) };
  };
};
const lum = (rgb) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
const whiteOn = (bg) => 1.05 / (lum(bg) + 0.05);
// A coloured circle: opaque and with a hue (not the sand of an off row).
const coloured = (bg) => bg[3] >= 128 && Math.max(bg[0], bg[1], bg[2]) - Math.min(bg[0], bg[1], bg[2]) >= 60;
const isWhite = (ink) => ink[0] >= 250 && ink[1] >= 250 && ink[2] >= 250 && ink[3] >= 250;
// Orange or yellow: red leads, blue is clearly lowest.
const warm = (bg) => bg[0] > bg[1] && bg[1] > bg[2] + 40 && bg[1] > 90;

const bellRows = (page) => page.evaluate(() => {
  const out = []; const walk = (n) => n.querySelectorAll('*').forEach((e) => {
    if (e._casoraRow && e.classList.contains('hui-row') && e.getBoundingClientRect().height > 0) {
      const s = window.__symbolOf(e);
      out.push({ label: e._casoraRow.label, icon: e._casoraRow.icon, image: !!e._casoraRow.image, ink: s && s.ink, bg: s && s.bg });
    }
    if (e.shadowRoot) walk(e.shadowRoot);
  });
  walk(document);
  return out;
});
const openBell = async (page) => {
  await page.waitForFunction(() => !!window._casoraNotify && !!window._casoraLocalLoaded, null, { timeout: 60000 });
  // The row of the lock comes with the next collect.
  for (const t0 = Date.now(); Date.now() - t0 < 20000;) {
    await page.evaluate(() => window._casoraNotify.refresh());
    await page.waitForTimeout(700);
    if (await page.evaluate(() => window._casoraNotify.rows.some((r) => /entriegelt/.test(r.label) && /lock/.test(String(r.icon))))) break;
  }
  const at = await page.evaluate(() => { const q = window.__pierce('button-card').filter((x) => [].concat((x._config || {}).template || []).includes('casora_notifications_button'))
    .concat(window.__pierce('.casora-bell')).map((e) => e.getBoundingClientRect()).find((r) => r.width > 0 && r.top >= 0 && r.bottom <= innerHeight);
    return q && { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
  await need('the bell button', at, at);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(1500);
};

for (const dark of [false, true]) {
  const tag = dark ? 'dark' : 'light';
  const { page, browser } = await open({ width: 1440, height: 900, dark, theme: 'Casora' });
  usePage(page);
  await page.addInitScript(helpers);
  await dashboard(page, desk.url);
  await page.evaluate(helpers);

  // ── Tiles of the home view: the symbol on a lit circle is white and stays in its circle ──
  if (!dark) {
    const tiles = await page.evaluate(() => {
      const out = [];
      for (const b of window.__pierce('button-card')) {
        const tpl = [].concat((b._config && b._config.template) || []).join(',');
        if (/casora_badge|notifications|scene/.test(tpl) || !b.shadowRoot) continue;
        const cell = b.shadowRoot.querySelector('#img-cell');
        const r = cell && cell.getBoundingClientRect();
        if (!r || !r.width || r.top < 0 || r.bottom > innerHeight) continue;
        const ic = cell.querySelector('ha-icon'), img = cell.querySelector('img, #icon');
        const g = ic || img;
        if (!g) continue;
        const cs = getComputedStyle(g);
        out.push({ tpl, bg: window.__px(getComputedStyle(cell).backgroundColor), ink: ic ? window.__px(cs.color) : null, filter: cs.filter, translate: cs.translate });
      }
      return out;
    });
    const lit = tiles.filter((t) => coloured(t.bg));
    await need(tag + ': lit tiles with a coloured circle', lit.length >= 1, tiles.length);
    const badTile = lit.filter((t) => (t.ink && !isWhite(t.ink)) || /drop-shadow/.test(t.filter || '') || (t.translate && t.translate !== 'none'));
    await check(tag + ': tiles draw a white symbol on their coloured circle, never the dark shadow (' + lit.length + ' tiles, ' + lit.filter((t) => warm(t.bg)).length + ' on yellow/orange)',
      !badTile.length, badTile);
    await pic(page, 'home-' + tag);
  }

  // ── The bell ──
  await openBell(page);
  const rows = await bellRows(page);
  const lockRow = rows.find((r) => /entriegelt/.test(r.label) && /lock/.test(String(r.icon)));
  await need(tag + ': the bell has the row of the unlocked lock', lockRow && lockRow.ink, rows.map((r) => r.label));
  await check(tag + ': the unlocked lock’s symbol is white', isWhite(lockRow.ink), lockRow);
  await check(tag + ': its circle is still orange and white keeps 3 : 1 on it', warm(lockRow.bg) && whiteOn(lockRow.bg) >= 3, { bg: lockRow.bg, white: +whiteOn(lockRow.bg).toFixed(2) });
  const onColour = rows.filter((r) => r.ink && !r.image && coloured(r.bg));
  const notWhite = onColour.filter((r) => !isWhite(r.ink));
  await check(tag + ': every row symbol on a coloured circle is white (' + onColour.length + ' rows)', onColour.length >= 2 && !notWhite.length, notWhite);
  const weak = onColour.filter((r) => whiteOn(r.bg) < 3);
  await check(tag + ': white keeps 3 : 1 on every coloured circle', !weak.length, weak.map((r) => ({ label: r.label, bg: r.bg, white: +whiteOn(r.bg).toFixed(2) })));
  await pic(page, 'bell-' + tag);

  // ── The lock popup, opened from that row: symbols on coloured fills are white ──
  if (!dark) {
    const at = await page.evaluate(() => {
      let hit = null; const walk = (n) => n.querySelectorAll('*').forEach((e) => {
        if (!hit && e._casoraRow && e.classList.contains('hui-row') && /entriegelt/.test(e._casoraRow.label) && /lock/.test(String(e._casoraRow.icon))) hit = e;
        if (e.shadowRoot) walk(e.shadowRoot);
      });
      walk(document);
      if (!hit) return null;
      hit.scrollIntoView({ block: 'center' });
      const q = hit.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
    });
    await need(tag + ': the lock row to tap', at, at);
    await page.mouse.click(at.x, at.y);
    const popupOpen = (ms) => page.waitForFunction(() => !!(window.casoraPopup && window.casoraPopup.element && window.casoraPopup.element.hasAttribute('open')), null, { timeout: ms }).then(() => true, () => false);
    if (!(await popupOpen(4000))) {
      // The lock changed more than once (a rerun): the row is a stack that opened its timeline – tap an entry of it.
      const tl = await page.evaluate(() => {
        let hit = null; const walk = (n) => n.querySelectorAll('*').forEach((e) => {
          if (!hit && e.classList && e.classList.contains('casora-ntl-e') && e.classList.contains('tap') && e.getBoundingClientRect().height > 0) hit = e;
          if (e.shadowRoot) walk(e.shadowRoot);
        });
        walk(document);
        if (!hit) return null;
        const q = hit.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
      });
      if (tl) { await page.mouse.click(tl.x, tl.y); await popupOpen(10000); }
    }
    await page.waitForTimeout(2000);
    const syms = await page.evaluate(() => {
      const pe = window.casoraPopup && window.casoraPopup.element;
      if (!pe || !pe.hasAttribute('open')) return null;
      const out = []; const seen = new Set();
      const take = (g) => {
        const p = g.parentElement;
        // A button with a label (the dial's „Verriegeln“) is text on a fill: its ink stays by contrast, symbol included.
        if (!p || seen.has(g) || !g.getBoundingClientRect().width || (p.textContent || '').trim()) return;
        seen.add(g);
        const cs = getComputedStyle(g);
        out.push({ ink: window.__px(g.tagName === 'HA-ICON' ? cs.color : cs.backgroundColor), bg: window.__px(getComputedStyle(p).backgroundColor) });
      };
      const walk = (n) => n.querySelectorAll('*').forEach((e) => {
        if (e.tagName === 'HA-ICON' || /mask/.test(e.getAttribute('style') || '')) take(e);
        if (e.shadowRoot) walk(e.shadowRoot);
      });
      walk(pe); if (pe.shadowRoot) walk(pe.shadowRoot);
      return out;
    });
    await need(tag + ': the lock popup is open', syms, syms);
    const onFill = syms.filter((s) => coloured(s.bg));
    const darkSym = onFill.filter((s) => !isWhite(s.ink));
    await check(tag + ': popup symbols on coloured fills are white (' + onFill.length + ', ' + onFill.filter((s) => warm(s.bg)).length + ' on orange/yellow)',
      onFill.some((s) => warm(s.bg)) && !darkSym.length, { darkSym, fills: onFill.map((s) => s.bg.join(',')) });
    await pic(page, 'popup-' + tag);
  }
  await browser.close();
}
await finish();
