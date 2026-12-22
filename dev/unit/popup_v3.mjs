// Popup v3 „Bühne“ (docs/handbuch/popup-richtlinien-v3.md), static, without HA:
//   node dev/unit/popup_v3.mjs
//  1. The pieces exist: UI.stage (all 8 types), UI.quick, the frame switch variant 'v3' and its host selector.
//  2. Every migrated popup (MIGRIERT below) sets variant 'v3' in every casora_popup of its templates (tap and hold)
//     and calls UI.stage in its module region.
//  3. UI.quick never gets a dangerous item; the piece itself shows at most 4 tiles.
//  4. Charts in migrated regions (richtlinien §7): no hex colour in a _hpChartCfg call, heights only 120/140/160.
//  5. No own stage plate (radius 32 + soft-row-fill) in migrated regions – the stage comes from UI.stage.
//  7. The dial (richtlinien §4.8, decision 31.10.2026): UI.stage draws S1–S4, S7 (S6 with a range) as the wheel – 270°
//     from 135°, turning through the shared slider (data-casora-axis="dial", role=slider, keys and mouse wheel), moons
//     from the quick items (never dangerous, at most 4), no emoji as a symbol anywhere in the popup code, and no popup
//     that turns its quick choice into moons still lays out a separate quick field.
//  6. Every casora_popup_* template (not the base, not one that only takes another popup template) is in MIGRIERT
//     (the rework is done, 06.11.2026: a new popup is built on v3 and listed there).
//  8. Shared pieces from blueprint v2 that still hold (richtlinien §15): rows, sections, empty, width 552/900, sub
//     pages, column symmetry; no new hand-made widths, own title markup, own › arrow or fixed main-action colour
//     outside the known places below.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const ROOT = new URL('../../', import.meta.url);
const rd = (p) => fs.readFileSync(new URL(p, ROOT), 'utf8');
const T = JSON.parse(rd('dashboards/casora/button_card_templates.json'));
const LOCAL = 'custom_components/casora/scripts/local/';
const core = rd('custom_components/casora/scripts/casora-core.js');

