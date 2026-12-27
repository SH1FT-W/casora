// What a module shows as „seit …“ for something that began at `ts` (ISO string). The caller loads the module on
// `window`; each call brings its own small house and popup kit.
const withKit = (window, kit, run) => {
  const own = window._casoraUI;
  window._casoraUI = kit;
  try { run(); } finally { window._casoraUI = own; }
};

// The open door's row in the fridge popup (00-finder.js and 30-fridge.js).
export function fridgeDoorSince(window, ts) {
  const st = (state, attributes = {}) => ({ state, attributes, last_changed: ts });
  const states = { 'sensor.x1': st('7', { device_class: 'temperature', unit_of_measurement: '°C' }), 'binary_sensor.x2': st('on', { device_class: 'door' }) };
  const entities = { 'sensor.x1': { entity_id: 'sensor.x1', platform: 'liebherr', device_id: 'd1', translation_key: 'top_zone' } };
  const hass = { states, entities, devices: { d1: { id: 'd1', name: 'Fridge A' } }, areas: {} };
  const K = window._casoraFridge;
  let text;
  withKit(window, { group: (rows) => { text = rows[0].sub; return ''; } },
    () => K.sec('doors', K.find(hass, 'sensor.x1', { entity_door: 'binary_sensor.x2' }), states, hass));
  return text;
}

// The row of an online network device in the soft design (05-weich-mehr.js): „Online seit …“.
export function uptimeLine(window, ts) {
  const states = { 'sensor.x3': { state: 'connected', attributes: {} }, 'sensor.x4': { state: ts, attributes: {} } };
  const C = { devices: [{ label: 'Device A', state: 'sensor.x3', uptime: 'sensor.x4' }], locks: [], tp: [], latency: [], wlans: [], acts: [] };
  let text;
  withKit(window, { group: (rows) => { text = rows[0].sub[0]; return ''; }, more: () => '' },
    () => window._casoraSoftNet.sec('more', C, states, { states }));
  return text;
}
