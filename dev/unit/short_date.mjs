// The shared "day + short month" text of every "since" line (Ria: "sinds 21-11, is dat november?"): the language's own
// short form, in the Display zone. And the invariant behind it: no other script builds day + month as two digits.
//   node dev/unit/short_date.mjs
// @deckt: custom_components/casora/scripts/casora-time.js#casoraShortDate custom_components/casora/scripts/local/00-finder.js#casoraDayMonth
import fs from 'node:fs';
import assert from 'node:assert/strict';

process.env.TZ = 'America/New_York';   // the device; the Display zone below is Amsterdam
const dir = new URL('../../custom_components/casora/scripts/', import.meta.url);
const load = (loc) => {
  const win = { casoraLocale: () => loc };
  new Function('window', 'document', fs.readFileSync(new URL('casora-time.js', dir), 'utf8'))(win, { querySelector: () => null });
  return win;
};
const server = { locale: { time_zone: 'server' }, config: { time_zone: 'Europe/Amsterdam' } };
// 21 Nov 2026, 23:30 in New York is 22 Nov, 05:30 in Amsterdam.
const t = Date.UTC(2026, 10, 22, 4, 30);
for (const [loc, want] of [['de-DE', '21. Nov.'], ['en-US', 'Nov 21'], ['nl-NL', '21 nov']]) {
  // Intl decides the dot ("nov." in older ICU data, "nov" in newer): compare without the closing dot of the month.
  assert.equal(load(loc).casoraShortDate(Date.UTC(2026, 10, 21, 12), server).replace(/(nov)\.$/, '$1'), want, loc);
}
const w = load('nl-NL');
const nodot = (x) => x.replace(/\.$/, '');
assert.equal(nodot(w.casoraShortDate(t, null)), '21 nov', 'device zone: still the 21st in New York');
assert.equal(nodot(w.casoraShortDate(t, server)), '22 nov', 'Display zone: already the 22nd in Amsterdam');
assert.equal(nodot(w.casoraShortDate(new Date(t), server)), '22 nov', 'a Date works too');

// Invariant: the "since" texts' day + month in two digits (day: '2-digit', month: '2-digit', no weekday or year) is built
// nowhere outside the helper. Other date formats (coffee, charts, the panel's draft stamp) are not checked here.
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'i18n' ? [] : walk(new URL(e.name + '/', d))) : [new URL(e.name, d)]));
const hits = walk(dir).filter((f) => f.pathname.endsWith('.js')).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n')
  .filter((l) => /toLocale(Date)?String/.test(l) && /day: '2-digit', month: '2-digit'/.test(l) && !/weekday|year/.test(l)).map(() => f.pathname.split('/').pop()));
assert.deepEqual(hits, [], 'day + month in digits outside the helper: ' + hits);
const tpl = JSON.parse(fs.readFileSync(new URL('../../../dashboards/casora/button_card_templates.json', dir), 'utf8'));
for (const k of ['casora_popup_contacts', 'casora_switch']) assert.ok(JSON.stringify(tpl[k]).includes('casoraShortDate'), k + ' uses the helper');

// The dates that are no word (not today, tomorrow or a weekday) in the four places that wrote day.month. in digits for
// every language: German keeps the digits, every other language gets the short date.
let lang = 'de';
Object.assign(globalThis, { window: globalThis, addEventListener() {}, setTimeout: () => 0, casoraLocale: () => lang,
  document: { querySelector: () => null }, customElements: { whenDefined: () => new Promise(() => {}), get: () => null } });
const script = (p) => new Function(fs.readFileSync(new URL(p, dir), 'utf8'))();
for (const p of ['casora-time.js', 'local/00-finder.js', 'local/11-fussball.js', 'local/43-aufgaben.js']) script(p);
window.casoraTr = (x) => (lang !== 'de' && x === 'Do' ? 'Thu' : x);   // the translator's word for the weekday
window._casoraUI = { tokens: {} };
const due = new Date(2026, 11, 31, 20, 45), now = new Date(2026, 11, 20, 12);
const F = window._casoraFootball;
const duel = { res: 'W', my: 2, their: 1, opp: 'Cagliari', date: new Date(2025, 0, 5, 18) };
const places = () => ({
  dayWord: window.casoraDayWord(due, { now }),
  greeting: (window.casoraDevice = { waste: () => ({ today: '2026-12-20', bins: [{ label: 'Bio', days: 11 }] }) },
    window.casoraHomeNext({ states: {} }, { casora_greeting_next: true }, now)),
  todo: window._casoraTasks.dueWord('2026-12-31', now).text,
  todoTimed: window._casoraTasks.dueWord(due.toISOString(), now).text,
  football: F.when(due, now) + ' | ' + F.day(due, now),
  duel: /<small>([^<]*)<\/small>/.exec(F.duelsHtml({ duels: [duel] }))[1],
});
assert.deepEqual(places(), { dayWord: '31.12.', greeting: '31.12. Bio', todo: '31.12.', todoTimed: '31.12. 20:45', football: 'Do 31.12. | Do 31.12.', duel: '05.01.25' });
for (const [loc, d, old] of [['en-US', 'Dec 31', 'Jan 5 2025'], ['nl-NL', '31 dec', '5 jan 2025']]) {
  lang = loc;
  assert.deepEqual(places(), { dayWord: d, greeting: d + ' Bio', todo: d, todoTimed: d + ' 20:45', football: 'Thu ' + d + ' | Thu ' + d, duel: old }, loc);
}
console.log('ok short_date');
