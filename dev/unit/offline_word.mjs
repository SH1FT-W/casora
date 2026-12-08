// One word for an unavailable entity in the state word and the lights popup: „Offline“ (wortliste.md). Cameras: „Offline“ /
// „Kamera offline“ everywhere (camera popup, AI description box, doorbell popup, printer camera).
// @deckt: custom_components/casora/scripts/casora-core.js#casoraStateWord
// @deckt: custom_components/casora/scripts/local/03-popups.js#lampRow
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { read, cut } from './lib/light_popup_env.mjs';

const rd = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const core = rd('custom_components/casora/scripts/casora-core.js');
const tpl = JSON.parse(rd('dashboards/casora/button_card_templates.json'));
const strings = (src) => (src.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g) || []);
const BAD = /nicht erreichbar|nicht verfügbar/i;

// casoraStateWord, run: an unavailable entity of any domain is „Offline“.
const swSrc = cut(core, '  window.casoraStateWord = function', '  // The state as shown in a list', 'casoraStateWord');
const sw = new Function('window', swSrc + '; return window.casoraStateWord;')({ _casoraRawWord: (s) => s });
for (const id of ['light.a', 'switch.a', 'sensor.a', 'media_player.a', 'camera.a', 'lock.a']) {
  assert.equal(sw(null, { entity_id: id, state: 'unavailable', attributes: {} }), 'Offline', id + ' unavailable');
}

// lampRow, run: an unavailable or unknown lamp says „Offline“ (as the lamp count of the header).
const rowSrc = cut(read('03-popups.js'), '  var lampRow = function', '  // Status line as in all Soft popups', 'lampRow');
const lampRow = new Function('tr', 'glyph', 'esc', 'attr', 'short', 'nameOf', 'pct', rowSrc + '; return lampRow;')(
  (x) => x, () => '', String, () => '', (n) => n, () => 'Lampe', () => null);
for (const state of ['unavailable', 'unknown']) {
  const html = lampRow('light.a', { 'light.a': { state, attributes: {} } }, 'Raum', false, null);
  assert.ok(html.includes('<small>Offline</small>'), 'lamp row ' + state);
}

// Camera popup template: its words for a camera without a picture.
const pop = JSON.stringify(tpl.casora_popup_camera);
assert.ok(pop.includes("'Kamera offline'") && pop.includes("dead ? 'Offline'"), 'popup says Offline');
assert.ok(!/Kamera nicht (?:erreichbar|verfügbar)/i.test(pop), 'popup: no second word');

// The AI box in the camera popup, the doorbell popup and the printer camera.
const ai = rd('custom_components/casora/scripts/local/03-popups.js');
const b0 = ai.indexOf('var boxHtml = function (it)'), box = ai.slice(b0, ai.indexOf('var sweep = function ()', b0));
assert.ok(box.length > 100, 'AI box found');
assert.deepEqual(strings(box).filter((s) => BAD.test(s)), [], 'AI box: Offline only');
for (const f of ['24-klingel.js', '02-devices.js']) {
  const src = rd('custom_components/casora/scripts/local/' + f);
  assert.deepEqual(strings(src).filter((s) => /Kamera nicht (?:erreichbar|verfügbar)/i.test(s)), [], f + ': Kamera offline');
}
assert.ok(rd('custom_components/casora/scripts/local/24-klingel.js').includes("tr('Kamera offline')"), 'doorbell: Kamera offline');
console.log('offline_word: ok');
