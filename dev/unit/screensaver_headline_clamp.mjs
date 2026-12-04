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

// Every declaration block of the stylesheet, also those inside @container and @media, in source order.
const blocks = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  sels: m[1].split(',').map((x) => x.trim()),
  decls: m[2].split(';').map((d) => d.split(':')).filter((d) => d.length > 1).map((d) => [d[0].trim(), d.slice(1).join(':').trim()]),
}));
const declsOf = (sel) => blocks.filter((b) => b.sels.includes(sel)).flatMap((b) => b.decls);
const zero = (v) => /^0(\.0+)?([a-z%]*)$/.test(v);
// The bottom padding a declaration sets, or null when it sets none (longhand, block-end, shorthand of 1 to 4 values).
const bottomPadding = ([prop, val]) => {
  if (prop === 'padding-bottom' || prop === 'padding-block-end') return val;
  if (prop === 'padding-block') return val.split(/\s+/).pop();
  if (prop === 'padding') { const v = val.split(/\s+/); return v.length < 3 ? v[0] : v[2]; }
  return null;
};
for (const [sel, lines] of [['.cs-sv .cs-sum b', 2], ['.cs-sv .cs-meta h2', 3]]) {
  const ds = declsOf(sel);
  assert.ok(ds.length, sel + ' is styled');
  assert.ok(ds.some(([p, v]) => p === '-webkit-line-clamp' && v === String(lines)), sel + ' clamps to ' + lines + ' lines');
  for (const d of ds) {
    const pb = bottomPadding(d);
    assert.ok(pb === null || zero(pb), sel + ': `' + d[0] + ':' + d[1] + '` pads below the last line, so line ' + (lines + 1) + ' shows in it');
  }
  const lhs = ds.filter(([p]) => p === 'line-height').map(([, v]) => v);
  assert.ok(lhs.length, sel + ' sets a line-height');
  for (const v of lhs) {
    assert.match(v, /^[\d.]+$/, sel + ': line-height `' + v + '` must be a plain number (the test cannot judge another unit)');
    assert.ok(Number(v) >= 1.15, sel + ': line height ' + v + ' leaves too little room for descenders (g, p, y) of the last line');
  }
}
// Each line is .15em taller than before (the .08em padding is gone, so a block of N lines grows by N x .15em - .08em).
// A bottom margin of -.15em takes back about one line's worth, so the text below the headline moves by under .1em
// for one line and a little more for the longest title, instead of by up to .3em.
{
  const mb = (sel) => declsOf(sel).filter(([p]) => p === 'margin-bottom').map(([, v]) => v).pop();
  assert.match(mb('.cs-sv .cs-sum b'), /^calc\([\d.]+cqmin - \.15em\)$/, 'day line headline: its bottom margin gives back .15em');
  assert.equal(mb('.cs-sv .cs-meta h2'), '-.15em', 'music title: its bottom margin gives back .15em');
}
console.log('screensaver_headline_clamp: ok');
