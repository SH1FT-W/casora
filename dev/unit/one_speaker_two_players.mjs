// One speaker that is in Home Assistant twice (the Sonos player and the Music Assistant player, both with the RINCON_
// id of the speaker) counts once: in Now Playing, in the media badge and in its popup list. The kept player: the
// playing one, else the one paused last, else the first of the list. Made-up names and RINCON ids only.
//   node dev/unit/one_speaker_two_players.mjs
import fs from 'node:fs';
import { loadDashboardScripts } from './lib/dashboard_scripts.mjs';
import { noop, withStub } from './lib/dom_env.mjs';

const ROOT = new URL('../../', import.meta.url);
const SCRIPTS = 'custom_components/casora/scripts/';

// ── The house: two speakers, each as a Sonos and a Music Assistant player; one Music Assistant player with a new pl… id.
const ONE = 'RINCON_00000000000101400', TWO = 'RINCON_00000000000201400';
const MA1 = 'media_player.ma_one', SO1 = 'media_player.sonos_one', MA2 = 'media_player.ma_two', SO2 = 'media_player.sonos_two';
const MANEW = 'media_player.ma_new';
const hass = { entities: {}, devices: {} };
const player = (eid, domain, uid) => { const dev = 'dev.' + eid; hass.entities[eid] = { device_id: dev }; hass.devices[dev] = { identifiers: [[domain, uid]] }; };
player(MA1, 'music_assistant', ONE); player(SO1, 'sonos', ONE); player(MA2, 'music_assistant', TWO); player(SO2, 'sonos', TWO);
player(MANEW, 'music_assistant', 'pl0a1b2c3d4e5f');
const FULL_DEVICES = hass.devices;
const ha = { hass, dispatchEvent: noop };

// ── The page: the real dashboard scripts, the way np_player_popup_tap.mjs loads them.
globalThis.document = withStub({ querySelector: (q) => (q === 'home-assistant' ? ha : null),
  createElement: () => withStub({ style: {} }), body: { appendChild: noop } });
{
  const k = ['info', 'warn', 'log', 'error', 'debug'], saved = k.map((x) => console[x]);
  k.forEach((x) => { console[x] = noop; });
  let loadFailed;
  try { loadFailed = await loadDashboardScripts((p) => fs.readFileSync(new URL(p, ROOT), 'utf8'), ROOT); } finally { k.forEach((x, i) => { console[x] = saved[i]; }); }
  if (loadFailed.length) { console.log('FAIL dashboard scripts load: ' + loadFailed.join('; ')); process.exit(1); }
}
const NP = window._casoraNP, NPS = window._casoraNPSoft, BADGE = window._casoraMediaBadge;

// ── Helpers: states, the Now Playing list and the badge, always through the entry points.
const now = Date.now();
const ago = (s) => new Date(now - s * 1000).toISOString();
const media = (eid, state, secAgo, title) => ({ entity_id: eid, state, last_changed: ago(secAgo),
  attributes: Object.assign({ friendly_name: eid.slice(13), supported_features: 16385 }, title ? { media_title: title } : {}) });
const pausedSensor = (players) => ({ entity_id: 'sensor.casora_media_paused', state: '2', last_changed: ago(0),
  attributes: { players: Object.fromEntries(Object.entries(players).map(([eid, p]) => [eid, { since: ago(p.ago), title: p.title }])) } });
const variables = (ids) => { const V = { pause_timeout_minutes: 10 }; ids.forEach((id, i) => { V['show_media_player_' + (i + 1)] = true; V['media_player_' + (i + 1)] = id; }); return V; };
const fresh = () => { window._casoraNPStores = {}; };   // the memo of the Now Playing list, one per house state
const npList = (states, ids) => NP(states, variables(ids));
// Now Playing rows as "entity:title" (the records of a row sorted), the rows sorted.
const npRows = (states, ids) => NPS.group(npList(states, ids).filter((r) => r.kind === 'player'))
  .map((g) => g.recs.map((r) => r.entity).sort().join('+') + ':' + g.live.title).sort();
