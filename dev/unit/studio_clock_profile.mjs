// The Studio's clock times follow the profile's 12/24-hour setting, through the dashboard's clock rule
// (casora-time.js): saved toast, gas station request, live activity log, Rewind list and restore question,
// restore-draft question. German and Dutch with the default setting read 24 hours, as before.
//   node dev/unit/studio_clock_profile.mjs
// @deckt: custom_components/casora/panel/casora-panel.js#casoraShortTime,_offerDraft custom_components/casora/panel/casora-panel-b-mehr.js#_save custom_components/casora/panel/casora-panel-settings.js#_csFillTanken custom_components/casora/panel/casora-panel-live.js#logLine custom_components/casora/panel/casora-panel-versions.js#_cvSheet,_cvRestore
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadPanel } from './lib/testhaus.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const { P } = await loadPanel();
P._save = async () => true;   // the panel's save; the Studio module wraps it with the toast
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"').replace(/\bimport\((["'])/g, 'Promise.reject($1');
for (const m of ['b-mehr', 'settings', 'live', 'versions']) {
  new Function(fix(fs.readFileSync(new URL(`../../custom_components/casora/panel/casora-panel-${m}.js`, import.meta.url), 'utf8')))();
}
await new Promise((r) => setImmediate(r));

// A node that keeps its children and texts.
const node = () => ({ style: {}, dataset: {}, children: [], textContent: '', innerHTML: '', classList: { add() {}, toggle() {} },
  setAttribute() {}, appendChild(c) { this.children.push(c); return c; }, append(...c) { this.children.push(...c); },
  querySelector: () => node(), addEventListener() {} });
const all = (n) => [n.textContent, n.innerHTML, ...n.children.flatMap(all)].join(' ');
let hass;
globalThis.document = { createElement: node, querySelector: (s) => (s === 'home-assistant' ? { hass } : null) };

const AT = '2026-01-05T20:15:00Z';
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...a) { super(...(a.length ? a : [AT])); }
  static now() { return new RealDate(AT).getTime(); }
};

// The five places, each as the text the user reads.
const PLACES = {
  'saved toast': async () => {
    let sub = '';
    const me = Object.assign(Object.create(P), { _hass: hass, classList: { contains: (c) => c === 'bmode' },
      _mChanges: () => ['x'], _bToast: (_, o) => { sub = o.sub; } });
    await me._save();
    return [sub];
  },
  'gas station request': async () => {
    const me = Object.create(P);
    me._hass = hass;
    me._cs = { tk: { source: 'fuel_prices', fuel_prices: {}, status: { at: AT, ok: true, count: 3 }, cars: [] }, F: { radius: 5, cars: {} } };
    me._flowGroup = (h) => h;
    me._flowRow = () => ({ row: node() });
    const host = node();
    me._csFillTanken(host);
    return [all(host)];
  },
  'live activity log': async () => [window.__casoraStudioLive.logLine({ time: AT, title: 'W', phase: 'run' }, hass).time],
  'Rewind list and restore question': async () => {
    const body = node();
    let asked = '';
    const me = Object.assign(Object.create(P), {
      _hass: { ...hass, callWS: async () => ({ versions: [{ id: 'v1', ts: AT }, { id: 'v2', ts: AT, pinned: true, name: 'P' }] }) },
      _flowScreen: () => ({ body }), _cvShow() {}, _cvLossFor: async () => null, shadowRoot: { getElementById: () => true }, _flowCancel() {},
      _ask: async (q) => { asked = q.message; return false; },
    });
    await me._cvSheet();
    await me._cvRestore({ id: 'v1', ts: AT });
    // Two rows: a pinned one (weekday, date and time) and a plain one (time only), then the question.
    const rows = all(body).split('<').join(' <');
    return [rows, asked];
  },
  'restore-draft question': async () => {
    let title = '';
    const me = Object.assign(Object.create(P), { _hass: hass, _stateUrl: 'casora', _state: {},
      _readDraft: () => ({ at: AT, base: 'b', s: [1, 2, 3, 4] }), _draftBase: () => 'b', _dropDraft() {},
      _ask: async (q) => { title = q.title; return null; } });
    await me._offerDraft().catch(() => {});
    return [title];
  },
};

const check = async (language, time_format, want, not) => {
  hass = { language, locale: { language, time_format, time_zone: 'server' }, config: { time_zone: 'UTC' }, states: {} };
  window.casoraLocale = () => language;
  for (const [name, read] of Object.entries(PLACES)) {
    for (const text of await read()) {
      assert.ok(text.includes(want), `${name}, ${language} ${time_format}: ${want} in "${text}"`);
      if (not) assert.ok(!text.includes(not), `${name}, ${language} ${time_format}: no ${not} in "${text}"`);
    }
  }
};
await check('en', '24', '20:15', 'PM');
await check('en', '12', '8:15 PM', '08:15 PM');
await check('de', 'language', '20:15', 'PM');
await check('nl', 'language', '20:15', 'PM');

// Without casora-time.js (failed load) the times show the device's time, as before.
for (const k of Object.keys(loadSaverClock({}))) delete window[k];
window.casoraImportScript = () => Promise.reject(new Error('offline'));
await window.__casoraPanelInternals.casoraTimeReady();
assert.equal(window.casoraShortTime(AT, hass), new RealDate(AT).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
console.log('ok studio_clock_profile');
