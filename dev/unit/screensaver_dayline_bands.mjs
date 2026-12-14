// @deckt: custom_components/casora/scripts/local/46-screensaver.js#S.dayLine,S.dayBands,DRAW.linie,CSS custom_components/casora/scripts/casora-time.js#casoraNextDay
// Day line: all-day appointments and appointments ending past the same wall time the next day are Bands (strips above the
// line), never Bars, never the lead. At most 3 rows, the Band that ends soonest gets a row first, the rest is counted
// in "+N" at the top right. A Band that runs past the window says until when, in every language.
// (The layout test with Bands on screen is dev/unit/screensaver_dayline_layout.mjs.)
//   node dev/unit/screensaver_dayline_bands.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { phrases } from './lib/i18n_phrases.mjs';
import { loadDayWord } from './lib/day_word.mjs';
import { loadSaverClock } from './lib/core_clock.mjs';

process.env.TZ = 'America/New_York';
const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const win = { matchMedia: () => ({ matches: false }) };
loadSaverClock(win);
loadDayWord(win);
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(read('custom_components/casora/scripts/local/46-screensaver.js'), box);
const S = win._casoraSaver;

const hass = { locale: { time_format: '24' }, themes: { darkMode: false }, states: {} };
// Fri 20.11.2026 is "today"; the window of a day line at 19:00 runs from 16:00 to Saturday 10:00.
const at = (d, h, m) => +new Date(2026, 10, d, h, m || 0);
const ev = (title, d, h, m, mins, cal) => ({ title, start: at(d, h, m), end: at(d, h, m) + mins * 60000, allDay: false, cal });
// All-day as Home Assistant gives it: start at 00:00 of the first day, end at 00:00 after the last day.
const allday = (title, d0, d1, cal) => ({ title, start: at(d0, 0), end: at(d1 + 1, 0), allDay: true, cal });
const draw = (events, now, h = hass) => S.html('linie', S.context({ hass: h, now: new Date(now), vars: {}, sun: null, wx: null, rooms: [], cals: ['a', 'b', 'c'], events }));
const headOf = (html) => { const m = html.match(/class="cs-sum cs-accent"><b>(.*?)<\/b>(.*?)<\/div>/); return [m[1], m[2]]; };
const NOW = at(20, 19, 0);

