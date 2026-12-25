// The grid of the layout card (layout-card-modified.js, grid-layout) keeps cards that are already in place.
//   node dev/unit/layout_card_in_place.mjs
// It emptied the grid and filled it again each time it got its card list, also when the list was the same (twice
// while a dashboard loads). A card that is put into the page again restarts its entry animation: the title and the
// tiles came in, vanished and came in again. Counted here: how often each card is put into the grid.
import fs from 'node:fs';
import assert from 'node:assert/strict';

// Just enough DOM for the bundle to load and for the grid's child list.
class Node {
  constructor(name) { this.name = name; this.childNodes = []; this.parentNode = null; this.style = { setProperty() {} }; this.inserted = 0; }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  removeChild(c) { const i = this.childNodes.indexOf(c); assert.ok(i > -1, 'removes only its own children'); this.childNodes.splice(i, 1); c.parentNode = null; return c; }
  insertBefore(c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    const i = ref ? this.childNodes.indexOf(ref) : this.childNodes.length;
    assert.ok(i > -1, 'inserts before one of its own children');
    this.childNodes.splice(i, 0, c); c.parentNode = this; c.inserted++;
    return c;
  }
  appendChild(c) { return this.insertBefore(c, null); }
}
const defined = {};
globalThis.window = globalThis;
globalThis.HTMLElement = class {};
globalThis.customElements = { get: (n) => defined[n], define: (n, c) => { defined[n] = c; }, whenDefined: () => new Promise(() => {}) };
globalThis.document = { createElement: (n) => new Node(n), createTreeWalker: () => ({}), createComment: () => new Node('#comment'),
  querySelector: () => null, addEventListener() {} };
new Function(fs.readFileSync(new URL('../../custom_components/casora/scripts/layout-card-modified.js', import.meta.url), 'utf8'))();
const Grid = defined['grid-layout'];
assert.ok(Grid, 'grid-layout defined');

const card = (name) => new Node(name);
const root = new Node('root');
const grid = Object.create(Grid.prototype);
const own = (k, v) => Object.defineProperty(grid, k, { value: v, writable: true, configurable: true });
own('shadowRoot', { querySelector: () => root });
own('lovelace', { editMode: false });
let media = [];
const place = (cards, hidden = []) => {
  own('cards', cards);
  own('_config', { cards: cards.map(() => ({})) });
  media = cards.map((c) => (hidden.includes(c) ? { matches: false } : null));
  own('_mediaQueries', media);
  cards.forEach((c) => { c.inserted = 0; });
  grid._placeCards();
  return cards.map((c) => c.inserted);
};
const shown = () => root.childNodes.map((c) => c.name).join('');

const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(card);
assert.deepEqual(place([a, b, c]), [1, 1, 1], 'first list: every card goes in once');
assert.equal(shown(), 'abc');
assert.deepEqual(place([a, b, c]), [0, 0, 0], 'same cards again: none is put in again');
assert.equal(shown(), 'abc');
assert.deepEqual(place([a, d, b, c]), [0, 1, 0, 0], 'a new card in the middle: only that one goes in');
assert.equal(shown(), 'adbc');
assert.deepEqual(place([a, d, b, c], [a]), [0, 0, 0, 0], 'a hidden card goes, the others stay');
assert.equal(shown(), 'dbc');
assert.deepEqual(place([a, d, b, c]), [1, 0, 0, 0], 'shown again: back in its place');
assert.equal(shown(), 'adbc');
assert.deepEqual(place([c, a, b]), [1, 0, 0], 'a card moved to the front, one removed');
assert.equal(shown(), 'cab');

// Edit mode wraps every card in HA's options element; leaving it brings the plain cards back.
grid.lovelace = { editMode: true };
place([a, b, c]);
assert.deepEqual(root.childNodes.map((x) => x.name + ':' + x.firstChild.name), ['hui-card-options:a', 'hui-card-options:b', 'hui-card-options:c'], 'edit mode');
grid.lovelace = { editMode: false };
place([a, b, c]);
assert.equal(shown(), 'abc', 'edit mode left: no empty wrapper stays');

console.log('PASS layout_card_in_place');
