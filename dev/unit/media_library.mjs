// The media library's own decisions (59-media-library.js): who gets it, how a folder is shown, the search of the open list,
// the service call. The page itself: dev/qa/regress/r9750_media_library.mjs.
// @deckt: custom_components/casora/scripts/local/59-media-library.js#can,kind,match,play,icon
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/59-media-library.js', import.meta.url), 'utf8');
const win = { casoraTap: () => () => {} };
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => null, define: () => {} };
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
console.log('media_library: ok');
