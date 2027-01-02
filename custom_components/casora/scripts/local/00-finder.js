// ── Device finder (Casora, 26.09.2026) ──────────────────────────────────────
// Popups find their entities themselves instead of needing fixed ids or German
// name patterns. It rests on two language-independent facts from HA's registry,
// which reach the browser as hass.entities / hass.devices:
//   • device_id  – which entities belong to a device (including sub-devices
//                  via via_device, e.g. an AMS on a printer)
//   • translation_key – the integration's fixed key („print_status“), the same
//                  in every language and whatever the user named the entity
// Devices without keys (e.g. Zigbee plugs) are helped by device_class.
// Variables set in the dashboard always win – the finder only fills gaps.

// Relative times are core's (window.casoraAgo, window.casoraSinceWord, window.casoraSinceMinute). With core late (casora-local.js starts the
// modules after 15 s anyway) they stay empty instead of throwing; core puts its own over these when it arrives.
if (typeof window.casoraAgo !== 'function') window.casoraAgo = function () { return ''; };
if (typeof window.casoraSinceWord !== 'function') window.casoraSinceWord = function () { return ''; };
if (typeof window.casoraSinceMinute !== 'function') window.casoraSinceMinute = function () { return ''; };

// Entity ids of one device, sorted: an index built once per entity registry object instead of scanning every entity
// for every device (fridge finder on a house with hundreds of devices: each device scanned all entities, and the
// Studio asked that for every entity – the Studio hung). HA replaces hass.entities on every registry change, so the
// object itself is the version (as the other registry caches here); casoraDeviceEntities.reset() after an in-place change.
//   casoraDeviceEntities(R, devId) → [entity_id] (shared, do not change)
if (!window.casoraDeviceEntities) {
  (function () {
    var memo = { reg: null, map: null };
    var EMPTY = [];
    window.casoraDeviceEntities = function (R, devId) {
      if (!R || !devId) return EMPTY;
      if (memo.reg !== R) {
        var map = Object.create(null);
        Object.keys(R).sort().forEach(function (eid) {
          var e = R[eid], d = e && e.device_id;
          if (d) (map[d] || (map[d] = [])).push(eid);
        });
        memo = { reg: R, map: map };
      }
      return memo.map[devId] || EMPTY;
    };
    window.casoraDeviceEntities.reset = function () { memo = { reg: null, map: null }; };
  })();
}

// Electricity price for costs in device popups (1.0.3): 1) the price from the Casora settings (outdoor values &
// electricity price), 2) grid import from HA's energy dashboard (fixed price or live the state of the price entity,
// CASORA_PRICE_ENTITY). Both come with casora/settings/get (casora-local.js). Without either null: the popups then show
// no costs. The argument (a tile's old price_kwh) is ignored since issue #77: one price for all dashboards, the Studio
// no longer offers a price per tile; stored values stay in the dashboards untouched.
window.casoraPriceKwh = function (v) {
  var ok = function (p) { return typeof p === 'number' && isFinite(p) && p >= 0 ? p : null; };
  var ent = window.CASORA_PRICE_ENTITY;
  if (ent) {
    var ha = document.querySelector('home-assistant'), s = ha && ha.hass && ha.hass.states[ent];
    var n = s ? parseFloat(s.state) : NaN;
    if (isFinite(n)) {
      var u = String((s.attributes || {}).unit_of_measurement || '').replace(/\s/g, '').toLowerCase();
      if (/\/mwh$/.test(u)) n = n / 1000; else if (/\/wh$/.test(u)) n = n * 1000;
      return ok(n);
    }
  }
  return ok(window.CASORA_PRICE_KWH);
};

// HA's own energy settings (energy/get_prefs), one cached load for the dashboard and the Studio (#44). Here, not in
// casora-core.js: the Studio loads this file too (casora-panel-types.js), never casora-core.js.
//   casoraEnergyPrefs(hass)       – the prefs or null (not loaded yet, or the call failed); starts a load, at most
//                                   every few minutes. casoraEnergyPrefs.load(hass, force) → Promise of the same.
//   casoraEnergyPowers(hass, p)   – { grid, solar, battery }: power sensors of the settings that exist in hass.states.
//   casoraEnergyHouse(hass, p)    – the house from them, or null: { ids, power, grid, solar, battery }. HA's signs:
//                                   grid positive = import, battery positive = discharge, solar positive, so the house
//                                   is their sum. Only with a grid power sensor and one for every solar and battery
//                                   source (without one the sum would miss it). power: the one sensor when it is the
//                                   grid alone, else null (the house is the sum of ids).
//   casoraEnergySources(hass, ids) – ids by role when they are all such sensors (with the grid), else null: a list
//                                   that is the house from the settings, not consumers.
//   casoraEnergyConsumers(hass, p) – HA's "individual devices" (device_consumption) as the popup lists them, sorted by
//                                   power, or null without entries: [{ id, name, power, w, energy, kwh, daily }].
//                                   id = stat_consumption; power = stat_rate when it exists, else a power sensor on the
//                                   consumption entity's device (same id stem first); w its watts. Without a power
//                                   sensor: energy = the consumption entity when it is a Wh/kWh sensor, kwh its value,
//                                   daily when it is today's value. The sources' own sensors never appear.
//   casoraEnergyBatterySoc(hass, id) – charge level sensor (%) for a battery power sensor (default: the settings' first
//                                   battery): the settings' own (stat_soc of that battery, #308), else on its device,
//                                   else one whose id shares its stem (also without a charging/discharging word).
//                                   null without one.
//   casoraEnergyUnits(hass, role, p) – #308: every 'solar' or 'battery' source of the settings whose power sensor
//                                   exists, in their order: [{ power, name }], batteries also { soc, capacity }
//                                   (capacity: HA's usable kWh or null). Same sensors as casoraEnergyPowers.
//   casoraEnergySocMix(list)       – #308: one charge level (%) for several batteries [{ soc, capacity }] (soc a number
//                                   or null), or null when none has one.
(function () {
  if (window.casoraEnergyPrefs) return;
  var AGE = 5 * 60 * 1000;
  var cache = null, at = 0, busy = null;
  var load = function (hass, force) {
    if (busy) return busy;
    if (!hass || typeof hass.callWS !== 'function') return Promise.resolve(cache);
    if (!force && at && Date.now() - at < AGE) return Promise.resolve(cache);
    busy = hass.callWS({ type: 'energy/get_prefs' }).then(function (p) {
      cache = p && typeof p === 'object' ? p : {};
    }, function (e) {
      // Energy never set up: HA answers with the error code not_found. Anything else keeps what was there.
      // Energy integration not loaded at all (unknown_command): the same, instead of asking again every few minutes.
      if (e && (e.code === 'not_found' || e.code === 'unknown_command')) cache = {};
    }).then(function () { at = Date.now(); busy = null; window.casoraEnergyPrefs.tried = true; return cache; });
    return busy;
  };
  window.casoraEnergyPrefs = function (hass) { load(hass); return cache; };
  window.casoraEnergyPrefs.load = load;
  // Energy sources of HA's energy settings (and `extra` ids, the popup's own fields) as a test for an entity id: a solar
  // or battery source takes its whole device out, the grid source only its power sensor. Shared by the room badge and
  // the top consumers.
  window.casoraEnergySourceTest = function (hass, extra) {
    var R = (hass && hass.entities) || {}, ids = {}, devs = {};
    var add = function (id, device) {
      if (typeof id !== 'string' || !id) return;
      ids[id] = 1;
      if (device && R[id] && R[id].device_id) devs[R[id].device_id] = 1;
    };
    (extra || []).forEach(function (id) { add(id, true); });
    var prefs = window.casoraEnergyPrefs(hass);
    ((prefs && prefs.energy_sources) || []).forEach(function (x) {
      if (!x || ['grid', 'solar', 'battery'].indexOf(x.type) < 0) return;
      var device = x.type !== 'grid';
      [x.stat_rate, x.power_config && x.power_config.stat_rate].concat((Array.isArray(x.power) ? x.power : []).map(function (y) { return y && y.stat_rate; }),
        device ? [x.stat_energy_from, x.stat_energy_to] : []).forEach(function (id) { add(id, device); });
    });
    return function (id) { return !!(ids[id] || (R[id] && R[id].device_id && devs[R[id].device_id])); };
  };
  // An average, peak, min or max value: the words test the translation_key (English in every language); only a sensor
  // without one is tested by id and name.
  window.casoraPowerStat = function (hass, id, states) {
    var e = (hass && hass.entities && hass.entities[id]) || {}, s = (states || (hass && hass.states) || {})[id] || {};
    return /mittel|durchschnitt|average|\bavg|_avg|mean|maxim|minim|(^|[_\s.])(max|min)([_\s]|$)|peak|spitze/i.test(
      e.translation_key || id + ' ' + ((s.attributes || {}).friendly_name || ''));
  };
  // Load once early, so the first energy popup already knows the settings (a list that is the house).
  (function kick(n) {
    var ha = typeof document !== 'undefined' && document.querySelector ? document.querySelector('home-assistant') : null;
    if (ha && ha.hass && typeof ha.hass.callWS === 'function') { load(ha.hass); return; }
    if (n >= 20 || typeof setTimeout !== 'function') return;
    var t = setTimeout(function () { kick(n + 1); }, 1500);
    if (t && t.unref) t.unref();
  })(0);

  var ROLES = ['grid', 'solar', 'battery'];
  // HA writes the sensor to use into stat_rate (also a template sensor it makes for an inverted or a two sensor
  // power_config); power_config.stat_rate is the same sensor. The legacy grid format had power: [{ stat_rate }].
  var rate = function (x) { return (x && (x.stat_rate || (x.power_config && x.power_config.stat_rate))) || null; };
  var sources = function (prefs) {
    return ((prefs && prefs.energy_sources) || []).filter(function (s) { return s && ROLES.indexOf(s.type) > -1; });
  };
  var ratesOf = function (s) {
    var out = [rate(s)];
    if (s.type === 'grid' && Array.isArray(s.power)) s.power.forEach(function (x) { out.push(rate(x)); });
    return out.filter(function (id) { return typeof id === 'string' && id; });
  };
  // A sensor that exists: with a number now, or a power sensor that is just unavailable (an inverter at night).
  var exists = function (S, id) {
    var s = S[id];
    if (!s) return false;
    var a = s.attributes || {};
    return isFinite(parseFloat(s.state)) || a.device_class === 'power' || /^[mkMG]?W$/.test(String(a.unit_of_measurement || ''));
  };
  window.casoraEnergyPowers = function (hass, prefs) {
    var p = prefs !== undefined ? prefs : window.casoraEnergyPrefs(hass);
    var S = (hass && hass.states) || {}, out = { grid: [], solar: [], battery: [] };
    sources(p).forEach(function (s) {
      ratesOf(s).forEach(function (id) { if (exists(S, id) && out[s.type].indexOf(id) < 0) out[s.type].push(id); });
    });
    return out;
  };
  window.casoraEnergyHouse = function (hass, prefs) {
    var p = prefs !== undefined ? prefs : window.casoraEnergyPrefs(hass);
    var src = sources(p), S = (hass && hass.states) || {};
    if (!src.length) return null;
    var pw = window.casoraEnergyPowers(hass, p);
    if (!pw.grid.length) return null;
    var whole = src.every(function (s) {
      // Grid entries without power are fine: HA split one meter with two tariffs into two entries, the power on one.
      if (s.type === 'grid') return true;
      return ratesOf(s).some(function (id) { return exists(S, id); });
    });
    if (!whole) return null;
    var ids = pw.grid.concat(pw.solar, pw.battery);
    return { ids: ids, power: ids.length === 1 ? ids[0] : null, grid: pw.grid, solar: pw.solar, battery: pw.battery };
  };
  window.casoraEnergySources = function (hass, ids) {
    var list = (Array.isArray(ids) ? ids : []).filter(Boolean);
    if (!list.length) return null;
    var pw = window.casoraEnergyPowers(hass);
    var out = { grid: [], solar: [], battery: [] };
    var all = list.every(function (id) {
      var r = ROLES.filter(function (k) { return pw[k].indexOf(id) > -1; })[0];
      if (r && out[r].indexOf(id) < 0) out[r].push(id);
      return !!r;
    });
    return all && out.grid.length ? out : null;
  };

  // #44: consumers from HA's energy dashboard ("individual devices") and the battery's charge level.
  var POWER_UNIT = /^[mkMG]?W$/, W_FACTOR = { mW: 0.001, W: 1, kW: 1000, MW: 1e6, GW: 1e9 };
  var KWH_FACTOR = { Wh: 0.001, kWh: 1, MWh: 1000, GWh: 1e6 };
  var DAILY = /heute|today|daily|t(ä|ae)glich|(^|[_\s])tag(es)?([_\s]|$)|(^|[_\s])day([_\s]|$)/i;
  var NAME_TAIL = /(\s+(energie|energy|verbrauch|consumption|leistung|power|gesamt|total|heute|today|daily|aktuell|aktuelle|current|momentan|kwh))+$/i;
  var reg = function (hass) { return (hass && hass.entities) || {}; };
  var isPowerState = function (s) {
    var a = (s && s.attributes) || {};
    return a.device_class === 'power' || (!a.device_class && POWER_UNIT.test(String(a.unit_of_measurement || '')));
  };
  var wattOf = function (S, id) {
    var s = id && S[id];
    if (!s) return null;
    var n = parseFloat(s.state), u = String((s.attributes || {}).unit_of_measurement || 'W');
    return isFinite(n) && isPowerState(s) ? n * (W_FACTOR[u] || 1) : null;
  };
  var kwhOf = function (S, id) {
    var s = id && S[id];
    if (!s) return null;
    var n = parseFloat(s.state), f = KWH_FACTOR[String((s.attributes || {}).unit_of_measurement || '')];
    return isFinite(n) && f ? n * f : null;
  };
  var usable = function (hass, id) { var e = reg(hass)[id]; return !(e && (e.hidden || e.entity_category || e.disabled_by)); };
  var disabled = function (hass, id) { var e = reg(hass)[id]; return !!(e && e.disabled_by); };
  // Id without domain and without a trailing energy/power word (sensor.waschmaschine_energie → waschmaschine).
  var stem = function (id) {
    var x = String(id || '').replace(/^[^.]*\./, '');
    var y = x.replace(/_(energy|energie|verbrauch|consumption|power|leistung|total|gesamt|today|heute|daily|kwh|wh|w|p|soc|curr|current)(_[^_]*)?$/i, '');
    return y || x;
  };
  var friendly = function (S, id) { return String(((id && S[id] && S[id].attributes) || {}).friendly_name || '').trim(); };
  // The name as shown: without the device's name HA puts in front of a name that already holds it (casoraEntityName).
  var shown = function (hass, S, id) { var n = friendly(S, id); return window.casoraEntityName ? String(window.casoraEntityName.of(hass, id, n)).trim() : n; };
  var ownSensors = function (hass, p) {
    var pw = window.casoraEnergyPowers(hass, p), own = pw.grid.concat(pw.solar, pw.battery);
    // The sources' meters too (also the legacy grid format with flow_from/flow_to lists).
    var meters = function (x) { ['stat_energy_from', 'stat_energy_to'].forEach(function (k) { if (x && typeof x[k] === 'string') own.push(x[k]); }); };
    sources(p).forEach(function (s) {
      meters(s);
      (Array.isArray(s.flow_from) ? s.flow_from : []).concat(Array.isArray(s.flow_to) ? s.flow_to : []).forEach(meters);
    });
    return own;
  };
  // Power sensor on the consumption entity's device: the one with the same id stem, else a device total, else the
  // first. Kept per prefs and registry (the registry object changes when devices or entities change).
  var devPowerCache = { p: null, R: null, map: {} };
  var devPower = function (hass, p, id) {
    var R = reg(hass);
    if (devPowerCache.p !== p || devPowerCache.R !== R) devPowerCache = { p: p, R: R, map: {} };
    if (id in devPowerCache.map) return devPowerCache.map[id];
    var S = (hass && hass.states) || {}, out = null;
    if (window.casoraDevice && R[id] && R[id].device_id) {
      var list = window.casoraDevice.entities(hass, id, { children: false }).filter(function (e) {
        return e.domain === 'sensor' && !e.category && e.entity_id !== id && S[e.entity_id] && isPowerState(S[e.entity_id]);
      }).map(function (e) { return e.entity_id; });
      var st = stem(id);
      out = list.filter(function (x) { return stem(x) === st; })[0]
        || list.filter(function (x) { return /device.?power|total.?power|power.?total|ger(ä|ae)t.?(leistung|gesamt)|gesamt.?leistung/i.test(x + ' ' + friendly(S, x)); })[0]
        || list[0] || null;
    }
    devPowerCache.map[id] = out;
    return out;
  };
  window.casoraEnergyConsumers = function (hass, prefs) {
    var p = prefs !== undefined ? prefs : window.casoraEnergyPrefs(hass);
    var dc = (p && Array.isArray(p.device_consumption) ? p.device_consumption : []).filter(function (d) {
      return d && typeof d.stat_consumption === 'string' && d.stat_consumption;
    });
    if (!dc.length) return null;
    var S = (hass && hass.states) || {}, own = ownSensors(hass, p), seen = {};
    var list = [];
    dc.forEach(function (d) {
      var id = d.stat_consumption;
      if (own.indexOf(id) > -1 || seen[id]) return;
      // #44: a meter disabled in HA stays in the energy prefs but is no consumer to list.
      if (disabled(hass, id)) return;
      seen[id] = true;
      var power = typeof d.stat_rate === 'string' && S[d.stat_rate] && usable(hass, d.stat_rate) ? d.stat_rate : devPower(hass, p, id);
      if (power && own.indexOf(power) > -1) return;
      // A disabled entity has no state at all (and is missing from hass.entities): no meter and no power → skip.
      if (!S[id] && !power) return;
      var energy = !power && S[id] && KWH_FACTOR[String((S[id].attributes || {}).unit_of_measurement || '')] ? id : null;
      var name = String(d.name || '').trim() || shown(hass, S, id) || shown(hass, S, power);
      name = name ? (name.replace(NAME_TAIL, '').trim() || name) : stem(id).replace(/_/g, ' ');
      list.push({ id: id, name: name, power: power, w: wattOf(S, power), energy: energy, kwh: kwhOf(S, energy),
        daily: !!energy && DAILY.test(id + ' ' + friendly(S, id)) });
    });
    // By power; devices without a power sensor after them (today's energy, then meters); without any value last.
    var rank = function (x) { return x.w != null ? 0 : x.kwh != null ? (x.daily ? 1 : 2) : 3; };
    list.sort(function (a, b) { return rank(a) - rank(b) || (b.w || 0) - (a.w || 0) || (b.kwh || 0) - (a.kwh || 0); });
    return list;
  };
  // The sensors a list reads (for a card's triggers_update).
  window.casoraEnergyConsumers.ids = function (list) {
    var out = [];
    (list || []).forEach(function (x) { [x.power, x.energy].forEach(function (id) { if (id && out.indexOf(id) < 0) out.push(id); }); });
    return out;
  };

  var NOT_SOC = /health|\bsoh\b|_soh(_|$)|wirkungsgrad|efficien|limit|grenze|reserve|minim|maxim|(^|_)(min|max)(_|$)|humid|feucht|signal|rssi|progress|fortschritt/i;
  var SOC_WORD = /\bsoc\b|_soc(_|$)|state.?of.?charge|ladestand|ladezustand|f(ü|ue)llstand|akku|batter|speicher|storage/i;
  var DIRECTION = /_(charging|discharging|charge|discharge|aufladung|ladung|entladung|laden|entladen|in|out|input|output)$/i;
  var socCache = { R: null, map: {} };
  // #308: HA's newer battery settings name the charge level sensor themselves (stat_soc, "Batterieladezustand-Sensor").
  var prefSoc = function (S, p, powerId) {
    var src = sources(p).filter(function (s) { return s.type === 'battery' && ratesOf(s).indexOf(powerId) > -1; })[0];
    var id = src && typeof src.stat_soc === 'string' ? src.stat_soc : null;
    return id && S[id] ? id : null;
  };
  window.casoraEnergyBatterySoc = function (hass, powerId, prefs) {
    var S = (hass && hass.states) || {}, R = reg(hass);
    var p = prefs !== undefined ? prefs : window.casoraEnergyPrefs(hass);
    if (!powerId) powerId = window.casoraEnergyPowers(hass, p).battery[0] || null;
    if (!powerId) return null;
    var own = prefSoc(S, p, powerId);
    if (own) return own;
    if (socCache.R !== R) socCache = { R: R, map: {} };
    if (powerId in socCache.map && (!socCache.map[powerId] || S[socCache.map[powerId]])) return socCache.map[powerId];
    var pct = function (id) {
      var s = S[id], a = (s && s.attributes) || {};
      if (id.indexOf('sensor.') !== 0 || !s || !usable(hass, id)) return false;
      if (a.device_class === 'battery') return true;
      return a.unit_of_measurement === '%' && !a.device_class && !NOT_SOC.test(id + ' ' + (a.friendly_name || ''));
    };
    var score = function (id) {
      var a = S[id].attributes || {}, t = id + ' ' + (a.friendly_name || '');
      return (a.device_class === 'battery' ? 0 : 2) + (SOC_WORD.test(t) ? 0 : 1);
    };
    var cands = [];
    if (window.casoraDevice && R[powerId] && R[powerId].device_id) {
      cands = window.casoraDevice.entities(hass, powerId, { children: false }).map(function (e) { return e.entity_id; }).filter(pct);
    }
    if (!cands.length) {
      var st = stem(powerId);
      if (st === powerId.replace(/^[^.]*\./, '')) st = st.replace(/_[^_]+$/, '');
      var byStem = function (st) {
        var pre = 'sensor.' + st + '_';
        return st ? Object.keys(S).filter(function (id) { return id.indexOf(pre) === 0 && id !== powerId && pct(id); }) : [];
      };
      cands = byStem(st);
      // #91: a charge or discharge power sensor (sensor.battery_charging_power) shares the battery's stem without
      // its direction word (sensor.battery_level).
      var bare = st.replace(DIRECTION, '');
      if (!cands.length && bare && bare !== st) cands = byStem(bare);
    }
    cands.sort(function (a, b) { return score(a) - score(b) || (a < b ? -1 : 1); });
    socCache.map[powerId] = cands[0] || null;
    return socCache.map[powerId];
  };

  // #308: the sources one by one, for the popups that list them when there is more than one. Name: the one set in HA's
  // energy settings, else the power sensor's device (two storages of the same model differ there), else the sensor's.
  var unitName = function (hass, s, id) {
    if (typeof s.name === 'string' && s.name.trim()) return s.name.trim();
    var S = (hass && hass.states) || {}, e = reg(hass)[id], d = e && e.device_id && hass.devices && hass.devices[e.device_id];
    var dn = d && String(d.name_by_user || d.name || '').trim();
    return dn || friendly(S, id) || id;
  };
  window.casoraEnergyUnits = function (hass, role, prefs) {
    var p = prefs !== undefined ? prefs : window.casoraEnergyPrefs(hass);
    var S = (hass && hass.states) || {}, out = [];
    if (role !== 'solar' && role !== 'battery') return out;
    sources(p).forEach(function (s) {
      if (s.type !== role) return;
      var id = ratesOf(s).filter(function (x) { return exists(S, x); })[0];
      if (!id || out.some(function (u) { return u.power === id; })) return;
      var u = { power: id, name: unitName(hass, s, id) };
      if (role === 'battery') {
        u.soc = window.casoraEnergyBatterySoc(hass, id, p);
        u.capacity = typeof s.capacity === 'number' && isFinite(s.capacity) && s.capacity > 0 ? s.capacity : null;
      }
      out.push(u);
    });
    return out;
  };
  // Weighted by usable capacity (HA's optional capacity, kWh) when every battery with a level has one: then the result
  // is the stored energy over the whole storage, as HA itself weights its combined level. Otherwise the plain mean:
  // weighting the known ones and guessing the rest would tilt the level towards them, and the common case – the same
  // model twice, as in #308 – comes out the same either way. A battery without a level (unavailable) is left out.
  window.casoraEnergySocMix = function (list) {
    var have = (list || []).filter(function (u) { return u && typeof u.soc === 'number' && isFinite(u.soc); });
    if (!have.length) return null;
    var byCap = have.every(function (u) { return typeof u.capacity === 'number' && u.capacity > 0; });
    var w = function (u) { return byCap ? u.capacity : 1; };
    var tw = have.reduce(function (a, u) { return a + w(u); }, 0);
    return have.reduce(function (a, u) { return a + u.soc * w(u); }, 0) / tw;
  };
})();

// ── Is this entity a plant? ──────────────────────────────────────────────────
// Plant Monitor (HACS, domain plant) has plant.*; Pflanzenmonitor Plus has one status sensor per plant
// instead (platform pflanzenmonitor_plus, translation_key status) with the same state (ok/problem) and
// attributes (problems, <m>_status, species). The single definition: the dashboard (casora-core.js,
// templates, popups) and the Studio (loads this file) ask this one. hass is optional (default: the one
// on <home-assistant>). Python counterpart: ki.py is_plant (dev/unit/plant_plus_test.py compares them).
// Callers that may run before this file has loaded fall back to plant.* only.
window.CASORA_PLANT_PLUS = 'pflanzenmonitor_plus';
window.casoraIsPlant = window.casoraIsPlant || function (hass, id) {
  id = String(id || '');
  if (id.indexOf('plant.') === 0) return true;
  if (id.indexOf('sensor.') !== 0) return false;
  if (!hass) { try { var ha = document.querySelector('home-assistant'); hass = ha && ha.hass; } catch (e) { hass = null; } }
  var e = hass && hass.entities && hass.entities[id];
  return !!e && e.platform === window.CASORA_PLANT_PLUS && e.translation_key === 'status';
};

(function () {
  if (window.casoraDevice) return;

  function reg(hass) { return (hass && hass.entities) || {}; }
  function devs(hass) { return (hass && hass.devices) || {}; }
  function dc(hass, eid) {
    var s = hass && hass.states && hass.states[eid];
    return s && s.attributes ? s.attributes.device_class : undefined;
  }
  function isPlant(hass, id) { return window.casoraIsPlant(hass, id); }

  // Device of an entity (or the device id itself).
  function deviceOf(hass, anchor) {
    if (!anchor) return null;
    if (devs(hass)[anchor]) return anchor;
    var e = reg(hass)[anchor];
    return (e && e.device_id) || null;
  }

  // Device ids: the device itself and every one hanging off it via via_device.
  function family(hass, devId) {
    var out = [devId], D = devs(hass);
    Object.keys(D).forEach(function (id) {
      if (D[id] && D[id].via_device_id === devId) out.push(id);
    });
    return out;
  }

  // Entity ids of a device: the shared index (casoraDeviceEntities above), a scan when this block runs alone (unit tests).
  var devIds = function (R, d) {
    return window.casoraDeviceEntities ? window.casoraDeviceEntities(R, d)
      : Object.keys(R).filter(function (x) { return R[x] && R[x].device_id === d; }).sort();
  };
  // Every entity of the device (with sub-devices), in a stable order.
  function entities(hass, anchor, opts) {
    var devId = deviceOf(hass, anchor);
    if (!devId) return [];
    var ids = (opts && opts.children === false) ? [devId] : family(hass, devId);
    if (opts && opts.siblings) siblings(hass, devId).forEach(function (id) { ids = ids.concat(family(hass, id)); });
    var R = reg(hass);
    var own = ids.length === 1 ? devIds(R, ids[0])
      : [].concat.apply([], ids.map(function (d) { return devIds(R, d); })).sort();
    return own.filter(function (eid) {
      var e = R[eid];
      return e && !e.hidden;
    }).map(function (eid) {
      var e = R[eid];
      return { entity_id: eid, key: e.translation_key || null, domain: eid.split('.')[0],
               device_id: e.device_id, dc: dc(hass, eid), category: e.entity_category || null };
    });
  }

  // First entity with one of the keys (optionally only in one domain).
  function pick(list, spec) {
    var keys = [].concat(spec.keys || []);
    for (var k = 0; k < keys.length; k++) {
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (e.key === keys[k] && (!spec.domain || e.domain === spec.domain)) return e.entity_id;
      }
    }
    if (spec.dc) {
      for (var j = 0; j < list.length; j++) {
        var x = list[j];
        if (x.dc === spec.dc && (!spec.domain || x.domain === spec.domain) && !x.category) return x.entity_id;
      }
    }
    return null;
  }

  // Several fields at once: spec = {field: {keys:[…], domain:'sensor', all:true}}
  function map(hass, anchor, spec, opts) {
    var list = entities(hass, anchor, opts);
    var out = {};
    Object.keys(spec).forEach(function (name) {
      var s = spec[name];
      if (s.all) {
        var keys = [].concat(s.keys || []);
        out[name] = list.filter(function (e) {
          return keys.indexOf(e.key) >= 0 && (!s.domain || e.domain === s.domain);
        }).map(function (e) { return e.entity_id; });
      } else {
        out[name] = pick(list, s);
      }
    });
    return out;
  }

  // Smart plug of a device: a device of its own in the same area whose name starts
  // with the device name („Drucker“ → „Drucker Steckdose“) and that switches and measures.
  function companionPlug(hass, anchor) {
    var devId = deviceOf(hass, anchor);
    var D = devs(hass);
    var me = devId && D[devId];
    if (!me) return null;
    var myName = String(me.name_by_user || me.name || '').trim().toLowerCase();
    if (!myName) return null;
    var fam = family(hass, devId);
    var cands = Object.keys(D).filter(function (id) {
      var d = D[id];
      if (!d || fam.indexOf(id) >= 0) return false;
      if (me.area_id && d.area_id && d.area_id !== me.area_id) return false;
      var n = String(d.name_by_user || d.name || '').trim().toLowerCase();
      // „Drucker Steckdose“ for „Drucker“ – or the other way round „Sauger“ for „Sauger Modell …“.
      return n !== myName && (n.indexOf(myName) === 0 || (n.length >= 4 && myName.indexOf(n + ' ') === 0));
    });
    for (var c = 0; c < cands.length; c++) {
      var list = entities(hass, cands[c], { children: false });
      var sw = list.filter(function (e) { return e.domain === 'switch' && !e.category; })[0];
      var power = pick(list, { dc: 'power', domain: 'sensor' });
      // A smart plug measures – otherwise it is e.g. the robot vacuum's dock.
      if (power) {
        return {
          device_id: cands[c],
          switch: sw ? sw.entity_id : null,
          power: power,
          voltage: pick(list, { dc: 'voltage', domain: 'sensor' }),
          current: pick(list, { dc: 'current', domain: 'sensor' }),
          // Total meter: the energy sensor without a suffix like _today/_month.
          energy: (list.filter(function (e) {
            return e.dc === 'energy' && e.domain === 'sensor' && !/_(today|yesterday|month|week|year)$/.test(e.entity_id);
          })[0] || {}).entity_id || null,
        };
      }
    }
    return null;
  }

  // Devices of the same maker in the same area whose name starts with the device
  // name (dock „Sauger Dock“ for the robot „Sauger“).
  function siblings(hass, anchor) {
    var devId = deviceOf(hass, anchor), D = devs(hass), me = devId && D[devId];
    if (!me) return [];
    var myName = String(me.name_by_user || me.name || '').trim().toLowerCase();
    return Object.keys(D).filter(function (id) {
      var d = D[id];
      if (!d || id === devId || d.manufacturer !== me.manufacturer) return false;
      if (me.area_id && d.area_id && d.area_id !== me.area_id) return false;
      var n = String(d.name_by_user || d.name || '').trim().toLowerCase();
      return myName && n.indexOf(myName + ' ') === 0;
    });
  }

  // First entity of an integration with this key – for devices the house has only
  // once (solar battery …). Cached per registry version.
  var keyCache = { reg: null, map: {} };
  var DISTINCT = { anker_solix: 'charging_status_desc' };
  function byKey(hass, platform, key, domain) {
    var R = reg(hass);
    if (keyCache.reg !== R) keyCache = { reg: R, map: {} };
    var ck = platform + '|' + key + '|' + (domain || '');
    if (!(ck in keyCache.map)) {
      var S = (hass && hass.states) || {};
      var ok = function (eid, e) {
        return e && e.translation_key === key && (!domain || eid.indexOf(domain + '.') === 0) && S[eid] && !e.hidden;
      };
      var hit = Object.keys(R).filter(function (eid) {
        return ok(eid, R[eid]) && (!platform || R[eid].platform === platform);
      }).sort()[0] || null;
      // Platform does not match (renamed, test HA …): find the device by a unique key
      // of the integration and search only there – „temperature“ and the like exist
      // on many devices otherwise.
      if (!hit && platform && DISTINCT[platform]) {
        var anchor = Object.keys(R).filter(function (eid) {
          return R[eid] && R[eid].device_id && R[eid].translation_key === DISTINCT[platform] && S[eid];
        }).sort()[0];
        var dev = anchor && R[anchor].device_id;
        if (dev) hit = Object.keys(R).filter(function (eid) { return R[eid].device_id === dev && ok(eid, R[eid]); }).sort()[0] || null;
      }
      keyCache.map[ck] = hit;
    }
    return keyCache.map[ck];
  }

  // ── Waste (Waste Collection Schedule or similar) ───────────────────────────
  // Bin sensors and the waste calendar are detected; own settings from the card variables
  // (trash_*) or CASORA_SETTINGS.waste win.
  // [pattern, colour, Soft key, Soft fallback colour]. In the Soft look the colour comes from
  // --casora-waste-<key> (theme_weich.yaml, 05.10.2026), as in the popup; residual waste is
  // opaque instead of half transparent, and on pickup day the tile got a grey icon on a grey
  // circle. Hazardous waste has its own colour (red) only in the Soft look; otherwise nothing
  // changes (colour null = orange, calendar match by name).
  // Dutch names (#218): GFT (groente-, fruit- en tuinafval), PMD (plastic, metaal en drankenkartons), grofvuil,
  // huisvuil. "karton" only as a word of its own or in "Altkarton": the drink cartons of PMD ("drankenkartons")
  // are packaging, not paper – as a part of any word the PMD pickup in the waste calendar counted for the paper bin.
  var WASTE_KINDS = [
    [/bio|organ|kompost|green waste|gft|groente|tuinafval|groenafval/i, '#30D158', 'bio', '#6AAE78'],
    [/papier|paper|pappe|(?:^|[^a-z])karton|altkarton|cardboard/i, '#0A84FF', 'paper', '#5B8FC9'],
    [/wertstoff|gelb|plastik|plastic|verpack|verpakking|recycl|pmd|pbd|drankenkarton|drankkarton/i, '#FFCC00', 'yellow', '#E8B04A'],
    [/glas|glass/i, '#00C3D0', 'glass', '#4E9E95'],
    [/sperr|bulky|grofvuil|grof afval/i, null, 'bulky', '#DE8A4E'],
    [/problem|schadstoff|sonderm|gift|hazard|chemisch/i, null, 'hazard', '#D35A4E'],
    [/rest|residual|general|haus|black|huisvuil/i, '#8E8E93', 'rest', '#8F7E6D'],
  ];
  // The Bin types the Waste tile and the Waste calendar check share.
  // Own bin types (Studio): rows like WASTE_KINDS plus [icon], checked first. A CSS colour (accent ids are CSS values).
  function escRe(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function binTypeRows() {
    var ownList = settings('bin_types').list;
    // Stored colour and icon go into style attributes and icon names: only a plain CSS colour (hex, a name, or
    // rgb/hsl/var/color-mix … of those, no url(), escape or !important) and a set:name icon are taken.
    var COLOR_FN = /^(var|rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)$/i;
    var ownColor = function (c) {
      if (typeof c !== 'string') return null;
      c = c.trim();
      if (!c || c.length > 200 || !/^[#a-z0-9(),.%\s\/-]+$/i.test(c)) return null;
      var fns = c.match(/[a-z-]+(?=\s*\()/gi) || [];
      if ((c.match(/\(/g) || []).length !== fns.length || fns.some(function (f) { return !COLOR_FN.test(f); })) return null;
      return c;
    };
    var ownIcon = function (i) { return typeof i === 'string' && /^[a-z0-9_-]+:[a-z0-9_-]+$/i.test(i.trim()) ? i.trim() : null; };
    var ownRows = (Array.isArray(ownList) ? ownList : []).map(function (e) {
      var words = e && e.words;
      var w = (Array.isArray(words) ? words : []).map(function (x) { return String(x).trim(); }).filter(Boolean);
      var c = ownColor(e && e.color);
      return w.length ? [new RegExp(w.map(escRe).join('|'), 'i'), c, 'own', c || '#DE8A4E', ownIcon(e.icon)] : null;
    }).filter(Boolean);
    return ownRows.concat(WASTE_KINDS);
  }
  function binTypeOf(rows, label, id) {
    label = String(label || '');
    id = String(id || '');
    return rows.filter(function (kind) { return kind[0].test(label) || (id && kind[0].test(id)); })[0] || null;
  }
  window.casoraWasteContent = function (titles) {
    var list = Array.isArray(titles) ? titles : [], rows = binTypeRows();
    return list.length >= 3 && list.filter(function (title) { return !!binTypeOf(rows, title); }).length * 2 > list.length;
  };
  // casora-calendar-window:start
  // The default calendar fetch window, anchored to the Display zone rather than the device zone or popup month.
  window.casoraCalendarWindow = function (hass, now, month) {
    var wall = window.casoraWall(now || new Date(), hass);
    var y = wall.year, m = wall.month, d = wall.day;
    // K.month is a browser-local month cursor; its middle stays in the same month in every time zone.
    var monthWall = month ? window.casoraWall(new Date(month.getTime() + 14 * 86400000), hass) : wall;
    var my = monthWall.year, mm = monthWall.month;
    var monday = function (stamp) { return (new Date(stamp).getUTCDay() + 6) % 7; };
    var grid = Date.UTC(my, mm - 1, 1) - monday(Date.UTC(my, mm - 1, 1)) * 86400000;
    var week = Date.UTC(y, m - 1, d) - monday(Date.UTC(y, m - 1, d)) * 86400000;
    var start = new Date(Math.min(grid, week)).toISOString().slice(0, 10);
    var end = new Date(Math.max(grid + 42 * 86400000, Date.UTC(y, m - 1, d + 32))).toISOString().slice(0, 10);
    var s = window.casoraDayStart(start, hass);
    var e = window.casoraDayStart(end, hass);
    return { s: new Date(s), e: new Date(e) };
  };
  // casora-calendar-window:end
  // casora-calendar-store:start
  // The one calendar store: Home Assistant's calendar subscription (calendar/event/subscribe) per calendar and window.
  // It pushes the events at once and at every change; a push without a list is an error and keeps the last events (as the
  // first push it answers with no events). A subscribe that fails is tried again after a short delay.
  // A view reads the promise of the current events; every push fires casora-calendar-changed on window. A connection
  // that came back lost its subscriptions: the store starts empty and the views read again. The window of the Display
  // zone moves at midnight: the new subscription is open before the ones not read today are closed. Per calendar only the
  // latest few windows stay subscribed (the popup browses months).
  var calendarStore = {}, calendarConn = null, CALENDAR_KEEP = 4;
  window.casoraCalendarRev = 0;
  var calendarTell = function () { window.dispatchEvent(new CustomEvent('casora-calendar-changed')); };
  var calendarOpen = function (hass, entity, span, e) {
    e.events = null;
    e.ask = new Promise(function (res, rej) { e.first = { res: res, rej: rej }; });
    e.ask.catch(function () {});
    Promise.resolve(hass.connection.subscribeMessage(function (msg) {
      var list = msg && msg.events;
      var failed = !Array.isArray(list);
      if (failed) { if (e.events) return; list = []; }
      // The views read the REST shape ({ dateTime } or { date }); the subscription sends strings and all_day.
      var rows = list.map(function (ev) {
        var key = ev.all_day ? 'date' : 'dateTime', start = {}, end = {};
        start[key] = ev.start; end[key] = ev.end;
        return Object.assign({}, ev, { start: start, end: end });
      });
      if (failed) rows.failed = true;   // an error as the first push: no events, not an empty calendar
      // The first push answers the promise the views already hold; a later one is a new answer (rev: the views' key).
      // After a failed subscribe the views hold the rejected promise: the rev makes them read again.
      if (e.events) e.ask = Promise.resolve(rows); else e.first.res(rows);
      if (e.events || e.fails) { e.fails = 0; window.casoraCalendarRev++; }
      e.events = rows; calendarTell();
    }, { type: 'calendar/event/subscribe', entity_id: entity, start: span.s.toISOString(), end: span.e.toISOString() }, { resubscribe: false })).then(function (unsub) {
      if (calendarStore[e.key] !== e) return unsub();
      e.unsub = unsub; calendarTrim(hass, entity);
    }, function (err) {
      e.first.rej(err); calendarTrim(hass, entity);
      // Again after 5 s, 15 s, then every minute, while the window is still wanted.
      e.fails = (e.fails || 0) + 1;
      if (calendarStore[e.key] === e) setTimeout(function () { if (calendarStore[e.key] === e) calendarOpen(hass, entity, span, e); }, e.fails > 2 ? 60000 : e.fails > 1 ? 15000 : 5000);
    });
  };
  // Closes the windows not read today and, per calendar, all but the latest few (a failed one has no subscription to close).
  var calendarTrim = function (hass, entity) {
    var today = window.casoraDayStart(Date.now(), hass, 0);
    var mine = Object.keys(calendarStore).filter(function (k) { return calendarStore[k].entity === entity; })
      .sort(function (a, b) { return calendarStore[b].seen - calendarStore[a].seen; });
    Object.keys(calendarStore).forEach(function (k) {
      var x = calendarStore[k];
      if (x.seen >= today && (x.entity !== entity || mine.indexOf(k) < CALENDAR_KEEP)) return;
      if (x.unsub) Promise.resolve(x.unsub()).catch(function () {});
      delete calendarStore[k];
    });
  };
  window.casoraCalendarEvents = function (hass, entity, span) {
    var key = entity + '|' + +span.s + '|' + +span.e, e = calendarStore[key] || (calendarStore[key] = { key: key, entity: entity });
    if (calendarConn !== hass.connection) hass.connection.addEventListener('ready', function () { calendarStore = {}; window.casoraCalendarRev++; calendarTell(); });
    calendarConn = hass.connection;
    // A calendar Home Assistant had not loaded yet (not found) heals through the retry in calendarOpen.
    if (!e.ask) calendarOpen(hass, entity, span, e);
    e.seen = Date.now();
    return e.ask;
  };
  // casora-calendar-store:end
  function wasteWindowKey(span) { return span.s.toISOString() + '|' + span.e.toISOString(); }
  // The verdict is kept with the window it was judged for, and only the normal Display-zone window counts.
  window.casoraWasteJudge = function (hass, id, events, span) {
    var normal = window.casoraCalendarWindow(hass);
    if (!span || +span.s !== +normal.s || +span.e !== +normal.e) return false;
    var key = wasteWindowKey(normal);
    var verdicts = window._casoraWasteCals = window._casoraWasteCals || {};
    var waste = window.casoraWasteContent((events || []).map(function (ev) { return ev.summary || ''; }));
    var changed = !verdicts[id] || verdicts[id].key !== key || verdicts[id].waste !== waste;
    verdicts[id] = { key: key, waste: waste };
    return changed;
  };
  // The events come from the calendar store, so the greeting redrawing often asks Home Assistant once per window.
  window.casoraWasteScan = function (hass, ids) {
    if (!hass || !hass.connection) return Promise.resolve(false);
    var span = window.casoraCalendarWindow(hass);
    var work = (ids || []).filter(Boolean).map(function (id) {
      return window.casoraCalendarEvents(hass, id, span).then(function (events) {
        return events.failed ? false : window.casoraWasteJudge(hass, id, events, span);
      }, function () {
        return false; // Keep the last verdict after a failed fetch.
      });
    });
    return Promise.all(work).then(function (results) {
      var changed = results.some(Boolean);
      if (changed && window.casoraKickAll) window.casoraKickAll('calendar');
      return changed;
    });
  };
  var WASTE_WORDS = [
    [/gr(ü|ue)n|green/i, '#30D158'], [/blau|blue/i, '#0A84FF'], [/braun|brown/i, '#8F7E6D'],
    [/schwarz|grau|black|gr[ae]y/i, '#8E8E93'], [/rot\b|rote|red/i, '#FF453A'],
  ];
  // Pickup date as attribute key or value (WCS: {'2026-11-12': 'Bio'}), as in wasteDates.
  var WASTE_DAY = /^\d{4}-\d{2}-\d{2}$/;
  // Bin name without the place (issue #27): since HA 2026.4 the friendly name is device name plus
  // entity name; WCS names its device after the integration, users often rename it to the place.
  // Up to HA 2026.10 a name the user gave the entity had no device in front, since 2026.11 it has; so the
  // entity's own name (hass.entities, the same on both) is used when the friendly name is just
  // "[device ]name", then the device in front of it goes. Longest prefix first; without a registry only
  // the integration's own device name goes.
  function wasteLabel(hass, eid) {
    var st = hass.states[eid], e = reg(hass)[eid], d = e && e.device_id && devs(hass)[e.device_id];
    var n = String((st && st.attributes && st.attributes.friendly_name) || (e && e.name) || '').trim();
    var pre = [d && d.name_by_user, d && d.name].map(function (p) { return String(p || '').trim(); });
    var own = String((e && e.name) || '').trim(), dn = pre[0] || pre[1];
    if (own && (n === own || (dn && n === dn + ' ' + own))) n = own;
    pre.sort(function (a, b) { return b.length - a.length; }).forEach(function (p) {
      if (p && n.length > p.length && n.toLowerCase().indexOf(p.toLowerCase() + ' ') === 0) n = n.slice(p.length + 1).trim();
    });
    return n.replace(/^waste collection schedule\s+(?=\S)/i, '') || eid.split('.')[1];
  }
  // Days from today ('YYYY-MM-DD', the Home zone's date, see waste()) to a date or a timestamp; null if it is neither.
  // A date is read as it stands; a timestamp (longer than ten characters) first becomes its Home zone date. Plain UTC days.
  function daysUntil(s, today, hass) {
    s = String(s == null ? '' : s);
    if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
    if (s.length > 10) {
      var t = new Date(s);
      if (isNaN(t)) return null;
      var w = window.casoraHomeWall(t, hass);
      s = w.year + '-' + String(w.month).padStart(2, '0') + '-' + String(w.day).padStart(2, '0');
    }
    var d = ymdMs(s);
    return isNaN(d) ? null : Math.round((d - ymdMs(today)) / 86400000);
  }
  // A countdown as a plain number of days. Template sensors report a sentinel for "no pickup known" (99, 999, -1;
  // #218): negative, all nines or more than a year away is no countdown (NaN), so no date is made up from it.
  function wasteCountdown(v) {
    var n = parseInt(v, 10);
    return isNaN(n) || n < 0 || n > 366 || /^9{2,}$/.test(String(n)) ? NaN : n;
  }
  function waste(hass, variables) {
    var V = variables || {};
    var cfg = settings('waste');
    var S = (hass && hass.states) || {};
    var named = V.trash_sensors || cfg.sensors || null;   // {entity_id: label} or [entity_id]
    var ids = named ? (Array.isArray(named) ? named : Object.keys(named))
      : Object.keys(S).filter(function (eid) { return eid.indexOf('sensor.') === 0 && wasteSource(hass, eid, cfg); }).sort();
    var weich = !!(window._casoraSoft && window._casoraSoft());
    // Today in the Home zone: the one date every waste reader counts from (W.today).
    var hw = window.casoraHomeWall(new Date(), hass);
    var today = hw.year + '-' + String(hw.month).padStart(2, '0') + '-' + String(hw.day).padStart(2, '0');
    // A configured calendar that is gone (renamed, removed) falls back to the detected one; it only
    // stays when nothing else is found, so the tile can still say the source is unreachable.
    // Only the Studio preview (_casora_calendar_draft) reads the draft waste calendar, even when it is empty.
    var calGiven = V._casora_calendar_draft === true ? V.trash_calendar || null : V.trash_calendar || cfg.calendar || null;
    var calendar = (calGiven && S[calGiven] ? calGiven : null) || Object.keys(S).filter(function (eid) {
      return eid.indexOf('calendar.') === 0 && isWasteCalendar(hass, eid, null);
    }).sort()[0] || calGiven;
    // Calendar only, no bin sensors (issue #27): one bin per event title from the preloaded
    // waste calendar, countdown from its next event. Ids are synthetic (no HA state behind them).
    var fromCal = {};
    var TC = window._casoraTrashCal;
    if (!named && !ids.filter(function (id) { return S[id]; }).length && calendar && TC && TC.id === calendar && Array.isArray(TC.ev)) {
      TC.ev.forEach(function (e) {
        var lab = String((e && e.summary) || '').trim(), st0 = e && e.start && (e.start.date || e.start.dateTime);
        var n = st0 ? daysUntil(st0, today, hass) : null;
        if (!lab || n == null || n < 0) return;
        var id = calendar + '#' + lab.toLowerCase();
        if (!fromCal[id] || n < fromCal[id].days) fromCal[id] = { label: lab, days: n };
      });
      ids = Object.keys(fromCal).sort();
    }
    var binRows = binTypeRows();
    var bins = ids.filter(function (id) { return S[id] || fromCal[id]; }).map(function (id) {
      var label = (named && !Array.isArray(named) && named[id]) || (fromCal[id] ? fromCal[id].label : wasteLabel(hass, id));
      var kind = binTypeOf(binRows, label, id);
      // No known kind: a colour word in the name (green, blue …) gives the colour (issue #27).
      var word = !kind && WASTE_WORDS.filter(function (w) { return w[0].test(label); })[0];
      var color = kind && kind[1] ? kind[1] : word ? word[1] : '#FF9F0A';
      var st = S[id] || { state: String(fromCal[id].days), attributes: {} };
      // A date as state is a date, not a number of days (parseInt would give the year).
      var stDays = daysUntil(st.state, today, hass);
      // The pickup date wins over the countdown (02.11.2026: tile and popup head said „Bio in 2 T.“ while the
      // bins list said „Restmüll · Heute“ – the countdown had already moved on on pickup day, or was stale).
      // Dates: an ISO date as state and the nearest date from today among the date attributes, as the popup
      // lists them (wasteDates). Attributes only when those dates are one bin's ({date: type} with one type,
      // or one {type: date}): an overview sensor for every type would otherwise join the next pickup of the
      // real bin. The countdown (state number, daysTo) only without a date from today on.
      // A calendar bin's days are counted from its event: no sensor countdown, so no sentinel to sort out.
      var days = fromCal[id] ? fromCal[id].days : stDays != null && stDays >= 0 ? stDays : NaN;
      if (!fromCal[id]) {
        var a1 = st.attributes || {}, near = NaN, kinds = {};
        Object.keys(a1).forEach(function (k) {
          var byKey = WASTE_DAY.test(k), n1 = byKey ? daysUntil(k, today, hass) : typeof a1[k] === 'string' && WASTE_DAY.test(a1[k]) ? daysUntil(a1[k], today, hass) : null;
          if (n1 == null || n1 < 0) return;
          kinds[byKey ? String(a1[k]).trim().toLowerCase() : k] = 1;
          if (isNaN(near) || n1 < near) near = n1;
        });
        if (Object.keys(kinds).length === 1 && (isNaN(days) || near < days)) days = near;
      }
      if (isNaN(days) && stDays == null) days = wasteCountdown(st.state);
      if (isNaN(days)) days = wasteCountdown(st.attributes && st.attributes.daysTo);
      var r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
      var tint = !/^#[0-9a-f]{6}$/i.test(color) ? 'color-mix(in srgb, ' + color + ' 25%, transparent)' : 'rgba(' + r + ',' + g + ',' + b + ',0.25)';
      if (weich && !word) {
        color = 'var(--casora-waste-' + (kind ? kind[2] : 'other') + ', ' + (kind ? kind[3] : '#DE8A4E') + ')';
        // Tile on pickup day: full bin circle with a light glyph like the Soft glyphs
        // (casora_trash sets --casora-icon-off-ink to --casora-waste-glyph for it).
        tint = color;
      }
      return {
        id: id, label: label, color: color, tint: tint, icon: (kind && kind[4]) || null,
        // Calendar bins match their own title exactly, so a green bin and green cuttings stay apart.
        re: fromCal[id] ? new RegExp('^' + escRe(label) + '$', 'i')
          : kind && kind[1] ? kind[0] : new RegExp(escRe(label), 'i'),
        days: isNaN(days) ? null : days, cal: !!fromCal[id],
      };
    });
    var months = V.trash_duty_months || cfg.duty_months || null;
    if (Array.isArray(months) && !months.length) months = null;
    var dutyEnt = V.trash_duty_entity || cfg.duty_entity || null;
    // Duty: null = no duty roster (tile always active), otherwise true/false.
    var duty = null;
    if (dutyEnt && S[dutyEnt]) duty = S[dutyEnt].state === 'on';
    // Empty list = roster switched off (set to null above): as without a roster.
    else if (months) duty = months.indexOf(+today.slice(5, 7)) > -1;
    // The tile counts down from the same calendar the popup marks (review 2, fam-22: the calendar showed Bio and
    // Restmüll on Monday, the tile only „Bio“): an earlier date of a bin in the waste calendar wins over its sensor.
    var TCw = window._casoraTrashCal;
    if (calendar && TCw && TCw.id === calendar && Array.isArray(TCw.ev)) bins.forEach(function (b) {
      if (b.cal) return;
      TCw.ev.forEach(function (e) {
        var s0 = e && e.start && (e.start.date || e.start.dateTime);
        if (!s0 || !b.re.test((e && e.summary) || '')) return;
        var n0 = daysUntil(s0, today, hass);
        if (n0 == null || n0 < 0) return;
        if (b.days == null || n0 < b.days) b.days = n0;
      });
    });
    var sorted = bins.filter(function (b) { return b.days != null; }).sort(function (a, b) { return a.days - b.days; });
    var days = sorted.length ? sorted[0].days : null;
    var nextBins = sorted.filter(function (b) { return b.days === days; });
    // Month calendar in the waste popup (Studio → Settings → Home & devices), on unless switched off (false).
    var calPopup = V.trash_calendar_popup != null ? V.trash_calendar_popup : cfg.calendar_popup;
    return {
      bins: bins, calendar: calendar, reminder: V.trash_reminder || cfg.reminder || null,
      today: today, months: months, duty: duty, days: days, calendarPopup: calPopup !== false,
      // The duty comes from the „your turn“ sensor, not from the months (Prüfrunde u08-05: the popup's month bar).
      dutyBySensor: !!(dutyEnt && S[dutyEnt]),
      // icon only when the own bin type sets one (templates test it as "own icon").
      next: nextBins.length ? Object.assign({ label: nextBins.map(function (b) { return b.label; }).join(' + '),
                                first: nextBins[0].label, count: nextBins.length,
                                tint: nextBins[0].tint, color: nextBins[0].color },
                                nextBins[0].icon ? { icon: nextBins[0].icon } : null) : null,
    };
  }

  // Pickup dates per bin from today (as in the waste popup): the sensors' date attributes
  // plus the entries of the waste calendar the tile preloads (_casoraTrashCal).
  // Result: [{ bin, dates: [Date …] }] in the order of W.bins.
  function wasteDates(hass, W) {
    var S = (hass && hass.states) || {};
    if (!W) return [];
    var ISO = /^\d{4}-\d{2}-\d{2}$/;
    var TC = window._casoraTrashCal;
    var cal = (TC && TC.id === W.calendar && Array.isArray(TC.ev)) ? TC.ev : [];
    return W.bins.map(function (b) {
      var a = (S[b.id] && S[b.id].attributes) || {}, set = {};
      Object.keys(a).forEach(function (k) {
        if (ISO.test(k)) set[k] = 1;
        else if (typeof a[k] === 'string' && ISO.test(a[k])) set[a[k]] = 1;
      });
      cal.forEach(function (e) {
        var s = e && e.start && (e.start.date || e.start.dateTime);
        if (s && b.re.test(e.summary || '')) set[String(s).slice(0, 10)] = 1;
      });
      // Dates are UTC midnights of the Home zone's calendar days.
      var dates = Object.keys(set).filter(function (k) { return k >= W.today; })
        .map(function (k) { return new Date(ymdMs(k)); }).filter(function (d) { return !isNaN(d); }).sort(function (x, y) { return x - y; });
      // Only the countdown is known (no date attributes): the date from it.
      if (!dates.length && b.days != null) dates = [new Date(ymdMs(W.today) + b.days * 86400000)];
      return { bin: b, dates: dates };
    });
  }

  // Waste source unreachable (04.10.2026): the waste calendar and/or every bin sensor is
  // unavailable/unknown and there is not a single date (e.g. the collector's server refuses
  // the connection). Then { source: name of the source or null }, otherwise null.
  // If only single sensors are gone but dates are there, everything stays as before.
  function wasteDown(hass, W) {
    var S = (hass && hass.states) || {};
    if (!W || (!W.calendar && !W.bins.length)) return null;
    var bad = function (id) { var s = S[id]; return !s || s.state === 'unavailable' || s.state === 'unknown'; };
    var calDown = !!(W.calendar && bad(W.calendar));
    var binsDown = W.bins.length > 0 && W.bins.every(function (b) { return !b.cal && bad(b.id); });
    if (!calDown && !binsDown) return null;
    // Calendar there but not loaded yet: wait first, no hasty „unreachable“.
    var TC = window._casoraTrashCal;
    if (W.calendar && !calDown && !(TC && TC.id === W.calendar)) return null;
    if (wasteDates(hass, W).some(function (x) { return x.dates.length; })) return null;
    var cs = W.calendar && S[W.calendar];
    var name = cs && cs.attributes && cs.attributes.friendly_name;
    name = name ? String(name).replace(/^waste collection schedule\s*/i, '').trim() : '';
    return { source: name || null };
  }

  // Meter reading of an entity at midnight (from history, once a day per entity).
  // Returns null while the query runs.
  var dayCache = {};
  function dayStart(eid) {
    var d0 = new Date(window.casoraHomeDayStart(Date.now()));   // Home Assistant's midnight: the day its meters and statistics count
    var key = eid + '|' + d0.getTime();
    if (key in dayCache) return dayCache[key];
    dayCache[key] = null;
    var ha = document.querySelector('home-assistant'), hass = ha && ha.hass;
    if (!hass || !hass.callApi) { delete dayCache[key]; return null; }
    // First value of the day (reading at midnight, otherwise the earliest of today).
    hass.callApi('GET', 'history/period/' + d0.toISOString() + '?filter_entity_id=' + eid
      + '&minimal_response&no_attributes')
      .then(function (r) {
        var list = (r && r[0]) || [];
        var n = NaN;
        for (var i = 0; i < list.length && isNaN(n); i++) n = parseFloat(list[i].state);
        dayCache[key] = isNaN(n) ? null : n;
      }).catch(function () { delete dayCache[key]; });
    return null;
  }

  // Sum of the hours the entities were „on“ (last `days` days).
  // From history, kept for 30 min; null while the query runs.
  var onCache = {};
  function onHours(eids, days) {
    eids = (eids || []).filter(Boolean).sort();
    if (!eids.length) return 0;
    var key = eids.join(',') + '|' + days;
    var hit = onCache[key];
    if (hit && Date.now() - hit.ts < 1800000) return hit.v;
    if (hit && hit.busy) return hit.v;
    onCache[key] = { ts: 0, v: hit ? hit.v : null, busy: true };
    var ha = document.querySelector('home-assistant'), hass = ha && ha.hass;
    if (!hass || !hass.callApi) { delete onCache[key]; return null; }
    var start = new Date(Date.now() - days * 86400000), now = Date.now();
    // Always pass end_time: without it HA returns only the first day from start.
    hass.callApi('GET', 'history/period/' + start.toISOString() + '?filter_entity_id=' + eids.join(',')
      + '&end_time=' + encodeURIComponent(new Date(now).toISOString()) + '&minimal_response&no_attributes')
      .then(function (r) {
        var ms = 0;
        (r || []).forEach(function (list) {
          for (var i = 0; i < list.length; i++) {
            if (list[i].state !== 'on') continue;
            var a = Math.max(Date.parse(list[i].last_changed) || start.getTime(), start.getTime());
            var b = i + 1 < list.length ? Date.parse(list[i + 1].last_changed) : now;
            ms += Math.max(0, b - a);
          }
        });
        onCache[key] = { ts: Date.now(), v: Math.round(ms / 360000) / 10 };
      }).catch(function () { delete onCache[key]; });
    return onCache[key].v;
  }

  // Last change off → on of an entity (e.g. a scene's status switch, #11), in ms.
  // last_changed is no good: it jumps on every HA restart. Hence from history (30 days),
  // once per entity; again only when its state changes (live off → on without a query).
  // null while the query runs or when there is no change. done() after loading.
  var lastOnCache = {};
  function lastOn(eid, st, done) {
    if (!eid || !st) return null;
    var hit = lastOnCache[eid], lc = st.last_changed;
    if (hit && hit.lc === lc) return hit.v;
    if (hit && hit.busy) return hit.v;
    if (hit && hit.state === 'off' && st.state === 'on') {
      lastOnCache[eid] = { lc: lc, state: 'on', v: Date.parse(lc) || hit.v };
      return lastOnCache[eid].v;
    }
    /* Switched off or restart (on → on with a new last_changed): the known value stays, no query. */
    if (hit && (st.state !== 'on' || hit.state === 'on')) { hit.lc = lc; hit.state = st.state; return hit.v; }
    var ha = document.querySelector('home-assistant'), hass = ha && ha.hass;
    if (!hass || !hass.callApi) return hit ? hit.v : null;
    var keep = hit ? hit.v : null;
    lastOnCache[eid] = { lc: lc, state: st.state, v: keep, busy: true };
    var start = new Date(Date.now() - 30 * 86400000);
    // Always pass end_time: without it HA returns only the first day from start (so nothing of the last 29 days).
    hass.callApi('GET', 'history/period/' + start.toISOString() + '?filter_entity_id=' + eid
      + '&end_time=' + encodeURIComponent(new Date().toISOString()) + '&minimal_response&no_attributes')
      .then(function (r) {
        var list = (r && r[0]) || [], v = null;
        for (var i = list.length - 1; i > 0 && v == null; i--) {
          if (list[i].state === 'on' && list[i - 1].state === 'off') v = Date.parse(list[i].last_changed) || null;
        }
        lastOnCache[eid] = { lc: lc, state: st.state, v: v != null ? v : keep };
        if (typeof done === 'function') { try { done(); } catch (e) { /* ignore */ } }
      }).catch(function () { lastOnCache[eid] = { lc: lc, state: st.state, v: keep }; });
    return keep;
  }

  // Service for AI buttons: the user's own script (old Casora packages), otherwise
  // Casora's service from the integration (ki.py).
  var KI_SVC = {
    casora_update_ki_pruefen: 'update_pruefen', casora_update_ki_bestaetigen: 'update_bestaetigen',
    casora_heizungs_coach: 'heizungs_coach', casora_energie_coach: 'energie_coach', casora_lueftungs_coach: 'lueftungs_coach',
    casora_rezept_neu: 'rezept_neu', casora_rezept_auf_liste: 'rezept_auf_liste',
    casora_kamera_beschreiben: 'kamera_beschreiben', casora_pflanzen_doktor: 'pflanzen_doktor',
    casora_aquarium_doktor: 'aquarium_doktor', casora_ebike_check: 'ebike_check',
  };
  window.casoraSvc = function (script, data) {
    var ha = document.querySelector('home-assistant'), S = (ha && ha.hass && ha.hass.states) || {};
    if (S['script.' + script] || !KI_SVC[script]) return { domain: 'script', service: script, data: data || {} };
    return { domain: 'casora', service: KI_SVC[script], data: data || {} };
  };

  // First entity with this translation_key (for integrations that exist only once).
  function keyAny(hass, key, domain) {
    var R = reg(hass), S = (hass && hass.states) || {};
    return Object.keys(R).filter(function (eid) {
      return R[eid] && R[eid].translation_key === key && S[eid] && (!domain || eid.indexOf(domain + '.') === 0);
    }).sort()[0] || null;
  }

  // The user's own settings (Studio → „Persönliches“, formerly /config/www/casora/einstellungen.js).
  function settings(key) {
    var all = window.CASORA_SETTINGS || {};
    return key ? (all[key] || {}) : all;
  }
  window.casoraSettings = settings;
  // #194: the step of the quieter/louder keys (Studio › Settings › Home & devices › Music and players): 1, 2, 5 or 10 %
  // as a fraction. null = not set: each key keeps its own step (quick menu: the player's volume_up/down, older popup 5 %).
  window.casoraVolumeStep = function () {
    var v = Number(settings('media').volume_step);
    return [1, 2, 5, 10].indexOf(v) >= 0 ? v / 100 : null;
  };

  // ── Network: routers, access points, switches, WLANs, latency (27.09.2026) ────
  // Maker-neutral (UniFi, FRITZ!Box, TP-Link, ASUS, Netgear, MikroTik,
  // OpenWrt …): devices from network integrations or network makers, the
  // roles per entity from translation_key, device class, unit and name.
  // Result shaped like the popup variables network_devices / wlan_entities /
  // latency_entities – fixed variables in the dashboard still win.
  var NET_PLATFORM = /^(unifi|udr7|fritz|tplink_omada|tplink_deco|tplink_router|asuswrt|netgear|mikrotik|luci|openwrt|ubus|keenetic_ndms2|synology_srm|huawei_lte|vodafone_station|freebox|bbox|sfr_box|eero|linksys_smart|zyxel|draytek|glinet|omada)$/;
  // Synology is no network maker (#98): its routers come in through synology_srm, a NAS (synology_dsm) is no
  // router. Storage and server integrations never make a network device, whatever the maker.
  var NET_MAKER = /ubiquiti|\bavm\b|fritz|tp-?link|netgear|asus|mikrotik|linksys|zyxel|draytek|eero|gl\.?inet|keenetic|huawei|openwrt/i;
  var NET_NOT = /^(synology_dsm|qnap|truenas|unraid|proxmoxve|hassio)$/;
  // Model or name of network gear (for devices that only Pulse watches; plugs of the same makers are not).
  // udr7 (UniFi Dream Router 7 integration, #226): entities of a tracked client (its own device, by MAC) are no
  // network device; rule switches (firewall, routes …) sit on the router and may say "Gast" or "WLAN" in their name.
  var UDR_CLIENT = /^client(_|$)/;
  var NET_GEAR = /router|gateway|switch|access.?point|repeater|mesh|\bap\b|fritz!?box|\b(xmg|xgs|xs|gs|sg|usw|eap|tl-sg|tl-sx)-?\d{3,}/i;
  var NET_ROLE = {
    // The device's own state. Pulse's status sensor (translation_key "status" too) is no device state (#98).
    state: function (x) { return x.domain === 'sensor' && x.platform !== 'pulse' && /^(device_state|device_status|status|wan_status|connection_status)$/.test(x.key || ''); },
    pulse: function (x) { return x.platform === 'pulse' && x.key === 'status'; },
    online: function (x) { return x.domain === 'binary_sensor' && x.dc === 'connectivity'; },
    // Part counters (per radio, LAN only, VPN, guests: udr7) are not the device's clients (#226).
    clients: function (x) { return x.domain === 'sensor' && x.key !== 'wlan_clients' && !/^(radio|lan|vpn|guest)_clients$/.test(x.key || '') && /(^|_)(device_clients|connected_clients|clients|client_count|connected_devices|devices_online|gerate_online|geraete_online)$/.test(x.key || x.entity_id); },
    cpu: function (x) { return x.domain === 'sensor' && x.dc !== 'temperature' && /cpu|prozessor/.test(x.key || x.entity_id) && x.unit === '%'; },
    mem: function (x) { return x.domain === 'sensor' && /mem|(^|[._])ram(_|$)|speicher/.test(x.key || x.entity_id) && x.unit === '%'; },
    temp: function (x) { return x.domain === 'sensor' && x.dc === 'temperature'; },
    uptime: function (x) { return x.domain === 'sensor' && (x.dc === 'timestamp' || x.dc === 'uptime') && (x.key === 'started' || /uptime|betriebszeit|boot|last_restart/.test((x.key || '') + ' ' + x.entity_id)) && !/connection|wan/.test((x.key || '') + ' ' + x.entity_id); },
    // A PoE power cycle button (device class restart too) restarts what hangs on the port, not the device (#226).
    restart: function (x) { return x.domain === 'button' && !/power_cycle|(^|_)poe(_|$)/.test((x.key || '') + ' ' + x.entity_id) && (x.dc === 'restart' || /reboot|restart|neu_?start/.test((x.key || '') + ' ' + x.entity_id)); },
    // update entity, or a firmware binary_sensor with device class update (FRITZ!Portal over MQTT).
    update: function (x) { return x.domain === 'update' || (x.domain === 'binary_sensor' && x.dc === 'update'); },
    wlan: function (x) { return x.domain === 'switch' && (x.platform === 'udr7' ? x.key === 'wlan' : x.key === 'wlan_control' || /wi_?fi|wlan|ssid|guest|gast/.test((x.key || '') + ' ' + x.entity_id)); },
    wlanClients: function (x) { return x.domain === 'sensor' && x.key === 'wlan_clients'; },
    latency: function (x) { return x.domain === 'sensor' && !/speedtest/.test(x.entity_id) && (x.key === 'wan_latency' || (/latency|latenz|ping/.test(x.entity_id) && (x.dc === 'duration' || x.unit === 'ms'))); },
  };
  function network(hass) {
    var R = reg(hass), D = devs(hass), S = (hass && hass.states) || {};
    var byDev = {}, netDev = {}, notDev = {};
    Object.keys(R).forEach(function (eid) {
      var e = R[eid], st = S[eid];
      if (!e || !e.device_id || e.hidden || !st) return;
      var d = D[e.device_id];
      if (NET_NOT.test(e.platform || '')) { notDev[e.device_id] = true; return; }
      if (!d || !(NET_PLATFORM.test(e.platform || '') || NET_MAKER.test(d.manufacturer || ''))) return;
      if (e.platform === 'udr7' && UDR_CLIENT.test(e.translation_key || '')) return;
      if (NET_PLATFORM.test(e.platform || '')) (netDev[e.device_id] = true);
      (byDev[e.device_id] = byDev[e.device_id] || []).push({
        entity_id: eid, key: e.translation_key || null, domain: eid.split('.')[0], platform: e.platform || null,
        dc: st.attributes.device_class, unit: st.attributes.unit_of_measurement,
        name: String(st.attributes.friendly_name || ''), state: st.state, ssid: st.attributes.ssid,
      });
    });
    var out = { devices: [], wlans: [], latency: [] };
    Object.keys(byDev).sort(function (a, b) {
      return String(D[a].name_by_user || D[a].name).localeCompare(String(D[b].name_by_user || D[b].name));
    }).forEach(function (devId) {
      if (notDev[devId]) return;
      var list = byDev[devId].sort(function (a, b) { return a.entity_id < b.entity_id ? -1 : 1; });
      var dev = D[devId], label = String(dev.name_by_user || dev.name || '');
      // First entity of a role; with `prefer` the one with such a translation_key wins (the device's own value).
      var first = function (role, prefer) {
        var hits = list.filter(NET_ROLE[role]);
        var hit = (prefer && hits.filter(function (x) { return prefer.test(x.key || ''); })[0]) || hits[0];
        return hit ? hit.entity_id : null;
      };
      var online = first('online', /^online$/), clients = first('clients', /^(device_clients|connected_clients)$/);
      var lat = list.filter(NET_ROLE.latency);
      lat.forEach(function (x) {
        var n = x.name.replace(label, '').replace(/\b(wan|latency|latenz|ping)\b/gi, '').replace(/\s+/g, ' ').replace(/^[\s:–-]+|[\s:–-]+$/g, '');
        out.latency.push([x.entity_id, n || label]);
      });
      // A WLAN as a device of its own (UniFi) – or WLAN switches on the router (FRITZ!Box, TP-Link …).
      // Orphaned entries (unavailable) are no WLAN – a switched-off one is off.
      // A device found by its maker only needs an internet connection of its own (FRITZ!Portal over MQTT).
      var router = netDev[devId] || !!online;
      var wl = list.filter(function (x) { return NET_ROLE.wlan(x) && (router || x.key === 'wlan_control') && x.state !== 'unavailable'; }), wc = first('wlanClients');
      // Several WLANs on one device with one Wi-Fi counter (udr7, #226): the counter is the sum of all SSIDs, so
      // each row is named after its SSID (attribute `ssid`, otherwise the switch name without device and "WLAN")
      // and gets no count of its own; `total` keeps the sum for the summary line.
      var shared = !!wc && wl.length > 1;
      wl.forEach(function (x) {
        var own = x.name.replace(label, '').replace(/^[\s:–-]+/, '').trim();
        var n = x.ssid ? String(x.ssid) : shared ? own.replace(/^(wlan|wi-?fi)[\s:–-]+/i, '') || own || x.name
          : wc || wl.length === 1 ? label : own || x.name;
        var w = { sw: x.entity_id, clients: shared ? null : wc, label: n };
        if (shared) w.total = wc;
        out.wlans.push(w);
      });
      // A WLAN as a device of its own is no network device; a router that also counts Wi-Fi clients is one (#226).
      if (wc && !(online || clients || first('restart'))) return;
      var d = {
        label: label, state: first('state') || online, clients: clients, cpu: first('cpu'),
        mem: first('mem'), temp: first('temp'), uptime: first('uptime'), restart: first('restart'), update: first('update'),
        pulse: first('pulse'),
      };
      // Real network devices only. From a network integration restart + uptime/update is enough
      // (FRITZ!Box); devices detected only by their maker need clients, CPU or RAM –
      // TP-Link/AVM plugs have restart and update too. A network-maker device Pulse watches counts too
      // (a managed switch without an integration of its own), shown with Pulse's rating.
      var model = (dev.model || '') + ' ' + label;
      var strong = d.clients || d.cpu || d.mem || (d.state && first('state')) || lat.length
        || (d.pulse && NET_GEAR.test(model));
      if (!(strong || (netDev[devId] && d.restart && (d.uptime || d.update)))) return;
      // udr7 says what a device is through its entities (renamed devices keep their place, #226): the router carries
      // the network-wide values, an access point has radios, a switch only ports.
      var udr = function (re) { return list.some(function (x) { return x.platform === 'udr7' && re.test(x.key || ''); }); };
      var kind = udr(/^(internet|wan_up|network_app)$/) ? 'network' : udr(/^radio_/) ? 'mesh' : udr(/^port_/) ? 'access_point' : null;
      d.icon = kind || (lat.length || /router|gateway|fritz!?box|udm|udr|ucg|uxg|usg|archer|\bdream/i.test(model) ? 'network'
        : /switch|usw|\bsg\d|\bgs\d|flex/i.test(model) ? 'access_point' : 'mesh');
      Object.keys(d).forEach(function (k) { if (d[k] == null) delete d[k]; });
      out.devices.push(d);
    });
    // Routers first, then access points, then switches.
    var rank = { network: 0, mesh: 1, access_point: 2 };
    out.devices.sort(function (a, b) { return rank[a.icon] - rank[b.icon]; });
    return out;
  }

  // One rating per network device for the list and the details (#98). The device's own state wins
  // (connected/online/on, disconnected/offline/off); without one, Pulse's rating in Pulse's own words
  // ("Gut", "Prüfen" …), so the row says what the Pulse page says. An unknown own state is "Problem" only
  // when it really is one of the known trouble states, otherwise it is shown as it is.
  var NET_OK = ['connected', 'on', 'online', 'up', 'ok'];
  var NET_DOWN = ['disconnected', 'off', 'offline', 'down'];
  var NET_TROUBLE = ['heartbeat_missed', 'inform_error', 'adoption_failed', 'isolated', 'firmware_mismatch', 'error', 'problem'];
  var NET_STATE_WORD = {
    connected: 'Online', disconnected: 'Offline', pending: 'Ausstehend', firmware_mismatch: 'Firmware passt nicht',
    upgrading: 'Update läuft', provisioning: 'Wird eingerichtet', heartbeat_missed: 'Keine Rückmeldung',
    adopting: 'Wird übernommen', deleting: 'Wird entfernt', inform_error: 'Meldefehler',
    adoption_failed: 'Übernahme fehlgeschlagen', isolated: 'Isoliert',
    on: 'Online', off: 'Offline', online: 'Online', offline: 'Offline', up: 'Online', down: 'Offline', ok: 'Online',
  };
  var PULSE_WORD = { ok: 'Gut', learning: 'Lernt', watch: 'Beobachten', check: 'Prüfen', failed: 'Ausgefallen' };
  var PULSE_TONE = { ok: 'good', learning: 'good', watch: 'warn', check: 'warn', failed: 'bad' };
  function netRate(states, d) {
    var S = states || {}, raw = function (id) { return id && S[id] ? String(S[id].state) : null; };
    var bad = function (s) { return s == null || s === 'unknown' || s === 'unavailable' || s === ''; };
    var st = raw(d.state), ps = raw(d.pulse);
    var upd = !!(d.update && raw(d.update) === 'on');
    var r = { st: st, upd: upd, pulse: bad(ps) ? null : ps, entity: d.state || d.pulse || d.restart || null };
    if (d.state && !bad(st)) {
      var s = st.toLowerCase();
      r.online = NET_OK.indexOf(s) > -1;
      r.offline = NET_DOWN.indexOf(s) > -1;
      r.text = NET_STATE_WORD[s] || st;
      r.word = r.online ? (upd ? 'Update verfügbar' : 'Online') : r.offline ? 'Offline'
        : NET_TROUBLE.indexOf(s) > -1 ? 'Problem' : r.text;
      r.tone = r.online ? (upd ? 'warn' : 'good') : r.offline || NET_TROUBLE.indexOf(s) > -1 ? 'bad' : 'warn';
      r.source = 'device';
    } else if (r.pulse && PULSE_WORD[r.pulse]) {
      // Pulse only says whether the device reports as usual – not "online".
      var good = PULSE_TONE[r.pulse] === 'good';
      r.online = good; r.offline = r.pulse === 'failed';
      r.text = 'Pulse: ' + PULSE_WORD[r.pulse];
      r.word = good && upd ? 'Update verfügbar' : PULSE_WORD[r.pulse];
      r.tone = good ? (upd ? 'warn' : 'good') : PULSE_TONE[r.pulse];
      r.source = 'pulse';
    } else if (d.state) {
      r.online = false; r.offline = false; r.text = 'Unbekannt'; r.word = 'Unbekannt'; r.tone = 'warn'; r.source = 'device';
    } else {
      // Neither an own state nor Pulse: the device answers (restart button, update) – no claim either way.
      r.online = true; r.offline = false; r.text = 'Online'; r.word = upd ? 'Update verfügbar' : 'Online';
      r.tone = upd ? 'warn' : 'good'; r.source = null;
    }
    return r;
  }

  // ── Network tile fields from the download sensor's device (#98) ─────────
  // FRITZ!Box (fritz), FRITZ!Portal (MQTT app, German entity names), UniFi, UPnP/IGD, Synology DSM, OpenWrt
  // (luci/openwrt/ubus) … by translation_key first, then device class, unit and the entity id/name.
  // → { upload, status, ping, isp, isp_attr, wan_name, wan_name_attr, ipv4, ipv4_attr, ipv6, ipv6_attr }
  // (*_attr: the value is an attribute of that entity, e.g. FRITZ!Portal's provider on the connection sensor).
  var PERIOD = /(^|[_\s])(max|total|gesamt|heute|today|gestern|yesterday|woche|week|monat|month|vormonat|jahr|year)(?=[_\s]|$)/;
  var NF = {
    upload: { dom: 'sensor', keys: ['kb_s_sent', 'network_up', 'upload_speed', 'port_bandwidth_tx', 'wan_tx', 'tx_rate'],
      ok: function (x) { return x.dc === 'data_rate' && /upload|(^|[_\s])tx(?=[_\s]|$)|sent|senden|transmit|(^|[_\s])up(?=[_\s]|$)/.test(x.text) && !PERIOD.test(x.text); } },
    status: { dom: 'binary_sensor', keys: ['is_connected', 'wan_status'],
      ok: function (x) { return x.dc === 'connectivity' && !/wireguard|vpn|peer|tunnel|mqtt|cloud|bluetooth/.test(x.text); },
      better: function (x) { return /internet|wan|verbindung|connection|connected|online/.test(x.text); } },
    ping: { dom: 'sensor', keys: ['wan_latency', 'latency', 'ping'],
      ok: function (x) { return /latency|latenz|ping/.test(x.text) && (x.dc === 'duration' || x.unit === 'ms'); } },
    isp: { dom: 'sensor', keys: ['isp', 'provider', 'internet_provider'], attrs: ['provider', 'isp', 'internet_provider', 'anbieter'],
      ok: function (x) { return /(^|[_\s])(isp|provider|anbieter|internetanbieter)(?=[_\s]|$)/.test(x.text); } },
    wan_name: { dom: 'sensor', keys: ['access_type', 'connection_type', 'wan_name'], attrs: ['access_type', 'connection_type'],
      ok: function (x) { return /anschlussart|access_type|connection_type|verbindungsart|wan_name/.test(x.text); } },
    ipv4: { dom: 'sensor', keys: ['external_ip', 'wan_ip', 'public_ip', 'external_ipv4'], attrs: ['external_ip', 'public_ip', 'wan_ip'],
      ok: function (x) { return /(extern(e|al)?|public|öffentliche|wan)_?ip(v4)?(?=[_\s]|$)/.test(x.text) && !/ipv6/.test(x.text); } },
    ipv6: { dom: 'sensor', keys: ['external_ipv6', 'wan_ipv6', 'public_ipv6'], attrs: ['external_ipv6', 'public_ipv6', 'wan_ipv6'],
      ok: function (x) { return /(extern(e|al)?|public|öffentliche|wan)_?ipv6/.test(x.text); } },
  };
  function netFields(hass, anchor) {
    var out = {};
    var S = (hass && hass.states) || {};
    var list = entities(hass, anchor).filter(function (x) { return S[x.entity_id] && x.domain !== 'update'; }).map(function (x) {
      var st = S[x.entity_id], a = st.attributes || {};
      // Object id and name, lower case, words joined by "_" (FRITZ!Portal: "Download aktuell", "Externe IP").
      var nm = String(a.friendly_name || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, '_');
      return Object.assign({}, x, { unit: a.unit_of_measurement, attrs: a, state: st.state,
        text: x.entity_id.split('.')[1] + ' ' + (x.key || '') + ' ' + nm });
    });
    if (!list.length) return out;
    var live = function (x) { return x.state !== 'unavailable'; };
    Object.keys(NF).forEach(function (role) {
      var spec = NF[role];
      var mine = list.filter(function (x) { return x.domain === spec.dom && x.entity_id !== anchor; });
      var hit = null;
      for (var k = 0; k < spec.keys.length && !hit; k++) {
        hit = mine.filter(function (x) { return x.key === spec.keys[k]; })[0] || null;
      }
      if (!hit) {
        var cands = mine.filter(function (x) { return !x.category && spec.ok(x); });
        if (spec.better) cands.sort(function (a, b) { return (spec.better(b) ? 1 : 0) - (spec.better(a) ? 1 : 0); });
        cands.sort(function (a, b) { return (live(b) ? 1 : 0) - (live(a) ? 1 : 0); });
        hit = cands[0] || null;
      }
      if (hit) { out[role] = hit.entity_id; return; }
      // Only an attribute of another entity of the device (FRITZ!Portal: provider on "Internetverbindung").
      (spec.attrs || []).some(function (an) {
        var carrier = list.filter(function (x) {
          var v = x.attrs[an];
          return v != null && v !== '' && typeof v !== 'object';
        }).sort(function (a, b) { return (b.dc === 'connectivity' ? 1 : 0) - (a.dc === 'connectivity' ? 1 : 0); })[0];
        if (carrier) { out[role] = carrier.entity_id; out[role + '_attr'] = an; }
        return !!carrier;
      });
    });
    // The upload twin of the download ("…download…" → "…upload…") before any guess.
    var a0 = String(anchor || ''), at = a0.lastIndexOf('download');
    if (at > -1) {
      var tw = a0.slice(0, at) + 'upload' + a0.slice(at + 8);
      if (S[tw]) out.upload = tw;
    }
    return out;
  }
  // The value of a network field: the attribute when one is set, otherwise the state.
  function netValue(states, id, attr) {
    var st = id && states && states[id];
    if (!st) return null;
    if (attr) {
      var v = (st.attributes || {})[attr];
      return v == null || typeof v === 'object' ? null : String(v);
    }
    return st.state;
  }

  // ── Doors/windows for security and contact popups (27.09.2026) ────────────
  // Own group helpers from the settings (contacts.groups: [{id, label}]),
  // otherwise every contact sensor by device class. notify.contact_merged merges
  // combined sensors: first single sensor → combined, the others drop out.
  // Vehicles (car, e-bike): devices with odometer, range, tank or tyre pressure.
  var VEHICLE = /odometer|kilometerstand|mileage|fuel|tank|reichweite|range|reifendruck|tire_pressure|tyre_pressure/i;
  function vehicleDevs(hass) {
    var R = reg(hass), out = {};
    Object.keys(R).forEach(function (id) {
      var e = R[id];
      if (e && e.device_id && VEHICLE.test(id + ' ' + (e.translation_key || ''))) out[e.device_id] = true;
    });
    return out;
  }
  var APPLIANCE_DOOR = /stuhl|chair|sitz|seat|geschirr|dishwasher|kühl|kuhl|gefrier|fridge|freezer|ofen|oven|backofen|wasch|washer|trockner|dryer|briefkasten|mailbox|drucker|printer|safe|tresor/i;
  function contacts(hass) {
    var cfg = window.CASORA_SETTINGS || {}, S = (hass && hass.states) || {}, R = reg(hass);
    var merged = (cfg.notify && cfg.notify.contact_merged) || {};
    var sub = {}, excl = [];
    Object.keys(merged).forEach(function (k) {
      var m = merged[k] || [];
      if (m[0]) sub[m[0]] = k;
      m.slice(1).forEach(function (x) { excl.push(x); });
    });
    var groups = ((cfg.contacts && cfg.contacts.groups) || []).map(function (g) {
      var st = S[g.id];
      return { id: g.id, label: g.label, members: st && Array.isArray(st.attributes.entity_id) ? st.attributes.entity_id : [] };
    });
    if (!groups.length) {
      var cars = vehicleDevs(hass);
      var pick = function (dcs) {
        return Object.keys(S).filter(function (id) {
          if (id.indexOf('binary_sensor.') !== 0) return false;
          var st = S[id], e = R[id];
          if (e && (e.hidden || e.entity_category || e.platform === 'group' || (e.device_id && cars[e.device_id]))) return false;
          if (Array.isArray(st.attributes.entity_id)) return false;
          // Appliance doors (dishwasher, fridge, oven …) and the mailbox are no house doors/windows.
          if (APPLIANCE_DOOR.test(id + ' ' + (st.attributes.friendly_name || ''))) return false;
          return dcs.indexOf(st.attributes.device_class) >= 0;
        }).sort();
      };
      groups = [{ label: 'Türen', members: pick(['door', 'garage_door']) }, { label: 'Fenster', members: pick(['window']) }];
    }
    // Without a configured combined sensor: detect contact + tilt sensor (+ combined) of the
    // same door (casoraOpenings) – the combined sensor stands for the single sensors, otherwise
    // the contact stays and shows the tilt position via tilt[contact].
    var tilt = {};
    var all = [];
    groups.forEach(function (g) { (g.members || []).forEach(function (x) { if (all.indexOf(x) < 0) all.push(x); }); });
    if (all.length) {
      var combos = Object.keys(S).filter(function (id) { return id.indexOf('binary_sensor.') === 0 && isCombo(hass, id); });
      openings(hass, all.concat(combos)).forEach(function (u) {
        if (u.ids.length < 2 || u.ids.some(function (x) { return sub[x] || excl.indexOf(x) >= 0; })) return;
        // As notify.contact_merged: the contact becomes the combined sensor, the tilt sensor drops out.
        var raw = u.ids.filter(function (x) { return x !== u.main; });
        var head = u.combo ? (raw.filter(function (x) { return !isTiltSensor(hass, x); })[0] || raw[0]) : null;
        raw.forEach(function (x) {
          if (x === head) sub[x] = u.main;
          else if (u.combo || x === u.tilt) excl.push(x);
        });
        if (!u.combo && u.tilt && u.tilt !== u.main) tilt[u.main] = u.tilt;
      });
    }
    // Settings › Doors and windows › Hidden (#69): left out of every group, found automatically or not. A door with
    // two sensors shows as its combined sensor: hiding either one hides the door.
    var hidden = (cfg.contacts && cfg.contacts.hidden) || [];
    // Issue #141: „Counts only when nobody is home“ (contacts.away_only) – a window left open for air while someone is
    // home is no security matter (an alarm panel's home mode leaves such zones out too). Not counted
    // unless the house is away by the security rule (securityAway: alarm armed away/vacation, or all persons gone).
    // Without any person or alarm panel nobody can tell – then it counts, as before.
    var away = awayOnly(cfg);
    // They stay listed: quiet holds them (the doors/windows popups show them in a group of their own, neutral), only
    // the groups – what the badges count – leave them out.
    var tells = away.length && Object.keys(S).some(function (id) { return id.indexOf('person.') === 0 || id.indexOf('alarm_control_panel.') === 0; });
    var quiet = [];
    if (tells && !securityAway(hass)) groups.forEach(function (g) {
      g.members = (g.members || []).filter(function (x) {
        var q = away.indexOf(x) >= 0 || away.indexOf(sub[x]) >= 0;
        if (q && hidden.indexOf(x) < 0 && hidden.indexOf(sub[x]) < 0 && quiet.indexOf(x) < 0) quiet.push(x);
        return !q;
      });
    });
    if (hidden.length) groups.forEach(function (g) {
      g.members = (g.members || []).filter(function (x) { return hidden.indexOf(x) < 0 && hidden.indexOf(sub[x]) < 0; });
    });
    return { groups: groups, sub: sub, excl: excl, tilt: tilt, quiet: quiet };
  }
  function awayOnly(cfg) {
    var a = cfg && cfg.contacts && cfg.contacts.away_only;
    return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }) : [];
  }

  // contacts() reads every binary sensor. Through button-card's state proxy each read subscribes the card to that
  // entity (it then redrew on every motion sensor of the house, and every further proxy read searched that list),
  // and it ran again for every card on every update. So: once per states object of HA's root element (HA replaces it
  // on every change), from its plain states – only when the caller's hass is of the same house (same registry).
  // Callers read the members they show through their own hass, which subscribes them to just those.
  var rootHass = function () {
    try { var ha = document.querySelector('home-assistant'); return (ha && ha.hass) || null; } catch (e) { return null; }
  };
  var ccShared = { S: null, R: null, cfg: null, v: null };
  var contactsShared = function (hass) {
    // With „only when nobody is home“ the result depends on being away: ask through the caller's hass, which subscribes
    // its card to the persons and alarm panels, so it redraws when someone comes or goes.
    if (hass && hass.states && awayOnly(window.CASORA_SETTINGS).length) securityAway(hass);
    var root = rootHass(), raw = root && root.states;
    if (!raw || !hass || reg(hass) !== reg(root)) return contacts(hass);
    var cfg = window.CASORA_SETTINGS || null;
    if (ccShared.S !== raw || ccShared.R !== reg(root) || ccShared.cfg !== cfg) {
      ccShared = { S: raw, R: reg(root), cfg: cfg, v: contacts(raw === hass.states ? hass : Object.assign({}, hass, { states: raw })) };
    }
    return ccShared.v;
  };
  window.casoraContacts = contactsShared;
  // Own name of a door or window from Settings › Doors and windows (#69), '' without one.
  // A name given to a single sensor of a merged door counts for its combined sensor (the row shows that one).
  window.casoraContactName = function (id) {
    var c = (window.CASORA_SETTINGS || {}).contacts, N = (c && c.names) || {};
    var n = N[id];
    if (typeof n !== 'string' || !n.trim()) {
      var sub = (ccShared.v && ccShared.v.sub) || {};
      var k = Object.keys(N).filter(function (x) { return sub[x] === id && typeof N[x] === 'string' && N[x].trim(); })[0];
      n = k ? N[k] : '';
    }
    return typeof n === 'string' ? n.trim() : '';
  };
  // Title and subline of a door/window row ({ label, sub }): own name (#69), else the entity's own name, and the
  // room below. The device's name only when the entity has none of its own or just a kind word („Haustür Kontakt“
  // → „Haustür“, issue #1) – and never when the device carries several doors/windows: an alarm panel's zones
  // („ABUS Secvest TÜR“, „ABUS Secvest TERRASSE GARAGE“) all read „ABUS Secvest“ then (issue 135).
  var KIND_ONLY = /^(kontakt\w*|contact( sensor)?|t(ü|ue)r(kontakt|sensor)?|door( sensor)?|fenster(kontakt|sensor)?|window( sensor)?|(ö|oe)ffnung|opening|sensor|status|zustand)$/i;
  var CONTACT_DC = { door: 1, window: 1, garage_door: 1, opening: 1 };
  window.casoraContactRowName = function (hass, id) {
    var S = (hass && hass.states) || {}, E = (hass && hass.entities) || {}, D = (hass && hass.devices) || {}, A = (hass && hass.areas) || {};
    var ent = E[id] || {}, dev = ent.device_id ? D[ent.device_id] || null : null;
    var aid = ent.area_id || (dev && dev.area_id);
    // A combined sensor (template, no device or area) takes the room of a sensor it stands for.
    if (!aid && typeof window.casoraContacts === 'function') {
      var sub = (window.casoraContacts(hass) || {}).sub || {};
      Object.keys(sub).some(function (x) {
        if (sub[x] !== id) return false;
        var e2 = E[x] || {}, d2 = e2.device_id ? D[e2.device_id] : null;
        aid = e2.area_id || (d2 && d2.area_id) || null;
        return !!aid;
      });
    }
    var area = aid && A[aid] ? String(A[aid].name || '').trim() || null : null;
    var withSub = function (label) {
      return { label: label, sub: area && String(label).toLowerCase() !== area.toLowerCase() ? area : null };
    };
    var own = window.casoraContactName ? window.casoraContactName(id) : '';
    if (own) return withSub(own);
    var raw = String((S[id] && S[id].attributes && S[id].attributes.friendly_name) || id).trim();
    var dn = String((dev && (dev.name_by_user || dev.name)) || '').trim();
    // The entity's own part of HA's friendly name („<device> <name>“), '' when it is the device's main entity.
    var part = raw;
    if (dn && raw.toLowerCase() === dn.toLowerCase()) part = '';
    else if (dn && raw.toLowerCase().indexOf(dn.toLowerCase() + ' ') === 0) part = raw.slice(dn.length + 1).trim();
    var shared = !!dev && Object.keys(E).filter(function (x) {
      return E[x] && E[x].device_id === ent.device_id && x.indexOf('binary_sensor.') === 0
        && CONTACT_DC[String((S[x] && S[x].attributes && S[x].attributes.device_class) || '')];
    }).length > 1;
    if (part && (shared || !KIND_ONLY.test(part))) return withSub(part);
    var clean = dn.replace(/^(kontaktsensor|kontakt|fenstersensor|türsensor|contact sensor|door sensor|window sensor)\s+/i, '')
      .replace(/\s+(contact|kontakt)$/i, '').trim();
    return withSub(clean && (!area || clean.toLowerCase() !== area.toLowerCase()) ? clean : raw);
  };
  // Every door and window of the house, merged sensors left out: what the security badge counts
  // on the home view without entries of its own (#39).
  window.casoraHouseContacts = function (hass) {
    var cc = contactsShared(hass), out = [];
    cc.groups.forEach(function (g) {
      (g.members || []).forEach(function (x) { if (out.indexOf(x) < 0 && cc.excl.indexOf(x) < 0) out.push(x); });
    });
    return out;
  };
  // House doors and windows for the Arm warning, as the badge sees them: a merged contact as its combined sensor, with
  // its tilt sensor. Away and Vacation also take contacts that count only when nobody is home (#141). sees(x): "Who sees this?".
  window.casoraArmContacts = function (hass, svc, sees) {
    var cc = contactsShared(hass), only = awayOnly(window.CASORA_SETTINGS), out = [];
    var away = /(^|\.)alarm_arm_(away|vacation)$/.test(String(svc));
    var add = function (id) { if (id && out.indexOf(id) < 0) out.push(id); };
    var take = function (x) {
      var id = cc.sub[x] || x;
      if (cc.excl.indexOf(x) >= 0 || !sees(x) || (!away && (only.indexOf(x) >= 0 || only.indexOf(cc.sub[x]) >= 0))) return;
      add(id);
      add(cc.tilt[id]);
    };
    cc.groups.forEach(function (g) { (g.members || []).forEach(take); });
    if (away) cc.quiet.forEach(take);
    return out;
  };
  // Security row on Home (#39): the house's doors (kind 'door', every contact but windows) or windows
  // ('window') as a sub-badge of their own, with merged sensors as their combined sensor. Empty in a room,
  // for contacts hidden by „Wer sieht das?“, and when the badge lists that kind itself (no twins).
  // where: the card (home view?) or 'home'; v.place wins as in casora_badge_security_group.
  var OWN_KIND = { door: 'door', garage_door: 'door', opening: 'door', window: 'window' };
  // A badge asks several times per render. Keyed by the hass object: button-card hands its templates a
  // new one per update (its states are a proxy that stays the same for the card's life, so not those).
  var ccMemo = typeof WeakMap === 'function' ? new WeakMap() : null;
  var contactsOnce = function (hass) {
    if (!ccMemo || !hass || typeof hass !== 'object') return contactsShared(hass);
    if (!ccMemo.has(hass)) ccMemo.set(hass, contactsShared(hass));
    return ccMemo.get(hass);
  };
  // Kinds of door/window the badge lists itself (security_entity_1…8): contacts, or groups of them – by the slot's
  // own device class, its members' or its label („Türen“/„Fenster“), available or not (owner, 01.11.2026: an
  // unavailable door group in slot 2 stood beside Casora's own „Türen“). Other binary sensors (smoke, leak,
  // motion …) and ones this user does not see do not count.
  var KIND_WORD = { door: /^(t(ü|ue)ren|t(ü|ue)r|doors?)$/i, window: /^(fenster|windows?)$/i };
  function ownKinds(S, v, sees) {
    var out = {};
    var kindOf = function (x) { return OWN_KIND[String(((S[x] || {}).attributes || {}).device_class || '')]; };
    var tr = function (t) { return typeof window.casoraTr === 'function' ? window.casoraTr(t) : t; };
    var byWord = function (w) {
      w = String(w || '').trim();
      if (!w) return null;
      if (KIND_WORD.door.test(w) || w === tr('Türen')) return 'door';
      if (KIND_WORD.window.test(w) || w === tr('Fenster')) return 'window';
      return null;
    };
    for (var i = 1; i <= 8; i++) {
      var x = v['security_entity_' + i];
      if (typeof x !== 'string' || x.indexOf('binary_sensor.') !== 0 || (S[x] && !sees(x))) continue;
      var a = (S[x] || {}).attributes || {};
      var w = byWord(v['security_label_' + i]) || byWord(a.friendly_name);
      if (w) out[w] = true;
      if (kindOf(x)) out[kindOf(x)] = true;
      var m = a.entity_id;
      if (Array.isArray(m) && m.length) m.forEach(function (y) { var k = kindOf(y); if (k) out[k] = true; });
    }
    return out;
  }
  window.casoraHouseContactsOf = function (hass, v, kind, user, where) {
    v = v || {};
    var S = (hass && hass.states) || {};
    var home = v.place ? v.place === 'home' : where === 'home'
      || (!!where && typeof where === 'object' && typeof window.casoraOnHomeView === 'function' && window.casoraOnHomeView(where) === true);
    if (!home) return [];
    var sees = function (x) { return typeof window.casoraSeesEntity !== 'function' || window.casoraSeesEntity(x, user, v); };
    var want = kind === 'window' ? 'window' : 'door';
    if (ownKinds(S, v, sees)[want]) return [];
    var cc = contactsOnce(hass), out = [];
    // #141: one that counts only when nobody is home (quiet right now) stays in its sub-badge, shown but not warning
    // (securityLevel rates it ok).
    var take = function (x) {
      if (cc.excl.indexOf(x) >= 0 || !sees(x)) return;
      var win = String(((S[x] || {}).attributes || {}).device_class || '') === 'window';
      var id = cc.sub[x] || x;
      if (win === (want === 'window') && out.indexOf(id) < 0) out.push(id);
    };
    cc.groups.forEach(function (g) { (g.members || []).forEach(take); });
    (cc.quiet || []).forEach(take);
    return out;
  };
  // One state for such a list (variables.contacts of casora_badge_contact_group): on while one is open,
  // tilt when every open one is only tilted, unavailable when none reports. Shaped like a group helper.
  window.casoraContactsEntity = function (hass, entity, v) {
    var ids = v && Array.isArray(v.contacts) ? v.contacts.filter(Boolean) : [];
    if (!ids.length) return entity;
    var S = (hass && hass.states) || {}, tilt = contactsOnce(hass).tilt || {};
    var open = 0, tilted = 0, live = 0;
    ids.forEach(function (id) {
      var e = S[id] || {}, s = String(e.state || '').toLowerCase();
      var t = !!tilt[id] && String((S[tilt[id]] || {}).state || '') === 'on';
      if (s && s !== 'unknown' && s !== 'unavailable') live++;
      if (s === 'on' || s === 'open' || s === 'opening' || t) {
        open++;
        if ((e.attributes || {}).tilt === true || t) tilted++;
      }
    });
    return {
      entity_id: ids[0], state: open ? 'on' : live ? 'off' : 'unavailable',
      attributes: { device_class: v.contacts_kind === 'window' ? 'window' : 'door', friendly_name: v.label || '',
        tilt: open > 0 && tilted === open, entity_id: ids.slice(),
        // How many are open/tilted by this same rule – the sub-badge's „2 geöffnet“ (security badge rework, 07.11.2026).
        casora_open: open, casora_tilted: tilted },
    };
  };
  // Is this door/window tilted right now? The one answer for every place that names its state (popup head, dial,
  // newest history row, tile, list rows): a combined sensor that is on with attribute tilt, a tilt sensor of its own
  // that is on, or a contact whose tilt sensor (contact + tilt sensor of one opening, casoraContacts) is on.
  // cur: the state to judge instead of hass.states[id] (same entity). Same rules as openings() below.
  window.casoraContactTilted = function (hass, id, cur) {
    if (typeof id !== 'string' || id.indexOf('binary_sensor.') !== 0) return false;
    var S = (hass && hass.states) || {}, e = cur || S[id];
    if (!e) return false;
    var a = e.attributes || {}, s = String(e.state || '').toLowerCase();
    // Only doors and windows (a vacuum's „tilted“ problem sensor is none); groups count through their members.
    if (Array.isArray(a.entity_id) || ['door', 'window', 'garage_door', 'opening', ''].indexOf(String(a.device_class || '')) < 0) return false;
    var on =s === 'on' || s === 'open' || s === 'opening';
    if (isCombo(hass, id)) return on && (a.tilt === true || a.tilt === 'true');
    if (isTiltSensor(hass, id)) return on;
    var t = (contactsOnce(hass).tilt || {})[id];
    return !!t && String((S[t] || {}).state || '').toLowerCase() === 'on';
  };

  // ── Openings: contact, tilt sensor and combined sensor = one door/window (30.09.2026) ──
  // Some doors/windows have two sensors (contact for open/closed, tilt sensor for
  // „tilted“), often plus a combined sensor (template: on = open or tilted, attribute
  // tilt: true when tilted). An opening counts only once everywhere:
  //   • combined sensor = attribute „tilt“ present or „kombi/combined“ in id/name
  //   • tilt sensor     = „kipp/tilt“ in id/name (and no combined sensor)
  //   • sensors belong together when on the same device or – in the same/no area – with
  //     the same name core without „Kontakt/Kippsensor/Kombi“ (terrassentur_kombi ↔
  //     kontaktsensor_terrassentur_contact ↔ kontaktsensor_terrassentur_kippsensor_contact).
  // Returns per opening { main, tilt, ids, combo, kind: 'door'|'window', state:
  // 'open'|'tilted'|'closed'|'dead' }. Only contact-like binary_sensors count (door,
  // window, garage door, opening or no class) – motion, smoke … stay out.
  // Same logic in the Studio: casora-panel-basis.js (openings), test: dev/unit/oeffnungen.mjs.
  var OPEN_STOP = /^(kontaktsensor|kontakt|contact|sensor|binary|state|status|zustand|open|offen|opening|oeffnung|ofnung)$|kipp|tilt|kombi|combined|combo/;
  function openAttrs(hass, id) { var s = hass && hass.states && hass.states[id]; return (s && s.attributes) || {}; }
  function openLabel(hass, id) { return id + ' ' + (openAttrs(hass, id).friendly_name || ''); }
  function isCombo(hass, id) {
    return Object.prototype.hasOwnProperty.call(openAttrs(hass, id), 'tilt') || /kombi|combined/i.test(openLabel(hass, id));
  }
  function isTiltSensor(hass, id) { return !isCombo(hass, id) && /kipp|tilt/i.test(openLabel(hass, id)); }
  function openTokens(s) {
    return String(s || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
      .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u')
      .split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1 && !/^\d+$/.test(w) && !OPEN_STOP.test(w); });
  }
  function openings(hass, ids) {
    var S = (hass && hass.states) || {}, R = reg(hass), D = devs(hass);
    var CONTACT = ['door', 'window', 'garage_door', 'opening', ''];
    var list = [];
    [].concat(ids || []).forEach(function (id) {
      if (typeof id !== 'string' || id.indexOf('binary_sensor.') !== 0 || list.indexOf(id) >= 0) return;
      var a = openAttrs(hass, id);
      if (CONTACT.indexOf(String(a.device_class || '')) < 0 && !isCombo(hass, id) && !isTiltSensor(hass, id)) return;
      list.push(id);
    });
    var devOf = function (id) { return (R[id] && R[id].device_id) || null; };
    var areaOf = function (id) { var e = R[id]; return e ? (e.area_id || ((D[e.device_id] || {}).area_id) || null) : null; };
    var sub = function (a, b) { return a.length > 0 && a.every(function (x) { return b.indexOf(x) >= 0; }); };
    var sameBase = function (a, b) { return sub(a, b) || sub(b, a); };
    var same = function (x, y) {
      if (devOf(x) && devOf(x) === devOf(y)) return true;
      var ax = areaOf(x), ay = areaOf(y);
      if (ax && ay && ax !== ay) return false;
      return sameBase(openTokens(x.split('.')[1]), openTokens(y.split('.')[1]))
        || sameBase(openTokens(openAttrs(hass, x).friendly_name), openTokens(openAttrs(hass, y).friendly_name));
    };
    var used = {}, units = [];
    // 1) Tilt sensor + contact
    list.forEach(function (t) {
      if (!isTiltSensor(hass, t)) return;
      var c = list.filter(function (x) { return !used[x] && x !== t && !isCombo(hass, x) && !isTiltSensor(hass, x) && same(t, x); })[0];
      var u = { main: c || t, tilt: t, ids: c ? [c, t] : [t], combo: false };
      u.ids.forEach(function (x) { used[x] = true; });
      units.push(u);
    });
    // 2) remaining contacts one by one
    list.forEach(function (x) {
      if (used[x] || isCombo(hass, x)) return;
      used[x] = true;
      units.push({ main: x, tilt: null, ids: [x], combo: false });
    });
    // 3) a combined sensor swallows the openings it matches
    list.filter(function (k) { return isCombo(hass, k); }).forEach(function (k) {
      var mine = units.filter(function (u) { return !u.combo && u.ids.some(function (x) { return same(k, x); }); });
      var ids = [k];
      mine.forEach(function (u) { ids = ids.concat(u.ids); units.splice(units.indexOf(u), 1); });
      units.push({ main: k, tilt: null, ids: ids, combo: true });
    });
    var st = function (id) { return String((S[id] || {}).state || '').toLowerCase(); };
    var on = function (s) { return s === 'on' || s === 'open' || s === 'opening'; };
    units.forEach(function (u) {
      var m = st(u.main), a = openAttrs(hass, u.main);
      if (u.tilt && u.tilt !== u.main && on(st(u.tilt))) u.state = 'tilted';
      else if (!m || m === 'unavailable' || m === 'unknown') u.state = 'dead';
      else if (!on(m)) u.state = 'closed';
      else u.state = (a.tilt === true || a.tilt === 'true' || u.tilt === u.main) ? 'tilted' : 'open';
      var dc = String(a.device_class || '');
      if (!dc) u.ids.some(function (x) { dc = String(openAttrs(hass, x).device_class || ''); return !!dc; });
      var names = u.ids.map(function (x) { return openLabel(hass, x); }).join(' ');
      u.kind = dc === 'window' || (dc !== 'door' && dc !== 'garage_door' && /fenster|window/i.test(names)) ? 'window' : 'door';
    });
    var pos = function (u) { return Math.min.apply(null, u.ids.map(function (x) { var i = list.indexOf(x); return i < 0 ? 1e9 : i; })); };
    return units.sort(function (a, b) { return pos(a) - pos(b); });
  }
  window.casoraOpenings = openings;

  // Sensors that only technically carry device_class door/opening/window but are no door and no
  // window (03.10.2026): Tankerkönig creates a „Status“ (open/closed) per petrol station with
  // device_class door – the bell reported „… ist offen“. Detects platforms from the list,
  // sensors with a location (petrol station, shop: latitude/longitude), diagnostic entities and
  // vehicles (a car's doors, windows and flaps are no openings of the home).
  var NOT_OPENING_PLATFORMS = ['tankerkoenig'];
  // Vehicle: a device with an odometer or device_tracker and door/window sensors of its own
  // (e-bikes have no doors). Cached per registry version.
  var VEHICLE_KEYS = /^(mileage|odometer|total_mileage|odometer_km)$/;
  var vehCache = { reg: null, dev: {} };
  function isVehicle(hass, id) {
    var R = reg(hass), e = R[id], dev = e && e.device_id;
    if (!dev) return false;
    if (vehCache.reg !== R) vehCache = { reg: R, dev: {} };
    if (vehCache.dev[dev] !== undefined) return vehCache.dev[dev];
    var S = (hass && hass.states) || {};
    var mine = Object.keys(R).filter(function (k) { return R[k].device_id === dev; });
    var moves = mine.some(function (k) {
      return k.indexOf('device_tracker.') === 0 || (k.indexOf('sensor.') === 0 && VEHICLE_KEYS.test(String(R[k].translation_key || '')));
    });
    var doors = moves && mine.some(function (k) {
      var dc = k.indexOf('binary_sensor.') === 0 && S[k] && S[k].attributes && S[k].attributes.device_class;
      return dc === 'door' || dc === 'window';
    });
    vehCache.dev[dev] = !!doors;
    return vehCache.dev[dev];
  }
  window.casoraIsVehicle = isVehicle;
  function notAnOpening(hass, id) {
    var e = reg(hass)[id] || {};
    if (e.platform && NOT_OPENING_PLATFORMS.indexOf(String(e.platform)) >= 0) return true;
    if (e.entity_category) return true;
    if (isVehicle(hass, id)) return true;
    var a = openAttrs(hass, id);
    return a.latitude != null && a.longitude != null;
  }
  window.casoraNotAnOpening = notAnOpening;

  // ── Throughput: every sensor in Mbit/s (#426) ────
  // The network tile, badge and popup compare and draw sensors of any data-rate unit (FRITZ!Box: kB/s).
  // Unknown or missing unit: the number as it is.
  window.casoraMbitFactor = function (unit) {
    var m = /^\s*([kKmMgGtT]?)(i?)(bit\/s|bits\/s|b\/s|bps|B\/s|Bps)\s*$/.exec(String(unit == null ? '' : unit));
    if (!m) return 1;
    var step = m[2] ? 1024 : 1000, pow = { '': 0, k: 1, m: 2, g: 3, t: 4 }[m[1].toLowerCase()];
    return Math.pow(step, pow) * (m[3].charAt(0) === 'B' ? 8 : 1) / 1e6;
  };
  window.casoraMbit = function (st) {
    var n = parseFloat(st && st.state);
    return isNaN(n) ? null : n * window.casoraMbitFactor((st.attributes || {}).unit_of_measurement);
  };

  // ── Doorbell: one rule for the bell rows and the Studio exclusion list ────
  // Reolink: binary_sensor with translation_key visitor (no device_class, the ID may be renamed, on only briefly).
  function isReolinkVisitor(hass, id) {
    var e = reg(hass)[id] || {};
    return id.indexOf('binary_sensor.') === 0 && e.translation_key === 'visitor'
      && (e.platform === 'reolink' || e.platform === 'casora_mock');
  }
  // The Reolink visitor sensor rule, shared with the Reolink doorbell module (24-klingel.js KL.is).
  window.casoraIsReolinkVisitor = isReolinkVisitor;
  // Does this sensor or event stand for the press of a doorbell? The name counts only for what is left after the
  // device's own name: on a camera called "Doorbell" every ID starts with "doorbell_", also motion and person (#399).
  var RING_WORD = /(^|_)(ding|doorbell|chime|button)(_|$)/;
  var SEEN_WORD = /(^|_)(motion|bewegung|person|people|human|face|gesicht|vehicle|fahrzeug|car|auto|animal|tier|pet|package|paket|occupancy|sound|audio|object|line|zone)(_|$)/;
  var SEEN_CLASS = { motion: 1, moving: 1, sound: 1, vibration: 1, presence: 1, battery: 1, connectivity: 1, problem: 1, update: 1 };
  function ringSlug(x) {
    return String(x || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }
  window.casoraRings = function (hass, id) {
    var st = hass && hass.states && hass.states[id], a = (st && st.attributes) || {}, e = reg(hass)[id] || {};
    if (a.device_class === 'doorbell' || isReolinkVisitor(hass, id)) return true;
    if (SEEN_CLASS[a.device_class]) return false;
    var tk = '_' + String(e.translation_key || '') + '_';
    if (e.translation_key && !RING_WORD.test(tk) && SEEN_WORD.test(tk)) return false;
    var name = String(id).slice(String(id).indexOf('.') + 1).toLowerCase(), d = e.device_id && ((hass && hass.devices) || {})[e.device_id];
    var own = d ? [d.name_by_user, d.name].map(ringSlug).filter(function (x) { return x && name.indexOf(x + '_') === 0; })
      .sort(function (x, y) { return y.length - x.length; })[0] : null;
    if (own) return RING_WORD.test(name.slice(own.length + 1));
    return RING_WORD.test(name) && !SEEN_WORD.test(name);
  };
  // Is this entity a doorbell? Used by the bell rows (casora-core.js) and the Studio list (notifySources).
  window.casoraIsDoorbell = function (hass, id) {
    var st = hass && hass.states && hass.states[id], a = (st && st.attributes) || {};
    if (id.indexOf('event.') === 0) return a.device_class === 'doorbell';
    if (id.indexOf('binary_sensor.') !== 0) return false;
    return isReolinkVisitor(hass, id) || (a.device_class === 'occupancy' && window.casoraRings(hass, id));
  };

  // ── Bell: which entities can create an entry at all (1.1.2) ────
  // For the exception list „Nicht melden“ in the Studio (casora-panel-glocke.js). The same sources
  // the bell checks (casora-core.js watched/standing, 01-basis.js extension) – without the
  // switches per dashboard, the list applies to all. o: { appliances: [ids], notify: settings
  // notify (mail, warn_prefix, appliance_care), battery, open_minutes, co2 }.
  // Returns [{ entity, kinds: ['window', …], active }]; active = reporting right now (standing states).
  // Test: dev/unit/glocke_ausnahmen.mjs (compares with the real bell rows).
  var NOTIFY_SAFETY = { moisture: 'water', smoke: 'smoke', gas: 'gas', carbon_monoxide: 'co', safety: 'safety' };
  function notifySources(hass, o) {
    o = o || {};
    var S = (hass && hass.states) || {};
    var n = o.notify || ((window.CASORA_SETTINGS || {}).notify) || {};
    var appl = [].concat(o.appliances || []).filter(Boolean);
    var warn = n.warn_prefix === undefined ? 'binary_sensor.nina_warning_' : n.warn_prefix;
    var care = Array.isArray(n.appliance_care) ? n.appliance_care : [];
    var lowPct = Number(o.battery); if (!isFinite(lowPct)) lowPct = 20;
    var openMin = Number(o.open_minutes); if (!isFinite(openMin)) openMin = 10;
    var co2 = Number(o.co2); if (!isFinite(co2)) co2 = 1800;
    var plants = Object.keys(S).filter(function (id) { return isPlant(hass, id); })
      .map(function (id) { return id.slice(id.indexOf('.') + 1); });
    var out = {};
    var add = function (id, kind, active) {
      var x = out[id] = out[id] || { entity: id, kinds: [], active: false };
      if (x.kinds.indexOf(kind) < 0) x.kinds.push(kind);
      if (active) x.active = true;
    };
    Object.keys(S).forEach(function (id) {
      var st = S[id] || {}, a = st.attributes || {}, dc = String(a.device_class || ''), s = String(st.state);
      var dom = id.split('.')[0];
      if (dom === 'lock') add(id, 'lock', s === 'jammed');
      else if (dom === 'alarm_control_panel') add(id, 'alarm', s === 'triggered');
      else if (dom === 'vacuum') add(id, 'vacuum', s === 'error');
      else if (dom === 'person') add(id, 'person', false);
      else if (dom === 'update') add(id, 'update', s === 'on' && !a.in_progress);
      else if (isPlant(hass, id)) add(id, 'plant', s === 'problem');
      if (window.casoraIsDoorbell(hass, id)) {
        add(id, 'doorbell', false);
      }
      if (dc === 'battery' && (dom === 'sensor' || dom === 'binary_sensor')) {
        var pct = parseFloat(s);
        add(id, 'battery', dom === 'sensor'
          ? isFinite(pct) && (window.casoraBattery ? window.casoraBattery.level(pct) !== 'ok' : pct <= lowPct)
          : s === 'on');
      }
      if (dom === 'binary_sensor' && NOTIFY_SAFETY[dc]) add(id, NOTIFY_SAFETY[dc], s === 'on');
      if (dom === 'binary_sensor' && /^(door|window|garage_door|opening)$/.test(dc) && !notAnOpening(hass, id)) {
        var nm = String(a.friendly_name || '').toLowerCase();
        // Open since: as the bell (casora-core.js openSince) with the integration's remembered value.
        var since = Date.parse(st.last_changed || '');
        var memo = S['sensor.casora_media_paused'];
        var seen = memo && memo.attributes && memo.attributes.contacts && memo.attributes.contacts[id];
        var t0 = seen && seen.since ? Date.parse(seen.since) : NaN;
        if (s === 'on' && isFinite(t0) && (!isFinite(since) || t0 <= since + 1000)) since = t0;
        add(id, dc === 'window' || nm.indexOf('fenster') > -1 || nm.indexOf('window') > -1 ? 'window'
          : dc === 'garage_door' ? 'garage' : 'door',
          s === 'on' && openMin > 0 && isFinite(since) && Date.now() - since >= openMin * 60000);
      }
      if (dom === 'sensor' && dc === 'carbon_dioxide' && co2 > 0
        && !plants.some(function (p) { return id.slice(7).indexOf(p) === 0; })) {
        add(id, 'co2', parseFloat(s) >= co2);
      }
      // A „Wetter & Warnungen“ slot is a warning source like NINA (#196, 01-basis.js casoraWarnings.isSlot).
      if ((warn && id.indexOf(warn) === 0)
        || (window.casoraWarnings && window.casoraWarnings.isSlot && window.casoraWarnings.isSlot((hass.entities || {})[id]))
        // A NINA slot of HA 2026.11+ by the registry, as the bell (casoraWarnings.isNina).
        || (window.casoraWarnings && window.casoraWarnings.isNina && window.casoraWarnings.isNina((hass.entities || {})[id]))) {
        add(id, 'warning', s === 'on');
      }
      // DWD level sensor (issue #55): the same source as in the bell (01-basis.js casoraWarnings).
      else if (dom === 'sensor' && window.casoraWarnings && window.casoraWarnings.isLevelSensor(st, id)
        && !window.casoraWarnings.isAdvance(st, id)) {
        add(id, 'warning', window.casoraWarnings.active(st, id));
      }
    });
    appl.forEach(function (id) { if (S[id]) add(id, 'appliance', false); });
    if (n.mail && S[n.mail]) add(n.mail, 'mail', false);
    // Pulse (14-pulse.js): per watched device its status sensor; reports on check/failed.
    var PL = window._casoraPulse;
    if (PL && typeof PL.scan === 'function' && PL.installed(hass)) {
      try {
        PL.scan(hass, S).list.forEach(function (d) {
          add(d.statusId, 'pulse', (d.status === 'failed' || d.status === 'check') && !d.snoozed);
        });
      } catch (e) { /* without Pulse rows */ }
    }
    care.forEach(function (x) {
      if (x && x[1] && S[x[1]]) add(x[1], 'care', !!(x[0] && S[x[0]] && S[x[0]].state === 'on'));
    });
    return Object.keys(out).sort().map(function (id) { return out[id]; });
  }
  // casora-calendars:start
  // The UTC midnight (ms) of a 'YYYY-MM-DD' date (its first ten characters): the one base of the waste day math.
  function ymdMs(s) { return Date.parse(String(s).slice(0, 10) + 'T00:00:00Z'); }
  // A calendar state's start_time or end_time ("2026-12-12 13:00:00", Home Assistant's own clock): that clock time as an
  // instant in the Display zone, so the tile shows the time the state names.
  window.casoraCalendarStateTime = function (text, hass) {
    var m = String(text).match(/^(\d{4}-\d\d-\d\d)[ T](\d\d):(\d\d)/);
    return new Date(m ? window.casoraDayTime(m[1], +m[2] * 60 + +m[3], hass) : String(text).replace(' ', 'T'));
  };
  // The calendars that count (V26): one rule for the calendar tile, the line under the greeting and the screensaver.
  // A list of the tile's own (vars.calendars), else the calendars picked under Settings › Home & devices › Calendars,
  // else every calendar except holidays and working days (Workday, Holiday integrations), waste calendars (Casora's
  // waste detection) and those disabled or hidden in Home Assistant. Returns [{ entity, name, color, tile }];
  // tile: false = shown only in the calendar popup (callers that list appointments leave it out).
  var CAL_PALETTE = ['#0A84FF', '#FF453A', '#30D158', '#BF5AF2', '#FF9F0A', '#64D2FF', '#FFD60A', '#FF375F'];
  var calNormMemo = typeof WeakMap === 'function' ? new WeakMap() : null;
  var calAutoMemo = { S: null, E: null, cfg: null, draftWaste: null, out: [] };
  // The one rule for "is this entity a waste source?": the waste tile, the greeting, auto-setup, the "Add tile" suggestion and
  // the Studio picker all ask it. Yes/no only. Yes for an entity HA has that the waste settings name (calendar, sensors as
  // map or list; always, even hidden), or that is found by itself: visible as Upstream's finders see it (no hidden,
  // hidden_by, disabled_by, entity_category) and from Waste Collection Schedule (registry platform, or its default name) or
  // a sensor with daysTo. No name words: they belong to one language each.
  // cfg: the waste settings; left out, they are read here (as the waste tile does).
  function wasteSource(hass, id, cfg) {
    var st = ((hass && hass.states) || {})[id];
    if (!st) return false;
    var c = cfg || settings('waste'), e = ((hass && hass.entities) || {})[id], a = st.attributes || {};
    if ([].concat(c.calendar || [], Array.isArray(c.sensors) ? c.sensors : Object.keys(c.sensors || {})).indexOf(id) >= 0) return true;
    if (e && (e.hidden || e.hidden_by || e.disabled_by || e.entity_category)) return false;
    var dom = id.split('.')[0];
    return ((dom === 'sensor' || dom === 'calendar') && ((e && e.platform === 'waste_collection_schedule')
      || /^waste collection schedule/i.test(a.friendly_name || ''))) || (dom === 'sensor' && a.daysTo !== undefined);
  }
  window.casoraWasteSource = wasteSource;
  // The waste calendar a caller already knows (wasteCal) counts too.
  function isWasteCalendar(hass, id, wasteCal) { return id === wasteCal || !!wasteSource(hass, id, { calendar: wasteCal }); }

  // One rule for the greeting and Studio. Detection only changes the verdict; it never feeds the Waste tile.
  window.casoraWasteCalendar = function (hass, id, wasteCal) {
    if (isWasteCalendar(hass, id, wasteCal)) return true;
    var verdict = window._casoraWasteCals && window._casoraWasteCals[id];
    return !!(verdict && verdict.key === wasteWindowKey(window.casoraCalendarWindow(hass)) && verdict.waste === true);
  };
  function calNorm(list) {
    var hit = calNormMemo && calNormMemo.get(list);
    if (hit) return hit;
    var out = list.map(function (c) { return typeof c === 'string' ? { entity: c } : c; })
      .filter(function (c) { return c && typeof c.entity === 'string' && c.entity.indexOf('calendar.') === 0; });
    if (calNormMemo) calNormMemo.set(list, out);
    return out;
  }
  window.casoraCalendars = function (hass, vars) {
    var v = vars && vars.calendars;
    if (Array.isArray(v) && v.length) return calNorm(v);
    if (!(vars && vars._casora_calendar_draft === true)) {
      var own = null;
      try { own = window.casoraSettings ? window.casoraSettings().calendars : null; } catch (e) { own = null; }
      if (Array.isArray(own) && own.length) {
        var mine = calNorm(own);
        if (mine.length) return mine;
      }
    }
    var S = hass && hass.states;
    if (!S) return calAutoMemo.out;
    var E = hass.entities || {}, cfg = window.CASORA_SETTINGS || null;
    var draftWaste = vars && vars._casora_calendar_draft === true ? String(vars._casora_waste_calendar || '') : null;
    if (calAutoMemo.S === S && calAutoMemo.E === E && calAutoMemo.cfg === cfg && calAutoMemo.draftWaste === draftWaste) return calAutoMemo.out;
    var wasteCal = null;
    var wasteVars = vars && vars._casora_calendar_draft === true
      ? { trash_calendar: vars._casora_waste_calendar || null, _casora_calendar_draft: true } : {};
    try { wasteCal = window.casoraDevice && window.casoraDevice.waste ? window.casoraDevice.waste(hass, wasteVars).calendar : null; } catch (e) { wasteCal = null; }
    var out = Object.keys(S).filter(function (id) {
      if (id.indexOf('calendar.') !== 0) return false;
      var e = E[id];
      if (e && (e.hidden || e.hidden_by || e.disabled_by || e.platform === 'workday' || e.platform === 'holiday')) return false;
      return !isWasteCalendar(hass, id, wasteCal);
    }).sort().map(function (id, n) {
      return { entity: id, name: (window.casoraEntityName ? window.casoraEntityName.of(hass, id, (S[id].attributes || {}).friendly_name) : (S[id].attributes || {}).friendly_name) || id, color: CAL_PALETTE[n % CAL_PALETTE.length] };
    });
    calAutoMemo = { S: S, E: E, cfg: cfg, draftWaste: draftWaste, out: out };
    return out;
  };
  // The symbol the user gave a calendar in HA, for the Day line and the calendar popup: the entity registry, then the
  // state's icon attribute (the scene tiles' order, 08-weich-szenen.js). HA's own default symbol counts as none, and a
  // symbol from another set only when that set is installed. '' = none: the caller keeps the calendar's dot.
  window.casoraCalendarIcon = function (hass, id) {
    var reg = ((hass && hass.entities) || {})[id], st = ((hass && hass.states) || {})[id];
    var cand = [reg && reg.icon, st && st.attributes && st.attributes.icon];
    for (var i = 0; i < cand.length; i++) {
      var c = typeof cand[i] === 'string' ? cand[i].trim() : '', m = /^([a-z0-9_-]+):[\w-]+$/i.exec(c);
      // mdi:calendar is HA's default calendar icon: a calendar that shows it has no icon of its own.
      if (m && c !== 'mdi:calendar' && (m[1] === 'mdi' || (window.customIcons || {})[m[1]] || (window.customIconsets || {})[m[1]])) return c;
    }
    return '';
  };
  // casora-calendars:end
  // casora-day-word:start
  /* The day wording, written once: "Heute" / "Morgen" / weekday / date. day: a Date, or the day count (0 = today).
     Days are the Display zone's (o.hass, else the root hass): the word stands next to a time shown in it. A day of the
     Home zone (a due date) comes in as its count. o.now: the clock (Date); o.tr: translator for the two words;
     o.weekday(d): text for the days 2..6 ahead and, with o.back, up to o.back-1 days behind today; o.date(d): the rest (default
     casoraDayMonth);
     o.past 'today': a day before today says "Heute". A day count gives the two words, else ''.
     Anything else (undefined, a string, an invalid Date) gives ''. */
  window.casoraDayWord = function (day, o) {
    o = o || {};
    var n = day, d = null;
    if (typeof day !== 'number') {
      if (Object.prototype.toString.call(day) !== '[object Date]' || isNaN(day.getTime())) return '';
      var t = o.now ? new Date(o.now) : new Date();
      d = new Date(day);
      n = Math.round((window.casoraDayStart(d, o.hass) - window.casoraDayStart(t, o.hass)) / 86400000);
    }
    var tr = o.tr || function (x) { return x; };
    if (n === 0 || (n < 0 && o.past === 'today')) return tr('Heute');
    if (n === 1) return tr('Morgen');
    if (!d) return '';
    var back = o.back || 0;
    if (o.weekday && ((n > 1 && n < 7) || (n < 0 && n > -back))) return o.weekday(d);
    return o.date ? o.date(d) : window.casoraDayMonth(d, o.hass);
  };
  // A date that is no word: German keeps day.month. in digits, every other language gets casoraShortDate. The one place
  // for that rule. o.pad: two digits each; o.year: with the year.
  window.casoraDayMonth = function (t, hass, o) {
    o = o || {};
    var w = window.casoraWall(t, hass);
    if (!/^de/i.test(window.casoraLocale ? window.casoraLocale() : 'de-DE')) return window.casoraShortDate(t, hass) + (o.year ? ' ' + w.year : '');
    var two = function (n) { return o.pad ? String(n).padStart(2, '0') : n; };
    return two(w.day) + '.' + two(w.month) + '.' + (o.year ? String(w.year).slice(-2) : '');
  };
  // The countdown in words, one rule for the Day line and the Agenda tile: "noch 55 Min." (running, target = its end) or
  // "in 1 Std. 20 Min." (ahead, target = its start) under 2 hours; '' from 2 hours on, and for an event ahead that
  // starts on another Display day than now. Counted from the whole minute of now (ms), so both callers read alike.
  // (It stays in the casora-day-word block: the markers are the unit tests' loader, not a name.)
  window.casoraCountdown = function (running, target, now, hass) {
    var mins = Math.max(1, Math.round((target - Math.floor(now / 60000) * 60000) / 60000));
    if (mins >= 120 || (!running && window.casoraDayKey(target, hass) !== window.casoraDayKey(now, hass))) return '';
    return (running ? 'noch ' : 'in ') + (mins < 60 ? mins + ' Min.' : Math.floor(mins / 60) + ' Std.' + (mins % 60 ? ' ' + (mins % 60) + ' Min.' : ''));
  };
  // casora-day-word:end
  // casora-home-next:start
  // The line under the Home greeting (#157, variables.casora_greeting_next): next calendar event and next waste pickup.
  window.casoraHomeNext = function (hass, vars, now) {
    if (!vars || vars.casora_greeting_next !== true || !hass) return '';
    var S = hass.states || {}, tr = function (x) { return window.casoraTr ? window.casoraTr(x) : x; };
    var t = now || new Date();
    var word = function (d) {
      return window.casoraDayWord(d, { now: t, hass: hass, tr: tr, past: 'today', weekday: function (x) {
        return x.toLocaleDateString((hass.locale && hass.locale.language) || hass.language || 'de', { weekday: 'long', timeZone: window.casoraTimeZone(hass) });
      } });
    };
    var W = null;
    try { W = window.casoraDevice && window.casoraDevice.waste ? window.casoraDevice.waste(hass, {}) : null; } catch (e) { W = null; }
    var best = null;
    var bins = W && Array.isArray(W.bins) ? W.bins.filter(function (b) { return b && b.days != null && isFinite(b.days) && b.days >= 0; }).sort(function (a, b) { return a.days - b.days; }) : [];
    // #205: while the waste part shows a pickup, a waste calendar picked in the Studio is no next event (the pickup
    // stood in the line twice), nor is an event of another calendar named exactly like a bin on its pickup day.
    var sameBin = function (title, d) {
      var w = window.casoraHomeWall(d, hass), m = String(title).trim().toLowerCase();
      var n = Math.round((Date.UTC(w.year, w.month - 1, w.day) - ymdMs(W.today)) / 86400000);
      return bins.some(function (b) { return b.days === n && String(b.label || '').trim().toLowerCase() === m; });
    };
    // The calendars that count, as on the calendar tile and the screensaver (V26, casoraCalendars); one shown only in
    // the popup (tile: false) is no appointment.
    var cals = window.casoraCalendars ? window.casoraCalendars(hass, null) : [];
    if (window.casoraWasteScan && cals.length) window.casoraWasteScan(hass, cals.map(function (c) { return c.entity; }));
    var calRule = window._casoraCalendar;
    if (calRule && calRule.next && cals.length) {
      // The shared cache pick of the calendar tile (06-kalender.js), so the greeting names the same appointment.
      // The calendars are passed in: the pick would otherwise read them from the page's Home Assistant.
      var pick = calRule.next(S, { calendars: cals }, function (ev) {
        return bins.length && (window.casoraWasteCalendar(hass, ev.cal.entity, W && W.calendar) || sameBin(ev.name, ev.start));
      }, now);
      if (pick) best = { d: pick.start, title: pick.name, allDay: pick.allDay, on: pick.on, also: pick.also };
    } else cals.forEach(function (c) {
      var id = c.entity;
      if (c.tile === false || !S[id]) return;
      if (bins.length && window.casoraWasteCalendar(hass, id, W && W.calendar)) return;
      var a = S[id].attributes || {};
      if (!a.message || !a.start_time) return;
      if (window.casoraCalendarAllows && !window.casoraCalendarAllows(a.message)) return;
      var d = window.casoraCalendarStateTime(a.start_time, hass);
      if (isNaN(d) || (bins.length && sameBin(a.message, d))) return;
      if (!best || d < best.d) best = { d: d, title: a.message, allDay: !!a.all_day, on: S[id].state === 'on' };
    });
    var parts = [];
    if (best) {
      var hm = best.allDay ? '' : ' ' + window.casoraClockAt(best.d, hass);
      parts.push((best.on && !best.allDay ? tr('Jetzt') : word(best.d) + hm) + ' ' + best.title
        // The day's other events (#502), a timed one next to an all-day one with its time; three in all, then a count.
        + (best.also || []).slice(0, 2).map(function (ev) {
          return ', ' + (best.allDay && !ev.allDay ? window.casoraClockAt(ev.start, hass) + ' ' : '') + ev.name;
        }).join('') + ((best.also || []).length > 2 ? ' +' + (best.also.length - 2) : ''));
    }
    // The line is no-i18n (the calendar title is the user's own): the bin name is translated here, as on the waste tile.
    if (bins.length) {
      // The pickup day and W.today as UTC midnights, and counted in UTC (hass), so casoraDayWord's day math gives W.days whatever
      // the zones; the labels are read off the UTC date too.
      var base = ymdMs(W.today);
      var bw = window.casoraDayWord(new Date(base + bins[0].days * 86400000), { now: new Date(base), hass: { locale: { time_zone: 'server' }, config: { time_zone: 'UTC' } }, tr: tr, past: 'today',
        weekday: function (x) { return x.toLocaleDateString((hass.locale && hass.locale.language) || hass.language || 'de', { weekday: 'long', timeZone: 'UTC' }); } });
      parts.push(bw + ' ' + tr(bins[0].label));
    }
    return parts.join(' · ');
  };
  // casora-home-next:end

  window.casoraNotifySources = notifySources;

  // ── Security: level per device/group (security colour system, 03.10.2026) ───────
  // 'ok' = fine, 'warn' = notice, 'alarm' = danger. The security badges colour their
  // icon circle via --casora-security-<level>-color (Soft: sand / orange / red);
  // without these theme variables (Standard, Glass) they keep their previous colours.
  //   ok    locked, closed, alarm armed, camera online
  //   warn  unlocked, open, tilted, alarm disarmed, device offline/unavailable
  //   alarm alarm triggered, lock jammed, open/unlocked while away
  // Away: an alarm panel is armed „away“/„vacation“, or there are persons and all with
  // a known state are gone (unknown persons do not count as away).
  // Only alarm panels and persons are read (button-card's state proxy subscribes a card to every entity it reads;
  // reading all of them made each security badge redraw on every change in the house). Remembered per states
  // object of HA's root element (replaced on every change; button-card's proxy stays the same for a card's life,
  // so keyed by it the answer never changed); a hit still reads the few ids through the caller's states.
  var awayMemo = { S: null, ids: null, r: false };
  function securityAway(hass) {
    var S = hass && hass.states;
    if (!S) return false;
    var root = rootHass(), raw = (root && reg(root) === reg(hass) && root.states) || null;
    if (raw && awayMemo.S === raw) { awayMemo.ids.forEach(function (id) { return S[id]; }); return awayMemo.r; }
    var ids = Object.keys(S).filter(function (id) { return id.indexOf('alarm_control_panel.') === 0 || id.indexOf('person.') === 0; });
    var armedAway = false, persons = 0, known = 0, home = 0;
    ids.forEach(function (id) {
      var s = String((S[id] || {}).state || '').toLowerCase();
      if (id.indexOf('alarm_control_panel.') === 0) { if (s === 'armed_away' || s === 'armed_vacation') armedAway = true; }
      else {
        persons++;
        if (s && s !== 'unknown' && s !== 'unavailable') { known++; if (s === 'home') home++; }
      }
    });
    var r = armedAway || (persons > 0 && known === persons && home === 0);
    if (raw) awayMemo = { S: raw, ids: ids, r: r };
    return r;
  }
  var SEC_RANK = { ok: 0, warn: 1, alarm: 2 };
  function securityLevel(hass, ids) {
    var S = (hass && hass.states) || {};
    var away = null;
    var isAway = function () { if (away === null) away = securityAway(hass); return away; };
    // Group helpers via their members (as casora_badge_security_group).
    var flat = [];
    [].concat(ids || []).forEach(function (id) {
      if (typeof id !== 'string' || id.indexOf('.') < 0) return;
      var m = ((S[id] || {}).attributes || {}).entity_id;
      (id.indexOf('binary_sensor.') === 0 && Array.isArray(m) ? m : [id]).forEach(function (x) {
        if (flat.indexOf(x) < 0) flat.push(x);
      });
    });
    var worst = 'ok';
    var up = function (lv) { if (SEC_RANK[lv] > SEC_RANK[worst]) worst = lv; };
    var contacts = [];
    flat.forEach(function (id) {
      var e = S[id] || {}, a = e.attributes || {};
      var s = String(e.state || '').toLowerCase(), dom = id.split('.')[0];
      var dc = String(a.device_class || '').toLowerCase();
      var dead = !s || s === 'unknown' || s === 'unavailable'
        /* Camera reports „ready“ but delivers no picture (e.g. proxy) – like offline (04.10.2026). */
        || (dom === 'camera' && !!(window._casoraCamDead || {})[id])
        /* Camera tile with „Status von: …“ (casora-core.js casoraCamOffline, 1.1.1). */
        || (dom === 'camera' && !!(window.casoraCamOffline && window.casoraCamOffline(id, S)));
      if (dom === 'binary_sensor') {
        if (dc === 'motion' || dc === 'occupancy' || dc === 'presence') { if (s === 'on' && isAway()) up('alarm'); }
        // #209: smoke, gas, CO or water detected is danger; an offline detector a notice (switches „Rauchmelder“ and
        // „Wassermelder“, #220, on by default; off: as before, only offline counts). Not counted in the Studio: nothing.
        else if (DET_SAFE[dc] && detCfg().exclude.indexOf(id) >= 0) return;
        else if (DET_SAFE[dc] && detCfg()[DET_SAFE[dc] === 'water' ? 'water' : 'smoke']) { if (dead) up('warn'); else if (s === 'on') up('alarm'); }
        else if (dc === 'door' || dc === 'window' || dc === 'garage_door' || dc === 'opening' || !dc) contacts.push(id);
        else if (dead) up('warn');
        return;
      }
      if (dead) { up('warn'); return; }
      if (dom === 'lock') up(s === 'jammed' ? 'alarm' : (s === 'locked' || s === 'locking') ? 'ok' : isAway() ? 'alarm' : 'warn');
      else if (dom === 'alarm_control_panel') up(s === 'triggered' ? 'alarm' : (s === 'disarmed' || s === 'pending') ? 'warn' : 'ok');
      else if (dom === 'cover') {
        // A gate within security.closed_up_to counts as closed (issue 138, window.casoraCoverOpen in 34-security-covers.js).
        var gOpen = window.casoraCoverOpen ? window.casoraCoverOpen(e, 'gate') : (s === 'open' || s === 'opening');
        if (['garage', 'gate', 'door'].indexOf(dc) >= 0 && gOpen) up(isAway() ? 'alarm' : 'warn');
      }
    });
    // #141: a door/window that counts only when nobody is home is fine while someone is (casoraContacts().quiet).
    if (contacts.length) {
      var cq = contactsOnce(hass), quiet = cq.quiet || [];
      if (quiet.length) contacts = contacts.filter(function (x) { return quiet.indexOf(x) < 0 && quiet.indexOf((cq.sub || {})[x]) < 0; });
    }
    // Doors/windows: contact + tilt sensor (+ combined sensor) are one opening.
    if (contacts.length) openings(hass, contacts).forEach(function (u) {
      if (u.state === 'open') up(isAway() ? 'alarm' : 'warn');
      else if (u.state === 'tilted' || u.state === 'dead') up('warn');
    });
    return worst;
  }
  /* Locks counted the same everywhere (review 2, T03: ring 3, list 4, tile 2): lock tile, locks badge, security
     badge and its popup. unlocked = unlocked/open/opening/unlocking, jammed = jammed, dead = unavailable/unknown/
     missing; locked/locking are fine. { tot, unlocked, jammed, dead, locked }. */
  window.casoraLockTally = function (states, ids) {
    var S = states || {}, t = { tot: 0, unlocked: 0, jammed: 0, dead: 0, locked: 0 };
    (ids || []).forEach(function (id) {
      if (typeof id !== 'string' || id.indexOf('lock.') !== 0) return;
      t.tot++;
      var s = String((S[id] || {}).state || '').toLowerCase();
      if (!s || s === 'unavailable' || s === 'unknown') t.dead++;
      else if (s === 'jammed') t.jammed++;
      else if (s === 'locked' || s === 'locking') t.locked++;
      else t.unlocked++;
    });
    return t;
  };
  // Its words, each state named apart: „2 entriegelt · 1 klemmt · 1 offline“, all fine „Alle verriegelt“.
  window.casoraLockText = function (t) {
    if (!t || !t.tot) return '';
    var p = [];
    if (t.unlocked) p.push(t.unlocked === t.tot && t.tot > 1 ? 'Alle entriegelt' : t.tot === 1 ? 'Entriegelt' : t.unlocked + ' entriegelt');
    if (t.jammed) p.push(t.tot === 1 ? 'Klemmt' : t.jammed === 1 ? '1 klemmt' : t.jammed + ' klemmen');
    if (t.dead) p.push(t.tot === 1 ? 'Offline' : t.dead + ' offline');
    if (!p.length) return t.tot === 1 ? 'Verriegelt' : 'Alle verriegelt';
    return p.join(' · ');
  };
  window.casoraSecurityAway = securityAway;
  window.casoraSecurityLevel = securityLevel;

  // ── Detectors in security (#209) ──────────────────────────────────────────────────────────
  // Smoke, gas, CO and water detectors (binary_sensor device_class smoke/gas/carbon_monoxide/moisture) count under
  // Security: one that reports is danger and leads the badge („Rauch · Küche“), an offline one a notice. Motion,
  // occupancy and presence sensors count only while nobody is home (securityAway) – „Bewegung · Flur“. Settings ›
  // Home & devices › Security: security.smoke_detectors (smoke, gas, CO) and security.water_detectors (#220, both on by
  // default, stored only as false; without them the common switch of #209, security.detectors, decides for both) and
  // security.motion (off by default, stored only as true). Switched off, nothing of this kind counts (as before #209).
  // security.detectors_exclude (#220): single detectors that never count. Home takes the whole house, a room the
  // detectors of its Home Assistant area (by the room's name) plus its own security entries.
  //   casoraSecDetCfg()                                → { detectors, smoke, water, motion, exclude }
  //   casoraSecDetHouse(hass)                          → the house's detectors { ids, kind, area } (Studio picker)
  //   casoraSecDetKind(id, states)                     → 'smoke'|'gas'|'co'|'water'|'motion'|'vibration'|null
  //   casoraSecDetectors(hass, v, where, user, own)    → { safety: [ids], motion: [ids], kind: {id}, area: {id} }
  //   casoraSecCount(states, hass, v, user, el)        → the security group badge's count (casora_badge_security_group)
  // device_class safety stays out: integrations use it for many things that are no danger to the house.
  var DET_SAFE = { smoke: 'smoke', gas: 'gas', carbon_monoxide: 'co', moisture: 'water' };
  var DET_MOVE = { motion: 1, occupancy: 1, presence: 1 };
  function detCfg() {
    var s = (window.CASORA_SETTINGS || {}).security;
    s = s && typeof s === 'object' ? s : {};
    var common = s.detectors !== false;
    var smoke = typeof s.smoke_detectors === 'boolean' ? s.smoke_detectors : common;
    var water = typeof s.water_detectors === 'boolean' ? s.water_detectors : common;
    var exclude = (Array.isArray(s.detectors_exclude) ? s.detectors_exclude : []).filter(function (x) { return typeof x === 'string' && x; });
    return { detectors: smoke || water, smoke: smoke, water: water, motion: s.motion === true, exclude: exclude };
  }
  window.casoraSecDetCfg = detCfg;
  function detKind(S, id) {
    if (typeof id !== 'string' || id.indexOf('binary_sensor.') !== 0) return null;
    var dc = String((((S || {})[id] || {}).attributes || {}).device_class || '').toLowerCase();
    return DET_SAFE[dc] || (DET_MOVE[dc] ? 'motion' : dc === 'vibration' ? 'vibration' : null);
  }
  window.casoraSecDetKind = function (id, states) { return detKind(states, id); };
  var foldName = function (s) {
    return String(s == null ? '' : s).trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  };
  // #220: a weather station's rain sensor is a moisture binary_sensor too, but no leak in the house. Words of a leak
  // (on the entity or its device) keep a sensor counting; else rain words on the entity, weather words on its device
  // (name, model, manufacturer), a weather integration, or a device that also measures rain or wind or has a weather
  // entity make it weather. An outdoor area (OUTDOOR, as the weather popup's outdoor sensor) only adds to a device
  // that also measures the air (temperature, humidity, pressure, light) – a leak sensor in the garden still counts.
  var DET_LEAK = /leak|leck|flood|ueberflut|ueberschwemm|wassermelder|wasserleck|wasseralarm|water ?alarm|water ?detector|wasserstopp|aquastop/;
  var DET_RAIN = /(^|[^a-z])(rain|raining|regen(?!er)|regnet|precipitation|niederschlag|pluie|lluvia|pioggia|neerslag)/;
  var DET_WX_DEV = /weather|wetter|station|(^|[^a-z])(rain|regen(?!er))|niederschlag|precipitation|ecowitt|davis|froggit|bresser|ambient ?weather|weatherflow|tempest|fine ?offset|meteo|pluvio|anemo/;
  var DET_WX_PLATFORM = /^(ecowitt|weatherflow|weatherflow_cloud|ambient_station|ambient_network|davis_vantage|weatherlink|meteobridge|smartweatherudp|wh2600|froggit|bresser)$/;
  var DET_WX_DC = { precipitation: 1, precipitation_intensity: 1, wind_speed: 1, wind_direction: 1 };
  var DET_AIR_DC = { temperature: 1, humidity: 1, atmospheric_pressure: 1, pressure: 1, illuminance: 1, irradiance: 1 };
  function detWeather(hass, id, devInfo) {
    var S = (hass && hass.states) || {}, e = reg(hass)[id] || {}, d = (e.device_id && devs(hass)[e.device_id]) || {};
    var A = (hass && hass.areas) || {};
    var words = function (x) { return foldName(x).replace(/[_.\-]+/g, ' '); };
    var ent = words([id, ((S[id] || {}).attributes || {}).friendly_name, e.name, e.original_name, e.translation_key].join(' '));
    var dev = words([d.name_by_user, d.name, d.model, d.model_id, d.manufacturer].join(' '));
    if (DET_LEAK.test(ent) || DET_LEAK.test(dev)) return false;
    if (DET_RAIN.test(ent) || DET_WX_DEV.test(dev) || DET_WX_PLATFORM.test(String(e.platform || ''))) return true;
    var info = e.device_id ? devInfo(e.device_id) : null;
    if (!info) return false;
    if (info.wx) return true;
    var aid = e.area_id || d.area_id;
    return !!(info.air && aid && A[aid] && OUTDOOR.test(foldName(A[aid].name)));
  }
  // The house's detectors, once per states object of HA's root element (as casoraContacts): hidden, disabled,
  // config entities, groups, vehicles and sensors with a location (a shop, a station) are left out, and a weather
  // station's rain sensor (#220, detWeather). A diagnostic smoke/water/gas/CO sensor counts (wmbusmeters files a smoke
  // detector's alarm as diagnostic, the user sets it to smoke); diagnostic motion stays out.
  function detHouse(hass) {
    var S = (hass && hass.states) || {}, R = reg(hass), D = devs(hass), A = (hass && hass.areas) || {};
    var ids = [], kind = {}, area = {};
    // Motion of things that move or watch on their own is no motion in the house: an e-bike's „in motion“ (a device
    // with a tracker or an odometer) and a camera's object detection (person, car, pet … – the camera tiles report it).
    var odd = null;
    var oddDev = function (dev) {
      if (!odd) {
        odd = {};
        Object.keys(R).forEach(function (k) {
          var d = R[k] && R[k].device_id;
          if (!d) return;
          if (k.indexOf('device_tracker.') === 0 || k.indexOf('camera.') === 0
            || (k.indexOf('sensor.') === 0 && VEHICLE_KEYS.test(String(R[k].translation_key || '')))) odd[d] = true;
        });
      }
      return !!odd[dev];
    };
    // Per device: does it measure weather (rain, wind, a weather entity) or the air (not diagnostic)? (#220)
    var meas = null;
    var devInfo = function (dev) {
      if (!meas) {
        meas = {};
        Object.keys(R).forEach(function (k) {
          var x = R[k], d = x && x.device_id;
          if (!d || x.entity_category) return;
          var m = meas[d] = meas[d] || { wx: false, air: false };
          if (k.indexOf('weather.') === 0) { m.wx = true; return; }
          if (k.indexOf('sensor.') !== 0) return;
          var dc = String(((S[k] || {}).attributes || {}).device_class || '').toLowerCase();
          if (DET_WX_DC[dc]) m.wx = true;
          else if (DET_AIR_DC[dc]) m.air = true;
        });
      }
      return meas[dev] || null;
    };
    // #369: a vibration sensor guards a window or door only when its device also has the contact (glass break). Others
    // sit on washing machines or beds; the badge's own entries may still name one.
    var atOpening = null;
    var opensToo = function (dev) {
      if (!atOpening) {
        atOpening = {};
        Object.keys(R).forEach(function (k) {
          if (k.indexOf('binary_sensor.') !== 0 || !R[k] || !R[k].device_id) return;
          if (/^(window|door|opening)$/.test(String(((S[k] || {}).attributes || {}).device_class || ''))) atOpening[R[k].device_id] = true;
        });
      }
      return !!(dev && atOpening[dev]);
    };
    Object.keys(S).forEach(function (id) {
      var k = detKind(S, id);
      if (!k) return;
      var e = R[id] || {}, a = (S[id] && S[id].attributes) || {};
      if (k === 'vibration' && !opensToo(e.device_id)) return;
      if (e.hidden || e.hidden_by || e.disabled_by) return;
      if (e.entity_category && (e.entity_category !== 'diagnostic' || k === 'motion' || k === 'vibration')) return;
      if (Array.isArray(a.entity_id) || (a.latitude != null && a.longitude != null) || isVehicle(hass, id)) return;
      if (k === 'motion' && e.device_id && oddDev(e.device_id)) return;
      if (k === 'water' && detWeather(hass, id, devInfo)) return;
      var aid = e.area_id || (e.device_id && D[e.device_id] ? D[e.device_id].area_id : null);
      ids.push(id); kind[id] = k; area[id] = aid && A[aid] ? String(A[aid].name || '') : '';
    });
    return { ids: ids, kind: kind, area: area };
  }
  var detShared = { S: null, R: null, A: null, v: null };
  var detHouseShared = function (hass) {
    var root = rootHass(), raw = root && root.states;
    if (!raw || !hass || reg(hass) !== reg(root)) return detHouse(hass);
    if (detShared.S !== raw || detShared.R !== reg(root) || detShared.A !== root.areas) {
      detShared = { S: raw, R: reg(root), A: root.areas, v: detHouse(raw === hass.states ? hass : Object.assign({}, hass, { states: raw })) };
    }
    return detShared.v;
  };
  window.casoraSecDetHouse = function (hass) { return detHouseShared(hass); };
  // Home or a room? v.place wins (phone templates), else where: 'home' | 'room' | the card (casoraOnHomeView).
  var detOnHome = function (v, where) {
    if (v && v.place) return v.place === 'home';
    if (where === 'home') return true;
    return !!where && typeof where === 'object' && typeof window.casoraOnHomeView === 'function' && window.casoraOnHomeView(where) === true;
  };
  window.casoraSecDetOnHome = detOnHome;
  window.casoraSecDetectors = function (hass, v, where, user, own) {
    var cfg = detCfg(), out = { safety: [], motion: [], kind: {}, area: {}, cfg: cfg };
    if (!cfg.detectors && !cfg.motion) return out;
    v = v || {};
    var S = (hass && hass.states) || {}, house = detHouseShared(hass);
    var home = detOnHome(v, where);
    var room = foldName(v.room_name || v.aqi_room_name || v._name || '');
    var list = home ? house.ids.slice() : room ? house.ids.filter(function (id) { return foldName(house.area[id]) === room; }) : [];
    // The badge's own entries (security_entity_1…8, or the badge's entities): groups through their members.
    var mine = own;
    if (!Array.isArray(mine)) {
      mine = Array.isArray(v.entities) ? v.entities.slice() : [];
      for (var i = 1; i <= 8; i++) if (v['security_entity_' + i]) mine.push(v['security_entity_' + i]);
    }
    mine.forEach(function (x) {
      if (typeof x !== 'string' || x.indexOf('binary_sensor.') !== 0) return;
      var m = ((S[x] || {}).attributes || {}).entity_id;
      (Array.isArray(m) ? m : [x]).forEach(function (y) { if (list.indexOf(y) < 0 && detKind(S, y)) list.push(y); });
    });
    // #220: what the Studio leaves out never counts, also as the badge's own entry.
    if (cfg.exclude.length) list = list.filter(function (id) { return cfg.exclude.indexOf(id) < 0; });
    var sees = function (x) { return typeof window.casoraSeesEntity !== 'function' || window.casoraSeesEntity(x, user); };
    list.forEach(function (id) {
      if (!sees(id)) return;
      var k = house.kind[id] || detKind(S, id);
      if (k === 'motion' || k === 'vibration') { if (!cfg.motion) return; out.motion.push(id); }
      else if (k) { if (!(k === 'water' ? cfg.water : cfg.smoke)) return; out.safety.push(id); }
      else return;
      out.kind[id] = k;
      out.area[id] = house.area[id] != null ? house.area[id] : '';
    });
    return out;
  };
  // Words for what reports (German, phrases/en.json): with the room on Home when all of one kind are in one room
  // („Rauch · Küche“), else „Rauch erkannt“. hits: [{ id, kind, area }].
  var DET_WORD = { smoke: 'Rauch', gas: 'Gas', co: 'Kohlenmonoxid', water: 'Wasser', motion: 'Bewegung', vibration: 'Erschütterung' };
  var DET_ICON = { smoke: 'attention2', gas: 'attention2', co: 'co', water: 'humidity', motion: 'motion', vibration: 'motion' };
  var DET_ORDER = ['smoke', 'gas', 'co', 'water', 'vibration', 'motion'];
  window.casoraSecDetWords = function (hits, home) {
    var out = [];
    DET_ORDER.forEach(function (k) {
      var mine = (hits || []).filter(function (h) { return h.kind === k; });
      if (!mine.length) return;
      var areas = mine.map(function (h) { return h.area || ''; }).filter(function (a, i, l) { return l.indexOf(a) === i; });
      var word = home && areas.length === 1 && areas[0] ? DET_WORD[k] + ' · ' + areas[0] : DET_WORD[k] + ' erkannt';
      out.push({ kind: k, n: mine.length, word: word, icon: DET_ICON[k], ids: mine.map(function (h) { return h.id; }) });
    });
    return out;
  };

  // ── The security group badge's count (casora_badge_security_group: name, icon, styles; #209 one place) ─────────
  // r: triggered, disarmed, locks, lockJammed, lockDead, doors, windows, doorsTilted, windowsTilted, gates, camDead,
  // covers, danger (detectors reporting), dangerWords, detDead (detDeadSmoke, detDeadWater), motion (only while away), motionWords, insecure,
  // problem, level ('ok'|'warn'|'alarm'), ids. el: the card (Home view?), as `this` in the template.
  window.casoraSecCount = function (states, hass, v, user, el) {
    var S = states || (hass && hass.states) || {};
    v = v || {};
    var arr = function (x) { return Array.isArray(x) ? x : (x ? [x] : []); };
    var st = function (id) { var e = S[id]; return String(e && e.state != null ? e.state : '').toLowerCase(); };
    var cams = arr(v.cameras);
    // Group helpers (e.g. „Fenster“ without a device class) count through their members.
    var flat = function (id) {
      var m = id.indexOf('binary_sensor.') === 0 && S[id] && S[id].attributes && S[id].attributes.entity_id;
      return Array.isArray(m) ? m : [id];
    };
    // Home: every door and window of the house counts, also without entries of its own (#39).
    var home = v.place ? v.place === 'home' : !!(window.casoraOnHomeView && window.casoraOnHomeView(el));
    var cc = home && window.casoraContacts ? window.casoraContacts(hass) : null;
    var house = [];
    if (cc) (cc.groups || []).forEach(function (g) {
      (g.members || []).forEach(function (x) {
        if ((cc.excl || []).indexOf(x) >= 0) return;
        house.push(x);
        // A contact's tilt sensor sits in excl, but openings() needs it to tell „tilted“ (Prüfrunde u07-05).
        if (cc.tilt && cc.tilt[x]) house.push(cc.tilt[x]);
      });
    });
    var ids = [];
    [v.alarm_entity, v.doors_entity, v.windows_entity, v.lock_entity, v.lock_entity_2].concat(arr(v.locks), arr(v.entities), cams, house)
      .filter(function (x) { return typeof x === 'string' && x.indexOf('.') >= 0; })
      .forEach(function (x) { flat(x).forEach(function (y) { if (ids.indexOf(y) < 0) ids.push(y); }); });
    // „Wer sieht das?“ of the tiles (casora-core.js): what is hidden does not count.
    ids = ids.filter(function (x) { return !window.casoraSeesEntity || window.casoraSeesEntity(x, user); });
    var r = { triggered: false, disarmed: false, locks: 0, lockJammed: 0, lockDead: 0, doors: 0, windows: 0, doorsTilted: 0,
      windowsTilted: 0, gates: 0, camDead: 0 };
    ids.forEach(function (id) {
      var dom = id.split('.')[0], s = st(id), a = (S[id] && S[id].attributes) || {};
      var dc = String(a.device_class || '').toLowerCase();
      var dead = !s || s === 'unavailable' || s === 'unknown';
      if (dom === 'alarm_control_panel') { if (s === 'triggered') r.triggered = true; else if (s === 'disarmed') r.disarmed = true; }
      // Unlocked, jammed and offline apart, as everywhere (window.casoraLockTally, review 2 T03).
      else if (dom === 'lock') { if (dead) r.lockDead++; else if (s === 'jammed') r.lockJammed++; else if (s !== 'locked' && s !== 'locking') r.locks++; }
      else if (dom === 'camera') { if (dead || (window._casoraCamDead || {})[id] || (window.casoraCamOffline && window.casoraCamOffline(id, S))) r.camDead++; }
      else if (dom === 'cover') {
        if (['garage', 'gate', 'door'].indexOf(dc) >= 0 && (window.casoraCoverOpen ? window.casoraCoverOpen(S[id], 'gate') : (s === 'open' || s === 'opening'))) r.gates++;
      }
    });
    // Doors/windows: contact + tilt sensor (+ combined sensor) are one opening.
    openings(hass, ids.filter(function (id) { return id.indexOf('binary_sensor.') === 0; })).forEach(function (u) {
      var win = u.kind === 'window' || (u.main && u.main === v.windows_entity);
      if (u.state === 'tilted') { if (win) r.windowsTilted++; else r.doorsTilted++; }
      else if (u.state === 'open') { if (win) r.windows++; else r.doors++; }
    });
    // Home: selected covers open in the evening and at night (#76, scripts/local/34-security-covers.js).
    r.covers = window._casoraSecCovers ? window._casoraSecCovers.count(S, hass, user, v, el) : 0;
    // #209: detectors of the house (Home) or the room's area, and the badge's own ones.
    var det = window.casoraSecDetectors(hass, v, home ? 'home' : 'room', user, ids);
    var hits = [], moves = [];
    r.detDead = 0; r.detDeadSmoke = 0; r.detDeadWater = 0;
    det.safety.forEach(function (id) {
      var s = st(id);
      if (!s || s === 'unavailable' || s === 'unknown') { r.detDead++; if (det.kind[id] === 'water') r.detDeadWater++; else r.detDeadSmoke++; }
      else if (s === 'on') hits.push({ id: id, kind: det.kind[id], area: det.area[id] });
    });
    // Motion reads its sensors only while away: at home it never counts, and the badge need not redraw on it.
    if (det.motion.length && securityAway(hass)) det.motion.forEach(function (id) {
      if (st(id) === 'on') moves.push({ id: id, kind: det.kind[id], area: det.area[id] });
    });
    r.danger = hits.length;
    r.dangerWords = window.casoraSecDetWords(hits, home);
    r.motion = moves.length;
    r.motionWords = window.casoraSecDetWords(moves, home);
    r.detectors = det.safety.length;
    r.insecure = r.triggered || r.disarmed || !!(r.locks || r.lockJammed || r.doors || r.windows || r.doorsTilted || r.windowsTilted
      || r.gates || r.covers || r.danger || r.motion);
    r.problem = !!(r.camDead || r.lockDead || r.detDead);
    // Level = worst state: triggered, a detector reporting or motion while away = danger; else a notice for everything
    // the line names, danger too for a jammed lock or something open while away (securityLevel).
    if (r.triggered || r.danger || r.motion) r.level = 'alarm';
    else if (r.insecure || r.problem) r.level = securityLevel(hass, ids) === 'alarm' ? 'alarm' : 'warn';
    else r.level = 'ok';
    r.ids = ids.concat(det.safety.filter(function (x) { return ids.indexOf(x) < 0; }));
    return r;
  };

  // ── Security: one word and one colour per state (Soft, 05.10.2026) ────────
  // In the Soft look tile, badges, popups and notifications say the same word for the same
  // state and take the same level colour. null = no word of its own (the caller keeps its
  // text). Standard/Glass do not ask these helpers.
  // Friendly words instead of „Scharf · Bypass“ (05.10.2026): active/off; bypass is „Bypass“ again (06.10.2026)
  // (single sensors are excluded), away is „Abwesend“ (05.10.2026, formerly „Unterwegs“).
  var ALARM_MODE = { armed_home: 'Zuhause', armed_away: 'Abwesend', armed_night: 'Nacht',
    armed_vacation: 'Urlaub', armed_custom_bypass: 'Bypass' };
  var SEC_WORD = {
    alarm_control_panel: { disarmed: 'Aus', triggered: 'Alarm!' },
    lock: { locked: 'Verriegelt', unlocked: 'Entriegelt', jammed: 'Klemmt', open: 'Geöffnet' },
  };
  window.casoraSecurityWord = function (id, s) {
    var dom = String(id || '').split('.')[0];
    var st = String(s == null ? '' : s).toLowerCase();
    if (dom === 'alarm_control_panel' && ALARM_MODE[st]) return 'Aktiv · ' + ALARM_MODE[st];
    return (SEC_WORD[dom] || {})[st] || null;
  };
  window.casoraSecurityAlarmMode = function (s) { return ALARM_MODE[String(s || '').toLowerCase()] || null; };
  // Level colour as a CSS value; fallback = previous colour (Standard/Glass do not set the variable).
  window.casoraSecurityColor = function (lv, fallback) {
    return 'var(--casora-security-' + (lv || 'ok') + '-color' + (fallback ? ', ' + fallback : '') + ')';
  };

  // ── Order of a group badge's sub-entries (security_sub_order 01.11.2026, climate_sub_order 01.11.2026) ─────────
  // The Studio's "Order" list in the security and the climate badge: one key per kind of entry. It orders the badge's
  // sub-line (security: casoraSecuritySummary, o.order), its sub-badges (expanded row, separate badges, phone rows;
  // layout-card config casora_sec_order / casora_clim_order, hook below) and so the badge's popup, which reads its rows
  // from those sub-badges (35-phone-hub.js). Keys missing from the list follow in their usual order, unknown keys in
  // the list are ignored. Without a list (or an empty one) the sub-line keeps its own order and the sub-badges follow
  // KEYS – the usual order (owner, 01.11.2026: one usual order everywhere).
  // window.casoraSubOrder(KEYS, keyOfCard) builds one such API; casoraSecSub and casoraClimSub are the two of them:
  //   .KEYS                     – all keys, the Studio's default order
  //   .keyOfCard(cfg, states)   → key of a sub-badge card config, undefined for any other card
  //   .clean(order)             → the known keys of a saved list, each once
  //   .sort(list, order, keyOf) → new list, stable
  //   .cards(cards, order, states) → cards with only this badge's sub-badges reordered among their slots (no order: KEYS)
  //   casoraSecSub.keyOf(id, states) → key of one security entity
  if (!window.casoraSecSub || !window.casoraClimSub) {
    (function () {
      var make = function (KEYS, keyOfCard) {
        var clean = function (order) {
          var out = [];
          (Array.isArray(order) ? order : []).forEach(function (k) { if (KEYS.indexOf(k) >= 0 && out.indexOf(k) < 0) out.push(k); });
          return out;
        };
        var sort = function (list, order, key) {
          var o = clean(order);
          if (!o.length || !Array.isArray(list)) return list;
          // Kinds missing from the list follow in the usual order (KEYS), entries without a kind last.
          var rank = function (x) {
            var k = key(x), i = o.indexOf(k);
            if (i >= 0) return i;
            var j = KEYS.indexOf(k);
            return o.length + (j < 0 ? KEYS.length : j);
          };
          return list.map(function (x, i) { return { x: x, i: i, r: rank(x) }; })
            .sort(function (a, b) { return a.r - b.r || a.i - b.i; })
            .map(function (e) { return e.x; });
        };
        var cards = function (list, order, states) {
          if (!Array.isArray(list)) return list;
          if (!clean(order).length) order = KEYS;
          var at = [], sub = [];
          list.forEach(function (c, i) { if (keyOfCard(c, states) !== undefined) { at.push(i); sub.push(c); } });
          var sorted = sort(sub, order, function (c) { return keyOfCard(c, states); });
          var out = list.slice();
          at.forEach(function (i, j) { out[i] = sorted[j]; });
          return out;
        };
        return { KEYS: KEYS, keyOfCard: keyOfCard, clean: clean, sort: sort, cards: cards };
      };
      window.casoraSubOrder = make;
      var tplHit = function (cfg, TPL) {
        if (!cfg || typeof cfg !== 'object') return undefined;
        var t = [].concat(cfg.template || []);
        for (var i = 0; i < t.length; i++) if (Object.prototype.hasOwnProperty.call(TPL, t[i])) return t[i];
        return undefined;
      };

      // Security: alarm, doors, windows, gates, locks, blinds, detectors, motion (#209), cameras, other (the sub-line's
      // order; doors and windows side by side, owner 08.11.2026).
      var GATE = ['garage', 'gate', 'door'];
      var low = function (x) { return String(x == null ? '' : x).toLowerCase(); };
      var keyOf = function (id, states) {
        if (typeof id !== 'string' || id.indexOf('.') < 0) return null;
        var S = states || {}, dom = id.split('.')[0], st = S[id] || {}, a = st.attributes || {};
        var dc = low(a.device_class);
        if (dom === 'alarm_control_panel') return 'alarm';
        if (dom === 'lock') return 'locks';
        if (dom === 'camera') return 'cameras';
        if (dom === 'cover') return GATE.indexOf(dc) >= 0 ? 'gates' : 'covers';
        if (dom !== 'binary_sensor') return 'other';
        // A group helper without a class of its own: its first member's class.
        if (!dc && Array.isArray(a.entity_id) && a.entity_id.length) dc = low(((S[a.entity_id[0]] || {}).attributes || {}).device_class);
        // #209: smoke, gas, CO and water detectors; motion, occupancy and presence sensors.
        if (DET_SAFE[dc]) return DET_SAFE[dc] === 'water' ? 'water' : 'smoke';
        if (DET_MOVE[dc]) return 'motion';
        var nm = id + ' ' + (a.friendly_name || '');
        if (dc === 'window' || (dc !== 'door' && dc !== 'garage_door' && /fenster|window/i.test(nm))) return 'windows';
        if (['door', 'garage_door', 'opening', ''].indexOf(dc) >= 0) return 'doors';
        return 'other';
      };
      var SEC_TPL = { casora_badge_lock_group: 'locks', casora_badge_camera_group: 'cameras', casora_badge_security_covers: 'covers',
        casora_badge_security_detectors: 'smoke', casora_badge_security_motion: 'motion',
        casora_badge_contact_group: null, casora_badge_security: null };
      var secCard = function (cfg, states) {
        var hit = tplHit(cfg, SEC_TPL);
        if (hit === undefined) return undefined;
        // The detectors' badge is one template for both rows: variables.kind 'smoke' (also gas, CO) or 'water'.
        if (hit === 'casora_badge_security_detectors') return ((cfg.variables || {}).kind === 'water') ? 'water' : 'smoke';
        if (SEC_TPL[hit]) return SEC_TPL[hit];
        var kind = ((cfg.variables || {}).contacts_kind);
        if (kind === 'door' || kind === 'window') return kind + 's';
        return keyOf(cfg.entity, states);
      };
      window.casoraSecSub = make(['alarm', 'doors', 'windows', 'gates', 'locks', 'covers', 'smoke', 'water', 'motion', 'cameras', 'other'], secCard);
      window.casoraSecSub.keyOf = keyOf;

      // Climate: temperature, humidity, air quality, blinds (the sub-row's order in button_card_templates.json).
      var CLIM_TPL = { casora_badge_temp: 'temp', casora_badge_humidity: 'humidity', casora_badge_air_quality: 'quality',
        casora_badge_climate_covers: 'covers' };
      window.casoraClimSub = make(['temp', 'humidity', 'quality', 'covers'], function (cfg) {
        var hit = tplHit(cfg, CLIM_TPL);
        return hit === undefined ? undefined : CLIM_TPL[hit];
      });

      // layout-card: a row of sub-badges with casora_sec_order / casora_clim_order (button_card_templates.json) gets its
      // cards in that order before it builds them, so the DOM order is the order everywhere (also for the popup's
      // rows). The order used stays on the element (__casoraSubOrder) for the popup's extra rows (35-phone-hub.js).
      var ROWS = { casora_sec_order: window.casoraSecSub, casora_clim_order: window.casoraClimSub };
      var hook = function (C) {
        if (!C || !C.prototype || C.prototype.__casoraSubOrderHook) return;
        var orig = C.prototype.setConfig;
        if (typeof orig !== 'function') return;
        C.prototype.__casoraSubOrderHook = true;
        C.prototype.setConfig = function (cfg) {
          try {
            if (cfg && Array.isArray(cfg.cards)) {
              var ha = null, S = null;
              Object.keys(ROWS).forEach(function (prop) {
                if (!Object.prototype.hasOwnProperty.call(cfg, prop)) return;
                if (!S) { ha = document.querySelector('home-assistant'); S = (ha && ha.hass && ha.hass.states) || {}; }
                cfg = Object.assign({}, cfg, { cards: ROWS[prop].cards(cfg.cards, cfg[prop], S) });
                var used = Object.assign({}, this.__casoraSubOrder);
                used[prop] = cfg[prop];
                this.__casoraSubOrder = used;
              }, this);
            }
          } catch (e) { /* keep the row as it is */ }
          return orig.call(this, cfg);
        };
      };
      try {
        if (window.customElements) {
          var LC = customElements.get('layout-card');
          if (LC) hook(LC);
          else customElements.whenDefined('layout-card').then(function () { hook(customElements.get('layout-card')); });
        }
      } catch (e) { /* no custom elements (tests) */ }
    })();
  }

  // ── Most important finding of the security sub-line (owner, 13.11.2026) ─────────
  // Rank as everywhere in the badge: a jammed lock first (casoraSecurityLevel: always „alarm“; a triggered alarm says
  // „Alarm!“ alone before this is asked), then what is open (doors, windows, gates, locks, blinds), then what is
  // tilted, then what is offline (the old lead word: „N offen“, else tilted, else offline), then „Alarm aus“: an alarm
  // that is off is normal by day and must not push the real findings aside (owner, 14.11.2026, „2B“). Within one rank
  // the line's own order decides (the usual one or the Studio's security_sub_order). L = the list of
  // casoraSecuritySummary ([word, icon, number, offline?, key, kind]); returns the index of the lead, -1 if empty.
  // #209: a smoke, gas, CO or water detector that reports leads everything, motion while away comes right after a
  // jammed lock.
  var SEC_LEAD_RANK = { danger: 0, jammed: 1, motion: 2, open: 3, tilted: 4, offline: 5, disarmed: 6 };
  window.casoraSecLead = function (L) {
    var best = -1, r = 99;
    (L || []).forEach(function (x, i) {
      var k = SEC_LEAD_RANK[x && x[5]];
      if (k === undefined) k = 7;
      if (k < r) { r = k; best = i; }
    });
    return best;
  };

  // ── Sub-line of the security group badge (Soft/Fog, 06.10.2026) ─────────
  // sec = count from casora_badge_security_group (triggered, disarmed, locks, doors, gates,
  // windows, windowsTilted, doorsTilted, covers, lockDead, camDead, insecure, problem).
  // o.summary: 'short' (default) = small icons with a number, 'detailed' = list in words.
  // o.alarmState: state of the alarm panel (for „Aktiv · Abwesend“).
  // o.order: security_sub_order (casoraSecSub), the Studio's own order of the kinds.
  // Returns { text, html }: text is always the list in words (also for tooltip/screen reader),
  // html only for 'short' with findings, otherwise null.
  // Order: door, window open, tilted, gate, lock, covers, offline, alarm off (last: the real findings first, 2B).
  window.casoraSecuritySummary = function (sec, o) {
    var S = sec || {};
    o = o || {};
    var n = function (c, one, many) { return c === 1 ? one : c + ' ' + many; };
    if (S.triggered) return { text: 'Alarm!', html: null };
    if (!S.insecure && !S.problem) {
      var al = String(o.alarmState || '').toLowerCase();
      return { text: ALARM_MODE[al] ? 'Aktiv · ' + ALARM_MODE[al] : 'Alles sicher', html: null };
    }
    // [word, icon, number, offline?, key, kind]; kind ranks the lead (casoraSecLead); words with a number are in phrases/en.json.
    var L = [];
    // #209: detectors that report („Rauch · Küche“) and motion while away („Bewegung · Flur“), casoraSecCount.
    (S.dangerWords || []).forEach(function (d) { L.push([d.word, d.icon, d.n, false, d.kind === 'water' ? 'water' : 'smoke', 'danger']); });
    (S.motionWords || []).forEach(function (d) { L.push([d.word, d.icon, d.n, false, 'motion', 'motion']); });
    if (S.doors) L.push([n(S.doors, 'Tür offen', 'Türen offen'), 'door-open', S.doors, false, 'doors', 'open']);
    if (S.windows) L.push([n(S.windows, 'Fenster offen', 'Fenster offen'), 'window-open', S.windows, false, 'windows', 'open']);
    if (S.windowsTilted) L.push([n(S.windowsTilted, 'Fenster gekippt', 'Fenster gekippt'), 'window-tilt', S.windowsTilted, false, 'windows', 'tilted']);
    if (S.doorsTilted) L.push([n(S.doorsTilted, 'Tür gekippt', 'Türen gekippt'), 'window-tilt', S.doorsTilted, false, 'doors', 'tilted']);
    if (S.gates) L.push([n(S.gates, 'Tor offen', 'Tore offen'), 'garage', S.gates, false, 'gates', 'open']);
    if (S.locks) L.push([n(S.locks, 'Schloss offen', 'Schlösser offen'), 'lock-open', S.locks, false, 'locks', 'open']);
    if (S.lockJammed) L.push([S.lockJammed === 1 ? 'Schloss klemmt' : S.lockJammed + ' Schlösser klemmen', 'lock-unlocking', S.lockJammed, false, 'locks', 'jammed']);
    // Selected covers open in the evening/night (#76, 34-security-covers.js), Home only.
    if (S.covers) L.push([n(S.covers, 'Jalousie offen', 'Jalousien offen'), 'cover_open', S.covers, false, 'covers', 'open']);
    if (S.lockDead) L.push([n(S.lockDead, 'Schloss offline', 'Schlösser offline'), 'lock', S.lockDead, true, 'locks', 'offline']);
    if (S.camDead) L.push([n(S.camDead, 'Kamera offline', 'Kameras offline'), 'camera', S.camDead, true, 'cameras', 'offline']);
    // Smoke (gas, CO) and water detectors apart, as their two sub-badges.
    var dS = S.detDeadSmoke, dW = S.detDeadWater;
    if (dS == null && dW == null) { dS = S.detDead; dW = 0; }
    if (dS) L.push([n(dS, 'Rauchmelder offline', 'Rauchmelder offline'), 'attention2', dS, true, 'smoke', 'offline']);
    if (dW) L.push([n(dW, 'Wassermelder offline', 'Wassermelder offline'), 'attention2', dW, true, 'water', 'offline']);
    // Alarm off: a sign behind the findings (icon, no number); alone it stays in words like any single finding.
    if (S.disarmed) L.push(['Alarm aus', 'shield_off', 0, false, 'alarm', 'disarmed']);
    // Own order from the Studio (security_sub_order): by kind; the lead (most important finding) still goes first.
    if (o.order && window.casoraSecSub) L = window.casoraSecSub.sort(L, o.order, function (x) { return x[4]; });
    var text = L.map(function (x) { return x[0]; }).join(' · ');
    if (o.summary === 'detailed') return { text: text, html: null };
    // One finding only: its words say it best („Fenster offen“) – the short form read „1 offen ▢ 1“, the same number
    // twice (security badge rework, 07.11.2026). Several: the lead word and one icon each, as below.
    if (L.length === 1) return { text: text, html: null };
    // Short: one icon per finding; „gekippt“ has an icon of its own, offline is struck through.
    // Tooltip and screen-reader text say what is meant („2 Fenster offen“) – casora-i18n.js does
    // not translate attributes by itself, hence casoraTr here.
    var tr = function (t) { return typeof window.casoraTr === 'function' ? window.casoraTr(t) : t; };
    var escAttr = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var url = function (k) { return typeof window.casoraIconUrl === 'function' ? window.casoraIconUrl(k) : '/casora_assets/icons/' + k + '.svg'; };
    // Several findings: the most important one in words, the rest as icons with a number (owner, 13.11.2026 – a
    // count like „4 offen“ in front of four icons said nothing about what matters most). Lead = window.casoraSecLead.
    var li = window.casoraSecLead(L);
    var items = L.map(function (x, i) {
      if (i === li || !x[1]) return '<span class="cs-sum-item' + (i === li ? ' cs-sum-lead' : '') + '" style="white-space:nowrap">' + escAttr(x[0]) + '</span>';
      var lab = tr(x[0]), u = url(x[1]);
      return '<span class="cs-sum-item" role="img" aria-label="' + escAttr(lab) + '" title="' + escAttr(lab) + '"'
        + ' style="display:inline-flex;align-items:center;gap:3px;white-space:nowrap">'
        + '<span aria-hidden="true" style="position:relative;display:inline-block;width:1.05em;height:1.05em;flex:none">'
        + '<span style="position:absolute;inset:0;background-color:currentColor;-webkit-mask:url(\'' + u + '\') center / contain no-repeat;mask:url(\'' + u + '\') center / contain no-repeat;' + (x[3] ? 'opacity:.7;' : '') + '"></span>'
        + (x[3] ? '<span style="position:absolute;left:-12%;top:50%;width:124%;height:1.6px;margin-top:-0.8px;border-radius:1px;background:currentColor;transform:rotate(-45deg)"></span>' : '')
        + '</span>' + (x[2] ? '<span aria-hidden="true" style="font-variant-numeric:tabular-nums;font-weight:700">' + x[2] + '</span>' : '') + '</span>';
    });
    // The lead goes first, the rest keep their order (the usual one or the Studio's).
    if (li > 0) items.unshift(items.splice(li, 1)[0]);
    // Height = line height of the badge sub-line (.badge-sub line-height 1.2): with 1.25em the
    // security badge was 0.6 px taller than every other badge (polish 1.3, d-kacheln).
    return { text: text, html: '<span class="cs-sum" style="display:inline-flex;align-items:center;gap:9px;height:1.2em;line-height:1;vertical-align:top">' + items.join('') + '</span>' };
  };

  // ── Security group badge: short form only when the row does not fit (1.3) ─────
  // Hemma 2/1: the template delivers a long and a short line („3 Schlösser offen · …“ / „3 offen · 3 offline“);
  // here we measure whether the badge row fits the width with the long line. The class
  // casora-sec-kurz on the badge shows the short one. Measured, not by device; again on resize.
  window.casoraSecFit = function (card) {
    if (!card || !card.isConnected) return;
    // Row = nearest ancestor with more badges; edge = nearest ancestor that clips or scrolls.
    var row = null, clip = null, n = card.parentNode || card.host, guard = 0;
    while (n && guard++ < 40) {
      if (n.nodeType === 1) {
        if (!row && n.querySelectorAll('button-card').length > 1) row = n;
        if (row && getComputedStyle(n).overflowX !== 'visible') { clip = n; break; }
      }
      n = n.parentNode || n.host;
    }
    if (!row) return;
    var right = 0;
    Array.prototype.forEach.call(row.querySelectorAll('button-card'), function (b) {
      var q = b.getBoundingClientRect(); if (q.width > 0) right = Math.max(right, q.right + (row.scrollLeft || 0));
    });
    var avail = clip ? clip.getBoundingClientRect().right - (parseFloat(getComputedStyle(clip).paddingRight) || 0) : window.innerWidth;
    var kurz = card.classList.contains('casora-sec-kurz');
    var w = card.getBoundingClientRect().width;
    if (!kurz) {
      if (right > avail + 1) { card._casoraSecLongW = w; card.classList.add('casora-sec-kurz'); }
    } else if (card._casoraSecLongW && right - w + card._casoraSecLongW <= avail + 1) {
      card.classList.remove('casora-sec-kurz');
    }
    var obs = clip || row;
    if (!obs._casoraSecRO && window.ResizeObserver) {
      obs._casoraSecRO = new ResizeObserver(function () { if (card.isConnected) window.casoraSecFit(card); });
      obs._casoraSecRO.observe(obs);
    }
  };

  // ── Short or detailed? (07.10.2026) ───────────────────────────────────────
  // Setting security_summary per room: '' or 'auto' (default) = short on the home page
  // (icons with a number), spelled out in rooms – there is mostly just one window, one door;
  // 'short' = always short, 'detailed' = always detailed. place: 'home' | 'room' (unknown = room).
  window.casoraSecurityMode = function (summary, place) {
    var s = String(summary || '').toLowerCase();
    if (s === 'short' || s === 'detailed') return s;
    return place === 'home' ? 'short' : 'detailed';
  };

  // Is el (a card in the dashboard) on the home page? As isHomeRoom in the Studio: the view with
  // path „home“, otherwise the first. Looks for the surrounding view (hui-view: index + lovelace –
  // layout cards like grid-layout have both too, there index is the card slot);
  // true/false, null if none is found (e.g. outside a dashboard).
  var VIEW_TAG = /^hui-([a-z]+-)?view$/;
  window.casoraOnHomeView = function (el) {
    var n = el, guard = 0;
    while (n && guard++ < 120) {
      if (n.lovelace && typeof n.index === 'number' && VIEW_TAG.test(n.localName || '')) {
        var views = (n.lovelace.config && n.lovelace.config.views) || [];
        if (!views.length) return null;
        var home = 0;
        for (var i = 0; i < views.length; i++) if (views[i] && views[i].path === 'home') { home = i; break; }
        return n.index === home;
      }
      n = n.parentNode || n.host || null;
    }
    return null;
  };

  // ── Outdoor sensor by device class (weather popup, 27.09.2026) ──────────────────
  // „outdoor/außen“ in the name or an outdoor area; air pressure is the same outside anyway.
  var OUTDOOR = /outdoor|aussen|außen|outside|exterior|draussen|draußen|garten|terrasse|balkon|garden|terrace|balcony/i;
  // Derived values share the device class with the real reading (issue #28: the dew point sorted before the
  // temperature). They only count when nothing else is there.
  var DERIVED = /dew|taupunkt|roc[ií]o|feels|gef[üu]hlt|apparent|sensaci[oó]n|heat_?index|hitze_?index|wind_?chill|(^|[_ ])(min|max|minimum|maximum)([_ ]|$)/i;
  // No outdoor air: plant, soil, water and vehicle sensors.
  var NOT_AIR = /boden|soil|reifen|tire|tyre|wasser|water|pool|aquarium|teich|pond|akku|battery|motor|engine|kühl|coolant/i;
  function outdoor(hass, dcs) {
    var S = (hass && hass.states) || {}, R = reg(hass), A = (hass && hass.areas) || {}, D = devs(hass);
    dcs = [].concat(dcs);
    var skipDev = vehicleDevs(hass);
    Object.keys(R).forEach(function (id) {
      var e = R[id];
      if (e && e.device_id && (isPlant(hass, id) || id.indexOf('device_tracker.') === 0)) skipDev[e.device_id] = true;
    });
    var cand = Object.keys(S).filter(function (id) {
      var st = S[id], e = R[id] || {};
      if (id.indexOf('sensor.') !== 0 || dcs.indexOf(st.attributes.device_class) < 0) return false;
      if (e.hidden || e.entity_category || (e.device_id && skipDev[e.device_id])) return false;
      if (/pressure/.test(st.attributes.device_class) && !/^(hpa|mbar|inhg|mmhg|kpa)$/i.test(st.attributes.unit_of_measurement || '')) return false;
      return !NOT_AIR.test(id + ' ' + (st.attributes.friendly_name || ''));
    }).sort();
    var derived = function (id) { return DERIVED.test(id + ' ' + ((R[id] || {}).translation_key || '') + ' ' + (S[id].attributes.friendly_name || '')); };
    cand = cand.filter(function (id) { return !derived(id); }).concat(cand.filter(derived));
    var byName = cand.filter(function (id) { return OUTDOOR.test(id + ' ' + (S[id].attributes.friendly_name || '')); });
    if (byName.length) return byName[0];
    var byArea = cand.filter(function (id) {
      var e = R[id] || {}, d = e.device_id && D[e.device_id];
      var area = A[e.area_id || (d && d.area_id)];
      return area && OUTDOOR.test(area.name || '');
    });
    if (byArea.length) return byArea[0];
    return dcs.join(' ').indexOf('pressure') >= 0 ? cand[0] || null : null;
  }

  // ── Extra values of the weather source (issue #56) ──────────────────────────────
  // Felt temperature and the other values a weather integration offers beside the forecast: HA's standard
  // weather attributes (apparent_temperature, dew_point, humidity, wind_speed, wind_gust_speed, cloud_coverage,
  // uv_index) and the sensors on the weather entity's own device by translation_key ("Wetter & Warnungen":
  // dew_point, wind_gust, cloud_cover, precipitation, precipitation_probability(_today), solar, wind_speed, wind_bearing,
  // humidity, pressure, visibility). The device's own sensor first for every value (display and curve: its value, its
  // detail page with history and statistics), the weather entity's attribute fills the gaps.
  var WX_FEELS = ['apparent_temperature', 'feels_like_temperature', 'feels_like', 'realfeel_temperature', 'apparent_temp'];
  var WX_KEYS = {
    temperature: ['temperature'], feels: WX_FEELS, dew_point: ['dew_point', 'dewpoint'],
    humidity: ['humidity', 'relative_humidity'], wind: ['wind_speed'],
    gust: ['wind_gust', 'wind_gust_speed', 'wind_gusts'], cloud: ['cloud_cover', 'cloud_coverage', 'cloudiness'],
    rain_chance: ['precipitation_probability'], rain_chance_today: ['precipitation_probability_today'],
    precipitation: ['precipitation', 'precipitation_intensity'], solar: ['solar', 'solar_irradiance', 'irradiance'],
    uv: ['uv_index', 'uv'], bearing: ['wind_bearing', 'wind_direction'], pressure: ['pressure', 'atmospheric_pressure'],
    visibility: ['visibility'],
  };
  var WX_ATTR = { temperature: 'temperature', feels: 'apparent_temperature', dew_point: 'dew_point', humidity: 'humidity',
    wind: 'wind_speed', gust: 'wind_gust_speed', cloud: 'cloud_coverage', uv: 'uv_index', bearing: 'wind_bearing',
    pressure: 'pressure', visibility: 'visibility' };
  // Curves the popup chart can draw (Studio "In the chart"), in this order, and the extra rows (Studio "Extra values").
  var WX_CURVES = ['temperature', 'feels', 'dew_point', 'humidity', 'wind', 'gust', 'cloud', 'precipitation', 'rain_chance', 'solar', 'uv'];
  var WX_ROWS = ['feels', 'dew_point', 'gust', 'cloud', 'rain_chance', 'rain_chance_today', 'precipitation', 'solar', 'uv'];
  var WX_NAMES = { temperature: 'Temperatur', feels: 'Gefühlt', dew_point: 'Taupunkt', humidity: 'Luftfeuchtigkeit', wind: 'Wind',
    gust: 'Windböen', cloud: 'Bewölkung', precipitation: 'Niederschlag', rain_chance: 'Regenwahrscheinlichkeit',
    rain_chance_today: 'Regen heute', solar: 'Sonneneinstrahlung', uv: 'UV-Index' };
  // The chart's four colour steps (casora-chart C.color); the temperature keeps its orange (= c2).
  var WX_COLOR = { feels: 'c1', dew_point: 'c3', humidity: 'c1', wind: 'c1', gust: 'c3', cloud: 'c3', precipitation: 'c1',
    rain_chance: 'c1', solar: 'c4', uv: 'c4' };
  var WX_MAX_CURVES = 4;
  var wxNum = function (v) { if (v == null || v === '') return null; var n = Number(v); return isFinite(n) ? n : null; };
  var wxOff = function (v) { return v === false || String(v) === 'false'; };
  // Sensors of the weather entity's device, by translation_key: { key: entity_id } (numeric state only).
  function weatherSensors(hass, wid) {
    var S = (hass && hass.states) || {}, R = reg(hass), dev = R[wid] && R[wid].device_id, out = {};
    if (!dev) return out;
    Object.keys(R).forEach(function (id) {
      var e = R[id];
      if (!e || e.device_id !== dev || id.indexOf('sensor.') !== 0 || !S[id] || wxNum(S[id].state) == null) return;
      Object.keys(WX_KEYS).forEach(function (k) {
        if (!out[k] && WX_KEYS[k].indexOf(String(e.translation_key || '')) > -1) out[k] = id;
      });
    });
    return out;
  }
  // { key: { entity, attribute?, value, unit } } for every value the source has. opts.feels / opts.temp: chosen sensor
  // for the felt / own temperature (Studio), wins while it has a number (issue 115). Otherwise the device's sensor before
  // the entity's attribute for every value: rows with a sensor open it (›), as the chart draws it.
  function weatherSources(hass, wid, opts) {
    var S = (hass && hass.states) || {}, w = S[wid], a = (w && w.attributes) || {}, o = opts || {};
    var sens = weatherSensors(hass, wid), out = {};
    var tu = a.temperature_unit || '°C', wu = a.wind_speed_unit || 'km/h';
    var attrUnit = { temperature: tu, feels: tu, dew_point: tu, humidity: '%', wind: wu, gust: wu, cloud: '%', uv: '', bearing: '°',
      pressure: a.pressure_unit || 'hPa', visibility: a.visibility_unit || 'km' };
    var fromSensor = function (k, id) {
      var st = id && S[id], v = st ? wxNum(st.state) : null;
      return v == null ? null : { entity: id, value: v, unit: String((st.attributes || {}).unit_of_measurement || '') };
    };
    var fromAttr = function (k) {
      var v = WX_ATTR[k] && w ? wxNum(a[WX_ATTR[k]]) : null;
      return v == null ? null : { entity: wid, attribute: WX_ATTR[k], value: v, unit: attrUnit[k] };
    };
    Object.keys(WX_KEYS).forEach(function (k) {
      var hit = fromSensor(k, sens[k]) || fromAttr(k);
      if (hit) out[k] = hit;
    });
    var own = o.feels ? fromSensor('feels', o.feels) : null;
    if (own) out.feels = own;
    var ownT = o.temp ? fromSensor('temperature', o.temp) : null;
    if (ownT) out.temperature = ownT;
    return out;
  }
  // The Studio choice from the card variables, older settings migrated: weather_chart (curve keys; absent:
  // temperature + felt, or temperature alone with the old weather_feels off), weather_extras (row keys; false:
  // none, true/absent: all - without the felt row when the old weather_feels was off). { chart, rows }.
  function weatherChoice(v) {
    var V = v || {}, feelsOff = wxOff(V.weather_feels);
    var known = function (list, all) {
      return list.map(String).filter(function (k, i, x) { return all.indexOf(k) > -1 && x.indexOf(k) === i; });
    };
    var c = Array.isArray(V.weather_chart) ? known(V.weather_chart, WX_CURVES) : [];
    var chart = c.length ? c.slice(0, WX_MAX_CURVES) : feelsOff ? ['temperature'] : ['temperature', 'feels'];
    var r = V.weather_extras, rows;
    if (Array.isArray(r)) rows = known(r, WX_ROWS);
    else if (wxOff(r)) rows = [];
    else rows = WX_ROWS.filter(function (k) { return !(feelsOff && k === 'feels'); });
    return { chart: chart, rows: rows };
  }
  // What this source offers for the Studio's lists: { curves: [keys], rows: [keys] }. The temperature is always
  // a curve (outdoor sensor or the source's own).
  function weatherOptions(hass, wid, opts) {
    var src = weatherSources(hass, wid, opts);
    return {
      curves: WX_CURVES.filter(function (k) { return k === 'temperature' || src[k]; }),
      rows: weatherRows(hass, wid, Object.assign({}, opts || {}, { rows: null })).map(function (r) { return r.key; }),
    };
  }
  // The weather popup's chart: the chosen curves (opts.curves; without: temperature + felt, opts.showFeels false:
  // temperature alone) the source has, at most four, grouped by unit - one chart per unit with the popup's switch
  // between them, curves of one unit drawn together with a legend. The temperature alone: the outdoor sensor as
  // before (else the weather device's temperature sensor); next to other curves of its unit the measured
  // temperature of the same source (its sensor, else the weather entity's attribute) - an outdoor sensor elsewhere
  // would put two places side by side. An own temperature sensor (opts.temp, Studio) is the temperature curve in
  // every case, as the wheel shows it (issue 115). { key, series, feels (first group), groups: [{ key, label, title, unit,
  // series, curves }] }, null without anything to draw.
  function weatherChart(hass, wid, outT, opts) {
    var o = opts || {}, S = (hass && hass.states) || {};
    var want = Array.isArray(o.curves) ? o.curves : o.showFeels === false ? ['temperature'] : ['temperature', 'feels'];
    var src = weatherSources(hass, wid, o);
    var keys = WX_CURVES.filter(function (k) { return want.indexOf(k) > -1 && (k === 'temperature' || src[k]); }).slice(0, WX_MAX_CURVES);
    var t = src.temperature, outU = outT && S[outT] ? String((S[outT].attributes || {}).unit_of_measurement || '') : '';
    var unitOf = function (k) { return String(k === 'temperature' ? (t ? t.unit : outU) || '°C' : src[k].unit || '').trim(); };
    var groups = [];
    keys.forEach(function (k) {
      var u = unitOf(k), g = groups.find(function (x) { return x.unit === u; });
      if (!g) groups.push(g = { unit: u, curves: [] });
      g.curves.push(k);
    });
    var out = [];
    groups.forEach(function (g) {
      var series = [], used = {};
      g.curves.forEach(function (k) {
        if (k === 'temperature') {
          var own = t ? (t.attribute ? { entity: wid, attribute: 'temperature', unit: t.unit } : { entity: t.entity }) : null;
          // u08-04: an outdoor sensor with a reading is „now“ everywhere (wheel, header), so also next to other curves.
          var outOk = !!(outT && S[outT] && wxNum(S[outT].state) != null);
          var base = o.temp && t && t.entity === o.temp ? own
            : g.curves.length > 1 ? (outOk ? { entity: outT } : own || (outT ? { entity: outT } : null))
            : outT ? { entity: outT } : own && !own.attribute ? own : null;
          if (base) { series.push(Object.assign({ name: WX_NAMES.temperature, color: '#FF9F0A' }, base)); used.c2 = 1; }
          return;
        }
        var s = src[k];
        if (series.some(function (x) { return x.entity === s.entity && x.attribute === s.attribute; })) return;
        var col = !used[WX_COLOR[k]] ? WX_COLOR[k] : ['c1', 'c3', 'c4', 'c2'].find(function (c) { return !used[c]; }) || WX_COLOR[k];
        used[col] = 1;
        series.push(Object.assign({ entity: s.entity, name: WX_NAMES[k], color: col }, s.attribute ? { attribute: s.attribute, unit: s.unit } : {}));
      });
      if (!series.length) return;
      var names = series.map(function (x) { return x.name; });
      var hasT = names[0] === WX_NAMES.temperature;
      var curves = g.curves.filter(function (k) { return k !== 'temperature' || hasT; });
      var windy = curves.length > 1 && curves.every(function (k) { return k === 'wind' || k === 'gust'; });
      // Chart key (window._hpPlantCfg, data-hp-metric): the first chart's entity, the others' made unique.
      var key = series[0].attribute && out.length ? wid + '#' + series[0].attribute : series[0].entity;
      if (out.some(function (x) { return x.key === key; })) key += '#' + out.length;
      out.push({ key: key, unit: g.unit, curves: curves, series: series,
        label: hasT ? WX_NAMES.temperature : windy ? WX_NAMES.wind : names.join(' · '),
        title: hasT ? 'Außentemperatur' : names.join(' · ') });
    });
    if (!out.length) return null;
    return { key: out[0].key, series: out[0].series, feels: out[0].curves.indexOf('feels') > -1, groups: out };
  }
  /* u08-04 (owner, 26.11.2026): every „now“ temperature of the weather (room header, the popup's wheel and „Jetzt“, the
     chart) from one source: the own sensor chosen in the Studio (opts.temp, issue 115), else the outdoor sensor
     (outdoor(), as the chart draws it) while it has a reading, else the weather service (its device's sensor, else the
     entity's attribute). outT: the outdoor sensor when the caller has it (undefined: looked up, cached per registry and
     number of states). { entity, attribute?, value, unit } or null. */
  var wxOutC = null;
  // The outdoor temperature sensor weatherNow falls back on (outdoor()), cached per registry and number of states.
  // The search goes through Home Assistant's own hass, not the card's: button-card notes every state a template reads
  // through its hass as watched, so the weather header watched the whole house and redrew on every change anywhere
  // (gate r926/r341, like the fridge in #227). The caller reads the sensor found through its own hass/states.
  function weatherOutdoor(hass) {
    var ha = typeof document !== 'undefined' && document.querySelector ? document.querySelector('home-assistant') : null;
    var H = ha && ha.hass && ha.hass.states ? ha.hass : hass;
    var S = (H && H.states) || {}, R = reg(H), n = Object.keys(S).length;
    if (!wxOutC || wxOutC.R !== R || wxOutC.n !== n) wxOutC = { R: R, n: n, id: outdoor(H, 'temperature') };
    return wxOutC.id;
  }
  function weatherNow(hass, wid, opts, outT) {
    var o = opts || {}, S = (hass && hass.states) || {};
    var src = weatherSources(hass, wid, o);
    if (o.temp && src.temperature && src.temperature.entity === o.temp) return src.temperature;
    if (outT === undefined) outT = weatherOutdoor(hass);
    var v = outT && S[outT] ? wxNum(S[outT].state) : null;
    if (v != null) return { entity: outT, value: v, unit: String((S[outT].attributes || {}).unit_of_measurement || '') };
    return src.temperature || null;
  }
  // Rows for the popup's "Details" group (UI.group objects), each with `after` = the label of the standard row it
  // follows (null: at the end, `first`: on top). The standard rows (humidity, wind, pressure, UV, visibility)
  // stay in the template (their values and sensors from weatherSources too); UV only comes from here when the entity has
  // no uv_index. opts.rows: the keys to show
  // (Studio "Extra values"), all without.
  function weatherRows(hass, wid, opts) {
    var o = opts || {}, src = weatherSources(hass, wid, o), rows = [], pick = Array.isArray(o.rows) ? o.rows : null;
    var num = function (v, d) { return window.casoraNum ? window.casoraNum(v, 0, d) : String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).replace('.', ','); };
    var val = function (s, d) { return num(s.value, d) + (s.unit ? (s.unit === '%' ? ' %' : ' ' + s.unit) : ''); };
    var add = function (k, icon, d, after, tone) {
      var s = src[k];
      if (!s || (pick && pick.indexOf(k) < 0)) return;
      rows.push({ key: k, icon: icon, iconTone: tone || 'accent', label: WX_NAMES[k], value: val(s, d), entity: s.attribute ? undefined : s.entity,
        after: after || null, first: !after && k === 'feels' });
    };
    add('feels', 'mdi:thermometer-lines', 0);
    add('dew_point', 'mdi:thermometer-water', 0, 'Luftfeuchtigkeit');
    add('gust', 'mdi:weather-windy-variant', 0, 'Wind');
    add('cloud', 'mdi:cloud-percent', 0);
    add('rain_chance', 'mdi:umbrella-outline', 0);
    add('rain_chance_today', 'mdi:umbrella-outline', 0);
    add('precipitation', 'mdi:weather-rainy', 1);
    add('solar', 'mdi:sun-wireless-outline', 0, null, 'var(--casora-color-yellow, #FFCC00)');
    var wa = (hass && hass.states && hass.states[wid] && hass.states[wid].attributes) || {};
    if (src.uv && wxNum(wa.uv_index) == null) add('uv', 'mdi:white-balance-sunny', 0, null, 'var(--casora-color-yellow, #FFCC00)');
    return rows;
  }

  /* Robot vacuum fields, shared by the card (02-devices.js _casoraVac) and its Studio fields (find.vac).
     Roborock's translation_keys first, then those of other integrations with the same meaning: Dreame (HACS,
     Tasshack), Ecovacs and iRobot Roomba (HA core). Settings that only look alike (Dreame's auto drying, auto
     dust collecting, self clean) stay out – the popup would treat them as "do it now". */
  var VACUUM_FIELDS = {
    status: { keys: ['status'], domain: 'sensor' }, room: { keys: ['current_room'], domain: 'sensor' },
    progress: { keys: ['clean_percent', 'cleaning_progress'], domain: 'sensor' },
    area: { keys: ['cleaning_area', 'cleaned_area', 'stats_area'], domain: 'sensor' },
    battery: { dc: 'battery', domain: 'sensor' }, charging: { dc: 'battery_charging', domain: 'binary_sensor' },
    time: { keys: ['cleaning_time', 'stats_time'], domain: 'sensor' }, dnd: { keys: ['dnd_switch', 'dnd'], domain: 'switch' },
    dndStart: { keys: ['dnd_start_time', 'dnd_start'], domain: 'time' }, dndEnd: { keys: ['dnd_end_time', 'dnd_end'], domain: 'time' },
    drying: { keys: ['mop_drying'], domain: 'switch' }, dryLeft: { keys: ['mop_drying_remaining_time', 'drying_left'], domain: 'sensor' },
    empty: { keys: ['dust_emptying'], domain: 'switch' }, wash: { keys: ['mop_washing'], domain: 'switch' },
    cleanMode: { keys: ['cleaning_mode', 'work_mode'], domain: 'select' },
    mopInt: { keys: ['mop_intensity', 'water_volume', 'water_amount'], domain: 'select' },
    mopMode: { keys: ['mop_mode', 'mop_pad_humidity'], domain: 'select' },
    emptyMode: { keys: ['dust_collection_mode', 'auto_empty_mode', 'auto_empty'], domain: 'select' },
    lock: { keys: ['child_lock'], domain: 'switch' }, volume: { keys: ['volume'], domain: 'number' },
    // 'error': Dreame (Tasshack) – its error sensor's translation_key; the state is a code like forward_suffocate (issue #33).
    err: { keys: ['vacuum_error', 'error'], domain: 'sensor' }, dockErr: { keys: ['dock_error'], domain: 'sensor' },
    water: { keys: ['water_shortage'], domain: 'binary_sensor' }, dirty: { keys: ['dirty_box_full'], domain: 'binary_sensor' },
    clean: { keys: ['clean_box_empty'], domain: 'binary_sensor' }, mopOn: { keys: ['mop_attached'], domain: 'binary_sensor' },
    // Dreame's station and tanks: enum sensors where Roborock has binary sensors (issue #33).
    cleanTank: { keys: ['clean_water_tank_status'], domain: 'sensor' }, lowWater: { keys: ['low_water_warning'], domain: 'sensor' },
    dirtyTank: { keys: ['dirty_water_tank_status'], domain: 'sensor' }, dustBag: { keys: ['dust_bag_status'], domain: 'sensor' },
    detergent: { keys: ['detergent_status'], domain: 'sensor' },
    boxOn: { keys: ['water_box_attached'], domain: 'binary_sensor' }, lastStart: { keys: ['last_clean_start', 'last_mission'], domain: 'sensor' },
    lastEnd: { keys: ['last_clean_end', 'cleaning_history'], domain: 'sensor' },
    total: { keys: ['total_cleaning_count', 'cleaning_count', 'total_stats_cleanings', 'total_missions'], domain: 'sensor' },
    totalTime: { keys: ['total_cleaning_time', 'total_stats_time'], domain: 'sensor' },
    totalArea: { keys: ['total_cleaning_area', 'total_cleaned_area', 'total_stats_area'], domain: 'sensor' },
  };

  /* 3D printer fields (Bambu Lab, HACS), shared by the card (02-devices.js _casoraPrint.resolve), its Studio fields
     (find.print) and the new-tile finder (TILE_MAIN_FIND). Python mirror for live activities: live_finder.py
     PRINTER_FIELDS (dev/unit/live_finder_test.py compares them). */
  var PRINTER_FIELDS = {
    status: { keys: ['print_status'], domain: 'sensor' }, stage: { keys: ['stage'], domain: 'sensor' },
    progress: { keys: ['print_progress'], domain: 'sensor' }, remaining: { keys: ['remaining_time'], domain: 'sensor' },
    layer: { keys: ['current_layer'], domain: 'sensor' }, layers: { keys: ['total_layers'], domain: 'sensor' },
    task: { keys: ['subtask_name'], domain: 'sensor' }, start: { keys: ['start_time'], domain: 'sensor' },
    end: { keys: ['end_time'], domain: 'sensor' }, weight: { keys: ['print_weight'], domain: 'sensor' },
    length: { keys: ['print_length'], domain: 'sensor' },
    noz: { keys: ['nozzle_temp'], domain: 'sensor' }, nozT: { keys: ['target_nozzle_temp'], domain: 'sensor' },
    bed: { keys: ['bed_temp'], domain: 'sensor' }, bedT: { keys: ['target_bed_temp'], domain: 'sensor' },
    slots: { keys: ['tray'], domain: 'sensor', all: true }, ext: { keys: ['external_spool'], domain: 'sensor' },
    activeSlot: { keys: ['active_tray'], domain: 'sensor' },
    amsHum: { keys: ['humidity'], domain: 'sensor' }, amsIdx: { keys: ['humidity_index'], domain: 'sensor' },
    amsTemp: { keys: ['ams_temp'], domain: 'sensor' },
    speedSel: { keys: ['printing_speed'], domain: 'select' }, speed: { keys: ['speed_profile'], domain: 'sensor' },
    auxFan: { keys: ['aux_fan'], domain: 'fan' }, coolFan: { keys: ['cooling_fan'], domain: 'fan' },
    chamberFan: { keys: ['chamber_fan'], domain: 'fan' },
    usage: { keys: ['total_usage_hours'], domain: 'sensor' }, nozSize: { keys: ['nozzle_diameter'], domain: 'sensor' },
    nozType: { keys: ['nozzle_type'], domain: 'sensor' }, plate: { keys: ['print_bed_type'], domain: 'sensor' },
    fw: { keys: ['firmware_update'], domain: 'update' }, online: { keys: ['online'], domain: 'binary_sensor' },
    hms: { keys: ['hms_errors'], domain: 'binary_sensor' }, err: { keys: ['print_error'], domain: 'binary_sensor' },
    cam: { keys: ['camera'], domain: 'camera' }, camSw: { keys: ['camera'], domain: 'switch' },
    light: { keys: ['chamber_light'], domain: 'light' },
    pause: { keys: ['pause'], domain: 'button' }, resume: { keys: ['resume'], domain: 'button' }, stop: { keys: ['stop'], domain: 'button' },
    // Popup content (owner 04.11.2026): chamber, part fan of newer models, fan speed sensors, cover image, objects.
    chamber: { keys: ['chamber_temp'], domain: 'sensor' }, chamberT: { keys: ['target_chamber_temp'], domain: 'sensor' },
    partFan: { keys: ['part_fan'], domain: 'fan' }, coolSpd: { keys: ['cooling_fan_speed', 'part_fan_speed'], domain: 'sensor' },
    auxSpd: { keys: ['aux_fan_speed'], domain: 'sensor' }, chamberSpd: { keys: ['chamber_fan_speed'], domain: 'sensor' },
    cover: { keys: ['cover_image'], domain: 'image' },
    objects: { keys: ['printable_objects'], domain: 'sensor' }, skipped: { keys: ['skipped_objects'], domain: 'sensor' },
  };
  // A device is a 3D printer when it has the print status or the print stage sensor (the same keys as above).
  var PRINTER_KEYS = PRINTER_FIELDS.status.keys.concat(PRINTER_FIELDS.stage.keys);

  // Robot vacuums and 3D printers per device, built once per registry (cameras ask for every camera).
  var kindsMemo = { reg: null, out: null };
  function deviceKinds(hass) {
    var R = reg(hass);
    if (kindsMemo.reg === R && kindsMemo.out) return kindsMemo.out;
    var out = { vacuum: {}, printer: {} };
    Object.keys(R).forEach(function (id) {
      var e = R[id];
      if (!e || !e.device_id) return;
      if (id.indexOf('vacuum.') === 0) out.vacuum[e.device_id] = true;
      if (id.indexOf('sensor.') === 0 && PRINTER_KEYS.indexOf(e.translation_key) >= 0) out.printer[e.device_id] = true;
    });
    kindsMemo = { reg: R, out: out };
    return out;
  }
  // Is the device of `anchor` (entity or device id) a 3D printer? Python: live_finder.py is_printer.
  function isPrinter(hass, anchor) {
    var devId = deviceOf(hass, anchor);
    return !!(devId && deviceKinds(hass).printer[devId]);
  }

  // A map by its name: an object id or translation_key with the word map/maps/karte/karten
  // (camera.robby_map, camera.robby_map_2, image.erdgeschoss_karte, camera.wohnungskarte). One rule for the
  // vacuum map finder below, the Cameras tile (_casoraCams) and the Studio assistant.
  var MAP_RE = /(^|_)(map|maps|karte|karten)(_|$)|karte(_\d+)?$/;
  function isMapName(x) { return MAP_RE.test(String(x || '')); }
  // Camera (or image) that is no surveillance camera: a map by its id or key, or one on a robot vacuum's device;
  // with `printers` also a 3D printer's camera (left out of automatic lists, kept when chosen by hand).
  function notSurveillance(hass, id, printers) {
    var e = reg(hass)[id];
    if (isMapName(String(id || '').split('.')[1]) || (e && isMapName(e.translation_key))) return true;
    if (!e || !e.device_id) return false;
    var K = deviceKinds(hass);
    return !!(K.vacuum[e.device_id] || (printers && K.printer[e.device_id]));
  }

  // ── Robot vacuum map (07.10.2026) ───────────────────────────────────────────
  // Image or camera entity on the robot (or its dock) that is a map:
  // Roborock creates an image.* per floor (name = map name, without a key),
  // Dreame/Valetudo/Map Extractor a camera.*_map. Detected by platform, key
  // or id (map|karte), never by room names. Active map first (a select with the
  // key selected_map names it), then reachable ones, otherwise the first.
  function vacuumMap(hass, anchor) {
    var S = (hass && hass.states) || {}, R = reg(hass);
    if (!anchor) return null;
    var list = deviceOf(hass, anchor) ? entities(hass, anchor, { siblings: true }) : [];
    // Device with a map choice (select, key selected_map): every image on it is a map.
    var mapDev = {};
    list.forEach(function (e) { if (e.domain === 'select' && e.key === 'selected_map') mapDev[e.device_id] = true; });
    var isMap = function (e) {
      if (e.domain !== 'image' && e.domain !== 'camera') return false;
      var r = R[e.entity_id] || {};
      if (e.domain === 'image' && (r.platform === 'roborock' || mapDev[e.device_id])) return true;
      return isMapName(e.key) || isMapName(e.entity_id.split('.')[1]);
    };
    var maps = list.filter(function (e) { return S[e.entity_id] && isMap(e); }).map(function (e) { return e.entity_id; });
    // Without a device (e.g. Map Extractor): camera./image.<robot>_map.
    if (!maps.length) {
      var base = String(anchor).split('.')[1] || '';
      maps = ['image.' + base + '_map', 'camera.' + base + '_map'].filter(function (id) { return base && S[id]; });
    }
    if (!maps.length) return null;
    var sel = list.filter(function (e) { return e.domain === 'select' && e.key === 'selected_map' && S[e.entity_id]; })[0];
    var cur = sel ? String(S[sel.entity_id].state || '').trim().toLowerCase() : '';
    var nm = function (id) {
      var r = R[id] || {}, a = (S[id] || {}).attributes || {};
      return [String(r.name || ''), String(a.friendly_name || '')].map(function (x) { return x.trim().toLowerCase(); });
    };
    var dead = function (id) { var s = S[id].state; return s === 'unavailable' ? 1 : 0; };
    var score = function (id) {
      var n = nm(id);
      var active = cur && cur !== 'unknown' && cur !== 'unavailable'
        && n.some(function (x) { return x && (x === cur || x.slice(-(cur.length + 1)) === ' ' + cur); });
      return (active ? 0 : 2) + dead(id);
    };
    return maps.slice().sort(function (a, b) { return score(a) - score(b); })[0];
  }
  // The configured map while it exists; otherwise (empty or deleted) the detected one.
  function vacuumMapFor(hass, anchor, chosen) {
    var S = (hass && hass.states) || {};
    if (chosen && S[chosen]) return chosen;
    return vacuumMap(hass, anchor);
  }

  window.casoraDevice = {
    vacuumMap: vacuumMap, vacuumMapFor: vacuumMapFor, vacuumFields: VACUUM_FIELDS,
    printerFields: PRINTER_FIELDS, printerKeys: PRINTER_KEYS, isPrinter: isPrinter, isMapName: isMapName,
    notSurveillance: notSurveillance,
    deviceOf: deviceOf, entities: entities, map: map, companionPlug: companionPlug, byKey: byKey,
    waste: waste, wasteDates: wasteDates, wasteDown: wasteDown, siblings: siblings, dayStart: dayStart, onHours: onHours, lastOn: lastOn, keyAny: keyAny, network: network, netRate: netRate, netFields: netFields, netValue: netValue,
    contacts: contacts, outdoor: outdoor, openings: openings,
    weatherSources: weatherSources, weatherNow: weatherNow, weatherOutdoor: weatherOutdoor, weatherChart: weatherChart, weatherRows: weatherRows, weatherChoice: weatherChoice,
    weatherOptions: weatherOptions, weatherNames: WX_NAMES, weatherMaxCurves: WX_MAX_CURVES,
  };
})();

// ── Cameras tile without a choice (27.09.2026) ─────────────────────────────────
// variables.cameras empty: every camera in the house – without robot vacuum maps and
// printer cameras (casoraDevice.notSurveillance), those are no surveillance.
(function () {
  if (window._casoraCams) return;
  // 30.09.2026: a chosen list without maps too (robot vacuum map and the like);
  // unreachable cameras go last (the popup shows them as offline).
  window._casoraCams = function (variables, entity, hass) {
    var H = hass || (document.querySelector('home-assistant') || {}).hass || {};
    var S = H.states || {}, R = H.entities || {};
    var CD = window.casoraDevice;
    // Map = by name or a robot vacuum's camera; auto = printer cameras too.
    var isMap = function (id, auto) { return !!(CD && CD.notSurveillance && CD.notSurveillance(H, id, auto)); };
    var dead = function (id) { var st = S[id]; return !st || st.state === 'unavailable' || st.state === 'unknown'; };
    var byLive = function (a, b) { return (dead(a) ? 1 : 0) - (dead(b) ? 1 : 0); };
    var list = Array.isArray(variables && variables.cameras) ? variables.cameras.filter(Boolean) : [];
    if (list.length) {
      var picked = list.filter(function (id) { return id.indexOf('camera.') !== 0 || !isMap(id, false); });
      return (picked.length ? picked : list).slice().sort(byLive);
    }
    var out = Object.keys(S).filter(function (id) {
      if (id.indexOf('camera.') !== 0) return false;
      var e = R[id];
      if (e && (e.hidden || e.entity_category)) return false;
      return !isMap(id, true);
    }).sort().sort(byLive);
    if (!out.length && entity && String(entity.entity_id || '').indexOf('camera.') === 0) out = [entity.entity_id];
    return out;
  };
})();

// ── Washer, dryer and dishwasher: where the values come from (03.10.2026) ──────────
// Priority: 1. the maker's official integration (Home Connect, Miele,
// SmartThings, LG ThinQ, Whirlpool, hOn/Electrolux and the like), 2. WashData
// (ha_washdata, learns programmes on the smart plug), 3. the smart plug only.
// Detected by the entity's platform and its translation_key, never by names
// or ids. Without a platform (test house) the key combination is enough.
// One table for every card (issue #48: the dishwasher had its own key lists and
// missed Home Connect from HA core): `fields` feed washer/dryer, `dish` the
// dishwasher card (dish()). Python mirror for live activities: live_finder.py
// (dev/unit/live_finder_test.py compares the tables).
// Used by the tile/popup (02-devices.js) and by the Studio (assistant,
// add tile, field placeholders): loaded there via import (panel/casora-panel-types.js).
(function () {
  if (window.casoraLaundryFind) return;

  function reg(hass) { return (hass && hass.entities) || {}; }
  function sts(hass) { return (hass && hass.states) || {}; }
  function devs(hass) { return (hass && hass.devices) || {}; }
  var k = function (keys, domain) { return { keys: [].concat(keys), domain: domain || 'sensor' }; };
  var has = function (list, key, dom) {
    return list.some(function (e) { return e.key === key && (!dom || e.domain === dom); });
  };
  var opts = function (hass, list, keys) {
    var out = [];
    list.forEach(function (e) {
      if (keys.indexOf(e.key) < 0) return;
      var st = sts(hass)[e.entity_id];
      out = out.concat((st && st.attributes && st.attributes.options) || [], st ? [st.state] : []);
    });
    return out.map(function (o) { return String(o || '').toLowerCase(); });
  };
  var model = function (hass, devId) { var d = devs(hass)[devId] || {}; return String(d.model || '') + ' ' + String(d.model_id || ''); };
  /* Home Connect: washing/drying/rinsing is in the programme key (laundry_care_washer_… / dishcare_dishwasher_…). */
  var hcRole = function (progKeys) {
    return function (hass, list) {
      var o = opts(hass, list, progKeys).join(' ');
      if (/laundry_?care[._]washer/.test(o) || has(list, 'washer_temperature') || has(list, 'prewash')) return 'washer';
      if (/laundry_?care[._]dryer/.test(o) || has(list, 'drying_target')) return 'dryer';
      if (/dishcare/.test(o) || has(list, 'sensor_salt') || has(list, 'sensor_rinse_aid') || has(list, 'select_rinse_aid')) return 'dishwasher';
      return null;
    };
  };
  // Dishwasher fields (02-devices.js _casoraDish): same keys on every device of that source.
  var bk = function (key) { return k(key, 'binary_sensor'); };
  // Home Connect Alt (HACS, ekutner/home-connect-hass) gives its entities generic translation_keys (statuses,
  // options, programs, settings or none) but fixes every entity_id itself: <domain>.<haid>_<Home Connect key in
  // lower case, dots as underscores> (common.py EntityBase), e.g. sensor.<haid>_bsh_common_status_operationstate,
  // sensor.<haid>_active_program, select.<haid>_programs, button.<haid>_start_pause. The frontend's registry has
  // no unique_id, so these fields match the end of the entity_id, and only on that platform (TAIL_PLATFORMS).
  var TAIL_PLATFORMS = ['home_connect_alt'];
  var hk = function (tails, domain, keys) { return { keys: [].concat(keys || []), domain: domain || 'sensor', tail: [].concat(tails) }; };
  var tailHit = function (e, tails) {
    if (TAIL_PLATFORMS.indexOf(e.platform) < 0) return false;
    var obj = String(e.entity_id).split('.')[1] || '';
    return tails.some(function (t) { return obj === t || obj.slice(-(t.length + 1)) === '_' + t; });
  };
  // Home Connect Alt: the program sensors and the program select carry the appliance type as their icon
  // (const.py DEVICE_ICON_MAP); else the program keys (translation mode "local") or the option entities' ids
  // (…_laundrycare_washer_option_temperature, …_dishcare_dishwasher_option_extradry). A coffee maker or oven: none.
  // The program entities' icon is gone while the appliance is unavailable: keep the last role seen for the device,
  // or the Studio suggestion comes and goes (review 23.10.2026).
  var ALT_ROLE = {};
  var altRole = function (hass, list) {
    var dev = list[0] && (list[0].device_id || list[0].entity_id);
    var r = altRoleNow(hass, list);
    if (r && dev) ALT_ROLE[dev] = r;
    return r || (dev && ALT_ROLE[dev]) || null;
  };
  var altRoleNow = function (hass, list) {
    var progs = list.filter(function (e) { return e.key === 'programs' || tailHit(e, ['active_program', 'selected_program', 'programs']); });
    var icon = progs.map(function (e) {
      var a = (sts(hass)[e.entity_id] || {}).attributes || {};
      return String(a.icon || (reg(hass)[e.entity_id] || {}).icon || '');
    }).join(' ');
    if (/tumble-dryer/.test(icon)) return 'dryer';
    if (/washing-machine/.test(icon)) return 'washer';
    if (/dishwasher/.test(icon)) return 'dishwasher';
    if (/coffee|stove|fridge|robot|hvac/.test(icon)) return null;
    var o = opts(hass, progs, ['programs']).concat(progs.map(function (e) { var st = sts(hass)[e.entity_id]; return String((st && st.state) || '').toLowerCase(); }))
      .concat(list.filter(function (e) { return TAIL_PLATFORMS.indexOf(e.platform) > -1; }).map(function (e) { return e.entity_id; })).join(' ');
    if (/laundry_?care[._]washer/.test(o)) return 'washer';
    if (/laundry_?care[._]dryer/.test(o)) return 'dryer';
    return /dishcare[._]dishwasher/.test(o) ? 'dishwasher' : null;
  };

  // Tumble's maintenance tasks per appliance type (maintenance.py DEFAULT_TASKS); the sensor key is maint_<task>,
  // the button maint_<task>_done. Python mirror: live_finder.TUMBLE_CARE.
  var TUMBLE_CARE = { washer: ['descale', 'filter_clean', 'drum_clean'], dryer: ['lint_filter', 'condenser_clean'] };
  // Tumble's appliance type: the device model it sets ("washer"/"dryer" as whole words), else its care keys.
  var tumbleRole = function (list, mdl) {
    var m = String(mdl || '').toLowerCase();
    if (/(^|\s)dryer(\s|$)/.test(m)) return 'dryer';
    if (/(^|\s)washer(\s|$)/.test(m)) return 'washer';
    var hasTask = function (role) { return TUMBLE_CARE[role].some(function (t) { return has(list, 'maint_' + t, 'sensor'); }); };
    if (hasTask('washer')) return 'washer';
    return hasTask('dryer') ? 'dryer' : null;
  };

  // need: every key required, any: one of them – only when the platform does not match (test house).
  // role(hass, list, devId) → 'washer' | 'dryer' | 'dishwasher' | null (null = none of them, e.g. an oven).
  // dish: the dishwasher card's fields; a spec may name a device class (dc) for entities without a key.
  var SOURCES = [
    { id: 'home_connect', rank: 0, platforms: ['home_connect'], need: ['operation_state'],
      any: ['program_progress', 'active_program', 'selected_program', 'program_finish_time'],
      role: hcRole(['active_program', 'selected_program']),
      fields: { state: k('operation_state'), program: k(['active_program', 'selected_program'], 'select'),
        select: k('selected_program', 'select'), remaining: k('program_finish_time'), progress: k('program_progress'),
        door: k('door'), pause: k('pause_program', 'button'), resume: k('resume_program', 'button'),
        stop: k('stop_program', 'button'),
        // i-Dos refill events (present = nearly empty), washer and washer-dryer only (sensor.py, 2026.11).
        idos1: k('poor_i_dos_1_fill_level'), idos2: k('poor_i_dos_2_fill_level') },
      // HA core has no start button (the action home_connect.start_selected_program or the active_program select
      // starts) and reports the finish time. Program options are switches/numbers of the selected program
      // (switch.py/number.py, available only while the program offers them); refills and care reminders are
      // event sensors (present / confirmed / off). Issue #77: none of them was read, the German name fallback
      // below is Home Connect Local's (Start in relativ, Hygiene +, Intensivzone did not match).
      dish: { program: k('active_program', 'select'), sel: k('selected_program', 'select'), progress: k('program_progress'),
        remaining: k('program_finish_time'), door: k('door'), stop: k('stop_program', 'button'),
        pause: k('pause_program', 'button'), resume: k('resume_program', 'button'),
        startIn: k('start_in_relative', 'number'), power_sw: k('power', 'switch'), remoteStart: bk('remote_start'),
        extraDry: k('extra_dry', 'switch'), halfLoad: k('half_load', 'switch'), speed: k('vario_speed_plus', 'switch'),
        silence: k('silence_on_demand', 'switch'), hygiene: k('hygiene_plus', 'switch'), intensivZone: k('intensiv_zone', 'switch'),
        saltLow: k('salt_nearly_empty'), saltLack: k(['salt_lack', 'program_blocked_salt_lack']),
        rinseLow: k('rinse_aid_nearly_empty'), rinseLack: k('rinse_aid_lack'),
        smartFilter: k('smart_filter_cleaning_reminder'), machineCare: k('machine_care_reminder'),
        machineFilter: k(['machine_care_and_filter_cleaning_reminder', 'machine_care_and_low_maintenance_filter_cleaning_reminder']) } },
    /* Home Connect Alt (HACS, ekutner/home-connect-hass): by platform only (its keys are generic), fields by the
       end of the entity_id (hk above). Operation state and programs are Home Connect keys
       (BSH.Common.EnumType.OperationState.Run, LaundryCare.Washer.Program.Cotton) or, in translation mode "server",
       the cloud's texts; the remaining time is a timestamp (const.py: class timestamp); one button starts, pauses
       and resumes (button.py StartButton, translation_key by state), so pause and resume are that button. */
    { id: 'home_connect_alt', rank: 0, platforms: ['home_connect_alt'], need: null, any: [],
      role: altRole,
      fields: { state: hk('bsh_common_status_operationstate'), program: hk(['active_program', 'selected_program']),
        select: hk('programs', 'select'), remaining: hk('bsh_common_option_remainingprogramtime'),
        progress: hk('bsh_common_option_programprogress'), door: hk('bsh_common_status_doorstate', 'binary_sensor'),
        stop: hk('stop', 'button', 'stop_program'), pause: hk('start_pause', 'button'), resume: hk('start_pause', 'button') },
      dish: { program: hk('active_program'), sel: hk('programs', 'select'), progress: hk('bsh_common_option_programprogress'),
        remaining: hk('bsh_common_option_remainingprogramtime'), energyEst: hk('bsh_common_option_energyforecast'),
        waterEst: hk('bsh_common_option_waterforecast'), pause: hk('start_pause', 'button'), resume: hk('start_pause', 'button'),
        door: { keys: [], domain: 'binary_sensor', tail: ['bsh_common_status_doorstate'], dc: 'door' },
        conn: hk('connected', 'binary_sensor'), power_sw: hk('bsh_common_setting_powerstate', 'switch'),
        extraDry: hk('dishcare_dishwasher_option_extradry', 'switch'), halfLoad: hk('dishcare_dishwasher_option_halfload', 'switch'),
        speed: hk('dishcare_dishwasher_option_variospeedplus', 'switch'),
        silence: hk('dishcare_dishwasher_option_silenceondemand', 'switch'),
        hygiene: hk('dishcare_dishwasher_option_hygieneplus', 'switch'), intensivZone: hk('dishcare_dishwasher_option_intensivzone', 'switch'),
        startIn: hk('bsh_common_option_startinrelative', 'number'),
        start: hk('start_pause', 'button'), stop: hk('stop', 'button', 'stop_program') } },
    /* Home Connect Local (HACS, chris-mc1/homeconnect_local_hass, platform homeconnect_ws): translation_key = the
       entity description's key (entity.py), e.g. sensor_operation_state; entity_ids follow the (translated) names. */
    { id: 'homeconnect_ws', rank: 0, platforms: ['homeconnect_ws'], need: ['sensor_operation_state'],
      any: ['sensor_active_program', 'select_program', 'sensor_program_progress'],
      role: hcRole(['sensor_active_program', 'select_program', 'sensor_selected_program']),
      fields: { state: k('sensor_operation_state'), program: k(['sensor_active_program', 'sensor_selected_program']),
        select: k('select_program', 'select'), remaining: k('sensor_remaining_program_time'),
        progress: k('sensor_program_progress'), phase: k(['sensor_program_phase', 'sensor_laundry_process_phase', 'sensor_dryer_process_phase']),
        door: k('binary_sensor_door_state', 'binary_sensor'),
        stop: k('button_abort_program', 'button'), pause: k('button_pause_program', 'button'),
        resume: k('button_resume_program', 'button') },
      dish: { program: k('sensor_active_program'), sel: k('select_program', 'select'), phase: k('sensor_program_phase'),
        progress: k('sensor_program_progress'), remaining: k('sensor_remaining_program_time'),
        energyEst: k('sensor_energy_forecast'), waterEst: k('sensor_water_forecast'), salt: k('sensor_salt'),
        rinse: k('sensor_rinse_aid'), door: { keys: ['binary_sensor_door_state'], domain: 'binary_sensor', dc: 'door' },
        care: k(['sensor_machinecare_remaining_runs', 'sensor_machine_care_reminder']), starts: k('sensor_count_started'),
        conn: bk('connection'),
        remote: k('select_remote_control_level', 'select'), startIn: k('number_start_in', 'number'),
        power_sw: k('switch_power_state', 'switch'), light: k('switch_info_light', 'switch'),
        hygiene: k('switch_hygiene_plus', 'switch'), intensivZone: k('switch_intensiv_zone', 'switch'),
        // Home Connect Direct (fork Asmir1975, same platform): one sensor names the most urgent message instead of
        // a binary sensor per message.
        message: k('sensor_dishwasher_message'),
        smartFilter: bk('binary_sensor_smartfiltercleaningreminder'), filterCheck: bk('binary_sensor_checkfiltersystem'),
        machineCare: bk('binary_sensor_machinecarereminder'),
        machineFilter: bk('binary_sensor_machinecareandfiltercleaningreminder'),
        // Per-program options first (dishcare.py), the settings of the same name are off by default.
        extraDry: k(['switch_extra_dry_option', 'switch_extra_dry'], 'switch'), halfLoad: k('switch_half_load', 'switch'),
        speed: k(['switch_vario_speed_plus', 'switch_speed_on_demand'], 'switch'), silence: k('switch_silence_on_demand', 'switch'),
        start: k('button_start_program', 'button'), stop: k('button_abort_program', 'button'),
        aquaStop: bk('binary_sensor_aqua_stop'), drainBlocked: bk('binary_sensor_drainpumpblocked'),
        drainImpossible: bk('binary_sensor_drainingnotpossible'), lowPressure: bk('binary_sensor_low_water_pressure'),
        calcified: bk('binary_sensor_waterheatercalcified'), aborted: bk('binary_sensor_program_aborted') } },
    { id: 'miele', rank: 0, platforms: ['miele'], need: ['status'], any: ['spin_speed', 'drying_step', 'twin_dos_1_level'],
      role: function (hass, list) {
        if (has(list, 'spin_speed') || has(list, 'twin_dos_1_level')) return 'washer';
        if (has(list, 'drying_step')) return 'dryer';
        return (has(list, 'salt_level') || has(list, 'rinse_aid_level') || has(list, 'power_disk_level')) ? 'dishwasher' : null;
      },
      fields: { state: k('status'), program: k('program_id'), phase: k(['program_phase', 'drying_step']),
        remaining: k(['remaining_time', 'finish']), elapsed: k(['elapsed_time', 'start']), energy: k('energy_consumption'),
        pause: k('pause', 'button'), stop: k('stop', 'button'),
        // TwinDos container levels in percent (washer, washer-dryer; diagnostic).
        twin1: k('twin_dos_1_level'), twin2: k('twin_dos_2_level') },
      // Salt/rinse aid (percent) and the forecasts (percent) do not fit the card's levels; the door has no key.
      dish: { program: k('program_id'), phase: k('program_phase'), remaining: k(['remaining_time', 'finish']),
        door: { keys: [], domain: 'binary_sensor', dc: 'door' }, start: k('start', 'button'), stop: k('stop', 'button') } },
    { id: 'smartthings', rank: 0, platforms: ['smartthings'],
      need: [], any: ['washer_machine_state', 'washer_job_state', 'dryer_machine_state', 'dryer_job_state'],
      role: function (hass, list) {
        if (has(list, 'washer_machine_state') || has(list, 'washer_job_state')) return 'washer';
        return (has(list, 'dryer_machine_state') || has(list, 'dryer_job_state')) ? 'dryer' : null;
      },
      fields: { state: k(['washer_machine_state', 'dryer_machine_state']), phase: k(['washer_job_state', 'dryer_job_state']),
        program: k(['washer_mode', 'dryer_mode']), remaining: k('completion_time'), door: k('door', 'binary_sensor'),
        pause: k('pause', 'button'), resume: k('resume', 'button'), stop: k('stop', 'button') } },
    /* LG ThinQ: washer and dryer have the same keys; the appliance type is in the model („… (DRYER)“). */
    { id: 'lg_thinq', rank: 0, platforms: ['lg_thinq'], need: ['current_state', 'cycle_count'], any: ['remain', 'total'],
      role: function (hass, list, devId) {
        if (!has(list, 'cycle_count')) return null;
        return /dryer/i.test(model(hass, devId)) && !/wash/i.test(model(hass, devId)) ? 'dryer' : 'washer';
      },
      fields: { state: k('current_state'), remaining: k('remain'), elapsed: k('running'), total: k('total'), count: k('cycle_count') } },
    /* WashData before Whirlpool: both call the state „washer_state“, only WashData has progress, programme choice etc. */
    { id: 'washdata', rank: 1, platforms: ['ha_washdata'], need: ['washer_state'],
      any: ['cycle_progress', 'time_remaining', 'program_select', 'mark_unloaded', 'cycle_count', 'current_phase'],
      role: function (hass, list) {
        var st = list.filter(function (e) { return e.key === 'washer_state' && e.domain === 'sensor'; })[0];
        var a = (st && sts(hass)[st.entity_id] && sts(hass)[st.entity_id].attributes) || {};
        var icon = String(a.icon || (reg(hass)[st ? st.entity_id : ''] || {}).icon || '');
        // WashData also watches dishwashers, air fryers and pumps – the icon says what it is.
        if (/dishwasher/.test(icon)) return 'dishwasher';
        if (/pot-steam|water-pump|pump/.test(icon)) return null;
        return /tumble-dryer|dryer/.test(icon) ? 'dryer' : 'washer';
      },
      fields: { state: k('washer_state'), program: k('washer_program'), phase: k('current_phase'),
        remaining: k('time_remaining'), progress: k('cycle_progress'), elapsed: k('elapsed_time'),
        total: k('total_duration'), count: k('cycle_count'), energy: k('energy_total'), power: k('current_power'),
        running: k('running', 'binary_sensor'), select: k('program_select', 'select'),
        pause: k('pause_cycle', 'button'), resume: k('resume_cycle', 'button'), force: k('force_end_cycle', 'button'),
        unload: k('mark_unloaded', 'button'), suggest: k('suggestions'),
        // 0.5.9: on while a maintenance task is due, attributes due_task_ids / due_tasks (binary_sensor.py).
        maintdue: bk('maintenance_due') } },
    /* Tumble (SH1FT-W/tumble, platform tumble): follows a washer or dryer through its smart plug. The appliance type
       is Tumble's own setting, stored as the device model ("washer" / "dryer", entity.py DeviceInfo); without it the
       maintenance keys tell (washer: descale/filter/drum, dryer: lint filter/condenser). Only those structured
       values decide: the integration's name "tumble" must never make a washer a dryer. Status off | running |
       finished | anti_crease; finished and anti_crease mean the laundry is still inside until „unload“ is pressed.
       No remaining time, programme or phase. Care: per task a sensor maint_<task> (cycles since, attributes
       every_cycles/every_days/last_done/due) and a button maint_<task>_done (TUMBLE_CARE below). */
    { id: 'tumble', rank: 1, platforms: ['tumble'], need: ['status', 'unload'],
      any: ['cycle_count', 'last_duration', 'cycle_start', 'running'],
      role: function (hass, list, devId) { return tumbleRole(list, model(hass, devId)); },
      fields: { state: k('status'), elapsed: k('cycle_start'), count: k('cycle_count'), energy: k('total_energy'),
        running: k('running', 'binary_sensor'), unload: k('unload', 'button'), maintdue: bk('maintenance_due'),
        lastEnd: k('last_end'), lastDur: k('last_duration'), lastKwh: k('last_energy'),
        // The user's note on the cycle (text, e.g. the programme): the running or next one, the last one for 30 min.
        note: k('note', 'text') } },
    { id: 'whirlpool', rank: 0, platforms: ['whirlpool'], need: ['end_time'], any: ['washer_state', 'dryer_state'],
      role: function (hass, list) {
        if (has(list, 'washer_state')) return 'washer';
        return has(list, 'dryer_state') ? 'dryer' : null;
      },
      fields: { state: k(['washer_state', 'dryer_state']), remaining: k('end_time') } },
    /* Further maker integrations from HACS (Haier/Candy hOn, Electrolux/AEG, LG SmartThinQ):
       by platform only, fields by the usual keys. */
    { id: 'other', rank: 0, platforms: ['hon', 'electrolux_status', 'electrolux', 'smartthinq_sensors', 'candy', 'haier'],
      need: null, any: [],
      role: function (hass, list, devId) {
        // The integration's keys (programs_wm / programs_td …) and model, no names.
        var t = list.map(function (e) { return e.key || ''; }).join(' ') + ' ' + model(hass, devId);
        if (/wash|(^|[_ ])wm($|[_ ])|spin/i.test(t)) return 'washer';
        return /dryer|tumble|(^|[_ ])td($|[_ ])|dry_level/i.test(t) ? 'dryer' : null;
      },
      fields: { state: k(['machine_state', 'mach_modes_wm', 'mach_modes_td', 'run_state', 'appliance_state', 'program_state',
          'operation_state', 'current_state', 'status', 'state']),
        program: k(['programs_wm', 'programs_td', 'program', 'program_name', 'current_course', 'course']),
        phase: k(['program_phases_wm', 'program_phases_td', 'program_phase', 'phase', 'run_phase', 'current_phase']),
        remaining: k(['remaining_time', 'remain_time', 'time_remaining', 'remaining']),
        progress: k(['program_progress', 'progress']), door: k(['door', 'door_lock', 'door_status'], 'binary_sensor') } },
  ];

  // Entity ids of a device: the shared index (casoraDeviceEntities above), a scan when this block runs alone (unit tests).
  var devIds = function (R, d) {
    return window.casoraDeviceEntities ? window.casoraDeviceEntities(R, d)
      : Object.keys(R).filter(function (x) { return R[x] && R[x].device_id === d; }).sort();
  };
  function list(hass, devId) {
    var R = reg(hass), S = sts(hass);
    return devIds(R, devId).filter(function (eid) {
      var e = R[eid];
      return e && !e.disabled_by && S[eid];
    }).map(function (eid) {
      var e = R[eid];
      return { entity_id: eid, key: e.translation_key || null, domain: eid.split('.')[0], platform: e.platform || null,
               category: e.entity_category || null };
    });
  }
  function pick(lst, spec, hass) {
    var keys = spec.keys;
    for (var i = 0; i < keys.length; i++) {
      for (var j = 0; j < lst.length; j++) {
        if (lst[j].key === keys[i] && lst[j].domain === spec.domain) return lst[j].entity_id;
      }
    }
    // End of the entity_id (Home Connect Alt, hk): in the order of the tails.
    if (spec.tail) {
      for (var t = 0; t < spec.tail.length; t++) {
        for (var q = 0; q < lst.length; q++) {
          if (lst[q].domain === spec.domain && tailHit(lst[q], [spec.tail[t]])) return lst[q].entity_id;
        }
      }
    }
    // Device class (dish door: Miele's door has no key): visible entities only.
    if (spec.dc && hass) {
      for (var m = 0; m < lst.length; m++) {
        var a = (sts(hass)[lst[m].entity_id] || {}).attributes || {};
        if (lst[m].domain === spec.domain && !lst[m].category && a.device_class === spec.dc) return lst[m].entity_id;
      }
    }
    return null;
  }
  function matches(src, lst) {
    if (lst.some(function (e) { return src.platforms.indexOf(e.platform) >= 0; })) return 'platform';
    if (!src.need) return null;
    // A device of another known source it is not (Whirlpool keys on a WashData device …).
    var known = SOURCES.some(function (o) { return o !== src && lst.some(function (e) { return o.platforms.indexOf(e.platform) >= 0; }); });
    if (known) return null;
    var ok = src.need.every(function (key) { return has(lst, key); })
      && (!src.any.length || src.any.some(function (key) { return has(lst, key); }));
    return ok ? 'keys' : null;
  }

  // WashData's device type, asked once per entry through its public phase catalog. Since 0.5.9 air fryers and bread
  // makers become "other" with the washer icon, like "generic": those are no laundry. Until the answer the icon decides.
  var WD_TYPE = {}, WD_NOT_LAUNDRY = ['other', 'generic'];
  function wdType(hass, entry) {
    if (!entry || !hass || typeof hass.callWS !== 'function') return null;
    if (!(entry in WD_TYPE)) {
      WD_TYPE[entry] = null;
      hass.callWS({ type: 'ha_washdata/get_phase_catalog', entry_id: entry })
        .then(function (r) { WD_TYPE[entry] = (r && r.device_type) || ''; })
        .catch(function () { WD_TYPE[entry] = ''; });
    }
    return WD_TYPE[entry];
  }

  // Classify a device: { device, source, rank, role, state, f: {program, …}, entry } or null.
  // roles: the kinds asked for; default washer and dryer (the laundry cards and the Studio's laundry lists).
  var LAUNDRY = ['washer', 'dryer'];
  function classify(hass, devId, roles) {
    if (!devId) return null;
    roles = roles || LAUNDRY;
    var lst = list(hass, devId);
    if (!lst.length) return null;
    for (var i = 0; i < SOURCES.length; i++) {
      var src = SOURCES[i];
      var how = matches(src, lst);
      if (!how) continue;
      var role = src.role(hass, lst, devId);
      if (!role || roles.indexOf(role) < 0) continue;
      if (src.id === 'washdata' && WD_NOT_LAUNDRY.indexOf(wdType(hass, ((devs(hass)[devId] || {}).config_entries || [])[0])) >= 0) continue;
      var f = {};
      Object.keys(src.fields).forEach(function (name) { f[name] = pick(lst, src.fields[name]); });
      if (!f.state) continue;
      if (src.id === 'washdata') {
        f.profiles = lst.filter(function (e) { return e.key === 'profile_cycle_count' && e.domain === 'sensor'; })
          .map(function (e) { return e.entity_id; });
      }
      if (src.id === 'tumble') {
        // Care: [task, sensor (cycles since), button (done)] of every task the device has.
        f.tcare = [].concat(TUMBLE_CARE.washer, TUMBLE_CARE.dryer).map(function (t) {
          return [t, pick(lst, k('maint_' + t)), pick(lst, k('maint_' + t + '_done', 'button'))];
        }).filter(function (x) { return x[1]; });
      }
      var d = devs(hass)[devId] || {};
      return { device: devId, source: src.id, rank: src.rank, role: role, how: how, state: f.state, f: f,
               entry: src.id === 'washdata' ? ((d.config_entries || [])[0] || null) : null };
    }
    return null;
  }

  function deviceOf(hass, eid) { var e = reg(hass)[eid]; return (e && e.device_id) || null; }
  function areaOfDev(hass, devId) { var d = devs(hass)[devId]; return (d && d.area_id) || null; }

  // Smart plug without an appliance integration: switches (switch) and measures (power in W).
  function plugOf(hass, devId) {
    var lst = list(hass, devId), S = sts(hass);
    var dc = function (e) { return ((S[e.entity_id] || {}).attributes || {}).device_class; };
    var sw = lst.filter(function (e) { return e.domain === 'switch' && !e.category; })[0];
    var pw = lst.filter(function (e) {
      return e.domain === 'sensor' && dc(e) === 'power' && e.platform !== 'powercalc';
    })[0];
    if (!pw) return null;
    return { device: devId, source: 'plug', rank: 2, role: null, how: 'plug', state: sw ? sw.entity_id : pw.entity_id,
             f: { plug: sw ? sw.entity_id : null, power: pw.entity_id }, entry: null };
  }

  // For the tile: source of the device behind the main entity (or the plug itself).
  function forEntity(hass, eid, roles) {
    var devId = deviceOf(hass, eid);
    var c = classify(hass, devId, roles);
    if (c) return c;
    var dom = String(eid || '').split('.')[0];
    if (devId && (dom === 'switch' || dom === 'sensor')) {
      var p = plugOf(hass, devId);
      if (p && (p.f.plug === eid || p.f.power === eid)) return p;
    }
    return null;
  }

  // Every laundry appliance in the house (role 'dishwasher': every dishwasher); per area and kind the best
  // source wins (official before WashData). Devices without an area all stay in.
  function all(hass, role) {
    var D = devs(hass);
    var out = [];
    Object.keys(D).forEach(function (id) {
      var d = D[id];
      if (!d || d.disabled_by || d.entry_type === 'service') return;
      var c = classify(hass, id, role === 'dishwasher' ? [role] : null);
      if (c && (!role || c.role === role)) out.push(c);
    });
    out.sort(function (a, b) { return a.rank - b.rank || (a.device < b.device ? -1 : 1); });
    var best = {};
    return out.filter(function (c) {
      var area = areaOfDev(hass, c.device);
      if (!area) return true;
      var key = area + '|' + c.role;
      if (best[key] !== undefined && best[key] < c.rank) return false;
      best[key] = c.rank;
      return true;
    });
  }

  // Dishwashers the dishwasher card can show: role 'dishwasher' from a source with a dish spec (Home Connect,
  // Home Connect Alt/WS, Miele). Never an oven or coffee machine that shares the operation_state key (Studio:
  // main entity of a new tile and the assistant). WashData dishwashers stay out (the card has no fields for them).
  function dishwashers(hass) {
    return all(hass, 'dishwasher').filter(function (c) {
      return SOURCES.some(function (s) { return s.id === c.source && !!s.dish; });
    });
  }

  // Last resort: smart plugs in an area (only when no laundry appliance is detected there).
  function plugs(hass, areaId) {
    var D = devs(hass);
    return Object.keys(D).filter(function (id) {
      return D[id] && !D[id].disabled_by && (!areaId || D[id].area_id === areaId) && !classify(hass, id);
    }).map(function (id) { return plugOf(hass, id); }).filter(Boolean);
  }

  // Dishwasher: German entity-id suffixes (Home Connect Local, homeconnect_ws, names from its translations/de.json),
  // only when no key and no device class matches – older installs without translation_key. [pattern, domain]
  var DISH_NAMES = {
    program: [/_aktives_programm$/, 'sensor'], sel: [/_ausgewahltes_programm$/, 'select'], phase: [/_programmphase$/, 'sensor'],
    progress: [/_programmfortschritt$/, 'sensor'], remaining: [/_verbleibende_programmlaufzeit$/, 'sensor'],
    energyEst: [/_energieverbrauch_schatzung$/, 'sensor'], waterEst: [/_wasserverbrauch_schatzung$/, 'sensor'],
    salt: [/_salz$/, 'sensor'], rinse: [/_klarspuler$/, 'sensor'], door: [/_tur$/, 'binary_sensor'],
    care: [/_maschinenpflege_erinnerung$/, 'sensor'], starts: [/_startanzahl$/, 'sensor'], conn: [/_verbindung$/, 'binary_sensor'],
    remote: [/_fernbedienung$/, 'select'], startIn: [/_start_in(_relativ)?$/, 'number'], power_sw: [/_einschalter$/, 'switch'],
    remoteStart: [/_fernstart$/, 'binary_sensor'],
    message: [/_meldung$/, 'sensor'], // Home Connect Direct
    light: [/_info_licht$/, 'switch'], smartFilter: [/_smarte_filterreinigung$/, 'binary_sensor'],
    filterCheck: [/_filtersystem_prufen$/, 'binary_sensor'], machineCare: [/_maschinenreinigung$/, 'binary_sensor'],
    machineFilter: [/_maschinenreinigung_filter$/, 'binary_sensor'],
    extraDry: [/_extra_trocken$/, 'switch'], halfLoad: [/_halbe_ladung$/, 'switch'], speed: [/_speed_on_demand$/, 'switch'],
    silence: [/_silence_on_demand$/, 'switch'], start: [/_start$/, 'button'], stop: [/_abbrechen$/, 'button'],
    pause: [/_programm_pausieren$/, 'button'], resume: [/_programm_fortsetzen$/, 'button'],
    // Home Connect in HA core (its translations/de.json): Hygiene + → _hygiene, Intensivzone, refill events.
    hygiene: [/_hygiene(_plus)?$/, 'switch'], intensivZone: [/_intensivzone$/, 'switch'],
    saltLow: [/_salz_fast_leer$/, 'sensor'], saltLack: [/_salzmangel$/, 'sensor'],
    rinseLow: [/_klarspuler_fast_leer$/, 'sensor'], rinseLack: [/_fehlender_klarspuler$/, 'sensor'],
    aquaStop: [/_aquastop_aufgetreten$/, 'binary_sensor'], drainBlocked: [/_ablaufpumpe_blockiert$/, 'binary_sensor'],
    drainImpossible: [/_abpumpen_nicht_moglich$/, 'binary_sensor'], lowPressure: [/_niedriger_wasserdruck$/, 'binary_sensor'],
    calcified: [/_wasserheizung_verkalkt$/, 'binary_sensor'], aborted: [/_programm_abgebrochen$/, 'binary_sensor'],
  };

  // Dishwasher fields on the device of `anchor`: { source, f: {program, sel, door, …} } (every name of
  // DISH_NAMES, null when missing). Sources whose platform the device has come first; without one (test house,
  // a fork with its own platform) every source with a dish spec, in table order. Per field the first hit:
  // keys/device class of the sources, then the German name suffix (not powercalc's estimates).
  function dish(hass, anchor) {
    var devId = deviceOf(hass, anchor);
    var out = { source: null, f: {} };
    var lst = devId ? list(hass, devId) : [];
    var mine = SOURCES.filter(function (s) {
      return s.dish && lst.some(function (e) { return s.platforms.indexOf(e.platform) >= 0; });
    });
    var srcs = mine.length ? mine : SOURCES.filter(function (s) { return s.dish; });
    if (mine.length) out.source = mine[0].id;
    Object.keys(DISH_NAMES).forEach(function (name) {
      var hit = null;
      srcs.forEach(function (s) { if (!hit && s.dish[name]) hit = pick(lst, s.dish[name], hass); });
      var nm = DISH_NAMES[name];
      if (!hit) {
        hit = (lst.filter(function (e) {
          return e.domain === nm[1] && e.platform !== 'powercalc' && nm[0].test(e.entity_id);
        })[0] || {}).entity_id || null;
      }
      out.f[name] = hit;
    });
    return out;
  }
  // One field (Studio placeholder „Automatisch: …“).
  dish.field = function (hass, anchor, name) { return dish(hass, anchor).f[name] || null; };

  window.casoraLaundryFind = { classify: classify, forEntity: forEntity, all: all, plugs: plugs, sources: SOURCES,
    dish: dish, dishNames: DISH_NAMES, dishwashers: dishwashers, tumbleCare: TUMBLE_CARE };
})();

// ── Fridge and freezer: where the values come from (24.10.2026) ───────────────────
// One finder for the fridge card (30-fridge.js), the Studio (main entity of a new tile, field
// placeholders, assistant) and the Python mirror live_finder.py (FRIDGE_SOURCES; dev/unit/live_finder_test.py
// compares the tables). Detected by the entity's platform and its translation_key first, then by names:
//   1. Liebherr (HA core `liebherr`, HomeAPI): zone sensors top_zone/middle_zone/bottom_zone (a single zone has no
//      key, only device_class temperature), numbers setpoint_temperature(_<zone>), switches super_cool/super_frost
//      (_<zone>), night_mode, party_mode; selects BioFresh-Plus, HydroBreeze, IceMaker as extras. The HACS fork
//      (bhuebschen/liebherr, same domain) has climate entities per zone and switches named "<nick> supercool 1".
//   2. Home Connect (HA core `home_connect`, HACS `homeconnect_ws`, `home_connect_alt`): setpoint numbers per
//      compartment, super mode switches, door binary sensors, eco/vacation/sabbath/fresh modes, door alarms.
//   3. Generic: a device named like a fridge or freezer with temperature sensors, numbers and/or a door sensor.
// Without a matching platform (test house: casora_mock) the key combination is enough, as with the laundry finder.
//   casoraFridgeFind.find(hass, anchor) → { device, source, how, anchor, zones[], modes[], doors[], alarms[],
//                                          extras[], watch[] } or null
//   casoraFridgeFind.is(hass, anchor)   → the anchor belongs to a fridge
//   casoraFridgeFind.all(hass)          → every fridge in the house [{ device, anchor, name, source }]
//   casoraFridgeFind.field(hass, anchor, name) → one entity for a Studio field (z1temp, z1set, door, night …)
(function () {
  if (window.casoraFridgeFind) return;

  function reg(hass) { return (hass && hass.entities) || {}; }
  function sts(hass) { return (hass && hass.states) || {}; }
  function devs(hass) { return (hass && hass.devices) || {}; }

  // Zones in display order; labels in German (translated on the way out), the brand names stay.
  var ZONE_ORDER = ['top', 'middle', 'bottom', 'fridge', 'chiller', 'chiller_left', 'chiller_right', 'flex', 'bottle',
    'wine', 'wine2', 'wine3', 'freezer', 'single'];
  var ZONE_LABEL = { top: 'Obere Zone', middle: 'Mittlere Zone', bottom: 'Untere Zone', fridge: 'Kühlteil', freezer: 'Gefrierteil',
    chiller: 'Frischezone', chiller_left: 'Frischezone links', chiller_right: 'Frischezone rechts', flex: 'Flexfach',
    bottle: 'Flaschenkühler', wine: 'Weinfach', wine2: 'Weinfach 2', wine3: 'Weinfach 3', single: 'Temperatur' };
  var MODE = { night: ['Nachtmodus', 'mdi:weather-night'], party: ['Partymodus', 'mdi:party-popper'], vacation: ['Urlaubsmodus', 'mdi:beach'],
    eco: ['Eco-Modus', 'mdi:leaf'], sabbath: ['Sabbat-Modus', 'mdi:candle'], fresh: ['Frische-Modus', 'mdi:sprout'],
    dispenser: ['Wasserspender', 'mdi:cup-water'], assist_fridge: ['Türassistent Kühlteil', 'mdi:door-open'],
    assist_freezer: ['Türassistent Gefrierteil', 'mdi:door-open'] };
  // Super mode words: Liebherr's brand names, Home Connect's plain words.
  var SUPER = { liebherr: { cool: 'SuperCool', frost: 'SuperFrost' }, other: { cool: 'Superkühlen', frost: 'Supergefrieren' } };

  // Tables per source: translation_key (home_connect_alt: end of the entity_id) → zone, [zone, kind] or mode.
  // Plain data, so live_finder.py can hold the same tables (parity test).
  var SOURCES = [
    { id: 'liebherr', platforms: ['liebherr'],
      temps: { top_zone: 'top', middle_zone: 'middle', bottom_zone: 'bottom' },
      sets: { setpoint_temperature: 'single', setpoint_temperature_top_zone: 'top', setpoint_temperature_middle_zone: 'middle',
        setpoint_temperature_bottom_zone: 'bottom' },
      supers: { super_cool: ['single', 'cool'], super_cool_top_zone: ['top', 'cool'], super_cool_middle_zone: ['middle', 'cool'],
        super_cool_bottom_zone: ['bottom', 'cool'], super_frost: ['single', 'frost'], super_frost_top_zone: ['top', 'frost'],
        super_frost_middle_zone: ['middle', 'frost'], super_frost_bottom_zone: ['bottom', 'frost'] },
      modes: { night_mode: 'night', party_mode: 'party' },
      doors: {}, alarms: {},
      // Key prefixes of further settings (selects per zone, presentation light, AutoDoor): rows under "Mehr".
      extras: ['bio_fresh_plus', 'hydro_breeze', 'ice_maker', 'presentation_light', 'auto_door'],
      // A single-zone device: the temperature sensor has no key (HA names it after the device).
      tempDc: true, climate: true, nameSwitches: true },
    { id: 'home_connect', platforms: ['home_connect'],
      temps: {},
      sets: { refrigerator_setpoint_temperature: 'fridge', freezer_setpoint_temperature: 'freezer', chiller_setpoint_temperature: 'chiller',
        chiller_left_setpoint_temperature: 'chiller_left', chiller_right_setpoint_temperature: 'chiller_right',
        bottle_cooler_setpoint_temperature: 'bottle', wine_compartment_setpoint_temperature: 'wine',
        wine_compartment_2_setpoint_temperature: 'wine2', wine_compartment_3_setpoint_temperature: 'wine3' },
      supers: { refrigerator_super_mode: ['fridge', 'cool'], freezer_super_mode: ['freezer', 'frost'] },
      modes: { eco_mode: 'eco', vacation_mode: 'vacation', sabbath_mode: 'sabbath', fresh_mode: 'fresh', dispenser_enabled: 'dispenser',
        door_assistant_fridge: 'assist_fridge', door_assistant_freezer: 'assist_freezer' },
      doors: { refrigerator_door: 'fridge', freezer_door: 'freezer', chiller_door: 'chiller', common_chiller_door: 'chiller',
        left_chiller_door: 'chiller_left', right_chiller_door: 'chiller_right', bottle_cooler_door: 'bottle',
        wine_compartment_door: 'wine', flex_compartment_door: 'flex' },
      alarms: { refrigerator_door_alarm: ['fridge', 'door'], freezer_door_alarm: ['freezer', 'door'], freezer_temperature_alarm: ['freezer', 'temp'] },
      extras: [] },
    { id: 'homeconnect_ws', platforms: ['homeconnect_ws'],
      temps: {},
      sets: { number_setpoint_refrigerator: 'fridge', number_setpoint_freezer: 'freezer', number_setpoint_chiller_common: 'chiller' },
      supers: { switch_super_refrigerator: ['fridge', 'cool'], switch_super_freezer: ['freezer', 'frost'] },
      modes: { switch_refrigerator_eco: 'eco', switch_refrigerator_vacation: 'vacation', switch_refrigerator_sabbath_mode: 'sabbath',
        switch_refrigerator_dispenser_enabled: 'dispenser', switch_refrigerator_dispenser_party_mode: 'party',
        switch_refrigerator_door_assistant_freezer: 'assist_freezer' },
      doors: { binary_sensor_fridge_door_state: 'fridge', binary_sensor_freezer_door_state: 'freezer',
        binary_sensor_chiller_common_door_state: 'chiller' },
      alarms: { binary_sensor_door_alarm_fridge: ['fridge', 'door'], binary_sensor_door_alarm_freezer: ['freezer', 'door'],
        binary_sensor_door_alarm_chiller_common: ['chiller', 'door'], binary_sensor_temperature_alarm_freezer: ['freezer', 'temp'],
        binary_sensor_temperature_alarm_chiller_common: ['chiller', 'temp'] },
      extras: ['switch_refrigeration_light_internal', 'light_internal'] },
    /* Home Connect Alt (HACS, ekutner): generic keys, entity_ids end with the Home Connect key in lower case
       (Refrigeration.FridgeFreezer.Setting.SetpointTemperatureRefrigerator → …_setpointtemperaturerefrigerator). */
    { id: 'home_connect_alt', platforms: ['home_connect_alt'], tail: true,
      temps: {},
      sets: { refrigeration_fridgefreezer_setting_setpointtemperaturerefrigerator: 'fridge', refrigeration_common_setting_refrigerator_setpointtemperature: 'fridge',
        refrigeration_fridgefreezer_setting_setpointtemperaturefreezer: 'freezer', refrigeration_common_setting_freezer_setpointtemperature: 'freezer',
        refrigeration_common_setting_chillercommon_setpointtemperature: 'chiller', refrigeration_common_setting_chillerleft_setpointtemperature: 'chiller_left',
        refrigeration_common_setting_chillerright_setpointtemperature: 'chiller_right', refrigeration_common_setting_bottlecooler_setpointtemperature: 'bottle',
        refrigeration_common_setting_winecompartment_setpointtemperature: 'wine', refrigeration_common_setting_winecompartment2_setpointtemperature: 'wine2',
        refrigeration_common_setting_winecompartment3_setpointtemperature: 'wine3' },
      supers: { refrigeration_fridgefreezer_setting_supermoderefrigerator: ['fridge', 'cool'], refrigeration_common_setting_refrigerator_supermode: ['fridge', 'cool'],
        refrigeration_fridgefreezer_setting_supermodefreezer: ['freezer', 'frost'], refrigeration_common_setting_freezer_supermode: ['freezer', 'frost'] },
      modes: { refrigeration_common_setting_ecomode: 'eco', refrigeration_fridgefreezer_setting_ecomode: 'eco',
        refrigeration_common_setting_vacationmode: 'vacation', refrigeration_fridgefreezer_setting_vacationmode: 'vacation',
        refrigeration_common_setting_sabbathmode: 'sabbath', refrigeration_fridgefreezer_setting_sabbathmode: 'sabbath',
        refrigeration_common_setting_freshmode: 'fresh', refrigeration_fridgefreezer_setting_freshmode: 'fresh',
        refrigeration_common_setting_dispenser_enabled: 'dispenser', refrigeration_common_setting_dispenser_partymode: 'party' },
      doors: { refrigeration_common_status_door_refrigerator: 'fridge', refrigeration_fridgefreezer_status_doorrefrigerator: 'fridge',
        refrigeration_common_status_door_freezer: 'freezer', refrigeration_fridgefreezer_status_doorfreezer: 'freezer',
        refrigeration_common_status_door_chiller: 'chiller', refrigeration_common_status_door_chillercommon: 'chiller',
        refrigeration_common_status_door_chillerleft: 'chiller_left', refrigeration_common_status_door_chillerright: 'chiller_right',
        refrigeration_common_status_door_bottlecooler: 'bottle', refrigeration_common_status_door_winecompartment: 'wine',
        refrigeration_common_status_door_flexcompartment: 'flex' },
      alarms: { refrigeration_fridgefreezer_event_dooralarmrefrigerator: ['fridge', 'door'], refrigeration_common_event_door_alarmrefrigerator: ['fridge', 'door'],
        refrigeration_fridgefreezer_event_dooralarmfreezer: ['freezer', 'door'], refrigeration_common_event_door_alarmfreezer: ['freezer', 'door'],
        refrigeration_fridgefreezer_event_temperaturealarmfreezer: ['freezer', 'temp'], refrigeration_common_event_freezer_temperaturealarm: ['freezer', 'temp'] },
      extras: [] },
  ];
  // Names that say "fridge" (generic source, and the HACS Liebherr fork's switches).
  var FRIDGE_NAME = /k(ü|ue|u)hl|fridge|refrigerat|gefrier|freezer|tiefk(ü|ue|u)hl|frigo|nevera|congelador|eisschrank/i;
  var NOT_FRIDGE_NAME = /k(ü|ue|u)hlk(ö|oe|o)rper|radiator|wasserk(ü|ue|u)hl|cpu|gpu|k(ü|ue|u)hlmittel|coolant|cooler master|k(ü|ue|u)hlwasser/i;
  var DOOR_DC = /^(door|opening|garage_door)$/;
  var DEAD = function (s) { return s == null || s === '' || s === 'unknown' || s === 'unavailable'; };

  // Entity ids of a device: the shared index (casoraDeviceEntities above), a scan when this block runs alone (unit tests).
  var devIds = function (R, d) {
    return window.casoraDeviceEntities ? window.casoraDeviceEntities(R, d)
      : Object.keys(R).filter(function (x) { return R[x] && R[x].device_id === d; }).sort();
  };
  function list(hass, devId) {
    var R = reg(hass), S = sts(hass);
    return devIds(R, devId).filter(function (eid) {
      var e = R[eid];
      return e && !e.disabled_by && S[eid];
    }).map(function (eid) { return item(hass, eid); });
  }
  function item(hass, eid) {
    var e = reg(hass)[eid] || {}, st = sts(hass)[eid], a = (st && st.attributes) || {};
    return { entity_id: eid, key: e.translation_key || null, domain: eid.split('.')[0], platform: e.platform || null,
      category: e.entity_category || null, hidden: !!e.hidden, dc: a.device_class || null, unit: a.unit_of_measurement || null,
      name: String(a.friendly_name || e.name || e.original_name || '') };
  }
  // The key of an entity for a source: its translation_key, for Home Connect Alt the matching end of the entity_id.
  function keyOf(src, e, table) {
    if (!src.tail) return e.key && table[e.key] !== undefined ? e.key : null;
    var obj = String(e.entity_id).split('.')[1] || '';
    var hit = null;
    Object.keys(table).forEach(function (t) { if (!hit && (obj === t || obj.slice(-(t.length + 1)) === '_' + t)) hit = t; });
    return hit;
  }
  function hasAny(src, lst, table, domain) {
    return lst.some(function (e) { return (!domain || e.domain === domain) && keyOf(src, e, table) !== null; });
  }
  // A source matches: by platform, else (no other known platform on the device) by its keys alone.
  function matches(src, lst) {
    if (lst.some(function (e) { return src.platforms.indexOf(e.platform) >= 0; })) return 'platform';
    var known = SOURCES.some(function (o) { return o !== src && lst.some(function (e) { return o.platforms.indexOf(e.platform) >= 0; }); });
    if (known || src.tail) return null;
    var ok = hasAny(src, lst, src.sets, 'number') || hasAny(src, lst, src.temps, 'sensor') || hasAny(src, lst, src.supers, 'switch');
    return ok ? 'keys' : null;
  }
  // Does the device look like a refrigeration appliance of this source at all (Home Connect also builds ovens)?
  function refrigerates(src, lst) {
    if (src.tail) return lst.some(function (e) { return /(^|_)refrigeration_/.test(String(e.entity_id).split('.')[1] || ''); });
    return hasAny(src, lst, src.sets, 'number') || hasAny(src, lst, src.temps, 'sensor') || hasAny(src, lst, src.supers, 'switch')
      || hasAny(src, lst, src.doors, 'binary_sensor') || (src.climate && lst.some(function (e) { return e.domain === 'climate'; }));
  }
  function devName(hass, devId) {
    var d = devs(hass)[devId] || {};
    return String(d.name_by_user || d.name || '');
  }
  // Entity name without the device name in front ("Combi Obere Zone" → "Obere Zone").
  function shortName(name, dev) {
    var n = String(name || '').trim(), d = String(dev || '').trim();
    if (d && n.toLowerCase().indexOf(d.toLowerCase()) === 0) n = n.slice(d.length).replace(/^[\s:\-–·]+/, '');
    return n || String(name || '');
  }

  function zoneIn(zones, key, label) {
    var z = zones.filter(function (x) { return x.key === key; })[0];
    if (!z) { z = { key: key, label: label || ZONE_LABEL[key] || key, temp: null, set: null, climate: null, sup: null, supKind: null, supLabel: null, door: null, alarm: null, alarmTemp: null }; zones.push(z); }
    return z;
  }
  function order(zones) {
    return zones.slice().sort(function (a, b) {
      var ia = ZONE_ORDER.indexOf(a.key), ib = ZONE_ORDER.indexOf(b.key);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a.key < b.key ? -1 : 1);
    });
  }
  // Keyed source: zones, modes, doors, alarms from the tables.
  function build(src, hass, lst, devId) {
    var zones = [], modes = [], alarms = [], extras = [], dn = devName(hass, devId);
    var S = sts(hass);
    var words = SUPER[src.id === 'liebherr' ? 'liebherr' : 'other'];
    var seen = {};
    var take = function (e) { seen[e.entity_id] = true; };
    lst.forEach(function (e) {
      var k;
      if (e.domain === 'sensor' && (k = keyOf(src, e, src.temps))) { zoneIn(zones, src.temps[k]).temp = e.entity_id; take(e); return; }
      if (e.domain === 'number' && (k = keyOf(src, e, src.sets))) { zoneIn(zones, src.sets[k]).set = e.entity_id; take(e); return; }
      if (e.domain === 'switch' && (k = keyOf(src, e, src.supers))) {
        var z = zoneIn(zones, src.supers[k][0]); z.sup = e.entity_id; z.supKind = src.supers[k][1]; z.supLabel = words[z.supKind]; take(e); return;
      }
      if (e.domain === 'switch' && (k = keyOf(src, e, src.modes))) {
        var m = src.modes[k];
        if (!modes.some(function (x) { return x.key === m; })) modes.push({ key: m, id: e.entity_id, label: MODE[m][0], icon: MODE[m][1] });
        take(e); return;
      }
      if (e.domain === 'binary_sensor' && (k = keyOf(src, e, src.doors))) { zoneIn(zones, src.doors[k]).door = e.entity_id; take(e); return; }
      if ((e.domain === 'sensor' || e.domain === 'binary_sensor' || e.domain === 'event') && (k = keyOf(src, e, src.alarms))) {
        var za = zoneIn(zones, src.alarms[k][0]);
        if (src.alarms[k][1] === 'temp') za.alarmTemp = e.entity_id; else za.alarm = e.entity_id;
        alarms.push({ id: e.entity_id, zone: za.key, kind: src.alarms[k][1] }); take(e); return;
      }
      if (e.key && src.extras.some(function (p) { return e.key.indexOf(p) === 0; }) && !e.category) { extras.push(e.entity_id); take(e); }
    });
    // Liebherr single zone: the temperature sensor carries no key.
    if (src.tempDc) {
      lst.forEach(function (e) {
        if (seen[e.entity_id] || e.domain !== 'sensor' || e.dc !== 'temperature' || e.category) return;
        if (!zones.length) { zoneIn(zones, 'single').temp = e.entity_id; take(e); }
        else if (zones.length === 1 && !zones[0].temp) { zones[0].temp = e.entity_id; take(e); }
      });
    }
    // HACS Liebherr: climate per zone, switches by name.
    if (src.climate) {
      lst.forEach(function (e) {
        if (seen[e.entity_id] || e.domain !== 'climate') return;
        var ztemp = zones.filter(function (z) { return !z.set && !z.climate; })[0];
        // Position from the id or name (the fork appends top/bottom or the zone number), so zones keep their order.
        var t = (String(e.entity_id).split('.')[1] + ' ' + e.name).toLowerCase();
        var pos = /top|upper|oben|obere/.test(t) ? 'top' : /middle|mitte/.test(t) ? 'middle' : /bottom|lower|unten|untere/.test(t) ? 'bottom' : 'c' + zones.length;
        var z = ztemp && zones.length === 1 ? ztemp : zoneIn(zones, pos, shortName(e.name, dn) || ('Zone ' + (zones.length + 1)));
        z.climate = e.entity_id; take(e);
      });
    }
    if (src.nameSwitches) {
      lst.forEach(function (e) {
        if (seen[e.entity_id] || e.domain !== 'switch' || e.category) return;
        var n = (String(e.entity_id).split('.')[1] + ' ' + e.name).toLowerCase();
        var m = /nightmode|night_mode/.test(n) ? 'night' : /partymode|party_mode/.test(n) ? 'party' : /holidaymode|holiday_mode|vacation/.test(n) ? 'vacation' : null;
        if (m) { if (!modes.some(function (x) { return x.key === m; })) modes.push({ key: m, id: e.entity_id, label: MODE[m][0], icon: MODE[m][1] }); take(e); return; }
        var kind = /supercool|super_cool/.test(n) ? 'cool' : /superfrost|super_frost/.test(n) ? 'frost' : null;
        if (!kind) return;
        // "<nick> supercool 1": zone by its number, else the first zone without a super switch.
        var num = /(\d+)\s*$/.exec(n), idx = num ? parseInt(num[1], 10) - 1 : -1;
        var zs = order(zones), z = (idx >= 0 && zs[idx]) || zs.filter(function (x) { return !x.sup; })[0] || zoneIn(zones, 'single');
        z.sup = e.entity_id; z.supKind = kind; z.supLabel = words[kind]; take(e);
      });
    }
    // A single zone with a plain label: say what it is by its target.
    zones.forEach(function (z) {
      if (z.key !== 'single') return;
      var v = parseFloat(((S[z.set] || S[z.temp] || {}).state) || NaN);
      z.label = isFinite(v) ? (v <= -2 ? ZONE_LABEL.freezer : ZONE_LABEL.fridge) : ZONE_LABEL.single;
    });
    return { zones: order(zones), modes: modes, alarms: alarms, extras: extras };
  }
  // Generic: a device named like a fridge – temperature sensors as zones, numbers as setpoints, door sensors,
  // every plain switch as a mode with its own name.
  function buildGeneric(hass, lst, devId, anchor) {
    var dn = devName(hass, devId);
    var temps = lst.filter(function (e) { return e.domain === 'sensor' && e.dc === 'temperature' && !e.category && !e.hidden; });
    var nums = lst.filter(function (e) { return e.domain === 'number' && !e.category && (e.dc === 'temperature' || /°/.test(String(e.unit || ''))); });
    var clim = lst.filter(function (e) { return e.domain === 'climate'; });
    var doors = lst.filter(function (e) { return e.domain === 'binary_sensor' && DOOR_DC.test(String(e.dc || '')) && !e.category; });
    var sws = lst.filter(function (e) { return e.domain === 'switch' && !e.category && !e.hidden; });
    // A door contact alone is a door, not a fridge (it belongs in the card's door field): a temperature is needed.
    if (!temps.length && !nums.length && !clim.length) return null;
    var zones = [];
    var label = function (e, i, n) { var s = shortName(e.name, dn); return s && s.toLowerCase() !== dn.toLowerCase() ? s : (n > 1 ? 'Zone ' + (i + 1) : ZONE_LABEL.single); };
    temps.forEach(function (e, i) { zones.push({ key: 'n' + i, label: label(e, i, temps.length), temp: e.entity_id, set: null, climate: null, sup: null, supKind: null, supLabel: null, door: null, alarm: null, alarmTemp: null }); });
    if (nums.length === temps.length) nums.forEach(function (e, i) { zones[i].set = e.entity_id; });
    else nums.forEach(function (e, i) { zones.push({ key: 's' + i, label: label(e, i, nums.length), temp: null, set: e.entity_id, climate: null, sup: null, supKind: null, supLabel: null, door: null, alarm: null, alarmTemp: null }); });
    clim.forEach(function (e, i) {
      var z = zones.filter(function (x) { return !x.set && !x.climate && !x.temp; })[0];
      if (!z) { z = { key: 'c' + i, label: label(e, i, clim.length), temp: null, set: null, climate: null, sup: null, supKind: null, supLabel: null, door: null, alarm: null, alarmTemp: null }; zones.push(z); }
      z.climate = e.entity_id;
    });
    if (!zones.length) zones.push({ key: 'single', label: ZONE_LABEL.single, temp: null, set: null, climate: null, sup: null, supKind: null, supLabel: null, door: null, alarm: null, alarmTemp: null });
    if (doors.length === zones.length) doors.forEach(function (e, i) { zones[i].door = e.entity_id; });
    else if (doors.length === 1) zones[0].door = doors[0].entity_id;
    var modes = sws.map(function (e, i) {
      var n = shortName(e.name, dn) || e.name;
      var m = /super\s*cool/i.test(n) ? 'cool' : /super\s*fro/i.test(n) ? 'frost' : null;
      return { key: 'sw' + i, id: e.entity_id, label: n, icon: m === 'cool' ? 'mdi:snowflake' : m === 'frost' ? 'mdi:snowflake-variant' : 'mdi:toggle-switch-outline' };
    });
    var extraDoors = doors.length !== zones.length && doors.length > 1 ? doors.slice(1).map(function (e) { return { id: e.entity_id, label: shortName(e.name, dn) || 'Tür' }; }) : [];
    return { zones: zones, modes: modes, alarms: [], extras: [], extraDoors: extraDoors };
  }
  function nameHit(text) { return FRIDGE_NAME.test(text) && !NOT_FRIDGE_NAME.test(text); }

  // Classify a device: null when it is no fridge.
  function classify(hass, devId, anchor) {
    if (!devId) return null;
    var lst = list(hass, devId);
    if (!lst.length) return null;
    var out = null, how = null, src = null;
    for (var i = 0; i < SOURCES.length && !out; i++) {
      how = matches(SOURCES[i], lst);
      if (!how || !refrigerates(SOURCES[i], lst)) continue;
      src = SOURCES[i];
      out = build(src, hass, lst, devId);
    }
    if (!out) {
      // Generic only for a device that says so by its name (its own or the anchor's), never for every thermometer.
      var txt = devName(hass, devId) + ' ' + (anchor ? (item(hass, anchor).name + ' ' + anchor) : '');
      if (!nameHit(txt)) return null;
      // A device of a known source that does not refrigerate (an oven) is no fridge, whatever its name.
      if (SOURCES.some(function (o) { return lst.some(function (e) { return o.platforms.indexOf(e.platform) >= 0; }); })) return null;
      out = buildGeneric(hass, lst, devId, anchor);
      if (!out) return null;
      src = { id: 'generic' }; how = 'name';
    }
    return finish(hass, out, devId, src.id, how, anchor);
  }
  function finish(hass, out, devId, source, how, anchor) {
    var zones = out.zones;
    var doors = zones.filter(function (z) { return z.door; }).map(function (z) { return { id: z.door, label: z.label, zone: z.key }; })
      .concat(out.extraDoors || []);
    var anchors = [].concat(zones.map(function (z) { return z.temp; }), zones.map(function (z) { return z.set; }), zones.map(function (z) { return z.climate; }),
      doors.map(function (d) { return d.id; })).filter(Boolean);
    if (!anchors.length) return null;
    var watch = anchors.concat(zones.map(function (z) { return z.sup; }), zones.map(function (z) { return z.alarm; }), zones.map(function (z) { return z.alarmTemp; }),
      out.modes.map(function (m) { return m.id; }), out.extras).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    return { device: devId, source: source, how: how, anchor: anchor && anchors.indexOf(anchor) >= 0 ? anchor : anchors[0],
      main: anchors[0], zones: zones, modes: out.modes, doors: doors, alarms: out.alarms, extras: out.extras, watch: watch };
  }
  // An entity without a device: only when the user picked it and it says "fridge" (a lone thermometer).
  function lone(hass, eid) {
    var S = sts(hass);
    if (!eid || !S[eid]) return null;
    var e = item(hass, eid);
    if (!nameHit(e.name + ' ' + eid)) return null;
    var z = { key: 'single', label: ZONE_LABEL.single, temp: null, set: null, climate: null, sup: null, supKind: null, supLabel: null, door: null, alarm: null, alarmTemp: null };
    if (e.domain === 'sensor') z.temp = eid; else if (e.domain === 'number') z.set = eid; else if (e.domain === 'climate') z.climate = eid;
    else if (e.domain === 'binary_sensor') z.door = eid; else return null;
    return finish(hass, { zones: [z], modes: [], alarms: [], extras: [] }, null, 'generic', 'name', eid);
  }

  var memo = { reg: null, map: {} };
  function find(hass, anchor) {
    if (!anchor) return null;
    var R = reg(hass);
    if (memo.reg !== R) memo = { reg: R, map: {} };
    var e = R[anchor];
    var devId = (e && e.device_id) || null;
    var key = (devId || '-') + '|' + anchor;
    if (memo.map[key] !== undefined) return memo.map[key];
    var out = devId ? classify(hass, devId, anchor) : lone(hass, anchor);
    memo.map[key] = out;
    return out;
  }
  function is(hass, anchor) { return !!find(hass, anchor); }
  // Every fridge in the house: one entry per device, the main entity as anchor.
  // Kept per registry, devices and states object: the Studio asks for it per candidate entity.
  var allMemo = { reg: null, devs: null, sts: null, out: null };
  function all(hass) {
    var D = devs(hass), R = reg(hass), S = sts(hass);
    if (allMemo.out && allMemo.reg === R && allMemo.devs === D && allMemo.sts === S) return allMemo.out.slice();
    var out = allFresh(hass, D);
    allMemo = { reg: R, devs: D, sts: S, out: out };
    return out.slice();
  }
  function allFresh(hass, D) {
    var out = [];
    Object.keys(D).forEach(function (id) {
      var d = D[id];
      if (!d || d.disabled_by || d.entry_type === 'service') return;
      var c = classify(hass, id, null);
      if (c) out.push({ device: id, anchor: c.main, name: devName(hass, id), source: c.source, area: d.area_id || null });
    });
    // The makers' integrations before a device that is a fridge only by its name.
    out.sort(function (a, b) { return (a.source === 'generic') - (b.source === 'generic') || a.name.localeCompare(b.name) || (a.device < b.device ? -1 : 1); });
    return out;
  }
  // One entity for a Studio field (placeholder "Automatisch: …").
  var FIELDS = {
    z1temp: function (c) { return (c.zones[0] || {}).temp || null; }, z1set: function (c) { return (c.zones[0] || {}).set || (c.zones[0] || {}).climate || null; },
    z2temp: function (c) { return (c.zones[1] || {}).temp || null; }, z2set: function (c) { return (c.zones[1] || {}).set || (c.zones[1] || {}).climate || null; },
    door: function (c) { return (c.doors[0] || {}).id || null; },
    supercool: function (c) { return (c.zones.filter(function (z) { return z.supKind === 'cool'; })[0] || {}).sup || null; },
    superfrost: function (c) { return (c.zones.filter(function (z) { return z.supKind === 'frost'; })[0] || {}).sup || null; },
    night: function (c) { return (c.modes.filter(function (m) { return m.key === 'night'; })[0] || {}).id || null; },
    party: function (c) { return (c.modes.filter(function (m) { return m.key === 'party'; })[0] || {}).id || null; },
  };
  function field(hass, anchor, name) {
    var c = find(hass, anchor);
    return c && FIELDS[name] ? FIELDS[name](c) : null;
  }

  window.casoraFridgeFind = { find: find, is: is, all: all, field: field, classify: classify, sources: SOURCES,
    zoneLabel: ZONE_LABEL, modeInfo: MODE, superWords: SUPER, nameRe: FRIDGE_NAME, notNameRe: NOT_FRIDGE_NAME, dead: DEAD };
})();

// ── Assist suggestions from the own house (D-ASSIST, 06.10.2026) ────────────
// Formerly fixed sentences per time of day („Wie warm ist das Aquarium?“) – in another house
// they led nowhere. Now building blocks that only appear when there are matching devices;
// room names come from the HA areas. Order: first what needs doing right now (window/door
// open, unlocked, light on), then the time of day, then general ones. No randomness – same
// situation, same suggestions. Sentences in German; English via phrases/en.json (casoraTr).
//   casoraAssistIdeas(hass, { hour, max }) → [{ q, icon, tone }]
//   casoraAssistIdeas.slot(hour)            → 'morgen' | 'tag' | 'abend' | 'nacht'
// tone: light | security | climate | energy | media | general (colour of the icon circle).
// Test: dev/unit/assist_vorschlaege.mjs
(function () {
  if (window.casoraAssistIdeas) return;
  var OUTSIDE = /outdoor|aussen|außen|outside|draussen|draußen|garten|terrasse|balkon|garden|terrace|balcony/i;
  function slot(h) { return h >= 5 && h < 10 ? 'morgen' : h >= 10 && h < 17 ? 'tag' : h >= 17 && h < 22 ? 'abend' : 'nacht'; }
  // „im Wohnzimmer“ but „in der Küche“: detect feminine room words by the first word.
  function inRoom(name) {
    var w = String(name || '').trim().split(/\s+/)[0].toLowerCase();
    var fem = /(e|ung|ei|heit|keit|ion|tät|kammer|statt|halle)$/.test(w);
    return (fem ? 'in der ' : 'im ') + String(name).trim();
  }
  function ideas(hass, o) {
    o = o || {};
    var S = (hass && hass.states) || {}, R = (hass && hass.entities) || {}, D = (hass && hass.devices) || {}, A = (hass && hass.areas) || {};
    var hour = o.hour != null ? o.hour : window.casoraHomeWall(Date.now(), hass).hour;   // the evening of the house, not of the device
    var max = o.max || 4;
    var dead = function (s) { return !s || s.state === 'unavailable' || s.state === 'unknown'; };
    // Visible entities of a domain (without hidden, diagnostic and config entities)
    var ids = Object.keys(S).filter(function (id) {
      var e = R[id];
      return !(e && (e.hidden || e.hidden_by || e.entity_category || e.disabled_by));
    });
    var dom = function (d) { return ids.filter(function (id) { return id.indexOf(d + '.') === 0; }); };
    var attr = function (id) { return (S[id] && S[id].attributes) || {}; };
    var areaOf = function (id) {
      var e = R[id]; if (!e) return null;
      var a = e.area_id || ((D[e.device_id] || {}).area_id) || null;
      return a && A[a] ? a : null;
    };
    var lights = dom('light').filter(function (id) { return !dead(S[id]) && !Array.isArray(attr(id).entity_id); });
    var lightsOn = lights.filter(function (id) { return S[id].state === 'on'; });
    var notOpening = window.casoraNotAnOpening || function () { return false; };
    var contacts = dom('binary_sensor').filter(function (id) {
      var dc = attr(id).device_class;
      return (dc === 'window' || dc === 'door' || dc === 'garage_door') && !notOpening(hass, id) && !dead(S[id]);
    });
    var windows = contacts.filter(function (id) { return attr(id).device_class === 'window'; });
    var doors = contacts.filter(function (id) { return attr(id).device_class !== 'window'; });
    var isOn = function (id) { return S[id].state === 'on'; };
    var locks = dom('lock').filter(function (id) { return !dead(S[id]); });
    var unlocked = locks.filter(function (id) { return S[id].state === 'unlocked' || S[id].state === 'open'; });
    var alarms = dom('alarm_control_panel').filter(function (id) { return !dead(S[id]); });
    var covers = dom('cover').filter(function (id) {
      return !dead(S[id]) && ['garage', 'gate', 'door', 'damper'].indexOf(attr(id).device_class) < 0 && !Array.isArray(attr(id).entity_id);
    });
    var media = dom('media_player').filter(function (id) { return !dead(S[id]); });
    var vacuums = dom('vacuum').filter(function (id) { return !dead(S[id]); });
    var power = dom('sensor').filter(function (id) { return attr(id).device_class === 'power' && !dead(S[id]); });
    var weather = dom('weather').filter(function (id) { return !dead(S[id]); });
    var shopping = dom('todo').filter(function (id) { return /shopping|einkauf/i.test(id + ' ' + (attr(id).friendly_name || '')); });

    // Rooms by weight (lights, climate, media, blinds) – the main room first, ties by name.
    var weight = {};
    lights.concat(dom('climate'), media, covers).forEach(function (id) { var a = areaOf(id); if (a) weight[a] = (weight[a] || 0) + 1; });
    var rank = function (list) {
      return list.filter(function (a, i) { return a && list.indexOf(a) === i; }).sort(function (x, y) {
        return (weight[y] || 0) - (weight[x] || 0) || String(A[x].name).localeCompare(String(A[y].name));
      });
    };
    var warmRooms = rank(dom('climate').filter(function (id) { return !dead(S[id]) && attr(id).current_temperature != null; }).map(areaOf)
      .concat(dom('sensor').filter(function (id) { return attr(id).device_class === 'temperature' && !dead(S[id]); }).map(areaOf)))
      .filter(function (a) { return !OUTSIDE.test(A[a].name || ''); });
    var dimOn = rank(lightsOn.filter(function (id) { var m = attr(id).supported_color_modes; return !m || m.join(',') !== 'onoff'; }).map(areaOf));
    var dimAny = rank(lights.filter(function (id) { var m = attr(id).supported_color_modes; return !m || m.join(',') !== 'onoff'; }).map(areaOf));
    var washerRuns = false;
    try {
      var LF = window.casoraLaundryFind;
      washerRuns = !!(LF && LF.all(hass, 'washer').some(function (c) {
        var run = c.f && c.f.running && S[c.f.running];
        if (run) return run.state === 'on';
        var st = c.state && S[c.state] ? String(S[c.state].state).toLowerCase() : '';
        return /^(run|running|wash|washing|main_wash|rinse|rinsing|spin|spinning|läuft|in_betrieb|active)$/.test(st);
      }));
    } catch (e) { washerRuns = false; }
    var wasteSoon = false;
    try {
      var W = window.casoraDevice && window.casoraDevice.waste(hass, {});
      wasteSoon = !!(W && W.bins.length && W.days != null && W.days <= 1);
    } catch (e) { wasteSoon = false; }

    var Q = {
      windows: { q: 'Welche Fenster sind offen?', icon: 'mdi:window-open-variant', tone: 'security' },
      doors: { q: 'Welche Türen sind offen?', icon: 'mdi:door-open', tone: 'security' },
      locked: { q: 'Ist alles abgeschlossen?', icon: 'mdi:lock-outline', tone: 'security' },
      lightsOn: { q: 'Welche Lichter sind an?', icon: 'mdi:lightbulb-group-outline', tone: 'light' },
      allOff: { q: 'Schalte alle Lichter aus', icon: 'mdi:lightbulb-off-outline', tone: 'light' },
      arm: { q: 'Alarm scharf schalten', icon: 'mdi:shield-lock-outline', tone: 'security' },
      weather: { q: 'Wie wird das Wetter heute?', icon: 'mdi:weather-partly-cloudy', tone: 'general' },
      waste: { q: 'Muss heute eine Tonne raus?', icon: 'mdi:trash-can-outline', tone: 'general' },
      coversUp: { q: 'Öffne die Jalousien', icon: 'mdi:blinds-open', tone: 'general' },
      coversDown: { q: 'Schließe die Jalousien', icon: 'mdi:blinds', tone: 'general' },
      power: { q: 'Wie viel Strom brauchen wir gerade?', icon: 'mdi:flash-outline', tone: 'energy' },
      washer: { q: 'Läuft die Waschmaschine noch?', icon: 'mdi:washing-machine', tone: 'general' },
      vacuum: { q: 'Starte den Saugroboter', icon: 'mdi:robot-vacuum', tone: 'general' },
      playing: { q: 'Was läuft gerade?', icon: 'mdi:music-note-outline', tone: 'media' },
      shopping: { q: 'Was steht auf der Einkaufsliste?', icon: 'mdi:cart-outline', tone: 'general' },
    };
    var warm = warmRooms[0] ? { q: 'Wie warm ist es ' + inRoom(A[warmRooms[0]].name) + '?', icon: 'mdi:thermometer', tone: 'climate' } : null;
    var dimRoom = dimOn[0] || dimAny[0];
    var dim = dimRoom ? { q: 'Dimme das Licht ' + inRoom(A[dimRoom].name), icon: 'mdi:lightbulb-on-50', tone: 'light' } : null;
    var night = slot(hour) === 'nacht';

    // 1) Needs action
    var now = [];
    if (windows.some(isOn)) now.push(Q.windows);
    if (unlocked.length) now.push(Q.locked);
    if (doors.some(isOn)) now.push(Q.doors);
    if (lightsOn.length) now.push(night ? Q.allOff : Q.lightsOn);
    if (night && alarms.some(function (id) { return S[id].state === 'disarmed'; })) now.push(Q.arm);
    // 2) Time of day
    var part = {
      morgen: [weather.length && Q.weather, wasteSoon && Q.waste, covers.length && covers.every(function (id) { return S[id].state === 'closed'; }) && Q.coversUp, warm],
      tag: [power.length && Q.power, washerRuns && Q.washer, vacuums.some(function (id) { return S[id].state === 'docked'; }) && Q.vacuum, warm],
      abend: [covers.some(function (id) { return S[id].state === 'open'; }) && Q.coversDown, media.some(function (id) { return S[id].state === 'playing'; }) && Q.playing, dim, windows.length && Q.windows],
      nacht: [locks.length && Q.locked, windows.length && Q.windows, alarms.some(function (id) { return S[id].state === 'disarmed'; }) && Q.arm],
    }[slot(hour)];
    // 3) General (only what the house has)
    var general = [warm, weather.length && Q.weather, locks.length && Q.locked, windows.length && Q.windows,
      shopping.length && Q.shopping, lights.length && Q.lightsOn, power.length && Q.power, dim];
    var out = [], seen = {};
    now.concat(part, general).forEach(function (x) {
      if (!x || seen[x.q] || out.length >= max) return;
      seen[x.q] = 1; out.push(x);
    });
    return out;
  }
  ideas.slot = slot;
  ideas.inRoom = inRoom;
  window.casoraAssistIdeas = ideas;
})();

// ── Hidden rows of automatic popups (issue #54, 24.10.2026) ───────────────────
// Some popups collect their rows themselves (room climate: the rooms of sensor.casora_lueften,
// batteries: every battery sensor of the house). The Studio lets the user switch single rows off;
// the tile keeps them in variables.popup_hide: ["<id>", …] (entity ids, or the row's own key such as
// the area id of a room). Every module that collects rows by itself applies the list in one place:
//   window.casoraPopupHide.rows(rows, variables)   – UI.group rows without the hidden ones (r.entity or r.id)
//   window.casoraPopupHide.ids(ids, variables)     – a plain id list without the hidden ones
//   window.casoraPopupHide.has(variables, id)      – is this id hidden?
// The Studio list „Shown in the popup“ (casora-panel-popups.js, _popupHideRows) asks the module for
// its candidates: casoraPopupHide.register('<tile template>', { entries(hass, variables, room) }) with
// entries → [{ id, name, sub }] in the popup's order, room = the Studio room's name (null on Home).
// Adding the list to another automatic popup = three steps: 1) filter the collected rows with
// rows()/ids() in the module (also where the tile sums them up), 2) register() the candidates,
// 3) if the module is not loaded in the Studio, name its script in LOAD (casora-panel-popups.js).
// Here and not in casora-core.js: the Studio loads this file, never casora-core.js.
(function () {
  if (window.casoraPopupHide) return;
  var KEY = 'popup_hide';
  var list = function (variables) {
    var v = variables && variables[KEY];
    if (typeof v === 'string') v = [v];
    return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && x; }) : [];
  };
  var H = window.casoraPopupHide = {
    KEY: KEY,
    list: list,
    has: function (variables, id) { return !!id && list(variables).indexOf(id) > -1; },
    ids: function (ids, variables) {
      var hide = list(variables);
      return (ids || []).filter(function (id) { return hide.indexOf(id) < 0; });
    },
    rows: function (rows, variables) {
      var hide = list(variables);
      if (!hide.length) return rows || [];
      return (rows || []).filter(function (r) { return !r || hide.indexOf(r.entity || r.id) < 0; });
    },
    sources: {},
    register: function (template, source) { if (template && source && typeof source.entries === 'function') H.sources[template] = source; },
    // Candidates of a tile's popup for the Studio, or null when no module registered the template.
    entries: function (template, hass, variables, room) {
      var s = H.sources[template];
      if (!s) return null;
      try { return s.entries(hass, variables || {}, room || null) || []; } catch (e) { return []; }
    },
  };

  // Batteries (casora_battery): the pick of casoraBattery.scan (casora-core.js) and the battery popup –
  // every battery sensor with a number, without personal devices and the solar storage; a chosen list
  // (batteries / entity_filter) wins. opts.all keeps the hidden ones (Studio list).
  var PERSONAL = /iphone|ipad|\bwatch\b|ebike|e-bike|drive_unit|performance_line/i;
  var num = function (s) { var n = parseFloat(s); return isFinite(n) ? n : null; };
  H.batteries = function (states, variables, hass, opts) {
    var S = states || (hass && hass.states) || {}, v = variables || {};
    var dcOf = function (e) { return e && e.attributes && e.attributes.device_class; };
    var given = v.batteries || v.entity_filter;
    var chosen = Array.isArray(given) && given.some(function (id) { return dcOf(S[id]) === 'battery'; }) ? given : null;
    var ex = window.casoraDevice && hass ? window.casoraDevice.byKey(hass, 'anker_solix', 'state_of_charge', 'sensor') : null;
    var all = chosen ? chosen.map(function (id) { return S[id]; }).filter(Boolean)
      : Object.keys(S).map(function (id) { return S[id]; }).filter(function (e) {
        return e.entity_id !== ex && !PERSONAL.test(e.entity_id + ' ' + ((e.attributes || {}).friendly_name || ''));
      });
    all = all.filter(function (e) {
      return dcOf(e) === 'battery' && e.state !== 'unavailable' && e.state !== 'unknown' && num(e.state) != null;
    });
    if (!chosen) all = all.filter(function (e) { return !H.batteryTwin(e.entity_id, S, hass); });
    if (opts && opts.all) return all;
    return all.filter(function (e) { return !H.has(v, e.entity_id); });
  };
  /* A second battery sensor of the same device (issue #136): Battery Notes adds a „Battery+“ sensor
     (platform battery_notes) to the device next to the original one, so every device stood twice in the battery
     popup and was counted twice. A battery_notes sensor beside another battery sensor of its device is the twin; so is
     any further sensor of a device with the same name and the same reading (the first by entity id stays). Two real
     batteries of one device (different readings) both stay. */
  H.batteryTwin = function (id, states, hass) {
    var S = states || (hass && hass.states) || {}, reg = (hass && hass.entities) || {};
    var me = reg[id], e = S[id];
    if (!me || !me.device_id || !e) return false;
    var dcOf = function (x) { return x && x.attributes && x.attributes.device_class; };
    var nm = function (x) { return String((x.attributes || {}).friendly_name || ''); };
    var cache = H._batDev && H._batDev.reg === reg && H._batDev.S === S ? H._batDev : (H._batDev = { reg: reg, S: S, by: null });
    if (!cache.by) {
      cache.by = {};
      Object.keys(S).forEach(function (x) {
        var r = reg[x];
        if (!r || !r.device_id || x.indexOf('sensor.') !== 0 || dcOf(S[x]) !== 'battery' || num(S[x].state) == null) return;
        (cache.by[r.device_id] = cache.by[r.device_id] || []).push(x);
      });
    }
    var sib = (cache.by[me.device_id] || []).filter(function (x) { return x !== id; });
    if (!sib.length) return false;
    if (me.platform === 'battery_notes') return sib.some(function (x) { return (reg[x] || {}).platform !== 'battery_notes'; });
    return sib.some(function (x) {
      return x < id && (reg[x] || {}).platform !== 'battery_notes' && S[x].state === e.state && nm(S[x]) === nm(e);
    });
  };
  H.register('casora_battery', {
    entries: function (hass, variables) {
      return H.batteries(null, variables, hass, { all: true })
        .sort(function (a, b) { return num(a.state) - num(b.state); })
        .map(function (e) {
          var n = num(e.state);
          return { id: e.entity_id, name: String((window.casoraEntityName ? window.casoraEntityName.of(hass, e.entity_id, (e.attributes || {}).friendly_name) : (e.attributes || {}).friendly_name) || e.entity_id), sub: n != null ? Math.round(n) + ' %' : null };
        });
    },
  });
})();

// ── Velair: schedules for climates (community card, issue #32) ─────────────────────────────────────────────
// Velair (HACS, cgonfer/velair, domain velair) is a scheduler, not a device: one service device "Velair" with a few
// entities that plans the climate entities of other integrations. Casora detects it ONLY by the platform velair in
// the entity registry (hass.entities). Schedules are no entities: Velair's public WebSocket API sends them
// (velair/get_schedule, velair/subscribe_updates – what its own panel and card use, docs/developer/api.md); writes go
// through Velair's services. Never Velair's hass.data/runtime_data.
//   casoraVelairFind.SOURCE             – the one table: platform, translation_keys, WS commands, services, weekdays
//   casoraVelairFind.present(hass)      – Velair is installed (an entity with platform velair)
//   casoraVelairFind.entities(hass)     – Velair's own entities by role { auto, mode, status, next, zones: [] }
//   casoraVelairFind.data()             – the last schedule response (null until loaded)
//   casoraVelairFind.load(hass, force)  – Promise of the response; subscribes once for live updates
//   casoraVelairFind.managed(hass, id)  – true/false from the data; before it arrives Velair's zone sensors as a hint, else null
//   casoraVelairFind.climates(hass)     – climate ids Velair manages (data, else the zone-sensor hint)
//   casoraVelairFind.onChange(fn)       – fn(data) after every update
(function () {
  if (window.casoraVelairFind) return;
  var SOURCE = {
    id: 'velair', platforms: ['velair'],
    // translation_key → role (custom_components/velair: switch.py, select.py, sensor.py)
    keys: {
      'switch': { automatic_scheduling: 'auto' },
      select: { mode: 'mode' },
      sensor: { scheduler_status: 'status', next_climate_event: 'next', zone_control: 'zoneControl',
        zone_active_target_temperature: 'zoneTarget', zone_override_state: 'zoneOverride' },
    },
    ws: { read: 'velair/get_schedule', subscribe: 'velair/subscribe_updates' },
    services: { setDay: 'set_daily_schedule', copyDay: 'copy_day_schedule', clearDay: 'clear_schedule',
      pause: 'pause_zone', resume: 'resume_zone', resumeAuto: 'resume_automatic_control', boost: 'boost', cancelBoost: 'cancel_boost' },
    weekdays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
  };
  var reg = function (hass) { return (hass && hass.entities) || {}; };
  var isVelair = function (e) { return !!e && SOURCE.platforms.indexOf(e.platform) >= 0; };
  var present = function (hass) {
    var R = reg(hass);
    for (var k in R) { if (isVelair(R[k])) return true; }
    return false;
  };
  var entities = function (hass) {
    var R = reg(hass), out = { zones: [] };
    Object.keys(R).sort().forEach(function (eid) {
      var e = R[eid];
      if (!isVelair(e) || e.disabled_by) return;
      var role = (SOURCE.keys[eid.split('.')[0]] || {})[e.translation_key];
      if (!role) return;
      if (/^zone/.test(role)) out.zones.push({ entity_id: eid, role: role });
      else if (!out[role]) out[role] = eid;
    });
    return out;
  };
  var cache = null, at = 0, busy = null, unsub = null, subbing = false, fns = [];
  var tell = function () { fns.slice().forEach(function (fn) { try { fn(cache); } catch (e) { /* the listener's own problem */ } }); };
  var keep = function (d) { if (d && typeof d === 'object' && d.zones) { cache = d; at = Date.now(); tell(); } return cache; };
  var subscribe = function (hass) {
    if (unsub || subbing || !hass || !hass.connection || typeof hass.connection.subscribeMessage !== 'function') return;
    subbing = true;
    Promise.resolve(hass.connection.subscribeMessage(function (ev) {
      if (ev && ev.loaded === false) { cache = null; tell(); return; }
      keep(ev && ev.schedule);
    }, { type: SOURCE.ws.subscribe })).then(function (u) { unsub = u; }, function () { /* without it: reads only */ })
      .then(function () { subbing = false; });
  };
  var load = function (hass, force) {
    if (!hass || typeof hass.callWS !== 'function' || !present(hass)) return Promise.resolve(cache);
    subscribe(hass);
    if (busy) return busy;
    if (!force && cache && Date.now() - at < 60000) return Promise.resolve(cache);
    busy = hass.callWS({ type: SOURCE.ws.read }).then(keep, function () { return cache; })
      .then(function (d) { busy = null; return d; });
    return busy;
  };
  // Before the data arrives the zone sensors give it away: the control sensor is named after the climate
  // (sensor.velair_control_<object id>), the target sensor carries entity_id while a block is active.
  var hinted = function (hass) {
    var S = (hass && hass.states) || {}, out = [];
    entities(hass).zones.forEach(function (z) {
      var a = (S[z.entity_id] || {}).attributes || {};
      if (z.role === 'zoneTarget' && typeof a.entity_id === 'string' && /^climate\./.test(a.entity_id)) out.push(a.entity_id);
      var m = z.role === 'zoneControl' && /^sensor\.velair_control_(.+)$/.exec(z.entity_id);
      if (m && S['climate.' + m[1]]) out.push('climate.' + m[1]);
    });
    return out.filter(function (x, i) { return out.indexOf(x) === i; });
  };
  var climates = function (hass) {
    if (cache && Array.isArray(cache.configured_entities)) return cache.configured_entities.slice();
    return present(hass) ? hinted(hass) : [];
  };
  var managed = function (hass, id) {
    if (!id || !present(hass)) return false;
    if (cache && Array.isArray(cache.configured_entities)) return cache.configured_entities.indexOf(id) >= 0;
    load(hass);
    return hinted(hass).indexOf(id) >= 0 ? true : null;
  };
  window.casoraVelairFind = { SOURCE: SOURCE, present: present, entities: entities, load: load, managed: managed, climates: climates,
    data: function () { return cache; }, onChange: function (fn) { if (typeof fn === 'function') fns.push(fn); },
    // Unit tests: a response as Velair sends it.
    _seed: function (d) { cache = null; keep(d); } };
  // Load early when Velair is there, so the first popup already has the week.
  (function kick(n) {
    var ha = typeof document !== 'undefined' && document.querySelector ? document.querySelector('home-assistant') : null;
    if (ha && ha.hass && ha.hass.entities) { if (present(ha.hass)) load(ha.hass); return; }
    if (n >= 20 || typeof setTimeout !== 'function') return;
    var t = setTimeout(function () { kick(n + 1); }, 1500);
    if (t && t.unref) t.unref();
  })(0);
})();

// ── Kettle (community card „Wasserkocher“, issue #87) ──────────────────────────────────────────────────────
// A kettle is a device. Xiaomi BLE (HA core) names the YM-K1501, YM-K1501EU and V-SK152 „Smart Kettle“ and gives each
// a temperature sensor and a power binary_sensor (xiaomi-ble obj1005: on = heating). Other integrations (Xiaomi Home,
// Xiaomi Miot, Tuya …) are found by the device's model or name. The roles on that device go by domain and device
// class, never by an integration's keys:
//   temp    sensor with device_class temperature (else the water_heater's current_temperature)
//   power   binary_sensor with device_class power, running or heat (on = heating)
//   heater  water_heater (target temperature, operation mode – Xiaomi Home's water-heater service)
//   target  number in °C/°F (target or keep-warm temperature)
//   warm    switch named like keep warm
//   casoraKettleFind.all(hass)      → [{ device, anchor, temp, power, heater, target, warm }] (anchor = temp, else heater)
//   casoraKettleFind.of(hass, id)   → the kettle that entity belongs to, or null
//   casoraKettleFind.present(hass)  – any kettle in the house
(function () {
  if (window.casoraKettleFind) return;
  var KETTLE = /kettle|wasserkocher|bouilloire|hervidor|bollitore|waterkoker|czajnik|chaleira|YM-K1501|V-SK152/i;
  var WARM = /keep.?warm|warm.?halt|warmhalt|maintien|mantener|mantenere|warmhoud|podtrzym|manter/i;
  var memo = { R: null, D: null, S: 0, list: [] };
  var all = function (hass) {
    var R = (hass && hass.entities) || {}, D = (hass && hass.devices) || {}, S = (hass && hass.states) || {};
    var n = Object.keys(S).length;
    if (memo.R === R && memo.D === D && memo.S === n) return memo.list;
    var out = [];
    Object.keys(D).forEach(function (did) {
      var d = D[did] || {};
      if (!KETTLE.test([d.name_by_user, d.name, d.model].filter(Boolean).join(' '))) return;
      var ids = window.casoraDeviceEntities(R, did).filter(function (x) { var e = R[x]; return S[x] && !(e && (e.disabled_by || e.hidden)); });
      var dc = function (x) { return ((S[x] || {}).attributes || {}).device_class; };
      var name = function (x) { return x + ' ' + (((S[x] || {}).attributes || {}).friendly_name || '') + ' ' + ((R[x] || {}).translation_key || ''); };
      var pick = function (fn) { for (var i = 0; i < ids.length; i++) if (fn(ids[i])) return ids[i]; return null; };
      var k = { device: did,
        temp: pick(function (x) { return /^sensor\./.test(x) && dc(x) === 'temperature'; }),
        power: pick(function (x) { return /^binary_sensor\./.test(x) && /^(power|running|heat)$/.test(String(dc(x))); }),
        heater: pick(function (x) { return /^water_heater\./.test(x); }),
        target: pick(function (x) { return /^number\./.test(x) && /°[CF]/.test(String(((S[x] || {}).attributes || {}).unit_of_measurement || '')); }),
        warm: pick(function (x) { return /^switch\./.test(x) && WARM.test(name(x)); }) };
      k.anchor = k.temp || k.heater;
      if (k.anchor) out.push(k);
    });
    memo = { R: R, D: D, S: n, list: out };
    return out;
  };
  var of = function (hass, id) {
    var list = all(hass);
    for (var i = 0; i < list.length; i++) {
      var k = list[i];
      if ([k.anchor, k.temp, k.power, k.heater, k.target, k.warm].indexOf(id) >= 0) return k;
    }
    return null;
  };
  window.casoraKettleFind = { all: all, of: of, present: function (hass) { return all(hass).length > 0; } };
})();

// ── Oven (tile „Backofen“ casora_oven; its popup is window._casoraOven in 02-devices.js) ──────────────────────
// Home Connect in HA core (operation_state, selected_program cooking_oven_program_heating_mode_…,
// oven_current_cavity_temperature …) and Home Connect Local / homeconnect_ws (sensor_operation_state, select_program
// cooking_oven_program_heatingmode_…, sensor_oven_current_temperature …). An oven reports the same operation_state as a
// dishwasher or a coffee machine; it is told apart by its cavity temperature or an oven programme among the options.
// One table for all: the oven popup reads its fields from it, the Studio suggests ovens by it, live_finder.py keeps a
// copy (OVEN_FIELDS, compared in dev/unit/live_finder_test.py).
//   casoraOvenFind.fields             { field: [[translation_keys], domain] }
//   casoraOvenFind.is(hass, id)       – the device of id is an oven
//   casoraOvenFind.find(hass, id)     → { field: entity_id } of that device (fields it lacks: null)
//   casoraOvenFind.all(hass)          → [{ device, anchor, name, source, area }] (anchor = operation state, else cavity)
//   casoraOvenFind.field(hass, id, f) – one field (Studio placeholder)
//   casoraOvenFind.tile(hass, id, states) / level / color – the tile casora_oven (also in the Studio preview)
//   casoraOvenFind.state(states, c) / deg / unit / minsLeft – shared with the popup (_casoraOven)
(function () {
  if (window.casoraOvenFind) return;
  var PROG_RE = /cooking[._]?oven[._]?program/i;
  var FIELDS = {
    state: [['operation_state', 'sensor_operation_state'], 'sensor'],
    sel: [['selected_program', 'select_program'], 'select'],
    prog: [['active_program', 'sensor_active_program'], null],
    temp: [['oven_current_cavity_temperature', 'sensor_oven_current_temperature', 'sensor_oven_current_temperature_group'], 'sensor'],
    target: [['setpoint_temperature', 'number_oven_setpoint_temperature'], 'number'],
    progress: [['program_progress', 'sensor_program_progress'], 'sensor'],
    remaining: [['sensor_remaining_program_time', 'program_finish_time', 'sensor_finish_in'], 'sensor'],
    startIn: [['sensor_start_in'], 'sensor'],
    powerSw: [['power', 'switch_power_state'], 'switch'],
    powerSel: [['select_power_state'], 'select'],
    lock: [['child_lock', 'switch_child_lock'], 'switch'],
    fastPre: [['fast_pre_heat', 'switch_oven_fast_pre_heat'], 'switch'],
    meat: [['oven_current_meatprobe_temperature', 'sensor_oven_current_meatprobe_temperature'], 'sensor'],
    remoteStart: [['remote_start', 'binary_remote_start_allowed'], 'binary_sensor'],
    doorSensor: [['door', 'sensor_door_state'], 'sensor'],
    doorBin: [['binary_sensor_door_state'], 'binary_sensor'],
    lightIllum: [['binary_sensor_interior_illumination'], 'binary_sensor'],
    conn: [['connection'], 'binary_sensor'],
    start: [['button_start_program'], 'button'],
    pause: [['pause_program', 'button_pause_program'], 'button'],
    resume: [['resume_program', 'button_resume_program'], 'button'],
    stop: [['stop_program', 'button_abort_program'], 'button'],
  };
  // Keys that only Home Connect in HA core writes (Home Connect Local prefixes its keys with the domain).
  var CORE = ['operation_state', 'oven_current_cavity_temperature', 'selected_program'];
  var list = function (hass, id) {
    var CD = window.casoraDevice;
    return CD && CD.entities && hass && id ? CD.entities(hass, id) : [];
  };
  // An oven: a cavity temperature, or an oven programme among the options of its programme select/sensor.
  var ovenList = function (hass, L) {
    var S = (hass && hass.states) || {};
    return L.some(function (e) {
      if (FIELDS.temp[0].indexOf(e.key) > -1) return true;
      if (FIELDS.sel[0].indexOf(e.key) < 0 && FIELDS.prog[0].indexOf(e.key) < 0) return false;
      var opts = ((S[e.entity_id] || {}).attributes || {}).options || [];
      return opts.some(function (o) { return PROG_RE.test(String(o)); });
    });
  };
  var pickAll = function (L) {
    var c = {};
    Object.keys(FIELDS).forEach(function (f) {
      var keys = FIELDS[f][0], dom = FIELDS[f][1], hit = null;
      keys.forEach(function (k) { if (!hit) hit = (L.filter(function (e) { return e.key === k && (!dom || e.domain === dom); })[0] || {}).entity_id || null; });
      c[f] = hit;
    });
    return c;
  };
  var is = function (hass, id) { return !!(hass && id) && ovenList(hass, list(hass, id)); };
  var find = function (hass, id) { return pickAll(list(hass, id)); };
  // Kept per registry, devices and number of states: the Studio asks per candidate entity.
  var memo = { R: null, D: null, n: -1, out: null };
  var all = function (hass) {
    var R = (hass && hass.entities) || {}, D = (hass && hass.devices) || {}, S = (hass && hass.states) || {};
    var n = Object.keys(S).length;
    if (memo.out && memo.R === R && memo.D === D && memo.n === n) return memo.out.slice();
    var out = [];
    Object.keys(D).forEach(function (did) {
      var d = D[did];
      if (!d || d.disabled_by || d.entry_type === 'service') return;
      var L = list(hass, did).filter(function (e) { return !!S[e.entity_id]; });
      if (!L.length || !ovenList(hass, L)) return;
      var c = pickAll(L), anchor = c.state || c.temp || c.sel;
      if (!anchor) return;
      var core = L.some(function (e) { return CORE.indexOf(e.key) > -1; });
      out.push({ device: did, anchor: anchor, name: d.name_by_user || d.name || '', source: core ? 'home_connect' : 'homeconnect_ws',
        area: d.area_id || null });
    });
    out.sort(function (a, b) { return a.name.localeCompare(b.name) || (a.device < b.device ? -1 : 1); });
    memo = { R: R, D: D, n: n, out: out };
    return out.slice();
  };
  var field = function (hass, id, f) { return is(hass, id) ? (find(hass, id)[f] || null) : null; };

  // State and the tile's words (the oven popup in 02-devices.js reads the same).
  var bad = function (s) { return s == null || s === '' || s === 'unknown' || s === 'unavailable'; };
  var str = function (states, id) { var s = id && states[id] && states[id].state; return bad(s) ? null : String(s); };
  var num = function (states, id) { var s = str(states, id), n = s == null ? NaN : parseFloat(s); return isFinite(n) ? n : null; };
  var clock = function (d) { return window.casoraClockAt(d); };
  // Operation state → [word, running]. Home Connect Alt writes the key (BSH.Common.EnumType.OperationState.Run).
  var STATES = { inactive: ['Aus', false], ready: ['Bereit', false], delayedstart: ['Startet später', true], run: ['Läuft', true],
    pause: ['Pausiert', true], actionrequired: ['Eingriff nötig', true], finished: ['Fertig', false], error: ['Fehler', false],
    aborting: ['Wird abgebrochen', true] };
  var powerOn = function (states, c) { var p = str(states, c.power); return p == null ? null : p === 'on'; };
  // c: fields with st (state entity) and power (switch or select).
  var state = function (states, c) {
    var raw = String(str(states, c.st) || '').toLowerCase().replace(/^bsh\.common\.enumtype\.operationstate\./, '');
    var m = STATES[raw] || [powerOn(states, c) === false ? 'Aus' : 'Bereit', false];
    // Switched off (power off/standby) while the state still says „ready“: off.
    if (!m[1] && raw !== 'finished' && raw !== 'error' && powerOn(states, c) === false) m = ['Aus', false];
    return { raw: raw, word: m[0], active: m[1], dead: !states[c.st] || /^(unavailable|unknown)$/.test(String(states[c.st].state)) };
  };
  var unit = function (states, id) { return ((states[id] || {}).attributes || {}).unit_of_measurement || '°C'; };
  var deg = function (states, id) { var n = num(states, id); return n == null ? null : Math.round(n) + ' ' + unit(states, id); };
  // Minutes until the end: a duration (s/min/h) or a point in time.
  var minsLeft = function (states, id) {
    var st = id && states[id];
    if (!st || bad(st.state)) return null;
    var a = st.attributes || {};
    if (a.device_class === 'timestamp' || /^\d{4}-\d\d-\d\dT/.test(String(st.state))) { var t = Date.parse(st.state); return isNaN(t) ? null : (t - Date.now()) / 60000; }
    var n = parseFloat(st.state);
    if (!isFinite(n)) return null;
    var u = a.unit_of_measurement;
    return u === 'h' ? n * 60 : u === 's' ? n / 60 : u === 'd' ? n * 1440 : n;
  };
  var fieldsOf = function (hass, id) {
    var c = find(hass, id);
    c.st = c.state || id;
    c.power = c.powerSw || c.powerSel;
    return c;
  };
  // Tile „Backofen“ (casora_oven): one short line. Off „Aus“, ready „Bereit“; running the cavity temperature („152 °C“)
  // or, while it is still well below the target, „Heizt auf 180 °C“. No time left or finish time on the tile (rule of
  // 23.09.2026 for every appliance): those are in the popup and the hold menu. id: any entity of the oven.
  var tile = function (hass, id, states) {
    var S = states || (hass && hass.states) || {};
    // No entity (a tile without one, the smart row's spare copy): nothing to say; a vanished one: unavailable.
    if (!id) return '';
    if (!S[id]) return 'Nicht verfügbar';
    var c = fieldsOf(hass, id), s = state(S, c);
    if (s.dead) return 'Nicht verfügbar';
    if (s.raw === 'delayedstart') {
      var si = minsLeft(S, c.startIn);
      return si != null && si > 0 ? 'Startet um ' + clock(new Date(Date.now() + si * 60000)) + ' Uhr' : s.word;
    }
    if (!s.active || s.raw === 'aborting') return s.word;
    var temp = num(S, c.temp), tgt = num(S, c.target);
    var head = temp != null && tgt != null && temp < tgt - 5 ? 'Heizt auf ' + deg(S, c.target)
      : temp != null ? deg(S, c.temp) : (tgt != null ? 'Heizt auf ' + deg(S, c.target) : s.word);
    // Paused or a step to do at the oven: the word first, the temperature after it.
    var parts = s.raw === 'run' ? [head] : [s.word, temp != null ? deg(S, c.temp) : null];
    return parts.filter(Boolean).join(' · ');
  };
  // 0 calm, 1 highlighted (heating, paused, starting later, done – the food is inside), 2 a step at the oven or an error.
  var level = function (hass, id, states) {
    var S = states || (hass && hass.states) || {};
    if (!id || !S[id]) return 0;
    var s = state(S, fieldsOf(hass, id));
    if (s.dead) return 0;
    if (s.raw === 'actionrequired' || s.raw === 'error') return 2;
    return s.active || s.raw === 'finished' ? 1 : 0;
  };
  var color = function (lv) { return lv === 2 ? 'var(--casora-color-red, #FF453A)' : 'var(--casora-color-orange, #DE8A4E)'; };
  window.casoraOvenFind = { fields: FIELDS, progRe: PROG_RE, coreKeys: CORE, is: is, find: find, all: all, field: field,
    state: state, unit: unit, deg: deg, minsLeft: minsLeft, tile: tile, level: level, color: color };
})();

// ── Heat pump (tile casora_heat_pump, issue 132) ────────────────────────────────────────────────────────────────────
// The tile's entity is the climate; everything else is optional and comes from the tile's Studio fields. An empty
// field falls back to the climate's own device (with its sub-devices): by translation_key first (HA's ViCare keys),
// then by the entity's own words in the common languages (never the entity id, never the device's name). Nothing
// found: the row stays away. Other makers' keys simply go into the table below.
//   casoraHeatPumpFind.field(hass, climate, key) → entity_id | null (water, charge, charging, outdoor, supply, return, cop, power, compressor, pump, circulation, frost)
//   casoraHeatPumpFind.find(hass, climate)       → all of them { water: …, charge: …, … }
//   casoraHeatPumpFind.isPump(hass, climate)     → the climate looks like a heat pump (Studio: suggested first)
(function () {
  if (window.casoraHeatPumpFind) return;
  var COMPRESSOR = /compressor|kompressor|verdichter|compresseur|compressore|compresor|spr(ę|e)(ż|z)ark/i;
  var FIELDS = {
    water: { domain: 'water_heater', keys: ['domestic_hot_water'], any: true },
    charge: { domain: 'button', keys: ['activate_onetimecharge'], like: /one.?time|einmal|boost/i,
      not: /de.?activ|deaktiv|stop|cancel|abbrech/i },
    charging: { domain: 'binary_sensor', keys: ['one_time_charge'], like: /one.?time|einmal/i },
    outdoor: { domain: 'sensor', dc: 'temperature', keys: ['outside_temperature', 'outdoor_temperature'],
      like: /au(ß|ss|s)en|outdoor|outside|ambient|ext(é|e)rieur|esterna|exterior/i },
    supply: { domain: 'sensor', dc: 'temperature', keys: ['supply_temperature', 'secondary_circuit_supply_temperature',
      'boiler_supply_temperature', 'primary_circuit_supply_temperature'], like: /vorlauf|supply|flow|d(é|e)part|mandata/i,
    not: /r(ü|ue|u)cklauf|return|soll|target|set.?point/i },
    return: { domain: 'sensor', dc: 'temperature', keys: ['return_temperature', 'secondary_circuit_return_temperature',
      'primary_circuit_return_temperature'], like: /r(ü|ue|u)cklauf|return|retour|ritorno/i, not: /soll|target|set.?point/i },
    cop: { domain: 'sensor', keys: ['cop_total', 'spf_total', 'cop', 'cop_heating'], like: /coefficient|leistungszahl|\bs?cop\b|\bjaz\b/i,
      // „Leistungszahl – Heizung“ only when there is no plain one.
      avoid: /heiz|heating|warm|dhw|hot.?water|cool|k(ü|ue)hl/i },
    power: { domain: 'sensor', dc: 'power', keys: ['compressor_power'], like: COMPRESSOR },
    compressor: { domain: 'binary_sensor', keys: ['compressor'], like: COMPRESSOR },
    // Heating circuit pump, hot water circulation pump, frost protection (the popup's status rows).
    pump: { domain: 'binary_sensor', keys: ['circulation_pump'], like: /heizkreis|umw(ä|ae|a)lzpumpe|heating.?circuit|circulation.?pump|circulateur|circolatore/i,
      not: /ww|warmwasser|trinkwasser|dhw|hot.?water|zirkulation|eau.?chaude|sanitari/i },
    circulation: { domain: 'binary_sensor', keys: ['domestic_hot_water_circulation_pump'],
      like: /zirkulation|(dhw|hot.?water).*(circulation|recirculation)|bouclage|ricircolo/i },
    frost: { domain: 'binary_sensor', keys: ['frost_protection'], like: /frost|antigel|antigelo|vorst|anticongel/i },
  };
  // The entity's own words: its friendly name without the device's name (each entity carries it: „Testpumpe Kompressor“).
  var wordsOf = function (hass, e) {
    var D = (hass && hass.devices) || {}, a = (((hass && hass.states) || {})[e.entity_id] || {}).attributes || {};
    var dev = D[e.device_id] || {}, dn = String(dev.name_by_user || dev.name || ''), fn = String(a.friendly_name || '');
    return (dn && fn.toLowerCase().indexOf(dn.toLowerCase()) === 0 ? fn.slice(dn.length) : fn).trim();
  };
  var pick = function (hass, list, spec) {
    var c = list.filter(function (e) { return e.domain === spec.domain && (!spec.dc || !e.dc || e.dc === spec.dc); });
    var keys = spec.keys || [];
    for (var k = 0; k < keys.length; k++) {
      var hit = c.filter(function (e) { return e.key === keys[k]; })[0];
      if (hit) return hit.entity_id;
    }
    if (spec.like) {
      var named = c.filter(function (e) { var w = wordsOf(hass, e); return spec.like.test(w) && !(spec.not && spec.not.test(w)); });
      if (spec.avoid) {
        var plain = named.filter(function (e) { return !spec.avoid.test(wordsOf(hass, e)); });
        if (plain.length) named = plain;
      }
      if (named.length) return named[0].entity_id;
    }
    return spec.any && c.length ? c[0].entity_id : null;
  };
  var list = function (hass, climate) {
    var CD = window.casoraDevice;
    return CD && CD.entities ? CD.entities(hass, climate) : [];
  };
  function field(hass, climate, key) {
    return FIELDS[key] ? pick(hass, list(hass, climate), FIELDS[key]) : null;
  }
  function find(hass, climate) {
    var out = {}, l = list(hass, climate);
    Object.keys(FIELDS).forEach(function (k) { out[k] = pick(hass, l, FIELDS[k]); });
    return out;
  }
  var PUMP = /w(ä|ae|a)rmepumpe|heat.?pump|pompe.?(à|a).?chaleur|bomba.?de.?calor|pompa.?di.?calore|warmtepomp|pompa.?ciep/i;
  function isPump(hass, climate) {
    var st = ((hass && hass.states) || {})[climate], D = (hass && hass.devices) || {}, R = (hass && hass.entities) || {};
    var dev = D[(R[climate] || {}).device_id] || {};
    if (PUMP.test(String((st && st.attributes && st.attributes.friendly_name) || '') + ' ' + (dev.name_by_user || dev.name || '') + ' ' + (dev.model || ''))) return true;
    var f = find(hass, climate);
    return !!(f.water && f.compressor);
  }
  window.casoraHeatPumpFind = { field: field, find: find, isPump: isPump, fields: FIELDS };
})();

// ── Smart meter (community card casora_smart_meter, card request 208) ───────────────────────────────────────────────
// Smart meter integrations without solar (Hildebrand Glow, Octopus Energy, template sensors on top of them) give daily
// counters that reset at midnight: electricity and gas consumption (device_class energy, or gas), their costs, the
// standing charge and the day's total (device_class monetary). Found by device class and the entity's own words in the
// common languages (friendly name, original name, translation_key – never the entity id); rates (unit with „/“,
// „rate“, „tariff“), yesterday's, forecast, export and week/month/year counters are no daily counter. Every sensor
// needs a state_class: week and month come from its long-term statistics (scripts/local/50-smart-meter.js).
// One meter per integration (platform); per slot the best match: words of a daily counter („today“, „daily“) first.
//   casoraSmartMeterFind.kind(hass, id)        → { fuel: elec|gas|standing|total, metric: use|cost, score } or null
//   casoraSmartMeterFind.all(hass)             → [{ platform, anchor, elecUse, elecCost, gasUse, gasCost, standing, total, ids }]
//   casoraSmartMeterFind.of(hass, id)          → the meter that entity belongs to, or null
//   casoraSmartMeterFind.field(hass, id, key)  → one slot of that meter (Studio's „found“ hint)
//   casoraSmartMeterFind.present(hass)         – any smart meter in the house
(function () {
  if (window.casoraSmartMeterFind) return;
  var GAS = /(^|[^a-zà-ÿ])(gas|gaz|erdgas)/i;
  var ELEC = /electric|elec\b|strom|elektr|(é|e)lectri|elettric|elektry/i;
  var STANDING = /standing|grundgeb(ü|ue)hr|grundpreis|abonnement|fixed.?charge|daily.?charge/i;
  var TOTAL = /total|gesamt|combined|insgesamt|overall|totaal|totale/i;
  var DAILY = /today|daily|\bday\b|heute|t(ä|ae)glich|tages|current.?day|accumulative|aujourd|oggi|vandaag|dzisiaj|hoje|i ?dag/i;
  var NOT = /previous|yesterday|gestern|forecast|prognose|projected|estimat|week|month|year|woche|monat|jahr|export|einspeis|feed.?in|\brate\b|tarif|price|preis|\bpv\b|solar|battery|akku/i;
  // Integrations that are smart meters (their sensors are offered without a cost of their own).
  var KNOWN = /hildebrand|glow|octopus/i;
  var keys = ['elecUse', 'elecCost', 'gasUse', 'gasCost', 'standing', 'total'];
  var wordsOf = function (hass, id) {
    var e = ((hass && hass.entities) || {})[id] || {}, a = ((((hass && hass.states) || {})[id]) || {}).attributes || {};
    return [a.friendly_name, e.original_name, e.name, String(e.translation_key || '').replace(/_/g, ' ')].filter(Boolean).join(' ');
  };
  var kind = function (hass, id) {
    var S = (hass && hass.states) || {}, st = S[id], e = ((hass && hass.entities) || {})[id] || {};
    if (!st || id.indexOf('sensor.') !== 0 || e.disabled_by) return null;
    var a = st.attributes || {}, dc = a.device_class, unit = String(a.unit_of_measurement || '');
    if (!a.state_class || /\//.test(unit)) return null;
    var metric = dc === 'monetary' ? 'cost' : dc === 'energy' || dc === 'gas' ? 'use' : null;
    if (!metric) return null;
    var w = wordsOf(hass, id);
    if (NOT.test(w)) return null;
    var fuel = STANDING.test(w) ? 'standing' : GAS.test(w) || dc === 'gas' ? 'gas' : ELEC.test(w) ? 'elec'
      : metric === 'cost' && TOTAL.test(w) ? 'total' : null;
    if (!fuel || (fuel === 'standing' && metric !== 'cost')) return null;
    // „Total consumption“ without a word of a day is the meter's running reading, no daily counter.
    if (metric === 'use' && TOTAL.test(w) && !DAILY.test(w)) return null;
    // Octopus Energy's day cost holds the standing charge already; its standing charge is a rate.
    if (fuel === 'standing' && /octopus/i.test(e.platform || '')) return null;
    // Gas in kWh before m³ (both kinds side by side would not add up).
    var score = (DAILY.test(w) ? 4 : 0) + (KNOWN.test(e.platform || '') ? 2 : 0) + (fuel === 'gas' && metric === 'use' && /wh$/i.test(unit) ? 1 : 0);
    return { fuel: fuel, metric: metric, score: score, daily: DAILY.test(w), platform: String(e.platform || '') };
  };
  var slotOf = function (k) {
    return k.fuel === 'standing' || k.fuel === 'total' ? k.fuel : k.fuel + (k.metric === 'use' ? 'Use' : 'Cost');
  };
  var memo = { R: null, S: null, list: [] };
  var all = function (hass) {
    var S = (hass && hass.states) || {}, R = (hass && hass.entities) || {};
    if (memo.R === R && memo.S === S) return memo.list;
    var by = {};
    Object.keys(S).forEach(function (id) {
      if (id.indexOf('sensor.') !== 0) return;
      var k = kind(hass, id);
      if (!k) return;
      var g = by[k.platform] || (by[k.platform] = { platform: k.platform, best: {}, daily: false });
      var slot = slotOf(k), cur = g.best[slot];
      if (!cur || k.score > cur.score) g.best[slot] = { id: id, score: k.score };
      if (k.daily) g.daily = true;
    });
    var out = [];
    Object.keys(by).forEach(function (p) {
      var g = by[p], m = { platform: p, ids: [] };
      keys.forEach(function (k) { m[k] = g.best[k] ? g.best[k].id : null; if (m[k]) m.ids.push(m[k]); });
      if (!(m.elecUse || m.elecCost || m.gasUse || m.gasCost)) return;
      // Without a cost of its own and outside a known integration only with words of a daily counter: a plain
      // electricity meter (a plug's total) is no smart meter card.
      if (!(m.elecCost || m.gasCost || m.total || KNOWN.test(p) || g.daily)) return;
      m.anchor = m.total || m.elecCost || m.gasCost || m.elecUse || m.gasUse;
      out.push(m);
    });
    out.sort(function (a, b) { return b.ids.length - a.ids.length || (a.platform < b.platform ? -1 : 1); });
    memo = { R: R, S: S, list: out };
    return out;
  };
  var of = function (hass, id) {
    var list = all(hass);
    for (var i = 0; i < list.length; i++) if (list[i].ids.indexOf(id) >= 0) return list[i];
    var p = String((((hass && hass.entities) || {})[id] || {}).platform || '');
    for (var j = 0; j < list.length; j++) if (list[j].platform === p) return list[j];
    return null;
  };
  var FIELD = { elec_energy_entity: 'elecUse', elec_cost_entity: 'elecCost', gas_energy_entity: 'gasUse',
    gas_cost_entity: 'gasCost', standing_entity: 'standing', total_cost_entity: 'total' };
  var field = function (hass, id, key) {
    var m = of(hass, id);
    var k = FIELD[key] || key;
    return (m && m[k]) || null;
  };
  window.casoraSmartMeterFind = { kind: kind, all: all, of: of, field: field, fields: FIELD, keys: keys,
    present: function (hass) { return all(hass).length > 0; } };
})();

// ── Smart Heating Control: rooms of a heating schedule (community card, issue #240) ─────────────────────────
// Smart Heating Control (HACS, sandreialexandru/Smart-Heating-Control, domain advanced_climate) is a controller, not a
// device: a house device and one device per room, no climate entity of its own. Each room has a „Decision“ sensor
// (translation_key decision) whose attributes carry what its own card reads: room and target temperature, heating,
// level, manual change, schedule profiles with their days, the next change and an entity map of the room and the house.
// Casora detects it ONLY by the platform advanced_climate in the entity registry (hass.entities), never by names.
// Writes go through its services (set_override, clear_override, set_schedule) and the room's profile select.
//   casoraShcFind.SOURCE           – the one table: platform, translation_keys, services
//   casoraShcFind.present(hass)    – the integration is installed (an entity with platform advanced_climate)
//   casoraShcFind.rooms(hass)      – the rooms' Decision sensors (sorted)
//   casoraShcFind.isRoom(hass, id) – id is a room's Decision sensor
(function () {
  if (window.casoraShcFind) return;
  var SOURCE = {
    id: 'smart_heating_control', domain: 'advanced_climate', platforms: ['advanced_climate'],
    // translation_key → role (custom_components/advanced_climate: entity.py ROOM_ENTITY_KEYS / HOUSE_ENTITY_KEYS)
    keys: { sensor: { decision: 'decision' } },
    // The keys of the Decision sensor's attributes „entities“ / „house_entities“ (entity.py entity_map).
    roomKeys: { room: 'room_temperature', profile: 'schedule_profile', clear: 'clear_override' },
    houseKeys: { mode: 'mode' },
    services: { setOverride: 'set_override', clearOverride: 'clear_override', setSchedule: 'set_schedule' },
  };
  var memo = { R: null, list: [] };
  var rooms = function (hass) {
    var R = (hass && hass.entities) || {};
    if (memo.R === R) return memo.list;
    var out = [];
    Object.keys(R).forEach(function (eid) {
      var e = R[eid];
      if (!e || e.disabled_by || SOURCE.platforms.indexOf(e.platform) < 0) return;
      if ((SOURCE.keys[eid.split('.')[0]] || {})[e.translation_key] === 'decision') out.push(eid);
    });
    out.sort();
    memo = { R: R, list: out };
    return out;
  };
  window.casoraShcFind = { SOURCE: SOURCE, rooms: rooms,
    present: function (hass) { return rooms(hass).length > 0; },
    isRoom: function (hass, id) { return !!id && rooms(hass).indexOf(id) >= 0; } };
})();

// ── TV remote: Android TV Remote with the Firemote card (community card, issue #269) ─────────────────────────
// HA's Android TV Remote integration (androidtv_remote) gives each Android/Google TV a remote entity: on/off,
// activity_list (the apps the user set up in the integration's options), current_activity (that app's name, else the
// running package) and the ACTIVITY feature (remote.turn_on with activity launches an app). Casora finds it ONLY by the
// platform androidtv_remote in the entity registry. The third-party card Firemote (HACS, PRProd/HA-Firemote) drives
// Android devices through the Android Debug Bridge integration (androidtv): its card's entity is that media player, the
// Android TV Remote entity is only its faster helper (android_tv_remote_entity). Since HA 2026.10 each integration has
// a device of its own for the same TV, so the ADB player is matched by the devices' data: same device (older HA), same
// MAC (the remote's is a Bluetooth connection since HA 2027.1), else same maker and model if that fits only one pair
// (the remote knows the Bluetooth MAC, ADB the one of LAN/Wi-Fi).
//   casoraTvRemoteFind.SOURCE            – the one table: platforms, domains
//   casoraTvRemoteFind.remotes(hass)     – the Android TV Remote remote entities (sorted)
//   casoraTvRemoteFind.present(hass)     – the integration is installed (a remote with platform androidtv_remote)
//   casoraTvRemoteFind.isRemote(hass,id) – id is one of them
//   casoraTvRemoteFind.adb(hass, id)     – the ADB media player of the same TV, else null
(function () {
  if (window.casoraTvRemoteFind) return;
  var SOURCE = { id: 'androidtv_remote', platforms: ['androidtv_remote'], domain: 'remote', adbPlatforms: ['androidtv'] };
  var memo = { R: null, list: [] };
  var remotes = function (hass) {
    var R = (hass && hass.entities) || {};
    if (memo.R === R) return memo.list;
    var out = Object.keys(R).filter(function (eid) {
      var e = R[eid];
      return !!e && !e.disabled_by && eid.indexOf(SOURCE.domain + '.') === 0 && SOURCE.platforms.indexOf(e.platform) >= 0;
    }).sort();
    memo = { R: R, list: out };
    return out;
  };
  var macs = function (d) {
    return ((d && d.connections) || []).filter(function (c) { return c && (c[0] === 'mac' || c[0] === 'bluetooth') && c[1]; })
      .map(function (c) { return String(c[1]).toLowerCase(); });
  };
  // Maker and model as one key; the androidtv integration adds its device type to the model ("… (Android TV)").
  var modelKey = function (d) {
    var maker = String((d && d.manufacturer) || '').trim().toLowerCase();
    var model = String((d && d.model) || '').replace(/\s*\((Android|Fire) TV\)\s*$/i, '').trim().toLowerCase();
    return maker && model ? maker + '|' + model : '';
  };
  var adb = function (hass, id) {
    var R = (hass && hass.entities) || {}, S = (hass && hass.states) || {}, D = (hass && hass.devices) || {};
    var dev = (R[id] || {}).device_id;
    if (!dev) return null;
    var devOf = function (x) { return (R[x] || {}).device_id; };
    var players = Object.keys(R).filter(function (x) {
      var e = R[x] || {};
      return x.indexOf('media_player.') === 0 && !e.disabled_by && SOURCE.adbPlatforms.indexOf(e.platform) >= 0;
    }).sort();
    var first = function (list) { return list.filter(function (x) { return !!S[x]; })[0] || null; };
    var here = first(players.filter(function (x) { return devOf(x) === dev; }));
    if (here) return here;
    var mine = macs(D[dev]);
    var byMac = first(players.filter(function (x) { return macs(D[devOf(x)]).some(function (m) { return mine.indexOf(m) >= 0; }); }));
    if (byMac) return byMac;
    // Never a guess: with two TVs of the same model the player is picked in Studio.
    var key = modelKey(D[dev]);
    var like = function (x) { return modelKey(D[devOf(x)]) === key; };
    if (!key || remotes(hass).filter(like).length !== 1) return null;
    var twins = players.filter(like);
    return twins.length === 1 ? first(twins) : null;
  };
  window.casoraTvRemoteFind = { SOURCE: SOURCE, remotes: remotes, adb: adb,
    present: function (hass) { return remotes(hass).length > 0; },
    isRemote: function (hass, id) { return !!id && remotes(hass).indexOf(id) >= 0; } };
})();

// Rules the tile and Studio's auto-setup share (one answer for the card, the tile type's onlyIf and casoraAssist.suggest).
//   casoraPulseInstalled(hass)   – Pulse counts as installed (14-pulse.js, casora_pulse): its "problems" or "monitored"
//                                  sensor exists, or a device has its status, problem or last_report entity.
//   casoraTeamTracker(reg, st)   – a Team Tracker sensor (11-fussball.js, casora_football): the registry entry's
//                                  integration, else the attributes of the state. reg may be null.
(function () {
  if (window.casoraPulseInstalled) return;
  var memo = { R: null, on: false };
  window.casoraPulseInstalled = function (hass) {
    var R = (hass && hass.entities) || {};
    if (memo.R !== R) {
      memo = { R: R, on: Object.keys(R).some(function (id) {
        var e = R[id];
        return !!e && e.platform === 'pulse' && (e.translation_key === 'problems' || e.translation_key === 'monitored'
          || (!!e.device_id && (e.translation_key === 'status' || e.translation_key === 'problem' || e.translation_key === 'last_report')));
      }) };
    }
    return memo.on;
  };
  window.casoraTeamTracker = function (reg, st) {
    var a = (st && st.attributes) || {};
    return (!!reg && reg.platform === 'teamtracker') || (a.sport_path != null && 'team_abbr' in a && 'opponent_abbr' in a);
  };
})();

// ── Weather station (tile casora_weather_station, card request 383) ─────────────────────────────────────────────────
// A station in the garden, of any make: a device (or a base with its modules) with single sensors for wind, rain, air
// and sun. Each sensor's role comes from its device class, its unit and its own words in the common languages
// (translation_key and friendly name without the device's name – never the entity id, never a brand).
// Rain sensors differ the most: an intensity (mm/h), counters that start over every day, week, month or year, a counter
// that never does, and rolling sums (last hour, last 24 hours). Only a real counter may be subtracted from itself, so the
// role says which one it is; a rolling sum stays what it is, and an amount per transmission has no role at all.
//   casoraWeatherStationFind.find(hass, id)       → { temp, humidity, dew, feels, wind, gust, bearing, pressure, rate,
//                                                    rain, rain_kind, rain24, day, week, month, uv, solar, batteries }
//   casoraWeatherStationFind.field(hass, id, key) → entity_id | null
//   casoraWeatherStationFind.rainKind(hass, id)   → rate|total|year|month|week|day|24h|null – what a rain sensor counts
//   casoraWeatherStationFind.isStation(hass, id)  → the device measures wind or rain together with the outdoor air
//   casoraWeatherStationFind.all(hass)            → [{ anchor, device, devices }] one entry per station (Studio)
(function () {
  if (window.casoraWeatherStationFind) return;
  var fold = function (s) {
    s = String(s == null ? '' : s).toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/æ/g, 'ae');
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.replace(/[_.\-–:/]+/g, ' ').replace(/\s+/g, ' ').trim();
  };
  // Word lists: German, English, Italian, French, Spanish, Dutch, Polish, Norwegian/Danish/Swedish, Portuguese, Czech/Slovak.
  var INDOOR = /indoor|inside|innen|interior|interieur|intern[oae]?( |$)|binnen|wewnetrz|innendors|inomhus|vnitrni|vnutor|console|konsole|\bco2\b/;
  var OUT = /outdoor|outside|aussen|draussen|extern|esterna?|esterno|exterior|exterieur|buiten|zewnetrz|utendors|utomhus|udendors|venkov|vonkaj/;
  var NOT_AIR = /boden|\bsoil\b|suolo|terreno|\bsol\b|suelo|bodem|gleba|jord|solo|\bpuda|poda|blatt|\bleaf|foglia|wasser|water|pool|aquari|teich|pond|akku|batter|wet ?bulb|\bglobe|feuchtkugel|bulbo|\bbgt\b|chip|prozessor|processor|\bcpu\b/;
  var DEW = /\bdew|taupunkt|rosee|rocio|rugiada|dauwpunt|du[gk]+punkt|daggpunkt|punkt rosy|orvalho|rosn[eyi]/;
  var FEELS = /feels|gefu(e)?hlt|apparent|ressenti|percepit|sensacion|gevoels|odczuw|foles|kanns|sensacao|pocitov/;
  var FEELS2 = /heat ?index|hitze ?index|wind ?chill|windkuhle|windfrost|humidex|indice di calore/;
  var EXTREME = /\bmin(\b|imum|ima|imo)|\bmax|hochst|tiefst|highest|lowest|yesterday|gestern|\bieri\b|\bayer\b|\bhier\b|gisteren|wczoraj|\bi gar\b|\bontem\b|vcera/;
  var TREND = /trend|tendenz|tendenc|tendency|change|anderung|variazione|vapou?r|dampf|deficit|defizit/;
  var AVG = /\bavg\b|average|mittel|durchschnitt|media\b|moyenne|promedio|gemiddeld|sredni|\bmean\b|gjennomsnitt|prumer|priemer|\d+ ?min/;
  var GUST = /gust|(^| |wind|spitzen)boe|(^| |wind|spitzen)bo(en|e)?( |$|n|g)|windstoss|rafale|raffic|rafag|racha|windstoot|vindkast|poryw|rajada|naraz/;
  var WINDY = /wind|vento|\bvent\b|viento|wiatr|\bvind|vitr|vietor/;
  var DIRECTION = /direction|richtung|direzione|direccion|richting|kierun|retning|riktning|direcao|smer|bearing|angle/;
  var RAINY = /rain|regen(?!er)|pioggia|pluie|lluvia|neerslag|deszcz|opad|regn|nedbor|chuva|dest|srazk|zrazk|dazd|precip|niederschlag/;
  var RELATIVE = /relativ|sea|meeres|\bmare\b|\bmer\b|\bmar\b|zee/, ABSOLUTE = /absolut|station/;
  // What a rain counter counts. Order matters: „last 24 h“ is no day counter, and yesterday's sum is nothing to show.
  var PERIODS = [
    ['skip', /yesterday|gestern|\bieri\b|\bayer\b|\bhier\b|gisteren|wczoraj|\bontem\b|vcera|minut|duration|dauer|durata|duree|probab|wahrschein|chance|forecast|prognos|vorhersage|previs|last rain|letzter regen|event|ereignis|evento|storm|type|status|state/],
    ['24h', /\b24 ?(h|hr|hrs|hour|hours|std|stunden|ore|heures|horas|uur|godz|timer|timmar|hod)\b/],
    ['year', /year|\bjahr|annual|annuel|annee|\banno\b|\bano\b|jaar|\baar\b|\bar\b|arlig|\brok|rocn|roczn/],
    ['month', /month|monat|mensil|\bmese\b|\bmois\b|mensuel|\bmes\b|mensual|maand|maned|manad|miesi|mesic|mesac/],
    ['week', /week|woche|settiman|semaine|hebdo|semana|\buke|\bvecka|tydz|tygod|tyden|tyzd/],
    ['day', /\bday|daily|today|heute|\btag|taglich|giorn|\boggi\b|\bjour|aujourd|\bhoy\b|\bdia|\bdag|idag|dzis|dzien|dnes|denni/],
    ['1h', /hour|stund|\boraria?\b|\bora\b|heure|\bhora\b|horaire|\buur|godz|\btime\b|\btimme|hodin|\b(1|60) ?(h|hr|min)\b/],
    ['total', /total|gesamt|kumul|cumul|accum|\bsuma|celk|lifetime|insgesamt/],
  ];
  var KEYS = { sum_rain_24: 'day', sum_rain_1: '1h' };   // Netatmo's 24 is the local day, not the last 24 hours
  // Integrations of a weather station: a service device or a weather entity beside the sensors is fine there.
  var STATION_PLATFORM = /^(ecowitt|weatherflow|weatherflow_cloud|ambient_station|davis_vantage|weatherlink|meteobridge|smartweatherudp|wh2600|froggit|bresser|netatmo)$/;
  // A hub is no station: the parent of a Zigbee or Hue sensor has the whole house hanging on it.
  var HUB = /^(zha|zwave_js|matter|deconz|hue|bluetooth|homekit_controller|homematic|homematicip_cloud|homematicip_local|unifi|unifiprotect|shelly|tuya|smartthings|overkiz|knx)$/;
  var OTHER_DEVICE = /^(climate|vacuum|lawn_mower|media_player|water_heater|fan|cover|lock|camera|device_tracker|light|humidifier)$/;

  var reg = function (h) { return (h && h.entities) || {}; };
  var devs = function (h) { return (h && h.devices) || {}; };
  var st = function (h, id) { return ((h && h.states) || {})[id]; };
  var at = function (h, id) { return (st(h, id) || {}).attributes || {}; };
  // The entity's own words: translation_key and the friendly name without the device's name.
  var wordsOf = function (h, id) {
    var e = reg(h)[id] || {}, d = devs(h)[e.device_id] || {}, fn = String(at(h, id).friendly_name || '');
    var dn = String(d.name_by_user || d.name || '');
    if (dn && fn.toLowerCase().indexOf(dn.toLowerCase()) === 0) fn = fn.slice(dn.length);
    return fold((e.translation_key || '') + ' ' + fn);
  };
  var isRate = function (dc, unit) { return dc === 'precipitation_intensity' || /\/ ?(h|d|hr)$/.test(unit); };
  var rainKind = function (h, id) {
    var a = at(h, id), dc = String(a.device_class || ''), unit = fold(a.unit_of_measurement).replace(' ', '/'), w = wordsOf(h, id);
    var depth = /^(mm|cm|in|l\/m²|l\/m2|″|")$/.test(unit);
    if (dc !== 'precipitation' && dc !== 'precipitation_intensity' && !(RAINY.test(w) && (depth || isRate('', unit)))) return null;
    if (isRate(dc, unit)) return PERIODS[0][1].test(w) && !/\bstate/.test(w) ? null : 'rate';
    var key = KEYS[(reg(h)[id] || {}).translation_key];
    if (key) return key === '1h' ? null : key;
    for (var i = 0; i < PERIODS.length; i++) {
      if (PERIODS[i][1].test(w)) return PERIODS[i][0] === 'skip' || PERIODS[i][0] === '1h' ? null : PERIODS[i][0];
    }
    // Without a word only the state class tells a counter from an amount per transmission (Netatmo's plain „rain“).
    return /^total/.test(String(a.state_class || '')) ? 'total' : null;
  };

  // { role, score } of one sensor, null when it says nothing about the weather outside.
  function role(h, id) {
    if (id.indexOf('sensor.') !== 0) return null;
    var e = reg(h)[id] || {}, a = at(h, id), dc = String(a.device_class || ''), unit = String(a.unit_of_measurement || '');
    if (e.hidden || e.entity_category === 'config') return null;
    var w = wordsOf(h, id), s = 10;
    if (e.entity_category) s -= 3;
    if (OUT.test(w)) s += 3;
    if (/(^| )(ch|kanal|channel)? ?\d$/.test(w)) s -= 4;       // an extra sensor on channel 1 to 8
    if (dc === 'temperature') {
      if (INDOOR.test(w) || NOT_AIR.test(w) || EXTREME.test(w) || TREND.test(w)) return null;
      if (DEW.test(w)) return { role: 'dew', score: s };
      if (FEELS.test(w)) return { role: 'feels', score: s };
      if (FEELS2.test(w)) return { role: 'feels', score: s - 3 };
      return { role: 'temp', score: s - (AVG.test(w) ? 3 : 0) };
    }
    if (dc === 'humidity') return INDOOR.test(w) || NOT_AIR.test(w) || EXTREME.test(w) ? null : { role: 'humidity', score: s };
    if (dc === 'atmospheric_pressure' || (dc === 'pressure' && /^(hpa|mbar|inhg|mmhg|kpa)$/i.test(unit))) {
      if (TREND.test(w) || EXTREME.test(w) || (dc === 'pressure' && /wasser|water|reifen|tire|tyre|pump/.test(w))) return null;
      return { role: 'pressure', score: s + (RELATIVE.test(w) ? 3 : 0) - (ABSOLUTE.test(w) ? 2 : 0) };
    }
    if (dc === 'wind_direction' || (!dc && WINDY.test(w) && DIRECTION.test(w) && unit === '°')) {
      return { role: 'bearing', score: s - (GUST.test(w) ? 5 : 0) - (AVG.test(w) ? 2 : 0) };
    }
    if (dc === 'wind_speed' || ((dc === 'speed' || !dc) && WINDY.test(w) && /^(km\/h|m\/s|mph|kn|kt|ft\/s|beaufort|bft)$/i.test(unit))) {
      if (EXTREME.test(w) || /\blull\b|flaute/.test(w)) return null;
      if (GUST.test(w)) return { role: 'gust', score: s };
      return { role: 'wind', score: s - (AVG.test(w) ? 2 : 0) - (/beaufort|bft/i.test(unit) ? 3 : 0) };
    }
    var rk = rainKind(h, id);
    if (rk) return { role: rk === 'rate' ? 'rate' : 'rain_' + rk, score: s };
    if (dc === 'irradiance') return INDOOR.test(w) || EXTREME.test(w) ? null : { role: 'solar', score: s + 2 };
    if (dc === 'illuminance') return INDOOR.test(w) || EXTREME.test(w) ? null : { role: 'solar', score: s - 2 };
    if (!dc && (/^uv[ -]?index$/i.test(unit) || /(^| )uv( |$|i)/.test(w)) && !/dose|risk|risiko/.test(w) && !EXTREME.test(w)) return { role: 'uv', score: s };
    return null;
  }

  // The station's devices: the device itself, what hangs on it, and the base it hangs on with the base's other modules
  // (same integration and maker, never a hub).
  function devices(h, dev) {
    var D = devs(h), me = D[dev];
    if (!me) return [];
    var plat = function (d) {
      var ids = window.casoraDeviceEntities ? window.casoraDeviceEntities(reg(h), d) : [];
      return ids.length ? String(reg(h)[ids[0]].platform || '') : '';
    };
    var root = dev, up = D[me.via_device_id], p = plat(dev);
    if (up && me.manufacturer && up.manufacturer === me.manufacturer && !HUB.test(p) && (!plat(me.via_device_id) || plat(me.via_device_id) === p)) root = me.via_device_id;
    var out = [dev];
    if (root !== dev) out.push(root);
    Object.keys(D).forEach(function (id) {
      if (D[id] && (D[id].via_device_id === root) && out.indexOf(id) < 0 && !HUB.test(p)) out.push(id);
    });
    return out;
  }
  var sensorsOf = function (h, list) {
    var R = reg(h), out = [];
    list.forEach(function (d) {
      var ids = window.casoraDeviceEntities ? window.casoraDeviceEntities(R, d)
        : Object.keys(R).filter(function (x) { return R[x] && R[x].device_id === d; }).sort();
      out = out.concat(ids.filter(function (id) { return st(h, id) && !R[id].hidden; }));
    });
    return out;
  };
  var WET = /^(wind_speed|wind_direction|precipitation|precipitation_intensity)$/;
  function find(h, id) {
    var out = { temp: null, humidity: null, dew: null, feels: null, wind: null, gust: null, bearing: null, pressure: null, rate: null,
      rain: null, rain_kind: null, rain24: null, day: null, week: null, month: null, uv: null, solar: null, batteries: [] };
    var dev = devs(h)[id] ? id : (reg(h)[id] || {}).device_id, R = reg(h), best = {};
    var ids = dev ? sensorsOf(h, devices(h, dev)) : st(h, id) ? [id] : [];
    // A module with a CO2 sensor and no wind or rain of its own stands in a room: its air is not the air outside.
    var room = {}, wet = {};
    ids.forEach(function (x) {
      var dc = String(at(h, x).device_class || ''), d = (R[x] || {}).device_id;
      if (dc === 'carbon_dioxide') room[d] = true;
      if (WET.test(dc)) wet[d] = true;
    });
    ids.forEach(function (x) {
      var d = (R[x] || {}).device_id, r = role(h, x);
      if (String(at(h, x).device_class || '') === 'battery') {
        if (!NOT_AIR.test(wordsOf(h, x).replace(/batter\S*|akku\S*/g, ''))) out.batteries.push(x);
        return;
      }
      if (!r || (room[d] && !wet[d] && /^(temp|humidity|dew|feels)$/.test(r.role))) return;
      var score = r.score + (d === dev ? 1 : 0);
      if (!best[r.role] || score > best[r.role].score) best[r.role] = { id: x, score: score };
    });
    Object.keys(best).forEach(function (k) {
      if (k.indexOf('rain_') !== 0) out[k] = best[k].id;
    });
    var of = function (k) { return best['rain_' + k] ? best['rain_' + k].id : null; };
    out.rain24 = of('24h'); out.day = of('day'); out.week = of('week'); out.month = of('month');
    // The counter that starts over the least is the safest one to subtract from itself.
    ['total', 'year', 'month', 'week', 'day'].some(function (k) {
      if (!of(k)) return false;
      out.rain = of(k); out.rain_kind = k;
      return true;
    });
    return out;
  }
  function stationOf(h, dev) {
    var D = devs(h), R = reg(h), d = D[dev];
    if (!d) return null;
    var list = devices(h, dev), ids = sensorsOf(h, list);
    var known = ids.some(function (x) { return STATION_PLATFORM.test(String(R[x].platform || '')); });
    if (!known && (d.entry_type === 'service' || ids.some(function (x) { return x.indexOf('weather.') === 0; }))) return null;
    if (/public/i.test(String(d.model || ''))) return null;      // an area average of other people's stations
    if (ids.some(function (x) { return R[x].platform === 'casora' || OTHER_DEVICE.test(x.split('.')[0]); })) return null;
    var f = find(h, dev), anchor = f.wind || f.gust || f.rate || f.rain || f.rain24;
    if (!anchor || !(f.temp || f.humidity || f.pressure)) return null;
    return { anchor: anchor, device: R[anchor].device_id, devices: list };
  }
  function isStation(h, id) {
    var dev = devs(h)[id] ? id : (reg(h)[id] || {}).device_id;
    return !!(dev && stationOf(h, dev));
  }
  function all(h) {
    var R = reg(h), S = (h && h.states) || {}, seen = {}, out = [];
    Object.keys(S).sort().forEach(function (id) {
      if (id.indexOf('sensor.') !== 0) return;
      var dev = (R[id] || {}).device_id;
      if (!dev || seen[dev] || !WET.test(String(at(h, id).device_class || ''))) return;
      var s = stationOf(h, dev);
      seen[dev] = true;
      if (!s) return;
      s.devices.forEach(function (d) { seen[d] = true; });
      out.push(s);
    });
    return out;
  }
  window.casoraWeatherStationFind = { find: find, field: function (h, id, k) { var v = find(h, id)[k]; return v && v.length ? v : null; },
    rainKind: rainKind, role: role, isStation: isStation, all: all };
})();
