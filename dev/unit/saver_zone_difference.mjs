// Difference test for the screensaver and the tile's "Seit": with the browser zone equal to Home Assistant's, the
// times, dates, word-clock input, event times, "today"/"tomorrow" and the since text must read exactly as before the
// Display zone (casora-time.js) reached them. REF_* are the old functions, copied as they were. Every hour of 2026 (at
// :30), profile server and local, 12-hour and 24-hour, de and en, in three zones (one process per zone).
//   node dev/unit/saver_zone_difference.mjs
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#timeText,dateText,hm,sameDay,dayName,words,nightHtml,html custom_components/casora/scripts/casora-core.js#_sinceText
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { runPerZone } from './lib/zone_runner.mjs';

const ZONES = ['Europe/Amsterdam', 'America/New_York', 'Australia/Sydney'];
if (await runPerZone(import.meta.url, ZONES, 'saver_zone_difference', { parallel: true })) process.exit(0);
const tz = process.env.CASORA_ZONE_CHILD;
assert.equal(Intl.DateTimeFormat().resolvedOptions().timeZone, tz, 'the browser zone is ' + tz);
const { loadDayWord } = await import('./lib/day_word.mjs');
const { loadSaverClock, loadCoreSince } = await import('./lib/core_clock.mjs');

let locale = 'de-DE', h12 = false;
// ---- the old functions, verbatim (46-screensaver.js and casora-core.js before the Display zone) ----
const fmts = {};
const fmt = (lang, opts) => fmts[lang + JSON.stringify(opts)] || (fmts[lang + JSON.stringify(opts)] = new Intl.DateTimeFormat(lang, opts));
const REF_DAYNAME = (ts, short) => fmt(locale, { weekday: short ? 'short' : 'long' }).format(new Date(ts));
const REF_SAMEDAY = (a, b) => { const x = new Date(a), y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); };
const REF_TIME = (now) => { let h = now.getHours(); if (h12) h = ((h + 11) % 12) + 1; return (h12 ? String(h) : String(h).padStart(2, '0')) + ':' + String(now.getMinutes()).padStart(2, '0'); };
const REF_DATE = (now) => { const d = fmt(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now); return d.charAt(0).toUpperCase() + d.slice(1); };
const REF_HM = (ts) => fmt(locale, h12 ? { hour: 'numeric', minute: '2-digit', hour12: true } : { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));
const REF_SINCE = (lc, now, loc) => 'Seit ' + (lc.toDateString() === now.toDateString() ? lc.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
  : lc.toLocaleDateString(loc, { day: '2-digit', month: '2-digit' }));

// ---- the code under test ----
const win = { matchMedia: () => ({ matches: false }), casoraLocale: () => locale };
loadDayWord(win);
loadSaverClock(win);
const box = { window: win, console, Intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, Promise,
  setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
vm.createContext(box);
vm.runInContext(fs.readFileSync(new URL('../../custom_components/casora/scripts/local/46-screensaver.js', import.meta.url), 'utf8'), box);
const S = win._casoraSaver;
let NOW = 0, rootHass = null;
const w2 = { casoraLocale: () => locale };
const since = loadCoreSince(w2, { querySelector: () => ({ hass: rootHass }) });
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }

const profiles = { server: 'server', local: 'local' };
const strip = (h) => h.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const pick = (html, cls) => (html.match(new RegExp('class="' + cls + '">([^<]*)<')) || [])[1];
const MIN = 60e3, HOUR = 3600e3;
let n = 0;
for (let t = Date.UTC(2026, 0, 1) - 24 * HOUR + 30 * MIN; t < Date.UTC(2027, 0, 1) + 24 * HOUR; t += HOUR) {
  const now = new Date(t);
  NOW = t;
  for (const profile of Object.keys(profiles)) {
    const hass = { states: {}, locale: { language: 'de', time_zone: profile }, config: { time_zone: tz } };
    rootHass = hass;
    for (const loc of ['de-DE', 'en-US']) {
      locale = loc;
      for (const use12 of [false, true]) {
        h12 = use12;
        hass.locale.time_format = use12 ? '12' : '24';
        const ctx = (o) => S.context({ hass, now, vars: { use_12h: use12 }, sun: null, rooms: [], cals: [], events: [], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, ...o });
        const tag = `${now.toISOString()} ${profile} ${loc} ${use12}`;
        // timeText, dateText and the word clock's hour and minute
        const wort = S.html('wort', ctx());
        assert.equal(pick(wort, 'cs-time') || (wort.match(/<b>([^<]*)<\/b> ·/) || [])[1], REF_TIME(now), 'time ' + tag);
        assert.ok(strip(wort).includes('|' + REF_DATE(now) + '|') || strip(wort).includes(' · ' + REF_DATE(now)), 'date ' + tag);
        const expectWords = S.words(loc === 'en-US' ? 'en' : 'de', now.getHours(), now.getMinutes()).map((l) => l.t);
        const gotWords = [...wort.match(/class="cs-words"[^>]*>(.*?)<\/div>/)[1].matchAll(/<span[^>]*>([^<]*)</g)].map((m) => m[1]);
        assert.equal(JSON.stringify(gotWords.map((x) => x.trim())), JSON.stringify(expectWords.map((x) => x.trim())), 'words ' + tag);
        assert.match(S.nightHtml(now, hass), new RegExp('>' + REF_TIME(now) + '<'), 'night ' + tag);
        // event times: a running event (its end), a next event tomorrow and later today, as the day line says them
        const end = t + 95 * MIN;
        const run = strip(S.html('linie', ctx({ events: [{ title: 'Lauf', start: t - 10 * MIN, end, allDay: false }] })));
        assert.ok(run.includes('bis ' + (REF_SAMEDAY(end, now) ? '' : REF_DAYNAME(end, true) + ' ') + REF_HM(end)), 'running ' + tag + ' ' + run);
        for (const dt of [3 * HOUR, 14 * HOUR]) {
          const st = t + dt;
          const tom = new RealDate(now.getFullYear(), now.getMonth(), now.getDate() + 1);
          const mins = Math.round((st - Math.floor(t / MIN) * MIN) / MIN);
          const oldSub = REF_SAMEDAY(st, now) ? (mins >= 60 ? 'in ' + Math.floor(mins / 60) + ' Std. ' + (mins % 60) + ' Min.' : 'in ' + mins + ' Min.')
            : REF_SAMEDAY(st, tom) ? 'Morgen · ' + REF_HM(st) : REF_DAYNAME(st) + ' ' + REF_HM(st);
          const nx = strip(S.html('linie', ctx({ events: [{ title: 'Zug', start: st, end: st + HOUR, allDay: false }] })));
          assert.ok(nx.includes(oldSub), 'next ' + tag + ' ' + oldSub + ' in ' + nx);
        }
        // the since text: today's time, else the date
        for (const ago of [3 * HOUR, 30 * HOUR]) {
          const lc = t - ago;
          globalThis.Date = FakeDate;
          let got; try { got = since({ last_changed: new RealDate(lc).toISOString() }); } finally { globalThis.Date = RealDate; }
          assert.equal(got, REF_SINCE(new RealDate(lc), now, loc), 'since ' + tag + ' ' + ago);
        }
        n++;
      }
    }
  }
}
console.log(`saver_zone_difference ${tz}: ${n} instants x profiles, ok`);
