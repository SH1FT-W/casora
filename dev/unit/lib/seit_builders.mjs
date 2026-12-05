// Runs every builder of an absolute "Seit HH:MM" text (and its date form for an older day) on its own, so one table can
// drive them all: the alarm status line, person, pet, lock, smart meter, goals (measure page), heating, and the
// media, switch and contacts popup templates. Shared by the Display zone tests (ADR 0019: run the modules, no new regex).
//
//   const { seit, clock } = loadSeitBuilders();   // before it, set process.env.TZ (the "browser zone")
//   clock.now = Date.UTC(...); clock.hass = { locale: { time_zone: 'server' }, config: { time_zone: 'Europe/Amsterdam' } };
//   seit.lock(Date.parse(...))                    // → "22:14", "gestern 22:14" or "04.12."
//
// seit.<name>(ms) returns the text of an event at ms as the screen says it with the clock standing at clock.now, or
// null when the builder says nothing. clock.locale is the UI language (default de-DE). clock.hass is what the root element's hass answers (the Display zone is read from it).
import fs from 'node:fs';
import { timeSource } from './core_clock.mjs';

const SCRIPTS = new URL('../../../custom_components/casora/scripts/', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, SCRIPTS), 'utf8');
const TEMPLATES = JSON.parse(fs.readFileSync(new URL('../../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));

// A stand-in that accepts any call and any property, answers an empty string when printed (for the parts of a popup a test does not look at).
const sink = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : sink()), apply: () => sink() });

