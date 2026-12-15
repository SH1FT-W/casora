// Calendar filter: one title rule for the Agenda tile, the greeting, the screensavers and the Studio preview.
// The tile's pick is Upstream's rule (one event per calendar from the calendar states, a running event wins,
// then the earliest start); the filter only skips titles.
// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraHomeNext,custom_components/casora/scripts/local/46-screensaver.js#S.context,custom_components/casora/scripts/local/06-kalender.js#K.next,custom_components/casora/scripts/local/06a-kalender-filter.js#casoraCalendarNext
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadCalendars } from './lib/calendars_block.mjs';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL(`../../custom_components/casora/scripts/local/${p}`, import.meta.url), 'utf8');

let settings = {};
const now = new Date(2054, 10, 13, 10).getTime();
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
const window = { casoraSettings: () => settings, addEventListener() {} };
loadSaverClock(window);
loadCalendars(window);
const context = vm.createContext({ window, document: { querySelector: () => null }, setTimeout: () => 0, console, Date: ClockDate });
vm.runInContext(read('06a-kalender-filter.js'), context);
vm.runInContext(read('06-kalender.js'), context);
loadDayWordIn(context);
const calendar = window._casoraCalendar;

// ── Title rule ────────────────────────────────────────────────────────────────
// The entries that hold a word, by the same rule as the title match (the Studio's "filter on" summary uses it).
assert.deepEqual(window.casoraCalendarFilterEntries({ calendar_filter: ' , alpha beta,, ,gamma ' }).length, 2);
assert.equal(window.casoraCalendarFilterEntries({ calendar_filter: ' , ,- ' }).length, 0, 'separators and punctuation hold no word');
assert.equal(window.casoraCalendarFilterEntries({}).length, 0, 'no filter, no entries');
const allows = (title, entry) => window.casoraCalendarAllows(title, { calendar_filter: entry });
assert.equal(window.casoraCalendarAllows('Termin-bbbbbb ffffff'), true, 'empty settings hide nothing');
assert.equal(allows('Termin-bbbbbb ffffff', 'Termin-bbbbbb ffffff'), false, 'the entry hides an identical title');
assert.equal(allows('termin-bbbbbb ffffff (a)', 'Termin-bbbbbb ffffff'), false, 'matching ignores case and extra words around the phrase');
assert.equal(allows('Vrijdagmarkt', 'Termin-bbbbbb ffffff'), true, 'a word inside an entry is no separate filter');
assert.equal(allows('Concert', 'a, , b'), true, 'empty comma entries hide nothing');
assert.equal(allows('Plan b', 'a, , b'), false, 'each comma entry matches on its own');
assert.equal(allows('Take a break', 'a, , b'), false, 'two entries after an empty one: the first still hides');
assert.equal(allows('Concert', ''), true, 'an empty field hides nothing');
assert.equal(allows('Concert', ' , ,'), true, 'a field of only separators hides nothing');
assert.equal(allows('HOMEOFFICE', 'homeoffice'), false, 'case is ignored');
console.log('ok calendar filter title rule');

// Phrase rule: the entry's words appear as whole words, together and in order.
for (const t of ['Naam vrij', 'naam vrij (ochtend)', 'Naam-vrij', 'Naam, vrij', 'NAAM VRIJ'])
  assert.equal(allows(t, 'naam vrij'), false, `naam vrij hides "${t}"`);
for (const t of ['Vrij Naam', 'Naam is vrij', 'Naam tandarts', 'Koningsdag vrij', 'Naamsdag vrij'])
  assert.equal(allows(t, 'naam vrij'), true, `naam vrij shows "${t}"`);
assert.equal(allows('Naam vrij', 'naam-vrij'), false, 'a hyphen in the entry is a word break like a space');
console.log('ok calendar filter phrase rule');

// Single words: whole words only, no plurals or possessives.
for (const [t, e] of [['Naam tandarts', 'naam'], ['Vrij Naam', 'naam'], ['Koningsdag vrij', 'vrij'], ['Homeoffice Friday', 'homeoffice'], ['Take a break', 'a']])
  assert.equal(allows(t, e), false, `${e} hides "${t}"`);
for (const [t, e] of [['Naams verjaardag', 'naam'], ['Mnaam', 'naam'], ['Vrijdagmarkt', 'vrij'], ['Dentist', 'a']])
  assert.equal(allows(t, e), true, `${e} shows "${t}"`);
console.log('ok calendar filter single words');

