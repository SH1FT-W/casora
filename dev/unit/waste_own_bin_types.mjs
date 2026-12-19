// Own bin types (settings bin_types): rows like the built-in table, checked before it. Colour (any CSS colour)
// and icon of the first match; entries without words are skipped; nothing stored = the built-in table as before.
//   LC_ALL=en_US.UTF-8 TZ=UTC node dev/unit/waste_own_bin_types.mjs
// @deckt: custom_components/casora/scripts/local/00-finder.js#waste custom_components/casora/scripts/local/50-waste-out.js dashboards/casora/button_card_templates.json#casora_trash
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const store = {};
globalThis.window = globalThis;
loadSaverClock(window);   // casoraHomeWall: the waste tile counts days from the Home zone's today
globalThis.document = { querySelector: () => null };
globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();

const iso = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const CAL = 'calendar.waste';
const hass = { states: { [CAL]: { state: 'off', attributes: { friendly_name: 'Waste' } } }, entities: {}, devices: {} };
const wasteOf = (title, bin_types) => {
  window.CASORA_SETTINGS = bin_types === undefined ? {} : { bin_types };
  window._casoraTrashCal = { id: CAL, ts: Date.now(), ev: [{ summary: title, start: { date: iso(1) }, end: { date: iso(2) } }] };
  return window.casoraDevice.waste(hass, { trash_calendar: CAL });
};
const pink = 'var(--casora-color-pink, #ff4d70)';
const textile = { words: ['textil'], color: pink, icon: 'mdi:tshirt-crew' };

let W = wasteOf('Textilsammlung', { list: [textile] });
assert.equal(W.bins[0].label, 'Textilsammlung');
assert.equal(W.bins[0].color, pink);
assert.equal(W.bins[0].icon, 'mdi:tshirt-crew');
// A Studio accent is a CSS value: kept, the tint is mixed instead of parsed.
assert.equal(W.bins[0].tint, 'color-mix(in srgb, ' + pink + ' 25%, transparent)');
assert.ok(!/NaN/.test(W.bins[0].tint));
assert.equal(W.next.icon, 'mdi:tshirt-crew', 'next carries the icon');
assert.equal(W.next.color, pink);

// Own entry wins over the table ("bio" is the green bin there).
W = wasteOf('Biotonne', { list: [{ words: ['bio'], color: '#8F7E6D' }] });
assert.equal(W.bins[0].color, '#8F7E6D');
assert.equal(W.bins[0].label, 'Biotonne');
assert.equal(W.bins[0].icon, null, 'no own icon: none');
assert.ok(!('icon' in W.next), 'no own icon: next has no icon key');

