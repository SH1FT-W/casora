// ── Energy: consumption per device over a day, a week or a month (13.11.2026) ───────────────────────────────
// A page of the house's energy popup („Verbrauch je Gerät ›“): the period's total big, under it stacked bars per
// hour (day) or per day (week, month) by device with an average line, the range as a segment, then the devices with
// kWh and share; tapping one shows it alone in the chart, tapping it again shows all.
// Source: the "individual devices" of HA's energy settings (energy/get_prefs device_consumption, read through
// casoraEnergyPrefs in 00-finder.js) and their long-term statistics (recorder/statistics_during_period, change in
// kWh) – one request for all devices per range, kept 5 minutes; nothing is fetched on a state change. A device that
// HA marks as part of another (included_in_stat) counts once: the other keeps only what is left.
// Without devices in the settings, or without any statistics for them, neither the row nor the page appear.
//   EV.devices(hass, prefs)            → [{ id, name, parent }] the devices of the settings (no source meters)
//   EV.plan(range, now, firstDay, hass) → { range, per, starts, end, cur } buckets of today / this week / this month
//   EV.aggregate(rows, devs, plan)     → { devs: [{ id, name, parent, vals, sum }], totals, total, has }
//   EV.series(agg, n)                  → { series: [{ name, color, ids, vals, sum }], ofId } top n − 1 and „Sonstige“
//   EV.shares(sums)                    → whole percentages adding up to 100
//   EV.average(vals, plan)             → mean of the whole buckets before the running one, or null
//   EV.load(hass, range, el)           → aggregate (cached), 'wait' while the first answer is out, null on an error
//   EV.sources(prefs)                  → { house, imp, exp, solar } meters of the settings' sources (#210), or null
//   EV.flows(rows, src, plan, agg)     → { house, imp, exp, solar, any } the range's kWh of house, grid and solar
//   EV.flowRows(flows, src)            → the rows of the energy popup's section „Energie“ (#210)
//   EV.sec(part, C, states, hass, el)  → live parts: 'entry' (row in the energy popup), 'flows' (its section
//                                        „Energie“ with house, grid and solar over the same range), 'hero', 'stage', 'list'
// Pure parts are tested in dev/unit/energy_history.mjs.
(function () {
  if (window._casoraEnergyHistory) return;
  var EV = window._casoraEnergyHistory = {};
  var H = 36e5;
  var RANGES = ['day', 'week', 'month'];
  var LABEL = { day: 'Tag', week: 'Woche', month: 'Monat' };
  // The chart's checked colour steps (casora-chart.js); outside its shadow root the same theme variables.
  var STEPS = ['c1', 'c2', 'c3', 'c4'];
  var STEP_VAR = { c1: 'var(--casora-chart-c1, #4A7DBA)', c2: 'var(--casora-chart-c2, #C8743A)',
    c3: 'var(--casora-chart-c3, #008A7E)', c4: 'var(--casora-chart-c4, #A88327)' };
  // „Sonstige“ and a device inside it: neutral, like the chart's labels.
  var OTHER = 'var(--cink3)', OTHER_ROW = 'var(--casora-popup-ui-dim, rgba(58,50,43,0.25))';
  var READ = 'casora_energy_history';
  var CHART = 'ev:stack';
  var LIST_MAX = 12;
  EV.RANGES = RANGES;

  var T = function (x) { return window.casoraTr ? window.casoraTr(x) : x; };
  var CC = function () { return window.casoraChart || null; };
  var loc = function () { return window.casoraLocale ? window.casoraLocale() : 'de-DE'; };
  var nf = function (v, d) {
    var c = CC();
    if (c && c.nf) return c.nf(v, d);
    return Number(v).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  var tOf = function (p) { return typeof p.start === 'number' ? p.start : Date.parse(p.start); };
  // kWh as Casora writes energy elsewhere (owner, 27.10.2026): under 1 kWh in Wh, from 100 kWh without decimals.
  EV.fmt = function (v) {
    if (v == null || !isFinite(v)) return { n: '—', u: '' };
    if (v > 0 && v < 1) return { n: String(Math.max(1, Math.round(v * 1000))), u: 'Wh' };
    return { n: nf(v, v >= 100 ? 0 : 1), u: 'kWh' };
  };
  var fmtS = function (v) { var f = EV.fmt(v); return f.u ? f.n + ' ' + f.u : f.n; };

  // ── Devices from HA's energy settings ───────────────────────────────────────
  var NAME_TAIL = /(\s+(energie|energy|verbrauch|consumption|gesamt|total|kwh))+$/i;
  var meters = function (p) {
    var out = [];
    var add = function (x) { ['stat_energy_from', 'stat_energy_to'].forEach(function (k) { if (x && typeof x[k] === 'string') out.push(x[k]); }); };
    ((p && p.energy_sources) || []).forEach(function (s) {
      add(s);
      (Array.isArray(s.flow_from) ? s.flow_from : []).concat(Array.isArray(s.flow_to) ? s.flow_to : []).forEach(add);
    });
    return out;
  };
  EV.devices = function (hass, prefs) {
    var p = prefs !== undefined ? prefs : (window.casoraEnergyPrefs ? window.casoraEnergyPrefs(hass) : null);
    var dc = p && Array.isArray(p.device_consumption) ? p.device_consumption : [];
    if (!dc.length) return [];
    var S = (hass && hass.states) || {}, R = (hass && hass.entities) || {}, own = meters(p), seen = {}, out = [];
    // Names as the popup's consumer list writes them (00-finder.js), else the settings' name or the entity's.
    var cons = {};
    try { (window.casoraEnergyConsumers ? window.casoraEnergyConsumers(hass, p) || [] : []).forEach(function (x) { cons[x.id] = x.name; }); } catch (e) { /* names only */ }
    dc.forEach(function (d) {
      var id = d && typeof d.stat_consumption === 'string' ? d.stat_consumption : '';
      if (!id || seen[id] || own.indexOf(id) > -1) return;
      // A meter disabled in HA stays in the settings but counts nothing any more.
      if (R[id] && R[id].disabled_by) return;
      seen[id] = true;
      var fr = String((window.casoraEntityName ? window.casoraEntityName.of(null, id, ((S[id] || {}).attributes || {}).friendly_name) : ((S[id] || {}).attributes || {}).friendly_name) || '').trim();
      var name = cons[id] || String(d.name || '').trim() || (fr ? fr.replace(NAME_TAIL, '').trim() || fr : '')
        || id.replace(/^[^.:]*[.:]/, '').replace(/_/g, ' ');
      out.push({ id: id, name: name, parent: typeof d.included_in_stat === 'string' && d.included_in_stat ? d.included_in_stat : null });
    });
    // Only a parent that is in the list itself takes its children's share off.
    var ids = out.map(function (x) { return x.id; });
    out.forEach(function (x) { if (x.parent && (ids.indexOf(x.parent) < 0 || x.parent === x.id)) x.parent = null; });
    return out;
  };

  // The house's consumption from the same settings (owner, 13.11.2026): the energy dashboard's sources – grid import
  // minus export, plus solar, plus battery discharge minus charge (HA's signs, as casoraEnergyHouse adds the powers,
  // 00-finder.js). Meters read like the energy coach (ki.py energy_context): the grid's own meters or its legacy
  // flow_from/flow_to lists. Only when it is whole: a grid import meter, and every solar and battery source with its
  // meters (one missing would leave the house short). Else null – the page sums the devices as before.
  EV.house = function (p) {
    var plus = [], minus = [], grid = false, whole = true;
    var add = function (list, id) { if (typeof id === 'string' && id && list.indexOf(id) < 0) list.push(id); };
    ((p && p.energy_sources) || []).forEach(function (s) {
      if (!s) return;
      if (s.type === 'grid') {
        var from = [s.stat_energy_from].concat((Array.isArray(s.flow_from) ? s.flow_from : []).map(function (f) { return f && f.stat_energy_from; }));
        var to = [s.stat_energy_to].concat((Array.isArray(s.flow_to) ? s.flow_to : []).map(function (f) { return f && f.stat_energy_to; }));
        from.forEach(function (id) { if (typeof id === 'string' && id) { grid = true; add(plus, id); } });
        to.forEach(function (id) { add(minus, id); });
      } else if (s.type === 'solar') {
        if (typeof s.stat_energy_from === 'string' && s.stat_energy_from) add(plus, s.stat_energy_from); else whole = false;
      } else if (s.type === 'battery') {
        if (typeof s.stat_energy_from === 'string' && s.stat_energy_from && typeof s.stat_energy_to === 'string' && s.stat_energy_to) {
          add(plus, s.stat_energy_from); add(minus, s.stat_energy_to);
        } else whole = false;
      }
    });
    return grid && whole ? { plus: plus, minus: minus } : null;
  };
  // #210: the sources' own meters for the energy popup's section „Energie“: grid import and export (the grid's own
  // meters or its legacy flow lists, as EV.house reads them), solar production, and the house when EV.house has it.
  // null without any grid or solar meter.
  EV.sources = function (p) {
    var imp = [], exp = [], solar = [];
    var add = function (list, id) { if (typeof id === 'string' && id && list.indexOf(id) < 0) list.push(id); };
    ((p && p.energy_sources) || []).forEach(function (s) {
      if (!s) return;
      if (s.type === 'grid') {
        add(imp, s.stat_energy_from); add(exp, s.stat_energy_to);
        (Array.isArray(s.flow_from) ? s.flow_from : []).forEach(function (f) { add(imp, f && f.stat_energy_from); });
        (Array.isArray(s.flow_to) ? s.flow_to : []).forEach(function (f) { add(exp, f && f.stat_energy_to); });
      } else if (s.type === 'solar') add(solar, s.stat_energy_from);
    });
    if (!imp.length && !exp.length && !solar.length) return null;
    return { house: EV.house(p), imp: imp, exp: exp, solar: solar };
  };
  var UNTRACKED = '__untracked';
  EV.UNTRACKED = UNTRACKED;

  // ── Buckets ───────────────────────────────────────────────────────────────
  // firstDay: 0 = Sunday … 6 = Saturday (HA's locale.first_weekday as a number), default Monday.
  var DAYS = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
  EV.firstDay = function (hass) {
    var f = hass && hass.locale && hass.locale.first_weekday;
    if (f in DAYS) return DAYS[f];
    try {
      var wi = new Intl.Locale((hass && hass.locale && hass.locale.language) || loc());
      var info = wi.getWeekInfo ? wi.getWeekInfo() : wi.weekInfo;
      if (info && info.firstDay) return info.firstDay % 7;
    } catch (e) { /* older browsers */ }
    return 1;
  };
  // Day: the hours of today (23 or 25 around the clock change); week: its 7 days; month: its days. cur: the bucket
  // holding now. Hours step in real time, days by the calendar of the Home zone, like HA's statistics.
  EV.plan = function (range, now, firstDay, hass) {
    now = now == null ? Date.now() : now;
    var p = window.casoraHomeWall(now, hass);
    var at = function (n) { return window.casoraHomeDayStart(now, hass, n); };
    var starts = [], end, per;
    if (range === 'week' || range === 'month') {
      per = 'day';
      var weekday = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
      var first = range === 'month' ? 1 - p.day : -((weekday - (firstDay == null ? 1 : firstDay) + 7) % 7);
      var count = range === 'month' ? new Date(Date.UTC(p.year, p.month, 0)).getUTCDate() : 7;
      for (var i = 0; i < count; i++) starts.push(at(first + i));
      end = at(first + count);
    } else {
      range = 'day'; per = 'hour';
      end = at(1);
      for (var t = at(0); t < end; t += H) starts.push(t);
    }
    var cur = -1;
    for (var k = 0; k < starts.length; k++) if (now >= starts[k]) cur = k;
    if (now >= end) cur = starts.length;
    return { range: range, per: per, starts: starts, end: end, cur: cur };
  };
  var indexOf = function (plan, t) {
    if (!isFinite(t) || t < plan.starts[0] || t >= plan.end) return -1;
    var i = plan.starts.length - 1;
    while (i > 0 && plan.starts[i] > t) i--;
    return i;
  };

  // ── Sums ──────────────────────────────────────────────────────────────────
  // rows: the answer of recorder/statistics_during_period (id → [{ start, change }]). A negative change (a meter
  // reset HA did not catch) is no consumption. A device included in another counts only once: the parent keeps
  // its own value minus its children's (never below 0), so the stacked total is the top devices' total.
  EV.aggregate = function (rows, devs, plan, house) {
    var n = plan.starts.length, raw = {};
    var list = (devs || []).map(function (dv) {
      var vals = []; for (var i = 0; i < n; i++) vals.push(null);
      (((rows || {})[dv.id]) || []).forEach(function (p) {
        var k = indexOf(plan, tOf(p)), v = Number(p && p.change);
        if (k < 0 || p == null || p.change == null || !isFinite(v)) return;
        vals[k] = (vals[k] || 0) + Math.max(0, v);
      });
      raw[dv.id] = vals.slice();
      return { id: dv.id, name: dv.name, parent: dv.parent || null, vals: vals };
    });
    list.forEach(function (ch) {
      var par = ch.parent && list.filter(function (x) { return x.id === ch.parent; })[0];
      if (!par) return;
      for (var i = 0; i < n; i++) {
        if (par.vals[i] != null && raw[ch.id][i] != null) par.vals[i] = Math.max(0, par.vals[i] - raw[ch.id][i]);
      }
    });
    var totals = [], has = false;
    for (var i = 0; i < n; i++) {
      var s = null;
      list.forEach(function (x) { if (x.vals[i] != null) s = (s || 0) + x.vals[i]; });
      totals.push(s);
      if (s != null) has = true;
    }
    list.forEach(function (x) {
      var s = null;
      x.vals.forEach(function (v) { if (v != null) s = (s || 0) + v; });
      x.sum = s;
    });
    var total = null;
    totals.forEach(function (v) { if (v != null) total = (total || 0) + v; });
    // The house per bucket and what the devices leave of it: „Nicht erfasst“. Per bucket the house is the larger of its
    // meters and the devices' sum (owner, 13.11.2026): devices reading more than the house (meters a moment apart, a
    // device behind its own meter) raise it, so the big number, the Ø line and the shares never fall below the devices.
    // Only when the house meters have a row at all; else no house, as without its meters.
    var hv = null, unt = null, metered = false;
    if (house && house.plus && house.plus.length) {
      var sumOf = function (ids, i) {
        var s2 = null;
        ids.forEach(function (id) {
          (((rows || {})[id]) || []).forEach(function (p) {
            var v = Number(p && p.change);
            if (p && p.change != null && isFinite(v) && indexOf(plan, tOf(p)) === i) s2 = (s2 || 0) + Math.max(0, v);
          });
        });
        return s2;
      };
      hv = []; unt = [];
      for (var j = 0; j < n; j++) {
        var pl = sumOf(house.plus, j), mi = sumOf(house.minus, j) || 0;
        var hj = pl == null ? null : Math.max(0, pl - mi);
        if (hj != null) metered = true;
        if (totals[j] != null) hj = Math.max(hj || 0, totals[j]);
        hv.push(hj);
        unt.push(hj == null ? null : hj - (totals[j] || 0));
      }
    }
    var sumV = function (a) { var s3 = null; (a || []).forEach(function (v) { if (v != null) s3 = (s3 || 0) + v; }); return s3; };
    var out = { devs: list, totals: totals, total: total, has: has, plan: plan, house: null, untracked: null };
    if (metered) {
      out.house = { vals: hv, sum: sumV(hv) };
      out.untracked = { id: UNTRACKED, name: 'Nicht erfasst', vals: unt, sum: sumV(unt) };
    }
    return out;
  };
  // #210: the range's kWh of the house, the grid (import, export) and solar. The house is the one of the page
  // „Verbrauch je Gerät“ (EV.aggregate: its meters, per bucket never below the devices), so both read the same number.
  // A meter without a row in the range: null (the row shows „—“); a negative change (a reset) counts as 0.
  EV.flows = function (rows, src, plan, agg) {
    var sum = function (ids) {
      var s = null;
      (ids || []).forEach(function (id) {
        (((rows || {})[id]) || []).forEach(function (p) {
          var v = Number(p && p.change);
          if (!p || p.change == null || !isFinite(v) || indexOf(plan, tOf(p)) < 0) return;
          s = (s || 0) + Math.max(0, v);
        });
      });
      return s;
    };
    var out = { house: agg && agg.house ? agg.house.sum : null, imp: sum(src && src.imp), exp: sum(src && src.exp), solar: sum(src && src.solar) };
    out.any = ['house', 'imp', 'exp', 'solar'].some(function (k) { return out[k] != null; });
    return out;
  };
  // The rows: only what the settings have (no export meter, no export row). Colours of the energy (richtlinien §7.3):
  // the house in the popup's colour, the grid neutral both ways (export green read like the house), solar yellow.
  var FLOW_ROWS = [
    ['house', 'Hausverbrauch', 'mdi:home-lightning-bolt-outline', 'var(--casora-popup-accent)'],
    ['imp', 'Netzbezug', 'mdi:transmission-tower-import', 'var(--casora-color-neutral)'],
    ['exp', 'Einspeisung', 'mdi:transmission-tower-export', 'var(--casora-color-neutral)'],
    ['solar', 'Solarerzeugung', 'mdi:solar-power-variant', 'var(--casora-color-yellow)'],
  ];
  // flows null: still loading („…“, the rows keep their place); a value null: „—“.
  EV.flowRows = function (flows, src) {
    var on = { house: !!(src && src.house), imp: !!(src && src.imp.length), exp: !!(src && src.exp.length), solar: !!(src && src.solar.length) };
    return FLOW_ROWS.filter(function (r) { return on[r[0]]; }).map(function (r) {
      return { id: r[0], icon: r[2], iconTone: r[3], label: r[1], value: flows ? fmtS(flows[r[0]]) : '…' };
    });
  };
  // Devices by their sum, largest first; without a value last (keeping the settings' order).
  EV.sorted = function (devs) {
    return (devs || []).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) {
      var va = a.x.sum, vb = b.x.sum;
      if ((va == null) !== (vb == null)) return va == null ? 1 : -1;
      return (vb || 0) - (va || 0) || a.i - b.i;
    }).map(function (o) { return o.x; });
  };
  // The chart's series: up to n devices each in a colour step of its own; with more, the largest n − 1 and one
  // „Sonstige“ holding the rest (the design rules allow four series with a legend, richtlinien §7.1). A single
  // device left over keeps its name. ofId: device id → series index.
  EV.series = function (agg, n) {
    n = n || 4;
    var all = EV.sorted(agg && agg.devs).filter(function (x) { return x.sum != null; });
    var top = all.length <= n ? all : all.slice(0, n - 1), rest = all.length <= n ? [] : all.slice(n - 1);
    var out = top.map(function (x, i) { return { name: x.name, color: STEPS[i], ids: [x.id], vals: x.vals.slice(), sum: x.sum }; });
    if (rest.length) {
      var len = rest[0].vals.length, vals = [], sum = 0;
      for (var i = 0; i < len; i++) {
        var s = null;
        rest.forEach(function (x) { if (x.vals[i] != null) s = (s || 0) + x.vals[i]; });
        vals.push(s);
      }
      rest.forEach(function (x) { sum += x.sum || 0; });
      out.push({ name: rest.length === 1 ? rest[0].name : 'Sonstige', color: 'other', ids: rest.map(function (x) { return x.id; }), vals: vals, sum: sum });
    }
    var ofId = {};
    out.forEach(function (s, i) { s.ids.forEach(function (id) { ofId[id] = i; }); });
    return { series: out, ofId: ofId };
  };
  // Whole percentages adding up to exactly 100 (largest remainder); all 0 without a total.
  EV.shares = function (sums) {
    var v = (sums || []).map(function (x) { return x > 0 ? x : 0; }), all = v.reduce(function (a, x) { return a + x; }, 0);
    if (!(all > 0)) return v.map(function () { return 0; });
    var raw = v.map(function (x) { return x / all * 100; }), out = raw.map(Math.floor);
    var rest = 100 - out.reduce(function (a, x) { return a + x; }, 0);
    raw.map(function (x, i) { return [x - out[i], i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; })
      .slice(0, rest).forEach(function (r) { out[r[1]]++; });
    return out;
  };
  // Average per whole bucket: the hours (days) before the running one that have a value. Without one: null.
  EV.average = function (vals, plan) {
    var s = 0, k = 0, upto = Math.min(plan.cur, (vals || []).length);
    for (var i = 0; i < upto; i++) if (vals[i] != null) { s += vals[i]; k++; }
    return k ? s / k : null;
  };

  // ── Loading (one request per range for all devices, kept 5 minutes) ─────────
  var cache = {};
  var kick = function (el) {
    try { if (typeof window.casoraKick === 'function') window.casoraKick(el); } catch (e) { /* popup closed */ }
  };
  // HA writes an hour's statistics a few seconds after the full hour (its 5 minute task). The cache windows start a
  // minute after each 5 minute mark, so day, week and month fetched within one window read the same hours: before,
  // the week loaded at 12:58 and the day at 13:01 showed a day larger than its week.
  var LAG = 60000;
  EV.window = function (now) { return Math.floor(((now == null ? Date.now() : now) - LAG) / 300000); };
  // The last full hour the statistics reach for a fetch at now.
  EV.asOf = function (now) { return Math.floor(((now == null ? Date.now() : now) - LAG) / H) * H; };
  EV.load = function (hass, range, el) {
    if (!hass || typeof hass.callWS !== 'function') return null;
    var prefs = window.casoraEnergyPrefs ? window.casoraEnergyPrefs(hass) : null;
    // #210: the request also carries the sources' meters, so the section „Energie“ needs none of its own.
    var devs = EV.devices(hass), src = EV.sources(prefs);
    if (!devs.length && !src) return null;
    var plan = EV.plan(range, Date.now(), EV.firstDay(hass), hass);
    var house = EV.house(prefs);
    var ids = devs.map(function (x) { return x.id; }), all = ids.slice();
    (house ? house.plus.concat(house.minus) : []).concat(src ? src.imp.concat(src.exp, src.solar) : [])
      .forEach(function (id) { if (all.indexOf(id) < 0) all.push(id); });
    var ck = (house ? house.plus.join(',') + '-' + house.minus.join(',') + '|' : '')
      + (src ? src.imp.join(',') + '-' + src.exp.join(',') + '-' + src.solar.join(',') + '|' : '') + plan.range + '|' + plan.starts[0] + '|' + ids.join(',') + '|' + devs.map(function (x) { return x.parent || ''; }).join(',');
    var key = EV.window(), hit = cache[ck];
    if (hit && (hit.key === key || hit.busy)) {
      if (el && hit.busy && hit.wait.indexOf(el) < 0) hit.wait.push(el);
      return hit.data || (hit.busy ? 'wait' : null);
    }
    var cell = cache[ck] = { key: key, busy: true, data: hit ? hit.data : null, wait: el ? [el] : [] };
    var asked = Date.now();
    hass.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(plan.starts[0]).toISOString(),
      end_time: new Date(plan.end).toISOString(), statistic_ids: all, period: plan.per, types: ['change'], units: { energy: 'kWh' } })
      .then(function (r) {
        var pl = EV.plan(range, Date.now(), EV.firstDay(hass), hass), agg = EV.aggregate(r || {}, devs, pl, house);
        agg.flows = src ? EV.flows(r || {}, src, pl, agg) : null;
        agg.asOf = EV.asOf(asked);
        cell.data = agg;
      },
        // A hiccup keeps what is on screen; only without anything the error shows.
        function () { if (!cell.data) cell.data = { error: true, devs: [], totals: [], total: null, has: false, plan: plan }; })
      .then(function () {
        cell.busy = false;
        var ws = cell.wait; cell.wait = [];
        ws.forEach(kick);
        live().forEach(function (x) { if (ws.indexOf(x) < 0) kick(x); });
      });
    return cell.data || 'wait';
  };
  // Start the request early (the energy popup's row), so the page opens with its numbers.
  EV.prefetch = function (hass) { try { EV.load(hass, EV.range()); } catch (e) { /* only a head start */ } };

  // ── Choice (range, highlighted device) for the session ──────────────────────
  // Owner, 13.11.2026: the page opens on the week (early in the morning the day is nearly empty).
  var choice = { range: 'week', focus: null }, parts = [];
  EV.range = function () { return choice.range; };
  EV.focus = function () { return choice.focus; };
  // Weak references: a closed popup's cards must not stay alive through this list (r106; nothing prunes it after close).
  var wref = function (el) { return typeof WeakRef === 'function' ? new WeakRef(el) : { deref: function () { return el; } }; };
  var live = function () {
    var out = [];
    parts = parts.filter(function (r) { var x = r.deref(); if (x && x.isConnected) { out.push(x); return true; } return false; });
    return out;
  };
  var remember = function (el) {
    if (!el) return;
    if (live().indexOf(el) < 0) parts.push(wref(el));
  };
  var redraw = function () { live().forEach(kick); };
  EV.setRange = function (r) { if (RANGES.indexOf(r) < 0 || r === choice.range) return; choice.range = r; redraw(); };
  // A second tap on the highlighted device shows all again.
  EV.toggle = function (id) { choice.focus = choice.focus === id ? null : id; redraw(); };

  // Taps on a range segment or a device row. A finger tap is taken on touchend (button-card cancels it on a phone, no
  // click follows, #58), the click after it is dropped; a touch that moved (scrolling the sheet) is no tap.
  var SLOP = 10, touch = null, touchAt = 0;
  var hitOf = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) {
      var n = p[i];
      if (n && n.hasAttribute && (n.hasAttribute('data-casora-evr') || n.hasAttribute('data-casora-evd'))) return n;
    }
    return null;
  };
  EV.pick = function (ev) {
    var n = hitOf(ev);
    if (!n) return false;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.type === 'touchend') touchAt = Date.now();
    else if (Date.now() - touchAt < 700) return false;
    if (window.casoraHaptic) window.casoraHaptic('selection');
    window._casoraSuppressDismiss = Date.now() + 600;
    if (n.hasAttribute('data-casora-evr')) EV.setRange(n.getAttribute('data-casora-evr'));
    else EV.toggle(n.getAttribute('data-casora-evd'));
    return true;
  };
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('touchstart', function (ev) {
      var t = ev.touches && ev.touches.length === 1 && ev.touches[0];
      if (t && hitOf(ev)) touch = { x: t.clientX, y: t.clientY, id: t.identifier };
      else if (!t || !touch || touch.id !== t.identifier) touch = null;
    }, { capture: true, passive: true });
    document.addEventListener('touchend', function (ev) {
      var s = touch, t = ev.changedTouches && ev.changedTouches[0];
      touch = null;
      if (!s || !t || Math.abs(t.clientX - s.x) > SLOP || Math.abs(t.clientY - s.y) > SLOP) return;
      EV.pick(ev);
    }, true);
    document.addEventListener('click', EV.pick, true);
  }

  // ── What the page shows (pure, for the tests) ───────────────────────────────
  // { total, avg, chart: { series, avg }, rows: [{ id, name, sum, pct, color, selected }], focus } for an aggregate.
  // With the house: its total big, „Nicht erfasst“ as the last series (grey) and the last row; the devices then get three
  // series, so the chart keeps four at most (richtlinien §7.1).
  EV.view = function (agg, focus) {
    var U = agg.untracked && agg.untracked.sum != null ? agg.untracked : null;
    var S = EV.series(agg, U ? 3 : 4), devs = EV.sorted(agg.devs);
    if (U) {
      S.ofId[U.id] = S.series.length;
      S.series.push({ name: U.name, color: 'untracked', ids: [U.id], vals: U.vals.slice(), sum: U.sum });
      devs = devs.concat([U]);
    }
    var withSum = devs.filter(function (x) { return x.sum != null; });
    var pcts = EV.shares(withSum.map(function (x) { return x.sum; }));
    var pctOf = {};
    withSum.forEach(function (x, i) { pctOf[x.id] = pcts[i]; });
    var f = focus && devs.filter(function (x) { return x.id === focus && x.sum != null; })[0] || null;
    var colorOf = function (id) { var i = S.ofId[id]; var s = i != null ? S.series[i] : null; return s && s.color !== 'other' ? s.color : 'other'; };
    var whole = U ? agg.house.sum : agg.total;
    var series = f ? [{ name: f.name, color: colorOf(f.id), vals: f.vals.slice(), sum: f.sum }] : S.series;
    return {
      focus: f ? f.id : null,
      total: f ? f.sum : whole,
      avg: EV.average(f ? f.vals : U ? agg.house.vals : agg.totals, agg.plan),
      series: series,
      rows: devs.map(function (x) {
        return { id: x.id, name: x.name, sum: x.sum, pct: x.sum != null ? pctOf[x.id] : null, raw: x.sum != null && whole > 0 ? x.sum / whole : null, untracked: x.id === UNTRACKED,
          color: colorOf(x.id), selected: !!f && f.id === x.id };
      }),
    };
  };

  // ── Live parts ──────────────────────────────────────────────────────────────
  var segHtml = function (UI, range) {
    var k = 0;
    return UI.segments(RANGES.map(function (r) { return { label: LABEL[r], active: r === range }; }), null)
      .replace(/<div class="hui-sg/g, function () { return '<div data-casora-evr="' + UI.esc(RANGES[k++]) + '" data-casora-open="" class="hui-sg'; });
  };
  // Statistics come by the hour: every range says up to which hour it reads (asOf from the answer, else the clock),
  // so a week and a day loaded on two sides of a full hour say so.
  var periodText = function (plan, asOf) {
    var c = CC();
    var hm = c && c.hm ? c.hm(c.homeWall(asOf != null ? asOf : EV.asOf()), undefined, 'UTC') : '';
    if (plan.range === 'week' || plan.range === 'month') {
      var name = plan.range === 'week' ? T('Diese Woche') : c && c.monLong ? c.monLong(c.homeWall(plan.starts[0]), 'UTC') : T('Dieser Monat');
      return c && c.uhr && hm && plan.cur >= 0 && plan.cur < plan.starts.length ? name + ' · ' + c.uhr(T('Stand') + ' ' + hm) : name;
    }
    return c && c.uhr && hm ? c.uhr(T('Heute bis') + ' ' + hm) : T('Heute');
  };
  var avgText = function (v, plan) {
    if (v == null) return '';
    return 'Ø ' + fmtS(v) + ' ' + T(plan.per === 'hour' ? 'pro Stunde' : 'pro Tag');
  };
  var colVar = function (c) { return STEP_VAR[c] || OTHER_ROW; };

  EV.sec = function (part, C, states, hass, el) {
    var UI = window._casoraUI;
    if (!UI) return '';
    if (part === 'flows') {
      // #210: house, grid and solar over today / this week / this month, the range shared with „Verbrauch je Gerät“.
      // Without statistics for any of them (or without the meters) nothing shows; while loading the rows keep their place.
      var src = EV.sources(window.casoraEnergyPrefs ? window.casoraEnergyPrefs(hass) : null);
      if (!src) return '';
      remember(el);
      var rg = EV.range(), d1 = EV.load(hass, rg, el);
      var pl1 = d1 && d1 !== 'wait' && d1.plan ? d1.plan : EV.plan(rg, Date.now(), EV.firstDay(hass), hass);
      if (!d1 || (d1 !== 'wait' && !d1.error && !(d1.flows && d1.flows.any))) return '';
      var list = d1 && d1 !== 'wait' && d1.error ? [{ icon: 'mdi:chart-bar', iconTone: OTHER_ROW, label: 'Statistik nicht abrufbar' }]
        : EV.flowRows(d1 && d1 !== 'wait' ? d1.flows : null, src);
      return UI.group(list, T('Energie') + ' · ' + periodText(pl1, d1 && d1 !== 'wait' ? d1.asOf : null))
        + '<div style="margin-top:var(--casora-space-3, 12px);">' + segHtml(UI, rg) + '</div>';
    }
    if (part === 'entry') {
      // Row in the house's energy popup: only with devices that have statistics (an empty answer hides it).
      var devs = EV.devices(hass);
      var d0 = devs.length ? EV.load(hass, EV.range(), el) : null;
      if (!devs.length || (d0 && d0 !== 'wait' && !d0.error && !d0.has)) return '';
      return UI.group([{ icon: 'mdi:chart-bar-stacked', iconTone: 'accent', label: 'Verbrauch je Gerät',
        sub: devs.length === 1 ? '1 Gerät' : devs.length + ' Geräte', page: 'energy-history' }], 'Verlauf');
    }
    if (part === 'hero') {
      // Status line (lifted into the head, richtlinien §3): how many devices are measured – never the stage's total.
      var nd = EV.devices(hass).length;
      return UI.line ? UI.line(nd === 1 ? '1 Gerät' : nd + ' Geräte', []) : '';
    }
    remember(el);
    var range = EV.range(), data = EV.load(hass, range, el);
    var plan = data && data !== 'wait' && data.plan ? data.plan : EV.plan(range, Date.now(), EV.firstDay(hass), hass);
    var ready = data && data !== 'wait' && !data.error && data.has;
    var V = ready ? EV.view(data, EV.focus()) : null;
    if (part === 'stage') {
      var h = window.innerWidth <= 760 ? 140 : 160;
      var empty = null;
      if (data && data !== 'wait' && data.error) empty = { icon: 'mdi:chart-bar-stacked', text: 'Statistik nicht abrufbar' };
      else if (data && data !== 'wait' && !data.has) empty = { icon: 'mdi:chart-bar-stacked', text: 'Noch keine Werte' };
      if (V && window._hpPlantCfg) {
        window._hpPlantCfg[CHART] = { type: 'custom:casora-chart', kind: 'stack', height: h, readout: 'hero',
          stack: { per: plan.per, starts: plan.starts, cur: plan.cur, unit: 'kWh', decimals: plan.per === 'hour' ? 2 : 1, avg: V.avg,
            read: READ, label: 'Verbrauch je Gerät',
            series: V.series.map(function (s) {
              var grey = s.color === 'other' || s.color === 'untracked';
              // „Sonstige“ grey, „Nicht erfasst“ paler still: the two never read alike. „Nicht erfasst“'s legend dot is a
              // ring around the grid's pale grey: at 24 % its dot all but vanished on a dark popup (owner, 13.11.2026).
              return { name: s.name, color: grey ? OTHER : s.color, opacity: s.color === 'other' ? 0.55 : s.color === 'untracked' ? 0.24 : null,
                dot: s.color === 'untracked' ? 'ring' : null, vals: s.vals };
            }) } };
        if (window._hpStageChart) window._hpStageChart(el, CHART);
      }
      var f = EV.fmt(V ? V.total : null);
      var focusRow = V && V.focus ? V.rows.filter(function (r) { return r.selected; })[0] : null;
      var trend = !V ? periodText(plan, data && data !== 'wait' ? data.asOf : null)
        : focusRow ? [focusRow.name, focusRow.pct != null ? (focusRow.pct === 0 && focusRow.sum > 0 ? '< 1' : focusRow.pct) + ' %' : null, avgText(V.avg, plan)].filter(Boolean).join(' · ')
          : [periodText(plan, data && data !== 'wait' ? data.asOf : null), avgText(V.avg, plan)].filter(Boolean).join(' · ');
      return UI.stage('chart', { value: f.n, unit: f.u, trend: trend, read: V ? READ : null,
        chart: empty ? UI.empty(empty) : '<div class="hp-chart-slot" style="min-height:' + UI.esc(h + 26) + 'px;pointer-events:auto;"></div>',
        extra: segHtml(UI, range) });
    }
    if (part === 'list') {
      var head = 'Geräte';
      if (!V) {
        if (data && data !== 'wait') return '';
        return UI.group([{ icon: 'mdi:timer-sand', label: 'Wird geladen …' }], head);
      }
      var maxRaw = 0;
      V.rows.forEach(function (r) { if (r.raw > maxRaw) maxRaw = r.raw; });
      var rows = V.rows.map(function (r) {
        var tone = r.sum == null ? OTHER_ROW : colVar(r.color);
        return { id: r.id, icon: r.untracked ? 'mdi:help-circle-outline' : 'plug', iconTone: tone, label: r.name, tappable: r.sum != null, noChev: true, selected: r.selected,
          sub: r.sum == null ? 'Noch keine Werte' : (r.pct === 0 && r.sum > 0 ? '< 1' : r.pct) + ' %',
          value: r.sum == null ? '—' : fmtS(r.sum),
          bar: r.raw != null && maxRaw > 0 ? r.raw / maxRaw : null, barTone: tone };
      });
      var mark = function (list) {
        var k = 0;
        return UI.group(list).replace(/<div class="hui-row hui-srow/g, function () {
          var r = list[k++];
          return r && r.tappable ? '<div data-casora-evd="' + UI.esc(r.id) + '" data-casora-open="" aria-pressed="' + (r.selected ? 'true' : 'false') + '" class="hui-row hui-srow' : '<div class="hui-row hui-srow';
        });
      };
      // The first twelve, the rest behind „Alle n anzeigen“ (richtlinien §6). UI.group/UI.label escape their texts.
      var nDev = rows.filter(function (r) { return r.id !== UNTRACKED; }).length;
      var top = [UI.label(head + ' · ' + nDev), mark(rows.slice(0, LIST_MAX))];
      if (rows.length > LIST_MAX) {
        top.push('<div style="margin-top:var(--casora-space-2, 8px);">');
        top.push(UI.more('energy-history', mark(rows.slice(LIST_MAX)), { label: 'Alle ' + rows.length + ' anzeigen', less: 'Weniger anzeigen', keep: true }));
        top.push('</div>');
      }
      return top.join('');
    }
    return '';
  };

  // ── The page in the energy popup ────────────────────────────────────────────
  EV.build = function () {
    var K = window._casoraSoftKit;
    if (!K) return null;
    var call = function (part) {
      return 'return window._casoraEnergyHistory ? window._casoraEnergyHistory.sec(' + JSON.stringify(part) + ', null, states, hass, this) : "";';
    };
    // The cards watch nothing: a new state never redraws them (the chart stays mounted); range, highlight and the
    // statistics' answer do (EV.sec remembers them).
    var f = { hero: { card: K.secCard([], call('hero'), {}) }, stage: { card: K.secCard([], call('stage'), {}) },
      list: { card: K.secCard([], call('list'), {}) } };
    // One column (552): the chart over the full width, then the devices (richtlinien §2, one list).
    var lay = K.layout({ fields: f, top: ['hero', 'stage'], left: [], right: ['list'], narrowOrder: ['list'] });
    Object.defineProperty(lay, '_casoraNarrow', { value: true, enumerable: false });
    return lay;
  };
  (window._casoraPages || (window._casoraPages = {}))['energy-history'] = function () {
    var ha = document.querySelector('home-assistant'), h = ha && ha.hass;
    if (!h || !window.casoraPopup || !window.casoraPopup.sub) return;
    var card = EV.build();
    if (!card) return;
    var prev = window.casoraPopup.current;
    // Label: „Energie“ in the dashboard's language, not the tile's own name of the page before (an English „Energy“
    // stood over the German title, 13.11.2026).
    window.casoraPopup.sub({ title: 'Verbrauch je Gerät', eyebrow: T('Energie'), content: card, popup_styles: prev && prev.popup_styles,
      style: '--popup-min-width: min(552px, calc(100vw - 16px)); --popup-max-width: min(552px, calc(100vw - 16px));' });
  };
})();

