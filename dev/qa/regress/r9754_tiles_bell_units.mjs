// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/02-devices.js#L.more,D.more custom_components/casora/scripts/casora-core.js#cardSynth custom_components/casora/scripts/casora-chart.js#_fac custom_components/casora/scripts/local/00-finder.js#casoraMbit
// Reports of 23.12.2026, looked at in the browser:
//   #425 a running washing machine and dishwasher show programme, time left and end on the large tile, all inside it;
//        a small phone tile stays at its one line.
//   #427 "3 Akkus schwach" opens the battery popup although the dashboard has no battery tile.
//   #426 the network popup turns kB/s into Mbit/s: numbers, legend and the chart's axis.
// CASORA_SHOTS=<dir>: writes pictures. The tiles only live in the browser, the states are pushed over HA's API.
import { open, casoraDashboard, dashboard, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const SHOTS = process.env.CASORA_SHOTS || '';
const dash = await casoraDashboard((d) => !d.mobile), phone = dash && dash.phone;
await need('Casora desktop dashboard', dash);
const c = await ws();
const all = await c.cmd({ type: 'get_states' });
c.close();
const has = (id) => all.some((s) => s.entity_id === id);
const DISH = 'sensor.geschirrspueler_test_betriebszustand';
await need('test dishwasher', has(DISH));
const put = (page, list) => page.evaluate(async (l) => {
  const h = document.querySelector('home-assistant').hass;
  for (const [id, state, attributes] of l) await h.callApi('POST', 'states/' + id, { state, attributes: { ...((h.states[id] || {}).attributes || {}), ...(attributes || {}) } });
}, list);
const drop = (page, ids) => page.evaluate(async (l) => { const h = document.querySelector('home-assistant').hass; for (const id of l) await h.callApi('DELETE', 'states/' + id).catch(() => {}); }, ids);
const tile = (page, cls, cfg, w, h) => page.evaluate(async ([cls, cfg, w, h]) => {
  const ha = document.querySelector('home-assistant'), hp = await window.loadCardHelpers();
  const el = hp.createCardElement({ type: 'custom:button-card', ...cfg });
  el.classList.add(cls); el.hass = ha.hass;
  el.style.cssText = `position:fixed;left:${innerWidth > 700 ? 420 : 20}px;top:300px;width:${w}px;height:${h}px;z-index:99990;`;
  ha.shadowRoot.appendChild(el);
  const t = setInterval(() => { if (!el.isConnected) clearInterval(t); else if (el.hass !== ha.hass) el.hass = ha.hass; }, 200);
}, [cls, cfg, w, h]);
const gone = (page, cls) => page.evaluate((s) => window.__pierce('.' + s).forEach((e) => e.remove()), cls);
const closePop = async (page) => { await page.evaluate(() => window.__pierce('casora-popup').forEach((p) => p.hasAttribute('open') && p.close())); await page.waitForTimeout(700); };
const seen = (page, cls) => page.evaluate((s) => {
  const el = window.__pierce('.' + s)[0], sr = el.shadowRoot, card = sr.querySelector('ha-card').getBoundingClientRect();
  const icon = (sr.querySelector('#img-cell') || card).getBoundingClientRect ? sr.querySelector('#img-cell').getBoundingClientRect() : null, name = sr.querySelector('#name').getBoundingClientRect();
  const run = [...sr.querySelectorAll('.casora-tile-run')].filter((x) => x.getBoundingClientRect().height > 0);
  return { card: [card.width, card.height].map(Math.round), text: run.map((x) => x.textContent), state: sr.querySelector('#state').textContent.trim().slice(0, 80),
    left: run.every((x) => { const g = document.createRange(); g.selectNodeContents(x); return Math.abs(g.getBoundingClientRect().left - name.left) < 3; }),
    inside: run.every((x) => { const r = x.getBoundingClientRect(); return r.bottom <= card.bottom - 6 && r.right <= card.right; }), cut: run.map((x) => x.scrollWidth - x.clientWidth),
    iconGap: icon ? Math.round(name.top - icon.bottom) : null };
}, cls);

const { page } = await open({ width: 1280, height: 900, theme: 'Casora', dark: false });
await dashboard(page, dash.url, 2);
const WM = [['sensor.r9754_wm', 'running', { friendly_name: 'QA Waschmaschine' }], ['sensor.r9754_wm_rest', '5', { unit_of_measurement: 'min' }], ['sensor.r9754_wm_pct', '95', { unit_of_measurement: '%' }]];
const NET = [['sensor.r9754_dl', '895', { unit_of_measurement: 'kB/s', device_class: 'data_rate', friendly_name: 'QA Download' }],
  ['sensor.r9754_ul', '125', { unit_of_measurement: 'kB/s', device_class: 'data_rate', friendly_name: 'QA Upload' }]];
const LOW = [['sensor.r9754_bat_a', '8', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'QA Akku A' }],
  ['sensor.r9754_bat_b', '12', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'QA Akku B' }]];
