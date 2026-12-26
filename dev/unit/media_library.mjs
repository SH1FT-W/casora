// The media library's own decisions (59-media-library.js): who gets it, how a folder is shown, the search of the open list,
// the service call, and the text under the search field while the whole-service search runs (the element class on a small
// DOM stand-in, the timer faked). The page in a browser: dev/qa/regress/r9750_media_library.mjs.
// @deckt: custom_components/casora/scripts/local/59-media-library.js#can,kind,match,play,icon,_go,_type,_hits,_line,_keep,up
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/59-media-library.js', import.meta.url), 'utf8');
const win = { casoraTap: () => () => {} };
// Just enough DOM: a tree with class names and texts, found by '.class'.
class Node {
  kids = []; className = ''; text = ''; style = { setProperty() {} }; isConnected = true;
  classList = { add() {}, toggle() {} };
  set textContent(v) { this.text = v; this.kids = []; }
  get textContent() { return this.text; }
  appendChild(n) { this.kids.push(n); return n; }
  setAttribute() {}
  removeAttribute() {}
  querySelectorAll(sel) { return this.kids.flatMap((k) => [...(k.className.split(' ').includes(sel.slice(1)) ? [k] : []), ...k.querySelectorAll(sel)]); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  attachShadow() { this.shadowRoot = new Node(); }
}
let Page;
globalThis.HTMLElement = Node;
globalThis.document = { createElement: () => new Node() };
globalThis.customElements = { get: () => null, define: (name, cls) => { Page = cls; } };
new Function('window', src)(win);
const L = win._casoraMediaLibrary;

const st = (f, state = 'idle') => ({ state, attributes: { supported_features: f } });
assert.equal(L.can(st(512 | 131072)), true);
assert.equal(L.can(st(131072)), false, 'browsing without playing helps nobody');
assert.equal(L.can(st(512)), false);
assert.equal(L.can(st(512 | 131072, 'unavailable')), false);
assert.equal(L.can(undefined), false);

const cover = { title: 'A', can_expand: true, thumbnail: '/x.jpg', media_class: 'album' };
const track = { title: 'T', can_expand: false, thumbnail: '/x.jpg', media_class: 'track' };
assert.equal(L.kind({ children: [cover, cover] }), 'covers');
assert.equal(L.kind({ children: [track, track, track] }), 'list', 'tracks stay a list, although each has the album cover');
assert.equal(L.kind({ children: [{ ...cover, thumbnail: null }] }), 'list');
assert.equal(L.kind({}), 'list');

const list = [{ title: 'Leise Straßen' }, { title: 'Café del Mar' }, { title: null }];
assert.deepEqual(L.match(list, 'strassen leise').map((x) => x.title), ['Leise Straßen']);
assert.deepEqual(L.match(list, 'cafe').map((x) => x.title), ['Café del Mar']);
assert.equal(L.match(list, ' ').length, 3);

const n = { media_content_id: 'a/1', media_content_type: 'album' };
assert.deepEqual(L.play('media_player.x', n, ''), { domain: 'media_player', service: 'play_media', data: { media_content_id: 'a/1', media_content_type: 'album' }, target: { entity_id: 'media_player.x' } });
assert.equal(L.play('media_player.x', n, 'add').data.enqueue, 'add');

// ── The text while the whole-service search runs ───────────────────────────────────────────────────────
const timers = new Map();
let timerId = 0;
globalThis.setTimeout = (fn) => { timers.set(++timerId, fn); return timerId; };
globalThis.clearTimeout = (id) => { timers.delete(id); };
const fire = () => { const due = [...timers.values()]; timers.clear(); due.forEach((fn) => fn()); };
const settle = () => new Promise((done) => setImmediate(done));

const WAIT = 'Wird geladen …', NONE = 'Nichts gefunden', FAIL = 'Die Mediathek antwortet nicht.';
const folder = { title: 'Ordner', can_expand: true, media_content_id: 'dir', media_content_type: 'directory' };
const tree = { '': { title: '', children: [folder, { title: 'Jazz' }] }, dir: { title: 'Ordner', children: [{ title: 'Abendlied' }] } };
// A page on its start level; `asked` holds the searches that wait for an answer.
async function open(features = 4194304) {
  const asked = [], page = new Page();
  page.setConfig({ entity: 'media_player.x' });
  page.hass = { states: { 'media_player.x': st(features) }, callWS: (msg) => (msg.type === 'media_player/search_media'
    ? new Promise((ok, no) => asked.push({ ok: (...items) => ok({ result: items.map((x) => (typeof x === 'string' ? { title: x } : x)) }), no }))
    : Promise.resolve(tree[msg.media_content_id || ''])) };
  await settle();
  const root = page.shadowRoot;
  return {
    page, asked,
    type: (v) => { const f = root.querySelector('.find'); f.value = v; f.oninput(); },
    msg: () => root.querySelector('.msg')?.textContent ?? null,
    titles: () => root.querySelectorAll('.nm').map((n) => n.textContent),
    words: () => root.querySelectorAll('.row').map((r) => r.querySelector('.ty')?.textContent ?? ''),
    root: () => root,
  };
}

let p = await open();
p.type('x');
assert.equal(p.msg(), NONE, 'one letter starts no search');
p.type('xy');
assert.equal(p.msg(), WAIT, 'waiting from the first key that will search');
fire();
assert.equal(p.msg(), WAIT, 'slow answer');
p.asked[0].ok('Xylofon'); await settle();
assert.deepEqual(p.titles(), ['Xylofon']);
assert.equal(p.msg(), null);

p.type('qq'); fire(); p.asked[1].ok(); await settle();
assert.equal(p.msg(), NONE, 'empty answer');

p.type('qz'); fire(); p.asked[2].no(new Error('down')); await settle();
assert.equal(p.msg(), FAIL, 'failed search');

p.type('ja');
assert.deepEqual(p.titles(), ['Jazz'], 'matches of the open list show at once');
assert.deepEqual(p.words(), [''], 'and without a type word');
fire(); p.asked[3].no(new Error('down')); await settle();
assert.deepEqual(p.titles(), ['Jazz'], 'and stay when the search fails');

// An answer or failure that is no longer current.
p = await open();
p.type('ab'); fire();
p.type('abc'); fire();
p.asked[0].ok('Alt'); await settle();
assert.equal(p.msg(), WAIT, 'answer to an older query');
p.type('ab'); fire();
p.asked[0].no(new Error('down')); p.asked[1].no(new Error('down')); await settle();
assert.equal(p.msg(), WAIT, 'failure of an older query');
p = await open();
p.type('qx'); fire();
await p.page._go(folder);
p.type('qx');
p.asked[0].no(new Error('down')); await settle();
assert.equal(p.msg(), WAIT, 'failure of a search from the level before, same words typed again');

// A player without search: the filter of the open list, as before (the field comes with more than 8 entries).
tree[''] = { title: '', children: Array.from({ length: 9 }, (_, i) => ({ title: 'Titel ' + i })) };
timers.clear();
p = await open(0);
p.type('xy');
assert.equal(p.msg(), NONE);
assert.equal(timers.size, 0);

// Back from an opened folder: the words, the search results and the scroll position of the level come back, with no new search.
const content = new Node(), surface = new Node();
content.className = 'content'; content.scrollTop = 0; surface.appendChild(content);
win.casoraPopup = { surface };
p = await open();
p.type('jaz'); fire(); p.asked[0].ok('Jazz Live'); await settle();
assert.deepEqual(p.titles(), ['Jazz Live']);
content.scrollTop = 240;
await p.page._go(folder); await settle();
assert.deepEqual(p.titles(), ['Abendlied']);
assert.equal(content.scrollTop, 0, 'a new level starts at the top');
assert.equal(p.page.up(), true);
await settle();
assert.equal(p.page.shadowRoot.querySelector('.find').value, 'jaz', 'the words are back');
assert.deepEqual(p.titles(), ['Jazz Live'], 'and the results');
assert.equal(content.scrollTop, 240, 'and the scroll position');
assert.equal(p.asked.length, 1, 'without a new search');

// A search that is still on its way when the folder opens changes nothing afterwards.
p = await open();
p.type('abc'); fire();
await p.page._go(folder); await settle();
p.asked[0].ok('Alt'); await settle();
assert.deepEqual(p.titles(), ['Abendlied'], 'a late answer of the search left behind');
// A search left while it waits, runs or has failed is asked again on the way back; a finished one (zero results too) is not.
p = await open();
p.type('jaz'); fire();
await p.page._go(folder); await settle();
p.page.up(); await settle();
assert.equal(p.msg(), WAIT, 'a search left waiting');
fire(); assert.equal(p.asked.length, 2, 'is asked again');
p.asked[1].no(new Error('down')); await settle();
await p.page._go(folder); await settle();
p.page.up(); await settle();
assert.equal(p.msg(), WAIT, 'a search left after it failed');
fire(); assert.equal(p.asked.length, 3);
p.asked[2].ok('Jazz Live'); await settle();
assert.deepEqual(p.titles(), ['Jazz Live']);
p = await open();
p.type('jaz'); fire(); p.asked[0].ok(); await settle();
await p.page._go(folder); await settle();
p.page.up(); await settle();
assert.equal(p.asked.length, 1, 'a finished search with zero results is not asked again');
assert.equal(p.msg(), NONE);

// Back with a search still on its way: it is asked again; the answer of the first ask, late, changes nothing.
p = await open();
p.type('jaz'); fire();
await p.page._go(folder); await settle();
p.page.up(); await settle();
fire(); assert.equal(p.asked.length, 2, 'asked again on the way back');
p.asked[0].ok('Alt'); await settle();
assert.deepEqual(p.titles(), [], 'the old answer shows nothing');
assert.equal(p.msg(), WAIT, 'the new search still runs');
p.asked[1].ok('Jazz Live'); await settle();
assert.deepEqual(p.titles(), ['Jazz Live']);

// A folder answered after the library was left: the popup open now keeps its scroll position.
p = await open();
const wsLate = p.page._hass.callWS;
let lateFolder;
p.page._hass.callWS = (msg) => (msg.media_content_id === 'dir' ? new Promise((ok) => { lateFolder = ok; }) : wsLate(msg));
const going = p.page._go(folder); await settle();
p.page.isConnected = false;  // the library is left, another popup opens and is scrolled
content.scrollTop = 240;
lateFolder(tree.dir); await going; await settle();
assert.equal(content.scrollTop, 240, 'the late answer does not scroll the popup that is open now');

// A folder that fails: the position of the level before comes back, after one failed try and after the next.
const broken = { title: 'Kaputt', can_expand: true, media_content_id: 'broken', media_content_type: 'directory' };
p = await open();
const ws = p.page._hass.callWS;
p.page._hass.callWS = (msg) => (msg.media_content_id === 'broken' ? Promise.reject(new Error('down')) : ws(msg));
content.scrollTop = 240;
await p.page._go(broken); await settle();
assert.equal(p.msg(), FAIL);
content.scrollTop = 0;  // the short error page clamps the position
await p.page._go(broken); await settle();  // the retry
content.scrollTop = 0;
assert.equal(p.page.up(), true); await settle();
assert.equal(content.scrollTop, 240, 'the position is back after the failed folder and its retry');

// A level longer than one step: the rows drawn on it come back, with its scroll position.
class FakeIO { static made = []; constructor(cb) { this.cb = cb; FakeIO.made.push(this); } observe() {} disconnect() {} }
globalThis.IntersectionObserver = FakeIO;
const big = { title: 'Groß', can_expand: true, media_content_id: 'big', media_content_type: 'directory' };
tree.big = { title: 'Groß', children: Array.from({ length: 150 }, (_, i) => ({ title: 'Lied ' + i })) };
p = await open(0);
await p.page._go(big); await settle();
assert.equal(p.titles().length, 60);
FakeIO.made.at(-1).cb([{ isIntersecting: true }]);
assert.equal(p.titles().length, 120);
content.scrollTop = 900;
await p.page._go(folder); await settle();
assert.equal(p.page.up(), true); await settle();
assert.equal(p.titles().length, 120, 'the rows drawn come back');
assert.equal(content.scrollTop, 900);
// The type word under each result of a whole-service search: one word for song, album, artist, playlist and podcast, none for
// the radio and the audiobook (the classes Music Assistant sends). Results are always a list, also with pictures on most.
const found = [
  { title: 'Ruhige Räume', media_class: 'album', can_expand: true, can_play: true, thumbnail: '/a.jpg', media_content_type: 'music' },
  { title: 'Ruhige Räume', media_class: 'track', can_play: true, media_content_type: 'music' },
  { title: 'Ruhige Räume', media_class: 'artist', can_expand: true, thumbnail: '/b.jpg', media_content_type: 'music' },
  { title: 'Morgenlicht', media_class: 'playlist', can_expand: true, thumbnail: '/c.jpg', media_content_type: 'music' },
  { title: 'Testcast', media_class: 'podcast', media_content_type: 'music' },
  { title: 'Testradio Eins', media_class: 'music', can_play: true, media_content_type: 'music' },
  { title: 'Testhörbuch', media_class: 'directory', can_expand: true, media_content_type: 'music' },
];
const words = ['Album', 'Song', 'Künstler', 'Playlist', 'Podcast', '', ''];
p = await open();
p.type('ruhig'); fire(); p.asked[0].ok(...found); await settle();
assert.deepEqual(p.words(), words, 'a word per kind; radio and audiobook none');
assert.ok(p.root().querySelector('.list') && !p.root().querySelector('.covers'), 'results are a list, also with pictures');
await p.page._go(folder); await settle();
assert.equal(p.page.up(), true); await settle();
assert.deepEqual(p.words(), words, 'the words come back with the results after going back');
assert.equal(p.asked.length, 1, 'and no new search');
p.type('ja'); fire(); p.asked[1].ok(...found); await settle();
assert.deepEqual(p.words(), words, 'a new search shows its words');
p.type('titel 1'); assert.deepEqual(p.titles(), ['Titel 1'], 'while a search runs, the match of the open list shows at once');
assert.deepEqual(p.words(), [''], 'and without a word');
console.log('media_library: ok');
