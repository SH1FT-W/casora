// Fuel prices: the source may send no brand; then it is read from the station name.
//   node dev/unit/tanken_brand_from_name.mjs
// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.brand,K.mark
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => ({ hass: { entities: {}, locale: { language: 'de' } } }), addEventListener: () => {} };
const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/12-tanken.js', import.meta.url), 'utf8');
new Function(src)();
const K = window._casoraTank;
const key = (s) => { const m = K.brand(s); return m && m[0][0]; };

// No brand: the name decides. Cards and list render through K.mark, so one check on K.mark covers them.
for (const [n, k] of [['Esso Express (A1)', 'esso'], ['Shell Hansa', 'shell'], ['AVIA XPress Isolatorweg', 'avia'], ['Total Vlugtlaan', 'totalenergies'], ['TinQ Hoofdweg', 'tinq'],
  ['BP Express Voorbeeldweg', 'bp'], ['Tango Noord', 'tango'], ['OK Express Voorbeeldlaan', 'ok'],
  ['Argos Randweg', 'argos'], ['Pindrive Voorbeeldplein', 'pin drive'], ['Pin & Drive Voorbeeldplein', 'pin drive']]) {
  assert.equal(key({ b: '', n }), k, n);
  assert.ok(K.mark({ b: '', n }, 40, false).includes(K.brand({ b: '', n })[1].replace(/&/g, '&amp;')), 'mark shows the logo: ' + n);
}

// No brand and no whole-word brand in the name: stays brand-less.
for (const n of ['Autoradam', 'Starbucks Plaza', 'Shellingweg 3', 'Tinqueville Hoofdweg', 'Haanstra Hoofdweg', 'Freie Tankstelle Haan', 'Tankstelle Haan Gruiten', 'Okker Hoofdweg', 'Bpx Voorbeeldweg', 'Pin Voorbeeldweg', 'Drive Voorbeeldweg', 'Tangohof 1', 'Argosweg 2']) assert.equal(K.brand({ b: '', n }), null, n);

// A station with a brand keeps only its brand.
assert.equal(key({ b: 'Aral', n: 'Shell Hansa' }), 'aral');
assert.equal(key({ b: 'Pludra Musterstadt', n: '' }), 'pludra');
assert.equal(key({ b: 'BP', n: '' }), 'bp');
assert.equal(K.brand({ b: 'Okker', n: 'BP Express' }), null);  // short key: whole word only, even from the brand

// data-b goes back through K.brand (K.lg reads the fit options from it) and finds the same entry.
const s = { b: '', n: 'JET Hauptstr' };
assert.deepEqual(K.brand(s)[2], { fill: 1 });
const db = /data-b="([^"]*)"/.exec(K.mark(s, 40, false))[1];
assert.equal(K.brand({ b: db }), K.brand(s));
console.log('ok');
