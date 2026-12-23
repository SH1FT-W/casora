// Weather station tile and popup (card request 383, scripts/local/56-weather-station.js, casoraWeatherStationFind in
// 00-finder.js): the sensors' roles by what they measure (never the entity id), stations over one device and over a base
// with modules, what is no station, circular means and the arc of the last hour, Beaufort in every unit, rain from every
// kind of counter (daily, yearly, reset, restart, gap, rolling sums), dew point, pressure trend, the three tile states,
// missing sensors, the popup's parts and the Studio wiring. Made-up entities and values only.
//   node dev/unit/weather_station.mjs
import { coreCut } from './lib/core_clock.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, ROOT), 'utf8');
const win = { innerWidth: 1440 };
const box = { window: win, document: { querySelector: () => null }, setTimeout, console, Intl, Date, localStorage: { getItem: () => null }, customElements: { get: () => null }, encodeURIComponent };
vm.createContext(box);
new Function('window', coreCut('// casora-battery:start', '// casora-battery:end'))(win);
vm.runInContext(read('custom_components/casora/scripts/casora-time.js'), box);
for (const f of ['00-finder.js', '56-weather-station.js']) vm.runInContext(read('custom_components/casora/scripts/local/' + f), box);
const W = win._casoraWeatherStation, F = win.casoraWeatherStationFind;
const eq = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), b, msg);
const near = (a, b, d, msg) => assert.ok(a != null && Math.abs(a - b) <= d, `${msg || ''} ${a} ≠ ${b}`);
let n = 0;
const ok = (name) => { n++; console.log('  ok  ' + name); };

// ── A house made of devices: house({ dev: { name, via, …, e: [[own name, state, unit, device_class, extra]] } }) ──────
let k = 0;   // unique over all houses: the module keeps a history per entity
const house = (devs, extra = {}) => {
  const states = {}, entities = {}, devices = {};
  for (const [id, d] of Object.entries(devs)) {
    devices[id] = { id, name: d.name, name_by_user: null, manufacturer: d.maker || 'Demo', model: d.model || 'X', via_device_id: d.via || null, entry_type: d.service ? 'service' : null, area_id: d.area || null };
    for (const [name, state, unit, dc, x] of d.e) {
      const eid = (x && x.id) || `${(x && x.domain) || 'sensor'}.x${++k}`;
      states[eid] = { entity_id: eid, state: String(state), attributes: { friendly_name: name ? `${d.name} ${name}` : d.name, ...(unit ? { unit_of_measurement: unit } : {}), ...(dc ? { device_class: dc } : {}), ...((x && x.sc) ? { state_class: x.sc } : {}) } };
      entities[eid] = { entity_id: eid, device_id: id, platform: d.platform || 'demo', translation_key: (x && x.tk) || null, ...((x && x.cat) ? { entity_category: x.cat } : {}) };
    }
  }
  return { states, entities, devices, areas: {}, config: { time_zone: 'Europe/Berlin', unit_system: {} }, locale: { time_zone: 'server', language: 'de' }, ...extra };
};
const nameOf = (h, id) => (id ? h.states[id].attributes.friendly_name : null);
const TI = { sc: 'total_increasing' };

// One device with everything, in the order of the alphabet so a wrong pick shows (indoor, channel, absolute, daily maximum first).
const FULL = {
  gw: { name: 'GW Demo', platform: 'ecowitt', maker: 'Ecowitt', e: [
    ['24h Rain', 3.2, 'mm', 'precipitation'], ['Absolute Pressure', 990, 'hPa', 'atmospheric_pressure'], ['Daily Rain', 2.1, 'mm', 'precipitation', TI],
    ['Dewpoint', 9.0, '°C', 'temperature'], ['Dewpoint 1', 1, '°C', 'temperature'], ['Event Rain', 0.4, 'mm', 'precipitation', TI], ['Feels like Temperature', 13.1, '°C', 'temperature'],
    ['Hourly Rain', 0, 'mm', 'precipitation'], ['Humidity', 71, '%', 'humidity'], ['Humidity 1', 40, '%', 'humidity'], ['Indoor Humidity', 45, '%', 'humidity'],
    ['Indoor Dewpoint', 10, '°C', 'temperature'], ['Indoor Temperature', 21.5, '°C', 'temperature'], ['Max Daily Gust', 41, 'km/h', 'wind_speed'], ['Monthly Rain', 38.6, 'mm', 'precipitation', TI],
    ['Outdoor Temperature', 14.2, '°C', 'temperature'], ['Rain Rate', 0, 'mm/h', 'precipitation_intensity'], ['Relative Pressure', 1013, 'hPa', 'atmospheric_pressure'],
    ['Solar Lux', 52000, 'lx', 'illuminance'], ['Solar Radiation', 412, 'W/m²', 'irradiance'], ['Temperature 1', 5, '°C', 'temperature'], ['Total Rain', 523.4, 'mm', 'precipitation', TI], ['UV Index', 3, 'UV index'],
    ['WH45 CO2', 600, 'ppm', 'carbon_dioxide'], ['WH90 Battery', 2.8, 'V', 'voltage', { cat: 'diagnostic' }], ['Weekly Rain', 11.4, 'mm', 'precipitation', TI], ['Wind Direction', 225, '°', 'wind_direction'],
    ['Wind Direction 10m Avg', 231, '°', 'wind_direction'], ['Wind Gust', 28, 'km/h', 'wind_speed'], ['Wind Speed', 14, 'km/h', 'wind_speed'], ['Wind Speed 10m Avg', 12, 'km/h', 'wind_speed'], ['Yearly Rain', 410, 'mm', 'precipitation', TI] ] },
};
const full = (o = {}) => { const h = house(FULL); for (const [k, v] of Object.entries(o)) { const id = Object.keys(h.states).find((x) => h.states[x].attributes.friendly_name === 'GW Demo ' + k); h.states[id].state = String(v); } return h; };
const idOf = (h, nm) => Object.keys(h.states).find((x) => h.states[x].attributes.friendly_name === nm);

