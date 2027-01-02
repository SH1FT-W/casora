// The media library's own decisions (59-media-library.js): who gets it, how a folder is shown, the search of the open list,
// the service call, and the text under the search field while the whole-service search runs (the element class on a small
// DOM stand-in, the timer faked). The page in a browser: dev/qa/regress/r9750_media_library.mjs.
// @deckt: custom_components/casora/scripts/local/59-media-library.js#can,kind,match,play,playOn,canPlayOn,isMA,icon,_go,_type,_hits,_line,_play,_mark,_keep,up,bar,_showView,_restore,_openPlayer,_npPaint,_npHeldLength,_npSeekAria
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/59-media-library.js', import.meta.url), 'utf8');
const winHandlers = {};   // window listeners by event type (the bar's resize and gesture ends): { fn, capture }
const isCapture = (opts) => opts === true || !!(opts && opts.capture);
// casoraTap as the page meets it: a touchend on a tap target is taken here (stopPropagation), as core's casoraTap does.
const win = { handlers: winHandlers, innerWidth: 1280,
  casoraTap: (root, match, fn) => {
    if (match === 'button') root.addEventListener('touchend', (ev) => {
      const hit = ev.path.slice().reverse().find((n) => n._do || (n.attrs && n.attrs['data-casora-svc']));
      if (!hit) return;
      ev.stopPropagation();
      fn(hit, ev);
    }, true);
    return () => {};
  },
  addEventListener(t, fn, opts) { (winHandlers[t] ||= []).push({ fn, capture: isCapture(opts) }); },
  removeEventListener(t, fn) { winHandlers[t] = (winHandlers[t] || []).filter((h) => h.fn !== fn); } };
const winFire = (t, ev = {}) => (winHandlers[t] || []).slice().forEach((h) => h.fn(ev));
// The events in the browser's order: capture from the window down to the target, then bubble back up. stopPropagation ends it.
const dispatch = (path, type, ev = {}) => {
  let stopped = false;
  Object.assign(ev, { type, path, target: path[path.length - 1], composedPath: () => path.slice().reverse(), stopPropagation() { stopped = true; } });
  const run = (n, capture) => {
    for (const h of ((n.handlers || {})[type] || []).slice()) { if (h.capture === capture) h.fn(ev); if (stopped) return; }
  };
  for (const n of path) { run(n, true); if (stopped) return; }
  for (const n of [...path].reverse()) { run(n, false); if (stopped) return; }
};
// Just enough DOM: a tree with class names, texts and attributes, found by '.class'.
class Node {
  kids = []; className = ''; text = ''; style = { setProperty() {} }; isConnected = true; scrollTop = 0; attrs = {}; handlers = {};
  querySelectorAll(sel) {
    const cs = sel.split(',').map((s) => s.trim().slice(1));
    const hit = (k) => cs.some((c) => k.className.split(' ').includes(c));
    return this.kids.flatMap((k) => [...(hit(k) ? [k] : []), ...k.querySelectorAll(sel)]);
  }
  parent = null; rect = { left: 0, width: 0 };
  // The class names as a set, on className (what querySelector reads).
  get classList() {
    const n = this, names = () => n.className.split(' ').filter(Boolean);
    const put = (xs) => { n.className = [...new Set(xs)].join(' '); };
    return {
      add: (...c) => put([...names(), ...c]),
      remove: (...c) => put(names().filter((x) => !c.includes(x))),
      contains: (c) => names().includes(c),
      toggle: (c, force) => { const on = force === undefined ? !names().includes(c) : !!force; n.classList[on ? 'add' : 'remove'](c); return on; },
    };
  }
  // data-* attributes as dataset (camelCase keys), so the real seek code reads and deletes them as in a browser.
  get dataset() {
    const n = this, key = (k) => 'data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
    return new Proxy({}, { get: (_, k) => n.attrs[key(k)], set: (_, k, v) => { n.setAttribute(key(k), v); return true; },
      deleteProperty: (_, k) => { delete n.attrs[key(k)]; return true; } });
  }
  getBoundingClientRect() { return this.rect; }
  getRootNode() { return null; }
  closest(sel) { for (let n = this; n; n = n.parent) if (n.className.split(' ').includes(sel.slice(1))) return n; return null; }
  set textContent(v) { this.kids.forEach((k) => k.detach()); this.text = v; this.kids = []; }
  get textContent() { return this.text; }
  detach() { this.isConnected = false; this.kids.forEach((k) => k.detach()); }
  appendChild(n) { this.kids.push(n); n.parent = this; return n; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, fn, opts) { (this.handlers[t] ||= []).push({ fn, capture: isCapture(opts) }); }
  removeEventListener() {}
  fire(t, ev = {}) { (this.handlers[t] || []).slice().forEach((h) => h.fn(ev)); }
  contains(n) { return !!n && (n === this || this.kids.some((k) => k.contains(n))); }
  focus() { this.focused = true; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  attachShadow() { this.shadowRoot = new Node(); }
  // The one element of the slider's markup the bar looks for: its first class name becomes a child node.
  set innerHTML(html) { this.kids.forEach((k) => k.detach()); this.kids = []; const m = /class="([^"]*)"/.exec(html); if (m) { const c = new Node(); c.className = m[1]; this.kids.push(c); } }
}
let Page;
let testHass = null;   // what the page finds at home-assistant (L.open reads it)
globalThis.HTMLElement = Node;
globalThis.document = { createElement: () => new Node(), querySelector: () => ({ hass: testHass }) };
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

