// casora-core.js loads casora-time.js itself (it is not a Lovelace resource) and defines nothing until it is there.
// Here the file arrives late: until then the header clock does not exist yet (so nothing can draw it and throw),
// and once the file is in, the clock draws with the Display zone.   node dev/unit/core_time_late.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#casoraClockText,casoraClockDate,casora-clock custom_components/casora/scripts/casora-time.js#casoraTimeZone
import assert from 'node:assert/strict';
import { coreCut, CLOCK_FROM, timeSource } from './lib/core_clock.mjs';

process.env.TZ = 'America/New_York';

const loadBlock = coreCut('// casora-time:begin', '// casora-time:end');
const clockBlock = coreCut(CLOCK_FROM, '    // Both parts already escaped.');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

const hass = { locale: { time_zone: 'server' }, config: { time_zone: 'Asia/Tokyo' } };
const window = {};
const document = { querySelector: (s) => (s === 'home-assistant' ? { hass } : null) };
const loc = { href: 'https://ha.example/lovelace/0' };
let arrive = null, asked = null;
window._casoraTimeImport = (url) => { asked = url; return new Promise((r) => { arrive = r; }); };
const run = new AsyncFunction('window', 'document', 'location', loadBlock + '\n' + clockBlock);
let done = false;
const started = run(window, document, loc).then(() => { done = true; });

await new Promise((r) => setTimeout(r, 20));
assert.equal(done, false, 'core waits while casora-time.js is on its way');
assert.equal(window.casoraClockText, undefined, 'the clock is not defined yet, so nothing can draw it');
assert.match(asked, /^\/casora_scripts\/casora-time\.js/, 'the file is fetched from the scripts route');

// The file arrives: its code runs, then core goes on.
new Function('window', 'document', timeSource)(window, document);
arrive({});
await started;
assert.equal(typeof window.casoraClockText, 'function', 'the clock is defined after the file arrived');
const at = new Date(Date.UTC(2026, 10, 11, 13, 5));   // 22:05 in Tokyo
assert.equal(window.casoraClockText(hass, false, at), '22:05', 'and uses the Display zone');

// A failed load does not stop core: it goes on and logs.
const w2 = {};
let logged = 0;
const err = console.error; console.error = () => { logged++; };
w2._casoraTimeImport = () => Promise.reject(new Error('404'));
await new AsyncFunction('window', 'document', 'location', loadBlock)(w2, document, loc);
console.error = err;
assert.equal(logged, 1, 'a failed load is logged once and core carries on');
console.log('core_time_late: ok');
