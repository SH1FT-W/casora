// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.clockFace,S.clockHands,S.syncHands,dayPeriod,DRAW.uhr,DRAW.fotos,FACE,html,vars,mount
// The Clock screensaver ("uhr"): a face whose hands are set to the Display zone's time when drawn (the second hand
// sweeps: milliseconds count), or large digits in 12 or 24 hours; light by day, deep by night, the cover's colour
// while music plays; the Studio setting casora_screensaver_clock picks the digits.
//   node dev/unit/screensaver_clock.mjs
process.env.TZ = 'America/New_York';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './lib/core_clock.mjs';

// A box with a document (mount writes its stylesheet) and no tablet start (?casora_saver=0).
const doc = { getElementById: () => ({}), querySelector: () => null, head: { appendChild() {} }, createElement: () => ({ style: {} }) };
const win = { matchMedia: () => ({ matches: false }) };
loadSaverClock(win);
const box = { window: win, document: doc, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, Promise,
  setInterval: () => 0, clearInterval() {}, location: { search: '?casora_saver=0', pathname: '/' } };
vm.createContext(box);
vm.runInContext(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/46-screensaver.js', import.meta.url), 'utf8'), box);
const S = win._casoraSaver;

// 14:07:30.250 in Amsterdam = 08:07:30.250 in New York (the device).
const NOW = Date.UTC(2026, 11, 5, 13, 7, 30, 250);
const hass = (profile, tf = '24', lang = 'de') => ({ states: {}, language: lang, locale: { language: lang, time_format: tf, time_zone: profile }, config: { time_zone: 'Europe/Amsterdam' } });

assert.ok(S.KINDS.some((k) => k.id === 'uhr' && k.label === 'Clock' && /^mdi:/.test(k.icon)), 'a kind of its own in the Studio');
assert.equal(S.clockFace({}), 'analog', 'a face unless picked');
assert.equal(S.clockFace({ casora_screensaver_clock: 'digital' }), 'digital');
assert.equal(S.clockFace({ casora_screensaver_clock: 'x' }), 'analog');
assert.equal(S.vars({ views: [{ cards: [{ variables: { casora_screensaver_clock: 'digital' } }] }] }).casora_screensaver_clock, 'digital', 'read from the hero card');

// The hands in the Display zone: the profile says "server" = Amsterdam, else the device's New York.
const ams = S.clockHands(new Date(NOW), hass('server'));
assert.deepEqual([ams.h, ams.m, ams.s], [2 * 3600 + 7 * 60 + 30.25, 7 * 60 + 30.25, 30.25], 'Amsterdam: 2 o\'clock on the face, milliseconds included');
const ny = S.clockHands(new Date(NOW), hass('local'));
assert.equal(ny.h, 8 * 3600 + 7 * 60 + 30.25, 'device zone: 8 o\'clock');

// syncHands: each hand's delay is minus the seconds into its turn.
const hand = (turn) => ({ turn, style: {}, getAttribute: () => String(turn) });
const hands = [hand(43200), hand(3600), hand(60)];
S.syncHands({ querySelectorAll: () => hands }, new Date(NOW), hass('server'));
assert.deepEqual(hands.map((x) => x.style.animationDelay), ['-7650.250s', '-450.250s', '-30.250s']);
S.syncHands(null, new Date(NOW), hass('server'));   // nothing drawn: no error

const ctx = (h, vars = {}, o = {}) => S.context({ hass: h, now: new Date(NOW), vars, sun: { rise: NOW - 3 * 3600000, set: NOW + 3 * 3600000 }, rooms: [], cals: [], events: [], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, ...o });

// Analog: the face with three turning hands, the time for a screen reader, the day beside it; light by day.
const an = S.html('uhr', ctx(hass('server')));
assert.match(an, /data-kind="uhr"/);
assert.match(an, /class="cs-sv cs-uhr cs-light"/, 'light by day');
assert.equal((an.match(/class="cs-hand /g) || []).length, 3, 'three hands');
assert.equal((an.match(/class="cs-tk/g) || []).length, 60, 'sixty ticks');
assert.match(an, /role="img" aria-label="14:07"/, 'the time named for a screen reader');
assert.match(an, /<b data-no-i18n>Samstag<\/b><span data-no-i18n>5\. Dezember<\/span>/, 'the day in the Display zone');
// Deep at night.
assert.match(S.html('uhr', ctx(hass('server'), {}, { sun: { rise: NOW + 3600000, set: NOW + 9 * 3600000 } })), /class="cs-sv cs-uhr cs-dark"/, 'dark at night');

// Digital, 24 hours.
const dg = S.html('uhr', ctx(hass('server'), { casora_screensaver_clock: 'digital' }));
assert.match(dg, /class="cs-big" data-no-i18n role="img" aria-label="14:07">14<i>:<\/i>07<\/div>/, 'large digits');
assert.doesNotMatch(dg, /cs-hand/, 'no face');
assert.match(dg, /Samstag, 5\. Dezember/);
// Digital, 12 hours (HA profile), with the meridiem; the dashboard switch wins over the profile.
const d12 = S.html('uhr', ctx(hass('server', '12', 'en'), { casora_screensaver_clock: 'digital' }));
assert.match(d12, /cs-dig cs-h12/);
assert.match(d12, />2<i>:<\/i>07<small>PM<\/small>/, '12 hours: 2:07 PM');
assert.doesNotMatch(S.html('uhr', ctx(hass('server', '12', 'en'), { casora_screensaver_clock: 'digital', use_12h: false })), /<small>/, 'use_12h false: 24 hours');
// Device zone: 08:07.
assert.match(S.html('uhr', ctx(hass('local'), { casora_screensaver_clock: 'digital' })), />08<i>:<\/i>07</);

// The cover's colour while music plays: the wash and the hand colour.
const tinted = S.html('uhr', ctx(hass('server'), { casora_screensaver_tint: true }, { tint: 'rgb(10,20,30)', media: { title: 'x' } }));
assert.match(tinted, /class="cs-tint" style="--cs-t:rgb\(10,20,30\)"/, 'the wash');
assert.match(tinted, /style="--cs-hand:rgb\(10,20,30\)"/, 'the second hand in the cover colour');
assert.ok(S.TINT_KINDS.includes('uhr'));
// The clock always has something to show (it is never skipped in the alternation).
assert.ok(S.has('uhr', { hass: hass('server') }));

// mount: a new face gets its hands set; the same markup again (same minute) leaves the turning hands alone.
const host = { innerHTML: '', isConnected: true, firstElementChild: null, set: 0, getRootNode: () => null,
  querySelectorAll() { return /cs-hand/.test(this.innerHTML) ? hands : []; } };
hands.forEach((x) => { x.style = {}; });
const live = S.mount(host, 'uhr', { context: () => ({ hass: hass('server'), now: new Date(NOW), vars: {} }) });
assert.equal(hands[2].style.animationDelay, '-30.250s', 'set when drawn');
hands[2].style.animationDelay = 'kept';
live.update();
assert.equal(hands[2].style.animationDelay, 'kept', 'same minute, same markup: not set again (the hand keeps turning)');
live.destroy();

// The Photos screensaver draws a new photo element every minute: syncHands puts its pan (60 s out, 60 s back) where
// it was, counted from the start of the two-minute turn of the room. No hands there.
let at, photo;
const frame = { isConnected: true, firstElementChild: null, getRootNode: () => null, html: '',
  set innerHTML(v) { this.html = v; photo = /cs-photo/.test(v) ? { style: {} } : null; },
  querySelector(q) { return q === '.cs-photo' ? photo : null; },
  querySelectorAll: () => [] };
const pan = (min, sec, ms = 0) => { at = Date.UTC(2026, 11, 5, 13, min, sec, ms); shot.update(); return photo.style.animationDelay; };
at = Date.UTC(2026, 11, 5, 13, 8, 0);
const shot = S.mount(frame, 'fotos', { context: () => ({ hass: hass('server'), now: new Date(at), vars: {}, rooms: [{ name: 'Room', url: '/room.jpg' }] }) });
assert.equal(photo.style.animationDelay, '-0.000s', 'a new room starts at the beginning');
assert.equal(pan(9, 0), '-60.000s', 'a new minute: the pan goes on at its far end');
assert.equal(pan(10, 0), '-0.000s', 'the next turn starts at the beginning');
assert.equal(pan(11, 30, 250), '-90.250s', 'a redraw mid-minute: on the way back');
shot.destroy();

console.log('screensaver_clock: ok');
