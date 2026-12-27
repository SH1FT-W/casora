// The dashboard's clock times follow the profile's 12/24-hour setting, through the dashboard's clock rule
// (casoraClockText). German and Dutch with the default setting read as before.
//   node dev/unit/dashboard_clock_profile.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#casora-clock,_sinceText custom_components/casora/scripts/local/*.js dashboards/casora/button_card_templates.json
process.env.TZ = 'UTC';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSeitBuilders } from './lib/seit_builders.mjs';
import { loadCoreSince } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/scripts/local/' + p, import.meta.url), 'utf8');
const { seit, clock, win } = loadSeitBuilders();
const root = { querySelector: (q) => (q === 'home-assistant' ? { get hass() { return clock.hass; } } : null), addEventListener() {} };
Object.assign(win, { casoraBattery: () => 20, casoraTr: (s) => s });
const load = (file) => new Function('window', 'document', 'setInterval', 'setTimeout', 'addEventListener', read(file))(win, root, () => 0, () => 0, () => {});
for (const f of ['16-maeher.js', '23-frigate.js', '31-velair.js', '34-entity-list.js', '43-aufgaben.js']) load(f);
const since = loadCoreSince(win, root, { time: false });

// A private clock helper of a module, cut out by its first line and what follows it.
const cut = (file, re, name, deps = {}) => {
  const m = re.exec(read(file));
  assert.ok(m, `${file}: ${name} found`);
  return new Function('window', ...Object.keys(deps), m[0] + '\nreturn ' + name + ';')(win, ...Object.values(deps));
};
const loc = () => win.casoraLocale();
const oneLine = (name, params) => new RegExp('var ' + name + ' = function \\(' + params + '\\) \\{.*\\n');
const calendar = cut('06-kalender.js', /var hm = function \(d\) \{[\s\S]*?(?=\n\s*var evStart)/, 'hm');
const history = cut('27-chart.js', /var hm = function \(w\) \{.*\n/, 'hm');
const fuel = cut('12-tanken.js', /var stamp = function \(iso\) \{[\s\S]*?\n  \};\n/, 'stamp', { loc });
const coffee = cut('25-coffee.js', /var whenTxt = function \(ms\) \{[\s\S]*?\n  \};\n/, 'whenTxt', { loc });
const football = cut('11-fussball.js', /var hm = function \(d\) \{[\s\S]*?\};\n/, 'hm');
const bell = cut('24-klingel.js', /var clock = function \(ms\) \{[\s\S]*?(?=\n\s*var dayWord)/, 'clock', { loc });
const motion = cut('47-media-extra.js', /var clock = function \(ms, hass\) \{[\s\S]*?(?=\n\s*C\.ago)/, 'clock');
const oven = cut('00-finder.js', oneLine('clock', 'd'), 'clock');
const laundry = cut('02-devices.js', oneLine('clock', 'd'), 'clock');
const hold = cut('22-halten.js', /clock = function \(ms\) \{.*\};\n/, 'clock');
const refresh = cut('03-popups.js', oneLine('hhmm', 't'), 'hhmm');

const AT = Date.UTC(2026, 0, 5, 20, 15), MIN = 60000;
// Each place as the text the user reads, for an event at `at`, looked at 90 minutes later.
const PLACES = {
  'greeting line': (at) => {
    win.casoraDevice = { waste: () => ({ today: '2026-01-05', bins: [] }) };
    const start = new Date(at).toISOString().replace('T', ' ').slice(0, 19);
    const states = { 'calendar.a': { state: 'off', attributes: { message: 'Dentist', start_time: start } } };
    return win.casoraHomeNext({ ...clock.hass, states, entities: {} }, { casora_greeting_next: true }, new Date(at - 60 * MIN));
  },
  'to-do': (at) => win._casoraTasks.dueWord(new Date(at).toISOString(), new Date(clock.now)).text,
  person: (at) => seit.person(at),
  mower: (at) => win._casoraMower.whenText(new Date(at).toISOString(), at - 60 * MIN),
  places: (at) => seit.goals(at),
  'history chart': (at) => history(win.casoraWall(at)),
  football: (at) => football(new Date(at)),
  'entity list': (at) => win._casoraEntityList.timeText(new Date(at).toISOString().slice(11, 19)),
  doorbell: (at) => bell(at),
  'motion list': (at) => motion(at),
  'coffee machine': (at) => coffee(at),
  'camera events': (at) => win._casoraFrigate.clock(at),
  'presence hold': (at) => hold(at),
  alarm: (at) => seit.alarm(at),
  'tile since': (at) => {   // core reads the device's clock for „now“
    const Real = Date;
    globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [clock.now])); } };
    try { return since.call({}, { last_changed: new Real(at).toISOString() }); } finally { globalThis.Date = Real; }
  },
  calendar: (at) => calendar(new Date(at)),
  laundry: (at) => laundry(new Date(at)),
  oven: (at) => oven(new Date(at)),
  'fuel price': (at) => fuel(new Date(at).toISOString()),
  'data refresh': (at) => refresh(at),
  'smart meter': (at) => seit.meter(at),
  heating: (at) => seit.heatWhen(at),
  schedule: (at) => win._casoraVelair.status({ enabled: true, zonePaused: true, until: new Date(at).toISOString() }),
  contacts: (at) => seit.contacts(at),
  switch: (at) => seit.switchRow(at),
};

