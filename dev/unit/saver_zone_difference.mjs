// Difference test for the screensaver and the tile's "Seit": with the browser zone equal to Home Assistant's, the
// times, dates, word-clock input, event times, "today"/"tomorrow" and the since text must read exactly as before the
// Display zone (casora-time.js) reached them, and so must the screensaver's DAY math (week view, month grid, two weeks,
// day line ticks, calendar request): REF_* are the old device-clock functions, copied as they were. Hourly instants of 2026 around every clock change,
// every 6th hour elsewhere (sampleInstants), 12-hour and 24-hour, in four zones (one process per zone). One (profile, locale) pair
// per instant, rotating server/de, server/en, server/de, local/en: the instants around a clock change come hourly, so every pair
// meets every clock change. The day math (week, month, ticks, request) runs at the every-6th-hour instants and within 30 hours of
// a clock change of the zone; all-day events go through S.events (calendar rows with dates), the real parsing.
//   node dev/unit/saver_zone_difference.mjs
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#zoneHM,timeText,dateText,hm,shownDayName,sameShownDay,isShownTomorrow,DRAW.wort,DRAW.linie,DRAW.woche,DRAW.kalender,S.events,S.monthGrid,S.twoWeekGrid,S.spanText,nightHtml,html custom_components/casora/scripts/casora-core.js#_sinceText
import assert from 'node:assert/strict';
import { runPerZone, sampleInstants, isSixthHour, nearClockChange } from './lib/zone_runner.mjs';

const ZONES = ['Europe/Amsterdam', 'America/New_York', 'Australia/Sydney', 'Asia/Kolkata'];
if (await runPerZone(import.meta.url, ZONES, 'saver_zone_difference', { parallel: true })) process.exit(0);
const tz = process.env.CASORA_ZONE_CHILD;
assert.ok([tz, 'Asia/Calcutta'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone), 'the browser zone is ' + tz);   // Node names Kolkata by its old alias
const { loadDayWord } = await import('./lib/day_word.mjs');
const { loadSaverClock, loadCoreSince } = await import('./lib/core_clock.mjs');
const { loadSaver } = await import('./lib/saver_box.mjs');
const { calendarConnectionFromApi } = await import('./lib/calendar_window.mjs');

let locale = 'de-DE', h12 = false;
// ---- the old functions, verbatim (46-screensaver.js and casora-core.js before the Display zone) ----
const fmts = {};
const fmt = (lang, opts) => fmts[lang + JSON.stringify(opts)] || (fmts[lang + JSON.stringify(opts)] = new Intl.DateTimeFormat(lang, opts));
const REF_DAYNAME = (ts, short) => fmt(locale, { weekday: short ? 'short' : 'long' }).format(new Date(ts));
const REF_SAMEDAY = (a, b) => { const x = new Date(a), y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); };
const REF_TIME = (now) => { let h = now.getHours(); if (h12) h = ((h + 11) % 12) + 1; return (h12 ? String(h) : String(h).padStart(2, '0')) + ':' + String(now.getMinutes()).padStart(2, '0'); };
const REF_DATE = (now) => { const d = fmt(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now); return d.charAt(0).toUpperCase() + d.slice(1); };
const REF_HM = (ts) => fmt(locale, h12 ? { hour: 'numeric', minute: '2-digit', hour12: true } : { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));
const REF_SINCE = (lc, now, loc, use12) => 'Seit ' + (lc.toDateString() === now.toDateString() ? lc.toLocaleTimeString(loc, { hour: use12 ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: use12 ? 'h12' : 'h23' })
  : lc.toLocaleDateString(loc, { day: 'numeric', month: 'short' }));

