// @deckt: custom_components/casora/scripts/local/07-weich-spezial.js#AL.since custom_components/casora/scripts/local/15-person.js#P.when,P.lastHtml custom_components/casora/scripts/local/26-haustier.js#P.sec custom_components/casora/scripts/local/13-schloss.js#L.when,L.html,L.fetch custom_components/casora/scripts/local/50-smart-meter.js#SM.sec custom_components/casora/scripts/local/18-ziele.js#when custom_components/casora/scripts/local/51-smart-heating.js#S.when,S.until,S.weekday,S.minuteOf custom_components/casora/scripts/casora-chart.js#C.hm custom_components/casora/scripts/local/48-energie-verlauf.js#plan dashboards/casora/button_card_templates.json#casora_media,casora_switch,casora_popup_contacts
// Every absolute "Seit HH:MM" text (and its date form for an older day) follows the Display zone: Home Assistant's
// zone when the profile says "server", else the device's. The browser is in New York, Home Assistant in Amsterdam:
// at 01:30 on 5 December in Amsterdam it is 19:30 on the 4th in New York, so hour AND date differ between the zones.
// The person visit list, the lock event list and the heating schedule's today tab follow it too (second table).
// One table over all builders (lib/seit_builders.mjs). Relative forms ("vor 5 Min.") are not in it; they stay as they were.
//   node dev/unit/seit_display_zone.mjs
process.env.TZ = 'America/New_York';
import assert from 'node:assert/strict';
import { loadSeitBuilders } from './lib/seit_builders.mjs';

const { seit, lists, clock } = loadSeitBuilders();
clock.now = Date.UTC(2026, 11, 5, 0, 30);
const hass = (profile, zone = 'Europe/Amsterdam') => ({ locale: { time_zone: profile }, config: { time_zone: zone } });

const A = Date.UTC(2026, 11, 4, 23, 20);   // 00:20 on the 5th in Amsterdam, 18:20 on the 4th in New York: today in both
const B = Date.UTC(2026, 11, 4, 22, 10);   // 23:10 on the 4th in Amsterdam (yesterday there), 17:10 in New York (today there)
const C = Date.UTC(2026, 11, 3, 12, 0);    // Thursday 13:00 in Amsterdam (the day before yesterday there), 07:00 in New York (yesterday there)
const F = Date.UTC(2026, 11, 1, 12, 0);    // Tuesday 13:00 in Amsterdam, 07:00 in New York
const D = Date.UTC(2026, 11, 5, 5, 0);     // 06:00 later today in Amsterdam, 00:00 tomorrow in New York
const E = Date.UTC(2026, 11, 6, 10, 0);    // tomorrow 11:00 in Amsterdam, the day after tomorrow 05:00 in New York

// [builder, instant, text in the Display zone (profile "server"), text in the device zone (profile "local")]
const TABLE = [
  ['alarm', A, 'Seit 00:20', 'Seit 18:20'], ['alarm', B, 'Seit 4. Dez.', 'Seit 17:10'], ['alarm', C, 'Seit 3. Dez.', 'Seit 3. Dez.'],
  ['person', A, '00:20', '18:20'], ['person', B, 'gestern 23:10', '17:10'], ['person', C, 'Do 13:00', 'gestern 07:00'], ['person', F, 'Di 13:00', 'Di 07:00'],
  ['person_hero', B, 'seit gestern 23:10', 'seit 17:10'],
  ['pet', A, 'Seit 00:20', 'Seit 18:20'], ['pet', B, 'Seit gestern 23:10', 'Seit 17:10'], ['pet', C, 'Seit Do 13:00', 'Seit gestern 07:00'],
  ['lock', A, '00:20', '18:20'], ['lock', B, 'gestern 23:10', '17:10'], ['lock', C, /^3\. Dez\./, 'gestern 07:00'], ['lock', F, /^1\. Dez\./, /^1\. Dez\./],
  ['meter', A, 'seit 00:20', 'seit 18:20'], ['meter', B, 'seit 23:10', 'seit 17:10'],
  ['goals', A, 'seit 00:20', 'seit 18:20'], ['goals', B, 'seit Gestern 23:10', 'seit 17:10'], ['goals', C, 'seit Do 13:00', 'seit Gestern 07:00'], ['goals', F, 'seit Di 13:00', 'seit Di 07:00'],
  ['heatWhen', D, 'ab 06:00', 'morgen ab 00:00'], ['heatWhen', E, 'morgen ab 11:00', 'am Sonntag ab 05:00'],
  ['heatUntil', D, 'bis 06:00', 'bis morgen 00:00'], ['heatUntil', E, 'bis morgen 11:00', 'bis Sonntag 05:00'],
  ['media', A, 'seit 00:20', 'seit 18:20'], ['media', B, null, 'seit 17:10'],   // the game line says "seit" for today only
  ['switchRow', A, 'seit 00:20', 'seit 18:20'], ['switchRow', B, 'seit 4. Dez. 23:10', 'seit 17:10'],
  ['contacts', A, 'seit 00:20', 'seit 18:20'], ['contacts', B, 'seit 4. Dez.', 'seit 17:10'],
];
const same = (got, want, msg) => (want instanceof RegExp ? assert.match(got, want, msg) : assert.equal(got, want, msg));
for (const [name, ms, server, local] of TABLE) {
  clock.hass = hass('server'); same(seit[name](ms), server, `${name} ${new Date(ms).toISOString()}: server profile = Display zone`);
  clock.hass = hass('local'); same(seit[name](ms), local, `${name} ${new Date(ms).toISOString()}: local profile = device zone`);
  clock.hass = null; same(seit[name](ms), local, `${name} ${new Date(ms).toISOString()}: no hass = device zone`);
  // A zone the browser does not know: the device zone, no throw.
  clock.hass = hass('server', 'Nowhere/Land'); same(seit[name](ms), local, `${name} ${new Date(ms).toISOString()}: unknown zone = device zone`);
}