const npPlayers = (states, ids) => npList(states, ids).filter((r) => r.kind === 'player').length;
const badgeCfg = (ids) => ({ ids, timeout: 10, pc: null });
const badgeCount = (states, ids) => BADGE.count(ids, states, 10, 0);
const badgeRows = (states, ids) => BADGE.rows(ids, states, hass, 10, null);
const hero = (states, ids) => BADGE.sec('hero', Object.assign(badgeCfg(ids), { v3: false }), states, hass);

let bad = 0;
const check = (name, f) => {
  fresh();
  let got, want;
  try { [got, want] = f(); } catch (e) { bad++; console.log('FAIL ' + name + ': threw ' + e.message); return; }
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : '\n       got  ' + JSON.stringify(got) + '\n       want ' + JSON.stringify(want)));
};

// ── (a) both play, titles differ
check('a: both play, titles differ: one row, the first of the list (MA1 started first)', () => [
  npRows({ [MA1]: media(MA1, 'playing', 9, 'x'), [SO1]: media(SO1, 'playing', 1, 'TV') }, [MA1, SO1]),
  ['media_player.ma_one:x']]);
check('a: both play, titles differ, list reversed: the first of the list (SO1)', () => [
  npRows({ [MA1]: media(MA1, 'playing', 9, 'x'), [SO1]: media(SO1, 'playing', 1, 'TV') }, [SO1, MA1]),
  ['media_player.sonos_one:TV']]);

// ── (b) the first one paused on an old song, the second one plays
check('b: MA1 paused on an old song, SO1 plays: the playing one is the row', () => [
  npRows({ [MA1]: media(MA1, 'paused', 300, 'old'), [SO1]: media(SO1, 'playing', 1, 'TV') }, [MA1, SO1]),
  ['media_player.sonos_one:TV']]);

// ── (c) both paused
check('c: both paused: the one paused last (SO1) wins', () => [
  npRows({ [MA1]: media(MA1, 'paused', 90, 'Song A'), [SO1]: media(SO1, 'paused', 5, 'Song B') }, [MA1, SO1]),
  ['media_player.sonos_one:Song B']]);
check('c: both paused, sensor.casora_media_paused has the real order (MA1 paused last): MA1 wins', () => {
  const st = { [MA1]: media(MA1, 'paused', 30, 'Song A'), [SO1]: media(SO1, 'paused', 120, 'Song B'),
    'sensor.casora_media_paused': pausedSensor({ [MA1]: { ago: 60, title: 'Song A' }, [SO1]: { ago: 400, title: 'Song B' } }) };
  return [npRows(st, [MA1, SO1]), ['media_player.ma_one:Song A']]; });

// ── (d) the newest paused one has no title, the other paused one has
check('d: newest paused has no title: the one with a title (SO1) stays, row and badge agree', () => {
  const st = { [MA1]: media(MA1, 'paused', 5), [SO1]: media(SO1, 'paused', 60, 'Song B') };
  return [[npRows(st, [MA1, SO1]), badgeRows(st, [MA1, SO1]).filter((r) => r.kind !== 'rest').map((r) => r.id), badgeRows(st, [MA1, SO1]).length],
    [['media_player.sonos_one:Song B'], [SO1], 1]]; });

// ── (e) two real speakers
check('e: two speakers, same song: one row with 2 records, badge "2 laufen"; hero keeps "2 Geräte"', () => {
  const st = { [MA1]: media(MA1, 'playing', 9, 'x'), [MA2]: media(MA2, 'playing', 1, 'x') };
  return [[npRows(st, [MA1, MA2]), badgeCount(st, [MA1, MA2]).sub, hero(st, [MA1, MA2]).includes('2 Geräte')],
    [['media_player.ma_one+media_player.ma_two:x'], '2 laufen', true]]; });
check('e: two speakers, other titles: two rows', () => [
  npRows({ [MA1]: media(MA1, 'playing', 9, 'x'), [SO2]: media(SO2, 'playing', 1, 'TV') }, [MA1, SO2]),
  ['media_player.ma_one:x', 'media_player.sonos_two:TV']]);
