// System tile, badge and popup (maintainer 16.12.2026, scripts/local/57-system.js): sections in their order and only
// with content (Probleme, Updates, Batterien, Offline, System), the counts, the words on tile and badge, the battery
// limit and the Studio switches (on unless false). Runs the real module, the real Updates and battery code and the
// real templates without a browser; the house is invented.
//   node dev/unit/system_card.mjs
// @deckt: custom_components/casora/scripts/local/57-system.js custom_components/casora/scripts/local/08-weich-kompakt.js#_casoraSoftUpd,_casoraSoftBat custom_components/casora/scripts/local/03-popups.js#_casoraUpdX dashboards/casora/button_card_templates.json#casora_system,casora_popup_system,casora_badge_system,casora_room,casora_mobile_filter_badges custom_components/casora/panel/casora-panel-types.js#CASORA_TILE_TYPES custom_components/casora/panel/casora-panel.js#BADGE_ORDER_IDS
import { loadCoreAgo } from './lib/core_clock.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (f) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const core = read('custom_components/casora/scripts/casora-core.js');
const popups = read('custom_components/casora/scripts/local/03-popups.js');
const soft = read('custom_components/casora/scripts/local/08-weich-kompakt.js');
const sys = read('custom_components/casora/scripts/local/57-system.js');
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));

const NOW = Date.now(), H = 3600000;
const iso = (ms) => new Date(ms).toISOString();
// An invented house: two updates, three batteries (8, 18, 35 %), a plug offline for 3 hours, a lamp offline for
// 20 minutes, a hidden sensor offline, a device whose diagnostic sensor stays while its switch is gone, a disabled device.
const st = (id, state, attributes = {}, since = NOW - 5 * H) => ({ entity_id: id, state, attributes, last_changed: iso(since) });
const states = {
  'update.core': st('update.core', 'on', { title: 'Core', installed_version: '2026.12.1', latest_version: '2026.12.2', supported_features: 1 }),
  'update.card': st('update.card', 'on', { title: 'Card', installed_version: '1.0', latest_version: '1.1', supported_features: 1 }),
  'update.lamp': st('update.lamp', 'off', { title: 'Lamp', installed_version: '3', latest_version: '3' }),
  'sensor.smoke_hall_battery': st('sensor.smoke_hall_battery', '8', { device_class: 'battery', friendly_name: 'Smoke hall Battery' }),
  'sensor.door_bath_battery': st('sensor.door_bath_battery', '18', { device_class: 'battery', friendly_name: 'Door bath Battery' }),
  'sensor.remote_battery': st('sensor.remote_battery', '35', { device_class: 'battery', friendly_name: 'Remote Battery' }),
  'switch.cellar_plug': st('switch.cellar_plug', 'unavailable', {}, NOW - 3 * H),
  'sensor.cellar_plug_power': st('sensor.cellar_plug_power', 'unavailable', {}, NOW - 3 * H - 60000),
  'light.porch': st('light.porch', 'unavailable', {}, NOW - 20 * 60000),
  'sensor.hidden_probe': st('sensor.hidden_probe', 'unavailable', {}, NOW - 9 * H),
  'switch.garden_pump': st('switch.garden_pump', 'unavailable', {}, NOW - 4 * H),
  'sensor.garden_pump_last_seen': st('sensor.garden_pump_last_seen', '2026-12-16T08:00:00Z', { device_class: 'timestamp' }),
  'switch.old_heater': st('switch.old_heater', 'unavailable', {}, NOW - 30 * H),
  'sensor.backup_last': st('sensor.backup_last', iso(NOW - 16 * H), { device_class: 'timestamp' }),
  'sensor.backup_state': st('sensor.backup_state', 'idle'),
  'sensor.system_monitor_disk_usage': st('sensor.system_monitor_disk_usage', '62.3', { unit_of_measurement: '%' }),
  'sensor.system_monitor_disk_free': st('sensor.system_monitor_disk_free', '38.2', { unit_of_measurement: 'GiB' }),
  'sensor.system_monitor_processor_use': st('sensor.system_monitor_processor_use', '8', { unit_of_measurement: '%' }),
  'sensor.system_monitor_memory_usage': st('sensor.system_monitor_memory_usage', '41.4', { unit_of_measurement: '%' }),
};
const ent = (id, o) => [id, { entity_id: id, ...o }];
const hass = {
  states, config: { version: '2026.12.1' }, user: { is_admin: true },
  areas: { cellar: { area_id: 'cellar', name: 'Keller' } },
  devices: {
    plug: { id: 'plug', name: 'Plug 3000', name_by_user: 'Steckdose Keller', area_id: 'cellar' },
    porch: { id: 'porch', name: 'Porch light' },
    probe: { id: 'probe', name: 'Probe' },
    pump: { id: 'pump', name: 'Garden pump' },
    heater: { id: 'heater', name: 'Old heater', disabled_by: 'user' },
    smoke: { id: 'smoke', name: 'Rauchmelder Flur' },
  },
  entities: Object.fromEntries([
    ent('update.core', { platform: 'hassio' }), ent('update.card', { platform: 'marketplace' }), ent('update.lamp', { platform: 'test' }),
    ent('switch.cellar_plug', { device_id: 'plug' }), ent('sensor.cellar_plug_power', { device_id: 'plug' }),
    ent('light.porch', { device_id: 'porch' }),
    ent('sensor.hidden_probe', { device_id: 'probe', hidden: true }),
    ent('switch.garden_pump', { device_id: 'pump' }), ent('sensor.garden_pump_last_seen', { device_id: 'pump', entity_category: 'diagnostic' }),
    ent('switch.old_heater', { device_id: 'heater' }),
    ent('sensor.smoke_hall_battery', { device_id: 'smoke', entity_category: 'diagnostic' }),
    ent('sensor.system_monitor_disk_usage', { platform: 'systemmonitor', translation_key: 'disk_use_percent' }),
    ent('sensor.system_monitor_disk_free', { platform: 'systemmonitor', translation_key: 'disk_free' }),
    ent('sensor.system_monitor_processor_use', { platform: 'systemmonitor', translation_key: 'processor_use' }),
    ent('sensor.system_monitor_memory_usage', { platform: 'systemmonitor', translation_key: 'memory_use_percent' }),
  ]),
};
// Pump: the switch is gone for 4 hours, the diagnostic „last seen“ stays – the device counts as offline.

