// @deckt: custom_components/casora/panel/casora-panel.js#_searchSheet
// The Studio's three modal search pickers (add tile, Studio search, the bell's ignore list) were three copies of
// one sheet, each with its own markup, arrow keys, Enter, Esc, backdrop close, refocus and sidebar offset.
// Expected: _searchSheet owns all of that once; a caller passes its texts, its rows(q) and onPick.
//   node dev/unit/search_sheet.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const noop = () => {};

// ── Load the real panel class ────────────────────────────────────────────────
let Panel = null;
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), construct: () => stub() });
globalThis.window = globalThis;
globalThis.location = { pathname: '/' };
globalThis.matchMedia = (q) => ({ matches: /reduced-motion/.test(q), addEventListener: noop });
globalThis.addEventListener = noop;
globalThis.removeEventListener = noop;
globalThis.setTimeout = () => 0;
globalThis.requestAnimationFrame = () => 0;
globalThis.fetch = () => Promise.reject(new Error('offline'));
globalThis.HTMLElement = class {};
globalThis.innerWidth = 1400;
globalThis.innerHeight = 900;
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem: noop, removeItem: noop }, configurable: true });
globalThis.customElements = { get: () => Panel, define: (n, c) => { Panel = c; }, whenDefined: () => new Promise(noop) };
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"');
const info = console.info;
console.info = noop;
globalThis.document = stub();
new Function(fix(read('custom_components/casora/panel/casora-panel-types.js')))();
new Function(fix(read('custom_components/casora/panel/casora-panel.js')))();
console.info = info;
assert.ok(Panel, 'panel class');
const P = Panel.prototype;
assert.equal(typeof P._searchSheet, 'function', 'the panel has _searchSheet');

// ── A small DOM: elements, classes, events, focus ───────────────────────────
let focused = null;
const docListeners = [];
const mk = (tag) => {
  const cls = new Set();
  const on = {};
  const el = {
    tagName: String(tag).toUpperCase(), children: [], attributes: {}, dataset: {}, style: {}, parentNode: null,
    textContent: '', title: '', value: '', placeholder: '', id: '', type: '',
    get className() { return [...cls].join(' '); },
    set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => cls.add(c)); },
    classList: { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)),
      toggle: (c, f) => ((f === undefined ? !cls.has(c) : f) ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c) },
    get isConnected() { let n = el; while (n.parentNode) n = n.parentNode; return n === root; },
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = el; el.children.push(c); return c; },
    removeChild(c) { const i = el.children.indexOf(c); if (i >= 0) el.children.splice(i, 1); c.parentNode = null; return c; },
    remove() { if (el.parentNode) el.parentNode.removeChild(el); },
    set innerHTML(v) { el.children.slice().forEach((c) => { c.parentNode = null; }); el.children = []; },
    get innerHTML() { return ''; },
    setAttribute(k, v) { el.attributes[k] = String(v); },
    getAttribute(k) { return k in el.attributes ? el.attributes[k] : null; },
    removeAttribute(k) { delete el.attributes[k]; },
    addEventListener(t, f) { (on[t] = on[t] || []).push(f); },
    removeEventListener(t, f) { on[t] = (on[t] || []).filter((x) => x !== f); },
    fire(t, ev) { const e = { target: el, preventDefault() { e.prevented = true; }, stopPropagation() {}, ...ev }; (on[t] || []).slice().forEach((f) => f(e)); return e; },
    focus() { focused = el; },
    scrollIntoView: noop,
    all(pred, out = []) { el.children.forEach((c) => { if (pred(c)) out.push(c); c.all(pred, out); }); return out; },
  };
  return el;
};
const root = Object.assign(mk('root'), { activeElement: null, querySelector: (sel) => root.all((c) => c.classList.contains(sel.replace(/^\./, '')))[0] || null });
Object.defineProperty(root, 'isConnected', { get: () => true });
globalThis.document = {
  createElement: mk, createTextNode: (t) => ({ textContent: t }),
  addEventListener: (t, f) => docListeners.push([t, f]), removeEventListener: (t, f) => { const i = docListeners.findIndex((x) => x[0] === t && x[1] === f); if (i >= 0) docListeners.splice(i, 1); },
};
const press = (key) => {
  // Esc is listened to on the document in the capture phase; arrows and Enter on the input.
  const ev = { key, preventDefault() { ev.prevented = true; }, stopPropagation() {} };
  docListeners.filter((x) => x[0] === 'keydown').forEach((x) => x[1](ev));
  return ev;
};
let timers = [];
globalThis.setTimeout = (f) => { timers.push(f); return timers.length; };
const flush = () => { const t = timers; timers = []; t.forEach((f) => f()); };

// ── The panel and a caller ──────────────────────────────────────────────────
const panelAt = (left, phone) => {
  const p = Object.create(P);
  p.shadowRoot = root;
  p.classList = { contains: (c) => (c === 'phone' ? !!phone : false) };
  p.getBoundingClientRect = () => ({ left, top: 0, width: 1024 - left, height: 700 });
  return p;
};
const byClass = (el, c) => el.all((x) => x.classList.contains(c));
const sheetEl = () => root.children.find((c) => c.classList.contains('msearch')) || null;
const rowsOf = (box) => byClass(box, 'mrow');
const inputOf = (box) => box.all((x) => x.tagName === 'INPUT')[0];
const reset = () => { root.children.slice().forEach((c) => c.remove()); docListeners.length = 0; timers = []; focused = null; root.activeElement = null; };

