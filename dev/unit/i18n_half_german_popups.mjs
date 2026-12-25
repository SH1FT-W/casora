// Nine popup texts stayed German or half German in every other language. The switch row's history label ("Zuletzt
// eingeschaltet", "Zuletzt ausgeschaltet", "Zuletzt geändert") had no phrase for the whole text, so a general rule
// translated one half only ("Laatst eingeschaltet"). The network popup's big word ("Geringer Download", "Aktiver
// Upload", ...) had no phrase either, so it stayed German. Nine texts in all nine languages, through the real
// runtime translator, and German unchanged. The German texts are read from the button-card templates, so a renamed
// text fails here. Other "Zuletzt" texts keep their own phrase.   node dev/unit/i18n_half_german_popups.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_switch,casora_network,casora_popup_network,
// @deckt: tools/build-i18n.py,
// @deckt: custom_components/casora/scripts/casora-i18n.js,
// @deckt: custom_components/casora/translations/dashboard/phrases/en.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/nl.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/fr.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/es.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/it.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/nb.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/pl.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/pt.json,
// @deckt: custom_components/casora/translations/dashboard/phrases/sk.json
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { phrases } from './lib/i18n_phrases.mjs';

const read = (f) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const i18n = read('custom_components/casora/scripts/casora-i18n.js');
function translator(lang) {
  const win = { __casoraI18nPhrases: phrases() };
  const doc = { querySelector: (q) => (q === 'home-assistant' ? { hass: { locale: { language: lang } } } : null), addEventListener() {} };
  try { new Function('window', 'document', 'customElements', 'MutationObserver', i18n)(win, doc, { whenDefined: () => new Promise(() => {}), get: () => null }, class { observe() {} }); } catch (e) { /* DOM watcher without a browser */ }
  return win.casoraTr;
}

// The German source texts live in the templates. Each copy that shows them is checked on its own, so a rename in one copy
// fails here. Every string of a copy, flattened, so a text inside a JS body is found.
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const strings = (o) => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(strings) : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []);
const copy = (name, key) => { assert.ok(T[name]?.[key], 'template ' + name + '/' + key + ' exists'); return strings(T[name][key]).join('\n'); };
for (const s of ["'Zuletzt eingeschaltet'", "'Zuletzt ausgeschaltet'", "'Zuletzt geändert'"]) assert.ok(copy('casora_switch', 'tap_action').includes(s), 'casora_switch has ' + s);
for (const [name, key] of [['casora_network', 'icon_tap_action'], ['casora_popup_network', 'icon_tap_action'], ['casora_popup_network', 'tap_action']]) {
  const text = copy(name, key), where = name + '/' + key;
  assert.ok(text.includes("{ Gering: 'Geringer', Aktiv: 'Aktiver', Hoch: 'Starker' }"), where + ' has the three size words');
  assert.ok(text.includes("+ ' ' + dir"), where + ' joins the size word and the direction with a space');
  assert.ok(text.includes("? 'Upload' : 'Download'"), where + ' has the direction words');
}

// Columns: en, nl, fr, es, it, nb, pl, pt, sk, in this order.
const TEXTS = [
  ['Zuletzt eingeschaltet', ['Last turned on', 'Laatst ingeschakeld', 'Dernier allumage', 'Último encendido', 'Ultima accensione', 'Sist slått på', 'Ostatnio włączono', 'Última vez ligado', 'Naposledy zapnuté']],
  ['Zuletzt ausgeschaltet', ['Last turned off', 'Laatst uitgeschakeld', 'Dernière extinction', 'Último apagado', 'Ultimo spegnimento', 'Sist slått av', 'Ostatnio wyłączono', 'Última vez desligado', 'Naposledy vypnuté']],
  ['Zuletzt geändert', ['Last changed', 'Laatst gewijzigd', 'Dernière modification', 'Último cambio', 'Ultima modifica', 'Sist endret', 'Ostatnio zmieniono', 'Última alteração', 'Naposledy zmenené']],
  ['Geringer Download', ['Light download', 'Weinig download', 'Réception faible', 'Bajada ligera', 'Download leggero', 'Lett nedlasting', 'Słabe pobieranie', 'Download ligeiro', 'Slabé sťahovanie']],
  ['Geringer Upload', ['Light upload', 'Weinig upload', 'Envoi faible', 'Subida ligera', 'Upload leggero', 'Lett opplasting', 'Słabe wysyłanie', 'Upload ligeiro', 'Slabé odosielanie']],
  ['Aktiver Download', ['Active download', 'Reguliere download', 'Réception active', 'Bajada activa', 'Download attivo', 'Aktiv nedlasting', 'Aktywne pobieranie', 'Download ativo', 'Aktívne sťahovanie']],
  ['Aktiver Upload', ['Active upload', 'Reguliere upload', 'Envoi actif', 'Subida activa', 'Upload attivo', 'Aktiv opplasting', 'Aktywne wysyłanie', 'Upload ativo', 'Aktívne odosielanie']],
  ['Starker Download', ['Heavy download', 'Zware download', 'Réception forte', 'Bajada intensa', 'Download intenso', 'Kraftig nedlasting', 'Intensywne pobieranie', 'Download intenso', 'Silné sťahovanie']],
  ['Starker Upload', ['Heavy upload', 'Zware upload', 'Envoi fort', 'Subida intensa', 'Upload intenso', 'Kraftig opplasting', 'Intensywne wysyłanie', 'Upload intenso', 'Silné odosielanie']],
];
const LANGS = ['en', 'nl', 'fr', 'es', 'it', 'nb', 'pl', 'pt', 'sk'];

// Every phrase file is in the table (a new language must be added here too).
const FILES = fs.readdirSync(new URL('../../custom_components/casora/translations/dashboard/phrases/', import.meta.url))
  .filter((f) => f.endsWith('.json') && f !== 'de.json').map((f) => f.slice(0, -5)).sort();
assert.deepEqual(FILES, [...LANGS].sort(), 'every phrase file is checked');

for (const l of LANGS) {
  const tr = translator(l);
  for (const [text, row] of TEXTS) assert.equal(tr(text), row[LANGS.indexOf(l)], `${l}: „${text}“`);
}

// German stays German, and the other "Zuletzt" texts keep their own phrase.
const de = translator('de');
for (const [text] of TEXTS) assert.equal(de(text), text, `de: „${text}“ unchanged`);
assert.equal(translator('en')('Zuletzt aktualisiert'), 'Last updated');
assert.equal(translator('nl')('Zuletzt gedruckt'), 'Laatst geprint');
assert.equal(translator('fr')('Zuletzt gesehen'), 'Vu pour la dernière fois');
assert.equal(translator('nl')('Zuletzt'), 'Laatst');

console.log('i18n_half_german_popups: ok (' + LANGS.join(', ') + ')');
