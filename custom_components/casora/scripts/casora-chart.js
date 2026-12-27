// casora-chart.js – Casora's own chart card (replaces apexcharts-card, 1.2).
// Lovelace card custom:casora-chart, SVG, no third-party library. Direction A "calm":
// 2 px line, area 12 % → 0, dotted guide lines, scale on the right, reading through the
// big number (own or the popup's hero number) instead of a floating tooltip.
//   { type: 'custom:casora-chart', kind: 'line'|'bar'|'heat'|'spark', mini (heat on a tile), span: '48h' | '7d' | '1y',
//     series: [{ entity, name, color, unit, decimals, map, guides: [low, high] (dotted reference lines, line only) }], source: 'auto'|'history'|'stats'|'change',
//     agg: 'mean'|'max', bucket: '1h', period: 'hour'|'day'|'month' (statistics period = bar bucket),
//     height, y: { min, max, labels, span (smallest range shown) }, step, readout: 'own'|'hero'|'none', legend,
//     selected: index or entity of the series shown first (switch),
//     read_as: entity whose hero number reads along, plate, title }
//   Bars: one bucket per hour / day / month (period), up to four series side by side; one series keeps the
//     accent colour and the Ø line over the whole buckets, several take their own colours and a legend.
//   Fixed columns without a history (e.g. fuel "typical day"): kind: 'bar', points: [{ t, v, color, tick }],
//     unit, decimals, focus: 'min' (default reading = lowest value, "Cheapest, 19:00").
//   Stacked bars from buckets the caller has summed (energy per device, 48-energie-verlauf.js): kind: 'stack',
//     stack: { per: 'hour'|'day', starts, cur, unit, decimals, avg, label, read, series: [{ name, color, opacity, dot, vals }] } (dot 'ring': legend dot as a ring).
// casora-esc:begin – canonical HTML escaping, the same block in every file that loads on its own
// (checked by dev/unit/html_escape.mjs). Every value that goes into an HTML string goes through one of these:
//   casoraEsc(v)      text and quoted attribute values: & < > " ' as entities
//   casoraEscJs(v)    inside a quoted JS string of an inline handler (onclick="f('…')"): JS-escaped, then HTML-escaped
//   casoraSafeUrl(u)  href/src: '' for javascript:, vbscript: and data: other than images, else escaped
(function () {
  if (window.casoraEsc) return;
  var MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return MAP[c]; }); };
  window.casoraEsc = esc;
  window.casoraEscJs = function (v) {
    return esc(String(v == null ? '' : v).replace(/[\\'"`<>&\n\r\u2028\u2029]/g, function (c) {
      return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4);
    }));
  };
  window.casoraSafeUrl = function (u) {
    var s = String(u == null ? '' : u).trim();
    var k = s.replace(/[\u0000-\u0020\u007f-\u009f]/g, '').toLowerCase();
    if (/^(?:javascript|vbscript|data):/.test(k) && !/^data:image\//.test(k)) return '';
    return esc(s);
  };
})();
// casora-esc:end

