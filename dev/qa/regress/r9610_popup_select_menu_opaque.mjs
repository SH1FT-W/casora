// @zustand: arbeit
// @deckt: custom_components/casora/scripts/casora-core.js#casora-popup,casoraPopupExtras
// Reported (issue #279, desktop browser): in a popup with own entities (Studio „Entitäten im Popup“, HA's entities
// card), the opened choice list of a select row (washing machine „Programm“) was see-through: the popup rows behind
// it shone through and it was hard to read, also where it opened upward over the popup head and the dial.
// Expected (desktop, light and dark): the opened list paints an opaque surface and lies on top of the popup.
// States only in the browser (fakeStates).
import { open, dashboard, casoraDashboards, fakeStates, check, need, finish } from './lib.mjs';

const SEL = 'input_select.qa_r9610_programm';
const all = await casoraDashboards();
const d = all.find((x) => !x.mobile && (x.config.views || []).length) || all[0];
await need('a Casora dashboard', d);

for (const dark of [true, false]) {
  const mode = dark ? 'dark' : 'light';
  const { page } = await open({ width: 1280, height: 900, dark, theme: 'Casora' });
  await dashboard(page, d.url + '/' + (d.config.views[0].path || '0'), 3);
  await fakeStates(page, { [SEL]: { state: 'Baumwolle', attributes: { friendly_name: 'Programm',
    options: ['Baumwolle', 'Synthetik', 'Wolle', 'Schnell', 'Schleudern', 'Eco 40-60'] } } }, { sticky: true });
  // A tile that opens a Casora popup, with the select as its own entity (as the Studio stores it).
  const pos = await page.evaluate((sel) => {
    const h = document.querySelector('home-assistant').hass;
    const b = window.__pierce('button-card').find((x) => {
      const c = x._config || {}, r = x.getBoundingClientRect();
      return /^(light|switch)\./.test(c.entity || '') && h.states[c.entity] && r.width > 60 && r.top > 0 && r.bottom < innerHeight
        && /casora/.test(JSON.stringify(c.template || ''));
    });
    if (!b) return null;
    b._config.variables = Object.assign({}, b._config.variables, { popup_extra_entities: [sel] });
    b.scrollIntoView({ block: 'center' });
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: b._config.entity };
  }, SEL);
  await need(mode + ': light or switch tile', pos, pos);
  await page.waitForTimeout(500);
  await page.mouse.click(pos.x, pos.y);
  await page.waitForTimeout(3000);
  const field = await page.evaluate(() => {
    const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const ex = p && p.shadowRoot.querySelector('.extra');
    const s = ex && window.__pierce('ha-select', ex)[0];
    if (!s) return null;
    s.scrollIntoView({ block: 'center' });
    const r = s.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, tag: s.localName };
  });
  await need(mode + ': select row in the popup', field, field);
  await page.waitForTimeout(600);
  await page.mouse.click(field.x, field.y);
  await page.waitForTimeout(1200);
  // The opened list is HA's ha-dropdown in the select row; its menu part paints the list's surface.
  const menu = await page.evaluate(() => {
    const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const ex = p.shadowRoot.querySelector('.extra');
    const dd = window.__pierce('ha-dropdown', ex)[0];
    const m = dd && dd.shadowRoot && dd.shadowRoot.querySelector('[part~="menu"]');
    if (!m) return { found: false };
    const r = m.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return { found: false, rect: [r.width, r.height] };
    const alpha = (c) => { const x = /rgba?\(([^)]+)\)/.exec(c || ''); if (!x) return 0; const q = x[1].split(/[ ,/]+/).filter(Boolean); return q.length > 3 ? parseFloat(q[3]) : 1; };
    const fill = getComputedStyle(m).backgroundColor;
    // What lies on top at a few points of the list (also over the popup's other content, right and top).
    const deep = (x, y) => { let h = document.elementFromPoint(x, y); while (h && h.shadowRoot) { const h2 = h.shadowRoot.elementFromPoint(x, y); if (!h2 || h2 === h) break; h = h2; } return h; };
    const inside = (e) => { for (; e; e = e.assignedSlot || (e.parentNode && e.parentNode.nodeType === 11 ? e.parentNode.host : e.parentNode)) if (e === m || e === dd) return true; return false; };
    const pts = [[0.1, 0.5], [0.5, 0.2], [0.9, 0.5], [0.9, 0.85]].map(([fx, fy]) => inside(deep(r.x + r.width * fx, r.y + r.height * fy)));
    const plate = getComputedStyle(window.__pierce('ha-card', ex)[0]).backgroundColor;
    return { found: true, fill, alpha: alpha(fill), onTop: pts.every(Boolean), pts, plate,
      rowFill: getComputedStyle(p).getPropertyValue('--casora-popup-row-fill').trim() };
  });
  await need(mode + ': opened choice list', menu && menu.found, menu);
  await check(mode + ': choice list paints an opaque surface', menu.alpha >= 0.99, menu.fill);
  await check(mode + ': choice list lies on top of the popup', menu.onTop, menu.pts);
  // The card itself keeps the popup's row plate.
  await check(mode + ': card keeps the row plate', menu.plate.replace(/\s/g, '') === menu.rowFill.replace(/\s/g, '')
    || alpha2(menu.plate) < 0.5, menu.plate + ' vs ' + menu.rowFill);
  await page.keyboard.press('Escape');
}
await finish();

function alpha2(c) { const x = /rgba?\(([^)]+)\)/.exec(c || ''); if (!x) return 0; const q = x[1].split(/[ ,/]+/).filter(Boolean); return q.length > 3 ? parseFloat(q[3]) : 1; }
