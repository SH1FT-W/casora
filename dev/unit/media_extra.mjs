// @deckt: custom_components/casora/scripts/local/47-media-extra.js#_casoraMediaGroup,_casoraCamTimeline,_casoraMediaExtra custom_components/casora/scripts/casora-time.js#casoraUse12
// Media popup grouping and the camera timeline (47-media-extra.js): which speakers can play together and how a row
// joins/unjoins, that a player without grouping keeps its popup, which sensors feed a camera's timeline and how the
// history answer becomes today's events. Also checks the test house (dev/casora_mock/medien.py).
//   node dev/unit/media_extra.mjs
// The fixtures write device clock times (06:00 on the axis): pin the zone so the test reads the same off CI.
process.env.TZ = 'UTC';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { loadSaverClock } from './lib/core_clock.mjs';

// Arrays from the vm context are of another realm: compare as JSON.
const J = (x) => JSON.parse(JSON.stringify(x));
const deq = (a, b, m) => assert.deepEqual(J(a), J(b), m);
const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
let lang = 'de-DE';
const win = loadSaverClock({ casoraLocale: () => lang });   // the real casoraUse12
const box = { window: win, console, Date, Math, JSON, String, Number, Array, Object, isFinite, encodeURIComponent };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/local/47-media-extra.js'), box);
const G = win._casoraMediaGroup, C = win._casoraCamTimeline, X = win._casoraMediaExtra;
assert.ok(G && C && X, 'module loads without a document');
assert.ok(read('custom_components/casora/scripts/casora-local.js').includes("'47-media-extra'"), 'module in MODULES');

// ── Grouping ───────────────────────────────────────────────────────────────────────────────────────────
assert.equal(G.FLAG, 524288);
assert.equal(G.can({ attributes: { supported_features: 524288 | 1 } }), true);
assert.equal(G.can({ attributes: { supported_features: 1 } }), false);
assert.equal(G.can({ attributes: { group_members: ['media_player.a'] } }), true, 'group_members alone counts');
assert.equal(G.can(null), false);
const gs = (id, extra) => ({ entity_id: id, state: 'idle', attributes: { supported_features: 524288, friendly_name: id.split('.')[1], ...extra } });
const gh = {
  states: {
    'media_player.wz': gs('media_player.wz', { group_members: ['media_player.wz', 'media_player.kue'] }),
    'media_player.kue': gs('media_player.kue', { group_members: ['media_player.wz', 'media_player.kue'] }),
    'media_player.bad': gs('media_player.bad'),
    'media_player.weg': { ...gs('media_player.weg'), state: 'unavailable' },
    'media_player.fremd': gs('media_player.fremd'),
    'media_player.versteckt': gs('media_player.versteckt'),
    'media_player.tv': { entity_id: 'media_player.tv', state: 'on', attributes: { supported_features: 1 } },
  },
  entities: {
    'media_player.wz': { platform: 'sonos', area_id: 'a1' }, 'media_player.kue': { platform: 'sonos', area_id: 'a2' },
    'media_player.bad': { platform: 'sonos' }, 'media_player.weg': { platform: 'sonos' },
    'media_player.fremd': { platform: 'linkplay' }, 'media_player.versteckt': { platform: 'sonos', hidden: true },
    'media_player.tv': { platform: 'sonos' },
  },
  devices: {}, areas: { a1: { name: 'Wohnzimmer' }, a2: { name: 'Küche' } },
};
const gl = G.list(gh, 'media_player.wz');
deq(gl.map((r) => r.id), ['media_player.kue', 'media_player.bad'],
  'joined first; same integration only, no unavailable, hidden or non-grouping player');
assert.equal(gl[0].on, true);
assert.equal(gl[0].area, 'Küche');
deq(G.list(gh, 'media_player.tv'), [], 'a player that cannot group gets no list');
deq(((G.rowSvc('media_player.wz', gl[0]))),
  { domain: 'media_player', service: 'unjoin', target: { entity_id: 'media_player.kue' } });
