// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/55-alerts.js custom_components/casora/scripts/local/46-screensaver.js#context,html dashboards/casora/button_card_templates.json#casora_room,casora_mobile_weather,casora_popup_weather_warning
// Warnings and pollen banner (owner, 08.12.2026). A DWD warning (Sturmböen), NINA's copy of it and a NINA fire warning
// (HA 2026.11+ shape: the slot carries only `id`, the texts sit in diagnostic sensors of the region's device), plus DWD
// Pollenflug with Birke 3 and Gräser 2, Birke and Gräser picked in the settings. Expected (desktop and phone 393): one
// calm line on Home, „Sturmböen · bis … · +1 weitere“ and „Birke stark · Gräser mittel“; a tap opens the warning popup
// with Sturmböen once (sources DWD · NINA), the fire warning and the pollen section; the screensaver shows the line.
// Nothing due (all off, pollen low): no banner. Made up entities live only in the browser.
// Pictures: WARN_BANNER_BILDER=<folder>.
import fs from 'node:fs';
import { open, usePage, casoraDashboards, dashboard, check, need, finish, stable } from './lib.mjs';

const BILDER = process.env.WARN_BANNER_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && JSON.stringify(d.config).includes('"casora_room"'));
const phone = all.find((d) => d.mobile && JSON.stringify(d.config).includes('casora_mobile_weather'));
await need('Desktop- und Handy-Dashboard', desk && phone, all.map((d) => d.url));
const homeOf = (d) => { const v = (d.config.views || []); const i = v.findIndex((x) => x && x.path === 'home'); return i >= 0 ? 'home' : (v[0] && v[0].path) || 0; };

