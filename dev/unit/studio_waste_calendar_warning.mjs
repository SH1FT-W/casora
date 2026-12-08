// Studio uses the shared configured/detected Waste-calendar rule and keeps picked calendars listed.
//   node dev/unit/studio_waste_calendar_warning.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const studio = read('custom_components/casora/panel/casora-panel-personal.js');
const phrase = 'Abfallkalender: Die Begrüßungszeile lässt ihn aus.';
assert.match(studio, /casoraWasteCalendar\(hass, c\.entity, S\.waste && S\.waste\.calendar\)/, 'the warning uses the shared rule and the draft setting');
assert.match(studio, /calRow\.appendChild\(w\)/, 'the warning is attached to the picked calendar row');
assert.match(studio, /S\.calendars\.forEach/, 'picked calendar rows remain listed');
assert.match(studio, /ent\(c\.entity, \["calendar"\], \(v\) => \{ c\.entity = v; redrawCalendar\(\); \}\)/, 'changing the picked calendar redraws its warning');
for (const lang of ['de', 'en', 'es', 'fr', 'it', 'nl', 'nb', 'pl', 'pt']) {
  const json = JSON.parse(read(`custom_components/casora/translations/panel/${lang}.json`));
  assert.ok(json.exact && json.exact[phrase], `${lang} has the warning`);
}
console.log('studio waste calendar warning ok');