{
  const h = full(), s = F.all(h);
  assert.equal(s.length, 1);
  const r = F.find(h, s[0].anchor), got = Object.fromEntries(Object.entries(r).filter(([k]) => !/batter|kind/.test(k)).map(([k, v]) => [k, v && nameOf(h, v).replace('GW Demo ', '')]));
  eq(got, { temp: 'Outdoor Temperature', humidity: 'Humidity', dew: 'Dewpoint', feels: 'Feels like Temperature', wind: 'Wind Speed', gust: 'Wind Gust', bearing: 'Wind Direction',
    pressure: 'Relative Pressure', rate: 'Rain Rate', rain: 'Total Rain', rain24: '24h Rain', day: 'Daily Rain', week: 'Weekly Rain', month: 'Monthly Rain', uv: 'UV Index', solar: 'Solar Radiation' });
  assert.equal(r.rain_kind, 'total');
  assert.equal(nameOf(h, s[0].anchor), 'GW Demo Wind Speed');
  ok('one device with every sensor: indoor, channels, absolute pressure, averages and daily maximum stay out');
}
{
  // A base in the living room with modules of its own: the CO2 base is no outdoor air, the wind module finds the rest.
  const h = house({
    base: { name: 'Wohnen', platform: 'netatmo', maker: 'Netatmo', e: [['Temperature', 21, '°C', 'temperature'], ['Humidity', 45, '%', 'humidity'], ['Carbon dioxide', 700, 'ppm', 'carbon_dioxide'], ['Atmospheric pressure', 1009, 'mbar', 'atmospheric_pressure']] },
    out: { name: 'Draußen', via: 'base', platform: 'netatmo', maker: 'Netatmo', e: [['Temperature', 8.4, '°C', 'temperature'], ['Humidity', 80, '%', 'humidity'], ['Battery', 90, '%', 'battery', { cat: 'diagnostic' }]] },
    kid: { name: 'Kinderzimmer', via: 'base', platform: 'netatmo', maker: 'Netatmo', e: [['Temperature', 22, '°C', 'temperature'], ['Carbon dioxide', 800, 'ppm', 'carbon_dioxide']] },
    wind: { name: 'Windmesser', via: 'base', platform: 'netatmo', maker: 'Netatmo', e: [['Gust angle', 190, '°', 'wind_direction', { tk: 'gust_angle' }], ['Gust strength', 30, 'km/h', 'wind_speed', { tk: 'gust_strength' }], ['Wind direction', 200, '°', 'wind_direction'], ['Wind speed', 11, 'km/h', 'wind_speed'], ['Battery', 12, '%', 'battery', { cat: 'diagnostic' }]] },
    rain: { name: 'Regenmesser', via: 'base', platform: 'netatmo', maker: 'Netatmo', e: [['Precipitation', 0.1, 'mm', 'precipitation', { sc: 'measurement' }], ['Precipitation last hour', 0.3, 'mm', 'precipitation', { sc: 'total', tk: 'sum_rain_1' }], ['Precipitation today', 1.2, 'mm', 'precipitation', { sc: 'total_increasing', tk: 'sum_rain_24' }]] },
  });
  const s = F.all(h);
  assert.equal(s.length, 1, 'base and modules are one station');
  const r = F.find(h, s[0].anchor);
  eq(['temp', 'humidity', 'pressure', 'wind', 'gust', 'bearing', 'rain', 'rain24', 'rate'].map((k) => nameOf(h, r[k])),
    ['Draußen Temperature', 'Draußen Humidity', 'Wohnen Atmospheric pressure', 'Windmesser Wind speed', 'Windmesser Gust strength', 'Windmesser Wind direction', 'Regenmesser Precipitation today', null, null]);
  assert.equal(r.rain_kind, 'day');
  assert.equal(r.batteries.length, 2);
  ok('a base with modules is one station; rooms, last hour and the amount per transmission have no role');
}
{
  // Names in other languages, no state_class, letters for the direction, m/s.
  const h = house({ e: { name: 'Stazione', platform: 'mqtt', e: [['Velocità vento', 4.2, 'm/s', 'wind_speed'], ['Raffica', 9.1, 'm/s', 'wind_speed'], ['Direzione vento', 'SW', null, 'wind_direction'],
    ['Temperatura esterna', 12, '°C', 'temperature'], ['Temperatura interna', 22, '°C', 'temperature'], ['Pioggia oggi', 1, 'mm', 'precipitation'], ['Pioggia mensile', 20, 'mm', 'precipitation'], ['Pioggia ieri', 7, 'mm', 'precipitation'], ['Intensità pioggia', 0, 'mm/h', 'precipitation_intensity']] } });
  const r = F.find(h, F.all(h)[0].anchor);
  eq(['wind', 'gust', 'bearing', 'temp', 'day', 'month', 'rain', 'rate'].map((k) => nameOf(h, r[k])),
    ['Stazione Velocità vento', 'Stazione Raffica', 'Stazione Direzione vento', 'Stazione Temperatura esterna', 'Stazione Pioggia oggi', 'Stazione Pioggia mensile', 'Stazione Pioggia mensile', 'Stazione Intensità pioggia']);
  const g = house({ e: { name: 'Garten', platform: 'esphome', e: [['Böengeschwindigkeit', 9, 'km/h', 'wind_speed'], ['Niederschlag Jahr', 300, 'mm', 'precipitation'], ['Regen gestern', 4, 'mm', 'precipitation'], ['Außentemperatur', 5, '°C', 'temperature'], ['Windgeschwindigkeit', 4, 'km/h', 'wind_speed']] } });
  const q = F.find(g, F.all(g)[0].anchor);
  eq(['wind', 'gust', 'temp', 'rain'].map((k) => nameOf(g, q[k])), ['Garten Windgeschwindigkeit', 'Garten Böengeschwindigkeit', 'Garten Außentemperatur', 'Garten Niederschlag Jahr']);
  assert.equal(q.rain_kind, 'year');
  ok('roles in Italian and German');
}
{
  const none = (d, msg, extra) => { const h = house(d, extra); eq(F.all(h), [], msg); };
  none({ a: { name: 'Thermometer', e: [['Temperature', 20, '°C', 'temperature'], ['Humidity', 50, '%', 'humidity'], ['Pressure', 1000, 'hPa', 'atmospheric_pressure']] } }, 'ordinary thermometer');
  none({ a: { name: 'Windwächter', e: [['Wind speed', 3, 'km/h', 'wind_speed']] } }, 'a wind sensor alone');
  none({ a: { name: 'Vorhersage', service: true, e: [['Wind speed', 3, 'km/h', 'wind_speed'], ['Temperature', 20, '°C', 'temperature'], ['Precipitation', 0, 'mm', 'precipitation']] } }, 'forecast service');
  none({ a: { name: 'Wetterdienst', e: [['Wind speed', 3, 'km/h', 'wind_speed'], ['Temperature', 20, '°C', 'temperature'], ['', 'sunny', null, null, { domain: 'weather' }]] } }, 'weather entity');
  none({ a: { name: 'Gebiet', platform: 'netatmo', model: 'Public Weather station', e: [['Wind speed', 3, 'km/h', 'wind_speed'], ['Temperature', 20, '°C', 'temperature']] } }, 'public area average');
  none({ a: { name: 'Markise', e: [['Wind speed', 3, 'km/h', 'wind_speed'], ['Temperature', 20, '°C', 'temperature'], ['', 'open', null, null, { domain: 'cover' }]] } }, 'an awning with a wind sensor');
  none({ a: { name: 'Pumpe', e: [['Wind speed', 3, 'km/h', 'wind_speed'], ['Soil temperature', 9, '°C', 'temperature']] } }, 'only soil temperature');
  const h = house({ hub: { name: 'Bridge', platform: 'hue', maker: 'S', e: [['x', 1]] }, a: { name: 'Windmesser', via: 'hub', platform: 'hue', maker: 'S', e: [['Wind speed', 3, 'km/h', 'wind_speed']] }, b: { name: 'Küche', via: 'hub', platform: 'hue', maker: 'S', e: [['Temperature', 20, '°C', 'temperature']] } });
  eq(F.all(h), [], 'sensors behind a hub are not one station');
  const cloud = house({ a: { name: 'Station', service: true, platform: 'weatherflow_cloud', e: [['Wind speed', 3, 'm/s', 'wind_speed'], ['Temperature', 20, '°C', 'temperature'], ['', 'sunny', null, null, { domain: 'weather' }]] } });
  assert.equal(F.all(cloud).length, 1, 'a station integration may be a service device with a weather entity');
  ok('no station: thermometer, lone wind sensor, forecast, public area, awning, soil, hub');
}

