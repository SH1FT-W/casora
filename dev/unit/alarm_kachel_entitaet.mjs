// A tile without an entity of its own resolves to the default alarm panel (Alarmo) when the house has it,
// otherwise to nothing ("Noch nicht eingerichtet"); a panel set in alarm_entity wins. casora_alarm extends
// casora_popup_alarm, so the variables come from the template chain, as button-card merges them.
//   node dev/unit/alarm_kachel_entitaet.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_alarm
import fs from 'node:fs';
import assert from 'node:assert/strict';
const T = JSON.parse(fs.readFileSync(new URL('../../custom_components/casora/panel/casora-templates.json', import.meta.url), 'utf8')).templates;
const tile = T.casora_alarm;
assert.ok(typeof tile.entity === 'string' && tile.entity.trim().startsWith('[[['), 'template sets a fallback entity');
// Later templates override earlier ones; the tile's own variables override all.
const chain = ['casora_entity', 'casora_popup_alarm'].map((n) => T[n].variables || {});
const run = (own, states) => new Function('variables', 'states', tile.entity.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, ''))(Object.assign({}, ...chain, tile.variables, own), states);
const alarmo = 'alarm_control_panel.alarmo';
assert.equal(run({}, { [alarmo]: { state: 'armed_home' } }), alarmo, 'no alarm_entity, Alarmo exists: Alarmo');
assert.equal(run({}, {}), null, 'no alarm_entity, no Alarmo: nothing');
const own = 'alarm_control_panel.house';
assert.equal(run({ alarm_entity: own }, { [own]: { state: 'disarmed' }, [alarmo]: {} }), own, 'alarm_entity set: that one');
assert.equal(run({ alarm_entity: own }, { [alarmo]: {} }), null, 'alarm_entity set but missing: nothing');
console.log('ok alarm_kachel_entitaet');
