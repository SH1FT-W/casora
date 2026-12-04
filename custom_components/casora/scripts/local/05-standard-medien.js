// ── Lüften-Kachel + Popup + Lüftungs-Coach (24.09.2026) ──────────────────────
// Daten: sensor.casora_lueften (Integration, raumklima.py; früher eigenes Paket
// sensor.hemma_lueften – wird genommen, solange es ihn gibt), Attribut rooms je
// Raum mit status/grund/Werten, aussen; dazu sensor.casora_lueftungs_coach
// (KI, wöchentlich). Templates casora_vent/casora_popup_vent rufen nur
// window._casoraVent.tile()/level()/popup() auf. Die Home-Kachel erscheint nur,
// solange binary_sensor.casora_lueften_hinweis an ist (jetzt lüften/schließen).
(function () {
  if (window._casoraVent) return;
  var V = window._casoraVent = {};
  var COACH = 'sensor.casora_lueftungs_coach';
  var OLD = 'sensor.hemma_lueften', NEW = 'sensor.casora_lueften';
  V.sensor = function (states) { return states && states[OLD] && !states[NEW] ? OLD : NEW; };
  V.hint = function (states) { return V.sensor(states) === OLD ? 'binary_sensor.hemma_lueften_hinweis' : 'binary_sensor.casora_lueften_hinweis'; };
  var fmt = function (n, d) { return Number(n).toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ago = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return '';
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.';
  };
  /* Status → Text, Ton, Rang (höher = dringender) */
  var ST = {
    schliessen: { t: 'Fenster schließen', tone: 'warn', r: 6 },
    jetzt: { t: 'Jetzt lüften', tone: 'warn', r: 5 },
    draussen: { t: 'Außenluft belastet', tone: 'bad', r: 4 },
    bald: { t: 'Bald lüften', tone: 'accent', r: 3 },
    // #202: by the room's type (V.comfort) – red like the humidity badge: bathroom and kitchen after an hour above 70 %.
    feucht: { t: 'Zu feucht', tone: 'bad', r: 2 },
    // A window open for half a day or longer is no airing any more: a hint to close it (review 2, fam-05).
    lange: { t: 'Lange offen', tone: 'warn', r: 4.5 },
    lueftet: { t: 'Lüftet', tone: 'good', r: 1 },
    ok: { t: 'Gut', tone: null, r: 0 },
  };
  V.LONG_OPEN = 12 * 60;
  // „Lüftet“ for a window open since 27 days, the room in green with „Raumluft gut“ (review 2, fam-05): from
  // V.LONG_OPEN minutes on a room that airs is „Lange offen“ with the question to close it.
  var longOpen = function (x) {
    if (!x || x.status !== 'lueftet' || !(Number(x.offen_min) >= V.LONG_OPEN)) return x;
    var g = String(x.grund || '');
    return Object.assign({}, x, { status: 'lange', grund: g ? g + ' · Schließen?' : 'Fenster schließen?' });
  };
  /* Room-type comfort (#202, owner 16.11.2026 „Popup angleichen“): the backend rates humidity alike in every room
     (≥ 65 % „feucht“) and says „Gut“ for the rest. A room without an airing need now gets the words of its climate
     badges (01-basis.js casoraComfortLevel/Word: the room's type from its name or HA area, the Studio's values, the
     bathroom's hour above 70 %), and „Zu feucht“ only where its type says so. Airing hints keep their status. The
     backend's own status stays for alerts and automations (raumklima.py), this is the popup's reading only. */
  var haHass = function () { var ha = document.querySelector && document.querySelector('home-assistant'); return (ha && ha.hass) || null; };
  // Temperature and humidity sensors of an HA area (as find_rooms: own area, else the device's; no plant's readings),
  // one index per registry.
  var IDX = { ents: null, map: null, omap: null };
  V.sensorsOf = function (hass, k) {
    var H = hass || {}, E = H.entities;
    if (!E || !k) return { rh: [], t: [] };
    if (IDX.ents !== E) {
      var D = H.devices || {}, S = H.states || {}, map = {}, omap = {}, plants = {};
      if (typeof window.casoraIsPlant === 'function') Object.keys(E).forEach(function (id) {
        var e = E[id];
        if (e && e.device_id && window.casoraIsPlant(H, id)) plants[e.device_id] = true;
      });
      Object.keys(E).forEach(function (id) {
        var e = E[id], st = S[id], dc = st && st.attributes && st.attributes.device_class;
        var key = dc === 'humidity' ? 'rh' : dc === 'temperature' ? 't' : null;
        if (!key || id.indexOf('sensor.') !== 0 || !e || e.hidden || e.entity_category || plants[e.device_id]) return;
        var aid = e.area_id || (e.device_id && D[e.device_id] ? D[e.device_id].area_id : null);
        if (!aid) return;
        // A sensor named outdoor is no room reading; an outdoor room's chart takes it (V.outSeries, #235).
        var to = OUTDOOR.test(id + ' ' + (st.attributes.friendly_name || '')) ? omap : map;
        var m = to[aid] || (to[aid] = { rh: [], t: [] });
        m[key].push(id);
      });
      IDX = { ents: E, map: map, omap: omap };
    }
    var r = IDX.map[k] || { rh: [], t: [] };
    return { rh: r.rh.slice().sort(), t: r.t.slice().sort() };
  };
  // Every temperature and humidity sensor of an HA area, the outdoor-named ones too.
  var areaSensors = function (hass, aid) {
    var a = V.sensorsOf(hass, aid), b = (IDX.omap && IDX.omap[aid]) || { rh: [], t: [] };
    return { rh: a.rh.concat(b.rh).sort(), t: a.t.concat(b.t).sort() };
  };
  // The sensor whose reading is closest to the room's (the backend takes the median of several).
  var nearest = function (hass, ids, v) {
    var S = (hass && hass.states) || {}, best = null, d = Infinity;
    ids.forEach(function (id) { var n = parseFloat((S[id] || {}).state); if (isFinite(n) && Math.abs(n - v) < d) { d = Math.abs(n - v); best = id; } });
    return best || ids[0] || null;
  };
  /* { level, word, tone, humid, type } of a room row; { none: true } for a type without a rating (outdoor); null without
     the comfort functions or readings. The worse of temperature and humidity speaks, humidity on a tie (the popup
     is about the air); both fine: „Gut“. humid: humidity red on the humid side → „Zu feucht“. */
  V.comfort = function (x, hass) {
    var L = window.casoraComfortLevel, W = window.casoraComfortWord, B = window.casoraComfortBands;
    if (!x || typeof L !== 'function' || typeof W !== 'function' || typeof B !== 'function' || (x.t == null && x.rh == null)) return null;
    hass = hass || haHass();
    var ids = V.sensorsOf(hass, x.k), rhId = x.rh != null ? nearest(hass, ids.rh, x.rh) : null;
    var ctx = { room: x.n || '', entity: rhId || (x.t != null ? nearest(hass, ids.t, x.t) : null) || undefined, hass: hass || undefined };
    var b = B(ctx);
    if (!b) return { none: true };
    var tc = { type: b.type, room: ctx.room }, hc = { type: b.type, room: ctx.room, entity: rhId || undefined, hass: hass || undefined };
    var lt = x.t != null ? L('temp', x.t, tU(), tc) : null, lh = x.rh != null ? L('humidity', x.rh, '', hc) : null;
    var useH = lh != null && (lt == null || lh >= lt), lv = useH ? lh : lt;
    if (lv == null) return null;
    return { level: lv, word: !lv ? 'Optimal' : useH ? W('humidity', x.rh, '', hc) : W('temp', x.t, tU(), tc), tone: lv === 2 ? 'bad' : lv === 1 ? 'warn' : null,
      humid: lh === 2 && x.rh > b.hum_ideal_max, type: b.type };
  };
  var rate = function (hass) {
    return function (x) {
      if (!x || (x.status !== 'ok' && x.status !== 'feucht')) return x;
      var c = V.comfort(x, hass);
      if (!c) return x;
      if (c.none) return Object.assign({}, x, { comfort: c });
      if (c.humid) return Object.assign({}, x, { status: 'feucht', grund: x.status === 'feucht' && x.grund ? x.grund : 'Feuchte ' + fmt(x.rh) + ' %', comfort: c });
      return Object.assign({}, x, { status: 'ok', grund: x.status === 'feucht' ? '' : x.grund, comfort: c });
    };
  };
  // A room off by comfort (no airing need): orange/red word instead of „Gut“.
  var off = function (x) { return !!(x && x.status === 'ok' && x.comfort && x.comfort.level); };
  V.off = off;
  V.read = function (states, hass) {
    var s = states[V.sensor(states)], a = (s && s.attributes) || {};
    var rk = function (x) { return (ST[x.status] || ST.ok).r + (off(x) ? x.comfort.level / 10 : 0); };
    var rooms = (a.rooms || []).map(longOpen).map(rate(hass)).sort(function (x, y) { return rk(y) - rk(x); });
    return { rooms: rooms, out: a.aussen || {}, coach: states[COACH] };
  };

  // ── Room scope (issue #54, 24.10.2026) ────────────────────────────────────
  // The tile used to be the house's: on a room page (desktop view, phone room filter) its popup listed
  // every room of the house – in the garden the indoor temperatures. Now the tile knows where it sits:
  //   scope null            → Home: every room (the house), outdoor air, the house coach
  //   room with own rows    → only this room's row(s), outdoor air, the room's coach
  //   outdoor room, no rows → only the outdoor air (its own sensors), nothing from indoors
  //   indoor room, no rows  → an empty state, never the other rooms
  // Rows switched off in the Studio (variables.popup_hide: area ids) stay out everywhere – in the popup
  // and in the tile's text and color (window.casoraPopupHide, 00-finder.js).
  var OUTDOOR = /outdoor|aussen|außen|outside|draussen|draußen|garten|garden|jard[ií]n|terrasse|terrace|terraza|balkon|balcony|balc[oó]n|patio|veranda|\bhof\b|yard/i;
  var slug = function (s) {
    return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  };
  var norm = function (s) { return String(s || '').trim().toLowerCase(); };
  var HOME = /^(home|zuhause|casa|favoriten|favorites|favoritos)$/i;
  V.isOutdoor = function (name) { return OUTDOOR.test(String(name || '')); };
  var fin = function (o) {
    if (!o || (!o.key && !o.name)) return null;
    return { key: o.key || slug(o.name), name: o.name || null, outdoor: V.isOutdoor(o.name) || V.isOutdoor(o.key) };
  };
  // Room name of a desktop view: the name of its casora_room header (the Studio keeps the title as the slug), else
  // the title. A view without a header (Energy, Scenes, a user's own page) is no room: null.
  var viewRoom = function (view) {
    var hit = null;
    (function walk(x, d) {
      if (hit || !x || typeof x !== 'object' || d > 6) return;
      if (Array.isArray(x)) { x.forEach(function (y) { walk(y, d + 1); }); return; }
      if ([].concat(x.template || []).indexOf('casora_room') > -1) { hit = x; return; }
      walk(x.cards, d + 1);
    })(view && view.cards, 0);
    if (!hit) return null;
    if (typeof hit.name === 'string' && hit.name.indexOf('[[[') < 0 && hit.name.trim()) return hit.name.trim();
    return view && view.title ? String(view.title).trim() : String(view.path || '');
  };
  // The Studio (casora-panel) is on the page: only then its preview room counts (the marker is deleted when the
  // preview closes, but the dashboard in the same window must never follow a stale value). The panel registers
  // itself (window._casoraStudioPanel, it sits in HA's shadow DOM); a top-level element counts too.
  var studioOpen = function () {
    try {
      var p = window._casoraStudioPanel || document.querySelector('casora-panel');
      return !!(p && p.isConnected !== false);
    } catch (e) { return false; }
  };
  /* Where the tile sits. here (tests, Studio): null = Home, { key, name } = that room; otherwise from the page:
     desktop = the view of the address (first view = Home), phone (one view) = the room filter room_<key>. */
  V.scope = function (variables, here) {
    if (here !== undefined) return here ? fin(here) : null;
    /* Studio preview: the panel names the room of the previewed popup (casora-panel-popups.js, _cpOpen). */
    if (window._casoraStudioRoom !== undefined && studioOpen()) return window._casoraStudioRoom ? fin(window._casoraStudioRoom) : null;
    try {
      var cfg = window._casoraLovelaceCfg ? window._casoraLovelaceCfg() : null;
      var views = cfg && Array.isArray(cfg.views) ? cfg.views : [];
      if (views.length <= 1) {
        var F = window._casoraFilter, fv = F && typeof F.get === 'function' ? String(F.get() || '') : '';
        if (fv.indexOf('room_') !== 0) return null;
        var PR = window.casoraPhoneRoom, pv = PR && PR.vars ? PR.vars(fv) : null;
        return fin({ key: fv.slice(5), name: pv && pv._name ? String(pv._name) : null });
      }
      var seg = decodeURIComponent(String((window.location && window.location.pathname) || '').split('/').filter(Boolean)[1] || '');
      var vi = views.findIndex(function (x) { return x && String(x.path || '') === seg; });
      if (vi < 0 && /^\d+$/.test(seg)) vi = Number(seg);
      if (vi <= 0 || !views[vi]) return null;
      var name = viewRoom(views[vi]);
      if (!name || HOME.test(name)) return null;
      return fin({ key: String(views[vi].path || vi), name: name });
    } catch (e) { return null; }
  };
  // The rows of sensor.casora_lueften that belong to a scope: area id, slug of the area name or the name itself.
  V.roomsFor = function (rooms, scope) {
    if (!scope) return rooms || [];
    return (rooms || []).filter(function (x) {
      return !!x && ((scope.key && (x.k === scope.key || slug(x.n) === scope.key)) || (scope.name && norm(x.n) === norm(scope.name)));
    });
  };
  V.model = function (states, variables, here) {
    var r = V.read(states), scope = V.scope(variables, here);
    var own = V.roomsFor(r.rooms, scope), H = window.casoraPopupHide;
    var rooms = H ? own.filter(function (x) { return !H.has(variables, x.k); }) : own;
    var mode = !scope ? 'house' : own.length ? 'room' : scope.outdoor ? 'outdoor' : 'empty';
    return { scope: scope, mode: mode, rooms: rooms, out: r.out, coach: r.coach, hidden: own.length - rooms.length };
  };
  /* 0 = gut, 1 = jetzt lüften, 2 = Fenster schließen */
  V.level = function (states, variables, here) {
    var rooms = V.model(states, variables, here).rooms;
    if (rooms.some(function (x) { return x.status === 'schliessen' || x.status === 'lange'; })) return 2;
    if (rooms.some(function (x) { return x.status === 'jetzt'; })) return 1;
    return 0;
  };
  V.color = function (states, variables, here) {
    var lv = V.level(states, variables, here);
    return lv === 2 ? 'var(--casora-color-orange, #FF9F0A)' : lv === 1 ? 'var(--casora-color-blue, #0A84FF)' : 'var(--casora-color-teal, #00C3D0)';
  };
  V.tile = function (states, variables, here) {
    var m = V.model(states, variables, here);
    if (m.mode === 'outdoor') return m.out.t != null ? fmt(m.out.t, 1) + ' ' + tU() : 'Außenluft';
    if (m.mode === 'empty') return 'Keine Sensoren';
    var cl = m.rooms.filter(function (x) { return x.status === 'schliessen' || x.status === 'lange'; });
    var now = m.rooms.filter(function (x) { return x.status === 'jetzt'; });
    /* Titel ist fest "Raumklima", Status = welcher Raum (was zu tun ist, zeigen Farbe + Popup).
       Priorität schließen > lüften > lüftet; ab 3 Räumen nur die Anzahl, sonst schrumpft casoraStateFit die Schrift. */
    var l = cl.length ? cl : now.length ? now : m.rooms.filter(function (x) { return x.status === 'lueftet'; });
    if (!l.length) return 'Luft gut';
    /* In a room its own status instead of its name (the name is the page title). */
    if (m.mode === 'room' && m.rooms.length === 1) return (ST[l[0].status] || ST.ok).t;
    return l.length <= 2 ? l.map(function (x) { return x.n; }).join(', ') : l.length + ' Räume';
  };
  // Studio list „Shown in the popup“: the rows this tile's popup collects (room = the Studio room's name).
  var register = function () {
    var H = window.casoraPopupHide;
    if (!H || (H.sources && H.sources.casora_vent)) return !!H;
    H.register('casora_vent', {
      entries: function (hass, variables, room) {
        var states = (hass && hass.states) || {}, r = V.read(states);
        var rooms = room && !HOME.test(room) ? V.roomsFor(r.rooms, fin({ name: room })) : r.rooms;
        return rooms.map(function (x) {
          return { id: x.k, name: x.n, sub: [(ST[x.status] || ST.ok).t, vals(x) || null].filter(Boolean).join(' · ') };
        });
      },
    });
    return true;
  };
  V.register = register;
  if (!register()) setTimeout(register, 1500);
  /* Messwerte der Zeile; was der Grund schon nennt (CO₂/Feuchte), nicht doppelt. */
  /* Temperaturen der Lüften-Auswertung kommen in der Einheit von HA (°C/°F). */
  var tU = function () {
    var ha = document.querySelector('home-assistant'), us = ha && ha.hass && ha.hass.config && ha.hass.config.unit_system;
    return (us && us.temperature) || '°C';
  };
  var vals = function (x) {
    var g = x.grund || '';
    return [x.rh != null && g.indexOf('Feuchte') < 0 ? fmt(x.rh) + ' %' : null,
      x.co2 != null && g.indexOf('CO₂') < 0 ? 'CO₂ ' + x.co2 + ' ppm' : null,
      x.t != null ? fmt(x.t, 1) + ' ' + tU() : null].filter(Boolean).join(' · ');
  };
  var coachHtml = function (s, room) {
    var T = (window._casoraUI && window._casoraUI.tokens) || { ink: '#fff', ink2: 'rgba(255,255,255,0.7)', ink3: 'rgba(255,255,255,0.45)', font: 'system-ui' };
    var a = (s && s.attributes) || {};
    var running = a.status === 'running', has = !!a.fazit;
    var ZT = { gut: ['Gut', 'var(--casora-popup-ui-good, #30D158)', 'rgba(48,209,88,0.16)'], beobachten: ['Beobachten', 'var(--casora-popup-ui-warn, #FF9F0A)', 'rgba(255,159,10,0.16)'], handeln: ['Handeln', 'var(--casora-popup-ui-bad, #FF453A)', 'rgba(255,69,58,0.16)'] };
    /* Raum-Coach (24.09.2026): im Raum-Popup nur die Zeile dieses Raums aus attributes.raeume. */
    var re = null;
    if (room) (a.raeume || []).forEach(function (x) { if (x && x.n === room) re = x; });
    var z = ZT[room ? (re && re.zustand) : a.zustand];
    var body;
    if (running) body = '<div style="font-size:15px;color:' + T.ink + ';">' + esc(window._casoraAiWait ? window._casoraAiWait('Claude wertet die letzte Woche aus …', s) : 'Claude wertet die letzte Woche aus …') + '</div>';
    else if (!has) body = '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink2 + ';white-space:normal;">Claude wertet einmal pro Woche (samstags 10 Uhr) Feuchte, CO₂ und Fensterzeiten aus und sagt, wo, wann und wie lange sich Lüften lohnt.</div>';
    else if (room && !re) body = '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink2 + ';white-space:normal;">Für ' + esc(room) + ' gibt es noch keine eigene Auswertung. „Neu auswerten“ erstellt sie für alle Räume.</div>';
    else if (room) body = (z ? '<div style="display:inline-flex;padding:5px 11px;border-radius:999px;background:' + z[2] + ';margin-bottom:10px;font-size:13px;font-weight:700;color:' + z[1] + ';">' + z[0] + '</div>' : '')
      + '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink + ';white-space:normal;">' + esc(re.fazit) + '</div>'
      + (re.tipp && !/^[\s\-–—.]*$/.test(re.tipp) ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:12px 0 3px;">Tipp</div>'
        + '<div style="font-size:13.5px;line-height:1.5;color:' + T.ink + ';white-space:normal;">' + esc(re.tipp) + '</div>' : '');
    else body = (z ? '<div style="display:inline-flex;padding:5px 11px;border-radius:999px;background:' + z[2] + ';margin-bottom:10px;font-size:13px;font-weight:700;color:' + z[1] + ';">' + z[0] + '</div>' : '')
      + '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink + ';white-space:normal;">' + esc(a.fazit) + '</div>'
      + ((a.erkenntnisse || []).length ? '<ul style="margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink2 + ';white-space:normal;">' + a.erkenntnisse.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '')
      + ((a.tipps || []).length ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:12px 0 3px;">Tipps</div>'
        + '<ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink + ';white-space:normal;">' + a.tipps.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '');
    var svc = ' data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_lueftungs_coach'))) + '"';
    var btn = running ? '' : '<span' + svc + ' style="display:inline-flex;cursor:pointer;font-size:14px;font-weight:600;padding:9px 14px;border-radius:999px;margin-top:14px;'
      + (has ? 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));' : 'color:#000;background:var(--casora-color-teal, #00C3D0);') + '">'
      + (has ? 'Neu auswerten' : 'Jetzt auswerten') + '</span>';
    /* Weich (01.10.2026): KI-Karte mit Etikett und rundem Knopf aus den Bausteinen. */
    var kc = window._casoraUI && window._casoraUI.kiCard && window._casoraUI.kiCard({
      title: 'Lüftungs-Coach' + (room ? ' · ' + room : ''), body: body,
      foot: has && !running && a.erstellt ? 'Auswertung der letzten 7 Tage · ' + ago(a.erstellt) : '',
      btnSvc: svc, btnText: running ? '' : (has ? 'Neu auswerten' : 'Jetzt auswerten'), primary: !has });
    if (kc) return kc;
    var ic = '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 16px;width:16px;height:16px;">'
      + '<ha-icon icon="mdi:creation" style="--mdc-icon-size:16px;width:16px;height:16px;display:flex;align-items:center;justify-content:center;line-height:0;color:var(--casora-color-teal, #00C3D0);"></ha-icon></span>';
    return '<div style="font-family:' + T.font + ';text-align:left;">'
      + '<div style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:16px 18px;'
      + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);">'
      + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 0 10px;display:flex;align-items:center;justify-content:flex-start;gap:6px;">'
      + ic + '<span style="flex:1 1 auto;text-align:left;">Lüftungs-Coach' + (room ? ' · ' + esc(room) : '') + '</span></div>'
      + body + (has && !running && a.erstellt ? '<div style="font-size:12px;color:' + T.ink3 + ';margin-top:10px;">Auswertung der letzten 7 Tage · ' + esc(ago(a.erstellt)) + '</div>' : '')
      + btn + '</div></div>';
  };

  // ── Verlauf (#202, owner 16.11.2026): temperature and humidity of one room over 24 h / 7 / 30 days ──────────
  // A section under the stage (richtlinien §7.1) with Casora's chart (casora-chart, as the chart tile 27-chart.js).
  // d03-09 (owner 26.11.2026): a Verlauf section shows a fixed 24 Std. (§7.2), no range switch; 7/30 days are on the
  // reading page. Temperature and humidity are two series with their own units: the chart's own switch picks one.
  // The room type's comfort range (casoraComfortBands) stands as two dotted lines. On Home a tap on a room row picks
  // the room; the choice holds for the session (not saved).
  var SEL = { room: null, span: '24h' }, PARTS = [];
  V.SEL = SEL;
  V.chartKey = function (k, span) { return 'casora_vent:' + k + '|' + span; };
  var unitOf = function (hass, id) { var st = hass && hass.states && hass.states[id]; return (st && st.attributes && st.attributes.unit_of_measurement) || ''; };
  // The room's sensors the rating reads, with the comfort range of its type (°F sensors in °F).
  V.series = function (x, hass) {
    hass = hass || haHass();
    if (!x || !hass) return [];
    var ids = V.sensorsOf(hass, x.k);
    var t = x.t != null ? nearest(hass, ids.t, x.t) : ids.t[0], h = x.rh != null ? nearest(hass, ids.rh, x.rh) : ids.rh[0];
    var B = window.casoraComfortBands;
    var b = typeof B === 'function' ? B(x.comfort && x.comfort.type ? { type: x.comfort.type } : { room: x.n || '', entity: h || t || undefined, hass: hass }) : null;
    var out = [];
    if (t) {
      var F = /F/i.test(unitOf(hass, t)), cv = function (c) { return F ? Math.round((c * 9 / 5 + 32) * 10) / 10 : c; };
      out.push({ entity: t, name: 'Temperatur', color: 'var(--casora-color-orange, #DE8A4E)', guides: b ? [cv(b.temp_ideal_min), cv(b.temp_ideal_max)] : null });
    }
    if (h) out.push({ entity: h, name: 'Luftfeuchtigkeit', color: 'var(--casora-color-blue, #5B8FC9)', guides: b ? [b.hum_ideal_min, b.hum_ideal_max] : null });
    return out;
  };
  /* Outdoor room (#235): its page had the stage only, no Verlauf and no lowest/highest. The lines are the house's
     outdoor sensors (aussen.t_id/rh_id of sensor.casora_lueften, the readings the stage shows) and every temperature
     sensor of the room's own HA area – a garden can have several. extra: sensors picked by hand on the tile (Studio
     „More outdoor sensors“, variables.outdoor_sensors), before the area's. One temperature: temperature and humidity
     like a room (the chart's switch). Several: the temperatures in one chart with a legend (at most four, richtlinien §7.1). */
  var OUT_TONES = ['var(--casora-color-orange, #DE8A4E)', 'c1', 'c3', 'c4'];
  var areaOf = function (hass, scope) {
    var A = (hass && hass.areas) || {};
    return Object.keys(A).filter(function (id) {
      var n = (A[id] || {}).name;
      return id === scope.key || slug(n) === scope.key || (!!scope.name && norm(n) === norm(scope.name));
    })[0] || null;
  };
  V.outSeries = function (scope, out, hass, extra) {
    hass = hass || haHass();
    if (!scope || !hass) return [];
    var S = hass.states || {}, o = out || {}, aid = areaOf(hass, scope), own = aid ? areaSensors(hass, aid) : { rh: [], t: [] };
    var uniq = function (l) { return l.filter(function (id, i) { return !!id && !!S[id] && l.indexOf(id) === i; }); };
    var dcOf = function (id) { return ((S[id] || {}).attributes || {}).device_class; };
    var ex = (Array.isArray(extra) ? extra : []).filter(function (id) { return typeof id === 'string'; });
    var exH = ex.filter(function (id) { return dcOf(id) === 'humidity'; }), exT = ex.filter(function (id) { return exH.indexOf(id) < 0; });
    var ts = uniq([o.t_id].concat(exT, own.t)).slice(0, 4), h = uniq([o.rh_id].concat(exH, own.rh))[0];
    var fn = function (id) { return String((window.casoraEntityName ? window.casoraEntityName.of(hass, id, (S[id].attributes || {}).friendly_name) : (S[id].attributes || {}).friendly_name) || id).trim(); };
    if (ts.length > 1) return ts.map(function (id, i) { return { entity: id, name: fn(id), color: OUT_TONES[i], unit: unitOf(hass, id), guides: null }; });
    var ser = [];
    if (ts[0]) ser.push({ entity: ts[0], name: 'Temperatur', color: OUT_TONES[0], unit: unitOf(hass, ts[0]), guides: null });
    if (h) ser.push({ entity: h, name: 'Luftfeuchtigkeit', color: 'var(--casora-color-blue, #5B8FC9)', unit: unitOf(hass, h), guides: null });
    return ser;
  };
  V.chartCfg = function (series, span) {
    var noEval = function (v) { return window.casoraNoEval ? window.casoraNoEval(v) : (typeof v === 'string' && /^\s*\[\[\[/.test(v) ? '\u200b' + v : v); };
    var cfg = { type: 'custom:casora-chart', kind: 'line', span: span, height: window.innerWidth <= 760 ? 130 : 150, readout: 'own', plate: false,
      source: span === '24h' ? 'history' : 'stats', bucket: span === '24h' ? '15min' : span === '7d' ? '6h' : '1d',
      series: series.map(function (x) { return { entity: x.entity, name: noEval(x.name), color: x.color, guides: Array.isArray(x.guides) ? x.guides.map(Number) : undefined }; }) };
    // Several sensors of one unit (an outdoor room's temperatures): one chart with a legend instead of the switch.
    if (series.length > 1 && series[0].unit && series.every(function (x) { return x.unit === series[0].unit; })) cfg.switch = false;
    return cfg;
  };
  // The room the chart shows: the one picked, else the first row with a sensor (the most urgent).
  var chartRoom = function (rooms, hass) {
    var ok = rooms.filter(function (x) { return V.series(x, hass).length; });
    return ok.filter(function (x) { return x.k === SEL.room; })[0] || ok[0] || null;
  };
  var remember = function (el) {
    PARTS = PARTS.filter(function (e) { return e && e.isConnected; });
    if (el && PARTS.indexOf(el) < 0) PARTS.push(el);
  };
  var redraw = function () {
    PARTS = PARTS.filter(function (e) { return e && e.isConnected; });
    PARTS.forEach(function (e) { try { if (window.casoraKick) window.casoraKick(e); } catch (er) { /* popup closed */ } });
  };
  // Tap on a room row. A finger tap counts on touchend (the popup's button-cards cancel the touch,
  // no click follows on a phone, as 27-chart.js #58); a touch that moved is scrolling.
  var vHit = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) {
      var n = p[i];
      if (n && n.hasAttribute && n.hasAttribute('data-casora-vroom')) return n;
    }
    return null;
  };
  var vTouch = null, vTouchAt = 0;
  V.pick = function (ev) {
    var n = vHit(ev);
    if (!n) return false;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.type === 'touchend') vTouchAt = Date.now();
    else if (Date.now() - vTouchAt < 700) return false;
    var rm = n.getAttribute('data-casora-vroom');
    if (rm) SEL.room = rm;
    if (window.casoraHaptic) window.casoraHaptic('selection');
    window._casoraSuppressDismiss = Date.now() + 600;
    redraw();
    return true;
  };
  if (document.addEventListener) {
    document.addEventListener('touchstart', function (ev) {
      var t = ev.touches && ev.touches.length === 1 && ev.touches[0];
      if (t && vHit(ev)) vTouch = { x: t.clientX, y: t.clientY, id: t.identifier };
      else if (!t || !vTouch || vTouch.id !== t.identifier) vTouch = null;
    }, { capture: true, passive: true });
    document.addEventListener('touchend', function (ev) {
      var s0 = vTouch, t = ev.changedTouches && ev.changedTouches[0];
      vTouch = null;
      if (!s0 || !t || Math.abs(t.clientX - s0.x) > 10 || Math.abs(t.clientY - s0.y) > 10) return;
      V.pick(ev);
    }, true);
    document.addEventListener('click', V.pick, true);
  }

  /* C (from V.popup, carried into the live cards): { hide: [area ids], scope: null | { key, name, outdoor } }.
     Without C (older callers) the house. */
  var modelOf = function (states, C) {
    var c = C || {};
    return V.model(states, { popup_hide: c.hide || [] }, c.scope === undefined ? null : c.scope);
  };
  V.sec = function (name, states, C, hass, el) {
    var UI = window._casoraUI; if (!UI) return '';
    /* Raumzeilen: Grund und Messwerte als eigene sub-Teile (UI.group rendert sie inline-block),
       damit die Messwerte in die nächste Zeile rutschen statt mit … abgeschnitten zu werden. */
    var m = modelOf(states, C), rooms = m.rooms, o = m.out, mode = m.mode;
    var avgAh = (function () { var l = rooms.filter(function (x) { return x.ah != null; }); return l.length ? l.reduce(function (s, x) { return s + x.ah; }, 0) / l.length : null; })();
    var helps = o.ah != null && avgAh != null ? o.ah < avgAh - 0.5 : null;
    var SF = !!(window._casoraHH && window._casoraHH.on());
    if (name === 'hero') {
      /* Outdoor room: the outdoor air is its own reading. Indoor room without sensors: say so, not the house. */
      if (mode === 'outdoor') {
        var ob = [o.t != null ? fmt(o.t, 1) + ' ' + tU() : null, o.rh != null ? fmt(o.rh) + ' %' : null].filter(Boolean).join(' · ');
        return UI.hero({ label: SF ? null : 'Außenluft', value: SF ? 'Außenluft' : (ob || '—'), sub: SF ? (ob || null) : null, center: true });
      }
      if (mode === 'empty') return UI.hero({ label: SF ? null : 'Raumluft', value: 'Keine Sensoren', sub: null, center: true });
      /* One room: its own status and reason („Lüftet · Fenster offen seit 12 Min.“), not the house words. */
      if (mode === 'room' && rooms.length === 1) {
        var r1 = rooms[0], st1 = ST[r1.status] || ST.ok, o1 = off(r1);
        return UI.hero({ label: SF ? null : 'Raumluft', value: o1 ? r1.comfort.word : r1.status === 'ok' ? (SF ? 'Raumluft gut' : 'Gut') : st1.t, sub: r1.grund || null,
          subTone: o1 ? r1.comfort.tone : st1.tone === 'accent' ? null : st1.tone, center: true });
      }
      var lv = V.level(states, { popup_hide: (C && C.hide) || [] }, m.scope);
      var need = rooms.filter(function (x) { return x.status === 'jetzt' || x.status === 'schliessen' || x.status === 'lange'; });
      // #202: no airing need, but a room is off by its type („Warm“, „Zu feucht“): no blanket „Gut“.
      var odd = lv ? [] : rooms.filter(function (x) { return off(x) || x.status === 'feucht'; });
      var value = lv === 2 ? 'Schließen' : lv === 1 ? 'Lüften' : odd.length ? 'Lüften nicht nötig' : 'Gut';
      /* One room: its reason instead of its own name. */
      var named = need.length ? need : odd;
      var sub = named.length ? (mode === 'room' && rooms.length === 1 ? (named[0].grund || null) : named.length <= 2 ? named.map(function (x) { return x.n; }).join(', ') : named.length + ' Räume')
        : (helps === true ? 'Außenluft ist trockener' : helps === false ? 'Außenluft ist feuchter' : null);
      /* Kurz halten: die Hero-Unterzeile bricht nicht um und wird auf dem Handy sonst beidseitig abgeschnitten.
         "Feuchter draußen" ist kein Grün-Zustand → neutral. */
      /* Weich (Entschlacken): „Raumluft gut“ als eine Aussage, ohne Etikett darüber. */
      if (SF) value = lv === 2 ? 'Fenster schließen' : lv === 1 ? 'Lüften empfohlen' : odd.length ? 'Lüften nicht nötig' : 'Raumluft gut';
      return UI.hero({ label: SF ? null : 'Raumluft', value: value, sub: sub, subTone: lv || odd.length ? 'warn' : helps === false ? null : 'good', center: true });
    }
    // Popup v3 stage S7 (richtlinien §4): the hero's statement as the sentence, outdoor air and the airing time as facts.
    if (name === 'stage') {
      var f7 = [];
      if (o.t != null) f7.push({ label: 'Außentemperatur', value: fmt(o.t, 1) + ' ' + tU() });
      if (o.rh != null) f7.push({ label: 'Luftfeuchtigkeit', value: fmt(o.rh) + ' %' });
      var z7 = mode !== 'outdoor' && rooms[0] && rooms[0].ziel_min;
      if (z7) f7.push({ label: 'Stoßlüften', value: 'ca. ' + z7 + ' Min.' });
      if (mode === 'outdoor') return UI.stage('status', { tone: o.pm25 >= 35 ? 'bad' : 'good', icon: 'mdi:weather-windy', text: 'Außenluft', facts: f7 });
      if (mode === 'empty') return UI.stage('status', { tone: 'off', icon: 'mdi:home-thermometer-outline', text: 'Keine Sensoren', facts: f7 });
      var lv7 = V.level(states, { popup_hide: (C && C.hide) || [] }, m.scope);
      var t7, st7 = null;
      // #202: a room off by its type speaks with its comfort word (one room) or keeps the house from „Raumluft gut“.
      var odd7 = lv7 ? [] : rooms.filter(function (x) { return off(x) || x.status === 'feucht'; });
      if (mode === 'room' && rooms.length === 1) {
        st7 = off(rooms[0]) ? { tone: rooms[0].comfort.tone } : ST[rooms[0].status] || ST.ok;
        t7 = off(rooms[0]) ? rooms[0].comfort.word : rooms[0].status === 'ok' ? 'Raumluft gut' : st7.t;
      } else t7 = lv7 === 2 ? 'Fenster schließen' : lv7 === 1 ? 'Lüften empfohlen' : odd7.length ? 'Lüften nicht nötig' : 'Raumluft gut';
      var tone7 = st7 ? (st7.tone === 'bad' ? 'bad' : st7.tone === 'warn' ? 'warn' : 'good') : lv7 || odd7.length ? 'warn' : 'good';
      // Dial (richtlinien §4.8): one segment per room in its coach colour (#202: a room off by comfort in its colour).
      var segs7 = rooms.length > 1 ? rooms.map(function (x) {
        var sx = off(x) ? { tone: x.comfort.tone } : ST[x.status] || ST.ok;
        return { ok: x.status === 'ok' && !off(x), tone: sx.tone === 'bad' ? 'bad' : sx.tone === 'warn' ? 'warn' : 'good', label: x.n || x.name || '' };
      }) : null;
      return UI.stage('status', { tone: tone7, icon: lv7 === 2 ? 'mdi:window-closed-variant' : lv7 === 1 ? 'mdi:window-open-variant' : 'mdi:home-thermometer-outline',
        text: t7, facts: f7, segs: segs7 });
    }
    if (name === 'rooms') {
      // #202: with the Verlauf (several rooms) a row picks the chart's room; the picked one is lit.
      var pickable = !!(C && C.chart) && mode === 'house' && rooms.length > 1, cur = pickable ? chartRoom(rooms, hass) : null;
      if (pickable) remember(el);
      var rows = rooms.map(function (x) {
        var st = ST[x.status] || ST.ok;
        var icon = x.fenster ? 'mdi:window-open-variant' : x.fenster === false ? 'mdi:window-closed-variant' : 'mdi:home-thermometer-outline';
        var tone = st.tone || 'rgba(255,255,255,0.18)';
        // „Lange offen“ says the window is open: the reason keeps only since when, one line with the values (detail round #17:
        // „Fenster offen seit 27 Tagen · Schließen?“ cut off above the values, beside „Lange offen“).
        var g = x.grund || null;
        if (x.status === 'lange' && g) g = String(g).replace(/\s*·\s*Schließen\?$/, '').replace(/^Fenster offen\s+/, '') || null;
        var sb = [g, vals(x) || null].filter(Boolean);
        // #202: no airing need → the room type's word („Optimal“, „Etwas trocken“, „Warm“) in its tone; outdoor type: no word
        // („Optimal“ instead of „Gut“ when both fit: reporter's wish, owner OK 16.11.2026).
        var cw = x.status === 'ok' && x.comfort ? x.comfort : null;
        return { id: x.k, icon: icon, iconTone: tone, label: x.n, sub: x.status === 'lange' ? sb.join(' · ') : sb,
          value: cw ? (cw.none ? null : cw.word) : st.t, valueTone: cw ? cw.tone || null : st.tone === 'accent' ? null : st.tone,
          /* Weich: Raum mit Handlungsbedarf (lüften, schließen, zu feucht) oder der gerade lüftet als aktive Zeile. */
          active: ['schliessen', 'lange', 'jetzt', 'feucht', 'lueftet'].indexOf(x.status) > -1,
          entity: pickable && V.series(x, hass).length ? x.k : undefined, noChev: true, selected: !!cur && cur.k === x.k };
      });
      if (!rows.length) return '';
      var gh = UI.group(rows, mode === 'room' ? 'Raumluft' : 'Räume');
      // The row's tap target (data-casora-mi of UI.group) becomes the room pick, not HA's more-info.
      return pickable && typeof gh === 'string' ? gh.replace(/data-casora-mi="/g, 'data-casora-vroom="') : gh;
    }
    if (name === 'chart') {
      if (mode !== 'house' && mode !== 'room' && mode !== 'outdoor') return '';
      var cr = mode === 'outdoor' ? { k: 'out:' + m.scope.key, n: m.scope.name } : chartRoom(rooms, hass);
      var ser = mode === 'outdoor' ? V.outSeries(m.scope, o, hass, C && C.extra) : cr ? V.series(cr, hass) : [];
      if (!ser.length || !window._hpPlantCfg) return '';
      var key = V.chartKey(cr.k, SEL.span);
      window._hpPlantCfg[key] = V.chartCfg(ser, SEL.span);
      if (window._hpPlantMeta) window._hpPlantMeta[key] = [ser[0].name, SEL.span, ser[0].color];
      if (el) { remember(el); if (window._hpStageChart) window._hpStageChart(el, key); }
      var title = mode === 'house' && rooms.length > 1 ? 'Verlauf · ' + cr.n : 'Verlauf';
      return '<div style="font-family:var(--primary-font-family, system-ui);text-align:left;background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));'
        + 'border-radius:var(--casora-popup-row-radius, 20px);padding:16px;box-shadow:var(--casora-popup-plate-shadow, none);'
        + 'backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);">'
        + '<div style="font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);'
        + 'text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));padding:0 2px;">'
        + esc(title) + '</div>'
        + '<div class="hp-chart-slot" style="min-height:' + (window.innerWidth <= 760 ? 170 : 190) + 'px;margin:8px 0 0;pointer-events:auto;"></div></div>';
    }
    // #235: lowest and highest of the outdoor room's temperatures over the Verlauf's range (the chart tile's statistics).
    if (name === 'minmax') {
      var CC = window._casoraChartCard;
      if (mode !== 'outdoor' || !CC || !CC.stats) return '';
      var hs = hass || haHass();
      var tl = V.outSeries(m.scope, o, hs, C && C.extra).filter(function (x) { return (((hs.states || {})[x.entity] || {}).attributes || {}).device_class === 'temperature'; });
      if (!tl.length) return '';
      remember(el);
      var headT = { '24h': 'Letzte 24 Std.', '7d': 'Letzte 7 Tage', '30d': 'Letzte 30 Tage' }[SEL.span], now = Date.now(), rowsM = [], wait = false;
      tl.forEach(function (x) {
        var d = CC.stats(hs, x.entity, SEL.span, el), who = tl.length > 1 ? x.name : null;
        if (d == null) { wait = true; return; }
        var when = function (p) { return [who, CC.at ? CC.at(p.t, SEL.span, now) : null].filter(Boolean); };
        if (d.max) rowsM.push({ icon: 'mdi:arrow-up-bold-outline', iconTone: 'bad', label: 'Höchster Wert', sub: when(d.max), value: CC.fmt(hs, x.entity, d.max.v) });
        if (d.min) rowsM.push({ icon: 'mdi:arrow-down-bold-outline', iconTone: 'accent', label: 'Tiefster Wert', sub: when(d.min), value: CC.fmt(hs, x.entity, d.min.v) });
      });
      if (!rowsM.length) return wait ? UI.group([{ icon: 'mdi:timer-sand', label: 'Wird geladen …' }], headT) : '';
      return UI.group(rowsM, headT);
    }
    if (name === 'empty') {
      /* DP-09: a hint row instead of an empty sheet – and never the other rooms (issue #54). */
      return UI.group([{ icon: 'mdi:home-thermometer-outline', iconTone: 'rgba(255,255,255,0.18)', label: 'Keine Klimasensoren in diesem Raum',
        sub: 'Ein Feuchte- oder CO₂-Sensor im Raum genügt' }], 'Raumluft');
    }
    if (name === 'out') {
      var rows2 = [];
      if (o.t != null) rows2.push({ icon: 'mdi:thermometer', iconTone: 'rgba(255,255,255,0.18)', label: 'Temperatur', value: fmt(o.t, 1) + ' ' + tU() });
      /* Weich (Entschlacken): ohne absolute Feuchte (g/m³); „hilft nicht“ nur, wenn es zutrifft. */
      var SFv = SF;
      // v3: temperature, humidity and the airing time stand in the stage.
      var v3o = !!(UI.v3 && UI.v3() && UI.stage);
      if (v3o) rows2 = [];
      if (v3o) { /* stage */ } else if (o.rh != null && (SFv || mode === 'outdoor')) rows2.push({ icon: 'mdi:water-percent', iconTone: 'rgba(255,255,255,0.18)', label: 'Luftfeuchtigkeit', value: fmt(o.rh) + ' %' });
      else if (o.rh != null) rows2.push({ icon: 'mdi:water-percent', iconTone: 'rgba(255,255,255,0.18)', label: 'Luftfeuchtigkeit', sub: o.ah != null ? [fmt(o.ah, 1) + ' g/m³ absolut'].concat(avgAh != null ? ['drinnen Ø ' + fmt(avgAh, 1)] : []) : null, value: fmt(o.rh) + ' %' });
      if (o.pm25 != null) rows2.push({ icon: 'mdi:blur', iconTone: o.pm25 >= 35 ? 'bad' : 'rgba(255,255,255,0.18)', label: 'Feinstaub PM2.5', value: fmt(o.pm25) + ' µg/m³', valueTone: o.pm25 >= 35 ? 'bad' : null });
      /* Outdoors there is no room to air: no airing timer, no „helps against humidity“. */
      if (mode !== 'outdoor') {
        var ziel = (rooms[0] && rooms[0].ziel_min) || null;
        if (ziel && !v3o) rows2.push({ icon: 'mdi:timer-outline', iconTone: 'accent', label: 'Stoßlüften', sub: 'Fenster weit auf, nach Außentemperatur', value: 'ca. ' + ziel + ' Min.' });
        if (helps != null && !(SFv && helps)) rows2.push({ icon: helps ? 'mdi:check-circle' : 'mdi:close-circle', iconTone: helps ? 'good' : 'warn', label: helps ? 'Lüften hilft gegen Feuchte' : 'Lüften hilft nicht gegen Feuchte', sub: helps ? 'Außenluft ist trockener' : 'Außenluft enthält mehr Wasser' });
      }
      return rows2.length ? UI.group(rows2, 'Außenluft') : '';
    }
    /* Coach: the house on Home, the room's own evaluation on a room page; nothing outdoors or without sensors. */
    if (name === 'coach') return mode === 'house' ? coachHtml(m.coach) : mode === 'room' && rooms.length === 1 ? coachHtml(m.coach, rooms[0].n) : '';
    return '';
  };

  /* Coach auch im Klima-Popup der Home-Badges (Temperatur/Feuchte/Luftqualität):
     casora_climate_popup setzt <div class="casora-vent-coach"> (seit 24.09. Zuhause UND Räume; früher nicht in
     Raum-Popups); solange ein Popup offen ist, hier live nachführen. */
  V.ROOMS = ['Wohnzimmer', 'Küche', 'Büro', 'Schlafzimmer', 'Badezimmer', 'Flur', 'Waschküche', 'Terrasse'];
  // Is this popup title a room of the dashboard? The dashboard's room names (any language), the rooms the coach
  // evaluated, and the old fixed list as fallback. Issue #54: a room not in the fixed list („Garten“) got the
  // house coach with every indoor room in it.
  V.isRoom = function (name, states) {
    var rn = String(name || '').trim();
    if (!rn || HOME.test(rn)) return false;
    var names = [];
    try { names = (typeof window._casoraRoomNames === 'function' && window._casoraRoomNames()) || []; } catch (e) { names = []; }
    var coach = states && states[COACH], raeume = (coach && coach.attributes && coach.attributes.raeume) || [];
    return names.indexOf(rn) >= 0 || V.ROOMS.indexOf(rn) >= 0 || raeume.some(function (x) { return x && x.n === rn; });
  };
  V.climateSlot = function (roomName, states) {
    /* 24.09.2026: Coach auch in den Raum-Klima-Popups – dort die Auswertung dieses Raums, im Zuhause-Popup die Hausauswertung. */
    var rn = String(roomName || '');
    if (V.isRoom(rn, states)) return '<div class="casora-vent-coach" data-room="' + esc(rn) + '">' + coachHtml(states[COACH], rn) + '</div>';
    return '<div class="casora-vent-coach">' + coachHtml(states[COACH]) + '</div>';
  };
  var deep = function (root, sel, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, sel, out); });
    return out;
  };
  setInterval(function () {
    var P = window.casoraPopup, el = P && P.shown;
    if (!el || !el.isConnected) return;
    var ha = document.querySelector('home-assistant'); var hass = ha && ha.hass; if (!hass) return;
    var s = hass.states[COACH]; if (!s) return;
    var key = s.attributes.status + '|' + s.attributes.erstellt + '|' + s.last_updated + '|' + Math.floor(Date.now() / 60000);
    deep(el.shadowRoot || el, '.casora-vent-coach', []).forEach(function (box) {
      if (box._k === undefined) { box._k = key; return; }
      if (box._k !== key) { box._k = key; box.innerHTML = (window.casoraTr || function (x) { return x; })(coachHtml(s, box.getAttribute('data-room') || undefined)); }
    });
  }, 1000);

  V.popup = function (entity, variables, states) {
    if (!window._casoraUI) return { type: 'vertical-stack', cards: [] };
    /* Ohne feste Entität: der Lüften-Sensor ist der Anker (sonst leeres Popup). */
    if (!entity || !entity.entity_id) entity = { entity_id: V.sensor(states) };
    var watch = [V.sensor(states), COACH];
    /* Issue #54: the room scope and the hidden rows travel with every live card as C – evaluated once here,
       where the page (view, phone filter) is the one the tile sits on. */
    var H = window.casoraPopupHide, m = V.model(states, variables);
    var C = { hide: H ? H.list(variables) : [], scope: m.scope };
    // #235: sensors picked by hand for an outdoor room's chart.
    var xs = variables && Array.isArray(variables.outdoor_sensors) ? variables.outdoor_sensors.filter(function (id) { return typeof id === 'string' && !!id; }) : [];
    if (xs.length) C.extra = xs;
    var sec = function (n) { return '[[[ return window._casoraVent ? window._casoraVent.sec(' + JSON.stringify(n) + ', states, ' + JSON.stringify(C) + ') : ""; ]]]'; };
    /* Columns by mode: house and room left rooms, right outdoor air + coach; outdoor only the air; without sensors the hint. */
    /* Popup v3 (richtlinien §4 S7): the status stage on top of the left column, the same sections below (soft kit layout). */
    var K = window._casoraSoftKit, UIv = window._casoraUI;
    if (K && K.layout && UIv.v3 && UIv.v3() && UIv.stage) {
      // #202: the Verlauf under the stage; it watches nothing (a redraw would drop the chart), picks redraw it (V.pick).
      // #235: an outdoor room too, with its own sensors.
      C.chart = !!(window._hpPlantCfg && (m.mode === 'house' || m.mode === 'room' || m.mode === 'outdoor'));
      var cardOf = function (n) { return { card: K.secCard(n === 'chart' ? [] : watch, 'return window._casoraVent ? window._casoraVent.sec(' + JSON.stringify(n) + ', states, ' + JSON.stringify(C) + ', hass, this) : "";', states) }; };
      var fv = { stage: cardOf('stage') };
      var Lv = m.mode === 'outdoor' ? ['out'] : m.mode === 'empty' ? ['empty'] : ['rooms'];
      if (C.chart && V.sec('chart', states, C)) Lv = ['chart'].concat(Lv);
      var Rv = m.mode === 'outdoor' ? ['minmax'] : m.mode === 'empty' ? [] : ['out', 'coach'];
      // Sections that are empty now (no fine dust, no coach) stay out, as in the old columns.
      Rv = Rv.filter(function (n) { return !!V.sec(n, states, C); });
      Lv.concat(Rv).forEach(function (n) { fv[n] = cardOf(n); });
      return K.layout({ fields: fv, top: [], stage: 'stage', left: Lv, right: Rv });
    }
    var sp = m.mode === 'outdoor' ? { left: ['out'], right: [] } : m.mode === 'empty' ? { left: ['empty'], right: [] }
      : (window._casoraSplit ? window._casoraSplit('vent', ['rooms'], ['out', 'coach']) : { left: ['rooms'], right: ['out', 'coach'] });
    var oneCol = !sp.right.length;
    var colStyle = ':host { display: block; } ha-card { background: transparent !important; border: none !important;'
      + ' border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important;'
      + ' -webkit-backdrop-filter: none !important; padding: 0 !important; cursor: default !important; overflow: visible !important; }'
      + ' ha-card.disabled { pointer-events: auto !important; } ha-ripple { display: none !important; }'
      + ' #container { background: transparent !important; }';
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }', 'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
    ].join('\n');
    var makeCol = function (keys) {
      var cf = {}, cs = {};
      keys.forEach(function (k) { cf[k] = sec(k); cs[k] = [{ 'justify-self': 'stretch' }]; });
      return {
        type: 'custom:button-card', entity: entity.entity_id, triggers_update: watch,
        tap_action: { action: 'none' }, show_icon: false, show_name: false, show_label: false, show_state: false,
        card_mod: { style: colStyle }, extra_styles: window._casoraColGap ? window._casoraColGap(keys) : '',
        styles: {
          card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0' }],
          grid: [{ 'grid-template-areas': keys.map(function (k) { return '"' + k + '"'; }).join(' ') }, { 'grid-template-columns': 'minmax(0, 1fr)' },
                 { 'row-gap': '0' }, { 'align-content': 'start' }],
          custom_fields: cs,
        },
        custom_fields: cf,
      };
    };
    return {
      type: 'custom:button-card', entity: entity.entity_id, triggers_update: watch,
      card_mod: { style: wrapperStyle + '\nha-card.disabled { pointer-events: auto !important; }' },
      extra_styles: oneCol ? '' : '@media (min-width: 761px) { #container { grid-template-areas: "hero hero" "left right" !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, 20px) !important; } }',
      tap_action: { action: 'none' }, show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': oneCol ? '"hero" "left"' : '"hero" "left" "right"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: { hero: [{ 'justify-self': 'stretch' }], left: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }], right: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }] },
      },
      custom_fields: oneCol ? { hero: sec('hero'), left: { card: makeCol(sp.left) } }
        : { hero: sec('hero'), left: { card: makeCol(sp.left) }, right: { card: makeCol(sp.right) } },
    };
  };
})();