// Failed row actions: Home Assistant must not show its own error as well as Casora's named message.
globalThis.CustomEvent = class { constructor(type, options) { this.type = type; Object.assign(this, options); } };
async function failedAction(how) {
  const calls = [], notices = [], page = new Page();
  page.setConfig({ entity: 'media_player.x' });
  page._hass = {
    states: { 'media_player.x': st(512 | 2097152) },
    callService: (...args) => { calls.push(args); return Promise.reject(new Error('service failed')); },
  };
  page._path = [{ children: [{ title: 'Song Name', can_play: true, can_expand: false,
    media_content_id: 'song/1', media_content_type: 'music' }] }];
  page.dispatchEvent = (event) => notices.push(event.detail.message);
  page._paint();
  const row = page.shadowRoot.querySelector('.row');
  (how === 'add' ? row.kids[1] : row.kids[0])._do();
  await settle();
  return { calls, notices };
}
for (const how of ['', 'add']) {
  const result = await failedAction(how);
  assert.equal(result.calls.length, 1, `${how || 'play'} makes one service call`);
  assert.equal(result.calls[0][4], false, `${how || 'play'} suppresses Home Assistant's error notification`);
  assert.deepEqual(result.notices, ['Konnte nicht abgespielt werden: Song Name'], `${how || 'play'} keeps Casora's named failure`);
}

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

// ── A song tapped in an opened album or playlist plays on from there (Music Assistant with start_item) ──────────
const ma = { entities: { 'media_player.ma': { platform: 'music_assistant' }, 'media_player.other': { platform: 'sonos' } },
  services: { music_assistant: { play_media: { fields: { start_item: {} } } } } };
assert.equal(L.canPlayOn(ma, 'media_player.ma'), true);
assert.equal(L.canPlayOn({ ...ma, services: { music_assistant: { play_media: { fields: {} } } } }, 'media_player.ma'), false, 'an older Music Assistant has no start_item');
assert.equal(L.canPlayOn(ma, 'media_player.other'), false, 'another integration keeps the plain play');
assert.equal(L.canPlayOn({ entities: {}, services: {} }, 'media_player.ma'), false, 'no registry entry and no service: as today');
assert.equal(L.canPlayOn({}, 'media_player.ma'), false, 'missing parts of hass are tolerated');
assert.deepEqual(L.playOn('media_player.ma', { media_content_id: 'album/1', media_content_type: 'album' }, { media_content_id: 'track/3' }), {
  domain: 'music_assistant', service: 'play_media', data: { media_id: 'album/1', media_type: 'album', enqueue: 'replace', start_item: 'track/3' }, target: { entity_id: 'media_player.ma' } });

const song = (i) => ({ title: 'S' + i, can_expand: false, can_play: true, media_class: 'track', media_content_id: 'track/' + i, media_content_type: 'music' });
const album = { title: 'Album', media_class: 'album', media_content_id: 'album/1', media_content_type: 'album', can_play: true, can_expand: true, children: [1, 2, 3, 4].map(song) };
tree['album/1'] = album;
async function onAlbum(hass, attrs = { media_content_id: 'track/1' }, level = album) {
  const calls = [], page = new Page();
  page.setConfig({ entity: 'media_player.ma' });
  const states = { 'media_player.ma': { state: 'playing', attributes: { supported_features: 512 | 131072 | 2097152, ...attrs } } };
  page.hass = { ...hass, states, callWS: (msg) => Promise.resolve(tree[msg.media_content_id || '']),
    callService: (...a) => { calls.push(a); return Promise.resolve(); } };
  await settle();
  await page._go(level); await settle();
  const rowsOf = () => page.shadowRoot.querySelectorAll('.row');
  return { page, calls, states, tap: (i) => rowsOf()[i].kids[0]._do(), rows: rowsOf, settle };
}
let a = await onAlbum(ma);
a.tap(2); await settle();
assert.deepEqual(a.calls, [['music_assistant', 'play_media', { media_id: 'album/1', media_type: 'album', enqueue: 'replace', start_item: 'track/3' }, { entity_id: 'media_player.ma' }, false]],
  'song 3 starts the album and replaces the queue');

a = await onAlbum(ma);
a.page._q = 'S3'; a.page._paint();
assert.equal(a.rows().length, 1, 'the filter of the album keeps one song');
a.rows()[0].kids[0]._do(); await settle();
assert.equal(a.calls[0][1], 'play_media');
assert.equal(a.calls[0][0], 'music_assistant', 'a filtered album still plays on');
assert.equal(a.calls[0][2].start_item, 'track/3');

a = await onAlbum(ma);
a.page._found = [song(3)]; a.page._paint();
a.rows()[0].kids[0]._do(); await settle();
assert.deepEqual(a.calls[0], ['media_player', 'play_media', { media_content_id: 'track/3', media_content_type: 'music' }, { entity_id: 'media_player.ma' }, false],
  'a song in the search results plays alone, as today');

a = await onAlbum({ entities: {}, services: {} });
a.tap(2); await settle();
assert.deepEqual(a.calls[0], ['media_player', 'play_media', { media_content_id: 'track/3', media_content_type: 'music' }, { entity_id: 'media_player.ma' }, false],
  'a player without the field sends the song alone, as today');

// The mark: a play-on marks the playing song only; a single song sent with L.play keeps its mark when the player names it differently.
const on = () => a.rows().filter((r) => r.className.split(' ').includes('on')).map((r) => r.querySelector('.nm').textContent);
a = await onAlbum(ma);
a.tap(2); await settle();
a.states['media_player.ma'].attributes.media_content_id = 'track/4';
a.page._mark();
assert.deepEqual(on(), ['S4'], 'only the song that plays is marked, not the tapped one');
a.states['media_player.ma'].attributes.media_content_id = 'radio/elsewhere';
a.page._mark();
assert.deepEqual(on(), [], 'after a play-on a player that names another item leaves no mark');

a = await onAlbum(ma);
a.page._found = [song(3)]; a.page._paint();
a.rows()[0].kids[0]._do(); await settle();
a.states['media_player.ma'].attributes.media_content_id = 'radio/elsewhere';
a.page._mark();
assert.deepEqual(on(), ['S3'], 'a single song sent with L.play keeps its mark while the player names another item');

// A play-on, then another list that holds the tapped song but not the playing one: nothing is marked.
a = await onAlbum(ma);
a.tap(2); await settle();
a.states['media_player.ma'].attributes.media_content_id = 'track/4';
tree['album/2'] = { title: 'Zweites', media_class: 'album', media_content_id: 'album/2', media_content_type: 'album', can_play: true, can_expand: true, children: [song(3), song(5)] };
await a.page._go(tree['album/2']); await settle();
assert.deepEqual(on(), [], 'the tapped song of the other list is not marked');

