// Shared ha-map loader (window._casoraHaMap in scripts/local/12-tanken.js): create() sets up one ha-map element for
// every Casora map: HA's connection, theme, properties, style, then (once the engine shows) gestures off and CSS in the
// shadow root. Pinned through the loader's interface with a fake element.
//   node dev/unit/ha_map_create.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const hass = { connection: { id: 'conn' }, hassUrl: (u) => 'http://ha' + u };
globalThis.window = globalThis;
globalThis.document = {
  querySelector: () => ({ hass }),
  addEventListener: () => {},
  createElement: (tag) => ({ tag, style: {}, textContent: '', shadowRoot: { kids: [], appendChild(k) { this.kids.push(k); } } }),
};
new Function(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/12-tanken.js', import.meta.url), 'utf8'))();
const H = window._casoraHaMap;
assert.equal(typeof H.create, 'function', 'the loader offers create()');

const gesture = (names) => Object.fromEntries(names.map((n) => [n, { off: 0, disable() { this.off++; } }]));
const MLG = ['dragPan', 'scrollZoom', 'boxZoom', 'doubleClickZoom', 'touchZoomRotate', 'keyboard', 'dragRotate', 'touchPitch'];
const LFG = ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom', 'boxZoom', 'keyboard', 'tap'];

// Element: connection, theme, properties and style are set before it is handed out.
const a = H.create({ theme: 'dark', props: { zoom: 13, autoFit: false }, style: 'display:block;', ml: '.ml{}', leaf: '.lf{}' });
assert.equal(a.el.tag, 'ha-map');
assert.equal(a.el._connection.connection, hass.connection);
assert.equal(a.el._connection.hassUrl('/x'), 'http://ha/x');
assert.equal(a.el.themeMode, 'dark');
assert.deepEqual([a.el.zoom, a.el.autoFit, a.el.style.cssText], [13, false, 'display:block;']);

// No engine yet: nothing to hook.
assert.deepEqual(a.engine(), { ml: null, lf: null, L: null });

// MapLibre engine: its gestures go off and its CSS goes in once, however often the caller polls.
const ml = { project() {}, ...gesture(MLG) };
a.el._engine = { _map: ml };
assert.equal(a.engine().ml, ml);
a.engine();
assert.ok(MLG.every((g) => ml[g].off === 1), 'gestures off exactly once');
assert.deepEqual(a.el.shadowRoot.kids.map((k) => k.textContent), ['.ml{}']);

// Leaflet engine (no WebGL2): its own gestures and CSS, and Leaflet's library for a caller that draws with it.
const b = H.create({ theme: 'light', props: {}, style: '', ml: '.ml{}', leaf: '.lf{}' });
const lf = gesture(LFG), L = { lib: 1 };
b.el._engine = { leafletMap: lf, Leaflet: L };
const e = b.engine();
assert.deepEqual([e.ml, e.lf, e.L], [null, lf, L]);
assert.ok(LFG.every((g) => lf[g].off === 1));
assert.deepEqual(b.el.shadowRoot.kids.map((k) => k.textContent), ['.lf{}']);

// Without a leaf option the Leaflet engine is left alone (the map tile shows only MapLibre).
const c = H.create({ theme: 'auto', props: {}, style: '', ml: '.ml{}' });
const lf2 = gesture(LFG);
c.el._engine = { leafletMap: lf2 };
assert.equal(c.engine().lf, null);
assert.ok(LFG.every((g) => lf2[g].off === 0));
console.log('ha_map_create: ok');
