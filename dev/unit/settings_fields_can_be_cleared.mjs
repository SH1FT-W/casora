// #501: a settings field with one slot (waste calendar, "your turn" sensor, mailbox, volume, the automatic fields) could
// not be emptied once something was picked. They pass clearable to _combo, which shows the ×.
//   node dev/unit/settings_fields_can_be_cleared.mjs
// @deckt: custom_components/casora/panel/casora-panel-personal.js custom_components/casora/panel/casora-panel-settings.js
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/panel/' + p, import.meta.url), 'utf8');
const personal = read('casora-panel-personal.js');
assert.match(personal, /const CLEAR = \{ clearable: true \};/);
// The call from its start to its balanced end.
const call = (start) => {
  const i = personal.indexOf(start);
  assert.ok(i >= 0, start + ' found');
  let depth = 0;
  for (let k = personal.indexOf('(', i); k < personal.length; k++) {
    if (personal[k] === '(') depth++;
    else if (personal[k] === ')' && !--depth) return personal.slice(i, k + 1);
  }
};
['ent(S.waste.calendar', 'ent(S.waste.duty_entity', 'ent(S.notify.mail', 'ent(c.volume_entity'].forEach((s) =>
  assert.match(call(s), /, CLEAR\)$/, s + ' …) can be emptied'));
// Any new single field must have a × as well: a picker outside a row with its own delete button.
assert.deepEqual([...personal.matchAll(/ent\((S\.[a-z_.]+),/g)].map((m) => m[1]).filter((f) => !/, CLEAR\)$/.test(call('ent(' + f))), [], 'single fields without ×');
assert.match(read('casora-panel-settings.js'), /const entPick = [\s\S]{0,500}?\{ clearable: true \}\)/, 'automatic fields go back to automatic');
// An emptied field leaves the stored settings (prune), so the automatic choice applies again.
const window = {}, customElements = { whenDefined: () => ({ then() {} }), get: () => null };
new Function('window', 'customElements', 'document', personal)(window, customElements, {});
assert.deepEqual(window.casoraPersonal.prune({ waste: { calendar: '', duty_entity: '', sensors: { 'sensor.bio': 'Bio' } } }), { waste: { sensors: { 'sensor.bio': 'Bio' } } });
assert.equal(window.casoraPersonal.prune({ waste: { calendar: '' } }), undefined, 'the last value gone: the section goes too');
console.log('ok settings_fields_can_be_cleared');
