// "How long ago": every place says what the shared casoraAgo says, long („gestern“) or short („vor 1 T.“).
//   node dev/unit/ago_callers.mjs
process.env.TZ = 'Europe/Berlin';
import assert from 'node:assert/strict';
import { loadAgoCallers } from './lib/ago_callers.mjs';

const clock = { now: new Date(2026, 9, 16, 14, 0, 0).getTime() };   // Friday 14:00
const { window, callers, minutes } = loadAgoCallers(clock);
const M = 60000, H = 60 * M;

// [age, long, short, Frigate's short form for the narrow tile]
const AGES = [
  [0.5 * M, 'gerade eben', 'gerade eben', 'jetzt'],
  [5 * M, 'vor 5 Min.', 'vor 5 Min.', '5 Min.'],
  [5.6 * M, 'vor 6 Min.', 'vor 6 Min.', '6 Min.'],
  [90 * M, 'vor 2 Std.', 'vor 2 Std.', '2 Std.'],
  [5 * H, 'vor 5 Std.', 'vor 5 Std.', '5 Std.'],
  [23.6 * H, 'gestern', 'vor 1 T.', 'Gestern'],
  [36 * H, 'gestern', 'vor 1 T.', 'Gestern'],
  [47 * H, 'vor 2 Tagen', 'vor 2 T.', '2 Tagen'],
  [8 * 24 * H, 'vor 8 Tagen', 'vor 8 T.', '8 Tagen'],
];
const LONG = ['devices appliances', 'popups 9', 'popups 10', 'navigation scene sheet',
  'casora_badge_scene', 'casora_badge_scene_group', 'casora_scene_core', 'frigate', 'doorbell', 'camera events', 'CO detector'];
// Protected spaces, so „vor 5 Min.“ never breaks in a popup head on the phone.
const PROTECTED = ['frigate', 'frigate short', 'doorbell'];

const wrong = [];
for (const [age, long, short, narrow] of AGES) {
  assert.equal(window.casoraAgo(clock.now - age), long, 'shared, long, ' + age / H + ' h');
  assert.equal(window.casoraAgo(clock.now - age, true), short, 'shared, short, ' + age / H + ' h');
  for (const [name, ago] of Object.entries(callers)) {
    let want = name === 'frigate short' ? narrow : LONG.includes(name) ? long : short;
    if (PROTECTED.includes(name)) want = want.replace(/ /g, '\u00a0');
    if (name === 'CO detector') want = want.replace(/^g/, 'G');   // it stands alone there, so it starts with a capital
    const got = ago(clock.now - age);
    if (got !== want) wrong.push(`${name}, ${+(age / H).toFixed(2)} h: ${got} (not ${want})`);
  }
}
// Under an hour these say the same age; from an hour on a clock time, which casoraAgo has no part in.
// The smart meter's popup head under one minute: 45 s is „now“ like everywhere, not „1 min“.
const meter = minutes['smart meter'](clock.now - 0.75 * M);
if (meter !== 'gerade eben') wrong.push('smart meter, 45 s: ' + meter + ' (not gerade eben)');
for (const [age, media, plug, head] of [
  [0.5 * M, 'gerade eben', 'gerade eben', 'Gerade eben'],
  [5 * M, 'vor 5 Min.', 'vor 5 Min.', 'Vor 5 Min.'],
  [59 * M, 'vor 59 Min.', 'vor 59 Min.', 'Vor 59 Min.'],
  [60 * M, 'seit 13:00', 'seit 13:00', 'Seit 13:00'],
  [24 * H, null, 'seit 15. Okt. 14:00', 'Seit 15. Okt.'],
]) {
  const meterWant = age < 24 * H ? plug : 'seit 14:00';   // the smart meter gives the clock time only
  for (const [name, want] of [['casora_media', media], ['casora_switch', plug], ['popup head', head], ['smart meter', meterWant]]) {
    const got = minutes[name](clock.now - age);
    if (got !== want) wrong.push(`${name}, ${age / M} min: ${got} (not ${want})`);
  }
}
assert.deepEqual(wrong, []);
console.log('ago_callers: ok (' + Object.keys({ ...callers, ...minutes }).length + ' places)');