// ── Usage today / this month of a running meter (#223) ──────────────────────────────────────────────────────
// The energy popup's fields „Heute“ and „Diesen Monat“ expect a counter that resets every day / month and show its
// state. A meter that only ever counts up (a Shelly 3EM's total energy, state_class total_increasing) put its reading
// there (528 kWh in both rows). For such a sensor the period's value is its change in HA's long-term statistics
// (recorder/statistics_during_period, period day, change in kWh): one request per sensor for this month and the last
// 7 days, kept 5 minutes; nothing is fetched for a sensor that resets.
// Which kind: a sensor without state_class total / total_increasing, with last_reset (a cycle of its own, e.g.
// utility_meter) or not in Wh/kWh/MWh is a period counter right away – its state as before. Otherwise the daily
// statistics decide (UP.mode, the rule of the smart meter card's SM.mode): states that never fall and end far above a
// day's change are a running meter. Until they are there the value is 'wait' (the row's placeholder, never the
// reading); without any statistics the state as before.
//   UP.kind(states, id)               → 'state' (show the state) | 'check' (the statistics decide)
//   UP.mode(rows)                     → 'daily' | 'total' from the day rows [{ start, state, change }]
//   UP.span(now, hass)                → { day, month, start, end } Home zone midnights of the request
//   UP.sums(rows, now, hass)          → { day, month } kWh change of today / this month, null without a row
//   UP.value(hass, id, per, el)       → number in the sensor's own unit (like its state) | 'wait' | null
//   UP.text(hass, id, per, fmt)       → the value in kWh as text ('n': the energy popup's rows, 'wh': under 1 kWh in
//                                       Wh, like 20-energie-fokus.js) or null while it loads / without a value
// Pure parts are tested in dev/unit/energy_usage_period.mjs.
(function () {
  if (window.casoraUsagePeriod) return;
  var UP = window.casoraUsagePeriod = {};
  var H = 36e5;
  var FACTOR = { Wh: 1000, kWh: 1, MWh: 0.001 };
  var n = function (v) { var x = v == null || v === '' ? NaN : Number(v); return isFinite(x) ? x : null; };
  var tOf = function (p) { return typeof p.start === 'number' ? p.start : Date.parse(p.start); };
  UP.kind = function (states, id) {
    var st = states && id ? states[id] : null;
    if (!st) return 'state';
    var a = st.attributes || {};
    if (a.state_class !== 'total_increasing' && a.state_class !== 'total') return 'state';
    if (a.last_reset != null) return 'state';
    return FACTOR[String(a.unit_of_measurement || '')] ? 'check' : 'state';
  };
  // Day rows: a daily counter falls back at midnight (or its day's value stays near the day's change); a running meter
  // only rises and its last state is far above a day's change.
  UP.mode = function (rows) {
    var st = (rows || []).filter(function (p) { return p && n(p.state) != null; });
    if (st.length < 2) return 'daily';
    for (var i = 1; i < st.length; i++) if (n(st[i].state) < n(st[i - 1].state) - 1e-9) return 'daily';
    var first = n(st[0].state), last = n(st[st.length - 1].state);
    var ch = (rows || []).reduce(function (a, p) { var c = p && n(p.change); return c != null && c > a ? c : a; }, 0);
    return last > first && last > 3 * ch ? 'total' : 'daily';
  };
  UP.span = function (now, hass) {
    var at = function (n) { return window.casoraHomeDayStart(now, hass, n); };
    var month = at(1 - window.casoraHomeWall(now, hass).day);
    return { day: at(0), month: month, start: Math.min(month, at(-7)), end: at(1) };
  };
  // HA cuts the days at its own midnight: today is the row that holds now; the month takes the rows from its first
  // day. A negative change is no consumption.
  UP.sums = function (rows, now, hass) {
    var sp = UP.span(now, hass), day = null, last = -Infinity, month = null;
    (rows || []).forEach(function (p) {
      var t = p ? tOf(p) : NaN, c = p ? n(p.change) : null;
      if (!isFinite(t) || c == null || t > now) return;
      if (t > last && now - t < 25 * H) { last = t; day = Math.max(0, c); }
      if (t >= sp.month) month = (month || 0) + Math.max(0, c);
    });
    return { day: day, month: month };
  };

  var cache = {};
  var kick = function (el) {
    try { if (typeof window.casoraKick === 'function') window.casoraKick(el); } catch (e) { /* popup closed */ }
  };
  var load = function (hass, id, el) {
    var sp = UP.span(Date.now(), hass);
    var ck = id + '|' + sp.start, key = Math.floor(Date.now() / 300000), hit = cache[ck];
    if (hit && (hit.key === key || hit.busy)) {
      if (el && hit.busy && hit.wait.indexOf(el) < 0) hit.wait.push(el);
      return hit.data || 'wait';
    }
    var cell = cache[ck] = { key: key, busy: true, data: hit ? hit.data : null, wait: el ? [el] : [] };
    var done = function () {
      cell.busy = false;
      var ws = cell.wait; cell.wait = [];
      ws.forEach(kick);
      // Rows built once (the energy popup's „Verbrauch“) follow through their live marker (casora-core.js, paintLive).
      try { if (typeof window._casoraLiveRepaint === 'function') window._casoraLiveRepaint(); } catch (e) { /* only a repaint */ }
    };
    var p;
    try {
      p = hass.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(sp.start - 864e5).toISOString(),
        end_time: new Date(sp.end).toISOString(), statistic_ids: [id], period: 'day', types: ['state', 'change'],
        units: { energy: 'kWh' } });
    } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function (r) { cell.data = { rows: ((r || {})[id]) || [] }; },
      // A hiccup keeps what was there; without anything the state as before.
      function () { if (!cell.data) cell.data = { error: true, rows: [] }; })
      .then(done);
    return cell.data || 'wait';
  };
  UP.value = function (hass, id, per, el) {
    var S = (hass && hass.states) || {}, st = id ? S[id] : null;
    if (!st) return null;
    var own = n(st.state);
    if (UP.kind(S, id) !== 'check' || typeof hass.callWS !== 'function') return own;
    var d = load(hass, id, el);
    if (d === 'wait') return 'wait';
    if (!d || !d.rows || !d.rows.length || UP.mode(d.rows) !== 'total') return own;
    var s = UP.sums(d.rows, Date.now(), hass)[per === 'month' ? 'month' : 'day'];
    return s == null ? null : s * FACTOR[String((st.attributes || {}).unit_of_measurement || '')];
  };
  UP.text = function (hass, id, per, fmt) {
    var v = UP.value(hass, id, per);
    if (typeof v !== 'number') return null;
    var u = String((((hass.states[id] || {}).attributes) || {}).unit_of_measurement || '');
    var lang = (hass.locale && hass.locale.language) || hass.language || 'de';
    if (u === 'Wh') v /= 1000; else if (u === 'MWh') v *= 1000;
    if (fmt === 'wh') {
      if (v > 0 && v < 1) return Math.round(v * 1000) + ' Wh';
      return (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString(lang) + ' kWh';
    }
    var s = v === 0 ? '0' : Math.abs(v) < 10 ? v.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString(lang);
    return s + ' kWh';
  };
})();
