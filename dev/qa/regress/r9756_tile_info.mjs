// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/casora-core.js#casora-turn,casoraTurnHtml,casoraTileInfo custom_components/casora/scripts/local/02-devices.js#L.face,D.tileHtml
// "Details on running tiles" (tile_info): one line that takes turns (default), several lines, the state only; also on a
// small phone tile, and with reduced motion. CASORA_SHOTS=<dir>: writes pictures.
import { open, casoraDashboard, dashboard, check, need, finish, fakeStates } from './lib.mjs';

const SHOTS = process.env.CASORA_SHOTS || '';
const dash = await casoraDashboard((d) => !d.mobile), phone = dash && dash.phone;
await need('Casora desktop dashboard', dash);
const S = (state, attributes = {}) => ({ state, attributes });
const ST = { 'sensor.r9756_dw': S('run', { friendly_name: 'QA Geschirrspüler' }), 'sensor.r9756_prog': S('dishcare_dishwasher_program_eco_50'), 'sensor.r9756_rest': S('80', { unit_of_measurement: 'min' }) };
const V = { appliance_state: 'sensor.r9756_dw', entity_program: 'sensor.r9756_prog', appliance_remaining: 'sensor.r9756_rest' };
const TURN = { ...V, tile_info: 'turn' };   // said on the tile: the dashboard may be set to something else
const put = (page, list) => page.evaluate(async (list) => {
  const ha = document.querySelector('home-assistant'), hp = await window.loadCardHelpers();
  for (const [cls, variables, x, y, w, h] of list) {
    const el = hp.createCardElement({ type: 'custom:button-card', template: 'casora_geschirrspueler', entity: 'sensor.r9756_dw', name: 'Geschirrspüler', variables });
    el.classList.add(cls); el.hass = ha.hass; el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:99990;`;
    ha.shadowRoot.appendChild(el);
    const t = setInterval(() => { if (!el.isConnected) clearInterval(t); else if (el.hass !== ha.hass) el.hass = ha.hass; }, 200);
  }
}, list);
const read = (page, cls) => page.evaluate((s) => {
  const el = window.__pierce('.' + s)[0], sr = el.shadowRoot, card = sr.querySelector('ha-card').getBoundingClientRect(), turn = sr.querySelector('casora-turn');
  const all = [...sr.querySelectorAll('.casora-turn-i')], seen = all.filter((x) => getComputedStyle(x).opacity > 0.5), r = turn && turn.getBoundingClientRect();
  return { n: all.length, seen: seen.map((x) => { const f = x.querySelector('.sf-f'), s = x.querySelector('.sf-s'); return (s && s.style.display !== 'none' ? s : f || x).textContent; }), lines: [...sr.querySelectorAll('.casora-tile-run')].map((x) => x.textContent), state: sr.querySelector('#state').textContent.trim(),
    cut: all.map((x) => { const f = x.querySelector('casora-statefit') || x, s = x.querySelector('.sf-s > span'); return Math.max(f.scrollWidth - f.clientWidth, s && s.offsetParent !== null ? s.scrollWidth - s.clientWidth : 0); }), height: r && Math.round(r.height), inside: !r || (r.bottom <= card.bottom && r.right <= card.right && r.left >= card.left) };
}, cls);
// Watches a whole round (4 lines of 4 s) and returns what was readable, in order.
const round = async (page, cls) => {
  const out = [];
  for (let i = 0; i < 90; i++) { const s = (await read(page, cls)).seen; if (s.length > 1) out.push('TWO: ' + s.join('+')); else if (s[0] && out[out.length - 1] !== s[0]) out.push(s[0]); await page.waitForTimeout(200); }
  return out;
};
const four = (seq) => ['Läuft', /Eco/, /^1:20 Std\.( übrig)?$/, /^(Fertig um|bis) /].every((w) => seq.some((x) => (w.test ? w.test(x) : w === x))) && !seq.some((x) => /^TWO/.test(x));

const { page } = await open({ width: 1280, height: 900, theme: 'Casora', dark: false });
await dashboard(page, dash.url, 2);
await fakeStates(page, ST, { sticky: true });
await put(page, [['qa-one', { ...V, tile_info: 'one' }, 260, 300, 200, 200], ['qa-lines', { ...V, tile_info: 'lines' }, 480, 300, 200, 200], ['qa-turn', TURN, 700, 300, 200, 200]]);
await page.waitForTimeout(1500);
const one = await read(page, 'qa-one'), lines = await read(page, 'qa-lines'), turn = await read(page, 'qa-turn');
await check('one: the state only', one.n === 0 && one.lines.length === 0 && one.state === 'Läuft', one);
await check('lines: three lines under the state', lines.n === 0 && lines.lines.length === 3, lines);
await check('turn: four texts take turns in one line, inside the tile, none cut', turn.n === 4 && turn.lines.length === 0 && turn.inside && turn.height < 30 && turn.cut.every((x) => x <= 0), turn);
if (SHOTS) for (let i = 0; i < 4; i++) { await page.waitForTimeout(4000 - (Date.now() % 4000) + 900); await page.screenshot({ path: `${SHOTS}/desk-${i}.png`, clip: { x: 240, y: 280, width: 680, height: 240 } }); }
const seq = await round(page, 'qa-turn');
await check('all four come up, never two at once', four(seq), seq);
await fakeStates(page, { 'sensor.r9756_dw': S('actionrequired') }, { sticky: true }); await page.waitForTimeout(1200);
const help = await read(page, 'qa-turn');
await check('in need of help: the state stands still', help.n === 0 && help.state === 'Eingriff nötig', help);

if (phone) {
  const m = (await open({ mobile: true, width: 393, height: 852, theme: 'Casora', dark: false })).page;
  await m.emulateMedia({ reducedMotion: 'reduce' });
  await dashboard(m, phone.url);
  await fakeStates(m, ST, { sticky: true });
  await put(m, [['qa-small', TURN, 20, 300, 170, 62], ['qa-large', { ...TURN, size: 'large' }, 203, 300, 170, 132]]);
  await m.waitForTimeout(1500);
  const s = await read(m, 'qa-small'), l = await read(m, 'qa-large');
  await check('phone: small and large tile take turns too, inside', s.n === 4 && s.inside && s.cut.every((x) => x <= 0) && l.n === 4 && l.inside, { s, l });
  if (SHOTS) for (let i = 0; i < 4; i++) { await m.waitForTimeout(4000 - (Date.now() % 4000) + 900); await m.screenshot({ path: `${SHOTS}/phone-${i}.png`, clip: { x: 0, y: 280, width: 393, height: 170 } }); }
  const ms = await round(m, 'qa-small');
  await check('phone, reduced motion: all four, without fading', four(ms) && await m.evaluate(() => [...window.__pierce('.qa-small')[0].shadowRoot.querySelectorAll('.casora-turn-i')].every((x) => x.style.transition.startsWith('none'))), ms);
  await m.context().browser().close();
}
await finish();
