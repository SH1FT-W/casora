// @zustand: arbeit
// @deckt: custom_components/casora/scripts/local/58-keyboard.js custom_components/casora/scripts/local/22-halten.js custom_components/casora/scripts/casora-core.js#casoraPopup dashboards/casora/button_card_templates.json#casora_room,casora_mobile_sensor_chips
// Keyboard user (22.12.2026): Tab skipped the badges, the bell and nearly every control inside the popups. Expected: they
// are reachable, have a name, and Enter taps them; the focus stays in the popup when it draws itself anew.
// Same round: the second and third alarm opened "Doors & windows", and a thermostat kept showing a target whose call failed.
import { open, usePage, dashboard, check, need, finish } from './lib.mjs';

const { page } = await open({ width: 1440, height: 900, dark: false });
usePage(page);
await dashboard(page, 'qa-arbeit/home', 3);
await page.waitForTimeout(2500);
const active = () => page.evaluate(() => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; const t = a && a.getRootNode().host; return a ? { cls: String(a.className).slice(0, 60), hcal: a.dataset.hcal || '', name: a.getAttribute('aria-label') || a.innerText || '', tpl: t && t._config ? [].concat(t._config.template || []).join('+') : '', pop: a.getRootNode() !== document && !!(window.casoraPopup.element && (window.casoraPopup.element.shadowRoot || window.casoraPopup.element).contains(a.getRootNode().host || a)) || a.getRootNode() === (window.casoraPopup.element || {}).shadowRoot } : null; });
const focusBadge = (tpl) => page.evaluate((tpl) => { const t = window.__pierce('button-card').find((b) => b._config && [].concat(b._config.template || []).includes(tpl) && b.getBoundingClientRect().width > 0); const c = t && t.shadowRoot.querySelector('ha-card'); if (!c) return null; c.focus(); return { tab: c.getAttribute('tabindex'), name: c.getAttribute('aria-label') }; }, tpl);
const isOpen = () => page.evaluate(() => !!(window.casoraPopup.element && window.casoraPopup.current));

await page.keyboard.press('Tab');
await page.waitForTimeout(400);
for (const tpl of ['casora_badge_security_group', 'casora_badge_light_group', 'casora_notifications_button']) {
  const f = await focusBadge(tpl);
  await check(`${tpl}: reachable by Tab`, f && f.tab === '0', f);
}
// One key is one tap: button-card heard Enter as well, and menus closed again at once.
await page.evaluate(() => { window.__qaTaps = 0; window.addEventListener('action', (e) => { if (e.detail && e.detail.action === 'tap') window.__qaTaps++; }, true); });
for (const key of ['Enter', 'Space']) {
  await page.evaluate(() => { window.__qaTaps = 0; });
  await focusBadge('casora_badge_light_group');
  await page.keyboard.press(key);
  await page.waitForTimeout(900);
  await check(`${key} on a badge is one tap`, (await page.evaluate(() => window.__qaTaps)) === 1, await page.evaluate(() => window.__qaTaps));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}
const bell = await page.evaluate(() => window.__pierce('button-card').filter((b) => b._config && /casora_(notifications_button|settings_button)/.test([].concat(b._config.template || []).join()) && b.getBoundingClientRect().width).map((b) => b.shadowRoot.querySelector('ha-card').getAttribute('aria-label')));
await check('bell and "..." have a name', bell.length && bell.every((x) => x && x.length > 2), bell);
await focusBadge('casora_badge_security_group');
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);
await check('Enter on the security badge does what a tap does', await page.evaluate(() => location.hash || (window.casoraPopup && window.casoraPopup.current) || window.__pierce('button-card').some((b) => b._config && [].concat(b._config.template || []).includes('casora_badge_security') && b.getBoundingClientRect().width > 0)).then(Boolean));
await page.keyboard.press('Escape');
await page.waitForTimeout(800);

// Calendar popup: reach the month arrow by Tab, press Enter twice; the focus stays on the arrow though the month is drawn anew.
const tapTile = (tpl) => page.evaluate((tpl) => { const t = window.__pierce('button-card').find((b) => b._config && [].concat(b._config.template || []).includes(tpl) && b.shadowRoot); if (!t) return false; t.shadowRoot.querySelector('ha-card').dispatchEvent(new CustomEvent('action', { bubbles: true, composed: true, detail: { action: 'tap', casoraHoldPass: true } })); return true; }, tpl);
await need('calendar tile', await tapTile('casora_calendar'));
await page.waitForTimeout(2500);
await need('calendar popup open', await isOpen());
let a = null;
for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); a = await active(); if (a && a.hcal === 'nav:1') break; }
await check('Tab reaches the next-month arrow', a && a.hcal === 'nav:1', a);
await check('the arrow has a name', a && a.name.length > 2, a);
const month = () => page.evaluate(() => window._casoraCalendar.month && window._casoraCalendar.month.toISOString().slice(0, 7));
const m0 = await month();
await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
const m1 = await month(); a = await active();
await check('Enter turns the month', m1 !== m0, { m0, m1 });
await check('the focus is still on the arrow', a && a.hcal === 'nav:1', a);
await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
await check('Enter again turns it again', (await month()) !== m1, await month());
await page.keyboard.press('Escape'); await page.waitForTimeout(1000);

// The second alarm of the security badge opens an alarm popup.
const second = await page.evaluate(() => {
  const out = [];
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (/security_entity_[23] \]\]\]\s*$/.test(String(o.entity || ''))) out.push([].concat(o.template).join('+')); Object.values(o).forEach(walk); };
  let el = document.querySelector('home-assistant').shadowRoot.querySelector('home-assistant-main').shadowRoot;
  const panel = window.__pierce('ha-panel-lovelace')[0];
  walk((panel.lovelace && panel.lovelace.config || {}).button_card_templates);
  return out;
});
await check('second and third security entity use the badge whose popup fits every kind', second.length >= 10 && second.every((t) => t === 'casora_badge_security'), second);

// Thermostat: the call fails, the shown target returns to the device's.
const th = await page.evaluate(() => { const h = document.querySelector('home-assistant').hass; const id = Object.keys(h.states).find((x) => x.startsWith('climate.') && h.states[x].state === 'heat' && isFinite(h.states[x].attributes.temperature) && h.states[x].attributes.temperature < 25); if (id) window._casoraNotifyOpenViaCard(id, () => {}, null, true); return id; });
await need('a heating thermostat', th);
await page.waitForTimeout(2500);
const shown = () => page.evaluate(() => { const n = window.__pierce('.hp-st-v .n')[0]; return n ? parseFloat(n.textContent.replace(',', '.')) : null; });
const before = await shown();
await need('popup with a target', before != null, th);
await page.evaluate(() => { const h = document.querySelector('home-assistant').hass; const P = Object.getPrototypeOf(h); const fail = () => Promise.reject(new Error('QA: refused')); try { h.callService = fail; } catch (e) { P.callService = fail; } });
await page.evaluate(() => window.__pierce('[data-casora-step]').find((e) => parseFloat(e.dataset.casoraStep) > 0 && e.getBoundingClientRect().width).click());
await page.waitForTimeout(1500);
await check('after a refused call the target is the device\'s again', (await shown()) === before, { before, now: await shown() });
await finish();