// Migrated popups: templates, module file and the region of the module that builds it (from/to markers), the
// number of UI.stage calls in that region.
const MIGRIERT = [
  { popup: 'Licht (Raum, Haus, Leuchte aus der Gruppe)', vorlagen: ['casora_popup_light'], file: '03-popups.js',
    from: 'var S = window._casoraLightSoft = { els: {} };', to: null, stages: 1 },
  { popup: 'Jalousien (Raum/Gruppe)', vorlagen: ['casora_popup_cover'], file: null, stages: 1 },
  // S2 while it can be set; off without heating / unavailable keep S2 greyed, a group falls back to S7 (no shared
  // target) – three branches, in tap and hold.
  { popup: 'Thermostat', vorlagen: ['casora_thermostat'], file: null, stages: 6 },
  { popup: 'Jalousie (einzeln)', vorlagen: ['casora_cover'], file: null, stages: 1 },
  { popup: 'Schalter', vorlagen: ['casora_switch'], file: null, stages: 1 },
  { popup: 'Lüfter', vorlagen: ['casora_fan'], file: null, stages: 1 },
  { popup: 'Luftbefeuchter', vorlagen: ['casora_humidifier'], file: '19-befeuchter.js', from: '  H.v3 = function () {', to: null, stages: 2 },
  { popup: 'Gerät allgemein', vorlagen: ['casora_entity_actions'], file: '05-standard-medien.js',
    from: 'window._casoraEntityPopup = function', to: '// ── Media popup', stages: 1 },
  // S1 dial with the record, and S5 (the game's picture) for a game account without a player (casora_game).
  { popup: 'Medien-Player', vorlagen: ['casora_media'], file: null, stages: 2 },
  { popup: 'Now Playing (Kachel/Chip)', vorlagen: ['casora_now_playing_primary', 'casora_now_playing_chip'], file: null, stages: 2 },
  { popup: 'Medien-Badge', vorlagen: ['casora_popup_media'], file: '32-media-badge.js', from: '  B.stage = function', to: '  B.sec = function', stages: 2 },
  // S4: the generic appliance's stage, and the oven's (Home Connect, also on a dishwasher tile) with its unavailable branch.
  { popup: 'Gerät mit Ablauf / Backofen', vorlagen: ['casora_appliance', 'casora_popup_oven'], file: '02-devices.js', from: '/* Popup v3 of the generic appliance tile', to: null, stages: 3 },
  { popup: 'Waschmaschine/Trockner', vorlagen: ['casora_popup_laundry'], file: '02-devices.js', from: '  var L = window._casoraLaundry = ', to: '  var D = window._casoraDish = ', stages: 1 },
  { popup: 'Geschirrspüler', vorlagen: ['casora_popup_dishwasher'], file: '02-devices.js', from: '  var D = window._casoraDish = ', to: '  var P = window._casoraPrint = ', stages: 1 },
  { popup: '3D-Drucker', vorlagen: ['casora_popup_3d_printer'], file: '02-devices.js', from: '  var P = window._casoraPrint = ', to: '  var V = window._casoraVac = ', stages: 1 },
  { popup: 'Mähroboter', vorlagen: ['casora_popup_lawn_mower'], file: '16-maeher.js', from: '  M.popup = function', to: null, stages: 1 },
  { popup: 'E-Bike', vorlagen: ['casora_popup_ebike'], file: '03-popups.js', from: '  var B = window._casoraBike = {};', to: '// ── Update-Popup', stages: 1 },
  { popup: 'Fahrzeug', vorlagen: ['casora_popup_car'], file: '03-popups.js', from: '  var C = window._casoraCar = {};', to: '  var B = window._casoraBike = {};', stages: 1 },
  // S2 on the cooling zone, S7 when no zone has a setpoint (or the fridge is unavailable).
  { popup: 'Kühlschrank', vorlagen: ['casora_popup_fridge'], file: '30-fridge.js', from: '  F.popup = function', to: null, stages: 2 },
  { popup: 'Wetterstation', vorlagen: ['casora_popup_weather_station'], file: '56-weather-station.js', from: '  W.readings = function', to: '  // ── Popup ──', stages: 2 },
  // System (maintainer 16.12.2026): one S7 ring over repairs, updates, batteries, offline devices and the backup.
  { popup: 'System', vorlagen: ['casora_popup_system'], file: '57-system.js', from: '  S.sec = function', to: null, stages: 1 },
  { popup: 'Wärmepumpe', vorlagen: ['casora_popup_heat_pump'], file: '44-waermepumpe.js', from: '  H.sec = function', to: "  // The popup's cards", stages: 2 },
  { popup: 'Haustier', vorlagen: ['casora_popup_pet'], file: '26-haustier.js', from: '  P.popup = function', to: null, stages: 1 },
  { popup: 'Kaffeevollautomat', vorlagen: ['casora_popup_coffee'], file: '25-coffee.js', from: '  K.popup = function', to: null, stages: 2 },
  { popup: 'Saugroboter', vorlagen: ['casora_vacuum'], file: '02-devices.js', from: '  var V = window._casoraVac = ', to: '// ── Notifications: line wrapping', stages: 1 },
  // Room S2 (live, off/unavailable), house S7 with the average (no shared target since 1.3).
  { popup: 'Fußbodenheizung (Haus/Raum)', vorlagen: ['casora_popup_fbh'], file: '03-popups.js', from: '  F.v3 = function () {', to: '  /* Modus als iOS', stages: 4 },
  // S2 (live, off/unavailable), a heat/cool range as S7.
  { popup: 'Klimaanlage Velair', vorlagen: ['casora_popup_velair'], file: '31-velair.js', from: "    if (part === 'stage') {", to: "    if (part === 'quick') {", stages: 3 },
  // S2: the room's target (− / + a manual change), Automatik and the levels as moons; unavailable keeps the dial greyed (#240).
  { popup: 'Smart Heating Control', vorlagen: ['casora_popup_smart_heating'], file: '51-smart-heating.js', from: "    if (part === 'stage') {", to: "    if (part === 'quick') {", stages: 2 },
  // S8: Firemote hosted in the stage (custom card), else the own pad; S7 when the remote is gone (#269).
  { popup: 'TV-Fernbedienung', vorlagen: ['casora_popup_tv_remote'], file: '53-tv-remote.js', from: "    if (part === 'stage') {", to: "    if (part === 'apps') {", stages: 3 },
  // Water temperature as S7 (fallback rule: S6 would need a chart plate in the stage that is not redrawn), S1 light
  // without a probe; the temperature as the Verlauf (120).
  { popup: 'Aquarium, Becken, Aquarium-Licht', vorlagen: ['casora_aquarium', 'casora_popup_aquarium_tank', 'casora_aquarium_light'], file: '02-devices.js',
    from: '  /* Popup v3 (popup-richtlinien-v3.md §4, §7, §8): clean – the status line, the water', to: '    const f2 = { hero: fields.hero, chart: fields.chart, glight', stages: 2 },
  // Like the fan: S1 speed, presets as quick tiles (S6 would need a chart plate in the stage); PM2,5 as the Verlauf.
  { popup: 'Luftreiniger', vorlagen: ['casora_air_purifier'], file: null, stages: 1 },
  // One lamp in v3 is the light popup's single-lamp case (S1 with the white tone as its segment, the room's scenes).
  { popup: 'Leuchte (einzeln)', vorlagen: ['casora_light'], file: '03-popups.js', from: '  var v3Stage = function', to: '  var FX_NONE = ', stages: 1 },
  // Readings popup without a thermostat: air quality (else temperature) as S7 (S6 would need a chart plate in the stage),
  // the curve as the Verlauf (120), the other readings as the list.
  // The wheel follows the tapped badge: temperature or humidity (S6 with a range), air quality (S7).
  { popup: 'Klima (Raum)', vorlagen: ['casora_climate_popup'], file: null, stages: 3 },
  { popup: 'Jalousien in Sicherheit', vorlagen: ['casora_popup_security_covers'], file: '34-security-covers.js', from: '  C.sec = function', to: null, stages: 2 },
  { popup: 'Melder in Sicherheit (#209)', vorlagen: ['casora_popup_security_detectors'], file: '49-security-detectors.js', from: '  D.sec = function', to: null, stages: 2 },
  { popup: 'Pulse', vorlagen: ['casora_popup_pulse'], file: '14-pulse.js', from: '  P.popup = function', to: null, stages: 2 },
  { popup: 'Klima-Gruppe (Badge)', vorlagen: ['casora_badge_climate_group'], file: '35-phone-hub.js', from: '  var stageOf = function', to: '  P.sec = function', stages: 3 },
  { popup: 'Person / Anwesenheit', vorlagen: ['casora_popup_person', 'casora_badge_presence_group'], file: '15-person.js', from: '  P.sec = function', to: '  // ── Aktionen', stages: 1 },
  { popup: 'Lüften-Coach', vorlagen: ['casora_popup_vent'], file: '05-standard-medien.js', from: '  V.sec = function', to: '  /* Coach auch im Klima-Popup', stages: 3 },
  { popup: 'Türen & Fenster', vorlagen: ['casora_popup_contacts'], file: '34-security-covers.js', from: '  window.casoraContactsStage = function', to: '  C.sec = function', stages: 1 },
  { popup: 'Alarmanlage', vorlagen: ['casora_popup_alarm'], file: '07-weich-spezial.js', from: '  AL.stage = function', to: '  // Tap on data-casora-alarm', stages: 1 },
  { popup: 'Sicherheit (Badge, Gruppe)', vorlagen: ['casora_badge_security', 'casora_badge_security_group'], file: null, stages: 1 },
  { popup: 'Schloss', vorlagen: ['casora_popup_lock'], file: null, stages: 1 },
  { popup: 'Wetterwarnung', vorlagen: ['casora_popup_weather_warning'], file: null, stages: 1 },
  { popup: 'Updates', vorlagen: ['casora_popup_updates'], file: '08-weich-kompakt.js', from: '  U.sec = function', to: '  // ── Alarm: Modus-Liste', stages: 1 },
  { popup: 'Batterien', vorlagen: ['casora_popup_battery'], file: '08-weich-kompakt.js', from: '  B.sec = function', to: '  // ── Software-Updates', stages: 1 },
  { popup: 'Netzwerk', vorlagen: ['casora_network', 'casora_popup_network'], file: '05-weich-mehr.js', from: '  N.sec = function', to: '  // ── Energie', stages: 1 },
  { popup: 'Diagramm-Kachel', vorlagen: ['casora_popup_chart'], file: '27-chart.js', from: '  M.popup = function', to: null, stages: 1 },
  // S6 for numbers, S7 for two-state/text sensors and the device page (opened from casoraRoute and the hold menu).
  { popup: 'Messwertseite / Geräteseite', vorlagen: [], file: '18-ziele.js', from: '  Z.openMeasure = function', to: null, stages: 3, variantInModule: true },
  { popup: 'Pflanze', vorlagen: ['casora_popup_plant'], file: null, stages: 1 },
  // S8: the month grid in UI.stage('content') (K.stage, also the trash popup's month); the colCard wrapper names it once more.
  { popup: 'Kalender', vorlagen: ['casora_popup_calendar'], file: '06-kalender.js', from: '  K.v3 = function', to: '  /* Antippen:', stages: 2 },
  // S8 month (06-kalender.js) with the month calendar, else the status stage S7 here.
  { popup: 'Abfall', vorlagen: ['casora_trash'], file: null, stages: 1 },
  // S8: the table in UI.stage('content') (K.stage); the colCard wrapper names it once more.
  { popup: 'Fußball', vorlagen: ['casora_popup_football'], file: '11-fussball.js', from: '  K.v3 = function', to: '  /* Popup-Ring (Weich)', stages: 2 },
  // S8: the list (and Mehr's lists, charts, tiles) in UI.stage('content'), each also as an empty stage.
  { popup: 'Liste von Entitäten / „Mehr“', vorlagen: ['casora_popup_entity_list', 'casora_popup_more'], file: '34-entity-list.js', from: '  L.v3 = function', to: null, stages: 4 },
  // Fallback rule S7 (a plate; a ring only for a percentage, S6): template badge, nothing chosen (Studio hint / live calm word,
  // issue 128), entity missing, the state. The own badge's
  // popup (casora_popup_own_badge) takes variant 'v3' from casora_popup_free.
  { popup: 'Freie Kachel / eigenes Badge', vorlagen: ['casora_popup_free'], file: '28-free-tile.js', from: '  F.popup = function', to: null, stages: 6 },
  // S8 instead of S5 (no picture in the data): today's dish, else the idea of the week with its actions (prod test 01.11.).
  { popup: 'Rezepte', vorlagen: ['casora_popup_recipe'], file: '03-popups.js', from: '  R.stageHtml = function', to: '  /* Weich: Speiseplan mit Datums-Plakette', stages: 1 },
  // S5: the live card mounted into UI.stage('image') (KL.stage); the popup's stage field names it once more.
  { popup: 'Klingel', vorlagen: ['casora_popup_reolink_doorbell'], file: '24-klingel.js', from: '  KL.popup = function', to: '  var pill = function', stages: 2 },
  // S5: the live card mounted into UI.stage('image') (F.stage); the popup's stage field names it once more.
  { popup: 'Frigate', vorlagen: ['casora_popup_frigate'], file: '23-frigate.js', from: '  F.popup = function', to: '  var swRow = function', stages: 2 },
  { popup: 'Wetter', vorlagen: ['casora_weather'], file: null, stages: 1 },
  // S5 for one camera's picture and controls (tap and icon tap carry the same body); the grid of several cameras stays
  // the overview before it.
  { popup: 'Kamera', vorlagen: ['casora_popup_camera'], file: null, stages: 2 },
  // S6: „Jetzt“ and the energy flow (else the power chart); quick Haus · Solar · Netz · Akku opens the focus pages.
  { popup: 'Energie (mit Energiefluss)', vorlagen: ['casora_popup_energy'], file: '05-weich-mehr.js', from: '  // ── Popup v3: stage and quick choice', to: '  // ── Energy flow as bars', stages: 1 },
  // Not in the auftrag's tables (§5), found by the audit of 04.11.2026:
  // S8: the scene grid in UI.stage('content'), else the empty stage; the template sets the variant in its JS popup.
  { popup: 'Szenen', vorlagen: ['casora_popup_scenes'], file: '08-weich-szenen.js', from: '  Z.v3sec = function', to: '  // Symbols chosen in the Studio', stages: 2 },
  // S8: the open items with „Hinzufügen“ in UI.stage('content').
  { popup: 'Einkaufsliste', vorlagen: ['casora_popup_shopping'], file: '36-shopping.js', from: '  S.innerHtml = function', to: '  S.box = function', stages: 1 },
  // S2 with a target (water_heater or number), else S6 with a range (the water temperature in heat colours), S7 without
  // any temperature; modes as moons, the temperature as the Verlauf (120).
  { popup: 'Wasserkocher', vorlagen: ['casora_popup_kettle'], file: '37-kettle.js', from: '  K.sec = function', to: "  // The popup's cards: v3", stages: 3 },
  // Built for v3 (issue 124): S6 with a range (0–150 ppm in the colour of the level, thresholds as marks), the Verlauf
  // 24 Std. · 7 Tage in the stage.
  { popup: 'Aufgaben', vorlagen: ['casora_popup_tasks'], file: '43-aufgaben.js', from: '  T.innerHtml = function', to: '  T.box = function', stages: 1 },
  // S5: HA's own map card mounted into UI.stage('image'), across the wide popup (issue 159).
  { popup: 'Landkarte', vorlagen: ['casora_popup_map'], file: '44-landkarte.js', from: '  M.sec = function', to: '  M.popup = function', stages: 2 },
  // Kitchen timer: S4 with the countdown (running / paused), S4 „Fertig“, S2 for a new timer, S7 without timers.
  { popup: 'Küchen-Timer', vorlagen: ['casora_popup_kitchen_timer'], file: '54-kuechen-timer.js', from: '  K.stage = function', to: '  K.rows = function', stages: 4 },
  { popup: 'CO-Melder', vorlagen: ['casora_popup_co'], file: '42-co.js', from: '  C.sec = function', to: "  // The popup's cards: v3", stages: 1 },
  // Built for v3 (card request 208): S6 with the range's cost or usage over stacked bars, Tag · Woche · Monat in the stage.
  // Tanken for one Home fuel type: the empty stage (no Home fuel type, no price source) here; the Tanken view is drawn into the popup.
  { popup: 'Tanken (Zuhause-Kraftstoff)', vorlagen: ['casora_popup_fuel_prices'], file: '12-tanken-zuhause.js', from: '  F.body = function', to: '  window._casoraFuelPrices = F;', stages: 1 },
  // Chargers nearby (#375): the car popup's page around home; a stage only without a key, else the page built like the fuel view.
  { popup: 'Ladesäulen', vorlagen: ['casora_popup_charging'], file: '45-charging.js', from: '  X.body = function', to: '  X.inner = function', stages: 1 },
  { popup: 'Smart Meter', vorlagen: ['casora_popup_smart_meter'], file: '50-smart-meter.js', from: '  SM.sec = function', to: '  // ── Popup ──', stages: 1 },
];

