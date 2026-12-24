// "How long ago": every place says what the shared casoraAgo says, long („gestern“) or short („vor 1 T.“).
//   node dev/unit/ago_callers.mjs
process.env.TZ = 'Europe/Berlin';
import assert from 'node:assert/strict';
import { loadAgoCallers } from './lib/ago_callers.mjs';

const clock = { now: new Date(2026, 9, 16, 14, 0, 0).getTime() };   // Friday 14:00
const { window, callers } = loadAgoCallers(clock);
const M = 60000, H = 60 * M;

// [age, long, short]
const AGES = [
  [0.5 * M, 'gerade eben', 'gerade eben'],
  [5 * M, 'vor 5 Min.', 'vor 5 Min.'],
  [90 * M, 'vor 2 Std.', 'vor 2 Std.'],
  [5 * H, 'vor 5 Std.', 'vor 5 Std.'],
  [23.6 * H, 'gestern', 'vor 1 T.'],
  [36 * H, 'gestern', 'vor 1 T.'],
  [47 * H, 'vor 2 Tagen', 'vor 2 T.'],
  [8 * 24 * H, 'vor 8 Tagen', 'vor 8 T.'],
];
const LONG = ['devices appliances', 'popups 9', 'popups 10', 'navigation scene sheet',
  'casora_badge_scene', 'casora_badge_scene_group', 'casora_scene_core'];

const wrong = [];
for (const [age, long, short] of AGES) {
  assert.equal(window.casoraAgo(clock.now - age), long, 'shared, long, ' + age / H + ' h');
  assert.equal(window.casoraAgo(clock.now - age, true), short, 'shared, short, ' + age / H + ' h');
  for (const [name, ago] of Object.entries(callers)) {
    const want = LONG.includes(name) ? long : short, got = ago(clock.now - age);
    if (got !== want) wrong.push(`${name}, ${+(age / H).toFixed(2)} h: ${got} (not ${want})`);
  }
}
assert.deepEqual(wrong, []);
console.log('ago_callers: ok (' + Object.keys(callers).length + ' places)');
