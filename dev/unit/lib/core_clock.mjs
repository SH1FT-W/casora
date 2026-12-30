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

// The clock text and date live in casora-time.js; what core keeps starts here (the lines, casoraClockHtml, the element).
export const CLOCK_FROM = '    // Both parts already escaped.';
const CLOCK_TO = "    if (!customElements.get('casora-clock'))";
const ELEMENT_TO = "    /* alt: the tile's own short form";

// Loads casora-time.js and the clock helpers into `window`. withElement: also the casora-clock element, defined
// through env.customElements; env.Intl stands in for Intl (a test that counts formatters). Returns window.
export function loadCoreClock(window, document, { withElement = false, env = {} } = {}) {
  new Function('window', 'document', 'Intl', timeSource)(window, document, env.Intl || Intl);
  const names = ['customElements', 'HTMLElement', 'setTimeout', 'clearTimeout', 'Intl'];
  new Function('window', 'document', ...names, coreCut(CLOCK_FROM, withElement ? ELEMENT_TO : CLOCK_TO))(
    window, document, ...names.map((n) => (n === 'Intl' ? env.Intl || Intl : env[n])));
  return window;
}

// Loads casora-time.js, the clock texts and the relative time of core (window.casoraAgo) into `window`. Date: a test's own clock;
// document: where casora-time.js reads the root hass from.
export function loadCoreAgo(window, Date = globalThis.Date, document = { querySelector: () => null }) {
  new Function('window', 'document', 'Date', timeSource)(window, document, Date);
  loadClockTexts(window);
  new Function('window', 'Date', coreCut('  function ago(', '  var ALARM_WORD = '))(window, Date);
  return window;
}

// Loads casora-time.js, casoraSinceMs and the tile's _sinceText into `window` / the returned function since(cur)
// ("Seit 14:42" and friends), cut out of core at their markers. document.querySelector gives the root hass.
// time: false when the test brings its own Display zone helpers (a failed casora-time.js).
export function loadCoreSince(window, document, { time = true } = {}) {
  if (time) new Function('window', 'document', timeSource)(window, document);
  loadClockTexts(window);
  new Function('window', 'document', coreCut('  var startC = ', '  window.casoraStateWord = '))(window, document);
  // Under an hour _sinceText says casoraAgo, the minutes counted by casoraAgoMin.
  new Function('window', coreCut('  window.casoraAgoMin = function', '  window.casoraDaysAgo = '))(window);
  new Function('window', coreCut('  function ago(', '  var ALARM_WORD = '))(window);
  const head = '    _sinceText(cur) {';
  const body = coreCut(head, '\n    }\n').slice(head.length);
  return new Function('window', 'return function (cur) {' + body + '\n};')(window);
}

// casoraClockAt & co., cut out of core: what a local module writes its clock times with.
export const loadClockTexts = (window) => { new Function('window', coreCut('// casora-clock:begin', '// casora-clock:end'))(window); return window; };

// For tests that run a local module (the screensaver, the popups, "Seit" builders) on its own: only the Display zone helpers
// (casora-time.js: casoraWall, casoraDayStart, casoraTimeZone, casoraDayKey), no core; run it before the module.
// No root hass unless `document` answers one (callers pass theirs).
// intl: a stand-in for Intl (a test that counts formatter calls).
export const loadSaverClock = (window, { intl = Intl, document = { querySelector: () => null } } = {}) => {
  new Function('window', 'document', 'Intl', timeSource)(window, document, intl);
  loadClockTexts(window);
  return window;
};

// The document casoraUse12() reads the profile from (hass.locale.time_format, asked with no argument). Its hass is
// doc.hass: a test sets doc.hass.locale.time_format to '12' or '24' (default '24') and passes doc to the loader.
export function clockDocument() {
  const doc = { hass: { locale: { time_format: '24' } } };
  doc.querySelector = (q) => (q === 'home-assistant' ? { hass: doc.hass } : null);
  return doc;
}

// casoraBattery (the Studio's low-battery limit), cut out of core, for a module that asks it.
export const loadBattery = (window) => {
  new Function('window', coreCut('// casora-battery:start', '// casora-battery:end'))(window);
  return window;
};

// window.casoraSinceWord („seit …“) out of core, over casora-time.js, for a module that asks it. Loads into the
// global `window`; the word reads the global Date.
export const loadSinceWord = (window, { document = { querySelector: () => null } } = {}) => {
  loadSaverClock(window, { document });
  new Function('window', coreCut('// casora-offline:start', '// casora-offline:end'))(window);
  return window;
};

// A history list (casoraTimeList, casoraTimeRow in casora-core.js): the list element holds the time column once, and
// every row is a subgrid row inside it: the first row opens right after the list's tag, all rows come before its
// closing </div>. rows: how many rows the markup holds; 0 for the note of an empty history, which has no list grid.
export function assertTimeList(win, html, rows, where) {
  const count = (s) => html.split(s).length - 1;
  assert.equal(count(win.casoraTimeList), rows ? 1 : 0, where + ': the list holds the time column once');
  assert.equal(count(win.casoraTimeRow), rows, where + ': every row is a subgrid row of the list');
  assert.ok(!/minmax\(64px/.test(html), where + ': no fixed 64 px column');
  if (!rows) return;
  const open = `<div style="${win.casoraTimeList}">`, at = html.indexOf(open), from = at + open.length;
  assert.ok(at >= 0, where + ': the list element');
  assert.match(html.slice(from, html.indexOf(win.casoraTimeRow, from)), /^<div[^>]*style="$/, where + ': the first row comes right after the list');
  // The list closes at the </div> that matches its opening tag (nested divs counted).
  const tag = /<div\b|<\/div>/g;
  let depth = 0, end = -1, m;
  for (tag.lastIndex = at; (m = tag.exec(html));) { depth += m[0] === '</div>' ? -1 : 1; if (!depth) { end = m.index; break; } }
  assert.ok(end > at, where + ': the list closes');
  assert.equal(html.slice(at, end).split(win.casoraTimeRow).length - 1, rows, where + ': every row is before the list closes');
}