// ── Wind ──────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  assert.equal(W.circMean([350, 10]), 0);
  assert.equal(W.circMean([80, 100]), 90);
  assert.equal(W.circMean([270, 350]), 310);
  assert.equal(W.circMean([0, 180]), null);
  eq(W.arcOf([350, 10, 0]), [350, 370]);
  eq(W.arcOf([200, 250, 225]), [200, 250]);
  const now = Date.UTC(2026, 9, 10, 12), m = 60000;
  eq(W.spread([{ t: now - 70 * m, v: 340 }, { t: now - 30 * m, v: 20 }], now, 10), [340, 380]);
  assert.equal(W.spread([{ t: now - 70 * m, v: 90 }], now, 90), null, 'a steady wind draws no arc');
  assert.equal(W.spread([], now, 90), null);
  // One flutter of two seconds is no turn of the wind.
  const a = W.spread([{ t: now - 70 * m, v: 90 }, { t: now - 30 * m, v: 270 }, { t: now - 30 * m + 2000, v: 100 }], now, 100);
  assert.ok(a[0] >= 89 && a[1] <= 103, String(a));
  ok('circular mean and the arc of the last hour');
}
{
  for (const [v, u, b] of [[0, 'km/h', 0], [0.9, 'km/h', 1], [0.4, 'km/h', 0], [14, 'km/h', 3], [61, 'km/h', 7], [62, 'km/h', 8], [118, 'km/h', 12], [4.2, 'm/s', 3], [17.2, 'm/s', 8], [17.1, 'm/s', 8], [16.9, 'm/s', 7],
    [9, 'mph', 3], [39, 'mph', 8], [38, 'mph', 7], [34, 'kn', 8], [33, 'kn', 7], [10, 'ft/s', 2], [8, 'Beaufort', 8]]) assert.equal(W.beaufort(W.kmh(v, u)), b, v + ' ' + u);
  assert.equal(W.kmh(5, 'furlong'), null);
  eq([0, 22, 23, 90, 225, 338, 359].map((d) => W.dirWord(d)), ['Nord', 'Nord', 'Nordost', 'Ost', 'Südwest', 'Nord', 'Nord']);
  eq([225, 90].map(W.dirAbbr), ['SW', 'O']);
  eq(['SW', 'nne', 'O', '370', '360', 'unknown'].map(W.degrees), [225, 22.5, 90, null, 0, null]);
  ok('Beaufort from km/h, m/s, mph, kn, ft/s and Beaufort; directions from degrees and letters');
}

