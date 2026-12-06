// The old (non-soft) light popup's head count next to the power control used its own count ("2 an", no word about an
// unreachable lamp). It now reads the shared count and says the tile's words: "2 an · 1 offline".
//   node dev/unit/licht_popup_alt_kopfzahl.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_popup_light
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadLightCount } from './lib/light_popup_env.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
globalThis.window = globalThis;
globalThis.document = { addEventListener: () => {}, querySelector: () => null, documentElement: {} };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.innerWidth = 1200;
globalThis.addEventListener = () => {};
window.casoraIconUrl = (n) => '/casora_assets/icons/' + n + '.svg';
loadLightCount(window);
const lpc = T.casora_popup_light.custom_fields.lpc_init;
new Function('entity', 'states', 'hass', 'variables', lpc.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, ''))(null, {}, null, {});

const lamp = (state) => ({ state, attributes: { supported_color_modes: ['brightness'] } });
const states = { 'light.a': lamp('on'), 'light.b': lamp('on'), 'light.c': lamp('unavailable'), 'light.d': lamp('off') };
const vars = Object.assign({}, T.casora_popup_light.variables, { lights: ['light.a', 'light.b', 'light.c', 'light.d'] });
const head = window._casoraLPC(states['light.a'], states, { states, entities: {}, devices: {}, areas: {} }, vars, 'header');
const strs = (o) => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strs) : []);
const field = strs(head.actions).find((s) => s.includes('lp-st'));
assert.ok(field, 'the head count field is there');
const html = new Function('states', field.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '')).call({}, states);
assert.equal((/class="lp-st"[^>]*>([^<]*)</.exec(html) || [])[1], '2 an · 1 offline', 'head count: the tile\'s words');
console.log('ok licht_popup_alt_kopfzahl');
