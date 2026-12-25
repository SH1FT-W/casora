// Calendar day words in every language: dayWord wrote "d. MMM." and German weekday and month names whatever the language
// ("tot 4. Jan.", "Donnerstag, 31. Dezember" in Dutch). Runs every dayWord caller with the real translator and a fixed clock
// (Thursday 19.11.2026): the end text of an appointment row, the "soon" headings (short weekday, long date), the
// "Als Nächstes:" head and hero lines, the Agenda tile, and the two other day headings (the calendar's day view and the
// waste popup's day card). German stays as it was; another language has no German name
// and no German "d. MMM." pattern, its date comes from Intl, and a day heading starts with a capital letter.
//   node dev/unit/calendar_day_words_i18n.mjs
// @deckt: custom_components/casora/scripts/local/06-kalender.js#dayWord,weekday,shortDate,cap,dayTitle,K.html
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

const at = (y, m, d, h = 0) => new RealDate(Date.UTC(y, m - 1, d, h));   // wall dates: the Display zone is the test's UTC
const ev = (name, start, end, allDay) => ({ name, start, end, allDay, cal: CAL.entity });
const MON_9 = [ev('Soon', at(2026, 11, 23, 9), at(2026, 11, 23, 10), false)];       // 4 days ahead: a weekday
const THU_9 = [ev('Later', at(2026, 11, 26, 9), at(2026, 11, 26, 10), false)];      // 7 days ahead: a date
const POPUP = [
  ev('Week', at(2026, 11, 21), at(2026, 11, 24), true),         // ends Mon 23.11.: "bis <weekday>"
  ev('Holiday', at(2026, 12, 10), at(2027, 1, 5), true),        // ends Mon 4.1.2027: "bis <date>"
].concat(MON_9, THU_9);
const wasteStates = { 'sensor.pmd': { entity_id: 'sensor.pmd', state: '1', attributes: { friendly_name: 'PMD', '2026-12-04': 'PMD' } } };
const wasteHass = { states: wasteStates, entities: {}, devices: {} };
// The day view's title and the waste popup's day card title of Friday 4 December (7+ days ahead: the long date).
const titles = (lang) => {
  state.lang = lang;
  K.ev = []; K.sel = '2026-12-04'; K.month = new Date(Date.UTC(2026, 11, 1));
  const day = text(K.html('day', { calendars: [] }));
  K.wsec('wmonth', wasteStates, wasteHass, { trash_sensors: { 'sensor.pmd': 'PMD' } });
  K.w.month = new Date(Date.UTC(2026, 11, 1)); K.w.sel = '2026-12-04';
  return day + '\n' + text(K.html('wday'));
};
const text = (html) => window.casoraTr(html).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '\n').replace(/\s*\n\s*/g, '\n').trim();
const tileStates = (start, end, allDay) => ({ [CAL.entity]: { state: 'off', attributes: { message: 'Tile', start_time: start, end_time: end, all_day: allDay } } });
const tileOf = (day) => K.tile(tileStates(day + ' 09:00:00', day + ' 10:00:00'), {});
// The narrow tile's short form stands alone, without the title behind it: it is translated too.
const narrow = (lang, start, end, allDay = false) => { state.lang = lang; K.ev = []; return text(K.tileForms(tileStates(start, end, allDay), {}).short); };
const SHORT = { de: ['Heute', 'Morgen', 'Morgen 09:00'], en: ['Today', 'Tomorrow', 'Fri 9:00 AM'], es: ['Hoy', 'Mañana', 'Mañana 09:00'],
  fr: ["Aujourd'hui", 'Demain', 'Demain 09:00'], it: ['Oggi', 'Domani', 'Domani 09:00'], nl: ['Vandaag', 'Morgen', 'Morgen 09:00'],
  pl: ['Dziś', 'Jutro', 'Jutro 09:00'], pt: ['Hoje', 'Amanhã', 'Amanhã 09:00'], nb: ['I dag', 'I morgen', 'I morgen 09:00'], sk: ['Dnes', 'Zajtra', 'Zajtra 09:00'] };
