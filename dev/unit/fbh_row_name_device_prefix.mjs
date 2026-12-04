// @deckt: custom_components/casora/scripts/local/03-popups.js#F.info,custom_components/casora/scripts/casora-core.js#casoraEntityName
// Since HA 2026.11 a user-given entity name carries the device's name in front of it in friendly_name
// ("Flur" + "Fußbodenheizung Flur" → "Flur Fußbodenheizung Flur"). The heating popup's room rows showed that whole
// text; they show the entity's own part again, without the leading kind word ("Flur").
//   node dev/unit/fbh_row_name_device_prefix.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/03-popups.js', import.meta.url), 'utf8');
const a = src.indexOf('(function () {\n  if (window._casoraFbh) return;');
const b = src.indexOf('\n})();', a);
const w = { addEventListener() {}, _casoraUI: { row: {}, tokens: {} } };
const doc = { querySelector: () => ({ hass: { config: { unit_system: { temperature: '°C' } } } }) };
// The shared name helper (casora-core.js): F.info takes the entity's own name from it.
const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const ca = core.indexOf('// casora-entity-name:begin'), cb = core.indexOf('// casora-entity-name:end');
assert.ok(ca > 0 && cb > ca, 'helper block exists');
new Function('window', 'document', core.slice(ca, cb))(w, doc);
new Function('window', 'document', src.slice(a, b + 6))(w, doc);
const F = w._casoraFbh;
const st = (n) => ({ state: 'heat', attributes: { friendly_name: n } });
const states = {
  'climate.flur': st('Flur Fußbodenheizung Flur'),          // HA 2026.11+: device + user name
  'climate.hwr': st('Hauswirtschaftsraum Fußbodenheizung HWR'),
  'climate.alt': st('Fußbodenheizung Büro'),                // up to HA 2026.10: user name alone
  'climate.bad': st('Heizkörper Bad'),                      // no device prefix, no kind word
  'climate.main': st('Wohnzimmer'),                         // device's main entity: the device name alone
  'climate.other': st('Flur Thermostat'),                   // registry name is not the tail: left alone
};
const hass = {
  entities: {
    'climate.flur': { device_id: 'd1', name: 'Fußbodenheizung Flur' },
    'climate.hwr': { device_id: 'd2', name: 'Fußbodenheizung HWR' },
    'climate.alt': { device_id: 'd3', name: 'Fußbodenheizung Büro' },
    'climate.bad': { device_id: 'd4', name: 'Heizkörper Bad' },
    'climate.main': { device_id: 'd5' },
    'climate.other': { device_id: 'd1', name: 'Regler' },
  },
  devices: { d1: { name: 'Flur' }, d2: { name: 'Bosch 7', name_by_user: 'Hauswirtschaftsraum' }, d3: { name: 'Büro' }, d4: { name: 'Bad' }, d5: { name: 'Wohnzimmer' } },
};
const name = (id) => F.info(id, states, hass).name;
assert.equal(name('climate.flur'), 'Flur');
assert.equal(name('climate.hwr'), 'HWR', 'name_by_user is the device name HA puts in front');
assert.equal(name('climate.alt'), 'Büro');
assert.equal(name('climate.bad'), 'Heizkörper Bad');
assert.equal(name('climate.main'), 'Wohnzimmer');
assert.equal(name('climate.other'), 'Flur Thermostat');
assert.equal(F.info('climate.flur', states, null).name, 'Flur Fußbodenheizung Flur', 'without the registry: unchanged');
console.log('ok fbh_row_name_device_prefix');
