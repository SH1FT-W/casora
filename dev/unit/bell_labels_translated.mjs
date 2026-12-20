// Every bell message built as "<name> + German words" reads in the user's language (#417: on an English setup the
// bell showed "Front Door Lock verriegelt", because only "… entriegelt" had a pattern, not "… verriegelt").
// The labels are taken from the bell module itself, so a new "name + '…'" message without a pattern turns this red.
//   node dev/unit/bell_labels_translated.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#_casoraNotify
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { phrases } from './lib/i18n_phrases.mjs';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const i18n = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-i18n.js', import.meta.url), 'utf8');
const start = core.indexOf('(function () {\n  if (window._casoraNotify) return;');
assert.ok(start > 0, 'bell module found');
const mod = core.slice(start, core.indexOf('\n})();', start));

// label: name + ' verriegelt' / label: (appl.name || name) + ' fertig' (a name, then fixed German words, nothing after)
const suffixes = [...new Set([...mod.matchAll(/label:\s*\(?[\w.]+(?:\s*\|\|\s*[\w.]+)?\)?\s*\+\s*'([^']+)'(?!\s*\+)/g)].map((m) => m[1]))];
assert.ok(suffixes.includes(' verriegelt') && suffixes.includes(' ist angekommen'), 'bell labels found: ' + suffixes.join('|'));

let hass = { language: 'en', locale: { language: 'en' } };
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = {
  readyState: 'complete', hidden: false,
  querySelector: (q) => (q === 'home-assistant' ? { hass } : null),
  querySelectorAll: () => [], addEventListener: () => {}, getElementById: () => null,
  createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} },
};
globalThis.addEventListener = () => {};
const tables = phrases();
window.__casoraI18nPhrases = tables;
try { new Function('customElements', 'MutationObserver', i18n)({ whenDefined: () => new Promise(() => {}), get: () => null }, class { observe() {} }); } catch (e) { /* no browser */ }
assert.equal(typeof window.casoraTr, 'function', 'translator loaded');

const NAME = 'Front Door Lock';
const missing = [];
for (const lang of Object.keys(tables).sort()) {
  hass = { language: lang, locale: { language: lang } };
  for (const s of suffixes) {
    const out = window.casoraTr(NAME + s);
    if (out === NAME + s || out.includes(s.trim()) || !out.includes(NAME)) missing.push(lang + ': "' + NAME + s + '" -> "' + out + '"');
  }
}
assert.deepEqual(missing, [], 'bell labels without a translation:\n' + missing.join('\n'));
console.log('bell_labels_translated: ok (' + suffixes.length + ' labels × ' + Object.keys(tables).length + ' languages)');
