// Every local escape fallback really escapes: a module may run before casora-core.js is loaded (the loader waits 15 s).
//   node dev/unit/esc_fallbacks.mjs
// Each single-line `esc = … window.casoraEsc …;` in scripts/local/*.js is evaluated twice:
//   1. window = {} (core late): & < > " ' come out as entities, null/undefined do not throw,
//   2. window = { casoraEsc: <core's esc> }: the output is exactly core's.
// @deckt: casora-core.js#casoraEsc, local/01-basis.js#casoraBadgeOfflineName, local/43-aufgaben.js, local/39-update-prompt.js, local/50-waste-out.js
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = new URL('../../', import.meta.url);
const SCRIPTS = new URL('custom_components/casora/scripts/', ROOT);
const LOCAL = new URL('local/', SCRIPTS);

// Core's esc: run the casora-esc block against a fake window.
const core = fs.readFileSync(new URL('casora-core.js', SCRIPTS), 'utf8');
const a = core.indexOf('// casora-esc:begin'), b = core.indexOf('// casora-esc:end');
assert.ok(a >= 0 && b > a, 'casora-esc block in casora-core.js');
const coreWin = {};
new Function('window', core.slice(a, b))(coreWin);
const coreEsc = coreWin.casoraEsc;
assert.equal(typeof coreEsc, 'function', 'core defines window.casoraEsc');

const found = [];
for (const f of fs.readdirSync(LOCAL).filter((n) => n.endsWith('.js')).sort()) {
  fs.readFileSync(new URL(f, LOCAL), 'utf8').split('\n').forEach((line, i) => {
    const m = line.match(/\b(?:var|const|let)\s+esc\s*=\s*(.*window\.casoraEsc\s*(?:\|\||\?).*);\s*(?:\/\/.*)?$/);
    if (m) found.push({ where: 'local/' + f + ':' + (i + 1), expr: m[1] });
  });
}
assert.ok(found.length > 30, 'found a plausible number of esc fallbacks, got ' + found.length);

const NASTY = '& < > " \'';
const bad = [];
for (const { where, expr } of found) {
  const make = (win) => new Function('window', 'return (' + expr + ');')(win);
  try {
    const out = String(make({})(NASTY));
    const rest = out.replace(/&(?:amp|lt|gt|quot|apos|#39|#34|#38|#60|#62);/g, '');
    if (/[<>"'&]/.test(rest)) bad.push(where + ': fallback leaves raw characters: ' + JSON.stringify(out));
    for (const v of [null, undefined]) make({})(v);
    const withCore = make({ casoraEsc: coreEsc });
    for (const s of [NASTY, 'plain', 'a<b>&"c\'', '', null, undefined, 5]) {
      assert.equal(withCore(s), coreEsc(s), where + ': with core present the output differs for ' + JSON.stringify(s));
    }
  } catch (e) {
    if (e.name === 'AssertionError') throw e;
    bad.push(where + ': throws ' + e.message);
  }
}
assert.equal(bad.length, 0, bad.join('\n'));
console.log('esc_fallbacks: ' + found.length + ' fallbacks escape; with core present the output is core\'s');