const profile = (language, time_format) => {
  clock.locale = language;
  clock.hass = { language, locale: { language, time_format, time_zone: 'server' }, config: { time_zone: 'UTC' }, states: {} };
};
const check = (language, time_format, at, want, not) => {
  profile(language, time_format);
  clock.now = at + 90 * MIN;
  for (const [name, text] of Object.entries(PLACES)) {
    const out = String(text(at));
    assert.ok(out.includes(want), `${name}, ${language} ${time_format}: ${want} in "${out}"`);
    if (not) assert.ok(!out.includes(not), `${name}, ${language} ${time_format}: no ${not} in "${out}"`);
  }
};
check('en', '24', AT, '20:15', 'PM');
check('en', '12', AT, '8:15 PM', '08:15');
check('en', 'language', AT, '8:15 PM', '08:15');
check('de', 'language', AT, '20:15', 'PM');
check('nl', 'language', AT, '20:15', 'PM');

// Before 10 o'clock: the lines that wrote "8:05" still do, the others "08:05", in German and Dutch.
const EARLY = Date.UTC(2026, 0, 5, 8, 5);
const early = (language) => {
  profile(language, 'language');
  return { hold: hold(EARLY), bell: bell(EARLY), camera: win._casoraFrigate.clock(EARLY), seconds: win._casoraFrigate.clock(EARLY + 3000, true), football: football(new Date(EARLY)), laundry: laundry(new Date(EARLY)) };
};
assert.deepEqual(early('de'), { hold: '8:05', bell: '08:05', camera: '08:05', seconds: '08:05:03', football: '08:05', laundry: '08:05' });
assert.deepEqual(early('nl'), { hold: '8:05', bell: '8:05', camera: '8:05', seconds: '8:05:03', football: '8:05', laundry: '08:05' });

// Whole hours (weather strip, camera recordings) and a schedule's clock values.
profile('en', '12');
assert.equal(win._casoraFrigate.hourName('2026-01-05', 21), '9 PM');
assert.equal(win._casoraFrigate.hourRange(AT / 1000, AT / 1000 + 3600), '8–9 PM');
assert.equal(win.casoraHourText(0), '12 AM');
assert.equal(win.casoraWallText(24, 0), '12:00 AM');
profile('de', 'language');
assert.equal(win._casoraFrigate.hourName('2026-01-05', 21), '21\u00a0Uhr');
assert.equal(win._casoraFrigate.hourRange(AT / 1000, AT / 1000 + 3600), '20–21\u00a0Uhr');
assert.equal(win.casoraHourText(21), '21 Uhr');
console.log('ok dashboard_clock_profile');
