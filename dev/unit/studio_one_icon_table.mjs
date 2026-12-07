// The Studio and the dashboards draw Casora's icons from one table, scripts/casora-icons.js: the Studio imports it
// itself before its first draw (a Studio opened straight has no dashboard scripts), keeps only its preview glyphs,
// and the media script no longer swaps skip_next/skip_previous at run time.
//   node dev/unit/studio_one_icon_table.mjs
// @deckt: custom_components/casora/panel/casora-panel.js#_load,casoraIconList,casoraIconsReady,iconUrl,iconData
// @deckt: custom_components/casora/scripts/casora-icons.js#CASORA_ICONS
// @deckt: custom_components/casora/scripts/local/05-standard-medien.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadPanel } from './lib/testhaus.mjs';

const root = new URL('../../custom_components/casora/', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

// The shared table, as a dashboard page runs it.
const table = {};
new Function('window', read('scripts/casora-icons.js'))({ set CASORA_ICONS(v) { Object.assign(table, v); } });
const d = (name) => decodeURIComponent(String(table[name]).replace(/^data:image\/svg\+xml,/, ''));

// skip_next/skip_previous are the rounded triangles; the media script does not swap them.
assert.match(d('skip_next'), /Q2\.800/, 'skip_next is the rounded forward triangles');
assert.match(d('skip_previous'), /Q23\.800/, 'skip_previous is the rounded backward triangles');
assert.ok(!/CASORA_ICONS\.skip_/.test(read('scripts/local/05-standard-medien.js')), 'the media script no longer swaps skip icons');

// The nine glyphs that lived only in the Studio, and the three the Studio did not offer.
for (const n of ['kids-room', 'clock', 'carousel', 'garage', 'mailbox', 'stairs', 'attic', 'terrace', 'car', 'calendar-day', 'calendar', 'updates-restart']) {
  assert.ok(table[n], n + ' is in casora-icons.js');
}

// clock keeps the dashboard's outline clock with hour marks (assets/icons/clock.svg), not the Studio's filled one
// (owner, 04.12.2026: "wir bleiben bei A").
assert.equal(d('clock'), fs.readFileSync(new URL('assets/icons/clock.svg', root), 'utf8'), 'clock is the dashboard clock.svg');

const { I, P } = await loadPanel();
delete globalThis.CASORA_ICONS;

// A Studio without the shared table asks for casora-icons.js before _load goes on to draw anything.
const imports = [];
const releases = [];
globalThis.casoraImportScript = (p) => { imports.push(p); return new Promise((r) => { releases.push(r); }); };
let gated = false;
const fake = {
  _saving: false, _dashUrl: 'x', _wireLeaveGuard() {}, _isDirty: () => false,
  _gateOnReqs: async () => { gated = true; return true; },
};
const done = P._load.call(fake);
await new Promise((r) => setImmediate(r));
assert.ok(imports.includes('casora-icons.js'), 'the Studio requests the shared icon table');   // and casora-time.js (studio_clock_shared.mjs)
assert.equal(gated, false, 'nothing is drawn while the import runs');
assert.ok(!I.casoraIconList().includes('garage') && !I.casoraIconList().includes('kitchen'), 'no backup copy: shared glyphs are missing while the import runs');
globalThis.CASORA_ICONS = table;
releases.forEach((r) => r());
await done;
assert.equal(gated, true, 'the load goes on once the table is there');

// The icon list is the shared table plus the bundled files, without the Studio-only glyphs.
const list = I.casoraIconList();
for (const n of ['calendar-day', 'calendar', 'updates-restart', 'garage', 'skip_next']) assert.ok(list.includes(n), n + ' is offered');
for (const n of ['tile', 'room', 'badge', 'smartsort', 'mdi-fan', 'weather']) assert.ok(!list.includes(n), n + ' is not offered');
assert.equal(I.iconUrl('garage'), table.garage, 'a shared glyph is drawn from the shared table');
assert.ok(/^data:image\/svg/.test(I.iconUrl('tile')), 'a Studio-only glyph still draws');

// With the table there, no second import.
imports.length = 0;
await I.casoraIconsReady();
assert.deepEqual(imports, [], 'no import when the table is there');
console.log('ok studio_one_icon_table');