// The Soft look keeps the own colour too.
window._casoraSoft = () => true;
W = wasteOf('Biotonne', { list: [{ words: ['bio'], color: '#8F7E6D' }] });
assert.match(W.bins[0].color, /#8F7E6D/);
delete window._casoraSoft;

// Words are plain text, not regex.
W = wasteOf('Biotonne', { list: [{ words: ['b.o'], color: '#111111' }] });
assert.notEqual(W.bins[0].color, '#111111');

// No words: skipped. Nothing stored and an empty list give the same result as before.
const plain = (t, bt) => { const b = wasteOf(t, bt).bins[0]; return [b.label, b.color, b.tint, b.icon]; };
for (const t of ['Biotonne', 'Restmüll', 'Gelber Sack', 'Textilsammlung']) {
  const base = plain(t);
  assert.deepEqual(plain(t, { list: [] }), base, t + ': empty list');
  assert.deepEqual(plain(t, { list: [{ words: [' '], color: '#123456' }] }), base, t + ': entry without words');
}
assert.equal(plain('Biotonne')[1], '#30D158');

// A hand-edited bad shape never breaks the tile: it counts as nothing stored.
for (const bad of [{ list: 'x' }, { list: { a: 1 } }, { list: [{ words: 'textil', color: '#111111' }] }, { list: [null, 5] }, 'x', 7]) {
  assert.deepEqual(plain('Biotonne', bad), plain('Biotonne'), 'bad shape ' + JSON.stringify(bad));
}

// Stored colour and icon end up in style attributes and icon names: only plain CSS colours and set:name icons are
// taken. A url(), an escape or !important would let a stored value load from elsewhere or override the look.
const own = (color, icon) => wasteOf('Textilsammlung', { list: [{ words: ['textil'], color, icon }] }).bins[0];
for (const ok of ['#8F7E6D', '#abc', pink, 'rgb(1, 2, 3)', 'hsl(10 50% 50% / .5)', 'rebeccapurple',
  'color-mix(in srgb, var(--casora-color-pink, #ff4d70) 60%, black)']) {
  assert.equal(own(ok).color, ok, 'colour kept: ' + ok);
}
for (const bad of ['url(https://example.invalid/t.png)', 'URL(//example.invalid/t.png)', 'image-set(x 1x)',
  'red !important', '\\75 rl(x)', 'red) url(x', 'var(--x, url(x))', 'attr(data-x)', 'expression(alert(1))',
  "red' onload='x", 'red;background:blue', 'red}x{', 7, { a: 1 }]) {
  const b = own(bad);
  assert.equal(b.color, '#FF9F0A', 'colour refused: ' + JSON.stringify(bad));
  assert.ok(!/url|image|attr|expression|!|\\/i.test(b.color + b.tint), 'nothing of it in colour or tint: ' + JSON.stringify(bad));
}
assert.equal(own(pink, 'mdi:tshirt-crew').icon, 'mdi:tshirt-crew');
assert.equal(own(pink, 'hass:delete').icon, 'hass:delete');
for (const bad of ['trash', '../x', 'mdi:x" onload="y', 'mdi:', ':x', 'mdi:a b', 5, { a: 1 }, ['mdi:x']]) {
  assert.equal(own(pink, bad).icon, null, 'icon refused: ' + JSON.stringify(bad));
}

// Popup: each bin row carries its bin's icon.
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const popup = new Function('states', 'entity', 'user', 'hass', 'variables', 'html', T.casora_trash.tap_action.casora_popup.content.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, ''));
const popIcons = (bt) => {
  const icons = [];
  wasteOf('Textilsammlung', bt);
  window._casoraUI = { tokens: {}, esc: String, hero: () => '', stage: () => '', group: (r, t) => { if (t === 'Tonnen') r.forEach((x) => icons.push(x.icon)); return ''; } };
  try { popup(hass.states, null, {}, hass, { trash_calendar: CAL }, null); } finally { delete window._casoraUI; }
  return icons;
};
assert.deepEqual(popIcons({ list: [textile] }), ['mdi:tshirt-crew'], 'popup row icon');
assert.deepEqual(popIcons({ list: [] }), ['mdi:trash-can-outline'], 'popup row default icon');

// Tile picture: empty with an own icon (the icon is drawn instead), the trash picture without.
const pic = new Function('hass', 'variables', T.casora_trash.entity_picture.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, ''));
wasteOf('Textilsammlung', { list: [textile] });
assert.equal(pic(hass, { trash_calendar: CAL }), '', 'own icon: no picture');
wasteOf('Textilsammlung', { list: [] });
assert.equal(pic(hass, { trash_calendar: CAL }), '/casora_assets/icons/trash.svg', 'no own icon: the trash picture');

// Tile icon colour in the Soft look: the light glyph only where the tile is active (state value, full bin circle);
// off duty the tile stays quiet on the sand circle, so the own icon keeps its bin colour (a white glyph vanished).
const tpl = (s) => new Function('hass', 'variables', s.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, ''));
const iconColor = tpl(T.casora_trash.styles.icon[0].color), active = tpl(T.casora_trash.state[0].value);
const realDevice = window.casoraDevice;
window._casoraSoft = () => true;
try {
  for (const [duty, days] of [[true, 1], [null, 0], [false, 1], [false, 0], [true, 3]]) {
    window.casoraDevice = { waste: () => ({ duty, days, next: { label: 'Textil', color: pink, icon: 'mdi:tshirt-crew' } }) };
    const want = active(hass, {}) ? 'var(--casora-waste-glyph, #fff) !important' : pink + ' !important';
    assert.equal(iconColor(hass, {}), want, 'tile icon colour, duty ' + duty + ', days ' + days);
  }
} finally { window.casoraDevice = realDevice; delete window._casoraSoft; }

// Put-out row: the own icon, and it stays after the toggle.
const notice = [];
window.casoraNotice = (d) => notice.push(d);
window.casoraDayWord = () => 'Morgen';
window._casoraUI = { group: (rows) => '<div>' + rows.map((r) => r.icon + '|' + r.endHtml).join('') + '</div>' };
const core = read('custom_components/casora/scripts/casora-core.js');
new Function('window', core.slice(core.indexOf('// casora-tap:start'), core.indexOf('// casora-tap:end')))(window);
new Function(read('custom_components/casora/scripts/local/50-waste-out.js'))();
W = wasteOf('Textilsammlung', { list: [textile] });
const html = window._casoraWasteOut.rowHtml(null, W);
assert.match(html, /mdi:tshirt-crew\|/, 'row icon');
assert.match(html, /&quot;icon&quot;:&quot;mdi:tshirt-crew&quot;/, 'icon is kept in the box data for the redraw');
console.log('waste own bin types ok');