// ── Popup-Standard-Layout (24.09.2026) ─────────────────────────────────────
// Einheitlicher Aufbau aller Casora-Popups (Vorgabe): ab 761 px oben
// Hero mittig (+ optional Modus-Tasten), dann Diagramm/Kamera volle Breite,
// darunter zwei Spalten – links Bedienung, rechts Infos. Schmal einspaltig in
// derselben Reihenfolge. Nimmt die fertige ui-Karte eines Popups (button-card
// mit custom_fields) und ordnet deren Felder nur neu an:
//   window._casoraStdLayout(uiCard, { top: ['hero'], full: ['chart'], left: [...], right: [...] })
// Nicht zugeordnete Felder landen rechts. Hat nur eine Seite Inhalt, wird sie
// auf beide Spalten verteilt (balance), damit nichts halb leer wirkt.
window._casoraStdLayout = function (ui, o) {
  o = o || {};
  var f = ui.custom_fields || {}, st = (ui.styles && ui.styles.custom_fields) || {};
  var has = function (k) { return f[k] !== undefined && f[k] !== null && f[k] !== ''; };
  var top = (o.top || ['hero']).filter(has), full = (o.full || []).filter(has);
  var L = (o.left || []).filter(has), R = (o.right || []).filter(has);
  Object.keys(f).forEach(function (k) { if (has(k) && top.indexOf(k) < 0 && full.indexOf(k) < 0 && L.indexOf(k) < 0 && R.indexOf(k) < 0) R.push(k); });
  /* o.single: alles unter dem Hero in EINER mittigen Spalte (z. B. einzelne Jalousie, 24.09.). */
  if (o.single) { L = L.concat(R); R = []; }
  if (!o.single && o.balance !== false && !L.length && R.length > 1) { L = R.slice(0, Math.ceil(R.length / 2)); R = R.slice(L.length); }
  if (!o.single && o.balance !== false && !R.length && L.length > 1) { R = L.slice(Math.ceil(L.length / 2)); L = L.slice(0, L.length - R.length); }
  /* Spalten nach gemessener Höhe ausgleichen (25.09.2026). */
  var CB = window._casoraUI && window._casoraUI.colBalance, bal = null;
  if (!CB && !o.single && L.length && R.length && window._casoraSplit) { var sp0 = window._casoraSplit(o.id || ('std:' + L.concat(R).join(',')), L, R, { pinRight: o.pinRight }); L = sp0.left; R = sp0.right; }
  /* Column balance (casora-core colBalance, owner 02.11.2026): from the measured heights the right column's first
     sections continue under the left ones (rule A), or a short right column joins the left one (rule B, one column). */
  if (!o.single && L.length && R.length && CB && !o.noBalance) {
    bal = { id: CB.id('std', f, L.join(',') + '|' + R.join(','), ui.entity), head: L.slice(), items: R.slice() };
    var plan = CB.split(bal.id, R.length);
    bal.k = plan.k; bal.one = plan.one;
    if (plan.one) { L = L.concat(R); R = []; }
    else if (plan.k) { L = L.concat(R.slice(0, plan.k)); R = R.slice(plan.k); }
  }
  var pick = function (src, keys) { var r = {}; keys.forEach(function (k) { if (src[k] !== undefined) r[k] = src[k]; }); return r; };
  var colStyle = ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }'
    + '\nha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; will-change: auto !important; pointer-events: auto !important; }'
    + '\nha-card::before, ha-card::after, #container::before, #container::after { display: none !important; }'
    + '\nha-card:hover { box-shadow: none !important; }\nha-ripple { display: none !important; }';
  var col = function (keys) {
    var cs = pick(st, keys);
    keys.forEach(function (k) { if (!cs[k]) cs[k] = [{ 'justify-self': 'stretch' }]; });
    return {
      type: 'custom:button-card', entity: ui.entity, triggers_update: ui.triggers_update, variables: ui.variables,
      tap_action: { action: 'none' }, hold_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      card_mod: { style: colStyle },
      extra_styles: (window._casoraColGap ? window._casoraColGap(keys) : '') + (ui.extra_styles_col || ''),
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0' }],
        grid: [{ 'grid-template-areas': keys.map(function (k) { return '"' + k + '"'; }).join(' ') },
               { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'row-gap': '0' }, { 'align-content': 'start' }],
        custom_fields: cs,
      },
      custom_fields: pick(f, keys),
    };
  };
  var outF = {}, outS = {}, narrow = [], wide = [];
  var center = o.center || [];
  top.concat(full).forEach(function (k) {
    outF[k] = f[k];
    outS[k] = center.indexOf(k) > -1 ? [{ 'justify-self': 'center' }] : (st[k] || [{ 'justify-self': 'stretch' }]);
    narrow.push('"' + k + '"'); wide.push('"' + k + ' ' + k + '"');
  });
  var colS = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }, { 'min-width': '0' }];
  /* Nur eine Seite mit genau einem Block (z. B. eine einzelne Liste): mittig mit Lesebreite statt auf 900 px gezogen. */
  /* Ein Raster (01.10.2026): steht darüber ein Block in voller Breite (Diagramm), nimmt die
     Spalte dieselbe Breite – keine schmalere Mittelspalte unter einem breiten Diagramm. */
  if ((o.single || (L.length + R.length) === 1) && !full.length) colS = [{ 'justify-self': 'center' }, { 'align-self': 'start' }, { width: '100%' }, { 'max-width': '560px' }, { 'min-width': '0' }];
  if (L.length) { outF.left = { card: col(L) }; outS.left = colS; narrow.push('"left"'); }
  if (R.length) { outF.right = { card: col(R) }; outS.right = colS; narrow.push('"right"'); }
  if (L.length || R.length) wide.push('"' + (L.length ? 'left' : 'right') + ' ' + (R.length ? 'right' : 'left') + '"');
  var styles = Object.assign({}, ui.styles || {});
  styles.grid = [{ 'grid-template-areas': narrow.join(' ') }, { 'grid-template-columns': 'minmax(0, 1fr)' },
                 { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }, { 'align-items': 'start' }];
  styles.custom_fields = outS;
  var out = Object.assign({}, ui, { styles: styles, custom_fields: outF });
  /* Weich (01.10.2026): Spalten wie im Entwurf etwas weiter auseinander. */
  var cGap = (window._casoraSoft && window._casoraSoft()) ? 26 : 20;
  out.extra_styles = (ui.extra_styles || '') + ' @media (min-width: 761px) { #container { grid-template-areas: ' + wide.join(' ')
    + ' !important; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, ' + cGap + 'px) !important; } }'
    /* Rule 12 (symmetry): both columns start at the same height – casora-core aligns the marked pair. */
    + (L.length && R.length && window._casoraUI && window._casoraUI.colsMark ? window._casoraUI.colsMark('left', 'right') : '');
  if (bal) {
    // Rule B: one column is 552 wide (casora-core reads casora_cols, also on the only card of a vertical stack).
    if (bal.one) { out.casora_cols = 1; out.casora_bal_one = true; }
    out.extra_styles += CB.reg(bal.id, { k: bal.k, one: bal.one, head: bal.head, items: bal.items, cols: ['left', 'right'], cfg: out,
      rebuild: function () { return window._casoraStdLayout(ui, o); } });
  }
  return out;
};
// Nur ab 761 px umbauen – Mobile behält seinen eigenen einspaltigen Aufbau unverändert.
window._casoraStd = function (ui, o) {
  return (typeof window !== 'undefined' && window.innerWidth > 760 && window._casoraStdLayout) ? window._casoraStdLayout(ui, o) : ui;
};