// ── Air ───────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  near(W.dewPoint(14.2, 71, '°C'), 9.0, 0.1); near(W.dewPoint(57.6, 71, '°F'), 48.2, 0.3); assert.equal(W.dewPoint(14, 0, '°C'), null);
  const now = 1e12, H = 3600000, r = (v, u) => W.pressureTrend([{ t: now - 3 * H, v }], u === 'inHg' ? 29.9 : 1013, u, now);
  eq([r(1015, 'hPa'), r(1013.5, 'hPa'), r(1011, 'mbar'), r(29.95, 'inHg'), r(29.91, 'inHg')], ['down', 'flat', 'up', 'down', 'flat']);
  assert.equal(W.pressureTrend([{ t: now - H, v: 1020 }], 1013, 'hPa', now), null, 'an hour of history is no trend over three');
  eq([0, 3, 6.4, 9, 11].map(W.uvWord), ['Niedrig', 'Mittel', 'Hoch', 'Sehr hoch', 'Extrem']);
  ok('dew point, pressure trend in hPa and inHg, UV words');
}

// ── Rain ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const M = 60000, HH = 3600000;
const sum = (l) => Math.round(l.reduce((a, x) => a + x.mm, 0) * 1000) / 1000;
{
  const rows = (...v) => v.map((x, i) => ({ t: i * HH, v: x }));
  assert.equal(sum(W.increments(rows(100, 100.2, 101, 101))), 1);
  assert.equal(sum(W.increments(rows(5, 5.4, 0, 0.3, 1))), 1.4, 'a daily counter starts over');
  assert.equal(sum(W.increments(rows(5, 0.6, 1))), 1, 'rain in the same step as the fresh start');
  assert.equal(sum(W.increments(rows(100, 99.8, 100, 100.4))), 0.4, 'a small dip is a correction');
  assert.equal(sum(W.increments(rows(100, null, null, 102))), 2, 'unavailable in between');
  assert.equal(sum(W.increments([{ t: 0, v: 523 }, { t: 5 * M, v: 0 }, { t: 6 * M, v: 523.2 }])), 0.2, 'a restart that said 0 is no rain');
  assert.equal(sum(W.increments([{ t: 0, v: 0.3 }, { t: 5 * M, v: 0 }, { t: 400 * M, v: 0.3 }])), 0.3, 'the same small amount the next morning is rain');
  ok('increments of a counter: reset, dip, gap, restart');
}
{
  const hass = house({}), now = Date.UTC(2026, 9, 10, 15, 20);   // 17:20 in Berlin
  const r = W.rain24([{ t: now - 25 * HH, v: 10 }, { t: now - 24.5 * HH, v: 12 }, { t: now - 11 * HH, v: 12.6 }, { t: now - 10 * HH, v: 13.7 }, { t: now - 5 * M, v: 13.9 }], now, hass);
  near(r.total, 1.9, 1e-6, 'what fell before the 24 hours does not count');
  assert.equal(r.whole, true); assert.equal(r.vals.length, 25);
  near(r.vals[24], 0.2, 1e-6); near(r.vals[13] + r.vals[14], 1.7, 1e-6);
  assert.ok(r.starts.slice(1).every((t) => win.casoraWall(t, hass).minute === 0), 'whole hours');
  // A zone with half an hour: the columns still start at its full hours.
  const india = house({}, { config: { time_zone: 'Asia/Kolkata' } });
  assert.ok(W.rain24([{ t: now - 25 * HH, v: 1 }], now, india).starts.slice(1).every((t) => win.casoraWall(t, india).minute === 0));
  const late = W.rain24([{ t: now - 3 * HH, v: 10 }, { t: now - HH, v: 11 }], now, hass);
  assert.equal(late.whole, false); assert.equal(late.vals[10], null); near(late.total, 1, 1e-9);
  const tk = W.rainTicks(r.starts, hass);
  eq(tk.map((x) => x.text), ['18:00', '00:00', '06:00', '12:00', 'Jetzt']);
  ok('24 hours in columns of the Display zone, unknown hours stay empty');
}
{
  // Which number heads the rain plate. history: what the recorder answers for the counter.
  const run = async (h, rows, id, vars) => {
    h.callWS = async (m) => Object.fromEntries(m.entity_ids.map((x) => [x, rows || []]));
    const go = () => W.rainPart(h, W.model(h, id, vars || {}), Date.now());
    go(); await new Promise((r) => setTimeout(r, 5));
    const r = go();
    return [r.value == null ? null : Math.round(r.value * 10) / 10, r.unit ?? null, r.word ?? null, !!r.bars];
  };
  const one = (...e) => house({ a: { name: 'S', e: [['Wind speed', 5, 'km/h', 'wind_speed'], ['Temperature', 5, '°C', 'temperature'], ...e] } });
  const t = Date.now() / 1000, anc = (h) => F.all(h)[0].anchor;
  let h = one(['Rain', 12, 'mm', 'precipitation', TI]);
  eq(await run(h, [{ s: '10', lu: t - 90000 }, { s: '12', lu: t - 7200 }], anc(h)), [2, 'mm', 'letzte 24 Stunden', true]);
  h = one(['Rain last 24 hours', 4.4, 'mm', 'precipitation', { sc: 'measurement' }]);
  eq(await run(h, null, anc(h)), [4.4, 'mm', 'letzte 24 Stunden', false]);
  h = one(['Daily rain', 1.5, 'mm', 'precipitation', TI]);
  eq(await run(h, [], anc(h)), [1.5, 'mm', 'heute', false]);
  h = one(['Rain rate', 0.6, 'mm/h', 'precipitation_intensity']);
  eq(await run(h, null, anc(h)), [0.6, 'mm/h', 'jetzt', false]);
  h = one(['Rain', 0.2, 'mm', 'precipitation', { sc: 'measurement' }]);
  eq(await run(h, null, anc(h)), [null, null, null, false]);
  // A chosen sensor says itself what it counts.
  h = one(['Regen 24h', 6, 'mm', 'precipitation'], ['Regen Jahr', 300, 'mm', 'precipitation', TI]);
  eq(await run(h, [], anc(h), { rain_entity: idOf(h, 'S Regen 24h') }), [6, 'mm', 'letzte 24 Stunden', false]);
  h = one(['Yearly rain', 12.34, 'in', 'precipitation', TI]);
  eq((await run(h, [{ s: '12.34', lu: t - 90000 }], anc(h))).slice(0, 3), [0, 'in', 'letzte 24 Stunden']);
  ok('the head of the rain plate: counter, rolling sum, daily counter, only an intensity, nothing that can be known');
}

