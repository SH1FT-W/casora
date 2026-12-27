// ── Calendar tile + popup (24.09.2026) ───────────────────────────────────────
// Template casora_calendar (['casora_entity','casora_popup_calendar']) only calls
// window._casoraCalendar.tile()/popup()/sec(). Calendars come from
// variables.calendars ([{ entity, name, color, tile }]), else window.casoraCalendars (Studio pick or all that count).
// Tile: next event from the shared event cache when it is ready for a calendar, else from the calendar states.
// Popup (info style): hero with today's date, left the month with dots and the
// calendar legend (tap = show/hide), right the chosen day and
// „Demnächst“. Events from the calendar store (00-finder.js), live from Home Assistant.
(function () {
  if (window._casoraCalendar) return;
  var K = window._casoraCalendar = { ev: null, key: '', busy: false, hide: {}, sel: null, month: null };
  // Calendars: variables.calendars (the tile's own list), else the calendars picked in the Studio, else all that count
  // (window.casoraCalendars, 00-finder.js: one rule for the tile, the greeting and the screensaver, V26).
  var hassNow = function () { var ha = document.querySelector('home-assistant'); return ha && ha.hass; };
  var DAYL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var MONS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
  // Month title and long date in the dashboard language (#218): the phrase tables translate fixed texts, not a date
  // built from the German lists above („Dezember 2026“, „Freitag, 4. Dezember“ stayed German in every language).
  // German (and no translator, as in tests) keeps the lists; any other language asks Intl with HA's language.
  var dateLoc = function () {
    var l = null;
    try { l = window.casoraLocale ? window.casoraLocale() : null; } catch (e) { l = null; }
    return l && !/^de\b/i.test(l) ? l : null;
  };
  var monthYear = function (d) {
    var l = dateLoc();
    if (l) { try { return d.toLocaleDateString(l, { month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch (e) { /* old browser */ } }
    return MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  };
  var longDate = function (d) {
    var l = dateLoc();
    if (l) { try { return d.toLocaleDateString(l, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch (e) { /* old browser */ } }
    return DAYL[d.getUTCDay()] + ', ' + d.getUTCDate() + '. ' + MON[d.getUTCMonth()];
  };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // The popup thinks in Display-zone days (casora-time.js). A "wall date" is a Date whose UTC fields are the Display
  // zone's wall clock, so the day math below (UTC getters, no clock change inside a day step) never meets the device zone.
  // K.month and the days of the grid are wall dates; K.sel is a "YYYY-MM-DD" key.
  var wall = function (t) { var w = window.casoraWall(t); return new Date(Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second)); };
  var day0 = function (d) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); };
  var addD = function (d, n) { return new Date(+d + n * 86400000); };
  var monthOf = function (d, n) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (n || 0), 1)); };
  var today0 = function () { return day0(wall(new Date())); };
  var ymd = function (d) { return d.toISOString().slice(0, 10); };
  var parseYmd = function (s) { var p = String(s).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); };
  // 12 or 24 hours as in the profile, like the clock.
  var hm = function (d) {
    var h = d.getUTCHours();
    if (window.casoraUse12 && window.casoraUse12()) return ((h % 12) || 12) + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' ' + (h >= 12 ? 'PM' : 'AM');
    return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  };
  var evStart = function (e) { return wall(e.start); };
  var evEnd = function (e) { return wall(e.end); };
  var diffDays = function (d) { return Math.round((day0(d) - today0()) / 86400000); };
  // Day word in the dashboard language (Display zone): weekday, short date ("4. Jan." / "Jan 4") and, for a heading, the
  // long date, from Intl like longDate; German keeps the lists. A heading starts with a capital letter ("Maandag").
  var weekday = function (d, long) {
    var l = dateLoc();
    if (l) { try { return d.toLocaleDateString(l, { weekday: long ? 'long' : 'short', timeZone: 'UTC' }); } catch (e) { /* old browser */ } }
    return (long ? DAYL : DAYS)[d.getUTCDay()];
  };
  var shortDate = function (d) {
    if (dateLoc()) { try { return window.casoraShortDate(window.casoraDayStart(ymd(d))); } catch (e) { /* old browser */ } }
    return d.getUTCDate() + '. ' + MONS[d.getUTCMonth()];
  };
  var cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1); };
  var dayWord = function (d, long) {
    var n = diffDays(d), w = window.casoraDayWord(n) || (n > 1 && n < 7 ? weekday(d, long) : long ? longDate(d) : shortDate(d));
    return long ? cap(w) : w;
  };
  /* Weich: die iOS-Standardfarben (automatische Palette, Studio-Vorgabe, übernommene Hemma-Werte)
     in Theme-Farben statt greller Systemtöne; Lila ist in Weich Alarm-Rot, deshalb Petrol.
     Selbst gewählte andere Farben bleiben. Standard/Glas unverändert. */
  var SOFT_CAL = { '#0A84FF': 'var(--casora-color-blue, #5B8FC9)', '#FF453A': 'var(--casora-color-red, #D35A4E)',
    '#30D158': 'var(--casora-color-green, #6AAE78)', '#BF5AF2': 'var(--casora-color-teal, #4E9E95)',
    '#FF9F0A': 'var(--casora-color-orange, #DE8A4E)', '#64D2FF': 'var(--casora-color-deep-blue, #4A7DB5)',
    '#FFD60A': 'var(--casora-color-yellow, #E8B04A)', '#FF375F': 'var(--casora-color-pink, #D16E7E)',
    '#8E8E93': 'var(--casora-color-sand, #9A8672)' };
  var softCache = { src: null, out: null };
  K.cals = function (variables) {
    var list = window.casoraCalendars ? window.casoraCalendars(hassNow(), variables) : [];
    if (!(window._casoraSoft && window._casoraSoft())) return list;
    if (softCache.src === list) return softCache.out;
    var out = list.map(function (c) {
      var t = c && SOFT_CAL[String(c.color || '').toUpperCase()];
      return t ? Object.assign({}, c, { color: t }) : c;
    });
    softCache = { src: list, out: out };
    return out;
  };
  var calIcon = function (id) { return window.casoraCalendarIcon ? window.casoraCalendarIcon(hassNow(), id) : ''; };
  var calOf = function (cals, id) { for (var i = 0; i < cals.length; i++) if (cals[i].entity === id) return cals[i]; return { entity: id, name: id, color: '#8E8E93' }; };

  // The calendar popup keeps every event; the Agenda tile skips filtered titles (rule in 06a-kalender-filter.js).
  K.allowsTitle = function (title) {
    return window.casoraCalendarAllows ? window.casoraCalendarAllows(title) : true;
  };
  // The Agenda tile's pick: the shared event cache when it is ready for a calendar, else the calendar states
  // (Upstream's rule, casoraCalendarNext in 06a). The order is casoraCalendarBest's in 06a: default a running event
  // wins, then the earliest start.
  // skip(ev) (optional) leaves an event out before the order applies: the greeting drops its waste events this way.
  // at (optional): the time to pick for; the callers' own clock (default: now).
  // timedFirst (optional): the Timed first order (see casoraCalendarBest); omitted or falsy, the default order.
  K.next = function (states, variables, skip, at, timedFirst) {
    var now = at ? new Date(at) : new Date(), events = [];
    var ha = document.querySelector('home-assistant');
    var cache = loadCache(ha && ha.hass, variables);
    var consider = function (ev) {
      // Over at its end minute: running is start <= now < end, so an event that ends now is neither running nor ahead.
      if (isNaN(ev.start) || !K.allowsTitle(ev.name) || (!ev.on && ev.end <= now)) return;
      if (skip && skip(ev)) return;
      events.push(ev);
    };
    K.cals(variables).forEach(function (c) {
      if (c.tile === false) return;
      // The API is authoritative for its fetched window, unless that calendar's fetch failed.
      var authoritative = cache && cache.key === cache.requestedKey && cache.ev !== null && !(cache.failed || {})[c.entity];
      if (authoritative) {
        cache.ev.forEach(function (ev) {
          if (ev.cal !== c.entity) return;
          consider(Object.assign({}, ev, { cal: c, on: ev.start <= now && ev.end > now }));
        });
      }
      var s = states[c.entity], a = s && s.attributes;
      if (!a || !a.message || !a.start_time) return;
      var st = window.casoraCalendarStateTime(a.start_time), en = window.casoraCalendarStateTime(a.end_time || a.start_time);
      if (isNaN(st)) return;
      // Inside the fetched window the cache answers; the state covers only distant events.
      if (authoritative && st < cache.end && en > cache.start) return;
      consider({ name: a.message, start: st, end: en, allDay: !!a.all_day, on: s.state === 'on', cal: c });
    });
    // Startup gap: until the shared rule file has loaded, the tile shows no event rather than throwing.
    return window.casoraCalendarBest ? window.casoraCalendarBest(events, now, timedFirst) : null;
  };
  // When a timed event starts, for the short form. With 12 hours "Morgen 9:00 AM" and a date with a time were cut and
  // hid AM or PM: there tomorrow takes the weekday, and a date stands alone (7 days ahead or more, dayWord's limit).
  var shortStart = function (d) {
    var n = diffDays(d);
    if (!n) return hm(d);
    if (window.casoraUse12 && window.casoraUse12()) {
      if (n === 1) return weekday(d, false) + ' ' + hm(d);
      if (n >= 7) return shortDate(d);
    }
    return dayWord(d, false) + ' ' + hm(d);
  };
  // The tile's text in two forms: full, and short for a tile too narrow for the title: the countdown, else when the
  // event starts (shortStart; all day the day); '' for a running event without countdown.
  K.tileForms = function (states, variables) {
    var n = K.next(states, variables, null, null, window.casoraCalendarTimedFirst ? window.casoraCalendarTimedFirst() : false);
    if (!n) return { full: 'Keine Termine', short: '' };
    var cd = n.allDay ? '' : window.casoraCountdown(n.on, n.on ? n.end : n.start, Date.now());
    var st = evStart(n), w = n.on ? 'Heute' : dayWord(st, false), when = w + (n.allDay ? '' : ' ' + hm(st));
    var startsAt = n.allDay ? when : n.on ? '' : shortStart(st);
    return {
      full: n.on && !n.allDay ? 'Jetzt · ' + n.name + (cd ? ' · ' + cd : '') : (cd || when) + ' · ' + n.name,
      short: cd ? (n.on ? 'Jetzt · ' + cd : cd) : startsAt
    };
  };
  K.tile = function (states, variables) { return K.tileForms(states, variables).full; };

  /* Kachel-Symbol: Kalenderrahmen (calendar-day.svg) mit heutiger Tageszahl, als Maske. */
  var FRAME = 'M3.06359 17.999L16.3971 17.999C18.4456 17.999 19.4607 16.9776 19.4607 14.9665L19.4607 3.04922C19.4607 1.03808 18.4456 0.0166814 16.3971 0.0166814L3.06359 0.0166814C1.02753 0.0166814 0 1.03386 0 3.04922L0 14.9665C0 16.9819 1.02753 17.999 3.06359 17.999ZM2.9229 16.418C2.05114 16.418 1.57069 15.9582 1.57069 15.0554L1.57069 5.85362C1.57069 4.95081 2.05114 4.48896 2.9229 4.48896L16.5274 4.48896C17.3907 4.48896 17.8921 4.95081 17.8921 5.85362L17.8921 15.0554C17.8921 15.9582 17.3907 16.418 16.5274 16.418Z';
  K.iconUrl = function () {
    var d = wall(new Date()).getUTCDate();
    if (K._icD === d && K._icU) return K._icU;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 19.4607 17.999">'
      + '<path fill="#fff" d="' + FRAME + '"/>'
      + '<text x="9.73" y="10.55" text-anchor="middle" dominant-baseline="central"'
      + ' font-family="-apple-system,BlinkMacSystemFont,\'SF Pro Text\',\'Helvetica Neue\',Roboto,Arial,sans-serif"'
      + ' font-weight="700" font-size="8.6" letter-spacing="-0.3" fill="#fff">' + d + '</text></svg>';
    K._icD = d;
    K._icU = 'data:image/svg+xml,' + encodeURIComponent(svg);
    return K._icU;
  };
  /* Popup-Ring (Weich): dasselbe Symbol wie die Kachel – Rahmen mit heutiger Tageszahl –
     statt des schlichten calendar-day aus variables.icon. */
  var ringPrev = window.casoraRingUrl;
  window.casoraRingUrl = function (src, key) {
    if (/\bcasora_(popup_)?calendar\b/.test(key)) return K.iconUrl();
    return typeof ringPrev === 'function' ? ringPrev(src, key) : null;
  };
  /* Jede Minute Kalender-Kacheln neu zeichnen (Countdown, Tageszahl, „Heute“/„Morgen“). */
  var everyMinute = function () {
    var n = new Date(), m = (Math.floor(+n / 60000) + 1) * 60000 + 1000;
    setTimeout(function () {
      var out = [];
      var ha = document.querySelector('home-assistant');
      find(ha && ha.shadowRoot, 'button-card', out);
      out.forEach(function (el) {
        var c = el._config;
        if (c && typeof c.state_display === 'string' && c.state_display.indexOf('_casoraCalendar') !== -1 && window.casoraKick) window.casoraKick(el);
      });
      everyMinute();
    }, m - n);
  };
  setTimeout(everyMinute, 0);

  /* Termine laden: sichtbarer Monat (6 Wochen) plus 31 Tage ab heute. */
  var weekStart = function (d) { return addD(d, -((d.getUTCDay() + 6) % 7)); };
  var gridStart = function (m) { return weekStart(monthOf(m)); };
  // One slot per calendar configuration (the rows made from the store's answers).
  // State changes replace a slot's data; an older completion cannot replace its newer request.
  var caches = new Map(), popupCache = null;
  var showCache = function (cache) {
    // The popup keeps the last events on screen while a new fetch runs; only the tile's pick checks the key.
    K.ev = cache.ev;
    K.key = cache.key; K.err = cache.err; K.busy = cache.busy;
  };
  var loadCache = function (hass, variables, force, popup) {
    if (!K.month) K.month = monthOf(today0());
    var cals = K.cals(variables);
    if (!hass || !hass.connection) return;
    // The request bounds are the Display zone's, from the one helper the Waste verdict uses too (00-finder.js).
    var span = window.casoraCalendarWindow(hass, null, K.month), s = span.s, e = span.e;
    var key = s.toISOString() + '|' + e.toISOString() + '|' + window.casoraCalendarRev;
    var id = JSON.stringify(cals.map(function (c) { return c.entity; }));
    var cache = caches.get(id);
    if (!cache) caches.set(id, cache = { ev: null, key: '', busy: false });
    cache.requestedKey = key;
    if (popup || !popupCache) popupCache = cache;
    if (popupCache === cache) showCache(cache);
    if (cache.busy) {
      cache.pending = cache.loadingKey !== key ? [hass, variables, force, popup] : null;
      return cache;
    }
    if (!force && cache.key === key) return cache;
    cache.busy = true;
    cache.loadingKey = key;
    if (popupCache === cache) showCache(cache);
    var failed = {};
    Promise.all(cals.map(function (c) {
      return window.casoraCalendarEvents(hass, c.entity, span).then(function (r) {
        return r.map(function (ev) {
          var sd = ev.start && (ev.start.dateTime || ev.start.date), ed = ev.end && (ev.end.dateTime || ev.end.date);
          var all = !(ev.start && ev.start.dateTime);
          // An all-day event runs from midnight to midnight of the Display zone, like the screensavers read it.
          var day = function (k, n) { return new Date(window.casoraDayStart(k, hass, n)); };
          var st = all ? day(sd) : new Date(sd), en = all ? day(ed || sd) : new Date(ed || sd);
          if (all && en <= st) en = day(sd, 1);
          return { name: ev.summary || '', loc: ev.location || '', start: st, end: en, allDay: all, cal: c.entity };
        });
      }).catch(function () { failed[c.entity] = true; return []; });
    })).then(function (lists) {
      cache.ev = [].concat.apply([], lists).sort(function (a, b) { return (a.start - b.start) || (b.allDay - a.allDay); });
      cache.key = key; cache.failed = failed; cache.err = Object.keys(failed).length > 0;
      cache.start = s; cache.end = e;
    }).catch(function () { cache.err = true; })
      .then(function () {
        cache.busy = false;
        var pending = cache.pending; cache.pending = null;
        if (pending) loadCache.apply(null, pending);
        if (popupCache === cache) showCache(cache);
        K.repaint();
      });
    return cache;
  };
  K.load = function (hass, variables, force) { loadCache(hass, variables, force, true); };
  // A push from the store changes the rev in the key: the slot reads the store again, whoever asked.
  window.addEventListener('casora-calendar-changed', function () {
    var ha = document.querySelector('home-assistant');
    if (K._vars) loadCache(ha && ha.hass, K._vars);
  });
  /* Termine eines Tages (mehrtägige ganztägige auf jedem Tag). */
  var onDay = function (d) {
    var a = day0(d), b = addD(a, 1);
    return (K.ev || []).filter(function (e) { return !K.hide[e.cal] && evStart(e) < b && evEnd(e) > a && !(e.allDay === false && +evEnd(e) === +a); });
  };

  var find = function (root, sel, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) find(n.shadowRoot, sel, out); });
    return out;
  };
  // Redraw the calendar tiles and the greeting cards: a cache that completes changes their pick.
  var kickTiles = function () {
    var has = function (v) { return typeof v === 'string' && v.indexOf('casoraHomeNext') !== -1; };
    var wants = function (el) {
      var c = el._config;
      return c && ((typeof c.state_display === 'string' && c.state_display.indexOf('_casoraCalendar') !== -1)
        || has(c.name) || has(c.custom_fields && c.custom_fields.n));
    };
    if (typeof window.casoraKickAll === 'function') { window.casoraKickAll('calendar', wants); return; }
    var ha = document.querySelector('home-assistant');
    find(ha && ha.shadowRoot, 'button-card').forEach(function (el) {
      if (wants(el) && window.casoraKick) window.casoraKick(el);
    });
  };
  K.repaint = function () {
    var ha = document.querySelector('home-assistant');
    if (ha && ha.hass) K.w.hass = ha.hass;
    kickTiles();
    // One walk through the page for all parts (one per part took 0.7 s of a phone's start).
    var parts = ['month', 'week', 'day', 'up', 'hero', 'head', 'wmonth', 'wday', 'wtoday', 'wpick'];
    var nodes = find(ha && ha.shadowRoot, parts.map(function (k) { return '.hcal-' + k; }).join(','));
    parts.forEach(function (k) {
      nodes.filter(function (n) { return n.classList.contains('hcal-' + k); }).forEach(function (n) { n.innerHTML = (window.casoraTr || function (x) { return x; })(K.html(k, K._vars)); });
    });
  };

  var UIT = function () { return (window._casoraUI && window._casoraUI.tokens) || { ink: '#fff', ink2: 'rgba(255,255,255,0.56)', ink3: 'rgba(255,255,255,0.42)', font: 'system-ui' }; };
  var PLATE = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
    + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);';
  var head = function (t, right) {
    var T = UIT();
    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 0 10px;">'
      + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');text-align:left;">' + t + '</div>' + (right || '') + '</div>';
  };
  var CSS = function () {
    var T = UIT();
    return '<style>'
      + '.hcal{font-family:' + T.font + ';text-align:left;' + PLATE + 'padding:16px 18px;}'
      + '.hcal-g{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));row-gap:2px;}'
      + '.hcal-w{font-size:12px;font-weight:600;color:' + T.ink3 + ';text-align:center;padding:0 0 6px;}'
      + '.hcal-d{display:flex;flex-direction:column;align-items:center;gap:3px;padding:3px 0 4px;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;}'
      + '.hcal-n{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:16px;font-variant-numeric:tabular-nums;color:' + T.ink + ';pointer-events:none;transition:background-color .15s ease;}'
      + '.hcal-d.o .hcal-n{color:' + T.ink3 + ';opacity:.86;}'
      + '.hcal-d.we .hcal-n{color:' + T.ink2 + ';}'
      + '@media (hover:hover){.hcal-d:hover .hcal-n{background:rgba(255,255,255,0.08);}}'
      + '.hcal-d.s .hcal-n{background:rgba(255,255,255,0.16);font-weight:600;}'
      + '.hcal-d.t .hcal-n{background:var(--casora-color-teal, #00C3D0);color:#000;font-weight:600;opacity:1;}'
      // Pickup dots 7 px (review 2, fam-22: ~4 px were hard to see outdoors).
      + '.hcal-dots{display:flex;gap:3px;height:7px;pointer-events:none;}'
      + '.hcal-dots i{width:7px;height:7px;border-radius:50%;}'
      // Trefferflächen ≥ 40 px ohne neue Optik (Design-Audit 10.10.2026): unsichtbarer Rand um Pfeile,
      // „Heute“-Knopf und Legenden-Pillen (sichtbar 32/30 px).
      + '.hcal-b,.hcal-tb,.hcal-c{position:relative;}'
      + '.hcal-b::before{content:"";position:absolute;inset:-4px;border-radius:50%;}'
      + '.hcal-tb::before,.hcal-c::before{content:"";position:absolute;left:0;right:0;top:-5px;bottom:-5px;}'
      + '.hcal-b{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;cursor:pointer;background:rgba(255,255,255,0.08);-webkit-tap-highlight-color:transparent;}'
      + '.hcal-b ha-icon{--mdc-icon-size:20px;width:20px;height:20px;display:flex;color:' + T.ink + ';pointer-events:none;}'
      + '.hcal-tb{font-size:13px;font-weight:600;padding:7px 12px;border-radius:999px;cursor:pointer;background:rgba(255,255,255,0.08);color:' + T.ink + ';-webkit-tap-highlight-color:transparent;}'
      + '.hcal-lg{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;}'
      + '.hcal-c{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500;padding:6px 11px;border-radius:999px;cursor:pointer;user-select:none;-webkit-user-select:none;background:rgba(255,255,255,0.10);color:' + T.ink + ';-webkit-tap-highlight-color:transparent;}'
      + '.hcal-c i{width:8px;height:8px;border-radius:50%;pointer-events:none;}'
      // A calendar's own symbol takes its dot's place: 14 px, 3 px out each side of the dot's 8 px box, so both centers meet.
      + '.hcal-c ha-icon{--mdc-icon-size:14px;width:14px;height:14px;margin:0 0 0 -3px;display:flex;flex:none;pointer-events:none;}'
      + '.hcal-c.off{background:transparent;color:' + T.ink3 + ';box-shadow:inset 0 0 0 1px rgba(255,255,255,0.16);}.hcal-c.off i,.hcal-c.off ha-icon{opacity:.35;}'
      + '.hcal-r{display:flex;align-items:stretch;gap:12px;padding:9px 0;}'
      + '.hcal-r + .hcal-r{border-top:1px solid var(--casora-popup-divider, rgba(255,255,255,0.08));}'
      + '.hcal-bar{width:4px;border-radius:2px;flex:none;}'
      + '.hcal-ri{--mdc-icon-size:20px;width:20px;height:20px;display:flex;flex:none;align-self:center;}'
      + '.hcal-tm{flex:none;width:' + (window.casoraUse12 && window.casoraUse12() ? 66 : 52) + 'px;font-size:14px;font-variant-numeric:tabular-nums;color:' + T.ink2 + ';line-height:1.35;}'
      + '.hcal-tx{flex:1;min-width:0;}'
      /* Titel und Unterzeile (Kalender · bis … · Ort) einzeilig mit „…“ – die Unterzeile lief sonst weiter. */
      + '.hcal-tt{font-size:16px;color:' + T.ink + ';line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
      + '.hcal-ts{font-size:13px;color:' + T.ink3 + ';margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
      + '.hcal-e{font-size:15px;color:' + T.ink3 + ';padding:6px 0 2px;}'
      + '.hcal-add{all:unset;box-sizing:border-box;width:100%;min-height:48px;margin-bottom:12px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;pointer-events:auto;'
      + 'border-radius:999px;font-size:15px;font-weight:600;background:var(--casora-popup-row-fill,rgba(127,127,127,.14));color:inherit;}'
      + '.hcal-add ha-icon{--mdc-icon-size:20px;width:20px;height:20px;flex:none;margin:0 !important;pointer-events:none;}.hcal-add span{flex:none;width:auto;pointer-events:none;}'
      + '.hcal-add:focus-visible{outline:2px solid var(--casora-popup-ui-action,var(--casora-accent,#276B64));outline-offset:2px;}'
      + '.hcal-dh{font-size:13px;font-weight:600;color:' + T.ink2 + ';padding:10px 0 2px;}'
      + '.hcal-dh:first-child{padding-top:0;}'
      + '.hcal-wd{display:flex;align-items:flex-start;gap:12px;padding:8px 0;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;}'
      + '.hcal-wd + .hcal-wd{border-top:1px solid var(--casora-popup-divider, rgba(255,255,255,0.08));}'
      + '.hcal-wl{flex:none;width:52px;display:flex;align-items:baseline;gap:5px;pointer-events:none;}'
      + '.hcal-wn{font-size:13px;font-weight:600;color:' + T.ink2 + ';min-width:20px;}'
      + '.hcal-wdt{font-size:16px;font-variant-numeric:tabular-nums;color:' + T.ink + ';}'
      + '.hcal-wd.t .hcal-wn,.hcal-wd.t .hcal-wdt{color:var(--casora-color-teal, #00C3D0);font-weight:600;}'
      + '.hcal-wd.p{opacity:.45;}'
      + '.hcal-wd.s{background:rgba(255,255,255,0.06);border-radius:12px;margin:0 -8px;padding-left:8px;padding-right:8px;}'
      + '.hcal-wd.s + .hcal-wd,.hcal-wd + .hcal-wd.s{border-top-color:transparent;}'
      + '.hcal-wev{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;pointer-events:none;}'
      + '.hcal-we{display:flex;align-items:center;gap:7px;font-size:15px;line-height:1.3;color:' + T.ink + ';min-width:0;}'
      + '.hcal-we i{width:7px;height:7px;border-radius:50%;flex:none;}'
      + '.hcal-we b{font-weight:400;font-variant-numeric:tabular-nums;color:' + T.ink2 + ';flex:none;}'
      + '.hcal-we span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}'
      + '.hcal-wf{font-size:15px;line-height:1.3;color:' + T.ink3 + ';}'
      + '</style>' + (SOFT() ? SCSS(T) : '');
  };
  /* ── Weich (01.10.2026): Etikett über dem Abschnitt, Termine und Wochentage als Sand-Pillen,
     nur der Monat bleibt eine Platte. Ohne Weich bleibt alles wie oben. ── */
  var SOFT = function () { return !!(window._casoraHH && window._casoraHH.on()); };
  // Section heading over a plate: the popup's label margin (v3: 16 in, 8 to the plate – like „Tonnen“ under it, popup-geo
  // „etikett“); the month's title inside its own plate keeps 6 / 10 (inPlate).
  var sHead = function (t, right, inPlate) {
    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:' + (inPlate ? '0 6px 10px;min-height:20px' : 'var(--casora-pv-label-m, 0 6px 10px)') + ';">'
      + '<div style="font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));text-align:left;">'
      + t + '</div>' + (right || '') + '</div>';
  };
  var SCSS = function (T) {
    var row = 'var(--casora-soft-row-fill, rgba(140,115,90,0.07))', hov = 'var(--casora-soft-row-hover, rgba(140,115,90,0.11))';
    var sub = 'var(--casora-soft-sub, ' + T.ink2 + ')', rad = 'var(--casora-popup-row-radius, 24px)';
    var act = 'var(--casora-popup-ui-action, #276B64)', on = 'var(--casora-soft-seg-on, #FFFDF9)', onSh = 'var(--casora-soft-seg-on-shadow, none)';
    return '<style>'
      + '.hcal.hs{background:none;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;padding:0;border-radius:0;}'
      + '.hs .hcal-pl{background:var(--casora-popup-row-fill, ' + row + ');border-radius:' + rad + ';padding:14px 12px 16px;}'
      + '.hs .hcal-w{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' + sub + ';}'
      + '@media (hover:hover){.hs .hcal-d:hover .hcal-n{background:' + hov + ';}}'
      + '.hs .hcal-d.s .hcal-n{background:' + on + ';box-shadow:' + onSh + ';font-weight:700;color:var(--casora-soft-seg-on-ink, ' + T.ink + ');}'
      + '.hs .hcal-d.t .hcal-n{background:' + act + ';color:var(--casora-popup-ui-on-action, #fff);font-weight:700;}'
      + '.hs .hcal-b,.hs .hcal-tb{background:var(--casora-soft-control-fill, rgba(140,115,90,0.10));}'
      + '.hs .hcal-c{background:' + row + ';color:' + sub + ';font-weight:600;padding:7px 13px;}'
      + '.hs .hcal-c.off{background:transparent;box-shadow:inset 0 0 0 1px ' + hov + ';}'
      + '.hs .hcal-r{background:' + row + ';border-radius:' + rad + ';padding:12px 16px 12px 12px;}'
      + '.hs .hcal-r + .hcal-r{border-top:none;margin-top:8px;}'
      + '.hs .hcal-bar{width:5px;border-radius:3px;}'
      + '.hs .hcal-tm{font-size:13.5px;font-weight:600;color:' + sub + ';}'
      + '.hs .hcal-tt{font-size:14.5px;font-weight:700;letter-spacing:-0.01em;}'
      + '.hs .hcal-ts{font-size:12.5px;font-weight:500;color:' + sub + ';}'
      + '.hs .hcal-e{background:' + row + ';border-radius:' + rad + ';padding:16px;font-size:14px;font-weight:500;color:' + sub + ';}'
      /* Tage unter „Demnächst“ (03.10.2026): untergeordnete Zwischenzeilen wie in der iOS-Kalenderliste,
         nicht in Versalien wie die Abschnitts-Überschrift; der erste Tag rückt an die Überschrift heran. */
      // The day's word under „Demnächst“ in line with the section heading above it (16 in, §6).
      + '.hs .hcal-dh{font-size:13px;font-weight:600;letter-spacing:-0.01em;text-transform:none;color:' + sub + ';padding:14px 16px 6px;}'
      + '.hs .hcal-dh:first-child{padding-top:0;}'
      + '.hs .hcal-wd{background:' + row + ';border-radius:' + rad + ';padding:12px 16px;margin:0;transition:background-color .18s ease;}'
      + '.hs .hcal-wd + .hcal-wd{border-top:none;margin-top:8px;}'
      + '@media (hover:hover){.hs .hcal-wd:hover{background:' + hov + ';}}'
      + '.hs .hcal-wd.s{background:' + on + ';box-shadow:' + onSh + ';margin:0;padding:12px 16px;}'
      + '.hs .hcal-wd.s + .hcal-wd{margin-top:8px;}'
      + '.hs .hcal-wd.t .hcal-wn,.hs .hcal-wd.t .hcal-wdt{color:' + act + ';font-weight:700;}'
      + '.hs .hcal-wn{font-weight:700;color:' + sub + ';}'
      + '.hs .hcal-wdt{font-weight:700;}'
      + '.hs .hcal-we{font-size:14px;font-weight:600;}'
      + '.hs .hcal-we b{font-weight:600;color:' + sub + ';}'
      + '.hs .hcal-wf{font-size:14px;font-weight:500;color:' + sub + ';}'
      + '</style>';
  };
  var row = function (e, cals, withDay) {
    var c = calOf(cals, e.cal), ic = calIcon(e.cal);
    var tm = e.allDay ? 'ganztägig' : hm(evStart(e));
    // More than one day by the calendar: 25.10. is 25 hours long and still one day.
    var span = e.allDay && Math.round((day0(evEnd(e)) - day0(evStart(e))) / 86400000) > 1 ? 'bis ' + dayWord(addD(evEnd(e), -1), false) : (!e.allDay ? 'bis ' + hm(evEnd(e)) : '');
    /* Ort ohne Leerzeichen/Kommas am Rand; nur Satzzeichen (z. B. „ , “) gilt als leer. */
    var loc = String(e.loc || '').replace(/^[\s,;.·\-–]+|[\s,;·\-–]+$/g, '');
    if (!/[\p{L}\p{N}]/u.test(loc)) loc = '';
    var sub = [c.name, span, loc].filter(Boolean).join(' · ');
    return '<div class="hcal-r"><div class="hcal-bar" style="background:' + esc(c.color) + ';"></div>'
      + '<div class="hcal-tm"' + (e.allDay ? ' style="font-size:12px;"' : '') + '>' + esc(tm) + '</div>'
      + '<div class="hcal-tx"><div class="hcal-tt">' + esc(e.name) + '</div><div class="hcal-ts">' + esc(sub) + '</div></div>'
      + (ic ? '<ha-icon class="hcal-ri" icon="' + esc(ic) + '" style="color:' + esc(c.color) + ';"></ha-icon>' : '') + '</div>';
  };

  /* Monat mit Punkten, Blättern und Legende: gemeinsam für das Kalender- und das Abfall-Popup.
     pre: Vorsilbe der Tipp-Aktionen ('' Kalender, 'w' Abfall), dots(d) → Farben des Tages,
     legend: [{ key, color, name, off, icon? }]. */
  var monthHtml = function (m, sel, pre, dots, legend, selAuto, todayIn) {
    var today = todayIn || today0(), gs = gridStart(m);
    var isCur = +monthOf(m) === +monthOf(today);
    /* Abfall (05.10.2026): die Blätter-Knöpfe machen die Überschrift nicht höher als „Heute“
       rechts daneben, sonst beginnt die Monatsplatte tiefer als die rechte Spalte. */
    var nav = '<div style="display:flex;align-items:center;gap:6px;' + (pre === 'w' && SOFT() ? 'margin:-6px 0;' : '') + '">'
      + (isCur ? '' : '<span class="hcal-tb" data-casora-open="" data-hcal="' + pre + 'nav:0">Heute</span>')
      + '<span class="hcal-b" data-casora-open="" data-hcal="' + pre + 'nav:-1" role="button" aria-label="' + esc((window.casoraTr || String)('Zurück')) + '"><ha-icon icon="mdi:chevron-left"></ha-icon></span>'
      + '<span class="hcal-b" data-casora-open="" data-hcal="' + pre + 'nav:1" role="button" aria-label="' + esc((window.casoraTr || String)('Weiter')) + '"><ha-icon icon="mdi:chevron-right"></ha-icon></span></div>';
    var g = '<div class="hcal-g">' + ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(function (w) { return '<div class="hcal-w">' + w + '</div>'; }).join('');
    for (var i = 0; i < 42; i++) {
      var d = addD(gs, i), cols = dots(d);
      var cls = 'hcal-d' + (d.getUTCMonth() !== m.getUTCMonth() ? ' o' : '') + (d.getUTCDay() % 6 === 0 ? ' we' : '')
        + (ymd(d) === ymd(today) ? ' t' : '') + (ymd(d) === ymd(sel) ? (selAuto ? ' sa' : '') + ' s' : '');
      g += '<div class="' + cls + '" data-casora-open="" data-hcal="' + pre + 'day:' + ymd(d) + '" role="button" aria-label="' + esc(longDate(d)) + '"><div class="hcal-n">' + d.getUTCDate() + '</div>'
        + '<div class="hcal-dots">' + cols.slice(0, 3).map(function (cc) { return '<i style="background:' + esc(cc) + ';"></i>'; }).join('') + '</div></div>';
    }
    g += '</div>';
    var lg = '<div class="hcal-lg">' + legend.map(function (c) {
      return '<span class="hcal-c' + (c.off ? ' off' : '') + '" data-casora-open="" data-hcal="' + esc(c.key) + '">' + (c.icon ? '<ha-icon icon="' + esc(c.icon) + '" style="color:' + esc(c.color) + ';"></ha-icon>' : '<i style="background:' + esc(c.color) + ';"></i>') + esc(c.name) + '</span>';
    }).join('') + '</div>';
    if (SOFT()) return CSS() + '<div class="hcal hs">' + sHead(esc(monthYear(m)), nav, true) + '<div class="hcal-pl">' + g + lg + '</div></div>';
    return CSS() + '<div class="hcal">' + head(esc(monthYear(m)), nav) + g + lg + '</div>';
  };

  /* ── Abfall-Popup (03.10.2026, optional über Studio → Einstellungen → Haus & Geräte):
     derselbe Monat, die Abholtage als Punkte in der Farbe der Tonne (Weich gedämpft wie die
     Tonnen-Symbole), darunter die Abholung am gewählten Tag. Eigener Zustand K.w, damit sich
     Kalender- und Abfall-Popup nicht gegenseitig den Monat oder Tag verstellen. ── */
  K.w = { sel: null, month: null, hide: {}, vars: null, hass: null, tries: 0 };
  var wasteData = function () {
    var D = window.casoraDevice, hass = K.w.hass;
    var W = D && D.waste && hass ? D.waste(hass, K.w.vars) : null;
    if (!W) return { list: [], loading: false };
    if (W.calendar && window._casoraTrashFetch) window._casoraTrashFetch(hass, W.calendar);
    var tone = SOFT() && window._casoraSoftColor ? window._casoraSoftColor : function (c) { return c; };
    var list = (D.wasteDates ? D.wasteDates(hass, W) : []).filter(function (x) { return x.dates.length; }).map(function (x) {
      var keys = {}, dates = x.dates;
      dates.forEach(function (d) { keys[ymd(d)] = 1; });
      return { id: x.bin.id, label: x.bin.label, color: tone(x.bin.color), dates: dates, keys: keys };
    });
    var TC = window._casoraTrashCal;
    return { list: list, today: W.today, loading: !!(W.calendar && !(TC && TC.id === W.calendar)) };
  };
  var wasteHtml = function (k) {
    var data = wasteData(), today = data.today ? parseYmd(data.today) : today0();   // the waste tile's day (W.today), the Home zone
    K.w.today = today;   // the waste handlers below count from it too
    var diffDays = function (d) { return Math.round((day0(d) - today) / 86400000); };
    var on = function (d) { return data.list.filter(function (b) { return !K.w.hide[b.id] && b.keys[ymd(d)]; }); };
    var sel = K.w.sel ? parseYmd(K.w.sel) : null;
    if (!sel) {
      var first = null;
      data.list.forEach(function (b) { if (!K.w.hide[b.id] && (!first || b.dates[0] < first)) first = b.dates[0]; });
      sel = first || today;
    }
    if (k === 'wmonth') {
      // pickAuto: the day is not picked but the next pickup (desktop day card); the phone does not mark it (issue 117).
      return monthHtml(K.w.month || monthOf(sel), sel, 'w',
        function (d) { return on(d).map(function (b) { return b.color; }); },
        data.list.map(function (b) { return { key: 'wbin:' + b.id, color: b.color, name: b.label, off: !!K.w.hide[b.id] }; }), !K.w.sel, today);
    }
    var subOf = function (n) { return n === 0 ? 'Abholung heute' : n === 1 ? 'Abholung morgen · heute Abend raus' : n > 1 ? 'Abholung in ' + n + ' Tagen' : 'Abholung'; };
    var dayCardHtml = function (t, rows, empty) {
      var body = rows.length ? rows.map(function (r) {
        return '<div class="hcal-r"><div class="hcal-bar" style="background:' + esc(r.b.color) + ';"></div>'
          + '<div class="hcal-tx"><div class="hcal-tt">' + esc(r.b.label) + '</div><div class="hcal-ts">' + esc(r.sub) + '</div></div></div>';
      }).join('') : '<div class="hcal-e">' + (data.loading && !data.list.length ? 'Wird geladen …' : esc(empty)) + '</div>';
      return CSS() + (SOFT() ? '<div class="hcal hs">' + sHead(esc(t)) : '<div class="hcal">' + head(esc(t))) + body + '</div>';
    };
    var dayTitle = function (d, n) { return window.casoraDayWord(n) || cap(longDate(d)); };
    var rowsOf = function (d, n) { var s = subOf(n); return on(d).map(function (b) { return { b: b, sub: s }; }); };
    if (k === 'wtoday') {
      /* Phone (issue 117): a fixed card for today on top – today's pickups, else tomorrow's bins to put out tonight. */
      var rows = rowsOf(today, 0);
      if (!rows.length) rows = rowsOf(addD(today, 1), 1);
      return dayCardHtml('Heute', rows, 'Keine Abholung');
    }
    if (k === 'wpick') {
      /* Phone (issue 117): the tapped day right below the month; nothing until a day other than today is tapped. */
      var pk = K.w.sel ? parseYmd(K.w.sel) : null;
      if (!pk || diffDays(pk) === 0) return '';
      var pn = diffDays(pk);
      return '<div style="padding-top:var(--casora-popup-sec-gap, 18px);">' + dayCardHtml(dayTitle(pk, pn), rowsOf(pk, pn), 'Keine Abholung') + '</div>';
    }
    var n = diffDays(sel);
    return dayCardHtml(dayTitle(sel, n), rowsOf(sel, n), 'Keine Abholung');
  };
  /* Abschnitt im Abfall-Popup; lädt der Abfall-Kalender noch, wird ein paar Mal nachgezeichnet. */
  K.wsec = function (k, states, hass, variables) {
    K.w.hass = hass; K.w.vars = variables;
    var D = window.casoraDevice, W = D && D.waste ? D.waste(hass, variables) : null, TC = window._casoraTrashCal;
    if (W && W.calendar && !(TC && TC.id === W.calendar) && K.w.tries < 8) {
      K.w.tries++;
      setTimeout(K.repaint, 1200);
    }
    return '<div class="hcal-' + esc(k) + '">' + K.html(k) + '</div>';
  };
  /* Spalte fürs Abfall-Popup: Monat und gewählter Tag; beim Öffnen auf den nächsten Abholtag.
     keys (Issue #7, 04.10.2026): nur einzelne Abschnitte, z. B. ['wmonth'] links und ['wday'] rechts. */
  K.wcol = function (variables, watch, keys, opts) {
    K.w.sel = null; K.w.month = null; K.w.tries = 0;
    var V = {};
    Object.keys(variables || {}).forEach(function (key) { if (key.indexOf('trash_') === 0) V[key] = variables[key]; });
    var card = colCard(keys || ['wmonth', 'wday'], null, watch || [], V, 'wsec', K.v3() ? ['wmonth'] : null);
    /* Zweispaltig (05.10.2026): der Monat steht links allein neben Tageskarte, Tonnen und
       Rausstellen. Die Monatsplatte füllt die Spaltenhöhe, damit beide Spalten bündig enden;
       die Wochenzeilen verteilen den Platz. Schmal (eine Spalte) bleibt alles wie bisher. */
    if (keys && keys.length === 1 && keys[0] === 'wmonth') {
      card.card_mod.style += ' @media (min-width: 761px) {'
        + ' :host { height: 100%; } ha-card { height: 100%; }'
        + ' #container { height: 100%; grid-template-rows: minmax(0, 1fr) !important; align-content: stretch !important; }'
        + ' #wmonth, .hcal-wmonth, .hcal.hs { height: 100%; display: flex; flex-direction: column; min-height: 0; }'
        + ' .hcal.hs .hcal-pl { flex: 1 1 auto; display: flex; flex-direction: column; }'
        + ' .hcal.hs .hcal-g { flex: 1 1 auto; grid-template-rows: auto repeat(6, minmax(0, 1fr)); }'
        + ' .hcal.hs .hcal-d { justify-content: center; } }';
      /* Phone with its own picked-day card under the month (opts.pick, issue 117): only a tapped day is marked, not
         the next pickup the desktop day card starts on. */
      if (opts && opts.pick) {
        card.card_mod.style += ' @media (max-width: 760px) { .hcal-d.s.sa:not(.t) .hcal-n { background: none !important;'
          + ' box-shadow: none !important; font-weight: inherit !important; color: inherit; } }';
      }
    }
    return card;
  };
  // The phone's picked-day card under the month (issue 117), null where the layout has none (desktop, v2).
  var wpickEl = function () {
    if (!window.matchMedia || !window.matchMedia('(max-width: 760px)').matches) return null;
    var ha = document.querySelector('home-assistant');
    return find(ha && ha.shadowRoot, '.hcal-wpick').filter(function (x) { return x.getClientRects().length; })[0] || null;
  };
  /* Phone (issue 7): after tapping a day, scroll softly to the day card if it is out of sight. With the card under the
     month (issue 117) only down, as far as needed to show it – never up, away from the month. */
  var wdayIntoView = function () {
    if (!window.matchMedia || !window.matchMedia('(max-width: 760px)').matches) return;
    var reduce0 = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var pk = wpickEl();
    if (pk) {
      var pr = pk.getBoundingClientRect(), vh0 = window.innerHeight || document.documentElement.clientHeight;
      if (pr.height > 0 && pr.bottom > vh0) pk.scrollIntoView({ behavior: reduce0 ? 'auto' : 'smooth', block: 'end' });
      return;
    }
    var ha = document.querySelector('home-assistant');
    var n = find(ha && ha.shadowRoot, '.hcal-wday').filter(function (x) { return x.getClientRects().length; })[0];
    if (!n || !n.getBoundingClientRect) return;
    var r = n.getBoundingClientRect(), vh = window.innerHeight || document.documentElement.clientHeight;
    if (r.top >= 70 && r.bottom <= vh) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    n.style.scrollMarginTop = '80px';
    n.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  K.html = function (k, variables) {
    if (k === 'wmonth' || k === 'wday' || k === 'wtoday' || k === 'wpick') return wasteHtml(k);
    var T = UIT(), cals = K.cals(variables), today = today0();
    var sel = K.sel ? parseYmd(K.sel) : today;
    var wait = !K.ev ? '<div class="hcal-e">' + (K.err ? 'Kalender nicht erreichbar' : 'Wird geladen …') + '</div>' : null;
    if (k === 'head') {
      // v3 status line (§3, final review 01.11.2026): what is on now or next, in words – never the calendar's raw „Aus“.
      var U = window._casoraUI, now0 = wall(new Date());
      if (!U || !U.line || !K.ev) return '';
      var vis = K.ev.filter(function (e) { return !K.hide[e.cal] && evEnd(e) > now0; });
      var cur = vis.filter(function (e) { return !e.allDay && evStart(e) <= now0; })[0];
      if (cur) return U.line('Jetzt: ' + cur.name, ['bis ' + hm(evEnd(cur))]);
      var nx0 = vis.filter(function (e) { return evStart(e) > now0; })[0];
      if (!nx0) return U.line('Keine Termine', []);
      return U.line('Als Nächstes: ' + dayWord(evStart(nx0), false) + (nx0.allDay ? '' : ' ' + hm(evStart(nx0))), [nx0.name]);
    }
    if (k === 'hero') {
      var n = K.ev ? onDay(today).length : null;
      var nx = (K.ev || []).filter(function (e) { return !K.hide[e.cal] && evEnd(e) > wall(new Date()) && day0(evStart(e)) > today; })[0];
      var UI = window._casoraUI;
      var o = { center: true, label: longDate(today),
        value: n == null ? '…' : n === 0 ? 'Keine Termine' : n === 1 ? '1 Termin' : n + ' Termine',
        sub: nx ? 'Als Nächstes: ' + dayWord(evStart(nx), false) + (nx.allDay ? '' : ' ' + hm(evStart(nx))) + ' · ' + nx.name : null };
      /* Weich (Entschlacken): „3 Termine heute“ als eine Aussage, das Datum steht im Monat. */
      if (window._casoraHH && window._casoraHH.on() && n != null) { o.label = null; o.value = n === 0 ? 'Heute keine Termine' : o.value + ' heute'; }
      return UI && UI.hero ? UI.hero(o) : '';
    }
    if (k === 'month') {
      return monthHtml(K.month || monthOf(today), sel, '', function (d) {
        var cols = [];
        (K.ev ? onDay(d) : []).forEach(function (e) { var cc = calOf(cals, e.cal).color; if (cols.indexOf(cc) < 0) cols.push(cc); });
        return cols;
      }, cals.map(function (c) { return { key: 'cal:' + c.entity, color: c.color, name: c.name, off: !!K.hide[c.entity], icon: calIcon(c.entity) }; }));
    }
    if (k === 'day') {
      var list = K.ev ? onDay(sel) : [];
      var body = wait || (list.length ? list.map(function (e) { return row(e, cals); }).join('') : '<div class="hcal-e">Keine Termine</div>');
      var t = window.casoraDayWord(diffDays(sel)) || cap(longDate(sel));
      // Issue 146: only where a calendar takes new events.
      var haNow = document.querySelector('home-assistant');
      var addHtml = haNow && haNow.hass && K.writable(variables, haNow.hass.states).length
        ? '<button type="button" class="hcal-add" data-hcal="add:' + esc(ymd(sel)) + '"><ha-icon icon="mdi:calendar-plus"></ha-icon><span>Termin hinzufügen</span></button>' : '';
      return CSS() + (SOFT() ? '<div class="hcal hs">' + addHtml + sHead(esc(t)) : '<div class="hcal">' + addHtml + head(esc(t))) + body + '</div>';
    }
    if (k === 'week') {
      var w0 = weekStart(today), wout = '', wseen = [];
      for (var j = 0; j < 7; j++) {
        var wd = addD(w0, j), wl = (K.ev ? onDay(wd) : []).slice().sort(function (a, b) { return (b.allDay - a.allDay) || (a.start - b.start); });
        wl.forEach(function (e) { if (wseen.indexOf(e) < 0) wseen.push(e); });
        var wcls = 'hcal-wd' + (ymd(wd) === ymd(today) ? ' t' : wd < today ? ' p' : '') + (K.sel && ymd(wd) === K.sel ? ' s' : '');
        // 'weitere' alone: the leading '+' keeps the phrase '<n> weitere' from matching
        var wev = wl.length ? wl.slice(0, 4).map(function (e) {
          return '<div class="hcal-we"><i style="background:' + esc(calOf(cals, e.cal).color) + ';"></i>'
            + (e.allDay ? '' : '<b>' + hm(evStart(e)) + '</b>') + '<span>' + esc(e.name) + '</span></div>';
        }).join('') + (wl.length > 4 ? '<div class="hcal-wf">+' + (wl.length - 4) + ' ' + esc((window.casoraTr || function (x) { return x; })('weitere')) + '</div>' : '')
          : '<div class="hcal-wf">Frei</div>';
        wout += '<div class="' + wcls + '" data-casora-open="" data-hcal="day:' + ymd(wd) + '"><div class="hcal-wl"><span class="hcal-wn">'
          + esc(weekday(wd)) + '</span><span class="hcal-wdt">' + wd.getUTCDate() + (dateLoc() ? '' : '.') + '</span></div><div class="hcal-wev">' + wev + '</div></div>';
      }
      var wr = K.ev ? '<div style="font-size:13px;color:' + T.ink3 + ';">' + (wseen.length === 1 ? '1 Termin' : wseen.length + ' Termine') + '</div>' : '';
      return CSS() + (SOFT() ? '<div class="hcal hs">' + sHead('Diese Woche', wr.replace('font-size:13px;', 'font-size:13px;font-weight:600;')) : '<div class="hcal">' + head('Diese Woche', wr)) + (wait || wout) + '</div>';
    }
    if (k === 'up') {
      var from = addD(today, 1), to = addD(today, 31), out = '', last = '', cnt = 0;
      // In the Display zone's order: an all-day event first on its day, whatever zone the device is in.
      (K.ev || []).slice().sort(function (a, b) { return (evStart(a) - evStart(b)) || (b.allDay - a.allDay); }).forEach(function (e) {
        var st = evStart(e);
        if (cnt >= 12 || K.hide[e.cal] || st < from || st >= to) return;
        var dk = ymd(day0(st));
        if (dk !== last) { out += '<div class="hcal-dh">' + esc(dayWord(st, true)) + '</div>'; last = dk; }
        out += row(e, cals); cnt++;
      });
      return CSS() + (SOFT() ? '<div class="hcal hs">' + sHead('Demnächst') : '<div class="hcal">' + head('Demnächst')) + (wait || out || '<div class="hcal-e">Nichts in den nächsten 30 Tagen</div>') + '</div>';
    }
    return '';
  };
  /* Abschnitt für ein custom_field: Hülle mit Klasse, damit Antippen/Laden neu zeichnen kann. */
  K.sec = function (k, states, hass, variables) {
    K.load(hass, variables);
    K._vars = variables;
    return '<div class="hcal-' + esc(k) + '">' + K.html(k, variables) + '</div>';
  };

  /* Popup v3 (richtlinien §4 S8): the month grid is the stage – the plate of UI.stage instead of its own. */
  K.v3 = function () { var UI = window._casoraUI; return !!(UI && UI.v3 && UI.v3() && UI.stage); };
  K.stage = function (html) {
    return window._casoraUI.stage('content', { html: '<style>.hui-stage .hs .hcal-pl{background:none;padding:0;border-radius:0;box-shadow:none;}</style>' + html });
  };
  /* Spalte aus Abschnitten (custom_fields, je eine Hülle aus sec/wsec), für beide Popups.
     stageKeys: these sections stand in the v3 stage (K.stage). */
  var colCard = function (keys, entityId, watch, vars, fn, stageKeys) {
    var card = window._casoraColumn(keys, { entity: entityId, watch: watch, rowGap: 'var(--casora-popup-sec-gap, 18px)',
      field: function (k) {
        var inner = 'window._casoraCalendar.' + fn + '(' + JSON.stringify(k) + ', states, hass, variables)';
        if (stageKeys && stageKeys.indexOf(k) > -1) inner = 'window._casoraCalendar.stage(' + inner + ')';
        return '[[[ return window._casoraCalendar ? ' + inner + ' : ""; ]]]';
      },
      style: function (k) {
        /* Abfall-Monat (07.10.2026): die Blätter-Pfeile ragen im Weich-Look absichtlich 6 px über die
           Überschrift hinaus (siehe monthHtml); button-card schneidet seine Felder sonst ab (overflow:
           hidden), dann fehlte den runden Pfeil-Knöpfen oben ein Stück. */
        return k === 'wmonth' ? [{ 'justify-self': 'stretch' }, { overflow: 'visible' }] : [{ 'justify-self': 'stretch' }];
      } });
    card.variables = vars;
    if (!entityId) delete card.entity; // a column without an entity has no entity key, as before the builder
    return card;
  };

  K.popup = function (entity, variables, states, hass) {
    /* The tile needs no calendar of its own (Studio: no entity, issue #31) – the popup anchors on its first
       calendar that exists (settings, else every calendar in the home). */
    var eid = entity && entity.entity_id;
    if (!eid) eid = (K.cals(variables).filter(function (c) { return c && states[c.entity]; })[0] || {}).entity;
    if (!eid) return { type: 'vertical-stack', cards: [] };
    K.sel = null; K.month = null; K.load(hass, variables, true);
    var watch = [eid].concat(K.cals(variables).map(function (c) { return c.entity; }))
      .filter(function (w, i, a) { return a.indexOf(w) === i && states[w]; });
    var fld = function (k) { return '[[[ return window._casoraCalendar ? window._casoraCalendar.sec(' + JSON.stringify(k) + ', states, hass, variables) : ""; ]]]'; };
    var makeCol = function (keys) { return colCard(keys, eid, watch, { calendars: variables.calendars || null }, 'sec'); };
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; will-change: auto !important; }',
      'ha-card:hover { box-shadow: none !important; }', 'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
      'ha-card.disabled { pointer-events: auto !important; }',
    ].join('\n');
    return {
      type: 'custom:button-card', entity: eid, triggers_update: watch, variables: { calendars: variables.calendars || null },
      card_mod: { style: wrapperStyle },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: "hero hero" "left right" !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: ' + (K.v3() ? 'var(--casora-popup-col-gap, 26px)' : '20px') + ' !important; } }'
        + (K.v3() && window._casoraUI.colsMark ? window._casoraUI.colsMark('left', 'right') : ''),
      tap_action: { action: 'none' }, show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': '"hero" "left" "right"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: { hero: [{ 'justify-self': 'stretch' }], left: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }], right: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }] },
      },
      custom_fields: (function () {
        /* Popup v3: no hero („3 Termine heute“ is the day list beside it); the month is the stage on the left. */
        // hero: the status line (part „head“) the frame lifts into the popup's head.
        if (K.v3()) return { hero: fld('head'), left: { card: colCard(['month'], eid, watch, { calendars: variables.calendars || null }, 'sec', ['month']) }, right: { card: makeCol(['day', 'up']) } };
        /* Weich (Entschlacken 01.10.2026): ohne „Diese Woche“ – sie doppelt sich mit Monat und „Demnächst“. */
        if (window._casoraHH && window._casoraHH.on()) return { hero: fld('hero'), left: { card: makeCol(['month']) }, right: { card: makeCol(['day', 'up']) } };
        var sp = window._casoraSplit ? window._casoraSplit('calendar', ['month', 'week'], ['day', 'up'], { leftMovable: ['week'] }) : { left: ['month', 'week'], right: ['day', 'up'] };
        return { hero: fld('hero'), left: { card: makeCol(sp.left) }, right: { card: makeCol(sp.right) } }; })(),
    };
  };

  /* Issue 146: „Termin hinzufügen“ – a small form over the popup, then calendar.create_event. Offered only with calendars
     that can create events (supported_features bit 1). Times go without an offset, as HA's own time zone. */
  K.writable = function (variables, states) {
    return K.cals(variables).filter(function (c) {
      var st = states && c && states[c.entity];
      return !!st && !!(Number((st.attributes || {}).supported_features) & 1);
    });
  };
  /* The form → the service data, or { error } with the sentence to show. An all-day end is the last day here, HA's is exclusive. */
  K.eventData = function (f) {
    var title = String(f.title || '').trim(), d = { summary: title };
    if (!title) return { error: 'Bitte gib einen Titel ein.' };
    if (!f.startDate || !f.endDate || (!f.allDay && (!f.startTime || !f.endTime))) return { error: 'Bitte gib Beginn und Ende an.' };
    var loc = String(f.location || '').trim(), desc = String(f.description || '').trim();
    if (loc) d.location = loc;
    if (desc) d.description = desc;
    if (f.allDay) {
      if (f.endDate < f.startDate) return { error: 'Das Ende muss nach dem Beginn liegen.' };
      d.start_date = f.startDate; d.end_date = ymd(addD(parseYmd(f.endDate), 1));
      return { data: d };
    }
    var a = f.startDate + ' ' + f.startTime + ':00', b = f.endDate + ' ' + f.endTime + ':00';
    if (b <= a) return { error: 'Das Ende muss nach dem Beginn liegen.' };
    d.start_date_time = a; d.end_date_time = b;
    return { data: d };
  };
  /* A small form over the popup (add an event, add a task). o: { title, html, first (field id), enter (field ids that save on
     Enter), cls, save(api) → a Promise while it sends, nothing when api.error said what is wrong, failText }.
     api: { $, root, close, error }. Closes with the popup behind it; not on a stray tap beside it, typing would be lost. */
  window._casoraFormDialog = function (o) {
    var ha = document.querySelector('home-assistant'), hass0 = ha && ha.hass;
    var Tr = window.casoraTr || function (x) { return x; };
    var host = document.createElement('div');
    host.className = o.cls || 'casora-form';
    if (hass0 && hass0.themes && hass0.themes.darkMode) host.classList.add('dark');
    if (window._casoraSoft && window._casoraSoft(true)) host.classList.add('soft');
    var root = host.attachShadow({ mode: 'open' });
    var ACT = 'var(--casora-popup-ui-action,var(--casora-accent,#276B64))';
    root.innerHTML = '<style>'
      + ':host{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.28);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);'
      + 'font-family:var(--casora-font,var(--ha-font-family-body,Inter,system-ui,sans-serif));color-scheme:light}:host(.dark){color-scheme:dark}'
      + '.box{box-sizing:border-box;width:min(440px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:24px 20px 20px;border-radius:24px;background:var(--casora-calform-bg,#fff);color:var(--casora-calform-ink,#1c1c1e);box-shadow:var(--casora-shadow-float,0 18px 48px rgba(0,0,0,.24))}'
      + ':host(.dark){--casora-calform-bg:#2a2a2e;--casora-calform-ink:#f2f2f4}'
      + ':host(.soft) .box{border-radius:42px;background:var(--casora-soft-surface,#FAF6F0);color:var(--casora-popup-tiles-text-primary,#3A322B)}'
      + 'h2{margin:0 0 16px;font-size:20px;font-weight:700;line-height:1.25}.f{margin:0 0 12px}label{display:block;margin:0 0 6px;font-size:13px;font-weight:600;opacity:.75}'
      + 'input,select,textarea{box-sizing:border-box;width:100%;min-height:46px;padding:11px 14px;border:0;border-radius:14px;font:inherit;font-size:16px;color:inherit;outline:none;background:var(--casora-soft-control-fill,rgba(127,127,127,.12));box-shadow:inset 0 0 0 1px rgba(127,127,127,.4)}'
      + 'textarea{display:block;resize:vertical;min-height:70px}'
      + 'input:focus-visible,select:focus-visible,textarea:focus-visible{box-shadow:0 0 0 2px ' + ACT + '}'
      + '.two{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:8px}.allday .two{grid-template-columns:minmax(0,1fr)}.allday .t{display:none}'
      + '.sw{display:flex;align-items:center;justify-content:space-between;min-height:46px;margin:0 0 12px;font-size:15px;cursor:pointer}.sw input{all:revert;width:22px;height:22px;accent-color:' + ACT + '}'
      + '.err{margin:0 0 12px;font-size:14px;font-weight:600;color:var(--casora-color-red-text,#B3372E)}.err:empty{display:none}'
      + '.row{display:flex;gap:10px;margin-top:6px}button{flex:1 1 0;min-height:46px;border:0;border-radius:999px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;background:var(--casora-soft-control-fill,rgba(127,127,127,.14));color:inherit}'
      + '.yes{background:' + ACT + ';color:var(--casora-popup-ui-on-action,#fff)}button:disabled{opacity:.55;cursor:default}button:focus-visible{outline:2px solid ' + ACT + ';outline-offset:2px}'
      + '</style><div class="box" role="dialog" aria-modal="true" aria-labelledby="t"><h2 id="t">' + esc(Tr(o.title)) + '</h2>' + o.html
      + '<p class="err" id="err" role="alert"></p><div class="row"><button type="button" class="no">' + esc(Tr('Abbrechen')) + '</button><button type="button" class="yes">' + esc(Tr('Speichern')) + '</button></div></div>';
    var $ = function (id) { return root.getElementById(id); };
    var before = document.activeElement;
    while (before && before.shadowRoot && before.shadowRoot.activeElement) before = before.shadowRoot.activeElement;
    var pop = window.casoraPopup && window.casoraPopup.element, popWatch = null;
    var api = { $: $, root: root, error: function (m) { $('err').textContent = m ? Tr(m) : ''; }, close: function () {
      if (popWatch) clearInterval(popWatch);
      document.removeEventListener('keydown', key, true);
      host.remove();
      try { if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); } catch (e) { /* focus stays */ }
    } };
    var save = function () {
      var yes = root.querySelector('.yes');
      if (yes.disabled) return;
      api.error('');
      var p = o.save(api);
      if (!p) { var n0 = o.first && $(o.first); if (n0 && !n0.value.trim()) n0.focus(); return; }
      yes.disabled = true;
      Promise.resolve(p).then(api.close, function () { yes.disabled = false; api.error(o.failText); });
    };
    var key = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); api.close(); return; }
      var at = e.composedPath()[0];
      if (e.key === 'Enter' && at && (o.enter || []).indexOf(at.id) >= 0) { e.preventDefault(); e.stopPropagation(); save(); return; }
      if (e.key !== 'Tab') return;
      var f = [].slice.call(root.querySelectorAll(['input', 'select', 'textarea', 'button'].join())).filter(function (x) { return x.getClientRects().length && !x.disabled; });
      var i = f.indexOf(root.activeElement);
      e.preventDefault(); e.stopPropagation();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    };
    root.querySelector('.no').onclick = api.close;
    root.querySelector('.yes').onclick = save;
    document.addEventListener('keydown', key, true);
    host.setAttribute('data-casora-window', ''); document.body.appendChild(host);
    // Only a popup open behind it: the element stays around after a popup has closed.
    if (pop && pop.hasAttribute('open')) popWatch = setInterval(function () { if (!pop.isConnected || !pop.hasAttribute('open') || pop.hasAttribute('closing')) api.close(); }, 250);
    setTimeout(function () { var n = o.first && $(o.first); if (n) n.focus(); }, 30);
    return api;
  };
  K.addDialog = function (day) {
    var ha = document.querySelector('home-assistant'), hass0 = ha && ha.hass;
    var cals = hass0 ? K.writable(K._vars, hass0.states) : [];
    if (!cals.length) return;
    var Tr = window.casoraTr || function (x) { return x; };
    var two = function (n) { return String(n).padStart(2, '0'); };
    var plusHour = function (date, time) {
      var q = time.split(':'), x = parseYmd(date); x.setUTCHours(+q[0] + 1, +q[1]);
      return { date: ymd(x), time: two(x.getUTCHours()) + ':' + two(x.getUTCMinutes()) };
    };
    var hour = Math.min(wall(new Date()).getUTCHours() + 1, 23), startDate = day || ymd(today0()), startTime = two(hour) + ':00', end = plusHour(startDate, startTime);
    var pick = cals.filter(function (c) { return !K.hide[c.entity]; })[0] || cals[0];
    var row = function (label, html) { return '<div class="f"><label>' + esc(Tr(label)) + '</label>' + html + '</div>'; };
    var whenHtml = function (label, k, date, time) {
      return '<div class="f"><label>' + esc(Tr(label)) + '</label><div class="two"><input id="' + esc(k) + 'D" type="date" aria-label="' + esc(Tr(label)) + '" value="' + esc(date) + '">'
        + '<input id="' + esc(k) + 'T" class="t" type="time" aria-label="' + esc(Tr(label)) + '" value="' + esc(time) + '"></div></div>';
    };
    var endTouched = false;
    var api = window._casoraFormDialog({ title: 'Neuer Termin', cls: 'casora-calform', first: 'title', enter: ['title', 'loc'], failText: 'Der Termin konnte nicht gespeichert werden.',
      html: row('Titel', '<input id="title" type="text" autocomplete="off">')
        + row('Ort (optional)', '<input id="loc" type="text" autocomplete="off">')
        + row('Beschreibung (optional)', '<textarea id="desc" rows="2"></textarea>')
        + (cals.length > 1 ? row('Kalender', '<select id="cal">' + cals.map(function (c) { return '<option value="' + esc(c.entity) + '"' + (c.entity === pick.entity ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>') : '')
        + '<label class="sw"><span>' + esc(Tr('Ganztägig')) + '</span><input id="all" type="checkbox"></label>'
        + '<div id="times">' + whenHtml('Beginn', 's', startDate, startTime) + whenHtml('Ende', 'e', end.date, end.time) + '</div>',
      save: function (a) {
        var $ = a.$, cal = $('cal') ? $('cal').value : pick.entity, day0 = $('sD').value;
        var r = K.eventData({ title: $('title').value, location: $('loc').value, description: $('desc').value, allDay: $('all').checked,
          startDate: day0, startTime: $('sT').value, endDate: $('eD').value, endTime: $('eT').value });
        if (r.error) { a.error(r.error); return null; }
        var hass = (document.querySelector('home-assistant') || {}).hass || hass0;
        return Promise.resolve(hass.callService('calendar', 'create_event', r.data, { entity_id: cal })).then(function () {
          if (window.casoraHaptic) window.casoraHaptic('success');
          var d = parseYmd(day0);
          K.sel = day0; K.month = monthOf(d); K.hide[cal] = false;
          K.load(hass, K._vars, true);
        });
      } });
    var $ = api.$;
    var follow = function () {
      if (endTouched) return;
      if ($('all').checked) { if ($('eD').value < $('sD').value) $('eD').value = $('sD').value; return; }
      if (!$('sD').value || !$('sT').value) return;
      var n = plusHour($('sD').value, $('sT').value);
      $('eD').value = n.date; $('eT').value = n.time;
    };
    $('sD').onchange = follow; $('sT').onchange = follow;
    $('eD').onchange = $('eT').onchange = function () { endTouched = true; };
    $('all').onchange = function () {
      $('times').classList.toggle('allday', $('all').checked);
      if ($('all').checked && !endTouched) $('eD').value = $('sD').value;
      else follow();
    };
  };

  /* Antippen: Tag wählen, Monat blättern, Kalender ein-/ausblenden (Capture, da Popups Klicks schlucken). */
  var target = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) if (p[i] && p[i].getAttribute && p[i].hasAttribute('data-hcal')) return p[i].getAttribute('data-hcal');
    return null;
  };
  var act = function (a) {
    var p = a.split(':'), v = a.slice(p[0].length + 1);
    if (p[0] === 'add') { K.addDialog(v); return; }
    if (p[0] === 'day') {
      K.sel = v; var d = parseYmd(v);
      if (!K.month || +monthOf(d) !== +K.month) K.month = monthOf(d);
    } else if (p[0] === 'nav') {
      var t = today0();
      if (v === '0') { K.month = monthOf(t); K.sel = null; }
      else K.month = monthOf(K.month || t, Number(v));
    } else if (p[0] === 'cal') { K.hide[v] = !K.hide[v]; }
    else if (p[0] === 'wday') {
      // Phone with the picked-day card (issue 117): tapping the picked day again or today closes it (today is on top).
      if (wpickEl() && (v === K.w.sel || v === ymd(K.w.today || today0()))) { K.w.sel = null; K.repaint(); return; }
      K.w.sel = v; var wd = parseYmd(v), wm = K.w.month;
      if (!wm || +monthOf(wd) !== +wm) K.w.month = monthOf(wd);
    } else if (p[0] === 'wnav') {
      var wt = K.w.today || today0();
      if (v === '0') { K.w.month = monthOf(wt); K.w.sel = null; }
      else K.w.month = monthOf(K.w.month || (K.w.sel ? parseYmd(K.w.sel) : wt), Number(v));
    } else if (p[0] === 'wbin') { K.w.hide[v] = !K.w.hide[v]; }
    K.repaint();
    if (p[0] === 'wday') wdayIntoView();
    if (p[0].charAt(0) === 'w') return;
    var ha = document.querySelector('home-assistant');
    K.load(ha && ha.hass, K._vars);
  };
  var tS = null, tDone = 0;
  window.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; tS = t ? { x: t.clientX, y: t.clientY } : null; }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    var a = target(ev); if (!a || !tS) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientX - tS.x) > 10 || Math.abs(t.clientY - tS.y) > 10)) return;
    tDone = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); if (window.casoraHaptic) window.casoraHaptic('selection'); act(a);
  }, { capture: true, passive: false });
  window.addEventListener('click', function (ev) {
    var a = target(ev); if (!a) return;
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - tDone >= 700) { if (window.casoraHaptic) window.casoraHaptic('selection'); act(a); }
  }, true);
})();