deq(((G.rowSvc('media_player.wz', gl[1]))),
  { domain: 'media_player', service: 'join', data: { group_members: ['media_player.bad'] }, target: { entity_id: 'media_player.wz' } });
deq(X.ids(gh, 'media_player.wz'), ['media_player.wz', 'media_player.kue', 'media_player.bad']);

// Rows of the section (needs UI.group): selected = highlighted, symbol in device colour, no tick or arrow.
let rows = null, head = null;
win._casoraUI = { group: (r, l) => { rows = r; head = l; return 'G'; }, label: (t) => t };
assert.equal(G.html(gh, 'media_player.wz'), 'G');
assert.equal(head, 'Zusammen abspielen · 2 Lautsprecher');
deq(rows.map((r) => r.label), ['wz', 'kue', 'bad'], 'the grouped player itself is listed first (#212)');
assert.equal(rows[0].selected, true);
assert.equal(rows[0].iconTone, 'accent');
assert.equal(rows[1].selected, true);
assert.equal(rows[2].selected, false);
assert.equal(rows[2].iconTone, 'rgba(0,0,0,0)');
assert.ok(rows.every((r) => r.noChev && r.svc));
deq(rows[0].svc, { domain: 'media_player', service: 'unjoin', target: { entity_id: 'media_player.wz' } },
  'a tap on the own row takes it out of the group, like any joined row');
assert.equal(G.html(gh, 'media_player.bad'), 'G');
assert.equal(head, 'Zusammen abspielen', 'ungrouped: no count');
deq(rows.map((r) => r.label), ['kue', 'wz'], 'ungrouped: the player itself is not listed (it cannot join itself)');

// #212 (Sonos: a single speaker, a stereo pair as one player, a picture frame speaker; all three in every room).
const sp = (id, state, members) => ({ ...gs(id, { group_members: members }), state });
const all3 = ['media_player.s_kue', 'media_player.s_wz', 'media_player.s_buero'];
const sh = (st) => ({
  states: Object.fromEntries(Object.entries(st).map(([id, [state, m]]) => [id, sp(id, state, m)])),
  entities: { 'media_player.s_kue': { platform: 'sonos', area_id: 'k' }, 'media_player.s_wz': { platform: 'sonos', area_id: 'w' },
    'media_player.s_buero': { platform: 'sonos', area_id: 'b' } },
  devices: {}, areas: { k: { name: 'Küche' }, w: { name: 'Wohnzimmer' }, b: { name: 'Büro' } },
});
// A) all three play as one group: every room counts 3 and lists 3, its own speaker among them.
const hA = sh({ 'media_player.s_kue': ['playing', all3], 'media_player.s_wz': ['playing', all3], 'media_player.s_buero': ['playing', all3] });
for (const id of all3) {
  G.html(hA, id);
  const lit = rows.filter((r) => r.selected).length;
  assert.equal(head, 'Zusammen abspielen · 3 Lautsprecher', id + ': heading');
  assert.equal(lit, 3, id + ': counted = listed (highlighted rows)');
  assert.equal(rows[0].label, id.split('.')[1], id + ': own speaker listed first');
  assert.ok(rows.every((r) => r.value === 'Läuft'), id + ': every row says it plays');
}
// B) kitchen and office play together, the living room is idle: its popup shows who plays.
const hB = sh({ 'media_player.s_kue': ['playing', ['media_player.s_kue', 'media_player.s_buero']],
  'media_player.s_buero': ['playing', ['media_player.s_kue', 'media_player.s_buero']], 'media_player.s_wz': ['idle', ['media_player.s_wz']] });
G.html(hB, 'media_player.s_wz');
assert.equal(head, 'Zusammen abspielen');
deq(rows.map((r) => [r.label, r.value || '', r.selected]), [['s_buero', 'Läuft', false], ['s_kue', 'Läuft', false]],
  'idle player: the playing speakers are named as playing');
