// The stage's main button (lock popup „Verriegeln“ on orange, dial actions) writes white on the accent deepened to
// 4.5 : 1, like the bell (decision 06.12.2026). It wrote a dark label on orange before.
//   node dev/unit/stage_main_button_white.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#STAGE_CSS
import fs from 'node:fs';
import assert from 'node:assert/strict';
const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const rule = /\.hui-st-act\.pri\{([^}]*)\}/.exec(core);
assert.ok(rule, 'rule .hui-st-act.pri found');
assert.match(rule[1], /color:var\(--casora-soft-glyph, #fff\)/, 'label and symbol white');
assert.match(rule[1], /background:var\(--casora-popup-accent-deep, var\(--casora-popup-accent,/, 'deepened accent behind it');
assert.match(core, /setProperty\('--casora-popup-accent-deep', deep\)/, 'the frame sets the deep accent');
assert.match(core, /removeProperty\('--casora-popup-accent-deep'\)/, 'and clears it without a ring');
assert.match(core, /inkContrast\(f, 4\.5\)/, 'deepened until white text keeps 4.5 : 1');
console.log('ok stage_main_button_white');
