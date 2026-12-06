// Studio screensaver preview (and the Screensaver filter, which hides titles on the screensavers only): the calendar filter from the settings draft hides matching titles.
// The Studio loads only scripts/local/06a-kalender-filter.js (no calendar module), so the screensaver
// reads the title rule from there, with the draft passed in as the settings.
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.context,S.sample,custom_components/casora/scripts/local/06a-kalender-filter.js#casoraCalendarAllows,casoraCalendarFilterEntries
//   node dev/unit/calendar_studio_saver.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/casora-time.js'), box);   // the Studio loads it before the screensaver
vm.runInContext(read('custom_components/casora/scripts/local/06a-kalender-filter.js'), box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = win._casoraSaver;
assert.ok(S && win.casoraCalendarAllows, 'the screensaver and the title rule load without the calendar module');
assert.equal(win._casoraCalendar, undefined, 'the Studio has no calendar module');

const now = new Date(2026, 10, 15, 10, 0);
const events = [{ title: 'Termin-aaaaaa (a)' }, { title: 'Visible' }];
const titles = (settings) => S.context({ hass: { states: {} }, now, vars: {}, kind: 'woche', events, settings,
  rooms: [], sun: null, wx: null, daily: [], hourly: [], cams: [], media: null, cals: [] }).events.map((e) => e.title);

assert.deepEqual(titles({ calendar_filter: 'Termin-aaaaaa' }), ['Visible'],
  'the filter in the settings draft hides the matching title in the Studio preview');
assert.deepEqual(titles({ calendar_filter: 'visible' }), ['Termin-aaaaaa (a)'],
  'plain title matching ignores case');
assert.deepEqual(titles({ calendar_filter: '' }), ['Termin-aaaaaa (a)', 'Visible'],
  'an empty draft filter hides nothing');
assert.deepEqual(titles({}), ['Termin-aaaaaa (a)', 'Visible'],
  'a draft without a filter hides nothing');
// With no calendar events, the Studio preview draws sample events; the filter hides them too.
const sampled = (settings) => S.sample(S.context({ hass: { states: {} }, now, vars: {}, kind: 'woche', events: [], settings,
  rooms: [], sun: null, wx: null, daily: [], hourly: [], cams: [], media: null, cals: [] })).events.map((e) => e.title);
assert.ok(sampled({}).includes('Mittagessen'), 'the preview draws sample events when no event is left');
assert.ok(!sampled({ calendar_filter: 'Mittagessen' }).includes('Mittagessen'), 'the filter hides a matching sample event');
assert.equal(sampled({ calendar_filter: 'Arzttermin, Mittagessen, Einkaufen, Kino' }).length, 0, 'all samples hidden: the preview shows no events');

// The one rule: either field hides "Naam-vrij (ochtend)", neither hides "Vrij Naam".
const field = { calendar_filter_screensaver: 'naam vrij' }, both = { calendar_filter: 'naam vrij' };
for (const s of [field, both]) {
  assert.equal(win.casoraCalendarAllows('Naam-vrij (ochtend)', s, true), false, 'a screensaver check hides the match');
  assert.equal(win.casoraCalendarAllows('Vrij Naam', s, true), true, 'phrase order counts');
}
// The tile's check ignores the screensaver words.
assert.equal(win.casoraCalendarAllows('Naam-vrij (ochtend)', field), true, 'the tile still shows it');
assert.equal(win.casoraCalendarFilterEntries(field).length, 0, 'the tile has no entry from the screensaver field');

// The screensaver path drops an event that only the screensaver words match; the tile check keeps it.
const saverEvents = [{ title: 'Naam vrij' }, { title: 'Visible' }];
const ctx = (settings, extra) => S.context({ hass: { states: {} }, now, vars: {}, kind: 'woche', events: saverEvents, settings,
  rooms: [], sun: null, wx: null, daily: [], hourly: [], cams: [], media: null, cals: [], ...extra });
assert.deepEqual(ctx(field).events.map((e) => e.title), ['Visible'], 'the screensaver hides it');
assert.deepEqual(ctx({}).events.map((e) => e.title), ['Naam vrij', 'Visible'], 'no words, nothing hidden');
assert.equal(saverEvents.filter((e) => win.casoraCalendarAllows(e.title, field)).length, 2, 'the tile path keeps both');
// Sample events of the Studio preview follow the same words.
const sampledSaver = (settings) => S.sample(ctx(settings, { events: [] })).events.map((e) => e.title);
assert.ok(sampledSaver({}).includes('Mittagessen') && !sampledSaver({ calendar_filter_screensaver: 'Mittagessen' }).includes('Mittagessen'));

// Rollback guard (old code, new data; exempt from red-first: the frozen 26.11.37 rule already passes). A Casora
// without the new section reads the same settings and shows what only the screensaver field hides.
const old = { casoraSettings: () => field, addEventListener() {} };
vm.runInContext(read('dev/unit/fixtures/calendar_filter_rule_26_11_37.js'), vm.createContext({ window: old, console }));
assert.equal(old.casoraCalendarAllows('Naam vrij', field), true, 'old code ignores the unknown section');
console.log('ok Studio screensaver preview applies the calendar filter from the draft, samples too');
console.log('ok Screensaver filter: one rule, screensavers only, old code ignores the section');