// ── Popup-Standard: Abschnittsüberschriften (24.09.2026) ────────────────────
// In INFO-Popups (ohne Fläche, einzelne Glasplatten) steht die
// Überschrift IN der Karte wie beim Netzwerk; in BEDIEN-Popups (Sheet) DARÜBER.
// Der Inhalt wird oft schon beim Antippen gebaut, bevor das Popup offen ist –
// deshalb liefert UI.group beide Varianten, und der Popup-Stil schaltet per
// CSS-Variable um: Info-popup_styles setzen --casora-lbl-in: block und
// --casora-lbl-out: none; ohne Angabe (Sheets) bleibt die Überschrift außen.
// Unverändert: Gruppen mit Kopf-Aktion (labelAction) und explizitem labelInside.
(function () {
  var wrap = function () {
    var UI = window._casoraUI;
    if (!UI || UI._casoraLabelInside) return;
    var orig = UI.group, T = UI.tokens || {};
    var IN = '<div style="padding:var(--casora-popup-row-pad-y, 8px)';
    UI.group = function (rows, label, labelAction, opts) {
      if (!label || (labelAction && labelAction.text) || (opts && opts.labelInside !== undefined)) {
        return orig.call(this, rows, label, labelAction, opts);
      }
      var html = orig.call(this, rows, label, null, Object.assign({}, opts || {}, { labelInside: true }));
      var k = html.indexOf(IN);
      if (k < 0) return orig.call(this, rows, label, labelAction, opts);
      html = html.slice(0, k) + '<div style="display:var(--casora-lbl-in, none);' + html.slice(k + 12);
      var esc = UI.esc || window.casoraEsc;
      return '<div style="display:var(--casora-lbl-out, flex);align-items:baseline;justify-content:space-between;gap:12px;padding:0 4px 8px;">'
        + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + (T.ink || '#fff') + ');">' + esc(label) + '</div></div>' + html;
    };
    UI._casoraLabelInside = true;
  };
  wrap();
  setInterval(wrap, 1500);
})();

