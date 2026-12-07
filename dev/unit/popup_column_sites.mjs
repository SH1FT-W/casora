// @deckt: custom_components/casora/scripts/local/01-basis.js#_casoraColumn custom_components/casora/scripts/local/02-devices.js#H.col custom_components/casora/scripts/local/03-popups.js custom_components/casora/scripts/local/05-standard-medien.js custom_components/casora/scripts/local/06-kalender.js#colCard custom_components/casora/scripts/local/11-fussball.js#colCard
// Every popup column site builds the same card as before the column builder (t759, t760): each site's own makeCol
// (or H.col, col, colCard) is cut out of its file twice, from its base release (the old copies, read with `git show`) and from this
// tree (the builder calls), run with invented fields, and the cards are compared deep-equal. No recorded fixture.
// Without the base release in the clone (shallow checkout) the test says so and skips.
//   node dev/unit/popup_column_sites.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { loadLocal } from './lib/local_env.mjs';

const DIR = new URL('../../custom_components/casora/scripts/local/', import.meta.url);
const BASE = 'v26.12.9'; // Stable release before the builder: its files still hold the old copies (a row's 4th entry overrides it)
const SITES = [['02-devices.js', 1, 'makeCol'], ['02-devices.js', 2, 'makeCol'], ['02-devices.js', 3, 'makeCol'], ['02-devices.js', 4, 'makeCol'],
  ['02-devices.js', 5, 'makeCol'], ['02-devices.js', 1, 'H.col'], ['03-popups.js', 1, 'makeCol'], ['03-popups.js', 2, 'makeCol'],
  ['03-popups.js', 3, 'makeCol'], ['03-popups.js', 4, 'makeCol'], ['05-standard-medien.js', 1, 'makeCol'],
  ['05-standard-medien.js', 1, 'col', 'v26.12.12'], ['06-kalender.js', 1, 'colCard', 'v26.12.12'], ['11-fussball.js', 1, 'colCard', 'v26.12.12']];

// Cut the nth definition out of a file's text: from its line to the closing line of the same indent.
function cut(text, file, nth, what) {
  const lines = text.split('\n');
  const head = { makeCol: /^(\s*)(var|const) makeCol = /, 'H.col': /^(\s*)H\.col = function/, col: /^(\s*)var col = function/,
    colCard: /^(\s*)var colCard = function/ }[what];
  const starts = lines.map((l, i) => (head.test(l) ? i : -1)).filter((i) => i >= 0);
  assert.ok(starts[nth - 1] !== undefined, file + ': ' + what + ' #' + nth + ' found');
  const a = starts[nth - 1], indent = head.exec(lines[a])[1];
  let b = a;
  while (!(lines[b].startsWith(indent + '};') && lines[b].length === indent.length + 2)) b++;
  // The old copies read a colStyle / COL_CSS defined just above them; the new ones have none.
  let css = '';
  for (let i = a - 1; i > Math.max(0, a - 40); i--) {
    if (/(var|const) (colStyle|COL_CSS) = /.test(lines[i])) { let j = i; while (!/';\s*$/.test(lines[j])) j++; css = lines.slice(i, j + 1).join('\n'); break; }
  }
  return { css, code: lines.slice(a, b + 1).join('\n') };
}

const KEYSETS = [['a'], ['a', 'b', 'c'], ['hero', 'x_lbl', 'y'], ['camai', 'cam']];
const fieldMap = Object.fromEntries(KEYSETS.flat().map((k) => [k, 'field:' + k]));

function run(text, file, nth, what) {
  const { css, code } = cut(text, file, nth, what);
  const w = loadLocal('01-basis.js');
  const out = [];
  const scope = {
    c: { st: 'sensor.st' }, id: 'sensor.id', entity: { entity_id: 'sensor.ent' }, cfg: { temp: 'sensor.temp' }, watch: ['sensor.w1', 'sensor.w2'],
    fields: fieldMap, fstyle: Object.fromEntries(Object.keys(fieldMap).map((k) => [k, [{ 'stub-style': k }]])),
    sec: (k) => 'sec:' + k, pick: (src, keys) => { const r = {}; keys.forEach((k) => { if (src[k] !== undefined) r[k] = src[k]; }); return r; },
    ui: { entity: 'sensor.ent', triggers_update: ['sensor.w1'], variables: { v: 1 }, extra_styles_col: ' #y { top: 0; }' },
    st: { b: [{ 'min-width': '0' }], x_lbl: null }, f: fieldMap, H: { own: (x) => ({ own: x }) }, window: w,
  };
  const names = Object.keys(scope);
  if (what === 'makeCol') {
    const make = new Function(...names, css + '\n' + code + '\nreturn makeCol;')(...names.map((n) => scope[n]));
    for (const keys of KEYSETS) out.push(make(keys));
  } else if (what === 'col') {
    for (const ui of [scope.ui, { entity: 'sensor.ent2', triggers_update: ['sensor.w2'] }]) {
      scope.ui = ui;
      const make = new Function(...names, css + '\n' + code + '\nreturn col;')(...names.map((n) => scope[n]));
      for (const keys of KEYSETS) out.push(make(keys));
    }
  } else if (what === 'colCard') {
    const make = new Function(...names, css + '\n' + code + '\nreturn colCard;')(...names.map((n) => scope[n]));
    const cal = file.startsWith('06');
    for (const ent of cal ? ['sensor.ent', null] : ['sensor.ent']) { // the calendar also builds a column without an entity
      const call = cal ? (keys, sk) => make(keys, ent, ['sensor.w1'], { calendars: null }, 'sec', sk) : (keys, sk) => make(keys, ent, sk);
      for (const keys of KEYSETS.concat([['wmonth', 'wday']])) { out.push(call(keys, null)); out.push(call(keys, ['a', 'wmonth'])); }
    }
  } else {
    const H = scope.H;
    const make = new Function(...names, css + '\n' + code + '\nreturn H.col;')(...names.map((n) => scope[n]));
    for (const keys of KEYSETS) {
      out.push(make(keys, fieldMap, ['sensor.w1'], 'sensor.ent'));
      out.push(make(keys, fieldMap));
      out.push(make(keys, fieldMap, ['sensor.w1'], 'sensor.ent', ' #x { top: 0; }'));
    }
  }
  return JSON.parse(JSON.stringify(out, (k, v) => (v === undefined ? '__undefined__' : v)));
}

let base = {};
try {
  for (const [file, , , rel = BASE] of SITES) {
    if (!base[rel + ':' + file]) base[rel + ':' + file] = execFileSync('git', ['show', rel + ':custom_components/casora/scripts/local/' + file],
      { cwd: new URL('../../', import.meta.url), encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  }
} catch { base = null; }

if (!base) console.log('skip popup_column_sites: a base release is not in this clone');
else {
  for (const [file, nth, what, rel = BASE] of SITES) {
    const now = fs.readFileSync(new URL(file, DIR), 'utf8');
    assert.deepStrictEqual(run(now, file, nth, what), run(base[rel + ':' + file], file, nth, what), file + ' ' + what + ' #' + nth + ' builds the same card as before');
  }
  console.log('ok popup_column_sites (' + SITES.length + ' sites)');
}
