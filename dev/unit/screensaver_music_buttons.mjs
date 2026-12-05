// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.playing,S.hold,S.held,S.mediaButtons,S.mediaCall,mediaCtl,DRAW.musik,mount,show,mediaTap
// The Music screensaver's buttons: which ones a player offers (supported_features), what each one calls, that a player
// paused from the screensaver stays on show (else nothing could start it again) and that the buttons are drawn with
// data-sv-act="media" (the layer keeps the screensaver for them, like for a camera).
//   node dev/unit/screensaver_music_buttons.mjs
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';
import { loadSaver } from './lib/saver_box.mjs';

const win = { matchMedia: () => ({ matches: false }) };
loadSaverClock(win);
const S = loadSaver(win);
const J = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.UTC(2026, 11, 5, 18, 0);

// MediaPlayerEntityFeature: PAUSE 1, VOLUME_SET 4, PREVIOUS_TRACK 16, NEXT_TRACK 32, VOLUME_STEP 1024, PLAY 16384.
const ALL = 1 | 4 | 16 | 32 | 1024 | 16384;
const player = (state, feat, extra = {}) => ({ state, last_updated: '2026-12-05T17:00:00', attributes: { media_title: 'Song', media_artist: 'Band', supported_features: feat, volume_level: 0.42, ...extra } });
const hass = (states) => ({ states, entities: {} });

// Which buttons: the play state picks play or pause, each only with its feature.
assert.deepEqual(J(S.mediaButtons({ feat: ALL, paused: false })), ['prev', 'pause', 'next', 'vol-', 'vol+']);
assert.deepEqual(J(S.mediaButtons({ feat: ALL, paused: true })), ['prev', 'play', 'next', 'vol-', 'vol+']);
assert.deepEqual(J(S.mediaButtons({ feat: 1 | 32, paused: false })), ['pause', 'next'], 'no previous, no volume');
assert.deepEqual(J(S.mediaButtons({ feat: 1, paused: true })), [], 'paused without PLAY: no play button (HA would refuse media_play)');
assert.deepEqual(J(S.mediaButtons({ feat: 1024, paused: false })), ['vol-', 'vol+'], 'volume steps only');
assert.deepEqual(J(S.mediaButtons({ feat: 0 })), [], 'a player without features: no buttons');
assert.deepEqual(J(S.mediaButtons(null)), []);

// What each button calls.
const m = S.playing(hass({ 'media_player.kitchen': player('playing', ALL) }), NOW);
assert.equal(m.id, 'media_player.kitchen');
assert.equal(m.paused, false);
assert.equal(m.vol, 0.42);
assert.deepEqual(J(S.mediaCall(m, 'pause')), { service: 'media_pause', data: { entity_id: 'media_player.kitchen' } });
assert.deepEqual(J(S.mediaCall(m, 'next')), { service: 'media_next_track', data: { entity_id: 'media_player.kitchen' } });
assert.deepEqual(J(S.mediaCall(m, 'prev')), { service: 'media_previous_track', data: { entity_id: 'media_player.kitchen' } });
assert.equal(S.mediaCall(m, 'play'), null, 'play is not offered while it plays');
assert.deepEqual(J(S.mediaCall(m, 'vol+')), { service: 'volume_set', data: { entity_id: 'media_player.kitchen', volume_level: 0.47 } });
assert.deepEqual(J(S.mediaCall(m, 'vol-')), { service: 'volume_set', data: { entity_id: 'media_player.kitchen', volume_level: 0.37 } });
assert.equal(S.mediaCall({ ...m, vol: 0.98 }, 'vol+').data.volume_level, 1, 'never above 1');
assert.equal(S.mediaCall({ ...m, vol: 0.02 }, 'vol-').data.volume_level, 0, 'never below 0');
assert.deepEqual(J(S.mediaCall({ ...m, feat: 1 | 1024, vol: null }, 'vol+')), { service: 'volume_up', data: { entity_id: 'media_player.kitchen' } }, 'steps without a level');
assert.deepEqual(J(S.mediaCall({ ...m, feat: 1 | 4, vol: null }, 'vol-')), { service: 'volume_down', data: { entity_id: 'media_player.kitchen' } }, 'set without a known level: a step');
assert.equal(S.mediaCall(m, 'nonsense'), null);
assert.equal(S.mediaCall(null, 'pause'), null);

// A paused player is gone from the screensaver (as before) unless the buttons hold it.
const paused = hass({ 'media_player.kitchen': player('paused', ALL, { media_position: 30, media_position_updated_at: '2026-12-05T17:59:00Z', media_duration: 200 }) });
S.hold(null);
assert.equal(S.playing(paused, NOW), null, 'paused and not held: nothing plays');
S.hold('media_player.kitchen', NOW);
const p = S.playing(paused, NOW + 60000);
assert.equal(p && p.id, 'media_player.kitchen', 'held: stays on show while paused');
assert.equal(p.paused, true);
assert.equal(p.pos, 30, 'a paused position stands still');
assert.deepEqual(J(S.mediaButtons(p)), ['prev', 'play', 'next', 'vol-', 'vol+']);
S.hold('media_player.kitchen');   // the clock of now: S.has asks without a time
assert.ok(S.has('musik', { hass: paused }), 'held: Music still has something to show (stays in the alternation)');
S.hold('media_player.kitchen', NOW);
assert.equal(S.playing(paused, NOW + S.HOLD_MS + 1), null, 'the hold ends after HOLD_MS without a tap');
// The held player wins over another one that changed later.
const two = hass({ 'media_player.kitchen': player('paused', ALL), 'media_player.tv': { ...player('playing', ALL), last_updated: '2026-12-05T17:59:00' } });
assert.equal(S.playing(two, NOW + 1000).id, 'media_player.kitchen', 'held one first');
S.hold(null);
assert.equal(S.playing(two, NOW + 1000).id, 'media_player.tv', 'without a hold: the playing one');
// A hidden player is never held on show.
S.hold('media_player.kitchen', NOW);
assert.equal(S.playing({ states: paused.states, entities: { 'media_player.kitchen': { hidden: true } } }, NOW), null, 'hidden stays hidden');
S.hold(null);

// The markup: the buttons with data-sv-act="media" and their action; the big one is play or pause.
const ctx = (media) => S.context({ hass: hass({}), now: new Date(NOW), vars: {}, sun: null, rooms: [], cals: [], events: [], bins: [], daily: [], hourly: [], media, energy: null, bell: [], people: [], cams: [], wx: null });
const html = S.html('musik', ctx(m));
const acts = [...html.matchAll(/data-sv-act="media" data-act="([^"]+)"/g)].map((x) => x[1]);
assert.deepEqual(acts, ['prev', 'pause', 'next', 'vol-', 'vol+'], 'buttons drawn in order');
assert.match(html, /class="cs-mb cs-main" data-sv-act="media" data-act="pause"/, 'pause is the big button');
assert.match(html, /aria-label="Pausieren"/, 'each button has a name');
assert.match(html, /cs-meta cs-has-ctl/, 'the title keeps two lines with buttons');
assert.doesNotMatch(S.html('musik', ctx({ ...m, feat: 0 })), /data-sv-act="media"/, 'no features: no buttons');
// The preview's example shows the buttons too.
const sample = S.sample(ctx(null));
assert.match(S.html('musik', sample), /data-act="pause"/, 'the Studio example has buttons');

console.log('screensaver_music_buttons: ok');