const scenario = (due) => {
  const now = Date.now(), iso = (h) => new Date(now + h * 3600000).toISOString();
  const entities = {}, states = {}, devices = {};
  const put = (id, state, attributes, reg) => {
    states[id] = { entity_id: id, state, attributes: attributes || {}, context: { id: 'qa' }, last_changed: iso(-1), last_updated: iso(-1) };
    if (reg) entities[id] = { entity_id: id, area_id: null, labels: [], entity_category: null, ...reg };
  };
  devices.qa_dwd = { id: 'qa_dwd', name: 'QA Warnregion', area_id: null, entry_type: 'service' };
  devices.qa_nina = { id: 'qa_nina', name: 'QA Teststadt', area_id: null, entry_type: 'service' };
  devices.qa_pf = { id: 'qa_pf', name: 'Pollenflug-Gefahrenindex', area_id: null, entry_type: 'service' };
  put('sensor.qa_warnregion_aktuelle_warnstufe', due ? '2' : '0', due ? {
    friendly_name: 'QA Warnregion Aktuelle Warnstufe', region_name: 'Teststadt', warning_count: 1, last_update: iso(-1),
    warning_1_name: 'STURMBÖEN', warning_1_level: 2, warning_1_headline: 'Amtliche WARNUNG vor STURMBÖEN',
    warning_1_description: 'Es treten Sturmböen mit Geschwindigkeiten um 70 km/h aus südwestlicher Richtung auf.',
    warning_1_instruction: 'Achte besonders auf herabstürzende Äste und Gegenstände.', warning_1_start: iso(-2), warning_1_end: iso(8) }
    : { friendly_name: 'QA Warnregion Aktuelle Warnstufe', region_name: 'Teststadt', warning_count: 0 },
  { platform: 'dwd_weather_warnings', translation_key: 'current_warning_level', device_id: 'qa_dwd' });
  const W = due ? {
    1: { headline: 'Amtliche WARNUNG vor STURMBÖEN', severity: 'moderate', sender: 'Deutscher Wetterdienst', start: iso(-1), expires: iso(8) },
    2: { headline: 'Gefahreninformation: Großbrand in Teststadt-Nord', severity: 'minor', sender: 'Leitstelle Teststadt', start: iso(-1) },
  } : {};
  for (let n = 1; n <= 3; n++) {
    put('binary_sensor.qa_teststadt_warnung_' + n, W[n] ? 'on' : 'off', W[n] ? { id: 'qa.' + n, device_class: 'safety', friendly_name: 'QA Teststadt Warnung ' + n }
      : { device_class: 'safety', friendly_name: 'QA Teststadt Warnung ' + n }, { platform: 'nina', translation_key: 'warning', device_id: 'qa_nina' });
    for (const k of ['headline', 'severity', 'sender', 'affected_areas', 'more_info_url']) {
      put('sensor.qa_teststadt_' + k + '_' + n, W[n] && W[n][k] ? W[n][k] : 'unknown', { friendly_name: 'QA Teststadt ' + k + ' ' + n },
        { platform: 'nina', translation_key: k, device_id: 'qa_nina', entity_category: 'diagnostic' });
    }
  }
  const pf = (name, v, t) => put('sensor.pollenflug_' + name.toLowerCase() + '_999', String(v), { friendly_name: 'Pollenflug ' + name + ' 999', state_tomorrow: t,
    state_today_desc: 'x', icon: 'mdi:flower-pollen' }, { platform: 'dwd_pollenflug', device_id: 'qa_pf' });
  pf('Birke', due ? 3 : 1, 2.5);
  pf('Graeser', due ? 2 : 0.5, 1);
  pf('Hasel', 1, 0.5);
  return { entities, devices, states };
};
const inject = (pg, due) => pg.evaluate(([sc, due]) => {
  const ha = document.querySelector('home-assistant');
  const merge = (obj) => {
    if (!obj) return obj;
    const o = { ...obj };
    if (obj.entities) o.entities = { ...obj.entities, ...sc.entities };
    if (obj.devices) o.devices = { ...obj.devices, ...sc.devices };
    if (obj.states) o.states = { ...obj.states, ...sc.states };
    return o;
  };
  const orig = ha.__qaWarnOrig || ha._updateHass;
  ha.__qaWarnOrig = orig;
  ha._updateHass = function (obj) { return orig.call(this, merge(obj)); };
  window.CASORA_SETTINGS = { ...(window.CASORA_SETTINGS || {}), alerts: { pollen: ['birch', 'grasses'] } };
  // nina.get_details does not exist for made up slots: its answer for the fire warning, as HA 2026.12 gives it.
  if (due && window.casoraAlerts) window.casoraAlerts._details['binary_sensor.qa_teststadt_warnung_2|qa.2'] = {
    headline: 'Gefahreninformation: Großbrand in Teststadt-Nord', description: 'Bei einem Großbrand im Gewerbegebiet Nord kommt es zu starker Rauchentwicklung.',
    recommended_actions: 'Halte Fenster und Türen geschlossen und schalte Lüftungen aus.', severity: 'Minor', sender: 'Leitstelle Teststadt',
    affected_areas: 'Teststadt', web: '', id: 'qa.2', sent: new Date().toISOString(), start: new Date(Date.now() - 3600000).toISOString(),
    expires: new Date(Date.now() + 5 * 3600000).toISOString() };
  const h = ha.hass;
  orig.call(ha, merge({ entities: h.entities, devices: h.devices, states: { ...h.states } }));
}, [scenario(due), due]);

// The banner as the page shows it: its visible text and where to tap.
const BANNER = () => {
  const b = window.__pierce('[data-casora-alerts]').find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0; });
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { text: b.textContent.replace(/\s+/g, ' ').trim(), x: r.x + Math.min(60, r.width / 2), y: r.y + r.height / 2, top: Math.round(r.top) };
};
const POPUP = () => {
  const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
  if (!p) return null;
  const parts = [];
  const walk = (n) => n.childNodes.forEach((c) => {
    if (c.nodeType === 3) { if (c.parentNode && c.parentNode.nodeName !== 'STYLE') parts.push(c.textContent); return; }
    if (c.nodeType !== 1 || c.nodeName === 'STYLE') return;
    if (c.shadowRoot) walk(c.shadowRoot);
    walk(c);
  });
  walk(p.shadowRoot);
  return parts.join(' ').replace(/\s+/g, ' ').slice(0, 6000);
};
const closePopup = async (pg) => {
  await pg.evaluate(() => window.__pierce('casora-popup').forEach((p) => p.hasAttribute('open') && p.close()));
  await pg.waitForTimeout(700);
};

