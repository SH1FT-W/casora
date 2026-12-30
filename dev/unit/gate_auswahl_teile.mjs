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
const tpl = (name) => fs.readdirSync(path.join(REPO, 'dev/qa/regress')).filter((x) => x.endsWith('.mjs') && x !== 'lib.mjs')
  .filter((x) => tags(fs.readFileSync(path.join(REPO, 'dev/qa/regress', x), 'utf8')).some((d) => /button_card_templates/.test(d.g) && (d.parts || []).includes(name)))
  .map((x) => x.replace(/\.mjs$/, ''));
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'auswahl-'));
  try {
    for (const x of ['dev/qa', 'dev/e2e', 'custom_components/casora/scripts', 'custom_components/casora/panel', 'custom_components/casora/studio_schema.py', 'dashboards', 'tools', 'dev/casora_mock/entity.py']) fs.cpSync(path.join(REPO, x), path.join(tmp, x), { recursive: true });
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

    // ── --eng, the release gate: tagged tests stay, a change everything depends on no longer runs everything ──
    const run = (file, change, ...args) => {
      const f = path.join(tmp, file), old = fs.readFileSync(f, 'utf8'), now = change(old);
      assert.notEqual(now, old, 'changed ' + file);
      fs.writeFileSync(f, now);
      execFileSync('node', [path.join(tmp, 'dev/qa/auswahl.mjs'), '--basis', 'HEAD', ...args, '--out', path.join(tmp, 'out.json')]);
      fs.writeFileSync(f, old);
      const out = JSON.parse(fs.readFileSync(path.join(tmp, 'out.json'), 'utf8'));
      return { ...out, picked: out.files[0].tests, arbeit: [...(out.states.arbeit.e2e || []), ...(out.states.arbeit.regress || [])] };
    };
    const local = 'custom_components/casora/scripts/local/';
    const eng = run(local + '01-basis.js', (s) => s.replace(/^ *standing: function.*$/m, '$&\n      var probe = 1;'), '--eng');
    for (const t of ['r873_bell_waste_opens', 'r922_waste_put_out']) assert.ok(eng.picked.includes(t), '--eng keeps the tagged ' + t);
    for (const t of ['r12_licht_popup_nie_leer', 't03_neues_dashboard', 'r07_zuhause_home']) assert.ok(eng.arbeit.includes(t), '--eng always runs ' + t);
    // A whole-file tag on a small module holds, also when the change sits in a part no test names (#482: _play).
    const lib = run(local + '59-media-library.js', (s) => s.replace("node.classList.add('busy');", "$& var probe = 1;"), '--eng');
    assert.ok(lib.picked.includes('r9750_media_library'), 'whole-file tag of the media library');
    const TPL = 'dashboards/casora/button_card_templates.json';
    const room = (s) => { const t = JSON.parse(s); t.casora_room.probe = 1; return JSON.stringify(t, null, 2); };
    const wide = run(TPL, room), narrow = run(TPL, room, '--eng');
    assert.ok(narrow.picked.length && narrow.picked.length < wide.picked.length / 2, `a changed room template: ${narrow.picked.length} of ${wide.picked.length}`);
    // Another template's tagged tests stay out, the changed template's come along.
    const trash = tpl('casora_trash'), roomTests = tpl('casora_room');
    assert.ok(trash.length && roomTests.length, 'tags to compare');
    for (const t of roomTests) assert.ok(narrow.picked.includes(t), '--eng keeps the tagged ' + t);
    assert.ok(trash.some((t) => !narrow.picked.includes(t)), 'a tag on another template does not count');
    // The studio: its fixed set, not every test that opens it; stored-data code still runs its states in full.
    const studio = run('custom_components/casora/panel/casora-panel-settings.js', (s) => s + '\n// x\nwindow.probe = 1;\n', '--eng');
    assert.ok(studio.arbeit.includes('r160_studio_bedienpfade') && studio.arbeit.length < 60, `studio: ${studio.arbeit.length} tests`);
    // Lists only the static checks read start no test house at all.
    const allow = run('tools/display-zone-allow.txt', (s) => s + '# x\n', '--eng');
    assert.deepEqual(Object.values(allow.states).map((s) => s.komplett), [false, false, false]);
    assert.equal(allow.arbeit.length, 0);
    // Python without a tagged test: the first-start house in full, the fixed sets in the main one.
    const py = run('custom_components/casora/studio_schema.py', (s) => s + '\nPROBE = 1\n', '--eng');
    assert.ok(py.states.frisch.komplett && !py.states.arbeit.komplett, 'Python: frisch in full, arbeit not');
    for (const t of ['r12_licht_popup_nie_leer', 'r160_studio_bedienpfade']) assert.ok(py.arbeit.includes(t), 'Python runs ' + t);
    // The mock house changes nearly every round: its fixed sets, not all states. A build script alone: nothing.
    const mock = run('dev/casora_mock/entity.py', (s) => s + '\nPROBE = 1\n', '--eng');
    assert.ok(!mock.states.arbeit.komplett && mock.arbeit.includes('t03_neues_dashboard') && mock.arbeit.includes('r160_studio_bedienpfade'), 'mock: the fixed sets');
    assert.equal(run('tools/build-templates.py', (s) => s + '\n# x\n', '--eng').arbeit.length, 0);
    // The harness itself still means everything.
    assert.equal(run('dev/qa/pool.mjs', (s) => s + '\n// x\n', '--eng').states.arbeit.komplett, true);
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