// A Music Assistant player whose playing id is in no row marks no row, even when its title matches a row.
a = await onAlbum(ma, { media_content_id: 'track/99', media_title: 'S2', media_artist: '' });
a.page._mark();
assert.deepEqual(on(), [], 'a playing id in no row marks no row');
// ── The bar under the page (what it shows) ─────────────────────────────────────────────────────────────
const PAUSE = 1, SEEK = 2, VOL = 4, NEXT = 32, RESUME = 16384;
const ALL = 512 | 131072 | PAUSE | SEEK | VOL | NEXT | RESUME;
const pl = (f, state = 'playing', extra = {}) => ({ state, attributes: { supported_features: f, media_duration: 214, volume_level: 0.3, ...extra } });
assert.deepEqual(L.bar(pl(ALL), true, false), { show: true, line: true, knob: true, playPause: true, next: true, volume: true });
assert.equal(L.bar(pl(ALL), false, false).volume, false, 'no volume on the phone');
assert.equal(L.bar(pl(ALL & ~SEEK), true, false).knob, false, 'a player that cannot jump: the line without a knob');
assert.equal(L.bar(pl(ALL & ~SEEK), true, false).line, true);
assert.equal(L.bar(pl(ALL, 'playing', { media_duration: null }), true, false).line, false, 'radio: no position line');
assert.equal(L.bar(pl(ALL, 'idle'), true, false).show, false, 'idle: no bar');
for (const s of ['off', 'unavailable', 'unknown']) assert.equal(L.bar(pl(ALL, s), true, false).show, false, s + ': no bar');
assert.equal(L.bar(pl(ALL, 'paused'), true, false).show, true, 'paused keeps the bar');
assert.equal(L.bar(pl(ALL & ~NEXT), true, false).next, false, 'a button the player does not support is not shown');
assert.equal(L.bar(pl(ALL & ~PAUSE), true, false).playPause, false);
assert.equal(L.bar(pl(ALL & ~VOL), true, false).volume, false);
const viewOnly = L.bar(pl(ALL), true, true);
assert.deepEqual(viewOnly, { show: true, line: true, knob: false, playPause: false, next: false, volume: false }, 'View only: switches nothing');

// The page: the volume is Casora's own slider (UI.slider), a View only player gets none, the phone none.
const sliderCalls = [];
win._casoraUI = { tokens: {}, slider: (o) => { sliderCalls.push(o); return '<div class="hui-sl" data-casora-slider="x"></div>'; } };
// Stand-ins for casora-core.js: the position (no clock: the stored position), the bar's sync and the mm:ss clock.
const synced = [];
win._casoraNPPos = (r) => (r.pos == null || r.pos === '' ? null : { pos: Number(r.pos), dur: Number(r.dur), frac: Number(r.pos) / Number(r.dur), skip: false });
win._casoraNPBarSync = (f) => synced.push(f);
win._casoraNPClock = (x) => { const s = Math.max(0, Math.round(x)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); };
const PLAYER = 'media_player.x';
const SONG = { state: 'playing', attributes: { supported_features: ALL, media_duration: 214, media_position: 61,
  media_position_updated_at: '2026-12-25T12:00:00+00:00', volume_level: 0.3, is_volume_muted: false,
  media_title: 'Quiet rooms', media_artist: 'Mara Field', friendly_name: 'Bad' } };
const browse = { '': { title: '', children: [{ title: 'Ordner', can_expand: true, media_content_id: 'dir', media_content_type: 'directory' }, { title: 'Jazz' }] },
  dir: { title: 'Ordner', children: [{ title: 'Abendlied' }, { title: 'Morgenlied' }] } };
const calls = [], services = [];
const setHass = (states) => {
  testHass = { states, callService: (...a) => services.push(a), callWS: (msg) => { calls.push(msg); return Promise.resolve(browse[msg.media_content_id || '']); } };
  return testHass;
};
const scroller = new Node(), popSurface = { el: null, querySelector: (s) => (s === '.content' ? scroller : s === 'casora-media-library' ? popSurface.el : null), getRootNode: () => ({ host: null }) };
const from = { title: 'Media popup' };
const opened = [];
win.casoraPopup = { current: from, surface: popSurface, open: (cfg) => opened.push(cfg), close() {}, moreInfo() {} };
const browseCount = () => calls.filter((c) => c.type === 'media_player/browse_media').length;
const titlesOf = (page) => page.shadowRoot.querySelectorAll('.nm').map((n) => n.textContent);

setHass({ [PLAYER]: SONG });
assert.equal(L.open(PLAYER), true);
const cfg1 = opened.at(-1);
const page1 = new Page(); popSurface.el = page1;
page1.setConfig(cfg1.content);
page1.hass = testHass; await settle();
assert.deepEqual(sliderCalls.at(-1).svc, { domain: 'media_player', service: 'volume_set', field: 'volume_level', scale: [0, 1, 0.01], target: { entity_id: PLAYER } });
assert.ok(page1.shadowRoot.querySelector('.np-row'), 'the bar is drawn on a wide screen while the song plays');
assert.equal(page1.shadowRoot.querySelectorAll('.np-vol').length, 1);

win.innerWidth = 390;
const sliders = sliderCalls.length;
page1.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(sliderCalls.length, sliders, 'no slider on the phone');
assert.equal(page1.shadowRoot.querySelectorAll('.np-vol').length, 0);
win.innerWidth = 1280;

// A View only player: no controls, no slider, the song still shows.
win.casoraViewOnly = (id) => id === PLAYER;
page1.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(page1.shadowRoot.querySelectorAll('.np-k').length, 0, 'View only: no control in the bar');
assert.equal(page1.shadowRoot.querySelectorAll('.np-vol').length, 0);
win.casoraViewOnly = () => false;
page1.hass = setHass({ [PLAYER]: SONG }); await settle();

// An idle player: no bar at all.
page1.hass = setHass({ [PLAYER]: { ...SONG, state: 'idle' } }); await settle();
assert.equal(page1.shadowRoot.querySelectorAll('.np-row').length, 0, 'idle: no bar');
page1.hass = setHass({ [PLAYER]: SONG }); await settle();