// Playing speakers come before resting ones; paused says so.
const hC = sh({ 'media_player.s_wz': ['idle', ['media_player.s_wz']], 'media_player.s_kue': ['idle', ['media_player.s_kue']],
  'media_player.s_buero': ['playing', ['media_player.s_buero']], 'media_player.a_bad': ['paused', ['media_player.a_bad']] });
hC.entities['media_player.a_bad'] = { platform: 'sonos' };
G.html(hC, 'media_player.s_wz');
deq(rows.map((r) => [r.label, r.value || '']), [['s_buero', 'Läuft'], ['a_bad', 'Pausiert'], ['s_kue', '']],
  'playing first, then by name; paused named');

// Move here: a Music Assistant player that plays or is paused gets one button on every other speaker row. The button
// moves the music there (transfer_queue); the row's own tap still joins and leaves the group.
const mah = (state, platform = 'music_assistant') => ({
  states: {
    'media_player.ma_wz': { entity_id: 'media_player.ma_wz', state, attributes: { supported_features: 524288, friendly_name: 'wz',
      group_members: ['media_player.ma_wz', 'media_player.ma_kue'] } },
    'media_player.ma_kue': { entity_id: 'media_player.ma_kue', state: 'idle', attributes: { supported_features: 524288, friendly_name: 'kue' } },
  },
  entities: { 'media_player.ma_wz': { platform }, 'media_player.ma_kue': { platform } }, devices: {}, areas: {},
});
const moveOf = (h, id) => { G.html(h, id); return rows.map((r) => [r.label, r.endHtml || '']); };
const moveTag = 'data-casora-page="musicMove|media_player.ma_wz|media_player.ma_kue"';
G.html(mah('playing'), 'media_player.ma_wz');
assert.equal(rows[0].endHtml, undefined, 'Move here: the player itself (first row) gets no button');
assert.ok(rows[1].endHtml.includes(moveTag), 'Move here: the speaker of another row gets the button');
assert.ok(moveOf(mah('paused'), 'media_player.ma_wz')[1][1].includes(moveTag), 'paused counts as well');
assert.ok(!moveOf(mah('idle'), 'media_player.ma_wz')[1][1], 'nothing plays: no button');
assert.ok(!moveOf(mah('playing', 'sonos'), 'media_player.ma_wz')[1][1], 'another integration: no button');
// A speaker that only plays along: its own queue is not the one that plays. The leader (first of group_members) is the
// source, so the button sits on the other rows only: not on the leader's row, not on the speaker's own row.
const mab = (kueMembers) => ({
  states: {
    'media_player.ma_wz': { entity_id: 'media_player.ma_wz', state: 'playing', attributes: { supported_features: 524288, friendly_name: 'wz',
      group_members: ['media_player.ma_wz', 'media_player.ma_kue'] } },
    'media_player.ma_kue': { entity_id: 'media_player.ma_kue', state: 'idle', attributes: { supported_features: 524288, friendly_name: 'kue',
      group_members: kueMembers } },
    'media_player.ma_buero': { entity_id: 'media_player.ma_buero', state: 'idle', attributes: { supported_features: 524288, friendly_name: 'buero' } },
  },
  entities: { 'media_player.ma_wz': { platform: 'music_assistant' }, 'media_player.ma_kue': { platform: 'music_assistant' },
    'media_player.ma_buero': { platform: 'music_assistant' } }, devices: {}, areas: {},
});
const pk = mab(['media_player.ma_wz', 'media_player.ma_kue']);
G.html(pk, 'media_player.ma_kue');
deq(rows.map((r) => r.label), ['kue', 'wz', 'buero']);
assert.equal(rows[0].endHtml, undefined, 'plays along: no button on its own row');
assert.equal(rows[1].endHtml, undefined, 'plays along: no button on the source (the leader) row');
assert.ok(rows[2].endHtml.includes('data-casora-page="musicMove|media_player.ma_wz|media_player.ma_buero"'),
  'plays along: the button moves the leader\'s queue');
