// "How long ago" has one home: casoraAgo in casora-core.js (words) over casoraAgoCount in casora-time.js (number).
// Fails when other code in the scripts or the templates builds its own „vor … Std.“. Call window.casoraAgo instead;
// protected spaces or a capital letter go on its result.   node dev/unit/ago_guard.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const ROOT = new URL('../../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, ROOT), 'utf8');

// A string starting „vor “ that a value is put into, with „Std.“ close behind.
const OWN = /['"`]vor(?:\s|\\u00a0|\\xa0|&nbsp;)(?:\\?['"`]|\$\{)(?=[\s\S]{0,400}?Std\.)/gi;
const found = [];
const scan = (name, text) => {
  for (const m of text.matchAll(OWN)) found.push(name + ':' + text.slice(0, m.index).split('\n').length);
};

const DIR = 'custom_components/casora/scripts/';
for (const f of fs.readdirSync(new URL(DIR, ROOT), { recursive: true }).filter((f) => f.endsWith('.js'))) {
  let text = read(DIR + f);
  if (f === 'casora-core.js') {
    const own = text.match(/\n  function ago\(ms, short\) \{[\s\S]*?\n  \}\n/);
    assert.ok(own, 'the shared function in casora-core.js');
    text = text.replace(own[0], '\n'.repeat(own[0].split('\n').length - 1));   // line numbers stay
  }
  scan(f, text);
}
const walk = (node, name) => {
  if (typeof node === 'string') scan(name, node);
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, name ? name + '.' + k : k);
};
walk(JSON.parse(read('dashboards/casora/button_card_templates.json')), '');

assert.deepEqual(found, [], 'own „vor … Std.“, call window.casoraAgo instead');
console.log('ago_guard: ok');
