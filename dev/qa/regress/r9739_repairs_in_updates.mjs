// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/updates.py custom_components/casora/scripts/casora-core.js#casoraRepairs,standing,bindOpens,configureFrom custom_components/casora/panel/casora-panel.js custom_components/casora/scripts/local/03-popups.js#_casoraUpdX custom_components/casora/scripts/local/08-weich-kompakt.js#_casoraSoftUpd custom_components/casora/scripts/local/57-system.js#S.sec dev/casora_mock/repairs.py
// Reported (#379): HA showed the repair "Update Home Assistant Core to address orjson vulnerabilities" (Home Assistant
// Alerts) under Settings; Casora said nothing. Expected: HA's open repairs are listed, the urgent ones (critical, error)
// first; a row leads to HA's repairs page; an ignored repair drops out. Maintainer 15.12.2026: a repair is no software
// update; it does not count on the Updates tile or badge. Maintainer 16.12.2026: the repairs stand in the System popup
// (section "Probleme", 57-system.js) and nowhere in the Updates popup, which says "Alles aktuell" in green. The bell
// has one entry per repair (title, severity, source; critical and error red) that leads to HA's repairs page and goes
// once the repair is ignored; the category "repairs" turns them off. Repairs are filed in the throwaway HA through the
// test mock (casora_mock.repair_create) and removed at the end; update states only in the browser.
// R9739_SHOT=<file>: a picture of the open bell with the repairs.
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish, usePage, atFinish, call } from './lib.mjs';
import { tokens } from '../ws.mjs';

const dash = await casoraDashboard();
await need('ein Casora-Dashboard', dash);
const { access_token: tok } = await tokens();
const ALERT = { domain: 'homeassistant_alerts', issue_id: 'qa_r9739_orjson.markdown_homeassistant' };
const CRIT = { domain: 'rpi_power', issue_id: 'under_voltage_detected' };
const TITLE = 'QA Update Home Assistant Core to address orjson vulnerabilities';
const drop = async () => {
  await call(tok, 'casora_mock', 'repair_delete', ALERT);
  await call(tok, 'casora_mock', 'repair_delete', CRIT);
};
atFinish(drop);
await drop();
await need('Test-Reparatur angelegt (Warnung, wie HA Alerts)', await call(tok, 'casora_mock', 'repair_create', {
  ...ALERT, severity: 'warning', translation_key: 'alert', issue_domain: 'homeassistant',
  translation_placeholders: { title: TITLE, description: 'orjson' } }) === 200);
await need('Test-Reparatur angelegt (kritisch)', await call(tok, 'casora_mock', 'repair_create', {
  ...CRIT, severity: 'critical', is_fixable: true }) === 200);

const { page } = await open({ width: 1440, height: 900, dark: false, theme: 'Casora' });
usePage(page);
await dashboard(page, dash.url);

// 1. Casora's backend lists the open repairs, most urgent first.
const sub = await page.evaluate(() => new Promise((res) => {
  const h = document.querySelector('home-assistant').hass;
  let unsub = null;
  const t = setTimeout(() => res({ timeout: true }), 5000);
  Promise.resolve(h.connection.subscribeMessage((ev) => { clearTimeout(t); res({ ev }); if (unsub) unsub(); },
    { type: 'casora/updates/repairs' })).then((u) => { unsub = u; }, (e) => { clearTimeout(t); res({ err: String(e && (e.message || e.code)) }); });
}));
const issues = (sub.ev && sub.ev.issues) || [];
const at = (id) => issues.findIndex((i) => i.issue_id === id);
await check('casora/updates/repairs listet beide Reparaturen', at(ALERT.issue_id) > -1 && at(CRIT.issue_id) > -1, sub);
await check('kritische vor der Warnung', at(CRIT.issue_id) > -1 && at(CRIT.issue_id) < at(ALERT.issue_id), issues.map((i) => i.issue_id));

// Nothing to install and no restart owed: only the repairs are open.
const others = await page.evaluate(() => { const S = document.querySelector('home-assistant').hass.states;
  return Object.keys(S).filter((id) => id.startsWith('update.') && (S[id].state === 'on' || /restart/i.test(String(S[id].attributes.release_summary || '')))); });