(function () {
  'use strict';
  var H = 36e5, MIN = 6e4, DAY = 864e5, NS = 'http://www.w3.org/2000/svg';
  var C = {};
  C.ms = function (s) {
    var m = /^(\d+(?:\.\d+)?)\s*(min|h|d|y)$/.exec(String(s || '').trim());
    return m ? m[1] * (m[2] === 'min' ? MIN : m[2] === 'h' ? H : m[2] === 'y' ? 365 * DAY : DAY) : 0;
  };
  /* "Nice" scale with n steps; a flat line (21.3999… against 21.4) gets ±1. */
  C.nice = function (lo, hi, n, min0) {
    if (min0 && lo > 0) lo = 0;
    if (!(hi - lo > 1e-9 * Math.max(1, Math.abs(hi)))) { if (min0 && lo >= 0) hi = hi > 0 ? hi * 2 : 1; else { lo -= 1; hi += 1; } }
    var raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    var step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
    var a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, t = [];
    for (var i = 0, v = a; v <= b + step / 2 && i < 50; i++, v = a + i * step) t.push(+v.toFixed(10) || 0);
    return { lo: a, hi: b, ticks: t, step: step };
  };
  /* Summarise: mean (or maximum) per window; empty windows carry the last value on. */
  C.bucket = function (pts, t0, t1, ms, agg) {
    var out = [], i = 0, last = null;
    while (i < pts.length && pts[i][0] < t0) last = pts[i++][1];
    for (var k = t0; k < t1; k += ms) {
      var s = 0, n = 0, mx = -Infinity;
      while (i < pts.length && pts[i][0] < k + ms) { var v = pts[i++][1]; s += v; n++; if (v > mx) mx = v; last = v; }
      var val = n ? (agg === 'max' ? mx : s / n) : last;
      if (val != null) out.push([Math.min(k + ms / 2, t1), val]);
    }
    if (last != null && out.length) out[out.length - 1] = [t1, out[out.length - 1][1]];
    return out;
  };
  /* The line ends at the live state, not at the last window's mean (statistics lag up to an hour). */
  C.live = function (b, t1, v) {
    if (b.length && v != null && isFinite(v)) b[b.length - 1] = [t1, v];
    return b;
  };
  // Two zones (casora-time.js): bars and the heatmap are Home Assistant's own hours, days and months (its statistics are
  // cut in the Home zone), so their edges and names are the Home zone's. A line shows instants: its axis and reading
  // follow the Display zone, like the clock and the "since" texts next to it.
  /* Day starts (Home zone, 23/25-hour days around the clock change come out right), the last one = today. */
  C.days = function (now, n, hass) {
    var out = [];
    for (var i = n - 1; i >= 0; i--) out.push(window.casoraHomeDayStart(now, hass, -i));
    return out;
  };
  // Date key of the first of a wall clock's month, moved by k months.
  var firstOf = function (w, k) { return new Date(Date.UTC(w.year, w.month - 1 + k, 1)).toISOString().slice(0, 10); };
  /* Bucket starts for bars: n whole hours / days / months (Home zone), the last one holds "now". */
  C.starts = function (now, per, n, hass) {
    if (per === 'day') return C.days(now, n, hass);
    var w = window.casoraHomeWall(now, hass), out = [];
    // Hours count back in real time from the running one: counted by the clock, a change skips one or doubles one.
    var hour = now - (w.minute * 60 + w.second) * 1000 - now % 1000;
    for (var i = n - 1; i >= 0; i--) {
      out.push(per === 'month' ? window.casoraHomeDayStart(firstOf(w, -i), hass) : hour - i * H);
    }
    return out;
  };
  /* Heatmap (issue 100): rows are Home zone days with 24 hour columns (up to 60 days; 24 h = yesterday and today), or
     months with 31 day columns (the year). plan(span) → { per: statistics period of one cell, n: rows }. */
  C.heatPlan = function (spanMs) {
    if (spanMs > 60 * DAY) return { per: 'day', n: 12 };
    return { per: 'hour', n: Math.max(2, Math.round(spanMs / DAY)) };
  };
  C.heatStarts = function (now, per, n, hass) { return per === 'day' ? C.starts(now, 'month', n, hass) : C.days(now, n, hass); };
  /* Raster points [[t, v], …] into the heatmap grid. A cell is { t, v } (v null = gap: the hour has passed
     without a value) or null (not drawn: still running, in the future, or an hour the clock change skipped).
     Cells are Home zone hours: the column is the hour (or day of the month), so 23/25-hour days come out right; the
     doubled hour of the autumn change holds both buckets (agg 'sum' adds them, else their mean). carry: a value
     holds until the next one (raw history, where an hour without a change keeps the state). */
  C.heat = function (pts, now, per, n, agg, carry, hass) {
    var wall = function (t) { return window.casoraHomeWall(t, hass); };
    var starts = C.heatStarts(now, per, n, hass), cols = per === 'day' ? 31 : 24, rows = [], lo = null, hi = null, count = 0;
    var last = !starts.length ? 0 : per === 'day' ? window.casoraHomeDayStart(firstOf(wall(starts[n - 1]), 1), hass) : window.casoraHomeDayStart(starts[n - 1], hass, 1);
    var acc = {}, sorted = (pts || []).filter(function (p) { return p && isFinite(p[0]) && p[1] != null && isFinite(p[1]); })
      .slice().sort(function (a, b) { return a[0] - b[0]; });
    var r = 0, prev = null;
    sorted.forEach(function (p) {
      if (p[0] < starts[0]) { prev = +p[1]; return; }
      if (p[0] >= last) return;
      while (r < n - 1 && p[0] >= starts[r + 1]) r++;
      var w = wall(p[0]), c = per === 'day' ? w.day - 1 : w.hour, k = r + ':' + c;   // display-zone: value, a map key
      var a = acc[k] || (acc[k] = { s: 0, n: 0 });
      a.s += +p[1]; a.n++;
    });
    for (var i = 0; i < n; i++) {
      var s = wall(starts[i]), cells = [];
      for (var c = 0; c < cols; c++) {
        var t = per === 'day' ? window.casoraHomeDayStart(starts[i], hass, c) : window.casoraHomeDayTime(starts[i], c * 60, hass);
        var td = wall(t);
        // Day 31 of a 30-day month, or 02:00 on the spring change (comes out as 03:00): no such cell.
        if (per === 'day' ? td.month !== s.month : td.hour !== c || td.day !== s.day) { cells.push(null); continue; }
        var end = per === 'day' ? window.casoraHomeDayStart(t, hass, 1) : t + H;
        // A doubled autumn hour lasts two hours.
        if (per === 'hour' && wall(end).hour === c) end += H;
        var a = acc[i + ':' + c], v = a ? (agg === 'sum' ? a.s : a.s / a.n) : null;
        if (end > now && v == null) { cells.push(null); continue; }
        if (v == null && carry && prev != null && t < now) v = prev;
        if (v != null) { prev = v; count++; if (lo == null || v < lo) lo = v; if (hi == null || v > hi) hi = v; }
        cells.push({ t: t, v: v });
      }
      rows.push({ t: starts[i], cells: cells });
    }
    return { per: per, cols: cols, rows: rows, lo: lo, hi: hi, count: count };
  };
  /* Share of a value on the colour scale (0 … 1); a flat grid sits in the middle. */
  C.heatShare = function (v, lo, hi) { return hi - lo > 1e-9 ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 0.5; };
  C.mono = function (p) {
    var n = p.length, f = function (v) { return Math.round(v * 10) / 10; };
    if (!n) return '';
    var s = 'M' + f(p[0][0]) + ',' + f(p[0][1]);
    if (n < 3) return n === 2 ? s + 'L' + f(p[1][0]) + ',' + f(p[1][1]) : s;
    var dx = [], m = [], t = [], i;
    for (i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0] || 1e-6; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    for (i = 0; i < n - 1; i++) {
      var h = dx[i] / 3;
      s += 'C' + f(p[i][0] + h) + ',' + f(p[i][1] + t[i] * h) + ',' + f(p[i + 1][0] - h) + ',' + f(p[i + 1][1] - t[i + 1] * h) + ',' + f(p[i + 1][0]) + ',' + f(p[i + 1][1]);
    }
    return s;
  };
  C.stepPath = function (p) {
    return p.map(function (q, i) { return (i ? 'H' + q[0].toFixed(1) + 'V' : 'M' + q[0].toFixed(1) + ',') + q[1].toFixed(1); }).join('');
  };
  /* Time axis: step so that labels sit ≥ 64 px apart; whole hours/days of the Display zone. Over 90 days: month starts. */
  C.xTicks = function (t0, t1, w, hass) {
    var out = [], i;
    if (t1 - t0 > 90 * DAY) {
      var d0 = window.casoraWall(t0, hass), every = Math.max(1, Math.ceil(64 / (w / ((t1 - t0) / (30.4 * DAY)))));
      for (i = 0; i < 40; i++) {
        var tm = window.casoraDayStart(firstOf(d0, i + 1), hass);
        if (tm >= t1 - 10 * DAY) break;
        if (tm >= t0 && i % every === 0) out.push({ t: tm, day: true, mon: true });
      }
      return out;
    }
    var st = [15 * MIN, 30 * MIN, H, 2 * H, 3 * H, 6 * H, 12 * H, DAY, 2 * DAY, 7 * DAY], step = st[st.length - 1];
    for (i = 0; i < st.length; i++) if (w / ((t1 - t0) / st[i]) >= Math.max(72, w / 6)) { step = st[i]; break; }
    // Count by the clock, also across the clock change (spring: the missing hour is skipped;
    // autumn: if the first 02:00 lies before t0, the second one counts).
    var sm = step / MIN;
    for (var k = step > DAY ? 1440 : 0; k < 1e6; k += sm) {
      var u = window.casoraDayTime(t0, k, hass), t = window.casoraWall(u, hass), m = t.hour * 60 + t.minute;
      if (u < t0 && window.casoraWall(u + H, hass).hour === t.hour) u += H;
      if (u >= t1 - step * 0.3) break;
      if (u >= t0 && m === k % 1440) out.push({ t: u, day: !m && step >= 6 * H });
    }
    return out;
  };
  // Closer steps (a chart with display_zone: true, spans up to two days): whole hours of the same clock.
  C.zoneTicks = function (t0, t1, w, hass) {
    var out = [], st = [H, 2 * H, 3 * H, 6 * H, 12 * H], step = 12 * H, i;
    for (i = 0; i < st.length; i++) if (w / ((t1 - t0) / st[i]) >= Math.max(60, w / 6)) { step = st[i]; break; }
    var p = window.casoraWall(t0, hass), t = t0 - (p.minute * 60 + p.second) * 1000 - t0 % 1000;
    for (; t < t1 - step * 0.3; t += H) if (t >= t0 && window.casoraWall(t, hass).hour % (step / H) === 0) out.push({ t: t });
    return out;
  };
  C.lang = function () { try { return (window.casoraLocale && window.casoraLocale()) || 'de'; } catch (e) { return 'de'; } };
  C.tr = function (s) { try { return window.casoraTr ? window.casoraTr(s) : s; } catch (e) { return s; } };
  // One formatter per language and options: toLocaleString with options builds a new one on every call (~10–80 µs),
  // and the reading formats a number and a time on every pointer move.
  var fmts = {};
  var F = function (k, o) {
    var l = C.lang(), key = k + l + JSON.stringify(o);
    return fmts[key] || (fmts[key] = k === 'n' ? new Intl.NumberFormat(l, o) : new Intl.DateTimeFormat(l, o));   // display-zone: device, o carries the zone the caller chose
  };
  var D = function (t, o) { t = +t; return isFinite(t) ? F('d', o).format(t) : 'Invalid Date'; };
  C.nf = function (v, d) {
    if (Math.abs(v) < 0.5 * Math.pow(10, -d)) v = 0;
    return F('n', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  };
  // timeZone: a zone to show it in (the "since" texts); left out, the device's.
  C.hm = function (t, h12, timeZone) {
    if (h12 == null && window.casoraUse12) h12 = window.casoraUse12();   // no choice passed: the profile's, else the language's
    var o = { hour: h12 ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: h12 ? 'h12' : 'h23' }; if (timeZone) o.timeZone = timeZone;
    return D(t, o);
  };
  C.wd = function (t, timeZone) { return D(t, { weekday: 'short', timeZone: timeZone }).replace('.', ''); };
  C.dm = function (t, timeZone) { return D(t, { day: 'numeric', month: 'numeric', timeZone: timeZone }); };
  C.dayLong = function (t, timeZone) { return D(t, { weekday: 'long', day: 'numeric', month: 'long', timeZone: timeZone }); };
  C.mon = function (t, timeZone) { return D(t, { month: 'short', timeZone: timeZone }).replace('.', ''); };
  C.monLong = function (t, timeZone) { return D(t, { month: 'long', year: 'numeric', timeZone: timeZone }); };
  // The instant whose UTC clock is the Home zone wall clock of t: the names of HA's buckets, read with 'UTC'.
  C.homeWall = function (t, hass) {
    var w = window.casoraHomeWall(t, hass);
    return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
  };
  C.uhr = function (s) { return /^de/.test(C.lang()) ? s + ' Uhr' : s; };
  // "Heute, 14:00" / "Mi, 14:00" of an hour bucket, in the Home zone.
  C.homeWhen = function (t, now, h12, hass) {
    var u = C.homeWall(t, hass), same = new Date(u).toISOString().slice(0, 10) === new Date(C.homeWall(now, hass)).toISOString().slice(0, 10);
    return C.uhr((same ? C.tr('Heute') : C.wd(u, 'UTC')) + ', ' + C.hm(u, h12, 'UTC'));
  };
  // The same of an instant on a line, in the Display zone.
  C.zoneWhen = function (t, now, h12, hass) {
    var tz = window.casoraTimeZone(hass), same = window.casoraDayKey(t, hass) === window.casoraDayKey(now, hass);
    return C.uhr((same ? C.tr('Heute') : C.wd(t, tz)) + ', ' + C.hm(t, h12, tz));
  };
  // Smallest scale: y.span, else 1° for a temperature.
  C.minSpan = function (y, u) { return y.span > 0 ? y.span : /°/.test(u || '') ? 1 : 0; };
  /* Device colours (iOS tones from the callers) → one of the four checked chart steps. */
  C.color = function (c) {
    c = String(c || '').trim();
    if (!c) return 'var(--cc1)';
    if (/^c[1-4]$/.test(c)) return 'var(--c' + c + ')';
    if (c === 'accent') return 'var(--cacc)';
    // D9 (1.2): sparklines neutral in the text tone; colour only in the popup.
    if (c === 'spark') return 'var(--casora-chart-spark, var(--cink3))';
    var m = /^#([0-9a-f]{6})$/i.exec(c);
    if (!m) return c;
    var r = parseInt(m[1].slice(0, 2), 16) / 255, g = parseInt(m[1].slice(2, 4), 16) / 255, b = parseInt(m[1].slice(4), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d < 0.12) return 'var(--cink3)';
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    return 'var(--cc' + (h < 42 || h >= 330 ? 2 : h < 70 ? 4 : h < 175 ? 3 : 1) + ')';
  };
  // Tap: click or a finger lifted in place (button-card cancels touchend: no click, #58); no click echo.
  var onTap = C.onTap = function (b, fn) {
    var t0, at = 0, pt = function (ev, k) { return ev[k] && ev[k].length === 1 && ev[k][0]; };
    b.addEventListener('touchstart', function (ev) { t0 = pt(ev, 'touches'); }, { passive: true });
    b.addEventListener('touchend', function (ev) {
      var s = t0, t = pt(ev, 'changedTouches');
      t0 = null;
      if (!s || !t || Math.abs(t.clientX - s.clientX) > 10 || Math.abs(t.clientY - s.clientY) > 10) return;
      at = Date.now(); window._casoraSuppressDismiss = at + 600;
      ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
      fn();
    });
    b.addEventListener('click', function (ev) { ev.stopPropagation(); if (Date.now() - at > 700) fn(); });
  };

  var rawKey = function (s) { return s.attribute ? s.entity + '#' + s.attribute : s.entity; };

  window.casoraChart = C;
  if (typeof customElements === 'undefined' || customElements.get('casora-chart')) return;

  var CSS = ':host{display:block;position:relative;text-align:left;--cc1:var(--casora-chart-c1,#4A7DBA);--cc2:var(--casora-chart-c2,#C8743A);'
    + '--cc3:var(--casora-chart-c3,#008A7E);--cc4:var(--casora-chart-c4,#A88327);--cacc:var(--casora-chart-accent,var(--primary-color,#B67A50));'
    + '--cink:var(--casora-popup-tiles-text-primary,var(--primary-text-color));--cink2:var(--casora-popup-tiles-text-secondary,var(--secondary-text-color));'
    + '--cink3:var(--casora-chart-label,var(--secondary-text-color));--cgrid:var(--casora-chart-grid,rgba(127,127,127,.16));'
    + '--cplate:var(--casora-chart-plate,var(--casora-popup-row-fill,var(--card-background-color,#fff)));font-family:var(--primary-font-family,system-ui);}'
    + ':host([dark]){--cc1:var(--casora-chart-c1,#5C93D6);--cc2:var(--casora-chart-c2,#CF7840);--cc3:var(--casora-chart-c3,#16A394);--cc4:var(--casora-chart-c4,#B08C2C);}'
    + ':host([plate]){background:var(--cplate);border-radius:var(--casora-popup-row-radius,24px);padding:18px 14px 8px;box-shadow:var(--casora-sheet-plate-shadow,none)}'
    + '.tt{font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls);text-transform:var(--casora-h15-tt);color:var(--casora-h15-c,var(--cink));padding:0 6px 6px}'
    + '.ro{display:flex;align-items:baseline;gap:8px;min-height:34px;padding:0 var(--casora-chart-inset,6px);font-variant-numeric:tabular-nums}'
    + '.v{font-size:28px;font-weight:600;letter-spacing:-.02em;color:var(--cink)}.u{font-size:15px;font-weight:500;color:var(--cink2);margin-left:-4px}'
    + '.w{font-size:13px;font-weight:500;color:var(--cink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    // Switch like hui-sg: fields 46 high, radius 18, the active one light.
    + '.sw{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:10px;margin:2px var(--casora-chart-inset,6px) 10px}'
    // Four curves (room air quality): two rows of two – in one row the names were cut to „C…“ on the phone.
    + '.sw.g2{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}'
    // tabs: 'fit' – every switch as wide as its name, so long names fit next to short ones on the phone.
    + '.sw.fit{display:flex;gap:6px}.sw.fit button{flex:1 1 auto;padding:0 10px}'
    + '.sw button{all:unset;box-sizing:border-box;min-width:0;min-height:46px;border-radius:var(--casora-soft-seg-radius,18px);padding:0 12px;display:flex;align-items:center;justify-content:center;gap:6px;'
    + 'background:var(--casora-soft-control-fill,rgba(140,115,90,.10));font-size:13px;font-weight:600;color:var(--casora-soft-sub,var(--cink2));cursor:pointer;white-space:nowrap;overflow:hidden;-webkit-tap-highlight-color:transparent;transition:background-color .16s ease}'
    // Name centred if it fits, else "…" at the end (#58)
    + '.sw b{font:inherit;min-width:0;overflow:hidden;text-overflow:ellipsis}'
    + '.sw button[aria-selected=true]{background:var(--casora-soft-seg-on,#FFFDF9);color:var(--casora-soft-seg-on-ink,var(--cink));box-shadow:var(--casora-soft-seg-on-shadow,none)}'
    + '@media (hover:hover){.sw button[aria-selected=false]:hover{background:var(--casora-soft-row-hover,rgba(140,115,90,.11))}}'
    + '.sw button:focus-visible,svg:focus-visible{outline:2px solid var(--cacc);outline-offset:2px}'
    + 'i{width:8px;height:8px;border-radius:50%;flex:none}.lg{display:flex;flex-wrap:wrap;gap:4px 14px;padding:0 var(--casora-chart-inset,6px) 6px;font-size:12px;color:var(--cink2)}.lg span{display:flex;align-items:center;gap:6px}.lv{font-weight:600;color:var(--cink);font-variant-numeric:tabular-nums}.lv:empty{display:none}'
    + 'svg{display:block;width:100%;overflow:visible;touch-action:pan-y;outline:none;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}'
    + 'text{font-size:11px;font-weight:500;fill:var(--cink3);font-variant-numeric:tabular-nums}.no{font-size:13px;fill:var(--cink3)}'
    + '.srt{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
    + '.fb{position:absolute;left:0;right:0;top:0;background:var(--cplate);pointer-events:none;z-index:1}.fb:not(.on){display:none}'
    + '@media (forced-colors:active){path,line,circle{stroke:CanvasText}}';
  var cache = new Map();

  var el = function (tag, a, txt) {
    var e = document.createElementNS(NS, tag);
    for (var k in a) if (a[k] != null) e.setAttribute(k, a[k]);
    if (txt != null) e.textContent = txt;
    return e;
  };
  var roundTop = function (x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h));
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r)
      + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  };

  class CasoraChart extends HTMLElement {
    static getStubConfig() { return { kind: 'line', span: '24h', series: [] }; }
    setConfig(c) {
      if (!c) throw new Error('casora-chart: no configuration');
      var s = Array.isArray(c.series) ? c.series : c.entity ? [{ entity: c.entity, color: c.color, attribute: c.attribute }] : [];
      this._c = Object.assign({ kind: 'line', span: '24h', source: 'auto' }, c, { series: s.filter(function (x) { return x && x.entity; }).map(function (x) { return Object.assign({}, x); }) });
      var sel = c.selected, ser = this._c.series;  // selected: series shown first (index or entity)
      this._sel = typeof sel === 'string' ? Math.max(0, ser.findIndex(function (x) { return x.entity === sel; })) : sel >= 0 && sel < ser.length ? Math.floor(sel) : 0;
      this._data = null; this._key = null; this._pt = null;
      this.toggleAttribute('plate', !!c.plate);
      if (!this.shadowRoot) {
        this.attachShadow({ mode: 'open' }).innerHTML = '<style>' + CSS + '</style><div id="b"></div>'
          + '<div class="ro fb" aria-hidden="true"><span class="v"></span><span class="u"></span><span class="w"></span></div><div class="srt" aria-live="polite"></div>';
      }
      this._load(true);
    }
    set hass(h) {
      var first = !this._h; this._h = h;
      this.toggleAttribute('dark', !!(h && h.themes && h.themes.darkMode));
      if (first || (this._c && !this._sub && Date.now() - (this._at || 0) > 5 * MIN)) this._load(first);
    }
    get hass() { return this._h; }
    getCardSize() { return 3; }
    connectedCallback() {
      var me = this;
      if (!this._ro && window.ResizeObserver) {
        this._ro = new ResizeObserver(function () { var r = me.shadowRoot, w = r ? r.getElementById('b').clientWidth : 0; if (w && Math.abs(w - (me._w || 0)) > 1) me._draw(); });
      }
      if (this._ro) this._ro.observe(this);
      if (this._c && !this._sub) this._load(false);
    }
    disconnectedCallback() {
      if (this._ro) this._ro.disconnect();
      this._pt = null;
      this._unsub();
      this._release();
    }
    _unsub() { var u = this._sub; this._sub = null; if (u) Promise.resolve(u).then(function (f) { if (typeof f === 'function') f(); }).catch(function () {}); }
    _spanMs() { return C.ms(this._c.span) || DAY; }
    _src() {
      var c = this._c;
      if (c.source !== 'auto') return c.source;
      if (c.kind === 'heat') return 'stats';
      return c.kind === 'bar' ? 'change' : this._spanMs() > 2 * DAY && !c.series.some(function (s) { return s.attribute; }) ? 'stats' : 'history';
    }
    /* Statistics period = bar bucket: hour within a day, day up to a month, month beyond (or c.period). */
    _per() {
      var c = this._c, span = this._spanMs();
      if (c.kind === 'heat') return C.heatPlan(span).per;
      if (c.period) return c.period;
      if (c.kind !== 'bar') return 'hour';
      return span <= DAY ? 'hour' : span > 60 * DAY ? 'month' : 'day';
    }
    _n(per) {
      var span = this._spanMs();
      return Math.max(1, per === 'hour' ? Math.round(span / H) : per === 'month' ? Math.round(span / (30.4 * DAY)) : Math.round(span / DAY) || 7);
    }
    // The hours, days and names come from casora-time.js, which core loads: this file is a resource of its own and can be
    // here first. Then the card looks again until the helpers are in.
    _early() {
      if (window.casoraHomeDayTime) return false;
      var me = this;
      if (!me._soon) me._soon = setTimeout(function () { me._soon = null; me._load(true); }, 200);
      return true;
    }
    _load(force) {
      if (this._early()) return;
      var c = this._c, h = this._h;
      // Nothing to fetch: drawn now, and (like fetched data) looked at again in five minutes. Without the time
      // stamp the hass setter came here on every state change in the house and rebuilt the whole chart (#227).
      if (c && (c.points || c.stack)) { this._at = Date.now(); this._draw(); return; }
      if (!c || !h || !h.connection || !c.series.length || !this.isConnected) { this._at = Date.now(); this._draw(); return; }
      var src = this._src(), per = this._per();
      var ids = c.series.map(function (s) { return s.entity; }).filter(function (e, i, a) { return a.indexOf(e) === i; });
      var key = c.series.map(rawKey).join(',') + '|' + c.span + '|' + src + '|' + (c.agg || '') + '|' + per + (c.kind === 'bar' || c.kind === 'heat' ? '|' + c.kind : '');
      if (!force && key === this._key && (this._sub || Date.now() - this._at < 5 * MIN)) return;
      this._key = key; this._at = Date.now();
      var hit = cache.get(key);
      if (hit && Date.now() - hit.at < 60000) { this._data = hit.data; this._draw(); if (src !== 'history') return; }
      this._unsub();
      var me = this, now = Date.now(), span = this._spanMs();
      var start = c.kind === 'bar' ? C.starts(now, per, this._n(per), h)[0]
        : c.kind === 'heat' ? C.heatStarts(now, per, C.heatPlan(span).n, h)[0] : now - span;
      var put = function (data) { if (me._key !== key) return; me._data = data; cache.set(key, { at: Date.now(), data: data }); me._draw(); };
      var hist = function () {
        // One list per series: an entity can give several curves (weather attributes, #56).
        var acc = {}, la = {}, of = {}, attrs = false;
        c.series.forEach(function (s) {
          var k = rawKey(s);
          if (!acc[k]) { acc[k] = []; (of[s.entity] = of[s.entity] || []).push({ k: k, a: s.attribute }); attrs = attrs || !!s.attribute; }
        });
        me._sub = h.connection.subscribeMessage(function (msg) {
          var st = (msg && msg.states) || {};
          Object.keys(st).forEach(function (e) {
            (st[e] || []).forEach(function (x) {
              // Attribute (e.g. the thermostat's current_temperature): missing → the last one holds.
              if (x.a) la[e] = x.a;
              (of[e] || []).forEach(function (q) { acc[q.k].push([(x.lu || x.lc || 0) * 1000, q.a ? (la[e] || {})[q.a] : x.s]); });
            });
          });
          put({ src: 'history', raw: acc });
        }, { type: 'history/stream', entity_ids: ids, start_time: new Date(start).toISOString(),
             minimal_response: !attrs, no_attributes: !attrs, significant_changes_only: false });
        me._sub.catch(function () { put({ src: 'history', raw: acc }); });
      };
      if (src === 'history') { hist(); return; }
      var change = src === 'change';
      h.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(start).toISOString(),
        statistic_ids: ids, period: per, types: change ? ['change'] : ['mean', 'min', 'max', 'state'] })
        .then(function (r) {
          var any = ids.some(function (e) { return r && r[e] && r[e].length; });
          if (!any) return change ? put({ src: src, stats: r || {}, per: per }) : hist();
          put({ src: src, stats: r, per: per });
        }).catch(hist);
    }
    /* Points per series: [[t, number], …] from the history (map for text states) or the statistics. */
    _points(s) {
      var d = this._data, me = this;
      if (!d) return [];
      var map = s.map, fac = this._fac(s), num = function (v) {
        if (map && Object.prototype.hasOwnProperty.call(map, String(v).toLowerCase())) return map[String(v).toLowerCase()];
        var n = parseFloat(v); return isFinite(n) ? n * fac : null;
      };
      // A meter that only counts up (total_increasing): a negative change is a reset, no consumption – it stays out
      // of bars and the heatmap's scale (review 2, T06: scale −143,8 … 5,3 kWh, every cell the same colour).
      var hs = me._h && me._h.states && me._h.states[s.entity];
      var mono = d.src === 'change' && !!hs && (hs.attributes || {}).state_class === 'total_increasing';
      var out = [];
      if (d.raw) (d.raw[rawKey(s)] || []).forEach(function (p) { var v = num(p[1]); if (v != null) out.push([p[0], v]); });
      else (d.stats[s.entity] || []).forEach(function (p) {
        var v = d.src === 'change' ? p.change : p.mean != null ? p.mean : p.state;
        if (mono && v != null && v < 0) return;
        var t = typeof p.start === 'number' ? p.start : Date.parse(p.start);
        // Lines put a statistics value in the middle of its period; bars keep the bucket start.
        var mid = d.per === 'month' ? 15 * DAY : d.per === 'day' ? 12 * H : 30 * MIN;
        if (v != null && isFinite(v)) out.push([d.src === 'change' || me._c.kind === 'bar' || me._c.kind === 'heat' ? t : t + mid, v * fac]);
      });
      return out.sort(function (a, b) { return a[0] - b[0]; });
    }
    // mbit: a data rate shown in Mbit/s whatever unit its sensor has (network popup, #426).
    _fac(s) {
      var st = s.mbit && this._h && this._h.states[s.entity];
      return st && window.casoraMbitFactor ? window.casoraMbitFactor((st.attributes || {}).unit_of_measurement) : 1;
    }
    _unit(s) {
      if (s.mbit) return 'Mbit/s';
      var st = this._h && this._h.states[s.entity];
      return s.unit != null ? s.unit : (st && st.attributes.unit_of_measurement) || '';
    }
    _dec(s, v) {
      var y = this._c.y || {};
      if (y.decimals != null) return y.decimals;
      if (s.decimals != null) return s.decimals;
      return /°|kWh|^V$|^A$|pH/.test(this._unit(s)) || Math.abs(v) < 10 ? 1 : 0;
    }
    _h12() {
      return typeof window.casoraUse12 === 'function' ? window.casoraUse12(this._h) : false;
    }
    _draw() {
      if (this._early()) return;
      var c = this._c, root = this.shadowRoot;
      if (!c || !root) return;
      // entity_name: named after the entity now, no name in the config (HACS review 5).
      var hs = (this._h || {}).states || {};
      c.series.forEach(function (x) { if (x.entity_name) x.name = ((hs[x.entity] || {}).attributes || {}).friendly_name || x.entity; });
      var box = root.getElementById('b'), W = box.clientWidth;
      if (!W) return;
      this._w = W;
      this._pt0 = this._pt; this._pt = null;
      box.textContent = '';
      this._release();
      if (c.kind === 'stack') return this._stack(box, W);
      if (c.kind === 'bar' && c.points) return this._fixed(box, W);
      if (c.kind === 'bar') return this._bars(box, W);
      if (c.kind === 'heat') return this._heat(box, W);
      return this._line(box, W);
    }
    _head(box, name, unit) {
      var c = this._c, me = this;
      // Label inside (1.2.1)
      if (c.title) box.appendChild(Object.assign(document.createElement('div'), { className: 'tt', textContent: C.tr(c.title) }));
      // The heatmap colours one sensor: several always get the switch.
      if (c.kind !== 'spark' && !c.mini && c.series.length > 1 && (c.switch !== false || c.kind === 'heat')) {
        var sw = document.createElement('div'); sw.className = c.series.length > 3 ? 'sw g2' : c.tabs === 'fit' ? 'sw fit' : 'sw'; sw.setAttribute('role', 'tablist');
        c.series.forEach(function (s, i) {
          var b = document.createElement('button');
          b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === me._sel));
          b.innerHTML = '<i style="background:' + window.casoraEsc(C.color(s.color)) + '"></i><b></b>';
          b.lastChild.textContent = C.tr(s.name || s.entity);
          onTap(b, function () { me._sel = i; me._draw(); me.dispatchEvent(new CustomEvent('casora-chart-select', { bubbles: true, composed: true, detail: { entity: s.entity, main: c.series[0].entity } })); });
          sw.appendChild(b);
        });
        box.appendChild(sw);
      }
      if ((c.readout || 'own') !== 'own' || c.kind === 'spark' || c.mini) return null;
      var ro = document.createElement('div'); ro.className = 'ro';
      ro.innerHTML = '<span class="v"></span><span class="u"></span><span class="w"></span>';
      box.appendChild(ro);
      return ro;
    }
    _say(ro, v, u, w, name, ser) {
      if (ro) {
        ro.children[0].textContent = v; ro.children[1].textContent = u; ro.children[2].textContent = w;
        // Reading in the own head: a popup number bound to one series (network legend pills) still reads along (owner, 07.11.2026).
        if (ser) this._hero(ser, w, true);
      }
      // hero without a number to read along in the popup: the reading over the plot.
      else if (this._c.readout === 'hero' && ser && !this._hero(ser, w)) this._fb(v, u, w);
      var live = this.shadowRoot.querySelector('.srt');
      if (live && (w !== this._def || live.textContent.charAt(0) === '–')) live.textContent = (name ? name + ' ' : '') + v + ' ' + u + ', ' + w;
    }
    /* The popup's hero number reads along: [data-casora-read="<entity>"] gets the value,
       [data-casora-read-when] the time. Letting go restores the text. own: the chart reads in its own head – only
       numbers bound to one of its series follow (not '*', not the time). */
    _hero(vals, w, own) {
      var t = this._tg, me = this, n0 = 0;
      if (!t || t.some(function (n) { return !n.isConnected; })) {
        t = [];
        var deep = function (r) {
          r.querySelectorAll('[data-casora-read],[data-casora-read-when]').forEach(function (n) { t.push(n); });
          r.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot && n !== me) deep(n.shadowRoot); });
        };
        if (own) {
          // Only inside the chart's own popup: no walk through the whole dashboard on every first touch.
          for (var p = this.getRootNode(); p && p.host && p.host.localName !== 'casora-popup';) p = p.host.getRootNode();
          if (p && p.host) deep(p);
        } else for (var r = this.getRootNode(), i = 0; r && r.querySelectorAll && !t.length && i < 6; i++) { deep(r); r = r.host ? r.host.getRootNode() : null; }
        this._tg = t;
      }
      t.forEach(function (n) {
        var e = n.getAttribute('data-casora-read'), txt = w, hit = vals;
        if (own && (e == null || e === '*')) return;
        if (e != null) {
          hit = vals.filter(function (x) { return own ? x.entity === e : e === '*' || x.entity === e || me._c.read_as === e; });
          txt = hit.map(function (x) { return n.hasAttribute('data-casora-read-bare') ? x.num : x.text; }).join(' · ');
        }
        if (!txt) return;
        if (n._casoraOrig == null) { n._casoraOrig = n.innerHTML; me._touched.push(n); }
        n.setAttribute('data-casora-reading', '');
        n.textContent = txt; n0++;
        // v3: the unit beside a bare number follows.
        var u = n.hasAttribute('data-casora-read-bare') && n.nextElementSibling, x = hit[0], s = x && String(x.text);
        if (e != null && u && u.classList.contains('hui-st-u') && s && !s.indexOf(x.num)) {
          if (u._casoraOrig == null) { u._casoraOrig = u.innerHTML; me._touched.push(u); }
          u.setAttribute('data-casora-reading', '');
          u.textContent = s.slice(String(x.num).length).trim();
        }
      });
      return n0;
    }
    _fb(v, u, w) {
      var r = this.shadowRoot, f = r.querySelector('.fb'), g = r.querySelector('#b svg');
      this._say(f, v, u, w);
      if (g) f.style.top = Math.max(0, g.getBoundingClientRect().top - this.getBoundingClientRect().top) + 'px';
      f.classList.add('on');
    }
    _release() {
      (this._touched || []).forEach(function (n) {
        if (n._casoraOrig != null) n.innerHTML = n._casoraOrig;
        n._casoraOrig = null; n.removeAttribute('data-casora-reading');
      });
      this._touched = []; this._tg = null;
      if (this.shadowRoot) this.shadowRoot.querySelector('.fb').classList.remove('on');
    }
    _svg(box, W, Hh, label) {
      var spark = this._c.kind === 'spark' || !!this._c.mini;
      var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + Hh, height: Hh, role: spark ? null : 'img', tabindex: spark ? null : 0,
        'aria-label': spark ? null : label, 'aria-hidden': spark ? 'true' : null });
      if (spark) svg.style.pointerEvents = 'none';
      box.appendChild(svg);
      return svg;
    }
    _grid(svg, sc, Y, W, padR, fmt) {
      return sc.ticks.map(function (v, i) {
        var y = Y(v);
        svg.appendChild(el('line', { x1: 2, x2: W - padR + 6, y1: y, y2: y, style: 'stroke:var(--cgrid);stroke-width:1' + (i ? ';stroke-dasharray:2 3' : '') }));
        return svg.appendChild(el('text', { x: W - padR + 10, y: y + 4 }, fmt(v)));
      });
    }
    _bind(svg, n, show, hide, row) {
      var me = this, idx = -1;
      if (!n) return;
      // The heatmap reads x and y; the others only x.
      var at = function (ev) { var r = svg.getBoundingClientRect(), k = me._w / (r.width || 1); return me._near((ev.clientX - r.left) * k, (ev.clientY - r.top) * k); };
      // pt: where the reading is (pointer position, or the index from the keyboard), so a redraw can continue it.
      // The same point again (a pointer moves a few px per event, a point every ~3 px) writes nothing.
      var go = function (i, ev) {
        i = Math.max(0, Math.min(n - 1, i));
        me._pt = ev ? { clientX: ev.clientX, clientY: ev.clientY } : { i: i };
        if (i === idx) return;
        idx = i; svg.setAttribute('data-casora-esc', ''); show(idx);
      };
      var off = function () { idx = -1; me._pt = null; svg.removeAttribute('data-casora-esc'); hide(); };
      svg.addEventListener('pointerdown', function (ev) { window._casoraSuppressDismiss = Date.now() + 600; go(at(ev), ev); });
      svg.addEventListener('pointermove', function (ev) { if (ev.pointerType === 'mouse' || ev.buttons) go(at(ev), ev); });
      svg.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') off(); });
      svg.addEventListener('click', function (ev) { ev.stopPropagation(); });
      svg.addEventListener('blur', function () { if (idx > -1 && !svg.matches(':hover')) off(); });
      svg.addEventListener('keydown', function (ev) {
        var k = ev.key;
        if (k === 'ArrowLeft' || k === 'ArrowRight') go((idx < 0 ? n : idx) + (k === 'ArrowLeft' ? -1 : 1));
        else if (row && (k === 'ArrowUp' || k === 'ArrowDown')) go(row(idx < 0 ? n - 1 : idx, k === 'ArrowUp' ? -1 : 1));
        else if (k === 'Home') go(0); else if (k === 'End') go(n - 1);
        else if (k === 'Escape' && idx > -1) off(); else return;
        ev.preventDefault(); ev.stopPropagation();
      });
      // A redraw (a new value from the history stream, a resize) builds a new plot: a reading in progress continues
      // at the same place – it fell back to „Jetzt“ and dropped the hair line until the pointer moved again.
      var p = this._pt0; this._pt0 = null;
      if (p) go(p.i != null ? p.i : at(p), p.i != null ? null : p);
    }
    _empty(svg, W, Hh) {
      svg.appendChild(el('line', { x1: 2, x2: W - 2, y1: Hh - 24, y2: Hh - 24, style: 'stroke:var(--cgrid)' }));
      if (this._data) svg.appendChild(el('text', { x: W / 2, y: Hh / 2, 'text-anchor': 'middle', class: 'no' }, C.tr('Keine Daten')));
    }
    _line(box, W) {
      var c = this._c, me = this, spark = c.kind === 'spark', now = Date.now(), span = this._spanMs(), t0 = now - span;
      var multi = c.series.length > 1 && c.switch !== false;
      var list = multi ? [c.series[this._sel] || c.series[0]] : c.series;
      var s0 = list[0] || {}, unit = s0.entity ? this._unit(s0) : '', name = C.tr(s0.name || '');
      var ro = this._head(box, name, unit);
      var Hh = c.height || (spark ? 38 : 150), y = c.y || {};
      var bms = Math.max(C.ms(c.bucket) || 0, span / Math.max(8, W / 3), (this._data && this._data.stats) ? H : 0);
      var live = function (s) { var st = me._h && s.entity && !s.map && !s.attribute && me._h.states[s.entity]; return st ? parseFloat(st.state) * me._fac(s) : NaN; };
      var B = list.map(function (s) { return C.live(C.bucket(me._points(s), t0, now, bms, c.agg), now, live(s)); });
      var all = [].concat.apply([], B), vals = all.map(function (p) { return p[1]; });
      var padR = spark ? 4 : 40, padT = spark ? 4 : 10, padB = spark ? 4 : 24, padL = spark ? 3 : 2;
      var dec = this._dec(s0, vals.length ? vals[vals.length - 1] : 0);
      var lab = y.labels, fmt = function (v) { return lab ? C.tr(lab[Math.round(v)] || '') : C.nf(v, v % 1 ? 1 : 0); };
      if (lab && !spark) padR = 12 + 6.5 * Math.max.apply(null, lab.map(function (l) { return C.tr(l).length; }));
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      // guides (#202): a series' reference band [low, high] (the room type's comfort range) as two dotted lines; the
      // scale takes them in, so the line reads against the band.
      var gd = !spark && vals.length && Array.isArray(s0.guides) ? s0.guides.filter(function (g) { return g != null && isFinite(g); }) : [];
      gd.forEach(function (g) { lo = Math.min(lo, +g); hi = Math.max(hi, +g); });
      // y.span: the smallest range the scale shows (water temperature 2 °C, 26.11.9) – a sensor stepping 0.2 °C
      // filled the whole height (25.1 ↔ 25.3 drawn as a zigzag from top to bottom). Centred on the values.
      var ys = C.minSpan(y, this._unit(s0));
      if (!lab && ys > 0 && vals.length && hi - lo < ys) { var ym = (lo + hi) / 2; lo = ym - ys / 2; hi = ym + ys / 2; }
      var sc = lab ? { lo: y.min || 0, hi: y.max != null ? y.max : lab.length - 1, ticks: lab.map(function (l, i) { return i; }) }
        : C.nice(y.min != null ? Math.min(y.min, lo) : lo, y.max != null ? Math.max(y.max, hi) : hi, 2, y.min === 0);
      if (spark && vals.length) sc = { lo: lo - (hi - lo < 1e-9 ? 1 : 0), hi: hi + (hi - lo < 1e-9 ? 1 : 0), ticks: [] };
      var X = function (t) { return padL + (t - t0) / span * (W - padL - padR); };
      var Y = function (v) { return padT + (1 - (v - sc.lo) / (sc.hi - sc.lo || 1)) * (Hh - padT - padB); };
      var cv = live(s0);
      // An unavailable sensor has no value now: the number is the last recorded one (#383).
      var gone = !!(me._h && s0.entity && !s0.map && !s0.attribute && /^(unavailable|unknown)$/.test((me._h.states[s0.entity] || {}).state));
      var lastV = isFinite(cv) ? cv : vals.length ? B[0][B[0].length - 1][1] : null;
      var spanTxt = C.tr(({ '2h': 'letzte 2 Stunden', '4h': 'letzte 4 Stunden', '6h': 'letzte 6 Stunden', '24h': 'letzte 24 Stunden', '48h': 'letzte 48 Stunden', '7d': 'letzte 7 Tage', '30d': 'letzte 30 Tage', '1y': 'letzte 12 Monate' })[c.span] || c.span);
      var svg = this._svg(box, W, Hh, vals.length ? name + ', ' + spanTxt + ', ' + C.nf(lo, dec) + ' ' + C.tr('bis') + ' ' + C.nf(hi, dec) + ' ' + unit
        + ', ' + C.tr(gone ? 'zuletzt' : 'jetzt') + ' ' + C.nf(lastV, dec) + ' ' + unit : name + ', ' + C.tr('Keine Daten'));
      if (c.legend !== false && !multi && list.length > 1) {
        var lg = document.createElement('div'); lg.className = 'lg';
        // While pointing, each legend entry shows its curve's value there (#67).
        lg.innerHTML = list.map(function (s) { return '<span><i style="background:' + window.casoraEsc(C.color(s.color)) + '"></i>' + window.casoraEsc(C.tr(s.name || s.entity)) + '<b class="lv"></b></span>'; }).join('');
        box.insertBefore(lg, svg);
      }
      this._def = C.tr(gone ? 'Zuletzt' : 'Jetzt');
      if (!vals.length) { if (!spark) this._empty(svg, W, Hh); this._say(ro, '–', unit, this._data ? C.tr('Keine Daten') : '', null); return; }
      if (!spark) {
        this._grid(svg, sc, Y, W, padR, fmt);
        var tz = window.casoraTimeZone(me._h);
        (c.display_zone && span <= 2 * DAY ? C.zoneTicks : C.xTicks)(t0, now, W - padL - padR, me._h).forEach(function (k) {
          var x = X(k.t); if (x < 14 || x > W - padR - 14) return;
          svg.appendChild(el('text', { x: x, y: Hh - 6, 'text-anchor': 'middle' }, k.mon ? C.mon(k.t, tz) : k.day ? (span > 8 * DAY ? C.dm(k.t, tz) : C.wd(k.t, tz)) : C.hm(k.t, me._h12(), tz)));
        });
      }
      gd.forEach(function (g) {
        svg.appendChild(el('line', { x1: padL, x2: W - padR, y1: Y(+g), y2: Y(+g), class: 'gd',
          style: 'stroke:' + C.color(s0.color) + ';stroke-opacity:.55;stroke-width:1.25;stroke-dasharray:1 4;stroke-linecap:round' }));
      });
      var P = B.map(function (b) { return b.map(function (p) { return [X(p[0]), Y(p[1])]; }); });
      var uid = 'g' + Math.random().toString(36).slice(2, 8), defs = el('defs');
      svg.appendChild(defs);
      list.forEach(function (s, i) {
        var pts = P[i], col = C.color(s.color);
        if (pts.length < 1) return;
        var d = c.step ? C.stepPath(pts) : C.mono(pts);
        if (!spark) {
          var gr = el('linearGradient', { id: uid + i, x1: 0, y1: 0, x2: 0, y2: 1 });
          gr.appendChild(el('stop', { offset: 0, style: 'stop-color:' + col + ';stop-opacity:.12' }));
          gr.appendChild(el('stop', { offset: 1, style: 'stop-color:' + col + ';stop-opacity:0' }));
          defs.appendChild(gr);
          svg.appendChild(el('path', { d: d + 'L' + pts[pts.length - 1][0] + ',' + (Hh - padB) + 'L' + pts[0][0] + ',' + (Hh - padB) + 'Z', style: 'fill:url(#' + uid + i + ')' }));
        }
        svg.appendChild(el('path', { d: d, style: 'fill:none;stroke:' + col + ';stroke-width:' + (spark ? 1.75 : 2) + ';stroke-linecap:round;stroke-linejoin:round' }));
        var l = pts[pts.length - 1];
        svg.appendChild(el('circle', { cx: l[0], cy: l[1], r: spark ? 3 : 4, style: 'fill:' + col + ';stroke:var(--cplate);stroke-width:2' }));
      });
      var txt = function (s, v) { return lab ? C.tr(lab[Math.round(v)] || '') : C.nf(v, me._dec(s, v)) + (me._unit(s) ? ' ' + me._unit(s) : ''); };
      // Curves can start later than the first one (fewer buckets): match by time, not by index.
      var at = function (j, t) { var b = B[j], k = -1; b.forEach(function (p, n) { if (k < 0 || Math.abs(p[0] - t) < Math.abs(b[k][0] - t)) k = n; }); return k; };
      var cur = function (i) { return list.map(function (s, j) { var p = B[j][at(j, B[0][i][0])]; return p ? { entity: s.entity, text: txt(s, p[1]), num: lab ? txt(s, p[1]) : C.nf(p[1], me._dec(s, p[1])) } : null; }).filter(Boolean); };
      var lv = lg ? lg.querySelectorAll('.lv') : [];
      var split = function (t) { var m = /^(.*?)\s+(\S+)$/.exec(t); return lab || !m || !unit ? [t, ''] : [m[1], m[2]]; };
      var dflt = function () { var t = split(txt(s0, lastV)); me._say(ro, t[0], t[1], me._def, null); };
      dflt();
      if (spark) return;
      var g = el('g', { style: 'opacity:0;pointer-events:none' });
      var hair = el('line', { y1: padT - 4, y2: Hh - padB, style: 'stroke:var(--cink3);stroke-width:1' });
      var dots = list.map(function (s) { return el('circle', { r: 5, style: 'fill:' + C.color(s.color) + ';stroke:var(--cplate);stroke-width:2.5' }); });
      g.appendChild(hair); dots.forEach(function (d) { g.appendChild(d); }); svg.appendChild(g);
      this._near = function (x) { var b = 0; P[0].forEach(function (p, i) { if (Math.abs(p[0] - x) < Math.abs(P[0][b][0] - x)) b = i; }); return b; };
      this._bind(svg, P[0].length, function (i) {
        var p = P[0][i];
        g.style.opacity = 1; hair.setAttribute('x1', p[0]); hair.setAttribute('x2', p[0]);
        dots.forEach(function (d, j) { var k = at(j, B[0][i][0]), q = P[j][k]; if (q) { d.setAttribute('cx', q[0]); d.setAttribute('cy', q[1]); } if (lv[j]) lv[j].textContent = k > -1 ? txt(list[j], B[j][k][1]) : ''; });
        var t = split(txt(s0, B[0][i][1])), w = i === P[0].length - 1 ? me._def : C.zoneWhen(B[0][i][0], now, me._h12(), me._h);
        me._say(ro, t[0], t[1], w, name, cur(i));
      }, function () { g.style.opacity = 0; lv.forEach(function (n) { n.textContent = ''; }); me._release(); dflt(); });
    }
    /* Bars per bucket (hour / day / month): one series in the accent colour with the Ø line over the whole
       buckets, several side by side in their own colours with a legend (different units: the switch). */
    _bars(box, W) {
      var c = this._c, me = this, now = Date.now(), per = this._per(), n = this._n(per), d = this._data;
      var multi = c.series.length > 1 && c.switch !== false;
      var list = multi ? [c.series[this._sel] || c.series[0]] : c.series.slice(0, 4), m = list.length;
      var s0 = list[0] || {}, unit = s0.entity ? this._unit(s0) : '', name = C.tr(s0.name || '');
      var ro = this._head(box, name, unit), Hh = c.height || 150, padT = 10, padB = 24, padR = 40, padL = 2;
      var starts = C.starts(now, per, n, me._h), dec = s0.decimals != null ? s0.decimals : 1;
      // Value per bucket: counter → sum of changes, history → mean, statistics → bucket value.
      var V = list.map(function (s) {
        var pts = me._points(s);
        return starts.map(function (t, i) {
          var end = i < n - 1 ? starts[i + 1] : now + 1, v = null, sum = 0, k = 0;
          pts.forEach(function (p) {
            if (p[0] < t || p[0] >= end) return;
            if (d && d.src === 'change') v = (v || 0) + p[1];
            else if (d && d.raw) { sum += p[1]; k++; v = sum / k; }
            else v = c.agg === 'max' ? Math.max(v == null ? -Infinity : v, p[1]) : p[1];
          });
          return v;
        });
      });
      var have = [].concat.apply([], V).filter(function (v) { return v != null; });
      var prev = V[0].filter(function (v, i) { return v != null && i < n - 1; });
      var avg = prev.length ? prev.reduce(function (a, v) { return a + v; }, 0) / prev.length : null;
      var hi = have.length ? Math.max.apply(null, have) : 0, lo = have.length ? Math.min.apply(null, have) : 0;
      var sc = C.nice(Math.min(0, lo), hi, 2, true);
      var Y = function (v) { return padT + (1 - (v - sc.lo) / (sc.hi - sc.lo || 1)) * (Hh - padT - padB); }, base = Y(0);
      var slot = (W - padL - padR) / n, gap = m > 1 ? 2 : 0;
      var bw = Math.max(2, Math.min(m > 1 ? 18 : 26, (slot * (m > 1 ? 0.7 : 0.56) - gap * (m - 1)) / m)), gw = bw * m + gap * (m - 1);
      var spanTxt = C.tr(per === 'hour' ? 'letzte 24 Stunden' : per === 'month' ? 'letzte 12 Monate' : n > 7 ? 'letzte 30 Tage' : 'letzte 7 Tage');
      var svg = this._svg(box, W, Hh, have.length ? name + ', ' + spanTxt + ', ' + C.nf(lo, dec) + ' ' + C.tr('bis') + ' ' + C.nf(hi, dec) + ' ' + unit
        + (avg != null ? ', Ø ' + C.nf(avg, dec) + ' ' + unit : '') : name + ', ' + C.tr('Keine Daten'));
      if (c.legend !== false && m > 1) {
        var lg = document.createElement('div'); lg.className = 'lg';
        lg.innerHTML = list.map(function (s) { return '<span><i style="background:' + window.casoraEsc(C.color(s.color)) + '"></i>' + window.casoraEsc(C.tr(s.name || s.entity)) + '</span>'; }).join('');
        box.insertBefore(lg, svg);
      }
      this._def = C.tr(per === 'hour' ? 'Ø pro Stunde' : per === 'month' ? 'Ø pro Monat' : 'Ø pro Tag');
      var dflt = function () { me._say(ro, avg != null ? C.nf(avg, dec) : '–', unit, me._def, null); };
      if (!have.length) { this._empty(svg, W, Hh); dflt(); return; }
      var tl = this._grid(svg, sc, Y, W, padR, function (v) { return C.nf(v, v % 1 ? 1 : 0); });
      // Labels: hours at whole steps (1/2/3/6 h), days, short month names; current bucket bold.
      var every = per === 'hour' ? (slot >= 44 ? 1 : slot >= 22 ? 2 : slot >= 15 ? 3 : 6) : per === 'month' ? Math.ceil(30 / slot) : n > 7 ? Math.ceil(44 / slot) : 1;
      var rest = m > 1 ? 0.6 : 0.45, bars = [];
      starts.forEach(function (t, i) {
        var cx = padL + slot * (i + 0.5), cur = i === n - 1;
        bars[i] = list.map(function (s, j) {
          var v = V[j][i], y = Y(v || 0), x = cx - gw / 2 + j * (bw + gap);
          var b = el('path', { d: roundTop(x, Math.min(y, base), bw, Math.abs(base - y), Math.min(4, bw / 2)),
            style: 'fill:' + (m > 1 ? C.color(s.color) : 'var(--cacc)') + ';opacity:' + (cur ? 1 : rest) });
          if (v) svg.appendChild(b);
          return b;
        });
        var u = C.homeWall(t, me._h), show = per === 'hour' ? new Date(u).getUTCHours() % every === 0 : per === 'day' ? cur || (n - 1 - i) % every === 0 && i < n - 1 - every / 2 : (n - 1 - i) % every === 0;
        if (show) {
          svg.appendChild(el('text', { x: cx, y: Hh - 6, 'text-anchor': 'middle', style: cur && per !== 'hour' ? 'fill:var(--cink);font-weight:600' : null },
            per === 'hour' ? C.hm(u, me._h12(), 'UTC') : per === 'month' ? C.mon(u, 'UTC') : cur ? C.tr('Heute') : n > 7 ? C.dm(u, 'UTC') : C.wd(u, 'UTC')));
        }
      });
      if (avg != null && m === 1) {
        var ya = Y(avg);
        // "Ø" wins over a scale number at the same height.
        tl.forEach(function (t) { if (Math.abs(t.getAttribute('y') - ya - 4) < 12) t.remove(); });
        svg.appendChild(el('line', { x1: padL, x2: W - padR, y1: ya, y2: ya, style: 'stroke:var(--cink2);stroke-width:1.25;stroke-dasharray:4 4' }));
        svg.appendChild(el('text', { x: W - padR + 10, y: ya + 4, style: 'fill:var(--cink2);font-weight:600' }, 'Ø'));
      }
      dflt();
      var txt = function (v) { return v == null ? '–' : C.nf(v, dec); };
      var when = function (i) {
        var u = C.homeWall(starts[i], me._h), cur = i === n - 1;
        if (per === 'hour') return C.homeWhen(starts[i], now, me._h12(), me._h);
        if (per === 'month') return C.monLong(u, 'UTC');
        if (cur) return d && d.raw ? C.tr('Heute') : C.uhr(C.tr('Heute bis') + ' ' + C.hm(C.homeWall(Math.floor(now / H) * H, me._h), me._h12(), 'UTC'));
        return C.dayLong(u, 'UTC');
      };
      this._near = function (x) { return Math.max(0, Math.min(n - 1, Math.floor((x - padL) / slot))); };
      this._bind(svg, n, function (i) {
        bars.forEach(function (row, k) { row.forEach(function (b) { b.style.opacity = k === i ? 1 : k === n - 1 ? 0.6 : 0.3; }); });
        me._say(ro, txt(V[0][i]), unit, when(i), name, list.map(function (s, j) {
          var v = V[j][i]; return { entity: s.entity, text: txt(v) + (v == null ? '' : ' ' + me._unit(s)), num: txt(v) };
        }));
      }, function () { bars.forEach(function (row, k) { row.forEach(function (b) { b.style.opacity = k === n - 1 ? 1 : rest; }); }); me._release(); dflt(); });
    }
    /* Heatmap (issue 100): one row per day with 24 hours (the year: one row per month with its days), the cell's
       colour = its value between the grid's lowest and highest, a scale with both below. Wide enough, each cell
       shows its number; pointing or tapping reads value and time through the readout. mini (tile): the grid
       alone, neutral, without labels. */
    _heat(box, W) {
      var c = this._c, me = this, now = Date.now(), d = this._data, mini = !!c.mini;
      var plan = C.heatPlan(this._spanMs()), per = plan.per, n = plan.n;
      var s0 = c.series[this._sel] || c.series[0] || {}, unit = s0.entity ? this._unit(s0) : '', name = C.tr(s0.name || '');
      var ro = this._head(box, name, unit), change = !!(d && d.src === 'change');
      var G = C.heat(this._points(s0), now, per, n, change ? 'sum' : 'mean', !!(d && d.raw), me._h), cols = G.cols;
      var lo = G.lo, hi = G.hi;
      if (change && lo != null && lo > 0) lo = 0;  // consumption: none is the palest
      var col = C.color(s0.color), dec = this._dec(s0, hi == null ? 0 : Math.max(Math.abs(lo), Math.abs(hi)));
      var fmt = function (v) { return C.nf(v, dec); };
      var labelOf = function (t, i) {
        var u = C.homeWall(t, me._h);
        if (per === 'day') return C.mon(u, 'UTC');
        if (i === n - 1) return C.tr('Heute');
        if (i === n - 2) return C.tr('Gestern');
        return n > 7 ? C.dm(u, 'UTC') : C.wd(u, 'UTC');
      };
      var labs = mini ? [] : G.rows.map(function (r, i) { return labelOf(r.t, i); });
      var labW = mini ? 0 : Math.min(64, Math.max(30, 8 + 6.4 * Math.max.apply(null, labs.map(function (l) { return l.length; }))));
      var gap = mini ? 1 : W < 500 ? 2 : 3, cw = (W - labW) / cols, cellW = Math.max(1, cw - gap);
      var wide = G.count ? Math.max(fmt(lo).length, fmt(hi).length) * 6.4 : 99;
      var showVal = !mini && cellW >= 28 && wide <= cellW - 6;
      var rowH = mini ? Math.max(1, ((c.height || 32) - (n - 1) * gap) / n) : showVal ? 26 : Math.max(7, Math.min(24, Math.floor(240 / n) - gap));
      var padT = mini ? 0 : 2, gridH = n * (rowH + gap) - gap, axisH = mini ? 0 : 20, legH = mini ? 0 : 34;
      var Hh = G.count ? padT + gridH + axisH + legH : c.height || (mini ? 32 : 150);
      var spanTxt = C.tr(per === 'day' ? 'letzte 12 Monate' : n <= 2 ? 'letzte 24 Stunden' : n > 7 ? 'letzte 30 Tage' : 'letzte 7 Tage');
      var svg = this._svg(box, W, Hh, G.count ? name + ', ' + C.tr('Heatmap') + ', ' + spanTxt + ', ' + fmt(lo) + ' ' + C.tr('bis') + ' ' + fmt(hi) + ' ' + unit
        : name + ', ' + C.tr('Keine Daten'));
      var sum = 0, k = 0;
      G.rows.forEach(function (r) { r.cells.forEach(function (x) { if (x && x.v != null) { sum += x.v; k++; } }); });
      var avg = k ? sum / k : null;
      this._def = C.tr(per === 'day' ? 'Ø pro Tag' : 'Ø pro Stunde');
      var dflt = function () { me._say(ro, avg != null ? fmt(avg) : '–', unit, me._def, null); };
      if (!G.count) { if (!mini) this._empty(svg, W, Hh); dflt(); return; }
      var rx = mini ? Math.min(1, cellW / 3) : Math.min(4, cellW / 4, rowH / 4);
      var X = function (ci) { return labW + ci * cw; }, Y = function (ri) { return padT + ri * (rowH + gap); };
      var every = rowH + gap >= 14 ? 1 : Math.ceil(14 / (rowH + gap));
      var cells = [], at = {};
      G.rows.forEach(function (r, ri) {
        if (!mini && (n - 1 - ri) % every === 0) {
          svg.appendChild(el('text', { x: 0, y: Y(ri) + rowH / 2 + 4, style: ri === n - 1 ? 'fill:var(--cink);font-weight:600' : null }, labs[ri]));
        }
        r.cells.forEach(function (x, ci) {
          if (!x) return;
          var f = x.v == null ? 0 : C.heatShare(x.v, lo, hi);
          svg.appendChild(el('rect', { x: X(ci), y: Y(ri), width: cellW, height: rowH, rx: rx,
            style: x.v == null ? 'fill:var(--cgrid)' : 'fill:' + col + ';fill-opacity:' + (0.14 + 0.86 * f).toFixed(3) }));
          if (showVal && x.v != null) {
            svg.appendChild(el('text', { x: X(ci) + cellW / 2, y: Y(ri) + rowH / 2 + 4, 'text-anchor': 'middle',
              style: 'font-weight:600;fill:' + (f > 0.6 ? 'var(--casora-soft-glyph,#fff)' : 'var(--cink)') }, fmt(x.v)));
          }
          at[ri * cols + ci] = cells.length;
          cells.push({ r: ri, c: ci, t: x.t, v: x.v });
        });
      });
      dflt();
      if (mini) return;
      // Hour (or day) numbers under the grid, as many as fit.
      var step = per === 'day' ? (cw >= 24 ? 2 : 5) : cw >= 26 ? 2 : cw >= 13 ? 3 : 6, ay = padT + gridH + 15;
      for (var ci = 0; ci < cols; ci++) {
        var lab = per === 'day' ? ci + 1 : ci;
        if (per === 'day' ? lab === 1 || lab % step === 0 : lab % step === 0) svg.appendChild(el('text', { x: X(ci) + cellW / 2, y: ay, 'text-anchor': 'middle' }, String(lab)));
      }
      // Scale: lowest value, the colour ramp, highest value (with unit).
      var uid = 'h' + Math.random().toString(36).slice(2, 8), defs = el('defs'), gr = el('linearGradient', { id: uid, x1: 0, y1: 0, x2: 1, y2: 0 });
      gr.appendChild(el('stop', { offset: 0, style: 'stop-color:' + col + ';stop-opacity:.14' }));
      gr.appendChild(el('stop', { offset: 1, style: 'stop-color:' + col + ';stop-opacity:1' }));
      defs.appendChild(gr); svg.appendChild(defs);
      var lt = fmt(lo) + (unit ? ' ' + unit : ''), ht = fmt(hi) + (unit ? ' ' + unit : ''), ly = ay + 24;
      var bx0 = labW + lt.length * 6.4 + 10, bx1 = W - ht.length * 6.4 - 10;
      svg.appendChild(el('text', { x: labW, y: ly }, lt));
      svg.appendChild(el('text', { x: W, y: ly, 'text-anchor': 'end' }, ht));
      if (bx1 - bx0 > 24) svg.appendChild(el('rect', { x: bx0, y: ly - 8, width: bx1 - bx0, height: 8, rx: 4, style: 'fill:url(#' + uid + ')' }));
      var mark = el('rect', { width: cellW + 2, height: rowH + 2, rx: rx + 1, style: 'fill:none;stroke:var(--cink);stroke-width:2;opacity:0;pointer-events:none' });
      svg.appendChild(mark);
      var when = function (x) {
        var u = C.homeWall(x.t, me._h);
        if (per === 'day') return C.dayLong(u, 'UTC');
        var i = x.r, day = i === n - 1 ? C.tr('Heute') : i === n - 2 ? C.tr('Gestern') : C.wd(u, 'UTC') + ' ' + C.dm(u, 'UTC');
        return C.uhr(day + ', ' + C.hm(u, me._h12(), 'UTC'));
      };
      // Nearest drawn cell to a point: its own if there is one, else the closest in that row, else the last.
      this._near = function (x, y) {
        var ri = Math.max(0, Math.min(n - 1, Math.floor((y - padT) / (rowH + gap)))), cc = Math.max(0, Math.min(cols - 1, Math.floor((x - labW) / cw)));
        if (at[ri * cols + cc] != null) return at[ri * cols + cc];
        var best = -1;
        cells.forEach(function (q, j) { if (q.r === ri && (best < 0 || Math.abs(q.c - cc) < Math.abs(cells[best].c - cc))) best = j; });
        return best < 0 ? cells.length - 1 : best;
      };
      this._bind(svg, cells.length, function (i) {
        var x = cells[i], txt = x.v == null ? '–' : fmt(x.v);
        mark.setAttribute('x', X(x.c) - 1); mark.setAttribute('y', Y(x.r) - 1); mark.style.opacity = 1;
        me._say(ro, txt, unit, x.v == null ? when(x) + ' · ' + C.tr('Keine Daten') : when(x), name,
          [{ entity: s0.entity, text: txt + (x.v == null || !unit ? '' : ' ' + unit), num: txt }]);
      }, function () { mark.style.opacity = 0; me._release(); dflt(); }, function (i, dir) {
        var x = cells[i], j = at[(x.r + dir) * cols + x.c];
        return j == null ? i : j;
      });
    }
    /* Stacked bars (energy per device): one column per bucket (hour of a day, day of a week or month), the series
       stacked bottom up in their order, a thin gap between them, the top one rounded. The caller sums the buckets
       (no request here); empty buckets (still to come) stay empty, the running one is marked on the axis. A legend
       names the series (the reading shows each one's value), the Ø line is the caller's average (stack.avg).
       Reading: the popup's number with data-casora-read="<stack.read>" shows the bucket's total and the trend its time. */
    /* Quiet columns (stack.quiet): small bars inside a plate with its own number – no grid, no scale, a short line for
       an hour without anything, nothing for an hour nobody measured (null). stack = { quiet: true, vals, ticks:
       [{ i, text, at: 'start'|'end' }], whens: [text per column], unit, decimals, color, read, label }. */
    _quiet(box, W) {
      var c = this._c, me = this, S = c.stack, vals = S.vals || [], n = vals.length, dec = S.decimals != null ? S.decimals : 1;
      var ro = this._head(box, '', S.unit || ''), Hh = c.height || 66, base = Hh - 20, hi = Math.max.apply(null, [0].concat(vals.filter(isFinite)));
      var sum = vals.reduce(function (a, v) { return a + (v || 0); }, 0), label = C.tr(S.label || '');
      var svg = this._svg(box, W, Hh, label + ', ' + C.nf(sum, dec) + ' ' + (S.unit || ''));
      var slot = W / Math.max(1, n), bw = Math.max(2, slot - 3), bars = [];
      vals.forEach(function (v, i) {
        if (v == null || !isFinite(v)) { bars.push(null); return; }
        var h = v > 0 ? Math.max(6, v / (hi || 1) * (base - 2)) : 3;
        var b = el('rect', { x: (i * slot + (slot - bw) / 2).toFixed(1), y: (base - h).toFixed(1), width: bw.toFixed(1), height: h.toFixed(1), rx: Math.min(3.5, h / 2, bw / 2),
          style: v > 0 ? 'fill:' + C.color(S.color) : 'fill:var(--cink2);fill-opacity:.2' });
        svg.appendChild(b); bars.push(b);
      });
      (S.ticks || []).forEach(function (t) {
        var x = t.at === 'start' ? 2 : t.at === 'end' ? W - 2 : (t.i + 0.5) * slot;
        svg.appendChild(el('text', { x: x, y: Hh - 4, 'text-anchor': t.at || 'middle' }, t.text));
      });
      this._near = function (x) { return Math.max(0, Math.min(n - 1, Math.floor(x / slot))); };
      this._bind(svg, n, function (i) {
        bars.forEach(function (b, k) { if (b) b.style.opacity = k === i ? 1 : 0.35; });
        var v = vals[i], txt = v == null || !isFinite(v) ? '–' : C.nf(v, dec);
        me._say(ro, txt, S.unit || '', (S.whens || [])[i] || '', label, [{ entity: S.read || '', text: txt + ' ' + (S.unit || ''), num: txt }]);
      }, function () { bars.forEach(function (b) { if (b) b.style.opacity = 1; }); me._release(); });
    }
    _stack(box, W) {
      if (this._c.stack && this._c.stack.quiet) return this._quiet(box, W);
      var c = this._c, me = this, S = c.stack || {}, now = Date.now();
      var starts = S.starts || [], n = starts.length, per = S.per === 'hour' ? 'hour' : 'day';
      var list = (S.series || []).filter(function (x) { return x && Array.isArray(x.vals); });
      var unit = S.unit || 'kWh', dec = S.decimals != null ? S.decimals : 1;
      var ro = this._head(box, '', unit), Hh = c.height || 160, padT = 10, padB = 24, padR = 40, padL = 2;
      var tot = starts.map(function (t, i) {
        var s = 0, any = false;
        list.forEach(function (x) { var v = x.vals[i]; if (v != null && isFinite(v)) { s += Math.max(0, v); any = true; } });
        return any ? s : null;
      });
      var have = tot.filter(function (v) { return v != null; });
      var avg = S.avg != null && isFinite(S.avg) ? +S.avg : null;
      var hi = have.length ? Math.max.apply(null, have) : 0;
      var sc = C.nice(0, Math.max(hi, avg || 0), 2, true);
      var sum = have.reduce(function (a, v) { return a + v; }, 0);
      var label = C.tr(S.label || '');
      var svg = this._svg(box, W, Hh, have.length ? label + ', ' + C.nf(sum, dec) + ' ' + unit + (avg != null ? ', Ø ' + C.nf(avg, dec) + ' ' + unit : '')
        : label + ', ' + C.tr('Keine Daten'));
      var lv = [];
      if (c.legend !== false && list.length) {
        var lg = document.createElement('div'); lg.className = 'lg'; lg.style.flexWrap = 'wrap'; lg.style.rowGap = '4px';
        lg.innerHTML = list.map(function (x) {
          // dot 'ring': the colour as a ring around the grid's pale grey, for a series too pale for a dot of its own.
          var dot = x.dot === 'ring' ? 'background:var(--cgrid);box-shadow:inset 0 0 0 1.5px ' + C.color(x.color)
            : 'background:' + C.color(x.color) + (x.opacity != null ? ';opacity:' + x.opacity : '');
          return '<span><i style="' + window.casoraEsc(dot) + '"></i>'
            + window.casoraEsc(C.tr(x.name || '')) + '<b class="lv"></b></span>';
        }).join('');
        box.insertBefore(lg, svg);
        lv = Array.prototype.slice.call(lg.querySelectorAll('.lv'));
      }
      var dflt = function () { lv.forEach(function (b) { b.textContent = ''; }); };
      if (!have.length) { this._empty(svg, W, Hh); return; }
      var Y = function (v) { return padT + (1 - (v - sc.lo) / (sc.hi - sc.lo || 1)) * (Hh - padT - padB); }, base = Y(0);
      var tl = this._grid(svg, sc, Y, W, padR, function (v) { return C.nf(v, sc.step < 0.1 ? 2 : sc.step < 1 ? 1 : 0); });
      var slot = (W - padL - padR) / Math.max(1, n), bw = Math.max(2, Math.min(26, slot * 0.62)), cur = S.cur != null ? S.cur : -1;
      var every = per === 'hour' ? (slot >= 44 ? 1 : slot >= 22 ? 3 : 6) : n > 7 ? (slot >= 22 ? 2 : 5) : 1;
      var cols = [];
      starts.forEach(function (t, i) {
        var cx = padL + slot * (i + 0.5), x = cx - bw / 2, y0 = base, acc = 0, g = el('g', {}), top = -1;
        list.forEach(function (s, j) { if (s.vals[i] > 0) top = j; });
        list.forEach(function (s, j) {
          var v = s.vals[i];
          if (!(v > 0)) return;
          acc += v;
          var y1 = Y(acc), h = y0 - y1;
          // A hairline gap between two parts, never more than the part itself.
          var gap = j < top && h > 3 ? 1 : 0;
          var st = 'fill:' + C.color(s.color) + (s.opacity != null ? ';fill-opacity:' + s.opacity : '');
          g.appendChild(el('path', { d: j === top ? roundTop(x, y1, bw, h, Math.min(4, bw / 2)) : 'M' + x + ',' + y0 + 'V' + (y1 + gap) + 'H' + (x + bw) + 'V' + y0 + 'Z', style: st }));
          y0 = y1;
        });
        svg.appendChild(g); cols.push(g);
        var u = C.homeWall(t, me._h), d = new Date(u), show = per === 'hour' ? d.getUTCHours() % every === 0 : n > 7 ? d.getUTCDate() === 1 || d.getUTCDate() % every === 0 : true;
        if (n > 7 && per === 'day' && every === 5 && d.getUTCDate() === 30) show = false;
        if (show) {
          svg.appendChild(el('text', { x: cx, y: Hh - 6, 'text-anchor': 'middle', style: i === cur && per !== 'hour' ? 'fill:var(--cink);font-weight:600' : null },
            per === 'hour' ? C.hm(u, me._h12(), 'UTC') : n > 7 ? String(d.getUTCDate()) : i === cur ? C.tr('Heute') : C.wd(u, 'UTC')));
        }
      });
      if (avg != null) {
        var ya = Y(avg);
        tl.forEach(function (t) { if (Math.abs(t.getAttribute('y') - ya - 4) < 12) t.remove(); });
        svg.appendChild(el('line', { x1: padL, x2: W - padR, y1: ya, y2: ya, style: 'stroke:var(--cink2);stroke-width:1.25;stroke-dasharray:4 4' }));
        svg.appendChild(el('text', { x: W - padR + 10, y: ya + 4, style: 'fill:var(--cink2);font-weight:600' }, 'Ø'));
      }
      var txt = function (v) { return v == null ? '–' : C.nf(v, dec); };
      var when = function (i) {
        if (per === 'hour') return C.homeWhen(starts[i], now, me._h12(), me._h);
        return i === cur ? C.tr('Heute') : C.dayLong(C.homeWall(starts[i], me._h), 'UTC');
      };
      this._near = function (x) { return Math.max(0, Math.min(n - 1, Math.floor((x - padL) / slot))); };
      this._bind(svg, n, function (i) {
        cols.forEach(function (g, k) { g.style.opacity = k === i ? 1 : 0.35; });
        lv.forEach(function (b, j) { var v = list[j].vals[i]; b.textContent = v == null ? '' : txt(v); });
        me._say(ro, txt(tot[i]), unit, when(i), label, [{ entity: S.read || '', text: txt(tot[i]) + (tot[i] == null ? '' : ' ' + unit), num: txt(tot[i]) }]);
      }, function () { cols.forEach(function (g) { g.style.opacity = 1; }); me._release(); dflt(); });
    }
    /* Fixed columns (points): scale on the right from the lowest value, dotted lines, colour per column;
       reading shows value and time, the default reading is the lowest value ("Cheapest"). */
    _fixed(box, W) {
      var c = this._c, me = this, pts = c.points.filter(function (p) { return p && isFinite(p.v); });
      var unit = c.unit || '', dec = c.decimals != null ? c.decimals : 1;
      var ro = this._head(box, '', unit), Hh = c.height || 120, padT = 10, padB = 24, padR = 44, padL = 2;
      var vals = pts.map(function (p) { return +p.v; });
      var at = function (p) { return C.uhr(C.hm(C.homeWall(p.t, me._h), me._h12(), 'UTC')); };   // the caller's columns are hours of the house (fuel „typical day“)
      var bi = 0; pts.forEach(function (p, i) { if (p.v < pts[bi].v) bi = i; });
      this._def = pts.length ? C.tr('Am günstigsten') + ', ' + at(pts[bi]) : '';
      var dflt = function () { me._say(ro, pts.length ? C.nf(pts[bi].v, dec) : '–', unit, me._def, null); };
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), sc = C.nice(lo, hi, 2);
      var sd = sc.step < 0.1 ? 2 : sc.step < 1 ? 1 : 0;
      var svg = this._svg(box, W, Hh, pts.length ? C.nf(lo, dec) + ' ' + C.tr('bis') + ' ' + C.nf(hi, dec) + ' ' + unit : C.tr('Keine Daten'));
      if (!pts.length) { this._empty(svg, W, Hh); dflt(); return; }
      var Y = function (v) { return padT + (1 - (v - sc.lo) / (sc.hi - sc.lo || 1)) * (Hh - padT - padB); }, base = Y(sc.lo);
      this._grid(svg, sc, Y, W, padR, function (v) { return C.nf(v, sd); });
      var n = pts.length, slot = (W - padL - padR) / n, bw = Math.max(2, Math.min(22, slot * 0.62)), bars = [];
      pts.forEach(function (p, i) {
        var cx = padL + slot * (i + 0.5), y = Math.min(Y(p.v), base - 3);
        var b = el('path', { d: roundTop(cx - bw / 2, y, bw, base - y, Math.min(4, bw / 2)), style: 'fill:' + C.color(p.color || 'accent') + ';opacity:' + (p.color ? 1 : 0.45) });
        svg.appendChild(b); bars.push(b);
        if (p.tick != null) svg.appendChild(el('text', { x: cx, y: Hh - 6, 'text-anchor': 'middle' }, String(p.tick)));
      });
      dflt();
      this._near = function (x) { return Math.max(0, Math.min(n - 1, Math.floor((x - padL) / slot))); };
      this._bind(svg, n, function (i) {
        bars.forEach(function (b, j) { b.style.opacity = j === i ? 1 : 0.3; });
        me._say(ro, C.nf(pts[i].v, dec), unit, at(pts[i]), '', null);
      }, function () { bars.forEach(function (b, j) { b.style.opacity = pts[j].color ? 1 : 0.45; }); me._release(); dflt(); });
    }
  }
  customElements.define('casora-chart', CasoraChart);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'casora-chart', name: 'Casora Chart', description: 'Casora history chart (line, bars, heatmap, sparkline).' });
})();
