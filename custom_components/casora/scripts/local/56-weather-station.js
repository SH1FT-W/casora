// ── Weather station (tile casora_weather_station, card request 383) ────────────────────────────────────────────────
// A station in the garden, of any make: tile and popup over its single sensors. The Studio's fields win, the rest is
// found on the station's devices by what the sensors measure (casoraWeatherStationFind, 00-finder.js). Whatever the
// station does not measure is left out.
// Tile: „14,2° · Wind 14 km/h SW“ with a compass whose needle follows the wind; while it rains the rain first on blue,
// with storm gusts (from Beaufort 8) the gusts first on orange.
// Popup v3: the wind on a compass (the knob where the wind comes from, the arc how far it moved in the last hour), rain
// of the last 24 hours with its hours, the Verlauf and the readings. Without a wind sensor the temperature takes the
// stage (popup-richtlinien-v3.md §4 S6).
//
// Units are the sensors' own; only for a comparison (Beaufort, storm, pressure trend, dew point) a value is converted.
// Rain is added up here from one counter's history: the hours follow the Display zone, which HA's hourly statistics do
// not in zones with half an hour, and a counter HA keeps no statistics for (no state_class) works the same way.
//   window._casoraWeatherStation.model(hass, id, vars)  → every value of the station
//   window._casoraWeatherStation.tile(entity, hass, states, vars) → { kind, full, short, narrow, color, icon }
//   window._casoraWeatherStation.popup(entity, hass, vars) – the popup's cards
//   window._casoraWeatherStation.sec(part, c, states, hass, el) – its live parts (hero, stage, rain, readings)
(function () {
  if (window._casoraWeatherStation) return;
  var W = window._casoraWeatherStation = {};
  var MIN = 60000, H = 3600000;
  var T = function (x) { return window.casoraTr ? window.casoraTr(x) : x; };
  var usable = function (st) { return !!st && st.state !== 'unavailable' && st.state !== 'unknown' && st.state !== ''; };
  var numOf = function (v) { return v == null || v === '' || !isFinite(Number(v)) ? null : Number(v); };
  var nf = function (v, lo, hi) {
    if (window.casoraNum) return window.casoraNum(v, lo, hi);
    var k = Math.pow(10, hi), s = (Math.round(v * k) / k).toFixed(hi);
    while (hi > lo && /\.\d*0$/.test(s)) { s = s.slice(0, -1); hi--; }
    return s.replace(/\.$/, '').replace('.', ',');
  };
  var varId = function (v, k) { var x = v && v[k]; return typeof x === 'string' && /^sensor\.|^binary_sensor\./.test(x) ? x : null; };

  // ── Wind ────────────────────────────────────────────────────────────────────────────────────────────────────────
  var BEAUFORT = ['Windstille', 'Leiser Zug', 'Leichte Brise', 'Schwache Brise', 'Mäßige Brise', 'Frische Brise', 'Starker Wind',
    'Steifer Wind', 'Stürmischer Wind', 'Sturm', 'Schwerer Sturm', 'Orkanartiger Sturm', 'Orkan'];
  // „Sturm“ is also the storm of a weather warning; as Beaufort 9 other languages have a word of their own.
  W.beaufortWord = function (n) {
    var key = n === 9 ? 'Beaufort Sturm' : BEAUFORT[n], t = T(key);
    return t === 'Beaufort Sturm' ? BEAUFORT[n] : t;
  };
  var KMH = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];   // the first whole km/h of Beaufort 1 to 12
  var SPEED = { 'km/h': 1, 'kmh': 1, 'kph': 1, 'm/s': 3.6, 'mph': 1.609344, 'kn': 1.852, 'kt': 1.852, 'knots': 1.852, 'ft/s': 1.09728, 'm/min': 0.06 };
  var isBft = function (unit) { return /^(beaufort|bft)$/i.test(String(unit || '').trim()); };
  W.kmh = function (v, unit) {
    var f = SPEED[String(unit || '').trim().toLowerCase()];
    if (v == null) return null;
    if (isBft(unit)) return Math.round(v) < 1 ? 0 : KMH[Math.min(12, Math.round(v)) - 1];
    return f ? v * f : null;
  };
  W.beaufort = function (kmh) {
    if (kmh == null || !isFinite(kmh)) return null;
    var r = Math.round(kmh), b = 0;
    while (b < 12 && r >= KMH[b]) b++;
    return b;
  };
  var norm = function (d) { return ((d % 360) + 360) % 360; };
  // Eight directions, clockwise from north: the phrase (translated) and its short form (phrase keys „Kompass …“, because
  // a bare „O“ or „S“ would translate single letters anywhere on the dashboard).
  var DIR = ['Nord', 'Nordost', 'Ost', 'Südost', 'Süd', 'Südwest', 'West', 'Nordwest'];
  var ABBR = ['Kompass N', 'Kompass NO', 'Kompass O', 'Kompass SO', 'Kompass S', 'Kompass SW', 'Kompass W', 'Kompass NW'];
  W.dir8 = function (deg) { return deg == null || !isFinite(deg) ? null : Math.round(norm(deg) / 45) % 8; };
  W.dirWord = function (deg) { var i = W.dir8(deg); return i == null ? '' : T(DIR[i]); };
  W.dirAbbr = function (deg) {
    var i = W.dir8(deg);
    if (i == null) return '';
    var key = ABBR[i], t = T(key);
    return t === key ? key.slice(8) : t;
  };
  // A direction sensor says degrees, some stations the letters („SW“, „NNE“, German „O“ for east).
  var TEXT16 = { N: 0, NNE: 22.5, NNO: 22.5, NE: 45, NO: 45, ENE: 67.5, ONO: 67.5, E: 90, O: 90, ESE: 112.5, OSO: 112.5, SE: 135, SO: 135, SSE: 157.5,
    SSO: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
  W.degrees = function (state) {
    var n = numOf(state);
    if (n != null) return n < 0 || n > 360 ? null : norm(n);
    var t = TEXT16[String(state || '').trim().toUpperCase()];
    return t == null ? null : t;
  };
  // The mean of directions (350° and 10° → 0°), optionally weighted; null when they cancel each other out.
  W.circMean = function (degs, weights) {
    var x = 0, y = 0, n = 0;
    (degs || []).forEach(function (d, i) {
      if (d == null || !isFinite(d)) return;
      var w = weights ? Number(weights[i]) || 0 : 1, a = d * Math.PI / 180;
      x += Math.cos(a) * w; y += Math.sin(a) * w; n += w;
    });
    if (!n || Math.sqrt(x * x + y * y) / n < 0.01) return null;
    return norm(Math.round(Math.atan2(y, x) * 180 / Math.PI * 10) / 10);
  };
  // The smallest arc over all directions, clockwise: [from, to] with to ≥ from (to may pass 360).
  W.arcOf = function (degs) {
    var s = (degs || []).filter(function (d) { return d != null && isFinite(d); }).map(norm).sort(function (a, b) { return a - b; });
    if (!s.length) return null;
    var gap = -1, at = 0;
    s.forEach(function (d, i) {
      var g = i + 1 < s.length ? s[i + 1] - d : s[0] + 360 - d;
      if (g > gap) { gap = g; at = i; }
    });
    var from = s[(at + 1) % s.length];
    return [from, from + 360 - gap];
  };
  // How far the wind moved: means over five minutes each (a vane flutters with every gust), rows = [{ t, v }] in time order.
  W.spread = function (rows, now, cur) {
    var t0 = now - H, means = [], step = 5 * MIN;
    rows = (rows || []).filter(function (r) { return r.v != null; });
    if (!rows.length) return null;
    for (var t = t0; t < now; t += step) {
      var d = [], w = [];
      for (var i = 0; i < rows.length; i++) {
        var a = Math.max(t, rows[i].t), b = Math.min(t + step, now, i + 1 < rows.length ? rows[i + 1].t : now);
        if (b > a) { d.push(rows[i].v); w.push(b - a); }
      }
      var m = W.circMean(d, w);
      if (m != null) means.push(m);
    }
    if (!means.length) return null;
    var arc = W.arcOf(cur == null ? means : means.concat([cur]));
    return arc && arc[1] - arc[0] >= 4 ? arc : null;
  };

  // ── Air ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  var isF = function (u) { return /f/i.test(String(u || '')); };
  // Dew point from temperature and humidity (Magnus), in the temperature's own unit.
  W.dewPoint = function (t, rh, unit) {
    if (t == null || rh == null || rh <= 0 || rh > 100) return null;
    var c = isF(unit) ? (t - 32) * 5 / 9 : t, g = Math.log(rh / 100) + 17.62 * c / (243.12 + c), d = 243.12 * g / (17.62 - g);
    return isF(unit) ? d * 9 / 5 + 32 : d;
  };
  var HPA = { hpa: 1, mbar: 1, inhg: 33.8639, mmhg: 1.33322, kpa: 10, pa: 0.01, psi: 68.9476 };
  // The tendency over three hours as weather services read it: from 1 hPa it falls or rises. → 'down' | 'up' | 'flat' | null
  W.pressureTrend = function (rows, cur, unit, now) {
    var f = HPA[String(unit || '').toLowerCase()], t0 = now - 3 * H, old = null;
    if (!f || cur == null) return null;
    (rows || []).forEach(function (r) { if (r.v != null && r.t <= t0 + 10 * MIN) old = r.v; });
    if (old == null) return null;
    var d = Math.round((cur - old) * f * 100) / 100;
    return d <= -1 ? 'down' : d >= 1 ? 'up' : 'flat';
  };
  W.uvWord = function (v) {
    var r = Math.round(v);
    return r <= 2 ? 'Niedrig' : r <= 5 ? 'Mittel' : r <= 7 ? 'Hoch' : r <= 10 ? 'Sehr hoch' : 'Extrem';
  };

  // ── Rain ────────────────────────────────────────────────────────────────────────────────────────────────────────
  // What fell between the readings of one counter: [{ t, mm }]. A drop of more than a tenth is a fresh start (HA's own
  // rule for total_increasing), then the new value has fallen since; a smaller dip is a correction and adds nothing
  // until the counter is past its old value again. Back at the old value in one step soon after a drop (the station was
  // restarting and said 0) is no rain either.
  W.increments = function (rows) {
    var out = [], prev = null, drop = null;   // drop = { v, t, hit }: the value before the last fresh start
    (rows || []).forEach(function (r) {
      var v = r.v;
      if (v == null || v < 0) return;
      if (prev == null) { prev = v; return; }
      if (v < prev * 0.9) {
        drop = { v: prev, t: r.t, hit: v > 0 ? { t: r.t, mm: v } : null };
        if (drop.hit) out.push(drop.hit);
        prev = v;
        return;
      }
      if (v <= prev) return;
      var add = v - prev;
      if (drop && v >= drop.v * 0.999 && r.t - drop.t <= 30 * MIN) {
        if (drop.hit) out.splice(out.indexOf(drop.hit), 1);
        add = v - drop.v;
      }
      drop = null;
      if (add > 1e-9) out.push({ t: r.t, mm: Math.round(add * 1e4) / 1e4 });
      prev = v;
    });
    return out;
  };
  // The last 24 hours in columns: whole hours of the Display zone, the first and the last one cut. Hours before the
  // first reading stay null (nobody measured). → { total, whole, since, starts, vals }
  W.rain24 = function (rows, now, hass) {
    rows = (rows || []).filter(function (r) { return r.v != null; });
    var t0 = now - 24 * H, p = window.casoraWall(now, hass), hour = now - (p.minute * 60 + p.second) * 1000 - now % 1000;
    var starts = [];
    for (var k = 24; k >= 0; k--) { var s = hour - k * H; if (s + H > t0) starts.push(Math.max(s, t0)); }
    if (!rows.length) return null;
    var since = rows[0].t, vals = starts.map(function (s, i) { return (i + 1 < starts.length ? starts[i + 1] : now + 1) <= since ? null : 0; }), total = 0;
    W.increments(rows).forEach(function (x) {
      if (x.t < t0 || x.t > now) return;
      var i = starts.length - 1;
      while (i > 0 && starts[i] > x.t) i--;
      vals[i] = (vals[i] || 0) + x.mm;
      total += x.mm;
    });
    return { total: total, whole: since <= t0 + 10 * MIN, since: since, starts: starts, vals: vals };
  };

  // ── The station ─────────────────────────────────────────────────────────────────────────────────────────────────
  // Studio field → role.
  W.FIELDS = { wind_entity: 'wind', gust_entity: 'gust', bearing_entity: 'bearing', temp_entity: 'temp', humidity_entity: 'humidity',
    pressure_entity: 'pressure', rain_rate_entity: 'rate', rain_entity: 'rain', rain_week_entity: 'week', rain_month_entity: 'month',
    uv_entity: 'uv', solar_entity: 'solar' };
  var memo = { states: null, map: {} };
  var rolesOf = function (hass, id, vars) {
    // One drawing of a tile asks several times (text, colour, symbol) with the same states.
    var key = id + '|' + Object.keys(W.FIELDS).map(function (k) { return varId(vars, k) || ''; }).join(',');
    if (memo.states !== hass.states || memo.reg !== hass.entities) memo = { states: hass.states, reg: hass.entities, map: {} };
    if (memo.map[key]) return memo.map[key];
    var F = window.casoraWeatherStationFind, S = hass.states || {}, r = Object.assign({ batteries: [] }, F ? F.find(hass, id) : {});
    Object.keys(W.FIELDS).forEach(function (k) {
      var x = varId(vars, k), role = W.FIELDS[k];
      if (!x) return;
      r[role] = S[x] ? x : null;
      if (role === 'rain') {
        // A chosen rain sensor says itself what it counts; a rolling sum of 24 hours is shown as it is.
        r.rain_kind = (F && F.rainKind(hass, x)) || 'total';
        if (r.rain_kind === 'rate') { r.rate = varId(vars, 'rain_rate_entity') || x; r.rain = null; }
        if (r.rain_kind === '24h') { r.rain24 = x; r.rain = null; }
        if (r.rain_kind === 'day') r.day = x;
      }
    });
    // The tile's own sensor belongs to the station even when it has no device.
    if (F && S[id]) {
      var own = F.role(hass, id);
      if (own && own.role in r && !r[own.role]) r[own.role] = id;
    }
    memo.map[key] = r;
    return r;
  };
  // states: the template's own (button-card follows every entity read through it), else hass.states.
  W.model = function (hass, id, vars, states) {
    var S = states || (hass && hass.states) || {}, r = rolesOf(hass || {}, id, vars || {});
    var m = { id: id, roles: r };
    var val = function (role) {
      var st = r[role] && S[r[role]];
      return { id: r[role] || null, ok: usable(st), v: usable(st) ? numOf(st.state) : null, unit: String(((st || {}).attributes || {}).unit_of_measurement || ''), st: st || null };
    };
    ['wind', 'gust', 'temp', 'humidity', 'dew', 'feels', 'pressure', 'rate', 'day', 'week', 'month', 'rain24', 'uv', 'solar'].forEach(function (k) { m[k] = val(k); });
    var b = r.bearing && S[r.bearing];
    m.bearing = { id: r.bearing || null, v: usable(b) ? W.degrees(b.state) : null };
    m.rain = { id: r.rain || null, kind: r.rain_kind || null, unit: String((((r.rain && S[r.rain]) || {}).attributes || {}).unit_of_measurement || '') };
    m.windKmh = W.kmh(m.wind.v, m.wind.unit);
    m.gustKmh = W.kmh(m.gust.v, m.gust.unit);
    m.bft = W.beaufort(m.windKmh);
    m.calm = m.bft === 0 || (m.windKmh == null && m.wind.v === 0);
    m.storm = (m.gustKmh != null && W.beaufort(m.gustKmh) >= 8) || (m.windKmh != null && m.bft >= 8);
    m.raining = m.rate.v != null && m.rate.v > 0;
    m.ids = ['wind', 'gust', 'bearing', 'temp', 'humidity', 'dew', 'feels', 'pressure', 'rate', 'rain', 'day', 'week', 'month', 'rain24', 'uv', 'solar']
      .map(function (k) { return r[k]; }).filter(function (x, i, l) { return x && l.indexOf(x) === i; });
    m.live = m.ids.filter(function (x) { return usable(S[x]); });
    m.dead = !m.live.length;
    return m;
  };

  // ── Words and numbers ───────────────────────────────────────────────────────────────────────────────────────────
  var deg = function (v) { return nf(v, 1, 1) + '°'; };
  // Metres per second and Beaufort read with one decimal at most, the others whole.
  var speed = function (v, unit) { return /^m\/s$/i.test(unit) ? nf(v, 0, 1) : nf(v, 0, 0); };
  var speedU = function (x) { return isBft(x.unit) ? 'Bft' : x.unit; };
  var rainDig = function (unit) { return /^in/i.test(unit) ? 2 : 1; };
  var rain = function (v, unit) { var d = rainDig(unit); return nf(v, d, d); };
  var press = function (v, unit) { return /inhg/i.test(unit) ? nf(v, 2, 2) : /kpa/i.test(unit) ? nf(v, 1, 1) : nf(v, 0, 0); };
  var gustNow = function (m) { return m.gust.v != null ? { word: 'Böen', x: m.gust } : { word: 'Wind', x: m.wind }; };

  // ── Tile ────────────────────────────────────────────────────────────────────────────────────────────────────────
  var COLOR = { wind: 'var(--casora-color-teal, #4E9E95)', rain: 'var(--casora-color-blue, #5B8FC9)', storm: 'var(--casora-color-orange, #DE8A4E)' };
  var svgUrl = function (bodyHtml) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" '
      + 'stroke-linecap="round" stroke-linejoin="round">' + bodyHtml + '</svg>');
  };
  // The compass: its needle points the way the wind blows, as the arrow on the popup's ring; without a direction only the ring.
  W.compassUrl = function (from) {
    var a = from == null || !isFinite(from) ? null : Math.round(norm(Number(from) + 180));
    return svgUrl('<circle cx="12" cy="12" r="8.8"/>' + (a == null ? '<circle cx="12" cy="12" r="1.4" fill="#fff"/>'
      : '<g transform="rotate(' + a.toFixed(0) + ' 12 12)"><path d="M12 6.6l3 8.6-3-1.8-3 1.8z" fill="#fff" stroke-width="1.2"/></g>'));
  };
  W.rainUrl = function () {
    return svgUrl('<path d="M7 15.5a4.3 4.3 0 0 1 .5-8.5 5.6 5.6 0 0 1 10.6 1.6A3.5 3.5 0 0 1 17.5 15.5"/><path d="M9.5 15l-1 3M13 16.5l-1 3M16 15l-.6 2"/>');
  };
  W.tile = function (entity, hass, states, vars) {
    var m = W.model(hass, entity && entity.entity_id, vars, states);
    var t = m.temp.v != null ? deg(m.temp.v) : '', kind = m.storm ? 'storm' : m.raining ? 'rain' : 'wind', a = '', tail = '';
    var join = function (x, y) { return [x, y].filter(Boolean).join(' · '); };
    var out = { kind: kind, color: COLOR[kind], icon: kind === 'rain' ? W.rainUrl() : W.compassUrl(m.calm ? null : m.bearing.v) };
    var set = function (full, short, narrow) { out.full = full; out.short = short; out.narrow = narrow; return out; };
    if (m.dead) { var no = T('Nicht verfügbar'); return set(no, no, no); }
    if (kind === 'storm') {
      var g = gustNow(m);
      a = speed(g.x.v, g.x.unit) + ' ' + speedU(g.x);
      return set(join(T(g.word) + ' ' + a, t), T(g.word) + ' ' + a, a);
    }
    if (kind === 'rain') {
      a = rain(m.rate.v, m.rate.unit) + ' ' + m.rate.unit;
      return set(join(T('Regen') + ' ' + a, t), T('Regen') + ' ' + a, a);
    }
    if (m.wind.v != null) {
      a = speed(m.wind.v, m.wind.unit) + ' ' + speedU(m.wind);
      tail = m.calm ? T('Windstill') : T('Wind') + ' ' + a + (m.bearing.v != null ? ' ' + W.dirAbbr(m.bearing.v) : '');
      return set(join(t, tail), join(t, m.calm ? tail : a), t || (m.calm ? tail : a));
    }
    if (t) {
      a = m.humidity.v != null ? nf(m.humidity.v, 0, 0) + ' %' : '';
      return set(join(t, a), join(t, a), t);
    }
    // Neither wind nor temperature: a rain gauge, with what it knows.
    var r = m.rain24.v != null ? m.rain24 : m.day.v != null ? m.day : m.rate;
    a = r.v != null ? rain(r.v, r.unit) + ' ' + r.unit : '';
    if (a) return set(T('Regen') + ' ' + a, a, a);
    var rest = m.humidity.v != null ? nf(m.humidity.v, 0, 0) + ' %' : m.pressure.v != null ? press(m.pressure.v, m.pressure.unit) + ' ' + m.pressure.unit : T('Keine Daten');
    return set(rest, rest, rest);
  };
  W.tileState = function (entity, hass, states, vars) { return entity ? W.tile(entity, hass, states, vars).full : ''; };
  W.tileShort = function (entity, hass, states, vars, narrow) { var t = entity ? W.tile(entity, hass, states, vars) : {}; return (narrow ? t.narrow : t.short) || ''; };
  // variables.offline_members: the tile is offline when nothing of the station answers any more, not when one sensor does.
  W.member = function (entity, hass, states, vars) {
    if (!entity || !hass) return null;
    var m = W.model(hass, entity.entity_id, vars, states);
    return [m.live[0] || m.ids[0] || entity.entity_id];
  };

  // ── History (one request per question, kept five minutes) ───────────────────────────────────────────────────────
  var KEEP = 5 * MIN, cache = {}, parts = [];
  var kick = function (el) { try { if (window.casoraKick) window.casoraKick(el); } catch (e) { /* popup closed */ } };
  var remember = function (el) {
    parts = parts.filter(function (x) { return x && x.isConnected; });
    if (el && parts.indexOf(el) < 0) parts.push(el);
  };
  // HA's answer for one entity → [{ t, v }] (v null while it was unavailable).
  W.rows = function (list, start, read) {
    return (list || []).map(function (x) {
      var t = (x.lc != null ? x.lc : x.lu) * 1000;
      return { t: Math.max(isFinite(t) ? t : start, start), v: (read || numOf)(x.s) };
    });
  };
  // → { start, rows: { id: [..] } } or null while loading or without history.
  W.history = function (hass, key, ids, start, read) {
    ids = ids.filter(Boolean);
    if (!ids.length || !hass || typeof hass.callWS !== 'function') return null;
    var ck = key + '|' + ids.join(','), hit = cache[ck], now = Date.now();
    if (hit && (hit.busy || now - hit.at < KEEP)) return hit.data;
    var cell = cache[ck] = { at: now, busy: true, data: hit ? hit.data : null };
    hass.callWS({ type: 'history/history_during_period', start_time: new Date(start).toISOString(), end_time: new Date(now).toISOString(),
      entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }).then(function (r) {
      var rows = {};
      ids.forEach(function (id) { rows[id] = W.rows((r || {})[id], start, read); });
      cell.data = { start: start, rows: rows };
    }, function () { /* no recorder: the parts without history stay away */ }).then(function () {
      cell.busy = false;
      parts = parts.filter(function (x) { return x && x.isConnected; });
      parts.forEach(kick);
    });
    return cell.data;
  };
  // The rows of an entity with its current value at the end.
  var rowsOf = function (h, id, now, cur) {
    var l = h && h.rows && h.rows[id];
    return l && l.length ? (cur == null ? l : l.concat([{ t: now, v: cur }])) : null;
  };
  var todayOf = function (hass, m, now) {
    var start = window.casoraDayStart(now, hass), h = W.history(hass, 'day' + start, [m.temp.id, m.solar.id], start);
    var range = function (x) {
      var l = (rowsOf(h, x.id, now, x.v) || []).map(function (r) { return r.v; }).filter(function (v) { return v != null; });
      return l.length > 1 ? { lo: Math.min.apply(null, l), hi: Math.max.apply(null, l) } : null;
    };
    return { temp: m.temp.id ? range(m.temp) : null, solar: m.solar.id ? range(m.solar) : null };
  };
  var trendOf = function (hass, m, now) {
    if (m.pressure.v == null) return null;
    var h = W.history(hass, 'press', [m.pressure.id], now - 3 * H - 5 * MIN);
    return W.pressureTrend(h && h.rows[m.pressure.id], m.pressure.v, m.pressure.unit, now);
  };

  // ── Popup parts ─────────────────────────────────────────────────────────────────────────────────────────────────
  var CHART = 'weather-station-rain';
  // The rain columns are one chart element per section: a new number redraws the section, the chart moves into the new
  // slot instead of being built again.
  var mountRain = function (el, hass, stack) {
    if (!el) return;
    setTimeout(function () {
      var slot = el.shadowRoot && el.shadowRoot.querySelector('[data-casora-wx-rain]');
      if (!slot || !customElements.get('casora-chart')) return;
      var chart = el._casoraWxChart || (el._casoraWxChart = document.createElement('casora-chart'));
      var cfg = { type: 'custom:casora-chart', kind: 'stack', readout: 'hero', height: 66, stack: stack }, k = JSON.stringify(cfg);
      if (chart._casoraWxKey !== k) { chart._casoraWxKey = k; chart.setConfig(cfg); }
      if (chart.hass !== hass) chart.hass = hass;
      if (chart.parentNode !== slot) slot.appendChild(chart);
    }, 0);
  };
  var clock = function (t, hass) {
    var C = window.casoraChart, tz = window.casoraTimeZone ? window.casoraTimeZone(hass) : undefined;
    if (C && C.hm) return C.hm(t, window.casoraUse12 ? window.casoraUse12(hass) : undefined, tz);
    var p = window.casoraWall(t, hass);
    return (p.hour < 10 ? '0' : '') + p.hour + ':' + (p.minute < 10 ? '0' : '') + p.minute;
  };
  // Labels under the columns: every sixth hour of the clock, the first column's own time when there is room, „Jetzt“.
  W.rainTicks = function (starts, hass) {
    var n = starts.length, out = [];
    starts.forEach(function (t, i) {
      var p = window.casoraWall(t, hass);
      if (p.hour % 6 === 0 && p.minute < 1 && i >= 2 && i <= n - 4) out.push({ i: i, text: clock(t, hass) });
    });
    if (out.length && out[0].i >= 5) {
      // The first column starts in the middle of an hour: its label is the next full one.
      out.unshift({ i: 1, text: clock(starts[1], hass), at: 'start' });
    }
    return out.concat([{ i: n - 1, text: T('Jetzt'), at: 'end' }]);
  };
  W.rainPart = function (hass, m, now) {
    var h = m.rain.id ? W.history(hass, 'rain', [m.rain.id], now - 25 * H) : null, st = m.rain.id && hass.states[m.rain.id];
    var rows = m.rain.id ? rowsOf(h, m.rain.id, now, usable(st) ? numOf(st.state) : null) : null;
    var r = rows ? W.rain24(rows, now, hass) : null, out = { now: m.raining ? m.rate : null, week: m.week, month: m.month, bars: r };
    var head = function (v, unit, word) { out.value = v; out.unit = unit; out.word = word; return out; };
    if (r && r.whole) return head(r.total, m.rain.unit, T('letzte 24 Stunden'));
    if (m.rain24.v != null) return head(m.rain24.v, m.rain24.unit, T('letzte 24 Stunden'));
    if (m.day.v != null) return head(m.day.v, m.day.unit, T('heute'));
    if (r) return head(r.total, m.rain.unit, T('seit') + ' ' + clock(r.since, hass));
    if (m.rate.v != null && !m.rain.id) { out.now = null; return head(m.rate.v, m.rate.unit, T('jetzt')); }
    return out;
  };
  var rainHtml = function (UI, hass, m, now, el) {
    var r = W.rainPart(hass, m, now), esc = UI.esc, side = [];
    if (r.now) side.push({ v: rain(r.now.v, r.now.unit), w: r.now.unit + ' ' + T('jetzt') });
    [[r.week, 'Woche'], [r.month, 'Monat']].forEach(function (x) { if (x[0].v != null) side.push({ v: rain(x[0].v, x[0].unit), w: x[0].unit + ' ' + T(x[1]) }); });
    if (r.value == null && !side.length) {
      // A sensor is there but silent; while its history loads the plate keeps its place.
      return UI.group([{ entity: m.rain.id || m.rate.id || m.rain24.id || m.day.id, icon: 'mdi:weather-rainy', label: T('Regen'), value: T(m.dead ? 'Nicht verfügbar' : 'Keine Daten') }], T('Regen'));
    }
    if (r.bars) {
      var u = r.bars.starts, whens = u.map(function (t, i) { return i === u.length - 1 ? T('Diese Stunde') : clock(t, hass) + '–' + clock(u[i + 1], hass); });
      mountRain(el, hass, { quiet: true, vals: r.bars.vals.map(function (v) { return v == null ? null : Math.round(v * 100) / 100; }), whens: whens, ticks: W.rainTicks(u, hass),
        unit: m.rain.unit, decimals: rainDig(m.rain.unit), color: 'var(--casora-color-blue, #5B8FC9)', read: CHART, label: 'Regen' });
    }
    return UI.label(T('Regen')) + '<div class="hui-plate" style="background:var(--casora-pv-stack-fill, var(--casora-soft-row-fill, rgba(140,115,90,0.07)));'
      + 'border-radius:var(--casora-pv-stack-radius, 20px);padding:18px 20px 12px;text-align:left;">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">'
      + '<div style="min-width:0;">' + (r.value == null ? '' : '<div style="display:flex;align-items:baseline;gap:5px;line-height:1.05;">'
        + '<span class="hui-st-n" data-casora-read="' + esc(CHART) + '" data-casora-read-bare="" style="font-size:40px;font-weight:800;letter-spacing:-0.03em;font-variant-numeric:tabular-nums;">' + esc(rain(r.value, r.unit)) + '</span>'
        + '<span class="hui-st-u" style="font-size:18px;font-weight:700;color:var(--casora-soft-sub, var(--secondary-text-color));">' + esc(r.unit) + '</span></div>'
        + '<div data-casora-read-when="" style="font-size:14px;font-weight:500;margin-top:4px;color:var(--casora-soft-sub, var(--secondary-text-color));">' + esc(r.word) + '</div>') + '</div>'
      + '<div style="flex:none;text-align:right;font-size:14px;font-weight:500;line-height:1.5;font-variant-numeric:tabular-nums;color:var(--casora-soft-sub, var(--secondary-text-color));">' + side.map(function (x) {
        return '<div><b style="font-weight:700;color:var(--primary-text-color);">' + esc(x.v) + '</b> ' + esc(x.w) + '</div>';
      }).join('') + '</div></div>'
      + (r.bars ? '<div data-casora-wx-rain="" style="min-height:66px;margin-top:14px;pointer-events:auto;"></div>' : '<div style="height:6px;"></div>') + '</div>';
  };
  var TREND = { down: ['Luftdruck fällt', 'Fällt seit 3 Std.'], up: ['Luftdruck steigt', 'Steigt seit 3 Std.'], flat: ['Luftdruck gleichbleibend', 'Gleichbleibend'] };
  W.readings = function (hass, m, now) {
    var rows = [], day = todayOf(hass, m, now), na = T('Nicht verfügbar');
    var add = function (x, icon, tone, label, value, sub) {
      if (!x.id) return;
      rows.push({ entity: x.id, icon: icon, iconTone: tone, label: T(label), sub: x.v == null ? null : sub || null, value: x.v == null ? na : value(x.v), valueTone: x.v == null ? 'warn' : null });
    };
    var orange = 'var(--casora-color-orange, #DE8A4E)', teal = 'var(--casora-color-teal, #4E9E95)', blue = 'var(--casora-color-blue, #5B8FC9)', yellow = 'var(--casora-color-yellow, #E8B04A)';
    if (m.wind.id) {   // without wind the temperature is the stage
      var feel = m.feels.v != null && m.temp.v != null && Math.abs(m.feels.v - m.temp.v) >= (isF(m.temp.unit) ? 4 : 2) ? T('Gefühlt') + ' ' + deg(m.feels.v) : null;
      add(m.temp, 'mdi:thermometer', orange, 'Temperatur', deg, [day.temp ? T('Heute') + ' ' + deg(day.temp.lo) + ' ' + T('bis') + ' ' + deg(day.temp.hi) : feel].filter(Boolean).join(' · '));
    }
    var dew = m.dew.v != null ? m.dew.v : W.dewPoint(m.temp.v, m.humidity.v, m.temp.unit);
    add(m.humidity, 'mdi:water-outline', teal, 'Luftfeuchte', function (v) { return nf(v, 0, 0) + ' %'; }, dew == null ? null : T('Taupunkt') + ' ' + deg(dew));
    var tr = trendOf(hass, m, now);
    add(m.pressure, 'mdi:gauge', blue, 'Luftdruck', function (v) { return press(v, m.pressure.unit) + ' ' + m.pressure.unit; }, tr ? T(TREND[tr][1]) : null);
    add(m.uv, 'mdi:white-balance-sunny', yellow, 'UV-Index', function (v) { return nf(v, 0, 1); }, m.uv.v == null ? null : T(W.uvWord(m.uv.v)));
    add(m.solar, 'mdi:weather-sunset-up', yellow, 'Sonne', function (v) { return nf(v, 0, 0) + ' ' + m.solar.unit; },
      day.solar && day.solar.hi > 0 ? T('Höchstwert heute') + ' ' + nf(day.solar.hi, 0, 0) : null);
    (m.roles.batteries || []).forEach(function (id) {
      var st = hass.states[id], n = usable(st) ? numOf(st.state) : null, low = id.indexOf('binary_sensor.') === 0 ? !!st && st.state === 'on' : n != null && window.casoraBattery.level(n) !== 'ok';
      if (low) rows.push({ entity: id, icon: 'mdi:battery-alert-variant-outline', iconTone: 'warn', label: T('Batterie'), value: n != null ? nf(n, 0, 0) + ' %' : T('Schwach'), valueTone: 'warn' });
    });
    return rows;
  };
  var stageHtml = function (UI, hass, m, now) {
    var na = T('Nicht verfügbar');
    if (m.wind.id) {
      var shown = m.wind.v != null && !m.calm && m.bearing.v != null, arc = null;
      if (shown) {
        var h = W.history(hass, 'dir', [m.bearing.id], now - H, W.degrees);
        arc = W.spread(h && h.rows[m.bearing.id], now, m.bearing.v);
      }
      var gust = m.gust.v != null && m.wind.v != null && m.gust.v > m.wind.v ? T('Böen bis') + ' ' + speed(m.gust.v, m.gust.unit) + (m.gust.unit === m.wind.unit ? '' : ' ' + speedU(m.gust)) : null;
      return UI.stage('chart', { caption: T('Wind'), value: m.wind.v == null ? '–' : speed(m.wind.v, m.wind.unit), unit: m.wind.v == null ? '' : speedU(m.wind),
        trend: m.wind.v == null ? na : shown ? W.dirWord(m.bearing.v) : null, foot: gust, state: m.wind.v == null ? 'na' : null,
        ring: { min: 0, max: 100, value: 0, color: 'var(--casora-color-teal, #4E9E95)',
          compass: { from: shown ? m.bearing.v : null, arc: arc, letters: [0, 90, 180, 270].map(W.dirAbbr) } } });
    }
    var f = isF(m.temp.unit), d = todayOf(hass, m, now).temp, unit = f ? '°F' : '°C';
    var R = window._casoraTempRange ? window._casoraTempRange(d ? d.lo : null, d ? d.hi : null, m.temp.v, f) : { min: f ? 14 : -10, max: f ? 95 : 35, band: null };
    return UI.stage('chart', { caption: T('Temperatur'), value: m.temp.v == null ? '–' : nf(m.temp.v, 1, 1), unit: m.temp.v == null ? '' : unit,
      trend: m.temp.v == null ? na : m.feels.v != null ? T('Gefühlt') + ' ' + deg(m.feels.v) : null, state: m.temp.v == null ? 'na' : null,
      ring: m.temp.v == null ? { min: 0, max: 100, value: 0 }
        : { min: R.min, max: R.max, value: m.temp.v, temp: f ? 'F' : 'C', band: R.band, bandLabels: d ? [deg(d.lo), deg(d.hi)] : null, dot: true } });
  };
  W.sec = function (part, c, states, hass, el) {
    var UI = window._casoraUI;
    if (!UI || !c || !hass) return '';
    var h = states && states !== hass.states ? Object.assign({}, hass, { states: states }) : hass, now = Date.now();
    var m = W.model(h, c.id, c.vars);
    remember(el);
    if (part === 'hero') {
      if (m.dead) return UI.line(T('Nicht verfügbar'), [], { tone: 'bad' });
      var tr = trendOf(h, m, now), words = [];
      if (m.bft != null) words.push(W.beaufortWord(m.bft));
      if (!m.wind.id && m.raining) words.push(T('Es regnet'));
      if (tr && (tr !== 'flat' || !words.length)) words.push(T(TREND[tr][0]));
      return words.length ? UI.line(words[0], words.slice(1)) : '';
    }
    if (part === 'stage') return stageHtml(UI, h, m, now);
    if (part === 'rain') return rainHtml(UI, h, m, now, el);
    if (part === 'readings') { var rows = W.readings(h, m, now); return rows.length ? UI.group(rows, T('Messwerte')) : ''; }
    return '';
  };

  // ── Popup ───────────────────────────────────────────────────────────────────────────────────────────────────────
  W.v3 = function () {
    var UI = window._casoraUI;
    if (!(UI && UI.stage && UI.soft && UI.soft() && window._casoraSoftKit)) return false;
    try { var v = localStorage.getItem('casora_popup_variant'); return !v || v === 'v3'; } catch (e) { return true; }
  };
  // Popup accent: the tile's circle (DP-15).
  (window._casoraRingHueHooks = window._casoraRingHueHooks || []).push(function (src, key) {
    if (!/\bcasora_weather_station\b/.test(key) || !src || !src._stateObj) return null;
    var ha = document.querySelector('home-assistant');
    return { hue: ha && ha.hass ? W.tile(src._stateObj, ha.hass, null, src._config && src._config.variables).color : COLOR.wind, off: false };
  });
  // The Verlauf: up to three readings with their own scale and a switch, the three the weather is read from first.
  // The short word for the switch („Druck“ alone is the phrase for printing).
  var pressTab = function () { var t = T('Verlauf Druck'); return t === 'Verlauf Druck' ? 'Druck' : t; };
  W.series = function (m) {
    return [[m.temp, 'Temperatur', 'var(--casora-color-orange, #DE8A4E)'], [m.wind, 'Wind', 'var(--casora-color-teal, #4E9E95)'],
      [m.pressure, pressTab(), 'var(--casora-color-blue, #5B8FC9)'], [m.humidity, 'Luftfeuchte', 'var(--casora-color-teal, #4E9E95)'],
      [m.solar, 'Sonne', 'var(--casora-color-yellow, #E8B04A)']].filter(function (x) { return x[0].id && x[0].st; }).slice(0, 3)
      .map(function (x) { return { entity: x[0].id, name: x[1], unit: window.casoraNoEval ? window.casoraNoEval(x[0].unit) : x[0].unit, color: x[2] }; });
  };
  W.popup = function (entity, hass, vars) {
    var id = entity && entity.entity_id;
    if (!id || !hass) return { type: 'vertical-stack', cards: [] };
    var m = W.model(hass, id, vars), S = hass.states || {}, ids = m.ids.length ? m.ids : [id];
    if (!W.v3()) return { type: 'vertical-stack', cards: [{ type: 'entities', entities: ids.filter(function (x) { return S[x]; }) }] };
    var KIT = window._casoraSoftKit, keep = {};
    Object.keys(W.FIELDS).forEach(function (k) { var v = varId(vars, k); if (v) keep[k] = v; });
    var cj = JSON.stringify({ id: id, vars: keep });
    var call = function (p) { return 'return window._casoraWeatherStation ? window._casoraWeatherStation.sec(' + JSON.stringify(p) + ', ' + cj + ', states, hass, this) : "";'; };
    var of = function () { return Array.prototype.map.call(arguments, function (k) { return (m[k] || {}).id; }).filter(Boolean); };
    var sec = function (part, watch) { return { card: KIT.secCard(watch, call(part), S) }; };
    var f = { hero: sec('hero', of('wind', 'pressure', 'rate')) };
    if (m.wind.id || m.temp.id) f.stage = sec('stage', m.wind.id ? of('wind', 'gust', 'bearing') : of('temp', 'feels'));
    if (of('rain', 'rain24', 'day', 'week', 'month', 'rate').length) f.rain = sec('rain', of('rain', 'rain24', 'day', 'week', 'month', 'rate'));
    if ((m.wind.id && m.temp.id) || of('humidity', 'pressure', 'uv', 'solar').length) f.readings = sec('readings', of('temp', 'feels', 'dew', 'humidity', 'pressure', 'uv', 'solar').concat(m.roles.batteries || []));
    var ser = W.series(m);
    if (ser.length) f.chart = { card: { type: 'custom:casora-chart', kind: 'line', span: '24h', source: 'history', title: 'Verlauf · 24 Std.', series: ser, height: 120,
      readout: 'own', plate: true, tabs: 'fit', display_zone: true }, do_not_eval: true };
    // On a phone the rain stands between the compass and the Verlauf (charts before lists); KIT.layout would put the
    // Verlauf right under the stage, so there it is an ordinary section in the given order.
    var narrow = window.innerWidth <= 760;
    return KIT.layout({ fields: f, top: ['hero'], stage: f.stage ? 'stage' : null, left: [], right: narrow ? ['rain', 'chart', 'readings'] : ['chart', 'rain', 'readings'],
      history: narrow ? false : undefined, narrowOrder: narrow ? ['stage', 'rain', 'chart', 'readings'] : undefined, entity: id });
  };
})();
