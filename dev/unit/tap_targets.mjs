// Tap targets (#307): a `click` listener without a touch path does nothing on a touch device when a popup handler
// cancels the touchend (Chromium on Android then sends no click: #85, #23, #306). For every scripts/local/*.js this
// test is red when a click listener (addEventListener('click', …), .onclick = …, onclick="…" in HTML) has no touch
// path for the same target:
//   - the listener goes through window.casoraTap (core helper), or
//   - the same receiver also listens to touchend/pointerup, or
//   - the same handler function is also registered for touchend/pointerup (or called from such a handler), or
//   - a global capture (window/document) click handler with a global touchend/pointerup handler next to it
//     (within 60 lines: the pattern „touchend without swipe = tap, click echo swallowed“ in the popup modules), or
//   - an inline onclick="…" whose element also carries ontouchend/onpointerup (or the module's TOUCH attributes),
//     or one that only stops the event (no action of its own).
// Anything else needs an entry in ALLOW below: file, the listener's text, and why a click is enough there.
//   node dev/unit/tap_targets.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const DIR = new URL('../../custom_components/casora/scripts/local/', import.meta.url);

// file → [{ has: text on the listener's line, why }]. A plain <button> or an element of the module's own overlay
// (outside any popup, nothing cancels its touchend) is fine with click.
const ALLOW = {
  '04-navigation.js': [
    { has: "b.addEventListener('click'", why: 'own nav bar and menu <button>s at document.body, outside popups' },
  ],
  '06-kalender.js': [
    { has: ".onclick = ", why: 'own event sheet <button>s (Abbrechen/Speichern) in a host at document.body, outside popups' },
  ],
  '22-halten.js': [
    { has: "host.shadowRoot.addEventListener('click'", why: 'hold menu is its own overlay at document.body, outside popups; '
      + 'pointerdown arms every tap (downOk), so a fresh finger is needed; nothing cancels its touchend' },
  ],
  '24-klingel.js': [
    { has: ".addEventListener('click'", why: 'doorbell <button>s get their touch path from _bindTouchTap(r) on the same shadow root (#23)' },
  ],
  '38-search.js': [
    { has: ".addEventListener('click'", why: 'own search overlay at document.body (rows, switches, <button>s), outside popups' },
  ],
  '41-display-diag.js': [
    { has: "scrim.addEventListener('click'", why: 'own diagnosis dialog at document.body, outside popups: the scrim behind the sheet' },
    { has: "x.addEventListener('click'", why: 'own diagnosis dialog at document.body, a real <button> (Schließen)' },
    { has: "copy.addEventListener('click'", why: 'own diagnosis dialog at document.body, a real <button> (Kopieren)' },
    { has: "close.addEventListener('click'", why: 'own diagnosis dialog at document.body, a real <button> (Schließen)' },
  ],
  '46-screensaver.js': [
    { has: "box.addEventListener('click'", why: 'camera picture over the screensaver, its own layer at document.body, outside popups' },
  ],
  // Not verified on a touch device yet (#307 follow-up): inside popups, so they may have the #306 problem.
  '18-ziele.js': [
    { has: "document.addEventListener('click', function (ev) {", why: 'UNVERIFIED: „Gerät“ row on the measure page (data-casora-zdev), in a popup; check on touch, then casoraTap' },
  ],
  '23-frigate.js': [
    { has: ".addEventListener('click'", why: 'UNVERIFIED: <button>s and picture in casora-frigate-* shadow roots inside the camera popup '
      + '(the stream switch has its own touch path, r531); check on touch, then casoraTap' },
  ],
  '47-media-extra.js': [
    { has: 'onclick="window._casoraCamTimeline.tap(event,this)"', why: 'UNVERIFIED: camera popup timeline strip; check on touch, then casoraTap (tap needs clientX)' },
  ],
};

const GLOBAL = /^(window|document|W|self|globalThis)$/;
const TOUCH_EV = "(?:touchend|pointerup)";
const files = fs.readdirSync(DIR).filter((f) => /\.js$/.test(f)).sort();
assert.ok(files.length > 40, 'scripts/local found');