// ── Apple Music öffnen (Medien-Popups, 24.09.2026) ───────────────────────────
// Zeile mit data-casora-music="1" in der Einstellungen-Karte. Inline-Handler kommen im
// Popup nicht an (Popup fängt Klicks in der Capture-Phase ab) – daher eigene
// Capture-Listener auf window wie beim Release-Notes-Link (touchend ohne Wischen + click).
// iPhone/iPad (auch HA-App): music:// öffnet die Musik-App; sonst music.apple.com.
(function () {
  if (window._casoraMusicBound) return;
  window._casoraMusicBound = true;
  var find = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) { var n = p[i]; if (n && n.getAttribute && n.getAttribute('data-casora-music')) return n; }
    return null;
  };
  var open = function () {
    var ua = navigator.userAgent || '';
    var ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /Home ?Assistant\/iOS/i.test(ua);
    /* HA-iOS-App blockiert location.href auf fremde Schemata, reicht window.open-Ziele aber an iOS weiter.
       Fallback: klappt der Sprung nicht (Seite bleibt sichtbar), nach 1,2 s zusätzlich location.href. */
    if (ios) {
      var w = null; try { w = window.open('music://', '_blank'); } catch (e) {}
      setTimeout(function () { if (!document.hidden && !w) { try { window.location.href = 'music://'; } catch (e) {} } }, 1200);
    } else if (/Macintosh|Mac OS X/i.test(ua)) {
      /* Mac: music:// öffnet die Musik-App direkt (Browser fragt beim ersten Mal nach). */
      window.location.href = 'music://';
    } else window.open('https://music.apple.com/', '_blank', 'noopener');
  };
  var st = null, last = 0;
  window.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; st = t ? { x: t.clientX, y: t.clientY } : null; }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    if (!find(ev)) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (st && t && (Math.abs(t.clientX - st.x) > 10 || Math.abs(t.clientY - st.y) > 10)) return;
    last = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); if (window.casoraHaptic) window.casoraHaptic('light'); open();
  }, true);
  window.addEventListener('click', function (ev) {
    if (!find(ev)) return;
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - last < 700) return;
    if (window.casoraHaptic) window.casoraHaptic('light');
    open();
  }, true);
})();