const doc = { querySelector: (q) => (q === 'home-assistant' ? { hass } : null), addEventListener: () => {} };
const w = { addEventListener: () => {}, document: doc, casoraLocale: () => 'de', innerWidth: 1400 };
w.window = w;
loadCoreAgo(w);
const ls = { getItem: () => null, setItem: () => {} };
const run = (code) => new Function('window', 'document', 'setTimeout', 'setInterval', 'clearInterval', 'localStorage', code)(w, doc, () => 0, () => 0, () => {}, ls);
const between = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const block = (src, start) => { const i = src.indexOf(start); assert.ok(i >= 0, start); return src.slice(i, src.indexOf('\n})();', i) + 6); };
run(between(core, '// casora-battery:start', '// casora-battery:end'));
run(between(core, '// casora-offline:start', '// casora-offline:end'));
run(block(popups, '(function () {\n  if (window._casoraUpdX) return;'));
run(block(soft, '(function () {\n  if (window._casoraSoftBat) return;'));
run(sys);
const S = w._casoraSystem;
assert.ok(S && S.scan && S.sec && S.popup, 'module loaded');

const REPAIRS = [{ domain: 'test_power', issue_id: 'low_voltage', severity: 'critical', title: 'QA critical repair', source: 'Test Power', urgent: true }];
let repairs = REPAIRS;
w.casoraRepairs = { list: () => repairs, count: () => repairs.length, urgent: () => 1, watch: () => {} };