assert.ok(rows[2].endHtml.includes(' data-casora-act=""'), 'the button is a control for the View only guard (tippverhalten.mjs)');
G.html(mab(['media_player.ma_wz', 'media_player.ma_kue']), 'media_player.ma_wz');
assert.equal(rows[2].endHtml.includes('musicMove|media_player.ma_wz|media_player.ma_buero'), true, 'the leader itself: source = itself');
const idle = mab(['media_player.ma_wz', 'media_player.ma_kue']);
idle.states['media_player.ma_wz'].state = 'idle';
G.html(idle, 'media_player.ma_kue');
assert.equal(rows[2].endHtml, undefined, 'the source is idle: nothing to move');

// Room for the name (360 px): a row with the button has the state word on its second line, after the room; no value.
const pz = mab(['media_player.ma_wz', 'media_player.ma_kue']);
pz.states['media_player.ma_buero'].state = 'paused';
pz.entities['media_player.ma_buero'].area_id = 'b';
pz.areas = { b: { name: 'Büro' } };
G.html(pz, 'media_player.ma_kue');
assert.equal(rows[2].sub, 'Büro · Pausiert', 'the room, then the state word');
assert.equal(rows[2].value, undefined, 'no value on the right of a row with the button');
assert.equal(rows[1].value, 'Läuft', 'a row without the button keeps its value');
G.html({ ...pz, areas: {} }, 'media_player.ma_kue');
assert.equal(rows[2].sub, 'Pausiert', 'no room: only the word');

// The tap on the button is a page tap (before the row's join tap): the page moves the music and turns the popup.
// Success: the popup turns to the new speaker, if the user still has the same popup open (casoraPopup.current).
// The message goes to home-assistant (the tapped button is gone after a redraw); HA's own error message stays off.
const tick = () => new Promise((r) => setTimeout(r, 0));
box.CustomEvent = class { constructor(type, o) { this.type = type; this.detail = o.detail; } };
const calls = [], opened = [], notes = [], stray = [];
const pageEl = { dispatchEvent: (e) => stray.push(e) };
const cur = { title: 'wz' };
win.casoraPopup = { current: cur };
const hm = { ...mah('paused'), callService: (...a) => { calls.push(a); return Promise.resolve(); } };
box.document = { querySelector: () => ({ hass: hm, dispatchEvent: (e) => notes.push(e) }) };
win._casoraNotifyOpenViaCard = (id, cb, card, fromRow, checked, popupOnly) => { opened.push([id, fromRow, popupOnly]); cb(true); };
win._casoraPages.musicMove('media_player.ma_wz|media_player.ma_kue', pageEl);
await tick();
deq(calls, [['music_assistant', 'transfer_queue', { source_player: 'media_player.ma_wz', auto_play: false }, { entity_id: 'media_player.ma_kue' }, false]],
  'transfer_queue: source = this player, target = the speaker of the row; a paused player stays paused; HA shows no error of its own');
deq(opened, [['media_player.ma_kue', true, true]], 'success: the popup turns to the new speaker, and only its popup opens (no tile tap)');

// Late success: the user closed the popup, or opened another one, before the answer came: no popup for the new speaker.
let answer = null;
const hl = { ...mah('playing'), callService: () => new Promise((r) => { answer = r; }) };
box.document = { querySelector: () => ({ hass: hl, dispatchEvent: (e) => notes.push(e) }) };
for (const after of [null, { title: 'other' }]) {
  const n0 = opened.length;
  win.casoraPopup = { current: cur };
  win._casoraPages.musicMove('media_player.ma_wz|media_player.ma_kue', pageEl);
  win.casoraPopup.current = after;
  answer(); await tick();
  assert.equal(opened.length, n0, 'late success, popup ' + (after ? 'changed' : 'closed') + ': no popup for the new speaker');
}