// ── Diagramm mit mehreren Messgrößen zum Umschalten (Wetter, 24.09.2026; 1.2) ────
// _hpMulti.build(key, [[eid, kurzname], …], sel) legt unter key ein casora-chart an, das
// genau eine Messgröße zeigt – keine zweite, unsichtbare y-Achse mehr. Pillen mit
// data-hp-multi="key|eid" + _hpMultiTap wählen die Messgröße.
window._hpMulti = window._hpMulti || { sel: {}, names: {} };
window._hpMulti.build = function (key, list, sel) {
  var M = window._hpMulti, C = window._hpPlantCfg || {};
  list = list.filter(function (m) { return C[m[0]]; });
  if (!list.length) return null;
  M.names[key] = list;
  if (sel) M.sel[key] = sel.slice(0, 1);
  var on = (M.sel[key] || []).filter(function (e) { return C[e]; });
  if (!on.length) on = [list[0][0]];
  M.sel[key] = [on[0]];
  var base = JSON.parse(JSON.stringify(C[on[0]]));
  window._hpPlantMeta[key] = ((window._hpPlantMeta || {})[on[0]] || ['', '48h']).slice();
  C[key] = base;
  return base;
};
window._hpMultiTap = function (ev, kind) {
  if (kind === 's') { var t0 = ev.touches && ev.touches[0]; window._hpMy = t0 ? t0.clientY : 0; window._hpMx = t0 ? t0.clientX : 0; return; }
  if (kind === 't') {
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientY - (window._hpMy || 0)) > 10 || Math.abs(t.clientX - (window._hpMx || 0)) > 10)) return;
    window._hpMT = Date.now();
  } else if (Date.now() - (window._hpMT || 0) < 700) return;
  var p = (ev.composedPath && ev.composedPath()) || [ev.target], pill = null;
  for (var i = 0; i < p.length; i++) { if (p[i] && p[i].dataset && p[i].dataset.hpMulti) { pill = p[i]; break; } }
  if (!pill) return;
  ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
  window._casoraSuppressDismiss = Date.now() + 600;
  var parts = pill.dataset.hpMulti.split('|'), key = parts[0], eid = parts[1], M = window._hpMulti;
  if ((M.sel[key] || [])[0] === eid) return;
  M.build(key, M.names[key], [eid]);
  Array.prototype.forEach.call(pill.parentNode.children, function (el) {
    var d = el.dataset && el.dataset.hpMulti; if (!d) return;
    el.classList.toggle('on', M.sel[key].indexOf(d.split('|')[1]) > -1);
  });
  if (window._hpPlantShow) window._hpPlantShow(key, null, true);
};

