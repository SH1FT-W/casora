// The alarm popup shows the panel of the tile it was opened from: Studio "Popup alarm panel" (alarm_entity),
// then the tile's own panel, then the default Alarmo id. A template default for alarm_entity hid the middle step.
//   node dev/unit/alarm_popup_eigene_anlage.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
const T = JSON.parse(fs.readFileSync(new URL('../../custom_components/casora/panel/casora-templates.json', import.meta.url), 'utf8')).templates;
const tpl = T.casora_popup_alarm;
const line = JSON.stringify(tpl).match(/const ent = (variables\.alarm_entity[^;]*?'alarm_control_panel\.alarmo');/)[1];
// button-card merges the template variables under the ones the tile sets.
const resolve = (own, entity) => new Function('variables', 'entity', `return ${line};`)({ ...tpl.variables, ...own }, entity);
assert.equal(resolve({}, { entity_id: 'alarm_control_panel.house' }), 'alarm_control_panel.house', 'own panel');
assert.equal(resolve({ alarm_entity: 'alarm_control_panel.picked' }, { entity_id: 'alarm_control_panel.house' }), 'alarm_control_panel.picked', 'Studio field wins');
assert.equal(resolve({}, undefined), 'alarm_control_panel.alarmo', 'neither: Alarmo');
console.log('ok alarm_popup_eigene_anlage');