const keep = all.filter((s) => s.entity_id.startsWith('sensor.geschirrspueler_test_')).map((s) => [s.entity_id, s.state, s.attributes]);
atFinish(async () => { try { await put(page, keep); await drop(page, [...WM, ...NET, ...LOW].map((x) => x[0])); } catch (e) { /* page gone */ } });
await put(page, [...WM, ...NET, ...LOW, [DISH, 'run'], ['sensor.geschirrspueler_test_aktives_programm', 'dishcare_dishwasher_program_eco_50'],
  ['sensor.geschirrspueler_test_verbleibende_programmlaufzeit', '1.3333'], ['sensor.geschirrspueler_test_programmfortschritt', '40']]);
await page.waitForTimeout(1200);

// #425
const V = { appliance_state: 'sensor.r9754_wm', appliance_remaining: 'sensor.r9754_wm_rest', appliance_progress: 'sensor.r9754_wm_pct', show_progress: true, progress_entity: 'sensor.r9754_wm_pct', tile_info: 'lines' };
await tile(page, 'qa-r9754-wm', { template: 'casora_waschmaschine', entity: 'sensor.r9754_wm', name: 'Waschmaschine', variables: V }, 200, 200);
await page.waitForTimeout(1500);
const w = await seen(page, 'qa-r9754-wm');
if (SHOTS) await page.screenshot({ path: SHOTS + '/wm.png', clip: { x: 400, y: 280, width: 260, height: 240 } });
await check('washing machine: time left and end on the tile, inside it', w.text.join('|').includes('5 Min. übrig|Fertig um ') && w.inside && w.left && w.cut.every((x) => x <= 0) && w.iconGap >= 0, w);
await put(page, [['sensor.r9754_wm', 'off']]); await page.waitForTimeout(900);
const w0 = await seen(page, 'qa-r9754-wm');
await check('washing machine at rest: nothing added', w0.text.length === 0, w0);
await gone(page, 'qa-r9754-wm');
await tile(page, 'qa-r9754-d', { template: 'casora_geschirrspueler', entity: DISH, name: 'Geschirrspüler', variables: { tile_info: 'lines' } }, 200, 200);
await page.waitForTimeout(1500);
const d = await seen(page, 'qa-r9754-d');
if (SHOTS) await page.screenshot({ path: SHOTS + '/dish.png', clip: { x: 400, y: 280, width: 260, height: 240 } });
await check('dishwasher: programme, time left and end on the tile, inside it', d.text.length === 3 && /Eco/.test(d.text[0]) && /^1:20 Std\. übrig$/.test(d.text[1]) && /^Fertig um /.test(d.text[2]) && d.inside && d.left && d.cut.every((x) => x <= 0) && d.iconGap >= 0, d);
await gone(page, 'qa-r9754-d');