// ── Medien: Vor/Zurück wie Apple Music (24.09.2026) ─────────────────
// Statt Pfeil mit Strich (skip_next/skip_previous) zwei abgerundete Dreiecke
// (SF forward.fill/backward.fill). Überschreibt nur die Einträge in
// window.CASORA_ICONS, damit casora-icons.js update-sicher unangetastet bleibt.
(function () {
  /* Same paths as casora-icons.js, so size and offset match. translate x ∓0.8543 centres the drawn
     shape (ink box), not the path box, in the round buttons - ⏭ sat 0.8 units right of centre. */
  var FWD = 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20height%3D%2224px%22%20width%3D%2224px%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22%23FFFFFF%22%3E%3Cg%20transform%3D%22scale%280.902256%29%20translate%28-0.8543%205.8000%29%22%3E%3Cpath%20d%3D%22M2.800%202.000L2.800%2013.000Q2.800%2014.600%204.183%2013.795L13.617%208.305Q15.000%207.500%2013.617%206.695L4.183%201.205Q2.800%200.400%202.800%202.000ZM14.000%202.000L14.000%2013.000Q14.000%2014.600%2015.383%2013.795L24.817%208.305Q26.200%207.500%2024.817%206.695L15.383%201.205Q14.000%200.400%2014.000%202.000Z%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E';
  var BWD = 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20height%3D%2224px%22%20width%3D%2224px%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22%23FFFFFF%22%3E%3Cg%20transform%3D%22scale%280.902256%29%20translate%280.8543%205.8000%29%22%3E%3Cpath%20d%3D%22M23.800%202.000L23.800%2013.000Q23.800%2014.600%2022.417%2013.795L12.983%208.305Q11.600%207.500%2012.983%206.695L22.417%201.205Q23.800%200.400%2023.800%202.000ZM12.600%202.000L12.600%2013.000Q12.600%2014.600%2011.217%2013.795L1.783%208.305Q0.400%207.500%201.783%206.695L11.217%201.205Q12.600%200.400%2012.600%202.000Z%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E';
  var apply = function () {
    if (!window.CASORA_ICONS) return false;
    window.CASORA_ICONS.skip_next = FWD; window.CASORA_ICONS.skip_previous = BWD;
    return true;
  };
  if (!apply()) { var n = 0, iv = setInterval(function () { if (apply() || ++n > 40) clearInterval(iv); }, 250); }
})();


// ── Popup-Spalten ausgleichen (25.09.2026: „nicht eine Seite viel mehr Inhalt“) ──
// window._casoraSplit(id, left, right, opt) → { left, right }
//   left  = Bedienung, bleibt links (Casora-Standard); right = Infos, dürfen nach links wandern.
//   opt.pinRight: Info-Blöcke, die rechts bleiben müssen (z. B. Karte/Kamera oben rechts).
//   opt.leftMovable: Blöcke von links, die bei Bedarf nach rechts dürfen.
// Die echten Höhen misst das Popup beim Öffnen (nur ab 761 px) und merkt sie sich
// (localStorage casora_split_h). Ohne Messwerte bleibt die feste Aufteilung.
// Erkennung im DOM: _casoraColGap hängt an registrierte Spalten einen CSS-Kommentar
// /*hs:<id>:<keys>*/ an, darüber findet die Messung Spalte und Blöcke.
(function () {
  if (window._casoraSplit) return;
  var KEY = 'casora_split_h', GAP = 18;
  var H = {};
  try { H = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { H = {}; }
  var REG = {};
  window._casoraSplitH = H;

  window._casoraSplit = function (id, left, right, opt) {
    opt = opt || {};
    left = (left || []).slice(); right = (right || []).slice();
    var res = { left: left, right: right };
    var h = H[id];
    if (h && typeof window !== 'undefined' && window.innerWidth > 760) {
      // Fehlende Messwerte (Block gerade leer/neu) zählen als 0 und werden beim nächsten Öffnen nachgemessen.
      if (Object.keys(h).length >= 2) {
        var ht = function (keys) { var s = 0, n = 0; keys.forEach(function (k) { if ((h[k] || 0) > 0) { s += h[k] + (n ? GAP : 0); n++; } }); return s; };
        var pinR = opt.pinRight || [];
        var toL = right.filter(function (k) { return pinR.indexOf(k) < 0; });
        var toR = (opt.leftMovable || []).filter(function (k) { return left.indexOf(k) > -1; });
        var cand = toL.map(function (k) { return [k, 'L']; }).concat(toR.map(function (k) { return [k, 'R']; }));
        if (cand.length <= 10) {
          var base = Math.abs(ht(left) - ht(right)), best = null;
          for (var m = 1; m < (1 << cand.length); m++) {
            var L = left.slice(), R = right.slice(), moves = 0;
            cand.forEach(function (c, i) {
              if (!(m & (1 << i))) return;
              moves++;
              if (c[1] === 'L') { R.splice(R.indexOf(c[0]), 1); L.push(c[0]); }
              else { L.splice(L.indexOf(c[0]), 1); R.push(c[0]); }
            });
            if (!L.length || !R.length) continue;
            var cost = Math.abs(ht(L) - ht(R)) + 40 * moves;
            if (!best || cost < best.cost) best = { cost: cost, L: L, R: R };
          }
          // Nur umstellen, wenn es spürbar gleichmäßiger wird.
          if (best && best.cost + 60 < base) res = { left: best.L, right: best.R };
        }
      }
    }
    REG[res.left.join(',')] = id;
    REG[res.right.join(',')] = id;
    return res;
  };

  // _casoraColGap erweitern: Marker für registrierte Spalten.
  var wrapGap = function () {
    var g = window._casoraColGap;
    if (!g || g._hs) return !!g;
    var w = function (keys) {
      var css = g(keys);
      var id = keys && REG[keys.join(',')];
      return id ? css + ' /*hs:' + id + ':' + keys.join(',') + '*/' : css;
    };
    w._hs = true;
    window._casoraColGap = w;
    return true;
  };
  wrapGap();

  // Messen nach dem Öffnen eines Popups.
  var deep = function (root, out) {
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll('style').forEach(function (s) { if (s.textContent.indexOf('/*hs:') > -1) out.push(s); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, out); });
    return out;
  };
  var measure = function () {
    if (window.innerWidth <= 760) return;
    var ha = document.querySelector('home-assistant');
    var list = deep(document.body, []).concat(deep(ha && ha.shadowRoot, []));
    var changed = false;
    list.forEach(function (st) {
      var re = /\/\*hs:([^:]+):([^*]+)\*\//g, mm;
      var root = st.getRootNode();
      if (!root || !root.getElementById) return;
      var host = root.host;
      if (!host || !host.getBoundingClientRect().width) return;
      while ((mm = re.exec(st.textContent))) {
        var id = mm[1];
        mm[2].split(',').forEach(function (k) {
          var el = root.getElementById(k);
          if (!el) return;
          var v = Math.round(el.getBoundingClientRect().height);
          if (el.style && el.style.marginTop) v -= 0;
          H[id] = H[id] || {};
          if (H[id][k] !== v) { H[id][k] = v; changed = true; }
        });
      }
    });
    if (changed) { try { localStorage.setItem(KEY, JSON.stringify(H)); } catch (e) {} }
  };
  window._casoraSplitMeasure = measure;
  // Nur die Markierung (für Spalten mit eigenem row-gap statt _casoraColGap, z. B. Energie/Netzwerk-Vorlage).
  window._casoraSplitMark = function (keys) {
    var id = keys && REG[keys.join(',')];
    return id ? ' /*hs:' + id + ':' + keys.join(',') + '*/' : '';
  };
  var wrapOpen = function () {
    var P = window.casoraPopup;
    if (!P || !P.open) return false;
    if (P._hsWrapped) return true;
    var o = P.open;
    P.open = function () {
      var r = o.apply(this, arguments);
      [1200, 3000, 6000].forEach(function (t) { setTimeout(measure, t); });
      return r;
    };
    P._hsWrapped = true;
    return true;
  };
  var n = 0, iv = setInterval(function () { var a = wrapGap(), b = wrapOpen(); if ((a && b) || ++n > 240) clearInterval(iv); }, 250);
  wrapOpen();
})();