await fakeStates(page, Object.fromEntries(others.map((id) => [id, { state: 'off', attributes: { in_progress: false, release_summary: '' } }])), { sticky: true });
await page.waitForFunction((n) => window.casoraRepairs && window.casoraRepairs.count() === n, issues.length, { timeout: 15000 }).catch(() => {});
// The test house may have repairs of its own besides the two of this test.
const N = issues.length;
// One update to install, faked later (step 3b): its row must stand above the repairs.
const UPD = others[0] || await page.evaluate(() => Object.keys(document.querySelector('home-assistant').hass.states).filter((id) => id.startsWith('update.')).sort()[0]);
const UPD_TITLE = 'QA r9739 Testupdate';
const offerUpdate = (pg) => fakeStates(pg, { [UPD]: { state: 'on', attributes: { title: UPD_TITLE, installed_version: '1.0.0',
  latest_version: '9.9.9', in_progress: false, release_summary: '', supported_features: 1, skipped_version: null } } }, { sticky: true });

// 2. Tile and badge count updates only: with nothing to install they say nothing about the repairs.
const cardsOf = () => page.evaluate(async () => {
  const ha = document.querySelector('home-assistant');
  const mk = (tpl) => {
    const el = document.createElement('button-card');
    el.setConfig({ type: 'custom:button-card', template: [tpl], entity: Object.keys(ha.hass.states).find((id) => id.startsWith('update.')) });
    el.hass = ha.hass;
    el.style.cssText = 'position:fixed;left:0;top:0;width:300px;';
    document.body.appendChild(el);
    return el;
  };
  const tile = mk('casora_updates'), badge = mk('casora_badge_updates');
  await new Promise((r) => setTimeout(r, 1500));
  const txt = (el) => (el.shadowRoot && el.shadowRoot.querySelector('ha-card') ? el.shadowRoot.querySelector('ha-card').innerText : '').replace(/\s+/g, ' ');
  const shown = (el) => { const c = el.shadowRoot && el.shadowRoot.querySelector('ha-card'); return !!c && getComputedStyle(el).display !== 'none' && getComputedStyle(c).display !== 'none'; };
  const out = { tile: txt(tile), badge: txt(badge), badgeShown: shown(badge) };
  out.fix = !!(badge.shadowRoot && badge.shadowRoot.querySelector('[data-kind="fix"]'));
  tile.remove(); badge.remove();
  return out;
});
let cards = await cardsOf();
await check('Kachel: „Aktuell“, Reparaturen zählen nicht', /Aktuell/.test(cards.tile) && !/Reparatur|offen/.test(cards.tile), { N, ...cards });
await check('Badge ohne Updates ausgeblendet (Reparaturen zählen nicht)', !cards.badgeShown, { N, ...cards });

// 2b. The bell: one entry per repair, critical red, the warning not; a tap leads to HA's repairs page.
const bellRows = () => page.evaluate(() => (window._casoraNotify ? window._casoraNotify.rows : [])
  .filter((r) => /^casora:repair:/.test(r.id)).map((r) => ({ id: r.id, label: r.label, sub: r.sub, tone: r.tone, opens: r.opens })));
const bellUntil = async (want) => { let r = await bellRows(); for (const t0 = Date.now(); !want(r) && Date.now() - t0 < 10000;) {
  await page.evaluate(() => window._casoraNotify && window._casoraNotify.refresh && window._casoraNotify.refresh()); await page.waitForTimeout(400); r = await bellRows(); } return r; };
