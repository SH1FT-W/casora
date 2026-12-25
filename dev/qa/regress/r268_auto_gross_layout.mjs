// @zustand: arbeit
// @deckt: custom_components/casora/scripts/smart-row.js
// 1.5 (Fund 14.10.2026): Handy-Kacheln mit Größe „Automatisch“ wurden groß, zeigten aber das kleine Layout
// (Symbol neben Name/Status) statt des großen (Symbol oben links, Name + Status unten). Ursache: eine
// veraltete casora_entity im Dashboard ohne size_large. Geprüft: eine 3D-Drucker-Kachel auf „Automatisch“
// (eigener erfundener Zustand), Drucker druckt einmal vor dem Laden und einmal danach – groß heißt jedes Mal
// Raster "i" "n" "s" und Symbol über dem Namen. Dashboard und Zustand werden danach zurückgesetzt.
import { open, casoraDashboards, dashboard, check, need, finish, usePage, atFinish, BASE } from './lib.mjs';
import { ws, tokens } from '../ws.mjs';

const ph = (await casoraDashboards()).find((d) => d.mobile);
await need('ein Casora-Handy-Dashboard', ph);
const PRINTER = 'sensor.qa_drucker';
const cfgOf = async () => { const c = await ws(); try { return await c.cmd({ type: 'lovelace/config', url_path: ph.url }); } finally { c.close(); } };
const saveCfg = async (cfg) => { const c = await ws(); try { await c.cmd({ type: 'lovelace/config/save', url_path: ph.url, config: cfg }); } finally { c.close(); } };
const removePrinter = async () => { await fetch(BASE + '/api/states/' + PRINTER, { method: 'DELETE', headers: { Authorization: 'Bearer ' + (await tokens()).access_token } }); };

// Erste Kachelreihe der Startseite: nur eine 3D-Drucker-Kachel auf „Automatisch“ (Original am Ende zurück,
// aus Node: das geht auch, wenn die Seite nicht mehr lädt).
const saved = await cfgOf();
const cfg = JSON.parse(JSON.stringify(saved));
const home = (cfg.views[0].cards || []).find((x) => x.type === 'custom:casora-smart-row');
const row = home && (home.cards || []).find((x) => x.type === 'custom:casora-smart-row');
await need('Kachelreihe auf der Handy-Startseite', row);
row.cards = [{ type: 'custom:button-card', template: 'casora_3d_printer', entity: PRINTER, variables: { size: 'auto' } }];
atFinish(() => saveCfg(saved));
atFinish(removePrinter);
await saveCfg(cfg);

try {
  const { page } = await open({ width: 390, height: 844, theme: 'Casora', dark: false, mobile: true });
  usePage(page);
  await dashboard(page, ph.url, 3);
  const setState = (state) => page.evaluate(([id, state]) => document.querySelector('home-assistant').hass
    .callApi('POST', 'states/' + id, { state, attributes: { friendly_name: 'QA Drucker' } }), [PRINTER, state]);
  const ent = cfg.button_card_templates && cfg.button_card_templates.casora_entity;
  await check('casora_entity im Dashboard kennt size_large (keine veraltete Vorlage)', !!(ent && ent.variables && ent.variables.size_large));

  const big = () => page.evaluate(() => window.__pierce('[data-size="large"][data-size-auto="1"]').map((w) => {
    const bc = window.__pierce('button-card', w)[0];
    if (!w.getBoundingClientRect().height) return null;
    if (!bc || ![].concat(bc._config.template || []).includes('casora_3d_printer')) return null;
    const sr = bc.shadowRoot, g = sr.querySelector('#container');
    const ic = sr.querySelector('#img-cell, .img-cell, #icon'), nm = sr.querySelector('#name');
    const r = (e) => (e ? e.getBoundingClientRect() : null);
    return { areas: getComputedStyle(g).gridTemplateAreas, iconBottom: r(ic) && Math.round(r(ic).bottom), nameTop: r(nm) && Math.round(r(nm).top) };
  }).filter(Boolean)[0] || null);
  const ok = (b) => !!b && b.areas.replace(/\s+/g, ' ') === '"i" "n" "s"' && (b.iconBottom == null || b.nameTop == null || b.iconBottom <= b.nameTop);

  // Vor dem Laden: Szenario läuft schon, dann Seite neu laden.
  await setState('running');
  await page.waitForTimeout(1500);
  await page.reload(); await dashboard(page, ph.url, 3); await page.waitForTimeout(4000);
  let b = await big();
  await check('Szenario vor dem Laden: Drucker groß mit großem Layout', ok(b), b);

  // Nach dem Laden: klein laden, dann druckt er.
  await setState('idle'); await page.waitForTimeout(1500);
  await page.reload(); await dashboard(page, ph.url, 3); await page.waitForTimeout(3000);
  await check('ohne Szenario: Drucker nicht groß', !(await big()));
  await setState('running');
  await page.waitForTimeout(5000);
  b = await big();
  await check('Szenario nach dem Laden: Drucker wird groß mit großem Layout', ok(b), b);
} catch (e) {
  await check('Lauf ohne Abbruch', false, String(e && e.message || e).split('\n')[0]);
}
await finish();
