// Patch gate selection by parts of a big script (dev/qa/auswahl-teile.mjs): the scanner keeps brace depth through
// strings, template literals, comments and regexes; a diff hunk lands in its innermost definition; a change reaches
// the globals/elements around it, its callers by unique name, or – weakly – its module.
//   node dev/unit/gate_auswahl_teile.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { depths, units, hunks, placed, reach, findable, named, tags } from '../qa/auswahl-teile.mjs';

// ── depths: braces inside strings, templates, comments and regexes don't count ──
const tricky = [
  '(function () {',                                  // 1
  "  var a = '{', b = \"}\", c = `x ${ {k: 1}.k } {`;", // 2
  '  var re = /[{}]\\}/g; // }',                      // 3
  '  /* { */ var d = 1;',                            // 4
  '  function f() {',                                // 5
  '    return a.replace(/}/, "");',                  // 6
  '  }',                                             // 7
  '})();',                                           // 8
].join('\n') + '\n';
const d = depths(tricky);
assert.deepEqual(d.slice(0, 8), [0, 1, 1, 1, 1, 2, 2, 1], 'depth per line start');
assert.equal(d[8], 0, 'balanced at the end');

// ── units, hunks, placed, reach on a small module ──
const src = [
  '(function () {',                                           // 1
  '  var S = window._casoraDemoSoft = { els: {} };',          // 2
  '  function helperUniqueName(x) {',                         // 3
  '    return x + 1;',                                        // 4
  '  }',                                                      // 5
  '  S.buildRows = function (h) {',                             // 6
  '    return helperUniqueName(h);',                          // 7
  '  };',                                                     // 8
  '  window.casoraDemoPublic = function () {',                // 9
  '    return S.buildRows(2);',                                  // 10
  '  };',                                                     // 11
  '  function open() { return 1; }',                         // 12
  '  window.casoraDemoOther = {',                              // 13
  '    pick: function () { return 3; },',                     // 14
  '    waste: function (h) {',                                // 15
  '      return h;',                                          // 16
  '    }',                                                    // 17
  '  };',                                                     // 18
  '  class DemoCard extends HTMLElement {',                   // 19
  '    connectedCallback() {',                                // 20
  '      this.x = 1;',                                        // 21
  '    }',                                                    // 22
  '  }',                                                      // 23
  "  customElements.define('casora-demo-card', DemoCard);",  // 24
  '})();',                                                    // 25
].join('\n');
const all = units(src);
const find = (kind, name) => all.find((u) => u.kind === kind && u.name === name);
assert.ok(find('iife', 'iife@1'), 'module IIFE');
assert.deepEqual([find('function', 'helperUniqueName').start, find('function', 'helperUniqueName').end], [3, 5]);
assert.deepEqual([find('member', 'S.buildRows').start, find('member', 'S.buildRows').end], [6, 8]);
assert.ok(find('global', 'casoraDemoPublic'));
assert.deepEqual([find('prop', 'casoraDemoOther.waste').start, find('prop', 'casoraDemoOther.waste').end], [15, 17], 'key of a global object');
assert.ok(find('element', 'casora-demo-card'));
assert.ok(find('method', 'connectedCallback'));

assert.deepEqual(hunks('@@ -3,0 +4,2 @@\n+a\n+b\n@@ -10 +12 @@\n-x\n+y\n@@ -20,2 +21,0 @@\n-p\n-q\n'),
  [{ start: 4, end: 5 }, { start: 12, end: 12 }, { start: 21, end: 21, deleted: true }]);

