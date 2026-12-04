// @deckt: custom_components/casora/scripts/local/46-screensaver.js#CSS
// A clamped screensaver headline shows exactly its lines. The box is N lines plus its bottom padding, so any
// padding lets the top of line N+1 show in that strip. Descender room comes from the line height instead.
//   node dev/unit/screensaver_headline_clamp.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, Promise,
  setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/casora-core.js').match(/\(function \(\) \{\n  if \(window\.casoraRoomName\)[\s\S]*?\n\}\)\(\);/)[0], box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const CSS = win._casoraSaver.CSS;

const rule = (sel) => {
  const i = CSS.indexOf(sel + '{');
  assert.ok(i >= 0, sel + ' is styled');
  return CSS.slice(i, CSS.indexOf('}', i));
};
for (const [sel, lines] of [['.cs-sv .cs-sum b', 2], ['.cs-sv .cs-meta h2', 3]]) {
  const r = rule(sel);
  assert.match(r, new RegExp('-webkit-line-clamp:' + lines + '[;}]'), sel + ' clamps to ' + lines + ' lines');
  assert.doesNotMatch(r, /padding-bottom/, sel + ': no padding below the last line, else line ' + (lines + 1) + ' shows in it');
  const lh = Number(r.match(/line-height:([\d.]+)/)[1]);
  assert.ok(lh >= 1.15, sel + ': line height ' + lh + ' leaves room for descenders (g, p, y) of the last line');
}
console.log('screensaver_headline_clamp: ok');
