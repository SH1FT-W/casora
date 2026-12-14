// @deckt: custom_components/casora/scripts/local/46-screensaver.js#zoneHass,zoneHM,timeText,dateText,hm,shownDayName,sameShownDay,isShownTomorrow,DRAW.wort,DRAW.linie,nightHtml,html custom_components/casora/scripts/casora-core.js#_sinceText custom_components/casora/scripts/casora-time.js#casoraUse12
// The screensaver's times and the tile's "Seit 14:42" follow the Display zone (Home Assistant's zone when the profile
// says "server", else the device's). The browser is in New York, Home Assistant in Amsterdam: at 01:30 on 5 December
// in Amsterdam it is 19:30 on 4 December in New York, so the hour AND the date differ between the two.
//   node dev/unit/saver_display_zone.mjs
process.env.TZ = 'America/New_York';
import assert from 'node:assert/strict';
import { loadDayWord } from './lib/day_word.mjs';
import { loadSaverClock, loadCoreSince } from './lib/core_clock.mjs';
import { loadSaver } from './lib/saver_box.mjs';

const NOW = Date.UTC(2026, 11, 5, 0, 30);   // 01:30 Amsterdam, 19:30 the day before in New York
const win = { matchMedia: () => ({ matches: false }) };
loadDayWord(win);
loadSaverClock(win);   // only casora-time.js: the saver needs no core
assert.equal(win.casoraClockHtml, undefined, 'no core here, so no casoraClockHtml');
const S = loadSaver(win);

const hass = (profile) => ({ states: {}, language: 'de', locale: { language: 'de', time_format: '24', time_zone: profile }, config: { time_zone: 'Europe/Amsterdam' } });
const now = new Date(NOW);
const ctx = (h, o) => S.context({ hass: h, now, vars: {}, sun: null, rooms: [], cals: [], events: [], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, ...o });
const pick = (html, cls) => (html.match(new RegExp('class="' + cls + '">([^<]*)<')) || [])[1];

for (const [profile, time, date] of [['server', '01:30', 'Samstag, 5. Dezember'], ['local', '19:30', 'Freitag, 4. Dezember']]) {
  const h = hass(profile);
  const html = S.html('himmel', ctx(h));
  assert.equal(pick(html, 'cs-time'), time, profile + ' clock');
  assert.equal(pick(html, 'cs-date'), date, profile + ' date');
  assert.match(S.nightHtml(now, h), new RegExp('>' + time + '<'), profile + ' night clock');
  // The word clock says the Display zone's hour and minute.
  const [hh, mm] = time.split(':').map(Number);
  const words = S.html('wort', ctx(h)).match(/class="cs-words"[^>]*>(.*?)<\/div>/)[1].replace(/<[^>]+>/g, '|');
  const expected = S.words('de', hh, mm).map((l) => l.t).join('|');
  assert.ok(words.replace(/^\|+|\|+$/g, '').replace(/\|+/g, '|').includes(expected.replace(/\|+/g, '|')), profile + ' word clock: ' + words);
}
// 12-hour switch: the zone shifts the hour, the meridiem stays off as before.
assert.equal(pick(S.html('himmel', ctx(hass('server'), { vars: { use_12h: true } })), 'cs-time'), '1:30');
assert.equal(pick(S.html('himmel', ctx(hass('local'), { vars: { use_12h: true } })), 'cs-time'), '7:30');

// Event times and "today": a running event ends 04:15 Amsterdam (22:15 New York on the 4th), another one at 07:00
// Amsterdam on the 5th (01:00 New York on the 5th, a different day there).
const run = (endIso, startIso, profile) => {
  const ev = [{ title: 'Nachtschicht', start: Date.parse(startIso), end: Date.parse(endIso), allDay: false }];
  return S.html('linie', ctx(hass(profile), { events: ev })).replace(/<[^>]+>/g, '|');
};
assert.match(run('2026-12-05T03:15:00Z', '2026-12-04T23:30:00Z', 'server'), /bis 04:15/);
assert.match(run('2026-12-05T03:15:00Z', '2026-12-04T23:30:00Z', 'local'), /bis 22:15/);
assert.match(run('2026-12-05T06:00:00Z', '2026-12-04T23:30:00Z', 'server'), /bis 07:00/, 'same day in Amsterdam: no weekday');
assert.match(run('2026-12-05T06:00:00Z', '2026-12-04T23:30:00Z', 'local'), /bis \S+ 01:00/, 'next day in New York: with weekday');
// The next event: 11:00 Amsterdam on the 5th is later today there, tomorrow in New York (05:00).
const next = (profile) => S.html('linie', ctx(hass(profile), { events: [{ title: 'Zug', start: Date.parse('2026-12-05T10:00:00Z'), end: Date.parse('2026-12-05T11:00:00Z'), allDay: false }] })).replace(/<[^>]+>/g, '|');
assert.match(next('server'), /um 11:00/);
assert.match(next('local'), /Morgen um 05:00/);