const VIEWS = [
  ['desktop-hell', { width: 1440, height: 1000, scale: 1, dark: false }, desk, false],
  ['desktop-dunkel', { width: 1440, height: 1000, scale: 1, dark: true }, desk, false],
  ['handy-hell', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: false }, phone, true],
  ['handy-dunkel', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: true }, phone, true],
];
for (const [tag, o, d, mobile] of VIEWS) {
  const first = tag.endsWith('hell');
  const { page } = await open({ ...o, theme: 'Casora' });
  usePage(page);
  await dashboard(page, d.url + '/' + homeOf(d), 3);
  const file = (n) => BILDER + '/' + tag + '-' + n + '.png';
  await inject(page, true);
  const b = await stable(page, BANNER, null, { max: 25000, quiet: 800, until: (x) => !!x && /Birke/.test(x.text) && /Sturmböen/.test(x.text) });
  await check(tag + ': Banner zeigt „Sturmböen · bis … · +1 weitere“', !!b && /Sturmböen · bis .+ · \+1 weitere/.test(b.text), b);
  await check(tag + ': Banner zeigt „Birke stark · Gräser mittel“', !!b && /Birke stark · Gräser mittel/.test(b.text), b);
  if (mobile) await check(tag + ': Banner oben auf dem Handy', !!b && b.top < 330, b);
  await page.waitForTimeout(600);
  if (BILDER) await page.screenshot({ path: file('banner') });
  if (!b) { await page.context().browser().close().catch(() => {}); continue; }

  // The tap opens the warning popup: Sturmböen once with both sources, the fire warning, the pollen.
  if (mobile) await page.touchscreen.tap(b.x, b.y); else await page.mouse.click(b.x, b.y);
  const pop = await stable(page, POPUP, null, { max: 12000, quiet: 1200, until: (t) => !!t && /Pollenflug/.test(t) && /Großbrand/.test(t) });
  await check(tag + ': Popup zeigt Sturmböen genau einmal', !!pop && (pop.match(/WARNUNG vor STURMBÖEN/g) || []).length === 1, pop);
  await check(tag + ': Popup nennt beide Quellen (DWD · NINA)', !!pop && /(DWD · NINA|NINA · DWD)/.test(pop), pop);
  await check(tag + ': Popup zeigt die NINA-Warnung mit Text', !!pop && /Großbrand/.test(pop) && /Rauchentwicklung/.test(pop), pop);
  await check(tag + ': Popup zeigt Pollenflug mit Birke und Gräsern', !!pop && /Pollenflug/.test(pop) && /Birke/.test(pop) && /Gräser/.test(pop), pop);
  // The head's status line is the popup's own line (region, updated), not the NINA slot's state word „Unsicher“
  // (desktop: the line stood in a column at the bottom and was not lifted into the head).
  const head = await stable(page, () => {
    const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const hs = p && p.shadowRoot.querySelector('.header-status');
    return hs && !hs.hidden ? hs.textContent.replace(/\s+/g, ' ').trim() : '';
  }, null, { max: 6000, quiet: 1500 });
  await check(tag + ': Kopfzeile des Popups ohne „Unsicher“, mit Stand', !/Unsicher/.test(head) && /Heute|Teststadt|Gerade|Vor \d/.test(head), head);
  await page.waitForTimeout(BILDER ? 1600 : 200);
  if (BILDER) await page.screenshot({ path: file('popup') });
  if (BILDER && !mobile) {
    // The rest of the popup (pollen section) scrolled into view.
    await page.evaluate(() => { const p = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
      const s = p && window.__pierce('*', p.shadowRoot).find((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      if (s) s.scrollTop = s.scrollHeight; });
    await page.waitForTimeout(700);
    await page.screenshot({ path: file('popup-pollen') });
  }
  await closePopup(page);

  // The screensaver: one small line at the top.
  if (first || BILDER) {
    for (const kind of mobile ? ['himmel'] : ['himmel', 'wort']) {
      const line = await page.evaluate((k) => {
        const host = document.createElement('div');
        host.id = 'qa-saver';
        host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;';
        document.body.appendChild(host);
        window.__qaSaver = window._casoraSaver.mount(host, k, { context: () => ({ hass: document.querySelector('home-assistant').hass, vars: {} }) });
        const el = host.querySelector('.cs-alert');
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
      }, kind);
      await check(tag + ': Bildschirmschoner (' + kind + ') zeigt die Zeile', !!line && /Sturmböen/.test(line) && /Birke stark/.test(line), line);
      await page.waitForTimeout(900);
      if (BILDER) await page.screenshot({ path: file('schoner-' + kind) });
      await page.evaluate(() => { if (window.__qaSaver) window.__qaSaver.destroy(); const h = document.getElementById('qa-saver'); if (h) h.remove(); });
    }
  }

  // Nothing due: no banner.
  await inject(page, false);
  const none = await stable(page, BANNER, null, { max: 25000, quiet: 1200, until: (x) => x === null });
  await check(tag + ': nichts fällig = kein Banner', none === null, none);
  await page.waitForTimeout(600);
  if (BILDER) await page.screenshot({ path: file('nichts') });
  await page.context().browser().close().catch(() => {});
}

// The screensaver line keeps a clear distance above the clock or heading of every kind, and nothing is pushed out at
// the bottom (owner, 08.12.2026: it sat right on the big clock). Wall tablet sizes, landscape and portrait.
const GAP = 12;
for (const [w, h] of [[1280, 800], [1920, 1080], [800, 1280]]) {
  const { page } = await open({ width: w, height: h, scale: 1, dark: false, theme: 'Casora' });
  usePage(page);
  await dashboard(page, desk.url + '/' + homeOf(desk), 3);
  const kinds = await page.evaluate(() => window._casoraSaver.KINDS.map((k) => k.id));
  for (const k of kinds) {
    const m = await page.evaluate(async (k) => {
      const host = document.createElement('div');
      host.id = 'qa-saver';
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;';
      document.body.appendChild(host);
      const hass = document.querySelector('home-assistant').hass;
      const sv = window._casoraSaver.mount(host, k, { context: () => ({ hass, vars: {},
        alert: { text: 'Sturmböen · bis 17:00 · +1 weitere · Birke stark · Gräser mittel', hue: '#E08A5C' } }) });
      window.__qaSaver = sv;
      await new Promise((r) => setTimeout(r, 600));
      const a = host.querySelector('.cs-alert'), ab = a && a.getBoundingClientRect();
      const real = host.querySelector('.cs-sv') && host.querySelector('.cs-sv').dataset.kind;
      let gap = null, near = '', low = 0;
      host.querySelectorAll('.cs-sv *').forEach((e) => {
        if (!ab || e === a || a.contains(e) || (e.closest('svg') && e.tagName !== 'text')) return;
        if (!([...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || e.tagName === 'text')) return;
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height || getComputedStyle(e).visibility === 'hidden') return;
        low = Math.max(low, b.bottom);
        if (b.right < ab.left || b.left > ab.right) return;
        const g = Math.round(b.top - ab.bottom);
        if (gap === null || g < gap) { gap = g; near = e.textContent.trim().slice(0, 24); }
      });
      return { real, gap, near, low: Math.round(low), h: innerHeight };
    }, k);
    await check(`Schoner ${k} ${w}x${h}: Abstand Zeile–Inhalt ≥ ${GAP} px`, m.gap === null || m.gap >= GAP, m);
    await check(`Schoner ${k} ${w}x${h}: nichts unten abgeschnitten`, m.low <= m.h + 1, m);
    if (BILDER && ['himmel', 'linie', 'kalender', 'wort'].includes(k)) await page.screenshot({ path: BILDER + '/schoner-' + w + 'x' + h + '-' + k + '.png' });
    await page.evaluate(() => { if (window.__qaSaver) window.__qaSaver.destroy(); const x = document.getElementById('qa-saver'); if (x) x.remove(); });
  }
  await page.context().browser().close().catch(() => {});
}

await finish();
