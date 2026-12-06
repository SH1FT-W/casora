// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/panel/casora-panel-settings.js#_csSaverPreview custom_components/casora/scripts/local/46-screensaver.js#canStart,start,pool dashboards/casora/button_card_templates.json#casora_settings_button
// Screensaver, Hemma comparison 13.11.2026:
//   - Studio: under „One after the other“ a list of the thirteen kinds (the Clock came in 26.12.7) without ticks (picked row filled), all picked
//     by default; a tap leaves one out (casora_screensaver_mix in the draft, every room); the last one back = all again.
//   - Studio: „Cover colour“ is a switch, off by default; no light switch (removed again, owner 13.11.2026).
//   - Dashboard: the ⋯ menu offers „Start screensaver“ on a tablet (here ?casora_saver=1), also without a start
//     time, and it starts it; it stays until a touch.
import { ws } from '../ws.mjs';
import { open, usePage, studio, studioDashboard, dashboard, check, need, finish, atFinish, BASE } from './lib.mjs';

const dash = await studioDashboard();
await need('Dashboard fürs Studio', dash);
const c = await ws();
const before = await c.cmd({ type: 'lovelace/config', url_path: dash });
atFinish(async () => { await c.cmd({ type: 'lovelace/config/save', url_path: dash, config: before }); c.close(); });

