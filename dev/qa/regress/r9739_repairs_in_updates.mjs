// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/updates.py custom_components/casora/scripts/casora-core.js#casoraRepairs custom_components/casora/scripts/local/03-popups.js#_casoraUpdX custom_components/casora/scripts/local/08-weich-kompakt.js#_casoraSoftUpd dev/casora_mock/repairs.py
// Reported (#379): HA showed the repair "Update Home Assistant Core to address orjson vulnerabilities" (Home Assistant
// Alerts) under Settings; Casora's Updates popup said "Alles aktuell". Expected: the popup lists HA's open repairs as
// their own group "Reparaturen" above the updates, the urgent ones (critical, error) first and counted on the Updates
// tile and badge; a row leads to HA's repairs page; an ignored repair drops out. Repairs are filed in the throwaway HA
// through the test mock (casora_mock.repair_create) and removed at the end; update states only in the browser.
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
await page.waitForFunction(() => window.casoraRepairs && window.casoraRepairs.urgent() > 0, null, { timeout: 15000 }).catch(() => {});

// 2. Tile and badge count the urgent repair.
const cardsOf = await page.evaluate(async () => {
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
  tile.remove(); badge.remove();
  return out;
});
await check('Kachel: „1 Reparatur“ statt „Aktuell“', /1 Reparatur/.test(cardsOf.tile), cardsOf);
await check('Badge sichtbar mit „1 Reparatur“', cardsOf.badgeShown && /1 Reparatur/.test(cardsOf.badge), cardsOf);

// 3. The popup, opened like the bell does: own group above the updates, urgent first, rows lead to HA's repairs.
const openPopup = (pg) => pg.evaluate(async () => {
  const ha = document.querySelector('home-assistant');
  const el = document.createElement('button-card');
  el.setConfig({ type: 'custom:button-card', template: ['casora_updates'], entity: Object.keys(ha.hass.states).find((id) => id.startsWith('update.')) });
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
});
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
await need('Updates-Popup geöffnet', await openPopup(page));
let t = await waitText(page, (x) => x.includes(TITLE) && /Kritisch/.test(x));
await check('Popup: Gruppe „Reparaturen“', /Reparaturen · \d/i.test(t), t.slice(0, 900));
await check('Popup: Titel der Reparatur aus HAs Übersetzung (Platzhalter eingesetzt)', t.includes(TITLE), t.slice(0, 900));
await check('Popup: Quelle „Home Assistant Alerts“', /Home Assistant Alerts/.test(t), t.slice(0, 900));
await check('Popup: kritische Reparatur oben, als „Kritisch“', /Kritisch/.test(t) && t.indexOf('Kritisch') < t.indexOf(TITLE), t.slice(0, 900));
await check('Popup: Status sagt nicht „Alles aktuell“', !/Alles aktuell/.test(t) && /1 Reparatur offen/.test(t), t.slice(0, 400));
const go = await page.evaluate(() => window.__pierce('[data-casora-go]', window.casoraPopup.surface).map((e) => e.getAttribute('data-casora-go')));
await check('Zeilen führen zu HAs Reparaturen (/config/repairs)', go.filter((g) => g === '/config/repairs').length >= 2, go);

// 4. Ignored in HA: gone from the popup while it is open.
await call(tok, 'casora_mock', 'repair_ignore', { ...ALERT, ignore: true });
t = await waitText(page, (x) => !x.includes(TITLE) && /Kritisch/.test(x));
await check('ignorierte Reparatur verschwindet live', !t.includes(TITLE) && /Kritisch/.test(t), t.slice(0, 600));
await page.context().close();

// 5. Classic look (HA's default theme): the same group.
const p2 = (await open({ width: 1440, height: 900, dark: true, theme: 'default' })).page;
usePage(p2);
await call(tok, 'casora_mock', 'repair_ignore', { ...ALERT, ignore: false });
await dashboard(p2, dash.url);
await p2.waitForFunction(() => window.casoraRepairs && window.casoraRepairs.count() > 1, null, { timeout: 15000 }).catch(() => {});
await need('Updates-Popup (Standard-Look) geöffnet', await openPopup(p2));
const t2 = await waitText(p2, (x) => x.includes(TITLE));
await check('Standard-Look: Gruppe „Reparaturen“ mit der Reparatur', /Reparaturen · \d/.test(t2) && t2.includes(TITLE), t2.slice(0, 900));
await finish();
