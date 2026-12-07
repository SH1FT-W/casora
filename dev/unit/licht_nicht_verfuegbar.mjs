// A lamp that is unavailable or unknown is never switched or dimmed by the light popup: its row has no toggle tap,
// its own page's dial is inert ('na'), and a room's dial targets only the working lamps.
//   node dev/unit/licht_nicht_verfuegbar.mjs
// @deckt: custom_components/casora/scripts/local/03-popups.js#v3Stage,lampRow
import assert from 'node:assert/strict';
import { loadLightPopup } from './lib/light_popup_env.mjs';

const stages = [];
const types = [];
const UI = { stage: (t, o) => { types.push(t); stages.push(o); return ''; }, quick: () => '', settings: () => '', esc: (x) => String(x), page: () => {} };
const states = {};
const hass = { states, entities: {}, devices: {}, areas: {}, callService: () => {} };
const pop = { getAttribute: (k) => (k === 'data-casora-pv' ? 'v3' : null) };
globalThis.window = globalThis;
window._casoraUI = UI;
window.casoraPopup = { element: pop, shown: pop };
globalThis.document = { querySelector: () => ({ hass }), documentElement: {}, addEventListener: () => {} };
globalThis.addEventListener = () => {};
globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'soft' });
globalThis.casoraLocale = () => 'de-DE';
loadLightPopup();
const L = window._casoraLightSoft;

const lamp = (id, state) => {
  states[id] = { entity_id: id, state, attributes: { friendly_name: id, supported_color_modes: ['brightness'], ...(state === 'on' ? { brightness: 128 } : {}) } };
};
lamp('light.dead', 'unavailable');
lamp('light.gone', 'unknown');
lamp('light.ok', 'off');
const row = (html, id) => html.split('<div class="lps-row').find((r) => r.includes('aria-label="' + id + '"'));
const toggles = (r) => (r.match(/data-lps-tap="[^"]*toggle/g) || []).length;

// One dead lamp, its own page: no toggle tap, aria-disabled, dial inert and worded.
['light.dead', 'light.gone'].forEach((id) => {
  stages.length = 0; types.length = 0;
  const html = L.render({ gid: id, rooms: null, flat: { name: 'Room', rid: id, lights: [id], room: [id, 'light.ok'] } }, 'body', states, hass, null);
  const r = row(html, id);
  assert.equal(toggles(r), 0, id + ': no toggle tap on icon or switch');
  // The icon keeps a tap with the lamp's id (the row order S.rowOrder reads it), but a no-op action.
  const tap = JSON.parse(r.match(/class="lps-ic" data-lps-tap="([^"]*)"/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(tap, { a: 'na', id }, id + ': icon tap names the lamp, action na');
  assert.equal((r.match(/aria-disabled="true"/g) || []).length, 2, id + ': icon and switch aria-disabled');
  // Upstream's unavailable dial (thermostat): the value stage with "–", never the lamp slider with its "Aus".
  assert.equal(types[0], 'value', id + ': value stage');
  assert.equal(stages[0].state, 'na', id + ': dial is na');
  assert.equal(stages[0].value, '–', id + ': shows a dash');
  assert.equal(stages[0].foot, 'Nicht verfügbar');
  assert.ok(!stages[0].svc && !stages[0].dialSvc, id + ': dial sends nothing');
  assert.ok(!JSON.stringify(stages[0]).includes('Aus'), id + ': no "Aus" in the stage');
});

// A working lamp keeps its toggles and no aria-disabled.
stages.length = 0;
const okHtml = L.render({ gid: 'light.dead', rooms: null, flat: { name: 'Room', rid: 'light.dead', lights: ['light.dead'], room: ['light.dead', 'light.ok'] } }, 'body', states, hass, null);
assert.equal(toggles(row(okHtml, 'light.ok')), 2, 'working lamp: toggle on icon and switch');
assert.ok(!/aria-disabled/.test(row(okHtml, 'light.ok')), 'working lamp: not aria-disabled');

// Seen from the working lamp's page, the dead row is greyed and still opens the dead lamp's own page.
const other = L.render({ gid: 'light.ok', rooms: null, flat: { name: 'Room', rid: 'light.ok', lights: ['light.ok'], room: ['light.dead', 'light.ok'] } }, 'body', states, hass, null);
const deadRow = other.split('<div class="lps-row').find((r) => r.includes('aria-label="light.dead"'));
assert.match(deadRow, /^ na"[^>]*data-lps-tap="[^"]*mi/, 'dead row: class na and its row mi tap');

// Room with one dead and one working dimmable lamp: the dial targets only the working one.
stages.length = 0;
L.render({ gid: 'light.room', flat: { name: 'Room', rid: 'light.room', lights: ['light.dead', 'light.ok'], room: ['light.dead', 'light.ok'] } }, 'body', states, hass, null);
assert.deepEqual(stages[0].svc.target.entity_id, ['light.ok'], 'dial targets the working lamp only');
assert.notEqual(stages[0].state, 'na');
console.log('ok licht_nicht_verfuegbar');
