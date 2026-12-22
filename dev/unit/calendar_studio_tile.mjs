// Studio Agenda tile preview (#151): the calendar filter, automatic waste exclusion and translated
// "No events" apply in the Studio, as on the dashboard. The Studio has no calendar module; the
// title rule comes alone from scripts/local/06a-kalender-filter.js.
// @deckt: custom_components/casora/panel/casora-panel.js#tileStateWord,_calendarSettings,_paintTile,custom_components/casora/panel/casora-panel-personal.js#_casoraPersonalGroups,custom_components/casora/panel/casora-panel-settings.js#_csDiscardAll,custom_components/casora/scripts/local/00-finder.js#casoraCalendars
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadPanel } from './lib/testhaus.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';
import { loadCalendars } from './lib/calendars_block.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const panel = read('custom_components/casora/panel/casora-panel.js');
const rule = fs.existsSync(new URL('../../custom_components/casora/scripts/local/06a-kalender-filter.js', import.meta.url))
  ? read('custom_components/casora/scripts/local/06a-kalender-filter.js') : '';

// tileStateWord is module-private in casora-panel.js: take the function text out of the source.
const fnStart = panel.indexOf('const tileStateWord = ');
assert.ok(fnStart > -1, 'tileStateWord exists');
const fnEnd = panel.indexOf('\n};\n', fnStart) + 4;
const tileStateWordSrc = panel.slice(fnStart, fnEnd).replace(/^const tileStateWord = /, 'return ');

// _calendarSettings is a method of the panel class: take its text as an object-literal method.
const methodSrc = () => {
  const start = panel.indexOf('\n  _calendarSettings(kind) {');
  assert.ok(start > -1, '_calendarSettings exists');
  return panel.slice(start, panel.indexOf('\n  }\n', start) + 5);
};

const de = { 'No events': 'Keine Termine' };
for (const [locale, expected] of Object.entries({
  de: 'Keine Termine', en: 'No events', es: 'Sin eventos', fr: 'Aucun événement',
  it: 'Nessun evento', nl: 'Geen afspraken', pl: 'Brak wydarzeń', pt: 'Sem eventos', nb: 'Ingen avtaler',
})) {
  const dict = JSON.parse(read(`custom_components/casora/translations/panel/${locale}.json`));
  assert.equal((dict.exact || {})['No events'] || 'No events', expected, `${locale} empty state`);
}
const makeWindow = ({ withRule = true, waste = null } = {}) => {
  const w = {
    casoraI18n: { t: (s) => de[s] || s },
    // Same contract as the finder: a configured trash_calendar wins over the detected one.
    casoraDevice: { waste: (h, v) => ({ calendar: (v && v.trash_calendar) || waste }) },
  };
  if (withRule && rule) new Function('window', rule)(w);
  // The Studio loads the finder too: casoraCalendars picks the calendars (the same block as the dashboard).
  if (withRule) loadCalendars(w);
  loadSaverClock(w);
  return w;
};
const tileStateWord = (w) => new Function('window', tileStateWordSrc)(w);

// A running event: the calendar states carry start_time and end_time, as in Home Assistant.
const running = { start_time: '2000-01-01 00:00:00', end_time: '2100-01-01 00:00:00', all_day: true };
const states = {
  'calendar.waste': { state: 'on', attributes: { message: 'Bins out', ...running } },
  'calendar.a': { state: 'on', attributes: { message: 'Termin-cccccc', ...running } },
  'calendar.b': { state: 'on', attributes: { message: 'Visible', ...running } },
};
const calTile = { variables: {} };

// Studio settings are not necessarily available through the finder's global settings.
{
  const w = makeWindow();
  delete w.casoraDevice;
  loadSaverClock(w);   // casoraHomeWall
  new Function('window', 'document', read('custom_components/casora/scripts/local/00-finder.js'))(w, { querySelector: () => null });
  const only = { 'calendar.bins': { state: 'on', attributes: { message: 'Pickup', ...running } } };
  const settings = { calendars: [], waste: { calendar: 'calendar.bins' } };
  assert.equal(tileStateWord(w)('casora_calendar', calTile, null, only, { states: only }, settings),
    'Keine Termine', 'the configured waste calendar is excluded with the real finder and Studio settings');
}

