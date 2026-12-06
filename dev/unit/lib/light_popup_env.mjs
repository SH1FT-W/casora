// Shared by the hold-menu tests: cut a piece out of a local module by markers, and load the light popup block of
// 03-popups.js (its presets and level rule, which the hold menu reads). Set window/document stubs first.
//   read(p)            – source text of scripts/local/<p>
//   cut(src, from, to, what) – src from the marker `from` up to the marker `to`; asserts both are found
//   loadLightPopup()   – runs the light popup block; asserts its markers are found
//   loadLightCount(w)  – the shared lamp count of 01-basis.js (casoraLightTally and what it reads) onto window w; the popup counts with it
import fs from 'node:fs';
import assert from 'node:assert/strict';

export const read = (p) => fs.readFileSync(new URL('../../../custom_components/casora/scripts/local/' + p, import.meta.url), 'utf8');
export const cut = (src, from, to, what) => {
  const a = src.indexOf(from);
  assert.ok(a > -1, 'marker not found: ' + what);
  const b = src.indexOf(to, a);
  assert.ok(b > -1, 'end marker not found: ' + what);
  return src.slice(a, b);
};
export const loadLightPopup = () => {
  const pop = read('03-popups.js');
  const mark = pop.indexOf('if (window._casoraLightSoft) return;');
  assert.ok(mark > -1, 'marker not found: light popup block of 03-popups.js');
  const from = pop.lastIndexOf('(function () {', mark);
  const to = pop.indexOf('\n})();', from);
  assert.ok(from > -1 && to > -1, 'marker not found: start or end of the light popup block of 03-popups.js');
  new Function(pop.slice(from, to + 6))();
};
export const loadLightCount = (win) => {
  new Function('window', cut(read('01-basis.js'), 'window._casoraHomeLightVarsOf = function', 'window.casoraRoomTempOf = function', 'the lamp count in 01-basis.js'))(win);
};
