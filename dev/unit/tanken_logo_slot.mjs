// Tanken view: the list's logo box takes its size from the row's icon slot token (--casora-soft-icon-size), not a fixed
// 38 px, so it fills the slot exactly; the cheapest cards keep their 38 px box.
//   node dev/unit/tanken_logo_slot.mjs
// Not covered (Test HA): the rendered centering in the real row slot.
// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.mark,list,top3
import assert from 'node:assert/strict';
import { loadTanken } from './lib/tanken_env.mjs';

const K = loadTanken({ x: { device_id: 'D' } });
window.casoraLocale = () => 'de';
window._casoraHH = { on: () => true };
window._casoraCar = { map: () => ({ a: 'x' }), read: () => ({}) };
window._casoraUI = {
  segments: () => '<segs>', line: (a) => a, label: (x) => '<label>' + x + '</label>', tokens: {},
  group: (rows) => rows.map((r) => '<img src="' + r.image + '">').join(''),
  more: (id, html, o) => html,
  colBalance: { plan: { k: 0 }, id: () => 'tanken:x', split: () => ({ k: 0 }), reg: () => '' },
};
const TOKEN = 'var(--casora-soft-icon-size, 38px)';
const st = (n) => ({ n: 'Station ' + n, b: '', p: 1.7 + n / 100, o: true, d: n, x: n % 3 - 1, y: n % 2 - 0.5 });
const stations = [st(1), st(2), st(3)];
const h = K.html('p', { 'sensor.casora_tanken_d_e10': { state: '1.7', attributes: {
  car_device_id: 'D', radius_km: 5, fuel: 'e10', source: 'key', low: 1.6, high: 1.8, typical: Array(24).fill(1.7), stations } } },
  'guenstig', true, 900);

const boxes = h.match(/<div class="ct-logo" style="[^"]*"/g) || [];
const sized = (b, v) => b.includes('width:' + v + ';height:' + v + ';');
const list = boxes.filter((b) => sized(b, TOKEN));
const cards = boxes.filter((b) => sized(b, '38px'));
assert.equal(list.length, 3, 'each list row: the logo box is as big as the row slot token: ' + boxes.join('\n'));
assert.equal(cards.length, 3, 'each cheapest card keeps its 38 px box');

// K.mark takes a number of px or a CSS length.
assert.ok(sized(K.mark(stations[0], 28, false), '28px'), 'number -> px');
assert.ok(sized(K.mark(stations[0], TOKEN, false), TOKEN), 'CSS length as given');
console.log('ok tanken_logo_slot');
