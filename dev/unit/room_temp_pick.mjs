// @deckt: custom_components/casora/panel/casora-panel-basis.js#fillBadges
// The room setup suggests the room's own thermometer for the climate badge (temp_sensor_1), judged by HA's own
// fields (translation_key, device, the device's other entities), not by words: room names here are Dutch and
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

const rooms = ['Zitkamer', 'Ketelhok', 'Werkplek', 'Bijkeuken', 'Logeerkamer', 'Gang', 'Schuur'];
const h = { states: {}, entities: {}, devices: {}, areas: {} };
rooms.forEach((r) => { h.areas[r] = { area_id: r, name: r }; });
const add = (eid, state, dc, area, device, translation_key = null) => {
  h.entities[eid] = { entity_id: eid, device_id: device, area_id: device ? null : area, platform: 'demo', translation_key };
  h.states[eid] = { entity_id: eid, state, attributes: dc ? { device_class: dc, friendly_name: eid.split('.')[1] } : { friendly_name: eid.split('.')[1] } };
  if (device) h.devices[device] = { id: device, area_id: area, name: device };
};
// Zitkamer: a dew point (device with humidity) comes first, then a Tuya-style thermometer with translation_key "temperature".
add('sensor.zit_dauwpunt', '9', 'temperature', 'Zitkamer', 'weer', 'dew_point');
add('sensor.weer_vocht', '60', 'humidity', 'Zitkamer', 'weer');
add('sensor.zit_thermometer', '21', 'temperature', 'Zitkamer', 'meter', 'temperature');
add('sensor.zit_meter_vocht', '48', 'humidity', 'Zitkamer', 'meter');
// Ketelhok: a gateway with a climate entity and several temperature sensors (set point first), no room thermometer.
add('sensor.ketel_instelwaarde', '60', 'temperature', 'Ketelhok', 'poort');
add('sensor.ketel_aanvoer', '55', 'temperature', 'Ketelhok', 'poort');
add('sensor.ketel_retour', '45', 'temperature', 'Ketelhok', 'poort');
add('climate.ketel_poort', 'heat', null, 'Ketelhok', 'poort');
add('sensor.ketel_vocht', '40', 'humidity', 'Ketelhok', null);
// Werkplek: a template on its own device without humidity.
add('sensor.werk_verschil', '10', 'temperature', 'Werkplek', 'sjabloon');
// Bijkeuken: an appliance's boiler temperature.
add('sensor.koffie_boiler', '92', 'temperature', 'Bijkeuken', 'koffie');
// Logeerkamer: a radiator valve's only temperature sensor.
add('sensor.logeer_kraan', '19.5', 'temperature', 'Logeerkamer', 'kraan');
add('climate.logeer_kraan', 'heat', null, 'Logeerkamer', 'kraan');
// Gang: a helper without a device.
add('sensor.gang_gemiddeld', '20', 'temperature', 'Gang', null);
// Schuur: a template helper without a device also passes (known limit, pinned here).
add('sensor.schuur_sjabloon', '5', 'temperature', 'Schuur', null);

const tabs = rooms.map((name) => ({ name, vars: {} }));
B.fillBadges(h, [{ name: 'Home', home: true, vars: {} }, ...tabs]);
const v = (name) => tabs.find((t) => t.name === name).vars;
const want = {
  Zitkamer: 'sensor.zit_thermometer', Ketelhok: undefined, Werkplek: undefined, Bijkeuken: undefined,
  Logeerkamer: 'sensor.logeer_kraan', Gang: 'sensor.gang_gemiddeld', Schuur: 'sensor.schuur_sjabloon',
};
for (const [room, id] of Object.entries(want)) {
  assert.equal(v(room).temp_sensor_1, id, room + ' temperature suggestion');
  console.log('ok', room, id || '(none)');
}
// Humidity suggestion unchanged.
assert.equal(v('Zitkamer').humidity_sensor, 'sensor.weer_vocht', 'Zitkamer humidity');
assert.equal(v('Ketelhok').humidity_sensor, 'sensor.ketel_vocht', 'Ketelhok humidity');
console.log('ok humidity unchanged');