const at = (ln) => placed(src, [{ start: ln, end: ln }], all);
assert.deepEqual(at(4).parts.map((u) => u.name), ['helperUniqueName'], 'innermost definition');
assert.deepEqual(at(4).unplaced, []);
// helper → its caller S.buildRows → S is window._casoraDemoSoft (alias); S.buildRows is also called by casoraDemoPublic.
const r1 = reach(src, at(4).parts, all);
assert.ok(r1.has('_casoraDemoSoft') && r1.has('casoraDemoPublic'), [...r1].join(' '));
assert.equal(r1.weak.size, 0);
// a method → its class → the element registering it
assert.deepEqual([...reach(src, at(21).parts, all)], ['casora-demo-card']);
// a key of a global object → "global.key"
assert.deepEqual([...reach(src, at(16).parts, all)], ['casoraDemoOther.waste']);
// a common name without a unique caller → only weakly the module's globals
const r2 = reach(src, at(12).parts, all);
assert.equal(r2.size, 0);
assert.ok(r2.weak.has('casoraDemoPublic') && r2.weak.has('_casoraDemoSoft'), [...r2.weak].join(' '));
// comment-only changes are no part at all
const withComment = src.replace('    return x + 1;', '    // just a note\n    return x + 1;');
assert.deepEqual(placed(withComment, [{ start: 4, end: 4 }]).parts, []);
// a line outside every unit cannot be placed
assert.equal(placed('var x = 1;\nfoo();\n', [{ start: 2, end: 2 }]).unplaced.length, 1);
// A module that only uses a global from elsewhere does not expose it; one that sets it does.
{
  const src = ['(function () {', '  var UI = window._hub;', '  var S = window._own = {};', '  function f() { return 1; }', '  f();', '})();', ''].join('\n');
  const all = units(src);
  const p = placed(src, [{ start: 5, end: 5 }], all);
  const r = reach(src, p.parts, all);
  assert.ok(!r.has('_hub') && !(r.weak && r.weak.has('_hub')), 'a global the module only reads is not its own');
}

// ── the picker on the real sources: a tag may name an object key (standing) or a member without its object ──
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'auswahl-'));
  try {
    for (const x of ['dev/qa', 'dev/e2e', 'custom_components/casora/scripts', 'dashboards']) fs.cpSync(path.join(REPO, x), path.join(tmp, x), { recursive: true });
    const git = (...a) => execFileSync('git', ['-C', tmp, '-c', 'user.name=t', '-c', 'user.email=t@example.org', ...a]);
    git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'base');
    const picked = (file, after) => {
      const f = path.join(tmp, 'custom_components/casora/scripts/local', file);
      const old = fs.readFileSync(f, 'utf8');
      assert.ok(after.test(old), 'anchor ' + after);
      fs.writeFileSync(f, old.replace(after, '$&\n      var probe = 1;'));
      execFileSync('node', [path.join(tmp, 'dev/qa/auswahl.mjs'), '--basis', 'HEAD', '--out', path.join(tmp, 'out.json')]);
      fs.writeFileSync(f, old);
      return JSON.parse(fs.readFileSync(path.join(tmp, 'out.json'), 'utf8')).files[0].tests;
    };
    const standing = picked('01-basis.js', /^ *standing: function.*$/m);
    for (const t of ['r873_bell_waste_opens', 'r922_waste_put_out']) assert.ok(standing.includes(t), 'standing picks ' + t);
    assert.ok(picked('05-weich-mehr.js', /^ *E\.flowE1Dots = .*\{$/m).includes('r9737_energy_flow_dots_on_lines'), 'flowE1Dots picks r9737');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// ── every @deckt tag (regress and e2e) names a file that exists, and a part of it: in a dashboard script (there the
// picker selects by name) one it can find; elsewhere it ignores the name, so the name must at least be in the text. ──
{
  const files = execFileSync('git', ['-C', REPO, 'ls-files'], { encoding: 'utf8' }).split('\n');
  const known = new Map();
  const has = (f, x) => {
    const script = /^custom_components\/casora\/scripts\/.*\.js$/.test(f);
    if (!known.has(f)) { const src = fs.readFileSync(path.join(REPO, f), 'utf8'); known.set(f, script ? findable(src) : src); }
    return script ? named(x, known.get(f)) : new RegExp('(?<![\\w$])' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w$])').test(known.get(f));
  };
  const dead = [];
  for (const dir of ['dev/qa/regress', 'dev/e2e']) {
    for (const t of fs.readdirSync(path.join(REPO, dir)).filter((x) => x.endsWith('.mjs'))) {
      for (const d of tags(fs.readFileSync(path.join(REPO, dir, t), 'utf8'))) {
        const hit = files.filter((f) => d.re.test(f));
        if (!hit.length) dead.push(`${t}: no file ${d.g}`);
        else for (const x of d.parts || []) if (!hit.some((f) => has(f, x))) dead.push(`${t}: no part ${d.g}#${x}`);
      }
    }
  }
  assert.deepEqual(dead, [], 'dead @deckt tags:\n' + dead.join('\n'));
}
console.log('ok gate_auswahl_teile');
