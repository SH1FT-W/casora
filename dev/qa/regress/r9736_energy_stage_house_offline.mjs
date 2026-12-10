// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/05-weich-mehr.js#stage3
// Reported (#308, second round, Android app, browser and iOS app, "at random"): the energy popup looks as if a layer
// that is not quite see-through lay over the flow, the big number is a grey bar and the circles take no tap. Cause:
// the tile's house sensor was unavailable for a moment; the stage then was inert (.hui-stage.na: half opacity, no
// pointer events) and its number a dash, although the flow in it still had every value.
// Expected (phone 375x667, Chromium and WebKit): the house sensor goes unavailable while the popup is open; the stage
// stays at full opacity and takes taps, the big number is the one of the flow's house circle, the circles show the
// new values, and a tap on the solar circle reaches it and opens its sensor's page.
// The sensors exist only in the browser (invented ids), nothing is saved.
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish, stable, usePage } from './lib.mjs';

const dash = await casoraDashboard();
await need('a Casora dashboard', dash);
const ID = {
  home: 'sensor.qa_r9736_home', solar: 'sensor.qa_r9736_solar', soc: 'sensor.qa_r9736_soc', grid: 'sensor.qa_r9736_grid',
  chg: 'sensor.qa_r9736_charge', dis: 'sensor.qa_r9736_discharge',
};
const W = { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' };
const START = {
  [ID.home]: { state: '92', attributes: { ...W, friendly_name: 'Haus' } },
  [ID.solar]: { state: '137', attributes: { ...W, friendly_name: 'Solar' } },
  [ID.soc]: { state: '26', attributes: { unit_of_measurement: '%', device_class: 'battery', friendly_name: 'Akku' } },
  [ID.grid]: { state: '0', attributes: { ...W, friendly_name: 'Netz' } },
  [ID.chg]: { state: '37', attributes: { ...W, friendly_name: 'Laden' } },
  [ID.dis]: { state: '0', attributes: { ...W, friendly_name: 'Entladen' } },
};
// The stage of the open popup with its flow (in the page).
const READ = () => {
  const pop = window.__pierce('casora-popup').find((p) => p.hasAttribute('open'));
  const box = pop ? window.__pierce('[data-casora-kind="e1"]', pop.shadowRoot)[0] : null;
  if (!box) return null;
  const st = box.closest('.hui-stage'), v = (k) => { const n = box.querySelector('[data-e1-node="' + k + '"] [data-e1-v]'); return n ? n.textContent.trim() : null; };
  const node = box.querySelector('[data-e1-node="solar"]'), r = node.getBoundingClientRect();
  // What a finger on the solar circle meets (through the shadow roots).
  let hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  while (hit && hit.shadowRoot && hit.shadowRoot.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) {
    const inner = hit.shadowRoot.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (inner === hit) break;
    hit = inner;
  }
  const cs = st ? getComputedStyle(st) : null, num = st && st.querySelector('.hui-st-n'), unit = st && st.querySelector('.hui-st-u');
  return { stage: !!st, na: !!st && st.classList.contains('na'), opacity: cs && cs.opacity, pointer: cs && cs.pointerEvents,
    number: ((num ? num.textContent : '') + ' ' + (unit ? unit.textContent : '')).trim(),
    solar: v('solar'), grid: v('grid'), home: v('home'),
    hit: hit ? (hit.closest('[data-e1-node]') ? hit.closest('[data-e1-node]').getAttribute('data-e1-node') : hit.tagName.toLowerCase() + '.' + hit.className) : null,
    at: { x: r.x + r.width / 2, y: r.y + r.height / 2 } };
};

for (const [tag, o] of [
  ['Chromium phone', { width: 375, height: 667, mobile: true, scale: 2 }],
  ['WebKit phone', { width: 375, height: 667, mobile: true, scale: 2, safari: true }],
]) {
  const { page, browser } = await open(o);
  usePage(page);
  await dashboard(page, dash.url, 3);
  await fakeStates(page, START, { sticky: true });
  // An energy tile with solar, battery and grid, made in the browser, then tapped.
  await page.evaluate(async ([I]) => {
    const h = await window.loadCardHelpers();
    const el = h.createCardElement({ type: 'custom:button-card', template: 'casora_energy', entity: I.home,
      variables: { entity_solar_power: I.solar, entity_battery_soc: I.soc, entity_netz_power: I.grid,
        entity_battery_charge: I.chg, entity_battery_discharge: I.dis } });
    el.classList.add('qa-r9736');
    el.hass = document.querySelector('home-assistant').hass;
    el.style.cssText = 'position:fixed;left:60px;top:300px;width:220px;height:140px;z-index:99999;';
    document.querySelector('home-assistant').shadowRoot.appendChild(el);
  }, [ID]);
  await page.waitForTimeout(1500);
  const at = await page.evaluate(() => { const el = document.querySelector('home-assistant').shadowRoot.querySelector('.qa-r9736');
    const r = (el.shadowRoot && el.shadowRoot.querySelector('ha-card') || el).getBoundingClientRect();
    return { x: r.x + Math.min(r.width, 200) / 2, y: r.y + Math.min(r.height, 120) / 2 }; });
  await page.touchscreen.tap(at.x, at.y);
  const first = await stable(page, READ, null, { max: 12000, quiet: 1500 });
  await need(tag + ': the energy popup with the flow as its stage', first && first.stage && first.number === '92 W' && first.home === '92 W', first);
  // The tile lay over the popup only to be tapped.
  await page.evaluate(() => { const el = document.querySelector('home-assistant').shadowRoot.querySelector('.qa-r9736'); if (el) el.style.display = 'none'; });
  await check(tag + ': before, the stage is live', !first.na && first.opacity === '1' && first.hit === 'solar', first);

  // The house sensor loses its value; the others move on (the reporter's picture: solar 145 W into the battery,
  // 244 W from the grid to the house).
  // (A sticky patch replaces the earlier one per sensor, so each keeps its attributes.)
  const next = { [ID.home]: 'unavailable', [ID.solar]: '145', [ID.grid]: '244', [ID.chg]: '145', [ID.soc]: '22' };
  await fakeStates(page, Object.fromEntries(Object.entries(next).map(([id, state]) => [id, { ...START[id], state }])), { sticky: true });
  const off = await stable(page, READ, null, { max: 8000, quiet: 1000, until: (v) => v && v.number === '244 W' && v.solar === '145 W' });
  await need(tag + ': the popup is still open', off && off.stage, off);
  await check(tag + ': house sensor unavailable: the stage is not dimmed', !off.na && off.opacity === '1', off);
  await check(tag + ': house sensor unavailable: the stage takes taps, a finger on the solar circle meets it',
    off.pointer !== 'none' && off.hit === 'solar', off);
  await check(tag + ': the circles show the new values', off.solar === '145 W' && off.grid === '244 W' && off.home === '244 W', off);
  await check(tag + ': the big number is the house circle\'s, not a dash', off.number === '244 W', off);
  await page.touchscreen.tap(off.at.x, off.at.y);
  // The sensor's page replaces the flow in the popup (head „Solar“, its value on the stage).
  const went = await stable(page, () => {
    const pop = window.__pierce('casora-popup').find((p) => p.hasAttribute('open'));
    if (!pop) return { open: false };
    const text = window.__pierce('*', pop.shadowRoot).filter((n) => !n.children.length && n.tagName !== 'STYLE').map((n) => n.textContent.trim()).filter(Boolean);
    return { open: true, flow: window.__pierce('[data-casora-kind="e1"]', pop.shadowRoot).length, solar: /solar/i.test(text.join(' ')), value: text.includes('145') };
  }, null, { max: 6000, quiet: 700, until: (v) => v.open && !v.flow && v.solar && v.value });
  await check(tag + ': a tap on the solar circle opens its sensor', went && went.open && !went.flow && went.solar && went.value, went);
  await browser.close();
}
await finish();
