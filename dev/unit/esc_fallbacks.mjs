// Every local escape fallback really escapes: a module may run before casora-core.js is loaded (the loader waits 15 s).
//   node dev/unit/esc_fallbacks.mjs
// Each `esc = …` declaration in scripts/local/*.js that guards on window.casoraEsc (`casoraEsc ||`, `casoraEsc ?` or
// `typeof window.casoraEsc`; one line or several, up to the `;` at bracket depth 0) is evaluated twice:
//   1. window = {} (core late): & < > " ' come out as entities, null/undefined do not throw,
//   2. window = { casoraEsc: <core's esc> }: the output is exactly core's.
// Every line with such a guard must lie inside one of those declarations, else the test fails (a fallback it cannot run).
// @deckt: custom_components/casora/scripts/local/*.js custom_components/casora/scripts/casora-core.js#casoraEsc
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

const GUARD = /casoraEsc\s*(?:\|\||\?)|typeof\s+window\.casoraEsc/;
const found = [];
const unreached = [];
for (const f of fs.readdirSync(LOCAL).filter((n) => n.endsWith('.js')).sort()) {
  const src = fs.readFileSync(new URL(f, LOCAL), 'utf8');
  const lineAt = (pos) => src.slice(0, pos).split('\n').length;
  const covered = new Set();
  for (const m of src.matchAll(/\b(?:var|const|let)\s+esc\s*=\s*/g)) {
    const start = m.index + m[0].length;
    let depth = 0, end = -1;
    for (let k = start; k < src.length; k++) {
      const c = src[k];
      if ('({['.includes(c)) depth++;
      else if (')}]'.includes(c)) depth--;
      else if (c === ';' && depth === 0) { end = k; break; }
    }
    assert.ok(end > 0, 'local/' + f + ':' + lineAt(m.index) + ': esc declaration without an end');
    const expr = src.slice(start, end);
    if (!GUARD.test(expr)) continue;
    found.push({ where: 'local/' + f + ':' + lineAt(m.index), expr });
    for (let l = lineAt(m.index); l <= lineAt(end); l++) covered.add(l);
  }
  src.split('\n').forEach((line, i) => {
    if (GUARD.test(line) && !covered.has(i + 1)) unreached.push('local/' + f + ':' + (i + 1));
  });
}
assert.equal(unreached.length, 0, 'a casoraEsc fallback the test cannot run: ' + unreached.join(', '));
assert.ok(found.length > 0, 'found esc fallbacks');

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
