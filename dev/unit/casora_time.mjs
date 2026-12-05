// Display zone helper (scripts/casora-time.js): casoraTimeZone says which zone a clock time or date is shown in
// (Home Assistant's zone when the profile says "server", else undefined = the device's zone), and casoraDayKey
// gives the calendar day of an instant in that zone. Neither formats text.
//   node dev/unit/casora_time.mjs
// @deckt: custom_components/casora/scripts/casora-time.js#casoraTimeZone,casoraDayKey
import fs from 'node:fs';
import assert from 'node:assert/strict';

// The browser stands in New York; the dashboard's zone is Europe/Amsterdam. Set before any Date is made.
process.env.TZ = 'America/New_York';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-time.js', import.meta.url), 'utf8');
const win = {};
const root = { hass: null };
let built = 0;
class CountingDateTimeFormat extends Intl.DateTimeFormat { constructor(...a) { super(...a); built++; } }
const CountingIntl = Object.create(Intl, { DateTimeFormat: { value: CountingDateTimeFormat } });
new Function('window', 'document', 'Intl', src)(win, { querySelector: (s) => (s === 'home-assistant' ? root : null) }, CountingIntl);

const server = { locale: { time_zone: 'server' }, config: { time_zone: 'Europe/Amsterdam' } };
const local = { locale: { time_zone: 'local' }, config: { time_zone: 'Europe/Amsterdam' } };

// casoraTimeZone
assert.equal(win.casoraTimeZone(server), 'Europe/Amsterdam', 'profile "server": the config zone');
assert.equal(win.casoraTimeZone(local), undefined, 'profile "local": the device zone');
assert.equal(win.casoraTimeZone({ config: { time_zone: 'Europe/Amsterdam' } }), undefined, 'no locale: the device zone');
assert.equal(win.casoraTimeZone({ locale: { time_zone: 'server' }, config: {} }), undefined, 'server but no config zone');
assert.equal(win.casoraTimeZone({ locale: { time_zone: 'server' }, config: { time_zone: '' } }), undefined, 'empty config zone');
root.hass = null;
assert.equal(win.casoraTimeZone(), undefined, 'no hass anywhere: the device zone');
assert.equal(win.casoraTimeZone(null), undefined, 'null: no hass');
root.hass = server;
assert.equal(win.casoraTimeZone(), 'Europe/Amsterdam', 'without an argument it reads the root hass');
assert.equal(win.casoraTimeZone(local), undefined, 'an argument wins over the root hass');
assert.equal(win.casoraTimeZone(null), undefined, 'null is "no hass", not "ask the root"');
root.hass = null;
// A zone the browser does not know is the device zone, so every caller falls back the same way; known zones are checked once.
const nowhere = { locale: { time_zone: 'server' }, config: { time_zone: 'Nowhere/Land' } };
assert.equal(win.casoraTimeZone(nowhere), undefined, 'unknown zone: the device zone');
assert.equal(win.casoraTimeZone(nowhere), undefined, 'unknown zone, asked again');
built = 0;
for (let i = 0; i < 100; i++) { win.casoraTimeZone(server); win.casoraTimeZone(nowhere); }
assert.equal(built, 0, 'a zone already checked is not checked again (' + built + ' formatters in 200 calls)');
assert.equal(win.casoraTimeZone({ locale: { time_zone: 'server' }, config: { time_zone: 'Asia/Tokyo' } }), 'Asia/Tokyo', 'another known zone');

// casoraDayKey: the day of an instant in the Display zone.
const key = (iso, h) => win.casoraDayKey(new Date(iso), h);
// 2026-01-15 23:30 UTC: Amsterdam is already on the 16th, New York still on the 15th.
assert.equal(key('2026-01-15T23:30:00Z', server), '2026-01-16', 'server zone crosses midnight first');
assert.equal(key('2026-01-15T23:30:00Z', local), '2026-01-15', 'device zone (New York)');
assert.equal(key('2026-01-15T23:30:00Z'), '2026-01-15', 'no hass: device zone');
assert.equal(win.casoraDayKey(Date.parse('2026-01-15T23:30:00Z'), server), '2026-01-16', 'ms as well as Date');
// DST days in Amsterdam: 29 March 2026 has 23 hours (02:00 -> 03:00), 25 October 2026 has 25 hours.
assert.equal(key('2026-03-28T22:59:00Z', server), '2026-03-28', 'before midnight on the spring day (CET)');
assert.equal(key('2026-03-28T23:00:00Z', server), '2026-03-29', 'midnight, spring day');
assert.equal(key('2026-03-29T00:59:00Z', server), '2026-03-29', 'just before the jump');
assert.equal(key('2026-03-29T01:00:00Z', server), '2026-03-29', 'after the jump (03:00 CEST)');
assert.equal(key('2026-03-29T21:59:00Z', server), '2026-03-29', 'last minute of the 23-hour day');
assert.equal(key('2026-03-29T22:00:00Z', server), '2026-03-30', 'next day');
assert.equal(key('2026-10-24T21:59:00Z', server), '2026-10-24', 'before midnight on the autumn day (CEST)');
assert.equal(key('2026-10-24T22:00:00Z', server), '2026-10-25', 'midnight, autumn day');
assert.equal(key('2026-10-25T00:30:00Z', server), '2026-10-25', '02:30 CEST, first pass');
assert.equal(key('2026-10-25T01:30:00Z', server), '2026-10-25', '02:30 CET, second pass');
assert.equal(key('2026-10-25T22:59:00Z', server), '2026-10-25', 'last minute of the 25-hour day');
assert.equal(key('2026-10-25T23:00:00Z', server), '2026-10-26', 'next day');
// Sydney (UTC+11 in January, no hass.locale server needed beyond the config zone).
const sydney = { locale: { time_zone: 'server' }, config: { time_zone: 'Australia/Sydney' } };
assert.equal(key('2026-01-14T13:30:00Z', sydney), '2026-01-15', 'Sydney is a day ahead of New York at 08:30');
assert.equal(key('2026-01-14T13:30:00Z', local), '2026-01-14', 'New York at the same instant');
assert.equal(key('2026-01-14T12:59:00Z', sydney), '2026-01-14', 'Sydney: 23:59');
assert.equal(key('2026-01-14T13:00:00Z', sydney), '2026-01-15', 'Sydney: midnight');
// A broken zone name falls back to the device zone instead of throwing.
assert.equal(key('2026-01-15T23:30:00Z', { locale: { time_zone: 'server' }, config: { time_zone: 'Nowhere/Land' } }), '2026-01-15', 'bad zone');
console.log('casora_time: ok');