// The lists and screens with times but no "Seit" word: [name, call, text in the Display zone, text in the device zone].
// Now is Saturday 01:30 in Amsterdam = Friday 19:30 in New York.
const C2 = Date.UTC(2026, 11, 3, 11, 0);   // 12:00 in Amsterdam on the same day as C, 06:00 in New York on the same day as C
const LISTS = [
  // person / pet visit list: time, day label and "bis" follow the zone
  ['visit A', () => lists.visit(A), ['', '00:20', 'bis 00:40'], ['', '18:20', 'bis 18:40']],
  ['visit B', () => lists.visit(B), ['Gestern', '23:10', 'bis 23:30'], ['', '17:10', 'bis 17:30']],
  ['visit C', () => lists.visit(C), ['Do', '13:00', 'bis 13:20'], ['Gestern', '07:00', 'bis 07:20']],
  ['visit grouping', () => lists.visits([[A, null], [B, A], [C, C + 60000], [C2, C2 + 60000]]),
    [['', '00:20'], ['Gestern', '23:10'], ['Do', '13:00'], ['', '12:00']], [['', '18:20'], ['', '17:10'], ['Gestern', '07:00'], ['', '06:00']]],
  // lock popup: the "Heute" list holds today's events of the zone, with their times in it
  ['lock event A', () => lists.lockEvent(A), '00:20', '18:20'],
  ['lock event B', () => lists.lockEvent(B), null, '17:10'],
  ['lock logbook start', () => lists.lockFetchStart(), '2026-12-03T23:00:00.000Z', '2026-12-03T05:00:00.000Z'],
  // heating schedule screen: the today tab, the "now" mark and the highlighted slot follow the Home zone, whatever the profile says
  ['heating today', () => lists.heatToday(), { weekday: 5, nowMinute: 90, active: '01:00–06:00' }, { weekday: 5, nowMinute: 90, active: '01:00–06:00' }, { weekday: 4, nowMinute: 1170, active: '06:00–22:00' }],
  // waste tile: the days to a pickup count in the Home zone, in the screensaver too (no second shift); 5 December is today in Amsterdam, tomorrow in New York
  ['waste count', () => lists.wasteDays('2026-12-05'), [0], [0], [1]],
  // a timestamp as state: its Home zone date counts (23:00 UTC on the 4th is the 5th in Amsterdam); no hass: the device's date
  ['waste timestamp', () => lists.wasteDays('2026-12-04T23:00:00Z'), [0], [0]],
  // the bell says "tomorrow" from 16:00 in the Home zone: 16:30 on the 4th in Amsterdam is 10:30 in New York
  ['bell tomorrow', () => lists.bellWaste('2026-12-05', Date.UTC(2026, 11, 4, 15, 30)), ['Abfall morgen · Bio'], ['Abfall morgen · Bio'], []],
  // energy periods are cut in the Home zone: 5 December starts at 23:00 UTC in Amsterdam, at 05:00 UTC on the 4th in New York
  ['energy today', () => lists.energyDay(), '2026-12-04T23:00:00.000Z', '2026-12-04T23:00:00.000Z', '2026-12-04T05:00:00.000Z'],
];
// A row with a fifth value follows the Home zone: both profiles give [server, local]; no hass and an unknown zone give the fifth (device zone).
for (const [name, call, server, local, device = local] of LISTS) {
  clock.hass = hass('server'); assert.deepEqual(call(), server, `${name}: server profile = Display zone`);
  clock.hass = hass('local'); assert.deepEqual(call(), local, `${name}: local profile = device zone`);
  clock.hass = null; assert.deepEqual(call(), device, `${name}: no hass = device zone`);
  clock.hass = hass('server', 'Nowhere/Land'); assert.deepEqual(call(), device, `${name}: unknown zone = device zone`);
}
console.log('seit_display_zone: ok (' + TABLE.length + ' + ' + LISTS.length + ' cases x 4)');