// The day math before it followed the Display zone (46-screensaver.js): the device's own days and hours.
// Same lookup as the screensaver: getWeekInfo() (Node 24+), the weekInfo getter (Node 22), else Monday.
const REF_FIRSTDAY = () => {
  try {
    const L = new Intl.Locale(locale), w = typeof L.getWeekInfo === 'function' ? L.getWeekInfo() : L.weekInfo;
    if (w && w.firstDay) return w.firstDay;
  } catch (e) { /* Monday */ }
  return 1;
};
const REF_MONTH = (now, fd) => { const d = new Date(+now), first = new Date(d.getFullYear(), d.getMonth(), 1); const off = (first.getDay() - fd % 7 + 7) % 7; const len = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return { start: new Date(d.getFullYear(), d.getMonth(), 1 - off), weeks: Math.ceil((off + len) / 7), month: d.getMonth() }; };
const REF_TWO = (now, fd) => { const d = new Date(+now), off = (d.getDay() - fd % 7 + 7) % 7; return { start: new Date(d.getFullYear(), d.getMonth(), d.getDate() - off), weeks: 2, month: null, two: true }; };
const REF_RANGE = (from, days, nowMs) => { const a = from ? new Date(+from) : new Date(nowMs); a.setHours(0, 0, 0, 0); const b = new Date(a); b.setDate(b.getDate() + days); return [a.toISOString(), b.toISOString()]; };
const REF_TICKS = (from, to) => { const out = [], c = new Date(from); c.setMinutes(0, 0, 0); for (let q = +c; q <= to; q += 3600000) { const dq = new Date(q), hq = dq.getHours(); if (q < from || dq.getMinutes() || hq % 3) continue; out.push([hq ? String(hq) : REF_DAYNAME(q, true), q]); } return out; };
// The week view's columns: [{ today, cap, n, items: ["title time"], temp }].
const REF_WEEK = (now, events, daily) => { const d0 = new Date(now); d0.setHours(0, 0, 0, 0); const cols = [];
  for (let i = 0; i < 7; i++) { const day = +new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
    const items = events.filter((e) => REF_SAMEDAY(e.start, day) && (i || e.allDay || (e.end || e.start) >= +now)).slice(0, 3).map((e) => e.title + ' ' + (e.allDay ? 'ganztägig' : REF_HM(e.start)));
    const f = daily.filter((x) => REF_SAMEDAY(Date.parse(x.datetime), day))[0];
    cols.push({ today: !i, cap: i ? REF_DAYNAME(day, true) : 'Heute', n: new Date(day).getDate(), items, temp: f ? Math.round(f.temperature) : null }); }
  return cols; };
// The month grid's cells: [{ cls, n, titles }] and its weekday names.
const shown = (list, g) => { const room = g.two ? 3 : g.weeks >= 6 ? 1 : g.weeks === 5 ? 2 : 3; const show = g.two && list.length === room + 1 ? room + 1 : room; return list.slice(0, show); };
const REF_CELLS = (g, now, events) => { const y = g.start.getFullYear(), m = g.start.getMonth(), d = g.start.getDate(), cells = [];
  for (let i = 0; i < g.weeks * 7; i++) { const day = new Date(y, m, d + i), a = +day, b = +new Date(y, m, d + i + 1);
    cells.push({ cls: 'cs-kd' + (!g.two && day.getMonth() !== g.month ? ' cs-kout' : '') + (REF_SAMEDAY(a, now) ? ' cs-ktoday' : b <= +now ? ' cs-kpast' : ''), n: day.getDate(),
      titles: shown(events.filter((e) => e.start < b && (e.end && e.end > e.start ? e.end : e.start + 1) > a), g).map((e) => e.title) }); }
  return { cells, names: [0, 1, 2, 3, 4, 5, 6].map((w) => REF_DAYNAME(+new Date(y, m, d + w), true)) }; };
const parseCells = (html) => ({ cells: [...html.matchAll(/<div class="(cs-kd[^"]*)"><b>(\d+)<\/b>(.*?)(?=<div class="cs-kd|$)/gs)].map((m) => ({ cls: m[1], n: Number(m[2]), titles: [...m[3].matchAll(/<em data-no-i18n>([^<]*)<\/em>/g)].map((x) => x[1]) })),
  names: [...html.matchAll(/<div class="cs-kw">([^<]*)</g)].map((m) => m[1]) });
