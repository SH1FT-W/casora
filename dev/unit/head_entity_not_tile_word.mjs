// A page that speaks for its own entity (cfg.head_entity, e.g. the measure page of a plug's energy sensor) never shows
// the state word of the tile that opened the popup („Aus“ of the plug) in its head when that entity has no word and no
// change since HA's start. The tile's own entity still falls back to its tile's word.
//   node dev/unit/head_entity_not_tile_word.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const i = src.indexOf('_headFallback(again) {');
assert.ok(i > 0, 'head fallback found');
const body = src.slice(i, src.search(/\n\s*\/\/[^\n]*\n\s*_tileWord\(\) \{/));
const methods = new Function('return {' + body + '};')();

const plug = { entity_id: 'switch.plug', state: 'off', attributes: {} };
const energy = { entity_id: 'sensor.plug_energy', state: '12.3',
  attributes: { device_class: 'energy', unit_of_measurement: 'kWh', state_class: 'total_increasing' } };
globalThis.document = { querySelector: () => ({ hass: { states: { 'switch.plug': plug, 'sensor.plug_energy': energy } } }) };
globalThis.window = {
  casoraEsc: (t) => String(t),
  casoraStateWord: (h, cur) => (cur.entity_id === 'sensor.plug_energy' ? null : null),
};
globalThis.setTimeout = () => 0;

function run(headEntity) {
  const status = { innerHTML: '', hidden: true };
  const self = Object.assign({}, methods, {
    _headerStatus: status,
    hasAttribute: (a) => a === 'soft',
    _ringSrc: { _stateObj: plug },
    _cfgHeadEntity: headEntity,
    _dedupeHead() {},
    _sinceText: () => '',          // no change since HA's start
    _tileWord: () => 'Aus',        // what the plug's tile says
    _headCur(h) { const id = this._cfgHeadEntity || this._ringSrc._stateObj.entity_id; return h.states[id]; },
  });
  self._headFallback(true);
  return status;
}

const page = run('sensor.plug_energy');
assert.ok(!/Aus/.test(page.innerHTML), 'the energy page head does not show the plug tile\'s „Aus“: ' + page.innerHTML);
console.log('ok head_entity_not_tile_word (own entity)');

const tile = run(undefined);
assert.equal(tile.innerHTML, '<b>Aus</b>', 'the tile\'s own popup keeps its tile word');
assert.equal(tile.hidden, false);
console.log('ok head_entity_not_tile_word (tile entity)');