// Unicode letters and digits are word characters (JavaScript's \b is ASCII-only).
assert.equal(allows('Zürichsee', 'zürich'), true, 'zürich does not hide Zürichsee');
assert.equal(allows('Zürich', 'rich'), true, 'rich does not hide Zürich');
assert.equal(allows('Tur til Ålesund', 'ålesund'), false, 'ålesund hides "Tur til Ålesund"');
assert.equal(allows('Wyjazd Łódź', 'łódź'), false, 'łódź hides "Wyjazd Łódź"');
assert.equal(allows('Kamer 12b', '12b'), false, 'digits are word characters');
assert.equal(allows('Kamer 123', '12'), true, 'a digit run is one word');
// Combining marks stay inside a word; precomposed and decomposed spellings are the same word.
const decomposed = 'Zu\u0308rich';
assert.equal(allows(decomposed, 'zürich'), false, 'a decomposed title is hidden by a precomposed entry');
assert.equal(allows(decomposed, 'rich'), true, 'rich does not hide a decomposed Zürich');
assert.equal(allows(decomposed, 'zu'), true, 'zu does not hide a decomposed Zürich');
assert.equal(allows('Zürich', 'zu\u0308rich'), false, 'a precomposed title is hidden by a decomposed entry');
console.log('ok calendar filter unicode words');

// ── Agenda tile: Upstream's pick, the filter skips titles ─────────────────────
const states = {
  'calendar.mock_day': { state: 'on', attributes: { message: 'Termin-bbbbbb ffffff', start_time: '2054-11-13 00:00:00', end_time: '2054-11-14 00:00:00', all_day: true } },
  'calendar.mock_meeting': { state: 'off', attributes: { message: 'Termin-gggggg', start_time: '2054-11-13 14:00:00', end_time: '2054-11-13 15:00:00', all_day: false } },
};
const variables = { calendars: Object.keys(states).map(entity => ({ entity })) };

settings = {};
assert.equal(calendar.tile(states, variables), 'Heute · Termin-bbbbbb ffffff', 'empty filter: the running all-day event wins, as on Upstream main');
settings = { calendar_filter: 'Termin-bbbbbb ffffff' };
assert.equal(calendar.tile(states, variables), 'Heute 14:00 · Termin-gggggg', 'a filtered running event leaves its calendar out of the pick');
settings = { calendar_filter: 'Termin-gggggg' };
assert.equal(calendar.tile(states, variables), 'Heute · Termin-bbbbbb ffffff', 'a filtered timed event never shows');
settings = { calendar_filter: 'Termin-gggggg, Termin-bbbbbb ffffff' };
assert.equal(calendar.tile(states, variables), 'Keine Termine', 'every title filtered: no event left');
console.log('ok Agenda tile pick with the filter');

// The maintainer's example through the tile path: a state's mock attribute never overrides the user's filter.
{
  const mockState = { 'calendar.mock_home': { state: 'on', attributes: { message: 'Homeoffice', start_time: '2054-11-13 08:00:00', end_time: '2054-11-13 17:00:00', all_day: false,
    casora_filter_match: { message: { matches: [] } } } } };
  settings = { calendar_filter: 'Homeoffice' };
  assert.equal(calendar.tile(mockState, { calendars: [{ entity: 'calendar.mock_home' }] }), 'Keine Termine', 'the tile hides Homeoffice although the state says no matches');
  assert.equal(window.casoraCalendarAllows('Homeoffice', { calendar_filter: 'Homeoffice' }), false, 'the rule alone hides Homeoffice');
}
console.log('ok mock attribute does not override the filter on the tile');

