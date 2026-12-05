// The Display zone: the time zone in which Casora shows clock times and dates. It is Home Assistant's zone
// (hass.config.time_zone) when the user's profile says "server" (hass.locale.time_zone), else the device's own.
// This is the one place for that rule. casora-core.js loads this file and waits for it, so callers need no fallback.
(function () {
  if (window.casoraTimeZone) return;
  // A zone name the browser knows, checked once per name (Intl throws a RangeError for an unknown one).
  var known = {};
  function isKnown(zone) {
    if (!(zone in known)) {
      try { new Intl.DateTimeFormat('en', { timeZone: zone }); known[zone] = true; } catch (e) { known[zone] = false; }
    }
    return known[zone];
  }
  // The IANA zone to hand to Intl / toLocale* ({ ...options, timeZone: casoraTimeZone(hass) }), or undefined for
  // the device's zone (also for a zone name the browser does not know). hass is optional: left out (undefined)
  // the root hass is read; null means no hass.
  window.casoraTimeZone = function (hass) {
    var h = hass;
    if (h === undefined) { try { h = document.querySelector('home-assistant').hass; } catch (e) { h = null; } }
    var zone = h && h.locale && h.locale.time_zone === 'server' && h.config && h.config.time_zone;
    return zone && isKnown(zone) ? zone : undefined;
  };
  // The calendar day and clock of an instant in the Display zone, from one formatter per zone. A redraw asks for the
  // same instants again and again (day starts, hour ticks), so the last answers are kept by zone and millisecond.
  var fmts = {}, seen = {}, nSeen = 0;
  function parts(t, tz) {
    var k = tz || '', ms = +new Date(t), key = k + '|' + ms;
    if (key in seen) return seen[key];
    var f = fmts[k] || (fmts[k] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    var o = {};
    f.formatToParts(new Date(ms)).forEach(function (p) { if (p.type !== 'literal') o[p.type] = +p.value; });
    if (nSeen++ > 2000) { seen = {}; nSeen = 0; }
    return (seen[key] = Object.freeze(o));
  }
  // The wall clock of an instant (Date or ms) in the Display zone: { year, month (1-12), day, hour (0-23), minute, second }.
  // The one reader of the zone's clock: the day key, day starts and the screensaver's hours all come from here.
  window.casoraWall = function (t, hass) { return parts(t, window.casoraTimeZone(hass)); };
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  // "YYYY-MM-DD" of an instant (Date or ms) in the Display zone, for "is it today?" checks.
  window.casoraDayKey = function (t, hass) {
    var o = window.casoraWall(t, hass);
    return o.year + '-' + two(o.month) + '-' + two(o.day);
  };
  // Day starts already worked out, by zone and calendar date: a redraw asks for the same few days again and again.
  var starts = {}, nStarts = 0;
  // Epoch ms of the first instant of a calendar day in the Display zone: the day of t, moved by n whole calendar days
  // (negative: earlier; default 0). t may also be a date key "YYYY-MM-DD" (an all-day event): that date itself.
  // Never t + n * 86400000: a clock-change day has 23 or 25 hours. Where midnight does not exist (the clock jumps
  // from 23:59 to 01:00) it is the first instant of that day; where it happens twice, the first.
  window.casoraDayStart = function (t, hass, n) {
    var tz = window.casoraTimeZone(hass), p = typeof t === 'string' ? { year: +t.slice(0, 4), month: +t.slice(5, 7), day: +t.slice(8, 10) } : parts(t, tz);
    // The day's midnight read as if the zone were UTC, then shifted by the zone's offset a day before and a day after:
    // the earlier of those two instants that is on that day (or later) is the start.
    var w = Date.UTC(p.year, p.month - 1, p.day + (n || 0)), key = (tz || '') + '|' + w;
    if (key in starts) return starts[key];
    var wall = function (x) { var q = parts(x, tz); return Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second); };
    var cand = [-1, 1].map(function (s) { var y = w + s * 86400000; return w - (wall(y) - y); });
    var r;
    if (cand[0] === cand[1]) r = cand[0];   // the same offset on both sides: no clock change near this day
    else { var ok = cand.filter(function (x) { return wall(x) >= w; }); r = Math.min.apply(null, ok.length ? ok : cand); }
    if (nStarts++ > 500) { starts = {}; nStarts = 0; }
    starts[key] = r;
    return r;
  };
})();
