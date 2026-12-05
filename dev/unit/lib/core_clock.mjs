// Runs the header clock out of casora-core.js for tests: casora-time.js first (core loads it itself before it
// defines anything, see the casora-time block in casora-core.js), then the clock helpers, cut out of core at their
// markers (each cut asserts its marker was found). Used by the clock tests so they need not know about the load seam.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (f) => fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
export const timeSource = read('custom_components/casora/scripts/casora-time.js');
export const coreSource = read('custom_components/casora/scripts/casora-core.js');

// The URL core stands at in these tests: import.meta.url is a syntax error inside new Function, so a cut has the
// token replaced by this one.
export const CORE_URL = 'https://ha.example/casora_scripts/casora-core.js?v=22';

// Text of core from `from` up to `to` (both found, `from` kept).
export function coreCut(from, to) {
  const a = coreSource.indexOf(from);
  const b = coreSource.indexOf(to, a);
  assert.ok(a > 0 && b > a, `${from.trim()} … ${to.trim()} in casora-core.js`);
  return coreSource.slice(a, b).replaceAll('import.meta.url', JSON.stringify(CORE_URL));
}

export const CLOCK_FROM = '    // One formatter per locale, zone and options';
const CLOCK_TO = "    if (!customElements.get('casora-clock'))";
const ELEMENT_TO = "    /* alt: the tile's own short form";

// Loads casora-time.js and the clock helpers into `window`. withElement: also the casora-clock element, defined
// through env.customElements; env.Intl stands in for Intl (a test that counts formatters). Returns window.
export function loadCoreClock(window, document, { withElement = false, env = {} } = {}) {
  new Function('window', 'document', timeSource)(window, document);
  const names = ['customElements', 'HTMLElement', 'setTimeout', 'clearTimeout', 'Intl'];
  new Function('window', 'document', ...names, coreCut(CLOCK_FROM, withElement ? ELEMENT_TO : CLOCK_TO))(
    window, document, ...names.map((n) => (n === 'Intl' ? env.Intl || Intl : env[n])));
  return window;
}

// Loads casora-time.js, casoraSinceMs and the tile's _sinceText into `window` / the returned function since(cur)
// ("Seit 14:42" and friends), cut out of core at their markers. document.querySelector gives the root hass.
// time: false when the test brings its own Display zone helpers (a failed casora-time.js).
export function loadCoreSince(window, document, { time = true } = {}) {
  if (time) new Function('window', 'document', timeSource)(window, document);
  new Function('window', 'document', coreCut('  var startC = ', '  window.casoraStateWord = '))(window, document);
  const head = '    _sinceText(cur) {';
  const body = coreCut(head, '\n    }\n').slice(head.length);
  return new Function('window', 'return function (cur) {' + body + '\n};')(window);
}

// For tests that run a local module (the screensaver) on its own: only the Display zone helpers (casora-time.js),
// no core. No root hass (callers pass theirs).
// intl: a stand-in for Intl (a test that counts formatter calls).
export const loadSaverClock = (window, { intl = Intl } = {}) => {
  new Function('window', 'document', 'Intl', timeSource)(window, { querySelector: () => null }, intl);
  return window;
};
// The same for a test of any other local module that shows a clock time or date (they call casoraWall, casoraDayStart,
// casoraTimeZone, casoraDayKey and expect them loaded, as core loads them first). Run it before the module.
export const loadDisplayZone = loadSaverClock;