export function loadSeitBuilders() {
  const clock = { now: 0, hass: null, locale: 'de-DE' };
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(clock.now); }
    static now() { return clock.now; }
  }
  const root = { querySelector: (q) => (q === 'home-assistant' ? { get hass() { return clock.hass; } } : null), addEventListener() {} };
  const win = { casoraLocale: () => clock.locale, casoraTr: (s) => s, addEventListener() {}, innerWidth: 1200 };
  new Function('window', 'document', timeSource)(win, root);   // casora-time.js, reading the root hass from clock.hass
  const run = (file, ...extra) => new Function('window', 'document', 'Date', 'customElements', read(file))(win, root, FakeDate, undefined, ...extra);
  const runLocal = (file) => { try { run('local/' + file); } catch (e) { if (!/00-finder|07-weich/.test(file)) throw e; } };   // 07: the rest needs a DOM
  run('casora-chart.js');
  ['00-finder.js', '07-weich-spezial.js', '13-schloss.js', '15-person.js', '26-haustier.js', '18-ziele.js', '48-energie-verlauf.js', '50-smart-meter.js', '51-smart-heating.js'].forEach(runLocal);
  const PET = win._casoraPet, AL = win._casoraAlarmSoft, P = win._casoraPerson, L = win._casoraLockView, Z = win._casoraZiele, SM = win._casoraSmartMeter, S = win._casoraShc;

  // Capture what the builders hand to the UI kit.
  const got = { lines: [], stages: [], rows: [] };
  const ui = {
    line: (main, rest) => { got.lines.push([main, rest]); return ''; },
    stage: (kind, o) => { got.stages.push(o); return ''; },
    v3: () => true, esc: (t) => String(t), soft: () => true, tokens: {},
    row: new Proxy({}, { get: (t, k) => (k === 'next' ? (o) => { got.rows.push(o); return ''; } : sink()) }),
  };
  win._casoraUI = new Proxy(ui, { get: (t, k) => (k in t ? t[k] : sink()) });
  const lastLine = () => got.lines.splice(0).pop();

  // Template popups: the code between [[[ and ]]], run like button-card does, against stubs.
  const body = (s) => s.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  // Compiled once per source text (a difference test runs a template thousands of times).
  const cache = new Map();
  const compiled = (src) => { if (!cache.has(src)) cache.set(src, new Function('states', 'entity', 'user', 'hass', 'variables', 'html', 'Date', 'window', 'document', body(src))); return cache.get(src); };
  // Runs a popup's content, then the [[[ ]]] templates it hands to its nested cards (button-card evaluates those later,
  // with the card's own variables).
  const popup = (name, { entity = null, states = {}, hass = {}, variables = {} } = {}) => {
    const evalTpl = (src, vars) => compiled(src)(states, entity, {}, hass, vars, undefined, FakeDate, win, root);
    const walk = (val, vars, depth) => {
      if (depth > 6 || val == null) return;
      if (typeof val === 'string') { if (/^\s*\[\[\[/.test(val)) walk(evalTpl(val, vars), vars, depth + 1); return; }
      if (typeof val !== 'object') return;
      const v = val.variables && typeof val.variables === 'object' ? val.variables : vars;
      Object.values(val).forEach((x) => walk(x, v, depth + 1));
    };
    walk(TEMPLATES[name].tap_action.casora_popup.content, variables, 0);
  };
  const iso = (ms) => new Date(ms).toISOString();
  const ago = (ms) => (clock.now - ms) / 60000;

  const seit = {
    alarm: (ms) => AL.since(iso(ms), new FakeDate(clock.now)),
    person: (ms) => P.when(ms, clock.now),
    lock: (ms) => L.when(ms),
    heatWhen: (ms) => S.when(iso(ms), new FakeDate(clock.now)),
    heatUntil: (ms) => S.until(iso(ms), new FakeDate(clock.now)),
    // The meter's status line says "vor n Min." under an hour: only the absolute form counts here.
    meter: (ms) => {
      const states = { 'sensor.meter_a_1': { state: '4.1', last_updated: iso(ms), last_changed: iso(ms), attributes: { friendly_name: 'Meter Electricity Consumption', device_class: 'energy', unit_of_measurement: 'kWh', state_class: 'total_increasing' } } };
      const hass = { states, entities: { 'sensor.meter_a_1': { entity_id: 'sensor.meter_a_1', platform: 'hildebrand_glow' } }, devices: {} };
      SM.sec('hero', { id: 'sensor.meter_a_1', vars: {} }, states, hass, null);
      const [, rest] = lastLine();
      return rest[0] || null;
    },
    // The measure page of a text sensor: the status line says "seit …".
    goals: (ms) => {
      const states = { 'sensor.mode': { entity_id: 'sensor.mode', state: 'eco', last_changed: iso(ms), attributes: { friendly_name: 'Mode', options: ['eco', 'comfort'] } } };
      Z.history = () => [];
      Z.sec('m_hero', 'sensor.mode', '24h', states, { states, entities: {}, devices: {}, language: 'de' }, null);
      return lastLine()[1][0] || null;
    },
    // The pet popup's status line ("Seit …") comes from the person module's P.when.
    pet: (ms) => {
      const id = 'device_tracker.tracker_a';
      const states = { [id]: { entity_id: id, state: 'home', last_changed: iso(ms), attributes: { latitude: 50, longitude: 8, source_type: 'gps' } } };
      PET.sec('line', { tracker: id }, states, { states, entities: {}, devices: {} }, null);
      return lastLine()[0];
    },
    person_hero: (ms) => {
      const states = { 'person.someone': { entity_id: 'person.someone', state: 'home', last_changed: iso(ms), attributes: { friendly_name: 'Someone' } } };
      P.sec('hero', 'person.someone', states, { states, entities: {}, devices: {} }, null);
      return lastLine()[1][0];
    },
    media: (ms) => {
      const entity = { entity_id: 'sensor.game_account', state: 'online', last_changed: iso(ms), attributes: { friendly_name: 'Account' } };
      popup('casora_media', { entity, states: { [entity.entity_id]: entity }, hass: { states: { [entity.entity_id]: entity }, entities: {}, devices: {} }, variables: { v3: true, game: 'Game' } });
      const html = got.stages.splice(0).pop().controls;
      return (html.match(/Account(?: · [^<]*?)? · (seit [^<]*)</) || [])[1] || null;
    },
    switchRow: (ms) => {
      const entity = { entity_id: 'switch.lamp', state: 'on', last_changed: iso(ms), attributes: { friendly_name: 'Lamp' } };
      const states = { [entity.entity_id]: entity };
      popup('casora_switch', { entity, states, hass: { states, entities: {}, devices: {}, language: 'de' }, variables: {} });
      const row = got.rows.splice(0).find((r) => r.icon === 'mdi:history');
      return row && row.value !== '—' ? row.value : null;
    },
    contacts: (ms) => {
      const entity = { entity_id: 'binary_sensor.door', state: 'on', last_changed: iso(ms), attributes: { friendly_name: 'Door', device_class: 'door' } };
      const states = { [entity.entity_id]: entity };
      win.casoraContactsStage = () => '';
      popup('casora_popup_contacts', { states, hass: { states, entities: {}, devices: {}, areas: {}, language: 'de' }, variables: {} });
      const l = got.lines.splice(0).pop();
      return l && l[1].find((x) => /^seit /.test(x)) || null;
    },
  };
  return { seit, clock, win };
}
