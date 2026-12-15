// ── Casora pages instead of the HA dialog (1.5) ─────────────────────────────
// window.casoraRoute(id, {el}) decides what a tap on a device/measurement opens - called
// from popup rows (data-casora-mi), casoraPopup.moreInfo and HA's more-info from within Casora (hold,
// badges; casora-core.js). Returns true = Casora takes over.
//   1. own hooks (window._casoraMiHooks, e.g. update detail page 17-update-detail.js)
//   2. row „Weitere Einstellungen“ → device page (device data, „Gehört dazu“, „In Home Assistant öffnen“)
//   3. measurements (sensor, binary_sensor, number …, config/diagnostic entities) → measurement page
//      (range, chart or open band, high/low/avg or counts, timeline)
//   4. devices (light, climate, media, vacuum …) → the Casora popup of their tile (openViaCard), else device page;
//      camera from an open popup (tap on the picture) → full screen
// Every page opens in the same popup with ‹ back (casoraPopup.open({back}) or window._casoraBackNext).
(function () {
  if (window.casoraRoute) return;
  var Z = window._casoraZiele = {};
  var MEAS = /^(sensor|binary_sensor|number|input_number|counter|input_select|select|input_text|event|weather|sun)$/;
  var DEVICE = /^(light|cover|climate|fan|media_player|vacuum|lawn_mower|switch|lock|alarm_control_panel|camera|humidifier|water_heater|valve|siren|input_boolean|person|remote)$/;
  var SETTINGS_ROW = /^(Weitere Einstellungen|More settings)$/i;
  // On/off entities that a device page switches directly (issue 105); locks, covers, alarms stay rows that open their page.
  var SWITCH_ROW = /^(switch|input_boolean|light|fan)$/;

  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = function (x) { return window.casoraTr ? window.casoraTr(x) : x; };
  var hassNow = function () { var ha = document.querySelector('home-assistant'); return ha && ha.hass; };
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  var hm = function (ms) { var d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  var dayStart = function (ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
  var loc = function () { return window.casoraLocale ? window.casoraLocale() : undefined; };
  var bad = function (s) { return s == null || s === 'unknown' || s === 'unavailable'; };
  var dur = function (ms) {
    var m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return m + ' Min.';
    var h = Math.floor(m / 60), r = m % 60;
    if (h < 48) return h + ' Std.' + (r ? ' ' + r + ' Min.' : '');
    return Math.round(h / 24) + ' Tage';
  };
  // „14:42“ today, „Gestern 14:42“, else „Mo 14:42“. zoned: in the Display zone (casora-time.js, the "seit" texts);
  // else the device's, as the charts' hours and days are. h is casora-time.js's hass argument: undefined reads the root
  // hass (the Display zone), null means no hass (the device's zone).
  var when = function (ms, now, zoned) {
    var h = zoned ? undefined : null, w = window.casoraWall(ms, h), t = two(w.hour) + ':' + two(w.minute);
    now = now || Date.now();
    if (ms >= window.casoraDayStart(now, h)) return t;
    if (ms >= window.casoraDayStart(now, h, -1)) return T('Gestern') + ' ' + t;
    return new Date(ms).toLocaleDateString(loc(), { weekday: 'short', timeZone: window.casoraTimeZone(h) }).replace(/\.$/, '') + ' ' + t;
  };

  // ── Namen, Gerät, Bereich ──────────────────────────────────────────────────
  var reg = function (h, id) { return ((h && h.entities) || {})[id] || {}; };
  var devOf = function (h, id) { var e = reg(h, id); return e.device_id ? ((h.devices || {})[e.device_id] || null) : null; };
  // Registry category that makes an entity a setting or diagnostic value. Not for device_tracker: HA 2026.10
  // marks every tracker diagnostic, yet a phone or pet tracker is a device, not a measurement (issue #25).
  var catOf = function (h, id) { return String(id).indexOf('device_tracker.') === 0 ? null : (reg(h, id).entity_category || null); };
  var devName = function (d) { return d ? (d.name_by_user || d.name || '') : ''; };
  Z.nameOf = function (h, id) {
    var st = h.states[id], fn = (st && st.attributes && (window.casoraEntityName ? window.casoraEntityName.of(h, id, st.attributes.friendly_name) : st.attributes.friendly_name)) || id;
    return String(fn);
  };
  // Kurzname in der Geräteliste („Wohnzimmer Temperatur“ → „Temperatur“ beim Gerät „Wohnzimmer“).
  var shortName = function (h, id, d) {
    var n = Z.nameOf(h, id), dn = devName(d);
    if (dn && n.toLowerCase().indexOf(dn.toLowerCase() + ' ') === 0) n = n.slice(dn.length + 1);
    return n.charAt(0).toUpperCase() + n.slice(1);
  };
  // A name without the room's word („Waschmaschine Waschküche“ → „Waschmaschine“), never empty.
  var stripRoomWord = function (n, room) {
    n = String(n || '').trim();
    if (!n || !room) return n;
    var r = String(room).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var out = n.replace(new RegExp('(^|\\s)' + r + '(?=\\s|$)', 'i'), ' ').replace(/\s{2,}/g, ' ').replace(/^[\s·–-]+|[\s·–-]+$/g, '');
    return out || n;
  };
  var areaOf = function (h, id) {
    var e = reg(h, id), d = devOf(h, id), A = h.areas || {};
    var a = e.area_id || (d && d.area_id);
    return a && A[a] ? A[a].name : null;
  };
  Z.isNumeric = function (st) {
    if (!st) return false;
    var a = st.attributes || {};
    if (a.unit_of_measurement || a.state_class) return true;
    return /^-?\d+(\.\d+)?$/.test(String(st.state)) && !/^(binary_sensor|input_select|select)$/.test(st.entity_id.split('.')[0]);
  };
  // Decimals of a value as the entity shows it (also the live number on the v3 stage).
  Z.digits = function (h, id, n) {
    var a = (h.states[id] || {}).attributes || {}, e = reg(h, id);
    var p = e.display_precision != null ? e.display_precision : (e.options && e.options.sensor && e.options.sensor.display_precision);
    if (p == null) p = Math.abs(n) >= 100 ? 0 : 1;
    if (Math.round(n) === n && p > 0 && !a.state_class) p = 0;
    return p;
  };
  Z.fmt = function (h, id, v) {
    var a = (h.states[id] || {}).attributes || {};
    var n = parseFloat(v);
    if (!isFinite(n)) return String(v);
    var p = Z.digits(h, id, n);
    return n.toLocaleString(loc(), { minimumFractionDigits: p, maximumFractionDigits: p }) + (a.unit_of_measurement ? ' ' + a.unit_of_measurement : '');
  };
  // Zustandswort für Zweizustands-Sensoren nach Geräteklasse.
  var BIN = {
    door: ['Geöffnet', 'Geschlossen', 'geöffnet'], window: ['Geöffnet', 'Geschlossen', 'geöffnet'], opening: ['Geöffnet', 'Geschlossen', 'geöffnet'],
    garage_door: ['Geöffnet', 'Geschlossen', 'geöffnet'], motion: ['Bewegung', 'Ruhig', 'Bewegung'], occupancy: ['Belegt', 'Frei', 'belegt'],
    presence: ['Anwesend', 'Abwesend', 'anwesend'], moisture: ['Nass', 'Trocken', 'nass'], connectivity: ['Verbunden', 'Getrennt', 'verbunden'],
    battery: ['Schwach', 'Normal', 'schwach'], smoke: ['Rauch', 'Normal', 'Rauch'], problem: ['Problem', 'OK', 'Problem'],
    lock: ['Entriegelt', 'Verriegelt', 'entriegelt'], plug: ['Eingesteckt', 'Ausgesteckt', 'eingesteckt'], running: ['Läuft', 'Aus', 'gelaufen'],
  };
  Z.binWords = function (st) {
    var dc = ((st && st.attributes) || {}).device_class;
    return BIN[dc] || ['An', 'Aus', 'an'];
  };
  Z.stateWord = function (h, id, s) {
    var st = h.states[id];
    if (bad(s)) return s === 'unknown' ? 'Unbekannt' : 'Nicht verfügbar';
    if (/^binary_sensor\./.test(id)) { var w = Z.binWords(st); return s === 'on' ? w[0] : w[1]; }
    if (Z.isNumeric(st)) return Z.fmt(h, id, s);
    if (/^(input_)?select\./.test(id)) return Z.optionWord(h, id, s);
    if (/^(input_)?select\./.test(id)) return Z.optionWord(h, id, s);
    var l = null;
    try { l = h.formatEntityState && h.formatEntityState(Object.assign({}, st, { state: s })); } catch (e) { /* raw */ }
    // Enum sensors without a translation come back raw („connected“): the common words in German.
    if (!l || l === s) return RAW_WORD[String(s).toLowerCase()] || l || String(s);
    return l;
  };
  // The word of a select's option (Prüfrunde u08-02: the page said „auto“ under a row that said „Automatik“): a module's
  // own word first (window._casoraOptionWords: fn(h, id, option) → word or null, e.g. Smart Heating's house mode), then
  // HA's translation, then Casora's word for a raw code (window._casoraReadableRaw: „default“ → „Standard“).
  Z.optionWord = function (h, id, o) {
    var hooks = window._casoraOptionWords || [];
    for (var i = 0; i < hooks.length; i++) {
      var w0 = null;
      try { w0 = hooks[i](h, id, o); } catch (e) { w0 = null; }
      if (w0) return w0;
    }
    var st = h.states[id], l = null;
    try { l = h.formatEntityState && st && h.formatEntityState(Object.assign({}, st, { state: o })); } catch (e) { /* raw */ }
    if (l && l !== o) return l;
    if (window._casoraReadableRaw) return window._casoraReadableRaw(o, st);
    return RAW_WORD[String(o).toLowerCase()] || String(o);
  };
  // A select's options as moons of its page's stage: the chosen one marked, a tap picks another (select_option).
  Z.optionMoons = function (h, id) {
    var st = h.states[id], dom = id.split('.')[0];
    var opts = st && !bad(st.state) && Array.isArray((st.attributes || {}).options) ? st.attributes.options : [];
    if (!/^(input_)?select$/.test(dom) || opts.length < 2) return null;
    return opts.map(function (o) {
      var on = String(o) === String(st.state);
      return { icon: on ? 'mdi:check-circle-outline' : 'mdi:circle-outline', text: Z.optionWord(h, id, o), active: on,
        svc: { domain: dom, service: 'select_option', data: { option: o }, target: { entity_id: id } } };
    });
  };
  // The word of a select's option (Prüfrunde u08-02: the page said „auto“ under a row that said „Automatik“): a module's
  // own word first (window._casoraOptionWords: fn(h, id, option) → word or null, e.g. Smart Heating's house mode), then
  // HA's translation, then Casora's word for a raw code (window._casoraReadableRaw: „default“ → „Standard“).
  Z.optionWord = function (h, id, o) {
    var hooks = window._casoraOptionWords || [];
    for (var i = 0; i < hooks.length; i++) {
      var w0 = null;
      try { w0 = hooks[i](h, id, o); } catch (e) { w0 = null; }
      if (w0) return w0;
    }
    var st = h.states[id], l = null;
    try { l = h.formatEntityState && st && h.formatEntityState(Object.assign({}, st, { state: o })); } catch (e) { /* raw */ }
    if (l && l !== o) return l;
    if (window._casoraReadableRaw) return window._casoraReadableRaw(o, st);
    return RAW_WORD[String(o).toLowerCase()] || String(o);
  };
  // A select's options as moons of its page's stage: the chosen one marked, a tap picks another (select_option).
  Z.optionMoons = function (h, id) {
    var st = h.states[id], dom = id.split('.')[0];
    var opts = st && !bad(st.state) && Array.isArray((st.attributes || {}).options) ? st.attributes.options : [];
    if (!/^(input_)?select$/.test(dom) || opts.length < 2) return null;
    return opts.map(function (o) {
      var on = String(o) === String(st.state);
      return { icon: on ? 'mdi:check-circle-outline' : 'mdi:circle-outline', text: Z.optionWord(h, id, o), active: on,
        svc: { domain: dom, service: 'select_option', data: { option: o }, target: { entity_id: id } } };
    });
  };
  // The word for the entity's state right now: a tilted door/window is „Gekippt“ (casoraContactTilted, the same answer
  // as the head, the contacts list and the tile), whatever its contact says. Past states keep Z.stateWord – the
  // recorder's on/off does not say whether an earlier opening was tilted.
  Z.nowWord = function (h, id) {
    var st = h.states[id];
    if (st && window.casoraContactTilted && window.casoraContactTilted(h, id)) return 'Gekippt';
    return Z.stateWord(h, id, st ? st.state : null);
  };
  var RAW_WORD = { connected: 'Verbunden', disconnected: 'Getrennt', online: 'Online', offline: 'Offline', idle: 'Bereit',
    on: 'An', off: 'Aus', open: 'Geöffnet', closed: 'Geschlossen', home: 'Zuhause', not_home: 'Unterwegs' };

  // ── Verlauf holen (je Entität und Zeitraum einmal je Zustandswechsel) ───────
  var SPANS = { '24h': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5 };
  var hist = {}, retried = {}, RETRY = [2500, 6000, 12000];
  // The start of the period the cached history of `id` covers (ms), null before the first answer. HA names the state
  // the entity had then with that time – no change happened there.
  Z.historyStart = function (id, span) {
    var c = hist[id + '|' + span];
    return c && c.rows ? c.start : null;
  };
  Z.history = function (h, id, span, el) {
    var st = h && h.states && h.states[id];
    if (!st) return null;
    var key = id + '|' + span + '|' + st.last_changed;
    var hit = hist[id + '|' + span];
    if (hit && hit.key === key) { if (el && hit.busy) hit.wait.push(el); return Z.withNow(hit.rows, st, hit.start); }
    // Still loading for an earlier state: wait for that answer instead of dropping it. A busy sensor (PM2.5, CO2) changes
    // faster than its 7/30-day history loads, and every new request left "Wird geladen …" standing. withNow() adds the
    // current value; the next call after the answer loads again for the new state.
    if (hit && hit.busy) { if (el) hit.wait.push(el); return Z.withNow(hit.rows, st, hit.start); }
    var now = Date.now(), start = now - (SPANS[span] || SPANS['24h']);
    var cell = hist[id + '|' + span] = { key: key, rows: hit ? hit.rows : null, start: hit ? hit.start : start, busy: true, wait: el ? [el] : [] };
    h.callApi('GET', 'history/period/' + new Date(start).toISOString() + '?filter_entity_id=' + id
      + '&end_time=' + encodeURIComponent(new Date(now).toISOString()) + '&minimal_response&no_attributes')
      .then(function (r) {
        var rows = [];
        ((r && r[0]) || []).forEach(function (x) {
          var t = Date.parse(x.last_changed || x.lu * 1000);
          if (!isFinite(t)) return;
          rows.push({ s: x.state, t: Math.max(t, start) });
        });
        cell.rows = rows;
        cell.start = start;
        // Just changed: the recorder writes with a delay (commit interval 5 s by default), and the new state was
        // missing from "Changes" and "History" until the next change. Reload until it is there (2.5, 6, 12 s).
        var lc = Date.parse(st.last_changed), last = rows.length ? rows[rows.length - 1].t : 0;
        if (isFinite(lc) && last < lc - 1000 && (retried[key] || 0) < RETRY.length) { cell.again = RETRY[retried[key] || 0]; retried[key] = (retried[key] || 0) + 1; }
      }, function () { cell.rows = cell.rows || []; })
      .then(function () {
        cell.busy = false;
        var kick = function (ws) {
          ws.forEach(function (w) {
            try { if (typeof window.casoraKick === 'function') window.casoraKick(w); } catch (e) { /* Popup zu */ }
          });
        };
        var ws = cell.wait;
        cell.wait = [];
        kick(ws);
        if (cell.again) {
          setTimeout(function () {
            if (hist[id + '|' + span] !== cell) return;
            cell.key += '|nachladen';
            kick(ws);
          }, cell.again);
        }
      });
    return Z.withNow(cell.rows, st, cell.start);
  };
  // issue 106: the newest row is always the state the entity has now. The recorder can lag behind (commit interval, a busy
  // or locked database) or not record the entity at all; HA's history then ended on an older state, the list read
  // „Geöffnet · seitdem“ under a closed window and the 24 h figures counted the whole day as open.
  Z.withNow = function (rows, st, start) {
    if (!rows || !st || st.state == null) return rows;
    var last = rows[rows.length - 1];
    if (last && last.s === st.state) return rows;
    var lc = Date.parse(st.last_changed);
    var t = Math.max(isFinite(lc) ? lc : Date.now(), start || 0, last ? last.t : 0);
    return rows.concat([{ s: st.state, t: t }]);
  };
  // When the current state began (ms) – the same time the popup head says (casora-core casoraSinceMs, issue 106);
  // null after HA's start, then neither says a time.
  Z.sinceMs = function (st, h) {
    if (window.casoraSinceMs) return window.casoraSinceMs(st, h);
    var t = Date.parse(st && st.last_changed);
    return isFinite(t) ? t : null;
  };
  // Zahlen: Höchster, Tiefster (mit Zeit) und zeitgewichteter Durchschnitt.
  Z.stats = function (rows, now) {
    var pts = (rows || []).map(function (r) { return { v: parseFloat(r.s), t: r.t }; }).filter(function (p) { return isFinite(p.v); });
    if (!pts.length) return null;
    var max = pts[0], min = pts[0], sum = 0, w = 0;
    pts.forEach(function (p, i) {
      if (p.v > max.v) max = p;
      if (p.v < min.v) min = p;
      var t1 = i + 1 < pts.length ? pts[i + 1].t : now;
      var dt = Math.max(0, t1 - p.t);
      sum += p.v * dt; w += dt;
    });
    return { max: max, min: min, avg: w ? sum / w : pts[pts.length - 1].v, n: pts.length };
  };
  // Zwei Zustände: Abschnitte, wie oft „an“, wie lange insgesamt, längster Abschnitt.
  Z.segments = function (rows, now) {
    var segs = [];
    (rows || []).forEach(function (r) {
      if (bad(r.s)) return;
      var last = segs[segs.length - 1];
      if (last && last.s === r.s) return;
      if (last) last.end = r.t;
      segs.push({ s: r.s, start: r.t, end: null });
    });
    var on = segs.filter(function (x) { return x.s === 'on'; });
    var total = 0, longest = null;
    on.forEach(function (x) {
      var d = (x.end || now) - x.start;
      total += d;
      if (!longest || d > (longest.end || now) - longest.start) longest = x;
    });
    return { segs: segs, count: on.length, total: total, longest: longest };
  };
  // Active or not in a history (issue 104): Casora's shared active states plus a person at home. An active state gets
  // the filled dot, the coloured band and the full ring; an inactive one the empty ring and the bare track.
  Z.isActive = function (s) {
    var A = window.CASORA_ACTIVE_STATES;
    s = String(s == null ? '' : s).toLowerCase();
    return s === 'home' || (A && A.has ? A.has(s) : /^(on|open|opening|unlocked|unlocking|playing)$/.test(s));
  };
  // Two-state history (issue 104): binary sensors and entities that switch between an active and an idle state
  // (light, switch, plug, lock, cover, person …), not numbers or free text.
  var IDLE = /^(off|closed|closing|locked|locking|not_home|away|idle|paused|standby|docked)$/;
  Z.isTwoState = function (st, rows) {
    var id = String((st && st.entity_id) || '');
    if (/^binary_sensor\./.test(id)) return true;
    if (!st || Z.isNumeric(st)) return false;
    var seen = [st.state].concat((rows || []).map(function (r) { return r.s; })).filter(function (x) { return !bad(x); });
    return seen.length > 0 && seen.every(function (x) { return Z.isActive(x) || IDLE.test(String(x).toLowerCase()); });
  };

  // ── Seiten öffnen ──────────────────────────────────────────────────────────
  var backTo = function () {
    var P = window.casoraPopup, prev = P && P.current;
    return prev ? function () { P.open(prev); } : null;
  };
  var pageCfg = function (title, content, back, eyebrow) {
    var P = window.casoraPopup, prev = P && P.current;
    return {
      title: title, content: content, back: back,
      // Blueprint v2 (rule 7): a page of its own never carries the main switch of the popup before it.
      // A page reached with ‹ takes the title of the page before as its label (casora-core); its own label only
      // when it opens on its own (review 2, DD-09).
      head_switch: false, eyebrow: (back ? null : eyebrow) || undefined,
      dismiss_on_background: prev ? prev.dismiss_on_background !== false : true,
      style: '--popup-min-width: min(900px, calc(100vw - 16px)); --popup-max-width: min(920px, calc(100vw - 16px));',
      popup_styles: prev && prev.popup_styles,
    };
  };
  var call = function (part, id, span) {
    return 'return window._casoraZiele ? window._casoraZiele.sec(' + JSON.stringify(part) + ', ' + JSON.stringify(id) + ', '
      + JSON.stringify(span || '') + ', states, hass, this) : "";';
  };

  // The chart colour of a reading (richtlinien §7.3): temperature orange, humidity/water blue, air quality teal,
  // electrical side values neutral; else the chart's own first colour.
  Z.chartColor = function (st) {
    var a = (st && st.attributes) || {}, dc = String(a.device_class || ''), u = String(a.unit_of_measurement || '');
    if (dc === 'temperature' || /^°[CF]$/.test(u)) return 'var(--casora-color-orange, #DE8A4E)';
    if (/^(humidity|moisture|precipitation|precipitation_intensity|volume_flow_rate|water)$/.test(dc)) return 'var(--casora-color-blue, #5B8FC9)';
    if (/^(aqi|carbon_dioxide|carbon_monoxide|pm1|pm25|pm10|volatile_organic_compounds|volatile_organic_compounds_parts|nitrogen_dioxide|ozone)$/.test(dc)) return 'var(--casora-color-teal, #4E9E95)';
    if (/^(voltage|current|frequency|signal_strength)$/.test(dc)) return 'var(--casora-color-neutral, var(--secondary-text-color))';
    return '';
  };
  // Motion-class binary sensors (the ones m_stage shows as „Erkannt“ / „Zuletzt vor …“) on the device of id, id
  // included; 0 when id is not one of them. Hidden or stateless entities do not count.
  var MOTION_DC = /^(motion|occupancy|presence)$/;
  var isMotion = function (h, eid) {
    var s = h.states[eid];
    return /^binary_sensor\./.test(eid) && !!s && MOTION_DC.test(String((s.attributes || {}).device_class || ''));
  };
  Z.motionSiblings = function (h, id) {
    var e = reg(h, id);
    if (!h || !isMotion(h, id) || !e.device_id) return 0;
    var R = h.entities || {};
    return Object.keys(R).filter(function (eid) {
      var x = R[eid];
      return x && x.device_id === e.device_id && !x.hidden_by && !x.hidden && isMotion(h, eid);
    }).length;
  };
  // Messwert-Seite (Baustein 1, Entwurf A; Zwei-Zustands-Sensoren als Entwurf D).
  // own: a name of its own for the title (a popup row the Studio named, #402); kept for the period switch (Z._own).
  Z.openMeasure = function (id, span, back, own) {
    var P = window.casoraPopup, K = window._casoraSoftKit, h = hassNow();
    if (!P || !K || !h || !h.states[id]) return false;
    span = SPANS[span] ? span : '24h';
    var st = h.states[id], num = Z.isNumeric(st);
    if (back === undefined) back = backTo();
    Z._back = back;
    own = typeof own === 'string' ? own.trim() : '';
    Z._own = own ? { id: id, name: own } : null;
    var watch = [id];
    // Popup v3 (richtlinien §4, §8): numbers get the chart stage S6 (value, chart, range), two-state and text sensors
    // the status stage S7 with the band; right the values of the range (text sensors also the timeline). No device row,
    // no link to HA's history. A number's stage watches nothing (the value follows live) so its chart is not redrawn.
    var UIv = window._casoraUI;
    if (UIv && UIv.v3 && UIv.v3() && UIv.stage) {
      if (num && window._hpPlantCfg) {
        window._hpPlantCfg['cz:' + id + '|' + span] = { type: 'custom:casora-chart', kind: 'line', span: span, source: span === '24h' ? 'history' : 'auto',
          // Name and unit from the entity while the chart draws (entity_name), not as text in the config (HACS review 5).
          series: [{ entity: id, entity_name: true, color: Z.chartColor(st) }],
          height: window.innerWidth <= 760 ? 140 : 160, readout: 'hero', plate: false };
      }
      var fv = { stage: { card: K.secCard(num ? [] : watch, call('m_stage', id, span), h.states) },
        vals: { card: K.secCard(watch, call('m_vals', id, span), h.states) } };
      if (!num) fv.tl = { card: K.secCard(watch, call('m_tl', id, span), h.states) };
      var dv = devOf(h, id), fullV = Z.nameOf(h, id), shortV = shortName(h, id, dv);
      if (window.casoraCleanName) shortV = window.casoraCleanName(shortV, true);
      // „Zustand“ says nothing as a title: the device names the page (review 2, DD-09/DD-32).
      if (/^(zustand|status|state)$/i.test(String(shortV || '').trim()) && dv && devName(dv)) shortV = devName(dv);
      // §3 (detail round #11): the label is the room („SCHLAFZIMMER“), not the device („AIRCUBE SCHLAFZIMMER“).
      var roomV = '';
      try { roomV = window._casoraRoomOf ? String(window._casoraRoomOf(id) || '').trim() : ''; } catch (e) { roomV = ''; }
      roomV = roomV || areaOf(h, id) || '';
      // §3: the title names the device, not the kind of value (owner 03.11.2026: a Pulse popup's device row opened
      // „WASCHKÜCHE / Pulse-Status“ – which device?). A part of a device („Waschmaschine Pulse-Status“ → „Pulse-Status“)
      // takes the device's name without the room; the kind moves into the stage (Z._kind).
      Z._kind = Z._kind || {};
      delete Z._kind[id];
      var devT = dv ? stripRoomWord(devName(dv), roomV) : '';
      // #399: the motion stage shows no kind (m_stage, owner 13.11.2026). On a device with more than one motion-class
      // sensor (a doorbell's motion and person) the device's name alone said nothing: the title keeps the sensor's name.
      // The name as the popup's list shows it („Doorbell Bewegung“), without the room.
      if (devT && Z.motionSiblings(h, id) > 1) {
        devT = '';
        shortV = stripRoomWord(window.casoraCleanName ? window.casoraCleanName(fullV, true) : fullV, roomV) || shortV;
      }
      if (devT && shortV && String(shortV).trim().toLowerCase() !== devT.toLowerCase() && String(fullV).trim() !== String(shortV).trim()) {
        Z._kind[id] = shortV;
        shortV = devT;
      }
      // The same name as the page before (a switch's „Zuletzt eingeschaltet ›“): the page is its history.
      var prevT = back && P._headerTitle ? String(P._headerTitle.textContent || '').replace(/\u200B/g, '').trim() : '';
      if (prevT && prevT === String(shortV || fullV).trim()) shortV = Z._kind[id] || T('Verlauf');
      if (own) shortV = own;
      // issue 106: the head speaks for this entity (its „Seit …“ is the stage's), and the label is its room also when the
      // page is reached with ‹ – „FENSTER“ (the group's title) over „Fenster“ said nothing. Without a room the label
      // of the page before stays; casora-core drops a label equal to the title.
      var cfgV = Object.assign(pageCfg(shortV || fullV, K.layout({ fields: fv, top: [], stage: 'stage', left: [], right: ['vals', 'tl'],
        narrowOrder: ['vals', 'tl'] }), back, roomV), { variant: 'v3', head_entity: id });
      if (roomV) cfgV.eyebrow = roomV;
      P.open(cfgV);
      return true;
    }
    var f = { hero: { card: K.secCard(watch, call('m_hero', id, span), h.states) } };
    if (num) {
      f.chart = { card: { type: 'custom:casora-chart', kind: 'line', span: span, source: span === '24h' ? 'history' : 'auto',
        series: [{ entity: id, entity_name: true }], height: 200, readout: 'own', plate: true }, do_not_eval: true };
    }
    f.vals = { card: K.secCard(watch, call('m_vals', id, span), h.states) };
    f.tl = { card: K.secCard(watch, call('m_tl', id, span), h.states) };
    // Blueprint v2 (rule 8): the device is „Weitere Einstellungen“ under „Einstellungen“ (was „Gerät ›“ beside the values).
    var d = devOf(h, id), set = null;
    if (d) {
      var batt = null;
      Object.keys(h.entities || {}).some(function (eid) {
        var x = h.entities[eid], s3 = h.states[eid];
        if (x.device_id !== d.id || !s3 || (s3.attributes || {}).device_class !== 'battery' || !/^sensor\./.test(eid)) return false;
        batt = parseFloat(s3.state); return isFinite(batt);
      });
      var sub = [devName(d), batt != null && isFinite(batt) ? T('Batterie') + ' ' + Math.round(batt) + ' %' : null].filter(Boolean).join(' · ');
      set = window._casoraUI && window._casoraUI.settingsRow ? window._casoraUI.settingsRow(id, { sub: sub || null }) : null;
    }
    var lay = K.layout({ fields: f, top: num ? ['hero', 'chart'] : ['hero'], left: ['vals'], right: ['tl'], narrowOrder: ['vals', 'tl'], settings: set });
    // Short title („Temperatur“, not „AirCube Wohnzimmer Temperatur“) with the device (else the room) as the label.
    var full = Z.nameOf(h, id), short = shortName(h, id, d);
    if (window.casoraCleanName) short = window.casoraCleanName(short, true);
    if (own) full = short = own;
    P.open(pageCfg(short || full, lay, back, short && short !== full ? devName(d) : (areaOf(h, id) || '')));
    return true;
  };

  // Geräteseite (Baustein 3, Stufe 1): Gerätedaten, „Gehört dazu“, „In Home Assistant öffnen“.
  Z.openDevice = function (id, back) {
    var P = window.casoraPopup, K = window._casoraSoftKit, h = hassNow();
    if (!P || !K || !h || !h.states[id]) return false;
    if (back === undefined) back = backTo();
    var d = devOf(h, id);
    var watch = [id];
    if (d) Object.keys(h.entities || {}).forEach(function (eid) { if (h.entities[eid].device_id === d.id) watch.push(eid); });
    // Popup v3 (richtlinien §4.7, §8): status stage S7 (state, area, model) and what belongs to the device – no device
    // data (firmware, integration), no settings or diagnostic entities, no way out to HA.
    var UIv = window._casoraUI;
    if (UIv && UIv.v3 && UIv.v3() && UIv.stage) {
      var fv = { stage: { card: K.secCard(watch, call('d_stage', id), h.states) }, ents: { card: K.secCard(watch, call('d_ents', id), h.states) } };
      P.open(Object.assign(pageCfg(devName(d) || Z.nameOf(h, id), K.layout({ fields: fv, top: [], stage: 'stage', left: [], right: ['ents'] }), back),
        { variant: 'v3' }));
      return true;
    }
    var f = { hero: { card: K.secCard(watch, call('d_hero', id), h.states) }, info: { card: K.secCard(watch, call('d_info', id), h.states) },
      ents: { card: K.secCard(watch, call('d_ents', id), h.states) } };
    var lay = K.layout({ fields: f, top: ['hero'], left: ['info'], right: ['ents'], narrowOrder: ['info', 'ents'] });
    P.open(pageCfg(devName(d) || Z.nameOf(h, id), lay, back));
    return true;
  };

  // Blueprint v2 (rule 8): „Weitere Einstellungen“ of several devices – first the choice, then the device page.
  var pages = window._casoraPages || (window._casoraPages = {});
  pages.device = function (id) { Z.openDevice(id); };
  // › row onto the measurement page of an entity (switch popup „Zuletzt eingeschaltet“).
  pages.measure = function (id) { Z.openMeasure(id); };
  pages.devices = function (arg) {
    var h = hassNow(), K = window._casoraSoftKit, UI = window._casoraUI;
    var ids = String(arg || '').split(',').filter(function (x) { return x && h && h.states[x]; });
    if (!ids.length || !K || !UI || !window.casoraPopup || !window.casoraPopup.sub) return;
    var rows = ids.map(function (x) {
      var d = devOf(h, x);
      return { icon: Z.iconOf(h.states[x]), iconTone: 'rgba(0,0,0,0)', label: Z.nameOf(h, x), labelLit: true,
        sub: [d && d.model, areaOf(h, x)].filter(Boolean).join(' · ') || null, page: 'device|' + x };
    });
    window.casoraPopup.sub({ title: 'Weitere Einstellungen', content: K.layout({ fields: { l: UI.group(rows, null) }, top: [], left: ['l'], right: [] }) });
  };

  // Device with its own tile: its Casora popup (without switching), otherwise the device page.
  // fromRow: tapped in an open popup - no search for the visible tile, it would find the group tile
  // listing this device and reopen the same popup (lock group, #37); its own card still wins.
  Z.openDeviceTile = function (id, fromRow) {
    var open = window._casoraNotifyOpenViaCard;
    var back = backTo();
    if (!open) return Z.openDevice(id, back);
    window._casoraBackNext = back ? { fn: back, at: Date.now() } : null;
    window._casoraTapPopupOnly = true;
    open(id, function (ok) {
      window._casoraTapPopupOnly = false;
      if (ok) return;
      window._casoraBackNext = null;
      if (!Z.openDevice(id, back) && window.casoraPopup) window.casoraPopup.nativeMoreInfo(id);
    }, null, !!fromRow);
    return true;
  };

  // Kamera-Vollbild: Live-Bild groß, ‹ zurück ins Kamera-Popup (statt HAs Kamera-Dialog).
  Z.openCamera = function (id) {
    var P = window.casoraPopup, h = hassNow();
    if (!P || !h || !h.states[id]) return false;
    var back = backTo();
    P.open({
      title: Z.nameOf(h, id), back: back, dismiss_on_background: true,
      content: { type: 'picture-entity', entity: id, camera_view: 'live', show_name: false, show_state: false, aspect_ratio: '16:9',
        tap_action: { action: 'none' }, hold_action: { action: 'none' },
        card_mod: { style: 'ha-card { border-radius: var(--casora-popup-row-radius, 20px) !important; overflow: hidden !important;'
          + ' border: none !important; background: #000 !important; }' } },
      // 16:9 passt ganz auf den Schirm: Breite folgt auch der Höhe (Abstand oben + Kopfzeile ≈ 260px).
      style: '--popup-min-width: min(1400px, 96vw, calc((100vh - 260px) * 16 / 9)); --popup-max-width: min(1400px, 96vw, calc((100vh - 260px) * 16 / 9));',
      popup_styles: (P.current || {}).popup_styles,
    });
    return true;
  };

  window.casoraRoute = function (id, o) {
    var h = hassNow();
    if (!id || !h || !h.states[id]) return false;
    var hooks = window._casoraMiHooks || [];
    for (var i = 0; i < hooks.length; i++) {
      try { if (hooks[i](id, o && o.el)) return true; } catch (e) { /* weiter */ }
    }
    var el = o && o.el;
    // Ganzer Zeilentext: das erste div der Zeile ist oft die (leere) Symbol-Fläche.
    var label = el ? String(el.textContent || '').replace(/\s+/g, ' ') : '';
    if (el && SETTINGS_ROW.test(String(label || '').trim())) return Z.openDevice(id);
    var dom = id.split('.')[0];
    // Picture tapped in an open camera popup → full screen; otherwise (holding the tile) the camera popup.
    if (dom === 'camera' && window.casoraPopup && window.casoraPopup.current) return Z.openCamera(id);
    if (MEAS.test(dom) || catOf(h, id)) return Z.openMeasure(id, undefined, undefined, o && o.name);
    // A device whose popup is already open: not the same popup again but its device page
    // (settings row in the air purifier, lock row …); only the marker on the person card does nothing.
    // A group tile naming this device only as its first member is the group's popup, not the device's (#37).
    var P = window.casoraPopup, src = P && P.element && P.element._src;
    var ownOpen = P && P.entity === id
      && !(src && src._config && window._casoraStandsForGroup && window._casoraStandsForGroup(src._config, id));
    if (DEVICE.test(dom) && ownOpen) return dom === 'person' ? true : Z.openDevice(id);
    if (DEVICE.test(dom)) return Z.openDeviceTile(id, !!el);
    if (devOf(h, id)) return Z.openDevice(id);
    return false;
  };

  // Period pills and „In Home Assistant öffnen“. On touch devices the click never arrived (a popup handler
  // cancels it), so a tap that did not move counts on touchend, like the other modules; tapAt swallows its click echo.
  var tp = null, tapAt = 0;
  var fire = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) {
      var n = p[i];
      if (!n || !n.getAttribute) continue;
      if (!n.hasAttribute('data-casora-zspan') && !n.hasAttribute('data-casora-native')) continue;
      if (Date.now() - tapAt < 400) { ev.preventDefault(); ev.stopPropagation(); return; }
      tapAt = Date.now();
      if (n.hasAttribute('data-casora-zspan')) {
        ev.preventDefault(); ev.stopPropagation();
        var v = n.getAttribute('data-casora-zspan').split('|');
        if (window.casoraHaptic) window.casoraHaptic('selection');
        Z.openMeasure(v[0], v[1], Z._back, Z._own && Z._own.id === v[0] ? Z._own.name : undefined);
        return;
      }
      if (n.hasAttribute('data-casora-native')) {
        ev.preventDefault(); ev.stopPropagation();
        if (window.casoraPopup) { var nid = n.getAttribute('data-casora-native'); window.casoraPopup.close(); window.casoraPopup.nativeMoreInfo(nid); }
        return;
      }
    }
  };
  document.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; tp = t ? { x: t.clientX, y: t.clientY, moved: false } : null; }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (ev) {
    var t = ev.touches && ev.touches[0];
    if (tp && t && (Math.abs(t.clientX - tp.x) > 10 || Math.abs(t.clientY - tp.y) > 10)) tp.moved = true;
  }, { capture: true, passive: true });
  document.addEventListener('click', fire, true);
  document.addEventListener('touchend', function (ev) { var moved = !!(tp && tp.moved); tp = null; if (!moved) fire(ev); }, true);

  // ── Bereiche ───────────────────────────────────────────────────────────────
  var CSS = '<style>.cz-pills{display:flex;gap:6px;justify-content:center;margin-top:12px;}'
    + '.cz-pill{border-radius:999px;padding:7px 16px;font-size:14px;font-weight:650;cursor:pointer;user-select:none;'
    + 'background:var(--casora-soft-control-fill, rgba(127,127,127,.14));color:var(--casora-popup-tiles-text-primary, inherit);}'
    + '.cz-pill.on{background:var(--casora-soft-seg-on, #fff);box-shadow:var(--casora-soft-seg-on-shadow, none);color:var(--casora-soft-seg-on-ink, inherit);}'
    + '.cz-pill > *{pointer-events:none;}'
    + '.cz-band{position:relative;height:30px;border-radius:12px;overflow:hidden;margin-top:14px;'
    + 'background:var(--casora-popup-row-fill, rgba(127,127,127,.10));}'
    + '.cz-band i{position:absolute;top:0;bottom:0;border-radius:2px;background:var(--casora-popup-accent, var(--casora-color-teal, #4E9E95));min-width:3px;}'
    // State ribbon (Pulse): one continuous 14 px bar, rounded only at its ends; the states are one gradient (ribbonHtml()).
    + '.cz-band.st{height:14px;border-radius:7px;overflow:hidden;margin-top:18px;background:linear-gradient(to right, var(--cz-rib));}'
    + '@supports (background:linear-gradient(in oklab to right, red, blue)){.cz-band.st{background:linear-gradient(in oklab to right, var(--cz-rib));}}'
    + '.cz-axis{display:flex;justify-content:space-between;font-size:12px;opacity:.6;margin:6px 4px 0;}'
    + '</style>';
  // Blueprint v2: one period switch for the chart popup and this page – the shared segments (UI.segments),
  // each field carrying data-casora-zspan (was a row of small centred pills).
  var pills = function (id, span) {
    var UI = window._casoraUI, list = [['24h', '24 Std.'], ['7d', '7 Tage'], ['30d', '30 Tage']], i = 0;
    if (!UI || !UI.segments || !(UI.soft && UI.soft())) {
      return '<div class="cz-pills">' + list.map(function (x) {
        return '<div class="cz-pill' + (x[0] === span ? ' on' : '') + '" data-casora-zspan="' + esc(id + '|' + x[0]) + '"><span>' + esc(T(x[1])) + '</span></div>';
      }).join('') + '</div>';
    }
    return '<div style="margin-top:14px;">' + UI.segments(list.map(function (x) { return { label: x[1], active: x[0] === span }; }), null)
      .replace(/<div class="hui-sg/g, function () { return '<div data-casora-zspan="' + esc(id + '|' + list[i++][0]) + '" class="hui-sg'; }) + '</div>';
  };
  var timeline = function (items, now) {
    var font = 'var(--primary-font-family, system-ui)', ink = 'var(--casora-popup-tiles-text-primary, #3A322B)',
      sub = 'var(--casora-soft-sub, rgba(58,50,43,.6))', row = 'var(--casora-popup-row-fill, rgba(140,115,90,0.07))',
      dim = 'var(--casora-soft-icon-off, rgba(140,115,90,0.18))';
    var today = dayStart(now);
    return '<div style="font-family:' + font + ';background:' + row + ';border-radius:var(--casora-popup-row-radius, 24px);padding:8px 16px 8px 12px;">'
      + items.map(function (x, i) {
        var d = dayStart(x.t), prev = items[i - 1], first = !x.early && d !== today && (!prev || dayStart(prev.t) !== d);
        var dd = Math.round((today - d) / 86400000);
        var day = first ? (dd === 1 ? T('Gestern') : new Date(x.t).toLocaleDateString(loc(), { weekday: 'short' }).replace(/\.$/, '')) : '';
        var last = i === items.length - 1;
        // Idle state of a two-state history: an empty ring instead of the filled dot.
        var dot = x.ring ? row + ';border:2px solid ' + sub : (x.color || dim);
        return '<div style="display:grid;grid-template-columns:minmax(46px,max-content) 22px minmax(0,1fr);align-items:start;column-gap:8px;padding:9px 0;">'
          + '<div style="font-size:13px;font-weight:600;color:' + sub + ';font-variant-numeric:tabular-nums;padding-top:2px;white-space:nowrap;">'
          + (day ? '<div style="font-size:12px;font-weight:700;margin:-1px 0 1px;">' + esc(day) + '</div>' : '') + esc(x.early ? T('Früher') : hm(x.t)) + '</div>'
          + '<div style="position:relative;height:100%;display:flex;justify-content:center;">'
          + (last ? '' : '<div style="position:absolute;top:16px;bottom:-18px;width:2px;border-radius:2px;background:' + dim + ';"></div>')
          + '<div class="cz-dot ' + (x.ring ? 'off' : 'on') + '" style="position:relative;box-sizing:border-box;width:12px;height:12px;border-radius:50%;margin-top:4px;background:'
          + dot + ';box-shadow:0 0 0 3px ' + row + ';"></div></div>'
          + '<div style="min-width:0;"><div style="font-size:15px;font-weight:700;color:' + ink + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(T(x.title)) + '</div>'
          + (x.sub ? '<div style="font-size:13px;font-weight:500;color:' + sub + ';margin-top:1px;">' + x.sub + '</div>' : '') + '</div></div>';
      }).join('') + '</div>';
  };
  // „Ganzer Verlauf ↗“ as a row (blueprint v2, rule 6: it leaves Casora for HA's history), was a wide pill.
  var histLink = function (id, span) {
    var start = new Date(Date.now() - (SPANS[span] || SPANS['24h'])).toISOString();
    var UI = window._casoraUI, url = '/history?entity_id=' + encodeURIComponent(id) + '&start_date=' + encodeURIComponent(start);
    if (!UI || !UI.row) return '';
    return '<div style="margin-top:10px;">' + UI.group([UI.row.out({ icon: 'mdi:chart-timeline-variant', label: 'Ganzer Verlauf', url: url })], null) + '</div>';
  };
  // Symbol je Messart/Domäne für Zeilen ohne eigenes Symbol (Geräteseite „Gehört dazu“).
  var DC_ICON = { temperature: 'mdi:thermometer', humidity: 'mdi:water-percent', carbon_dioxide: 'mdi:molecule-co2', pm25: 'mdi:blur',
    pm10: 'mdi:blur', pm1: 'mdi:blur', volatile_organic_compounds: 'mdi:air-filter', volatile_organic_compounds_parts: 'mdi:air-filter',
    power: 'mdi:flash', energy: 'mdi:lightning-bolt', current: 'mdi:current-ac', voltage: 'mdi:sine-wave', battery: 'mdi:battery',
    illuminance: 'mdi:brightness-6', pressure: 'mdi:gauge', signal_strength: 'mdi:wifi', timestamp: 'mdi:clock-outline', duration: 'mdi:timer-outline',
    door: 'mdi:door', window: 'mdi:window-closed-variant', opening: 'mdi:window-closed-variant', motion: 'mdi:motion-sensor', occupancy: 'mdi:home-account',
    moisture: 'mdi:water-alert', connectivity: 'mdi:lan-connect', problem: 'mdi:alert-circle-outline', update: 'mdi:package-up', firmware: 'mdi:package-up' };
  var DOM_ICON = { sensor: 'mdi:chart-line', binary_sensor: 'mdi:checkbox-blank-circle-outline', switch: 'mdi:toggle-switch-outline', number: 'mdi:numeric',
    select: 'mdi:format-list-bulleted', button: 'mdi:gesture-tap-button', light: 'mdi:lightbulb-outline', update: 'mdi:package-up', fan: 'mdi:fan',
    climate: 'mdi:thermostat', media_player: 'mdi:speaker', camera: 'mdi:cctv', lock: 'mdi:lock-outline', cover: 'mdi:window-shutter', vacuum: 'mdi:robot-vacuum',
    event: 'mdi:bell-outline', image: 'mdi:image-outline', text: 'mdi:form-textbox', time: 'mdi:clock-outline' };
  Z.iconOf = function (st) {
    var a = (st && st.attributes) || {};
    return a.icon || DC_ICON[a.device_class] || DOM_ICON[String(st && st.entity_id).split('.')[0]] || 'mdi:circle-small';
  };
  var ACC = 'var(--casora-popup-accent, var(--casora-color-teal, #4E9E95))';
  var DIM = 'var(--casora-soft-icon-off, rgba(140,115,90,0.3))';
  // Issue #377: a binary sensor's active state has one fixed colour by its kind, for the history dots, the band and the
  // stage ring alike: open window/door/garage a notice (orange), smoke, gas, water and other alarm classes red, motion,
  // presence and the rest the neutral teal. Each entry takes it from its own state – never the popup accent, which is
  // the colour of the badge that opened the popup and so followed the state right now (green or red for every entry).
  var ALARM_DC = /^(smoke|gas|moisture|problem|safety|carbon_monoxide|heat|tamper)$/;
  var OPEN_DC = /^(window|door|garage_door|opening)$/;
  var KIND_COLOR = { warn: 'var(--casora-color-orange, #FF9F0A)', bad: 'var(--casora-color-red, #FF453A)', teal: 'var(--casora-color-teal, #4E9E95)' };
  var kindTone = function (st) {
    if (!/^binary_sensor\./.test(String((st && st.entity_id) || ''))) return null;
    var dc = String(((st && st.attributes) || {}).device_class || '');
    var t = ALARM_DC.test(dc) ? 'bad' : OPEN_DC.test(dc) ? 'warn' : 'teal';
    return { tone: t, color: KIND_COLOR[t] };
  };


  // Zustandsfarben im Verlauf (16.10.2026, Variante C): Pulse-Status farbig wie Kachel/Popup und nach Schwere
  // gestuft hoch; andere Sensoren bleiben beim Akzent.
  // Farbe kräftiger/tiefer: mit der Schriftfarbe gemischt – hell dunkler, dunkel heller (Kontrast >= 3:1 beidseits).
  var deep = function (c, p) { return 'color-mix(in srgb, ' + c + ' ' + (p || 78) + '%, var(--primary-text-color, #3A322B))'; };
  var NEU = 'var(--casora-color-neutral, var(--secondary-text-color))';
  var WORD = { ok: 'Gut', learning: 'Lernt', watch: 'Beobachten', check: 'Prüfen', failed: 'Ausgefallen' };
  // Ring tone of a Pulse state (UI.stage S7); learning, unknown and unavailable grey.
  var PULSE_TONE = { ok: 'good', watch: 'caution', check: 'warn', failed: 'bad' };
  var stateTone = function (h, id, s) {
    var P = reg(h, id).platform === 'pulse' && window._casoraPulse;
    if (!P || !WORD[s]) return null;   // generisch: andere Enum-Sensoren bekämen hier ihre Zuordnung, sonst ACC
    var C = P.COLOR;
    if (s === 'learning') { var lc = deep(NEU, 70); return { fill: 'repeating-linear-gradient(135deg,' + lc + ' 0 4px, transparent 4px 8px)', dot: lc }; }
    if (s === 'ok') return { fill: deep(C.ok), dot: deep(C.ok) };
    var pc = s === 'watch' ? 65 : 78;   // Gelb braucht mehr Tiefe für >= 3:1 auf Creme
    return { fill: deep(C[s], pc), dot: deep(C[s], pc) };
  };
  var TRACK = 'var(--casora-popup-row-fill, rgba(127,127,127,.10))';
  // State ribbon as one element (owner 04.11.2026, option B). parts: [{ c: colour, a, b }] as fractions 0..1 in order.
  // Short parts get at least RIB_MIN of the width, taken proportionally from the long ones; every border blends over up
  // to 8 px (less on short parts, so their core stays solid). The stops go into --cz-rib; the CSS blends in oklab where
  // supported, else in sRGB (a second inline background would not fall back: its var() fails only at computed time).
  var RIB_MIN = 0.012;
  var ribbonHtml = function (parts, label) {
    var need = 0, big = 0;
    parts.forEach(function (p) { var w = p.b - p.a; if (w < RIB_MIN) need += RIB_MIN - w; else big += w - RIB_MIN; });
    if (need > 0 && big > need) {
      var t = 0;
      parts = parts.map(function (p) {
        var w = p.b - p.a, nw = w < RIB_MIN ? RIB_MIN : w - (w - RIB_MIN) / big * need, o = { c: p.c, a: t, b: t + nw };
        t += nw;
        return o;
      });
    }
    var stops = parts.map(function (p, i) {
      var a = (p.a * 100).toFixed(3), b = (p.b * 100).toFixed(3), h = 'min(4px, ' + ((p.b - p.a) * 35).toFixed(3) + '%)';
      return p.c + ' ' + (i ? 'calc(' + a + '% + ' + h + ')' : '0%') + ', ' + p.c + ' ' + (i < parts.length - 1 ? 'calc(' + b + '% - ' + h + ')' : '100%');
    }).join(', ');
    return '<div class="cz-band st" role="img" aria-label="' + esc(label) + '" style="--cz-rib:' + esc(stops) + ';"></div>';
  };
  Z.sec = function (part, id, span, states, hass, el) {
    var UI = window._casoraUI;
    var st = states && states[id];
    if (!UI || !st || !hass) return '';
    var now = Date.now(), num = Z.isNumeric(st), bin = /^binary_sensor\./.test(id), duo = !num && Z.isTwoState(st);
    var v3 = !!(UI.v3 && UI.v3() && UI.stage);
    if (part === 'm_stage' && num) {
      if (window._hpStageChart) window._hpStageChart(el, 'cz:' + id + '|' + span);
      var u6 = String((st.attributes || {}).unit_of_measurement || ''), v6 = Z.stateWord(hass, id, st.state);
      var cut6 = !bad(st.state) && u6 && v6.slice(-u6.length - 1) === ' ' + u6, i6 = 0, l6 = [['24h', '24 Std.'], ['7d', '7 Tage'], ['30d', '30 Tage']];
      // button-card finds the entity id in this template and redraws the stage on every new value, which mounted the
      // chart again each time (r303, „nichts springt“). The number follows live (data-hp-live), so the stage keeps the
      // value it was drawn with until the unit or the state kind changes – the same HTML, no redraw.
      var val6 = cut6 ? v6.slice(0, -u6.length - 1) : v6, sk6 = [span, u6, bad(st.state) ? st.state : 'n'].join('|');
      if (el) { if (!el._casoraS6 || el._casoraS6.k !== sk6) el._casoraS6 = { k: sk6, v: val6 }; val6 = el._casoraS6.v; }
      return UI.stage('chart', { value: val6, unit: cut6 ? u6 : '', word: bad(st.state), caption: (Z._kind || {})[id] || undefined,
        read: id, live: bad(st.state) ? null : id, liveDigits: bad(st.state) ? null : Z.digits(hass, id, parseFloat(st.state)), trend: '', state: st.state === 'unavailable' ? 'na' : null,
        chart: '<div class="hp-chart-slot" style="min-height:' + (window.innerWidth <= 760 ? 140 : 160) + 'px;pointer-events:auto;"></div>',
        extra: UI.segments(l6.map(function (x) { return { label: x[1], active: x[0] === span }; }), null)
          .replace(/<div class="hui-sg/g, function () { return '<div data-casora-zspan="' + esc(id + '|' + l6[i6++][0]) + '" class="hui-sg'; }) });
    }
    if (part === 'm_hero' || part === 'm_stage') {
      var since = Z.sinceMs(st, hass);
      if (since == null) since = NaN;
      // The room is the label above the title (blueprint v2, rule 1), not part of the status line.
      var rest = [isFinite(since) ? T('seit') + ' ' + when(since, now, true) : null].filter(Boolean);
      var out = CSS + UI.line(Z.nowWord(hass, id), rest, { tone: bad(st.state) ? 'warn' : null }) + pills(id, span);
      if (!num) {
        // Band: wann „an“ (offen, Bewegung …) über den Zeitraum.
        var rows = Z.history(hass, id, span, el), t0 = now - SPANS[span];
        if (rows && (duo || rows.length)) {
          var sg = Z.segments(rows, now);
          var C3 = stateTone(hass, id, st.state) || (sg.segs[0] && stateTone(hass, id, sg.segs[0].s));
          var sum = {};
          var drawn = sg.segs.filter(function (x) { return duo ? Z.isActive(x.s) : true; });
          var kt = kindTone(st);
          if (C3) {
            // Pulse (state ribbon, handbook §7.6, owner 04.11.2026 option B): one continuous bar, the states blend softly
            // into each other. Was single rounded pills with gaps and a glow (option A, 03.11.2026).
            var fr = [], c0 = 0;
            drawn.forEach(function (x) {
              sum[x.s] = (sum[x.s] || 0) + ((x.end || now) - Math.max(x.start, t0));
              var a = Math.max(c0, (x.start - t0) / (now - t0)), b = Math.min(1, ((x.end || now) - t0) / (now - t0));
              if (b <= a) return;
              if (a > c0 + 1e-6) fr.push({ c: TRACK, a: c0, b: a });   // no history yet: the bare track
              var tn = stateTone(hass, id, x.s);
              fr.push({ c: tn ? tn.dot : ACC, a: a, b: b });
              c0 = b;
            });
            if (fr.length && c0 < 1 - 1e-6) fr.push({ c: TRACK, a: c0, b: 1 });
            var said = ['failed', 'check', 'watch', 'ok', 'learning'].filter(function (k) { return sum[k]; })
              .map(function (k) { return T(WORD[k]) + ' ' + dur(sum[k]); }).join(' · ');
            out += ribbonHtml(fr, T('Verlauf') + (said ? ': ' + said : ''));
          } else {
            out += '<div class="cz-band">' + drawn.map(function (x, k) {
              var l = (x.start - t0) / (now - t0) * 100, w = ((x.end || now) - x.start) / (now - t0) * 100;
              sum[x.s] = (sum[x.s] || 0) + ((x.end || now) - Math.max(x.start, t0));
              // Two states: only the active spans are drawn (accent), the idle time stays the bare track (issue 104).
              return '<i' + (duo ? ' class="on"' : '') + ' style="' + (kt ? 'background:' + esc(kt.color) + ';' : '') + 'left:' + l.toFixed(2) + '%;width:' + Math.max(0.4, w).toFixed(2) + '%;' + (duo ? '' : 'opacity:' + (0.35 + 0.65 * ((k % 2) ? 0.5 : 1)) + ';') + '"></i>';
            }).join('') + '</div>';
          }
          var leg = '';
          // Legend from two states up (owner 03.11.2026) – one state alone („always Gut“) says it with the ribbon.
          if (C3 && Object.keys(sum).filter(function (k) { return WORD[k]; }).length > 1) {
            leg = '<div class="cz-leg" style="display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;margin-top:12px;font-size:13px;font-weight:600;">'
              + ['failed', 'check', 'watch', 'ok', 'learning'].filter(function (k) { return sum[k]; }).map(function (k) {
                var tk = stateTone(hass, id, k);
                return '<span style="display:inline-flex;align-items:center;gap:7px;white-space:nowrap;">'
                  + '<span class="cz-dot" style="width:8px;height:8px;border-radius:50%;background:' + tk.dot + ';"></span>'
                  + esc(T(WORD[k])) + ' <span style="opacity:.6;font-weight:500;">' + esc(dur(sum[k])) + '</span></span>';
              }).join('') + '</div>';
          }
          out += '<div class="cz-axis"><span>' + esc(when(t0, now)) + '</span><span>' + esc(T('Jetzt')) + '</span></div>' + leg;
        }
      }
      if (part === 'm_stage') {
        // S7: the state as the sentence (traffic light: unknown/unavailable orange, an alarm class on red, off grey),
        // the period switch and the band under it.
        // The ring in the kind's colour while active (#377: the same as the history), an open window no longer „good“.
        var kt7 = kindTone(st);
        // Pulse: the ring in the state's traffic light (handbook §4.8 ring (c), r520) – it stayed green for every state.
        var pulseTone = reg(hass, id).platform === 'pulse' ? (PULSE_TONE[st.state] || 'off') : null;
        // Motion and presence (Hemma round #10, owner 13.11.2026): the same words as the tile and the head – „Erkannt“ or
        // „Zuletzt vor 12 Min.“ – and no entity name part („Occupancy“) or „Seit“ beside it.
        var moDc = bin && /^(motion|occupancy|presence)$/.test(String((st.attributes || {}).device_class || '')) && window.casoraMotionLast;
        var mo = moDc ? window.casoraMotionLast([id], hass.states, hass) : null;
        // Nothing known since HA's start: the head's word (HA's own, as _headFallback), not a second one.
        var moIdle = (window.casoraStateWord && window.casoraStateWord(hass, st)) || Z.nowWord(hass, id);
        var moWord = mo && mo.known ? window.casoraMotionWord(mo, moIdle) : null;
        return UI.stage('status', { tone: pulseTone || (bad(st.state) ? 'warn' : duo && !Z.isActive(st.state) ? 'off' : kt7 ? kt7.tone : 'good'),
          icon: Z.iconOf(st), text: moWord || Z.nowWord(hass, id), state: st.state === 'unavailable' ? 'na' : null,
          moons: Z.optionMoons(hass, id) || undefined,
          moons: Z.optionMoons(hass, id) || undefined,
          facts: moWord ? [] : [(Z._kind || {})[id] ? { label: (Z._kind || {})[id], value: '' } : null].concat(isFinite(since) ? [{ label: T('Seit'), value: when(since, now, true) }] : []).filter(Boolean),
          extra: out.replace(UI.line(Z.nowWord(hass, id), rest, { tone: bad(st.state) ? 'warn' : null }), '').replace('<div style="margin-top:14px;">', '<div>') });
      }
      return out;
    }
    var rows2 = Z.history(hass, id, span, el);
    if (part === 'm_vals') {
      var head = span === '24h' ? 'Letzte 24 Std.' : span === '7d' ? 'Letzte 7 Tage' : 'Letzte 30 Tage';
      var r = [];
      if (rows2 == null) return UI.group([{ icon: 'mdi:timer-sand', label: 'Wird geladen …' }], head);
      if (num) {
        var s = Z.stats(rows2, now);
        if (s) {
          r.push({ icon: 'mdi:arrow-up-bold-outline', iconTone: 'bad', label: 'Höchster Wert', sub: when(s.max.t, now), value: Z.fmt(hass, id, s.max.v) });
          r.push({ icon: 'mdi:arrow-down-bold-outline', iconTone: 'accent', label: 'Tiefster Wert', sub: when(s.min.t, now), value: Z.fmt(hass, id, s.min.v) });
          r.push({ icon: 'mdi:approximately-equal', iconTone: 'accent', label: 'Durchschnitt', value: Z.fmt(hass, id, s.avg) });
        }
      } else {
        var sg2 = Z.segments(rows2, now), w = Z.binWords(st);
        if (bin) {
          r.push({ icon: 'mdi:counter', iconTone: 'accent', label: w[0], value: sg2.count + '×' });
          r.push({ icon: 'mdi:clock-outline', iconTone: 'accent', label: 'Insgesamt ' + w[2], value: sg2.total ? dur(sg2.total) : '–' });
          if (sg2.longest) r.push({ icon: 'mdi:arrow-expand-horizontal', iconTone: 'accent', label: 'Am längsten',
            sub: when(sg2.longest.start, now), value: dur((sg2.longest.end || now) - sg2.longest.start) });
        } else {
          r.push({ icon: 'mdi:swap-horizontal', iconTone: 'accent', label: 'Änderungen', value: String(Math.max(0, sg2.segs.length - 1)) });
        }
      }
      // Sensor: device row only in the standard design – Soft has „Weitere Einstellungen“ as the last section (openMeasure).
      var d = devOf(hass, id), out2 = r.length ? UI.group(r, head) : '';
      if (d && !(window._casoraSoft && window._casoraSoft())) {
        var batt = null;
        Object.keys(hass.entities || {}).some(function (eid) {
          var x = hass.entities[eid], s3 = states[eid];
          if (x.device_id !== d.id || !s3 || (s3.attributes || {}).device_class !== 'battery' || !/^sensor\./.test(eid)) return false;
          batt = parseFloat(s3.state); return isFinite(batt);
        });
        var sub = [d.model, batt != null && isFinite(batt) ? T('Batterie') + ' ' + Math.round(batt) + ' %' : null].filter(Boolean).join(' · ');
        out2 += '<div style="height:16px"></div>' + UI.group([{ icon: 'mdi:chip', iconTone: 'accent', label: devName(d), sub: sub || null, tappable: true }], 'Gerät')
          .replace('<div class="hui-row', '<div data-casora-zdev="' + esc(id) + '" class="hui-row');
      }
      return out2;
    }
    if (part === 'm_tl') {
      var head2 = UI.label ? UI.label('Verlauf') : '<div>Verlauf</div>';
      if (rows2 == null) return head2 + '<div style="padding:14px 4px;opacity:.65;">' + esc(T('Wird geladen …')) + '</div>';
      var items = [];
      if (num) {
        var s4 = Z.stats(rows2, now);
        if (s4) {
          items.push({ t: s4.max.t, title: 'Höchster Wert', sub: esc(Z.fmt(hass, id, s4.max.v)), color: 'var(--casora-color-red, #D35A4E)' });
          items.push({ t: s4.min.t, title: 'Tiefster Wert', sub: esc(Z.fmt(hass, id, s4.min.v)), color: 'var(--casora-color-blue, #5B8FC9)' });
          // Größere Sprünge (mehr als ein Viertel der Spanne zwischen zwei Werten).
          var range = s4.max.v - s4.min.v, pts = rows2.map(function (x) { return { v: parseFloat(x.s), t: x.t }; }).filter(function (x) { return isFinite(x.v); });
          for (var k = 1; k < pts.length && range > 0; k++) {
            var dv = pts[k].v - pts[k - 1].v;
            if (Math.abs(dv) >= range * 0.25 && pts[k].t !== s4.max.t && pts[k].t !== s4.min.t) {
              items.push({ t: pts[k].t, title: dv > 0 ? 'Steigt' : 'Fällt', sub: esc(Z.fmt(hass, id, pts[k - 1].v) + ' → ' + Z.fmt(hass, id, pts[k].v)), color: ACC });
            }
          }
          items.sort(function (a, b) { return b.t - a.t; });
          items = items.slice(0, 6);
        }
      } else {
        var segs = Z.segments(rows2, now).segs.slice().reverse().slice(0, 8);
        // A state already held when the period began starts at the period's start, which is no change: its row says
        // „Früher“ instead of that time.
        var w0 = Z.historyStart(id, span);
        items = segs.map(function (x) {
          // The ongoing row is the state right now (a tilted window „Gekippt“ as the dial says).
          var word = !x.end && x.s === st.state ? Z.nowWord(hass, id) : Z.stateWord(hass, id, x.s);
          // Each row says how long THIS state lasted, the newest one „seitdem“ (issue 104: „nach“ read as the time since
          // the previous change). Two states: active a filled accent dot, idle an empty ring.
          var tone = stateTone(hass, id, x.s), off = !tone && duo && !Z.isActive(x.s);
          var kt = kindTone(st);
          return { t: x.start, title: word, sub: x.end ? esc(T('für')) + ' ' + esc(T(dur(x.end - x.start))) : esc(T('seitdem')),
            color: tone ? tone.dot : off ? null : kt ? kt.color : ACC, ring: off, early: w0 != null && x.start <= w0 + 60000 };
        });
      }
      return head2 + (items.length ? timeline(items, now) : '<div style="padding:14px 4px;opacity:.65;">' + esc(T('Keine Änderung im Zeitraum')) + '</div>') + (v3 ? '' : histLink(id, span));
    }
    if (part === 'd_stage') {
      var dv1 = devOf(hass, id), on1 = /^(on|open|playing|home|heat|cool|heat_cool|auto|cleaning|mowing|unlocked)$/.test(st.state);
      return UI.stage('status', { tone: bad(st.state) ? 'warn' : on1 ? 'good' : 'off', icon: Z.iconOf(st), text: Z.nowWord(hass, id),
        state: st.state === 'unavailable' ? 'na' : null,
        facts: [areaOf(hass, id) ? { label: T('Bereich'), value: areaOf(hass, id) } : null, dv1 && dv1.model ? { label: T('Modell'), value: dv1.model } : null] });
    }
    if (part === 'd_hero') {
      var dv2 = devOf(hass, id);
      var bits = [dv2 && dv2.manufacturer, dv2 && dv2.model].filter(Boolean);
      return UI.line(bits.length ? bits.join(' · ') : Z.nameOf(hass, id), [areaOf(hass, id)].filter(Boolean));
    }
    if (part === 'd_info') {
      var dv3 = devOf(hass, id), e3 = reg(hass, id), rows3 = [];
      var integ = e3.platform || '';
      try { var tt = hass.localize && hass.localize('component.' + integ + '.title'); if (tt) integ = tt; } catch (x) { /* roh */ }
      if (dv3) {
        if (dv3.manufacturer) rows3.push({ icon: 'mdi:factory', iconTone: 'accent', label: 'Hersteller', value: dv3.manufacturer });
        if (dv3.model) rows3.push({ icon: 'mdi:tag-outline', iconTone: 'accent', label: 'Modell', value: dv3.model });
        if (dv3.sw_version) rows3.push({ icon: 'mdi:chip', iconTone: 'accent', label: 'Firmware', value: String(dv3.sw_version) });
        if (dv3.hw_version) rows3.push({ icon: 'mdi:memory', iconTone: 'accent', label: 'Hardware', value: String(dv3.hw_version) });
        if (dv3.via_device_id && (hass.devices || {})[dv3.via_device_id]) rows3.push({ icon: 'mdi:lan-connect', iconTone: 'accent', label: 'Verbunden über', value: devName(hass.devices[dv3.via_device_id]) });
      }
      if (areaOf(hass, id)) rows3.push({ icon: 'mdi:sofa-outline', iconTone: 'accent', label: 'Bereich', value: areaOf(hass, id) });
      if (integ) rows3.push({ icon: 'mdi:puzzle-outline', iconTone: 'accent', label: 'Integration', value: integ });
      var outI = rows3.length ? UI.group(rows3, 'Gerät') : '';
      // Bewusster Ausweg: HAs eigener Dialog (Einstellungen, die Casora noch nicht zeigt).
      // Blueprint v2 (rule 6): ↗ – this row leaves Casora.
      outI += '<div style="height:16px"></div>' + UI.group([{ icon: 'mdi:open-in-new', iconTone: 'rgba(0,0,0,0)', label: 'In Home Assistant öffnen',
        sub: 'Einstellungen, Umbenennen, Symbol', tappable: true, out: true }], null)
        .replace('<div class="hui-row', '<div data-casora-native="' + esc(id) + '" class="hui-row');
      return outI;
    }
    if (part === 'd_ents') {
      var dv4 = devOf(hass, id);
      var ids = dv4 ? Object.keys(hass.entities || {}).filter(function (eid) { var x = hass.entities[eid]; return x.device_id === dv4.id && !x.hidden && states[eid]; }) : [id];
      var groups = { main: [], config: [], diagnostic: [] };
      ids.sort().forEach(function (eid) {
        var s5 = states[eid];
        // issue 105: an on/off entity is a switch row (UI.row.entity), switched here instead of shown as „An“/„Aus“.
        var row = SWITCH_ROW.test(eid.split('.')[0]) && UI.row && UI.row.entity && /^(on|off|unavailable|unknown)$/.test(s5.state)
          ? UI.row.entity(s5, { icon: Z.iconOf(s5), label: shortName(hass, eid, dv4) })
          : { entity: eid, icon: Z.iconOf(s5), iconTone: 'accent', label: shortName(hass, eid, dv4), value: Z.nowWord(hass, eid) };
        (groups[catOf(hass, eid)] || groups.main).push(row);
      });
      // One cut of the names over all three lists of the device (UI.popupNames), not one per list.
      if (UI.popupNames) {
        var nmD = UI.popupNames(groups.main.concat(groups.config, groups.diagnostic));
        Object.keys(groups).forEach(function (g) { groups[g] = groups[g].map(nmD); });
      }
      var outE = '';
      if (groups.main.length) outE += UI.group(groups.main, 'Gehört dazu');
      if (v3) return outE;
      if (groups.config.length) outE += (outE ? '<div style="height:16px"></div>' : '') + UI.group(groups.config, 'Einstellungen');
      if (groups.diagnostic.length) outE += (outE ? '<div style="height:16px"></div>' : '') + (UI.more
        ? UI.more('cz-diag-' + id, UI.group(groups.diagnostic, null), { label: T('Diagnose'), count: groups.diagnostic.length })
        : UI.group(groups.diagnostic, 'Diagnose'));
      return outE;
    }
    return '';
  };

  // „Gerät“ row on the measure page → device page. casoraTap (#307): a finger tap never produced a click here (the
  // popup cancels the touchend, measured in r948); casora-core loads first, unit tests may load this module alone.
  if (typeof window.casoraTap === 'function') window.casoraTap(document, function (p) {
    for (var i = 0; i < p.length; i++) {
      var n = p[i];
      if (n && n.getAttribute && n.hasAttribute('data-casora-zdev')) return n;
    }
    return null;
  }, function (n) {
    if (window.casoraHaptic) window.casoraHaptic('light');
    Z.openDevice(n.getAttribute('data-casora-zdev'));
  });
})();
