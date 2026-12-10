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
// Second part, the reporter's kind of house: grid, two solar inputs and two batteries (power as two sensors each)
// only in HA's energy settings, Home with its house sensor, no solar or battery field on the tile. While the popup
// is open (phone, Casora, dark): the house sensor unavailable, unknown and gone, one battery, one solar input and the
// grid without a value: the stage stays live, the number and the circles follow; the house and the grid gone: a dash,
// still live; every sensor gone: a dash and inert as before (the whole plant offline, no „0 W“ as the number); back
// again: live with the values of now (no values of the flow's first build); the solar and the battery circle open
// their pages with both systems; opened while the house sensor is unavailable: live at once. Then the same in short
// as a dialog on the desktop (WebKit, Casora Glas, light).
// The sensors exist only in the browser (invented ids), HA's energy settings are answered in the browser, nothing is
// saved.
import fs from 'node:fs';
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish, stable, usePage } from './lib.mjs';

const dash = await casoraDashboard((d) => (d.config.views || []).length > 1);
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

// ── The reporter's kind of house: everything from HA's energy settings ────────
const P = (v, name) => ({ state: String(v), attributes: { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement', friendly_name: name } });
const PCT = (v, name) => ({ state: String(v), attributes: { unit_of_measurement: '%', device_class: 'battery', friendly_name: name } });
const HOUSE = 'sensor.qa_r9736_house', GRID = 'sensor.qa_r9736_grid_power', net = (k) => 'sensor.qa_r9736_' + k + '_net';
// HA's answer for a battery set up with two sensors: power_config names them, stat_rate is HA's own net sensor
// (discharge minus charge, see dev/unit/energy_two_sensor_battery.mjs).
const PREFS = { energy_sources: [
  { type: 'grid', stat_energy_from: 'sensor.qa_r9736_import', stat_energy_to: 'sensor.qa_r9736_export', stat_rate: GRID },
  ...['a', 'b'].map((k) => ({ type: 'solar', stat_energy_from: 'sensor.qa_r9736_' + k + '_pv', stat_rate: 'sensor.qa_r9736_' + k + '_in' })),
  ...['a', 'b'].map((k) => ({ type: 'battery', stat_energy_from: 'sensor.qa_r9736_' + k + '_dis', stat_energy_to: 'sensor.qa_r9736_' + k + '_chg',
    stat_soc: 'sensor.qa_r9736_' + k + '_pct', name: 'Speicher ' + k.toUpperCase(),
    power_config: { stat_rate_from: 'sensor.qa_r9736_' + k + '_out', stat_rate_to: 'sensor.qa_r9736_' + k + '_load' }, stat_rate: net(k) })),
] };
// The reporter's picture: 244 W from the grid to the house, 145 W solar into the batteries.
const BASE = {
  [HOUSE]: P(244, 'Hausverbrauch'), [GRID]: P(244, 'Netz Leistung'),
  'sensor.qa_r9736_a_in': P(100, 'Speicher A Solar'), 'sensor.qa_r9736_b_in': P(45, 'Speicher B Solar'),
  'sensor.qa_r9736_a_out': P(0, 'Speicher A Entladen'), 'sensor.qa_r9736_a_load': P(100, 'Speicher A Laden'),
  'sensor.qa_r9736_b_out': P(0, 'Speicher B Entladen'), 'sensor.qa_r9736_b_load': P(45, 'Speicher B Laden'),
  [net('a')]: P(-100, 'Speicher A Leistung'), [net('b')]: P(-45, 'Speicher B Leistung'),
  'sensor.qa_r9736_a_pct': PCT(20, 'Speicher A Ladestand'), 'sensor.qa_r9736_b_pct': PCT(24, 'Speicher B Ladestand'),
};
const dead = (ids, st = 'unavailable') => Object.fromEntries([].concat(ids).map((id) => [id, { ...BASE[id], state: st }]));
const TPL = process.env.CASORA_LOCAL ? (() => {
  const all = JSON.parse(fs.readFileSync(new URL('../../../custom_components/casora/panel/casora-templates.json', import.meta.url), 'utf8'));
  const B = all.templates || all;
  return Object.fromEntries(['casora_popup_energy', 'casora_badge_energy_group', 'casora_badge_energy', 'casora_mobile_filter_badges'].filter((k) => B[k]).map((k) => [k, B[k]]));
})() : null;
// Browser side (as r353): answer energy/get_prefs and set Home's energy fields in the dashboard config as it arrives.
const INIT = () => {
  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem('qa_r9736') || 'null'); } catch (e) { cfg = null; }
  if (!cfg) return;
  const WS = window.WebSocket, pend = new Map(), done = new WeakMap();
  const setVars = (V) => {
    Object.keys(V).forEach((k) => { if (/^energy_|^casora_energy_/.test(k) && k !== 'energy_title') delete V[k]; });
    Object.assign(V, cfg.vars, { show_energy: true });
  };
  const patch = (c, type) => {
    if (type === 'phone') { if (c && c.home) setVars(c.home); return; }
    if (cfg.tpl && c && c.button_card_templates) Object.assign(c.button_card_templates, cfg.tpl);
    const walk = (x, vi) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach((y) => walk(y, vi)); return; }
      if ([].concat(x.template || []).includes('casora_room') && x.variables && vi === 0) setVars(x.variables);
      Object.keys(x).forEach((k) => walk(x[k], vi));
    };
    ((c && c.views) || []).forEach((v, i) => walk(v, i));
  };
  const fix = (m) => {
    if (m && m.type === 'result' && pend.has(m.id)) { const t = pend.get(m.id); pend.delete(m.id); if (m.success) patch(m.result, t); }
    return m;
  };
  window.WebSocket = class extends WS {
    addEventListener(t, fn, o) {
      if (t !== 'message') return super.addEventListener(t, fn, o);
      // Every listener gets the same event: rewrite it once.
      return super.addEventListener(t, (ev) => {
        if (!done.has(ev)) {
          let d = null; try { d = JSON.parse(ev.data); } catch (e) { d = null; }
          done.set(ev, d == null ? ev : new MessageEvent('message', { data: JSON.stringify(Array.isArray(d) ? d.map(fix) : fix(d)) }));
        }
        return fn.call(this, done.get(ev));
      }, o);
    }
    send(d) {
      if (typeof d === 'string' && d.indexOf('"energy/get_prefs"') > -1) {
        const m = JSON.parse(d);
        setTimeout(() => this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ id: m.id, type: 'result', success: true, result: cfg.prefs }) })), 0);
        return;
      }
      if (typeof d === 'string' && d.indexOf('"lovelace/config"') > -1) { try { pend.set(JSON.parse(d).id, 'config'); } catch (e) { /* plain */ } }
      if (typeof d === 'string' && d.indexOf('"casora/phone_room_badges"') > -1) { try { pend.set(JSON.parse(d).id, 'phone'); } catch (e) { /* plain */ } }
      return super.send(d);
    }
  };
};
const BADGE = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_badge_energy_group') && x.getBoundingClientRect().width > 0);
  if (!b) return null;
  // The phone's badge row scrolls sideways: bring the badge into view first.
  b.scrollIntoView({ block: 'nearest', inline: 'center' });
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
// The open popup: its stage, the flow's circles (text, whether a finger meets them), the lines with dots, head, rows.
const POP = () => {
  const pop = window.__pierce('casora-popup').find((p) => p.hasAttribute('open'));
  if (!pop) return null;
  const box = window.__pierce('[data-casora-kind="e1"]', pop.shadowRoot)[0];
  const st = box ? box.closest('.hui-stage') : null;
  const s = window.casoraPopup && window.casoraPopup.surface, hs = s && s.querySelector('.header-status'), ht = s && s.querySelector('.header-title');
  const out = { title: ht ? ht.textContent.trim() : '', head: hs ? hs.textContent.replace(/\s+/g, ' ').trim() : '', flow: !!box, nodes: {}, at: {}, met: true, dots: [] };
  if (st) { const cs = getComputedStyle(st), n = st.querySelector('.hui-st-n'), u = st.querySelector('.hui-st-u');
    Object.assign(out, { na: st.classList.contains('na'), opacity: cs.opacity, number: ((n ? n.textContent : '') + ' ' + (u ? u.textContent : '')).trim() }); }
  if (box) {
    box.querySelectorAll('[data-e1-node]').forEach((n) => {
      const k = n.getAttribute('data-e1-node'), r = n.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      out.nodes[k] = [...n.querySelectorAll('[data-e1-v], [data-e1-s], [data-e1-l]')].map((e) => e.textContent.replace(/[\u00a0\u202f]/g, ' ').trim()).filter(Boolean).join(' · ');
      out.at[k] = { x, y };
      let hit = document.elementFromPoint(x, y);
      for (let i = 0; i < 12 && hit && hit.shadowRoot; i++) { const inner = hit.shadowRoot.elementFromPoint(x, y); if (!inner || inner === hit) break; hit = inner; }
      if (!(hit && hit.closest('[data-e1-node]') === n)) out.met = false;
    });
    box.querySelectorAll('[data-e1-dot]').forEach((d) => { if (getComputedStyle(d).opacity === '1') out.dots.push(d.getAttribute('data-e1-dot')); });
  }
  out.rows = window.__pierce('.hui-row', pop.shadowRoot).filter((e) => e.getBoundingClientRect().width > 0).map((r) => r.innerText.replace(/\s+/g, ' ').trim()).slice(0, 6);
  return out;
};
const live = (v) => !!v && v.flow && !v.na && v.opacity === '1' && v.met;