// ── Tile ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const windOf = (h, id) => (id in h.states ? id : idOf(h, 'GW Demo Wind Speed'));   // the same sensor in this house
const tile = (h, id, vars) => { const t = W.tile(h.states[windOf(h, id)], h, h.states, vars); return [t.kind, t.full, t.narrow]; };
{
  const id = idOf(full(), 'GW Demo Wind Speed');
  eq(tile(full(), id), ['wind', '14,2° · Wind 14 km/h SW', '14,2°']);
  eq(tile(full({ 'Rain Rate': 1.1, 'Outdoor Temperature': 11.8 }), id), ['rain', 'Regen 1,1 mm/h · 11,8°', '1,1 mm/h']);
  eq(tile(full({ 'Rain Rate': 1.1, 'Wind Gust': 74, 'Outdoor Temperature': 9.4 }), id), ['storm', 'Böen 74 km/h · 9,4°', '74 km/h']);
  eq(tile(full({ 'Wind Gust': 61 }), id)[0], 'wind');
  eq(tile(full({ 'Wind Speed': 0, 'Wind Gust': 0 }), id)[1], '14,2° · Windstill');
  eq(tile(full({ 'Wind Direction': 'unknown' }), id)[1], '14,2° · Wind 14 km/h');
  eq(tile(full({ 'Outdoor Temperature': 'unavailable' }), id)[1], 'Wind 14 km/h SW');
  eq(tile(full({ 'Wind Speed': 'unavailable' }), id)[1], '14,2° · 71 %');
  const h = full(), dead = full(); for (const x of Object.values(dead.states)) x.state = 'unavailable';
  eq(tile(dead, id)[1], 'Nicht verfügbar');
  { const x = windOf(dead, id); eq(W.member(dead.states[x], dead, dead.states, {}), [x]); }
  const half = full({ 'Wind Speed': 'unavailable' });
  { const x = windOf(half, id); assert.notEqual(W.member(half.states[x], half, half.states, {})[0], x, 'one silent sensor does not take the tile offline'); }
  const deco = (u) => decodeURIComponent(u);
  const icon = (x) => W.tile(x.states[windOf(x, id)], x, null, {});
  assert.match(deco(icon(h).icon), /rotate\(45 12 12\)/, 'south-west wind blows to the north-east');
  assert.doesNotMatch(deco(icon(full({ 'Wind Speed': 0 })).icon), /rotate/);
  eq(['wind', 'rain', 'storm'].map((k, i) => icon(full([{}, { 'Rain Rate': 1 }, { 'Wind Gust': 80 }][i])).color.match(/color-(\w+)/)[1]), ['teal', 'blue', 'orange']);
  for (const x of ['undefined', 'NaN', 'null', 'unknown']) for (const o of [{}, { 'Wind Speed': 'unknown' }, { 'Rain Rate': 'unknown' }]) assert.ok(!tile(full(o), id).join(' ').includes(x));
  ok('tile: wind, rain, storm, calm, missing sensors, offline, needle and circle');
}
{
  // Units stay the sensors' own; only the comparison converts.
  const mk = (w, g, u) => house({ a: { name: 'S', e: [['Wind speed', w, u, 'wind_speed'], ['Wind gust', g, u, 'wind_speed'], ['Temperature', 60.1, '°F', 'temperature']] } });
  const run = (h) => tile(h, F.all(h)[0].anchor);
  eq(run(mk(9, 20, 'mph'))[1], '60,1° · Wind 9 mph'); eq(run(mk(9, 39, 'mph')).slice(0, 2), ['storm', 'Böen 39 mph · 60,1°']);
  eq(run(mk(4.2, 9, 'm/s'))[1], '60,1° · Wind 4,2 m/s'); eq(run(mk(4.2, 17.5, 'm/s'))[0], 'storm'); eq(run(mk(8, 33, 'kn'))[0], 'wind'); eq(run(mk(8, 34, 'kn'))[0], 'storm');
  ok('tile in mph, m/s and knots');
}
{
  // Chosen sensors win, also from another device; a station without wind.
  const h = house({ a: { name: 'A', e: [['Rain', 5, 'mm', 'precipitation', TI], ['Humidity', 60, '%', 'humidity']] }, b: { name: 'B', e: [['Wind', 20, 'km/h', 'wind_speed'], ['Temperature', 7, '°C', 'temperature']] } });
  const id = idOf(h, 'A Rain');
  eq(tile(h, id, { wind_entity: idOf(h, 'B Wind'), temp_entity: idOf(h, 'B Temperature') })[1], '7,0° · Wind 20 km/h');
  eq(tile(h, id, { temp_entity: idOf(h, 'B Temperature') })[1], '7,0° · 60 %');
  eq(tile(h, id, { wind_entity: 'sensor.gone' })[1], '60 %');
  ok('Studio fields across devices, no wind sensor');
}