{
  const w = makeWindow({ waste: 'calendar.waste' });
  const word = tileStateWord(w);
  const chosen = { calendars: [{ entity: 'calendar.b' }] };
  assert.equal(word('casora_calendar', calTile, null, states, { states: states }, chosen), 'Visible', 'configured list excludes unselected calendars');
  assert.equal(word('casora_calendar', calTile, null, states, { states: states }, { calendars: [{ entity: 'calendar.waste' }] }), 'Bins out', 'explicit waste selection matches the dashboard');
  assert.equal(word('casora_calendar', calTile, null, states, { states: states }, { calendars: [{ entity: 'calendar.a', tile: false }] }), 'Keine Termine', 'disabled tile calendar stays excluded');
  // As in Home Assistant, the hass object carries the states too (the finder reads both).
  const hass = { states, entities: { 'calendar.a': { hidden_by: 'user' } } };
  assert.equal(word('casora_calendar', calTile, null, states, hass, { calendars: [] }), 'Visible', 'automatic selection excludes hidden calendars');
  assert.equal(word('casora_calendar', calTile, null, states, hass, { calendars: [{ entity: 'calendar.a' }] }), 'Termin-cccccc', 'explicit selection includes hidden calendars');
  const ownTile = { variables: { calendars: [{ entity: 'calendar.b' }, { entity: 'calendar.waste' }] } };
  assert.equal(word('casora_calendar', ownTile, null, states, hass, { calendars: [{ entity: 'calendar.a' }] }), 'Visible', 'tile list overrides configured calendars');
  assert.equal(word('casora_calendar', { variables: { calendars: [{ entity: 'calendar.waste' }] } }, null, states, hass, chosen), 'Bins out', 'tile list selection matches the dashboard');
}

// Saved filter words hide the first title; the next calendar's title shows.
{
  const w = makeWindow({ waste: 'calendar.waste' });
  const word = tileStateWord(w)('casora_calendar', calTile, null, states, { states: states }, { calendar_filter: 'Termin-' });
  assert.equal(word, 'Visible', 'the Studio Agenda preview hides a title that contains a filter entry');
  console.log('ok Studio Agenda preview applies the calendar filter');
}

// Adding or removing a calendar in the draft must refresh the finder’s memoized list.
{
  const w = makeWindow({ waste: 'calendar.waste' });
  const word = tileStateWord(w);
  const settings = { calendars: [{ entity: 'calendar.b' }], calendar_filter: '' };
  assert.equal(word('casora_calendar', calTile, null, states, { states }, settings), 'Visible');
  settings.calendars.unshift({ entity: 'calendar.a' });
  assert.equal(word('casora_calendar', calTile, null, states, { states }, settings), 'Termin-cccccc',
    'adding a calendar refreshes the preview selection');
  settings.calendars.splice(0, 1);
  assert.equal(word('casora_calendar', calTile, null, states, { states }, settings), 'Visible',
    'removing a calendar refreshes the preview selection');
}

// An emptied Settings draft uses the dashboard's automatic calendar list, not the saved list.
{
  const w = makeWindow({ waste: 'calendar.waste' });
  w.CASORA_SETTINGS = { calendars: [{ entity: 'calendar.a' }] };
  w.casoraSettings = () => w.CASORA_SETTINGS;
  const word = tileStateWord(w);
  assert.equal(word('casora_calendar', calTile, null, states, { states }, { calendars: [], calendar_filter: 'Termin-' }),
    'Visible', 'an empty draft does not fall back to the saved calendar selection');
}

// Clearing the draft waste calendar overrides the saved choice and keeps automatic discovery.
{
  const w = makeWindow({ waste: 'calendar.waste' });
  w.CASORA_SETTINGS = { calendars: [{ entity: 'calendar.a' }], waste: { calendar: 'calendar.a' } };
  w.casoraSettings = () => w.CASORA_SETTINGS;
  w.casoraDevice.waste = (hass, vars) => ({
    calendar: vars && vars._casora_calendar_draft === true
      ? vars.trash_calendar || 'calendar.waste'
      : w.CASORA_SETTINGS.waste.calendar,
  });
  const word = tileStateWord(w);
  const hass = { states, entities: {} };
  const draft = { calendars: [], waste: { calendar: '' } };
  assert.equal(word('casora_calendar', calTile, null, states, hass, draft), 'Termin-cccccc',
    'clearing the draft waste calendar does not reuse the saved waste calendar');
  assert.ok(w.casoraCalendars(hass, {
    calendars: [], _casora_calendar_draft: true, _casora_waste_calendar: '',
  }).some((cal) => cal.entity === 'calendar.a'), 'automatic selection includes the formerly configured calendar');
  assert.ok(!w.casoraCalendars(hass, {
    calendars: [], _casora_calendar_draft: true, _casora_waste_calendar: '',
  }).some((cal) => cal.entity === 'calendar.waste'), 'automatic waste discovery remains active');
  assert.ok(!w.casoraCalendars(hass, {
    calendars: [], _casora_calendar_draft: true, _casora_waste_calendar: 'calendar.a',
  }).some((cal) => cal.entity === 'calendar.a'), 'a non-empty draft waste calendar is read and left out');
}

