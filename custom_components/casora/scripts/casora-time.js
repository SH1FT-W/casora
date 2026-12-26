// The Display zone: the time zone in which Casora shows clock times and dates. It is Home Assistant's zone
// (hass.config.time_zone) when the user's profile says "server" (hass.locale.time_zone), else the device's own.
// This is the one place for that rule, and for the clock text and date drawn in it. casora-core.js loads this file and
// waits for it; the Studio loads it before its first draw.
(function () {
  if (window.casoraClockDate && window.casoraAgoCount) return;   // this file was loaded before: core's fallback has casoraAgoCount and the clock text but never the clock date, an older file has the clock date but no casoraAgoCount
  // A zone name the browser knows, checked once per name (Intl throws a RangeError for an unknown one).
  var known = {};
  function isKnown(zone) {
    if (!(zone in known)) {
      try { new Intl.DateTimeFormat('en', { timeZone: zone }); known[zone] = true; } catch (e) { known[zone] = false; }
    }
    return known[zone];
  }
  // The hass to read: left out (undefined) gives the root hass, null means no hass.
  function hassOf(hass) {
    if (hass !== undefined) return hass;
    try { return document.querySelector('home-assistant').hass; } catch (e) { return null; }
  }
  // The IANA zone to hand to Intl / toLocale* ({ ...options, timeZone: casoraTimeZone(hass) }), or undefined for
  // the device's zone (also for a zone name the browser does not know). hass is optional: left out (undefined)
  // the root hass is read; null means no hass.
  window.casoraTimeZone = function (hass) {
    var h = hassOf(hass);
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
  // The Home zone (hass.config.time_zone, whatever the profile says), or undefined for the device's zone when there is
  // no hass or the browser does not know the zone.
  function homeZone(hass) {
    var h = hassOf(hass);
    var zone = h && h.config && h.config.time_zone;
    return zone && isKnown(zone) ? zone : undefined;
  }
  // The wall clock of an instant in the Home zone, same shape as casoraWall.
  window.casoraHomeWall = function (t, hass) { return parts(t, homeZone(hass)); };
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  // "YYYY-MM-DD" of an instant (Date or ms) in the Display zone, for "is it today?" checks.
  window.casoraDayKey = function (t, hass) {
    var o = window.casoraWall(t, hass);
    return o.year + '-' + two(o.month) + '-' + two(o.day);
  };
  // Resolve a wall time expressed as UTC (whole seconds) with the offsets on either side.
  // Choose the earlier instant in an overlap, or advance by the gap when the clock skips the wall time.
  function fromWall(w, tz) {
    var wall = function (x) { var q = parts(x, tz); return Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second); };
    var cand = [-1, 1].map(function (s) { var y = w + s * 86400000; return w - (wall(y) - y); });
    if (cand[0] === cand[1]) return cand[0];
    var ok = cand.filter(function (x) { return wall(x) >= w; });
    return Math.min.apply(null, ok.length ? ok : cand);
  }
  // Tomorrow at the same wall time in the Display zone, including the source milliseconds.
  window.casoraNextDay = function (t, hass) {
    var d = new Date(t);
    if (!isFinite(+d)) return NaN;
    var tz = window.casoraTimeZone(hass), p = parts(d, tz);
    return fromWall(Date.UTC(p.year, p.month - 1, p.day + 1, p.hour, p.minute, p.second), tz) + d.getUTCMilliseconds();
  };
  // Day starts already worked out, by zone and calendar date: a redraw asks for the same few days again and again.
  var starts = {}, nStarts = 0;
  // Epoch ms of the first instant of a calendar day in the Display zone: the day of t, moved by n whole calendar days
  // (negative: earlier; default 0). t may also be a date key "YYYY-MM-DD" (an all-day event): that date itself.
  // Never t + n * 86400000: a clock-change day has 23 or 25 hours. Where midnight does not exist (the clock jumps
  // from 23:59 to 01:00) it is the first instant of that day; where it happens twice, the first.
  function dayStart(t, tz, n) {
    var p = typeof t === 'string' ? { year: +t.slice(0, 4), month: +t.slice(5, 7), day: +t.slice(8, 10) } : parts(t, tz);
    var w = Date.UTC(p.year, p.month - 1, p.day + (n || 0)), key = (tz || '') + '|' + w;
    if (key in starts) return starts[key];
    var r = fromWall(w, tz);
    if (nStarts++ > 500) { starts = {}; nStarts = 0; }
    starts[key] = r;
    return r;
  }
  window.casoraDayStart = function (t, hass, n) { return dayStart(t, window.casoraTimeZone(hass), n); };
  // "How long ago" for a timestamp ms, as number and unit ('now', 'min', 'h', 'd'); the words are casoraAgo's.
  // Days are calendar days (#11): 36 hours ago is 1 day. Hours stay while under 24 or no day has changed.
  window.casoraAgoCount = function (ms) {
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return { n: 0, unit: 'now' };
    var m = Math.round(s / 60);
    if (m < 60) return { n: m, unit: 'min' };
    var h = Math.round(m / 60);
    var d = Math.round((window.casoraDayStart(Date.now()) - window.casoraDayStart(ms)) / 86400000);
    return h < 24 || d < 1 ? { n: h, unit: 'h' } : { n: d, unit: 'd' };
  };
  // Epoch ms of a wall clock time in the Display zone: `minutes` after midnight on the day of t (instant or date key).
  // Below 0 or from 1440 on it runs into the days around. Read off the clock, so 23- and 25-hour days come out right: a
  // time the clock skips moves on by the gap, a doubled one is its first instant.
  function dayTime(t, minutes, tz) {
    var p = typeof t === 'string' ? { year: +t.slice(0, 4), month: +t.slice(5, 7), day: +t.slice(8, 10) } : parts(t, tz);
    return fromWall(Date.UTC(p.year, p.month - 1, p.day, 0, minutes), tz);
  }
  window.casoraDayTime = function (t, minutes, hass) { return dayTime(t, minutes, window.casoraTimeZone(hass)); };
  // The same in the Home zone: where Home Assistant cuts its daily statistics. A month starts at n = 1 - day.
  window.casoraHomeDayStart = function (t, hass, n) { return dayStart(t, homeZone(hass), n); };
  window.casoraHomeDayTime = function (t, minutes, hass) { return dayTime(t, minutes, homeZone(hass)); };
  // One formatter per locale, zone and options: a new one per call (the clock ticks, popups redraw) holds native memory.
  var clockFmts = {};
  function clockFmt(loc, o) { var k = loc + JSON.stringify(o); return clockFmts[k] || (clockFmts[k] = new Intl.DateTimeFormat(loc, o)); }   // display-zone: device, o carries the zone the caller chose; without one the device zone is meant
  // "21. Nov." / "Nov 21" / "21 nov.": day and short month name of an instant (Date or ms), in the dashboard's language and the
  // Display zone. Every "since" text uses it, so no caller builds day + month as digits ("21-11" reads like a time).
  window.casoraShortDate = function (t, hass) {
    var loc = window.casoraLocale ? window.casoraLocale() : 'de-DE';
    return clockFmt(loc, { day: 'numeric', month: 'short', timeZone: window.casoraTimeZone(hass) }).format(new Date(t));
  };
  // The top bar clock without sensor.time (#172): Home Assistant no longer adds the Time & Date integration, and
  // the clock stayed empty. The device's own time stands in, in Home Assistant's time zone when the user's
  // profile says "server" (hass.locale.time_zone). Dashboard and Studio preview both draw this text.
  window.casoraClockText = function (hass, use12, now) {
    var d = now || new Date();
    var tz = window.casoraTimeZone(hass);
    var h = d.getHours(), m = d.getMinutes();   // display-zone: device, the device clock; replaced by the Display zone below when tz is set
    if (tz) {
      try {
        var p = clockFmt('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
        h = Number((p.find(function (x) { return x.type === 'hour'; }) || {}).value); m = Number((p.find(function (x) { return x.type === 'minute'; }) || {}).value);
      } catch (e) { /* the device's zone */ }
    }
    var mm = String(m).padStart(2, '0');
    if (!use12) return String(h).padStart(2, '0') + ':' + mm;
    return ((h % 12) || 12) + ':' + mm + ' ' + (h >= 12 ? 'PM' : 'AM');
  };
  // 12 or 24 hours like the dashboard clock: the profile's choice (hass.locale.time_format), else what the language uses.
  // The language is asked once, not on every call.
  var h12 = {};
  window.casoraUse12 = function (hass) {
    if (hass === undefined) { try { hass = document.querySelector('home-assistant').hass; } catch (e) { hass = null; } }   // like casoraTimeZone: no argument reads the root hass
    var f = hass && hass.locale && hass.locale.time_format;
    if (f === '12') return true;
    if (f === '24') return false;
    // casoraLocale is the HA user's language; without it (casora-i18n.js not loaded) ask hass, not the device; none at
    // all: casoraLocale's own default.
    var lang = window.casoraLocale ? window.casoraLocale() : (hass && ((hass.locale && hass.locale.language) || hass.language)) || '';
    if (h12[lang] == null) {
      try { h12[lang] = !!new Intl.DateTimeFormat(lang || 'de-DE', { hour: 'numeric' }).resolvedOptions().hour12; } catch (e) { h12[lang] = false; }   // display-zone: fallback, asks the language for 12 or 24 hours only; the time goes through casoraClockText
    }
    return h12[lang];
  };
  // #179: weekday and date under the time ("Donnerstag, 12. November"), in the dashboard's language (casoraLocale from
  // casora-i18n.js, "de-DE" until it is there) and, like the time, in Home Assistant's zone when the profile says "server".
  window.casoraClockDate = function (hass, now) {
    var d = now || new Date();
    var loc = window.casoraLocale ? window.casoraLocale() : 'de-DE';
    return clockFmt(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: window.casoraTimeZone(hass) }).format(d);
  };
})();