// Product code never reads the mock-only attribute.
{
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`]);
  const hits = walk(new URL('../../custom_components', import.meta.url).pathname).filter((f) => !/\.(png|jpe?g|webp|gif|ico|woff2?|mp3|wav|zip)$/i.test(f))
    .filter((f) => fs.readFileSync(f, 'utf8').includes('casora_filter_match'));
  assert.deepEqual(hits, [], 'no file under custom_components/ mentions casora_filter_match');
}
console.log('ok product code has no mock-only attribute');

// A calendar that casoraCalendars leaves out reaches no tile pick.
settings = {};
assert.equal(calendar.tile(states, { calendars: [{ entity: 'calendar.mock_meeting' }] }), 'Heute 14:00 · Termin-gggggg', 'only the calendars casoraCalendars gives count');
assert.equal(calendar.tile(states, { calendars: [{ entity: 'calendar.mock_day' }] }), 'Heute · Termin-bbbbbb ffffff', 'a calendar left out by casoraCalendars is not picked');
console.log('ok Agenda tile uses casoraCalendars');

// ── Greeting line ─────────────────────────────────────────────────────────────
settings = { calendar_filter: 'Termin-bbbbbb ffffff' };
const finder = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/00-finder.js', import.meta.url), 'utf8');
vm.runInContext(finder.slice(finder.indexOf('// casora-home-next:start'), finder.indexOf('// casora-home-next:end')), context);
assert.equal(window.casoraHomeNext({ states }, { casora_greeting_next: true }, new ClockDate()), 'Heute 14:00 Termin-gggggg', 'the greeting excludes the filtered title');
console.log('ok greeting line uses the filter');

// ── Screensavers ──────────────────────────────────────────────────────────────
vm.runInContext(read('46-screensaver.js'), context);
const saver = window._casoraSaver;
const events = [
  { title: 'Termin-bbbbbb ffffff', start: now - 10 * 3600000, end: now + 14 * 3600000, allDay: true },
  { title: 'Termin-gggggg', start: now + 4 * 3600000, end: now + 5 * 3600000, allDay: false },
];
for (const kind of ['linie', 'woche', 'kalender']) {
  const view = saver.context({ kind, now: new ClockDate(), hass: { states: {} }, events, settings, rooms: [], sun: null, wx: null, daily: [], hourly: [], bins: [] });
  const html = saver.html(kind, view);
  assert.ok(!html.includes('Termin-bbbbbb ffffff') && html.includes('Termin-gggggg'), `${kind} applies the shared Calendar filter`);
}

// The screensaver decides on the title and the entries only; a state's mock attribute is never read.
{
  const start = now - 3600000, end = now + 3600000;
  const stateTime = (n) => {
    const d = new Date(n);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
      + ' ' + [d.getHours(), d.getMinutes(), d.getSeconds()].map((v) => String(v).padStart(2, '0')).join(':');
  };
  const mockStates = {
    'calendar.mock': { state: 'on', attributes: {
      message: 'Homeoffice', start_time: stateTime(start), end_time: stateTime(end), all_day: false,
      casora_filter_match: { message: { matches: [] } },
    } },
  };
  const mockEvents = [
    { title: 'Homeoffice', start, end, allDay: false, cal: 'calendar.mock' },
    { title: 'Dentist', start: end + 3600000, end: end + 7200000, allDay: false, cal: 'calendar.mock' },
  ];
  const view = saver.context({ kind: 'woche', now: new ClockDate(), hass: { states: mockStates }, events: mockEvents,
    settings: { calendar_filter: 'Homeoffice' }, rooms: [], sun: null, wx: null, daily: [], hourly: [], bins: [] });
  assert.deepEqual(view.events.map((e) => e.title), ['Dentist'], 'a mock decision with no matches does not override the filter');
  const phrase = saver.context({ kind: 'woche', now: new ClockDate(), hass: { states: {} }, events: [{ title: 'Naam-vrij (ochtend)', start, end, allDay: false }, { title: 'Naams vrij', start, end, allDay: false }],
    settings: { calendar_filter: 'naam vrij' }, rooms: [], sun: null, wx: null, daily: [], hourly: [], bins: [] });
  assert.deepEqual(phrase.events.map((e) => e.title), ['Naams vrij'], 'the screensaver uses the same whole-word phrase rule');
}
console.log('ok screensavers apply the filter');
console.log('ok screensaver ignores mock decisions');

// The calendar popup is intentionally outside the title filter.
{
  calendar.ev = [
    { name: 'Termin-bbbbbb ffffff', start: new ClockDate(), end: new ClockDate(+new ClockDate() + 3600000), allDay: false, cal: 'calendar.mock_day' },
    { name: 'Termin-gggggg', start: new ClockDate(+new ClockDate() + 7200000), end: new ClockDate(+new ClockDate() + 10800000), allDay: false, cal: 'calendar.mock_meeting' },
  ];
  const popup = calendar.html('day', { calendars: [] });
  assert.ok(popup.includes('Termin-bbbbbb ffffff') && popup.includes('Termin-gggggg'),
    'the popup continues to list a title hidden by the Calendar filter');
}
console.log('ok calendar popup remains unfiltered');

// The tile renders safely during the brief startup gap before its shared rule loads.
{
  const isolatedWindow = { casoraSettings: () => settings, addEventListener() {} };
  loadSaverClock(isolatedWindow);
  const isolatedContext = vm.createContext({ window: isolatedWindow, document: { querySelector: () => null }, setTimeout: () => 0, console, Date: ClockDate });
  vm.runInContext(read('06-kalender.js'), isolatedContext);
  loadDayWordIn(isolatedContext);
  assert.equal(isolatedWindow._casoraCalendar.tile(states, variables), 'Keine Termine',
    'a missing shared rule does not throw during startup');
}
console.log('ok calendar tile tolerates a missing startup rule');
