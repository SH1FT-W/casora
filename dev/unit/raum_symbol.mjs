// Raum-Symbol ohne Browser: room_icon ist ein Name (/casora_assets/icons/<name>.svg) oder ein
// ganzer Pfad zu einem eigenen Symbol (/local/casora/icons/eigene/x.svg|png). Dazu die
// automatische Zuordnung für Kinderzimmer.  node dev/unit/raum_symbol.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

import { loadPanel } from './lib/testhaus.mjs';

const src = fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel.js', import.meta.url), 'utf8');
const nav = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/04-navigation.js', import.meta.url), 'utf8');
const { I } = await loadPanel();
const { isIconPath, roomIconSrc, roomIconLabel, autoRoomGlyph, iconUrl } = I;
// The shared table the dashboards load (scripts/casora-icons.js), a few glyphs of it.
window.CASORA_ICONS = { default: 'data:default', bedroom: 'data:bedroom', 'kids-room': 'data:kids' };

// Bestehende Namen unverändert.
assert.equal(roomIconSrc('bedroom'), '/casora_assets/icons/bedroom.svg');
assert.equal(roomIconSrc('living-room'), '/casora_assets/icons/living-room.svg');
assert.equal(roomIconSrc(''), '/casora_assets/icons/home.svg');
assert.equal(iconUrl('bedroom'), 'data:bedroom');
assert.equal(iconUrl('gibtsnicht'), 'data:default');

// Eigene Symbole: ganzer Pfad bleibt, SVG wie PNG.
for (const p of ['/local/casora/icons/eigene/sofa.svg', '/local/casora/icons/eigene/mein-sofa-2.png']) {
  assert.ok(isIconPath(p), p);
  assert.equal(roomIconSrc(p), p);
  assert.equal(iconUrl(p), p);
}
assert.equal(roomIconLabel('/local/casora/icons/eigene/mein-sofa-2.png'), 'Mein Sofa 2');
assert.equal(roomIconLabel('kids-room'), 'Kids Room');

// Nichts, was aus url('…') oder einem style-Attribut ausbrechen könnte.
for (const bad of ["/local/x.svg');background:red;('", '/local/a b.svg', 'javascript:alert(1)', '//evil.example/x.svg?', '//evil.example/x.svg',
  '/local/x.gif', 'bedroom', null, 42]) {
  assert.ok(!isIconPath(bad), String(bad));
}

// Kinderzimmer automatisch, auch mit Nummer am Ende.
for (const n of ['Kinderzimmer', 'Kinderzimmer 2', 'kids', 'Kids Room', 'Nursery', 'Babyzimmer', 'Spielzimmer', 'Playroom']) {
  assert.equal(autoRoomGlyph(n), 'kids-room', n);
}
assert.equal(autoRoomGlyph('Schlafzimmer 2'), 'bedroom');
assert.equal(autoRoomGlyph('Wohnzimmer'), 'living-room');
assert.equal(autoRoomGlyph('Irgendwas'), 'home');
assert.equal(autoRoomGlyph('Raum 101'), 'home');

// Mitgeliefert: Datei, Panel-Daten und Handy-Navigation kennen das Symbol.
assert.ok(fs.existsSync(new URL('../../custom_components/casora/assets/icons/kids-room.svg', import.meta.url)));
const icons = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-icons.js', import.meta.url), 'utf8');
assert.ok(/^ {4}'kids-room': 'data:image\/svg\+xml,[^'#]+',$/m.test(icons), 'casora-icons.js kids-room ohne # im data:-URI');
assert.ok(/"kids-room": "Kinderzimmer"/.test(src), 'ICON_NAMES_DE');
assert.ok(/kinderzimmer: SFI \+ 'kids-room\.svg'/.test(nav), '04-navigation ROOM_ICON');
// Handy-Navigation nimmt jeden Pfad, der mit / beginnt, als Maske.
assert.ok(/icon\.charAt\(0\) === '\/' \? '<i class="hmn-svg"/.test(nav), '04-navigation _iconHtml');

console.log('ok raum_symbol');
