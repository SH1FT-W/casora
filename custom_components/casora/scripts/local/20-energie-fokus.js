// ── Energy: a popup of its own per sub-badge (15.10.2026) ─────────────────────
// The energy row's sub-badges (solar, battery, house, grid, state of charge) all opened the
// same plain popup or the big house popup. Now Casora detects the badge's kind and builds a
// popup for just that part, from the big energy popup's pieces (chart, energy flow, controls,
// consumers).
//   detect(hass, V, n) – kind of the n-th sub-badge: 'solar' | 'battery' | 'home' | 'grid' | null
//                         (Studio field energy_popup_focus_n, else HA's energy settings, the
//                         integration's key, device class/unit and last the name).
//   peers(hass, V)     – entities of the whole system from all of the room's sub-badges, filled
//                         in from HA's energy settings (one sensor per role) and Anker Solix keys.
//   build(ctx)         – the finished ui card; called from casora_popup_energy (energy_focus set).
// Live like the Weich energy popup: hero and flow as cards of their own with triggers_update,
// rows with power only by swapping their text (liveAttr), so nothing is redrawn.
(function () {
  if (window._casoraEnergyFocus) return;

  var FOCI = ['solar', 'battery', 'home', 'grid'];
  // Colours from the theme (design rules § 5): the same tones as the energy flow (FLOW_COL) and the
  // popup head (ring hook below).
  var COL = { solar: 'var(--casora-color-yellow, #E8B04A)', battery: 'var(--casora-color-blue, #5B8FC9)',
    home: 'var(--casora-color-teal, #4E9E95)', grid: 'var(--casora-color-red, #D35A4E)', green: 'var(--casora-color-green, #6AAE78)',
    warm: 'var(--casora-color-orange, #DE8A4E)' };
  // Keys (translation_key) of known integrations; Anker Solix first.
  var TK = {
    input_power: 'solar', solarbank_input_power: 'solar', solar_power_1: 'solar', solar_power_2: 'solar',
    solar_power_3: 'solar', solar_power_4: 'solar',
    battery_power_signed: 'battery', solarbank_battery_power_signed: 'battery', bat_charge_power: 'battery',
    bat_discharge_power: 'battery', state_of_charge: 'battery', battery_energy: 'battery',
    home_load_power: 'home', ac_to_home_load: 'home',
    grid_power_signed: 'grid', grid_to_home_power: 'grid', grid_export_power: 'grid',
  };
  // Names only as the last fallback and only whole words: a network cabinet, a home server or a
  // fridge's consumption are no part of the system.
  var NAMES = [[/\b(solar|solarleistung|solaranlage|solarstrom|pv|pv-anlage|photovoltaik)\b/i, 'solar'],
    [/\b(akku|akkustand|akkuleistung|batterie|batteriespeicher|stromspeicher|battery|ladestand|soc)\b/i, 'battery'],
    [/\b(netz|netzbezug|netzleistung|netzeinspeisung|grid|einspeisung|smart ?meter|smartmeter)\b/i, 'grid'],
    // Electricity meter, also in an entity ID without umlaut (sensor.stromzahler_…).
    [/(^|[^a-zäöü])stromz(ä|ae|a)hler/i, 'grid'],
    [/\b(haus|hausbedarf|hausverbrauch|house|home)\b/i, 'home']];
  var NOT_HOME = /\bhome\s*office\b/i;

  var num = function (states, id) {
    if (!id || !states[id]) return null;
    var n = parseFloat(states[id].state);
    return isNaN(n) ? null : n;
  };
  var watt = function (states, id) {
    var n = num(states, id); if (n == null) return null;
    var u = (states[id].attributes || {}).unit_of_measurement;
    return u === 'kW' ? n * 1000 : u === 'MW' ? n * 1e6 : u === 'mW' ? n / 1000 : n;
  };
  var unit = function (states, id) { return String(((states[id] || {}).attributes || {}).unit_of_measurement || ''); };
  var isPower = function (states, id) {
    var a = (states[id] || {}).attributes || {};
    return !!states[id] && (a.device_class === 'power' || /^[mkMG]?W$/.test(String(a.unit_of_measurement || '')));
  };
  var isPct = function (states, id) {
    var a = (states[id] || {}).attributes || {};
    return !!states[id] && (a.device_class === 'battery' || a.unit_of_measurement === '%');
  };
  var LANG = function (hass) { return (hass && hass.locale && hass.locale.language) || 'de'; };
  var fN = function (v, hass) { return v == null ? '—' : (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString(LANG(hass)); };
  var fW = function (v, hass) {
    return v == null ? '—' : (Math.abs(v) >= 1000 ? (Math.round(v / 100) / 10).toLocaleString(LANG(hass)) + ' kW' : Math.round(v) + ' W');
  };
  var kwh = function (states, id, hass) {
    var v = num(states, id); if (v == null) return null;
    var u = unit(states, id);
    if (u === 'Wh') v /= 1000; else if (u === 'MWh') v *= 1000;
    // Under 1 kWh in Wh (owner, 27.10.2026): a morning's 0,02 kWh of solar read „0 kWh“ next to 32 W flowing.
    if (v > 0 && v < 1) return Math.round(v * 1000) + ' Wh';
    return fN(v, hass) + ' kWh';
  };
  // #223: usage today / this month – of a running meter (a Shelly's total energy) its change from HA's statistics
  // (casoraUsagePeriod, 48-energie-verlauf.js), never its reading; null while they load. run: the row follows live.
  var running = function (states, id) {
    return !!(id && window.casoraUsagePeriod && window.casoraUsagePeriod.kind(states, id) === 'check');
  };
  var useKwh = function (states, id, hass, per) {
    return running(states, id) && hass ? window.casoraUsagePeriod.text(hass, id, per, 'wh') : kwh(states, id, hass);
  };
  // A share in %: something above 0 that rounds to 0 is „< 1 %“, not „0 %“.
  var pct = function (part, all) { var x = part / all * 100; return x > 0 && x < 0.5 ? '< 1 %' : Math.round(x) + ' %'; };
  var money = function (states, id, hass) {
    var v = num(states, id); if (v == null) return null;
    var cur = unit(states, id) || '€';
    var s = v.toLocaleString(LANG(hass), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return cur === '$' ? '$' + s : s + ' ' + cur;
  };
  var both = function (a, b) { return a && b ? a + ' · ' + b : (a || b || null); };
  var key = function (hass, platform, k, domain) {
    return window.casoraDevice && window.casoraDevice.byKey ? window.casoraDevice.byKey(hass, platform, k, domain) : null;
  };

  // HA's energy settings (export meter and the like): the shared cached load (window.casoraEnergyPrefs, 00-finder.js).
  var prefsOf = function (hass) { return window.casoraEnergyPrefs ? window.casoraEnergyPrefs(hass) : null; };
  var gridPref = function (prefs, k) {
    var src = ((prefs && prefs.energy_sources) || []).filter(function (s) { return s && s.type === 'grid'; })[0];
    if (!src) return null;
    // Legacy format: flow_from/flow_to as lists; newer: right on the entry.
    if (src[k]) return src[k];
    var list = k === 'stat_energy_to' ? src.flow_to : src.flow_from;
    return (list && list[0] && list[0][k]) || null;
  };

  // Studio field remembered per entity, so the popup head (casoraRingUrl) knows the simple popup.
  var OVR = {};
  function detect(hass, V, n) {
    V = V || {};
    var o = V['energy_popup_focus_' + n];
    var id = V['energy_entity_' + n];
    if (id) { if (o) OVR[id] = o; else delete OVR[id]; }
    if (o === 'simple') return null;
    if (FOCI.indexOf(o) > -1) return o;
    var states = (hass && hass.states) || {};
    if (!id || !states[id]) return null;
    // #44: a power sensor of HA's energy settings has its role there, before keys and names.
    var pw = window.casoraEnergyPowers ? window.casoraEnergyPowers(hass) : null;
    var role = pw && ['grid', 'solar', 'battery'].filter(function (r) { return pw[r].indexOf(id) > -1; })[0];
    if (role) return role;
    var reg = ((hass && hass.entities) || {})[id];
    if (reg && TK[reg.translation_key]) return TK[reg.translation_key];
    // #44: SMA calls the inverter's output grid_power (no translation_key): that is the solar power,
    // the SMA energy meter's metering_power is the grid.
    if (reg && reg.platform === 'sma') {
      var sl = id + ' ' + ((states[id].attributes || {}).friendly_name || '');
      if (/metering.?power/i.test(sl)) return 'grid';
      if (/grid.?power|pv.?power/i.test(sl)) return 'solar';
    }
    var a = states[id].attributes || {};
    if (a.device_class === 'battery' || (a.unit_of_measurement === '%' && /akku|batter|lade|soc/i.test(id + ' ' + (a.friendly_name || '')))) return 'battery';
    if (!isPower(states, id) && !isPct(states, id)) return null; /* cost/kWh badges are no part of the system */
    var txt = [V['energy_label_' + n], V['energy_popup_name_' + n], a.friendly_name, id].filter(Boolean).join(' ');
    for (var i = 0; i < NAMES.length; i++) if (NAMES[i][0].test(txt) && !(NAMES[i][1] === 'home' && NOT_HOME.test(txt))) return NAMES[i][1];
    return null;
  }

  function peers(hass, V) {
    V = V || {};
    var states = (hass && hass.states) || {};
    var prefs = prefsOf(hass);
    var P = { solar: {}, battery: {}, home: {}, grid: {} };
    for (var n = 1; n <= 6; n++) {
      var id = V['energy_entity_' + n];
      if (!id) continue;
      var f = detect(hass, V, n);
      if (!f) continue;
      var p = P[f];
      var pw = V['energy_popup_power_' + n] || (isPower(states, id) ? id : null);
      if (pw && !p.power) p.power = pw;
      if (f === 'battery' && isPct(states, id) && !p.soc) p.soc = id;
      ['today', 'month', 'cost_today', 'cost_month'].forEach(function (k) {
        var v = V['energy_popup_' + k + '_' + n];
        var kk = k.replace('_t', 'T').replace('_m', 'M');
        if (v && !p[kk]) p[kk] = v;
      });
    }
    // House: the room's values; grid: the room's costs (only power from the grid costs money).
    P.home.power = P.home.power || V.energy_home_power_entity || V.energy_power_entity || key(hass, 'anker_solix', 'home_load_power', 'sensor');
    P.home.today = P.home.today || V.energy_usage_today || null;
    P.home.month = P.home.month || V.energy_usage_month || null;
    P.home.costToday = P.home.costToday || V.energy_cost_today || null;
    P.home.costMonth = P.home.costMonth || V.energy_cost_month || null;
    P.grid.costToday = P.grid.costToday || V.energy_cost_today || null;
    P.grid.costMonth = P.grid.costMonth || V.energy_cost_month || null;
    // HA's energy settings (00-finder.js) for a role no sub-badge names; badges and Studio fields above win.
    // Only a role with exactly one sensor: of two inverters, one alone would show half the solar power.
    var pw = window.casoraEnergyPowers ? window.casoraEnergyPowers(hass) : null;
    if (pw) ['grid', 'solar', 'battery'].forEach(function (r) { if (!P[r].power && pw[r].length === 1) P[r].power = pw[r][0]; });
    // #308: several solar or battery sources: all of them one by one (casoraEnergyUnits); the pages show their sum (the
    // battery their combined level) and list each.
    if (pw && window.casoraEnergyUnits) ['solar', 'battery'].forEach(function (r) {
      if (P[r].power || pw[r].length < 2) return;
      var u = window.casoraEnergyUnits(hass, r);
      if (u.length > 1) P[r].units = u;
    });
    // Anker Solix keys only as the fallback: a role HA's energy settings name stays theirs (also with two sensors).
    var anker = function (r, k2) { return pw && pw[r].length ? null : key(hass, 'anker_solix', k2, 'sensor'); };
    P.solar.power = P.solar.power || anker('solar', 'input_power');
    P.battery.power = P.battery.power || anker('battery', 'battery_power_signed');
    // #44: the charge level from the battery power sensor's device (or id stem) when no sub-badge names one.
    if (!P.battery.soc && P.battery.power && window.casoraEnergyBatterySoc) P.battery.soc = window.casoraEnergyBatterySoc(hass, P.battery.power);
    P.battery.soc = P.battery.soc || anker('battery', 'state_of_charge');
    P.grid.power = P.grid.power || anker('grid', 'grid_power_signed');
    P.grid.exportTotal = gridPref(prefs, 'stat_energy_to');
    return P;
  }

  // All entities a popup needs, in one object (goes into the live cards as JSON).
  function model(hass, focus, P, self) {
    var k = function (key2, domain) { return key(hass, 'anker_solix', key2, domain || 'sensor'); };
    // The badge's own sensor is the main value (two solar badges do not both show the first).
    var S0 = (hass && hass.states) || {};
    if (self && S0[self]) {
      P = JSON.parse(JSON.stringify(P));
      if (focus === 'solar' && isPower(S0, self)) P.solar.power = self;
      if (focus === 'home' && isPower(S0, self)) P.home.power = self;
      if (focus === 'battery') { if (isPct(S0, self)) P.battery.soc = self; else if (isPower(S0, self)) P.battery.power = self; }
    }
    // Solar and battery sensors of HA's energy settings: unavailable at night is an inverter asleep, so 0 W.
    var pw = window.casoraEnergyPowers ? window.casoraEnergyPowers(hass) : null;
    // The Anker Solix battery details only when HA's energy settings name no battery (they would be another device's).
    var kb = function (key2) { return pw && pw.battery.length ? null : k(key2); };
    // #308: the units only while no single sensor (a sub-badge, the badge's own) stands for the role.
    var solarUnits = !P.solar.power && P.solar.units ? P.solar.units : null;
    var battUnits = !P.battery.power && !P.battery.soc && P.battery.units ? P.battery.units : null;
    return {
      focus: focus, self: self || null, asleep: pw ? pw.solar.concat(pw.battery) : [],
      solarUnits: solarUnits, battUnits: battUnits,
      // HA's battery power is positive while discharging; the hero reads positive as charging (Anker): flip it.
      battSign: battUnits || (pw && P.battery.power && pw.battery.indexOf(P.battery.power) > -1) ? -1 : 1,
      solar: P.solar.power || null, solarToday: P.solar.today || null, solarMonth: P.solar.month || null,
      soc: P.battery.soc || null, batt: P.battery.power || null, battToday: P.battery.today || null, battMonth: P.battery.month || null,
      home: P.home.power || null, today: P.home.today || null, month: P.home.month || null,
      costToday: P.home.costToday || null, costMonth: P.home.costMonth || null,
      grid: (focus === 'grid' && self) || P.grid.power || null, gridToday: P.grid.today || null, gridMonth: P.grid.month || null,
      gridCostToday: P.grid.costToday || null, gridCostMonth: P.grid.costMonth || null, exportTotal: P.grid.exportTotal || null,
      charge: kb('bat_charge_power'), discharge: kb('bat_discharge_power'), output: k('ac_to_home_load'),
      state: kb('charging_status_desc'), energy: kb('battery_energy'), capacity: k('battery_capacity', 'number'),
      temp: k('temperature'), savings: k('total_saved_money'),
      pv: ['solar_power_1', 'solar_power_2', 'solar_power_3', 'solar_power_4'].map(function (x) { return k(x); }).filter(Boolean),
      exportSwitch: k('allow_grid_export', 'switch'), socMin: k('min_soc', 'number'), socMax: k('max_soc', 'number'),
    };
  }

  // #308: several sources (C.solarUnits / C.battUnits from HA's energy settings): summed power, combined level.
  var unitsW = function (states, C, list) {
    var t = null;
    (list || []).forEach(function (u) {
      var w = watt(states, u.power);
      if (w == null && states[u.power] && (C.asleep || []).indexOf(u.power) > -1) w = 0;
      if (w != null) t = (t || 0) + w;
    });
    return t;
  };
  var unitsSoc = function (states, list) {
    if (!window.casoraEnergySocMix) return null;
    return window.casoraEnergySocMix((list || []).map(function (u) { return { soc: num(states, u.soc), capacity: u.capacity }; }));
  };
  // The page's main sensor (chart, „unavailable“); with several sources the first one's.
  var mainOf = function (C) {
    var bu = C.battUnits && C.battUnits[0];
    return { solar: C.solar || (C.solarUnits && C.solarUnits[0].power) || null,
      battery: C.soc || C.batt || (bu && (bu.soc || bu.power)) || null, home: C.home, grid: C.grid }[C.focus];
  };
  // Chart series of several sources: one per unit (the chart's switch picks one), the battery's levels when all have one.
  var unitSeries = function (C) {
    var L = C.focus === 'solar' ? C.solarUnits : C.focus === 'battery' ? C.battUnits : null;
    if (!L) return null;
    var bySoc = C.focus === 'battery' && L.every(function (u) { return u.soc; });
    return { soc: bySoc, list: L.map(function (u) { return { entity: bySoc ? u.soc : u.power, name: u.name }; }) };
  };
  var unitIds = function (C) {
    var out = [];
    (C.solarUnits || []).concat(C.battUnits || []).forEach(function (u) { out.push(u.power); if (u.soc) out.push(u.soc); });
    return out;
  };

  var STATE = {
    detection: 'Erkennung', protection_charge: 'Schutzladung', bypass: 'Bypass',
    bypass_discharge: 'Bypass und Entladen', discharge: 'Entlädt', charge: 'Lädt',
    charge_bypass: 'Lädt und Bypass', charge_ac: 'Lädt aus dem Netz', charge_priority: 'Ladevorrang',
    wakeup: 'Aufwachen', cold_wakeup: 'Kaltstart', fully_charged: 'Voll geladen',
    full_bypass: 'Voll, Bypass', standby: 'Standby',
  };
  var ON = 5;

  // ── Chart range (#195) ──────────────────────────────────────────────────────
  // Solar and house open on 4 h, battery and grid on 24 h. A tap on „4 Std. / 24 Std.“ sets the range for all four
  // pages at once (grid and solar can then be compared over the same time), for the session only (not saved), like
  // the range of the energy history page (48-energie-verlauf.js).
  var SPANS = ['4h', '24h'];
  var SPAN_LABEL = { '4h': '4 Std.', '24h': '24 Std.' };
  var SPAN_DEF = { solar: '4h', battery: '24h', home: '4h', grid: '24h' };
  var spanPick = null, spanParts = [], spanKeys = {};
  function span(focus) { return spanPick || SPAN_DEF[focus] || '24h'; }
  var alive = function (el) { return el && el.isConnected; };
  var kick = function (el) {
    try { if (typeof window.casoraKick === 'function') window.casoraKick(el); } catch (e) { /* popup closed */ }
  };
  // (Re)writes the chart config of a page's key for the current range: 24 h averaged to 15 min, 4 h raw.
  function chartCfg(key) {
    var k = spanKeys[key];
    if (!k || typeof window._hpChartCfg !== 'function') return null;
    var sp = span(k.focus), c = window._hpChartCfg(key, k.label, sp, k.color, k.height);
    c.series[0].entity = k.entity;
    if (k.series) {
      c.series = k.series.map(function (x) { return { entity: x.entity, name: x.name, color: c.series[0].color }; });
      // The page's number listens to the first source's sensor: name it, so the source picked in the chart's switch
      // reads along while scrubbing (#308: with the second one picked the time moved, the number stayed).
      c.read_as = k.entity;
    }
    if (k.hero) c.readout = 'hero';
    if (sp === '24h' && window._hpSmooth) window._hpSmooth(key, '15min');
    return c;
  }
  function setSpan(sp) {
    if (SPANS.indexOf(sp) < 0) return;
    spanPick = sp;
    // Every page's config, so a page shown again (‹ back) mounts its chart in the chosen range too.
    Object.keys(spanKeys).forEach(chartCfg);
    spanParts = spanParts.filter(alive);
    spanParts.forEach(kick);
  }
  var spanHtml = function (UI, focus) {
    var cur = span(focus), k = 0;
    return UI.segments(SPANS.map(function (sp) { return { label: SPAN_LABEL[sp], active: sp === cur }; }), null)
      .replace(/<div class="hui-seg/, '<div role="tablist" class="hui-seg')
      .replace(/<div class="hui-sg( on)?"/g, function (m, on) {
        return '<div role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-casora-efspan="' + UI.esc(SPANS[k++]) + '" class="hui-sg' + (on ? ' on' : '') + '"';
      });
  };
  var rememberSpan = function (el) {
    if (!el) return;
    spanParts = spanParts.filter(alive);
    if (spanParts.indexOf(el) < 0) spanParts.push(el);
  };
  // Taps on a range segment. A finger tap is taken on touchend (button-card cancels it on a phone, no click follows,
  // #58), the click after it is dropped; a touch that moved (scrolling the sheet) is no tap.
  var SLOP = 10, touch = null, touchAt = 0;
  var spanOf = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) { if (p[i] && p[i].hasAttribute && p[i].hasAttribute('data-casora-efspan')) return p[i]; }
    return null;
  };
  function pickSpan(ev) {
    var n = spanOf(ev);
    if (!n) return false;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.type === 'touchend') touchAt = Date.now();
    else if (Date.now() - touchAt < 700) return false;
    if (window.casoraHaptic) window.casoraHaptic('selection');
    window._casoraSuppressDismiss = Date.now() + 600;
    setSpan(n.getAttribute('data-casora-efspan'));
    return true;
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('touchstart', function (ev) {
      var t = ev.touches && ev.touches.length === 1 && ev.touches[0];
      if (t && spanOf(ev)) touch = { x: t.clientX, y: t.clientY, id: t.identifier };
      else if (!t || !touch || touch.id !== t.identifier) touch = null;
    }, { capture: true, passive: true });
    document.addEventListener('touchend', function (ev) {
      var s = touch, t = ev.changedTouches && ev.changedTouches[0];
      touch = null;
      if (!s || !t || Math.abs(t.clientX - s.x) > SLOP || Math.abs(t.clientY - s.y) > SLOP) return;
      pickSpan(ev);
    }, true);
    document.addEventListener('click', pickSpan, true);
  }

  // Live parts (called from the cards with triggers_update).
  function sec(part, C, states, hass) {
    var UI = window._casoraUI;
    if (!UI) return '';
    if (part === 'stage3') return stage3.call(this, UI, C, states, hass);
    // #308 follow-up: the page's own status line for the popup head (heroVal.head); without it the head spoke for the
    // energy popup's tile (the house: „91 W“ on the battery page). Equal to the stage's value, the head dedupes it.
    if (part === 'head3') { var hd = heroVal(C, states, hass).head; return hd && UI.line ? UI.line(hd, []) : ''; }
    if (part === 'span') {
      // Classic popup: the segments under the chart; its chart sits in a static card and is mounted again here.
      var self0 = this && this.shadowRoot !== undefined ? this : null, sp0 = span(C.focus);
      if (self0) {
        rememberSpan(self0);
        if (self0._efSpan && self0._efSpan !== sp0 && C.chart && window._hpPlantShow) {
          if (!window._hpPlantCfg || !window._hpPlantCfg[C.chart] || window._hpPlantCfg[C.chart].span !== sp0) chartCfg(C.chart);
          window._hpPlantShow(C.chart, null, true);
        }
        self0._efSpan = sp0;
      }
      return '<div style="margin-top:16px;">' + spanHtml(UI, C.focus) + '</div>';
    }
    if (part === 'hero') {
      var hv = heroVal(C, states, hass);
      return UI.hero({ center: true, value: hv.value, sub: hv.bits.join(' · ') || null, read: C.chart || null });
    }
    if (part === 'units') return unitsHtml(UI, C, states, hass);
    if (part === 'flow') {
      var E = window._casoraSoftEnergy;
      if (!E || !E.flow) return '';
      var lbl = C.flow.only === 'from' ? 'Woher kommt der Strom' : C.flow.only === 'to' ? 'Wohin geht der Solarstrom' : '';
      return (lbl && UI.label ? UI.label(lbl) : '') + E.flow(C.flow, states, hass, this);
    }
    return '';
  }

  // Popup v3 (richtlinien §4 S6): the page's value now and its chart in one stage. The stage's HTML stays the same while
  // the page is open (its card is this), so the chart is not redrawn: number, unit and the line under it are written into
  // the drawn stage.
  var T3 = function (x) { return window.casoraTr ? window.casoraTr(x) : x; };
  function stage3(UI, C, states, hass) {
    var hv = heroVal(C, states, hass), v = String(hv.value), cut = v.lastIndexOf(' ');
    var n0 = cut > 0 ? v.slice(0, cut) : v, u0 = cut > 0 ? v.slice(cut + 1) : '', l0 = hv.bits.join(' · ');
    var self = this && this.shadowRoot !== undefined ? this : null;
    var memo = self ? (self._e3 || (self._e3 = { n: n0, u: u0, l: l0 })) : { n: n0, u: u0, l: l0 };
    if (self) setTimeout(function () {
      var r = self.shadowRoot, n = r && r.querySelector('.hui-st-n'), u = r && r.querySelector('.hui-st-u'), t = r && r.querySelector('.hui-st-trend');
      if (n && !n.hasAttribute('data-casora-reading') && n.textContent !== n0) n.textContent = n0;
      if (u && u.textContent !== u0) u.textContent = u0;
      if (t && !t.hasAttribute('data-casora-reading') && t.textContent !== T3(l0)) t.textContent = T3(l0);
    }, 0);
    var chart = '';
    if (self) rememberSpan(self);
    // The range may have changed since this page was built (on another page, #195): the slot mounts the current one.
    if (C.chart && window._hpPlantCfg && window._hpPlantCfg[C.chart] && window._hpPlantCfg[C.chart].span !== span(C.focus)) chartCfg(C.chart);
    if (C.chart && window._hpPlantCfg && window._hpPlantCfg[C.chart]) {
      if (self && window._hpStageChart) window._hpStageChart(self, C.chart);
      chart = '<div class="hp-chart-slot" style="min-height:' + (window.innerWidth <= 760 ? 140 : 160) + 'px;pointer-events:auto;"></div>';
    }
    var main = mainOf(C);
    return UI.stage('chart', { value: memo.n, unit: memo.u, trend: memo.l, chart: chart, read: C.read || null,
      extra: chart ? spanHtml(UI, C.focus) : '',
      state: main && states[main] && states[main].state === 'unavailable' && (C.asleep || []).indexOf(main) < 0 ? 'na' : null });
  }

  function heroVal(C, states, hass) {
    {
      var value = '—', bits = [], head = null;
      var sleepy = function (id) {
        var w = watt(states, id);
        return w == null && id && states[id] && (C.asleep || []).indexOf(id) > -1 ? 0 : w;
      };
      if (C.focus === 'solar') {
        var s = C.solarUnits ? unitsW(states, C, C.solarUnits) : sleepy(C.solar);
        value = fW(s, hass);
        var mods = C.pv.filter(function (id) { var w = watt(states, id); return w != null && w > ON; }).length;
        bits.push(s == null || s <= ON ? 'Liefert gerade nichts' : mods > 1 ? mods + ' Module liefern' : 'Liefert');
        var st = kwh(states, C.solarToday, hass);
        if (st) bits.push('heute ' + st);
      } else if (C.focus === 'battery') {
        var soc = C.battUnits ? unitsSoc(states, C.battUnits) : num(states, C.soc), chg = watt(states, C.charge), dis = watt(states, C.discharge);
        var bp = C.battUnits ? unitsW(states, C, C.battUnits) : sleepy(C.batt);
        if (bp != null && C.battSign === -1) bp = -bp;
        value = soc != null ? Math.round(soc) + ' %' : fW(bp, hass);
        var lade = chg != null ? chg : (bp != null && bp > 0 ? bp : 0), ent = dis != null ? dis : (bp != null && bp < 0 ? -bp : 0);
        var raw = C.state && states[C.state] ? states[C.state].state : null;
        bits.push(lade > ON ? 'Lädt · ' + fW(lade, hass) : ent > ON ? 'Entlädt · ' + fW(ent, hass)
          : (raw && STATE[raw]) || 'Bereit');
        // The head: the battery's (with several the batteries' summed) power – the stage shows the level.
        head = fW(lade > ON ? lade : ent > ON ? ent : bp == null ? null : Math.abs(bp), hass);
        var en = num(states, C.energy);
        if (en != null) bits.push(en < 1000 ? Math.round(en) + ' Wh' : fN(en / 1000, hass) + ' kWh');
      } else if (C.focus === 'home') {
        var h = watt(states, C.home), g = watt(states, C.grid);
        value = fW(h, hass);
        if (h != null && h > 0 && g != null && (C.solar || C.soc || C.solarUnits || C.battUnits)) {
          bits.push(Math.round(Math.max(0, Math.min(1, 1 - Math.max(g, 0) / h)) * 100) + ' % aus Solar und Akku');
        }
        var ht = useKwh(states, C.today, hass, 'day');
        if (ht) bits.push('heute ' + ht);
      } else if (C.focus === 'grid') {
        var gw = watt(states, C.grid);
        value = fW(gw == null ? null : Math.abs(gw), hass);
        bits.push(gw == null ? 'Netz' : gw < -20 ? 'Einspeisung' : gw > 20 ? 'Bezug' : 'Kein Austausch');
        var gc = money(states, C.gridCostToday, hass);
        if (gc) bits.push('heute ' + gc);
      }
      return { value: value, bits: bits, head: head || value };
    }
  }

  var PV_KEY = 'casora.energy.pvSeen';
  function pvSeen(ids, states) {
    var mem = {};
    try { mem = JSON.parse(localStorage.getItem(PV_KEY) || '{}') || {}; } catch (e) { mem = {}; }
    var add = false;
    ids.forEach(function (id) { var w = watt(states, id); if (w != null && w > ON && !mem[id]) { mem[id] = 1; add = true; } });
    if (add) { try { localStorage.setItem(PV_KEY, JSON.stringify(mem)); } catch (e) { /* private mode */ } }
    var on = ids.filter(function (id) { return mem[id]; });
    return on.length ? on : ids;
  }

  // Rows built only on opening (power follows by swapping the text).
  function rows(UI, C, states, hass) {
    var out = {};
    var row = function (id, icon, tone, label, value, sub, live) {
      if (!id || !states[id]) return null;
      var r = { entity: id, icon: icon, iconTone: tone, label: label, value: value == null ? '—' : value, sub: sub || null };
      if (live) { r.liveAttr = 'state'; r.liveSuffix = ' W'; }
      return r;
    };
    var grp = function (list, label) { list = list.filter(Boolean); return list.length ? UI.group(list, label) : ''; };
    // „Heute“ / „Diesen Monat“: kWh and cost; a running meter's kWh follows once the statistics are there (#223).
    var use = function (id, costId, per, icon, tone, label) {
      var c = money(states, costId, hass), run = running(states, id);
      var r = row(id || costId, icon, tone, label, both(useKwh(states, id, hass, per) || (run ? '—' : null), c));
      if (r && run) r.livePeriod = { per: per, fmt: 'wh', suffix: c ? ' · ' + c : '' };
      return r;
    };
    if (C.focus === 'solar') {
      // Only inputs with a panel: seen with power once (remembered in the browser); none seen yet
      // (at night, first start): all.
      var seen = pvSeen(C.pv, states);
      out.mods = grp(C.pv.map(function (id, i) {
        return seen.indexOf(id) < 0 ? null : row(id, 'mdi:solar-panel', COL.solar, 'Modul ' + (i + 1), fW(watt(states, id), hass), null, true);
      }), 'Module');
      var sT = num(states, C.solarToday), gT = num(states, C.gridToday);
      out.yield = grp([
        row(C.solarToday, 'calendar-day', COL.solar, 'Heute', kwh(states, C.solarToday, hass),
          sT != null && gT != null && sT + gT > 0 ? 'Solaranteil am Verbrauch ' + pct(sT, sT + gT) : null),
        row(C.solarMonth, 'calendar', COL.solar, 'Diesen Monat', kwh(states, C.solarMonth, hass)),
        row(C.savings, 'mdi:piggy-bank-outline', COL.green, 'Ersparnis gesamt', money(states, C.savings, hass)),
      ], 'Ertrag');
    } else if (C.focus === 'battery') {
      var t = num(states, C.temp), capv = num(states, C.capacity);
      out.batt = grp([
        row(C.charge, 'mdi:battery-arrow-up-outline', COL.battery, 'Laden', fW(watt(states, C.charge), hass), null, true),
        row(C.discharge, 'mdi:battery-arrow-down-outline', COL.battery, 'Entladen', fW(watt(states, C.discharge), hass),
          C.battToday ? 'heute ' + (kwh(states, C.battToday, hass) || '—') : null, true),
        row(C.capacity, 'mdi:battery-outline', COL.battery, 'Kapazität', capv != null ? fN(capv / 1000, hass) + ' kWh' : null),
        row(C.temp, 'mdi:thermometer', t != null && t >= 45 ? 'bad' : COL.warm, 'Temperatur',
          t != null ? Math.round(t) + ' ' + (unit(states, C.temp) || '°C') : null),
      ], 'Akku');
    } else if (C.focus === 'home') {
      out.use = grp([
        use(C.today, C.costToday, 'day', 'calendar-day', 'accent', 'Heute'),
        use(C.month, C.costMonth, 'month', 'calendar', 'accent', 'Diesen Monat'),
      ], 'Verbrauch');
    } else if (C.focus === 'grid') {
      out.use = grp([
        use(C.gridToday, C.gridCostToday, 'day', 'calendar-day', COL.grid, 'Heute'),
        use(C.gridMonth, C.gridCostMonth, 'month', 'calendar', COL.grid, 'Diesen Monat'),
      ], 'Bezug');
      var sT2 = num(states, C.solarToday), gT2 = num(states, C.gridToday);
      out.aut = grp([
        row(C.exportTotal, 'mdi:transmission-tower-export', COL.green, 'Eingespeist gesamt', kwh(states, C.exportTotal, hass)),
        sT2 != null && gT2 != null && sT2 + gT2 > 0
          ? row(C.solarToday, 'mdi:solar-power-variant', COL.solar, 'Solaranteil heute', pct(sT2, sT2 + gT2),
            'Solar ' + fN(sT2, hass) + ' kWh · Netz ' + fN(gT2, hass) + ' kWh') : null,
        row(C.savings, 'mdi:piggy-bank-outline', COL.green, 'Ersparnis gesamt', money(states, C.savings, hass)),
      ], 'Einspeisung und Eigenversorgung');
    }
    return out;
  }

  // #308: each solar source / battery of HA's energy settings with its name, power and (battery) charge level, when
  // there is more than one; live (its own card). The solar page keeps its yield under it.
  function unitsHtml(UI, C, states, hass) {
    var bat = C.focus === 'battery', L = bat ? C.battUnits : C.focus === 'solar' ? C.solarUnits : null;
    if (!L) return '';
    var list = L.map(function (u) {
      var w = watt(states, u.power);
      if (w == null && states[u.power] && (C.asleep || []).indexOf(u.power) > -1) w = 0;
      // As the rows of „Woher kommt der Strom“ (05-weich-mehr.js): HA's sign, positive = discharging.
      var how = w == null ? 'Nicht erreichbar' : bat && w > ON ? 'Entlädt' : bat && w < -ON ? 'Lädt' : null;
      var soc = bat ? num(states, u.soc) : null, socT = soc != null ? Math.round(soc) + ' %' : null;
      return { entity: u.power, icon: bat ? 'mdi:home-battery-outline' : 'mdi:solar-power-variant', iconTone: bat ? COL.battery : COL.solar,
        label: u.name, value: fW(w == null ? null : Math.abs(w), hass), sub: how && socT ? how + ' · ' + socT : (how || socT) };
    });
    var out = UI.group(list, bat ? 'Akkus' : 'Solaranlagen');
    if (!bat) { var y = rows(UI, C, states, hass).yield; if (y) out += y; }
    return out;
  }
  var unitsCard = function (C, states, K) {
    if (!(C.focus === 'battery' ? C.battUnits : C.focus === 'solar' ? C.solarUnits : null)) return null;
    return { card: K.secCard(unitIds(C).concat([C.solarToday, C.solarMonth, C.savings]).filter(Boolean),
      'return window._casoraEnergyFocus ? window._casoraEnergyFocus.sec("units", ' + JSON.stringify(C) + ', states, hass) : "";', states) };
  };

  // v3: chart colour per page (theme, richtlinien §7.3) and the one list beside the stage.
  var V3_COL = { home: 'var(--casora-popup-accent)', solar: 'var(--casora-color-yellow)', grid: 'var(--casora-color-neutral)', battery: 'var(--casora-color-green)' };
  var V3_LIST = {
    // Battery: charging and discharging now (today's discharge under it) – no capacity or temperature.
    battery: function (UI, C, states, hass, K) {
      if (C.battUnits) return unitsCard(C, states, K);
      var r = function (id, icon, label, sub) {
        if (!id || !states[id]) return null;
        return { entity: id, icon: icon, iconTone: COL.battery, label: label, value: fW(watt(states, id), hass), sub: sub || null,
          liveAttr: 'state', liveSuffix: ' W' };
      };
      var list = [r(C.charge, 'mdi:battery-arrow-up-outline', 'Laden'),
        r(C.discharge, 'mdi:battery-arrow-down-outline', 'Entladen', C.battToday ? 'heute ' + (kwh(states, C.battToday, hass) || '—') : null)].filter(Boolean);
      return list.length ? UI.group(list, 'Akku') : null;
    },
    // Grid: what was drawn from it (today, this month) – no export totals and self-supply shares.
    grid: function (UI, C, states, hass) { return rows(UI, C, states, hass).use || null; },
    // Solar: the yield (today, this month, savings), without daily meters the modules' power.
    solar: function (UI, C, states, hass, K) {
      if (C.solarUnits) return unitsCard(C, states, K);
      var r = rows(UI, C, states, hass); return r.yield || r.mods || null;
    },
    // House: the consumers (HA's individual devices, else the largest found automatically).
    home: function (UI, C, states, hass, K) {
      var HC = window.casoraEnergyConsumers ? window.casoraEnergyConsumers(hass) : null;
      if (HC) return { card: K.secCard([C.home].concat(window.casoraEnergyConsumers.ids(HC)), K.call('_casoraSoftEnergy', 'auto', { home: C.home, auto: { ha: true } }), states) };
      if (!window._casoraAutoConsumers) return null;
      var CA = { home: C.home, auto: { exclude: [C.home, C.solar, C.grid, C.batt, C.charge, C.discharge, C.output].concat(C.pv).filter(Boolean), sources: window._casoraSoftEnergy.autoSources(C), area: null, max: 5 } };
      var cand = window._casoraAutoConsumers(hass, states, CA.auto);
      return cand.ids.length ? { card: K.secCard([C.home].concat(cand.ids.slice(0, 60)), K.call('_casoraSoftEnergy', 'auto', CA), states) } : null;
    },
  };

  function build(ctx) {
    var UI = window._casoraUI, E = window._casoraSoftEnergy, K = E && E.kit;
    if (!UI || !K) return null;
    var hass = ctx.hass, states = ctx.states, v = ctx.variables || {};
    var focus = v.energy_focus;
    if (FOCI.indexOf(focus) < 0) return null;
    var C = model(hass, focus, v.energy_peers || peers(hass, {}), v.energy_focus_entity);
    var main = mainOf(C), useries = unitSeries(C);
    if (!main || !states[main]) return null;
    var f = {};

    // Chart: power of solar/house, charge of the battery, grid power (above 0 import, below 0 feed-in); the range
    // (4 h / 24 h) from span() – the page's default until the switch under the chart is tapped (#195).
    var CH = { solar: 'Solarleistung', battery: C.soc || (useries && useries.soc) ? 'Ladestand' : 'Akkuleistung', home: 'Verbrauch', grid: 'Netzleistung' }[focus];
    if (typeof window._hpChartCfg === 'function' && ctx.metricCard && !(UI.v3 && UI.v3() && V3_LIST[focus])) {
      // Chart: casora-chart's checked steps (c1 blue, c2 orange, c3 teal, c4 gold) to match the kind.
      spanKeys[main] = { focus: focus, label: CH, color: { solar: 'c4', battery: 'c1', home: 'c3', grid: 'c2' }[focus], height: 120, entity: main,
        series: useries ? useries.list : null };
      chartCfg(main);
      var mc = ctx.metricCard;
      var cf = {
        ct: '<div class="hp-ct" style="font-family:var(--primary-font-family,system-ui);font-size:12px;color:var(--casora-h15-c, var(--casora-popup-tiles-text-muted, rgba(255,255,255,0.55)));margin:2px 2px 4px;text-align:left;">'
          + window.casoraEsc(window._hpChartTitle(main)) + '</div>',
        chart: '<div class="hp-chart-slot" style="min-height:120px;pointer-events:auto;"></div>',
      };
      var cs = { ct: [{ 'justify-self': 'stretch' }], chart: [{ 'justify-self': 'stretch' }] };
      var styles = Object.assign({}, mc.styles, {
        grid: [{ 'grid-template-areas': '"ct" "chart"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'row-gap': '0' }],
        custom_fields: cs,
      });
      C.chart = main;
      // The range switch inside the chart's plate, as a live card of its own (the chart card is static).
      var spanCard = { card: K.secCard([], 'return window._casoraEnergyFocus ? window._casoraEnergyFocus.sec.call(this, "span", '
        + JSON.stringify({ focus: focus, chart: main }) + ', states, hass) : "";', states) };
      f.chart = { card: K.chartCard(Object.assign({}, mc, { styles: styles, custom_fields: cf }), spanCard) };
      window._hpChartInit(main, false);
    }

    var watch = [C.solar, C.soc, C.batt, C.charge, C.discharge, C.home, C.grid, C.state, C.energy,
      C.solarToday, C.today, C.gridCostToday].concat(C.pv, unitIds(C));
    // Popup v3 (richtlinien §4 S6, §7, §8): the page's value and chart as the stage, right only the list that belongs to
    // the page (V3_LIST); no energy flow beside the chart, no controls, no technical values.
    if (UI.v3 && UI.v3() && UI.stage && V3_LIST[focus]) {
      if (typeof window._hpChartCfg === 'function') {
        // Own key: the energy popup's other charts register the same sensor with their own look.
        var k3 = 'ef3:' + main;
        spanKeys[k3] = { focus: focus, label: CH, color: V3_COL[focus], height: window.innerWidth <= 760 ? 140 : 160, entity: main, hero: true,
          series: useries ? useries.list : null };
        chartCfg(k3);
        C.chart = k3; C.read = main;
      }
      var f3 = { stage: { card: K.secCard(watch, 'return window._casoraEnergyFocus ? window._casoraEnergyFocus.sec.call(this, "stage3", '
        + JSON.stringify(C) + ', states, hass) : "";', states) } };
      f3.hero = { card: K.secCard(watch, 'return window._casoraEnergyFocus ? window._casoraEnergyFocus.sec("head3", '
        + JSON.stringify(C) + ', states, hass) : "";', states) };
      var l3 = V3_LIST[focus](UI, C, states, hass, K);
      if (l3) f3.list = l3;
      var lay3 = K.layout({ fields: f3, top: ['hero'], stage: 'stage', left: [], right: ['list'], narrowOrder: ['list'] });
      // The head's „Seit …“ (when its line equals the stage's value) from the page's sensor, not from the tile's.
      Object.defineProperty(lay3, '_casoraHead', { value: main, enumerable: false });
      // Without a list the page is one column: 552 wide (the energy popup's quick choice reads this).
      if (!l3) Object.defineProperty(lay3, '_casoraNarrow', { value: true, enumerable: false });
      return lay3;
    }
    f.hero = { card: K.secCard(watch, 'return window._casoraEnergyFocus ? window._casoraEnergyFocus.sec("hero", '
      + JSON.stringify(C) + ', states, hass) : "";', states) };

    // House, solar, grid and battery popups: the energy flow of the big popup (E1, „Energiefluss“, owner 27.10.2026) when its sources
    // exist (E.flowSources, HA's energy settings fill in); else the bars of the half this popup is about.
    var only = focus === 'solar' ? 'to' : focus === 'home' ? 'from' : null;
    var SE = window._casoraSoftEnergy;
    var base = { home: C.home, solar: C.solar, soc: C.soc, grid: C.grid, charge: C.charge, discharge: C.discharge, output: C.output, export: null };
    // Grid and battery popups too (owner, 27.10.2026); they have no bar half of their own as fallback.
    var fs = (only || focus === 'grid' || focus === 'battery') && SE && SE.flowSources ? SE.flowSources(base, hass, states, true) : null;
    if (fs) {
      C.flow = Object.assign({}, base, { fs: fs });
      f.flow = { card: K.secCard(SE.flowSources.ids(fs),
        'return window._casoraEnergyFocus ? window._casoraEnergyFocus.sec.call(this, "flow", ' + JSON.stringify(C) + ', states, hass) : "";', states) };
    } else if (only && C.solar && states[C.solar] && C.home && states[C.home]) {
      C.flow = Object.assign({}, base, { only: only });
      f.flow = { card: K.secCard([C.solar, C.charge, C.discharge, C.output, C.grid, C.home, C.soc],
        'return window._casoraEnergyFocus ? window._casoraEnergyFocus.sec.call(this, "flow", ' + JSON.stringify(C) + ', states, hass) : "";', states) };
    }

    var r = rows(UI, C, states, hass);
    Object.keys(r).forEach(function (k2) { if (r[k2]) f[k2] = r[k2]; });
    var uc = unitsCard(C, states, K);
    if (uc) { f.units = uc; delete f.yield; }

    // Consumers (house): HA's "individual devices" when there are any (#44), else the largest found automatically as
    // in the big popup, without the system itself.
    var HC = focus === 'home' && window.casoraEnergyConsumers ? window.casoraEnergyConsumers(hass) : null;
    if (HC) {
      f.top = { card: K.secCard([C.home].concat(window.casoraEnergyConsumers.ids(HC)), K.call('_casoraSoftEnergy', 'auto', { home: C.home, auto: { ha: true } }), states) };
    } else if (focus === 'home' && window._casoraAutoConsumers) {
      var CA = { home: C.home, auto: { exclude: [C.home, C.solar, C.grid, C.batt, C.charge, C.discharge, C.output].concat(C.pv).filter(Boolean),
        sources: E.autoSources(C), area: null, max: 5 } };
      var cand = window._casoraAutoConsumers(hass, states, CA.auto);
      if (cand.ids.length) f.top = { card: K.secCard([C.home].concat(cand.ids.slice(0, 60)), K.call('_casoraSoftEnergy', 'auto', CA), states) };
    }

    // Controls: battery = charge limits, grid = allow feed-in (same body as in the big popup).
    var inner = ctx.inner || {};
    var CC = focus === 'battery' ? { socMin: C.socMin, socMax: C.socMax }
      : focus === 'grid' ? { exportSwitch: C.exportSwitch } : null;
    // Popup v3 (richtlinien §8): no controls (charge limits, feed-in) – they are settings.
    var v3 = !!(UI.v3 && UI.v3());
    if (!v3 && CC && inner.common && inner.ctl && Object.keys(CC).some(function (x) { return CC[x] && states[CC[x]]; })) {
      var ctl = UI.soft && UI.soft() ? inner.ctl.replace("plate(title('Steuerung') + parts.join(div))", "UI.label('Steuerung') + plate(parts.join(div))") : inner.ctl;
      f.ctl = { card: K.secCard([CC.socMin, CC.socMax, CC.exportSwitch], inner.common + 'const C = ' + JSON.stringify(CC) + ';\n' + ctl, states) };
    }

    // Popup blueprint: controls on the left, information on the right.
    var L = { solar: ['flow', 'mods'], battery: ['flow', 'ctl'], home: ['flow', 'use'], grid: ['flow', 'ctl'] }[focus];
    var R = { solar: ['units', 'yield'], battery: ['units', 'batt'], home: ['top'], grid: ['use', 'aut'] }[focus];
    return K.layout({ fields: f, top: ['hero', 'chart'], left: L, right: R, moveLeft: ['top'],
      narrowOrder: L.concat(R) });
  }

  // Popup head: the kind's symbol instead of the bolt (badge entity as in detect, without the Studio field).
  var GLYPH = { solar: 'sun', battery: 'battery', home: 'home', grid: 'electric' };
  var prevRingUrl = window.casoraRingUrl;
  window.casoraRingUrl = function (src, key2) {
    if (/\bcasora_badge_energy\b/.test(key2) && typeof window.casoraIconUrl === 'function') {
      var h = src && (src._hass || (document.querySelector('home-assistant') || {}).hass);
      var id = src && src._stateObj && src._stateObj.entity_id;
      var f = id && h && OVR[id] !== 'simple' ? detect(h, { energy_entity_1: id, energy_popup_focus_1: OVR[id] }, 1) : null;
      if (f) return window.casoraIconUrl(GLYPH[f]);
    }
    return typeof prevRingUrl === 'function' ? prevRingUrl(src, key2) : null;
  };

  // Popup head in the kind's colour (like chart and rows), not in the badge's free colour.
  (window._casoraRingHueHooks = window._casoraRingHueHooks || []).push(function (src, key2) {
    if (!/\bcasora_badge_energy\b/.test(key2)) return null;
    var h = src && (src._hass || (document.querySelector('home-assistant') || {}).hass);
    var id = src && src._stateObj && src._stateObj.entity_id;
    if (!id || !h || OVR[id] === 'simple') return null;
    var f = detect(h, { energy_entity_1: id, energy_popup_focus_1: OVR[id] }, 1);
    return f ? COL[f] : null;
  });

  window._casoraEnergyFocus = { detect: detect, peers: peers, model: model, sec: sec, build: build, span: span, setSpan: setSpan, SPANS: SPANS };
})();