async function house(tag, o, full) {
  const { page, browser, context } = await open(o);
  usePage(page);
  await context.addInitScript(INIT);
  await page.goto(new URL('/' + dash.url + '/0', process.env.CASORA_URL || 'http://localhost:8124').href);
  // casoraPhoneRoom keeps the last answer in localStorage: start without it.
  await page.evaluate((c) => { Object.keys(localStorage).filter((k) => k.indexOf('casora.phoneRooms.') === 0).forEach((k) => localStorage.removeItem(k));
    localStorage.setItem('qa_r9736', JSON.stringify(c)); }, { prefs: PREFS, vars: { energy_power_entity: HOUSE }, tpl: TPL });
  await dashboard(page, dash.url + '/0?qa=' + Date.now(), 3);
  // Hide the test house's own energy devices (auto-detected battery fields of the energy popup).
  const hide = await page.evaluate(() => Object.keys(document.querySelector('home-assistant').hass.states).filter((id) => /solarbank|system_home|iometer|smart_meter/.test(id)));
  await fakeStates(page, { ...Object.fromEntries(hide.map((id) => [id, null])), ...BASE }, { sticky: true });
  await page.evaluate(async () => { const h = document.querySelector('home-assistant').hass; if (window.casoraEnergyPrefs) await window.casoraEnergyPrefs.load(h, true); });
  const tap = (pt) => (o.mobile ? page.touchscreen.tap(pt.x, pt.y) : page.mouse.click(pt.x, pt.y));
  const openPopup = async () => {
    const b = await stable(page, BADGE, null, { max: 8000, quiet: 600 });
    if (!b) return null;
    await tap(b);
    return stable(page, POP, null, { max: 12000, quiet: 1200 });
  };
  // A state of the house while the popup is open, read once it shows `until`.
  const now = async (patch, until) => {
    await fakeStates(page, { ...BASE, ...patch }, { sticky: true });
    return stable(page, POP, null, { max: 8000, quiet: 900, until: (x) => !!x && until(x) });
  };
  const N = (v, k) => (v && v.nodes && v.nodes[k]) || '';

  const first = await openPopup();
  await need(tag + ': the energy popup with the flow from HA\'s energy settings (two solar inputs, two batteries, grid)',
    first && first.flow && first.number === '244 W' && N(first, 'solar').includes('145 W') && N(first, 'battery').includes('22 %') && N(first, 'grid').includes('244 W'), first);
  await check(tag + ': before, the stage is live', live(first), first);

  for (const [word, patch, w] of [['unavailable', dead(HOUSE), 260], ['unknown', dead(HOUSE, 'unknown'), 275], ['gone', { [HOUSE]: null }, 290]].slice(0, full ? 3 : 1)) {
    // The grid moves on, so the number has to follow the flow.
    const v = await now({ ...patch, [GRID]: P(w, 'Netz Leistung') }, (x) => x.number === w + ' W' && N(x, 'home').includes(w + ' W'));
    await check(tag + ': house sensor ' + word + ': the stage is live (not dimmed, the circles take taps)', live(v), v);
    await check(tag + ': house sensor ' + word + ': number and house circle ' + w + ' W', v && v.number === w + ' W' && N(v, 'home').includes(w + ' W') && N(v, 'grid').includes(w + ' W'), v);
  }
  let v = null;
  if (full) {
    v = await now({ ...dead(HOUSE), ...dead([net('a'), 'sensor.qa_r9736_a_out', 'sensor.qa_r9736_a_load', 'sensor.qa_r9736_a_pct']) }, (x) => N(x, 'battery').includes('24 %') && x.number === '344 W');
    // (The flow's house is what its sensors add up to: without battery A's 100 W of charging that is 344 W.)
    await check(tag + ': house sensor and battery A unavailable: live, the battery circle shows battery B (24 %, 45 W), the number is the house circle\'s',
      live(v) && N(v, 'battery').includes('24 %') && N(v, 'battery').includes('45 W') && v.number === '344 W' && N(v, 'home').startsWith('344 W'), v);
    v = await now({ ...dead(HOUSE), ...dead('sensor.qa_r9736_a_in') }, (x) => N(x, 'solar').startsWith('45 W') && x.number === '144 W');
    await check(tag + ': house sensor and solar input A unavailable: live, solar 45 W, the number is the house circle\'s',
      live(v) && N(v, 'solar').startsWith('45 W') && v.number === '144 W' && N(v, 'home').startsWith('144 W'), v);
    v = await now(dead(GRID), (x) => N(x, 'grid').includes('Offline'));
    await check(tag + ': grid sensor unavailable: live, the grid circle says Offline, the house keeps its 244 W', live(v) && N(v, 'grid').includes('Offline') && v.number === '244 W', v);
    v = await now(dead([HOUSE, GRID]), (x) => x.number === '—');
    await check(tag + ': house and grid sensor unavailable: live, the number is a dash (the house is not known without the grid)',
      live(v) && v.number === '—' && N(v, 'solar').includes('145 W'), v);
  }
  // Every sensor gone (the whole plant offline): as before a dash and inert, the head says so; no dots.
  v = await now(dead(Object.keys(BASE)), (x) => x.na && x.number === '—');
  await check(tag + ': every sensor unavailable: a dash and the stage inert (dimmed), head „Offline“, no dots, the grid circle says Offline',
    v && v.flow && v.na && v.opacity === '0.5' && v.number === '—' && v.head.includes('Offline') && !v.dots.length && N(v, 'grid').includes('Offline'), v);
  // Back, with other values than at the first build; then the house sensor drops out once more.
  v = await now({ [HOUSE]: P(310, 'Hausverbrauch'), [GRID]: P(310, 'Netz Leistung'), 'sensor.qa_r9736_a_in': P(130, 'Speicher A Solar') },
    (x) => !x.na && x.number === '310 W' && N(x, 'grid').includes('310 W'));
  await check(tag + ': all back: live with the values of now (310 W, solar 175 W), none of the first build',
    live(v) && v.number === '310 W' && N(v, 'home').includes('310 W') && N(v, 'grid').includes('310 W') && N(v, 'solar').includes('175 W'), v);
  v = await now({ ...dead(HOUSE), [GRID]: P(520, 'Netz Leistung') }, (x) => x.number === '520 W' && N(x, 'grid').includes('520 W'));
  await check(tag + ': house sensor unavailable again: live, number and circles 520 W', live(v) && v.number === '520 W' && N(v, 'home').includes('520 W') && N(v, 'grid').includes('520 W'), v);

  if (full) {
    // The circles open the pages of both systems (house sensor still unavailable).
    for (const [k, title, rows] of [['solar', 'Solar', [['A', '100 W'], ['B', '45 W']]], ['battery', 'Akku', [['A', '100 W'], ['B', '45 W']]]]) {
      await page.evaluate(() => window.casoraPopup && window.casoraPopup.close());
      await page.waitForTimeout(600);
      await fakeStates(page, { ...BASE, ...dead(HOUSE) }, { sticky: true });
      const p0 = await openPopup();
      if (!(await check(tag + ': opened while the house sensor is unavailable: live at once, number 244 W', live(p0) && p0.number === '244 W', p0))) continue;
      await tap(p0.at[k]);
      const hit = (p, label) => p && p.rows.find((r) => r === label || r.startsWith(label + ' '));
      const pg = await stable(page, POP, null, { max: 8000, quiet: 700, until: (x) => !!x && x.title === title && rows.every(([l]) => hit(x, l)) });
      await check(tag + ': the ' + k + ' circle opens the page „' + title + '“ with both systems',
        pg && pg.title === title && rows.every(([l, w]) => (hit(pg, l) || '').includes(w)), pg && { title: pg.title, rows: pg.rows });
    }
  }
  await browser.close();
}
await house('Settings house, Chromium phone', { width: 375, height: 667, mobile: true, scale: 2 }, true);
await house('Settings house, WebKit desktop, Casora Glas light', { width: 1440, height: 900, safari: true, theme: 'Casora Glas', dark: false }, false);
await finish();
