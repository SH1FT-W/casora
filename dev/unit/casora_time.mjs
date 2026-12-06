// Display zone helper (scripts/casora-time.js): casoraTimeZone says which zone a clock time or date is shown in
// (Home Assistant's zone when the profile says "server", else undefined = the device's zone), and casoraDayKey
// gives the calendar day of an instant in that zone, casoraDayStart its first instant. None formats text.
//   node dev/unit/casora_time.mjs
// @deckt: custom_components/casora/scripts/casora-time.js#casoraTimeZone,casoraDayKey,casoraDayStart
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

// casoraDayStart: the first instant of a calendar day in the Display zone, n days on.
const ms = (iso) => Date.parse(iso);
const start = (iso, h, n) => win.casoraDayStart(ms(iso), h, n);
assert.equal(start('2026-12-05T23:30:00Z', server), ms('2026-12-05T23:00:00Z'), 'Amsterdam: midnight of the 6th is 23:00 UTC');
assert.equal(start('2026-12-05T23:30:00Z', server, 0), start('2026-12-05T23:30:00Z', server), 'n defaults to 0');
assert.equal(start('2026-12-05T23:30:00Z', local), ms('2026-12-05T05:00:00Z'), 'device zone (New York): midnight of the 5th');
assert.equal(start('2026-12-05T23:30:00Z', null), ms('2026-12-05T05:00:00Z'), 'no hass: the device zone');
assert.equal(start('2026-12-05T23:30:00Z', server, 7), ms('2026-12-12T23:00:00Z'), 'seven days on');
assert.equal(start('2026-12-05T23:30:00Z', server, -6), ms('2026-11-29T23:00:00Z'), 'six days back');
assert.equal(win.casoraDayStart(new Date('2026-12-05T23:30:00Z'), server), ms('2026-12-05T23:00:00Z'), 'a Date as well as ms');
// The days around a clock change are whole calendar days: 23 and 25 hours long.
assert.equal(start('2026-03-28T12:00:00Z', server, 1), ms('2026-03-28T23:00:00Z'), 'spring day starts at 23:00 UTC (CET)');
assert.equal(start('2026-03-28T12:00:00Z', server, 2), ms('2026-03-29T22:00:00Z'), 'the day after it starts at 22:00 UTC (CEST): 23 hours later');
assert.equal(start('2026-10-24T12:00:00Z', server, 1), ms('2026-10-24T22:00:00Z'), 'autumn day starts at 22:00 UTC (CEST)');
assert.equal(start('2026-10-24T12:00:00Z', server, 2), ms('2026-10-25T23:00:00Z'), 'the day after it starts at 23:00 UTC (CET): 25 hours later');
// Where midnight does not exist (Havana, 8 March 2026: the clock jumps from 00:00 to 01:00) the day starts at 01:00;
// where it happens twice (Havana, 1 November 2026: 01:00 goes back to 00:00) the first 00:00 is the start.
const havana = { locale: { time_zone: 'server' }, config: { time_zone: 'America/Havana' } };
assert.equal(start('2026-03-08T12:00:00Z', havana), ms('2026-03-08T05:00:00Z'), 'no midnight: the first instant of the day (01:00 CDT)');
assert.equal(start('2026-11-01T12:00:00Z', havana), ms('2026-11-01T04:00:00Z'), 'midnight twice: the first one');
assert.equal(start('2026-03-07T12:00:00Z', havana, 1), ms('2026-03-08T05:00:00Z'), 'the same through n');
// A date key "YYYY-MM-DD" (an all-day event) is that date's own midnight in the Display zone, whatever the device zone is.
const kiri = { locale: { time_zone: 'server' }, config: { time_zone: 'Pacific/Kiritimati' } };    // UTC+14
const pago = { locale: { time_zone: 'server' }, config: { time_zone: 'Pacific/Pago_Pago' } };     // UTC-11
assert.equal(win.casoraDayStart('2026-12-10', server), ms('2026-12-09T23:00:00Z'), 'date key: Amsterdam midnight of the 10th');
assert.equal(win.casoraDayStart('2026-12-10', kiri), ms('2026-12-09T10:00:00Z'), 'date key: UTC+14');
assert.equal(win.casoraDayStart('2026-12-10', pago), ms('2026-12-10T11:00:00Z'), 'date key: UTC-11');
assert.equal(win.casoraDayStart('2026-12-10', local), ms('2026-12-10T05:00:00Z'), 'date key, profile local: the device (New York) midnight');
assert.equal(win.casoraDayStart('2026-12-10', server, 1), ms('2026-12-10T23:00:00Z'), 'date key plus n');
assert.equal(win.casoraDayStart('2026-03-29', server), ms('2026-03-28T23:00:00Z'), 'date key: the spring day starts at 23:00 UTC');
assert.equal(win.casoraDayStart('2026-03-30', server), ms('2026-03-29T22:00:00Z'), 'date key: the day after it');
assert.equal(win.casoraDayStart('2026-03-08', havana), ms('2026-03-08T05:00:00Z'), 'date key: a day without a midnight');
// casoraWall: the wall clock of an instant in the Display zone.
assert.deepEqual(win.casoraWall(ms('2026-01-15T23:30:45Z'), server), { year: 2026, month: 1, day: 16, hour: 0, minute: 30, second: 45 }, 'Amsterdam wall clock, past midnight');
assert.deepEqual(win.casoraWall(new Date('2026-01-15T23:30:45Z'), local), { year: 2026, month: 1, day: 15, hour: 18, minute: 30, second: 45 }, 'device wall clock (New York)');
assert.equal(win.casoraWall(ms('2026-01-15T23:30:00Z'), kiri).hour, 13, 'UTC+14');
// Cached: no formatter per call, and a day start asked again does no formatting at all.
let calls = 0;
const ftp = Intl.DateTimeFormat.prototype.formatToParts;
Intl.DateTimeFormat.prototype.formatToParts = function (...a) { calls++; return ftp.apply(this, a); };
win.casoraDayStart(ms('2026-12-05T12:00:00Z'), server, 3);
const first = calls;
for (let i = 0; i < 50; i++) win.casoraDayStart(ms("2026-12-05T12:00:00Z"), server, 3);
assert.equal(calls, first, 'a repeated day start formats nothing again');
calls = 0;
win.casoraDayStart('2026-12-21', server);
assert.equal(calls, 2, 'a day away from a clock change: two offset probes and no filter pass');
calls = 0;
for (let i = 0; i < 20; i++) win.casoraWall(ms('2026-12-05T12:00:00Z') + 60e3, server);
assert.equal(calls, 1, 'the same instant asked again is not formatted again');
Intl.DateTimeFormat.prototype.formatToParts = ftp;
// Brute force: the first 15-minute step of the day's key, in zones with a clock change, a half hour, and a quarter hour.
const dayOf = (iso) => iso.slice(0, 10);
let checked = 0;
for (const zone of ['Europe/Amsterdam', 'America/New_York', 'Australia/Sydney', 'America/Havana', 'America/Santiago', 'Asia/Kolkata', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Auckland']) {
  const h = { locale: { time_zone: 'server' }, config: { time_zone: zone } };
  for (let day = Date.UTC(2026, 0, 1); day < Date.UTC(2027, 0, 1); day += 86400000) {
    const key = win.casoraDayKey(day + 12 * 3600e3, h);
    let first = null;
    for (let t = day - 16 * 3600e3; t <= day + 40 * 3600e3 && first === null; t += 900e3) if (win.casoraDayKey(t, h) === key) first = t;
    assert.equal(win.casoraDayStart(day + 12 * 3600e3, h), first, zone + ' ' + key);
    checked++;
  }
}
console.log('casora_time: ok (' + checked + ' days)');