check('e: two speakers, four players, same song: one row with 2 records', () => {
  const st = { [MA1]: media(MA1, 'playing', 9, 'x'), [SO1]: media(SO1, 'playing', 9, 'x'), [MA2]: media(MA2, 'playing', 1, 'x'), [SO2]: media(SO2, 'playing', 1, 'x') };
  return [npRows(st, [MA1, SO1, MA2, SO2]), ['media_player.ma_one+media_player.ma_two:x']]; });

// ── (f) a Music Assistant player with a pl… id next to a Sonos player: two rows (known limit)
check('f: MA player with pl… id next to a Sonos player: two rows (known limit)', () => [
  npRows({ [MANEW]: media(MANEW, 'playing', 9, 'x'), [SO1]: media(SO1, 'playing', 1, 'TV') }, [MANEW, SO1]),
  ['media_player.ma_new:x', 'media_player.sonos_one:TV']]);

// ── (g) the same states of a, b, c, d and f: Now Playing, badge and rows agree
const gStates = {
  a: [{ [MA1]: media(MA1, 'playing', 9, 'x'), [SO1]: media(SO1, 'playing', 1, 'TV') }, [MA1, SO1]],
  b: [{ [MA1]: media(MA1, 'paused', 300, 'old'), [SO1]: media(SO1, 'playing', 1, 'TV') }, [MA1, SO1]],
  c: [{ [MA1]: media(MA1, 'paused', 90, 'Song A'), [SO1]: media(SO1, 'paused', 5, 'Song B') }, [MA1, SO1]],
  d: [{ [MA1]: media(MA1, 'paused', 5), [SO1]: media(SO1, 'paused', 60, 'Song B') }, [MA1, SO1]],
  f: [{ [MANEW]: media(MANEW, 'playing', 9, 'x'), [SO1]: media(SO1, 'playing', 1, 'TV') }, [MANEW, SO1]],
};
const counts = (st, ids) => ({ np: npPlayers(st, ids), active: badgeCount(st, ids).active,
  nonRest: badgeRows(st, ids).filter((r) => r.kind !== 'rest').length, rows: badgeRows(st, ids).length, twoDevices: /2 Geräte/.test(hero(st, ids)) });
const one = { np: 1, active: 1, nonRest: 1, rows: 1, twoDevices: false };
check('g: state a: records, badge and rows agree, one speaker, no "2 Geräte"', () => [counts(...gStates.a), one]);
check('g: state b: records, badge and rows agree, one speaker, no "2 Geräte"', () => [counts(...gStates.b), one]);
check('g: state c: records, badge and rows agree, one speaker, no "2 Geräte"', () => [counts(...gStates.c), one]);
check('g: state d: records, badge and rows agree, one speaker, no "2 Geräte"', () => [counts(...gStates.d), one]);
check('g: state f: records, badge and rows agree, two speakers, "2 Geräte"', () => [counts(...gStates.f),
  { np: 2, active: 2, nonRest: 2, rows: 2, twoDevices: true }]);

// ── (h) the devices arrive after the first call: the speaker is one from then on
check('h: devices {} at first gives two, the devices arrive with unchanged states: one', () => {
  const st = { [MA1]: media(MA1, 'playing', 9, 'x'), [SO1]: media(SO1, 'playing', 1, 'TV') };
  hass.devices = {};
  const before = [npPlayers(st, [MA1, SO1]), badgeCount(st, [MA1, SO1]).active];
  hass.devices = Object.assign({}, FULL_DEVICES);
  const after = [npRows(st, [MA1, SO1]), badgeCount(st, [MA1, SO1]).active];
  return [[before, after], [[2, 2], [['media_player.ma_one:x'], 1]]]; });

// ── (i) a hidden player (Studio) that plays, its twin paused with a title: the twin shows (the rule runs after hiding)
check('i: hidden MA1 plays, its twin SO1 is paused with a title: Now Playing shows SO1', () => {
  window.CASORA_SETTINGS = { media: { hidden: [MA1] } };
  const got = npRows({ [MA1]: media(MA1, 'playing', 9, 'x'), [SO1]: media(SO1, 'paused', 60, 'TV') }, [MA1, SO1]);
  window.CASORA_SETTINGS = {};
  return [got, ['media_player.sonos_one:TV']]; });

console.log(bad ? bad + ' case(s) FAIL' : 'all cases ok');
process.exit(bad ? 1 : 0);