// While a finger holds a slider, a state change repaints nothing; the bar catches up when the finger lifts.
const held = page1.shadowRoot.querySelector('.np-row');
page1._npDrag = true;
page1.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, volume_level: 0.5 } } }); await settle();
assert.equal(page1.shadowRoot.querySelector('.np-row'), held, 'no repaint during a drag');
page1._npDragEnd();
fire();   // the repaint waits one tick, after the event that ended the gesture
assert.notEqual(page1.shadowRoot.querySelector('.np-row'), held, 'repainted once the finger lifts');

// The way to the Player popup and back: same level, words and scroll, without a new browse call.
await page1._go({ media_content_id: 'dir', media_content_type: 'directory' }); await settle();
assert.deepEqual(titlesOf(page1), ['Abendlied', 'Morgenlied']);
scroller.scrollTop = 120;
const before = browseCount();
let trip = null;
win._casoraNotifyOpenViaCard = (id, done) => { trip = win._casoraBackNext; done(true); };
page1._openPlayer();
assert.equal(typeof trip.fn, 'function', 'the Player popup gets a way back');
assert.equal(browseCount(), before, 'opening the Player popup browses nothing');
assert.equal(opened.length, 1, 'the library popup is not reopened by the trip itself');

trip.fn();
const cfg2 = opened.at(-1);
const page2 = new Page(); popSurface.el = page2;
page2.setConfig(cfg2.content);
page2.hass = testHass; await settle();
assert.equal(browseCount(), before, 'back restores the level without a browse call');
assert.deepEqual(titlesOf(page2), ['Abendlied', 'Morgenlied'], 'the same level');
assert.equal(scroller.scrollTop, 120, 'the same scroll position');
assert.equal(page2.up(), true); await settle();
assert.deepEqual(titlesOf(page2), ['Ordner', 'Jazz'], 'the library way up still works after the round trip');
cfg2.back();
assert.equal(opened.at(-1), from, 'the level above the first page leads back to where the library was opened from');

// Repeated trips: the way back still leads to the same place and the path does not grow.
popSurface.el = page2; await page2._go({ media_content_id: 'dir', media_content_type: 'directory' }); await settle();
win._casoraBackNext = null;
page2._openPlayer();
const trip2 = win._casoraBackNext;
trip2.fn();
const cfg3 = opened.at(-1);
const page3 = new Page(); popSurface.el = page3;
page3.setConfig(cfg3.content);
page3.hass = testHass; await settle();
assert.equal(page3._path.length, 2, 'the path does not grow with repeated trips');
page3.up(); await settle();
cfg3.back();
assert.equal(opened.at(-1), from, 'every trip leads back to the same place');

// ── The song line of the bar: the time counts on, a new length shows, no position starts at 0, the seek's aria ───────
const lineOf = (page) => ({ fill: page.shadowRoot.querySelectorAll('.hm-fill')[0], label: page.shadowRoot.querySelectorAll('.hm-pos')[0],
  seek: page.shadowRoot.querySelectorAll('.hm-seek')[0], len: page.shadowRoot.querySelectorAll('.hm-len')[0] });
const pz = new Page(); popSurface.el = pz;
pz.setConfig({ entity: PLAYER }); pz.hass = setHass({ [PLAYER]: SONG }); await settle();
let ln = lineOf(pz);
assert.equal(ln.label.textContent, '1:01', 'the time played');
assert.equal(ln.len.textContent, '3:34', 'the length');
for (const k of ['data-np-ent', 'data-np-pos', 'data-np-dur', 'data-np-at', 'data-np-play']) {
  assert.equal(ln.label.getAttribute(k), ln.fill.getAttribute(k), k + ' on the time label as on the bar: the one-second tick reads it');
}
assert.equal(ln.label.getAttribute('data-np-play'), '1', 'a playing song: the time counts on');
assert.equal(ln.seek.getAttribute('aria-valuemin'), '0');
assert.equal(ln.seek.getAttribute('aria-valuemax'), '214');
assert.equal(ln.seek.getAttribute('aria-valuenow'), '61');
assert.equal(ln.seek.getAttribute('aria-valuetext'), '1:01 / 3:34', 'as the Player popup seek');
assert.equal(ln.seek.getAttribute('data-np-seek'), PLAYER);

pz.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, media_duration: 300 } } }); await settle();
ln = lineOf(pz);
assert.equal(ln.seek.getAttribute('data-np-dur'), '300', 'a new length: the seek scale follows');
assert.equal(ln.len.textContent, '5:00', 'and the length label');

const noPos = { ...SONG, attributes: { ...SONG.attributes, media_position: undefined, media_position_updated_at: undefined, media_duration: 214 } };
pz.hass = setHass({ [PLAYER]: noPos }); await settle();
ln = lineOf(pz);
assert.equal(ln.fill.style.width, '0%', 'a length without a position: the line starts at 0, not full');
assert.equal(ln.label.textContent, '0:00');
assert.equal(ln.seek.getAttribute('aria-valuenow'), '0');
pz.hass = setHass({ [PLAYER]: SONG }); await settle();

// Keys: the bar's keys get their Tab marks from the keyboard script, as the popup's controls do (no tabindex of their own).
assert.equal(pz.shadowRoot.querySelectorAll('.np-k')[0].hasAttribute('tabindex'), false);

// Muted: the fill stands at 0 and the value reads „Stumm“, as the Player popup's slider does.
pz.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, is_volume_muted: true } } }); await settle();
assert.equal(sliderCalls.at(-1).value, 0);
assert.equal(sliderCalls.at(-1).label, 'Stumm');
pz.hass = setHass({ [PLAYER]: SONG }); await settle();

// The volume follows the window across 760 px at once, and its listener goes with the element.
win.innerWidth = 390; winFire('resize');
assert.equal(pz.shadowRoot.querySelectorAll('.np-vol').length, 0, 'the window turned narrow: no volume without a state change');
win.innerWidth = 1280; winFire('resize');
assert.equal(pz.shadowRoot.querySelectorAll('.np-vol').length, 1);
const resizers = (winHandlers.resize || []).length;
pz.disconnectedCallback();
assert.equal((winHandlers.resize || []).length, resizers - 1, 'the resize listener is removed with the element');

