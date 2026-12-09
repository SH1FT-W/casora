// #369: a security slot ("Device n", security_entity_N) speaks by its device class, the same on the dashboard and in
// the Studio preview. Reported: with "Separate security badges" an occupancy sensor (on) read „Erkannt“ on the
// dashboard but „Geöffnet“ in the Studio, a tamper sensor (off) „Geschlossen“ in both – each place had its own list
// of classes and everything else fell through to a door. Also: a click on an own badge in the Studio preview opened
// no editor at all (selKeyOf matched sections by label, "Own badges" is not "custom").
//   node dev/unit/security_slot_word.mjs
// Checks without a browser: casoraSecSlotWord (casora-core.js), the separate badges' sub-line (casora_badge_security
// for slots 1 and 4–8, casora_badge_contact_group for slots 2 and 3), the Studio preview (_miniModel) and selKeyOf.
// @deckt: custom_components/casora/scripts/casora-core.js#casoraSecSlotWord custom_components/casora/panel/casora-panel.js#_miniModel,selKeyOf
import fs from 'node:fs';
import strict from 'node:assert/strict';
import { loadSlotWord } from './_slot_word.mjs';

// Every failed check is listed (not only the first), then the test fails.
const fails = [];
const soft = (fn) => (...a) => { try { fn(...a); } catch (e) { fails.push(e.message.split('\n')[0]); } };
const assert = { equal: soft(strict.equal), deepEqual: soft(strict.deepEqual), ok: soft(strict.ok) };

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();
loadSlotWord();
window.casoraEsc = (t) => String(t ?? '');

// ── Studio preview (_miniModel) ────────────────────────────────────────────────
const src = read('custom_components/casora/panel/casora-panel.js');
const start = src.indexOf('\n  _miniModel(room, opts) {');
assert.ok(start > 0, '_miniModel not found');
const end = src.indexOf('\n  }\n', start);
const body = src.slice(start, end + 4).replace('_miniModel(room, opts) {', 'function _miniModel(room, opts) {');
const stubs = 'const numText = (n, d) => Number(n).toFixed(d); const trLabel = (s) => s; '
  + 'const wattText = (w) => w + " W"; const studioIcon = (s) => s;';
const miniModel = new Function(stubs + body + '\nreturn _miniModel;')();

const ent = (id, state, dc, extra) => ({ entity_id: id, state, attributes: { friendly_name: id.split('.')[1], ...(dc ? { device_class: dc } : {}), ...(extra || {}) } });
// [entity, expected word]
const CASES = [
  [ent('binary_sensor.room_occupancy', 'on', 'occupancy'), 'Erkannt'],
  [ent('binary_sensor.room_occupancy_off', 'off', 'occupancy'), 'Frei'],
  [ent('binary_sensor.room_presence', 'on', 'presence'), 'Erkannt'],
  [ent('binary_sensor.room_motion', 'on', 'motion'), 'Erkannt'],
  [ent('binary_sensor.doorbell_tamper', 'off', 'tamper'), 'OK'],
  [ent('binary_sensor.doorbell_tamper_on', 'on', 'tamper'), 'Manipuliert'],
  [ent('binary_sensor.window_vibration', 'on', 'vibration'), 'Erkannt'],
  [ent('binary_sensor.window_vibration_off', 'off', 'vibration'), 'Ruhig'],
  [ent('binary_sensor.glass_sound', 'on', 'sound'), 'Erkannt'],
  [ent('binary_sensor.safety', 'on', 'safety'), 'Unsicher'],
  [ent('binary_sensor.smoke', 'off', 'smoke'), 'Normal'],
  [ent('binary_sensor.gas', 'on', 'gas'), 'Gas'],
  [ent('binary_sensor.carbon_monoxide', 'off', 'carbon_monoxide'), 'Normal'],
  [ent('binary_sensor.leak', 'on', 'moisture'), 'Nass'],
  [ent('binary_sensor.lock_sensor', 'on', 'lock'), 'Entriegelt'],
  [ent('binary_sensor.front_door', 'on', 'door'), 'Geöffnet'],
  [ent('binary_sensor.front_door_closed', 'off', 'door'), 'Geschlossen'],
  [ent('binary_sensor.kitchen_window', 'on', 'window', { tilt: true }), 'Gekippt'],
  [ent('binary_sensor.opening', 'off', 'opening'), 'Geschlossen'],
  [ent('binary_sensor.no_class', 'on', ''), 'Geöffnet'],
  [ent('binary_sensor.tamper_gone', 'unavailable', 'tamper'), 'Offline'],
  [ent('lock.front', 'jammed', ''), 'Klemmt'],
  [ent('alarm_control_panel.house', 'armed_away', ''), 'Aktiviert (Abwesend)'],
  [ent('cover.garage', 'open', 'garage'), 'Geöffnet'],
];

