// Plain words in the light popup (Ria, 75, wall tablet): the dial says the average in words, white tones are the
// word of the nearest preset (Warm / Neutral / Kalt) in the dial label and in the lamp row, and no Kelvin number
// is drawn by Casora's popup.
//   node dev/unit/plain_words_light.mjs
// @deckt: custom_components/casora/scripts/local/03-popups.js#v3Stage,lampRow,ctNearest
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadLightCount } from './lib/light_popup_env.mjs';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/03-popups.js', import.meta.url), 'utf8');
const a = src.lastIndexOf('(function () {', src.indexOf('if (window._casoraLightSoft) return;'));
const b = src.indexOf('\n})();', a) + 6;
const stages = [];
const UI = { stage: (t, o) => { stages.push(o); return ''; }, quick: () => '', settings: () => '', esc: (x) => String(x), page: () => {} };
const pop = { getAttribute: (k) => (k === 'data-casora-pv' ? 'v3' : null) };
const states = {};
const hass = { states, entities: {}, devices: {}, areas: {}, callService() {} };
globalThis.window = { addEventListener() {}, _casoraUI: UI, casoraPopup: { element: pop, shown: pop } };
globalThis.document = { querySelector: () => ({ hass }), documentElement: {}, addEventListener() {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'soft' });
new Function('window', 'document', src.slice(a, b))(window, document);
loadLightCount(window);
const S = window._casoraLightSoft;

const lamp = (id, bri, k) => {
  states[id] = { entity_id: id, state: 'on', last_updated: new Date().toISOString(),
    attributes: { friendly_name: id, supported_color_modes: ['color_temp'], color_mode: 'color_temp', color_temp_kelvin: k,
      brightness: bri, min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500 } };
};
const render = (ids) => {
  stages.length = 0;
  const html = S.render({ gid: 'light.office', flat: { name: 'Office', lights: ids, room: ids } }, 'body', states, hass, null);
  return { word: stages[0].word, html };
};

// The average: German source text, the dashboard translates it (de "Durchschnitt von 3 Lampen").
lamp('light.a', 255, 2700); lamp('light.b', 128, 2700); lamp('light.c', 64, 2700);
let r = render(['light.a', 'light.b', 'light.c']);
assert.ok(r.word.startsWith('Durchschnitt von 3 Lampen'), 'average in words: ' + r.word);
assert.ok(!r.word.includes('Ø'), 'no Ø sign: ' + r.word);

// White tone: the nearest preset word (2700 / 4000 / 6000), never a Kelvin number.
for (const [k, want] of [[2400, 'Warm'], [3000, 'Warm'], [3800, 'Neutral'], [5524, 'Kalt']]) {
  lamp('light.a', 255, k); lamp('light.b', 255, k);
  r = render(['light.a', 'light.b']);
  assert.ok(r.word.includes(want), k + ' K reads ' + want + ' in the dial: ' + r.word);
  assert.ok(!/\d\s*K\b/.test(r.word), 'dial label has no Kelvin number: ' + r.word);
  assert.ok(new RegExp('<small>An · 100 % · ' + want + '</small>').test(r.html), k + ' K reads ' + want + ' in the lamp row');
  assert.ok(!/\d\s*K\b/.test(r.html.replace(/<style>[\s\S]*?<\/style>/g, '')), 'lamp row has no Kelvin number');
}
console.log('ok plain_words_light');

// The texts. Dutch is the ticket's fallback: "Gemiddelde van 12 lampen" measures 194 px, the dial's word line holds 164 px.
const phrase = (l) => JSON.parse(fs.readFileSync(new URL('../../custom_components/casora/translations/dashboard/phrases/' + l + '.json', import.meta.url), 'utf8'));
const find = (l) => JSON.stringify(phrase(l)).match(/\["\^Durchschnitt von \(\\\\d\+\) Lampen\$","([^"]+)"\]/);
assert.equal(find('en')[1], 'Average of {1} lamps');
assert.equal(find('nl')[1], 'Gemiddeld, {1} lampen');

// Invariant: nothing in the light popup block appends a Kelvin unit to a number.
assert.ok(!/['"] K['"]/.test(src.slice(a, b)), 'the light popup block draws no " K" text');
console.log('ok plain_words_light (no Kelvin)');