// The waste calendar stays out of the Agenda preview, as on the dashboard.
{
  const w = makeWindow({ waste: 'calendar.waste' });
  const only = { 'calendar.waste': states['calendar.waste'] };
  const word = tileStateWord(w)('casora_calendar', calTile, null, only, { states: only }, { calendar_filter: '' });
  assert.equal(word, 'Keine Termine', 'the waste calendar is not shown; no event left is "No events", translated');
  console.log('ok Studio Agenda preview leaves out the waste calendar');
}

// No message at all: the translated text, not the English one.
{
  const w = makeWindow();
  const word = tileStateWord(w)('casora_calendar', calTile, null, {}, { states: {} }, { calendar_filter: '' });
  assert.equal(word, 'Keine Termine', 'no event is translated through casoraI18n');
  console.log('ok Studio Agenda preview translates "No events"');
}

// Until the title rule has loaded, nothing is shown (no unfiltered text).
{
  const w = makeWindow({ withRule: false });
  const word = tileStateWord(w)('casora_calendar', calTile, null, states, { states: states }, { calendar_filter: 'Termin-' });
  assert.equal(word, '', 'no unfiltered calendar title before the rule has loaded');
  console.log('ok Studio Agenda preview waits for the title rule');
}

// Waste: left out when casoraDevice knows the waste calendar (the Studio loads 00-finder at start).
{
  const w = makeWindow({ waste: 'calendar.waste' });
  delete w.casoraDevice;
  const only = { 'calendar.waste': states['calendar.waste'] };
  const word = tileStateWord(w)('casora_calendar', calTile, null, only, { states: only }, { calendar_filter: '' });
  assert.equal(word, 'Bins out', 'without casoraDevice the waste calendar is not known and stays');
  console.log('ok Studio Agenda preview leaves the waste calendar in only when it is not known');
}