const ROWS = [
  { head: 'Kitchen' },
  { name: 'Lamp', sub: 'Kitchen', kind: 'Light', title: 'light.lamp', item: { id: 'a' }, data: { entity: 'light.lamp' } },
  { name: 'Fan', sub: 'Kitchen', kind: 'Fan', item: { id: 'b' }, data: { entity: 'fan.fan', now: '1' } },
  { name: 'Oven', sub: 'Kitchen', kind: 'Switch', item: { id: 'c' } },
];
function open(extra = {}, panel = panelAt(0, false)) {
  const calls = { rows: [], picked: [], closed: 0, boxWhenPicked: [] };
  const o = {
    cls: 'uxadd', ids: 'ux', label: 'Search a device', title: 'What now?', sub: 'A line', placeholder: 'Search here',
    rows: (q) => { calls.rows.push(q); return q === 'zzz' ? [{ empty: 'Nothing' }] : ROWS; },
    onPick: (item) => { calls.picked.push(item); calls.boxWhenPicked.push(sheetEl()); },
    onClose: () => { calls.closed += 1; },
    focusOnPhone: false, ...extra,
  };
  panel._searchSheet(o);
  return { calls, box: sheetEl(), panel };
}

// 1. Markup, rows, ids and data fields; the caller's class and id prefix stay.
{
  reset();
  const { calls, box } = open();
  assert.ok(box, 'the sheet is on the panel');
  assert.equal(box.className, 'msearch uxadd');
  assert.equal(box.getAttribute('data-no-i18n'), '');
  assert.equal(byClass(box, 'mbox')[0].getAttribute('aria-label'), 'What now?');
  assert.equal(byClass(box, 'mbox')[0].getAttribute('role'), 'dialog');
  assert.equal(inputOf(box).placeholder, 'Search here');
  assert.equal(inputOf(box).getAttribute('aria-label'), 'Search a device');
  assert.equal(byClass(box, 'mres')[0].id, 'uxres');
  assert.deepEqual(byClass(box, 'mhead').map((h) => h.textContent), ['Kitchen']);
  const rows = rowsOf(box);
  assert.deepEqual(rows.map((r) => r.id), ['uxopt0', 'uxopt1', 'uxopt2']);
  assert.deepEqual(rows.map((r) => r.classList.contains('on')), [true, false, false]);
  assert.equal(rows[0].dataset.entity, 'light.lamp', 'data-* kept');
  assert.equal(rows[1].dataset.now, '1');
  assert.equal(rows[0].title, 'light.lamp');
  assert.equal(byClass(rows[0], 'msub')[0].textContent, 'Kitchen');
  assert.equal(byClass(rows[0], 'mkind')[0].textContent, 'Light');
  assert.equal(inputOf(box).getAttribute('aria-activedescendant'), 'uxopt0');
  assert.deepEqual(calls.rows, [''], 'rows(q) asked once with the empty query');
  assert.deepEqual(byClass(box, 'uxaddh')[0].children.map((c) => c.textContent), ['What now?', 'A line'], 'title and sub in the head');
  // typing asks rows(q) again with the trimmed text; no rows shows the empty text
  inputOf(box).value = '  zzz ';
  inputOf(box).fire('input');
  assert.equal(calls.rows.at(-1), 'zzz');
  assert.equal(rowsOf(box).length, 0);
  assert.deepEqual(byClass(box, 'mempty').map((e) => e.textContent), ['Nothing']);
  assert.equal(inputOf(box).getAttribute('aria-activedescendant'), null, 'nothing to point at');
  console.log('search_sheet: rows ok');
}

// 2. Arrows wrap; Enter picks the marked row; the sheet is closed before onPick runs.
{
  reset();
  const { calls, box } = open();
  const input = inputOf(box);
  const on = () => rowsOf(box).findIndex((r) => r.classList.contains('on'));
  const down = input.fire('keydown', { key: 'ArrowDown' });
  assert.ok(down.prevented);
  assert.equal(on(), 1);
  input.fire('keydown', { key: 'ArrowDown' });
  input.fire('keydown', { key: 'ArrowDown' });
  assert.equal(on(), 0, 'down from the last row wraps to the first');
  input.fire('keydown', { key: 'ArrowUp' });
  assert.equal(on(), 2, 'up from the first row wraps to the last');
  assert.equal(input.getAttribute('aria-activedescendant'), 'uxopt2');
  assert.equal(rowsOf(box)[2].getAttribute('aria-selected'), 'true');
  rowsOf(box)[0].fire('pointermove');
  assert.equal(on(), 0, 'the pointer moves the mark');
  input.fire('keydown', { key: 'ArrowDown' });
  input.fire('keydown', { key: 'Enter' });
  assert.deepEqual(calls.picked, [{ id: 'b' }], 'Enter picks the marked row item');
  assert.equal(calls.boxWhenPicked[0], null, 'the sheet is gone when onPick runs');
  assert.equal(calls.closed, 0, 'a pick is not a close');
  assert.equal(docListeners.length, 0, 'the Esc listener is gone');
  console.log('search_sheet: keys ok');
}

