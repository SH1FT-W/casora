// @deckt: custom_components/casora/scripts/casora-core.js#_casoraHoldTimers custom_components/casora/scripts/local/22-halten.js
// #411: the timer lengths of the quick menu (hold on a tile) are a dashboard setting (hold_timers), also on the phone.
// Empty or unreadable keeps 15 min, 30 min, 1 h and 2 h.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const core = read('custom_components/casora/scripts/casora-core.js');
const a = core.indexOf('(function () {\n  if (window._casoraHoldWatch) return;');
const w = { addEventListener() {} };
new Function('window', 'document', 'setTimeout', core.slice(a, core.indexOf('})();\n', a) + 6))(w, { querySelector: () => null, querySelectorAll: () => [] }, () => {});
const of = (v) => w._casoraHoldTimersOf({ views: [{ cards: [{ template: 'casora_room', variables: { hold_timers: v } }] }] });
assert.deepEqual(of('1h, 2h, 4h, 8h'), [60, 120, 240, 480], 'the lengths asked for in #411');
assert.deepEqual(of('240; 30 , 4h, 45min'), [30, 45, 240], 'each once, short to long');
assert.deepEqual(of('2 Std., 90'), [90, 120]);
assert.deepEqual(of('5, 10, 15, 20, 25'), [5, 10, 15, 20], 'at most four');
for (const v of [undefined, null, '', 'abc', '0', '1441', '25h', '-5', '1.5']) assert.equal(of(v), null, 'default for ' + v);
assert.deepEqual(w._casoraHoldTimersOf({ views: [{ cards: [{ type: 'x', cards: [{ template: ['casora_mobile_bg'], variables: { hold_timers: '10' } }] }] }] }), [10], 'phone layout');

const hold = read('custom_components/casora/scripts/local/22-halten.js');
const b = hold.indexOf('  var MINUTES ='), e = hold.indexOf('\n  };', b) + 5;
const items = (own) => new Function('window', hold.slice(b, e) + 'return timerItems();')({ _casoraHoldTimers: own });
assert.deepEqual(items(null).map((x) => x.t), ['15 Min.', '30 Min.', '1 Std.', '2 Std.'], 'default as before');
assert.deepEqual(items([45, 90, 480]), [{ t: '45 Min.', min: 45 }, { t: '90 Min.', min: 90 }, { t: '8 Std.', min: 480 }]);
const tpl = JSON.parse(read('dashboards/casora/button_card_templates.json'));
for (const t of ['casora_room', 'casora_mobile_bg']) assert.ok('hold_timers' in tpl[t].variables, t + ' declares hold_timers (mirrored to the phone)');
console.log('hold_timer_lengths: ok');