// ── Thermostat aktiv? ───────────────────────────────────────────────────────
// Rückfall, falls casora-core.js window.casoraClimateActive nicht mitbringt.
// Thermostat-Texte ("Heizt"/"An") lesen sie über window.casoraClimateActive?.(entity).
if (typeof window.casoraClimateActive !== 'function') {
  window.casoraClimateActive = function (entity) {
    const mode = entity?.state;
    const action = entity?.attributes?.hvac_action;
    // Taktpause (idle), solange der Raum noch nicht am Ziel ist, zählt mit: Fußbodenheizungen
    // öffnen das Ventil nur minutenweise, sonst springt der Text alle paar Minuten auf „An“.
    const cur = Number(entity?.attributes?.current_temperature), tgt = Number(entity?.attributes?.temperature);
    const pause = action === 'idle' && isFinite(cur) && isFinite(tgt) && entity?.attributes?.current_temperature != null && entity?.attributes?.temperature != null;
    const heating = mode === 'heat' && (action == null || action === 'heating' || (pause && cur < tgt - 0.2));
    const cooling = mode === 'cool' && (action == null || action === 'cooling' || (pause && cur > tgt + 0.2));
    return { heating, cooling, active: heating || cooling };
  };
}

// ── Glocke: Neustart-Filter (25.09.2026) ───────────────────────────────────
// Nach jedem HA-Neustart springen Entitäten unavailable/unknown → alter Zustand.
// Das Logbuch schreibt das als neuen Eintrag: Klingel-Event (alter Zeitstempel
// vom 28.11.2025) wurde zu "hat geklingelt", Schlösser zu "verriegelt".
// Pflanzen: last_changed = Neustart-Zeit → Hinweis wurde wieder "neu".
(function () {
  if (window._casoraRestartGuard) return;
  window._casoraRestartGuard = true;
  var DEAD = { unavailable: 1, unknown: 1, '': 1 };
  // Fahrzeug-Sensoren (Türen, Schlösser, Klappen eines Autos; Daten oft verzögert) nie in der
  // Glocke: window.casoraIsVehicle aus 00-finder.js.
  var vehicle = function (id) {
    if (id.indexOf('binary_sensor.') !== 0 || typeof window.casoraIsVehicle !== 'function') return false;
    var ha = document.querySelector('home-assistant');
    try { return !!(ha && ha.hass && window.casoraIsVehicle(ha.hass, id)); } catch (e) { return false; }
  };

  var guard = {
    describe: function (entry, st, prev) {
      var id = entry.entity_id || '';
      var s = String(entry.state == null ? '' : entry.state);
      if (vehicle(id)) return null;
      if (prev !== undefined && DEAD[prev]) return null;       // Rückkehr nach Neustart
      if (DEAD[s]) return null;
      if (id.indexOf('event.') === 0) {
        // Event-Zustand = Zeitpunkt des Ereignisses; muss zum Logbuch-Eintrag passen.
        var fired = Date.parse(s), when = Number(entry.when) * 1000;
        if (!isFinite(fired) || !isFinite(when) || Math.abs(when - fired) > 120000) return null;
      }
      if (id.indexOf('binary_sensor.') === 0 && /doorbell|ding|chime/i.test(id) && s !== 'on') return null;
      return undefined;
    },

    // Pflanzen: echten Problem-Beginn aus dem Verlauf statt last_changed.
    standing: function (hass, rows) {
      var m = window.casoraDayStart(new Date(), hass);
      rows.forEach(function (r) {
        if (String(r.id || '').indexOf('casora:plant:') !== 0) return;
        // Zeitpunkt kommt hier aus dem Verlauf (neustartfest), nicht aus dem Sichtungs-Merker.
        delete r.seen;
        var st = hass.states[r.entity];
        var lc = st && st.last_changed;
        var c = _plant[r.entity];
        if (c && c.lc === lc && c.day === m) {
          if (c.since != null) r.when = Math.max(c.since, m);
          else r.when = m;                                    // Abfrage läuft noch
          return;
        }
        _plant[r.entity] = { lc: lc, day: m, since: null };
        r.when = m;
        lookup(hass, r.entity, m);
      });
      // Früher: rows.filter(… HIDE.test …) – HIDE gab es nie, die Erweiterung warf bei jedem
      // Aufbau „HIDE is not defined“ (Konsole, 1.3). Gefiltert wurde dadurch nie; so bleibt es.
      return rows;
    },
  };

  var _plant = {};

  function lookup(hass, id, m) {
    if (!hass.callWS) return;
    hass.callWS({
      type: 'history/history_during_period',
      start_time: new Date(m).toISOString(),
      entity_ids: [id], minimal_response: true, no_attributes: true,
      significant_changes_only: false,
    }).then(function (res) {
      var list = (res && res[id]) || [];
      var since = m;
      // Letzter Wechsel von einem echten Nicht-Problem-Zustand zu "problem".
      var last = null;
      list.forEach(function (x) {
        var v = x.s;
        if (DEAD[v]) return;
        var t = Number(x.lc || x.lu) * 1000;
        if (v === 'problem' && last !== 'problem' && last !== null) since = t;
        last = v;
      });
      var c = _plant[id];
      if (c && c.day === m) c.since = since;
    }).catch(function () {});
  }

  window.CASORA_NOTIFY_EXTENSIONS = [guard].concat(window.CASORA_NOTIFY_EXTENSIONS || []);
})();