// One file → list of problems. Exported shape for the self-test below.
export function scan(src) {
  const lines = src.split('\n');
  const out = [];
  // Touch registrations: receiver, handler name, line.
  const touch = [];
  const reTouch = new RegExp("([\\w$.\\]\\[')(\"-]+?)\\.addEventListener\\(\\s*['\"]" + TOUCH_EV + "['\"]\\s*,\\s*([\\w$.]+)?", 'g');
  lines.forEach((l, i) => {
    let m;
    reTouch.lastIndex = 0;
    while ((m = reTouch.exec(l))) touch.push({ recv: m[1], fn: m[2] && m[2] !== 'function' ? m[2] : null, line: i, body: lines.slice(i, i + 12).join('\n') });
  });
  const viaHelper = (i) => /casoraTap\s*\(/.test(lines.slice(Math.max(0, i - 2), i + 3).join('\n'));
  const reClick = /([\w$.\][')("-]+?)\.addEventListener\(\s*['"]click['"]\s*,\s*([\w$.]+)?/g;
  lines.forEach((l, i) => {
    let m;
    reClick.lastIndex = 0;
    while ((m = reClick.exec(l))) {
      const recv = m[1], fn = m[2] && m[2] !== 'function' ? m[2] : null;
      if (viaHelper(i)) continue;
      // A one-shot click eater (swallows the echo after a touch tap), not a tap target.
      if (/once:\s*true/.test(l)) continue;
      const g = GLOBAL.test(recv);
      const ok = touch.some((t) => (!g && t.recv === recv)
        || (fn && (t.fn === fn || new RegExp('\\b' + fn.replace(/[$.]/g, '\\$&') + '\\s*\\(').test(t.body)))
        || (g && GLOBAL.test(t.recv) && !fn && Math.abs(t.line - i) <= 60));
      if (!ok) out.push({ line: i + 1, text: l.trim() });
    }
    // Property handler: x.onclick = …
    if (/\.onclick\s*=/.test(l) && !/ontouchend|onpointerup/.test(l)) out.push({ line: i + 1, text: l.trim() });
    // Inline handler in HTML: onclick="…" (several lines may build one element).
    const at = l.search(/\sonclick="/);
    if (at >= 0) {
      const code = (l.slice(at).match(/onclick="([^"]*)"/) || [])[1] || '';
      const near = lines.slice(Math.max(0, i - 3), i + 2).join('\n');
      const onlyStop = /^\s*(event\.stopPropagation\(\);?\s*)+$/.test(code)
        || /^event\.stopPropagation\(\);window\._casoraSuppressDismiss=[^;]+;?$/.test(code);
      const touched = /ontouchend=|onpointerup=|\+\s*TOUCH\s*\+/.test(near) || /_hasT|'c'\)/.test(code);
      if (!onlyStop && !touched) out.push({ line: i + 1, text: l.trim() });
    }
  });
  return out;
}

// Self-test of the scanner: the #306 shape is red, the 18-ziele.js shape and the helper are green.
assert.equal(scan("  window.addEventListener('click', onTap, true);\n  window.addEventListener('keydown', onTap, true);").length, 1,
  'click-only global listener is red');
assert.equal(scan("  document.addEventListener('click', fire, true);\n  document.addEventListener('touchend', function (ev) { if (!moved) fire(ev); }, true);").length, 0,
  'handler also called from touchend is green');
assert.equal(scan("  window.casoraTap(window, '[data-x]', flip);").length, 0, 'casoraTap is green');
assert.equal(scan("  el.addEventListener('click', go);\n  other.addEventListener('touchend', go2);").length, 1, 'touch path on another element does not count');
assert.equal(scan("+ ' onclick=\"window._x.go(event)\">'").length, 1, 'inline onclick without touch is red');
assert.equal(scan("+ ' ontouchend=\"window._x.go(event,\\'t\\')\" onclick=\"window._x.go(event)\">'").length, 0, 'inline onclick with ontouchend is green');

const problems = [];
const used = new Set();
for (const f of files) {
  const src = fs.readFileSync(new URL(f, DIR), 'utf8');
  for (const p of scan(src)) {
    const a = (ALLOW[f] || []).findIndex((x) => p.text.includes(x.has));
    if (a >= 0) { used.add(f + '#' + a); continue; }
    problems.push(`  ${f}:${p.line}  ${p.text.slice(0, 120)}`);
  }
}
for (const [f, list] of Object.entries(ALLOW)) {
  list.forEach((x, i) => {
    assert.ok(x.why && x.why.length > 20, `${f}: allow entry „${x.has}“ needs a reason`);
    assert.ok(used.has(f + '#' + i), `${f}: allow entry „${x.has}“ matches nothing any more – remove it`);
  });
}
assert.equal(problems.length, 0, 'click listeners without a touch path (on touch devices a popup may swallow the click).\n'
  + 'Use window.casoraTap(root, match, fn) from casora-core, or add an entry with a reason to ALLOW in dev/unit/tap_targets.mjs:\n'
  + problems.join('\n'));
console.log(`ok tap_targets (${files.length} files)`);
