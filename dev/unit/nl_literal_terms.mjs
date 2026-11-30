// Dutch texts that read like word-for-word German (#273): "Zonnetip" sounds like a sunbathing tip, "Onderhoud op
// afstand" means remote service, "gekanteld" a window that fell over, "Kamer" for the 3D printer reads as a room.
// Checks every Dutch translation file (sources and built files) for the old literal forms.
//   LC_ALL=en_US.UTF-8 TZ=UTC node dev/unit/nl_literal_terms.mjs
// @deckt: custom_components/casora/translations/**/nl.json
import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../../custom_components/casora/', import.meta.url);
const FILES = ['translations/dashboard/phrases/nl.json', 'translations/panel/nl.json', 'translations/nl.json',
  'scripts/i18n/nl.json', 'panel/i18n/nl.json'];

// Only the Dutch side: object values, and the second half of a [regex, text] pattern pair.
function* texts(node) {
  if (typeof node === 'string') yield node;
  else if (Array.isArray(node)) {
    if (node.length === 2 && typeof node[0] === 'string' && node[0].startsWith('^')) { yield* texts(node[1]); return; }
    for (const v of node) yield* texts(v);
  } else if (node && typeof node === 'object') for (const v of Object.values(node)) yield* texts(v);
}

const OLD = [
  /zonnetip/i, /onderhoud op afstand/i, /rolluikautomatiek/i, /zonweringsautomatiek/i, /zonne-opwek/i, /zonaandeel/i,
  /zonvermogen/i, /\bzon (dekt|en accu|vandaag)\b/i, /rolluik\/jaloezie/i, /\bkamer(ventilator|licht)\b/i,
  /\bzendt, maar\b/i, /stootlucht/i, /plezierstand/i, /voordeligst/i, /\bnu voordelig\b/i, /verwarmingscircuit/i,
  /\bop stroom\b/i, /luchttip/i, /\bhoes/i, /^Kamer \{1\} %$/, /nog geen jaloezieën/i,
];
// A robot or tilt sensor that tipped over stays "gekanteld"; a window or door is "gekiept".
const TILT_OK = /^(Robot|Alarm:) gekanteld$/;

const bad = [];
for (const f of FILES) {
  const data = JSON.parse(fs.readFileSync(new URL(f, root), 'utf8'));
  for (const t of texts(data)) {
    for (const re of OLD) if (re.test(t)) bad.push(`${f}: ${re} in "${t}"`);
    if (/gekanteld/i.test(t) && !TILT_OK.test(t)) bad.push(`${f}: gekanteld in "${t}"`);
  }
  // Exact entries whose old text was a single plain word.
  const ex = data.exact || data;
  if (ex['Druckraum'] === 'Kamer') bad.push(`${f}: Druckraum → Kamer`);
  for (const k of ['Raum öffnen', 'Raum leer']) if (/ruimte/i.test(ex[k] || '')) bad.push(`${f}: ${k} → ${ex[k]}`);
}
assert.deepEqual(bad, [], 'old literal Dutch forms:\n' + bad.join('\n'));
console.log('ok nl_literal_terms');