// #426
await tile(page, 'qa-r9754-n', { template: 'casora_network', entity: 'sensor.r9754_dl', name: 'Netzwerk', variables: { entity_download: 'sensor.r9754_dl', entity_upload: 'sensor.r9754_ul' } }, 200, 200);
await page.waitForTimeout(1500);
const n = await seen(page, 'qa-r9754-n');
await check('network tile: 895 kB/s reads 7,2 Mbit/s', /7,2 Mbit\/s/.test(n.state), n);
await page.mouse.click(500, 460); await page.waitForTimeout(3500);
const net = await page.evaluate(() => {
  const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open')); if (!p) return null;
  const ch = window.__pierce('casora-chart', p.shadowRoot)[0];
  const axis = ch ? [...ch.shadowRoot.querySelectorAll('svg text')].map((t) => parseFloat(t.textContent.replace('.', '').replace(',', '.'))).filter((x) => isFinite(x) && x < 1e6) : [];
  return { facts: window.__pierce('[data-casora-stage]', p.shadowRoot).map((x) => x.textContent.replace(/\s+/g, ' ')), live: window.__pierce('[data-hp-mbit]', p.shadowRoot).map((x) => x.textContent), axis, aria: ch && (ch.shadowRoot.querySelector('svg') || { getAttribute() {} }).getAttribute('aria-label') };
});
if (SHOTS) await page.screenshot({ path: SHOTS + '/net.png' });
await check('network popup: stage in Mbit/s', !!net && net.facts.some((t) => /Download ?7,2 Mbit\/s/.test(t) && /Upload ?1 Mbit\/s/.test(t)), net);
await check('network popup: live numbers and chart in Mbit/s too', !!net && net.live.length === 2 && net.live[0] === '7,2' && net.live[1] === '1' && /Mbit\/s/.test(net.aria || '') && Math.max(...net.axis, 0) < 100, net);
await closePop(page); await gone(page, 'qa-r9754-n');

// #427: the row itself (the hold time of a low battery is 30 minutes, so the bell is told to report at once).
const row = await page.evaluate(async () => {
  window.CASORA_NOTIFY_BATTERY_HOLD = 0;
  const rows = await window._casoraNotify.refresh();
  const a = document.createElement('button'); document.body.appendChild(a); window._casoraNotify.open(a);
  const el = [...document.querySelectorAll('.casora-notify-menu .hui-row')].find((x) => x._casoraRow && x._casoraRow.id === 'casora:battery');
  if (!el) return { rows: rows.map((r) => r.id) };
  const r = { label: el._casoraRow.label, entity: el._casoraRow.entity };
  el.click();
  return r;
});
await page.waitForTimeout(3500);
const bat = await page.evaluate(() => { const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open')); return p ? window.__pierce('.hui-row', p.shadowRoot).map((x) => x.textContent.trim()).filter((t) => /QA Akku/.test(t)).length : -1; });
if (SHOTS) await page.screenshot({ path: SHOTS + '/bat.png' });
await check('bell: several low batteries open the battery popup', /Akkus schwach/.test(row.label || '') && !row.entity && bat >= 2, { row, bat });
await closePop(page);

if (phone) {
  const m = (await open({ mobile: true, width: 393, height: 852, theme: 'Casora', dark: false })).page;
  await dashboard(m, phone.url);
  await put(m, WM); await m.waitForTimeout(900);
  await tile(m, 'qa-r9754-s', { template: 'casora_waschmaschine', entity: 'sensor.r9754_wm', name: 'Waschmaschine', variables: V }, 170, 62);
  await m.waitForTimeout(1200);
  const s = await seen(m, 'qa-r9754-s');
  await check('small phone tile: one line, nothing added', s.text.length === 0, s);
  await gone(m, 'qa-r9754-s');
  await tile(m, 'qa-r9754-l', { template: 'casora_waschmaschine', entity: 'sensor.r9754_wm', name: 'Waschmaschine', variables: { ...V, size: 'large' } }, 170, 132);
  await m.waitForTimeout(1200);
  const l = await seen(m, 'qa-r9754-l');
  if (SHOTS) await m.screenshot({ path: SHOTS + '/wm-phone.png', clip: { x: 0, y: 280, width: 230, height: 180 } });
  await check('large phone tile: the time left, inside it', l.text.join('|') === '5 Min. übrig' && l.inside && l.left && l.iconGap >= -4, l);
  await m.context().browser().close();
}
await finish();
