// Tanken price format: the Fuel Prices integration delivers a real third decimal, every other source stays at two.
//   node dev/unit/tanken_three_decimals.mjs
// The source decides (attribute `source`), never the digits. Car popup row, view head line, cheapest list, station list.
// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.item,K.html,price,list,top3,verdict
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => ({ hass: { entities: { x: { device_id: 'D' } }, locale: { language: 'de' } } }), addEventListener: () => {} };
const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/12-tanken.js', import.meta.url), 'utf8');
new Function(src)();
const K = window._casoraTank;
window.casoraLocale = () => 'de';
window._casoraHH = { on: () => true };
window._casoraCar = { map: () => ({ a: 'x' }), read: () => ({}) };
window._casoraUI = {
  segments: () => '', line: (a) => a, label: (x) => x, tokens: {},
  group: (rows) => rows.map((r) => r.value + '|' + (r.label || '')).join('\n'),
};

const states = (source, p, p2) => ({ 'sensor.casora_tanken_d_e10': { state: String(p), attributes: {
  car_device_id: 'D', fuel: 'e10', source, low: p2, high: p, typical: Array(24).fill(p),
  stations: [{ n: 'Nord', b: 'Nord', p, o: true, d: 1 }, { n: 'Sued', b: 'Sued', p: p2, o: true, d: 2 }] } } });
const nbsp = (s) => s.replace(/ /g, ' ');
const run = (source, p, p2) => {
  const st = states(source, p, p2);
  return { item: nbsp(K.item('p', st).value), html: nbsp(K.html('p', st, 'guenstig', false, 0)) };
};

// Fuel Prices: three decimals, so 2.082 and 2.079 stay apart.
let r = run('fuel_prices', 2.082, 2.079);
assert.equal(r.item, 'ab 2,082 €');
assert.ok(r.html.includes('ab 2,082 €'), 'view head line');
assert.ok(r.html.includes('2,079 €'), 'station list');
assert.ok(!r.html.includes('2,08 €'));

// Tankerkönig (key or integration): two decimals, unchanged.
for (const s of ['key', 'integration']) {
  r = run(s, 1.749, 1.739);
  assert.equal(r.item, 'ab 1,75 €');
  assert.ok(r.html.includes('ab 1,75 €'), 'view head line');
  assert.ok(r.html.includes('1,74 €'), 'station list');
  assert.ok(!r.html.includes('1,749'));
}
console.log('ok tanken_three_decimals');
