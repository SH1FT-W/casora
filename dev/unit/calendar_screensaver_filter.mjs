// Screensaver filter: its words hide titles on the screensavers only, by the Calendar filter's one rule.
// @deckt: custom_components/casora/scripts/local/06a-kalender-filter.js#casoraCalendarAllows,casoraCalendarFilterEntries,custom_components/casora/scripts/local/46-screensaver.js#S.context,S.sample
//   node dev/unit/calendar_screensaver_filter.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/local/06a-kalender-filter.js'), box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = win._casoraSaver;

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
const now = new Date(2026, 10, 15, 10, 0);
const events = [{ title: 'Naam vrij' }, { title: 'Visible' }];
const ctx = (settings, extra) => S.context({ hass: { states: {} }, now, vars: {}, kind: 'woche', events, settings,
  rooms: [], sun: null, wx: null, daily: [], hourly: [], cams: [], media: null, cals: [], ...extra });
assert.deepEqual(ctx(field).events.map((e) => e.title), ['Visible'], 'the screensaver hides it');
assert.deepEqual(ctx({}).events.map((e) => e.title), ['Naam vrij', 'Visible'], 'no words, nothing hidden');
assert.equal(events.filter((e) => win.casoraCalendarAllows(e.title, field)).length, 2, 'the tile path keeps both');
// Sample events of the Studio preview follow the same words.
const sampled = (settings) => S.sample(ctx(settings, { events: [] })).events.map((e) => e.title);
assert.ok(sampled({}).includes('Mittagessen') && !sampled({ calendar_filter_screensaver: 'Mittagessen' }).includes('Mittagessen'));

// Rollback guard (old code, new data; exempt from red-first: the frozen 26.11.37 rule already passes). A Casora
// without the new section reads the same settings and shows what only the screensaver field hides.
const old = { casoraSettings: () => field, addEventListener() {} };
vm.runInContext(read('dev/unit/fixtures/calendar_filter_rule_26_11_37.js'), vm.createContext({ window: old, console }));
assert.equal(old.casoraCalendarAllows('Naam vrij', field), true, 'old code ignores the unknown section');
console.log('ok Screensaver filter: one rule, screensavers only, old code ignores the section');
