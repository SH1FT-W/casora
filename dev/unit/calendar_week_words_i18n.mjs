// Calendar week view in every language: each row wrote a German weekday letter pair and "4." whatever the language, and the
// "more" line "+1 weitere" kept its German words, because the leading "+" stops the phrase pattern "^(\d+) weitere$".
// Runs the week view (Thursday 19.11.2026, five appointments on the Thursday) with the real translator. German stays as it
// was; another language has no German weekday, no "weitere", and its weekday comes from Intl.
//   node dev/unit/calendar_week_words_i18n.mjs
// @deckt: custom_components/casora/scripts/local/06-kalender.js#weekday,K.html
process.env.TZ = 'UTC';   // the device zone, so that wall dates and device dates agree
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { phrases } from './lib/i18n_phrases.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

const RealDate = Date, NOW = new RealDate(2026, 10, 19, 12).getTime();
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
};
const state = { lang: 'nl' };
globalThis.window = globalThis;
globalThis.document = { querySelector: (q) => (q === 'home-assistant' ? { hass: { locale: { language: state.lang } } } : null), addEventListener() {} };
globalThis.addEventListener = () => {};
globalThis.setTimeout = () => 0;
globalThis.__casoraI18nPhrases = phrases();
const read = (p) => fs.readFileSync(new URL('../../custom_components/casora/' + p, import.meta.url), 'utf8');
try { new Function('window', 'document', 'customElements', 'MutationObserver', read('scripts/casora-i18n.js'))(globalThis, document, { whenDefined: () => new Promise(() => {}), get: () => null }, class { observe() {} }); } catch (e) { /* DOM watcher without a browser */ }
assert.ok(window.casoraTr && window.casoraLocale, 'translator loaded');
loadSaverClock(globalThis);
new Function(read('scripts/local/00-finder.js'))();
window._casoraUI = {
  tokens: { ink: '#fff', ink2: '#ccc', ink3: '#999', fill: '#333', accent: '#0a84ff', green: '#30d158', font: 'system-ui' },
  esc: (t) => String(t), soft: () => false,
  line: (head, subs) => '<p>' + head + ' | ' + subs.join(' | ') + '</p>',
  hero: (o) => '<p>' + o.sub + '</p>',
};
const CAL = { entity: 'calendar.mock_a', name: 'Mock' };
window.casoraCalendars = () => [CAL];
new Function(read('scripts/local/06a-kalender-filter.js'))();
new Function(read('scripts/local/06-kalender.js'))();
const K = window._casoraCalendar;
K.hide = {};

const at = (y, m, d, h = 0) => new RealDate(Date.UTC(y, m - 1, d, h));
const ev = (name, h) => ({ name, start: at(2026, 11, 19, h), end: at(2026, 11, 19, h + 1), allDay: false, cal: CAL.entity });
K.ev = [9, 10, 11, 12, 13].map((h) => ev('E' + h, h));   // five on the Thursday: four rows and "+1 more"
const text = (html) => window.casoraTr(html).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '\n').replace(/\s*\n\s*/g, '\n').trim();
const week = (lang) => { state.lang = lang; return text(K.html('week', {})); };

const de = week('de');
assert.ok(de.includes('\nMo\n16.\n') && de.includes('\nDo\n19.\n') && de.includes('\nSo\n22.\n') && de.includes('\n+1 weitere\n'), de);

// Every other language: weekday from Intl, the day number alone, the "more" line translated, no German word left.
const GERMAN = /\bweitere\b|\b(Mo|Di|Mi|Do|Fr|Sa|So)\b|\d\./;
for (const lang of ['en', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'nb', 'sk']) {
  const out = week(lang), where = lang + ': ' + out;
  assert.ok(!GERMAN.test(out), where);
  for (let d = 16; d <= 22; d++) assert.ok(out.includes('\n' + at(2026, 11, d).toLocaleDateString(lang, { weekday: 'short', timeZone: 'UTC' }) + '\n' + d + '\n'), where);
  const more = out.match(/\n\+1 (.+)\n/);
  assert.ok(more && more[1] !== 'weitere', where);
}
console.log('calendar_week_words_i18n: ok');
