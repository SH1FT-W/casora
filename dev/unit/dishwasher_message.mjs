// Home Connect Direct (fork of Home Connect Local, same platform homeconnect_ws) has one sensor for the most urgent
// message instead of a binary sensor per message. Expected: a problem stands on the tile and under „Hinweise“, a filter
// or care reminder under „Nachfüllen & Pflege“, software messages and "none" nowhere; „none“ never claims a clean
// filter. The switches Hygiene+ and Intensivzone are found.
// All entities invented.   node dev/unit/dishwasher_message.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = new URL('../../custom_components/casora/', import.meta.url);
const src = fs.readFileSync(new URL('scripts/local/02-devices.js', dir), 'utf8');
const finder = fs.readFileSync(new URL('scripts/local/00-finder.js', dir), 'utf8');
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null, addEventListener() {}, head: { appendChild() {} }, createElement: () => ({ style: {} }) };
globalThis.addEventListener = () => {};
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null, define() {} };
const block = (from, start) => {
  const a = from.indexOf(start), b = from.indexOf('\n})();', a);
  assert.ok(a > 0 && b > a, 'block found: ' + start);
  new Function(from.slice(a, b + 6))();
};
block(finder, '(function () {\n  if (window.casoraLaundryFind) return;');
block(src, '(function () {\n  if (window._casoraLaundry) return;');
block(src, '(function () {\n  if (window._casoraDish || !window._casoraLaundry) return;');
const D = globalThis._casoraDish;
globalThis._casoraUI = { group: (rows, title) => title + ': ' + rows.map((r) => r.label + '=' + (r.value || '')).join(', ') };

const LIST = [['sensor', 'state', 'sensor_operation_state', 'ready'], ['select', 'choice', 'select_program', 'eco'],
  ['sensor', 'msg', 'sensor_dishwasher_message', 'none'], ['sensor', 'salt', 'sensor_salt', 'full'],
  ['switch', 'hyg', 'switch_hygiene_plus', 'off'], ['switch', 'zone', 'switch_intensiv_zone', 'off']];
const run = (msg) => {
  const entities = {}, states = {};
  LIST.forEach(([dom, sfx, key, state]) => { const id = `${dom}.dw_${sfx}`;
    entities[id] = { entity_id: id, device_id: 'dw', platform: 'homeconnect_ws', translation_key: key };
    states[id] = { state: sfx === 'msg' ? msg : state, attributes: {} }; });
  const c = D.resolve({ entity_id: 'sensor.dw_state' }, {}, states, { entities, states, devices: { dw: { name: 'dw' } } });
  return { c, todo: D.todo(c, states), alerts: D.inner('d_alerts', c, states), care: D.inner('d_care', c, states) };
};

let r = run('none');
assert.equal(r.c.message, 'sensor.dw_msg', 'message sensor found');
assert.ok(D.watch(r.c).includes('sensor.dw_msg'), 'popup follows the message');
assert.deepEqual(r.c.opts.map((o) => o[0]), ['switch.dw_hyg', 'switch.dw_zone'], 'Hygiene+ and Intensivzone');
assert.deepEqual([r.todo, r.alerts], [[], ''], 'no message: nothing to do');
assert.ok(!/Filter|Maschinenpflege/.test(r.care), 'no message: no claim about filter or care: ' + r.care);

r = run('drain_pump_blocked');
assert.deepEqual(r.todo, [['Ablaufpumpe blockiert', 'bad']]);
assert.equal(r.alerts, 'Hinweise: Ablaufpumpe blockiert=Prüfen');
for (const m of ['check_filter_system', 'smart_filter_cleaning_reminder']) {
  r = run(m);
  assert.deepEqual([r.todo, r.alerts], [[['Filter reinigen', 'warn']], ''], m);
  assert.match(r.care, /Filter=Reinigen/, m);
}
for (const m of ['machine_care_reminder', 'machine_care_and_filter_cleaning_reminder']) {
  r = run(m);
  assert.deepEqual([r.todo, r.alerts], [[['Maschinenpflege fällig', 'warn']], ''], m);
  assert.match(r.care, /Maschinenpflege=Fällig/, m);
}
for (const m of ['software_update_available', 'unavailable', 'unknown', 'something_new']) {
  r = run(m);
  assert.deepEqual([r.todo, r.alerts], [[], ''], m + ': nothing');
}
// Every problem message the integration knows (1.13.5) gives a line.
for (const m of ['draining_not_possible', 'flexspray_error_blocked', 'flexspray_error_general', 'flexspray_error_spray_arm_not_mounted',
  'low_water_pressure', 'waterheater_calcified', 'low_voltage', 'program_aborted', 'internal_error']) assert.equal(run(m).todo.length, 1, m);
console.log('ok dishwasher_message');