// 1. Pieces.
assert.ok(/\bstage: stage\b/.test(core) && /\bquick: quick\b/.test(core), 'window._casoraUI.stage/quick missing (casora-core.js)');
const types = core.match(/var STAGE_TYPES = \{([^}]*)\}/);
assert.ok(types, 'STAGE_TYPES missing');
for (const [k, s] of [['slider', 'S1'], ['value', 'S2'], ['position', 'S3'], ['progress', 'S4'], ['image', 'S5'], ['chart', 'S6'], ['status', 'S7'], ['content', 'S8']]) {
  assert.ok(new RegExp('\\b' + k + ": '" + s + "'").test(types[1]), `UI.stage type ${k} (${s}) missing`);
}
assert.ok(core.includes(':host([soft][data-casora-pv="b"]), :host([soft][data-casora-pv="v3"])'), 'v3 host does not share the variant B tokens');
assert.ok(/:host\(\[soft\]\[data-casora-pv="v3"\]\) \.header-ring \{ display: none/.test(core), 'v3 header still shows the symbol tile');
for (const tok of ['stage-radius', 'stage-pad', 'stage-gap', 'value-fs', 'value-fs-big', 'quick-h', 'quick-radius', 'head-title-fs']) {
  assert.ok(core.includes('--casora-v3-' + tok + ':'), `v3 token --casora-v3-${tok} missing`);
}
assert.ok(/this\.setAttribute\('data-casora-pv', String\(pv\)\)/.test(core), 'frame switch (data-casora-pv from cfg.variant) missing');
assert.ok(/data-casora-stage="' \+ code \+ '"/.test(core), 'stage plate is not marked data-casora-stage');
// Layout helpers know stage and quick.
for (const f of ['02-devices.js', '05-weich-mehr.js']) {
  assert.ok(/\[o\.stage, o\.quick\]/.test(rd(LOCAL + f)), `${f}: layout without the stage/quick fields`);
}

// 3. Quick: never dangerous; the piece caps at 4 (3 + „Alle (n)“).
assert.ok(/!x\.danger/.test(core) && /list\.length > 4[\s\S]{0,120}slice\(0, 3\)/.test(core), 'UI.quick: danger filter or the 4-tile cap missing');
const MODS = fs.readdirSync(new URL(LOCAL, ROOT)).filter((f) => f.endsWith('.js'));
const SRC = Object.fromEntries(MODS.map((f) => [f, rd(LOCAL + f)]));
const tplSrc = (name) => JSON.stringify(T[name] || '');
const quickCalls = (s) => {
  const out = [];
  const re = /\.quick\(/g;
  let m;
  while ((m = re.exec(s))) out.push(s.slice(m.index, m.index + 600));
  return out;
};
for (const [k, s] of Object.entries(SRC).concat(Object.keys(T).map((n) => ['tpl:' + n, tplSrc(n)]))) {
  for (const c of quickCalls(s)) {
    const call = c.slice(0, c.indexOf(');') > 0 ? c.indexOf(');') : c.length);
    assert.ok(!/danger\s*:\s*true/.test(call), `${k}: UI.quick with a dangerous item`);
  }
}

const strings = (x, out = []) => {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => strings(y, out));
  else if (x && typeof x === 'object') Object.values(x).forEach((y) => strings(y, out));
  return out;
};
// 2., 4., 5. Migrated popups.
const popupsOf = (t, out = []) => {
  if (!t || typeof t !== 'object') return out;
  if (Array.isArray(t)) { t.forEach((x) => popupsOf(x, out)); return out; }
  for (const [k, v] of Object.entries(t)) {
    // A popup built in JS ([[[ … return { … variant: … } ]]], scenes) counts with the variant it returns.
    if (k === 'casora_popup' && typeof v === 'string' && /\bvariant:/.test(v)) out.push({ variant: /\bvariant:[^\n]*'v3'/.test(v) ? 'v3' : null });
    else if (k === 'casora_popup' && v && typeof v === 'object') out.push(v);
    else popupsOf(v, out);
  }
  return out;
};
const region = (m) => {
  // Popups built in the template itself (casora_popup content): the region is that template.
  if (!m.file) return m.vorlagen.map((n) => strings(T[n]).join('\n')).join('\n');
  const s = SRC[m.file];
  assert.ok(s, `${m.popup}: module ${m.file} missing`);
  const a = s.indexOf(m.from), b = m.to ? s.indexOf(m.to, a + 1) : s.length;
  assert.ok(a > -1 && b > a, `${m.popup}: region markers not found in ${m.file}`);
  return s.slice(a, b);
};
for (const m of MIGRIERT) {
  for (const n of m.vorlagen) {
    assert.ok(T[n], `${m.popup}: template ${n} missing`);
    const pops = popupsOf(T[n]);
    if (m.variantInModule) continue;
    assert.ok(pops.length, `${m.popup}: ${n} has no casora_popup`);
    pops.forEach((p) => assert.equal(p.variant, 'v3', `${m.popup}: ${n} casora_popup without variant 'v3'`));
  }
  const r = region(m);
  if (m.variantInModule) assert.ok(/variant: 'v3'/.test(r), `${m.popup}: casoraPopup.open without variant 'v3'`);
  const n = (r.match(/\.stage\('/g) || []).length;
  assert.ok(n >= 1, `${m.popup}: no UI.stage in its region`);
  for (const c of r.match(/_hpChartCfg\([^;]*\)/g) || []) {
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(c), `${m.popup}: hex colour in ${c}`);
    const h = c.match(/,\s*(\d+)\s*(?:,[^,]*)?\)$/);
    if (h) assert.ok([120, 140, 160].includes(Number(h[1])), `${m.popup}: chart height ${h[1]} (120/140/160)`);
  }
  assert.ok(!/radius:\s*32px[^"'`]{0,200}soft-row-fill|soft-row-fill[^"'`]{0,200}radius:\s*32px/.test(r), `${m.popup}: own stage plate instead of UI.stage`);
}

// 7. Dial.
{
  const a = core.indexOf('// ── Dial (decision 31.10.2026'), b = core.indexOf('  function stage(type, o) {', a);
  assert.ok(a > 0 && b > a, 'dial block missing (casora-core.js)');
  const D = core.slice(a, b);
  assert.ok(/a0: 135, span: 270/.test(D) && /stroke-width="26"/.test(D), 'dial: 270° arc from 135° with a 26 track');
  assert.ok(/role="slider" tabindex="0"/.test(D) && /data-casora-axis="dial"/.test(D), 'dial: turnable ring is not a slider on the shared handler');
  assert.ok(/!x\.danger/.test(D) && /list\.length \+ kept\.length > 4[\s\S]{0,160}nShow = Math\.max\(0, 3 - kept\.length\)[\s\S]{0,80}slice\(0, nShow\)/.test(D), 'moons: danger filter or the 4-moon cap missing (a kept moon counts)');
  assert.ok(/kind === 'segs'/.test(D) && /ring\.heat/.test(D) && /ring\.marker/.test(D), 'dial: segments, heat gradient or the current dot missing');
  assert.ok(/dialOn = o\.dial !== false && \(\/\^S\[12347\]\$\//.test(core), 'UI.stage does not draw S1–S4/S7 as the dial');
  assert.ok(/casoraAxis === 'dial'/.test(core) && /addEventListener\('wheel'/.test(core), 'slider handler without the dial (drag on the ring, mouse wheel)');
  // No emoji as a symbol (the mock-up's emoji were placeholders): pictographs and dingbats in the popup code.
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]\u{FE0F}?/u;
  for (const [k, s] of Object.entries(SRC)) {
    for (const c of s.match(/(?:moons|icon)\s*:\s*['"][^'"]*['"]/g) || []) assert.ok(!EMOJI.test(c), `${k}: emoji as a symbol: ${c}`);
  }
  assert.ok(!EMOJI.test(D), 'dial block: emoji');
  // A popup whose stage takes the moons must not lay out its quick field any more.
  for (const [k, s] of Object.entries(SRC)) {
    if (!/moons: function \(\) \{ return/.test(s)) continue;
    assert.ok(!/stage: 'stage', quick: 'quick'/.test(s), `${k}: moons in the stage and still a quick field`);
  }
}

// Every popup template (casora_popup_*) is migrated. Not counted: the base, and templates that only take another popup template
// (casora_popup_own_badge → casora_popup_free).
{
  const listed = new Set(MIGRIERT.flatMap((m) => m.vorlagen || []));
  const inherits = (n) => [].concat(T[n].template || []).some((p) => /^casora_popup_/.test(p) && p !== 'casora_popup_base');
  const missing = Object.keys(T).filter((n) => /^casora_popup_/.test(n) && n !== 'casora_popup_base' && !inherits(n) && !listed.has(n));
  assert.deepEqual(missing, [], `popup_v3: popup templates not in MIGRIERT (build them on v3 and list them): ${missing.join(', ')}`);
}
// 8. Shared pieces and the few known places that predate them (blueprint v2, richtlinien §15).
{
  for (const k of ['section', 'row', 'actions', 'empty', 'width', 'switchHtml', 'page']) {
    assert.ok(new RegExp('\\b' + k + ': ' + k + '\\b').test(core), 'window._casoraUI.' + k + ' missing (casora-core.js)');
  }
  assert.ok(/sub: function \(cfg\)/.test(core), 'casoraPopup.sub missing');
  assert.ok(/var WIDTH = \{ one: 552, two: 900, image: 900 \};/.test(core), 'widths 552/900');
  assert.ok(/function colsMark\(a, b\)/.test(core) && /function alignCols\(\)/.test(core), 'casora-core: colsMark/alignCols missing (symmetry)');
  const ALL = Object.assign({}, ...MODS.map((f) => ({ [LOCAL + f]: SRC[f] })));
  const strs = (x, out = []) => (typeof x === 'string' ? out.push(x) : Array.isArray(x) ? x.forEach((y) => strs(y, out))
    : x && typeof x === 'object' ? Object.values(x).forEach((y) => strs(y, out)) : 0, out);
  for (const [name, t] of Object.entries(T)) ALL['tpl:' + name] = strs(t).join('\n');
  // Known places, with their reason. Fewer is fine; a new place is red.
  const KNOWN = {
    breite: { re: /--popup-(?:min|max)-width:\s*(?:min\()?(?!(?:552|900|920)px)\d+px/,
      ok: { [LOCAL + '18-ziele.js']: 'camera full screen', [LOCAL + '23-frigate.js']: 'Frigate full screen',
        'tpl:casora_now_playing_chip': 'browser_mod fallback', 'tpl:casora_popup_scenes': 'browser_mod fallback' } },
    kopf: { re: /font-size:\s*28px\s*;\s*font-weight:\s*800/, ok: { [LOCAL + '03-popups.js']: 'light popup without the Casora theme' } },
    pfeil: { re: /M1 1L6 6L1 11|mdi:chevron-right/,
      ok: { [LOCAL + '06-kalender.js']: 'waste calendar month paging', [LOCAL + '13-schloss.js']: 'lock history pill', [LOCAL + '59-media-library.js']: 'library rows: names from outside, built as nodes instead of markup',
        'tpl:casora_mobile_header': 'phone room header, not a popup' } },
    primaer: { re: /(?<!--casora-popup-accent,\s?)var\(--casora-soft-primary\b/, ok: { [LOCAL + '13-schloss.js']: 'lock view buttons' } },
  };
  for (const [key, c] of Object.entries(KNOWN)) {
    const bad = Object.keys(ALL).filter((w) => c.re.test(ALL[w]) && !c.ok[w]);
    assert.deepEqual(bad, [], `popup_v3 (${key}): use the shared piece instead (richtlinien §15/§3): ${bad.join(', ')}`);
  }
}
console.log(`popup_v3: ok (${MIGRIERT.length} popups)`);