// The bar waits for the gesture to end: a finger's pointerup comes before its touchend, a mouse ends at pointerup.
const pg = new Page(); pg.setConfig({ entity: PLAYER }); pg.hass = setHass({ [PLAYER]: SONG }); await settle();
const rowOf = () => pg.shadowRoot.querySelectorAll('.np-row')[0];
const titled = (t) => setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, media_title: t } } });
pg.shadowRoot.fire('pointerdown', { pointerType: 'touch', target: pg.shadowRoot.querySelector('.np-me') });
pg.hass = titled('Second'); await settle();
const heldRow = rowOf();
winFire('pointerup', { pointerType: 'touch' });
assert.equal(rowOf(), heldRow, 'a finger lifted: the bar waits for touchend');
winFire('touchend', { touches: [{}] });
assert.equal(rowOf(), heldRow, 'another finger still on the screen: still waiting');
winFire('touchend', { touches: [] });
fire();
assert.notEqual(rowOf(), heldRow, 'the touch is over: the bar is drawn');
assert.equal(pg.shadowRoot.querySelectorAll('.np-t')[0].textContent, 'Second');

pg.shadowRoot.fire('pointerdown', { pointerType: 'mouse', target: pg.shadowRoot.querySelector('.np-me') });
pg.hass = titled('Third'); await settle();
const mouseHeld = rowOf();
winFire('pointerup', { pointerType: 'mouse' });
fire();
assert.notEqual(rowOf(), mouseHeld, 'a mouse button up: drawn at once');

pg.shadowRoot.fire('pointerdown', { pointerType: 'touch', target: pg.shadowRoot.querySelector('.np-me') });
pg.hass = titled('Fourth'); await settle();
const cancelled = rowOf();
winFire('touchcancel', { touches: [] });
fire();
assert.notEqual(rowOf(), cancelled, 'a cancelled touch is over too');

pg.shadowRoot.fire('pointerdown', { pointerType: 'mouse', target: pg.shadowRoot.querySelector('.np-me') });
pg.hass = titled('Fifth'); await settle();
const mouseCancelled = rowOf();
winFire('pointercancel', { pointerType: 'mouse' });
fire();
assert.notEqual(rowOf(), mouseCancelled, 'a cancelled mouse gesture is over too');

// ‹ in the Player popup when the player is unavailable: back to the popup the library was opened from, else close.
let closed = 0;
win.casoraPopup.close = () => { closed += 1; };
setHass({ [PLAYER]: SONG });
assert.equal(L.open(PLAYER), true);
const cfgB = opened.at(-1);
const pB = new Page(); popSurface.el = pB;
pB.setConfig(cfgB.content); pB.hass = testHass; await settle();
win._casoraNotifyOpenViaCard = (id, done) => { done(true); };
pB._openPlayer();
const tripB = win._casoraBackNext;
setHass({ [PLAYER]: { ...SONG, state: 'unavailable' } });
tripB.fn();
assert.equal(opened.at(-1), from, 'the player is gone: back to the popup the library was opened from');

setHass({ [PLAYER]: SONG });
assert.equal(L.open(PLAYER, undefined, null), true);
const pC = new Page(); popSurface.el = pC;
pC.setConfig(opened.at(-1).content); pC.hass = testHass; await settle();
pC._openPlayer();
const tripC = win._casoraBackNext;
setHass({ [PLAYER]: { ...SONG, state: 'unavailable' } });
tripC.fn();
assert.equal(closed, 1, 'no popup to go back to: the popup closes');

// The page has no slider code of its own: the volume is UI.slider, the seek is the shared code (data-np-seek), and the
// page listens to no move event. A move listener planted in the page fails this test.
assert.equal(sliderCalls.at(-1).svc.service, 'volume_set');
assert.doesNotMatch(src, /addEventListener\(\s*['"][a-z]*move['"]/, 'a move listener in the page: the shared slider code drives it');
assert.doesNotMatch(src, /L\.clock\s*=/, 'the clock is the one of casora-core.js');
assert.match(src, /window\._casoraNPClock\(/);
// The bar's ground is opaque in every theme: the popup's tint over the dialog surface, not the row fill.
assert.match(src, /\.np\{[^}]*background:var\(--ml-ground\)/);
assert.doesNotMatch(src, /\.np\{[^}]*--ml-fill/);

// ── Taps on the page: a tap that stops its touchend does not hold the bar; the bar repaints after the gesture ─────────────
// The window hears the touchend first (capture), the tap handler below stops it; the bar still repaints.
for (const k of Object.keys(winHandlers)) delete winHandlers[k];
const sroot = (pg) => pg.shadowRoot;
const npOf = (pg) => sroot(pg).querySelector('.np');
const keysOf = (pg) => sroot(pg).querySelectorAll('.np-k');
const iconOf = (k) => k.kids[0].getAttribute('icon');

const quiet = new Page(); popSurface.el = quiet;
quiet.setConfig({ entity: PLAYER }); quiet.hass = setHass({ [PLAYER]: { ...SONG, state: 'idle' } }); await settle();
assert.equal(quiet.shadowRoot.querySelectorAll('.np-row').length, 0);
const jazz = quiet.shadowRoot.querySelectorAll('.go')[1];   // a row: its tap is stopped by casoraTap and does nothing
dispatch([win, sroot(quiet), jazz], 'pointerdown', { pointerType: 'touch' });
dispatch([win, sroot(quiet), jazz], 'touchend', { touches: [] });
quiet.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(quiet.shadowRoot.querySelectorAll('.np-row').length, 1, 'a tap on a row, then a new state: the bar appears');

const pp = new Page(); popSurface.el = pp;
pp.setConfig({ entity: PLAYER }); pp.hass = setHass({ [PLAYER]: SONG }); await settle();
const pauseKey = keysOf(pp)[0];
dispatch([win, sroot(pp), npOf(pp), pauseKey], 'pointerdown', { pointerType: 'touch' });
dispatch([win, sroot(pp), npOf(pp), pauseKey], 'touchend', { touches: [] });
pp.hass = setHass({ [PLAYER]: { ...SONG, state: 'paused' } }); await settle();
assert.equal(iconOf(keysOf(pp)[0]), 'mdi:play', 'a tap on pause, then paused: the key turns to play');
dispatch([win, sroot(pp), npOf(pp), keysOf(pp)[0]], 'pointerdown', { pointerType: 'touch' });
dispatch([win, sroot(pp), npOf(pp), keysOf(pp)[0]], 'touchend', { touches: [] });
pp.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(iconOf(keysOf(pp)[0]), 'mdi:pause', 'and back to pause on the next tap');

// A drag on the seek while the state changes: the seek's own touchend still finds its element; the bar repaints after it.
const sk = new Page(); popSurface.el = sk;
sk.setConfig({ entity: PLAYER }); sk.hass = setHass({ [PLAYER]: SONG }); await settle();
const seekEl = sroot(sk).querySelector('.hm-seek');
const doc = new Node();   // the document: the seek's own touchend listener sits there (casora-core.js)
let seekFound = null;
doc.addEventListener('touchend', () => { seekFound = seekEl.isConnected; }, true);
dispatch([win, sroot(sk), npOf(sk), seekEl], 'pointerdown', { pointerType: 'touch' });
sk.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, media_title: 'Next song' } } }); await settle();
assert.equal(seekEl.isConnected, true, 'a state change during the drag leaves the bar as it is');
dispatch([win, doc, sroot(sk), npOf(sk), seekEl], 'touchend', { touches: [] });
assert.equal(seekFound, true, 'the seek finds its element when its touchend comes');
assert.equal(sroot(sk).querySelector('.hm-seek'), seekEl, 'no repaint inside the event');
fire();
assert.notEqual(sroot(sk).querySelector('.hm-seek'), seekEl, 'the bar repaints after the gesture');