// The tile's "Seit": the same instants, read through _sinceText with the clock standing at NOW.
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const doc2 = { querySelector: () => ({ hass: root.h }) };
const root = { h: null };
const w2 = { casoraLocale: () => 'de-DE' };
const since = loadCoreSince(w2, doc2);
const seit = (profile, iso) => {
  root.h = hass(profile);
  globalThis.Date = FakeDate;
  try { return since({ last_changed: iso }); } finally { globalThis.Date = RealDate; }
};
assert.equal(seit('server', '2026-12-04T23:20:00Z'), 'Seit 00:20', 'server: 00:20 today in Amsterdam');
assert.equal(seit('local', '2026-12-04T23:20:00Z'), 'Seit 18:20', 'local: 18:20 on the same day in New York');
assert.equal(seit('server', '2026-12-04T22:10:00Z'), 'Seit 4. Dez.', 'server: 23:10 yesterday in Amsterdam, so the date');
assert.equal(seit('local', '2026-12-04T22:10:00Z'), 'Seit 17:10', 'local: 17:10 today in New York, so the time');

// A zone the browser does not know falls back to the device zone everywhere (saver and "Seit"), no throw.
const bad = hass('server'); bad.config.time_zone = 'Nowhere/Land';
const badHtml = S.html('himmel', ctx(bad));
assert.equal(pick(badHtml, 'cs-time'), '19:30', 'unknown zone: the device clock');
assert.equal(pick(badHtml, 'cs-date'), 'Freitag, 4. Dezember', 'unknown zone: the device date');
assert.match(S.html('linie', ctx(bad, { events: [{ title: 'Nachtschicht', start: Date.parse('2026-12-04T23:30:00Z'), end: Date.parse('2026-12-05T03:15:00Z'), allDay: false }] })).replace(/<[^>]+>/g, '|'), /bis 22:15/, 'unknown zone: event times in the device zone');
{ const h = hass('server'); h.config.time_zone = 'Nowhere/Land'; root.h = h; globalThis.Date = FakeDate;
  try { assert.equal(since({ last_changed: '2026-12-04T23:20:00Z' }), 'Seit 18:20', 'unknown zone: "Seit" in the device zone'); } finally { globalThis.Date = RealDate; } }
// casoraUse12: the profile's 12 or 24 wins, with none the language's own choice.
{ let lang = 'en-US'; const w = loadSaverClock({ casoraLocale: () => lang });
  assert.equal(w.casoraUse12({ locale: { time_format: '12' } }), true, 'profile 12');
  assert.equal(w.casoraUse12({ locale: { time_format: '24' } }), false, 'profile 24');
  assert.equal(w.casoraUse12({ locale: { time_format: 'language' } }), true, 'en-US by language');
  lang = 'de-DE'; assert.equal(w.casoraUse12(), false, 'de-DE by language, no hass'); }
// Without casora-i18n.js (no casoraLocale) the HA user's language decides, not the device's: both ways, so one is red on any machine.
{ const w = loadSaverClock({});
  assert.equal(w.casoraUse12({ locale: { time_format: 'language', language: 'en' } }), true, 'no casoraLocale: English HA user');
  assert.equal(w.casoraUse12({ locale: { time_format: 'language', language: 'de' } }), false, 'no casoraLocale: German HA user');
  assert.equal(w.casoraUse12({ language: 'en' }), true, 'no casoraLocale: hass.language'); }
console.log('saver_display_zone: ok');
