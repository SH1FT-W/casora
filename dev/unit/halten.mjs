// Halten-Schnellmenü (22-halten.js) ohne HA: Hauptaktion, Schnellbedienung, Zeitschalter, Zeilen je Gerät.
// @deckt: custom_components/casora/scripts/local/22-halten.js#H.model,buildMenu,modelFor,onHold,extras,isViewOnly,viewPopup custom_components/casora/scripts/local/03-popups.js#ctPresets,ctNearest custom_components/casora/scripts/local/23-frigate.js#F.hold custom_components/casora/scripts/local/24-klingel.js#KL.hold,KL.listen
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadLightPopup } from './lib/light_popup_env.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';
globalThis.window = globalThis;
loadSaverClock(window);
globalThis.document = { querySelector: () => null, addEventListener: () => {} };
globalThis.addEventListener = () => {};
globalThis.casoraLocale = () => 'de-DE'; // Uhrzeit nicht von der Systemsprache abhängig (GitHub läuft auf Englisch)
globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'soft' });
// The light popup's presets (the hold menu's Lichtfarbe), then the hold menu.
loadLightPopup();
let action;
globalThis.addEventListener = (type, fn) => { if (type === 'action') action = fn; };
new Function(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/22-halten.js', import.meta.url), 'utf8'))();
const H = window._casoraHold;
const st = (id, state, attributes) => ({ entity_id: id, state, attributes: attributes || {} });
const keys = (m) => m.rows.map((r) => r.key).join(',');

// The popup policy can match the tile itself or another tile for the same device.
window.casoraViewOnly = x => x?.variables?.view_only === true || x === 'light.shared';
const view = { config: { variables: { view_only: true } }, timers: {}, admin: true, device: true };
for (const device of [
  st('light.a', 'on', { supported_color_modes: ['brightness'] }),
  st('cover.a', 'closed', { supported_features: 15 }),
  st('climate.a', 'heat', { temperature: 20, supported_features: 385 }),
  st('media_player.a', 'playing', { supported_features: 269 }),
  st('lock.a', 'locked', { supported_features: 1 }),
]) {
  const menu = H.model(device, view);
  assert.deepEqual([menu.main, menu.quick, menu.timer, menu.acts], [null, [], null, []], device.entity_id);
  assert.equal(keys(menu), 'popup,history,device,edit');
}
for (const variables of [{}, { confirm_toggle: true }]) {
  const options = { ...view, config: { variables }, extra: [{ key: 'act', svc: 'button.press' }] };
  const attrs = { supported_color_modes: ['brightness'] };
  const shared = H.model(st('light.shared', 'off', attrs), options);
  assert.deepEqual([shared.main, shared.quick, shared.timer, shared.acts, keys(shared)],
    [null, [], null, [], 'popup,history,device,edit']);
  const other = H.model(st('light.other', 'off', attrs), options);
  assert.deepEqual([other.main.svc, other.quick.map(q => q.label), other.timer.mode, other.acts, keys(other)],
    ['homeassistant.turn_on', ['Helligkeit'], 'on', options.extra, 'popup,history,device,edit']);
}

// Licht an, dimmbar mit Farbtemperatur: Ausschalten, Helligkeit (50 % gewählt), Lichtfarbe, Zeitschalter „Aus in“.
let m = H.model(st('light.a', 'on', { supported_color_modes: ['color_temp'], brightness: 128, color_mode: 'color_temp',
  color_temp_kelvin: 2700, min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500 }), { admin: true, device: true, timers: {} });
assert.equal(m.main.t, 'Ausschalten');
assert.equal(m.quick[0].label, 'Helligkeit');
assert.deepEqual(m.quick[0].items.map((x) => !!x.on), [false, true, false]);
assert.equal(m.quick[1].items[0].on, true, 'Warm gewählt');
assert.equal(m.quick[0].value, ' · 50 %', 'aktueller Wert an der Überschrift');
assert.equal(m.timer.label, 'Ausschalten in');
assert.equal(keys(m), 'popup,history,device,edit');
assert.equal(keys(H.model(st('light.a', 'on'), { admin: true, device: true, tapPopup: true })), 'history,device,edit', 'Tippen öffnet schon das Popup: keine Zeile Details');
assert.equal(keys(H.model(st('light.a', 'on'), { admin: false, device: true, tapPopup: true })), 'history', 'Gerät und Bearbeiten nur für Admins');
assert.equal(H.worth(m), true);

// Licht nur an/aus: keine Helligkeit; aus → „An für“; ohne Casora-Zeitschalter-Sensor kein Zeitschalter.
m = H.model(st('light.c', 'off', { supported_color_modes: ['color_temp'] }), { timers: {} });
assert.deepEqual(m.quick.map((q) => q.label), ['Helligkeit'], 'aus: keine Lichtfarbe');
m = H.model(st('light.b', 'off', { supported_color_modes: ['onoff'] }), { timers: {} });
assert.equal(m.main.t, 'Einschalten');
assert.equal(m.quick.length, 0);
assert.equal(m.timer.label, 'Einschalten für');
assert.equal(H.model(st('light.b', 'off', {}), { timers: null }).timer, null);
assert.equal(keys(m), 'popup,history', 'ohne Gerät/Admin nur Details und Verlauf');

// Laufender Zeitschalter: „Aus um hh:mm“ mit Abbrechen.
m = H.model(st('switch.c', 'on'), { timers: { 'switch.c': { at: '2026-10-15T19:30:00Z', action: 'turn_off' } } });
assert.equal(m.timer.active, true);
assert.equal(m.timer.word, 'Aus um');
assert.match(m.timer.time, /^\d\d:\d\d$/);

// Jalousie: Öffnen (zu), Auf/Stopp/Zu, Position 50 %.
m = H.model(st('cover.d', 'closed', { supported_features: 15, current_position: 50 }), { timers: {} });
assert.equal(m.main, null, 'Jalousie mit Auf/Stopp/Zu: keine doppelte Hauptaktion');
assert.deepEqual(m.quick[0].items.map((x) => x.t), ['Auf', 'Stopp', 'Zu']); assert.ok(m.quick[0].labels);
assert.equal(H.model(st('cover.n', 'closed', { supported_features: 3 }), {}).main, null);
assert.equal(H.model(st('cover.k', 'closed', { supported_features: 1 }), {}).main.t, 'Öffnen', 'nur Auf: Hauptaktion bleibt');
assert.equal(m.quick[1].items[1].on, true);
assert.equal(m.timer, null, 'kein Zeitschalter für Jalousien');

// Thermostat: Ausschalten, Zieltemperatur in Schritten und Grenzen.
m = H.model(st('climate.e', 'heat', { supported_features: 384, temperature: 21, min_temp: 7, max_temp: 21.5 }), { timers: {} });
assert.equal(m.main.t, 'Ausschalten');
assert.equal(m.quick[0].kind, 'step');
assert.equal(H.stepTo(m.quick[0], 1), 21.5);
assert.equal(H.stepTo({ value: 21.5, step: 0.5, max: 21.5 }, 1), 21.5);
assert.equal(H.stepTo({ value: 7, step: 0.5, min: 7 }, -1), 7);
assert.equal(H.model(st('climate.e', 'heat', { temperature: 21 }), { pendingTemp: 23 }).quick[0].value, 23, 'gesammelte Tipps gehen beim Neuzeichnen nicht verloren');
// Ohne TURN_ON/TURN_OFF: über den Betriebsmodus; ohne Aus-Fähigkeit kein Zeitschalter.
m = H.model(st('climate.k', 'off', { hvac_modes: ['off', 'heat'] }), { timers: {} });
assert.equal(m.main.svc, 'climate.set_hvac_mode'); assert.equal(m.main.data.hvac_mode, 'heat');
assert.equal(H.model(st('climate.k', 'heat', { hvac_modes: ['off', 'heat'] }), { timers: {} }).main.data.hvac_mode, 'off');
assert.equal(H.model(st('climate.k', 'heat', { hvac_modes: ['off', 'heat'] }), { timers: {} }).timer, null);
// Nur angebotene Fähigkeiten: Sauger ohne START, Player ohne PAUSE, Jalousie nur kippbar.
assert.equal(H.model(st('vacuum.v', 'docked', { supported_features: 0 }), {}).main, null);
assert.equal(H.model(st('vacuum.v', 'docked', { supported_features: 8192 }), {}).main.t, 'Starten');
assert.equal(H.model(st('media_player.x', 'playing', { supported_features: 0 }), {}).main, null);
assert.equal(H.model(st('cover.t', 'closed', { supported_features: 128 }), {}).main, null);

// Schloss: Entriegeln, „Tür öffnen“ mit Rückfrage; kein Zeitschalter.
m = H.model(st('lock.f', 'locked', { supported_features: 1 }), { timers: {} });
assert.equal(m.main.t, 'Entriegeln');
assert.ok(m.main.ask, 'Entriegeln fragt immer');
assert.equal(m.quick.length, 0);
assert.equal(m.acts[0].t, 'Tür öffnen'); assert.ok(m.acts[0].ask, 'Tür öffnen abgesetzt und mit Rückfrage');
assert.equal(H.model(st('lock.f', 'unlocked', {}), {}).main.ask, undefined, 'Verriegeln ohne Rückfrage');
assert.equal(m.timer, null);

// Medien: Pausieren, Tasten nach Fähigkeiten; Zeitschalter nur mit turn_off-Fähigkeit.
m = H.model(st('media_player.g', 'playing', { supported_features: 1 | 16 | 32 | 1024 }), { timers: {} });
assert.equal(m.main.t, 'Pausieren');
assert.deepEqual(m.quick[0].items.map((x) => x.t), ['Zurück', 'Leiser', 'Lauter', 'Weiter']);
assert.equal(m.timer, null);
assert.equal(H.model(st('media_player.g', 'playing', { supported_features: 256 }), { timers: {} }).timer.label, 'Ausschalten in');

// Nicht erreichbar / reiner Sensor: nur die Wege.
m = H.model(st('light.h', 'unavailable'), { timers: {}, device: true });
assert.equal(m.main, null); assert.equal(m.quick.length, 0); assert.equal(m.timer, null);
m = H.model(st('sensor.i', '21.5'), { timers: {} });
assert.equal(m.main, null); assert.equal(keys(m), 'popup,history');
assert.equal(H.worth(m), true, 'Info-Kachel: Menü mit den Wegen');
m = H.model(st('sensor.i', '21.5'), { tapPopup: true, admin: true });
assert.equal(m.main.t, 'Öffnen'); assert.ok(m.main.open, 'Info-Kachel: oben Öffnen wie Tippen');
assert.equal(H.model(st('sensor.e', '400'), { tapPopup: true, kind: 'energy' }).acts[0].path, '/energy');

m = H.model(st('sensor.u', '2'), { tapPopup: true, kind: 'updates', admin: true, updCheck: true });
assert.equal(m.main.t, 'Alle Updates'); assert.ok(m.main.open, 'Alle Updates öffnet das Popup');
assert.deepEqual(m.acts.map((x) => x.t), ['Nach Updates suchen']);
m = H.model(null, { tapPopup: true, admin: true });
assert.equal(m.main.t, 'Öffnen'); assert.equal(keys(m), 'edit', 'Kachel ohne Gerät: Öffnen und Bearbeiten');
assert.equal(H.worth(H.model(null, {})), false, 'ohne Gerät, ohne Popup, kein Admin: nichts');

// 3D-Drucker: Pause während des Drucks, Fortsetzen pausiert, Licht, Kamera live – nur vorhandene Entitäten.
const S = { 'button.p_pause': st('button.p_pause', 'unknown'), 'button.p_resume': st('button.p_resume', 'unknown'),
  'light.p_light': st('light.p_light', 'on'), 'camera.p_cam': st('camera.p_cam', 'idle'), 'sensor.p_stage': st('sensor.p_stage', 'running') };
const PR = { st: 'sensor.p_stage', pause: 'button.p_pause', resume: 'button.p_resume', light: 'light.p_light', cam: 'camera.p_cam' };
m = H.model(st('sensor.p_stage', 'running'), { printer: PR, states: S });
assert.deepEqual(m.quick[0].items.map((x) => x.t), ['Pause', 'Licht aus']);
assert.equal(m.quick[0].items[0].entity, 'button.p_pause');
assert.equal(m.quick[0].items[1].on, true);
assert.equal(m.acts[0].t, 'Kamera live');
S['sensor.p_stage'] = st('sensor.p_stage', 'pause');
assert.equal(H.model(st('sensor.p_stage', 'pause'), { printer: PR, states: S }).quick[0].items[0].t, 'Fortsetzen');
assert.equal(H.model(st('sensor.p_stage', 'idle'), { printer: { st: 'sensor.p_stage' }, states: S, tapPopup: true }).main.t, 'Öffnen', 'Drucker ohne Tasten: Öffnen');

// Aquarium: Licht des Beckens; Kamera: Live ansehen ohne Verlauf; Befeuchter: Zielfeuchte; Ventilator: Auto.
m = H.model(st('sensor.aq', 'ok'), { aqLight: 'light.aq', states: { 'light.aq': st('light.aq', 'off') } });
assert.equal(m.quick[0].items[0].entity, 'light.aq'); assert.equal(H.worth(m), true);
m = H.model(st('camera.c', 'idle'), {});
assert.equal(m.acts[0].key, 'live'); assert.equal(keys(m), 'popup');
m = H.model(st('humidifier.h', 'on', { humidity: 50, min_humidity: 30, max_humidity: 80 }), {});
assert.equal(m.quick[0].label, 'Zielfeuchte'); assert.equal(m.quick[0].items[1].on, true);
m = H.model(st('fan.f', 'on', { supported_features: 9, percentage: 33, preset_modes: ['Auto', 'Sleep'], preset_mode: 'Auto' }), {});
// The popup's levels 1/2/3 at 33/66/100 %, HA's bounds for three speeds (test round 26.11.2026 u05-08: the menu said
// 33 %/66 %/100 %; 67 % is speed 3 in HA).
assert.deepEqual(m.quick[0].items.map((x) => x.t), ['1', '2', '3', 'Auto']);
assert.deepEqual(m.quick[0].items.slice(0, 3).map((x) => x.data.percentage), [33, 66, 100]);
assert.equal(m.quick[0].items[3].on, true); assert.equal(m.quick[0].items[0].on, false);

// Nur Halten, das bisher ein Popup/HAs Dialog war, wird zum Menü.
assert.equal(H.wants({ hold_action: { action: 'more-info' } }), true);
assert.equal(H.wants({ hold_action: { action: 'fire-dom-event' } }), true);
assert.equal(H.wants({ hold_action: { action: 'none' } }), false);
assert.equal(H.wants({ hold_action: { action: 'toggle' } }), false);
assert.equal(H.via({ hold_action: { action: 'toggle' }, tap_action: { action: "[[[ return window.casoraPopupAction ? window.casoraPopupAction() : 'more-info'; ]]]" } }), 'tap', 'Jalousie: Halten schaltete, Tippen öffnet das Popup');
assert.equal(H.via({ hold_action: { action: 'more-info' } }), 'hold');
assert.equal(H.wants({ hold_action: { action: "[[[\nreturn window.casoraPopupAction ? window.casoraPopupAction() : 'more-info';\n]]]\n" } }), true);
assert.equal(H.wants({ hold_action: { action: "[[[ return 'call-service' ]]]" } }), false);
assert.equal(H.wants({ hold_action: { action: "[[[ return window.casoraPopup && window.casoraPopup.enabled && window.CASORA_HOLD_MENU !== false ? 'more-info' : 'none'; ]]]" } }), true, 'neue Halten-Aktion der Info-Vorlagen');
assert.equal(H.wants({ hold_action: { action: 'call-service', service: 'script.turn_on' } }), false, 'Licht-Badge: Smart-Toggle bleibt');
// Alarm: unscharf → Scharf-Tasten je Modus mit Rückfrage (Code verdeckt, wenn verlangt); scharf → Unscharf als Hauptaktion.
m = H.model(st('alarm_control_panel.a', 'disarmed', { supported_features: 3, code_format: 'number', code_arm_required: false }), { timers: {} });
assert.equal(m.main, null);
assert.deepEqual(m.quick[0].items.map((x) => x.t), ['Zuhause', 'Abwesend']);
assert.ok(m.quick[0].items.every((x) => x.ask && !x.code), 'Scharf mit Rückfrage, ohne Code wenn code_arm_required false');
assert.equal(m.timer, null); assert.equal(H.worth(m), true);
m = H.model(st('alarm_control_panel.a', 'armed_away', { supported_features: 3, code_format: 'number' }), {});
assert.equal(m.main.svc, 'alarm_control_panel.alarm_disarm'); assert.ok(m.main.ask && m.main.code && m.main.numeric);
assert.equal(H.model(st('alarm_control_panel.a', 'triggered', {}), {}).main.t, 'Alarm beenden');
// Zusatz-Einträge der Info-Kacheln (nur, was Casora schon kann; rohe [[[ ]]]-Variablen werden übergangen).
const hx = { states: { 'switch.lampe': st('switch.lampe', 'off'), 'sensor.casora_rezept_der_woche': st('sensor.casora_rezept_der_woche', 'ok', { zutaten: ['Mehl'], status: 'done', link: 'https://cookidoo.de/x' }) } };
let ex = H.extras(hx, '', 'casora_entity_actions', { action_1_action: 'toggle', action_1_entity: 'switch.lampe', action_1_label: 'Lampe',
  action_2_action: 'call-service', action_2_service: 'script.turn_on', action_2_service_data: { entity_id: 'script.x' }, action_2_label: 'Skript',
  action_3_action: '[[[ return 1 ]]]', action_3_entity: 'switch.lampe' });
assert.deepEqual(ex.map((x) => [x.t, x.svc]), [['Lampe', 'homeassistant.toggle'], ['Skript', 'script.turn_on']]);
assert.equal(ex[1].noEntity, true);
assert.equal(H.worth(H.model(null, { config: view.config, extra: ex })), false);
window._casoraPerson = { phone: () => ({ notify: 'notify.phone' }) };
const messages = H.extras(hx, 'person.a', 'casora_presence', {});
assert.equal(messages.length, 2);
assert.deepEqual(H.model(st('person.a', 'home'), { ...view, extra: messages }).acts, []);
window.casoraSvc = (n) => ({ domain: 'casora', service: 'rezept_auf_liste', data: {} });
ex = H.extras(hx, 'sensor.casora_rezept_der_woche', 'casora_recipe', {});
assert.deepEqual(ex.map((x) => x.t), ['Auf die Einkaufsliste', 'Rezept öffnen']);
assert.deepEqual(H.model(null, { ...view, extra: ex }).acts.map(x => x.t), ['Rezept öffnen']);
const links = [];
window.open = url => links.push(url);
H.model(null, { ...view, extra: ex }).acts[0].fn();
assert.deepEqual(links, ['https://cookidoo.de/x']);
m = H.model(st('sensor.casora_rezept_der_woche', 'ok'), { tapPopup: true, extra: ex });
assert.equal(m.main.t, 'Öffnen', 'Öffnen bleibt oben, auch mit Zusatz-Einträgen');
assert.equal(m.acts.length, 2);
S['sensor.p_stage'] = st('sensor.p_stage', 'paused_user');
assert.equal(H.model(st('sensor.p_stage', 'paused_user'), { printer: PR, states: S }).quick[0].items[0].t, 'Fortsetzen', 'Bambu paused_user');
m = H.model(null, { tapPopup: true, kind: 'updates', admin: true, updCheck: true });
assert.equal(m.main.t, 'Alle Updates');
assert.deepEqual(m.acts.map((x) => x.t), ['Nach Updates suchen'], 'Updates-Sammelkachel ohne Gerät');
assert.equal(H.worth(H.model(null, { config: view.config, kind: 'updates', updCheck: true })), false);
// With only the update check removed, a non-admin's hold becomes a tap.
globalThis.location = { pathname: '/dashboard' };
window.casoraPopup = { enabled: true };
window._casoraUpdCheck = { run() {} };
document.querySelector = () => ({ hass: { states: {} } });
const taps = [];
const tile = { tagName: 'BUTTON-CARD', _config: { ...view.config, template: 'casora_updates',
  hold_action: { action: 'more-info' }, tap_action: { action: 'none' } },
  dispatchEvent: ev => taps.push(ev.detail.action) };
action({ detail: { action: 'hold' }, composedPath: () => [tile], stopPropagation() {}, stopImmediatePropagation() {} });
assert.deepEqual(taps, ['tap']);
const opened = [];
window.casoraPopup.nativeMoreInfo = id => opened.push(['native', id]);
window._casoraNotifyOpenViaCard = (id, done, config, noTile, checked, popupOnly) => {
  opened.push([id, config?.variables?.view_only, noTile, popupOnly, config?.tap_action?.service]);
  done(false); // Missing popup must never fall back to native controls.
};
function hold(device, variables) {
  document.querySelector = () => ({ hass: { states: { [device.entity_id]: device } } });
  const card = { ...tile, _stateObj: device, _config: { template: 'casora_' + device.entity_id.split('.')[0],
    entity: device.entity_id, variables, hold_action: { action: 'more-info' },
    tap_action: { action: 'call-service', service: 'lock.unlock' } } };
  let stopped = false;
  action({ detail: { action: 'hold' }, composedPath: () => [card], stopPropagation() { stopped = true; }, stopImmediatePropagation() {} });
  assert.ok(stopped);
  return opened.splice(0);
}
for (const hold_mode of ['ha', 'popup']) {
  assert.deepEqual(hold(st('lock.a', 'locked'), { hold_mode, view_only: true }), [['lock.a', true, true, true, undefined]]);
  assert.deepEqual(hold(st('light.shared', 'off'), { hold_mode }), [['light.shared', true, true, true, undefined]]);
}
for (const confirm_toggle of [false, true]) {
  assert.deepEqual(hold(st('lock.a', 'locked'), { hold_mode: 'ha', confirm_toggle }), [['native', 'lock.a']]);
}
// A custom card's own Details popup lives on hold, not on the template's empty tap.
const custom = { ...tile, _stateObj: st('light.shared', 'off'), _config: {
  template: 'casora_custom', entity: 'light.shared', variables: { hold_mode: 'popup' },
  custom_fields: { card: { type: 'markdown', content: 'Room' } },
  tap_action: { action: 'call-service', service: 'light.turn_on' },
  hold_action: { action: 'fire-dom-event', casora_popup: { title: 'Details', content: { type: 'markdown', content: 'Room' } } }
} };
window.casoraPopup.open = popup => opened.push([popup.src === custom, popup.title, popup.content, popup.service]);
action({ detail: { action: 'hold' }, composedPath: () => [custom], stopPropagation() {}, stopImmediatePropagation() {} });
assert.deepEqual(opened.splice(0), [[true, 'Details', custom._config.custom_fields.card, undefined]]);
// Restzeit lesen und einzeilig zeigen.
const now0 = Date.parse('2026-10-15T20:00:00Z');
assert.equal(H.minutesLeft(st('sensor.r', '35', { unit_of_measurement: 'min' })), 35);
assert.equal(H.minutesLeft(st('sensor.r', '1.5', { unit_of_measurement: 'h' })), 90);
assert.equal(H.minutesLeft(st('sensor.r', '0:35:00')), 35);
assert.equal(Math.round(H.minutesLeft(st('sensor.r', '2026-10-15T20:30:00+00:00', { device_class: 'timestamp' }), now0)), 30);
assert.equal(H.minutesLeft(st('sensor.r', 'unavailable')), null);
assert.equal(H.leftText({ at: now0 + 28 * 60000, action: 'turn_off' }, now0), 'Aus in 28 Min.');
assert.equal(H.leftText({ at: now0 + 65 * 60000, action: 'turn_off' }, now0), 'Aus in 1 Std. 5 Min.');
assert.equal(H.model(st('sensor.w', 'run'), { info: { t: 'Fertig um 14:20', ic: 'mdi:timer-sand' } }).info.t, 'Fertig um 14:20');
// Frigate-Kamera (23-frigate.js): Live (Kamera), Erkennung/Aufnahme aus mit Rückfrage, letzte Erkennung, Frigate öffnen.
new Function(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/23-frigate.js', import.meta.url), 'utf8'))();
const fe = (id, state, attributes, dev) => ({ entity_id: id, platform: 'frigate', device_id: dev || 'd_hof' });
const FS = {
  'camera.hof': st('camera.hof', 'recording', { camera_name: 'hof', client_id: 'frigate', device_class: 'camera' }),
  'switch.hof_detect': st('switch.hof_detect', 'on', { icon: 'mdi:motion-sensor' }),
  'switch.hof_recordings': st('switch.hof_recordings', 'off', { icon: 'mdi:filmstrip-box-multiple' }),
  'image.hof_person': st('image.hof_person', new Date(Date.now() - 120000).toISOString(), { entity_picture: '/api/image_proxy/image.hof_person' }),
};
const fh = { states: FS, entities: Object.fromEntries(Object.keys(FS).map((k) => [k, fe(k)])),
  devices: { d_hof: { id: 'd_hof', name: 'Hof', configuration_url: 'http://frigate.local:5000/cameras/hof' } }, panels: {} };
ex = H.extras(fh, 'camera.hof', 'casora_camera casora_frigate', {});
assert.deepEqual(ex.map((x) => x.t), ['Erkennung aus', 'Aufnahme an', 'Letzte Erkennung', 'Aufnahmen', 'In Frigate öffnen']);
assert.ok(ex[0].ask && ex[0].svc === 'switch.turn_off' && ex[0].entity === 'switch.hof_detect', 'Erkennung aus fragt nach');
assert.ok(!ex[1].ask && ex[1].svc === 'switch.turn_on', 'Aufnahme an ohne Rückfrage');
m = H.model(FS['camera.hof'], { tapPopup: true, extra: ex, states: FS });
assert.deepEqual(m.acts.map((x) => x.t), ['Live ansehen', 'Erkennung aus', 'Aufnahme an', 'Letzte Erkennung', 'Aufnahmen', 'In Frigate öffnen']);
assert.deepEqual(H.model(FS['camera.hof'], { ...view, extra: ex }).acts.map(x => x.t),
  ['Live ansehen', 'Letzte Erkennung', 'Aufnahmen', 'In Frigate öffnen']);
assert.deepEqual(H.extras(fh, 'camera.hof', 'casora_camera', {}), [], 'normale Kamera-Kachel: keine Frigate-Einträge');
// Reolink-Türklingel (24-klingel.js): Live (Kamera), Mithören, Schnellantworten (Nachricht als Beschriftung) mit Rückfrage; oben „Öffnen“.
new Function(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/24-klingel.js', import.meta.url), 'utf8'))();
const KS = {
  'camera.pforte_sub': st('camera.pforte_sub', 'idle', { supported_features: 2 }),
  'binary_sensor.pforte_besucher': st('binary_sensor.pforte_besucher', 'off'),
  'select.pforte_antwort': st('select.pforte_antwort', 'unknown', { options: ['Komme sofort'] }),
  'switch.pforte_ton': st('switch.pforte_ton', 'on'),
};
const TK = { 'camera.pforte_sub': 'sub', 'binary_sensor.pforte_besucher': 'visitor', 'select.pforte_antwort': 'play_quick_reply_message', 'switch.pforte_ton': 'record_audio' };
const kh = { states: KS, entities: Object.fromEntries(Object.keys(KS).map((k) => [k, { entity_id: k, platform: 'reolink', device_id: 'd_tuer', translation_key: TK[k] }])),
  devices: { d_tuer: { id: 'd_tuer', name: 'Pforte' } } };
ex = H.extras(kh, 'camera.pforte_sub', 'casora_camera casora_reolink_doorbell', {});
assert.deepEqual(ex.map((x) => x.t + (x.sub ? ':' + x.sub : '')), ['Mithören', 'Komme sofort']);
assert.ok(ex[1].ask && ex[1].svc === 'select.select_option' && ex[1].data.option === 'Komme sofort', 'Schnellantwort fragt nach');
m = H.model(KS['camera.pforte_sub'], { tapPopup: true, extra: ex, states: KS });
assert.deepEqual(m.acts.map((x) => x.t), ['Live ansehen', 'Mithören', 'Komme sofort']);
assert.deepEqual(H.model(KS['camera.pforte_sub'], { ...view, extra: ex }).acts.map(x => x.t), ['Live ansehen', 'Mithören']);
const bellConfig = { template: 'casora_reolink_doorbell', variables: { view_only: true },
  tap_action: { action: 'call-service', service: 'switch.turn_on' } };
const bell = H.model(KS['camera.pforte_sub'], { config: bellConfig, extra: ex });
bell.acts.find(x => x.t === 'Mithören').fn();
assert.deepEqual(opened.splice(0), [['camera.pforte_sub', true, true, true, undefined]]);
assert.equal(m.main.t, 'Öffnen', 'ohne Kachelart: Öffnen wie Tippen');
// 16.10.: ein Wort für alle Info-Kacheln (Frigate, Kaffee, Klingel) – „Öffnen“ mit Pfeil, nicht mehr „Details“.
const km = H.model(KS['camera.pforte_sub'], { tapPopup: true, extra: ex, states: KS, kind: 'doorbell' }).main;
assert.deepEqual([km.t, km.ic], ['Öffnen', 'mdi:arrow-top-right'], 'Klingel: „Öffnen“ wie Frigate und Kaffee');
assert.deepEqual(H.extras(kh, 'camera.pforte_sub', 'casora_camera', {}), [], 'normale Kamera-Kachel: keine Klingel-Einträge');
// Without the light popup block (03-popups.js failed to load) the menu still builds, just without Lichtfarbe.
delete window._casoraLightSoft;
m = H.model(st('light.a', 'on', { supported_color_modes: ['color_temp'], brightness: 128, color_mode: 'color_temp', color_temp_kelvin: 2700 }), { timers: {} });
assert.deepEqual(m.quick.map((q) => q.label), ['Helligkeit'], 'ohne Licht-Popup: keine Lichtfarbe, kein Fehler');
console.log('halten: ok');