// A press on a row holds nothing: a new state while the row is pressed is drawn at once.
const rowPress = new Page(); popSurface.el = rowPress;
rowPress.setConfig({ entity: PLAYER }); rowPress.hass = setHass({ [PLAYER]: { ...SONG, state: 'idle' } }); await settle();
dispatch([win, sroot(rowPress), sroot(rowPress).querySelectorAll('.go')[1]], 'pointerdown', { pointerType: 'touch' });
rowPress.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(sroot(rowPress).querySelectorAll('.np-row').length, 1, 'a press on a row does not hold the bar');

// ── A finger holds the position line while the song changes: the real seek code of casora-core.js on the bar's elements ──
// The seek block is cut out of casora-core.js as dev/unit/np_seek.mjs does. The finger holds the line at 50 % of 214 s, the
// song changes to 120 s, and the finger moves again to the same 50 % before it lifts. On this branch that second move is
// needed, because the seek code keeps the seconds of its last move; the newer seek code keeps the place and needs no move.
const coreText = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const seekCut = (name) => {
  const a = coreText.indexOf('// ' + name + ':start'), b = coreText.indexOf('// ' + name + ':end');
  assert.ok(a > 0 && b > a, 'block ' + name + ' missing');
  return coreText.slice(a, b);
};
const seekDoc = new Node();   // the document the seek code listens on
seekDoc.querySelector = (q) => (q === 'home-assistant' ? { hass: testHass } : null);
// The newer seek code watches the bar with a MutationObserver; this stand-in keeps those calls quiet.
globalThis.MutationObserver = class { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} };
const seekWin = { _casoraNPPos: win._casoraNPPos, _casoraNPBarSync: () => {}, _casoraNPBarsFor: () => [], _casoraNPSeekMark: () => {}, casoraHaptic: () => {} };
new Function('window', 'document', seekCut('casora-np-seek'))(seekWin, seekDoc);
const LONG = (secs) => ({ state: 'playing', attributes: { ...SONG.attributes, media_duration: secs } });
const touchAt = (x) => ({ touches: [{ identifier: 1, clientX: x, clientY: 20 }], cancelable: true, preventDefault() {} });
const noTouch = { touches: [], cancelable: true, preventDefault() {} };
// A finger goes down on the line at `from` px and moves to `to` px (the track is 200 px wide: 100 px is 50 %).
const press = (h, from, to) => {
  dispatch(h.path(), 'pointerdown', { pointerType: 'touch', clientX: from, clientY: 20, button: 0 });
  dispatch(h.path(), 'touchstart', touchAt(from));
  dispatch(h.path(), 'touchmove', touchAt(to));
};
// Each test below opens its own bar.
const holdBar = async (fillWidth) => {
  const hp = new Page(); popSurface.el = hp;
  hp.setConfig({ entity: PLAYER }); hp.hass = setHass({ [PLAYER]: SONG }); await settle();
  const sr = hp.shadowRoot, np = sr.querySelector('.np');
  sr.querySelector('.hm-seek').querySelector('.hm-track').rect = { left: 0, width: 200 };
  if (fillWidth) sr.querySelector('.hm-fill').style.width = fillWidth;
  return { hp, sr, np, path: () => [win, seekDoc, sr, np, sr.querySelector('.hm-seek')] };
};
{
  const h = await holdBar();
  const sent = services.length;
  press(h, 90, 100);   // the finger holds the line at 50 % of 214 s
  assert.equal(h.sr.querySelector('.hm-seek').classList.contains('drag'), true);
  h.hp.hass = setHass({ [PLAYER]: LONG(120) }); await settle();   // the song changes during the hold
  dispatch(h.path(), 'touchmove', touchAt(100));   // the finger moves again to the same 50 % (see the block comment)
  dispatch(h.path(), 'touchend', noTouch);
  assert.deepEqual(services.slice(sent), [['media_player', 'media_seek', { seek_position: 60 }, { entity_id: PLAYER }]],
    'release at 50 % of the 120 s song');
  fire();
}
{
  // The held bar is updated in place: the same nodes, the place under the still finger in the new length.
  const h = await holdBar();
  const q = (s) => h.sr.querySelector(s);
  const before = { seek: q('.hm-seek'), fill: q('.hm-fill'), label: q('.hm-pos'), len: q('.hm-len') };
  press(h, 90, 100);
  h.hp.hass = setHass({ [PLAYER]: LONG(120) }); await settle();
  assert.equal(q('.hm-seek'), before.seek, 'same seek node');
  assert.equal(q('.hm-fill'), before.fill, 'same fill node');
  assert.equal(q('.hm-pos'), before.label, 'same time label node');
  assert.equal(q('.hm-len'), before.len, 'same length node');
  assert.equal(before.fill.style.width, '50.00%', 'fill still 50 %');
  assert.equal(before.label.textContent, '1:00', 'time label: 50 % of 120 s');
  assert.equal(before.len.textContent, '2:00', 'length label');
  assert.equal(before.seek.getAttribute('aria-valuemax'), '120');
  assert.equal(before.seek.getAttribute('aria-valuenow'), '60');
  assert.equal(before.seek.getAttribute('aria-valuetext'), '1:00 / 2:00');
  for (const n of [before.seek, before.fill, before.label]) assert.equal(n.getAttribute('data-np-dur'), '120', 'the length the seek code reads');
  dispatch(h.path(), 'touchend', noTouch);
  fire();
}
{
  // The same length again: nothing in the bar changes, and the release seeks to the place of the finger (107 of 214 s).
  const h = await holdBar();
  const q = (s) => h.sr.querySelector(s);
  const sent = services.length;
  const seekBefore = q('.hm-seek'), lenBefore = q('.hm-len').textContent, dur = q('.hm-seek').getAttribute('data-np-dur');
  press(h, 90, 100);
  h.hp.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, media_title: 'Other song' } } }); await settle();
  assert.equal(q('.hm-seek'), seekBefore, 'same seek node');
  assert.equal(q('.hm-seek').getAttribute('data-np-dur'), dur, 'length unchanged');
  assert.equal(q('.hm-len').textContent, lenBefore, 'length label unchanged');
  dispatch(h.path(), 'touchmove', touchAt(100));
  dispatch(h.path(), 'touchend', noTouch);
  assert.deepEqual(services.slice(sent), [['media_player', 'media_seek', { seek_position: 107 }, { entity_id: PLAYER }]]);
  fire();
}
{
  // A new song without a length (radio): the seek is sent nothing on release; the length label stays as it was.
  const h = await holdBar();
  const q = (s) => h.sr.querySelector(s);
  const sent = services.length;
  const seekBefore = q('.hm-seek'), lenBefore = q('.hm-len').textContent;
  press(h, 90, 100);
  h.hp.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, media_duration: null } } }); await settle();
  assert.equal(q('.hm-seek').getAttribute('data-np-dur'), '', 'no length: the seek has no length');
  assert.equal(q('.hm-len').textContent, lenBefore, 'the length label stays');
  dispatch(h.path(), 'touchmove', touchAt(100));
  dispatch(h.path(), 'touchend', noTouch);
  assert.deepEqual(services.slice(sent), [], 'no seek sent');
  fire();
}
{
  // A held volume slider while the song changes: the time label takes no place from the fill (only the seek drag does that).
  const h = await holdBar('50.00%');
  const q = (s) => h.sr.querySelector(s);
  const label = q('.hm-pos'), volume = q('.np-vol');
  assert.equal(label.textContent, '1:01', 'the time before the change');
  dispatch(h.path(), 'pointerdown', { pointerType: 'touch', clientX: 10, clientY: 20, button: 0 });
  h.hp.hass = setHass({ [PLAYER]: LONG(120) }); await settle();
  assert.equal(label.textContent, '1:01', 'the time label keeps its time');
  assert.equal(q('.hm-seek').classList.contains('drag'), false);
  assert.equal(q('.hm-len').textContent, '2:00', 'the length still follows');
  dispatch([win, seekDoc, h.sr, h.np, volume], 'touchend', noTouch);
  fire();
}