// ── Popup ─────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const calls = [];
  win._casoraUI = { soft: () => true, esc: (x) => String(x).replace(/</g, '&lt;'), label: (t) => `[${t}]`, line: (a, b) => `LINE ${[a].concat(b).join(' · ')}`, group: (r, t) => { calls.push({ t, r }); return `GROUP ${t}`; }, stage: (k, o) => { calls.push(o); return 'STAGE'; } };
  win._casoraSoftKit = { secCard: (w, c) => ({ w, c }), layout: (o) => o };
  win._casoraTempRange = (lo, hi) => ({ min: lo ?? -10, max: hi ?? 35, band: lo == null ? null : [lo, hi] });
  const t = Date.now() / 1000;
  const withHist = (h, map) => { h.callWS = async (m) => { assert.equal(m.type, 'history/history_during_period'); return Object.fromEntries(m.entity_ids.map((x) => [x, map[nameOf(h, x).replace(/^\S+ (Demo )?/, '')] || []])); }; return h; };
  const part = async (h, p, id, vars) => { id = windOf(h, id); const c = { id, vars: vars || {} }; W.sec(p, c, h.states, h, null); await new Promise((r) => setTimeout(r, 5)); calls.length = 0; return W.sec(p, c, h.states, h, null); };
  const h = withHist(full(), { 'Wind Direction': [{ s: '203', lu: t - 4000 }, { s: '252', lu: t - 1800 }], 'Relative Pressure': [{ s: '1016', lu: t - 11400 }], 'Outdoor Temperature': [{ s: '8.1', lu: t - 9 }, { s: '16.4', lu: t - 5 }], 'Solar Radiation': [{ s: '586', lu: t - 50 }, { s: '400', lu: t - 5 }] });
  const id = idOf(h, 'GW Demo Wind Speed');
  assert.equal(await part(h, 'hero', id), 'LINE Schwache Brise · Luftdruck fällt');
  await part(h, 'stage', id);
  const s = calls[0];
  eq([s.caption, s.value, s.unit, s.trend, s.foot], ['Wind', '14', 'km/h', 'Südwest', 'Böen bis 28']);
  eq(s.ring.compass.letters, ['N', 'O', 'S', 'W']); assert.equal(s.ring.compass.from, 225); eq(s.ring.compass.arc.map(Math.round), [203, 252]);
  await part(h, 'readings', id);
  eq(calls[0].r.map((r) => [r.label, r.sub, r.value]), [['Temperatur', 'Heute 8,1° bis 16,4°', '14,2°'], ['Luftfeuchte', 'Taupunkt 9,0°', '71 %'], ['Luftdruck', 'Fällt seit 3 Std.', '1.013 hPa'.replace('.', '')], ['UV-Index', 'Mittel', '3'], ['Sonne', 'Höchstwert heute 586', '412 W/m²']]);
  assert.ok(calls[0].r.every((r) => r.entity), 'every reading opens its history page');
  const html = await part(h, 'rain', id);
  assert.ok(html.includes('11,4') && html.includes('38,6') && html.includes('Woche') && html.includes('Monat'));
  const p = W.popup({ entity_id: id }, h, {});
  assert.deepEqual([p.stage, [...p.right]], ['stage', ['chart', 'rain', 'readings']]);
  eq(p.fields.chart.card.series.map((x) => x.name), ['Temperatur', 'Wind', 'Druck']);
  win.innerWidth = 390;
  eq(W.popup({ entity_id: id }, h, {}).narrowOrder, ['stage', 'rain', 'chart', 'readings']);
  win.innerWidth = 1440;
  // Calm: no direction, no arc.
  const calm = withHist(full({ 'Wind Speed': 0, 'Wind Gust': 0 }), {});
  await part(calm, 'stage', id); assert.equal(calls[0].ring.compass.from, null); assert.equal(calls[0].trend, null); assert.equal(calls[0].ring.compass.arc, null);
  assert.equal((await part(calm, 'hero', id)).startsWith('LINE Windstille'), true);
  // No recorder: only the knob.
  const bare = full(); bare.callWS = async () => { throw new Error('no'); };
  W.sec('stage', { id, vars: { uv_entity: 'sensor.none' } }, bare.states, bare, null);
  // Nothing answers.
  const dead = withHist(full(), {}); for (const x of Object.values(dead.states)) x.state = 'unavailable';
  assert.equal(await part(dead, 'hero', id), 'LINE Nicht verfügbar');
  await part(dead, 'stage', id); eq([calls[0].value, calls[0].state, calls[0].trend], ['–', 'na', 'Nicht verfügbar']);
  await part(dead, 'readings', id); assert.ok(calls[0].r.every((r) => r.value === 'Nicht verfügbar'));
  await part(dead, 'rain', id); assert.equal(calls[0].r[0].value, 'Nicht verfügbar');
  // Without wind the temperature is the stage and no row of its own.
  const nw = withHist(house({ a: { name: 'S', e: [['Rain', 5, 'mm', 'precipitation', TI], ['Temperature', 7, '°C', 'temperature'], ['Humidity', 60, '%', 'humidity']] } }), {}), rid = F.all(nw)[0].anchor;
  await part(nw, 'stage', rid); eq([calls[0].caption, calls[0].value, calls[0].unit, calls[0].ring.temp], ['Temperatur', '7,0', '°C', 'C']);
  await part(nw, 'readings', rid); eq(calls[0].r.map((r) => r.label), ['Luftfeuchte']);
  // Low battery follows the Studio limit (casoraBattery, default 20 %); no reading, no warning.
  const warns = async (state, limit, x) => {
    win.CASORA_NOTIFY_BATTERY = limit;
    const b = withHist(house({ a: { name: 'S', e: [['Rain', 5, 'mm', 'precipitation', TI], ['Temperature', 7, '°C', 'temperature'], ['Humidity', 60, '%', 'humidity'], ['Battery', state, x ? null : '%', 'battery', x]] } }), {});
    await part(b, 'readings', F.all(b)[0].anchor);
    return calls[0].r.filter((r) => r.label === 'Batterie').length;
  };
  assert.equal(await warns(25, 30), 1, '25 % with the limit at 30');
  assert.equal(await warns(21), 0, '21 % at the default limit');
  assert.equal(await warns(20), 1, '20 % at the default limit');
  for (const s of ['unknown', 'unavailable']) assert.equal(await warns(s), 0, s);
  const bin = { domain: 'binary_sensor' };
  assert.equal(await warns('on', undefined, bin), 1, 'binary on');
  for (const s of ['off', 'unavailable']) assert.equal(await warns(s, undefined, bin), 0, 'binary ' + s);
  ok('popup parts: full, calm, offline, without wind');
}

