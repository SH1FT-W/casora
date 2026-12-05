// The Display zone: the time zone in which Casora shows clock times and dates. It is Home Assistant's zone
// (hass.config.time_zone) when the user's profile says "server" (hass.locale.time_zone), else the device's own.
// This is the one place for that rule. casora-core.js loads this file and waits for it, so callers need no fallback.
(function () {
  if (window.casoraTimeZone) return;
  // The IANA zone to hand to Intl / toLocale* ({ ...options, timeZone: casoraTimeZone(hass) }), or undefined for
  // the device's zone. hass is optional: left out (undefined) the root hass is read; null means no hass.
  window.casoraTimeZone = function (hass) {
    var h = hass;
    if (h === undefined) { try { h = document.querySelector('home-assistant').hass; } catch (e) { h = null; } }
    return (h && h.locale && h.locale.time_zone === 'server' && h.config && h.config.time_zone) || undefined;
  };
  // "YYYY-MM-DD" of an instant (Date or ms) in the Display zone, for "is it today?" checks.
  var fmts = {};
  window.casoraDayKey = function (t, hass) {
    var tz = window.casoraTimeZone(hass), d = new Date(t);
    function parts(zone) {
      var k = zone || '';
      var f = fmts[k] || (fmts[k] = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }));
      var o = {};
      f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
      return o.year + '-' + o.month + '-' + o.day;
    }
    try { return parts(tz); } catch (e) { return parts(undefined); }
  };
})();
