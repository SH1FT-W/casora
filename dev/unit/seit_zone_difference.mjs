// Difference test for the "Seit" texts: with the browser zone equal to Home Assistant's, every builder (alarm, person, pet,
// lock, smart meter, goals, heating, media, switch and contacts templates, and the person visit list, the lock event list
// and the heating schedule's today tab) must say exactly what it said before the
// Display zone reached it. REF_* are the old functions, copied as they were (device clock, no zone). Every instant of
// seitInstants is "now" once (every hour within 30 hours of a clock change, one hour on every 4th day elsewhere), with events 3, 30 and 100
// hours before it (today, yesterday or the date, a weekday) and, for heating, 3, 14 and 40 hours after it; profile "server"
// and "local" and the locales de-DE and en-US rotate per instant, so every pair meets every clock change.
// One process per zone (the zone must be set before any Date is made).
//   node dev/unit/seit_zone_difference.mjs
// @deckt: custom_components/casora/scripts/local/07-weich-spezial.js#AL.since custom_components/casora/scripts/local/15-person.js#P.when,P.lastHtml custom_components/casora/scripts/local/26-haustier.js#P.sec custom_components/casora/scripts/local/13-schloss.js#L.when,L.html,L.fetch custom_components/casora/scripts/local/50-smart-meter.js#SM.sec custom_components/casora/scripts/local/18-ziele.js#when custom_components/casora/scripts/local/51-smart-heating.js#S.when,S.until,S.weekday,S.minuteOf custom_components/casora/scripts/casora-chart.js#C.hm dashboards/casora/button_card_templates.json#casora_media,casora_switch,casora_popup_contacts
import assert from 'node:assert/strict';
import { runPerZone, nearClockChange } from './lib/zone_runner.mjs';

const ZONES = ['Europe/Amsterdam', 'America/New_York', 'Australia/Sydney', 'Asia/Kolkata'];
if (await runPerZone(import.meta.url, ZONES, 'seit_zone_difference', { parallel: true })) process.exit(0);
const tz = process.env.CASORA_ZONE_CHILD;
assert.ok([tz, 'Asia/Calcutta'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone), 'the browser zone is ' + tz);   // Node names Kolkata by its old alias
const { loadSeitBuilders } = await import('./lib/seit_builders.mjs');
const { seit, lists, clock } = loadSeitBuilders();

// ---- the old functions, verbatim from before the Display zone (device clock) ----
let loc = 'de-DE';
const two = (n) => (n < 10 ? '0' : '') + n;
const hm24 = (ms) => { const d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); };
const dayStart = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
// 07-weich-spezial.js AL.since
const REF_ALARM = (iso, n) => { const t = new Date(iso);
  const same = t.toDateString() === n.toDateString();
  return 'Seit ' + (same ? t.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString(loc, { day: '2-digit', month: '2-digit' })); };
// 15-person.js P.when
const REF_PERSON = (ms, now) => { const dd = Math.round((dayStart(now) - dayStart(ms)) / 86400000);
  if (dd <= 0) return hm24(ms);
  if (dd === 1) return 'gestern ' + hm24(ms);
  return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(ms).getDay()] + ' ' + hm24(ms); };
// 13-schloss.js hm and L.when
const lockHm = (d) => { const o = { hour: '2-digit', minute: '2-digit' };
  try { if (new Intl.DateTimeFormat(loc, o).resolvedOptions().hour12) o.hour = 'numeric'; } catch (e) { /* old browser */ }
  return d.toLocaleTimeString(loc, o); };
const lockDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const REF_LOCK = (ms, now) => { const t = new Date(ms), d0 = lockDay(now).getTime();
  if (t.getTime() >= d0) return lockHm(t);
  if (t.getTime() >= lockDay(d0 - 1).getTime()) return 'gestern ' + lockHm(t);
  return t.toLocaleDateString(loc, { day: '2-digit', month: '2-digit' }) + '.'; };
// 50-smart-meter.js ago, with casora-chart.js C.hm
const chartHm = (t) => { const o = { hour: '2-digit', minute: '2-digit' };
  try { if (new Intl.DateTimeFormat(loc, o).resolvedOptions().hour12) o.hour = 'numeric'; } catch (e) { /* 12 h */ }
  return new Intl.DateTimeFormat(loc, o).format(t); };