for (const [lang, want] of Object.entries(SHORT)) {
  assert.deepEqual([narrow(lang, '2026-11-19', '2026-11-20', true), narrow(lang, '2026-11-20', '2026-11-21', true), narrow(lang, '2026-11-20 09:00:00', '2026-11-20 10:00:00')], want, lang);
}
// 12 hours in the profile: tomorrow by its weekday, a date without the time.
const profileClock = window.casoraUse12;
window.casoraUse12 = () => true;
for (const lang of Object.keys(SHORT)) {
  const fri = lang === 'de' ? 'Fr' : at(2026, 11, 20).toLocaleDateString(lang, { weekday: 'short', timeZone: 'UTC' });
  const date = lang === 'de' ? '26. Nov.' : at(2026, 11, 26).toLocaleDateString(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  assert.deepEqual([narrow(lang, '2026-11-20 09:00:00', '2026-11-20 10:00:00'), narrow(lang, '2026-11-26 09:00:00', '2026-11-26 10:00:00')], [fri + ' 9:00 AM', date], lang + ', 12 hours');
}
window.casoraUse12 = profileClock;
// Every caller of dayWord: the popup's soon list (headings and row end texts), the head and hero lines, the Agenda tile.
const shown = (lang, evs) => {
  state.lang = lang;
  K.ev = evs;
  return text(K.html('up', {})) + '\n' + text(K.html('head', {})) + '\n' + text(K.html('hero', {})) + '\n' + window.casoraTr(tileOf(evs === MON_9 ? '2026-11-23' : '2026-11-26'));
};

// German, the source language: as before.
let de = shown('de', POPUP);
for (const t of ['\nMontag\n', '\nDonnerstag, 26. November\n', 'Mock · bis Mo\n', 'Mock · bis 4. Jan.\n', '\nDonnerstag, 10. Dezember\n']) assert.ok(de.includes(t), JSON.stringify(t) + ' in ' + JSON.stringify(de));
de = shown('de', MON_9);
assert.ok(de.includes('Als Nächstes: Mo 09:00 | Soon') && de.includes('Als Nächstes: Mo 09:00 · Soon') && de.endsWith('\nMo 09:00 · Tile'), de);
de = shown('de', THU_9);
assert.ok(de.includes('Als Nächstes: 26. Nov. 09:00') && de.endsWith('\n26. Nov. 09:00 · Tile'), de);

const deTitles = titles('de');
assert.ok(deTitles.startsWith('Freitag, 4. Dezember\n') && deTitles.includes('\nFreitag, 4. Dezember\n'), deTitles);

// Every other language: the date and weekday come from Intl in that language, a heading starts with a capital letter,
// and no German name or German "d. MMM." pattern is left.
const GERMAN = /Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|Dezember|\bMo\b|\d{1,2}\. [A-ZÄÖÜ]/;   // ("November" is English too)
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fmt = (lang, d, o) => d.toLocaleDateString(lang, Object.assign({ timeZone: 'UTC' }, o));
for (const lang of ['en', 'es', 'fr', 'it', 'nl', 'pl', 'pt', 'nb', 'sk']) {
  const mon = at(2026, 11, 23), thu = at(2026, 11, 26), jan = at(2027, 1, 4);
  const wkShort = fmt(lang, mon, { weekday: 'short' }), wkLong = cap(fmt(lang, mon, { weekday: 'long' }));
  const longThu = cap(fmt(lang, thu, { weekday: 'long', day: 'numeric', month: 'long' }));
  const longDec = cap(fmt(lang, at(2026, 12, 10), { weekday: 'long', day: 'numeric', month: 'long' }));
  const shortThu = fmt(lang, thu, { day: 'numeric', month: 'short' }), shortJan = fmt(lang, jan, { day: 'numeric', month: 'short' });
  const where = (t) => lang + ': ' + t;
  const fri = cap(fmt(lang, at(2026, 12, 4), { weekday: 'long', day: 'numeric', month: 'long' })), tt = titles(lang);
  assert.ok(!GERMAN.test(tt) && tt.startsWith(fri + '\n') && tt.includes('\n' + fri + '\n'), where('day titles: ' + tt));   // day view and waste day card, capital first
  const popup = shown(lang, POPUP), mon9 = shown(lang, MON_9), thu9 = shown(lang, THU_9);
  assert.ok(!GERMAN.test(popup + mon9 + thu9), where(popup + mon9 + thu9));
  for (const t of ['\n' + wkLong + '\n', '\n' + longThu + '\n', '\n' + longDec + '\n']) assert.ok(popup.includes(t), where(JSON.stringify(t) + ' in ' + JSON.stringify(popup)));   // headings, capital first
  assert.ok(new RegExp('Mock · .+ ' + wkShort.replace('.', '\\.') + '\\n').test(popup), where('row end, weekday: ' + popup));
  assert.ok(new RegExp('Mock · .+ ' + shortJan.replace('.', '\\.') + '\\n').test(popup), where('row end, date: ' + popup));
  const nine = lang === 'en' ? '9:00 AM' : '09:00';   // 12 hours where the language (or the profile) uses them, like the clock
  assert.ok(mon9.includes(wkShort + ' ' + nine) && mon9.endsWith(wkShort + ' ' + nine + ' · Tile'), where(mon9));   // head, hero, tile: weekday
  assert.ok(thu9.includes(shortThu + ' ' + nine) && thu9.endsWith(shortThu + ' ' + nine + ' · Tile'), where(thu9));   // and date
}
console.log('calendar_day_words_i18n: ok');
