// @deckt: custom_components/casora/panel/casora-panel-glocke.js#openPicker
// Glocke "Don't notify" picker: the sheet fills the whole window, so with HA's sidebar docked (tablet, 1024 wide)
// its centred box sat half under the sidebar. Expected: the sheet starts at the panel's left edge, like the
// add-tile picker (_uxAdd) and the Studio search (_mSearch).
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
const panel = { _flowGroup: () => ({ parentElement: { dataset: {} } }),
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
const sheet = created.find((c) => c.className === 'msearch gx-add');
assert.ok(sheet, 'the picker sheet is added to the panel');
assert.equal(sheet.style.left, SIDEBAR + 'px', 'the sheet starts at the panel left edge, not under the sidebar');
console.log('glocke_picker_sidebar_offset: ok');
