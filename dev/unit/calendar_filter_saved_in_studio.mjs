// The Studio saves the calendar filter; the dashboard's Agenda tile and greeting line then skip the filtered
// event and show the next one. The tile and the greeting read the shared event cache, not only the calendar state.
// @deckt: custom_components/casora/panel/casora-panel-settings.js#_csSave,custom_components/casora/scripts/local/06-kalender.js#K.next,K.tile,custom_components/casora/scripts/local/00-finder.js#casoraHomeNext,custom_components/casora/scripts/local/06a-kalender-filter.js#casoraCalendarAllows
//   node dev/unit/calendar_filter_saved_in_studio.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadPanel } from './lib/testhaus.mjs';
import { calendarsBlock, finderSrc } from './lib/calendars_block.mjs';

const ROOT = new URL('../../', import.meta.url);
const local = (p) => fs.readFileSync(new URL(`custom_components/casora/scripts/local/${p}`, ROOT), 'utf8');
const panelSrc = (m) => fs.readFileSync(new URL(`custom_components/casora/panel/casora-panel-${m}.js`, ROOT), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));

// --- The Studio: edit the filter field and press "Save settings" (the real _csSave, a fake server behind callWS).
const { P } = await loadPanel();
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"').replace(/\bimport\((["'])/g, 'Promise.reject($1');
for (const m of ['personal', 'settings']) new Function(fix(panelSrc(m)))();
await settle();
assert.equal(typeof P._csSave, 'function', 'the Studio settings module loaded');

let server = {};
const callWS = async (msg) => {
  if (msg.type === 'casora/settings/get') return { stored: true, settings: server };
  if (msg.type === 'casora/settings/set') { server = JSON.parse(JSON.stringify(msg.settings)); return { settings: server }; }
  throw Object.assign(new Error('unknown'), { code: 'unknown_command' });
};
const studio = Object.create(P);
studio._hass = { callWS };
studio._cs = { loaded: true, S: {}, S0: '{}', O: {}, O0: '{}' };
studio._csRepaint = () => {};
studio._status = () => {};
studio.shadowRoot = { querySelectorAll: () => [] };
studio._state = null;
studio._csDirty = () => true;
studio._csLiveSave = async () => {};
studio.$ = () => null;
async function saveFilter(text) {
  studio._cs.S = Object.assign({}, studio._cs.S, { calendar_filter: text });
  studio._cs.S0 = JSON.stringify({});
  const ok = await P._csSave.call(studio);
  assert.ok(ok, 'the Studio saved: ' + studio._cs.err);
  assert.equal(server.calendar_filter, text, 'the filter reached the settings store');
}

// --- The dashboard: the page's scripts with the settings the server holds, 2054-11-13 10:00.
const now = new Date(2054, 10, 13, 10).getTime();
class ClockDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
const timed = (summary, start, end) => ({ summary, start: { dateTime: start }, end: { dateTime: end } });
const allDay = (summary) => ({ summary, start: { date: '2054-11-13' }, end: { date: '2054-11-14' } });

async function dashboard(events, state) {
  const states = { 'calendar.mock_a': { state: 'on', attributes: state } };
  const hass = { states, callApi: (method, path) => Promise.resolve(events), locale: { language: 'de' } };
  const ha = { hass, shadowRoot: { querySelectorAll: () => [] } };
  const win = { CASORA_SETTINGS: server, addEventListener() {} };
  const ctx = vm.createContext({ window: win, document: { querySelector: () => ha }, Date: ClockDate, setTimeout: () => 0, console });
  const settingsFn = finderSrc.slice(finderSrc.indexOf('function settings(key) {'), finderSrc.indexOf('window.casoraSettings = settings;') + 'window.casoraSettings = settings;'.length);
  vm.runInContext(settingsFn, ctx);
  vm.runInContext(calendarsBlock(), ctx);
  vm.runInContext(local('06a-kalender-filter.js'), ctx);
  vm.runInContext(local('06-kalender.js'), ctx);
  vm.runInContext(finderSrc.slice(finderSrc.indexOf('// casora-home-next:start'), finderSrc.indexOf('// casora-home-next:end')), ctx);
  const variables = { calendars: [{ entity: 'calendar.mock_a' }] };
  win._casoraCalendar.tile(states, variables);   // the first read starts the fetch
  await settle();
  return {
    tile: win._casoraCalendar.tile(states, variables),
    greeting: win.casoraHomeNext({ states, locale: hass.locale }, { casora_greeting_next: true, calendars: variables.calendars }, new ClockDate()),
  };
}
// Home Assistant's state holds the running all-day event; the list also has the later timed one.
const stateAllDay = { message: 'Naam vrij', start_time: '2054-11-13 00:00:00', end_time: '2054-11-14 00:00:00', all_day: true };
const list = [allDay('Naam vrij'), timed('Tandarts', '2054-11-13T15:00:00', '2054-11-13T16:00:00')];

await saveFilter('naam vrij');
{
  const d = await dashboard(list, stateAllDay);
  assert.equal(d.tile, 'Heute 15:00 · Tandarts', 'tile: the phrase event is skipped, the next one shows');
  assert.equal(d.greeting, 'Heute 15:00 Tandarts', 'greeting: the phrase event is skipped, the next one shows');
}
{
  const d = await dashboard([allDay('Vrij Naam'), timed('Tandarts', '2054-11-13T15:00:00', '2054-11-13T16:00:00')],
    Object.assign({}, stateAllDay, { message: 'Vrij Naam' }));
  assert.equal(d.tile, 'Heute · Vrij Naam', 'tile: the words in another order still show');
  assert.equal(d.greeting, 'Heute Vrij Naam', 'greeting: the words in another order still show');
}
console.log('ok the filter saved in the Studio skips "Naam vrij" on the tile and the greeting; "Vrij Naam" shows');
