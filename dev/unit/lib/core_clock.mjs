// Runs the header clock out of casora-core.js for tests: casora-time.js first (core loads it itself before it
// defines anything, see the casora-time block in casora-core.js), then the clock helpers, cut out of core at their
// markers (each cut asserts its marker was found). Used by the clock tests so they need not know about the load seam.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (f) => fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
export const timeSource = read('custom_components/casora/scripts/casora-time.js');
export const coreSource = read('custom_components/casora/scripts/casora-core.js');

// Text of core from `from` up to `to` (both found, `from` kept).
export function coreCut(from, to) {
  const a = coreSource.indexOf(from);
  const b = coreSource.indexOf(to, a);
  assert.ok(a > 0 && b > a, `${from.trim()} … ${to.trim()} in casora-core.js`);
  return coreSource.slice(a, b);
}

export const CLOCK_FROM = '    window.casoraClockText = function';
const CLOCK_TO = "    if (!customElements.get('casora-clock'))";
const ELEMENT_TO = "    /* alt: the tile's own short form";

// Loads casora-time.js and the clock helpers into `window`. withElement: also the casora-clock element, defined
// through env.customElements. Returns window.
export function loadCoreClock(window, document, { withElement = false, env = {} } = {}) {
  new Function('window', 'document', timeSource)(window, document);
  const names = ['customElements', 'HTMLElement', 'setTimeout', 'clearTimeout'];
  new Function('window', 'document', ...names, coreCut(CLOCK_FROM, withElement ? ELEMENT_TO : CLOCK_TO))(
    window, document, ...names.map((n) => env[n]));
  return window;
}
