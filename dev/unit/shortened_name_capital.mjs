// @deckt: custom_components/casora/scripts/casora-core.js#casoraDropCommonPrefix,casoraCapCut custom_components/casora/scripts/local/03-popups.js#_casoraLightSoft,S.short custom_components/casora/scripts/local/49-security-detectors.js#D.names,noRoom
// Issue #283: once the room word or the words every name shares are cut off, the rest kept its lowercase start, so
// English (and other languages that do not capitalize nouns) showed „cooking“, „left“, „right“ instead of „Cooking“,
// „Left“, „Right“. Display only: the rest gets a capital first letter only when something was cut; a name left whole
// and a rest whose first word is deliberately lowercase with a capital inside („iPad“, „eBike“) stay as they are.
//   node dev/unit/shortened_name_capital.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
globalThis.window = globalThis;
globalThis.document = { querySelector: () => null, addEventListener: () => {}, documentElement: {} };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
window.casoraLocale = () => 'en';

// The core's name helpers (as the other unit tests load them).
const core = read('custom_components/casora/scripts/casora-core.js');
const a = core.indexOf('  window.casoraDropCommonPrefix = function');
const b = core.indexOf('  function group(rows, label', a);
assert.ok(a > 0 && b > a, 'core helpers found');
new Function('window', 'document', core.slice(a, b))(window, document);
const D = window.casoraDropCommonPrefix;

assert.deepEqual(D(['Spot left', 'Spot right']), ['Left', 'Right'], 'shared first word cut: the rest starts with a capital');
assert.deepEqual(D(['Blind bath left', 'Blind bath right']), ['Left', 'Right'], 'several shared words');
assert.deepEqual(D(['Lamp éclairage', 'Lamp ceiling']), ['Éclairage', 'Ceiling'], 'non-ASCII first letter');
assert.deepEqual(D(['Apple iPad', 'Apple iPhone']), ['iPad', 'iPhone'], 'a deliberately lowercase word stays');
assert.deepEqual(D(['Bike eBike front', 'Bike city']), ['eBike front', 'City'], 'only the word with an inner capital stays');
assert.deepEqual(D(['Jalousie Bad', 'Jalousie Küche']), ['Bad', 'Küche'], 'German nouns unchanged');
assert.deepEqual(D(['spot left', 'lamp right']), ['spot left', 'lamp right'], 'nothing cut: names stay untouched');
assert.deepEqual(D(['Lamp 1', 'Lamp 2']), ['Lamp 1', 'Lamp 2'], 'bare-number safeguard still applies');

// The light popup's short(name, room), window._casoraLightSoft.short.
const pop = read('custom_components/casora/scripts/local/03-popups.js');
const p0 = pop.lastIndexOf('(function () {', pop.indexOf('if (window._casoraLightSoft) return;'));
const p1 = pop.indexOf('\n})();', p0) + 6;
window.addEventListener = () => {};
window._casoraUI = {};
new Function('window', 'document', pop.slice(p0, p1))(window, document);
const short = window._casoraLightSoft.short;
assert.equal(short('Kitchen cooking', 'Kitchen'), 'Cooking', 'room word cut from the front');
assert.equal(short('Kitchen ceiling light', 'Kitchen'), 'Ceiling light');
assert.equal(short('Kitchen counter', 'Kitchen'), 'Counter');
assert.equal(short('Spot Kitchen', 'Kitchen'), 'Spot', 'room word at the end: as before');
assert.equal(short('Kitchen éclairage', 'Kitchen'), 'Éclairage', 'non-ASCII first letter');
assert.equal(short('Kitchen iPad', 'Kitchen'), 'iPad', 'deliberately lowercase name stays');
assert.equal(short('ceiling light', 'Kitchen'), 'ceiling light', 'no room word: name untouched');
assert.equal(short('Kitchen', 'Kitchen'), 'Kitchen', 'never empty');

// The detector titles of the Security popup drop the room the same way (#225).
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();
new Function(read('custom_components/casora/scripts/local/49-security-detectors.js'))();
const names = window._casoraSecDet.names;
assert.deepEqual(names([{ entity: 'binary_sensor.a', label: 'Hallway smoke detector', sub: 'Hallway' },
  { entity: 'binary_sensor.b', label: 'Bedroom smoke detector', sub: 'Bedroom' }]).map((r) => r.label),
['Smoke detector', 'Smoke detector'], 'room cut from a detector title');
assert.deepEqual(names([{ entity: 'binary_sensor.a', label: 'Hallway iPad motion', sub: 'Hallway' },
  { entity: 'binary_sensor.b', label: 'garage motion sensor', sub: 'Bedroom' }]).map((r) => r.label),
['iPad motion', 'garage motion sensor'], 'iPad stays, a title without its room stays untouched');

console.log('shortened_name_capital: ok');