const o = await open({ width: 1440, height: 900, dark: false });
const page = o.page;
usePage(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await dashboard(page, dash);
await studio(page, dash);
const P = (src, a) => page.evaluate(([src, a]) => new Function('p', 'arg', 'return (async () => {' + src + '})()')(window.__panel(), a), [src, a]);
const wait = (ms) => page.waitForTimeout(ms);
await P(`for (const r of p._state.compact.rooms) { r.variables.casora_screensaver = '5'; delete r.variables.casora_screensaver_kind; delete r.variables.casora_screensaver_mix; }`);
await P(`p._csShow('n-saver')`);
await wait(2000);
const list = () => P(`const r = p.shadowRoot; return { rows: [...r.querySelectorAll('.cs-saver-list[data-key="casora_screensaver_mix"] .cs-saver-row')].filter((x) => x.closest('.cs-saver-list').dataset.key === 'casora_screensaver_mix').map((x) => [x.dataset.id, x.getAttribute('aria-pressed')]),
  ticks: r.querySelectorAll('.cs-saver-list .rcheck').length,
  vars: [...new Set(p._state.compact.rooms.map((x) => JSON.stringify(x.variables.casora_screensaver_mix ?? null)))] };`);
let l = await list();
await check('dreizehn Arten in der Liste (mit Uhr), alle gewählt, keine Haken', l.rows.length === 13 && l.rows.some((x) => x[0] === 'uhr') && l.rows.every((x) => x[1] === 'true') && l.ticks === 0, JSON.stringify(l).slice(0, 300));
// The camera, calendar and photo pickers each sit in the shared row (.adv > .advsum): closed, with one grey line.
const rows = await P(`return [...p.shadowRoot.querySelectorAll('.cs-saver .adv')].map((x) => [x.classList.contains('open'), (x.querySelector(':scope > .advsum .uxsum') || {}).textContent || '']);`);
await check('Kameras, Agenda und Fotos: je eine Zeile, zu, mit grauer Zeile; kein Extra-Knopf', rows.length >= 1 && rows.every((x) => !x[0] && x[1])
  && await P(`return !p.shadowRoot.querySelector('.cs-saver-camera-choose')`), JSON.stringify(rows));
await P(`p.shadowRoot.querySelector('.cs-saver-list .cs-saver-row[data-id="musik"]').click();`);
await wait(500);
l = await list();
await check('Tipp lässt eine weg (Entwurf, jeder Raum)', l.rows.find((x) => x[0] === 'musik')[1] === 'false' && l.vars.length === 1 && JSON.parse(l.vars[0]).length === l.rows.length - 1 && !JSON.parse(l.vars[0]).includes('musik'), JSON.stringify(l.vars));
await P(`p.shadowRoot.querySelector('.cs-saver-list .cs-saver-row[data-id="musik"]').click();`);
await wait(500);
l = await list();
await check('wieder dazu: alle (Variable weg)', l.rows.every((x) => x[1] === 'true') && l.vars.length === 1 && l.vars[0] === 'null', JSON.stringify(l.vars));
const sw = await P(`const r = p.shadowRoot; return ['casora_screensaver_light', 'casora_screensaver_tint'].map((k) => !!r.querySelector('[data-key="' + k + '"]'));`);
await check('Schalter Coverfarbe da, kein Licht-Schalter', !sw[0] && sw[1], JSON.stringify(sw));
// #230: the burn-in wander has a switch, on by default; off goes to the draft as false on every room.
const wander = await P(`const r = p.shadowRoot, row = r.querySelector('[data-key="casora_screensaver_wander"]'), sw = row && row.querySelector('.sw');
  const was = sw ? sw.getAttribute('aria-checked') : null;
  if (sw) sw.click();
  await new Promise((ok) => setTimeout(ok, 400));
  return { was, vars: [...new Set(p._state.compact.rooms.map((x) => JSON.stringify(x.variables.casora_screensaver_wander ?? null)))] };`);
await check('Schalter Einbrennschutz da, an; aus = false im Entwurf (jeder Raum)', wander.was === 'true' && wander.vars.length === 1 && wander.vars[0] === 'false', JSON.stringify(wander));
// #231: the Calendar screensaver has a choice Month / Two weeks; the preview follows the draft.
await P(`p.shadowRoot.querySelector('.cs-saver-chip[data-kind="kalender"]').click();`);
await wait(1500);
const range = await P(`const r = p.shadowRoot, row = r.querySelector('[data-key="casora_screensaver_calendar_range"]');
  const opts = row ? [...row.querySelectorAll('.segopt')] : [];
  const before = !!r.querySelector('.cs-saver-stage .cs-kg.cs-k2');
  if (opts[1]) opts[1].click();
  await new Promise((ok) => setTimeout(ok, 2000));
  return { opts: opts.length, before, after: !!p.shadowRoot.querySelector('.cs-saver-stage .cs-kg.cs-k2'), cells: p.shadowRoot.querySelectorAll('.cs-saver-stage .cs-kd').length,
    vars: [...new Set(p._state.compact.rooms.map((x) => JSON.stringify(x.variables.casora_screensaver_calendar_range ?? null)))] };`);
await check('Kalender: Wahl Monat / Zwei Wochen, Vorschau zeigt nach dem Tipp 14 Tage (Entwurf)', range.opts === 2 && !range.before && range.after && range.cells === 14 && range.vars.length === 1 && range.vars[0] === '"2w"', JSON.stringify(range));
const mid = await c.cmd({ type: 'lovelace/config', url_path: dash });
await check('nichts gespeichert', JSON.stringify(mid) === JSON.stringify(before));
await P('if (p._csDirty() || p._isDirty()) await p._csDiscardAll();').catch(() => {});

// The ⋯ menu: the entry also without a start time; it starts the screensaver, which stays until a touch.
const menu = async () => {
  await page.evaluate(() => { const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_settings_button') && x.getBoundingClientRect().width > 0);
    (b.shadowRoot.querySelector('ha-card') || b).click(); });
  await wait(800);
  return page.evaluate(() => [...document.querySelectorAll('.casora-settings-menu button')].map((b) => b.textContent.trim()));
};
const noTime = JSON.parse(JSON.stringify(before));
for (const v of noTime.views || []) { const h = (v.cards || [])[0]; if (h && h.variables) { delete h.variables.casora_screensaver; h.variables.casora_screensaver_kind = 'kalender'; } }
await c.cmd({ type: 'lovelace/config/save', url_path: dash, config: noTime });
await dashboard(page, dash + '?casora_saver=1');
const items = await menu();
const startLabel = await page.evaluate(() => window.casoraTr ? window.casoraTr('Bildschirmschoner starten') : 'Bildschirmschoner starten');
await check('ohne Startzeit: „Bildschirmschoner starten“ im ⋯-Menü', items.includes(startLabel), items.join(' | '));
await page.evaluate((label) => { const b = [...document.querySelectorAll('.casora-settings-menu button')].find((x) => x.textContent.trim() === label); b && b.click(); }, startLabel);
await wait(2000);
const on = await page.evaluate(() => ({ shown: window._casoraSaver.shown(), kind: (document.querySelector('.cs-sv-layer .cs-sv') || {}).dataset?.kind || '' }));
await check('Eintrag startet den Bildschirmschoner (Kalender)', on.shown && on.kind === 'kalender', JSON.stringify(on));
await wait(6500);
await check('bleibt ohne Startzeit stehen (nach dem 5-s-Takt)', await page.evaluate(() => window._casoraSaver.shown()));
await page.mouse.click(400, 300);
await wait(800);
await check('Berührung weckt', !(await page.evaluate(() => window._casoraSaver.shown())));
await check('keine Seitenfehler', errors.length === 0, errors.join(' | '));
await finish();
