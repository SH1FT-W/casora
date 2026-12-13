// The alarm popup shows the panel of the tile it was opened from: Studio "Popup alarm panel" (alarm_entity),
// then the tile's own panel, then the default Alarmo id. A template default for alarm_entity hid the middle step.
//   node dev/unit/alarm_popup_eigene_anlage.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_popup_alarm
import fs from 'node:fs';
import assert from 'node:assert/strict';
const T = JSON.parse(fs.readFileSync(new URL('../../custom_components/casora/panel/casora-templates.json', import.meta.url), 'utf8')).templates;
const tpl = T.casora_popup_alarm;
// The popup expression is large and needs the whole UI; cut out the one line that picks the panel (ADR 0019).
const match = JSON.stringify(tpl).match(/const ent = (variables\.alarm_entity[^;]*?'alarm_control_panel\.alarmo');/);
assert.ok(match, 'casora_popup_alarm no longer has the "const ent = variables.alarm_entity ... alarmo" line; update this cut or move the test to a loader that runs the whole expression');
const line = match[1];
// button-card merges the template variables under the ones the tile sets.
const resolve = (own, entity) => new Function('variables', 'entity', `return ${line};`)({ ...tpl.variables, ...own }, entity);
assert.equal(resolve({}, { entity_id: 'alarm_control_panel.house' }), 'alarm_control_panel.house', 'own panel');
assert.equal(resolve({ alarm_entity: 'alarm_control_panel.picked' }, { entity_id: 'alarm_control_panel.house' }), 'alarm_control_panel.picked', 'Studio field wins');
assert.equal(resolve({}, undefined), 'alarm_control_panel.alarmo', 'neither: Alarmo');
console.log('ok alarm_popup_eigene_anlage');