// Failure: the popup stays, and the message names the speaker. HA's own error message is off (fifth argument).
win.casoraPopup = { current: cur };
const hf = { ...mah('playing'), callService: (...a) => { calls.push(a); return Promise.reject(new Error('no')); } };
box.document = { querySelector: () => ({ hass: hf, dispatchEvent: (e) => notes.push(e) }) };
notes.length = 0;
win._casoraPages.musicMove('media_player.ma_wz|media_player.ma_kue', pageEl);
await tick();
assert.equal(opened.length, 1, 'failure: the popup stays where it is');
assert.equal(calls.at(-1)[4], false, 'failure: no error from HA itself');
assert.equal(notes.length, 1);
assert.equal(notes[0].detail.message, 'Konnte nicht abgespielt werden: kue', 'failure: the message names the speaker');
assert.equal(stray.length, 0, 'failure: the message is not sent to the tapped button');
delete box.document;

// A player without grouping (a TV) gets no extra card: the popup stays as before.
const tvh = { states: { 'media_player.tv': { entity_id: 'media_player.tv', state: 'playing', attributes: { supported_features: 1 | 4 | 16384, device_class: 'tv' } },
  'remote.tv': { entity_id: 'remote.tv', state: 'on', attributes: {} } },
  entities: { 'media_player.tv': { platform: 'androidtv_remote', device_id: 'd1' }, 'remote.tv': { platform: 'androidtv_remote', device_id: 'd1' } },
  devices: { d1: {} }, areas: {} };
assert.equal(X.has(tvh, 'media_player.tv'), false);
assert.equal(X.sec({ entity_id: 'media_player.tv' }, tvh), '');
deq(X.ids(tvh, 'media_player.tv'), ['media_player.tv']);
assert.equal(win._casoraMediaRemote, undefined, 'no TV remote (maintainer, 13.11.2026)');

// ── Camera timeline ────────────────────────────────────────────────────────────────────────────────────
const ch = {
  states: {
    'camera.garten': { state: 'idle', attributes: {} },
    'binary_sensor.garten_bewegung': { state: 'off', attributes: { device_class: 'motion' } },
    'binary_sensor.garten_person': { state: 'off', attributes: { device_class: 'occupancy' } },
    'binary_sensor.garten_tuer': { state: 'off', attributes: { device_class: 'door' } },
    'event.garten_klingel': { state: '2026-11-13T09:00:00Z', attributes: { device_class: 'doorbell' } },
    'event.garten_taste': { state: 'unknown', attributes: { device_class: 'button' } },
    'camera.flur': { state: 'idle', attributes: {} },
    'binary_sensor.flur_praesenz': { state: 'off', attributes: { device_class: 'presence' } },
    'binary_sensor.kueche_bewegung': { state: 'off', attributes: { device_class: 'motion' } },
    'camera.allein': { state: 'idle', attributes: {} },
  },
  entities: {
    'camera.garten': { device_id: 'g', platform: 'reolink' },
    'binary_sensor.garten_bewegung': { device_id: 'g' },
    'binary_sensor.garten_person': { device_id: 'g', translation_key: 'person' },
    'binary_sensor.garten_tuer': { device_id: 'g' },
    'event.garten_klingel': { device_id: 'g' },
    'event.garten_taste': { device_id: 'g' },
    'camera.flur': { device_id: 'f' },
    'binary_sensor.flur_praesenz': { device_id: 'm', area_id: 'flur' },
    'binary_sensor.kueche_bewegung': { device_id: 'k', area_id: 'kueche' },
    'camera.allein': {},
  },
  devices: { f: { area_id: 'flur' }, g: {}, m: {}, k: {} },
  config: { components: ['reolink', 'media_source'] },
};
const src = C.sources(ch, 'camera.garten');
deq(((src)).sort((a, b) => a.id.localeCompare(b.id)), [
  { id: 'binary_sensor.garten_bewegung', kind: 'motion' },
  { id: 'binary_sensor.garten_person', kind: 'person' },
  { id: 'event.garten_klingel', kind: 'ring' },
], 'same device: motion, person (translation_key), doorbell event; no door contact, no button event');
deq(C.sources(ch, 'camera.flur'), [], 'no sensor on the device: no timeline, never the room\'s sensors (maintainer, 13.11.2026)');
deq(C.sources(ch, 'camera.allein'), [], 'neither device nor area: no timeline');

