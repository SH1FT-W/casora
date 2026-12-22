// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.viewHtml
// Fuel prices popup: a Home fuel type with the Fuel Prices source carries radius_km (backend, tanken_radius_test.py).
// The map then takes the existing radius path: ring with its km label, footer line, map reach = the radius (so the
// zoom is that of the radius, not of the farthest station). The zoom itself is only reachable through the HA map.
//   node dev/unit/tanken_fuelprices_radius.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const SRC = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/12-tanken.js', import.meta.url), 'utf8');
const SID = 'sensor.casora_tanken_home_e10';
const station = (n, x, y, p) => ({ n, b: 'B', p, o: true, d: 2, x, y, lat: 54.31, lng: 10.0 });
const states = (radius_km, stations) => ({
  [SID]: { entity_id: SID, state: '1.999', last_updated: '2026-12-01T10:00:00+00:00',
    attributes: { fuel: 'e10', origin: 'home', source: 'fuel_prices', center: [54.3, 10.0], radius_km, count: stations.length,
      stations, typical: null, learn_days_left: 0, updated: null } },
});

const el = () => ({ style: {}, setProperty() {}, appendChild() {}, addEventListener() {}, querySelector: () => null });
const win = globalThis;
loadSaverClock(win);
win.window = win;
win.document = { querySelector: () => ({ hass: { entities: {}, locale: { language: 'de' } } }), createElement: el, addEventListener() {} };
win.addEventListener = () => {};
win.requestAnimationFrame = () => 0;
win.MutationObserver = class { observe() {} disconnect() {} };
win._casoraUI = { line: (a) => `<line>${a}</line>`, label: (x) => `<label>${x}</label>`, group: () => '<group/>',
  segments: () => '<seg/>', tokens: {} };
new Function(SRC)();
const K = win._casoraTank;

const view = (st) => K.viewHtml(SID, st, 'guenstig', false, 0, {});
const pinX = (html) => Number(/class="ct-pin"[^>]*><rect x="([\d.]+)"/.exec(html)[1]);

const near = [station('Near', 2, 1, 1.999)];
const withRadius = view(states(5, near));
assert.match(withRadius, /class="ct-reach"/, 'the radius ring is drawn');
assert.match(withRadius, /class="ct-km"[^>]*>5 km</, 'the ring carries its km label');
assert.match(withRadius, /Umkreis 5 km um Zuhause/, 'the footer names the radius');

const noRadius = view(states(null, near));
assert.doesNotMatch(noRadius, /class="ct-km"/, 'without radius_km there is no km label');

// The map reach is the radius: the same station sits closer to the middle with radius 5 than with the radius
// missing (reach = the station itself), so the zoom is that of the radius.
assert.ok(pinX(withRadius) < pinX(noRadius), 'the map is scaled to the radius, not to the farthest station');

console.log('ok tanken_fuelprices_radius');
