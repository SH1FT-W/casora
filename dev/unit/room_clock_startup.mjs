// @deckt: dashboards/casora/button_card_templates.json#casora_room,casora_time
// A cached button-card can render the room before core loads the profile clock.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadCoreClock } from './lib/core_clock.mjs';

const templates = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url)));
const room = templates.casora_room.custom_fields.time.card;
const time = templates[room.template];
const states = { 'sensor.time': { state: '20:05' } };
function evaluate(value, window, hass, variables) {
  if (typeof value !== 'string' || !value.startsWith('[[[')) return value;
  return new Function('window', 'hass', 'states', 'variables', value.trim().slice(3, -3))(window, hass, states, variables);
}

for (const [format, choice, expected] of [
  ['12', undefined, '8:05 PM'], ['24', undefined, '20:05'],
  ['12', false, '20:05'], ['24', true, '8:05 PM'],
]) {
  const window = {};
  const hass = { locale: { time_format: format } };
  const settings = choice === undefined ? {} : { use_12h: choice };
  const variables = Object.fromEntries(Object.entries(room.variables).map(([key, value]) => [key, evaluate(value, window, hass, settings)]));
  const render = () => evaluate(time.name, window, hass, variables);
  const first = render();
  assert.equal(first, choice === undefined ? '' : expected, `before core, profile ${format}, choice ${choice}`);
  const standalone = evaluate(time.variables.use_12h, window, hass, {});
  loadCoreClock(window, { querySelector: () => ({ hass }) });
  assert.equal(render(), expected, `profile ${format}, choice ${choice}`);
  if (choice === undefined) {
    assert.equal(evaluate(time.name, window, hass, { use_12h: standalone }), expected, `standalone, profile ${format}`);
  }
}