const start = Date.parse('2026-11-12T23:00:00Z');   // local midnight in Berlin
const s = (x) => Date.parse(x) / 1000;
const raw = {
  'binary_sensor.garten_bewegung': [
    { s: 'on', lu: s('2026-11-12T23:00:00Z') },        // state at the start of the period, not an event
    { s: 'off', lu: s('2026-11-12T23:05:00Z') },
    { s: 'on', lu: s('2026-11-13T06:00:00Z') },
    { s: 'off', lu: s('2026-11-13T06:01:00Z') },
    { s: 'on', lu: s('2026-11-13T06:00:30Z') },         // within a minute of the one before: once
    { s: 'on', lu: s('2026-11-13T08:59:40Z') },         // motion around the ring: the ring stands for it
    { s: 'off', lu: s('2026-11-13T09:01:00Z') },
    { s: 'on', lu: s('2026-11-13T09:30:00Z'), lc: s('2026-11-13T09:30:00Z') },
  ],
  'binary_sensor.garten_person': [
    { s: 'off', lu: s('2026-11-12T23:00:00Z') },
    { s: 'on', lu: s('2026-11-13T09:30:20Z') },         // person beats the motion at the same moment
  ],
  'event.garten_klingel': [
    { s: '2026-11-12T20:00:00Z', lu: s('2026-11-12T23:00:00Z') },   // yesterday's ring at the start: no event
    { s: '2026-11-13T09:00:00Z', lu: s('2026-11-13T09:00:00.2Z') },
  ],
};
const ev = C.parse(raw, src, start);
deq(ev.map((e) => e.kind + '@' + new Date(e.at).toISOString().slice(11, 16)),
  ['person@09:30', 'ring@09:00', 'motion@06:00'], 'newest first, merged by moment');
assert.equal(ev[1].at, Date.parse('2026-11-13T09:00:00Z'), 'ring at the event timestamp');
deq(C.parse({}, src, start), []);
deq(C.parse(null, src, start), []);
assert.equal(C.head(1), 'Heute · 1 Ereignis');
assert.equal(C.head(7), 'Heute · 7 Ereignisse');
assert.equal(C.word('ring'), 'Hat geklingelt');
assert.equal(C.word('person'), 'Person erkannt');
assert.equal(C.word('motion'), 'Bewegung');
assert.equal(C.ago(Date.now() - 20 * 60000), 'vor 20 Min.');

// Recordings: only when the camera's integration has a media source and HA loaded it.
assert.equal(C.media(ch, 'camera.garten'), '/media-browser/browser/' + encodeURIComponent('app,media-source://reolink'));
assert.equal(C.media({ ...ch, config: { components: ['reolink'] } }, 'camera.garten'), null, 'no media_source: time only');
assert.equal(C.media(ch, 'camera.flur'), null, 'platform without recordings: time only');
assert.equal(C.nearest([{ x: 10 }, { x: 50 }, { x: 90 }], 60).x, 50);