// ── Solar-Tipp (23.09.2026, allgemein 27.09.2026) ─────────────────────────────
// Kachel casora_solar_tip auf binary_sensor.casora_solar_tipp (Integration) bzw.
// früher ein eigener Template-Sensor (Attribut frei_w). Welche großen Geräte
// schon laufen, sucht tip() selbst: Waschmaschine, Geschirrspüler, Trockner.
(function () {
  if (window._casoraSolar) return;
  var O = window._casoraSolar = {};
  var KIND = [
    ['waschen', /wasch(?!k)|washer|washing/i, /run|start|rinse|spin|clean|wash|pause/],
    ['spülen', /geschirr|dishwash/i, /run|pause|delayed|wash|dry/],
    ['trocknen', /trockner|dryer|tumble/i, /run|start|pause|anti|dry/],
  ];
  var cache = { n: -1, reg: null, ids: null };
  function devices(states) {
    var keys = Object.keys(states);
    var ha = document.querySelector('home-assistant'), hass = ha && ha.hass;
    var reg = (hass && hass.entities) || null;
    if (cache.n === keys.length && cache.reg === reg && cache.ids) return cache.ids;
    var ids = KIND.map(function () { return []; });
    // Appliances the shared finder knows (casoraLaundryFind: platform + translation_key) count by their role; the
    // entity-id words below only for the rest. A Tumble washer named „Tumble …“ is no dryer.
    var LF = window.casoraLaundryFind, known = {};
    if (LF && reg && hass.devices) {
      try {
        LF.all(hass).concat(LF.all(hass, 'dishwasher')).forEach(function (c) {
          known[c.device] = 1;
          ids[c.role === 'dryer' ? 2 : c.role === 'dishwasher' ? 1 : 0].push(c.state);
        });
      } catch (e) { /* the words alone */ }
    }
    keys.forEach(function (id) {
      if (id.indexOf('sensor.') !== 0) return;
      if (reg && reg[id] && known[reg[id].device_id]) return;
      if (!/(zustand|status|state|betriebszustand|operation|program_phase|phase)$/i.test(id)) return;
      KIND.forEach(function (k, i) { if (k[1].test(id)) ids[i].push(id); });
    });
    cache = { n: keys.length, reg: reg, ids: ids };
    return ids;
  }
  O.tip = function (entity, states) {
    var w = Number((entity && entity.attributes && entity.attributes.frei_w) || 0);
    // Ohne Hinweis (Kachel dauerhaft sichtbar): nur sagen, dass gerade nichts übrig ist –
    // kurz, sonst schrumpft die Zeile auf der schmalen Handy-Kachel unleserlich klein (30.09.).
    if (entity && entity.state !== 'on') return 'Kein Überschuss';
    // Weich (Runde 2): Kachel ohne Solar-Entität verspricht keinen Tipp, sondern sagt, was fehlt.
    if (!entity) {
      var fb = false;
      try { fb = getComputedStyle(document.documentElement).getPropertyValue('--casora-tile-fallback-name').trim() === '1'; } catch (e) {}
      // K4 (Weich-Audit): kurz wie bei Energie, „Noch nicht ein…“ wurde gekürzt.
      if (fb) return 'Kein Sensor';
    }
    var ids = devices(states || {});
    var tips = [];
    KIND.forEach(function (k, i) {
      var busy = ids[i].some(function (id) { return k[2].test(String((states[id] || {}).state || '').toLowerCase()); });
      if (busy) return;
      if (k[0] === 'trocknen' && w < 2000) return;
      tips.push(k[0]);
    });
    var what = tips.length ? 'jetzt ' + (tips.length > 1 ? tips.slice(0, -1).join(', ') + ' oder ' + tips[tips.length - 1] : tips[0])
      : 'Geräte laufen schon';
    var kw = w >= 1000 ? (Math.round(w / 100) / 10).toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE')) + ' kW' : w + ' W';
    return (w ? '≈ ' + kw + ' frei · ' : '') + what;
  };
  // Inhalt des eigenen Solar-Tipp-Popups: Tipp groß, darunter freie Leistung und Hausverbrauch.
  O.card = function (o, states) {
    var UI = window._casoraUI;
    var st = o.eid ? states[o.eid] : null;
    if (!UI) return '';
    /* Weich: Kachel ohne Solar-Entität – trotzdem das eigene Popup, mit Hausverbrauch, falls bekannt. */
    if (!st) {
      var hs0 = o.house && states[o.house];
      var hw0 = hs0 ? parseFloat(hs0.state) : NaN;
      /* D-20: Untertitel nur der Zustand, die Anleitung als eigene Hinweiszeile (brach sonst zweizeilig um). */
      /* Blueprint v2 (rule 10): the empty row (into the Studio for admins) instead of a centred grey sentence. */
      return UI.hero({ value: 'Noch nicht eingerichtet', center: true })
        + (UI.empty ? UI.empty({ icon: 'mdi:solar-power-variant', text: 'Solar-Tipp zuordnen', sub: 'Im Casora Studio der Kachel den Solar-Tipp wählen', studio: true })
          : ((window.casoraIsAdmin && !window.casoraIsAdmin()) ? '' : '<div style="font-family:var(--primary-font-family, system-ui);font-size:13px;font-weight:500;line-height:1.4;text-align:center;'
          + 'color:var(--casora-soft-sub, var(--secondary-text-color));padding:10px 6px 0;">Im Casora Studio der Kachel den Solar-Tipp zuordnen.</div>'))
        + (hs0 && !isNaN(hw0) ? '<div style="height:18px"></div>' + UI.group([{ icon: 'mdi:home-lightning-bolt-outline', iconTone: 'good', label: 'Hausverbrauch',
          value: Math.round(hw0) + ' ' + ((hs0.attributes || {}).unit_of_measurement || 'W') }], null) : '');
    }
    var loc = window.casoraLocale ? window.casoraLocale() : 'de-DE';
    var watt = function (w) {
      if (w == null || isNaN(w)) return '—';
      return Math.abs(w) >= 1000 ? (Math.round(w / 100) / 10).toLocaleString(loc) + ' kW' : Math.round(w) + ' W';
    };
    var on = st.state === 'on';
    var free = Number((st.attributes || {}).frei_w);
    var hs = o.house && states[o.house];
    var hw = hs ? parseFloat(hs.state) * (String((hs.attributes || {}).unit_of_measurement || '') === 'kW' ? 1000 : 1) : null;
    // Weich (Runde 2): Energie-Zeilen in Grün wie Ring und Energie-Popup (Farbsystem).
    var eTone = (window._casoraSoft && window._casoraSoft()) ? 'good' : undefined;
    var rows = [{ icon: 'mdi:solar-power-variant', iconTone: eTone, label: 'Sonnenstrom übrig', value: on && free ? watt(free) : 'Keiner' }];
    if (hs) rows.push({ icon: 'mdi:home-lightning-bolt-outline', iconTone: eTone, label: 'Hausverbrauch', value: watt(hw) });
    // Popup v3 (§3, §4.7, review 2 DD-25/DH-11): head without the symbol tile, a short status line, the tip as an S7 stage.
    if (UI.v3 && UI.v3() && UI.stage && UI.line) {
      var tipTxt = on ? String(O.tip(st, states) || '').replace(/^≈ [^·]+ frei · /, '') : '';
      // Detail round #18: one place per fact – the free power is the stage's fact, not the head's or the list's again;
      // „Kein Überschuss“ once (the frame's head then says since when); the list is the house with a heading.
      return UI.line(on ? 'Jetzt nutzen' : 'Kein Überschuss', [])
        + UI.stage('status', { tone: on ? 'good' : 'off', icon: 'mdi:solar-power-variant', text: on ? (tipTxt || 'Jetzt nutzen') : 'Kein Überschuss',
          facts: on && free ? [{ label: 'Frei', value: watt(free) }] : [] })
        + (hs ? '<div style="height:24px"></div>' + UI.group(rows.slice(1), 'Haus') : '');
    }
    return UI.hero({ value: on ? 'Jetzt nutzen' : 'Kein Überschuss', sub: on ? O.tip(st, states) : 'Sobald Sonnenstrom übrig ist, steht hier, welches Gerät sich lohnt.', center: true })
      + '<div style="height:18px"></div>' + UI.group(rows, null);
  };
  // Öffnet das Energie-Popup der Energiekachel (falls es eine gibt), sonst die Infos.
  O.open = function (hass, entity) {
    var id = (window.casoraDevice && window.casoraDevice.byKey && window.casoraDevice.byKey(hass, 'anker_solix', 'home_load_power', 'sensor'))
      || (entity && entity.entity_id);
    var soft = !!(window._casoraSoft && window._casoraSoft());
    // Runde 2: angetippte Kachel gleich beim Tippen merken – der Umweg über lovelace/config
    // dauerte sonst zu lang für das 2-s-Fenster, und der Weich-Kopf blieb ohne Ring.
    var lt0 = window._casoraLastTile, tile0 = lt0 && Date.now() - lt0.at < 2000 ? lt0.el : null;
    // Ohne Energiekachel (30.09.2026): eigenes kleines Popup statt der HA-Infos.
    var own = function () {
      if (!window.casoraPopup) return;
      if (!window._casoraUI || (!entity && !soft)) { window.casoraPopup.moreInfo(entity ? entity.entity_id : id); return; }
      var eid = entity ? entity.entity_id : null, house = id && id !== eid ? id : null;
      var src = JSON.stringify({ eid: eid, house: house });
      /* Ring im Weich-Kopf aus der angetippten Kachel (wie bei Popups über ll-custom). */
      var lt = window._casoraLastTile, pe = window.casoraPopup.element;
      if (pe && lt && Date.now() - lt.at < 2000) pe._src = lt.el;
      else if (pe && tile0) pe._src = tile0;
      window.casoraPopup.open({
        title: 'Solar-Tipp', dismissable: true, src: (pe && pe._src) || tile0 || undefined, variant: 'v3',
        // Blueprint v2 (rule 11): one column, 552 wide.
        style: window.casoraPopupWidth ? window.casoraPopupWidth('one') : undefined,
        content: {
          type: 'custom:button-card', entity: eid || house || undefined, triggers_update: (eid ? [eid] : []).concat(house ? [house] : []),
          tap_action: { action: 'none' }, hold_action: { action: 'none' },
          show_icon: false, show_name: false, show_label: false, show_state: false,
          card_mod: { style: ':host { --ha-card-background: transparent !important; --ha-card-box-shadow: none !important; } ha-card { background: transparent !important; border: none !important; box-shadow: none !important; } ha-ripple { display: none !important; } @media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }' },
          styles: { card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: 'var(--casora-soft-card-top, 6px) 26px 22px 26px' }],
                    grid: [{ 'grid-template-areas': '"b"' }, { 'grid-template-columns': '1fr' }],
                    custom_fields: { b: [{ 'justify-self': 'stretch' }] } },
          custom_fields: { b: '[[[ return window._casoraSolar ? window._casoraSolar.card(' + src + ', states) : ""; ]]]' },
        },
      });
    };
    var more = own;
    /* Keine Kachel mit genau dieser Entität: eine Hausverbrauchs-Energiekachel
       nehmen (Energie-Popup), erst dann die HA-Infos. */
    var fallback = function () {
      var via = window._casoraNotifyOpenViaCard, h = hass && hass.callWS ? hass : (document.querySelector('home-assistant') || {}).hass;
      if (!via || !h || !h.callWS) return more();
      var seg = (location.pathname || '').split('/').filter(Boolean);
      (window._casoraCfgOnce ? window._casoraCfgOnce(h, seg[0] || 'lovelace') : h.callWS({ type: 'lovelace/config', url_path: seg[0] || 'lovelace' })).then(function (cfg) {
        var hit = null;
        var st = (h && h.states) || {};
        var HOUSE = /(^|_)(haus|house|home|gesamt|total|verbrauch|consumption|load|netz|grid)(_|$)/i;
        var houseWide = function (eid) {
          var s = st[eid]; if (!s) return false;
          var a = s.attributes || {};
          if (a.device_class !== 'power') return false;
          return HOUSE.test(eid.split('.').pop()) || HOUSE.test(String(a.friendly_name || '').replace(/\s+/g, '_'));
        };
        (cfg.views || []).forEach(function (view, vi) {
          (function walk(v) {
            if (hit || !v || typeof v !== 'object') return;
            if (Array.isArray(v)) { v.forEach(walk); return; }
            var t = [].concat(v.template || []);
            var isEnergy = v.type === 'custom:button-card' && v.entity && (t.indexOf('casora_energy') >= 0 || t.indexOf('casora_popup_energy') >= 0);
            // Nur eine Haus-Verbrauchskachel: auf der Startansicht oder hausweit benannt (kein E-Bike o. ä.).
            if (isEnergy && (houseWide(v.entity) || (vi === 0 && st[v.entity] && (st[v.entity].attributes || {}).device_class === 'power'))) { hit = v; return; }
            Object.keys(v).forEach(function (k) { walk(v[k]); });
          })(view);
        });
        if (!hit) return more();
        via(hit.entity, function (ok) { if (!ok) more(); }, hit);
      }).catch(more);
    };
    /* Die Kachel selbst trägt die Tipp-Entität – über sie zu öffnen hieße, diesen
       JavaScript-Tipp erneut auszulösen. Dann direkt zur Energiekachel. */
    if (Date.now() - (O._busy || 0) < 1500) return;
    O._busy = Date.now();
    /* Weich (Fix-Runde 1, B-09): nie der HA-Standarddialog – immer das eigene Popup. */
    if (soft) { own(); return; }
    if (window._casoraNotifyOpenViaCard && id && !(entity && id === entity.entity_id)) {
      window._casoraNotifyOpenViaCard(id, function (ok) { if (!ok) fallback(); });
    } else fallback();
  };
})();


