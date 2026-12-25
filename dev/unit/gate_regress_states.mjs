// Every regression test (dev/qa/regress/) is in a state the gate runs. A test whose "// @zustand:" line names
// another state (such as demo, which needs a private house) is skipped by the full and the patch gate without a word.
//   node dev/unit/gate_regress_states.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const all = fs.readdirSync(path.join(REPO, 'dev/qa/regress'))
  .filter((f) => f.endsWith('.mjs') && f !== 'lib.mjs').map((f) => f.slice(0, -4));

const gate = fs.readFileSync(path.join(REPO, 'dev/qa/gate.sh'), 'utf8');
const states = [...gate.matchAll(/^\s*enter_state +(\w+)/gm)].map((m) => m[1]);
assert.ok(states.length, 'no "enter_state <name>" line in dev/qa/gate.sh');

// Asked of the gate's own runner: what it would run in each of these states.
const planned = new Set();
for (const state of states) {
  const plan = execFileSync(process.execPath, [path.join(REPO, 'dev/qa/pool.mjs'), '--dry-run', '--state', state, '--regress'],
    { encoding: 'utf8', maxBuffer: 1 << 24 });
  for (const m of plan.matchAll(/ regress +(\S+)/g)) planned.add(m[1]);
}
assert.deepEqual(all.filter((id) => !planned.has(id)), [], 'regression tests that no gate state runs');
console.log(`ok gate_regress_states – ${all.length} tests`);
