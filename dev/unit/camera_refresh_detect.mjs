// @deckt: custom_components/casora/scripts/casora-core.js#casoraCamRefresh,casoraCamMode,casoraCamDetectIds,casoraCamDetectAt,casoraCamShouldFetch
// #399 (maintainer's decision): the doorbell tile's „Bild auffrischen“ gets „Nur bei Erkennung“ next to „Nie“. The
// tile keeps its picture like „Nie“ and fetches one new still when a detection of the doorbell's device comes in.
// Checks the decision fetch or not for interval / never / on detection, the detection entities and moments, and
// that the template and the Studio field use them. „Nie“ and the default stay as they were.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../../', import.meta.url);
const core = fs.readFileSync(new URL('custom_components/casora/scripts/casora-core.js', root), 'utf8');
const a = core.indexOf('// casora-cam-still:start'), b = core.indexOf('// casora-cam-still:end');
assert.ok(a > 0 && b > a, 'block casora-cam-still');
const window = {};
new Function('window', core.slice(a, b))(window);
const { casoraCamRefresh: every, casoraCamMode: mode, casoraCamShouldFetch: should, casoraCamDetectIds: ids, casoraCamDetectAt: detAt } = window;
assert.equal(typeof mode, 'function', 'casoraCamMode');
assert.equal(typeof should, 'function', 'casoraCamShouldFetch');

// Modes: the default and „Nie“ unchanged, „detect“ has no interval.
assert.equal(mode({}), 'interval');
assert.equal(mode({ refresh_s: '' }), 'interval', 'empty = default 10 s');
assert.equal(mode({ refresh_s: '30' }), 'interval');
assert.equal(mode({ refresh_s: '0' }), 'never');
assert.equal(mode({ refresh_s: 0 }), 'never');
assert.equal(mode({ refresh_s: 'detect' }), 'detect');
assert.equal(every({ refresh_s: 'detect' }), 0, 'no interval on detection only');
assert.equal(every({ refresh_s: '' }), 10);
assert.equal(every({ refresh_s: '0' }), 0);

// Decision: without a picture always; never only then; interval on its turn or a new address; detect on a newer detection.
const T = 1_000_000;
for (const m of ['interval', 'never', 'detect']) assert.equal(should(m, { hasPic: false }), true, m + ': first picture');
assert.equal(should('never', { hasPic: true, urlChanged: true }), false, 'never: a token change does not fetch (#261)');
assert.equal(should('never', { hasPic: true, detAt: T + 5, seenAt: T }), false, 'never: a detection does not fetch');
assert.equal(should('interval', { hasPic: true, tick: true }), true);
assert.equal(should('interval', { hasPic: true, urlChanged: true }), true);
assert.equal(should('interval', { hasPic: true }), false);
assert.equal(should('detect', { hasPic: true, urlChanged: true }), false, 'detect: a token change does not fetch');
assert.equal(should('detect', { hasPic: true, tick: true }), false);
assert.equal(should('detect', { hasPic: true, detAt: T + 5, seenAt: T }), true, 'detect: a new detection fetches');
assert.equal(should('detect', { hasPic: true, detAt: T, seenAt: T }), false, 'detect: the same detection only once');
assert.equal(should('detect', { hasPic: true, detAt: 0, seenAt: 0 }), false, 'detect: nothing detected');

// Detection moments: binary sensors while on, event entities by their timestamp; off and unknown say nothing.
const iso = (ms) => new Date(ms).toISOString();
const S = {
  'binary_sensor.d_visitor': { state: 'off', last_changed: iso(T + 9000) },
  'binary_sensor.d_person': { state: 'on', last_changed: iso(T + 3000) },
  'binary_sensor.d_motion': { state: 'on', last_changed: iso(T + 1000) },
  'event.d_ring': { state: iso(T + 2000), last_changed: iso(T + 2000) },
  'binary_sensor.d_gone': { state: 'unavailable', last_changed: iso(T + 99000) },
};
assert.equal(detAt(S, ['binary_sensor.d_visitor', 'binary_sensor.d_motion']), T + 1000);
assert.equal(detAt(S, ['binary_sensor.d_person', 'event.d_ring', 'binary_sensor.d_motion']), T + 3000);
assert.equal(detAt(S, ['event.d_ring']), T + 2000);
assert.equal(detAt(S, ['binary_sensor.d_visitor', 'binary_sensor.d_gone', 'binary_sensor.nope']), 0);

// Detection entities: the doorbell's own (visitor, motion, AI detections), else the camera timeline's sources.
window._casoraKlingel = { is: (h, id) => id === 'camera.bell', find: () => ({ visitor: 'binary_sensor.v', motion: 'binary_sensor.m', det: { person: 'binary_sensor.p', pet: 'binary_sensor.m' } }) };
window._casoraCamTimeline = { sources: (h, id) => (id === 'camera.yard' ? [{ id: 'binary_sensor.y', kind: 'motion' }, { id: 'event.y', kind: 'ring' }] : []) };
assert.deepEqual(ids({}, 'camera.bell'), ['binary_sensor.v', 'binary_sensor.m', 'binary_sensor.p']);
assert.deepEqual(ids({}, 'camera.yard'), ['binary_sensor.y', 'event.y']);
assert.deepEqual(ids({}, 'camera.none'), []);

// Template and Studio use them; the doorbell field offers the choice after „Nie“, the camera field is unchanged.
const tpl = JSON.parse(fs.readFileSync(new URL('dashboards/casora/button_card_templates.json', root), 'utf8'));
const bg = tpl.casora_camera.styles.card.find((x) => x['background-image'])['background-image'];
assert.ok(/casoraCamMode\(variables\)/.test(bg) && /casoraCamShouldFetch\(mode, \{ hasPic: !!host\._hcBlob, urlChanged: true \}\)/.test(bg), 'template: address change through the decision');
assert.ok(/mode === 'detect'/.test(bg) && /casoraCamDetectAt\(/.test(bg) && /casoraCamShouldFetch\('detect'/.test(bg), 'template: watches detections');
const types = fs.readFileSync(new URL('custom_components/casora/panel/casora-panel-types.js', root), 'utf8');
const bell = types.slice(types.indexOf('id: "casora_reolink_doorbell"'));
assert.ok(/key: "refresh_s"[^}]*options: \["5", "", "30", "60", "0", "detect"\]/.test(bell), 'doorbell: „Only on detection“ after „Never“');
assert.ok(/"detect": "Only on detection"/.test(bell));
assert.ok(/key: "refresh_s"[^}]*options: \["5", "", "30", "60", "0"\]/.test(types), 'camera tile: unchanged');
console.log('camera_refresh_detect: ok');
