// ── Chart: tile + popup (community card, card request #50) ─────────────────────
// One tile for any numeric sensor with a state class (CPU load of System Monitor, temperature, power, energy …).
// The tile shows the current value with its unit and a 24 h sparkline; the popup draws Casora's own chart
// (casora-chart.js) over 24 h / 7 days / 30 days / a year with up to four sensors (Studio fields entity_2…4 with
// label and color), a legend, and the main sensor's lowest, highest and average – or, for counters (total_increasing),
// today's and the range's consumption – from the recorder's long-term statistics (recorder/statistics_during_period:
// hourly for 24 h, daily for 7/30 days, monthly for the year). The 24 h line itself comes from the history.
// Shape (Studio "Display": automatic / line / bars / heatmap, plus a switch in the popup remembered per sensor for the
// session): automatic draws bars for counters and a line for readings; bars have one bucket per hour (24 h), day
// (7/30 d) or month (year), several sensors side by side; the heatmap (issue 100) colours one sensor's hourly statistics
// as days × hours (the year: months × days), the tile then shows a small grid of the last 7 days. Studio "Range when opening" picks the first range.
//   window._casoraChartCard.kind(st)                         → 'measurement' | 'total' | null (not numeric)
//   window._casoraChartCard.value(st, hass)                  → "23 %", "21,5 °C", "Nicht verfügbar"
//   window._casoraChartCard.series(entity, V, hass)          → [{entity, name, color, unit}] main + entity_2…4
//   window._casoraChartCard.autoShape(kind)                  → 'bar' for counters, 'line' for readings
//   window._casoraChartCard.chartCfg(series, span, kind, shape) → casora-chart card config
//   window._casoraChartCard.summarize(rows, kind, span, now) → {min, max, mean} | {sum, today, perDay} from a WS answer
//   window._casoraChartCard.stats(hass, id, span, el)        → the same, fetched once per range (null while loading)
//   window._casoraChartCard.span(id) / setSpan(id, span), shape(id) / setShape(id, shape) – session choice per sensor
//   window._casoraChartCard.sel(id) / setSel(id, entity)      – series picked in the chart's switch, for the session
//   window._casoraChartCard.pick(ev)                         – tap (click / finger touchend) on a range or shape segment
//   window._casoraChartCard.popup(entity, states, hass, V)   – popup casora_popup_chart
//   window._casoraChartCard.sec(part, C, states, hass, el)   – live parts (hero, range, series, stats)
(function () {
  if (window._casoraChartCard) return;
  var M = window._casoraChartCard = {};

  var SPANS = ['24h', '7d', '30d', '1y'];
  var MS = { '24h': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5, '1y': 365 * 864e5 };
  var LABEL = { '24h': '24 Std.', '7d': '7 Tage', '30d': '30 Tage', '1y': 'Jahr' };
  var HEAD = { '24h': 'Letzte 24 Std.', '7d': 'Letzte 7 Tage', '30d': 'Letzte 30 Tage', '1y': 'Letzte 12 Monate' };
  // Statistics period = bar bucket per range.
  var PERIOD = { '24h': 'hour', '7d': 'day', '30d': 'day', '1y': 'month' };
  var SHAPES = ['line', 'bar', 'heat'];
  var SHAPE_LABEL = { line: 'Linie', bar: 'Balken', heat: 'Heatmap' };
  // casora-chart's checked colour steps (blue, orange, teal, gold) for series without a Studio colour; the same
  // tones as theme variables for rows outside the chart's shadow root.
  var STEPS = ['c1', 'c2', 'c3', 'c4'];
  var STEP_VAR = { c1: 'var(--casora-chart-c1, #4A7DBA)', c2: 'var(--casora-chart-c2, #C8743A)',
    c3: 'var(--casora-chart-c3, #008A7E)', c4: 'var(--casora-chart-c4, #A88327)' };
  M.SPANS = SPANS;
  M.LABEL = LABEL;
  M.SHAPES = SHAPES;

  var bad = function (s) { return s == null || s === 'unknown' || s === 'unavailable' || s === ''; };
  // Strictly a number ("23", "-1.5"): parseFloat would read 2026 out of a timestamp.
  var numOf = function (s) { s = String(s == null ? '' : s).trim(); return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN; };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = function (x) { return window.casoraTr ? window.casoraTr(x) : x; };
  var loc = function () { return window.casoraLocale ? window.casoraLocale() : 'de-DE'; };
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  // Hours, days and months here are the buckets of Home Assistant's statistics: the Home zone. Their names are read off the
  // same wall clock, written as a UTC date (utcOf).
  var hm = function (w) { return two(w.hour) + ':' + two(w.minute); };
  var utcOf = function (w) { return new Date(Date.UTC(w.year, w.month - 1, w.day)); };
  var dayStart = function (ms, n) { return window.casoraHomeDayStart(ms, undefined, n); };
  var monthStart = function (ms, back) {
    var w = window.casoraHomeWall(ms);
    return dayStart(new Date(Date.UTC(w.year, w.month - 1 - (back || 0), 1)).toISOString().slice(0, 10));
  };
  // Start of the current bucket of a range: today (hours/days) or this month (year).
  var hourStart = function (ms) { var w = window.casoraHomeWall(ms); return ms - (w.minute * 60 + w.second) * 1000 - ms % 1000; };
  var curStart = function (span, now) { return span === '1y' ? monthStart(now) : dayStart(now); };
  var kick = function (el) {
    try {
      if (typeof window.casoraKick === 'function') window.casoraKick(el);
      else if (el && typeof el.requestUpdate === 'function') el.requestUpdate('_config', undefined);
    } catch (e) { /* popup already closed */ }
  };

  // ── Kind and value ──────────────────────────────────────────────────────────
  // measurement: a reading (CPU load, temperature, power) – lowest/highest/average. total: a counter
  // (energy, total_increasing/total) – consumption per range. null: nothing to chart.
  M.kind = function (st) {
    if (!st) return null;
    var a = st.attributes || {}, sc = a.state_class;
    if (sc === 'total' || sc === 'total_increasing') return 'total';
    if (sc === 'measurement') return 'measurement';
    // No state class: a plain number with a unit still draws a line (statistics stay empty).
    return a.unit_of_measurement && isFinite(numOf(st.state)) ? 'measurement' : null;
  };
  // Number with unit. Decimals: the registry's display precision, else Casora's rule (like the free tile and the live
  // number): one decimal for a sensor whose state has shown decimals, none for a whole-number sensor (CPU "23" stays
  // "23 %"), none from 100 on; small values under 0.1 up to three ("0.004 A" must not read "0"). Never the decimals of
  // the current raw state: "44.38" then "47.4" read "44,38 %" then "47,4 %" in the open popup (r515). Whether a sensor
  // has decimals is remembered per entity, so a later "47" does not drop them either.
  var dotted = {};
  M.precision = function (hass, id, v) {
    var e = ((hass && hass.entities) || {})[id] || {};
    var p = e.display_precision != null ? e.display_precision : (e.options && e.options.sensor && e.options.sensor.display_precision);
    if (p != null && isFinite(p)) return Math.max(0, Math.min(4, +p));
    var st = (hass && hass.states && hass.states[id]) || {};
    var m = /\.(\d+)$/.exec(String(st.state == null ? '' : st.state).trim());
    if (m) dotted[id] = Math.max(dotted[id] || 0, m[1].length);
    var seen = dotted[id] || 0;
    if (!seen) return 0;
    return v != null && isFinite(v) && Math.abs(v) < 0.1 ? Math.min(3, seen) : 1;
  };
  M.fmt = function (hass, id, v) {
    var n = parseFloat(v);
    if (!isFinite(n)) return String(v == null ? '' : v);
    var st = (hass && hass.states && hass.states[id]) || {}, a = st.attributes || {};
    var d = Math.abs(n) >= 100 ? 0 : M.precision(hass, id, n);
    // Never „-0,0“: what rounds to zero is zero.
    if (Math.round(Math.abs(n) * Math.pow(10, d)) === 0) n = 0;
    // Fixed decimals ("54,0 %" beside "47,2 %"), only a small value drops trailing zeros ("0,05 kWh").
    var small = Math.abs(n) < 0.1 && n !== 0;
    return n.toLocaleString(loc(), { minimumFractionDigits: small ? Math.min(d, 1) : d, maximumFractionDigits: d }) + (a.unit_of_measurement ? ' ' + a.unit_of_measurement : '');
  };
  M.value = function (st, hass) {
    if (!st) return 'Nicht verfügbar';
    if (bad(st.state)) return st.state === 'unknown' ? 'Unbekannt' : 'Nicht verfügbar';
    if (!isFinite(numOf(st.state))) return String(st.state);
    return M.fmt(hass || { states: {} }, st.entity_id, st.state);
  };

  // ── Series: the tile's sensor plus entity_2…4 from the Studio ───────────────
  M.series = function (entity, V, hass) {
    V = V || {};
    var S = (hass && hass.states) || {};
    var out = [];
    var add = function (eid, name, color, i) {
      if (!eid || !S[eid] || out.some(function (x) { return x.entity === eid; })) return;
      var a = S[eid].attributes || {};
      // Without a chosen colour the first series takes its reading's colour (§7.3, detail round #11: temperature orange).
      var auto = !i && window._casoraZiele && window._casoraZiele.chartColor ? window._casoraZiele.chartColor(S[eid]) : '';
      out.push({ entity: eid, name: String(name || (window.casoraEntityName ? window.casoraEntityName.of(null, eid, a.friendly_name) : a.friendly_name) || eid).trim(), color: String(color || '').trim() || auto || STEPS[i % 4],
        unit: String(a.unit_of_measurement || '') });
    };
    add(entity && entity.entity_id, V.label_1, V.chart_color, 0);
    [2, 3, 4].forEach(function (n, i) { add(V['entity_' + n], V['label_' + n], V['color_' + n], i + 1); });
    return out;
  };
  M.sameUnit = function (series) { return (series || []).every(function (s) { return s.unit === series[0].unit; }); };
  // Colour as a theme value for rows and legend outside the chart.
  M.tone = function (color) { return STEP_VAR[color] || color || STEP_VAR.c1; };

  // Automatic shape: counters (energy, water, rainfall – what counts up) as bars, readings as a line.
  M.autoShape = function (kind) { return kind === 'total' ? 'bar' : 'line'; };
  // Chart per range and shape. Line: 24 h live from the history (15-min means), 7/30 days from the daily statistics,
  // the year from monthly means. Bars: one bucket per hour / day / month – counters as consumption per bucket
  // (statistics change), readings as the bucket's mean (24 h from the history, so the current hour is in). Same
  // unit: one chart with a legend (bars side by side); different units: casora-chart's own switch between the
  // series. The hero reads the value while scrubbing.
  M.chartCfg = function (series, span, kind, shape) {
    // casoraNoEval (casora-core.js) when loaded, else the same guard: a text starting with "[[[" gets a zero-width space.
    var noEval = function (v) { return window.casoraNoEval ? window.casoraNoEval(v) : (typeof v === 'string' && /^\s*\[\[\[/.test(v) ? '\u200b' + v : v); };
    series = series || [];
    shape = shape || M.autoShape(kind);
    if (shape === 'heat') {
      // One sensor at a time (several: casora-chart's switch); hourly statistics, counters as consumption per hour.
      var hc = { type: 'custom:casora-chart', kind: 'heat', span: span, readout: 'hero', plate: true,
        source: kind === 'total' ? 'change' : 'stats',
        series: series.map(function (s) { return { entity: s.entity, name: noEval(s.name), color: s.color }; }) };
      // With the switch the chart hands over the picked sensor only: the popup's number (bound to the first) reads it (#178).
      if (series.length > 1) hc.read_as = series[0].entity;
      return hc;
    }
    var cfg = { type: 'custom:casora-chart', kind: shape === 'bar' ? 'bar' : 'line', span: span, height: 190, readout: 'hero', plate: true,
      series: series.map(function (s) { return { entity: s.entity, name: noEval(s.name), color: s.color }; }) };
    if (series.length > 1 && M.sameUnit(series)) cfg.switch = false;
    else if (series.length > 1) cfg.read_as = series[0].entity;
    if (shape === 'bar') {
      cfg.period = PERIOD[span] || 'day';
      cfg.source = kind === 'total' ? 'change' : span === '24h' ? 'history' : 'stats';
      return cfg;
    }
    cfg.source = span === '24h' ? 'history' : 'stats';
    if (span === '1y') cfg.period = 'month';
    // Coarser means over days like the device popups (01-basis.js _hpSmooth): hourly means over a week drew spikes.
    cfg.bucket = span === '24h' ? '15min' : span === '7d' ? '6h' : span === '30d' ? '1d' : '30d';
    return cfg;
  };
  M.key = function (id, span, shape) { return 'casora_chart:' + id + '|' + span + (shape ? '|' + shape : ''); };

  // ── Statistics (one request per sensor and range, refreshed every 5 minutes) ─
  // rows: recorder/statistics_during_period answer for one sensor (hourly for 24 h, daily for 7/30 days, monthly
  // for the year). Counters: today (year: this month), the range's sum and the average per whole day / month.
  // opt.mono: a counter that only counts up (total_increasing) – a negative change is a reset of the meter, no
  // consumption (review 2, T06: „-0,0 kWh“, the heatmap's scale from −143,8 kWh).
  M.summarize = function (rows, kind, span, now, opt) {
    now = now || Date.now();
    var mono = !!(opt && opt.mono);
    var pts = (rows || []).map(function (p) {
      var t = typeof p.start === 'number' ? p.start : Date.parse(p.start);
      return { t: t, mean: p.mean, min: p.min, max: p.max, change: p.change };
    }).filter(function (p) { return isFinite(p.t); });
    var ok = function (v) { return v != null && isFinite(v); };
    var out = { kind: kind, span: span, n: 0, empty: true };
    if (kind === 'total') {
      var cur = curStart(span, now), sum = 0, today = 0, n = 0, full = 0;
      // Lowest/highest bucket (hour, day, month) and the average per whole bucket (review 2, T13: 24 h showed only
      // „Heute“). The running bucket is not whole: it counts for the highest, never for the lowest or the average.
      var unit = span === '24h' ? hourStart(now) : cur, bmin = null, bmax = null, bs = 0, bn = 0;
      pts.forEach(function (p) {
        if (!ok(p.change) || (mono && p.change < 0)) return;
        n++; sum += p.change;
        if (p.t >= cur) today += p.change; else if (span !== '24h') full++;
        if (!bmax || p.change > bmax.v) bmax = { v: p.change, t: p.t };
        if (p.t < unit) { bs += p.change; bn++; if (!bmin || p.change < bmin.v) bmin = { v: p.change, t: p.t }; }
      });
      out.n = n; out.empty = !n; out.sum = n ? sum : null; out.today = n ? today : null;
      // Lowest and highest only where there is something to compare.
      out.max = n > 1 ? bmax : null; out.min = bn > 1 ? bmin : null; out.perBucket = bn ? bs / bn : null;
      // Average per whole day or month (the current one is still running).
      out.perDay = full && span !== '1y' ? (sum - today) / full : null;
      out.perMonth = full && span === '1y' ? (sum - today) / full : null;
      return out;
    }
    var mn = null, mx = null, s = 0, k = 0;
    pts.forEach(function (p) {
      if (ok(p.min) && (!mn || p.min < mn.v)) mn = { v: p.min, t: p.t };
      if (ok(p.max) && (!mx || p.max > mx.v)) mx = { v: p.max, t: p.t };
      if (ok(p.mean)) { s += p.mean; k++; }
    });
    out.n = k; out.empty = !k && !mn && !mx; out.min = mn; out.max = mx; out.mean = k ? s / k : null;
    return out;
  };
  // Units for recorder/statistics_during_period: the sensor's display unit by device class, so a counter stored
  // in Wh and shown in kWh sums in kWh. Keys and valid units as HA's UNIT_SCHEMA (recorder/websocket_api.py,
  // 2026.10); anything else is left out – an unknown unit would fail the whole request.
  var UNIT_CLASS = { apparent_power: 'apparent_power', area: 'area', blood_glucose_concentration: 'blood_glucose_concentration',
    carbon_monoxide: 'carbon_monoxide', absolute_humidity: 'concentration', volatile_organic_compounds: 'concentration',
    conductivity: 'conductivity', data_rate: 'data_rate', distance: 'distance', precipitation: 'distance', duration: 'duration',
    current: 'electric_current', energy: 'energy', energy_storage: 'energy', energy_distance: 'energy_distance',
    frequency: 'frequency', data_size: 'information', weight: 'mass', nitrogen_dioxide: 'nitrogen_dioxide',
    nitrogen_monoxide: 'nitrogen_monoxide', ozone: 'ozone', power: 'power', pressure: 'pressure', atmospheric_pressure: 'pressure',
    radon: 'radiation_concentration', reactive_energy: 'reactive_energy', reactive_power: 'reactive_power', speed: 'speed',
    wind_speed: 'speed', precipitation_intensity: 'speed', sulphur_dioxide: 'sulphur_dioxide', temperature: 'temperature',
    temperature_delta: 'temperature_delta', power_factor: 'unitless', volatile_organic_compounds_parts: 'unitless',
    voltage: 'voltage', volume: 'volume', volume_storage: 'volume', water: 'volume', gas: 'volume', volume_flow_rate: 'volume_flow_rate' };
  var UNITS = {
    apparent_power: 'VA|kVA|mVA', area: 'ac|cm²|ft²|ha|in²|km²|mi²|mm²|m²|yd²', blood_glucose_concentration: 'mg/dL|mmol/L',
    carbon_monoxide: 'mg/m³|ppb|ppm|μg/m³', concentration: 'g/m³|mg/m³|μg/m³', conductivity: 'S/cm|mS/cm|μS/cm',
    data_rate: 'B/s|GB/s|Gbit/s|GiB/s|KiB/s|MB/s|Mbit/s|MiB/s|bit/s|kB/s|kbit/s', distance: 'cm|ft|in|km|m|mi|mm|nmi|yd',
    duration: 'd|h|min|ms|s|w|μs', electric_current: 'A|mA|μA', energy: 'GJ|GWh|Gcal|J|MJ|MWh|Mcal|TWh|Wh|cal|kJ|kWh|kcal|mWh|thm',
    energy_distance: 'Wh/km|kWh/100km|km/kWh|mi/kWh', frequency: 'GHz|Hz|MHz|kHz|mHz',
    information: 'B|EB|EiB|GB|Gbit|GiB|KiB|MB|Mbit|MiB|PB|PiB|TB|TiB|YB|YiB|ZB|ZiB|bit|kB|kbit', mass: 'g|kg|lb|mg|oz|st|μg',
    nitrogen_dioxide: 'ppb|ppm|μg/m³', nitrogen_monoxide: 'ppb|μg/m³', ozone: 'ppb|ppm|μg/m³', power: 'BTU/h|GW|MW|TW|W|kW|mW',
    pressure: 'Pa|atm|bar|cbar|hPa|inHg|inH₂O|kPa|mPa|mbar|mmHg|psi', radiation_concentration: 'Bq/m³|pCi/L',
    reactive_energy: 'kvarh|varh', reactive_power: 'kvar|mvar|var', speed: 'Beaufort|ft/s|in/d|in/h|in/s|km/h|kn|m/min|m/s|mm/d|mm/h|mm/s|mph',
    sulphur_dioxide: 'ppb|μg/m³', temperature: 'K|°C|°F', temperature_delta: 'K|°C|°F', unitless: '%|ppb|ppm', voltage: 'MV|V|kV|mV|μV',
    volume: 'CCF|L|MCF|ft³|gal|mL|m³', volume_flow_rate: 'L/h|L/min|L/s|ft³/min|gal/d|gal/h|gal/min|mL/s|m³/h|m³/min|m³/s' };
  M.units = function (st) {
    var a = (st && st.attributes) || {}, key = UNIT_CLASS[a.device_class], u = a.unit_of_measurement;
    if (!key || !u || ('|' + UNITS[key] + '|').indexOf('|' + u + '|') < 0) return null;
    var out = {}; out[key] = u; return out;
  };
  var cache = {};
  M.stats = function (hass, id, span, el) {
    var st = hass && hass.states && hass.states[id];
    if (!st || typeof hass.callWS !== 'function') return null;
    span = MS[span] ? span : '24h';
    var kind = M.kind(st) || 'measurement';
    var ck = id + '|' + span, key = ck + '|' + Math.floor(Date.now() / 300000);
    var hit = cache[ck];
    if (hit && hit.key === key) { if (el && hit.busy && hit.wait.indexOf(el) < 0) hit.wait.push(el); return hit.data; }
    var cell = cache[ck] = { key: key, data: hit ? hit.data : null, busy: true, wait: el ? [el] : [] };
    var now = Date.now(), per = PERIOD[span];
    // Day buckets start at Home Assistant's midnight, month buckets on the 1st: the range begins there too, so the first
    // bucket is whole – the year is this month plus the eleven before it.
    // Days: a counter starts at its first bar (today counts as one), a reading covers the full 7 × 24 hours.
    var from = per === 'month' ? monthStart(now, 11) : per === 'day' ? dayStart(now, (kind === 'total' ? 1 : 0) - Math.round(MS[span] / 864e5)) : now - MS[span];
    var msg = { type: 'recorder/statistics_during_period', start_time: new Date(from).toISOString(),
      statistic_ids: [id], period: per, types: kind === 'total' ? ['change'] : ['mean', 'min', 'max'] };
    var units = M.units(st);
    if (units) msg.units = units;
    hass.callWS(msg)
      .then(function (r) { cell.data = M.summarize((r && r[id]) || [], kind, span, Date.now(), { mono: (st.attributes || {}).state_class === 'total_increasing' }); },
        // A hiccup must not wipe numbers already on screen; the error shows only when there is nothing yet.
        function () { if (!cell.data) cell.data = { kind: kind, span: span, n: 0, empty: true, error: true }; })
      .then(function () {
        cell.busy = false;
        var ws = cell.wait; cell.wait = [];
        ws.forEach(kick);
      });
    return cell.data;
  };

  // ── Range and shape per sensor, shared by all live parts of the popup ───────
  // Studio defaults (chart_span, chart_kind) are set when the popup opens; a tap in the popup wins for the
  // session (not saved to the dashboard). shape: 'line' | 'bar' – without a choice the Studio field, else automatic.
  var spanOf = {}, shapeOf = {}, dflt = {}, parts = {};
  M.span = function (id) { return spanOf[id] || (dflt[id] && dflt[id].span) || '24h'; };
  M.shape = function (id) {
    var d = dflt[id] || {};
    return shapeOf[id] || d.shape || M.autoShape(d.kind);
  };
  M.setDefaults = function (id, V, kind) {
    V = V || {};
    dflt[id] = { span: MS[V.chart_span] ? V.chart_span : '24h', shape: SHAPE_LABEL[V.chart_kind] ? V.chart_kind : null, kind: kind };
  };
  var show = function (id) {
    // The chart in the open popup (01-basis.js keeps the configs per key and swaps the mounted chart).
    if (typeof window._hpPlantShow === 'function') window._hpPlantShow(M.key(id, M.span(id), M.shape(id)), null, true);
    // Hero, range and statistics redraw; the chart card itself is static (a redraw would drop the chart).
    var els = (parts[id] || []).filter(function (e) { return e && e.isConnected; });
    parts[id] = els;
    els.forEach(kick);
  };
  M.setSpan = function (id, span) {
    if (!MS[span]) return;
    spanOf[id] = span;
    show(id);
  };
  M.setShape = function (id, shape) {
    if (!SHAPE_LABEL[shape]) return;
    shapeOf[id] = shape;
    show(id);
  };
  // Series picked with the chart's own switch (different units): kept for the session like range and shape, so a
  // range switch or "Zurück" from a page in the popup (both mount a new chart) shows it again (#58). The chart is
  // not remounted here – it already shows the pick.
  var selOf = {};
  M.sel = function (id) { return selOf[id] || null; };
  M.setSel = function (id, entity) {
    if (!id || !entity) return;
    selOf[id] = entity;
    SPANS.forEach(function (sp) {
      SHAPES.forEach(function (sh) { var c = (window._hpPlantCfg || {})[M.key(id, sp, sh)]; if (c) c.selected = entity; });
    });
  };
  document.addEventListener('casora-chart-select', function (ev) {
    var d = ev.detail || {};
    if (window._hpPlantCfg && window._hpPlantCfg[M.key(d.main, M.span(d.main), M.shape(d.main))]) M.setSel(d.main, d.entity);
  }, true);
  var remember = function (id, el) {
    if (!el) return;
    var list = parts[id] = (parts[id] || []).filter(function (e) { return e && e.isConnected; });
    if (list.indexOf(el) < 0) list.push(el);
  };
  // Tapping a range or shape segment. A finger tap is taken on touchend: the popup's button-cards cancel the
  // touchend (button-card's action handler), so on a phone no click ever follows (#58). The click that may still
  // come after a handled touch is dropped; a touch that moved (scrolling the sheet) is no tap.
  var SLOP = 10, touch = null, touchAt = 0;
  var segOf = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) {
      var n = p[i];
      if (n && n.hasAttribute && (n.hasAttribute('data-casora-cspan') || n.hasAttribute('data-casora-cshape'))) return n;
    }
    return null;
  };
  M.pick = function (ev) {
    var n = segOf(ev);
    if (!n) return false;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.type === 'touchend') touchAt = Date.now();
    else if (Date.now() - touchAt < 700) return false;
    var span = n.hasAttribute('data-casora-cspan');
    var v = n.getAttribute(span ? 'data-casora-cspan' : 'data-casora-cshape').split('|');
    if (window.casoraHaptic) window.casoraHaptic('selection');
    window._casoraSuppressDismiss = Date.now() + 600;
    if (span) M.setSpan(v[0], v[1]); else M.setShape(v[0], v[1]);
    return true;
  };
  // In the popup a second touchstart of the same finger arrives with a path that ends at the popup's container
  // (without the segment): it must not drop the start.
  document.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches.length === 1 && ev.touches[0];
    if (t && segOf(ev)) touch = { x: t.clientX, y: t.clientY, id: t.identifier };
    else if (!t || !touch || touch.id !== t.identifier) touch = null;
  }, { capture: true, passive: true });
  document.addEventListener('touchend', function (ev) {
    var s = touch, t = ev.changedTouches && ev.changedTouches[0];
    touch = null;
    if (!s || !t || Math.abs(t.clientX - s.x) > SLOP || Math.abs(t.clientY - s.y) > SLOP) return;
    M.pick(ev);
  }, true);
  document.addEventListener('click', M.pick, true);

  // ── Popup ───────────────────────────────────────────────────────────────────
  M.popup = function (entity, states, hass, V) {
    var K = window._casoraSoftKit, UI = window._casoraUI;
    var empty = { type: 'vertical-stack', cards: [] };
    if (!K || !UI) return empty;
    var id = entity && entity.entity_id;
    if (!id || !states[id]) return empty;
    var series = M.series(entity, V, hass);
    var kind = M.kind(states[id]);
    var C = { id: id, kind: kind, series: series };
    M.setDefaults(id, V, kind);
    // One chart config per range and shape; the popup mounts the current one, the segments swap it.
    if (window._hpPlantCfg) {
      SPANS.forEach(function (sp) {
        SHAPES.forEach(function (sh) {
          var cfg = window._hpPlantCfg[M.key(id, sp, sh)] = M.chartCfg(series, sp, kind, sh);
          if (selOf[id]) cfg.selected = selOf[id];
          if (window._hpPlantMeta) window._hpPlantMeta[M.key(id, sp, sh)] = [series[0].name, sp, series[0].color];
        });
      });
    }
    var watch = series.map(function (s) { return s.entity; });
    var call = function (part) {
      return 'return window._casoraChartCard ? window._casoraChartCard.sec(' + JSON.stringify(part) + ', ' + JSON.stringify(C) + ', states, hass, this) : "";';
    };
    // Popup v3 (richtlinien §4 S6): value, chart and both switches in one stage; right the lines and the statistics.
    // The stage card watches nothing – the number follows live (data-hp-live), so the chart in it is not redrawn on
    // every new value; range, shape and the statistics redraw it (M.sec 'stage' mounts the chart again).
    if (UI.v3 && UI.v3() && UI.stage) {
      var fv = { stage: { card: K.secCard([], call('stage'), states) } };
      if (series.length > 1) fv.series = { card: K.secCard(watch, call('series'), states) };
      fv.stats = { card: K.secCard([id], call('stats'), states) };
      return K.layout({ fields: fv, top: [], stage: 'stage', left: [], right: ['series', 'stats'], narrowOrder: ['series', 'stats'] });
    }
    var f = { hero: { card: K.secCard(watch, call('hero'), states) }, range: { card: K.secCard([id], call('range'), states) } };
    if (kind) {
      // Static card: the chart element lives in this slot and must not be redrawn with the live parts.
      var chart = K.bare();
      chart.styles = { card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0' }],
        grid: [{ 'grid-template-areas': '"c"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }],
        custom_fields: { c: [{ 'justify-self': 'stretch' }, { overflow: 'visible' }] } };
      chart.custom_fields = { c: '<div class="hp-chart-slot" style="min-height:230px;pointer-events:auto;"></div>' };
      // Mounted by the range part when it first draws (M.sec), not here: "Zurück" from a page opened in the popup
      // rebuilds the popup from this config without running the template again – the slot stayed empty (#58).
      f.chart = { card: chart };
    }
    if (series.length > 1) f.series = { card: K.secCard(watch, call('series'), states) };
    f.stats = { card: K.secCard([id], call('stats'), states) };
    return K.layout({ fields: f, top: ['hero', 'range', 'chart'], left: series.length > 1 ? ['series'] : [], right: ['stats'],
      narrowOrder: ['series', 'stats'] });
  };

  // Time of a statistics bucket: hour → "14:00" / "Gestern 14:00", day → "Heute" / "Gestern" / weekday,
  // month → "Dieser Monat" / "Oktober 2026".
  // shape 'line' over 24 h: the hour reads like the line's own axis, in the Display zone.
  var at = function (t, span, now, shape) {
    if (span === '24h' && shape === 'line') return (t >= window.casoraDayStart(now) ? '' : T('Gestern') + ' ') + hm(window.casoraWall(t));
    var dd = Math.round((dayStart(now) - dayStart(t)) / 864e5), w = window.casoraHomeWall(t);
    if (span === '24h') return dd <= 0 ? hm(w) : T('Gestern') + ' ' + hm(w);
    if (span === '1y') return t >= monthStart(now) ? T('Dieser Monat') : utcOf(w).toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
    if (dd <= 0) return T('Heute');
    if (dd === 1) return T('Gestern');
    return utcOf(w).toLocaleDateString(loc(), Object.assign(span === '30d' ? { day: 'numeric', month: 'numeric' } : { weekday: 'short' }, { timeZone: 'UTC' })).replace(/\.$/, '');
  };

  M.at = at;

  M.sec = function (part, C, states, hass, el) {
    var UI = window._casoraUI;
    if (!UI || !C || !C.id) return '';
    var st = states && states[C.id];
    var span = M.span(C.id), shape = M.shape(C.id), now = Date.now();
    if (part !== 'series') remember(C.id, el);
    if (part === 'hero') {
      var rest = [];
      var s = st && C.kind ? M.stats(hass, C.id, span, el) : null;
      if (s && !s.empty) {
        if (C.kind === 'total') { if (s.today != null) rest.push(T(span === '1y' ? 'Dieser Monat' : 'Heute') + ' ' + M.fmt(hass, C.id, s.today)); }
        else if (s.mean != null) rest.push('Ø ' + M.fmt(hass, C.id, s.mean) + ' · ' + LABEL[span]);
      }
      return UI.hero({ center: true, value: M.value(st, hass), sub: rest.join(' · ') || null, read: C.id,
        valueTone: st && bad(st.state) ? 'warn' : null });
    }
    if (part === 'stage') {
      var key = M.key(C.id, span, shape);
      var cfg6 = window._hpPlantCfg && window._hpPlantCfg[key];
      // On the stage the chart has no plate of its own and is 160 high (richtlinien §7.1/§7.2).
      if (cfg6) { cfg6.plate = false; if (cfg6.kind !== 'heat') cfg6.height = window.innerWidth <= 760 ? 140 : 160; }
      // No average/today beside the value: the statistics list on the right shows them (nothing twice); the trend slot
      // only carries the time while the chart is read.
      var trend6 = '';
      var u6 = String(((st && st.attributes) || {}).unit_of_measurement || ''), v6 = M.value(st, hass), num6 = !!st && !bad(st.state) && isFinite(numOf(st.state));
      var cut6 = num6 && u6 && v6.slice(-u6.length - 1) === ' ' + u6;
      var k6 = 0, l6 = 0;
      var rngHtml = UI.segments(SPANS.map(function (sp) { return { label: LABEL[sp], active: sp === span }; }), null)
        .replace(/<div class="hui-sg/g, function () { return '<div data-casora-cspan="' + esc(C.id + '|' + SPANS[k6++]) + '" class="hui-sg'; });
      var shpHtml = C.kind ? UI.segments(SHAPES.map(function (sh) { return { label: SHAPE_LABEL[sh], active: sh === shape }; }), null)
        .replace(/<div class="hui-sg/g, function () { return '<div data-casora-cshape="' + esc(C.id + '|' + SHAPES[l6++]) + '" class="hui-sg'; }) : '';
      if (C.kind && window._hpStageChart) window._hpStageChart(el, key);
      // The stage card is drawn again on every new value; a new value in the HTML meant a new, empty slot and the chart
      // mounted anew each time (r488, as r303 on the reading page). The number follows live (data-hp-live), so the
      // stage keeps the value and decimals it was drawn with until range, shape, unit or the state kind change – the
      // same HTML. Not for a percentage: UI.stage draws it as a wheel whose ring shows the value, which must not stand.
      var val6 = cut6 ? v6.slice(0, -u6.length - 1) : v6, sk6 = [key, u6, num6 ? 'n' : v6].join('|');
      var dig6 = num6 ? (Math.abs(numOf(st.state)) >= 100 ? 0 : M.precision(hass, C.id, numOf(st.state))) : null;
      if (el && u6 !== '%') {
        if (!el._casoraS6 || el._casoraS6.k !== sk6) el._casoraS6 = { k: sk6, v: val6, d: dig6 };
        val6 = el._casoraS6.v; dig6 = el._casoraS6.d;
      }
      return UI.stage('chart', { value: val6, unit: cut6 ? u6 : '', word: !num6,
        read: C.kind ? C.id : null, live: num6 ? C.id : null,
        liveDigits: dig6, trend: trend6, state: !st || st.state === 'unavailable' ? 'na' : null,
        chart: C.kind ? '<div class="hp-chart-slot" style="min-height:' + (window.innerWidth <= 760 ? 140 : 160) + 'px;pointer-events:auto;"></div>'
          : UI.empty({ icon: 'mdi:chart-line-variant', text: 'Kein Zahlenwert', sub: 'Dieser Sensor liefert keine Zahl.' }),
        extra: C.kind ? '<div style="display:flex;flex-wrap:wrap;gap:10px 16px;align-items:start;"><div style="flex:4 1 260px;min-width:0;">' + rngHtml
          + '</div><div style="flex:3 1 200px;min-width:0;">' + shpHtml + '</div></div>' : '' });
    }
    if (part === 'range') {
      // Each build of the popup (opening, or back from a page inside it) creates this card anew: mount the chart.
      if (C.kind && el && !el._casoraChartMount) {
        el._casoraChartMount = true;
        if (typeof window._hpChartInit === 'function') window._hpChartInit(M.key(C.id, span, shape), false);
      }
      // Segments like the mode switch: the ranges, beside them the shape (line / bars); each carries its value
      // (click handler above). Narrow (phone) the shape row wraps under the ranges.
      var i = 0, j = 0;
      var out = UI.segments(SPANS.map(function (sp) { return { label: LABEL[sp], active: sp === span }; }), null)
        .replace(/<div class="hui-sg/g, function () { return '<div data-casora-cspan="' + esc(C.id + '|' + SPANS[i++]) + '" class="hui-sg'; });
      if (!C.kind) return out;
      var sw = UI.segments(SHAPES.map(function (sh) { return { label: SHAPE_LABEL[sh], active: sh === shape }; }), null)
        .replace(/<div class="hui-sg/g, function () { return '<div data-casora-cshape="' + esc(C.id + '|' + SHAPES[j++]) + '" class="hui-sg'; });
      return '<div style="display:flex;flex-wrap:wrap;gap:10px 24px;align-items:start;"><div style="flex:4 1 300px;min-width:0;">' + out
        + '</div><div style="flex:3 1 230px;min-width:0;">' + sw + '</div></div>';
    }
    if (part === 'series') {
      var rows = (C.series || []).map(function (x) {
        var sx = states[x.entity];
        return { entity: x.entity, icon: 'mdi:chart-line', iconTone: M.tone(x.color), label: x.name, value: M.value(sx, hass),
          valueTone: sx && bad(sx.state) ? 'warn' : null };
      });
      return rows.length ? UI.group(rows, 'Linien') : '';
    }
    if (part === 'stats') {
      var head = HEAD[span];
      if (!st || !C.kind) return UI.group([{ icon: 'mdi:chart-line-variant', label: 'Kein Zahlenwert', sub: 'Dieser Sensor liefert keine Zahl.' }], head);
      var d = M.stats(hass, C.id, span, el);
      if (d == null) return UI.group([{ icon: 'mdi:timer-sand', label: 'Wird geladen …' }], head);
      if (d.empty) {
        // Only a sensor with a state class ever gets long-term statistics.
        var collects = !!(st.attributes || {}).state_class;
        return UI.group([{ icon: 'mdi:chart-line-variant', label: d.error ? 'Statistik nicht abrufbar' : 'Noch keine Statistik',
          sub: d.error ? null : collects ? 'Home Assistant sammelt sie stündlich.' : 'Dieser Sensor hat keine Statistik.' }], head);
      }
      var r = [];
      if (C.kind === 'total') {
        if (d.today != null) r.push({ icon: 'calendar-day', iconTone: 'accent', label: span === '1y' ? 'Dieser Monat' : 'Heute', value: M.fmt(hass, C.id, d.today) });
        if (span !== '24h' && d.sum != null) r.push({ icon: 'calendar', iconTone: 'accent', label: HEAD[span], value: M.fmt(hass, C.id, d.sum) });
        if (d.max) r.push({ icon: 'mdi:arrow-up-bold-outline', iconTone: 'bad', label: span === '24h' ? 'Höchste Stunde' : span === '1y' ? 'Höchster Monat' : 'Höchster Tag', sub: at(d.max.t, span, now, shape), value: M.fmt(hass, C.id, d.max.v) });
        if (d.min) r.push({ icon: 'mdi:arrow-down-bold-outline', iconTone: 'accent', label: span === '24h' ? 'Niedrigste Stunde' : span === '1y' ? 'Niedrigster Monat' : 'Niedrigster Tag', sub: at(d.min.t, span, now, shape), value: M.fmt(hass, C.id, d.min.v) });
        if (span === '24h' && d.perBucket != null) r.push({ icon: 'mdi:approximately-equal', iconTone: 'accent', label: 'Ø pro Stunde', value: M.fmt(hass, C.id, d.perBucket) });
        if (d.perDay != null) r.push({ icon: 'mdi:approximately-equal', iconTone: 'accent', label: 'Ø pro Tag', value: M.fmt(hass, C.id, d.perDay) });
        if (d.perMonth != null) r.push({ icon: 'mdi:approximately-equal', iconTone: 'accent', label: 'Ø pro Monat', value: M.fmt(hass, C.id, d.perMonth) });
      } else {
        if (d.max) r.push({ icon: 'mdi:arrow-up-bold-outline', iconTone: 'bad', label: 'Höchster Wert', sub: at(d.max.t, span, now, shape), value: M.fmt(hass, C.id, d.max.v) });
        if (d.min) r.push({ icon: 'mdi:arrow-down-bold-outline', iconTone: 'accent', label: 'Tiefster Wert', sub: at(d.min.t, span, now, shape), value: M.fmt(hass, C.id, d.min.v) });
        if (d.mean != null) r.push({ icon: 'mdi:approximately-equal', iconTone: 'accent', label: 'Durchschnitt', value: M.fmt(hass, C.id, d.mean) });
      }
      return r.length ? UI.group(r, head) : '';
    }
    return '';
  };
})();