const REF_METER = (t, now) => { const min = Math.max(0, Math.round((now - t) / 60000));
  if (min < 60) return min < 1 ? 'gerade eben' : 'vor ' + min + ' Min.';
  return 'seit ' + chartHm(t); };
// 18-ziele.js when
const REF_GOALS = (ms, now) => { const dd = Math.round((dayStart(now) - dayStart(ms)) / 86400000);
  const w = 'seit ';
  if (dd <= 0) return w + hm24(ms);
  if (dd === 1) return w + 'Gestern ' + hm24(ms);
  return w + new Date(ms).toLocaleDateString(loc, { weekday: 'short' }).replace(/\.$/, '') + ' ' + hm24(ms); };
// 51-smart-heating.js S.when and S.until
const LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; };
const dayDiff = (d, now) => { const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - day0) / 86400000); };
const heat = (pre, ms, now, tomorrow) => { const d = new Date(ms), t = hhmm(d.getHours() * 60 + d.getMinutes()), days = dayDiff(d, now);
  const wd = (d.getDay() + 6) % 7;
  if (pre === 'ab') return days <= 0 ? 'ab ' + t : days === 1 ? 'morgen ab ' + t : 'am ' + LONG[wd] + ' ab ' + t;
  return days <= 0 ? 'bis ' + t : days === 1 ? 'bis morgen ' + t : 'bis ' + LONG[wd] + ' ' + t; };
// casora_media (game line): "seit hm" for today only
const REF_MEDIA = (gT, now) => { const d0 = new Date(gT), today = new Date(now); today.setHours(0, 0, 0, 0);
  const hm = String(d0.getHours()).padStart(2, '0') + ':' + String(d0.getMinutes()).padStart(2, '0');
  return gT >= today.getTime() ? 'seit ' + hm : null; };
// casora_switch (last change row), only the absolute forms (the relative ones come first and are not under test)
const REF_SWITCH = (lc, now) => { const d = new Date(lc), today = new Date(now); today.setHours(0, 0, 0, 0);
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return lc >= today.getTime() ? 'seit ' + hm : 'seit ' + d.toLocaleDateString(loc, { day: 'numeric', month: 'numeric' }) + ' ' + hm; };
// casora_popup_contacts _hm
const REF_CONTACTS = (iso, now) => { const t = new Date(iso);
  return 'seit ' + (t.toDateString() === new Date(now).toDateString() ? t.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString(loc, { day: '2-digit', month: '2-digit' })); };

// 15-person.js visit list (P.lastHtml): time, day label of the first visit of a day, "bis" time
const REF_VISITS = (starts, now) => { const today = dayStart(now);
  return starts.map((ms, i) => { const d = dayStart(ms), first = d !== today && (i === 0 || dayStart(starts[i - 1]) !== d), dd = Math.round((today - d) / 86400000);
    return [first ? (dd === 1 ? 'Gestern' : new Date(ms).toLocaleDateString(loc, { weekday: 'short' }).replace(/\.$/, '')) : '', hm24(ms)]; }); };
// 13-schloss.js "Heute" list: an event shows when it is on the device's today; its time is lockHm
const REF_LOCK_EVENT = (ms, now) => (ms >= lockDay(now).getTime() ? lockHm(new Date(ms)) : null);
// 13-schloss.js L.fetch: where the logbook query starts (yesterday's midnight)
const REF_LOCK_START = (now) => lockDay(lockDay(now).getTime() - 1).toISOString();
// 51-smart-heating.js S.weekday and the minute of the day of the schedule screen, with its slots (00:00 eco, 01:00 comfort, 06:00 home, 22:00 eco)
const REF_HEAT_TODAY = (now) => { const nm = now.getHours() * 60 + now.getMinutes();
  const active = [[0, 60, '00:00–01:00'], [60, 360, '01:00–06:00'], [360, 1320, '06:00–22:00'], [1320, 1440, '22:00–24:00']].find(([a, b]) => nm >= a && nm < b)[2];
  return { weekday: (now.getDay() + 6) % 7, nowMinute: nm, active }; };

