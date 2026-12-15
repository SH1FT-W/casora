// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.dayLine,DRAW.linie
// Day line headline with the calendar pick loaded. Before: when the pick named an appointment that was also in the
// Day line's own list, the list copy (no `on` field) replaced it, so a running appointment counted as the next one:
// "in -12 Min." at 14:12 for 14:00–15:00, and in other languages the German text, as no pattern matches a minus.
//   node dev/unit/screensaver_dayline_running_pick.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars, finderSrc } from './lib/calendars_block.mjs';
import { phraseTable } from './lib/i18n_phrases.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn } from './lib/calendar_window.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');
const pad = (n) => String(n).padStart(2, '0');
const stamp = (t) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':00'; };

// One page with the calendar module, its rule file and the screensaver; the clock is set per draw.
let clock = 0;
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [clock])); }
  static now() { return clock; }
}
const states = {};
const hass = { states, locale: { language: 'de', time_format: '24' }, themes: { darkMode: false }, callApi: () => new Promise(() => {}) };
const ha = { hass, shadowRoot: { querySelectorAll: () => [] } };
const win = { casoraSettings: () => ({}), addEventListener() {}, casoraKickAll() {}, matchMedia: () => ({ matches: false }) };
loadSaverClock(win);
loadCalendars(win);
const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: ClockDate, Intl, setTimeout: () => 0,
  setInterval: () => 0, clearInterval() {}, console, location: { search: '', pathname: '/' } });
loadDayWordIn(ctx);   // casoraDayWord (#301), used by 06-kalender.js and the screensaver
loadCalendarWindowIn(ctx);
vm.runInContext(read('06a-kalender-filter.js'), ctx);
vm.runInContext(read('06-kalender.js'), ctx);
vm.runInContext(finderSrc.slice(finderSrc.indexOf('// casora-home-next:start'), finderSrc.indexOf('// casora-home-next:end')), ctx);
vm.runInContext(read('46-screensaver.js'), ctx);
const S = win._casoraSaver;
assert.ok(win._casoraCalendar && win._casoraCalendar.next, 'the calendar pick is loaded: the Day line asks it');

// The calendar's state names the appointment (as HA does), and the Day line's list holds the same one.
const headline = (title, start, mins, now) => {
  const end = start + mins * 60000;
  states['calendar.mock_a'] = { state: start <= now && end > now ? 'on' : 'off',
    attributes: { message: title, start_time: stamp(start), end_time: stamp(end), all_day: false } };
  clock = now;
  const events = [{ title, start, end, allDay: false, cal: 'calendar.mock_a' }];
  const html = S.html('linie', S.context({ hass, now: new Date(now), vars: {}, sun: null, wx: null, rooms: [], cals: ['calendar.mock_a'], events }));
  const m = html.match(/class="cs-sum cs-accent"><b>(.*?)<\/b>(.*?)<\/div>/);
  return [m[1], m[2]];
};
const at = (h, m) => +new Date(2054, 10, 13, h, m || 0);

// 1. The reported case: 14:12, appointment 14:00–15:00. It is running, so it leads with its end.
assert.deepEqual(headline('Tandarts', at(14), 60, at(14, 12)), ['Tandarts', 'noch 48 Min.'], 'a running appointment leads as running, not "in -12 Min."');

// 2. The sweep: every minute from 24 h before the start to 7 days after it, for a short, an hour-long and an
//    overnight appointment. Never a minus; while it runs it leads as running; before it, it counts down; and every
//    headline text has a translation in each language (a text no pattern matches shows in German).
const langs = fs.readdirSync(new URL('../../custom_components/casora/scripts/i18n/', import.meta.url))
  .filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const tables = Object.fromEntries(langs.map((l) => [l, phraseTable(l)]));
const translates = (lang, s) => {
  const t = tables[lang];
  return Object.prototype.hasOwnProperty.call(t.exact || {}, s) || (t.patterns || []).some((p) => new RegExp(p[0]).test(s));
};
const seen = new Set();
let draws = 0;
for (const mins of [15, 60, 600]) {
  const start = at(14);
  for (let now = start - 24 * 60 * 60000; now <= start + 7 * 24 * 60 * 60000; now += 60000) {
    const [, sub] = headline('Termin', start, mins, now);
    draws++;
    const when = (now - start) / 60000, running = now >= start && now < start + mins * 60000;
    assert.ok(!/-\d/.test(sub), `no minus: ${mins} min appointment, ${when} min from its start: "${sub}"`);
    if (running) assert.ok(!/^in /.test(sub) && !/^um /.test(sub), `running leads as running, no countdown: ${mins} min appointment, ${when} min from its start: "${sub}"`);
    if (sub && !seen.has(sub)) {
      seen.add(sub);
      // "Morgen um 09:00" and "<weekday> um 09:00" are put together from separately translated pieces.
      const joined = sub.match(/^(\S+) (um \d{1,2}:\d{2})$/);
      const pieces = joined ? [joined[2], ...(joined[1] === 'Morgen' ? ['Morgen'] : [])] : [sub];
      for (const lang of langs) for (const piece of pieces) assert.ok(translates(lang, piece), `${lang} translates "${piece}" (headline "${sub}")`);
    }
  }
}
// 3. A Band never leads, also when the calendar's pick is asked: a 52 h appointment that is running is left out, the next
//    short one leads. (The list's Bands are no Bars: S.dayLine filters them before the pick.)
{
  const now = at(15, 0), hour = 3600000;
  states['calendar.mock_a'] = { state: 'on', attributes: { message: 'Hotel', start_time: stamp(at(14)), end_time: stamp(at(14) + 52 * hour), all_day: false } };
  states['calendar.mock_b'] = { state: 'off', attributes: { message: 'Dinner', start_time: stamp(at(18)), end_time: stamp(at(18) + hour), all_day: false } };
  clock = now;
  const events = [{ title: 'Hotel', start: at(14), end: at(14) + 52 * hour, allDay: false, cal: 'calendar.mock_a' }, { title: 'Dinner', start: at(18), end: at(18) + hour, allDay: false, cal: 'calendar.mock_b' }];
  const m = S.dayLine(events, now, { hass, cals: ['calendar.mock_a', 'calendar.mock_b'] });
  assert.equal(m.lead && m.lead.title, 'Dinner', 'the running 52 h appointment does not lead');
  assert.equal(m.running, null);
}
assert.ok(seen.size > 60, 'the sweep met the headline texts (' + seen.size + ')');
console.log('screensaver_dayline_running_pick: ok (' + draws + ' headlines, ' + seen.size + ' headline texts in ' + langs.length + ' languages)');
