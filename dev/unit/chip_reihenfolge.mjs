// @deckt: custom_components/casora/panel/casora-panel.js#chipDropIndex,chipMove,_chipPicker
// Issue #279: entity chips in the Studio (_chipPicker) can be dragged into a new order. The chips wrap onto several
// lines, so the drop place comes from both axes (chipDropIndex), and chipMove gives the new list.
//   node dev/unit/chip_reihenfolge.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel.js', import.meta.url), 'utf8');
const grab = (name) => {
  const i = src.indexOf('const ' + name + ' = ');
  assert.ok(i >= 0, name + ' exists');
  return src.slice(i, src.indexOf('\n};\n', i) + 3);
};
const { chipDropIndex, chipMove } = new Function(grab('chipDropIndex') + grab('chipMove') + 'return { chipDropIndex, chipMove };')();

// chipMove: the moved entry lands at the new index, nothing else changes; out of range leaves the list alone.
assert.deepEqual(chipMove(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
assert.deepEqual(chipMove(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
assert.deepEqual(chipMove(['a', 'b'], 1, 0), ['b', 'a']);
assert.deepEqual(chipMove(['a', 'b'], 1, 1), ['a', 'b']);
assert.deepEqual(chipMove(['a', 'b'], 0, 5), ['a', 'b'], 'out of range: unchanged');
const orig = ['a', 'b', 'c'];
chipMove(orig, 0, 2);
assert.deepEqual(orig, ['a', 'b', 'c'], 'the input stays as it was');

// chipDropIndex: the other chips (dragged one left out) in two rows of different widths.
//   row 1 (top 0):  A [0..80]  B [87..187]  C [194..254]
//   row 2 (top 32): D [0..120] E [127..177]
const box = (left, top, width) => ({ left, top, width, height: 26 });
const others = [box(0, 0, 80), box(87, 0, 100), box(194, 0, 60), box(0, 32, 120), box(127, 32, 50)];
assert.equal(chipDropIndex(others, 5, 13), 0, 'left of A: first');
assert.equal(chipDropIndex(others, 50, 13), 1, 'past the middle of A');
assert.equal(chipDropIndex(others, 140, 13), 2, 'past the middle of B');
assert.equal(chipDropIndex(others, 400, 13), 3, 'right of the first row: end of that row, before D');
assert.equal(chipDropIndex(others, 5, 45), 3, 'start of the second row: after the whole first row');
assert.equal(chipDropIndex(others, 70, 45), 4, 'past the middle of D');
assert.equal(chipDropIndex(others, 400, 45), 5, 'far right of the last row: last');
assert.equal(chipDropIndex(others, 400, 300), 5, 'far below: the nearest row is the last');
assert.equal(chipDropIndex(others, 5, -200), 0, 'far above: the first row');
// A pointer between the rows goes to the row whose middle is nearer.
assert.equal(chipDropIndex(others, 5, 31), 3, 'just above row 2: row 2');
assert.equal(chipDropIndex(others, 400, 24), 3, 'just below row 1, far right: end of row 1');
// Rows whose tops differ by a pixel (rounding) still count as one row.
assert.equal(chipDropIndex([box(0, 0, 80), box(87, 0.6, 100)], 150, 13), 2);
assert.equal(chipDropIndex([], 10, 10), 0, 'no others');

// The picker uses both, keeps dragging off for a single chip, and lets the × not start a drag.
const body = src.slice(src.indexOf('  _chipPicker(values, domains, onChange, emptyText, opts) {'), src.indexOf('  // Chips of fixed choices'));
assert.match(body, /const canSort = sortable && list\.length > 1;/, 'one chip alone: no dragging');
assert.match(body, /opts\.sortable === false/, 'callers can switch it off');
assert.match(body, /closest\("button"\)\)\) return;/, 'the × does not start a drag');
assert.match(body, /ev\.altKey && \(ev\.key !== "ArrowLeft"|!ev\.altKey \|\| \(ev\.key !== "ArrowLeft" && ev\.key !== "ArrowRight"\)/, 'Alt+arrow keys move');
assert.match(body, /chipDropIndex\(others\.map\(natural\), lx, ly\)/, 'the drop place from both axes');
// Sorting goes the same way as adding and removing: through onChange with a copy of the new list.
assert.match(body, /list = chipMove\(list, from, to\);\s*onChange\(list\.slice\(\)\);/);

// Lists whose consumer orders by itself (greeting: by id; energy/power: by watts; warning sensors: by level) or where
// order means nothing (bell appliances, "active when on") offer no dragging; the three callers pass the field's switch.
const types = fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel-types.js', import.meta.url), 'utf8');
const field = (text, key) => {
  const i = text.search(new RegExp('(LIST\\("|key: ")' + key + '"'));
  assert.ok(i >= 0, key + ' field exists');
  const j = text.indexOf('\n      {', i + 1);
  return text.slice(i, j > 0 ? j : i + 400);
};
for (const k of ['casora_greeting_people', 'notification_appliances', 'energy_entities', 'power_entities', 'active_entities'])
  assert.match(field(src, k), /sortable: false/, k + ': no dragging');
assert.match(field(types, 'sensors'), /sortable: false/, 'warning sensors: no dragging');
for (const k of ['security_locks', 'scene_entities', 'cameras', 'lights'])
  assert.doesNotMatch(field(src, k), /sortable: false/, k + ': sortable');
for (const k of ['tech_entities', 'outdoor_sensors', 'free_values', 'list_entities'])
  assert.doesNotMatch(field(types, k), /sortable: false/, k + ': sortable');
assert.equal((src.match(/sortable: f\.sortable \}/g) || []).length, 3, 'room, own popup and tile lists pass the switch');

console.log('chip_reihenfolge: ok');