const HOUR = 3600e3, MIN = 60e3;
// Cheap sample of 2026 (a day of slack each side, at :30 so half-hour zones are covered): every hour near a clock change of
// the process's zone, and one hour on every 4th day with the hour of day rotating (about 5 s per zone; an Intl formatter per call is the cost).
function seitInstants() {
  const out = [], from = Date.UTC(2026, 0, 1) - 24 * HOUR, to = Date.UTC(2027, 0, 1) + 24 * HOUR;
  for (let t = from, i = 0; t < to; t += HOUR, i++) if (nearClockChange(t + 30 * MIN) || (i % 96 === (Math.floor(i / 96) * 7) % 24)) out.push(t + 30 * MIN);
  return out;
}
const PAIRS = [['server', 'de-DE'], ['server', 'en-US'], ['server', 'de-DE'], ['local', 'en-US']];
const zoneHass = (profile) => ({ locale: { time_zone: profile }, config: { time_zone: tz === 'Asia/Calcutta' ? 'Asia/Kolkata' : tz } });
const eq = (name, got, want, tag) => assert.equal(got, want, `${name} ${tag}: ${got} vs old ${want}`);
let n = 0, idx = -1;
const started = Date.now();
for (const t of seitInstants()) {
  idx++;
  const [profile, locale] = PAIRS[idx % 4];
  loc = locale; clock.locale = locale; clock.now = t; clock.hass = zoneHass(profile);
  const now = new Date(t);
  eq('lockStart', lists.lockFetchStart(), REF_LOCK_START(t), `${now.toISOString()} ${profile} ${locale}`);
  assert.deepEqual(lists.heatToday(), REF_HEAT_TODAY(now), `heatToday ${now.toISOString()} ${profile} ${locale}`);
  const starts = [1, 3, 30, 31, 100].map((h) => t - h * HOUR);
  assert.deepEqual(lists.visits(starts.map((x) => [x, null])), REF_VISITS(starts, t), `visits ${now.toISOString()} ${profile} ${locale}`);
  for (const back of [3 * HOUR, 30 * HOUR, 100 * HOUR]) {
    const ms = t - back, tag = `${now.toISOString()} -${back / HOUR}h ${profile} ${locale}`;
    eq('alarm', seit.alarm(ms), REF_ALARM(new Date(ms).toISOString(), now), tag);
    eq('person', seit.person(ms), REF_PERSON(ms, t), tag);
    eq('person_hero', seit.person_hero(ms), 'seit ' + REF_PERSON(ms, t), tag);
    eq('pet', seit.pet(ms), 'Seit ' + REF_PERSON(ms, t), tag);
    eq('lock', seit.lock(ms), REF_LOCK(ms, t), tag);
    assert.deepEqual(lists.visit(ms), [REF_VISITS([ms], t)[0][0], hm24(ms), 'bis ' + hm24(ms + 20 * MIN)], 'visit ' + tag);
    eq('lockEvent', lists.lockEvent(ms), REF_LOCK_EVENT(ms, t), tag);
    eq('lockEvent today', lists.lockEvent(t - back / 10), REF_LOCK_EVENT(t - back / 10, t), tag);
    eq('meter', seit.meter(ms), REF_METER(ms, t), tag);
    eq('goals', seit.goals(ms), REF_GOALS(ms, t), tag);
    // Templates: the relative forms ("vor n Min.") only appear within the hour, which these offsets never reach.
    eq('media', seit.media(ms), REF_MEDIA(ms, t), tag);
    eq('switchRow', seit.switchRow(ms), REF_SWITCH(ms, t), tag);
    eq('contacts', seit.contacts(ms), REF_CONTACTS(new Date(ms).toISOString(), t), tag);
    n++;
  }
  for (const ahead of [3 * HOUR, 14 * HOUR, 40 * HOUR]) {
    const ms = t + ahead, tag = `${now.toISOString()} +${ahead / HOUR}h ${profile} ${locale}`;
    eq('heatWhen', seit.heatWhen(ms), heat('ab', ms, now), tag);
    eq('heatUntil', seit.heatUntil(ms), heat('bis', ms, now), tag);
    n++;
  }
}
console.log(`seit_zone_difference ${tz}: ${n} instant/offset checks over ${idx + 1} instants in ${((Date.now() - started) / 1000).toFixed(1)} s, ok`);