const parseCols = (html) => [...html.matchAll(/<div class="cs-col( cs-today)?">(.*?)(?=<div class="cs-col[ "]|$)/gs)].map((m) => ({ today: !!m[1], cap: m[2].match(/class="cs-cap">([^<]*)</)[1], n: Number(m[2].match(/class="cs-n">(\d+)</)[1]),
  items: [...m[2].matchAll(/<b data-no-i18n>([^<]*)<\/b><span>([^<]*)</g)].filter((x) => x[2] !== 'Abholung').map((x) => x[1] + ' ' + x[2]),
  temp: (m[2].match(/class="cs-cw">(?:<img[^>]*>)?(-?\d+)°/) || [])[1] == null ? null : Number(m[2].match(/class="cs-cw">(?:<img[^>]*>)?(-?\d+)°/)[1]) }));

// ---- the code under test ----
const win = { matchMedia: () => ({ matches: false }), casoraLocale: () => locale };
loadDayWord(win);
loadSaverClock(win);
const S = loadSaver(win);
let NOW = 0, rootHass = null;
const w2 = { casoraLocale: () => locale };
const since = loadCoreSince(w2, { querySelector: () => ({ hass: rootHass }) });
const RealDate = Date;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }

const calls = [];
const profiles = { server: 'server', local: 'local' };
const strip = (h) => h.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const pick = (html, cls) => (html.match(new RegExp('class="' + cls + '">([^<]*)<')) || [])[1];
const MIN = 60e3, HOUR = 3600e3;
let n = 0, idx = -1, dayMath = 0;
const PAIRS = [['server', 'de-DE'], ['server', 'en-US'], ['server', 'de-DE'], ['local', 'en-US']];
const settle = () => new Promise((r) => setImmediate(r));
for (const t of sampleInstants()) {
  const now = new Date(t);
  NOW = t;
  idx++;
  const [profile, loc] = PAIRS[idx % 4];
  {
    const pad2 = (x) => String(x).padStart(2, '0');
    const dateKey = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    // Calendar rows as Home Assistant sends them: the all-day event of the day after tomorrow, as dates.
    const allDayRows = [{ summary: 'E4', start: { date: dateKey(new RealDate(now.getFullYear(), now.getMonth(), now.getDate() + 2)) }, end: { date: dateKey(new RealDate(now.getFullYear(), now.getMonth(), now.getDate() + 3)) } }];
    const hass = { states: {}, locale: { language: 'de', time_zone: profile }, config: { time_zone: tz }, callApi: (m, path) => { if (path.includes('calendar.ad')) return Promise.resolve(allDayRows); calls.push(path); return Promise.resolve([]); } };
    calendarConnectionFromApi(hass);
    rootHass = hass;
    {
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
        const end = t + 150 * MIN;   // two hours or more left: the day line says until when
        const run = strip(S.html('linie', ctx({ events: [{ title: 'Lauf', start: t - 10 * MIN, end, allDay: false }] })));
        assert.ok(run.includes('bis ' + (REF_SAMEDAY(end, now) ? '' : REF_DAYNAME(end, true) + ' ') + REF_HM(end)), 'running ' + tag + ' ' + run);
        for (const dt of [3 * HOUR, 14 * HOUR]) {
          const st = t + dt;
          const tom = new RealDate(now.getFullYear(), now.getMonth(), now.getDate() + 1);
          const mins = Math.round((st - Math.floor(t / MIN) * MIN) / MIN);
          const day = REF_DAYNAME(st);
          const oldSub = REF_SAMEDAY(st, now) ? (mins < 120 ? 'in ' + mins + ' Min.' : 'um ' + REF_HM(st))
            : REF_SAMEDAY(st, tom) ? 'Morgen um ' + REF_HM(st) : day.charAt(0).toLocaleUpperCase(locale) + day.slice(1) + ' um ' + REF_HM(st);
          const nx = strip(S.html('linie', ctx({ events: [{ title: 'Zug', start: st, end: st + HOUR, allDay: false }] })));
          assert.ok(nx.includes(oldSub), 'next ' + tag + ' ' + oldSub + ' in ' + nx);
        }
        // the since text: today's time, else the date
        for (const ago of [3 * HOUR, 30 * HOUR]) {
          const lc = t - ago;
          globalThis.Date = FakeDate;
          let got; try { got = since({ last_changed: new RealDate(lc).toISOString() }); } finally { globalThis.Date = RealDate; }
          assert.equal(got, REF_SINCE(new RealDate(lc), now, loc, use12), 'since ' + tag + ' ' + ago);
        }
        if (!use12 && (isSixthHour(t) || nearClockChange(t))) {
          dayMath++;
          // The all-day event arrives as a date and is parsed by S.events (it used to be built here, bypassing the parsing).
          const adIds = ['calendar.ad' + n];
          S.events(hass, adIds, 8, t); await settle();
          const parsedAllDay = S.events(hass, adIds, 8, t);
          assert.equal(parsedAllDay.length, 1, 'all-day event parsed ' + tag);
          // The day math: week view, month grid, two weeks, day line ticks, calendar request.
          const H = (k) => t + k * HOUR;
          const events = [{ title: 'E1', start: H(1), end: H(2), allDay: false }, { title: 'E2', start: H(13), end: H(14), allDay: false }, { title: 'E3', start: H(30), end: H(31), allDay: false },
            parsedAllDay[0],
            { title: 'E5', start: H(-5), end: H(-4), allDay: false }, { title: 'E6', start: H(24 * 9), end: H(24 * 9 + 1), allDay: false }];
          const daily = Array.from({ length: 7 }, (_, i) => ({ datetime: new RealDate(now.getFullYear(), now.getMonth(), now.getDate() + i, 12).toISOString(), condition: 'sunny', temperature: 10 + i, templow: 1 }));
          const wk = parseCols(S.html('woche', ctx({ events, daily })));
          assert.deepEqual(wk, REF_WEEK(now, events, daily), 'week ' + tag);
          const fd = REF_FIRSTDAY();
          for (const [vars, ref] of [[{}, REF_MONTH(now, fd)], [{ casora_screensaver_calendar_range: '2w' }, REF_TWO(now, fd)]]) {
            const g = S.calGrid(now, hass, vars);
            assert.deepEqual([g.start.getTime(), g.weeks, g.month, !!g.two], [ref.start.getTime(), ref.weeks, ref.month, !!ref.two], 'grid ' + JSON.stringify(vars) + ' ' + tag);
            const html = S.html('kalender', ctx({ events, vars }));
            const got = parseCells(html), want = REF_CELLS(ref, now, events);
            assert.deepEqual(got.cells, want.cells, 'cells ' + JSON.stringify(vars) + ' ' + tag);
            assert.deepEqual(got.names, want.names, 'weekday names ' + JSON.stringify(vars) + ' ' + tag);
            if (ref.two) assert.ok(html.includes(S.spanText(ref.start, new RealDate(ref.start.getFullYear(), ref.start.getMonth(), ref.start.getDate() + 13))), 'span ' + tag);
          }
          const line = S.html('linie', ctx({ events }));
          const m = S.dayLine(events, now, {});
          const pct = (v) => Math.max(0, Math.min(100, v)).toFixed(2);
          assert.deepEqual([...line.matchAll(/class="cs-tick[^"]*" style="left:([\d.]+)%">([^<]*)</g)].map((x) => [x[2], x[1]]), REF_TICKS(m.from, m.to).map((x) => [x[0], pct(m.pos(x[1]))]), 'ticks ' + tag);
          for (const days of [8, 35]) {
            for (const from of [undefined, t - 40 * HOUR]) {
              calls.length = 0;
              S.events(hass, ['calendar.c' + n + 'x' + days + (from ? 'f' : 'n')], days, from);
              assert.equal(calls.length, 1);
              const q = REF_RANGE(from, days, from ? 0 : Date.now());
              if (!from) { /* the default start is the real now: only its shape is pinned below */ continue; }
              assert.equal(decodeURIComponent(calls[0]).replace(/^[^?]*/, ''), '?start=' + q[0] + '&end=' + q[1], 'request ' + tag);
            }
          }
        }
        n++;
      }
    }
  }
}
console.log(`saver_zone_difference ${tz}: ${n} clock checks over ${idx + 1} instants (${dayMath} with the day math), ok`);
