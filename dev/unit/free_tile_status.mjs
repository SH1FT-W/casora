// Universal tile, #337: the large status in the popup can be switched off, and a text of one's own stands for „Seit 8 Min.“
// ({time} inserts the time). Without the settings everything as before; the popup is never left empty.
// @deckt: custom_components/casora/scripts/local/28-free-tile.js#cfg,plan,popup,sec
//   node dev/unit/free_tile_status.mjs
import assert from 'node:assert/strict';
import { freeTileEnv, stubKit, stubUI } from './lib/free_tile_env.mjs';

const { F, states, hass } = freeTileEnv();
stubKit();
const UI = stubUI();
UI.v3 = () => true;
const seen = [];
UI.stage = (t, o) => { seen.push(o); return ''; };
const pump = states['switch.qa_pumpe'];
const sec = (part, st, vars) => F.sec(part, F.plan(st, states, hass, vars), states, hass);
const under = (vars) => { seen.length = 0; sec('stage', pump, vars); return seen[0].facts.map((x) => x.value).join('|'); };

assert.match(under({}), /^(Seit|Zuletzt) /, 'default: since when');
assert.equal(under({ free_since: ' Gartenpumpe ' }), 'Gartenpumpe');
assert.match(under({ free_since: 'Läuft seit {time}' }), /^Läuft seit (gerade eben|\d+ (Min\.|Std\.|Tag|Tagen))$/);
assert.equal(under({ free_since: '$& {time}' }).startsWith('$& '), true, 'taken literally');

const fields = (vars) => Object.keys(F.popup(pump, states, hass, vars).fields).filter((k) => F.popup(pump, states, hass, vars).fields[k]);
assert.ok(fields({ free_values: ['sensor.qa_temp'] }).includes('stage'), 'default: the stage');
assert.ok(!fields({ free_values: ['sensor.qa_temp'], free_status: false }).includes('stage'), 'switched off');
assert.ok(fields({ free_status: false }).includes('stage'), 'nothing else in the popup: the stage stays');
assert.equal(sec('line', pump, { free_status: false, free_since: 'Gartenpumpe' }), '<line>An|Gartenpumpe</line>', 'the head says it all');
assert.equal(sec('line', states['sensor.qa_prozent'], { free_status: false }), '<line>62 %|</line>', 'no wheel: the value in the head');
console.log('free_tile_status: ok');
