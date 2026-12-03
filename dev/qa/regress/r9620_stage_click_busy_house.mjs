// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#casoraSinceMs custom_components/casora/scripts/local/18-ziele.js#Z.sec,Z.openMeasure,Z.optionMoons
// Reported (issue #282, desktop Firefox and Chromium): on the page of Smart Heating Control's house mode (select, the
// moons Automatik · Abwesend · Urlaub · Mehr, the range 24 Std. · 7 Tage · 30 Tage) most mouse clicks did nothing; the
// Android app worked. Cause: the stage's „Seit …“ (casoraSinceMs) scanned every state through the states button-card
// hands a template, which watches every entity read through it – the stage redrew on any change in the house and
// replaced its moons and range buttons. A click whose press and release landed on different nodes was lost (a touch
// keeps its target, so the phone worked).
// Expected (desktop, unrelated states changing several times a second, only in the browser): the stage stays the same
// nodes, and real mouse clicks with a normal press pick Abwesend, Urlaub and Automatik and switch to „7 Tage“.
// The house mode is put back to „auto“ at the end.
import { open, dashboard, casoraDashboard, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const ID = 'select.testheizung_mode';
const c = await ws();
const stateOf = async () => ((await c.cmd({ type: 'get_states' })).find((s) => s.entity_id === ID) || {}).state;
const setMode = (o) => c.cmd({ type: 'call_service', domain: 'select', service: 'select_option', service_data: { option: o }, target: { entity_id: ID } });
await need('house mode select of the Smart Heating test house', (await stateOf()) != null);
await setMode('auto');
atFinish(async () => { const c2 = await ws(); await c2.cmd({ type: 'call_service', domain: 'select', service: 'select_option', service_data: { option: 'auto' }, target: { entity_id: ID } }); c2.close(); });

const d = await casoraDashboard();
await need('Casora dashboard', d);
const { page } = await open({ width: 1440, height: 900, scale: 1, dark: true });
await dashboard(page, process.env.CASORA_QA_DASH || d.url, 3);
await page.evaluate((id) => window._casoraZiele.openMeasure(id), ID);
const ready = await page.waitForFunction(() => window.__pierce('.hui-stage .hui-moon').filter((n) => n.getBoundingClientRect().height > 0).length >= 3
  && window.__pierce('[data-casora-zspan]').length >= 3, null, { timeout: 15000 }).then(() => true, () => false);
await need('mode page with moons and range buttons', ready);

// A busy house: an unrelated sensor changes every 150 ms (in the browser only).
await page.evaluate(() => {
  const ha = document.querySelector('home-assistant');
  const ids = Object.keys(ha.hass.states).filter((x) => /^sensor\./.test(x)).slice(0, 30);
  let i = 0;
  window.__qaBusy = setInterval(() => {
    const id = ids[i++ % ids.length], old = ha.hass.states[id], t = new Date().toISOString();
    ha._updateHass({ states: { ...ha.hass.states, [id]: { ...old, state: String(i % 97), last_changed: t, last_updated: t } } });
  }, 150);
});
// Counts how often the first moon was replaced; resolves once it held for `quiet` ms (or after max ms).
const settle = (quiet, max) => page.evaluate(([q, mx]) => new Promise((res) => {
  let node = window.__pierce('.hui-stage .hui-moon')[0], since = Date.now(), swaps = 0;
  const t0 = Date.now(), iv = setInterval(() => {
    const n = window.__pierce('.hui-stage .hui-moon')[0];
    if (n !== node) { node = n; since = Date.now(); swaps++; }
    if (Date.now() - since >= q || Date.now() - t0 >= mx) { clearInterval(iv); res({ swaps, held: Date.now() - since }); }
  }, 25);
}), [quiet, max]);
await page.waitForTimeout(1500);
const s0 = await settle(2500, 2500);
await check('the stage is not redrawn while other entities change (2.5 s, 16 changes)', s0.swaps === 0, s0);

const press = async (sel, text) => {
  const pt = await page.evaluate(([s, t]) => {
    const n = window.__pierce(s).find((x) => x.getBoundingClientRect().height > 0
      && ((x.getAttribute('aria-label') || '') + ' ' + x.textContent).replace(/\s+/g, ' ').trim().indexOf(t) > -1);
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, [sel, text]);
  if (!pt) return false;
  await page.mouse.move(pt.x, pt.y);
  await page.mouse.down();
  await page.waitForTimeout(120);
  await page.mouse.up();
  return true;
};
const waitMode = async (want) => {
  let s = null;
  for (let i = 0; i < 20; i++) { s = await stateOf(); if (s === want) return s; await page.waitForTimeout(200); }
  return s;
};
for (const [word, opt] of [['Abwesend', 'away'], ['Urlaub', 'vacation'], ['Automatik', 'auto']]) {
  // The own change redraws the moons (new active one, history): click once that has settled, as a person would.
  await settle(800, 6000);
  const found = await press('.hui-stage .hui-moon', word);
  const got = await waitMode(opt);
  await check(`mouse click on the moon „${word}“ sets ${opt}`, found && got === opt, { found, got });
}
await settle(800, 6000);
const foundR = await press('[data-casora-zspan]', '7 Tage');
const span = await page.waitForFunction(() => window.__pierce('.hui-slbl').some((n) => /Letzte 7 Tage/i.test(n.textContent)), null, { timeout: 6000 })
  .then(() => true, () => false);
await check('mouse click on „7 Tage“ switches the range', foundR && span, { foundR });
await page.evaluate(() => clearInterval(window.__qaBusy));
c.close();
await finish();