// ── Wiring ────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  assert.match(read('custom_components/casora/scripts/casora-local.js'), /'56-weather-station'/);
  const tpl = JSON.parse(read('dashboards/casora/button_card_templates.json'));
  const vars = tpl.casora_weather_station.variables;
  for (const k of Object.keys(W.FIELDS)) assert.ok(k in vars, k);
  const types = read('custom_components/casora/panel/casora-panel-types.js'), block = types.slice(types.indexOf('id: "casora_weather_station"'), types.indexOf('// Velair (community card, issue #32): a climate Velair'));
  for (const [k, r] of Object.entries(W.FIELDS)) assert.ok(block.includes(`key: "${k}"`) && block.includes(`weatherstation: "${r}"`), k);
  assert.ok(fs.existsSync(new URL('custom_components/casora/assets/icons/weather-station.svg', ROOT)));
  for (const lang of ['en', 'es', 'fr', 'it', 'nb', 'nl', 'pl', 'pt', 'sk']) {
    const ex = JSON.parse(read(`custom_components/casora/translations/dashboard/phrases/${lang}.json`)).exact;
    for (const w of ['Wetterstation', 'Schwache Brise', 'Orkanartiger Sturm', 'Südwest', 'Kompass SW', 'Kompass O', 'Böen', 'Böen bis', 'Windstill', 'Luftdruck fällt', 'Fällt seit 3 Std.', 'Höchstwert heute', 'Diese Stunde', 'Verlauf · 24 Std.']) assert.ok(ex[w], lang + ' ' + w);
  }
  const it = JSON.parse(read('custom_components/casora/translations/dashboard/phrases/it.json')).exact;
  eq(['Kompass SW', 'Kompass O', 'Kompass W'].map((k) => it[k]), ['SO', 'E', 'O']);
  ok('module, templates, Studio fields, symbol, phrases');
}
console.log(n + ' checks ok');
