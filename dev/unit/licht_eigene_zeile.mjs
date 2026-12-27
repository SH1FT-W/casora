// Light popup of exactly one lamp (badge of one lamp): the lamp's own row under „Leuchten im Raum“
// switches but does not open the same popup again. A room picked in the house popup is not that
// lamp's popup: a room with a single lamp still opens it.
//   node dev/unit/licht_eigene_zeile.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/03-popups.js', import.meta.url), 'utf8');
const a = src.lastIndexOf('(function () {', src.indexOf('if (window._casoraLightSoft) return;'));
const b = src.indexOf('\n})();', a) + 6;
const states = {};
const hass = { states, callService() {} };
globalThis.window = { addEventListener() {} };
globalThis.document = { querySelector: () => ({ hass }), documentElement: {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'soft' });
new Function('window', 'document', src.slice(a, b))(window, document);
const S = window._casoraLightSoft;

['light.a', 'light.b', 'light.c'].forEach((id) => {
  states[id] = { entity_id: id, state: 'off', attributes: { friendly_name: id, supported_color_modes: ['onoff'] } };
});
// Which lamp rows open a popup (data-lps-tap with a: 'mi').
const opens = (html) => [...html.matchAll(/<div class="lps-row(?: [^"]*)?"([^>]*)>/g)]
  .map((m) => (m[1].match(/&quot;id&quot;:&quot;([^&]+)&quot;/) || m[1].match(/"id":"([^"]+)"/) || [])[1] || null);

// Popup of light.a alone (badge), its room light.a + light.b.
const one = S.render({ gid: 'light.a', rooms: null, flat: { name: 'Room', rid: 'light.a', lights: ['light.a'], room: ['light.a', 'light.b'] } }, 'body', states, hass);
assert.deepEqual(opens(one), [null, 'light.b'], 'own row does not open, the other lamp does');
// The open lamp stays listed and is marked as the one in the dial (owner, 01.11.2026); the others are not.
const rowsOf = (html) => [...html.matchAll(/<div class="lps-row( [^"]*)?"([^>]*)>/g)].map((m) => ({ cls: m[1] || "", attrs: m[2] }));
const r1 = rowsOf(one);
assert.ok(/data-casora-open=""/.test(r1[1].attrs) && /data-lps-tap=/.test(r1[1].attrs)
  && !/data-casora-mi=/.test(r1[1].attrs), 'the other lamp opens through local navigation without a redundant more-info route');
assert.ok(/\bsel\b/.test(r1[0].cls) && /aria-current="true"/.test(r1[0].attrs), 'open lamp row is marked selected');
assert.ok(!/\bsel\b/.test(r1[1].cls) && !/aria-current/.test(r1[1].attrs), 'other rows are not marked');
assert.ok(/\.lps-row\.sel[^{]*\{[^}]*background:var\(--casora-soft-seg-on/.test(one) && !/\.lps-row\.sel::after/.test(one), 'selected row filled like an active tile, no ring');

// Without a room group: only the lamp itself, not tappable either.
const alone = S.render({ gid: 'light.c', rooms: null, flat: { name: 'Room', rid: 'light.c', lights: ['light.c'], room: null } }, 'body', states, hass);
assert.deepEqual(opens(alone), [null], 'single lamp without room: no row reopening itself');

// House popup, a room with one lamp picked: that lamp still opens.
window._casoraLF = { 'light.all': 1 };
const house = S.render({ gid: 'light.all', init: 1, rooms: [
  { name: 'Two', rid: 'light.two', lights: ['light.a', 'light.b'] },
  { name: 'One', rid: 'light.one', lights: ['light.c'] },
] }, 'body', states, hass);
assert.deepEqual(opens(house), ['light.c'], 'room with one lamp in the house popup: the lamp opens');
// House list rows: a room row opens the room (data-casora-open); its round icon switches the room (act); the switch is a control.
window._casoraLF = {};
const houseList = S.render({ gid: 'light.all', init: -1, rooms: [
  { name: 'Two', rid: 'light.two', lights: ['light.a', 'light.b'] },
  { name: 'One', rid: 'light.one', lights: ['light.c'] },
] }, 'body', states, hass);
const roomRowTags = [...houseList.matchAll(/<div class="lps-row[^"]*"[^>]*data-lps-tap="[^"]*room[^>]*>/g)].map((m) => m[0]);
assert.equal(roomRowTags.length, 2, 'both house rooms render a room row');
roomRowTags.forEach((tag) => assert.match(tag, /^<div class="lps-row[^"]*" data-casora-open="" data-lps-tap=/,
  'a house room row is an opening route for a finger'));
assert.equal([...one.matchAll(/<div class="lps-ic" data-casora-act="" data-lps-tap="/g)].length, 2, 'every lamp row icon of a room is a View-only control (own row too)');
assert.equal([...houseList.matchAll(/<div class="lps-ic" data-casora-act="" data-lps-tap="/g)].length, 2,
  'the round icon of each house room switches the room: a View-only control');
assert.equal([...houseList.matchAll(/<div class="lps-sw" role="switch"/g)].length, 2, 'the room switch keeps its switch role');
console.log('ok licht_eigene_zeile');
// The selected row while the lamp is off: icon and switch get the ink's tint so they stay visible on the light fill.
assert.ok(/\.lps-row\.sel:not\(\.on\) \.lps-sw\{background:color-mix/.test(one) && /\.lps-row\.sel:not\(\.on\) \.lps-ic\{background:color-mix/.test(one), 'off selected row: icon and switch visible');
console.log('ok licht_eigene_zeile (off on light fill)');
