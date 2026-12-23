// @deckt: custom_components/casora/scripts/local/02-devices.js#L.runLines,L.linesHtml,L.more,D.more dashboards/casora/button_card_templates.json#casora_waschmaschine
// #425: a running washing machine or dishwasher shows programme, phase, time left and end on a large tile; at rest
// nothing is added.
//   node dev/unit/laundry_tile_lines.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const src = read('custom_components/casora/scripts/local/02-devices.js'), finder = read('custom_components/casora/scripts/local/00-finder.js');
globalThis.window = globalThis;
loadSaverClock(window);
globalThis.document = { querySelector: () => null, addEventListener() {}, head: { appendChild() {} }, createElement: () => ({ style: {} }) };
globalThis.addEventListener = () => {};
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null, define() {} };
const block = (start, from = src) => { const a = from.indexOf(start), b = from.indexOf('\n})();', a);
  assert.ok(a > 0 && b > a, 'block found: ' + start); new Function(from.slice(a, b + 6))(); };
block('(function () {\n  if (window.casoraLaundryFind) return;', finder);
block('(function () {\n  if (window._casoraLaundry) return;');
const L = window._casoraLaundry;
Date.now = () => Date.parse('2026-12-23T12:20:00Z');
const lines = L.runLines('Pflegeleicht', 'Spülen', 5, 'Läuft');
assert.equal(lines[0], 'Pflegeleicht · Spülen');
assert.match(lines[1], /^5 Min\. übrig$/);
assert.match(lines[2], /^Fertig um \d{1,2}:\d\d/);
assert.match(L.runLines('Eco', null, 80, 'Läuft')[0], /^Eco$/);
assert.match(L.runLines('Eco', null, 80, 'Läuft')[1], /^1:20 Std\. übrig$/);
assert.match(L.runLines(null, null, 119.7, 'Läuft')[0], /^2:00 Std\. übrig/, 'no "1:60"');
assert.deepEqual(L.runLines('Läuft', 'Läuft', null, 'Läuft'), [], 'nothing twice');
assert.doesNotMatch(L.linesHtml(['<img onerror=x>']), /<img/, 'escaped');
// Through the entities: running with a remaining time, and idle.
const st = { 'sensor.wm': { entity_id: 'sensor.wm', state: 'running', attributes: {} },
  'sensor.rest': { state: '35', attributes: { unit_of_measurement: 'min' } } };
const V = { appliance_state: 'sensor.wm', appliance_remaining: 'sensor.rest' };
assert.match(L.more(st['sensor.wm'], V, st, { entities: {}, states: st }), /35 Min\. übrig.*Fertig um/);
st['sensor.wm'].state = 'off';
assert.equal(L.more(st['sensor.wm'], V, st, { entities: {}, states: st }), '', 'at rest nothing is added');
console.log('laundry_tile_lines: ok');