// ── Counting and words ──
let s = S.scan(hass, states, {});
assert.deepEqual(s.count, { problems: 1, updates: 2, batteries: 2, offline: 2 }, 'counts: ' + JSON.stringify(s.count));
assert.deepEqual(s.batteries.map((b) => [b.name, b.v]), [['Rauchmelder Flur', 8], ['Door bath', 18]], 'batteries under 20 %, lowest first, device name');
assert.deepEqual(s.offline.map((d) => d.name), ['Garden pump', 'Steckdose Keller'],
  'offline, the longest first: the pump (4 h, its diagnostic stays) and the plug (3 h); not the porch light (20 min), not hidden, not disabled');
assert.equal(s.offline[1].area, 'Keller');
assert.equal(s.hints, 7);
assert.deepEqual(s.parts, ['1 Problem', '2 Updates', '2 Batterien schwach', '2 Geräte offline'], 'most important first');
assert.equal(S.tileState(s), '1 Problem · 2 Updates', 'tile names the two most important');
assert.equal(S.badgeText(s), '1 Problem · 2 Updates', 'badge: problems and updates');
assert.equal(s.badge, 3, 'badge counts problems plus updates');
assert.equal(s.tone, 'bad');
assert.ok(S.active(s));
assert.equal(S.icon(s), 'attention2');

// ── Studio switches: on unless false; the battery limit is the tile's ──
assert.deepEqual(S.opts({}), { problems: true, updates: true, batteries: true, offline: true, info: true, limit: 20 });
assert.deepEqual(S.opts({ system_problems: false, system_info: 'false', battery_limit: '40' }),
  { problems: false, updates: true, batteries: true, offline: true, info: false, limit: 40 });
assert.equal(S.opts({ battery_limit: '' }).limit, 20, 'empty limit: 20');
s = S.scan(hass, states, { system_problems: false, system_updates: false });
assert.deepEqual([s.count.problems, s.count.updates, s.badge], [0, 0, 0], 'switched off: not counted, no badge');
assert.equal(S.tileState(s), '2 Batterien schwach · 2 Geräte offline');
assert.equal(s.tone, 'caution');
s = S.scan(hass, states, { battery_limit: 40 });
assert.equal(s.count.batteries, 3, 'limit 40 %: the remote (35 %) too');
s = S.scan(hass, states, { system_problems: false, system_updates: false, system_batteries: false, system_offline: false });
assert.equal(S.tileState(s), 'Alles in Ordnung', 'nothing on: all good');
assert.ok(!S.active(s));
assert.equal(S.icon(s), 'shield_check');

// ── Popup: sections in their order, only with content ──
const UI = {
  soft: () => true, v3: () => true,
  group: (rows, label) => (label ? '[' + label + ']' : '') + rows.map((r) => '<' + r.label + (r.value ? '=' + r.value : '') + '>').join(''),
  label: (t) => '[' + t + ']', line: (head, rest) => '{' + head + (rest && rest.length ? ' | ' + rest.join(' | ') : '') + '}',
  stage: (kind, o) => { UI.last = o; return '(' + o.text + ')'; }, empty: (o) => '(' + o.text + ')', more: (id, html) => html, icon: () => '',
  popupNames: () => (x) => x,
};
w._casoraUI = UI;
let lay = null;
w._casoraSoftKit = { secCard: (watch, code) => ({ watch, code }), layout: (o) => { lay = o; return { type: 'layout' }; } };
const C = { o: S.opts({}), backupLast: 'sensor.backup_last', backupState: 'sensor.backup_state' };
S.popup(states, hass, {});
assert.deepEqual(lay.right, ['prob', 'upd', 'bat', 'off', 'sys'], 'order: Probleme, Updates, Batterien, Offline, System');
assert.equal(lay.stage, 'stage');
repairs = [];
S.popup(states, hass, { system_offline: false });
assert.deepEqual(lay.right, ['upd', 'bat', 'sys'], 'no repairs and offline switched off: those sections are left out');
repairs = REPAIRS;