// The dashboard's separate badges: both templates of the slots say the rule's word.
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const run = (tpl, e) => {
  const code = String(T[tpl].name).trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
  const hass = { states: { [e.entity_id]: e }, formatEntityState: () => '' };
  const html = new Function('entity', 'states', 'hass', 'variables', 'user', code)
    .call({}, e, { [e.entity_id]: e }, hass, {}, {});
  const m = /<div class="badge-sub">([\s\S]*?)<\/div>\s*<\/div>/.exec(html);
  return m ? m[1].replace(/<[^>]+>/g, '').trim() : html;
};
for (const tpl of ['casora_badge_security', 'casora_badge_contact_group']) {
  for (const [e, want] of CASES) assert.equal(run(tpl, e), want, tpl + ': ' + e.entity_id);
}

// The Studio preview: the same German word (dash, translated by casoraTr) for every slot.
const states = Object.fromEntries(CASES.map(([e]) => [e.entity_id, e]));
const ctx = { _hass: { states, config: { unit_system: { temperature: '°C' } } }, _sceneCatalog: () => [] };
const ids = CASES.map(([e]) => e.entity_id);
for (let k = 0; k < ids.length; k += 8) {
  const V = { show_security_inline: true };
  ids.slice(k, k + 8).forEach((id, i) => { V['security_entity_' + (i + 1)] = id; });
  const subs = miniModel.call(ctx, { variables: V }).filter((b) => String(b.id).startsWith('security:'));
  for (const id of ids.slice(k, k + 8)) {
    const want = CASES.find(([e]) => e.entity_id === id)[1];
    const b = subs.find((x) => x.label === states[id].attributes.friendly_name);
    assert.ok(b, 'preview badge for ' + id);
    assert.equal(b && b.dash, want, 'preview: ' + id);
  }
}

// ── selKeyOf: a click on a preview badge → the section (and the own badge's entry) ──────────────────────────
const one = (re) => { const m = re.exec(src); assert.ok(m, 'not found: ' + re); return m[0]; };
const selSrc = one(/^const selKeyOf = \(mk\) => \{[\s\S]*?\n\};/m);
const SECTIONS = [];
for (const m of src.matchAll(/^\s*label: "([^"]+)",(?: title: "[^"]+",)? bid: "(\w+)",[^\n]*/gm)) {
  SECTIONS.push({ label: m[1], bid: m[2], group: /group: "badges"/.test(src.slice(m.index, m.index + 400)) ? 'badges' : '?' });
}
assert.ok(SECTIONS.some((s) => s.bid === 'custom'), 'badge sections read');
const selKeyOf = /^const selKeyOf/.test(selSrc) && new Function('SECTIONS', 'secName', selSrc + '\nreturn selKeyOf;')(SECTIONS, (s) => s.label);
assert.deepEqual(selKeyOf('b:custom:2'), { group: 'badges', key: 'Own badges', label: 'Own badges', entry: 2 }, 'own badge → its entry');
assert.equal((selKeyOf('b:custom:0') || {}).entry, 0);
assert.equal((selKeyOf('b:updates') || {}).key, 'Updates badge', 'updates badge opens its section');
assert.deepEqual(selKeyOf('b:security:1'), { group: 'badges', key: 'Security', label: 'Security' });
assert.deepEqual(selKeyOf('b:lights'), { group: 'badges', key: 'Lights', label: 'Lights' });
assert.equal(selKeyOf('b:nothing'), null);

// The shared rule itself (00-finder.js).
if (typeof window.casoraSecSlotWord !== 'function') fails.push('casoraSecSlotWord missing (casora-core.js)');
else for (const [e, want] of CASES) assert.equal(window.casoraSecSlotWord(e, { tilted: e.attributes.tilt === true }), want, 'rule: ' + e.entity_id);

if (fails.length) { console.error(fails.join('\n')); strict.fail(fails.length + ' check(s) failed'); }
console.log('security_slot_word: ok');
