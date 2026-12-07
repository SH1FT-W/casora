// @deckt: custom_components/casora/scripts/local/01-basis.js#_casoraColumn,_casoraColGap
// The popup column builder (window._casoraColumn): one button-card per column of stacked fields.
//   node dev/unit/popup_column_builder.mjs
import assert from 'node:assert/strict';
import { loadLocal } from './lib/local_env.mjs';
loadLocal('01-basis.js');
assert.equal(typeof window._casoraColumn, 'function', 'builder is global');

const base = { entity: 'sensor.x', watch: ['sensor.x'], field: (k) => 'F-' + k, style: () => [{ 'justify-self': 'stretch' }] };
const col = window._casoraColumn(['a', 'b'], base);

assert.equal(col.type, 'custom:button-card');
assert.equal(col.entity, 'sensor.x');
assert.deepEqual(col.triggers_update, ['sensor.x']);
assert.deepEqual(col.tap_action, { action: 'none' });
assert.deepEqual(col.custom_fields, { a: 'F-a', b: 'F-b' });
assert.deepEqual(Object.keys(col.styles.custom_fields), ['a', 'b']);
assert.equal(col.styles.grid[0]['grid-template-areas'], '"a" "b"', 'one grid row per key');
assert.ok(col.card_mod.style.includes('#container { background: transparent !important; }'), 'plain frame CSS');
assert.ok(!col.card_mod.style.includes('@media'), 'no phone padding rule');

// Gap rule: from the gap rule itself, so empty fields leave no hole.
assert.equal(col.extra_styles, window._casoraColGap(['a', 'b']));
assert.ok(col.extra_styles.includes('margin-top: 18px'));
// Gap size and extra CSS are options.
const wide = window._casoraColumn(['a', 'b'], { ...base, gap: 20, extra: ' #x { top: 0; }' });
assert.equal(wide.extra_styles, window._casoraColGap(['a', 'b']).replace('margin-top: 18px', 'margin-top: 20px') + ' #x { top: 0; }');
assert.ok(!wide.extra_styles.includes('margin-top: 18px'));
// A single key has no gap; per-key style comes from the caller.
const one = window._casoraColumn(['a'], { ...base, style: (k) => [{ 'min-width': k }] });
assert.equal(one.extra_styles, '');
assert.deepEqual(one.styles.custom_fields.a, [{ 'min-width': 'a' }]);
// rowGap sets the grid's row-gap; without it the grid keeps '0'.
assert.deepEqual(col.styles.grid[2], { 'row-gap': '0' });
const rg = window._casoraColumn(['a', 'b'], { ...base, rowGap: 'var(--g, 18px)' });
assert.deepEqual(rg.styles.grid[2], { 'row-gap': 'var(--g, 18px)' });
console.log('ok popup_column_builder');
