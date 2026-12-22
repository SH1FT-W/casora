// Tanken price format: the Fuel Prices integration delivers a real third decimal, every other source stays at two.
//   node dev/unit/tanken_three_decimals.mjs
// The source decides (attribute `source`), never the digits. Car popup row, view head line, Tief/jetzt/Hoch scale, cheapest three, map pills, station list.
// Not covered: the day chart's `decimals` (mountDay builds the cfg for casora-chart after render, no public path).
// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.item,K.html,K.price,decimalsFor,price,sup,verdict,top3,pins,list
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

globalThis.window = globalThis;
loadSaverClock(window);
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
  car_device_id: 'D', radius_km: 5, fuel: 'e10', source, low: p2, high: p, typical: Array(24).fill(p),
  stations: [{ n: 'Nord', b: 'Nord', p, o: true, d: 1, x: 1, y: 1 }, { n: 'Sued', b: 'Sued', p: p2, o: true, d: 2, x: -2, y: -1 }] } } });
const nbsp = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
const run = (source, p, p2) => {
  const st = states(source, p, p2);
  return { item: nbsp(K.item('p', st).value), html: nbsp(K.html('p', st, 'guenstig', false, 0)) };
};

// The spots of the view, cut out of the HTML between their class and the next section label.
const part = (html, cls, end) => (html.split('class="' + cls + '"')[1] || '').split(end)[0];
const spots = (html) => ({
  scale: part(html, 'ct-scale', 'Am günstigsten'),
  top: part(html, 'ct-top', 'In der Nähe'),
  pills: html.split('class="ct-pin"').slice(1).join(''),
});

// Fuel Prices: three decimals, so 2.082 and 2.079 stay apart.
let r = run('fuel_prices', 2.082, 2.079);
assert.equal(r.item, 'ab 2,082 €');
assert.ok(r.html.includes('ab 2,082 €'), 'view head line');
assert.ok(r.html.includes('2,079 €'), 'station list');
assert.ok(!r.html.includes('2,08 €'));
let sp = spots(r.html);
assert.ok(sp.scale.includes('2,079 € Tief') && sp.scale.includes('jetzt 2,082 €') && sp.scale.includes('2,082 € Hoch'), 'scale');
assert.ok(sp.top.includes('>2,082<') && sp.top.includes('>2,079<'), 'cheapest three');
assert.ok(sp.pills.includes('>2,082</text>') && sp.pills.includes('>2,079</text>'), 'map pills');

// Tankerkönig (key or integration): two decimals, unchanged.
for (const s of ['key', 'integration']) {
  r = run(s, 1.749, 1.739);
  assert.equal(r.item, 'ab 1,75 €');
  assert.ok(r.html.includes('ab 1,75 €'), 'view head line');
  assert.ok(r.html.includes('1,74 €'), 'station list');
  assert.ok(!r.html.includes('1,749'));
  sp = spots(r.html);
  assert.ok(sp.scale.includes('1,74 € Tief') && sp.scale.includes('jetzt 1,75 €') && sp.scale.includes('1,75 € Hoch'), 'scale');
  assert.ok(sp.top.includes('>1,75<') && sp.top.includes('>1,74<'), 'cheapest three');
  assert.ok(sp.pills.includes('>1,75</text>') && sp.pills.includes('>1,74</text>'), 'map pills');
}
console.log('ok tanken_three_decimals');