// ── Generic entity popup (30.09.2026, blueprint v2 in stage 2) ──────────────
// For tiles without an own popup (entity with buttons …): state in the header's status line, the tile's
// buttons (Bedienung), values of the same device (Zustand) and „Weitere Einstellungen“ as the last section.
// Two columns (900) only with buttons and values, else one column (552) – window._casoraEntityPopup.kind.
(function () {
  if (window._casoraEntityPopup) return;
  var siblings = function (id, states, hass) {
    var reg = (hass && hass.entities) || {};
    var dev = reg[id] && reg[id].device_id;
    return dev ? Object.keys(reg).filter(function (e) {
      var r = reg[e];
      return e !== id && r.device_id === dev && !r.hidden && !r.entity_category && states[e] && /^(sensor|binary_sensor)\./.test(e);
    }).slice(0, 10) : [];
  };
  var hasActs = function (variables) {
    for (var i = 1; i <= 6; i++) {
      var p = 'action_' + i + '_';
      if (!((p + 'action') in variables) || variables[p + 'enabled'] === false) continue;
      if (variables[p + 'entity'] || variables[p + 'service']) return true;
    }
    return false;
  };
  window._casoraEntityPopup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    var id = entity && entity.entity_id;
    if (!UI || !id) return { type: 'vertical-stack', cards: [] };
    variables = variables || {};
    var st = states[id] || {};
    var fmt = function (s) {
      try { if (hass && hass.formatEntityState) return hass.formatEntityState(s); } catch (e) {}
      return String(s && s.state != null ? s.state : '—');
    };
    var dead = !st.state || st.state === 'unavailable' || st.state === 'unknown';
    var reg = (hass && hass.entities) || {};
    var sib = siblings(id, states, hass);
    var watch = [id].concat(sib);

    var acts = [];
    for (var i = 1; i <= 6; i++) {
      var p = 'action_' + i + '_';
      if (!((p + 'action') in variables) || variables[p + 'enabled'] === false) continue;
      var a = variables[p + 'action'], ent = variables[p + 'entity'], lbl = variables[p + 'label'], svc = variables[p + 'service'];
      if (!ent && !svc) continue;
      if (ent && watch.indexOf(ent) < 0 && states[ent]) watch.push(ent);
      var icon = variables[p + 'icon'] ? String(variables[p + 'icon']) : 'mdi:gesture-tap-button';
      if (icon.indexOf(':') < 0) icon = 'mdi:' + icon;
      var row = { icon: icon, iconTone: 'accent', label: lbl || (ent && states[ent] && (window.casoraEntityName ? window.casoraEntityName.of(null, ent, states[ent].attributes.friendly_name) : states[ent].attributes.friendly_name)) || svc || ent };
      // Service and toggle buttons are action rows (no arrow), an entity opens its page (›).
      if (a === 'call-service' && svc && svc.indexOf('.') > 0) {
        row.svc = { domain: svc.split('.')[0], service: svc.split('.')[1], data: variables[p + 'service_data'] || {} }; row.noChev = true;
      } else if (a === 'toggle' && ent) {
        row.svc = { domain: 'homeassistant', service: 'toggle', target: { entity_id: ent } }; row.noChev = true;
      } else if (ent) {
        row.entity = ent;
        if (states[ent]) row.value = fmt(states[ent]);
      } else continue;
      acts.push(row);
    }

    var fields = {}, fstyle = {}, left = [], right = [];
    var add = function (k, html, side) { fields[k] = html; fstyle[k] = [{ 'justify-self': 'stretch' }]; if (side) (side === 'r' ? right : left).push(k); };
    // Rule 1: the state goes into the header's status line (the name is the title already).
    add('hero', '[[[ const s = states[' + JSON.stringify(id) + ']; '
      + 'let v = s ? s.state : "—"; try { if (s) v = window._casoraNiceState ? window._casoraNiceState(hass, s) : hass.formatEntityState(s); } catch (e) {} '
      + 'const dead = !s || s.state === "unavailable" || s.state === "unknown"; '
      + 'return window._casoraUI.line(dead ? "Nicht verfügbar" : v, [], { tone: dead ? "bad" : null }); ]]]');
    /* Popup v3 „Bühne“ (popup-richtlinien-v3.md §4.7 fallback): the tile's state as stage S7 without a main action
       (green while on, the off symbol otherwise, greyed while unavailable). localStorage casora_popup_variant
       'a'/'b' keeps the earlier body. */
    var v3 = !!(UI.stage && UI.soft && UI.soft()) && (function () { try { var v = localStorage.getItem('casora_popup_variant'); return !v || v === 'v3'; } catch (e) { return true; } })();
    if (v3) {
      add('stage', '[[[ return window._casoraEntityPopup.v3stage(' + JSON.stringify(id) + ', states, hass); ]]]', 'l');
    }
    var two = acts.length && sib.length;
    if (acts.length) add('acts', UI.section('control', acts), 'l');
    if (sib.length) {
      // Detail round #16: rows without a value („Unbekannt“) stay out; a problem sensor without a device class
      // („Wassertank leer“) says „OK“ or its own word („Leer“), not „An/Aus“.
      add('vals', '[[[ const ids = ' + JSON.stringify(sib) + '.filter((e) => states[e] && !["unknown", "unavailable", ""].includes(states[e].state)); const UI = window._casoraUI; '
        + 'if (!ids.length) return ""; '
        + 'return UI.section("state", ids.map((e) => { const s = states[e]; let v = s.state; try { v = window._casoraNiceState ? window._casoraNiceState(hass, s) : hass.formatEntityState(s); } catch (x) {} '
        + 'const nm0 = String((hass.entities[e] && hass.entities[e].name) || s.attributes.friendly_name || ""); '
        + 'const ev = s.attributes.device_class === "enum" && Array.isArray(s.attributes.options) && s.attributes.options.includes("present") && s.attributes.options.includes("off"); '
        + 'const pw = !s.attributes.device_class || ev ? /(?:^|\\s)(leer|voll|fällig|fehler|störung|empty|full|due|error)(?:\\s|$)/i.exec(nm0) : null; '
        + 'if (s.state === "off" && (pw || ev)) v = "OK"; '
        + 'else if ((s.state === "on" || s.state === "present") && (pw || ev)) v = pw ? pw[1].charAt(0).toUpperCase() + pw[1].slice(1).toLowerCase() : "Ja"; '
        + 'else if (s.state === "confirmed" && ev) v = "Bestätigt"; '
        + 'return { icon: e.startsWith("binary_sensor.") ? "mdi:checkbox-blank-circle-outline" : "mdi:gauge", iconTone: "rgba(255,255,255,0.18)", '
        + 'label: (hass.entities[e] && hass.entities[e].name) || s.attributes.friendly_name || e, value: v, entity: e }; })); ]]]', two ? 'r' : 'l');
    }
    // Rule 8: „Weitere Einstellungen“ as the last section (right column with two columns).
    add('more', UI.settings(UI.settingsRow(id, { sub: dead ? 'Gerät nicht erreichbar' : null })), two ? 'r' : 'l');
    var areas = ['hero'].concat(left, right).map(function (k) { return '"' + k + '"'; });
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }', 'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
    ].join('\n');
    var card = {
      type: 'custom:button-card', entity: id, triggers_update: watch,
      card_mod: { style: wrapperStyle }, tap_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: 'var(--casora-soft-card-top, 6px) 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': areas.join(' ') }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }, { 'align-items': 'start' }],
        custom_fields: fstyle,
      },
      custom_fields: fields,
    };
    return window._casoraStd && left.length && right.length ? window._casoraStd(card, { left: left, right: right }) : card;
  };
  // Popup v3 stage S7 (fallback rule): the tile's state, no main action.
  window._casoraEntityPopup.v3stage = function (id, states, hass) {
    var UI = window._casoraUI, s = states[id];
    var v = s ? s.state : '—';
    // Raw English states HA has no word for („ready“) in Casora's words (wortliste: no raw values).
    try { if (s) v = window._casoraNiceState ? window._casoraNiceState(hass, s) : hass.formatEntityState(s); } catch (e) { /* raw state */ }
    var dead = !s || s.state === 'unavailable' || s.state === 'unknown';
    var ic = s && s.attributes && s.attributes.icon && String(s.attributes.icon).indexOf(':') > 0 ? s.attributes.icon : 'mdi:devices';
    return UI.stage('status', { tone: s && s.state === 'on' ? 'good' : 'off', state: dead ? 'na' : null, icon: ic, text: dead ? 'Nicht verfügbar' : v });
  };
  // Popup kind for the width (rule 11): 'two' with buttons and values side by side, else 'one'.
  window._casoraEntityPopup.kind = function (entity, variables, states, hass) {
    var id = entity && entity.entity_id;
    return id && hasActs(variables || {}) && siblings(id, states || {}, hass).length ? 'two' : 'one';
  };
})();

// ── Media popup: header switch for players with on/off (blueprint v2, decision 2; #239) ─
// The power row in the Einstellungen section is gone; the header switch turns a switchable player on/off.
(function () {
  if (window._casoraMediaHead) return;
  window._casoraMediaHead = function (src, hass) {
    var tpl = [].concat((src && src._config && src._config.template) || []).join(' ');
    if (!/\bcasora_(media|now_playing_chip|now_playing_primary)\b/.test(tpl)) return null;
    var so = src._stateObj, id = so && so.entity_id;
    if (!id || !/^media_player\./.test(id)) return null;
    var cur = (hass && hass.states && hass.states[id]) || so;
    var F = Number((cur.attributes || {}).supported_features || 0);
    // #239: every player that can switch, not only TVs and receivers by device class (a MusicCast receiver has none).
    // Only the way it can go: on needs TURN_OFF (256), off needs TURN_ON (128); without either nothing changes.
    var on = !/^(off|standby|unavailable|unknown)$/.test(String(cur.state || ''));
    if (!(F & (on ? 256 : 128))) return null;
    return { entities: [id], toggle: function (on, ids, h) {
      (h || hass).callService('media_player', on ? 'turn_off' : 'turn_on', { entity_id: ids });
    } };
  };
  (window._casoraHeadSwitchHooks = window._casoraHeadSwitchHooks || []).push(window._casoraMediaHead);
})();

// ── Medien-Popup: Apps umbrechen und Reihen füllen (04.10.2026, 1.0.5) ───────
// Die Apps/Quellen standen in einer Reihe und waren rechts abgeschnitten. Jetzt
// brechen sie um: die laufende App zuerst, dann First-Fit-Decreasing über die
// gemessenen Chip-Breiten, damit jede Reihe möglichst voll wird.
// window._casoraApps.order(breiten, platz, abstand, laufend) → Reihen mit Indizes (rein, testbar)
// window._casoraApps.mount(img): aus dem onload des Platzhalter-Bilds in der Vorlage;
// misst, ordnet in Reihen und blendet erst dann ein. Bei Größenänderung neu.
(function () {
  if (window._casoraApps) return;
  var A = window._casoraApps = {};
  A.order = function (widths, cap, gap, cur) {
    gap = gap || 0;
    var rows = [], fill = [];
    var put = function (i) {
      var w = widths[i];
      for (var r = 0; r < rows.length; r++) {
        if (fill[r] + gap + w <= cap + 0.5) { rows[r].push(i); fill[r] += gap + w; return; }
      }
      rows.push([i]); fill.push(w);
    };
    var rest = [];
    for (var i = 0; i < widths.length; i++) if (i !== cur) rest.push(i);
    if (cur != null && cur >= 0 && cur < widths.length) { rows.push([cur]); fill.push(widths[cur]); }
    // Stabil absteigend: gleich breite Chips behalten ihre Reihenfolge.
    rest.sort(function (x, y) { return (widths[y] - widths[x]) || (x - y); });
    rest.forEach(put);
    return rows;
  };
  var pack = function (box) {
    var trk = box.querySelector('.trk');
    if (!trk) return;
    var cw = trk.offsetWidth;
    if (!cw) return;
    if (box._casoraW === cw && box.classList.contains('pk')) return;
    var chips = box._casoraChips || (box._casoraChips = Array.prototype.slice.call(trk.querySelectorAll('.hui-sg')));
    if (!chips.length) return;
    // Zum Messen alle in eine Reihe ohne Umbruch (die Chip-Breite hängt nicht vom Platz ab).
    trk.classList.add('ms');
    chips.forEach(function (c) { trk.appendChild(c); });
    Array.prototype.slice.call(trk.querySelectorAll('.rw')).forEach(function (r) { r.remove(); });
    var s = trk.getBoundingClientRect().width / cw || 1;
    var widths = chips.map(function (c) { return c.getBoundingClientRect().width / s; });
    var gap = parseFloat(getComputedStyle(trk).columnGap) || 0;
    var cur = -1;
    chips.forEach(function (c, i) { if (cur < 0 && c.classList.contains('on')) cur = i; });
    A.order(widths, cw, gap, cur).forEach(function (r) {
      var row = document.createElement('div');
      row.className = 'rw';
      r.forEach(function (i) { row.appendChild(chips[i]); });
      trk.appendChild(row);
    });
    trk.classList.remove('ms');
    box._casoraW = cw;
    box.classList.add('pk');
  };
  A.mount = function (img) {
    var box = img && img.parentNode;
    if (!box) return;
    pack(box);
    if (window.ResizeObserver && !box._casoraRo) {
      box._casoraRo = new ResizeObserver(function () { pack(box); });
      box._casoraRo.observe(box);
    }
    // Sicherheitsnetz: nie unsichtbar bleiben, auch wenn das Messen scheitert.
    setTimeout(function () { box.classList.add('pk'); }, 600);
  };
})();
