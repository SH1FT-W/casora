// #379 follow-up (maintainer 15.12.2026): HA's repairs are listed in the Updates popup, but they are no software
// updates. They must not count in the popup's status ("N offen", the ring's colour, a "Reparatur" fact under it), on
// the Updates tile or on the badge; their group "Reparaturen" stands last, under every group of updates (also under
// "Geräte" and "Wartet auf Neustart"). Runs the real popup code and the real templates without a browser.
//   node dev/unit/updates_repairs_not_counted.mjs
// @deckt: custom_components/casora/scripts/local/03-popups.js#_casoraUpdX,custom_components/casora/scripts/local/08-weich-kompakt.js#_casoraSoftUpd,dashboards/casora/button_card_templates.json#casora_updates,casora_badge_updates,casora_popup_updates
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (f) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const popups = read('custom_components/casora/scripts/local/03-popups.js');
const softSrc = read('custom_components/casora/scripts/local/08-weich-kompakt.js');
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));

const doc = { querySelector: () => null, addEventListener: () => {} };
const w = { addEventListener: () => {}, document: doc, casoraLocale: () => 'de' };
w.window = w;
const ls = { getItem: () => null, setItem: () => {} };
const run = (code) => new Function('window', 'document', 'setTimeout', 'setInterval', 'clearInterval', 'localStorage', code)(w, doc, () => 0, () => 0, () => {}, ls);
const block = (src, start) => { const i = src.indexOf(start); assert.ok(i >= 0, start); return src.slice(i, src.indexOf('\n})();', i) + 6); };
run(block(popups, '(function () {\n  if (window._casoraUpdX) return;'));
run(block(softSrc, '(function () {\n  if (window._casoraSoftBat) return;'));
const X = w._casoraUpdX, U = w._casoraSoftUpd;
assert.ok(X && X.repairs && U && U.sec, 'popup blocks loaded');

// A stand-in UI that keeps the stage's options and writes groups as "[label]" followed by their rows' labels.
let stageOpts = null;
const UI = {
  soft: () => true, v3: () => true,
  group: (rows, label) => (label ? '[' + label + ']' : '') + rows.map((r) => '<' + r.label + '>').join(''),
  label: (t) => '[' + t + ']',
  line: (head) => '{' + head + '}',
  stage: (kind, o) => { stageOpts = o; return '{' + o.text + '}'; },
  empty: (o) => '(' + o.text + ')',
  more: (id, html) => html,
  icon: () => '',
};
w._casoraUI = UI;

// Two open repairs, one of them critical: the case that turned the status red and said "2 offen".
const REPAIRS = [
  { domain: 'test_power', issue_id: 'low_voltage', severity: 'critical', title: 'QA critical repair', source: 'Test Power', urgent: true },
  { domain: 'test_alerts', issue_id: 'notice', severity: 'warning', title: 'QA warning repair', source: 'Test Alerts', urgent: false },
];
w.casoraRepairs = { list: () => REPAIRS, count: () => REPAIRS.length, urgent: () => 1, watch: () => {} };

const upd = (name, state = 'on', extra = {}) => ({ state, attributes: { title: name, friendly_name: name, installed_version: '1.0',
  latest_version: '2.0', in_progress: false, supported_features: 1, ...extra } });
const hass = { entities: { 'update.core': { platform: 'hassio' }, 'update.card': { platform: 'marketplace' } } };
const C = { system: [], backupLast: 'sensor.backup_last', backupState: 'sensor.backup_state' };
const RESTART = "<ha-alert alert-type='error'>Restart of Home Assistant required</ha-alert>";
const NONE = { 'update.core': upd('Core', 'off'), 'update.card': upd('Card', 'off'), 'update.lamp': upd('Lamp', 'off') };
const THREE = { 'update.core': upd('Core'), 'update.card': upd('Card'), 'update.lamp': upd('Lamp') };

// ── v3 stage: updates only ──
U.sec('stage', C, NONE, hass);
assert.equal(stageOpts.text, 'Alles aktuell', 'nothing to install: "Alles aktuell" although repairs are open');
assert.equal(stageOpts.tone, 'good', 'nothing to install: green, a critical repair does not colour the status');
assert.equal(stageOpts.icon, 'mdi:check-circle-outline', 'nothing to install: the check mark, no wrench');
assert.ok(!(stageOpts.facts || []).some((f) => /Reparatur/.test(f.label)), 'no "Reparatur" fact under the ring');

