// Clocks and day words of the tiles and popups follow the Display zone: profile "server" shows the house's clock and
// "gestern" in every browser (New York, Tokyo, Amsterdam; Home zone Amsterdam), profile "local" the browser's own.
// Frigate's recordings keep the browser's zone (its summary is asked for in it), detections do not.
//   node dev/unit/display_zone_clocks.mjs
// @deckt: custom_components/casora/scripts/casora-time.js#casoraDayTime custom_components/casora/scripts/casora-core.js#casoraGreeting,casoraAgo,casoraDaysAgo custom_components/casora/scripts/local/00-finder.js#casoraDayWord,casoraCalendarStateTime,casoraHomeNext custom_components/casora/scripts/local/02-devices.js#clock,day,ago custom_components/casora/scripts/local/03-popups.js#fmtNext,C.toDate custom_components/casora/scripts/local/11-fussball.js#K.when,K.day custom_components/casora/scripts/local/12-tanken.js#stamp custom_components/casora/scripts/local/16-maeher.js#M.whenText custom_components/casora/scripts/local/23-frigate.js#F.clock,F.pick,F.fileName,F.dayName,F.hourRange custom_components/casora/scripts/local/31-velair.js#hhmmOf custom_components/casora/scripts/local/43-aufgaben.js#T.dueWord custom_components/casora/scripts/local/47-media-extra.js#C.dayStart
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { runPerZone } from './lib/zone_runner.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';
import { bareWindow } from './lib/local_env.mjs';

if (await runPerZone(import.meta.url, ['America/New_York', 'Asia/Tokyo', 'Europe/Amsterdam'], 'display_zone_clocks', { parallel: true })) process.exit(0);

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/' + p, import.meta.url), 'utf8');
const RealDate = Date, ms = (iso) => RealDate.parse(iso);
let NOW = 0;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
const HASS = { locale: { time_zone: 'server', language: 'de' }, language: 'de', config: { time_zone: 'Europe/Amsterdam' }, states: {}, entities: {}, devices: {}, areas: {} };
bareWindow();
globalThis.document.querySelector = (s) => (s === 'home-assistant' ? { hass: HASS } : null);
window.casoraLocale = () => 'de-DE';
loadSaverClock(window, { document: globalThis.document });
const cut = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + 1); assert.ok(a > 0 && b > a, 'found: ' + from); return src.slice(a, b); };
const core = read('casora-core.js'), popups = read('local/03-popups.js');
for (const f of ['00-finder.js', '06a-kalender-filter.js', '11-fussball.js', '16-maeher.js', '23-frigate.js', '31-velair.js', '43-aufgaben.js', '47-media-extra.js']) new Function(read('local/' + f))();
new Function(cut(read('local/02-devices.js'), '(function () {\n  if (window._casoraLaundry) return;', '\n})();') + '\n})();')();
new Function('window', 'tr', 'first', cut(core, '  window.casoraGreeting = function', '\n  };\n') + '\n  };')(window, (x) => x, (x) => x);
new Function(cut(core, '  window.casoraDaysAgo = function', '\n  };\n') + '\n  };')();
const ago = new Function(cut(core, '  function ago(ms) {', '\n  }\n') + '\n  }\nreturn ago;')();
const fmtNext = new Function(cut(popups, '  var fmtNext = function', '\n  };\n') + '\n  };\nreturn fmtNext;')();
const stamp = new Function('loc', cut(read('local/12-tanken.js'), '  var stamp = function', '\n  };\n') + '\n  };\nreturn stamp;')(() => 'de-DE');
const toDate = new Function('ok', 'isDist', 'num', cut(popups, '  var toDate = function (x)', '\n  };\n') + '\n  };\nreturn toDate;')(() => true, () => false, Number);

