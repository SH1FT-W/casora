// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraMbit,casoraMbitFactor dashboards/casora/button_card_templates.json#casora_network
// #426: throughput sensors come in any data-rate unit (FRITZ!Box: kB/s); tile, popup and chart said "Mbit/s" beside
// the raw number. Every sensor is turned into Mbit/s first.
//   node dev/unit/network_units.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null, addEventListener() {}, head: { appendChild() {} }, createElement: () => ({ style: {} }) };
globalThis.addEventListener = () => {};
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();
const S = (v, u) => ({ state: String(v), attributes: { unit_of_measurement: u } });
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, b), m + ': ' + a + ' statt ' + b);
for (const [v, u, want] of [[895, 'kB/s', 7.16], [1000000, 'B/s', 8], [1, 'MB/s', 8], [1, 'GB/s', 8000], [1024, 'KiB/s', 8.388608],
  [1, 'MiB/s', 8.388608], [5000, 'kbit/s', 5], [2000000, 'bit/s', 2], [1.5, 'Gbit/s', 1500], [42, 'Mbit/s', 42], [30, 'Mbps', 30],
  [12, 'ms', 12], [7, undefined, 7]]) near(window.casoraMbit(S(v, u)), want, v + ' ' + u);
assert.equal(window.casoraMbit(S('unavailable', 'kB/s')), null);
assert.equal(window.casoraMbit(undefined), null);

const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const js = (s) => s.trim().slice(3, -3);
window.casoraStateFit = (t) => t;
window.casoraNum = (v, d) => v.toFixed(d).replace('.', ',');
const vars = { entity_download: 'sensor.dl', entity_upload: 'sensor.ul', idle_threshold: 1, light_threshold: 20 };
const states = { 'sensor.dl': S(895, 'kB/s'), 'sensor.ul': S(100, 'kB/s') };
const run = (code, st) => new Function('states', 'variables', 'entity', js(code))(st, vars, null);
assert.equal(run(T.casora_network.state_display, states), '↓ 7,2 Mbit/s', 'tile in Mbit/s');
assert.equal(run(T.casora_network.state[0].value, states), false, '7 Mbit/s is below the 20 Mbit/s limit');
assert.equal(run(T.casora_network.state_display, { ...states, 'sensor.dl': S(90, 'Mbit/s') }), '↓ 90,0 Mbit/s', 'unchanged for Mbit/s');
console.log('network_units: ok');
