// @deckt: custom_components/casora/scripts/local/*.js
// Guard: no popup column card is built by hand outside the builder (window._casoraColumn in 01-basis.js).
// Tell-tale: a custom:button-card literal whose grid areas come from keys.map(...).
//   node dev/unit/popup_column_no_copies.mjs [dir]    (dir: scripts to scan, default scripts/local)
import fs from 'node:fs';
import assert from 'node:assert/strict';

const DIR = process.argv[2] || new URL('../../custom_components/casora/scripts/local/', import.meta.url).pathname;
const AREAS = /'grid-template-areas': keys\.map\(/g;
const copies = [];
const files = fs.readdirSync(DIR).filter((n) => n.endsWith('.js') && n !== '01-basis.js').sort();
assert.ok(files.length > 10, 'scripts found in ' + DIR);
for (const f of files) {
  const s = fs.readFileSync(DIR + '/' + f, 'utf8');
  let m;
  while ((m = AREAS.exec(s))) {
    if (s.slice(Math.max(0, m.index - 1500), m.index).includes("type: 'custom:button-card'")) copies.push(f + ':' + s.slice(0, m.index).split('\n').length);
  }
}
assert.deepEqual(copies, [], 'column card built by hand, use window._casoraColumn: ' + copies.join(', '));
console.log('ok popup_column_no_copies');
