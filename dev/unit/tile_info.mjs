// @deckt: custom_components/casora/scripts/casora-core.js#casoraTileInfo,casoraTurnHtml,_casoraTileInfoOf custom_components/casora/scripts/local/02-devices.js#L.face,L.tileHtml,D.tileHtml,D.tile
// "Details on running tiles" (tile_info, after #425): one line that takes turns (default), several lines, or the state
// only; for the dashboard and per tile. Paused or in need of help, the state stands still.
//   node dev/unit/tile_info.mjs
import fs from 'node:fs';
import { loadSaverClock } from './lib/core_clock.mjs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const core = read('custom_components/casora/scripts/casora-core.js');
const src = read('custom_components/casora/scripts/local/02-devices.js');
const finder = read('custom_components/casora/scripts/local/00-finder.js');
const hass = { entities: {}, devices: {}, states: {}, areas: {} };
globalThis.window = globalThis;
globalThis.document = { querySelector: (s) => (s === 'home-assistant' ? { hass } : null), querySelectorAll: () => [], addEventListener() {}, head: { appendChild() {} }, createElement: () => ({ style: {} }) };
globalThis.addEventListener = () => {};
loadSaverClock(globalThis, { document });
globalThis.casoraTimeZone = () => 'Europe/Berlin';
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null, define() {} };
const block = (from, start) => { const a = from.indexOf(start), b = from.indexOf('\n})();', a); assert.ok(a > 0 && b > a, 'block found: ' + start); new Function('setTimeout', from.slice(a, b + 6))(() => {}); };
block(core, '(function () {\n  if (window._casoraHoldWatch) return;');
block(finder, '(function () {\n  if (window.casoraLaundryFind) return;');
block(src, '(function () {\n  if (window._casoraLaundry) return;');
block(src, '(function () {\n  if (window._casoraDish || !window._casoraLaundry) return;');
const t0 = core.indexOf('window.casoraTurnHtml = function'), t1 = core.indexOf('\n    };', t0);
new Function(core.slice(t0, t1 + 7))();

// The dashboard's choice, desktop and phone shell.
const of = (v) => window._casoraTileInfoOf({ views: [{ cards: [{ template: 'casora_room', variables: { tile_info: v } }] }] });
assert.deepEqual([undefined, '', 'nonsense', 'lines', 'one'].map(of), ['turn', 'turn', 'turn', 'lines', 'one']);
assert.equal(window._casoraTileInfoOf({ views: [{ cards: [{ type: 'x', cards: [{ template: ['casora_mobile_bg'], variables: { tile_info: 'one' } }] }] }] }), 'one', 'phone layout');
const tpl = JSON.parse(read('dashboards/casora/button_card_templates.json'));
for (const t of ['casora_room', 'casora_mobile_bg', 'casora_waschmaschine', 'casora_trockner', 'casora_geschirrspueler']) assert.ok('tile_info' in tpl[t].variables, t + ' declares tile_info');

const fit = (t) => '<b>' + t + '</b>';
const wm = { entity_id: 'sensor.wm', state: 'running', attributes: {} };
const st = { 'sensor.wm': wm, 'sensor.rest': { entity_id: 'sensor.rest', state: '35', attributes: { unit_of_measurement: 'min' } } };
Object.assign(hass.states, st);
const V = (own) => ({ appliance_state: 'sensor.wm', appliance_remaining: 'sensor.rest', tile_info: own });
for (const [name, M] of [['washer', window._casoraLaundry], ['dishwasher', window._casoraDish]]) {
  const html = (own) => M.tileHtml(wm, V(own), st, hass, fit);
  const turns = (h) => (h.match(/casora-turn-i/g) || []).length;
  wm.state = 'running'; window._casoraTileInfo = 'turn';
  assert.equal(turns(html()), 3, name + ': state, time left and end take turns');
  assert.match(html(), /^<casora-turn.*<b>Läuft<\/b>.*35 Min\. übrig.*Fertig um/);
  assert.equal(html('one'), '<b>Läuft</b>', name + ': the tile\'s own choice wins');
  assert.match(html('lines'), /^<b>Läuft<\/b><span class="casora-tile-run".*35 Min\. übrig/);
  window._casoraTileInfo = 'one';
  assert.equal(html(), '<b>Läuft</b>', name + ': the dashboard\'s choice');
  assert.equal(turns(html('turn')), 3);
  window._casoraTileInfo = 'turn';
  for (const [s, word] of [['paused', 'Pausiert'], ['actionrequired', 'Eingriff nötig']]) { wm.state = s; assert.equal(html(), '<b>' + word + '</b>', name + ' ' + s + ': stands still'); }
  wm.state = 'off'; assert.equal(html(), '<b>Aus</b>', name + ' at rest: one line');
}
// The dishwasher shows its phase while it runs, but never instead of a call for help.
st['sensor.ph'] = { entity_id: 'sensor.ph', state: 'drying', attributes: {} };
const P = { ...V(), entity_phase: 'sensor.ph' };
wm.state = 'run'; const ran = window._casoraDish.tile(wm, P, st, hass);
wm.state = 'actionrequired'; assert.equal(window._casoraDish.tile(wm, P, st, hass), 'Eingriff nötig');
assert.notEqual(ran, 'Läuft', 'the phase reaches the tile, or this check proves nothing');
console.log('tile_info: ok');