// Settings source: the open Settings draft, then the saved settings file (CASORA_SETTINGS, updated on Save),
// then the copy read once.
const tick = () => new Promise((r) => setTimeout(r));
const make = (ctx, win) => new Function('window', 'return {' + methodSrc() + '}')(win)._calendarSettings.bind(ctx);
{
  const originalTimeout = globalThis.setTimeout;
  const { P } = await loadPanel();
  globalThis.setTimeout = originalTimeout;
  const elements = [];
  const element = () => {
    const children = {};
    return { dataset: {}, classList: { add() {}, toggle() {} }, style: { setProperty() {} },
      appendChild() {}, setAttribute() {}, querySelector: selector => children[selector] || (children[selector] = element()) };
  };
  globalThis.document = { createElement: tag => { const el = element(); elements.push({ tag, el }); return el; },
    createTextNode: text => ({ textContent: text }) };
  Object.assign(globalThis, makeWindow({ waste: 'calendar.waste' }));
  new Function(read('custom_components/casora/panel/casora-panel-personal.js'))();
  new Function(read('custom_components/casora/panel/casora-panel-settings.js'))();
  await Promise.resolve();
  const mounted = { tile: null };
  const instance = Object.create(P);
  instance._hass = { states, callWS: async (msg) => {
    if (msg.type === 'casora/settings/get') return { settings: { calendar_filter: 'Termin-' }, stored: true };
    throw { code: 'unknown_command' };
  } };
  instance.shadowRoot = { getElementById: () => ({}), querySelectorAll: () => [] };
  instance._flowGroup = () => ({ parentElement: element() });
  instance._flowRow = () => ({ row: element() });
  instance._cs = { S: window.casoraPersonal.normalize({ calendar_filter: 'Termin-' }) };
  instance._tileEnt = () => null;
  instance._tileKey = () => 'calendar';
  instance._inactiveIconColor = () => '';
  instance._smartSortOn = () => false;
  const previewTile = { template: 'casora_calendar', variables: {} };
  instance._rebuildPreview = () => { mounted.tile = instance._paintTile(previewTile, 0, { tiles: [previewTile] }); };
  const previewText = () => mounted.tile.querySelector('.mstate').textContent;
  instance._csRepaint = () => {};
  instance._rebuildPreview();
  assert.equal(previewText(), 'Visible');
  instance._casoraPersonalGroups(element(), instance._cs.S, ['calendars'], () => {});
  const field = elements.find(({ tag, el }) => tag === 'input' && el.value === 'Termin-').el;
  field.value = 'Visible';
  field.oninput();
  assert.equal(previewText(), 'Termin-cccccc', 'editing the draft redraws the mounted preview');
  await instance._csDiscardAll();
  assert.equal(previewText(), 'Visible', 'discard restores the mounted preview');
}
{
  const draft = { calendar_filter: 'Termin-' };
  const file = { calendar_filter: 'Old-' };
  const once = { calendar_filter: '' };
  const ready = { casoraCalendarAllows: () => true };

  assert.equal(make({ _cs: { S: draft }, _casoraSettingsNow: once }, { ...ready, CASORA_SETTINGS: file })('casora_calendar'), draft,
    'an open Settings draft is used first');
  assert.equal(make({ _casoraSettingsNow: once }, { ...ready, CASORA_SETTINGS: file })('casora_calendar'), file,
    'then the saved settings file, which Save updates');
  assert.equal(make({ _casoraSettingsNow: once }, ready)('casora_calendar'), once, 'then the copy read once');
  assert.equal(make({ _cs: {} }, ready)('other_tile'), null, 'other tiles take no calendar settings');
  console.log('ok Studio Agenda preview takes the Settings draft, then the saved settings');
}

// The title rule is requested once, the settings read once; the preview is drawn again when they arrive.
{
  let imports = 0, rebuilt = 0;
  const win = { casoraImportScript: (path) => { if (path === 'local/06a-kalender-filter.js') imports++;
    return Promise.resolve().then(() => { if (path.endsWith('06a-kalender-filter.js')) win.casoraCalendarAllows = () => true; }); } };
  const ctx = { _hass: {}, _settingsOnce: () => Promise.resolve({ calendar_filter: '' }), _rebuildPreview: () => { rebuilt++; } };
  const pick = make(ctx, win);
  assert.equal(pick('casora_calendar'), null, 'nothing known yet');
  pick('casora_calendar');
  await tick();
  assert.equal(imports, 1, 'the title rule is requested once');
  assert.equal(rebuilt, 2, 'drawn again for the settings and for the title rule');
  console.log('ok Studio Agenda preview loads the title rule once and draws again');
}

// A failed settings read leaves nothing (no unfiltered titles), and the next paint asks again.
{
  let imports = 0, rebuilt = 0;
  const win = { casoraImportScript: (path) => {
    if (path.endsWith('06a-kalender-filter.js')) imports++;
    if (imports === 1 && path.endsWith('06a-kalender-filter.js')) return Promise.reject(new Error('offline'));
    if (path.endsWith('06a-kalender-filter.js')) win.casoraCalendarAllows = () => true;
    return Promise.resolve();
  } };
  const ctx = { _cs: { S: {} }, _rebuildPreview: () => { rebuilt++; } };
  const pick = make(ctx, win);
  pick('casora_calendar');
  pick('casora_calendar');
  await tick();
  assert.equal(imports, 1, 'one request while loading and no immediate retry');
  assert.equal(rebuilt, 0, 'failure does not cause a retrying redraw');
  pick('casora_calendar');
  await tick();
  assert.equal(imports, 2, 'later paint retries');
  assert.equal(rebuilt, 1, 'recovery redraws once');
}

{
  let imports = 0, rebuilt = 0;
  const win = { casoraImportScript: (path) => { if (path.endsWith('06a-kalender-filter.js')) imports++; return Promise.reject(new Error('offline')); } };
  const ctx = { _cs: { S: {} }, _rebuildPreview: () => { rebuilt++; } };
  const pick = make(ctx, win);
  for (let i = 0; i < 6; i++) { pick('casora_calendar'); await tick(); }
  assert.equal(imports, 2, 'only the initial import and one later retry are allowed');
  assert.equal(rebuilt, 0, 'repeated failures never schedule a redraw');
  assert.equal(tileStateWord(win)('casora_calendar', calTile, null, states, { states: states }, ctx._cs.S), '', 'exhaustion remains fail-closed');
}

