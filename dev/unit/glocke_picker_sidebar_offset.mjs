// @deckt: custom_components/casora/panel/casora-panel-glocke.js#openPicker
// Glocke "Don't notify" picker: it opens through the panel's one search sheet (_searchSheet), which owns the
// offset right of HA's docked sidebar (dev/unit/search_sheet.mjs). Expected: the picker asks the sheet and sets no
// left offset of its own.
//   node dev/unit/glocke_picker_sidebar_offset.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel-glocke.js', import.meta.url), 'utf8');
// A small element stand-in: enough for the picker to be built and shown.
const mk = () => ({
  style: {}, dataset: {}, children: [], textContent: '', innerHTML: '', value: '', className: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  setAttribute() {}, addEventListener() {}, appendChild(c) { this.children.push(c); return c; }, remove() {}, focus() {},
  querySelector: () => mk(), querySelectorAll: () => [],
});
const created = [];
let rows = [];
const proto = {};
const SIDEBAR = 256;
const root = { ...mk(), getElementById: () => null, querySelector: () => null, activeElement: null };
root.appendChild = (c) => { created.push(c); return c; };
let call = null;
const panel = { _searchSheet: (o) => { call = o; }, _flowGroup: () => ({ parentElement: { dataset: {} } }),
  _flowRow: (l, o) => { rows.push(o); return { row: mk() }; },
  shadowRoot: root, classList: { contains: () => false }, _hass: { states: {} }, _state: {},
  getBoundingClientRect: () => ({ left: SIDEBAR, top: 0, width: 768, height: 700 }) };
const box = {
  document: { createElement: mk, addEventListener() {}, removeEventListener() {} },
  customElements: { whenDefined: () => ({ then: (f) => f() }), get: () => ({ prototype: proto }) },
  console, setTimeout: () => 0,
};
box.window = box;
vm.createContext(box);
vm.runInContext(src, box);

proto._casoraBellExclude.call(panel, mk(), { notify: { exclude: [] } }, () => {});
const add = rows.find((r) => r.onTap);
assert.ok(add, 'the "Add device" row is built');
add.onTap();
assert.ok(call, 'the picker opens through _searchSheet');
assert.equal(call.cls, 'gx-add');
assert.equal(call.ids, 'gx');
assert.ok(!created.some((c) => /msearch/.test(c.className)), 'the picker adds no sheet of its own');
assert.ok(call.rows('')[0].empty, 'no device: the sheet shows the empty text');
console.log('glocke_picker_sidebar_offset: ok');
