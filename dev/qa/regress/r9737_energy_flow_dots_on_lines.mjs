// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/05-weich-mehr.js#flowE1,flowE1Dots,flowE1Paths
// Reported (#308, second round, iPhone SE, 375 px wide): the dots of the energy flow run beside their lines, not on
// them. Cause: below 393 px the stage is scaled down, and the dots moved by translate() in percent of their own
// size; WebKit takes that percent of the dot's box snapped to device pixels (5.74 px becomes 5.5 or 6 px), which is
// 4 % off: 6 px in the middle of the stage. Chromium was right.
// Expected (375x667 and 320x667 at device scale 2, WebKit and Chromium): every visible dot's centre lies on its
// line (under 1 px away), also after the popup got narrower while open.
// The sensors exist only in the browser (invented ids), nothing is saved.
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish, stable, usePage } from './lib.mjs';

const dash = await casoraDashboard();
await need('a Casora dashboard', dash);
const ID = {
  home: 'sensor.qa_r9737_home', solar: 'sensor.qa_r9737_solar', soc: 'sensor.qa_r9737_soc', grid: 'sensor.qa_r9737_grid',
  chg: 'sensor.qa_r9737_charge', dis: 'sensor.qa_r9737_discharge',
};
const W = { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' };
// Solar to the house and the battery, the grid to the house: three lines with dots, two of them with a bend.
const START = {
  [ID.home]: { state: '900', attributes: { ...W, friendly_name: 'Haus' } },
  [ID.solar]: { state: '700', attributes: { ...W, friendly_name: 'Solar' } },
  [ID.soc]: { state: '26', attributes: { unit_of_measurement: '%', device_class: 'battery', friendly_name: 'Akku' } },
  [ID.grid]: { state: '500', attributes: { ...W, friendly_name: 'Netz' } },
  [ID.chg]: { state: '300', attributes: { ...W, friendly_name: 'Laden' } },
  [ID.dis]: { state: '0', attributes: { ...W, friendly_name: 'Entladen' } },
};
// Each visible dot's distance to its line on screen (in the page).
const MEASURE = () => {
  const pop = window.__pierce('casora-popup').find((p) => p.hasAttribute('open'));
  const box = pop ? window.__pierce('[data-casora-kind="e1"]', pop.shadowRoot)[0] : null;
  if (!box) return null;
  const r2 = (v) => Math.round(v * 100) / 100;
  const out = { stage: r2(box.querySelector('[data-e1-stage]').getBoundingClientRect().width), lines: [], dots: 0, max: 0, worst: null };
  box.querySelectorAll('[data-e1-dot]').forEach((wrap) => {
    if (getComputedStyle(wrap).opacity !== '1') return;
    const k = wrap.getAttribute('data-e1-dot'), line = box.querySelector('[data-e1-line="' + k + '"]');
    const L = line.getTotalLength(), m = line.getScreenCTM(), pts = [];
    for (let s = 0; s <= L; s += 0.5) { const p = line.getPointAtLength(s); pts.push([m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]); }
    out.lines.push(k);
    [...wrap.children].forEach((d, i) => {
      if (getComputedStyle(d).opacity === '0') return;
      const r = d.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      let best = 1e9, bx = 0, by = 0;
      pts.forEach((p) => { const q = Math.hypot(p[0] - cx, p[1] - cy); if (q < best) { best = q; bx = cx - p[0]; by = cy - p[1]; } });
      out.dots++;
      if (best > out.max) { out.max = r2(best); out.worst = { line: k, dot: i, dx: r2(bx), dy: r2(by), size: r2(r.width) }; }
    });
  });
  return out;
};
// The worst of several moments (the dots move on).
const worstOf = async (page) => {
  let worst = null;
  for (let i = 0; i < 6; i++) {
    const m = await page.evaluate(MEASURE);
    if (m && (!worst || m.max > worst.max)) worst = m;
    await page.waitForTimeout(170);
  }
  return worst;
};

for (const [tag, o] of [
  ['WebKit 375', { width: 375, height: 667, mobile: true, scale: 2, safari: true }],
  ['WebKit 320', { width: 320, height: 667, mobile: true, scale: 2, safari: true }],
  ['Chromium 375', { width: 375, height: 667, mobile: true, scale: 2 }],
  ['Chromium 320', { width: 320, height: 667, mobile: true, scale: 2 }],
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
    el.classList.add('qa-r9737');
    el.hass = document.querySelector('home-assistant').hass;
    el.style.cssText = 'position:fixed;left:50px;top:300px;width:220px;height:140px;z-index:99999;';
    document.querySelector('home-assistant').shadowRoot.appendChild(el);
  }, [ID]);
  await page.waitForTimeout(1500);
  const at = await page.evaluate(() => { const el = document.querySelector('home-assistant').shadowRoot.querySelector('.qa-r9737');
    const r = (el.shadowRoot && el.shadowRoot.querySelector('ha-card') || el).getBoundingClientRect();
    return { x: r.x + Math.min(r.width, 200) / 2, y: r.y + Math.min(r.height, 120) / 2 }; });
  await page.touchscreen.tap(at.x, at.y);
  const seen = await stable(page, (f) => { const m = new Function('return (' + f + ')()')(); return m ? { stage: m.stage, lines: m.lines } : null; },
    MEASURE.toString(), { max: 12000, quiet: 1500 });
  await need(tag + ': the energy flow with dots on three lines, scaled down', seen && seen.lines.length >= 3 && seen.stage < 300, seen);
  // The tile lay over the popup only to be tapped.
  await page.evaluate(() => { const el = document.querySelector('home-assistant').shadowRoot.querySelector('.qa-r9737'); if (el) el.style.display = 'none'; });
  await page.waitForTimeout(600);

  const m = await worstOf(page);
  console.log('  ' + tag + ' ' + JSON.stringify(m));
  await check(tag + ': every dot lies on its line (under 1 px)', m && m.dots >= 6 && m.max < 1, m);

  // The popup gets narrower while it is open (split view, a turned phone): the dots follow the lines.
  if (o.width === 375) {
    await page.setViewportSize({ width: 340, height: 667 });
    const w2 = await stable(page, (f) => { const m2 = new Function('return (' + f + ')()')(); return m2 ? m2.stage : null; }, MEASURE.toString(), { max: 6000, quiet: 800 });
    const m2 = await worstOf(page);
    console.log('  ' + tag + ' → 340 ' + JSON.stringify(m2));
    await check(tag + ': narrower while open (340): the stage shrank and every dot lies on its line', m2 && w2 < m.stage && m2.dots >= 6 && m2.max < 1, m2);
  }
  await browser.close();
}
await finish();
