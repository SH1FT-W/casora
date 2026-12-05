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
  // "YYYY-MM-DD" of an instant (Date or ms) in the Display zone, for "is it today?" checks.
  var fmts = {};
  window.casoraDayKey = function (t, hass) {
    var tz = window.casoraTimeZone(hass), k = tz || '';
    var f = fmts[k] || (fmts[k] = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }));
    var o = {};
    f.formatToParts(new Date(t)).forEach(function (p) { o[p.type] = p.value; });
    return o.year + '-' + o.month + '-' + o.day;
  };
})();