{
  // A finger holds the bar and the player goes idle: the bar is emptied while the finger is still down, so the touchend
  // reaches a removed element and never the window. The hold has to end with the bar, or the bar stays empty after the
  // player plays again. A later touchend and a new hold on the redrawn bar must be harmless.
  const h = await holdBar();
  press(h, 90, 100);
  h.hp.hass = setHass({ [PLAYER]: { ...SONG, state: 'idle' } }); await settle();
  assert.equal(h.sr.querySelectorAll('.np-row').length, 0, 'idle: the bar is emptied');
  h.hp.hass = setHass({ [PLAYER]: SONG }); await settle();
  assert.equal(h.sr.querySelectorAll('.np-row').length, 1, 'playing again: the bar is drawn without a touchend');
  dispatch([win, seekDoc, h.sr, h.np], 'touchend', noTouch);   // a later touchend reaches the window: no harm
  h.hp.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, media_title: 'Next song' } } }); await settle();
  assert.equal(h.sr.querySelector('.np-t').textContent, 'Next song', 'after the touchend the bar follows the state');
  press(h, 90, 100);   // a finger goes down on the redrawn bar and holds it
  h.hp.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, media_title: 'Third song' } } }); await settle();
  assert.equal(h.sr.querySelector('.np-t').textContent, 'Next song', 'a held redrawn bar waits for its touchend');
  dispatch(h.path(), 'touchend', noTouch);
  fire();   // the repaint waits one tick after the gesture
  assert.equal(h.sr.querySelector('.np-t').textContent, 'Third song', 'the touchend ends that hold');
  fire();
}

// ── The popup's bottom fade lies under the bar: np-bar on the popup while the bar shows ─────────────────────────────
const popEl = new Node(); win.casoraPopup.element = popEl;
const fade = new Page(); popSurface.el = fade;
fade.setConfig({ entity: PLAYER }); fade.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(popEl.hasAttribute('np-bar'), true, 'the bar shows: the popup gets np-bar');
fade.hass = setHass({ [PLAYER]: { ...SONG, state: 'idle' } }); await settle();
assert.equal(popEl.hasAttribute('np-bar'), false, 'the bar is gone: the fade is back');
fade.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(popEl.hasAttribute('np-bar'), true);
fade.disconnectedCallback();
assert.equal(popEl.hasAttribute('np-bar'), false, 'the page goes: the fade of the popup is back');
const coreSrc = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
assert.match(coreSrc, /:host\(\[more-below\]\[np-bar\]\) \.more \{ opacity: 0; \}/, 'the fade hides while the bar shows');