U.sec('stage', C, THREE, hass);
assert.equal(stageOpts.text, '3 Updates verfügbar', 'three updates: the status counts the three, not the repairs');
assert.equal(stageOpts.tone, 'warn', 'updates without an AI warning: orange');
assert.ok(!(stageOpts.facts || []).some((f) => /Reparatur/.test(f.label)), 'no "Reparatur" fact with updates either');

// ── v3 list: the repairs' group last ──
const pos = (s, x) => { const i = s.indexOf(x); assert.ok(i >= 0, x + ' in ' + s); return i; };
let list = U.sec('list', C, THREE, hass);
const rep = pos(list, '[Reparaturen · 2]');
assert.ok(pos(list, '[Geräte · 1]') < rep && pos(list, '<Lamp>') < rep, 'repairs under "Geräte": ' + list);
assert.ok(pos(list, '<Core>') < rep && pos(list, '<Card>') < rep, 'repairs under every update: ' + list);
assert.ok(pos(list, '<QA critical repair>') < pos(list, '<QA warning repair>'), 'urgent first inside the group');

// With an update waiting for a restart too: the repairs under "Wartet auf Neustart".
const WITH_RESTART = { ...THREE, 'update.addon': upd('Addon', 'off', { installed_version: '2.0', release_summary: RESTART }) };
w.casoraNeedsRestart = (st) => /Restart of Home Assistant required/.test(String((st && st.attributes && st.attributes.release_summary) || ''));
list = U.sec('list', C, WITH_RESTART, hass);
assert.ok(pos(list, '[Wartet auf Neustart]') < pos(list, '[Reparaturen · 2]'), 'repairs under the restart group: ' + list);
list = U.sec('list', C, { ...NONE, 'update.addon': WITH_RESTART['update.addon'] }, hass);
assert.ok(pos(list, '[Wartet auf Neustart]') < pos(list, '[Reparaturen · 2]'), 'nothing pending: repairs under the restart group: ' + list);
delete w.casoraNeedsRestart;

// Nothing to install: the list column holds the repairs alone.
list = U.sec('list', C, NONE, hass);
assert.equal(list, '[Reparaturen · 2]<QA critical repair><QA warning repair>', 'nothing to install: only the repairs');

// ── Older soft look: the head line counts updates; the repairs close the list column (part chk) ──
const hero = U.sec('hero', C, NONE, hass);
assert.ok(/\{Alles aktuell\}/.test(hero) && !/Reparatur/.test(hero), 'old soft head: "Alles aktuell", no repairs in it: ' + hero);
const chk = U.sec('chk', C, NONE, hass);
assert.ok(pos(chk, '(Keine offenen Updates)') < pos(chk, '[Reparaturen · 2]'), 'old soft: repairs after the list: ' + chk);

// ── Templates: tile and badge count updates only ──
const body = (s) => s.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');
const evalT = (src, states, entity, variables = {}) => new Function('states', 'entity', 'hass', 'variables', 'window', body(src))(states, entity, hass, variables, w);
w.casoraEsc = String;
w._casoraUpdX = X;
const tile = T.casora_updates, badge = T.casora_badge_updates;
for (const [name, states, n] of [['none', NONE, 0], ['three', THREE, 3]]) {
  const ent = states['update.core'];
  const shown = evalT(tile.state_display, states, { ...ent, entity_id: 'update.core' });
  assert.equal(shown, n ? n + ' verfügbar' : 'Aktuell', `tile (${name}) says ${shown}`);
  assert.equal(evalT(tile.variables.idle, states, { ...ent, entity_id: 'update.core' }), !n, `tile (${name}) idle`);
  assert.equal(evalT(tile.state[1].value, states, { ...ent, entity_id: 'update.core' }), !!n, `tile (${name}) active`);
  const disp = evalT(badge.styles.card[0].display, states, null, { enabled: true });
  assert.equal(disp, n ? 'inline-grid' : 'none', `badge (${name}) display`);
  if (n) {
    const nm = evalT(badge.name, states, null, {});
    assert.ok(!/data-kind="fix"|Reparatur/.test(nm), 'badge without a repairs chip: ' + nm);
  }
}

// ── Classic popup: the repairs' section is laid out last ──
const content = T.casora_popup_updates.tap_action.casora_popup.content;
const at = (x) => { const i = content.indexOf(x); assert.ok(i >= 0, x); return i; };
assert.ok(at("add('rep'") > at("add('hist'"), 'classic popup: repairs added after every other section');
assert.ok(/\['sys', 'hist', 'rep'\]/.test(content), 'classic popup, one column: repairs after System and history');
console.log('updates_repairs_not_counted: ok');
