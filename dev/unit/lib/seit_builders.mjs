import { mediaLibrary } from './media_library_load.mjs';
const LIB = mediaLibrary();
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
import { loadCoreAgo, loadClockTexts } from './core_clock.mjs';
import { loadSaver } from './saver_box.mjs';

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
  // casoraDayWord is core's ("Heute", "Morgen", else null: the caller falls back to the weekday name).
  const win = { _casoraMediaLibrary: LIB, casoraLocale: () => clock.locale, casoraTr: (s) => s, casoraDayWord: (n) => (n === 0 ? 'Heute' : n === 1 ? 'Morgen' : null), addEventListener() {}, innerWidth: 1200 };
  loadCoreAgo(win, FakeDate, root);   // casora-time.js (root hass from clock.hass) and window.casoraAgo, on the test's clock
  loadClockTexts(win);   // casoraClockAt, casoraWallText & co. (the since-line builders write their clock times with them)
  const run = (file, ...extra) => new Function('window', 'document', 'Date', 'customElements', read(file))(win, root, FakeDate, undefined, ...extra);
  const runLocal = (file) => { try { run('local/' + file); } catch (e) { if (!/00-finder|07-weich/.test(file)) throw e; } };   // 07: the rest needs a DOM
  run('casora-chart.js');
  ['00-finder.js', '07-weich-spezial.js', '13-schloss.js', '15-person.js', '26-haustier.js', '18-ziele.js', '48-energie-verlauf.js', '50-smart-meter.js', '51-smart-heating.js'].forEach(runLocal);
  // The bell's rows (01-basis.js) and the screensaver's waste count, for the waste rows of the lists table.
  const basis = read('local/01-basis.js'), b0 = basis.indexOf('(function () {\n  if (window._casoraNotifyLocal) return;');
  win.CASORA_NOTIFY_EXTENSIONS = []; win.CASORA_NOTIFY_LOCAL = { waste_from_hour: 16, waste_until_hour: 12 }; win._casoraNotify = { refresh() {} };
  new Function('window', 'document', 'Date', 'localStorage', 'setInterval', 'addEventListener', basis.slice(b0, basis.indexOf('\n})();', b0) + 6))(
    win, root, FakeDate, { getItem: () => null, setItem() {} }, () => 0, () => {});
  const saver = loadSaver(win);
  const PET = win._casoraPet, AL = win._casoraAlarmSoft, P = win._casoraPerson, L = win._casoraLockView, Z = win._casoraZiele, SM = win._casoraSmartMeter, S = win._casoraShc;

  // Capture what the builders hand to the UI kit.
  const got = { lines: [], stages: [], rows: [], groups: [] };
  const ui = {
    line: (main, rest) => { got.lines.push([main, rest]); return ''; },
    stage: (kind, o) => { got.stages.push(o); return ''; },
    group: (rows, head) => { got.groups.push([rows, head]); return ''; },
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

  // The lists and screens that show times without a "Seit" word, run the same way: each answers what the screen says
  // with the clock at clock.now (the Display zone is read from clock.hass).
  const lists = {
    // The person (and pet) visit list, one visit from ms to ms + endAfter (null: still there): [day label, time, "bis" text].
    visit: (ms, endAfter = 20 * 60000) => {
      const end = endAfter == null ? null : ms + endAfter;
      const html = P.lastHtml(win._casoraUI, [{ state: 'home', start: ms, end }], 'person.someone', clock.now);
      const m = html.match(/tabular-nums;padding-top:2px;white-space:nowrap;">(?:<div[^>]*>([^<]*)<\/div>)?([^<]*)<\/div>/);
      const until = (html.match(/<span>(bis [^<]*|jetzt hier)<\/span>/) || [])[1] || null;
      return m ? [m[1] || '', m[2], until] : null;
    },
    // Several visits (newest first) for the day grouping: the day label ('' when none) and time of each.
    visits: (list) => {
      const html = P.lastHtml(win._casoraUI, list.map(([start, end]) => ({ state: 'home', start, end })), 'person.someone', clock.now);
      return [...html.matchAll(/tabular-nums;padding-top:2px;white-space:nowrap;">(?:<div[^>]*>([^<]*)<\/div>)?([^<]*)<\/div>/g)].map((m) => [m[1] || '', m[2]]);
    },
    // The lock popup's "Heute" list with one event at ms: its time, or null when the list does not show it.
    lockEvent: (ms) => {
      const saved = clock.hass;
      clock.hass = { ...(saved || {}), states: { 'lock.door': { entity_id: 'lock.door', state: 'locked', last_changed: iso(ms), attributes: { friendly_name: 'Door' } } } };
      try {
        const html = String(L.html('lock.door', [{ t: ms, s: 'locked', tr: null }], false));
        return (html.match(/class="csl-ev"[\s\S]*?tabular-nums;padding-top:2px;white-space:nowrap;">([^<]*)</) || [])[1] || null;
      } finally { clock.hass = saved; }
    },
    // Where the lock popup's logbook query starts (ISO).
    lockFetchStart: () => {
      let start = null;
      const saved = clock.hass;
      clock.hass = { ...(saved || {}), callWS: (q) => { start = q.start_time; return Promise.resolve([]); } };
      try { L.fetch('lock.door'); } finally { clock.hass = saved; }
      return start;
    },
    // One bin whose sensor says a pickup on pickupDay ('YYYY-MM-DD'); the hass the tile reads, with the profile and zone of clock.hass.
    wasteHass: (pickupDay) => ({ ...(clock.hass || {}), entities: {}, states: { 'sensor.bio': { entity_id: 'sensor.bio', state: pickupDay, attributes: { friendly_name: 'Bio', daysTo: 'n/a' } } } }),
    // The first instant of the energy page's „today“ at clock.now.
    energyDay: () => new Date(win._casoraEnergyHistory.plan('day', clock.now, 1).starts[0]).toISOString(),
    // The days to the pickup as the screensaver shows them (now = clock.now).
    wasteDays: (pickupDay) => saver.waste(lists.wasteHass(pickupDay), new FakeDate(clock.now)).map((b) => b.days),
    // The bell's waste rows at ms ("Abfall morgen · Bio").
    bellWaste: (pickupDay, ms) => {
      const saved = clock.now; clock.now = ms;
      try {
        const ext = win.CASORA_NOTIFY_EXTENSIONS[0];
        return ext.standing(lists.wasteHass(pickupDay), [], { nameOf: () => '' }).filter((r) => String(r.id).indexOf('casora:waste:') === 0).map((r) => r.label + ' · ' + r.sub);
      } finally { clock.now = saved; }
    },
    // The heating schedule screen: today's weekday (0 = Monday), the minute of the day the "now" mark stands at, and the slot
    // marked as active. The week list and the slots come from a plain schedule: 00:00 eco, 01:00 comfort, 06:00 home, 22:00 eco.
    heatToday: () => {
      const id = 'climate.room';
      const st = { entity_id: id, state: 'schedule', attributes: { room_name: 'Room', profile: 'work', profile_days: { work: { enabled: true, days: 'all' } },
        schedule: { work: [{ time: '00:00', preset: 'eco' }, { time: '01:00', preset: 'comfort' }, { time: '06:00', preset: 'home' }, { time: '22:00', preset: 'eco' }] },
        levels: { eco: 17, comfort: 21, home: 20 } } };
      got.groups.length = 0;
      const html = String(S.sec('plan', id, { [id]: st }, { states: { [id]: st } }, null));
      const row = html.split('data-casora-mi="shc-day:climate.room|').slice(1).map((x) => x.match(/^(\d)[^]*?left:calc\(([\d.]+)% - 1px\)/)).find((m) => m && !/shc-day/.test(m[0]));
      const slots = got.groups.map(([rows]) => rows).find((r) => r.some((x) => x.label && /^\d\d:\d\d–/.test(x.label))) || [];
      const active = slots.find((x) => x.active);
      return { weekday: row ? +row[1] : null, nowMinute: row ? Math.round(+row[2] * 14.4) : null, active: active ? active.label : null };
    },
  };
  return { seit, lists, clock, win };
}
