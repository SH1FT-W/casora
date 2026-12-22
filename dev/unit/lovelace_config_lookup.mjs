// @deckt: custom_components/casora/scripts/local/01-basis.js#_casoraLovelaceCfg custom_components/casora/scripts/local/55-alerts.js
// Outside a dashboard (Studio) there is no ha-panel-lovelace: every question walked the whole page, 10,000 times in 12 s,
// and the Studio froze for seconds. Expected: one walk at most every 2 s, and the config at once where HA keeps it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/01-basis.js', import.meta.url), 'utf8');
const from = src.indexOf('window._casoraLovelaceCfg = function');
const code = src.slice(from, src.indexOf('\n};', from) + 3);

let walks = 0, now = 1e6, place = {};
const node = (sel) => ({ querySelector: (s) => sel()[s] || null, querySelectorAll: () => { walks++; return []; } });
const res = node(() => place), main = { shadowRoot: node(() => ({ 'partial-panel-resolver': res })) };
const ha = { shadowRoot: node(() => ({ 'home-assistant-main': main })) };
const window = {};
vm.runInNewContext(code, { window, document: { querySelector: (s) => (s === 'home-assistant' ? ha : null) }, Date: { now: () => now } });

for (let i = 0; i < 1000; i++) assert.equal(window._casoraLovelaceCfg(), null);
assert.equal(walks, 1, 'no dashboard open: one search, not one per question');
now += 2100;
window._casoraLovelaceCfg();
assert.equal(walks, 2, 'after 2 s one more');

const config = { views: [] };
place = { 'ha-panel-lovelace': { isConnected: true, lovelace: { config } } };
assert.equal(window._casoraLovelaceCfg(), config, 'dashboard opened: found at once, without waiting for the next search');
assert.equal(walks, 2);

// The warning sources come in the same natural order although only the hits are sorted.
const alerts = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/55-alerts.js', import.meta.url), 'utf8');
const body = alerts.slice(alerts.indexOf('A.sources = function'), alerts.indexOf('// NINA since'));
assert.ok(!/Object\.keys\(S\)\.sort/.test(body), 'not every entity id of the house is sorted');
assert.match(body, /return out\.sort\(.*numSort\(a\.id, b\.id\)/);
console.log('ok lovelace_config_lookup');
