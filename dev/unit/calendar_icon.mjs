// @deckt: custom_components/casora/scripts/local/00-finder.js#casoraCalendarIcon,custom_components/casora/scripts/local/06-kalender.js#row,K.html,monthHtml,custom_components/casora/scripts/local/46-screensaver.js#DRAW.linie,CSS
// A calendar's own symbol from HA (entity registry, then the icon attribute) takes its dot's place on the Day line and in
// the calendar popup (legend and rows). No symbol, or only HA's default one, keeps the dot exactly as before.
//   node dev/unit/calendar_icon.mjs
process.env.TZ = 'Europe/Berlin';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadDayWordIn } from './lib/day_word.mjs';
import { loadCalendarWindowIn } from './lib/calendar_window.mjs';
import { loadCalendars } from './lib/calendars_block.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const state = (icon) => ({ state: 'off', attributes: { friendly_name: 'Cal', ...(icon === undefined ? {} : { icon }) } });
const hassOf = (states, entities = {}) => ({ states, entities, locale: { time_format: '24' }, themes: { darkMode: false } });

// 1. The lookup: registry first, then the attribute; the default symbol, empty, garbage and a missing set count as none.
const win = {};
loadCalendars(win);
const look = (hass, id = 'calendar.a') => win.casoraCalendarIcon(hass, id);
assert.equal(look(hassOf({ 'calendar.a': state('mdi:home') })), 'mdi:home', 'the icon attribute');
assert.equal(look(hassOf({ 'calendar.a': state('mdi:home') }, { 'calendar.a': { icon: 'mdi:school' } })), 'mdi:school', 'the registry wins');
assert.equal(look(hassOf({ 'calendar.a': state() }, { 'calendar.a': { icon: 'mdi:school' } })), 'mdi:school', 'the registry alone');
assert.equal(look(hassOf({ 'calendar.a': state('mdi:home') }, { 'calendar.a': { icon: 'mdi:calendar' } })), 'mdi:home', 'the default symbol in the registry does not hide the attribute');
for (const bad of [undefined, '', '  ', 'mdi:calendar', 'home', 'mdi:', 5, 'ios:house']) assert.equal(look(hassOf({ 'calendar.a': state(bad) })), '', 'none: ' + String(bad));
assert.equal(look(hassOf({})), '', 'no state, no registry');
assert.equal(look(null), '', 'no hass');
win.customIcons = { phu: {} };
assert.equal(look(hassOf({ 'calendar.a': state('phu:house') })), 'phu:house', 'a symbol from an installed set');

// 2. The Day line: the plate shows the symbol in the dot's place, the same color; none keeps today's dot.
const sw = { matchMedia: () => ({ matches: false }) };
loadSaverClock(sw);
const box = { window: sw, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
loadDayWordIn(box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = sw._casoraSaver;
const at = (h) => +new Date(2026, 10, 10, h);
const ev = (title, cal, h) => ({ title, cal, start: at(h), end: at(h) + 3600000, allDay: false });
const CALS = ['calendar.a', 'calendar.b'];
const events = [ev('Aaa', 'calendar.a', 14), ev('Bbb', 'calendar.b', 17)];
const line = (hass) => S.html('linie', S.context({ hass, now: new Date(at(12)), vars: {}, sun: null, wx: null, rooms: [], cals: CALS, events }));
// Each plate is drawn twice (the wide and the tall layout): the first of each.
const plates = (html) => [...new Map([...html.matchAll(/<b data-no-i18n>(\w+)<\/b><span>(.*?)\d\d:\d\d/g)].map((m) => [m[1], m[2]]))];
sw.casoraCalendarIcon = win.casoraCalendarIcon;
const both = line(hassOf({ 'calendar.a': state('mdi:home'), 'calendar.b': state('mdi:calendar') }));
const none = line(hassOf({ 'calendar.a': state(), 'calendar.b': state() }));
assert.deepEqual(plates(none), [['Aaa', '<i style="--cs-c:#4E9E95"></i>'], ['Bbb', '<i style="--cs-c:#5B8FC9"></i>']], 'no icon: today\'s dots');
assert.deepEqual(plates(both), [['Aaa', '<ha-icon icon="mdi:home" style="--cs-c:#4E9E95"></ha-icon>'], ['Bbb', '<i style="--cs-c:#5B8FC9"></i>']], 'icon on one calendar, the default symbol on the other = a dot; the same color');
assert.equal(line(hassOf({ 'calendar.a': state(), 'calendar.b': state('mdi:calendar') })), none, 'only the default symbol: byte for byte as without');
assert.match(S.CSS, /\.cs-r span ha-icon\{[^}]*margin-left:calc/, 'the symbol is centered on the dot\'s place');

// 3. The popup: legend and rows.
const popHass = hassOf({ 'calendar.a': state('mdi:home'), 'calendar.b': state() });
const pw = { addEventListener() {}, matchMedia: () => ({ matches: false }) };
loadCalendars(pw);
const pctx = vm.createContext({ window: pw, document: { querySelector: (q) => (q === 'home-assistant' ? { hass: popHass } : null) }, Date, setTimeout: () => 0, setInterval: () => 0, clearInterval() {}, console, Intl, location: { search: '', pathname: '/' } });
loadDayWordIn(pctx);
loadCalendarWindowIn(pctx);
vm.runInContext(read('custom_components/casora/scripts/local/06-kalender.js'), pctx);
const K = pw._casoraCalendar;
const vars = { calendars: [{ entity: 'calendar.a', name: 'Alpha', color: '#112233' }, { entity: 'calendar.b', name: 'Beta', color: '#445566' }] };
const d = new Date();
const day = (h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);
const evs = [{ name: 'One', loc: '', start: day(9), end: day(10), allDay: false, cal: 'calendar.a' }, { name: 'Two', loc: '', start: day(11), end: day(12), allDay: false, cal: 'calendar.b' }];
K.ev = evs;
K.hide = { 'calendar.a': false };
const ymd = (x) => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
K.sel = ymd(d);
const month = K.html('month', vars), dayHtml = K.html('day', vars);
assert.ok(month.includes('<ha-icon icon="mdi:home" style="color:#112233;"></ha-icon>Alpha'), 'legend: the symbol in the calendar color, before the name');
assert.ok(month.includes('<i style="background:#445566;"></i>Beta'), 'legend: no icon keeps its dot');
assert.ok(!month.includes('<i style="background:#112233;"></i>Alpha'), 'legend: the dot is gone when there is a symbol');
assert.ok(dayHtml.includes('<ha-icon class="hcal-ri" icon="mdi:home" style="color:#112233;"></ha-icon></div>'), 'row: the symbol at the end of the row');
assert.equal((dayHtml.match(/class="hcal-ri"/g) || []).length, 1, 'row: none for the calendar without a symbol');
assert.ok(dayHtml.includes('<div class="hcal-bar" style="background:#112233;"></div>'), 'row: the colored bar stays');
K.hide = { 'calendar.a': true };
assert.match(K.html('month', vars), /hcal-c off"[^>]*><ha-icon/, 'a hidden calendar keeps its symbol (dimmed by CSS)');
assert.match(K.html('month', vars), /class="hcal-c off" data-casora-open="" data-hcal="cal:calendar\.a"/, 'a legend chip is an opening row: it hides the calendar');
popHass.states['calendar.a'] = state();
assert.ok(!K.html('day', vars).includes('class="hcal-ri"'), 'row: no symbol, no change');
assert.ok(K.html('month', vars).includes('<i style="background:#112233;"></i>Alpha'), 'legend: back to the dot');
console.log('ok calendar_icon');