const isAlert = (r) => r.id === `casora:repair:${ALERT.domain}:${ALERT.issue_id}`, isCrit = (r) => r.id === `casora:repair:${CRIT.domain}:${CRIT.issue_id}`;
let br = await bellUntil((x) => x.some(isCrit) && x.some((y) => isAlert(y) && y.label === TITLE));
const bA = br.find(isAlert), bC = br.find(isCrit);
await check('Glocke: Eintrag je Reparatur', br.length === N && !!bA && !!bC, br);
await check('Glocke: Warnung mit Titel, „Warnung · Home Assistant Alerts“, nicht rot', !!bA && bA.label === TITLE && bA.sub === 'Warnung · Home Assistant Alerts' && bA.tone !== 'bad', bA);
await check('Glocke: kritische Reparatur rot, „Kritisch · …“', !!bC && bC.tone === 'bad' && /^Kritisch · /.test(bC.sub || ''), bC);
const bellAt = await page.evaluate(() => { const q = window.__pierce('.casora-bell').map((e) => e.getBoundingClientRect()).find((r) => r.width > 0 && r.top >= 0 && r.bottom <= innerHeight);
  return q && { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
await need('Glocke in der Kopfleiste', bellAt, bellAt);
await page.mouse.click(bellAt.x, bellAt.y);
await page.waitForTimeout(1500);
if (process.env.R9739_SHOT) await page.screenshot({ path: process.env.R9739_SHOT });
const rowAt = await page.evaluate((id) => {
  const all = []; const walk = (n) => n.querySelectorAll('*').forEach((e) => { all.push(e); if (e.shadowRoot) walk(e.shadowRoot); }); walk(document);
  const row = all.find((e) => e._casoraRow && e._casoraRow.id === id);
  if (!row) return null; row.scrollIntoView({ block: 'center' }); const q = row.getBoundingClientRect();
  return { x: q.left + q.width / 2, y: q.top + q.height / 2, open: row.dataset.casoraOpen || null, text: row.innerText.replace(/\s+/g, ' ') };
}, `casora:repair:${CRIT.domain}:${CRIT.issue_id}`);
await need('Reparatur-Zeile in der offenen Glocke', rowAt, rowAt);
await check('Glocke: Zeile zeigt Schwere und Quelle', /Kritisch/.test(rowAt.text), rowAt);
await page.mouse.click(rowAt.x, rowAt.y);
await page.waitForFunction(() => location.pathname === '/config/repairs', null, { timeout: 8000 }).catch(() => {});
await check('Glocke: Tipp führt zu /config/repairs', await page.evaluate(() => location.pathname) === '/config/repairs', await page.evaluate(() => location.pathname));
await dashboard(page, dash.url);
await page.waitForFunction((n) => window.casoraRepairs && window.casoraRepairs.count() === n, N, { timeout: 15000 }).catch(() => {});

// 3. The popups, opened like a tap on their tile: the System popup lists the repairs under "Probleme", urgent first,
// rows lead to HA's repairs; the Updates popup speaks of updates only and lists no repairs.
const openPopup = (pg, tpl) => pg.evaluate(async (t) => {
  const ha = document.querySelector('home-assistant');
  const el = document.createElement('button-card');
  el.setConfig({ type: 'custom:button-card', template: [t], entity: t === 'casora_updates' ? Object.keys(ha.hass.states).find((id) => id.startsWith('update.')) : undefined });
  el.hass = ha.hass;
  el.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
  document.body.appendChild(el);
  await new Promise((r) => setTimeout(r, 300));
  return await new Promise((res) => {
    el.addEventListener('hass-action', (ev) => {
      const act = ev.detail && ev.detail.config && ev.detail.config.tap_action;
      if (act && act.casora_popup && window.casoraPopup) { ev.stopPropagation(); window.casoraPopup.open(act.casora_popup); res(true); } else res(false);
    }, { capture: true, once: true });
    try { el._handleAction({ detail: { action: 'tap' } }, { isIcon: false }); } catch (e) { res(false); }
    setTimeout(() => res(false), 1500);
  });
}, tpl);
const closePopup = async (pg) => { await pg.evaluate(() => window.casoraPopup && window.casoraPopup.close()); await pg.waitForTimeout(600); };
const popupText = (pg) => pg.evaluate(() => {
  const s = window.casoraPopup && window.casoraPopup.surface; if (!s) return '';
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return window.__pierce('ha-card', s).filter(vis).map((c) => c.innerText || '').join('\n').replace(/[ \t]+/g, ' ');
});
// Waits for the popup text to satisfy ok(text); sections redraw one by one, so an empty moment does not count.
const waitText = async (pg, ok) => {
  let t = '';
  for (let i = 0; i < 40; i++) { t = await popupText(pg); if (ok(t)) break; await pg.waitForTimeout(250); }
  return t;
};
await need('System-Popup geöffnet', await openPopup(page, 'casora_system'));
let t = await waitText(page, (x) => x.includes(TITLE) && /Kritisch/.test(x));
await check('System-Popup: Bereich „Probleme“', /Probleme · \d/i.test(t), t.slice(0, 900));
await check('System-Popup: Titel der Reparatur aus HAs Übersetzung (Platzhalter eingesetzt)', t.includes(TITLE), t.slice(0, 900));
await check('System-Popup: Quelle „Home Assistant Alerts“', /Home Assistant Alerts/.test(t), t.slice(0, 900));
await check('System-Popup: kritische Reparatur oben, als „Kritisch“', /Kritisch/.test(t) && t.indexOf('Kritisch') < t.indexOf(TITLE), t.slice(0, 900));
const go = await page.evaluate(() => window.__pierce('[data-casora-go]', window.casoraPopup.surface).map((e) => e.getAttribute('data-casora-go')));
await check('Zeilen führen zu HAs Reparaturen (/config/repairs)', go.filter((g) => g === '/config/repairs').length >= 2, go);
await closePopup(page);

await need('Updates-Popup geöffnet', await openPopup(page, 'casora_updates'));
t = await waitText(page, (x) => /Alles aktuell/.test(x));
await check('Updates-Popup: Status „Alles aktuell“, keine Reparaturen', /Alles aktuell/.test(t) && !/Reparatur|Kritisch/.test(t) && !t.includes(TITLE), t.slice(0, 600));
// The stage (dial and symbol) takes the status tone's colour: green, even with a critical repair open.
const tone = await page.evaluate(() => { const q = window.__pierce('[data-casora-stage]', window.casoraPopup.surface)[0];
  return q ? (q.outerHTML.match(/casora-color-[a-z]+/g) || []) : null; });
await check('Updates-Popup: Status grün trotz kritischer Reparatur', !!tone && tone.includes('casora-color-green') && !tone.some((c) => /red|orange/.test(c)), tone);

// 3b. An update turns up while the Updates popup is open: the status counts it, still no repairs.
await offerUpdate(page);
t = await waitText(page, (x) => x.includes(UPD_TITLE) && /1 Update verfügbar/.test(x));
await check('Updates-Popup: Status „1 Update verfügbar“, ohne Reparaturen', /1 Update verfügbar/.test(t) && !/\d+ Updates verfügbar|offen/.test(t.slice(0, 400))
  && !/Reparatur/.test(t) && !t.includes(TITLE), t.slice(0, 1200));
cards = await cardsOf();
await check('Kachel: „1 verfügbar“, nicht „… offen“', /1 verfügbar/.test(cards.tile) && !/offen|Reparatur/.test(cards.tile), cards);
await check('Badge: „1 verfügbar“, ohne Reparatur-Chip', cards.badgeShown && /1 verfügbar/.test(cards.badge) && !cards.fix, cards);
await closePopup(page);

// 4. Ignored in HA: gone from the System popup while it is open.
await need('System-Popup wieder geöffnet', await openPopup(page, 'casora_system'));
await waitText(page, (x) => x.includes(TITLE));
await call(tok, 'casora_mock', 'repair_ignore', { ...ALERT, ignore: true });
t = await waitText(page, (x) => !x.includes(TITLE) && /Kritisch/.test(x));
await check('ignorierte Reparatur verschwindet live', !t.includes(TITLE) && /Kritisch/.test(t), t.slice(0, 600));
br = await bellUntil((x) => !x.some(isAlert));
await check('ignorierte Reparatur verschwindet aus der Glocke', !br.some(isAlert) && br.some(isCrit), br);

// 4b. Category "repairs" off (Studio: Notifications › Home Assistant repairs): none in the bell.
await page.evaluate(() => { window.casoraPopup && window.casoraPopup.close(); window.CASORA_NOTIFY_TYPES = Object.assign({}, window.CASORA_NOTIFY_TYPES || {}, { repairs: false }); });
await page.evaluate(() => window._casoraNotify.refresh());
await page.waitForTimeout(1500);
br = await bellRows();
await check('Schalter aus: keine Reparatur in der Glocke', !br.length, br);
await page.context().close();

// 5. Classic look (HA's default theme): the System popup has the repairs, the Updates popup none.
const p2 = (await open({ width: 1440, height: 900, dark: true, theme: 'default' })).page;
usePage(p2);
await call(tok, 'casora_mock', 'repair_ignore', { ...ALERT, ignore: false });
await dashboard(p2, dash.url);
await p2.waitForFunction(() => window.casoraRepairs && window.casoraRepairs.count() > 1, null, { timeout: 15000 }).catch(() => {});
await offerUpdate(p2);
await need('System-Popup (Standard-Look) geöffnet', await openPopup(p2, 'casora_system'));
const t2 = await waitText(p2, (x) => x.includes(TITLE));
await check('Standard-Look: System-Popup mit „Probleme“ und der Reparatur', /Probleme · \d/i.test(t2) && t2.includes(TITLE), t2.slice(0, 900));
await closePopup(p2);
await need('Updates-Popup (Standard-Look) geöffnet', await openPopup(p2, 'casora_updates'));
const t3 = await waitText(p2, (x) => x.includes(UPD_TITLE));
await check('Standard-Look: Updates-Popup mit dem Update, ohne Reparaturen', t3.includes(UPD_TITLE) && !/Reparatur/.test(t3) && !t3.includes(TITLE), t3.slice(0, 900));
if (process.env.R9739_UPD_SHOT) await p2.screenshot({ path: process.env.R9739_UPD_SHOT });
await finish();
