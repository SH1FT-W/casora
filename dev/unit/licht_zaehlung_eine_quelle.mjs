// One lamp count for every light surface: the popup headings and the house popup's room rows used the popup's own
// count (an unreachable lamp in the total, no word about it) next to the badge's "1 an · 1 offline". They now ask the
// shared count (casoraLightTally) and say the same: "X von Y" stays (Y = every lamp the popup lists), " · N offline"
// is added, all offline reads "Alle offline" / "Offline". Also pins the shared count itself: a lamp counts in the room
// that names it wherever Home Assistant places it, and an unavailable lamp is in the total, never on, named offline.
//   node dev/unit/licht_zaehlung_eine_quelle.mjs
// @deckt: custom_components/casora/scripts/local/03-popups.js#S.render,stat,allDead,offNote,headingCount,subline,houseBody,roomBody
// @deckt: custom_components/casora/scripts/local/01-basis.js#casoraLightTally,casoraLightTallyText,_casoraLightScope
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadLightCount } from './lib/light_popup_env.mjs';
import { phraseTable } from './lib/i18n_phrases.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const src = read('custom_components/casora/scripts/local/03-popups.js');
const a = src.lastIndexOf('(function () {', src.indexOf('if (window._casoraLightSoft) return;'));
const b = src.indexOf('\n})();', a) + 6;
const pop = { variant: 'v3', getAttribute(k) { return k === 'data-casora-pv' ? this.variant : null; } };
const states = {};
const hass = { states, entities: {}, devices: {}, areas: { living: { area_id: 'living', name: 'Living' }, hall: { area_id: 'hall', name: 'Hall' } } };
globalThis.window = { addEventListener: () => {}, _casoraUI: { stage: () => '', quick: () => '', settings: () => '', esc: String, page: () => {} },
  casoraPopup: { element: pop, shown: pop } };
globalThis.document = { querySelector: () => ({ hass }), documentElement: {}, addEventListener: () => {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'soft' });
loadLightCount(window);
new Function('window', 'document', src.slice(a, b))(window, document);
const S = window._casoraLightSoft;

const lamp = (id, state, area) => { states[id] = { entity_id: id, state, attributes: { friendly_name: id } }; if (area) hass.entities[id] = { area_id: area }; };
lamp('light.sofa', 'on', 'living'); lamp('light.shelf', 'off', 'living'); lamp('light.gone', 'unavailable', 'living');
lamp('light.porch', 'off', 'hall'); lamp('light.coat', 'unavailable', 'hall');
// A room group naming a lamp that Home Assistant places in another room.
states['light.living'] = { entity_id: 'light.living', state: 'on', attributes: { friendly_name: 'Living', entity_id: ['light.sofa', 'light.porch'] } };
hass.entities['light.living'] = { area_id: 'living' };

// The shared count: the lamp counts in the room that names it, wherever HA places it.
const tallyOf = (id) => window.casoraLightTally(states[id], states, hass, {});
assert.deepEqual(tallyOf('light.living'), { kind: 'lamps', tot: 2, on: 1 }, 'a member placed in another room counts here');
// An unavailable lamp: in the total, never on, named offline.
states['light.living'].attributes.entity_id = ['light.sofa', 'light.shelf', 'light.gone'];
assert.deepEqual(tallyOf('light.living'), { kind: 'lamps', tot: 3, on: 1, dead: 1 }, 'unavailable: in the total, not on, counted dead');
assert.equal(window.casoraLightTallyText(tallyOf('light.living')), '1 an · 1 offline');

// Popup headings and rows. Y stays every lamp listed; offline is added.
const head = (html) => (/<div class="lps-lbl">([^<]*)<\/div>/.exec(html) || [])[1];
const room = (ids) => head(S.render({ gid: 'light.living', flat: { name: 'Living', lights: ids, room: ids } }, 'body', states, hass, null));
assert.equal(room(['light.sofa', 'light.shelf', 'light.gone']), 'Lampen im Raum · 1 von 3 an · 1 offline', 'room heading: offline added');
assert.equal(room(['light.sofa', 'light.shelf']), 'Lampen im Raum · 1 von 2 an', 'nothing offline: unchanged');
assert.equal(room(['light.gone', 'light.coat']), 'Lampen im Raum · Alle offline', 'all offline');
const house = (rooms) => S.render({ gid: 'light.all', init: -1, rooms }, 'body', states, hass, null);
const rows = (html) => [...html.matchAll(/<small>([^<]*)<\/small>/g)].map((m) => m[1]);
let h = house([{ name: 'Living', lights: ['light.sofa', 'light.shelf', 'light.gone'] }, { name: 'Hall', lights: ['light.porch', 'light.coat'] },
  { name: 'Porch', lights: ['light.gone'] }, { name: 'Closet', lights: ['light.coat', 'light.gone'] }]);
assert.equal(head(h), 'Räume · 1 von 5 Lampen an · 2 offline', 'house heading');
assert.deepEqual(rows(h), ['1 von 3 an · 1 offline', 'Aus · 1 offline', 'Offline', 'Offline'], 'house rows: offline named');
states['light.coat'].state = 'unavailable'; states['light.gone'].state = 'unavailable';
h = house([{ name: 'Gone', lights: ['light.gone', 'light.coat'] }, { name: 'Hall', lights: ['light.porch'] }]);
assert.equal(head(h), 'Räume · 0 von 3 Lampen an · 2 offline');

// Every piece of those headings and rows is translated, each on its own (the popup translates between " · ").
for (const lang of ['en', 'es', 'fr', 'it', 'nb', 'nl', 'pl', 'pt']) {
  const P = phraseTable(lang);
  const has = (t) => P.exact[t] || P.patterns.some(([re]) => new RegExp(re).test(t));
  for (const t of ['Alle offline', 'Offline', '2 offline', '1 von 3 an', '1 von 3 Lampen an', 'Aus']) assert.ok(has(t), lang + ': ' + t);
}
console.log('ok licht_zaehlung_eine_quelle');
