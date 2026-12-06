// A stage's data-casora-dial names the dial kind the dial builder really drew (value, level or segs). An S7 status stage
// without segs and without progress is drawn as one segment in the tone colour (kind segs), but the attribute said level.
// Runs UI.stage from casora-core.js with stubs, no HA; cases are made up.   node dev/unit/stage_dial_attr.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#stage,dial
import fs from 'node:fs';
import assert from 'node:assert/strict';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const a = core.indexOf('(function () {\n  if (window._casoraUI) return;');
const b = core.indexOf('\n})();', a);
assert.ok(a > 0 && b > a, 'UI block of casora-core.js');
const noop = () => {};
const el = () => new Proxy({ style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, appendChild: noop,
  setAttribute: noop, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] }, { get: (t, k) => (k in t ? t[k] : noop) });
const window = { addEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }), location: { href: '' }, requestAnimationFrame: noop };
const document = { querySelector: () => null, querySelectorAll: () => [], createElement: el, head: el(), body: el(), documentElement: el(),
  addEventListener: noop, getElementById: () => null };
new Function('window', 'document', 'CSS', 'localStorage', 'navigator', 'getComputedStyle', core.slice(a, b + 6))(window, document,
  { supports: () => false }, { getItem: () => null, setItem: noop }, { userAgent: '' }, () => ({ getPropertyValue: () => '' }));
const UI = window._casoraUI;
assert.equal(typeof UI.stage, 'function', 'UI.stage exists');

const kind = (type, o) => { const m = UI.stage(type, o).match(/data-casora-dial="([^"]*)"/); return m ? m[1] : null; };
const seg = [{ ok: true, w: 3 }, { ok: false, tone: 'warn', w: 1 }];

// The case of this fix: S7 without segs and without progress.
assert.equal(kind('status', { text: 'Alles gut', tone: 'good' }), 'segs', 'S7 without segs and progress: one segment, kind segs');
assert.equal(kind('status', { text: 'Fehler', tone: 'bad' }), 'segs', 'S7 bad tone, same');

// Every other case keeps the attribute it has today.
assert.equal(kind('status', { text: 'Offen', segs: seg }), 'segs', 'S7 with segs');
assert.equal(kind('status', { text: 'Läuft', progress: 0.4 }), 'level', 'S7 with progress');
assert.equal(kind('slider', { value: 40 }), 'value', 'S1');
assert.equal(kind('value', { value: 21, min: 5, max: 30 }), 'value', 'S2');
assert.equal(kind('position', { value: 40 }), 'value', 'S3');
assert.equal(kind('progress', { value: 'Läuft', progress: 0.5 }), 'level', 'S4');
assert.equal(kind('chart', { value: '1,2', unit: 'kW', ring: { min: 0, max: 5 } }), 'level', 'S6 with a dial range');
console.log('stage_dial_attr: ok');