// ---- 1. What is a Band: all-day, or longer than 24 h. Never a Bar, never the lead. ----
{
  const m = S.dayLine([allday('Holiday', 20, 24), ev('Hotel', 20, 14, 0, 52 * 60), ev('Night shift', 20, 22, 0, 24 * 60), ev('Dinner', 20, 20, 0, 60), ev('Long ago', 10, 8, 0, 60)], NOW);
  assert.deepEqual(m.items.map((i) => i.e.title).sort(), ['Dinner', 'Night shift'], 'exactly 24 h is still a Bar; the all-day one and the 52 h one are not');
  assert.deepEqual(m.bands.list.map((b) => b.e.title).sort(), ['Holiday', 'Hotel']);
  assert.equal(m.lead.title, 'Dinner', 'a Band never leads (the next Bar does)');
  // Running all-day and a running 52 h item, one timed item to come: that one leads.
  const only = S.dayLine([allday('Holiday', 20, 20), ev('Hotel', 20, 14, 0, 52 * 60), ev('Dinner', 20, 20, 0, 60)], NOW);
  assert.equal(only.lead.title, 'Dinner');
  assert.equal(S.dayLine([allday('Holiday', 20, 20), ev('Hotel', 20, 14, 0, 52 * 60)], NOW).lead, null, 'Bands only: nobody leads');
  assert.deepEqual(headOf(draw([allday('Holiday', 20, 20)], NOW)), ['Heute keine Termine', ''], 'only an all-day item today: the headline stays calm');
  // A timed appointment over 24 h that started today is still something today, though it is no Bar and no lead.
  assert.deepEqual(headOf(draw([allday('Holiday', 20, 20), ev('Hotel', 20, 14, 0, 52 * 60)], NOW)), ['Heute nichts mehr', ''], 'a long timed one that started today: nothing more, not no appointments');
  // No Bars for them in the markup either.
  const html = draw([allday('Holiday', 20, 20), ev('Hotel', 20, 14, 0, 52 * 60), ev('Dinner', 20, 20, 0, 60)], NOW);
  assert.equal((html.match(/class="cs-seg/g) || []).length, 1, 'the Bar of Dinner only');
}

// ---- 2. Rows: at most 3, the Band that ends soonest first, midnight shares a row, the rest in "+N" ----
// The prototype's test day with 7 Bands. Ends: Birthday and Recycling Sat 00:00; Sinterklaas, Office closed and Grandma
// Sun 00:00; Hotel Sun 18:00; School holiday Sun 29.11. 00:00.
const SEVEN = [allday('Birthday', 20, 20, 'a'), allday('School holiday', 19, 28, 'b'), ev('Hotel', 20, 14, 0, 52 * 60, 'a'), allday('Sinterklaas', 21, 21, 'c'),
  allday('Grandma visiting', 18, 21, 'b'), allday('Recycling', 20, 20, 'c'), allday('Office closed', 21, 21, 'b')];
{
  const m = S.dayLine(SEVEN, NOW), row = Object.fromEntries(m.bands.list.map((b) => [b.e.title, b.row]));
  assert.deepEqual(row, { Birthday: 0, Recycling: 1, Sinterklaas: 0, 'Office closed': 1, 'Grandma visiting': 2 }, 'soonest end first; the rest is not shown');
  assert.equal(row.Birthday, row.Sinterklaas, 'two that meet at midnight share a row');
  assert.deepEqual([m.bands.rows, m.bands.more], [3, 2], 'at most 3 rows; the two that end last are counted');
  // Fewer Bands: only the rows they need, no count.
  const two = S.dayLine([allday('Birthday', 20, 20), allday('Sinterklaas', 21, 21)], NOW).bands;
  assert.deepEqual([two.rows, two.more], [1, 0]);
  assert.equal(S.dayLine([], NOW).bands.rows, 0);
  assert.equal(S.dayLine([], NOW).bands.h, 0, 'no Bands: the body keeps all its room');
  // What is out of the window is no Band: ended on Thursday, starts on Sunday.
  assert.equal(S.dayLine([allday('Old', 17, 18), allday('Later', 22, 23)], NOW).bands.rows, 0);
}

// ---- 3. The markup: Bands in their own strip, "+N" at the top right, a Band in row 0 stops before it ----
const bandsOf = (html) => [...html.matchAll(/<div class="cs-band( cs-tm)?" style="([^"]*)"><b data-no-i18n>(.*?)<\/b>(?:<small>(.*?)<\/small>)?<\/div>/g)]
  .map((x) => ({ tm: !!x[1], style: x[2], title: x[3], end: x[4] || '' }));
const moreOf = (html) => { const x = html.match(/<em class="cs-bmore">\+(\d+)<\/em>/); return x ? Number(x[1]) : 0; };
{
  const html = draw(SEVEN, NOW), b = bandsOf(html);
  assert.deepEqual(b.map((x) => x.title).sort(), ['Birthday', 'Grandma visiting', 'Office closed', 'Recycling', 'Sinterklaas']);
  assert.equal(moreOf(html), 2, 'the Bands\' "+N" counts Bands only');
  assert.ok(!/class="cs-more"/.test(html), 'the appointments\' "+N" is not touched by Bands');
  const get = (t) => b.find((x) => x.title === t);
  assert.ok(get('Sinterklaas').tm && get('Office closed').tm && !get('Birthday').tm && !get('Recycling').tm, 'tomorrow\'s Bands are dimmed');
  assert.match(get('Birthday').style, /right:max\(/, 'a Band in row 0 stops before the count');
  assert.doesNotMatch(get('Recycling').style, /max\(/, 'a Band in row 1 does not');
  assert.ok(!/cs-bmore/.test(draw(SEVEN.slice(0, 3), NOW)) && !/max\(/.test(draw(SEVEN.slice(0, 3), NOW)), 'no count, no stop');
  assert.match(html, /class="cs-body" style="[^"]*--cs-bh:[\d.]+cqmin/, 'the body gives up the Bands\' room');
  // Some Bands become Bars when the item is short: a timed appointment of 23 h is a Bar.
  assert.equal(bandsOf(draw([ev('Shift', 20, 18, 0, 23 * 60)], NOW)).length, 0);
}

// ---- 4. End texts, in all 9 languages ----
const translator = (lang) => {
  const w2 = { __casoraI18nPhrases: phrases() };
  const doc = { querySelector: (q) => (q === 'home-assistant' ? { hass: { locale: { language: lang } } } : null), addEventListener() {} };
  try { new Function('window', 'document', 'customElements', 'MutationObserver', read('custom_components/casora/scripts/casora-i18n.js'))(w2, doc, { whenDefined: () => new Promise(() => {}), get: () => null }, class { observe() {} }); } catch (e) { /* no DOM */ }
  assert.equal(typeof w2.casoraTr, 'function');
  return w2.casoraTr;
};
const LANGS = { de: 'de-DE', en: 'en-US', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', nl: 'nl-NL', pl: 'pl-PL', pt: 'pt-PT', nb: 'nb-NO' };
const UNTIL = { de: 'bis', en: 'until', es: 'hasta', fr: 'jusqu\'à', it: 'fino a', nl: 'tot', pl: 'do', pt: 'até', nb: 'til' };
const endsIn = (lang, events) => {
  win.casoraTr = translator(lang);
  win.casoraLocale = () => LANGS[lang];
  try { return bandsOf(draw(events, NOW)).map((x) => [x.title, x.end.replace(/[\u00a0\u202f]/g, ' ').replace(/&#39;/g, "'")]); } finally { delete win.casoraTr; delete win.casoraLocale; }
};
{
  // School holiday: all-day over several days, last day Sat 28.11. Hotel: timed, until Sun 22.11. 18:00.
  const EV = [allday('School holiday', 19, 28), ev('Hotel', 20, 14, 0, 52 * 60), allday('Birthday', 20, 20), allday('Sinterklaas', 21, 21)];
  const trip = [ev('Weekend trip', 20, 8, 0, 26 * 60)];
  const exact = { de: [['School holiday', 'bis Sa 28'], ['Hotel', 'bis So 18:00']], en: [['School holiday', 'until Sat 28'], ['Hotel', 'until Sun 18:00']], nl: [['School holiday', 'tot za 28'], ['Hotel', 'tot zo 18:00']] };
  for (const lang of Object.keys(LANGS)) {
    const ends = Object.fromEntries(endsIn(lang, EV));
    assert.equal(ends.Birthday, '', lang + ': an all-day Band over today says nothing');
    assert.equal(ends.Sinterklaas, '', lang + ': nor does a one-day Band tomorrow');
    assert.deepEqual(endsIn(lang, trip), [['Weekend trip', '']], lang + ': nor one that ends inside the window (Sat 10:00)');
    for (const t of ['School holiday', 'Hotel']) {
      assert.ok(ends[t].startsWith(UNTIL[lang] + ' '), lang + ': "' + ends[t] + '" starts with the word for until, not German');
      assert.ok(ends[t].endsWith(t === 'Hotel' ? ' 18:00' : ' 28'), lang + ': ' + ends[t]);
    }
    if (exact[lang]) assert.deepEqual([['School holiday', ends['School holiday']], ['Hotel', ends.Hotel]], exact[lang], lang);
  }
}
// ---- 5. A very short Band is drawn at its true width, not widened or counted away ----
{
  // The window runs from 16:00 to Saturday 10:00. A 25 h appointment that ends at 16:05 and one that starts at 09:55 Saturday
  // leave 5 minutes of the window each: both are drawn, each 5 of 1080 minutes wide.
  const sliver = [ev('Ends now', 19, 15, 5, 25 * 60), ev('Starts late', 21, 9, 55, 26 * 60)];
  const m = S.dayLine(sliver, NOW).bands;
  assert.deepEqual([m.list.length, m.rows, m.more], [2, 1, 0], 'both are drawn in one row, none is counted');
  m.list.forEach((b) => assert.ok(Math.abs(b.x2 - b.x - 5 / 1080 * 100) < 1e-6, b.e.title + ' keeps its true width'));
  const html = draw(sliver, NOW);
  assert.deepEqual([bandsOf(html).length, moreOf(html)], [2, 0], 'the markup draws both and counts none');
  // A Band that ends about 1 unit into the window has nothing left once the 2 units of air after it are taken off: counted.
  const air = S.dayLine([ev('Ends in the air', 19, 15, 1, 25 * 60)], NOW).bands;
  assert.deepEqual([air.list.length, air.more], [0, 1], 'no room left after the air: counted in "+N", not lost');
  assert.equal(moreOf(draw([ev('Ends in the air', 19, 15, 1, 25 * 60)], NOW)), 1, 'the markup shows the count');
  const wide = S.dayLine([ev('Ends soon', 19, 16, 0, 26 * 60)], NOW).bands;
  assert.deepEqual([wide.list.length, wide.more], [1, 0], 'two hours of the window are drawn');
  // A Band in row 0 that the count "+N" leaves no room: the other Bands fill 3 rows and one more is counted, so row 0 stops
  // before the count, and a Band that starts inside that stop is counted too.
  const rows = [allday('First', 20, 20, 'a'), allday('Second', 20, 21, 'b'), allday('Third', 20, 21, 'c'), allday('Fourth', 20, 21, 'a')];
  const late = ev('Starts under the count', 21, 9, 0, 26 * 60);
  const cut = S.dayLine(rows.concat([late]), NOW).bands;
  assert.deepEqual(cut.list.map((b) => b.e.title).sort(), ['First', 'Second', 'Third'], 'the one under the count is not drawn');
  assert.equal(cut.more, 2, 'and it is counted with the one that found no row');
  assert.equal(moreOf(draw(rows.concat([late]), NOW)), 2);
  // Without a count, the same Band is drawn (row 0 reaches the line's end).
  assert.equal(S.dayLine([rows[0], late], NOW).bands.list.length, 2, 'no count: nothing stops it');
}

// The same wall time tomorrow controls both Band classification and the drawn end when an all-day event has no end.
// The device is in New York, which changes clocks on different weekends from Home Assistant's Amsterdam.
for (const [mode, change, startISO, nextISO] of [
  ['server', 'spring', '2026-03-28T11:00:00.123Z', '2026-03-29T10:00:00.123Z'],
  ['server', 'fall', '2026-10-24T10:00:00.123Z', '2026-10-25T11:00:00.123Z'],
  ['server', 'gap', '2026-03-28T01:30:00.123Z', '2026-03-29T01:30:00.123Z'],
  ['server', 'overlap', '2026-10-24T00:30:00.123Z', '2026-10-25T00:30:00.123Z'],
  ['local', 'spring', '2026-03-07T17:00:00.123Z', '2026-03-08T16:00:00.123Z'],
  ['local', 'fall', '2026-10-31T16:00:00.123Z', '2026-11-01T17:00:00.123Z'],
]) {
  const h = { ...hass, locale: { ...hass.locale, time_zone: mode }, config: { time_zone: 'Europe/Amsterdam' } };
  const start = Date.parse(startISO), next = Date.parse(nextISO), now = next - 3600000;
  const title = 'Appointment';
  const rendered = (fields) => bandsOf(draw([{ title, start, ...fields }], now, h));
  assert.deepEqual(rendered({ end: next }), [], `${mode} ${change}: exactly one civil day is a Bar`);
  assert.deepEqual(rendered({ end: next + 1 }).map((b) => b.title), [title], `${mode} ${change}: one millisecond longer is a Band`);
  const [band] = rendered({ allDay: true });
  assert.match(band.style, /right:calc\(77\.78% \+ /, `${mode} ${change}: a missing end draws up to one hour ahead in the 18-hour window`);
}

console.log('ok screensaver_dayline_bands');
