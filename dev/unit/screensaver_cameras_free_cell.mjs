// @deckt: custom_components/casora/scripts/local/46-screensaver.js#html,context,kameras
// Cameras screensaver: every free cell of the grid gets a quiet plate (house icon + hint). Landscape and portrait have
// different column counts, so the markup holds the plates for the larger free count and marks the surplus per
// orientation (cs-nl: hidden in landscape, cs-np: hidden in portrait); CSS does the hiding. The plate is no
// [data-sv-act] element: a tap on it ends the screensaver like a tap on the background.
//   node dev/unit/screensaver_cameras_free_cell.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
loadSaverClock(win);
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
const src = read('custom_components/casora/scripts/local/46-screensaver.js');
vm.runInContext(src, box);
const S = win._casoraSaver;

const now = new Date(2026, 11, 6, 20, 0);
const draw = (n) => S.html('kameras', S.context({ hass: { states: {} }, now, vars: {}, sun: null, rooms: [],
  cams: Array.from({ length: n }, (_, i) => ({ id: 'camera.c' + i, name: 'C' + i, url: '/c' + i })) }));
const plates = (h) => h.match(/<div class="cs-free[^"]*"[^>]*>/g) || [];
// Plates a screen shows: landscape hides cs-nl, portrait hides cs-np.
const land = (n) => plates(draw(n)).filter((p) => !/\bcs-nl\b/.test(p)).length;
const port = (n) => plates(draw(n)).filter((p) => !/\bcs-np\b/.test(p)).length;

assert.deepEqual([3, 5, 7, 8].map(land), [1, 1, 2, 1], 'landscape: as many plates as free cells');
assert.deepEqual([3, 5, 7, 8].map(port), [1, 1, 1, 0], 'portrait: as many plates as free cells');
assert.deepEqual([4, 6, 9].map(land), [0, 0, 0], 'a full landscape grid shows no plate');
assert.equal(land(1) + port(1), 0, 'one camera: full grid');
assert.ok(plates(draw(5)).every((p) => !/data-sv-act/.test(p)), 'the plate is no action element: a tap wakes');
const h = draw(5);
assert.match(h, /<div class="cs-free[^"]*"><ha-icon icon="mdi:home-outline"><\/ha-icon>/, 'the house icon');
assert.match(h, /Außerhalb der Kamerabilder tippen für das Dashboard/, 'the hint');

// The CSS the markup relies on: hidden in landscape, shown again (but not the portrait surplus) in the portrait block.
const hide = src.indexOf('.cs-sv .cs-free.cs-nl{display:none'), portrait = src.indexOf('@container (aspect-ratio < 1)');
assert.ok(hide > -1 && portrait > -1 && /\.cs-free\.cs-nl\{display:flex/.test(src.slice(portrait)) && /\.cs-free\.cs-np\{display:none/.test(src.slice(portrait)), 'CSS rules per orientation');
assert.ok(/\.cs-free\{[^}]*dashed/.test(src), 'dashed outline');
console.log('screensaver_cameras_free_cell: ok');