// Render: marks at their time of day, readout = newest event, link marker only with recordings.
const now = Date.parse('2026-11-13T11:00:00Z');
const out = C.render({ list: ev }, 'camera.garten', ch, now);
assert.equal((out.match(/class="ctl-m /g) || []).length, 3);
assert.ok(out.includes('Person erkannt') && out.includes('Aufnahmen'));
assert.ok(!C.render({ list: ev }, 'camera.flur', ch, now).includes('Aufnahmen'));
assert.ok(C.render({ list: null }, 'camera.garten', ch, now).includes('aria-busy'), 'loading: plate at full height');
// #399: on a phone „Person erkannt 14:44 · gerade eben Aufnahmen ↗“ ran over the plate: the row's texts may shrink
// (ellipsis, the time first), the link never does. Layout in the browser: r399b_camera_timeline_fit.
const css = C.css(), rule = (sel) => (css.match(new RegExp('(?:^|[}\'])' + sel.replace(/[.]/g, '\\.') + '\\{([^}]*)\\}')) || [])[1] || '';
assert.match(css, /\.ctl-w,\.ctl-t\{[^}]*min-width:0;[^}]*white-space:nowrap;[^}]*overflow:hidden;[^}]*text-overflow:ellipsis/, 'word and time truncate');
assert.match(rule('.ctl-t'), /flex:0 1 auto/, 'the time gives way');
assert.match(rule('.ctl-w'), /flex:none;max-width:55%/, 'the word only past 55 % of the row');
assert.match(rule('.ctl-go'), /flex:none;white-space:nowrap/, 'the link stays whole');
// Prüfrunde u07-03: no events and the camera offline → no reassuring tick „Heute keine Bewegung“.
const rows0 = [];
win._casoraUI = { label: (t) => '<b>' + t + '</b>', group: (r) => { rows0.push(...r); return 'G'; } };
C.render({ list: [] }, 'camera.garten', { ...ch, states: { ...ch.states, 'camera.garten': { state: 'unavailable', attributes: {} } } }, now);
C.render({ list: [] }, 'camera.garten', { ...ch, states: { ...ch.states, 'camera.garten': { state: 'idle', attributes: {} } } }, now);
assert.equal(rows0[0].label, 'Keine Daten · Kamera offline', 'offline: says no data');
assert.notEqual(rows0[0].icon, 'mdi:check', 'offline: no tick');
assert.equal(rows0[1].label, 'Heute keine Bewegung', 'online and quiet: as before');
delete win._casoraUI;
// Clock as the HA user has it (12 or 24 hours, like the bell's timeline and the top bar): axis and readout.
const r24 = C.render({ list: ev }, 'camera.garten', { ...ch, locale: { time_format: '24' } }, now);
assert.ok(r24.includes('>06:00<') && !/ [AP]M/.test(r24), '24 h: 06:00');
const r12 = C.render({ list: ev }, 'camera.garten', { ...ch, locale: { time_format: '12' } }, now);
assert.ok(r12.includes('>6:00 AM<') && r12.includes('>12:00 AM<') && !r12.includes('>06:00<'), '12 h axis: ' + (r12.match(/<span style="left:[^>]*>[^<]*/g) || []).join(' | '));
assert.ok(/class="ctl-t">\d{1,2}:\d\d [AP]M · /.test(r12), '12 h readout');
assert.ok(C.render({ list: ev }, 'camera.garten', { ...ch, locale: { time_format: 'language', language: 'de' } }, now).includes('>06:00<'), 'German HA user: 24 h');
lang = 'en-US';
assert.ok(C.render({ list: ev }, 'camera.garten', { ...ch, locale: { time_format: 'language', language: 'en' } }, now).includes('>6:00 AM<'), 'English HA user: 12 h');

// ── Test house: the media popup and the camera popup have something to show ────────────────────────────
const snap = JSON.parse(execFileSync('python3', [new URL('../casora_mock/haus.py', import.meta.url).pathname, '--public'], { encoding: 'utf8' }));
const ent = Object.fromEntries(Object.entries(snap.entities).map(([id, e]) => [id, { ...e, device_id: e.device_id, area_id: e.area_id }]));
const mh = { states: snap.states, entities: ent, devices: snap.devices, areas: snap.areas, config: { components: [] } };
assert.equal(X.has(mh, 'media_player.testfernseher'), false, 'test TV: no grouping, no extra card');
const sl = G.list(mh, 'media_player.testlautsprecher_wohnzimmer');
assert.ok(sl.length >= 3 && sl[0].id === 'media_player.testlautsprecher_kueche' && sl[0].on, 'test speakers group');
deq(C.sources(mh, 'camera.testgarten').map((x) => x.kind).sort(), ['motion', 'person', 'ring']);

console.log('media_extra: ok');