// Head line and stage.
assert.equal(S.sec('head', C, states, hass), '{1 Problem · 2 Updates}', 'head: the two most important');
assert.equal(S.sec('stage', C, states, hass), '(7 Hinweise)');
const o = UI.last;
assert.equal(o.tone, 'bad');
assert.deepEqual(o.segs.map((x) => [x.tone, x.w]), [['bad', 1], ['warn', 2], ['caution', 2], ['caution', 2], ['good', 1]],
  'ring: one group per section, the backup green');
assert.ok(o.facts.some((f) => f.label === 'Backup' && /vor 16 Std\./.test(f.value)), 'backup as a fact: ' + JSON.stringify(o.facts));
assert.ok(!o.moons || o.moons.every((m) => !m.url && !m.out), 'no navigation in the moons (richtlinien §5)');
// Everything fine: „Alles in Ordnung“, green, the check mark.
const calm = { o: { ...C.o, problems: false, updates: false, batteries: false, offline: false }, backupLast: 'sensor.backup_last' };
S.sec('stage', calm, states, hass);
assert.equal(UI.last.text, 'Alles in Ordnung');
assert.equal(UI.last.tone, 'good');
assert.equal(S.sec('head', calm, states, hass), '', 'no head line when all is well (the stage says it)');

// Sections.
const prob = S.sec('prob', C, states, hass);
assert.ok(/^\[Probleme · 1\]<QA critical repair>/.test(prob), prob);
const upd = S.sec('upd', C, states, hass);
assert.ok(/<Core>/.test(upd) && /<Card>/.test(upd) && !/<Lamp>/.test(upd), 'updates: the Updates popup list: ' + upd);
const bat = S.sec('bat', C, states, hass);
assert.ok(/^\[Batterien unter 20 % · 2\]<Rauchmelder Flur=8 %><Door bath=18 %>$/.test(bat), bat);
const off = S.sec('off', C, states, hass);
assert.ok(/^\[Offline · 2\]<Garden pump><Steckdose Keller>$/.test(off), off);
const info = S.sec('sys', C, states, hass);
assert.ok(/<Backup=vor 16 Std\.>/.test(info) && /<Home Assistant>/.test(info) && /<Speicherplatz=62 %>/.test(info) && /<Prozessor · RAM=8 % · 41 %>/.test(info), info);
assert.equal(S.sec('prob', { ...C, o: { ...C.o, problems: false } }, states, hass), '', 'switched off: no section');

// Without System Monitor: backup and versions only.
const noMon = { ...hass, entities: Object.fromEntries(Object.entries(hass.entities).filter(([, e]) => e.platform !== 'systemmonitor')) };
assert.ok(!/Speicherplatz|Prozessor/.test(S.sec('sys', C, states, noMon)), 'no System Monitor: no disk or processor');

// ── Templates ──
const body = (x) => String(x).replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');
const evalT = (src, variables = {}) => new Function('states', 'entity', 'hass', 'variables', 'window', 'user', body(src))(states, null, hass, variables, w, hass.user);
w.casoraEsc = String;
const tile = T.casora_system, pop = T.casora_popup_system, badge = T.casora_badge_system;
assert.deepEqual(tile.template, ['casora_entity', 'casora_popup_system']);
assert.equal(evalT(tile.state_display, {}), '1 Problem · 2 Updates');
assert.equal(evalT(tile.variables.active_override, {}), true);
const cp = pop.tap_action.casora_popup;
assert.equal(cp.variant, 'v3', 'popup v3');
assert.ok(/_casoraSystem\.popup\(states, hass, variables\)/.test(cp.content));
assert.equal(evalT(badge.styles.card[0].display, { enabled: true }), 'inline-grid', 'badge shown with problems and updates');
assert.equal(evalT(badge.styles.card[0].display, { enabled: false }), 'none', 'badge off');
assert.ok(/1 Problem · 2 Updates/.test(evalT(badge.name, {})), 'badge text');
repairs = [];
const quiet = Object.fromEntries(Object.entries(states).map(([k, v]) => [k, k.startsWith('update.') ? { ...v, state: 'off' } : v]));
assert.equal(new Function('states', 'entity', 'hass', 'variables', 'window', body(badge.styles.card[0].display))(quiet, null, hass, { enabled: true }, w),
  'none', 'badge hidden when only batteries and offline devices are left');