// 3. A click picks too. "keep" repaints instead of closing and focuses the first new row.
{
  reset();
  let shown = 1;
  const rows = () => {
    const r = [{ head: 'New' }];
    for (let i = 0; i < shown; i++) r.push({ name: 'Dev ' + i, item: { n: i } });
    if (shown < 3) r.push({ more: '+2 more', item: { more: true } });
    return r;
  };
  const picked = [];
  const { box } = open({ rows, onPick: (it) => { picked.push(it); if (it.more) { shown = 3; return 'keep'; } return undefined; } });
  assert.equal(rowsOf(box).length, 1);
  const more = byClass(box, 'uxmorerow');
  assert.equal(more.length, 1, 'the "more" link has the caller class');
  assert.equal(more[0].textContent, '+2 more');
  assert.ok(!more[0].classList.contains('mrow'), 'the link is no row');
  inputOf(box).fire('keydown', { key: 'ArrowDown' });
  assert.equal(rowsOf(box).findIndex((r) => r.classList.contains('on')), 0, 'the link is not in the arrow list');
  more[0].onclick();
  assert.equal(sheetEl(), box, 'keep: the sheet is still open');
  assert.equal(rowsOf(box).length, 3, 'keep: repainted with the new rows');
  assert.equal(byClass(box, 'uxmorerow').length, 0);
  assert.equal(focused && focused.id, 'uxopt1', 'focus moves to the first new row');
  assert.equal(docListeners.length, 1, 'keep: Esc still works');
  rowsOf(box)[2].onclick();
  assert.deepEqual(picked.map((x) => x.n ?? 'more'), ['more', 2]);
  assert.equal(sheetEl(), null, 'a normal pick closes');
  console.log('search_sheet: keep ok');
}

// 4. Esc closes and gives focus back; onClose fires; the backdrop does the same, a click inside does not.
{
  reset();
  const opener = mk('button');
  root.activeElement = opener;
  const { calls, box } = open();
  const ev = press('Escape');
  assert.ok(ev.prevented);
  assert.equal(sheetEl(), null, 'Esc closes');
  assert.equal(focused, opener, 'Esc gives focus back to the opener');
  assert.equal(calls.closed, 1, 'onClose after Esc');
  assert.equal(docListeners.length, 0);
  press('Escape');
  assert.equal(calls.closed, 1, 'the listener is gone');

  reset();
  root.activeElement = opener;
  const b = open();
  byClass(b.box, 'mbox')[0].fire('pointerdown', { target: byClass(b.box, 'mbox')[0] });
  assert.equal(sheetEl(), b.box, 'a pointer down inside the sheet does not close it');
  b.box.fire('pointerdown');
  assert.equal(sheetEl(), null, 'the backdrop closes');
  assert.equal(focused, opener, 'the backdrop gives focus back');
  assert.equal(b.calls.closed, 1);
  assert.equal(docListeners.length, 0);
  console.log('search_sheet: esc and backdrop ok');
}

// 5. The footer: small buttons, closing first, then run.
{
  reset();
  const ran = [];
  const { box, calls } = open({ footer: [{ label: 'Other…', run: () => ran.push(sheetEl()) }] });
  const link = byClass(box, 'uxlink');
  assert.equal(link.length, 1);
  assert.equal(link[0].textContent, 'Other…');
  assert.equal(byClass(box, 'uxmore').length, 1);
  link[0].onclick();
  assert.deepEqual(ran, [null], 'closed before run');
  assert.equal(calls.picked.length, 0);
  reset();
  assert.equal(byClass(open({ footer: undefined }).box, 'uxmore').length, 0, 'no footer, no box');
  reset();
  assert.equal(byClass(open({ footer: [] }).box, 'uxmore').length, 1, 'an empty footer keeps its box (the add tile for a page)');
  console.log('search_sheet: footer ok');
}

// 6. Sidebar offset and focus: the sheet starts at the panel's left edge; phone focus only when asked.
{
  reset();
  let o = open({}, panelAt(256, false));
  assert.equal(o.box.style.left, '256px', 'right of the docked sidebar');
  assert.equal(focused, inputOf(o.box), 'desktop: focus at once');
  assert.equal(byClass(o.box, 'mesc').length, 1);
  reset();
  o = open({}, panelAt(0, false));
  assert.equal(o.box.style.left, '0px');
  reset();
  o = open({ focusOnPhone: false }, panelAt(0, true));
  flush();
  assert.equal(focused, null, 'phone: no keyboard unless asked');
  assert.equal(byClass(o.box, 'mesc').length, 0, 'phone: no esc hint');
  reset();
  o = open({ focusOnPhone: true }, panelAt(0, true));
  assert.equal(focused, inputOf(o.box), 'phone with focusOnPhone: focus');
  console.log('search_sheet: offset and focus ok');
}

console.log('search_sheet: ok');