// Tuesday 00:30 at the house: Monday evening in New York, Tuesday morning in Tokyo.
NOW = ms('2026-12-08T00:30:00+01:00');
const late = ms('2026-12-07T23:10:00+01:00'), noon = '2026-12-08T12:30:00+01:00', next = '2026-12-09T00:15:00+01:00';
const F = window._casoraFrigate, K = window._casoraFootball, L = window._casoraLaundry.util, M = window._casoraMower;
const event = (start) => ({ start, sev: 'detection', o: 'person' });
{
  assert.equal(window.casoraGreeting({ ...HASS, user: {} }, { casora_greeting: 'time' }, new Date(NOW)), 'Guten Abend', 'as the header clock: 00:30');
  assert.equal(ago(ms('2026-12-06T23:50:00+01:00')), 'vor 2 Tagen');
  assert.equal(ago(ms('2026-12-07T00:05:00+01:00')), 'gestern');
  assert.equal(window.casoraDaysAgo((NOW - ms('2026-12-06T23:50:00+01:00')) / 60000), 2);
  assert.equal(L.clock(new Date(late)), '23:10');
  assert.equal(L.day(new Date(late)), 'Gestern');
  assert.equal(M.whenText(noon), 'heute 12:30');
  assert.equal(M.whenText(next), 'morgen 00:15');
  assert.equal(fmtNext(next), 'morgen 00:15');
  assert.equal(stamp(new Date(late).toISOString()), '23:10');
  assert.equal(K.when(new Date(noon)), 'Heute');
  assert.equal(K.day(new Date('2026-12-12T00:10:00+01:00')), 'Sa 12.12.');
  assert.equal(window.casoraDayWord(new Date(next)), 'Morgen');
  assert.equal(window.casoraDayWord(new Date('2026-12-24T00:10:00+01:00')), '24.12.');
  assert.equal(window._casoraTasks.dueWord(next).text, 'Morgen 00:15');
  assert.match(window._casoraVelair.status({ enabled: true, zonePaused: true, until: noon }), /12:30$/);
  assert.equal(window._casoraCamTimeline.dayStart(), ms('2026-12-08T00:00:00+01:00'));
  assert.equal(F.clock(late), '23:10');
  assert.equal(F.pick([event(late), event(NOW - 60000)], { range: 'today' }).length, 1, 'today\'s detections');
  assert.match(F.fileName('Cam', late, 'jpg'), /2026-12-07 23-10/);
  assert.equal(toDate({ state: '2026-12-24' }).toLocaleDateString('de-DE', { timeZone: 'Europe/Amsterdam' }), '24.12.2026', 'a plain date stays that day');
}
// A calendar state's start_time is Home Assistant's clock text: shown as it stands, in every zone and across the clock change.
for (const text of ['2026-12-08 14:00:00', '2026-10-25 23:30:00', '2026-03-29 23:30:00']) {
  const w = window.casoraWall(window.casoraCalendarStateTime(text));
  assert.equal([w.year, String(w.month).padStart(2, '0'), String(w.day).padStart(2, '0')].join('-') + ' ' + w.hour + ':' + String(w.minute).padStart(2, '0') + ':00', text);
}
{
  const states = { 'calendar.a': { entity_id: 'calendar.a', state: 'off', attributes: { message: 'Dentist', start_time: '2026-12-08 14:00:00', end_time: '2026-12-08 15:00:00' } } };
  const home = window.casoraHomeNext({ ...HASS, states, entities: { 'calendar.a': { entity_id: 'calendar.a' } } }, { casora_greeting_next: true }, new Date(NOW));
  assert.equal(home, 'Heute 14:00 Dentist', 'the line under the greeting');
}
// The recordings: days, hours, the player's clock and its file name stay the browser's.
{
  const d = new RealDate(late), two = (n) => String(n).padStart(2, '0');
  const key = d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  assert.equal(F.dayStart(key, 0), new RealDate(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
  assert.match(F.fileName('Cam', late, 'mp4', 60, true), new RegExp(key + ' ' + two(d.getHours()) + '-10'));
  assert.equal(F.hourRange(late / 1000, late / 1000 + 3600), d.getHours() + '–' + (d.getHours() + 1) % 24 + '\u00a0Uhr');
}
// Profile "local": the browser's clock, as before.
{
  HASS.locale.time_zone = 'local';
  const d = new RealDate(late), hm = String(d.getHours()).padStart(2, '0') + ':10';
  assert.equal(F.clock(late), hm);
  assert.equal(L.clock(new Date(late)), hm);
}
console.log('ok display_zone_clocks ' + process.env.TZ);
