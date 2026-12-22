// @deckt: custom_components/casora/scripts/local/48-energie-verlauf.js#EV.window,EV.asOf,EV.load,periodText
// Energy popup, owner 07.12.2026: on a Monday the week read 4.1 kWh grid import and the day 4.6. The week was loaded
// at 12:58 (statistics up to 12:00), the day at 13:01 (HA had written the hour 12 to 13). Day, week and month now
// share one cache window that starts after HA's hourly compile, and every range says up to which hour it reads.
//   node dev/unit/energy_hour_boundary.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/48-energie-verlauf.js', import.meta.url), 'utf8');
const window = { innerWidth: 1200 };
const ctx = vm.createContext({ window, Date, Math, Intl, console, setTimeout, Promise, Number, String, Object, Array, isFinite });
vm.runInContext(fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-time.js', import.meta.url), 'utf8'), ctx);   // loaded by core
vm.runInContext(src, ctx);
const EV = window._casoraEnergyHist || Object.values(window).find((v) => v && typeof v.plan === 'function' && typeof v.flows === 'function');
assert.ok(EV, 'module loaded');

const at = (h, m, s = 0) => new Date(2026, 11, 7, h, m, s).getTime(); // Monday 7 Dec 2026
// The window of 12:58 and the one of 13:01 differ: a range loaded at 13:01 never reuses data from 12:58 ...
assert.notEqual(EV.window(at(12, 58)), EV.window(at(13, 1, 30)), '12:58 and 13:01:30 are two windows');
// ... and two loads inside one window read the same hours: 13:00:05 (before HA wrote the hour) shares its window with
// 12:56, not with 13:03.
assert.equal(EV.window(at(13, 0, 5)), EV.window(at(12, 56)), 'a load seconds after the full hour belongs to the window before');
assert.notEqual(EV.window(at(13, 0, 5)), EV.window(at(13, 3)), 'and not to the one after HA wrote the hour');
assert.equal(EV.asOf(at(12, 58)), at(12, 0), 'statistics at 12:58 reach 12:00');
assert.equal(EV.asOf(at(13, 3)), at(13, 0), 'at 13:03 they reach 13:00');

// Loading: the week fetched at 12:58 is fetched again when the day is fetched at 13:03.
let now = at(12, 58);
const realNow = Date.now;
Date.now = () => now;
const calls = [];
window.casoraEnergyPrefs = () => ({ energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.g_in' }], device_consumption: [] });
window.casoraChart = { hm: (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }, uhr: (x) => x + ' Uhr', monLong: () => 'Dezember', homeWall: (t) => t, nf: (v, d) => v.toFixed(d) };
const hass = { states: {}, entities: {}, locale: { language: 'de', first_weekday: 'monday' }, callWS: (m) => { calls.push({ m, now }); return Promise.resolve({}); } };
EV.load(hass, 'week');
await new Promise((r) => setTimeout(r, 0));
now = at(13, 3);
EV.load(hass, 'day');
EV.load(hass, 'week');
await new Promise((r) => setTimeout(r, 0));
assert.equal(calls.filter((c) => c.m.period === 'day').length, 2, 'the week is asked again after the hour: ' + calls.length);
const wk = EV.load(hass, 'week');
assert.equal(wk.asOf, at(13, 0), 'the week now reads up to 13:00 like the day');
Date.now = realNow;
console.log('energy_hour_boundary: ok');