repairs = REPAIRS;
// Wired into Home's badges (desktop and phone) behind show_system, ordered with the others.
for (const t of ['casora_room', 'casora_mobile_filter_badges']) {
  const cards = T[t].custom_fields.badges.card.cards;
  const b = cards.find((c) => c && c.template === 'casora_badge_system');
  assert.ok(b && /show_system/.test(b.variables.enabled), t + ': System badge behind show_system');
  const card = (T[t].styles.card || []).find((e) => e['--casora-badge-order-system']);
  assert.ok(card, t + ': badge order variable for system');
}

// ── Studio: tile catalog entry with the switches; badge order ──
const types = read('custom_components/casora/panel/casora-panel-types.js');
const entry = types.slice(types.indexOf('{ id: "casora_system"'), types.indexOf('{ id: "casora_co"'));
assert.ok(/template: "casora_system"/.test(entry) && /noEntity: true/.test(entry), 'Studio: System in the tile catalog');
for (const k of ['system_problems', 'system_updates', 'system_batteries', 'system_offline', 'system_info']) {
  assert.ok(new RegExp('key: "' + k + '", label: "[^"]+", type: "bool", boolDefault: true').test(entry), 'Studio switch ' + k + ' (on by default)');
}
assert.ok(/key: "battery_limit", label: "[^"]+", type: "number"/.test(entry), 'Studio: battery limit');
const panel = read('custom_components/casora/panel/casora-panel.js');
assert.ok(/const BADGE_ORDER_IDS = \[[^\]]*"updates", "system"\]/.test(panel), 'badge order knows system');
assert.ok(/toggleFn === "systemBadge"/.test(panel) && /bid: "system"/.test(panel), 'Studio: System badge switch');
assert.ok(/'57-system'/.test(read('custom_components/casora/scripts/casora-local.js')), 'module loaded with the others');
// „Alle“ installs updates: its moon is orange (warn) also when a problem makes the ring red. The stage gives the action
// its own tone and moonHtml writes it as --dl-col on that moon only.
{
  const core = read('custom_components/casora/scripts/casora-core.js');
  const i = core.indexOf('function moonHtml(it, deg, cls) {');
  const fn = core.slice(i, core.indexOf('\n  }\n', i) + 4);
  const esc = (t) => String(t).replace(/"/g, '&quot;');
  const html = new Function('esc', 'moonAt', 'moonWordCls', 'stAttrs', 'stGlyph', 'moonIcon', 'moonWordFit', 'moonFitWord', 'moonMenuHtml',
    fn + '\nreturn moonHtml;')(esc, () => 'left:1%;', () => '', () => '', () => '', (x) => x, () => '', () => null, () => '');
  assert.ok(/--dl-col:var\(--casora-color-orange/.test(html({ text: 'Alle', col: 'var(--casora-color-orange, #FF9F0A)' }, 25, 'go')), 'moon with its own colour');
  assert.ok(!/--dl-col/.test(html({ text: 'Suchen' }, 25, '')), 'other moons keep the stage colour');
  assert.ok(/col: act\.tone && TONE\[act\.tone\]/.test(core), 'the stage passes the action tone to its moon');
  assert.ok(/A\.action === A\.act \? \{ tone: 'warn' \}/.test(read('custom_components/casora/scripts/local/57-system.js')), 'System: „Alle“ is warn');
}
console.log('system_card: ok');