// ── Nachzeichnen nach spätem Laden ────────────────────────────────────────
// button-card kommt oft aus dem Cache und zeichnet Kacheln, bevor diese Datei
// geladen ist. Kacheln, die Helfer von hier nutzen (_casoraCar, _casoraBike, …),
// zeigen dann den Rohwert, bis sich ihr Zustand ändert. Einmal alle betroffenen
// button-cards neu zeichnen, wie casora-core.js es für die eigenen macht.
(function () {
  if (window._casoraLocalKick) return;
  window._casoraLocalKick = true;

  function collect(root, out, depth) {
    if (!root || depth > 30 || !root.querySelectorAll) return;
    var all = root.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.localName === 'button-card') out.push(el);
      if (el.shadowRoot) collect(el.shadowRoot, out, depth + 1);
    }
  }

  // Does this card read helpers from the modules (window._casora…, casoraDevice)?
  function wants(el) {
    var cfg = el._config;
    if (!cfg) return false;
    // Only the tile's own fields, not the (large) popups.
    var parts = [cfg.state_display, cfg.label, cfg.name];
    var cf = cfg.custom_fields || {};
    Object.keys(cf).forEach(function (k) { if (typeof cf[k] === 'string') parts.push(cf[k]); });
    // Casora: also variables that ask the device finder (printer, solar battery …).
    var vars = cfg.variables || {};
    Object.keys(vars).forEach(function (k) { if (typeof vars[k] === 'string') parts.push(vars[k]); });
    return parts.some(function (t) { return typeof t === 'string' && (t.indexOf('window._casora') !== -1 || t.indexOf('window.casoraDevice') !== -1); });
  }

  function kick() {
    // casora-core batches it with the other late load events (one walk, each card once).
    if (typeof window.casoraKickAll === 'function') { window.casoraKickAll('modules', wants); return; }
    var els = [];
    collect(document, els, 0);
    els.forEach(function (el) {
      if (!wants(el)) return;
      if (typeof window.casoraKick === 'function') window.casoraKick(el);
      else if (typeof el.requestUpdate === 'function') el.requestUpdate('_config', undefined);
    });
  }

  // Two passes: now, and once all modules (and their helpers) are there. The loader says so with
  // casora-local-loaded, which also lets the pass share its walk with the settings redraw. Without
  // the loader (Studio) or when it is still busy, the old pass after 1.5 s stays as well.
  setTimeout(kick, 0);
  if (window._casoraLocalLoaded) setTimeout(kick, 0);
  else {
    try { window.addEventListener('casora-local-loaded', kick, { once: true }); } catch (e) { /* old browser */ }
    setTimeout(function () { if (!window._casoraLocalLoaded) kick(); }, 1500);
  }
})();