// ── Keys: Enter on the pause key, the bar is drawn anew, the focus stays on the key that does the same ───────────────
let prepared = 0;
win._casoraKeyboard = { prepare() { prepared += 1; } };
const kb = new Page(); popSurface.el = kb;
kb.setConfig({ entity: PLAYER }); kb.hass = setHass({ [PLAYER]: SONG }); await settle();
const oldKeys = keysOf(kb);
kb.shadowRoot.activeElement = oldKeys[0];
kb.hass = setHass({ [PLAYER]: { ...SONG, state: 'paused' } }); await settle();
const newKeys = keysOf(kb);
assert.notEqual(newKeys[0], oldKeys[0], 'the bar is drawn anew');
assert.equal(newKeys[0].focused, true, 'the focus moves to the same key of the new bar');
assert.equal(newKeys[1].focused, undefined, 'and to no other key');
assert.ok(prepared > 0, 'the Tab marks are set on the new key first');
kb.shadowRoot.activeElement = null;
kb.hass = setHass({ [PLAYER]: SONG }); await settle();
assert.equal(keysOf(kb)[0].focused, undefined, 'no key had the focus: none gets it');

// ── The volume slider of the bar: a Tab stop with role, name and value; the focus stays on it when the bar is drawn anew ──
{
  const vp = new Page(); popSurface.el = vp;
  vp.setConfig({ entity: PLAYER }); vp.hass = setHass({ [PLAYER]: SONG }); await settle();
  const sliderOf = () => vp.shadowRoot.querySelectorAll('.hui-sl')[0];
  const s1 = sliderOf();
  assert.ok(s1, 'the bar has the volume slider');
  assert.equal(s1.getAttribute('role'), 'slider', 'the slider has role slider, so Tab reaches it');
  assert.equal(s1.getAttribute('tabindex'), '0', 'the slider is a Tab stop');
  assert.equal(s1.getAttribute('aria-label'), 'Lautstärke', 'the slider has a name');
  assert.equal(s1.getAttribute('aria-valuenow'), '30', 'the slider has its value');
  vp.shadowRoot.activeElement = s1;
  vp.hass = setHass({ [PLAYER]: { ...SONG, attributes: { ...SONG.attributes, volume_level: 0.4 } } }); await settle();
  const s2 = sliderOf();
  assert.notEqual(s2, s1, 'the volume changed: the bar is drawn anew');
  assert.equal(s2.getAttribute('aria-valuenow'), '40', 'the new slider shows the new volume');
  assert.equal(s2.focused, true, 'the focus stays on the slider');
  vp.shadowRoot.activeElement = null;
}

// ── The bar repaints when only its fallback texts change (app, source, album) ─────────────────────────────────────────
{
  const fb = new Page(); popSurface.el = fb;
  const radio = { state: 'playing', attributes: { supported_features: ALL, app_name: 'Radio One', source: 'Kitchen', media_album_name: 'Album A', volume_level: 0.3, is_volume_muted: false } };
  const txt = () => fb.shadowRoot.querySelector('.np-t').textContent + '|' + fb.shadowRoot.querySelector('.np-s').textContent;
  fb.setConfig({ entity: PLAYER }); fb.hass = setHass({ [PLAYER]: radio }); await settle();
  assert.equal(txt(), 'Radio One|Album A');
  fb.hass = setHass({ [PLAYER]: { ...radio, attributes: { ...radio.attributes, app_name: 'Other App' } } }); await settle();
  assert.equal(txt(), 'Other App|Album A', 'a new app name alone repaints the bar');
  const noApp = { ...radio.attributes }; delete noApp.app_name;
  fb.hass = setHass({ [PLAYER]: { ...radio, attributes: noApp } }); await settle();
  assert.equal(txt(), 'Kitchen|Album A', 'without an app name the source shows');
  fb.hass = setHass({ [PLAYER]: { ...radio, attributes: { ...noApp, source: 'Garden' } } }); await settle();
  assert.equal(txt(), 'Garden|Album A', 'a new source alone repaints the bar');
  fb.hass = setHass({ [PLAYER]: { ...radio, attributes: { ...noApp, source: 'Garden', media_album_name: 'Album B' } } }); await settle();
  assert.equal(txt(), 'Garden|Album B', 'a new album alone repaints the bar');
}

// ── A tap on the cover or title opens the Player popup as Move here and Now Playing do: noTile, popupOnly ──────────────
{
  const tp = new Page(); popSurface.el = tp;
  const opens = [];
  win._casoraNotifyOpenViaCard = (...a) => { opens.push(a); };
  tp.setConfig({ entity: PLAYER }); tp.hass = setHass({ [PLAYER]: SONG }); await settle();
  const me = npOf(tp).querySelector('.np-me');
  dispatch([win, sroot(tp), npOf(tp), me], 'touchend', { touches: [] });
  assert.equal(opens.length, 1, 'a tap on the title opens the Player popup once');
  assert.equal(opens[0][0], PLAYER, 'the player entity');
  assert.equal(opens[0][3], true, 'noTile: the tile of the page is not searched');
  assert.equal(opens[0][5], true, 'popupOnly: the Studio icon applies, as the other callers pass it');
}

// ── A player without its own volume level gets no volume slider in the bar ──────────────────────────────────────────────
{
  const nv = new Page(); popSurface.el = nv;
  const NOLEVEL = { state: 'playing', attributes: { ...SONG.attributes } }; delete NOLEVEL.attributes.volume_level;
  assert.equal(L.bar({ state: 'playing', attributes: { supported_features: ALL } }, true, false).volume, false, 'bar: no level, no volume');
  nv.setConfig({ entity: PLAYER }); nv.hass = setHass({ [PLAYER]: NOLEVEL }); await settle();
  assert.equal(nv.shadowRoot.querySelectorAll('.np-vol').length, 0, 'the bar shows no volume slider without the player level');
}

console.log('media_library: ok');
