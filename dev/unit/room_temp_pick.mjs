// @deckt: custom_components/casora/panel/casora-panel-basis.js#fillBadges
// The room setup suggests the room's own thermometer for the climate badge (temp_sensor_1), judged by HA's own
// fields (translation_key, device, the device's other entities), not by words: room names are free text and
// match no word list. The humidity suggestion is unchanged.
//   node dev/unit/room_temp_pick.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
window.__casoraPanelInternals = { TILE_TYPES: [], clone: (x) => JSON.parse(JSON.stringify(x)) };
new Function(fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel-basis.js', import.meta.url), 'utf8'))();
const B = window.casoraBasis;

// The mock has six areas (Keller, Dachboden, Waschküche, Garage, Garten, Mischraum). The seventh case (a helper
// without a device that passes) runs in a second house, in the area Keller.
const rooms = ['Mischraum', 'Keller', 'Garage', 'Waschküche', 'Dachboden', 'Garten'];
const house = (names) => {
  const x = { states: {}, entities: {}, devices: {}, areas: {} };
  names.forEach((r) => { x.areas[r] = { area_id: r, name: r }; });
  return x;
};
let h = house(rooms);
const add = (eid, state, dc, area, device, translation_key = null) => {
  h.entities[eid] = { entity_id: eid, device_id: device, area_id: device ? null : area, platform: 'demo', translation_key };
  h.states[eid] = { entity_id: eid, state, attributes: dc ? { device_class: dc, friendly_name: eid.split('.')[1] } : { friendly_name: eid.split('.')[1] } };
  if (device) h.devices[device] = { id: device, area_id: area, name: device };
};
// Mischraum: a dew point (device with humidity) comes first, then a Tuya-style thermometer with translation_key "temperature".
add('sensor.testmisch_taupunkt', '9', 'temperature', 'Mischraum', 'dev_test_wetter', 'dew_point');
add('sensor.testwetter_feuchte', '60', 'humidity', 'Mischraum', 'dev_test_wetter');
add('sensor.testmisch_thermometer', '21', 'temperature', 'Mischraum', 'dev_test_messer', 'temperature');
add('sensor.testmisch_messer_feuchte', '48', 'humidity', 'Mischraum', 'dev_test_messer');
// Keller: a gateway with a climate entity and several temperature sensors (set point first), no room thermometer.
add('sensor.testkessel_sollwert', '60', 'temperature', 'Keller', 'dev_test_tor');
add('sensor.testkessel_vorlauf', '55', 'temperature', 'Keller', 'dev_test_tor');
add('sensor.testkessel_ruecklauf', '45', 'temperature', 'Keller', 'dev_test_tor');
add('climate.testkessel_tor', 'heat', null, 'Keller', 'dev_test_tor');
add('sensor.testkessel_feuchte', '40', 'humidity', 'Keller', null);
// Garage: a motion sensor that also measures light and temperature (its LED switch is a config entity).
add('sensor.testmelder_temperatur', '10', 'temperature', 'Garage', 'dev_test_melder');
add('binary_sensor.testmelder_bewegung', 'off', 'motion', 'Garage', 'dev_test_melder');
add('sensor.testmelder_helligkeit', '30', 'illuminance', 'Garage', 'dev_test_melder');
add('switch.testmelder_led', 'on', null, 'Garage', 'dev_test_melder');
h.entities['switch.testmelder_led'].entity_category = 'config';
// Waschküche: an appliance's boiler temperature (it can be switched), and a plug's own temperature.
add('sensor.testkaffee_boiler', '92', 'temperature', 'Waschküche', 'dev_test_kaffee');
add('switch.testkaffee', 'on', null, 'Waschküche', 'dev_test_kaffee');
add('sensor.teststecker_temperatur', '38', 'temperature', 'Waschküche', 'dev_test_stecker');
add('sensor.teststecker_leistung', '12', 'power', 'Waschküche', 'dev_test_stecker');
// Dachboden: a radiator valve's only temperature sensor.
add('sensor.testdach_ventil', '19.5', 'temperature', 'Dachboden', 'dev_test_ventil');
add('climate.testdach_ventil', 'heat', null, 'Dachboden', 'dev_test_ventil');
// Garten: a helper without a device.
add('sensor.testgarten_mittel', '20', 'temperature', 'Garten', null);

const tabs = rooms.map((name) => ({ name, vars: {} }));
B.fillBadges(h, [{ name: 'Home', home: true, vars: {} }, ...tabs]);
const v = (name) => tabs.find((t) => t.name === name).vars;
const want = {
  Mischraum: 'sensor.testmisch_thermometer', Keller: undefined, Garage: 'sensor.testmelder_temperatur', Waschküche: undefined,
  Dachboden: 'sensor.testdach_ventil', Garten: 'sensor.testgarten_mittel',
};
for (const [room, id] of Object.entries(want)) {
  assert.equal(v(room).temp_sensor_1, id, room + ' temperature suggestion');
  console.log('ok', room, id || '(none)');
}
// A template helper without a device also passes (known limit, pinned here), in its own house.
h = house(['Keller']);
add('sensor.testkeller_vorlage', '5', 'temperature', 'Keller', null);
const tabs2 = [{ name: 'Keller', vars: {} }];
B.fillBadges(h, [{ name: 'Home', home: true, vars: {} }, ...tabs2]);
assert.equal(tabs2[0].vars.temp_sensor_1, 'sensor.testkeller_vorlage', 'Keller template helper temperature suggestion');
console.log('ok Keller template helper sensor.testkeller_vorlage');
// A plain thermometer (temperature and battery, no humidity) is suggested.
h = house(['Keller']);
add('sensor.testfuehler_temperatur', '17', 'temperature', 'Keller', 'dev_test_fuehler');
add('sensor.testfuehler_batterie', '80', 'battery', 'Keller', 'dev_test_fuehler');
const tabs3 = [{ name: 'Keller', vars: {} }];
B.fillBadges(h, [{ name: 'Home', home: true, vars: {} }, ...tabs3]);
assert.equal(tabs3[0].vars.temp_sensor_1, 'sensor.testfuehler_temperatur', 'plain thermometer');
console.log('ok plain thermometer');
// Humidity suggestion unchanged.
assert.equal(v('Mischraum').humidity_sensor, 'sensor.testwetter_feuchte', 'Mischraum humidity');
assert.equal(v('Keller').humidity_sensor, 'sensor.testkessel_feuchte', 'Keller humidity');
console.log('ok humidity unchanged');