{
  let reads = 0, rebuilt = 0;
  const win = { casoraCalendarAllows: () => true };
  const ctx = { _hass: {}, _settingsOnce: () => { reads++; return Promise.resolve(null); }, _rebuildPreview: () => { rebuilt++; } };
  const pick = make(ctx, win);
  assert.equal(pick('casora_calendar'), null);
  await tick();
  assert.equal(ctx._casoraSettingsNow, undefined, 'a failed read does not become an empty copy');
  assert.equal(ctx._calSettingsAsked, false, 'the next paint may ask again');
  assert.equal(rebuilt, 0, 'nothing to draw');
  pick('casora_calendar');
  await tick();
  assert.equal(reads, 2, 'asked again on the next paint');
  console.log('ok Studio Agenda preview retries a failed settings read');
}

// The preview passes its settings to tileStateWord.
assert.ok(/tileStateWord\(kind, tile, ent, this\._hass\.states, this\._hass, this\._calendarSettings\(kind\)\)/.test(panel),
  'the tile preview passes the calendar settings');
// Timed first in the Studio preview: the draft switch changes the preview before Save; Discard brings back the saved order.
{
  const RealDate = Date;
  const clock = new RealDate(2054, 10, 13, 10).getTime();
  class ClockDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return clock; }
  }
  globalThis.Date = ClockDate;
  try {
    const { P } = await loadPanel();
    const timedStates = {
      'calendar.mock_a': { state: 'on', attributes: { message: 'Ganztag', start_time: '2054-11-13 00:00:00', end_time: '2054-11-14 00:00:00', all_day: true } },
      'calendar.mock_b': { state: 'off', attributes: { message: 'Zahnarzt', start_time: '2054-11-13 15:00:00', end_time: '2054-11-13 16:00:00', all_day: false } },
    };
    const elements = [];
    const element = () => {
      const children = {};
      return { dataset: {}, classList: { add() {}, toggle() {} }, style: { setProperty() {} },
        appendChild() {}, setAttribute() {}, querySelector: selector => children[selector] || (children[selector] = element()) };
    };
    globalThis.document = { createElement: tag => { const el = element(); elements.push({ tag, el }); return el; },
      createTextNode: text => ({ textContent: text }) };
    Object.assign(globalThis, makeWindow({ waste: 'calendar.waste' }));
    const instance = Object.create(P);
    instance._hass = { states: timedStates, callWS: async (msg) => {
      if (msg.type === 'casora/settings/get') return { settings: { calendar_options: { timed_first: false } }, stored: true };
      throw { code: 'unknown_command' };
    } };
    instance.shadowRoot = { getElementById: () => ({}), querySelectorAll: () => [] };
    instance._flowGroup = () => ({ parentElement: element() });
    instance._flowRow = () => ({ row: element() });
    instance._cs = { S: window.casoraPersonal.normalize({ calendar_options: { timed_first: false } }) };
    instance._tileEnt = () => null;
    instance._tileKey = () => 'calendar';
    instance._inactiveIconColor = () => '';
    instance._smartSortOn = () => false;
    const previewTile = { template: 'casora_calendar', variables: {} };
    let mounted = null;
    instance._rebuildPreview = () => { mounted = instance._paintTile(previewTile, 0, { tiles: [previewTile] }); };
    const previewText = () => mounted.querySelector('.mstate').textContent;
    instance._csRepaint = () => {};
    instance._rebuildPreview();
    assert.equal(previewText(), 'Ganztag', 'switch off: the running all-day event (upstream order)');
    instance._cs.S = window.casoraPersonal.normalize({ calendar_options: { timed_first: true } });
    instance._rebuildPreview();
    assert.equal(previewText(), 'Zahnarzt', 'draft switch on, not saved: the preview shows the timed event');
    await instance._csDiscardAll();
    assert.equal(previewText(), 'Ganztag', 'discard: the preview shows the all-day event again');
  } finally {
    globalThis.Date = RealDate;
  }
  console.log('ok Studio Agenda preview follows the Timed first draft and its discard');
}
console.log('ok calendar_studio_tile');
