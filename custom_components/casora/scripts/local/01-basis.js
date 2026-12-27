/* Spalten in Popups: Abstand nur zwischen Bereichen, die etwas anzeigen.
   Ein fester row-gap ließ leere Bereiche (z. B. "Hinweise" ohne Meldung)
   trotzdem 18 px belegen, dadurch standen die Überschriften links und
   rechts nicht auf einer Höhe (23.09.). */
/* Zahlen für die Anzeige (30.09.2026): Dezimalkomma in deutscher Oberfläche statt toFixed-Punkt.
   casoraNum(v, min[, max]) – min/max Nachkommastellen (max fehlt = genau min). Nur für Text,
   nie für Breiten/Stile. Vorlagen rufen das mit eigenem Ersatz auf (Studio-Vorschau lädt
   die lokalen Module nicht). */
window.casoraNum = function (v, min, max) {
  var n = Number(v);
  if (v == null || v === '' || !isFinite(n)) return String(v == null ? '' : v);
  var a = Math.max(0, Math.min(20, Number(min) || 0));
  var b = max == null ? a : Math.max(a, Math.min(20, Number(max) || 0));
  var loc = window.casoraLocale ? window.casoraLocale() : 'de-DE';
  try { return n.toLocaleString(loc, { minimumFractionDigits: a, maximumFractionDigits: b }); }
  catch (e) { return n.toLocaleString('de-DE', { minimumFractionDigits: a, maximumFractionDigits: b }); }
};
/* Auswahllisten (23.09.2026): statt Haken die aktive Zeile hinterlegen wie im Netzwerk-Popup.
   html = UI.group(...), labels = Beschriftungen der aktiven Zeile(n). */
window._casoraSelRows = function (html, labels) {
  var e = (window._casoraUI && window._casoraUI.esc) || function (t) { return t; };
  [].concat(labels || []).forEach(function (l) {
    if (l == null) return;
    var at = html.indexOf('>' + e(String(l)) + '<');
    var rs = at > -1 ? html.lastIndexOf('class="hui-row', at) : -1;
    if (rs > -1) html = html.slice(0, rs) + 'class="fb-sel ' + html.slice(rs + 7);
  });
  return '<style>.hui-row.fb-sel{background:var(--casora-popup-row-hover, rgba(255,255,255,0.08));}</style>' + html;
};
/* Popup-Titel einer Kachel (30.09.2026): eigener Popup-Titel (room_name) → Name der Kachel →
   Standard des Typs. Aus Hemma übernommene Kacheln tragen in room_name den Raum („Home“) –
   ein room_name, der genau ein Raumname dieses Dashboards ist, gilt darum nicht als Titel.
   card = die button-card (this im Template), def = Standardtitel des Typs. */
window._casoraLovelaceCfg = function () {
  var ll = window._casoraLLEl;
  if (!ll || !ll.isConnected) {
    // HA's fixed place first. Outside a dashboard (Studio, settings) there is none: walking the whole page on each of
    // the bell's thousands of questions froze the Studio for seconds, so that search runs every 2 s at most.
    var ha = document.querySelector('home-assistant'), sr = function (e) { return e && e.shadowRoot; };
    var main = sr(ha) && sr(ha).querySelector('home-assistant-main'), res = sr(main) && sr(main).querySelector('partial-panel-resolver');
    ll = (res && (res.querySelector('ha-panel-lovelace') || (sr(res) && sr(res).querySelector('ha-panel-lovelace')))) || null;
    if (!ll && Date.now() - (window._casoraLLSearched || 0) < 2000) return null;
    if (!ll) window._casoraLLSearched = Date.now();
    if (!ll) (function find(root, d) {
      if (ll || !root || d > 8) return;
      var hit = root.querySelector && root.querySelector('ha-panel-lovelace');
      if (hit) { ll = hit; return; }
      var all = root.querySelectorAll ? root.querySelectorAll('*') : [];
      for (var i = 0; i < all.length && !ll; i++) if (all[i].shadowRoot) find(all[i].shadowRoot, d + 1);
    })(sr(ha), 0);
    window._casoraLLEl = ll;
  }
  return (ll && ll.lovelace && ll.lovelace.config) || null;
};
/* #78: does the open dashboard hold a tile the phone's badge filter shows for this category (same rule as
   filter-overlay.js: variables.mobile_filter_category, else the template in CASORA_FILTER_CATEGORIES)? The phone's
   energy badge filters only then; without such a tile the filter page said "Hier gibt es noch keine Geräte", so it
   opens the energy popup like on the desktop. null: config not known yet (keep the filter). */
window._casoraFilterHas = function (cat) {
  var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
  if (!cfg) return null;
  var memo = window._casoraFilterHasMemo;
  if (!memo || memo.cfg !== cfg) memo = window._casoraFilterHasMemo = { cfg: cfg, hits: {} };
  if (cat in memo.hits) return memo.hits[cat];
  var cats = window.CASORA_FILTER_CATEGORIES || {}, hit = false;
  (function walk(x, d) {
    if (hit || !x || typeof x !== 'object' || d > 12) return;
    if (Array.isArray(x)) { x.forEach(function (y) { walk(y, d + 1); }); return; }
    var V = x.variables || {};
    if (V.mobile_filter_category !== null && V.mobile_filter_category !== undefined) { if (V.mobile_filter_category === cat) hit = true; }
    else [].concat(x.template || []).forEach(function (n) { if (n && cats[n] === cat) hit = true; });
    walk(x.cards, d + 1); walk(x.card, d + 1); walk(x.sections, d + 1); walk(x.views, d + 1);
  })(cfg.views, 0);
  memo.hits[cat] = hit;
  return hit;
};
/* Szenenfarbe aus dem Studio (06.10.2026, B-SZENE): das Studio schreibt sie beim Speichern in
   casora_scene_row.variables.scene_colors des Dashboards – die gilt (auch nach Zurücksetzen).
   Ohne diese Vorlage (YAML-Dashboards): was Leiste/Szenenreihe gemeldet haben (_casoraSC.iconColors).
   Ergebnis ist ein CSS-Wert (meist var(--casora-color-…, #hex)) oder null. */
window.casoraSceneColor = function (id) {
  if (!id) return null;
  var map = null;
  try {
    var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    var row = cfg && cfg.button_card_templates && cfg.button_card_templates.casora_scene_row;
    if (row && row.variables && 'scene_colors' in row.variables) map = row.variables.scene_colors || {};
  } catch (e) { map = null; }
  if (Array.isArray(map)) map = Object.assign.apply(null, [{}].concat(map.filter(function (x) { return x && typeof x === 'object'; })));
  if (!map) map = (window._casoraSC && window._casoraSC.iconColors) || {};
  var c = map[id];
  return c ? String(c).replace(/["<>;{}]/g, '') : null;
};
/* Nach dem Speichern im Studio (lovelace_updated) neu zeichnen, wenn sich die Szenenfarben geändert
   haben (1.1.2): button-cards rechnen ihre Farben sonst erst beim nächsten Zustandswechsel neu –
   Desktop/Tablet blieben bei der alten Farbe. Offene Szenen-Menüs bauen sich ebenfalls neu. */
window._casoraSceneColorSig = function () {
  try {
    var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    var row = cfg && cfg.button_card_templates && cfg.button_card_templates.casora_scene_row;
    return JSON.stringify((row && row.variables && row.variables.scene_colors) || null);
  } catch (e) { return ''; }
};
window._casoraSceneRepaint = function () {
  var ha = document.querySelector('home-assistant'), hass = ha && ha.hass;
  if (!hass) return 0;
  var TPL = /^casora_(badge_scene|badge_scene_group|scene_row|scenes|popup_scenes)$/, n = 0;
  var cards = [];
  (function walk(root, d) {
    if (!root || d > 14) return;
    var all = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.localName === 'button-card') {
        var t = [].concat((el._config && el._config.template) || []);
        if (t.some(function (x) { return TPL.test(x); })) cards.push(el);
      }
      if (el.shadowRoot) walk(el.shadowRoot, d + 1);
    }
  })(ha.shadowRoot, 0);
  cards.forEach(function (el) {
    /* Neues Zustandsobjekt der eigenen Entität (und aller Szenen): button-card zeichnet dann neu. */
    var st = Object.assign({}, hass.states);
    var own = el._config && el._config.entity;
    Object.keys(st).forEach(function (k) { if (k === own || k.indexOf('scene.') === 0) st[k] = Object.assign({}, st[k]); });
    try { el.hass = Object.assign({}, hass, { states: st }); n++; } catch (e) { /* weiter */ }
  });
  document.querySelectorAll('.casora-nav-menu').forEach(function (m) { if (m._refresh) try { m._refresh(); } catch (e) { /* weiter */ } });
  return n;
};
(function sceneColorWatch() {
  var ha = document.querySelector('home-assistant'), conn = ha && ha.hass && ha.hass.connection;
  if (!conn) { setTimeout(sceneColorWatch, 1500); return; }
  if (window._casoraSceneWatch) return;
  window._casoraSceneWatch = true;
  var last = window._casoraSceneColorSig();
  conn.subscribeEvents(function () {
    /* Das Frontend lädt die neue Konfiguration erst nach dem Ereignis – ein paar Mal nachsehen. */
    [400, 1200, 3000].forEach(function (ms) {
      setTimeout(function () {
        var sig = window._casoraSceneColorSig();
        if (sig === last) return;
        last = sig;
        window._casoraSceneRepaint();
      }, ms);
    });
  }, 'lovelace_updated').catch(function () { window._casoraSceneWatch = false; });
})();
/* Power for the energy badge when the badge itself gets no sensor (03.10.2026): the phone's
   badge row and rooms where energy is on only through usage/cost/devices showed just „Energie“
   without a value and were lower for it. Order: the energy tile (casora_energy) of the current
   view, the same number as there; on Home or on the phone else the house consumption as in the
   setup (hausbedarf, then gesamt, then grid).
   #44: HA's own energy settings come before the names (window.casoraEnergyHouse, 00-finder.js): the grid
   alone is one sensor, with solar or battery the house is the sum of them. _casoraHousePowerIds gives the
   sensors ([] none, one, or the settings' sum); _casoraHousePower the one sensor, null for a sum. */
window._casoraHousePowerIds = function () {
  try {
    var ha = document.querySelector('home-assistant');
    var hass = ha && ha.hass; if (!hass) return [];
    var S = hass.states || {}, R = hass.entities || {};
    var isPower = function (id) {
      var s = id && S[id]; if (!s) return false;
      var a = s.attributes || {};
      if (!(a.device_class === 'power' || /^[kMG]?W$/.test(String(a.unit_of_measurement || '')))) return false;
      return isFinite(parseFloat(s.state));
    };
    var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    var views = (cfg && Array.isArray(cfg.views)) ? cfg.views : [];
    var seg = decodeURIComponent(String(location.pathname || '').split('/').filter(Boolean)[1] || '');
    var vi = views.findIndex(function (v) { return v && String(v.path || '') === seg; });
    if (vi < 0 && /^\d+$/.test(seg)) vi = Number(seg);
    if (vi < 0 || !views[vi]) vi = 0;
    var key = vi + '|' + views.length;
    if (window._casoraHPCfg !== cfg || window._casoraHPKey !== key) {
      var tiles = [];
      (function walk(x, d) {
        if (!x || typeof x !== 'object' || d > 10) return;
        if (Array.isArray(x)) { x.forEach(function (y) { walk(y, d + 1); }); return; }
        if ([].concat(x.template || []).indexOf('casora_energy') > -1) {
          var V = x.variables || {};
          [V.entity_power, x.entity].forEach(function (id) { if (typeof id === 'string' && id.indexOf('[[[') < 0) tiles.push(id); });
        }
        walk(x.cards, d + 1); walk(x.card, d + 1); walk(x.sections, d + 1);
      })(views[vi], 0);
      window._casoraHPCfg = cfg; window._casoraHPKey = key; window._casoraHPTiles = tiles;
    }
    var hit = (window._casoraHPTiles || []).find(isPower);
    if (hit) return [hit];
    // House consumption only for Home (first view) or the phone (one view), not for rooms.
    if (cfg && vi !== 0 && views.length > 1) return [];
    var EH = window.casoraEnergyHouse ? window.casoraEnergyHouse(hass) : null;
    if (EH) return EH.ids.slice();
    var c = window._casoraHPGuess;
    if (c && Date.now() - c.t < 60000 && (c.id === null || isPower(c.id))) return c.id ? [c.id] : [];
    var HOUSE = [/hausbedarf|hausverbrauch|haus.?leistung|house.?(power|consumption)|home.?(power|consumption)/i,
      /gesamt|total/i, /netzbezug|grid|smart.?meter|stromz(ä|ae|a)hler/i];
    /* #44: no peak, average or period value, no PV inverter output (NOT_LIVE, inverterOut in panel/casora-panel-basis.js). */
    var inverterOut = function (id) {
      var label = id + ' ' + ((S[id].attributes || {}).friendly_name || '');
      return /(^|[^a-z])(solar|pv|photovoltaik|wechselrichter|inverter)([^a-z]|$)/i.test(label)
        || ((R[id] || {}).platform === 'sma' && /grid.?power/i.test(label));
    };
    var NOT_LIVE = /spitze|peak|maxim|minim|(^|[_\s.])(max|min)([_\s.]|$)|mittel|durchschnitt|average|\bavg|_avg|mean|heute|today|gestern|yesterday|stunde|hour|woche|week|monat|month|jahr|year|grundlast|base.?load|prognose|forecast|vorhersage|(ü|ue)berschuss|surplus/i;
    var powers = Object.keys(S).filter(function (id) {
      return id.indexOf('sensor.') === 0 && ((S[id].attributes || {}).device_class) === 'power'
        && isFinite(parseFloat(S[id].state)) && !((R[id] || {}).entity_category)
        && !NOT_LIVE.test(id + ' ' + ((S[id].attributes || {}).friendly_name || ''))
        && !inverterOut(id);
    });
    var id = null;
    /* #44: a "total" of a device, in an area or named after one is the total of that device or
       room, never the house (same rule as housePower in panel/casora-panel-basis.js). */
    var A = hass.areas || {};
    var words = function (t) {
      var l = String(t || '').toLowerCase();
      return [l.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss'),
        l.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')]
        .map(function (x) { return ' ' + x.replace(/[^a-z0-9]+/g, ' ').trim() + ' '; });
    };
    /* A meter, not a consumer: its "total" is the house (meterDevice in panel/casora-panel-basis.js). */
    var D = hass.devices || {};
    var lbl = function (x) { return x + ' ' + (((S[x] || {}).attributes || {}).friendly_name || ''); };
    var dcOf = function (x) { return ((S[x] || {}).attributes || {}).device_class; };
    var phaseMeter = function (p) {
      var dev = (R[p] || {}).device_id;
      if (!dev) return false;
      var sibs = Object.keys(R).filter(function (x) { return x !== p && R[x] && R[x].device_id === dev; });
      if (sibs.some(function (x) { return x.indexOf('sensor.') === 0 && /phase|(^|[_\s])l[123]([_\s]|$)/i.test(lbl(x)); })) return true;
      if (sibs.some(function (x) { return /^(switch|light|fan|climate|media_player|cover|valve|humidifier|vacuum|lock|water_heater)\./.test(x); })) return false;
      if (sibs.some(function (x) {
        return dcOf(x) === 'energy' && /returned|export|einspeis|r(ü|ue)ckspeis|zur(ü|ue)ck|feed.?in|produced/i.test(lbl(x) + ' ' + ((R[x] || {}).translation_key || ''));
      })) return true;
      if (sibs.some(function (x) { return dcOf(x) === 'voltage'; })
        && sibs.some(function (x) { return dcOf(x) === 'power_factor' || dcOf(x) === 'frequency'; })) return true;
      var d = D[dev] || {};
      return /(^|[^a-z])(3?em|pro ?3?em|energy ?meter|power ?meter|stromz(ä|ae)hler|z(ä|ae)hler|meter|clamp|zange|powct|pzem|sdm\d*|eastron|iammeter|emporia|ct ?clamp)([^a-z]|$)/i
        .test([d.model, d.name, d.name_by_user].filter(Boolean).join(' '));
    };
    var owned = function (p) {
      var e = R[p];
      if (phaseMeter(p)) return false;
      if (e && (e.device_id || e.area_id)) return true;
      var label = words(p + ' ' + ((S[p].attributes || {}).friendly_name || ''));
      return Object.keys(A).some(function (k) {
        var n = A[k] && A[k].name;
        if (!n || /^(haus|house|home|zuhause|wohnung)$/.test(words(n)[0].trim())) return false;
        return words(n).some(function (w) { return w.trim() && label.some(function (x) { return x.indexOf(w) >= 0; }); });
      });
    };
    for (var i = 0; i < HOUSE.length && !id; i++) {
      id = powers.find(function (p) {
        return HOUSE[i].test(p + ' ' + ((S[p].attributes || {}).friendly_name || '')) && !(i === 1 && owned(p));
      }) || null;
    }
    window._casoraHPGuess = { t: Date.now(), id: id };
    return id ? [id] : [];
  } catch (e) { return []; }
};
window._casoraHousePower = function () {
  var ids = window._casoraHousePowerIds();
  return ids.length === 1 ? ids[0] : null;
};
window._casoraRoomNames = function () {
  try {
    var cfg = window._casoraLovelaceCfg();
    if (!cfg || !Array.isArray(cfg.views)) return [];
    if (window._casoraRoomNamesCfg === cfg) return window._casoraRoomNamesList;
    var out = [];
    cfg.views.forEach(function (v) {
      if (v && v.title) out.push(String(v.title).trim());
      (function walk(x, d) {
        if (!x || typeof x !== 'object' || d > 6) return;
        if (Array.isArray(x)) { x.forEach(function (y) { walk(y, d + 1); }); return; }
        if ([].concat(x.template || []).indexOf('casora_room') > -1 && typeof x.name === 'string' && x.name.indexOf('[[[') < 0) out.push(x.name.trim());
        walk(x.cards, d + 1);
      })(v && v.cards, 0);
    });
    window._casoraRoomNamesCfg = cfg;
    window._casoraRoomNamesList = out.filter(Boolean);
    return window._casoraRoomNamesList;
  } catch (e) { return []; }
};
/* defaults = Vorgaben der Vorlagen für room_name (z. B. „Waschmaschine“): kein eigener Titel,
   aber besser als der allgemeine Standard, wenn die Kachel keinen Namen hat. */
/* Room of a tile entity per dashboard (not per HA area): a room renamed in the Studio (e.g. Kochecke
   for the area Küche) keeps that name in the popup. Unique hits only (entity sits in exactly one room);
   Home and "Favoriten" are no rooms. Also notes the popup light lists of room tiles
   (_casoraRoomOfLists, #30). */
window._casoraRoomOf = function (eid) {
  if (!eid) return null;
  try {
    var cfg = window._casoraLovelaceCfg();
    if (!cfg || !Array.isArray(cfg.views)) return null;
    if (window._casoraRoomOfCfg !== cfg) {
      var map = {}, lists = {};
      var skip = /^(home|favoriten|favorites|zuhause)$/i;
      var add = function (room, e) {
        if (!room || skip.test(room) || typeof e !== 'string') return;
        (map[e] = map[e] || []).indexOf(room) < 0 && map[e].push(room);
      };
      var tpl = function (x) { return [].concat((x && x.template) || []); };
      cfg.views.forEach(function (v, vi) {
        // Desktop: die erste Ansicht ist Home. Handy: eine Ansicht, Räume stehen unter Kopfzeilen.
        if (!v || (vi === 0 && cfg.views.length > 1)) return;
        var hero = null;
        (function findHero(x, d) {
          if (hero || !x || typeof x !== 'object' || d > 6) return;
          if (Array.isArray(x)) { x.forEach(function (y) { findHero(y, d + 1); }); return; }
          if (tpl(x).indexOf('casora_room') > -1 && typeof x.name === 'string' && x.name.indexOf('[[[') < 0) { hero = x.name.trim(); return; }
          findHero(x.cards, d + 1);
        })(v.cards, 0);
        (function walk(list, room, d) {
          if (!Array.isArray(list) || d > 8) return;
          var cur = room;
          list.forEach(function (c) {
            if (!c || typeof c !== 'object') return;
            if (tpl(c).indexOf('casora_mobile_header') > -1 && typeof c.name === 'string') { cur = (c.variables && c.variables.favorites === true) ? 'Favorites' : c.name.trim(); return; }
            if (c.type === 'custom:button-card' && tpl(c).indexOf('casora_room') < 0) {
              add(cur, c.entity);
              var L = c.variables && c.variables.lights;
              if (Array.isArray(L) && L.length && cur && !skip.test(cur)) lists[L.join(' ')] = 1;
            }
            walk(c.cards, cur, d + 1);
          });
        })(v.cards, hero, 0);
      });
      window._casoraRoomOfCfg = cfg;
      window._casoraRoomOfMap = map;
      window._casoraRoomOfLists = lists;
    }
    var hit = window._casoraRoomOfMap[eid];
    return hit && hit.length === 1 ? hit[0] : null;
  } catch (e) { return null; }
};
/* Lights of a tile spread over the whole house (#30)? The house-wide tile on Home names its first light as
   entity, so that light's room is not the tile's. One key per light: its dashboard room, else the room of the
   tiles in its HA area, else the room whose tile is a light group holding it, else its area name. More than one
   key is the house. Groups count by their own tile room or by their members. Room tiles stay their room: a light
   group that is a room's tile (unless the popup lists more than that group), and any tile whose light list a room
   holds. vars.house decides outright: true from the setup, false on light badges (named like their entity).
   ids: the popup's lights (default: vars.lights, else gid). */
window._casoraLightsHouse = function (vars, gid, ids, hass) {
  var V = vars || {};
  if (V.house === true) return true;
  if (V.house === false) return false;
  var roomOf = window._casoraRoomOf;
  if (!hass || typeof roomOf !== 'function') return false;
  try {
    var S = hass.states || {}, E = hass.entities || {}, D = hass.devices || {}, A = hass.areas || {};
    var mem = function (id) { var a = S[id] && S[id].attributes; return a && Array.isArray(a.entity_id) && a.entity_id.length ? a.entity_id : null; };
    var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    // No dashboard (Studio preview): no room to find, and each lookup would search the page again.
    if (!cfg) roomOf = function () { return null; };
    var list = Array.isArray(V.lights) && V.lights.length ? V.lights : null;
    ids = [].concat(ids || list || gid || []);
    if (cfg && ids.length) roomOf(ids[0]); // builds the room map and the room tiles' lists
    if (gid && mem(gid) && roomOf(gid) && !(list && list.some(function (x) { return x !== gid; }))) return false;
    if (list && cfg && window._casoraRoomOfCfg === cfg && (window._casoraRoomOfLists || {})[list.join(' ')]) return false;
    var C = window._casoraLightsHouseC;
    if (!C || C.cfg !== cfg || C.S !== S || C.E !== E || C.D !== D) {
      var areaOf = function (id) { var e = E[id]; return e ? (e.area_id || (e.device_id && D[e.device_id] && D[e.device_id].area_id) || null) : null; };
      // false = several rooms claim it.
      var put = function (m, k, room) { m[k] = (m[k] === undefined || m[k] === room) ? room : false; };
      var isLight = function (id) { return String(id).indexOf('light.') === 0; };
      var byArea = {}, byGroup = {};
      var map = (cfg && window._casoraRoomOfCfg === cfg && window._casoraRoomOfMap) || {};
      Object.keys(map).forEach(function (eid) {
        if (map[eid].length !== 1) return;
        var room = map[eid][0], a = areaOf(eid), seen = {};
        if (a) put(byArea, a, room);
        // Light groups only: a scene tile lists lights of other rooms too.
        if (!isLight(eid)) return;
        (function walk(id) {
          (mem(id) || []).forEach(function (m) { if (seen[m] || !isLight(m)) return; seen[m] = 1; put(byGroup, m, room); walk(m); });
        })(eid);
      });
      C = window._casoraLightsHouseC = { cfg: cfg, S: S, E: E, D: D, byArea: byArea, byGroup: byGroup, areaOf: areaOf };
    }
    var keys = {}, n = 0, done = {};
    var visit = function (id) {
      if (n > 1 || typeof id !== 'string' || done[id] || !S[id]) return;
      done[id] = 1;
      var k = roomOf(id);
      if (!k && mem(id)) return mem(id).forEach(visit);
      if (!k) {
        var a = C.areaOf(id);
        k = (a && C.byArea[a]) || C.byGroup[id] || (a && C.byArea[a] === undefined && A[a] && A[a].name) || null;
      }
      if (k && !keys[k]) { keys[k] = 1; n++; }
    };
    ids.forEach(visit);
    return n > 1;
  } catch (e) { return false; }
};
/* The house's lights without an HA light group covering them (Home badge marked light_rooms_auto, 24.10.2026):
   derived from the rooms' light badges instead of the ten slots light_entity_1…10, so a house with more lights,
   or one that gains lamps later, counts them all. rooms: [{ name, vars }] (the rooms' casora_room variables);
   states: for existing members. A room counts when its badge is on (show_lights not false) and lists lights or
   an HA group: one listed group is the room (its existing members as the lights), else the listed lights as they
   are. Result { rooms: [{ name, rid (the room's group or null), lights }], ids: every light once, subs: one entry
   per room (its group, else its lamps) for the sub-badge row }. Same rule in the Studio (casoraBasis.houseLights),
   dev/unit/haus_licht_ohne_gruppe.mjs compares both. */
window._casoraHouseLightsOf = function (rooms, states) {
  var S = states || {};
  var out = { rooms: [], ids: [], subs: [] };
  var mem = function (id) { var a = S[id] && S[id].attributes; return a && Array.isArray(a.entity_id) ? a.entity_id.filter(function (x) { return typeof x === 'string' && S[x]; }) : []; };
  (rooms || []).forEach(function (r) {
    var V = r && r.vars;
    if (!V || V.show_lights === false) return;
    // A room this person does not see ("Who sees this?", casora_users) is not in their house's lights either, as it
    // is not in their room bar (Prüfrunde u10-03). The Studio has no viewer: casoraSeesRoute is the dashboard's.
    if (Array.isArray(V.casora_users) && V.casora_users.length && window.casoraSeesRoute
      && !window.casoraSeesRoute({ users: V.casora_users })) return;
    var slots = [];
    for (var i = 1; i <= 10; i++) if (typeof V['light_entity_' + i] === 'string' && V['light_entity_' + i]) slots.push(V['light_entity_' + i]);
    var grp = typeof V.light_group_entity === 'string' && V.light_group_entity ? V.light_group_entity : null;
    var rid = null, lights, subs;
    if (slots.length === 1 && mem(slots[0]).length) { rid = slots[0]; lights = mem(rid); }
    // Several slots: a group among them counts as its members (else the group is one lamp, and lamps listed in
    // another room too count twice); the sub-badge row keeps the group as one entry.
    else if (slots.length) { lights = []; slots.forEach(function (x) { var m = mem(x); (m.length ? m : [x]).forEach(function (y) { lights.push(y); }); }); subs = slots; }
    else if (grp) { rid = grp; lights = mem(grp); if (!lights.length && S[grp]) lights = [grp]; }
    else return;
    lights = lights.filter(function (x, k, a) { return a.indexOf(x) === k && (!states || S[x]); });
    if (!lights.length) return;
    out.rooms.push({ name: String(r.name || ''), rid: rid, lights: lights });
    lights.forEach(function (x) { if (out.ids.indexOf(x) < 0) out.ids.push(x); });
    (rid ? [rid] : subs || lights).forEach(function (x) { if (out.subs.indexOf(x) < 0) out.subs.push(x); });
  });
  return out;
};
/* #80: does a light badge carry its own selection (light slots entity_1…10 of casora_badge_light_group), not only an
   HA group or the rooms (light_rooms_auto)? Then the phone shows exactly those lights, like the desktop's row. */
window.casoraLightBadgeOwn = function (v) {
  if (!v || v.light_rooms_auto === true) return false;
  for (var i = 1; i <= 10; i++) {
    // The phone's badge row evaluates the filter in its own card (casora_mobile_filter_badges): there the slots
    // are called light_entity_N.
    var x = v['entity_' + i] || v['light_entity_' + i];
    if (typeof x === 'string' && x.indexOf('light.') === 0) return true;
  }
  return false;
};
/* The same from the open dashboard: the room views' casora_room variables (desktop), on the phone the desktop
   rooms the server delivers (casoraPhoneRoom.rooms). Cached per dashboard config and states object; reading
   states[...] inside a button-card template subscribes it to the lights. */
window._casoraHouseLights = function (hass) {
  var h = hass || (document.querySelector('home-assistant') || {}).hass;
  var S = (h && h.states) || {};
  try {
    var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    var C = window._casoraHouseLightsC;
    var rooms = C && C.cfg === cfg && cfg ? C.rooms : null;
    if (!rooms) {
      rooms = [];
      var tpl = function (x) { return [].concat((x && x.template) || []); };
      if (cfg && Array.isArray(cfg.views)) cfg.views.forEach(function (v, vi) {
        if (!v || (vi === 0 && cfg.views.length > 1)) return;
        var hero = null;
        (function find(x, d) {
          if (hero || !x || typeof x !== 'object' || d > 6) return;
          if (Array.isArray(x)) { x.forEach(function (y) { find(y, d + 1); }); return; }
          if (tpl(x).indexOf('casora_room') > -1 && x.variables) { hero = x; return; }
          find(x.cards, d + 1);
        })(v.cards, 0);
        if (hero) rooms.push({ name: (typeof hero.name === 'string' && hero.name.indexOf('[[[') < 0 ? hero.name : v.title) || '', vars: hero.variables });
      });
      if (cfg && rooms.length) window._casoraHouseLightsC = { cfg: cfg, rooms: rooms };
      // Phone layout: one view without room cards – the desktop rooms come from the server (not cached, they arrive later).
      if (!rooms.length && window.casoraPhoneRoom && window.casoraPhoneRoom.rooms) rooms = window.casoraPhoneRoom.rooms() || [];
    }
    // Reads every listed light, so a button-card template re-renders when one changes (it tracks states[...]).
    return window._casoraHouseLightsOf(rooms, S);
  } catch (e) { return { rooms: [], ids: [], subs: [] }; }
};
/* The house's lights are one collection, Home's light badge (the overview header's light_group_entity /
   light_entity_1…10 / light_rooms_auto): the lights of the dashboard's rooms as the Studio ticked them from HA's areas,
   room groups counted once (their lamps), lamps in no room left out; an HA group stands for the house only where it
   holds exactly those, a larger one (lamps in no room, a hub's group) only beside the listed rooms. The house tile
   (house: true, the overview's „Beleuchtung“) counts, lists and opens the same – before it read its own entity, the
   larger HA group, and said „3 an“ (16 lamps, 10 rooms) under a badge saying „1 an“ (10 lamps, 7 rooms).
   _casoraHomeLightVarsOf: Home's variables → the badge's light variables (entity_N as casora_room hands them to
   casora_badge_light_group), null without a light selection or with the badge switched off. */
window._casoraHomeLightVarsOf = function (V) {
  if (!V || typeof V !== 'object' || V.show_lights === false) return null;
  var out = { light_group_entity: typeof V.light_group_entity === 'string' && V.light_group_entity ? V.light_group_entity : null,
    light_rooms_auto: V.light_rooms_auto === true };
  var any = false;
  for (var i = 1; i <= 10; i++) {
    var x = V['light_entity_' + i];
    out['entity_' + i] = typeof x === 'string' && x ? x : null;
    if (out['entity_' + i]) any = true;
  }
  return out.light_group_entity || out.light_rooms_auto || any ? out : null;
};
/* Home's light variables from the open dashboard: the first view's casora_room (desktop, as _casoraHouseLights leaves
   it out of the rooms), on the phone the desktop's overview room the server delivers (casoraPhoneRoom.home). */
window._casoraHomeLightVars = function () {
  try {
    var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    var C = window._casoraHomeLightC;
    if (C && cfg && C.cfg === cfg) return C.v;
    var V = null;
    if (cfg && Array.isArray(cfg.views) && cfg.views.length > 1) {
      (function find(x, d) {
        if (V || !x || typeof x !== 'object' || d > 6) return;
        if (Array.isArray(x)) { x.forEach(function (y) { find(y, d + 1); }); return; }
        if ([].concat(x.template || []).indexOf('casora_room') > -1 && x.variables) { V = x.variables; return; }
        find(x.cards, d + 1);
      })(cfg.views[0] && cfg.views[0].cards, 0);
      var v = window._casoraHomeLightVarsOf(V);
      if (V) { window._casoraHomeLightC = { cfg: cfg, v: v }; return v; }
    }
    if (window.casoraPhoneRoom && window.casoraPhoneRoom.home) return window._casoraHomeLightVarsOf(window.casoraPhoneRoom.home());
  } catch (e) { /* no Home badge known: the tile keeps its own */ }
  return null;
};
/* What a light tile, light badge or light popup stands for (review 2, E08/fam-09/DH-16): one derivation for the
   tile's state, the badge's count, the popup's status line and the Studio preview, so all count the same. Moved out
   of the light popup (casora_popup_light lpc_init, _casoraLPC). entity: the card's entity (a light, or the badge
   row's helper), variables: the card's variables. Result { variables (with the badge's lights resolved), pgOff,
   groupId, autoIdx (room to preselect), topLevelIds, hasRooms, rooms ([{ name, lights }] or null), roomsAuto,
   lightIds (every lamp), expand }. */
window._casoraLightScope = function (entity, states, hass, vars) {
  var S = states || {};
  var variables = vars || {};
  var isArr = Array.isArray;
  var membersOf = function (x) { var a = S[x] && S[x].attributes; return a && isArr(a.entity_id) ? a.entity_id : null; };
  /* base's keys as getters (read from base only when asked), extra's as plain values on top; assigning a key turns
     it into a plain value. */
  var lazyOver = function (base, extra) {
    var o = {};
    var put = function (k, v) { Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true }); };
    Object.keys(base || {}).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(extra, k)) return;
      Object.defineProperty(o, k, { enumerable: true, configurable: true,
        get: function () { return base[k]; }, set: function (v) { put(k, v); } });
    });
    Object.keys(extra).forEach(function (k) { put(k, extra[k]); });
    return o;
  };
  var eid = entity && entity.entity_id;
  /* The house tile is Home's light badge (_casoraHomeLightVarsOf): it takes the badge's variables and goes the badge's
     way below. Not once the badge's way resolved the rooms (house_rooms, the popup it opened), and not for a tile whose
     own list was picked by hand (lights without light_rooms_auto). */
  /* d05-02 (owner, 26.11.2026): a tile on the house's HA group (Home's light badge's light_group_entity) is the house
     tile too, also without house: true (a group picked as one light: „Beleuchtung 4 an“ under the badge's „1 an“). */
  var houseEid = typeof eid === 'string' && eid.indexOf('light.') === 0;
  if ((variables.house === true || (houseEid && !variables.popup_group && !variables.group_entity)) && !isArr(variables.house_rooms)
      && !(isArr(variables.lights) && variables.lights.length > 0 && variables.light_rooms_auto !== true)) {
    var hv = window._casoraHomeLightVars ? window._casoraHomeLightVars() : null;
    if (hv && variables.house !== true && hv.light_group_entity !== eid) hv = null;
    if (hv) {
      /* Lazily: button-card's variables are a proxy that evaluates each one on read, and the tile's active_override
         calls back in here (a loop the card shows as an error). The popup goes on with these variables, so the
         opener's other keys stay, read only when asked. */
      variables = lazyOver(variables, Object.assign({}, hv, { lights: [], popup_group: null, group_entity: null }));
      eid = null;
    }
  }
  /* Collective badge „Beleuchtung“: its entity is the helper input_select, never a light - the lights are in the
     badge's variables. */
  // No entity at all (a badge rendered without its helper) counts the same way.
  if ((!eid || String(eid).indexOf('light.') !== 0) && !variables.popup_group && !variables.group_entity
      && !(isArr(variables.lights) && variables.lights.length > 0)) {
    var own = [variables.light_group_entity];
    for (var i = 1; i <= 10; i++) own.push(variables['entity_' + i]);
    own = own.filter(function (x, k, a) { return typeof x === 'string' && x.indexOf('light.') === 0 && a.indexOf(x) === k; });
    var vx = {};
    // Home badge without an HA group (light_rooms_auto, 24.10.2026): the rooms' lights, live from the dashboard.
    var hl0 = variables.light_rooms_auto === true && window._casoraHouseLights ? window._casoraHouseLights(hass) : null;
    // #80: lamps picked in the badge win over its HA group; the group alone still shows the whole group.
    var picked = own.filter(function (x) { return x !== variables.light_group_entity; });
    if (hl0 && hl0.ids.length) { vx.popup_group = hl0.ids[0]; vx.lights = hl0.ids; vx.house = true; vx.house_rooms = hl0.rooms; }
    // Picked room groups: the house view of just those rooms. Single lamps among them are a room of their own.
    else if (picked.length > 1 && picked.some(function (x) { return isArr(membersOf(x)); })) {
      var mm = function (x) { return (membersOf(x) || []).filter(function (y) { return typeof y === 'string' && S[y]; }); };
      var pr = picked.filter(function (x) { return S[x]; }).map(function (x) {
        return { name: String((window.casoraEntityName ? window.casoraEntityName.of(null, x, (S[x].attributes || {}).friendly_name) : (S[x].attributes || {}).friendly_name) || x), rid: x, lights: mm(x).length ? mm(x) : [x] };
      });
      var pids = pr.reduce(function (acc, r) { return acc.concat(r.lights.filter(function (y) { return acc.indexOf(y) < 0; })); }, []);
      if (pids.length) { vx.popup_group = pids[0]; vx.lights = pids; vx.house = true; vx.house_rooms = pr; }
    }
    else if (picked.length > 1) { vx.popup_group = picked[0]; vx.lights = picked; }
    else if (picked.length === 1) vx.popup_group = picked[0];
    else if (variables.light_group_entity && String(variables.light_group_entity).indexOf('light.') === 0) vx.popup_group = variables.light_group_entity;
    else if (own.length === 1) vx.popup_group = own[0];
    else if (own.length > 1) { vx.popup_group = own[0]; vx.lights = own; }
    variables = lazyOver(variables, vx);
  }
  var pgVar = variables.popup_group || variables.group_entity || null;
  var pgOff = pgVar === 'none';
  var groupId = (pgOff ? eid : (pgVar || eid)) || null;
  var autoIdx = -1;
  /* A light group inside a room (ceiling spots: the room's group holds the spots' group) is one light of that room,
     put there on purpose (owner, 01.11.2026): its row and its own tile open it like a lamp – one dial for the group,
     the room's lights beside it – never split into its members. A room group in the house stays a scope. Room = a
     group holding it (also as its only member) whose lights sit in one area (without areas: one with fewer than two
     sub-groups). */
  var unit = false;
  if (eid && eid === groupId && isArr(membersOf(eid)) && !pgVar && !(isArr(variables.lights) && variables.lights.length > 0)
      && variables.house !== true && variables.light_rooms_auto !== true) {
    var E0 = (hass && hass.entities) || {}, D0 = (hass && hass.devices) || {};
    var area0 = function (x) { var e = E0[x] || {}; return e.area_id || (e.device_id && D0[e.device_id] && D0[e.device_id].area_id) || null; };
    var flat = function (x, seen) {
      seen = seen || {}; if (seen[x]) return []; seen[x] = 1;
      var m = membersOf(x); if (!isArr(m)) return [x];
      return m.reduce(function (acc, y) { return acc.concat(flat(y, seen)); }, []);
    };
    for (var pid in S) {
      if (pid.indexOf('light.') !== 0 || pid === eid) continue;
      var pm = membersOf(pid);
      if (!isArr(pm) || pm.indexOf(eid) < 0) continue;
      var areas = {}, nA = 0;
      flat(pid).forEach(function (x) { var a = area0(x); if (a && !areas[a]) { areas[a] = 1; nA++; } });
      var subs = pm.filter(function (x) { return isArr(membersOf(x)); }).length;
      if (nA ? nA === 1 : subs < 2) { unit = true; break; }
    }
  }
  if (!unit && !pgOff && groupId && variables.group_rooms === true && !(isArr(variables.lights) && variables.lights.length > 0)) {
    var m0 = membersOf(groupId);
    // Only a room group climbs to the house above it. A single lamp stays itself: it climbed into its room when the
    // room group's first member was a sub-group, and a lamp row opened the room's popup again (01.11.2026).
    if (isArr(m0) && !isArr(membersOf(m0[0]))) {
      var from = groupId;
      for (var sid in S) {
        if (sid.indexOf('light.') !== 0 || sid === from) continue;
        var ms = membersOf(sid);
        if (isArr(ms) && ms.indexOf(from) > -1 && ms.length > 1 && isArr(membersOf(ms[0]))) { groupId = sid; autoIdx = ms.indexOf(from); break; }
      }
    }
  }
  var expand = function (x) { return window.casoraLightLamps(x, S); };
  var topLevelIds = membersOf(groupId) || [];
  // Rooms only when at least two members are groups themselves (27.10.2026).
  var hasRooms = !unit && variables.group_rooms === true && topLevelIds.length > 1
    && topLevelIds.filter(function (x) { return isArr(membersOf(x)); }).length > 1;
  var reg = (hass && hass.entities) || {};
  var areaName = function (x) {
    var re = reg[x] || (reg.get && reg.get(x)) || null;
    if (!re) return null;
    var aid = re.area_id || (re.device_id && hass.devices && hass.devices[re.device_id] ? hass.devices[re.device_id].area_id : null);
    return aid ? ((hass.areas && hass.areas[aid] && hass.areas[aid].name) || null) : null;
  };
  var toTitle = function (s) { return s.replace(/_/g, ' ').replace(/\w\S*/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }); };
  var rooms = hasRooms ? topLevelIds.map(function (rid) {
    var ex = (membersOf(rid) || []).filter(function (x) { return S[x]; });
    return {
      name: (window._casoraRoomOf ? window._casoraRoomOf(rid) : null) || areaName(rid)
        || (S[rid] && S[rid].attributes && (window.casoraEntityName ? window.casoraEntityName.of(null, rid, S[rid].attributes.friendly_name) : S[rid].attributes.friendly_name)) || toTitle(String(rid).split('.').pop()),
      // Members that do not exist are no nameless „Aus“ row; without any, the room group is the one row.
      lights: ex.length ? ex : (S[rid] ? [rid] : [])
    };
  }) : null;
  /* The house without an HA group over its rooms (light_rooms_auto, or a house tile whose group does not hold its
     list): the rooms' light badges of the dashboard (_casoraHouseLights), as if it were a group of room groups. */
  var roomsAuto = false;
  var houseGrp = (function () {
    if (!topLevelIds.length) return false;
    var l = isArr(variables.lights) ? variables.lights.filter(function (x) { return S[x]; }) : [];
    if (!l.length) return true;
    var all = expand(groupId);
    return l.every(function (x) { return x === groupId || topLevelIds.indexOf(x) > -1 || all.indexOf(x) > -1; });
  })();
  if (!rooms && !unit && !pgOff && (variables.light_rooms_auto === true || (variables.house === true && !houseGrp))
      && variables.group_rooms !== false && window._casoraHouseLights) {
    var hl = isArr(variables.house_rooms) ? { rooms: variables.house_rooms } : window._casoraHouseLights(hass || { states: S });
    var hr = (hl.rooms || []).map(function (r) {
      return { name: r.name, rid: r.rid && S[r.rid] ? r.rid : null, lights: (r.lights || []).filter(function (x) { return S[x]; }) };
    }).filter(function (r) { return r.lights.length; });
    /* A list picked by hand (lights without light_rooms_auto, #206): its lamps that no room's badge holds count and
       are listed too - under the dashboard room they stand in (a tile there, else their HA area), else as a room
       named after their area, else as a room of their own (like a single lamp picked on the badge). A lamp HA does
       not know never counts. The setup's list (light_rooms_auto) stays out: that house follows the rooms. */
    if (hr.length > 1 && !isArr(variables.house_rooms) && variables.light_rooms_auto !== true && isArr(variables.lights)) {
      var held = {};
      hr.forEach(function (r) { r.lights.forEach(function (x) { held[x] = 1; }); });
      var key = function (n) { return String(n || '').trim().toLowerCase(); };
      // A listed group stands for its lamps (expand), as everywhere in the count.
      var rest = [];
      variables.lights.forEach(function (g) { if (typeof g === 'string') expand(g).forEach(function (x) { rest.push(x); }); });
      rest.forEach(function (x) {
        if (!S[x] || held[x]) return;
        held[x] = 1;
        var names = [window._casoraRoomOf ? window._casoraRoomOf(x) : null, areaName(x)].filter(Boolean);
        var at = null;
        names.forEach(function (n) { if (!at) at = hr.filter(function (r) { return key(r.name) === key(n); })[0] || null; });
        if (at) at.lights.push(x);
        else hr.push({ name: names[names.length - 1] || String((window.casoraEntityName ? window.casoraEntityName.of(null, x, (S[x].attributes || {}).friendly_name) : (S[x].attributes || {}).friendly_name) || x), rid: null, lights: [x] });
      });
    }
    if (hr.length > 1) { rooms = hr; topLevelIds = hr.map(function (r) { return r.rid; }); roomsAuto = true; }
  }
  var lightIds = unit ? [eid] : roomsAuto ? [].concat.apply([], rooms.map(function (r) { return r.lights; }))
    : (isArr(variables.lights) && variables.lights.length > 0) ? variables.lights.filter(function (x) { return S[x]; })
    : rooms ? [].concat.apply([], rooms.map(function (r) { return r.lights; })) : (groupId ? expand(groupId) : []);
  // A group without existing members is itself the one row.
  if (!lightIds.length && groupId && S[groupId] && String(groupId).indexOf('light.') === 0) lightIds.push(groupId);
  return { variables: variables, unit: unit, pgOff: pgOff, groupId: groupId, autoIdx: autoIdx, topLevelIds: topLevelIds, hasRooms: hasRooms,
    rooms: rooms, roomsAuto: roomsAuto, lightIds: lightIds, expand: expand, areaName: areaName, toTitle: toTitle };
};
/* The lamps behind an id (GLOSSARY „Lamp“): groups in it resolved, only known `light.` entities; a group whose members
   do not exist is itself the one lamp. One rule for the light scope above and the hold menu. */
window.casoraLightLamps = function (id, states) {
  var S = states || {}, seen = {};
  var go = function (x) {
    if (!x || seen[x]) return [];
    seen[x] = 1;
    if (!S[x]) return [];
    var ms = S[x].attributes && S[x].attributes.entity_id;
    if (Array.isArray(ms)) {
      var r = [];
      ms.forEach(function (m) { go(m).forEach(function (y) { r.push(y); }); });
      return r.length ? r : (String(x).indexOf('light.') === 0 ? [x] : []);
    }
    return String(x).indexOf('light.') === 0 ? [x] : [];
  };
  return go(id);
};
/* The count every light surface shows (badge, tile, popup status line, Studio preview), from _casoraLightScope:
   always lamps – for a room, a room group with sub-groups and the whole house alike (owner, 01.11.2026: rooms were
   counted for houses and groups of rooms, and a room's own badge counted its sub-groups as rooms). { kind: 'lamps', on, tot }. */
/* The lamps behind that count (also what „Tap on badges: Switch“ switches, casoraLightBadgeCall). */
window._casoraLightTallyIds = function (entity, states, hass, vars) {
  var S = states || {};
  var sc = window._casoraLightScope(entity, S, hass, vars);
  /* group_rooms climbs from a room to the house group above it (autoIdx: the popup preselects the room); the count
     stays the room's own lamps (detail round #2: the bathroom chip said „3 An“ – the house's – while its one lamp was off). */
  var own = sc.autoIdx > -1 && sc.topLevelIds[sc.autoIdx] ? sc.expand(sc.topLevelIds[sc.autoIdx]) : null;
  /* A room's tile whose popup opens the house group (entity: the room group, popup_group: the house): the room's
     lamps, like the room's badge (prod 01.11.2026: badge „Aus“, tile „1 An“ for a lamp in another room). Only a group
     that is a member of the popup's group; a single lamp standing for a house group (#30) keeps the house. */
  var eid = entity && entity.entity_id;
  if (!own && eid && eid !== sc.groupId && String(eid).indexOf('light.') === 0 && sc.topLevelIds.indexOf(eid) > -1
      && S[eid] && S[eid].attributes && Array.isArray(S[eid].attributes.entity_id)) own = sc.expand(eid);
  return (own && own.length ? own : sc.lightIds).filter(function (x, i, a) { return S[x] && a.indexOf(x) === i; });
};
window.casoraLightTally = function (entity, states, hass, vars) {
  var S = states || {};
  var ids = window._casoraLightTallyIds(entity, S, hass, vars);
  /* dead: lamps HA cannot reach (unavailable/unknown) – not "off" (Prüfrunde u10-06). */
  var t = { kind: 'lamps', tot: ids.length, on: ids.filter(function (x) { return S[x].state === 'on'; }).length };
  var dead = ids.filter(function (x) { return S[x].state === 'unavailable' || S[x].state === 'unknown'; }).length;
  if (dead) t.dead = dead;
  return t;
};
/* Issue 119, „Tap on badges: Switch“ (Studio › Controls › Tiles, badge_tap): what a tap on the light badge switches – the
   lamps it counts (_casoraLightTallyIds, as casoraLightTally). Its HA group alone (no picked lamps, not the rooms):
   casora.light_smart_toggle on the group, which brings back the lamps that were on; otherwise all off when one is on,
   else all on. Returns { service, data } for the badge's call-service, or null (nothing to switch). */
window.casoraLightBadgeCall = function (entity, states, hass, vars) {
  var S = states || {};
  var V = vars || {};
  var eid = entity && entity.entity_id;
  if (eid && String(eid).indexOf('light.') === 0 && S[eid]) return { service: 'casora.light_smart_toggle', data: { light_entity: eid } };
  var g = V.light_group_entity;
  var picked = false;
  for (var i = 1; i <= 10; i++) if (V['entity_' + i] && V['entity_' + i] !== g) picked = true;
  if (typeof g === 'string' && g.indexOf('light.') === 0 && S[g] && !picked && V.light_rooms_auto !== true) {
    return { service: 'casora.light_smart_toggle', data: { light_entity: g } };
  }
  // The lamps the badge counts (a room's badge: the room's own, never the house group its popup climbs to).
  return window._casoraLampsCall(window._casoraLightTallyIds ? window._casoraLightTallyIds(entity, S, hass, V) : [], S);
};
/* Switch a set of lamps as one: all off when one is on, else all on. Lamps HA cannot reach stay in the call (HA skips
   them) and never count as on. { service, data }, or null without a lamp. */
window._casoraLampsCall = function (lamps, states) {
  var S = states || {};
  var ids = (lamps || []).filter(function (x) { return typeof x === 'string' && x.indexOf('light.') === 0 && S[x]; });
  if (!ids.length) return null;
  var on = ids.some(function (x) { return S[x].state === 'on'; });
  return { service: on ? 'light.turn_off' : 'light.turn_on', data: { entity_id: ids } };
};
/* Icon tap and switch of a light tile (casora_light). A tile with its own list of two or more lamps (variables.lights)
   switches the lamps it counts like the light badge (owner, 07.12.2026: with only its first lamp switched, a tile whose
   first lamp was unavailable did nothing on tap). One lamp, no list or an HA group as the tile's entity:
   casora.light_smart_toggle on the entity, as before. on: what the switch shows (any counted lamp on; null: the entity). */
window.casoraLightTileCall = function (entity, states, hass, vars) {
  var S = states || {};
  var V = vars || {};
  var eid = (entity && entity.entity_id) || '';
  var own = S[eid] && S[eid].attributes && Array.isArray(S[eid].attributes.entity_id);
  var c = !own && Array.isArray(V.lights) && V.lights.length > 1
    ? window._casoraLampsCall(window._casoraLightTallyIds(entity, S, hass, V), S) : null;
  if (c) return { service: c.service, data: c.data, on: c.service === 'light.turn_off' };
  return { service: 'casora.light_smart_toggle', data: { light_entity: eid }, on: null };
};
/* How many lamp chips the collective badge's sub-row shows – as the chips of casora_room's badges_lights (and the phone
   room page's room_sub_lights, derived from it): with light_rooms_auto the rooms' groups or lamps of the house, a lone
   group (no second slot) its members, else the picked lamps; at most 10. vars are the badge's (entity_1 …). */
window.casoraLightBadgeRowCount = function (states, hass, vars) {
  var V = vars || {};
  var S = (hass && hass.states) || states || {};
  var n;
  var subs = V.light_rooms_auto === true && window._casoraHouseLights ? window._casoraHouseLights(hass).subs : null;
  if (subs) n = subs.filter(Boolean).length;
  else {
    var g = V.entity_1 || V.light_group_entity;
    var m = g && S[g] && S[g].attributes ? S[g].attributes.entity_id : null;
    if (Array.isArray(m) && m.length > 0 && !V.entity_2) n = m.filter(Boolean).length;
    else { n = 0; for (var i = 1; i <= 10; i++) if (V['entity_' + i]) n++; }
  }
  return Math.min(n, 10);
};
/* Issue 119, second round (owner, „Variante 1“, 04.11.2026): what a tap on the collective light badge switches. Only in
   „Tap on badges: Switch“ and only without a sub-row of lamps (one lamp): with two or more the tap opens that row as by
   default (otherwise the single lamps were out of reach; all of them switch in the popup, „Alle an/aus“). Returns
   casoraLightBadgeCall's { service, data }, or null for the badge's default tap. */
window.casoraLightBadgeTapCall = function (entity, states, hass, vars) {
  if (!(window.casoraBadgeTapToggle && window.casoraBadgeTapToggle())) return null;
  if (window.casoraLightBadgeRowCount(states, hass, vars) > 1) return null;
  return window.casoraLightBadgeCall(entity, states, hass, vars);
};
/* The same question asked from the phone's badge rows (Home: casora_mobile_filter_badges, room page: rooms_row of
   casora_mobile_sensor_chips). There the badge's tap_action is a template of the row's card, so it sees the row card's
   variables (light_entity_1 …, light_group_entity), not the badge's own (entity_1 …); src are those, auto the badge's
   light_rooms_auto. True: the tap switches (no sub-row of lamps), false: the badge's default tap. */
window.casoraLightBadgeTapFrom = function (states, hass, src, auto) {
  var s = src || {};
  var V = { light_group_entity: s.light_group_entity || null, light_rooms_auto: auto === true };
  for (var i = 1; i <= 10; i++) V['entity_' + i] = s['light_entity_' + i] || null;
  return !!window.casoraLightBadgeTapCall(null, states, hass, V);
};
/* The words for a tally (German, the dashboard translates): „Aus“/„An“ for one lamp, „Alle aus“/„Alle an“, else
   „2 an“ – a count in small letters (owner, 01.11.2026; wortliste §2). */
/* Lamps offline (t.dead, Prüfrunde u10-06): all of them „Offline“; else the reachable ones' words plus „· 1 offline“
   („Aus · 1 offline“, „2 aus · 1 offline“, „1 an · 1 offline“) – never „Alle aus“ while one lamp's state is unknown. */
window.casoraLightTallyText = function (t) {
  if (!t || !t.tot) return 'Aus';
  if (t.dead > 0) {
    var live = t.tot - t.dead;
    if (live <= 0) return 'Offline';
    var base = t.on ? (live === 1 ? 'An' : t.on + ' an') : (live === 1 ? 'Aus' : live + ' aus');
    return base + ' · ' + t.dead + ' offline';
  }
  if (t.tot === 1) return t.on ? 'An' : 'Aus';
  if (!t.on) return 'Alle aus';
  if (t.on === t.tot) return 'Alle an';
  return t.on + ' an';
};
/* The room temperature a thermostat stands in (review 2, E09: Klima badge 23°, thermostat 21,7 °C): the temperature
   sensors of the room whose header (casora_room) lists this climate entity – the ones its Klima badge reads – as their
   mean, null without any. Tile and popup show the room's reading, like the badge; the thermostat's own sensor only
   where the room has none. rooms: [{ vars }] (default: the open dashboard's rooms, on the phone the desktop rooms). */
window.casoraRoomTempOf = function (climateId, states, rooms) {
  var S = states || {};
  var ids = window.casoraRoomTempIds(climateId, S, rooms);
  var vals = ids.map(function (x) { return parseFloat(S[x].state); });
  return vals.length ? Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length * 10) / 10 : null;
};
/* The sensors behind casoraRoomTempOf: the readable temp_sensor_N of the first room whose header lists the climate
   entity, the overview ({ home: true }) only when no other room does ([] without one). */
window.casoraRoomTempIds = function (climateId, states, rooms) {
  var S = states || {};
  if (typeof climateId !== 'string' || !climateId) return [];
  try {
    /* The Studio's preview hands in the rooms being edited (casora-panel-types.js, casoraTileState). */
    if (!rooms && typeof window._casoraRoomTempSource === 'function') rooms = window._casoraRoomTempSource();
    if (!rooms) {
      var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
      var C = window._casoraRoomTempC;
      if (C && C.cfg === cfg && cfg) rooms = C.rooms;
      else {
        rooms = [];
        if (cfg && Array.isArray(cfg.views)) {
          // The overview (path home, else the first view) lists every thermostat of the house (review 2026-11-26 u05-01).
          var hv = cfg.views.filter(function (v) { return v && v.path === 'home'; })[0] || cfg.views[0];
          cfg.views.forEach(function (v) {
            (function find(x, d) {
              if (!x || typeof x !== 'object' || d > 6) return;
              if (Array.isArray(x)) { x.forEach(function (y) { find(y, d + 1); }); return; }
              if ([].concat(x.template || []).indexOf('casora_room') > -1 && x.variables) { rooms.push({ vars: x.variables, home: v === hv }); return; }
              find(x.cards, d + 1);
            })(v && v.cards, 0);
          });
        }
        if (cfg && rooms.length) window._casoraRoomTempC = { cfg: cfg, rooms: rooms };
        if (!rooms.length && window.casoraPhoneRoom && window.casoraPhoneRoom.rooms) rooms = window.casoraPhoneRoom.rooms() || [];
      }
    }
    /* The rooms in their own order, the overview last: it reads its house sensor, a room listing the thermostat too
       knows where it stands (review 2026-11-26 u05-01: the bath thermostat showed the house mean). */
    var order = rooms.filter(function (r) { return !(r && r.home); }).concat(rooms.filter(function (r) { return r && r.home; }));
    for (var i = 0; i < order.length; i++) {
      var V = (order[i] && order[i].vars) || {};
      var mine = false;
      for (var k in V) if (/^climate_entity_\d+$/.test(k) && V[k] === climateId) { mine = true; break; }
      if (!mine) continue;
      var ids = [];
      for (var j = 1; j <= 10; j++) {
        var st = S[V['temp_sensor_' + j]];
        var n = st ? parseFloat(st.state) : NaN;
        if (isFinite(n)) ids.push(V['temp_sensor_' + j]);
      }
      if (ids.length) return ids;
    }
  } catch (e) { /* no room reading */ }
  return [];
};
/* What a thermostat's Verlauf (popup chart, tile sparkline) draws: the reading its „Jetzt“ shows on tile and dial
   (F.curTemp) – the tile's sensor, else the room's one sensor (casoraRoomTempIds), else the thermostat's
   current_temperature (also for a tile sensor HA does not know). Several room sensors are a mean no single history
   draws: there the thermostat's own. { entity, attribute } (attribute only for the thermostat). */
window.casoraThermoHistoryOf = function (climateId, sensor, states) {
  var S = states || {};
  var own = { entity: climateId, attribute: 'current_temperature' };
  if (sensor) return S[sensor] ? { entity: sensor, attribute: null } : own;
  var rs = window.casoraRoomTempIds ? window.casoraRoomTempIds(climateId, S) : [];
  return rs.length === 1 ? { entity: rs[0], attribute: null } : own;
};
/* The target a thermostat that is off switches on at (blueprint v2, stage 2): the last target it had while on (remembered
   per page in window._casoraThermoLast, also from the tile), else its own target above the minimum, else 20 °C (68 °F) –
   not the device's frost guard of 5 °C. Reading it while the thermostat is on remembers that target. */
window.casoraThermoOnTarget = function (entity) {
  var a = (entity && entity.attributes) || {}, id = entity && entity.entity_id;
  var num = function (v) { var n = parseFloat(v); return isNaN(n) ? null : n; };
  var target = num(a.temperature), tMin = num(a.min_temp);
  var isF = window.casoraTempUnit() === '°F';
  if (tMin == null) tMin = isF ? 41 : 5;
  var last = window._casoraThermoLast || (window._casoraThermoLast = {});
  if (id && entity.state !== 'off' && entity.state !== 'unavailable' && entity.state !== 'unknown' && target != null) last[id] = target;
  return id && last[id] != null ? last[id] : (target != null && target > tMin ? target : isF ? 68 : 20);
};
/* Home Assistant's temperature unit ('°C' or '°F'): climate entities report every temperature in it (#461). */
window.casoraTempUnit = function () {
  var ha = typeof document !== 'undefined' && document.querySelector ? document.querySelector('home-assistant') : null;
  var us = ha && ha.hass && ha.hass.config && ha.hass.config.unit_system;
  return (us && us.temperature) || '°C';
};
/* What the thermostat tile's switch (and its icon tap) sends, { service, data } (test round 26.11.2026 u05-02: the switch
   set „Heizen“ at the frost guard's 5 °C, the popup's dial promised „Einschalten auf 20,0 °C“). On: any mode but off
   switches off. Off: the helper's mode where the device knows it, else heat, else its first mode; heating a single
   thermostat with a target goes on at casoraThermoOnTarget like the dial's first +. */
window.casoraThermoToggle = function (entity, states) {
  var st = entity && entity.state, id = entity && entity.entity_id, a = (entity && entity.attributes) || {};
  var onT = window.casoraThermoOnTarget(entity);   // also remembers the target while on (the tile renders this)
  if (st && ['off', 'unavailable', 'unknown'].indexOf(st) < 0) return { service: 'climate.set_hvac_mode', data: { entity_id: id, hvac_mode: 'off' } };
  var modes = (a.hvac_modes || []).filter(function (m) { return m !== 'off'; });
  var hs = (states || {})['input_select.casora_thermostat_mode'];
  var want = (hs && hs.state) || 'heat';
  var mode = !modes.length || modes.indexOf(want) > -1 ? want : modes.indexOf('heat') > -1 ? 'heat' : modes[0];
  var mem = a.member_entities || a.entity_id;
  var grp = Array.isArray(mem) && mem.length > 1;
  var hasTarget = a.temperature != null || (Number(a.supported_features) & 1) === 1;
  if (st === 'off' && mode === 'heat' && modes.indexOf('heat') > -1 && !grp && hasTarget) {
    return { service: 'climate.set_temperature', data: { entity_id: id, temperature: onT, hvac_mode: 'heat' } };
  }
  return { service: 'climate.set_hvac_mode', data: { entity_id: id, hvac_mode: mode } };
};
/* A fan's or air purifier's three levels, as the popup and the hold menu set them (33/66/100 %: HA's bounds for three
   speeds, percentage_to_ordered_list_item / ceil(percentage_to_ranged_value); 67 % is speed 3 there), and the level a
   percentage stands at, 67 % counting as 2 for devices that report their level 2 so (test round 26.11.2026
   u05-03/u05-08: the popup marked 67 % as level 3). null without a percentage. */
window.CASORA_FAN_LEVELS = [33, 66, 100];
window.casoraFanLevel = function (pct) {
  var n = parseFloat(pct);
  if (pct == null || isNaN(n)) return null;
  return n <= 33 ? 1 : n <= 67 ? 2 : 3;
};
window.casoraPopupTitle = function (card, variables, def, defaults) {
  var V = variables || {};
  var own = String(V.room_name || '').trim();
  if (own && own.indexOf('[[[') === 0) own = '';
  var typeDef = '';
  if (own && (own === def || [].concat(defaults || []).indexOf(own) > -1)) { typeDef = own; own = ''; }
  if (own && window._casoraRoomNames().indexOf(own) > -1) own = '';
  /* Umzug aus Hemma: room_name blieb der alte Raumname („Living Room“), die Ansicht heißt
     jetzt „Wohnzimmer“, ihr Pfad aber noch living-room – auch das ist ein Raum, kein Titel. */
  if (own) {
    var slug = own.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    var cfg = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    if (/^(home|zuhause)$/.test(slug) || (cfg && Array.isArray(cfg.views) && cfg.views.some(function (v) { return v && String(v.path || '') === slug; }))) own = '';
  }
  if (own) return own;
  // The hidden card of openViaCard carries the entity's name as a property, not in its config (HACS review 5); it
  // stands where that config's name stood, before the template's own default name.
  if (card && typeof card._casoraTitleHint === 'string' && card._casoraTitleHint) return card._casoraTitleHint;
  var n = String((card && card._config && card._config.name) || '').trim();
  if (n && n.indexOf('[[[') < 0) return n;
  /* Detail round #6: the title is the tile's name as the dashboard shows it („Abschäumer“, not „Universal-Kachel“) –
     a name template's result is only in the rendered card. */
  try {
    var nm = card && card.shadowRoot && card.shadowRoot.querySelector('#name');
    /* A badge's name holds its title and its state line („Schlösser“ + „Verriegelt“): only the title (r361). */
    var bt = nm && nm.querySelector ? nm.querySelector('.badge-title') : null;
    var shown = nm ? String((bt || nm).textContent || '').replace(/\s+/g, ' ').trim() : '';
    if (shown) return shown;
  } catch (e) { /* not rendered */ }
  return typeDef || def || '';
};
/* Kann die Kamera wirklich streamen? (30.09.2026) Manche melden STREAM in supported_features,
   liefern aber keinen Stream („does not support play stream service“) – das Video blieb schwarz.
   Nur HLS lässt sich vorab prüfen (camera/stream); WebRTC gilt als ok. Ergebnis 5 Min. gemerkt. */
window._casoraStreamOk = function (hass, id) {
  var c = window._casoraStreamCache || (window._casoraStreamCache = {});
  if (c[id] && Date.now() - c[id].t < 300000) return c[id].p;
  var p = !hass || !hass.callWS ? Promise.resolve(true) : hass.callWS({ type: 'camera/capabilities', entity_id: id }).then(function (r) {
    var t = (r && r.frontend_stream_types) || [];
    if (t.indexOf('web_rtc') > -1) return true;
    if (t.indexOf('hls') < 0) return false;
    return hass.callWS({ type: 'camera/stream', entity_id: id }).then(function () { return true; }, function () { return false; });
  }, function () { return true; });
  c[id] = { t: Date.now(), p: p };
  return p;
};
/* Liefert die Kamera überhaupt ein Bild? Nur noch als Antwort für das Popup (Hinweis statt leerer
   grauer Fläche), nicht mehr für „offline“ (05.10.2026): langsame Kameras (Reolink E1 Zoom: Standbild
   2–10 s, sonst bricht HA mit 500 ab) standen sonst immer wieder als offline da, obwohl sie liefen.
   Offline ist eine Kamera jetzt nur, wenn Home Assistant sie als nicht verfügbar meldet.
   _casoraCamDead bleibt als leere Liste für Karten, die es noch abfragen. */
window._casoraCamDead = {};
try { localStorage.removeItem('casora.camDead'); } catch (e) {}
window._casoraCamReachable = function (hass, id) {
  var c = window._casoraCamCache || (window._casoraCamCache = {});
  if (c[id] && Date.now() - c[id].t < 60000) return c[id].p;
  var st = hass && hass.states && hass.states[id];
  var pic = st && st.attributes && st.attributes.entity_picture;
  /* Ein einfarbiges Mini-Bild (wenige KB) ist der Platzhalter des Kamera-Dienstes, kein Bild. */
  var flat = function (blob) {
    if (!blob || blob.size > 6000 || typeof createImageBitmap !== 'function') return Promise.resolve(false);
    return createImageBitmap(blob).then(function (bm) {
      var cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
      var x = cv.getContext('2d'); x.drawImage(bm, 0, 0, 16, 16);
      var d = x.getImageData(0, 0, 16, 16).data, mn = 765, mx = 0;
      for (var i = 0; i < d.length; i += 4) { var v = d[i] + d[i + 1] + d[i + 2]; if (v < mn) mn = v; if (v > mx) mx = v; }
      return mx - mn < 4;
    }, function () { return false; });
  };
  var p = !pic ? Promise.resolve(false) : fetch(pic, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return false;
    return r.blob().then(function (b) { return flat(b).then(function (f) { return !f; }); });
  }, function () { return false; });
  c[id] = { t: Date.now(), p: p };
  return p;
};
window._casoraColGap = window._casoraColGap || function (keys) {
  var css = '';
  for (var b = 1; b < keys.length; b++) {
    for (var a = 0; a < b; a++) {
      css += ' #container > #' + keys[a] + ':not(:empty) ~ #' + keys[b] + ':not(:empty)';
      css += (a === b - 1 && b === keys.length - 1) ? '' : ',';
    }
  }
  css = css ? css.replace(/,$/, '') + ' { margin-top: 18px; }' : '';
  // Runde 2: Ein reines Etikett-Feld (…lbl) gehört zum folgenden Block – Weich setzt den
  // Abstand dort über --casora-col-lbl-gap auf 0 (das Etikett bringt seinen eigenen mit),
  // sonst stand z. B. der Schloss-Schalter 18 px tiefer als die Liste daneben.
  for (var i = 1; i < keys.length; i++) {
    if (/lbl$/.test(keys[i - 1])) css += ' #container > #' + keys[i - 1] + ':not(:empty) ~ #' + keys[i] + ':not(:empty) { margin-top: var(--casora-col-lbl-gap, 18px); }';
  }
  return css;
};
// Popup column: one button-card stacking fields. o = { entity, watch, field(k), style(k), gap?: px, extra?: css, rowGap?: css }.
window._casoraColumn = window._casoraColumn || function (keys, o) {
  var cf = {}, cs = {}, gap = window._casoraColGap(keys);
  keys.forEach(function (k) { cf[k] = o.field(k); cs[k] = o.style(k); });
  if (o.gap) gap = gap.replace('margin-top: 18px', 'margin-top: ' + o.gap + 'px');
  return {
    type: 'custom:button-card', entity: o.entity, triggers_update: o.watch, tap_action: { action: 'none' },
    show_icon: false, show_name: false, show_label: false, show_state: false,
    card_mod: { style: ':host { display: block; } ha-card { background: transparent !important; border: none !important;'
      + ' border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important;'
      + ' -webkit-backdrop-filter: none !important; padding: 0 !important; cursor: default !important; overflow: visible !important; }'
      + ' ha-card.disabled { pointer-events: auto !important; } ha-ripple { display: none !important; }'
      + ' #container { background: transparent !important; }' },
    extra_styles: gap + (o.extra || ''),
    styles: {
      card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0' }],
      grid: [{ 'grid-template-areas': keys.map(function (k) { return '"' + k + '"'; }).join(' ') }, { 'grid-template-columns': 'minmax(0, 1fr)' },
             { 'row-gap': o.rowGap || '0' }, { 'align-content': 'start' }],
      custom_fields: cs,
    },
    custom_fields: cf,
  };
};

// ═══════════════════════════════════════════════════════════════════════════
// Casora – lokale Erweiterung des Benachrichtigungscenters
// Post (Briefkasten), Müllabfuhr und NINA-Wetterwarnungen.
//
// Hängt sich über window.CASORA_NOTIFY_EXTENSIONS in die Notify-Engine aus
// casora-core.js ein, damit Upstream-Updates von casora-core.js diese Logik
// nicht überschreiben. Einstellungen per window.CASORA_NOTIFY_LOCAL
// überschreibbar (gleiche Schlüssel wie DEFAULTS).
// ═══════════════════════════════════════════════════════════════════════════
(function () {
  if (window._casoraNotifyLocal) return;
  window._casoraNotifyLocal = true;

  // Neutrale Standards. Persönliches (Zonen-Namen, Briefkasten, Akku-Ausnahmen,
  // Kombi-Kontakte, Geräte-Pflege …) kommt aus CASORA_SETTINGS.notify (Studio → „Persönliches“,
  // früher /config/www/casora/einstellungen.js bzw. window.CASORA_NOTIFY_LOCAL).
  var DEFAULTS = {
    zone_phrases: {},
    post: true,
    waste: true,
    warnings: true,
    mail: null,
    warn_prefix: 'binary_sensor.nina_warning_',
    waste_sensors: null,   // {entity_id: Name}; leer = Tonnen über den Finder (Waste Collection Schedule)
    waste_duty: null,      // Dienst-Sensor (on = man ist dran); leer = CASORA_SETTINGS.waste
    waste_from_hour: 16,   // "morgen"-Hinweis ab dieser Uhrzeit am Vortag
    waste_until_hour: 12,  // "heute"-Hinweis bis zu dieser Uhrzeit
    // Akku-Hinweise: diese Entitäten nie melden (Tablet, Stromspeicher, ...)
    battery_exclude: [],
    // Kombi-Sensor -> Einzelsensoren, die er zusammenfasst. Solange der
    // Kombi-Sensor existiert, erscheinen die Einzelsensoren nicht separat.
    contact_merged: {},
    // Geräte-Pflege: [Hinweis-Binärsensor, Geräte-Zustand, Name, Symbol]
    appliance_care: [],
  };

  // Akku-Zeile der Engine ohne ausgeschlossene Entitäten neu bilden (gleiche
  // Regeln: Sensor <= Schwelle bzw. Binärsensor "on", Haltezeit gegen Fehlsprünge).
  var _batHeld = {};
  function fixBattery(hass, rows, api, c) {
    // Dazu die allgemeinen Ausnahmen „Nicht melden“ (notify.exclude, 1.1.2).
    var ex = [].concat(c.battery_exclude || [], Array.isArray(c.exclude) ? c.exclude : []);
    var idx = -1;
    rows.forEach(function (r, i) { if (r && r.id === 'casora:battery') idx = i; });
    if (idx < 0) return rows;
    var S = hass.states;
    var lowPct = Number(window.CASORA_NOTIFY_BATTERY); if (!isFinite(lowPct)) lowPct = 20;
    var holdMin = Number(window.CASORA_NOTIFY_BATTERY_HOLD); if (!isFinite(holdMin)) holdMin = 30;
    var now = Date.now();
    var dcOf = function (st) { return String((st.attributes || {}).device_class || ''); };
    // Geräte mit echtem Prozent-Sensor: dessen Wert zählt, ein zusätzlicher
    // "Batterie schwach"-Binärsensor desselben Geräts wird ignoriert.
    var reg = hass.entities || {};
    var pctDev = {};
    Object.keys(S).forEach(function (id) {
      if (id.indexOf('sensor.') !== 0 || dcOf(S[id]) !== 'battery' || !isFinite(parseFloat(S[id].state))) return;
      var dv = reg[id] && reg[id].device_id; if (dv) pctDev[dv] = 1;
    });
    // Geräte, deren Problem schon die Pulse-Quelle meldet (casora-core.js): keine zweite Akku-Zeile.
    var pulseDev = rows[idx].pulseDevices || {};
    var low = [];
    Object.keys(S).forEach(function (id) {
      if (ex.indexOf(id) !== -1) return;
      var st = S[id], n = null, isLow = false;
      if (id.indexOf('sensor.') === 0 && dcOf(st) === 'battery') {
        // The same device's second battery sensor (Battery Notes, issue #136) is no second battery.
        if (window.casoraPopupHide && window.casoraPopupHide.batteryTwin && window.casoraPopupHide.batteryTwin(id, S, hass)) return;
        n = parseFloat(st.state); isLow = isFinite(n) && n <= lowPct; if (!isFinite(n)) n = null;
      }
      else if (id.indexOf('binary_sensor.') === 0 && dcOf(st) === 'battery') {
        var bd = reg[id] && reg[id].device_id;
        if (bd && pctDev[bd]) return;
        isLow = st.state === 'on';
      }
      else return;
      if (!isLow) { delete _batHeld[id]; return; }
      var since = Date.parse(st.last_changed || '') || now;
      if (!_batHeld[id] && now - since < holdMin * 60000) return;
      _batHeld[id] = 1;
      if (reg[id] && reg[id].device_id && pulseDev[reg[id].device_id]) return;
      low.push({ st: st, pct: n });
    });
    var out = rows.slice();
    if (!low.length) { out.splice(idx, 1); return out; }
    low.sort(function (a, b) { return (a.pct == null ? -1 : a.pct) - (b.pct == null ? -1 : b.pct); });
    var nm = function (st) { return (api && api.nameOf ? api.nameOf(st) : ((window.casoraEntityName ? window.casoraEntityName.of(null, st.entity_id, (st.attributes || {}).friendly_name) : (st.attributes || {}).friendly_name) || st.entity_id)); };
    var r = Object.assign({}, out[idx]);
    // Akku-Stufen (05.10.2026, window.casoraBattery): ≤ 10 % „fast leer“ und rot, sonst „schwach“ und orange.
    var crit = window.casoraBattery ? window.casoraBattery.CRIT : 10;
    var isCrit = function (x) { return x.pct != null && x.pct <= crit; };
    r.label = low.length === 1 ? nm(low[0].st).replace(/\s+Battery$/i, '') + (isCrit(low[0]) ? ' Akku fast leer' : ' Akku schwach') : low.length + ' Akkus schwach';
    r.value = low.length === 1 && low[0].pct != null ? Math.round(low[0].pct) + ' %' : null;
    r.tone = low.some(isCrit) ? 'bad' : 'warn';
    r.entity = low.length === 1 ? low[0].st.entity_id : null;
    // Stabiler Inhaltsschlüssel (casora-core settleSeen): Neustart macht den Eintrag nicht neu.
    r.seen = low.map(function (x) { return { k: x.st.entity_id, t: Date.parse(x.st.last_changed || '') }; });
    out[idx] = r;
    return out;
  }

  // ── Entries without their own popup target: find the matching Casora card ──
  // For entries without `opens` (alarm, robot vacuum, devices …) the engine opens
  // the native more-info. Here the dashboard card with this entity is looked up
  // instead (also behind conditional/auto-entities) and its 2.1 popup opened.
  // No card found -> the engine's behaviour stays.
  function findCardCfg(cfg, entityId) {
    var hit = null, badge = null;
    // A group tile naming this entity only as its first member is the group's (#37): opening it from a
    // row in that group's popup reopened the same popup.
    // A card with a tap action of its own (more-info, toggle …) replaces the template's Casora popup:
    // tapping it gives no popup, and a row fell back to the device page (light group tile with more-info).
    var ownTap = function (c) {
      var a = c.tap_action && c.tap_action.action;
      return typeof a === 'string' && a.indexOf('[[[') < 0 && a !== 'fire-dom-event';
    };
    var hasPopup = function (c) {
      var t = c && c.template;
      return !!(c && c.type === 'custom:button-card' && t && c.entity === entityId && !ownTap(c)
        && !(window._casoraStandsForGroup && window._casoraStandsForGroup(c, entityId)));
    };
    var isBadge = function (c) { return [].concat(c.template || []).some(function (n) { return /badge|chip/.test(String(n)); }); };
    (function walk(o) {
      if (hit || !o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(walk); return; }
      // A tile before a badge of the same entity (like tapping the tile, B-NOTI).
      if (hasPopup(o)) { if (!isBadge(o)) { hit = o; return; } if (!badge) badge = o; }
      // Also filter overlays (sections) and cards in custom_fields.
      ['cards', 'card', 'filter', 'include', 'options', 'sections'].forEach(function (k) { if (o[k]) walk(o[k]); });
      if (o.custom_fields && typeof o.custom_fields === 'object') walk(Object.keys(o.custom_fields).map(function (k) { return o.custom_fields[k]; }));
    })((cfg && cfg.views) || []);
    // A light badge opens its room's light popup, not the lamp (#37): without a tile the lamp popup
    // of the light template is the lamp's. Badges of other devices open the same popup as their tile.
    if (!hit && badge && String(entityId).indexOf('light.') === 0) return null;
    return hit || badge;
  }

  // popupOnly: never run the card's tap when it opens no popup (a tile that switches must not switch from here).
  function openViaCard(entityId, done, explicitCfg, noTile, checked, popupOnly) {
    var ha = document.querySelector('home-assistant');
    var h = ha && ha.hass;
    if (!h || !h.callWS || !window.casoraPopup) return done(false);
    // „Wer sieht das?“ (R-01): devices hidden for this user do not open from the bell or a
    // group popup - not even as the HA dialog (done(true), the caller does not fall back).
    if (!checked && window.casoraUserGuard) {
      return window.casoraUserGuard(entityId, function () { openViaCard(entityId, done, explicitCfg, noTile, true, popupOnly); },
        function () { done(true); });
    }
    // Bell = tile (B-NOTI): if the tile is on the dashboard, tap exactly that one - same popup,
    // same ring and header. Otherwise through the config as before.
    if (!explicitCfg && !noTile && window._casoraTapTile) {
      return window._casoraTapTile(entityId, function (ok) { if (ok) done(true); else openViaCard(entityId, done, null, true, true); });
    }
    var seg = (location.pathname || '').split('/').filter(Boolean);
    (window._casoraCfgOnce ? window._casoraCfgOnce(h, seg[0] || 'lovelace') : h.callWS({ type: 'lovelace/config', url_path: seg[0] || 'lovelace' })).then(function (cfg) {
      var found = explicitCfg || findCardCfg(cfg, entityId);
      var built = false;   // config built here for an entity without a tile (it used to carry the friendly_name)
      // No own card (alarm/lock often sit only as a badge in the room card): the domain's tile
      // template - the same popup as its tile instead of the HA dialog (B-NOTI).
      var tpl = !found && { lock: 'casora_lock', alarm_control_panel: 'casora_alarm', vacuum: 'casora_vacuum',
        cover: 'casora_cover', climate: 'casora_thermostat', media_player: 'casora_media', light: 'casora_light',
        person: 'casora_presence' }[String(entityId).split('.')[0]];
      // No name in the config: button-card would evaluate a friendly_name shaped "[[[ … ]]]" (HACS review 5); the
      // template shows the entity's own name.
      if (tpl && cfg && cfg.button_card_templates && cfg.button_card_templates[tpl] && h.states[entityId]) {
        found = { type: 'custom:button-card', template: tpl, entity: entityId };
        built = true;
      }
      if (!found) return done(false);
      // A caller's title (_title) goes to the element, never into the config.
      var hint = typeof found._title === 'string' ? found._title : '';
      if ('_title' in found) { found = Object.assign({}, found); delete found._title; }
      // The popup of a player row (noTile, popupOnly, no explicit config) takes the player's own icon and volume from the
      // Studio (Settings, media): the setting wins over the card's variables, as the Now Playing copies did. A copy of the
      // config, never the shared one; the values go through casoraNoEval, as any text that reaches a card config.
      if (noTile && popupOnly && !explicitCfg && found.entity) {
        var ps = ((window.CASORA_SETTINGS || {}).media || {}).players || {};
        ps = ps[found.entity] || {};
        var own = {};
        if (ps.icon) own.icon = window.casoraNoEval ? window.casoraNoEval(ps.icon) : ps.icon;
        if (ps.volume_entity) own.volume_entity = window.casoraNoEval ? window.casoraNoEval(ps.volume_entity) : ps.volume_entity;
        if (Object.keys(own).length) found = Object.assign({}, found, { variables: Object.assign({}, found.variables, own) });
      }
      var el = document.createElement('button-card');
      try { el.setConfig(JSON.parse(JSON.stringify(found))); } catch (e) { return done(false); }
      // Popup title as before (the name used to sit in the config): a property of the element, never evaluated.
      if (!hint && built) hint = String((window.casoraEntityName ? window.casoraEntityName.of(h, entityId, (h.states[entityId].attributes || {}).friendly_name) : (h.states[entityId].attributes || {}).friendly_name) || entityId);
      if (hint) el._casoraTitleHint = hint;
      el.hass = h;
      el.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(el);  // casora-window: none, an off-screen button-card, translated as a button-card
      setTimeout(function () {
        var settled = false;
        var fin = function (ok) {
          if (settled) return; settled = true;
          el.removeEventListener('hass-action', take, true);
          setTimeout(function () { if (el.parentNode) el.remove(); }, 1500);
          done(ok);
        };
        var take = function (ev) {
          var c = ev.detail && ev.detail.config;
          var act = c && c.tap_action;
          if (popupOnly) ev.stopPropagation();
          if (act && act.casora_popup && (!popupOnly || act.casora_popup.content)) {
            ev.stopPropagation();
            // As from the tile itself: the popup's gear leads to this tile. A device without a tile has no tile to lead to:
            // its gear goes to the settings, as for any popup without one (casoraPopupGear).
            if (popupOnly && found.entity && !built) act = { casora_popup: Object.assign({}, act.casora_popup, { _entity: found.entity }) };
            window.casoraPopup.open(Object.assign({}, act.casora_popup, { src: el }));
            return fin(true);
          }
          fin(false);
        };
        el.addEventListener('hass-action', take, true);
        try { el._handleAction({ detail: { action: 'tap' } }, { isIcon: false }); } catch (e) { return fin(false); }
        setTimeout(function () { fin(false); }, 500);
      }, 120);
    }).catch(function () { done(false); });
  }

  // ── Light group popup: tap on a single lamp -> 2.1 single-lamp popup ─────────
  // The light module fires ll-custom {casora_light_more_info} for it and otherwise
  // opens the native more-info. Subgroups stay with the module.
  window.addEventListener('ll-custom', function (e) {
    var d = (e.detail && e.detail.event_data) ? e.detail.event_data : (e.detail || {});
    var id = d && d.casora_light_more_info;
    if (!id || typeof id !== 'string' || id.indexOf('light.') !== 0) return;
    var h = document.querySelector('home-assistant');
    var st = h && h.hass && h.hass.states[id];
    if (!st || Array.isArray((st.attributes || {}).entity_id)) return;
    if (Date.now() - (window._casoraLastScrollTs || 0) < 400) return;
    e.stopPropagation();
    window._casoraSuppressDismiss = Date.now() + 600;
    openViaCard(id, function (ok) {
      if (!ok && window.casoraPopup) window.casoraPopup.moreInfo(id);
    }, { type: 'custom:button-card', template: 'casora_light', entity: id, variables: { icon: 'light' },
         _title: String((st.attributes && (window.casoraEntityName ? window.casoraEntityName.of(null, id, st.attributes.friendly_name) : st.attributes.friendly_name)) || id) });
  }, true);

  // ── Popup-Verlaufsdiagramme (Pflanzen, Luftreiniger, Batterien …) ─────────
  // Zeilen mit data-hp-metric="<entity>" schalten das eingebettete
  // casora-chart im offenen Casora-Popup um. Konfigurationen legen die
  // Popups in window._hpPlantCfg[entity] / _hpPlantMeta[entity] ab.
  (function () {
    window._hpPlantCfg = window._hpPlantCfg || {};
    window._hpPlantMeta = window._hpPlantMeta || {};
    var SPAN = { '2h': '2 Std.', '4h': '4 Std.', '24h': '24 Std.', '48h': '48 Std.', '7d': '7 Tage', '30d': '30 Tage' };
    var find = function (root, sel) {
      var out = [];
      (function walk(n) {
        if (!n || !n.querySelectorAll) return;
        n.querySelectorAll(sel).forEach(function (x) { out.push(x); });
        n.querySelectorAll('*').forEach(function (x) { if (x.shadowRoot) walk(x.shadowRoot); });
      })(root);
      return out;
    };
    /* Verlauf als casora-chart (1.2, statt apexcharts-card): Verlauf bis 48 h live, darüber Statistik. */
    // casoraNoEval (casora-core.js) when loaded, else the same guard: a text starting with "[[[" gets a zero-width space.
    var noEval = function (v) { return window.casoraNoEval ? window.casoraNoEval(v) : (typeof v === 'string' && /^\s*\[\[\[/.test(v) ? '\u200b' + v : v); };
    window._hpChartCfg = function (eid, label, span, color, height) {
      window._hpPlantMeta[eid] = [label, span, color];
      window._hpPlantCfg[eid] = { type: 'custom:casora-chart', kind: 'line', span: span, height: height || 150,
        series: [{ entity: eid, name: noEval(label), color: color }] };
      return window._hpPlantCfg[eid];
    };
    /* Glättung: gröbere Mittel. Fühler messen in kleinen Stufen, feine Mittel (15/30 min) ergaben
       Treppen und Ecken. dur optional, sonst nach Zeitraum. */
    window._hpSmooth = function (eid, dur) {
      var c = window._hpPlantCfg[eid];
      if (!c) return;
      var span = c.span;
      c.bucket = dur || (span === '4h' ? '15min' : span === '24h' || span === '48h' ? '1h' : span === '7d' ? '6h' : '1d');
    };
    /* Verbrauch pro Tag als Säulen aus der Langzeitstatistik (change je Tag) – heute voll, Ø-Linie. */
    window._hpBarCfg = function (key, eid, label, span, decimals) {
      window._hpPlantMeta[key] = [label, span, 'accent'];
      window._hpPlantCfg[key] = { type: 'custom:casora-chart', kind: 'bar', span: span, source: 'change', height: 150,
        series: [{ entity: eid, name: noEval(label), unit: 'kWh', decimals: decimals == null ? 1 : decimals }] };
      return window._hpPlantCfg[key];
    };
    window._hpChartTitle = function (eid) {
      var m = window._hpPlantMeta[eid];
      var t = m ? m[0] + ' · ' + (SPAN[m[1]] || m[1]) : '';
      return window.casoraTr ? window.casoraTr(t) : t;
    };
    var popRoot = function () {
      // The popup casora-core keeps (casoraPopup.shown: the dashboard's, or the Studio's preview): no walk through the
      // whole page (every 5 s while nothing was open it was ~13 000 querySelectorAll('*') a minute, Prüfung 2 DH-17).
      var el = window.casoraPopup && window.casoraPopup.shown;
      if (el) return el;
      if (window.casoraPopup) return null;
      var ha = document.querySelector('home-assistant');
      return find(ha && ha.shadowRoot ? ha.shadowRoot : document, 'casora-popup')[0] || null;
    };
    /* casora-chart misst seine Breite selbst (ResizeObserver) und zeichnet, sobald Platz da ist –
       kein Warten auf Breite und keine Parkplätze mehr. */
    var mount = function (slot, cfg) {
      customElements.whenDefined('casora-chart').then(function () {
        var ha = document.querySelector('home-assistant');
        var el = slot.firstElementChild;
        if (!el || el.localName !== 'casora-chart') {
          el = document.createElement('casora-chart');
          slot.textContent = '';
          slot.appendChild(el);
        }
        slot.setAttribute('data-casora-nodismiss', '');
        // A chart reads under the pointer: its card may have no tap action (button-card's ha-card „disabled“ sets
        // pointer-events none, which the slot inherited – the heating Verlauf did not react, owner 06.11.2026).
        slot.style.pointerEvents = 'auto';
        el.setConfig(cfg);
        el.hass = ha && ha.hass;
        clearInterval(slot._hpTick);
        slot._hpTick = setInterval(function () {
          if (!el.isConnected) { clearInterval(slot._hpTick); return; }
          el.hass = document.querySelector('home-assistant').hass;
        }, 60000);
      });
    };
    window._hpPlantShow = function (eid, row, noScroll) {
      var pop = popRoot();
      if (!pop || !window._hpPlantCfg[eid]) return false;
      var cfg = JSON.parse(JSON.stringify(window._hpPlantCfg[eid]));
      var slot = find(pop.shadowRoot, '.hp-chart-slot')[0];
      if (!slot) return false;
      mount(slot, cfg);
      // A chart head with „Details ›“ (blueprint v2, decision 3): only its title text changes, the link follows the reading.
      find(pop.shadowRoot, '.hp-ct').forEach(function (t) { var tt = t.querySelector('.hp-ct-t'); (tt || t).textContent = window._hpChartTitle(eid); });
      find(pop.shadowRoot, '.hp-det').forEach(function (d) { if (!/^hwd\d+:/.test(eid)) d.setAttribute('data-casora-mi', eid); });
      // A segment carrying a chart key (range switch, printer power, issue 130) is chosen like a row, as its own segment („on“).
      find(pop.shadowRoot, '[data-hp-metric]').forEach(function (r) {
        if (r.classList.contains('hui-sg')) r.classList.toggle('on', r.dataset.hpMetric === eid);
        else r.classList.toggle('hp-sel', r.dataset.hpMetric === eid);
      });
      // Only the dashboard's popup notes its choice: a pick in the Studio's preview (casoraPopup.shown) must not carry
      // over into a later dashboard popup (battery list, 08-weich-kompakt.js, reads _hpShown).
      if (!window.casoraPopup || pop === window.casoraPopup.element) window._hpShown = eid;
      if (window.casoraPopup && window.casoraPopup.current) window.casoraPopup.current._hpEid = eid;
      if (!noScroll) {
        var sc = pop.shadowRoot.querySelector('.content') || null;
        var head = find(pop.shadowRoot, '.hp-ct')[0] || slot;
        if (sc && head) {
          var hr = head.getBoundingClientRect(), sr = sc.getBoundingClientRect();
          if (hr.top < sr.top + 8 || slot.getBoundingClientRect().bottom > sr.bottom) {
            sc.scrollBy({ top: hr.top - sr.top - 12, behavior: 'smooth' });
          }
        }
      }
      return true;
    };
    // Erstes Diagramm einhängen, sobald der Platzhalter im Popup existiert.
    /* back (Energie-Popup): erneutes Tippen auf die gewählte Zeile schaltet zurück auf dieses Diagramm. */
    /* Nur der jüngste Aufruf sucht weiter: ein Popup ohne Platzhalter (z. B. Geräte im Casora-Look)
       hängte sonst bis zu 10 s später sein Diagramm samt Etikett ins nächste Popup (1.2.1). */
    var initSeq = 0;
    window._hpChartInit = function (eid, back) {
      var n = 0, me = ++initSeq;
      var tick = function () {
        if (me !== initSeq) return;
        if (window._hpPlantShow(eid, null, true)) { var pp = popRoot(); if (pp) pp._hpBack = back ? eid : null; return; }
        if (++n < 100) setTimeout(tick, 100);
      };
      setTimeout(tick, 60);
    };
    /* Popup v3 S6 (chart on the stage): the stage is a live card – when it draws anew (range switched, statistics
       came in) its slot is new and empty. Called from the stage's template with its card (this): mounts the chart
       again once the new slot is in the tree. */
    /* Popup v3 S5 (picture on the stage): a card (live picture, camera) in the stage's slot [data-casora-stage-card].
       The stage card watches nothing, so it is drawn once; the card is created into its slot and follows hass itself
       (every second while it is in the tree). Called from the stage's template with its card (this). */
    window._casoraStageCard = function (el, cfg) {
      setTimeout(function () {
        var slot = el && el.shadowRoot && el.shadowRoot.querySelector('[data-casora-stage-card]');
        if (!slot || slot._casoraCard || !cfg || !cfg.type) return;
        slot._casoraCard = true;
        var tag = String(cfg.type).indexOf('custom:') === 0 ? cfg.type.slice(7) : 'hui-' + cfg.type + '-card';
        var make = customElements.get(tag) ? Promise.resolve(document.createElement(tag))
          : (window.loadCardHelpers ? window.loadCardHelpers().then(function (h) { return h.createCardElement(cfg); }) : Promise.reject());
        make.then(function (card) {
          if (card.setConfig && !card._config) card.setConfig(cfg);
          var ha = document.querySelector('home-assistant');
          card.hass = ha && ha.hass;
          slot.appendChild(card);
          var tick = setInterval(function () {
            if (!card.isConnected) { clearInterval(tick); return; }
            var h = document.querySelector('home-assistant').hass;
            if (h && card.hass !== h) card.hass = h;
          }, 1000);
        }).catch(function () { slot._casoraCard = false; });
      }, 0);
    };
    // back (energy popup): tapping the chosen row again switches back to this chart, as before v3 (r90).
    window._hpStageChart = function (el, eid, back) {
      setTimeout(function () {
        var slot = el && el.shadowRoot && el.shadowRoot.querySelector('.hp-chart-slot');
        // Through _hpChartInit: it also stops an older pending mount (a popup opened before this page) taking the slot.
        if (slot && !slot.querySelector('casora-chart')) window._hpChartInit(eid, back);
      }, 0);
    };
    /* Popups with a chart and „Details ›“ (air purifier, fan, plant, batteries …): ‹ back from the reading's page
       reopens the popup's config, but its chart was only hung in when the tile was tapped – the card stayed empty.
       _hpPlantShow notes the chart on the open config; opening that config again mounts it once more if its slot is
       empty, with the reading that was chosen (the weather popup has its own way, _hwReopen, #68). */
    (function hookChartBack() {
      var P = window.casoraPopup;
      if (!P || !P.open || P._hpBackWrapped) return;
      var o = P.open;
      P.open = function (cfg) {
        var r = o.apply(this, arguments);
        var eid = cfg && cfg._hpEid;
        if (eid) {
          var n = 0;
          var tick = function () {
            var pop = popRoot();
            var slot = pop && find(pop.shadowRoot, '.hp-chart-slot')[0];
            if (slot) { if (!slot.querySelector('casora-chart')) window._hpChartInit(eid); return; }
            if (++n < 30) setTimeout(tick, 100);
          };
          setTimeout(tick, 120);
        }
        return r;
      };
      P._hpBackWrapped = true;
    })();
    /* Weather popup (#68): ‹ back reopens the popup with the content of its first opening, but chart and forecast were
       only hung in when the tile was tapped. The content calls this on every drawing; once per opening (_openGen) it
       mounts the chart again and fills forecast slots still waiting from the cache. */
    window._hwReopen = function (key, chartId) {
      setTimeout(function () {
        var pop = window.casoraPopup && window.casoraPopup.shown;
        if (!pop || !pop.shadowRoot || !pop.hasAttribute('open') || pop._hwGen === pop._openGen) return;
        var slot = find(pop.shadowRoot, '.hp-chart-slot')[0];
        if (chartId && !slot) return;
        pop._hwGen = pop._openGen;
        if (chartId && !slot.querySelector('casora-chart')) window._hpChartInit(chartId);
        var R = (window._hwRender || {})[key], F = window._hwFc || {};
        if (R) ['hourly', 'daily'].forEach(function (t) {
          var fc = F[key + '_' + t];
          // The weather template's own renderer (_hwRender), the same markup as on the first opening.
          var fcHtml = fc && fc.length ? R[t](fc) : '';
          if (fcHtml) find(pop.shadowRoot, '.hw-slot-' + t + '-' + key).forEach(function (el) { if (el.querySelector('.hw-wait')) el.innerHTML = fcHtml; });
        });
        // High/low of the day in the header line, as the forecast fills it (casora_weather).
        var d0 = (F[key + '_daily'] || [])[0];
        if (d0 && d0.temperature != null && d0.templow != null) find(pop.shadowRoot, '.hw-slot-hilo-' + key).forEach(function (el) {
          if (!el.textContent.trim()) el.textContent = 'H ' + Math.round(d0.temperature) + '° · T ' + Math.round(d0.templow) + '°';
        });
        // Popup v3: the wheel (today's low and high as its ends) and „Regen ab …“ in the status line also wait for the
        // forecast – after ‹ the wheel came back as a plate without its ring.
        if (R && R.stage && d0) find(pop.shadowRoot, '.hw-slot-stage-' + key).forEach(function (el) {
          var stageHtml = R.stage(); if (stageHtml && el._h3 !== stageHtml) { el._h3 = stageHtml; el.innerHTML = stageHtml; }
        });
        var hr = F[key + '_hourly'];
        if (R && R.rain && hr && hr.length) find(pop.shadowRoot, '.hw-slot-rain-' + key).forEach(function (el) { el.textContent = R.rain(hr); });
      }, 80);
    };
    window._hpPlantTap = function (ev, kind) {
      if (kind === 's') { var t0 = ev.touches && ev.touches[0]; window._hpTy = t0 ? t0.clientY : 0; window._hpTx = t0 ? t0.clientX : 0; return; }
      if (kind === 't') {
        var t = ev.changedTouches && ev.changedTouches[0];
        if (t && (Math.abs(t.clientY - (window._hpTy || 0)) > 10 || Math.abs(t.clientX - (window._hpTx || 0)) > 10)) return;
        window._hpT = Date.now();
      } else if (Date.now() - (window._hpT || 0) < 700) return;
      var p = (ev.composedPath && ev.composedPath()) || [ev.target];
      var row = null;
      for (var i = 0; i < p.length; i++) { if (p[i] && p[i].dataset && p[i].dataset.hpMetric) { row = p[i]; break; } }
      if (!row) return;
      ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
      window._casoraSuppressDismiss = Date.now() + 600;
      var id = row.dataset.hpMetric, pop = popRoot(), back = pop && pop._hpBack;
      // v3: the power chart is the stage – no row of its own carries it, the stage's slot is enough (r90).
      if (back && back !== id && row.classList.contains('hp-sel') && window._hpPlantCfg[back]
        && (find(pop.shadowRoot, '[data-hp-metric]').some(function (r) { return r.dataset.hpMetric === back; })
          || find(pop.shadowRoot, '[data-casora-stage] .hp-chart-slot').length)) id = back;
      window._hpPlantShow(id, row);
    };
    /* Live-Zahlen im offenen Popup: Elemente mit data-hp-live="<entity>"
       bekommen nur ihren Text ausgetauscht (eine Nachkommastelle unter 100,
       Suffix aus data-casora-suffix). Kein Neuzeichnen, kein Flackern. */
    if (!window._hpLiveTick) {
      var livePop = null, liveNodes = null, liveAt = 0, liveLook = 0;
      var liveFmt = function (v, lang) { return (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString(lang || 'de'); };
      window._hpLiveTick = setInterval(function () {
        /* Die Suche nach dem Popup läuft durch den ganzen Baum, daher höchstens alle 5 s. */
        if ((!livePop || !livePop.isConnected) && Date.now() - liveLook > 5000) {
          liveLook = Date.now(); livePop = popRoot(); liveNodes = null;
        }
        if (!livePop || !livePop.hasAttribute('open')) { liveNodes = null; return; }
        var ha = document.querySelector('home-assistant');
        var hass = ha && ha.hass;
        if (!hass) return;
        var now = Date.now();
        if (!liveNodes || now - liveAt > 3000) { liveNodes = find(livePop.shadowRoot, '[data-hp-live],[data-hp-live-join]'); liveAt = now; }
        liveNodes.forEach(function (el) {
          if (el.hasAttribute('data-casora-reading')) return; // Diagramm liest gerade ab (casora-chart)
          /* Mehrere Werte in einer Zeile, z. B. Latenz "7 ms / 9 ms" (ganze Zahlen). */
          if (el.dataset.hpLiveJoin) {
            var parts = el.dataset.hpLiveJoin.split(',').map(function (id) {
              var s2 = hass.states[id];
              var v2 = s2 ? parseFloat(s2.state) : NaN;
              return (isNaN(v2) ? '\u2013' : Math.round(v2)) + (el.dataset.casoraSuffix || '');
            });
            var tj = parts.join(' / ');
            if (el.textContent !== tj) el.textContent = tj;
            return;
          }
          var st = hass.states[el.dataset.hpLive];
          var v = st ? parseFloat(st.state) : NaN;
          if (isNaN(v)) return;
          // Throughput numbers stand in Mbit/s, whatever unit the sensor has (#426).
          if ((el.hasAttribute('data-hp-mbit') || /Mbit\/s/.test(el.dataset.casoraSuffix || '')) && window.casoraMbit) v = window.casoraMbit(st);
          // data-hp-digits: fixed decimals like the entity's own display (popup v3 stage S6).
          var dg = el.dataset.hpDigits != null ? Number(el.dataset.hpDigits) : NaN;
          var t = (isFinite(dg) ? v.toLocaleString((hass.locale && hass.locale.language) || 'de', { minimumFractionDigits: dg, maximumFractionDigits: dg })
            : liveFmt(v, hass.locale && hass.locale.language)) + (el.dataset.casoraSuffix || '');
          if (el.textContent !== t) el.textContent = t;
        });
      }, 1000);
    }
  })();

  // ── Assist (Text-Chat über die bevorzugte Pipeline) ───────────────────────
  (function () {
    if (window._casoraAssist) return;
    var find = function (root, sel) {
      var out = [];
      (function walk(n) {
        if (!n || !n.querySelectorAll) return;
        n.querySelectorAll(sel).forEach(function (x) { out.push(x); });
        n.querySelectorAll('*').forEach(function (x) { if (x.shadowRoot) walk(x.shadowRoot); });
      })(root);
      return out;
    };
    var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var ha = function () { return document.querySelector('home-assistant'); };
    var A = window._casoraAssist = {
      msgs: [], convId: null, busy: false,
      /* Vorschläge aus dem eigenen Haus (D-ASSIST, 06.10.2026): casoraAssistIdeas (00-finder.js) nimmt
         nur Fragen zu Geräten, die es gibt – erst was zu tun ist, dann Tageszeit, dann Allgemeines.
         Handy 4, Desktop 6. Gewählt beim Öffnen des Popups. */
      suggest: function () {
        var h = ha(), hass = h && h.hass;
        var max = window.matchMedia && window.matchMedia('(max-width: 600px)').matches ? 4 : 6;
        try { return window.casoraAssistIdeas ? window.casoraAssistIdeas(hass, { max: max }) : []; } catch (e) { return []; }
      },
      el: function (sel) { var h = ha(); var p = find(h && h.shadowRoot ? h.shadowRoot : document, 'casora-popup')[0]; return p ? find(p.shadowRoot, sel)[0] : null; },
      paint: function () {
        var log = A.el('.has-log'); if (!log) return;
        var out = '';
        if (!A.msgs.length) out = '<div class="has-empty">Wie kann ich helfen?</div>';
        A.msgs.forEach(function (m) {
          out += '<div class="has-m ' + (m.me ? 'me' : 'ai') + (m.err ? ' err' : '') + '">' + esc(m.t) + '</div>';
        });
        if (A.busy) out += '<div class="has-m ai typing"><span></span><span></span><span></span></div>';
        log.innerHTML = (window.casoraTr || function (x) { return x; })(out);
        log.scrollTop = log.scrollHeight;
        var chips = A.el('.has-chips'); if (chips) chips.style.display = A.msgs.length ? 'none' : '';
      },
      send: function (text) {
        text = String(text || '').trim();
        var inp = A.el('.has-in');
        if (!text && inp) text = inp.value.trim();
        if (!text || A.busy) return;
        if (inp) inp.value = '';
        A.msgs.push({ me: true, t: text }); A.busy = true; A.paint();
        var h = ha(), conn = h && h.hass && h.hass.connection;
        if (!conn) { A.busy = false; A.msgs.push({ t: 'Keine Verbindung zu Home Assistant.', err: true }); A.paint(); return; }
        var done = false, unsub = null;
        var finish = function (t, err) {
          if (done) return; done = true; A.busy = false;
          A.msgs.push({ t: t || 'Keine Antwort erhalten.', err: !!err }); A.paint();
          if (unsub) { try { unsub(); } catch (e) {} }
        };
        var msg = { type: 'assist_pipeline/run', start_stage: 'intent', end_stage: 'intent', input: { text: text } };
        if (A.convId) msg.conversation_id = A.convId;
        conn.subscribeMessage(function (ev) {
          if (ev.type === 'intent-end') {
            var o = ev.data && ev.data.intent_output;
            if (o && o.conversation_id) A.convId = o.conversation_id;
            var sp = o && o.response && o.response.speech;
            finish((sp && sp.plain && sp.plain.speech) || '');
            // Assist shows the matching popup (52-assist-show.js).
            if (window._casoraAssistShow) window._casoraAssistShow.after(o);
          } else if (ev.type === 'error') {
            finish((ev.data && ev.data.message) || 'Fehler bei der Anfrage.', true);
          } else if (ev.type === 'run-end') {
            if (!done) finish('');
          }
        }, msg).then(function (u) { unsub = u; if (done) { try { u(); } catch (e) {} } })
          .catch(function (e) { finish((e && e.message) || 'Fehler bei der Anfrage.', true); });
        setTimeout(function () { if (!done) finish('Zeitüberschreitung – bitte nochmal versuchen.', true); }, 45000);
      },
      /* Sprachaufnahme im Popup: Mikrofon → PCM16 über den HA-WebSocket an die Pipeline (STT → Intent → TTS) */
      voice: function () {
        if (A.rec) { A.stopRec(); return; }
        if (A.busy) return;
        var h = ha(), conn = h && h.hass && h.hass.connection;
        if (!conn) { A.msgs.push({ t: 'Keine Verbindung zu Home Assistant.', err: true }); A.paint(); return; }
        if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          /* HA-App ohne HTTPS: native Spracheingabe der App nutzen (Mikrofon läuft dort nativ, nicht im WebView) */
          var ext = h.hass.auth && h.hass.auth.external;
          if (ext && ext.config && ext.config.hasAssist && ext.fireMessage) {
            /* Bevorzugte Pipeline des Hauses (keine feste ID): aus assist_pipeline/pipeline/list,
               sonst ohne Angabe – dann nimmt die App selbst die bevorzugte. */
            try { window.casoraPopup && window.casoraPopup.close(); } catch (e) {}
            var show = function (pid) { ext.fireMessage({ type: 'assist/show', payload: pid ? { pipeline_id: pid, start_listening: true } : { start_listening: true } }); };
            conn.sendMessagePromise({ type: 'assist_pipeline/pipeline/list' })
              .then(function (r) { show(r && r.preferred_pipeline); }, function () { show(null); });
            return;
          }
          A.msgs.push({ t: 'Das Mikrofon funktioniert nur über HTTPS – bitte Home Assistant über eine https-Adresse öffnen.', err: true }); A.paint(); return;
        }
        /* Audio-Ausgabe im Tipp-Moment freischalten (iOS spielt sonst die Antwort nicht ab) */
        try {
          if (!A.audio) A.audio = new Audio();
          A.audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
          var pp = A.audio.play(); if (pp && pp.catch) pp.catch(function () {});
        } catch (e) {}
        var AC = window.AudioContext || window.webkitAudioContext;
        var ctx = new AC();
        var r = A.rec = { ctx: ctx, stream: null, node: null, src: null, handler: null, queue: [], ended: false, unsub: null, done: false };
        A.paintMic();
        var fail = function (t) {
          A.cleanupRec(); A.busy = false;
          A.msgs.push({ t: t, err: true }); A.paint();
        };
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
          if (A.rec !== r) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
          r.stream = stream;
          if (ctx.state === 'suspended') ctx.resume();
          r.src = ctx.createMediaStreamSource(stream);
          r.node = ctx.createScriptProcessor(4096, 1, 1);
          r.node.onaudioprocess = function (ev) {
            if (r.ended) return;
            var f = ev.inputBuffer.getChannelData(0), buf = new Uint8Array(1 + f.length * 2), dv = new DataView(buf.buffer);
            for (var i = 0; i < f.length; i++) { var v = Math.max(-1, Math.min(1, f[i])); dv.setInt16(1 + i * 2, v < 0 ? v * 0x8000 : v * 0x7FFF, true); }
            if (r.handler == null) { r.queue.push(buf); return; }
            buf[0] = r.handler; try { conn.socket.send(buf); } catch (e) {}
          };
          r.src.connect(r.node); r.node.connect(ctx.destination);
          var msg = { type: 'assist_pipeline/run', start_stage: 'stt', end_stage: 'tts', input: { sample_rate: ctx.sampleRate } };
          if (A.convId) msg.conversation_id = A.convId;
          var finish = r.finish = function (t, err) {
            if (r.done) return; r.done = true; A.busy = false;
            if (t) A.msgs.push({ t: t, err: !!err });
            A.paint();
          };
          conn.subscribeMessage(function (ev) {
            var d = ev.data || {};
            if (ev.type === 'run-start') {
              r.handler = d.runner_data && d.runner_data.stt_binary_handler_id;
              r.queue.forEach(function (b) { b[0] = r.handler; try { conn.socket.send(b); } catch (e) {} });
              r.queue = [];
              if (r.ended) A.sendEnd(r);
            } else if (ev.type === 'stt-end') {
              A.cleanupRec(r);
              var txt = d.stt_output && d.stt_output.text;
              if (txt) { A.msgs.push({ me: true, t: txt }); A.busy = true; A.paint(); }
              else finish('Ich habe nichts verstanden.', true);
            } else if (ev.type === 'intent-end') {
              var o = d.intent_output;
              if (o && o.conversation_id) A.convId = o.conversation_id;
              var sp = o && o.response && o.response.speech;
              finish((sp && sp.plain && sp.plain.speech) || 'Keine Antwort erhalten.');
              if (window._casoraAssistShow) window._casoraAssistShow.after(o);
            } else if (ev.type === 'tts-end') {
              var url = d.tts_output && d.tts_output.url;
              if (url && A.audio) { try { A.audio.src = url; var p2 = A.audio.play(); if (p2 && p2.catch) p2.catch(function () {}); } catch (e) {} }
            } else if (ev.type === 'error') {
              A.cleanupRec(r);
              var c = d.code || '';
              finish(c === 'stt-no-text-recognized' ? 'Ich habe nichts verstanden.' : (d.message || 'Fehler bei der Spracheingabe.'), true);
            } else if (ev.type === 'run-end') {
              A.cleanupRec(r); if (!r.done) finish('');
              if (r.unsub) { try { r.unsub(); } catch (e) {} }
            }
          }, msg).then(function (u) { r.unsub = u; if (r.done && !A.busy) { try { u(); } catch (e) {} } })
            .catch(function (e) { fail((e && e.message) || 'Spracheingabe fehlgeschlagen.'); });
          /* Sicherheitsnetz: nach 15 s Aufnahme automatisch beenden */
          setTimeout(function () { if (A.rec === r) A.stopRec(); }, 15000);
        }).catch(function (e) {
          fail(e && e.name === 'NotAllowedError' ? 'Kein Zugriff aufs Mikrofon – bitte in den Einstellungen erlauben.' : 'Mikrofon nicht verfügbar.');
        });
      },
      sendEnd: function (r) {
        var h = ha(), conn = h && h.hass && h.hass.connection;
        if (r.handler != null && conn && !r.sentEnd) { r.sentEnd = true; try { conn.socket.send(new Uint8Array([r.handler])); } catch (e) {} }
      },
      stopRec: function () {
        var r = A.rec; if (!r) return;
        r.ended = true; A.sendEnd(r);
        A.cleanupRec(r); A.busy = true; A.paint();
        /* Sicherheitsnetz wie beim Text-Weg: kommt keine Antwort (Verbindung neu, Agent hängt),
           bleibt die Eingabe nicht für immer gesperrt. */
        setTimeout(function () {
          if (r.done) return;
          if (r.finish) r.finish('Zeitüberschreitung – bitte nochmal versuchen.', true);
          else { r.done = true; A.busy = false; A.msgs.push({ t: 'Zeitüberschreitung – bitte nochmal versuchen.', err: true }); A.paint(); }
          if (r.unsub) { try { r.unsub(); } catch (e) {} }
        }, 45000);
      },
      cleanupRec: function (r) {
        r = r || A.rec; if (!r) return;
        r.ended = true;
        try { r.node && r.node.disconnect(); r.src && r.src.disconnect(); } catch (e) {}
        try { r.stream && r.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        try { r.ctx && r.ctx.state !== 'closed' && r.ctx.close(); } catch (e) {}
        if (A.rec === r) A.rec = null;
        A.paintMic();
      },
      /* Popup zu → laufende Aufnahme beenden */
      watchClose: function () {
        clearInterval(A._wc);
        A._wc = setInterval(function () { if (!A.el('.has-log')) { clearInterval(A._wc); if (A.rec) A.cleanupRec(); } }, 700);
      },
      paintMic: function () {
        var m = A.el('.has-mic'); if (m) m.classList.toggle('rec', !!A.rec);
        var i = A.el('.has-in'); if (i) i.placeholder = A.rec ? 'Hört zu …' : 'Frag Assist …';
      },
      reset: function () { if (A.rec) A.cleanupRec(); A.msgs = []; A.convId = null; A.busy = false; A.paint(); },
      open: function () {
        if (!window.casoraPopup) return false;
        var T = (window._casoraUI && window._casoraUI.tokens) || {};
        var ink = T.ink || '#fff', ink2 = T.ink2 || 'rgba(255,255,255,0.56)', ink3 = T.ink3 || 'rgba(255,255,255,0.42)';
        var soft = !!(window._casoraSoft && window._casoraSoft());
        var tr = window.casoraTr || function (x) { return x; };
        var ideas = A.suggest();
        var slot = window.casoraAssistIdeas ? window.casoraAssistIdeas.slot(window.casoraHomeWall(Date.now()).hour) : '';
        var SLOT = { morgen: 'Vorschläge für den Morgen', tag: 'Vorschläge für heute', abend: 'Vorschläge für den Abend', nacht: 'Vorschläge für die Nacht' };
        var TONE = { light: 'var(--casora-tone-light, var(--casora-color-yellow, #FFCC00))', security: 'var(--casora-color-orange, #FF9F0A)',
          climate: 'var(--casora-color-teal, #00C3D0)', energy: 'var(--casora-tone-energy, var(--casora-color-green, #34C759))',
          media: 'var(--casora-tone-media, var(--casora-color-blue, #0A84FF))', general: 'var(--casora-color-sand, #9A8672)' };
        var tap = function (fn) {
          return ' ontouchstart="window._hasTy=event.touches[0].clientY;" ontouchend="if(Math.abs(event.changedTouches[0].clientY-(window._hasTy||0))>10)return;if(event.cancelable)event.preventDefault();event.stopPropagation();window._hasT=Date.now();' + fn + '"'
            + ' onclick="event.stopPropagation();if(Date.now()-(window._hasT||0)<700)return;' + fn + '"';
        };
        var html = '<style>ha-card.disabled{pointer-events:auto!important;}'
          + '.has{font-family:var(--primary-font-family,system-ui);color:' + ink + ';display:flex;flex-direction:column;gap:12px;text-align:left;pointer-events:auto;}'
          + '.has-log,.has-m{-webkit-user-select:text;user-select:text;}'
          + '.has-log{display:flex;flex-direction:column;gap:8px;min-height:180px;max-height:min(52vh,460px);overflow-y:auto;padding:4px 2px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;}'
          + '.has-empty{margin:auto;font-size:22px;font-weight:500;color:' + ink2 + ';text-align:center;padding:40px 0;}'
          + '.has-m{max-width:82%;padding:10px 14px;border-radius:20px;font-size:16px;line-height:1.35;white-space:pre-wrap;word-wrap:break-word;}'
          + '.has-m.me{align-self:flex-end;background:var(--casora-color-teal,#00C3D0);color:#fff;border-bottom-right-radius:6px;}'
          + '.has-m.ai{align-self:flex-start;background:var(--casora-popup-row-fill,rgba(255,255,255,0.10));border-bottom-left-radius:6px;}'
          + '.has-m.err{color:var(--casora-color-orange, #FF9F0A);}'
          + '.has-m.typing{display:flex;gap:5px;padding:14px 16px;}'
          + '.has-m.typing span{width:7px;height:7px;border-radius:50%;background:' + ink2 + ';animation:hasb 1.2s infinite ease-in-out;}'
          + '.has-m.typing span:nth-child(2){animation-delay:.15s}.has-m.typing span:nth-child(3){animation-delay:.3s}'
          + '@keyframes hasb{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}'
          + '.has-chips{display:flex;flex-wrap:wrap;gap:7px;}'
          /* Weich: Sand-Pille wie alle Knöpfe – die helle Segmentfläche war im hellen Design kaum zu sehen. */
          + '.has-chip{font-size:14px;padding:9px 13px;border-radius:999px;cursor:pointer;background:var(--casora-soft-control-fill,var(--casora-popup-seg-fill,rgba(255,255,255,0.16)));}'
          + '.has-chip > *{pointer-events:none;}.has-chip-i,.has-chips-l{display:none;}'
          /* D-ASSIST (Weich): 44 px hoch, 15 px/600 wie die übrigen Chips, Symbol im Farbkreis der Kategorie,
             darüber eine kleine Zeile „Vorschläge für den Abend“. Linksbündig wie das Eingabefeld darunter
             (06.10.2026: mittig wirkte unruhig, jede Pille begann woanders). */
          + (soft ? '.has-chips{justify-content:flex-start;gap:8px;}'
            + '.has-chips-l{display:block;flex:0 0 100%;text-align:left;padding-left:4px;font-size:13px;font-weight:600;color:' + ink2 + ';margin:0 0 2px;}'
            + '.has-chip{display:inline-flex;align-items:center;gap:9px;min-height:44px;box-sizing:border-box;padding:0 16px 0 6px;font-size:15px;font-weight:600;letter-spacing:-0.01em;color:' + ink + ';}'
            + '.has-chip-i{display:grid;place-items:center;width:32px;height:32px;flex:none;border-radius:var(--casora-r-small, 12px);background:var(--t);color:#fff;}' /* blueprint v2: icon tiles like the rows */
            + '.has-chip:focus-visible{outline:2px solid var(--casora-ton-ink,currentColor);outline-offset:2px;}'
            + '@media (hover:hover){.has-chip:hover{background:var(--casora-soft-row-hover,rgba(140,115,90,0.11));}}' : '')
          + '.has-bar{display:flex;align-items:center;gap:8px;contain:layout style;}'
          + '.has-in{flex:1;min-width:0;height:48px;border:none;outline:none;border-radius:999px;padding:0 18px;font-size:16px;font-family:inherit;color:' + ink + ';'
          + '-webkit-user-select:text;user-select:text;pointer-events:auto;touch-action:manipulation;-webkit-appearance:none;appearance:none;'
          + 'transform:translateZ(0);will-change:transform;contain:layout paint style;isolation:isolate;'
          + 'background:var(--casora-popup-row-fill,rgba(255,255,255,0.10));}'
          + '.has-in::placeholder{color:' + ink3 + ';}'
          + '.has-b{width:48px;height:48px;flex:none;border-radius:999px;display:grid;place-items:center;cursor:pointer;line-height:0;}'
          + '.has-b > *{pointer-events:none;}'
          + '.has-send{background:var(--casora-color-teal,#00C3D0);color:#fff;}'
          + '.has-mic{background:var(--casora-soft-control-fill,var(--casora-popup-seg-fill,rgba(255,255,255,0.16)));color:' + ink + ';}'
          + '.has-mic.rec{background:var(--casora-color-red, #FF3B30);color:#fff;animation:hasp 1.4s infinite ease-out;}'
          + '@keyframes hasp{0%{box-shadow:0 0 0 0 rgba(255,59,48,.55)}100%{box-shadow:0 0 0 14px rgba(255,59,48,0)}}'
          + '.has-new{align-self:flex-end;display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:500;color:' + ink + ';cursor:pointer;padding:8px 14px 8px 11px;border-radius:999px;background:var(--casora-soft-control-fill,var(--casora-popup-seg-fill,rgba(255,255,255,0.16)));line-height:1;}'
          + '.has-new > *{pointer-events:none;}'
          + (soft ? '.has-new{min-height:44px;box-sizing:border-box;padding:0 16px 0 12px;font-weight:600;}' : '')   /* D-03: 44 px */
          + '</style>'
          + '<div class="has" data-casora-nodismiss="">'
          + '<div class="has-new"' + tap('window._casoraAssist.reset()') + '><ha-icon icon="mdi:plus" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;"></ha-icon>Neues Gespräch</div>'
          + '<div class="has-log"></div>'
          + '<div class="has-chips">' + (ideas.length ? '<div class="has-chips-l">' + esc(tr(SLOT[slot] || '')) + '</div>' : '') + ideas.map(function (it) {
            var q = tr(it.q); /* Assist bekommt die Frage in der UI-Sprache */
            /* Frage als data-Attribut (voll maskiert), nicht als Code im Handler – Bereichsnamen sind frei wählbar */
            var send = 'window._casoraAssist.send(this.dataset.q)';
            return '<div class="has-chip" role="button" tabindex="0" data-q="' + esc(q) + '"' + tap(send)
              + ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();event.stopPropagation();' + send + '}">'
              // Symbol always white (owner, 06.12.2026; inkOn).
              + '<span class="has-chip-i" style="--t:' + (TONE[it.tone] || TONE.general) + ';color:' + ((window._casoraInkOn && window._casoraInkOn(TONE[it.tone] || TONE.general)) || '#fff') + ';"><ha-icon icon="' + esc(it.icon) + '" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;"></ha-icon></span>'
              + '<span>' + esc(q) + '</span></div>';
          }).join('') + '</div>'
          + '<div class="has-bar">'
          + '<input class="has-in" type="text" enterkeyhint="send" autocomplete="off" autocapitalize="sentences" placeholder="Frag Assist …"'
          + ' ontouchstart="event.stopPropagation();" ontouchend="event.stopPropagation();if(document.activeElement!==this&&this.getRootNode().activeElement!==this){this.focus();}"'
          /* Tasten nicht zur Karte durchreichen: button-card fängt sonst die Leertaste als „Tippen“ ab */
          + ' onkeydown="event.stopPropagation();if(event.key===\'Enter\'){event.preventDefault();window._casoraAssist.send();}" onkeyup="event.stopPropagation();" onkeypress="event.stopPropagation();">'
          /* Mikrofon-Knopf: Sprachaufnahme über die Assist-Pipeline (voice()); rot pulsierend, solange aufgenommen wird */
          + '<div class="has-b has-mic" role="button" tabindex="0" title="Sprechen" aria-label="Sprechen"' + tap('window._casoraAssist.voice()')
          + ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();event.stopPropagation();window._casoraAssist.voice();}">'
          + '<svg width="20" height="20" viewBox="0 0 20 20"><rect x="7" y="2.5" width="6" height="10" rx="3" fill="currentColor"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></div>'
          + '<div class="has-b has-send" title="Senden"' + tap('window._casoraAssist.send()') + '><svg width="20" height="20" viewBox="0 0 20 20"><path d="M10 16V4M4.5 9.5L10 4l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>'
          + '</div></div>';
        /* Popup-Rahmen wie die übrigen Casora-Popups: popup_styles einer vorhandenen Karte übernehmen */
        var styles = null;
        try {
          var h0 = ha();
          find(h0 && h0.shadowRoot ? h0.shadowRoot : document, 'button-card').some(function (c) {
            var ps = c._config && c._config.tap_action && c._config.tap_action.casora_popup && c._config.tap_action.casora_popup.popup_styles;
            if (Array.isArray(ps) && ps.length) { styles = JSON.parse(JSON.stringify(ps).replace(/--popup-(min|max)-width:[^;]*;/g, '--popup-$1-width: min(552px, calc(100vw - 16px));')); return true; }
            return false;
          });
        } catch (e) {}
        window.casoraPopup.open({
          title: 'Assist', dismissable: true, popup_styles: styles || undefined,
          // Blueprint v2 (rule 1): header tile like every popup (Assist has no tile of its own).
          ring: { icon: 'mdi:message-processing-outline', hue: 'var(--casora-tone-general, var(--casora-color-teal, #4E9E95))' },
          content: { type: 'custom:button-card', tap_action: { action: 'none' }, hold_action: { action: 'none' },
            show_icon: false, show_name: false, show_label: false, show_state: false,
            card_mod: { style: ':host { --ha-card-background: transparent !important; --ha-card-box-shadow: none !important; } ha-card { background: transparent !important; border: none !important; box-shadow: none !important; } @media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }' },
            styles: { card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: 'var(--casora-soft-card-top, 6px) 26px 22px 26px' }],
                      grid: [{ 'grid-template-areas': '"b"' }, { 'grid-template-columns': '1fr' }],
                      custom_fields: { b: [{ 'justify-self': 'stretch' }] } },
            custom_fields: { b: html } },
        });
        var n = 0;
        (function tick() { if (A.el('.has-log')) { A.paint(); A.paintMic(); A.watchClose(); var i = A.el('.has-in'); if (i && window.matchMedia('(hover: hover)').matches) i.focus(); return; } if (++n < 40) setTimeout(tick, 80); })();
        return true;
      },
    };
  })();

  window._casoraNotifyOpenViaCard = openViaCard;

  // Security badge on Home without entries of its own (casoraSecContactsTap, #39): a tap opens
  // „Türen & Fenster“ of the whole house, the popup of casora_popup_contacts without an entity.
  if (!window._casoraContactsOpen) {
    window._casoraContactsOpen = true;
    document.addEventListener('ll-custom', function (e) {
      var d = (e.detail && e.detail.event_data) ? e.detail.event_data : (e.detail || {});
      if (d.casora_contacts_open !== true) return;
      e.stopPropagation();
      openViaCard(null, function () {}, { type: 'custom:button-card', template: 'casora_popup_contacts' }, true, true);
    }, true);
  }

  // Zeile im Gruppen-Popup (Jalousien): einzelnes Gerät mit Casoras Popup öffnen, HAs Dialog nur als Rückfall.
  if (!window._casoraMemberOpen) {
    window._casoraMemberOpen = true;
    document.addEventListener('ll-custom', function (e) {
      var d = (e.detail && e.detail.event_data) ? e.detail.event_data : (e.detail || {});
      var id = d.casora_member_open;
      if (!id) return;
      if (Date.now() - (window._casoraLastScrollTs || 0) < 400) return;
      e.stopPropagation();
      window._casoraSuppressDismiss = Date.now() + 600;
      openViaCard(id, function (ok) { if (!ok && window.casoraPopup) window.casoraPopup.moreInfo(id); }, null, true);
    }, true);
  }

  (function bindRowOpen() {
    if (window._casoraNotifyRowOpen) return;
    window._casoraNotifyRowOpen = true;
    var ty = 0, tx = 0, moved = false, lastTouch = 0;
    window.addEventListener('touchstart', function (e) {
      var t = e.touches && e.touches[0]; if (!t) return; tx = t.clientX; ty = t.clientY; moved = false;
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', function (e) {
      var t = e.touches && e.touches[0]; if (!t) return;
      if (Math.abs(t.clientX - tx) > 10 || Math.abs(t.clientY - ty) > 10) moved = true;
    }, { capture: true, passive: true });
    var handle = function (e) {
      if (e.type === 'touchend' && moved) return;
      if (e.type === 'click' && Date.now() - lastTouch < 700) return;
      var path = (e.composedPath && e.composedPath()) || [e.target];
      for (var i = 0; i < path.length; i++) {
        var n = path[i];
        var row = n && n._casoraRow;
        if (!row) continue;
        if (row.opens || !row.entity || !n.dataset || !n.dataset.casoraMi) return;
        var id = row.entity;
        // Person (1.4): eigenes Casora-Popup wie an Kachel und Badge.
        if (/^(device_tracker|sensor\.post|input_boolean)\./.test(id)) return;
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'touchend') lastTouch = Date.now();
        if (window.casoraHaptic) window.casoraHaptic('light');
        try { window._casoraNotify && window._casoraNotify.close(); } catch (x) {}
        openViaCard(id, function (ok) {
          if (!ok && window.casoraPopup) window.casoraPopup.moreInfo(id);
        });
        return;
      }
    };
    window.addEventListener('touchend', handle, true);
    window.addEventListener('click', handle, true);
  })();

  // Warning colour by level, the same as the weather warning tile (casora_weather_warning): the bell's row
  // was red for every warning in the Soft look, the tile yellow for „Minor“.
  window.casoraWarnHue = function (sev) {
    return sev === 'Extreme' ? 'var(--casora-color-purple, #9333ea)'
      : sev === 'Severe' ? 'var(--casora-color-red, #FF4245)'
      : sev === 'Moderate' ? 'var(--casora-color-orange, #FF9230)'
      : 'var(--casora-color-yellow, #FFCC00)';
  };
  var WARN_LEVEL = {
    Minor: 'Hinweis', Moderate: 'Warnung', Severe: 'Unwetter', Extreme: 'Extremes Unwetter',
  };

  // Weather warnings in one shape (issue #55). Two sources: a binary_sensor (NINA, Meteoalarm, "Wetter &
  // Warnungen": state on/off, attributes severity/headline/description/instruction/sent/expires) and the level
  // sensors of HA's "Deutscher Wetterdienst (DWD) Weather Warnings" (sensor.<region>_current_warning_level:
  // state = level 0–4, warning_count, warning_<n>_name/_level/_headline/_description/_instruction/_start/_end).
  // The tile, its popup and the bell (standing/describe below) all read this list, nothing parses attributes twice.
  // Entry: { entity, level 1–4, severity Minor|Moderate|Severe|Extreme, headline, description, instruction,
  //          event, start, end, updated, msgType }. Test: dev/unit/wetterwarnung_dwd.mjs.
  window.casoraWarnings = (function () {
    var SEV = ['Minor', 'Moderate', 'Severe', 'Extreme'];
    var clamp = function (n) { n = parseInt(n, 10); return isFinite(n) ? Math.max(1, Math.min(4, n)) : 1; };
    // Severity word → level; NINA's "Extreme" and a mistyped "Extrem" both count; unknown or missing = Minor.
    var level = function (sev) { var i = SEV.indexOf(String(sev || '')); return i >= 0 ? i + 1 : /^extrem/i.test(String(sev || '')) ? 4 : 1; };
    var severity = function (lv) { return SEV[clamp(lv) - 1]; };
    var attrs = function (st) { return (st && st.attributes) || {}; };
    var count = function (st) { var n = parseInt(attrs(st).warning_count, 10); return isFinite(n) ? n : NaN; };
    // DWD level sensor: a sensor whose warning_count is a number (the binary_sensor sources have none).
    var isLevelSensor = function (st, id) {
      var eid = String(id || (st && st.entity_id) || '');
      return eid.indexOf('sensor.') === 0 && isFinite(count(st));
    };
    // The DWD "advance warning level" covers the coming days: a source for the tile and its popup, but no bell
    // row or push (it said „Wetterwarnung: Frost“ for a frost two days ahead).
    var ADVANCE = /advance_warning|vorwarn|vorab/i;
    var isAdvance = function (st, id) {
      return isLevelSensor(st, id) && ADVANCE.test(String(id || (st && st.entity_id) || ''));
    };
    var active = function (st, id) {
      if (!st) return false;
      if (isLevelSensor(st, id)) return parseInt(st.state, 10) > 0 && count(st) > 0;
      return st.state === 'on';
    };
    var str = function (v) { return v == null ? '' : String(v); };
    // NINA since HA 2026.11: the warning slot (binary_sensor, translation_key warning) carries only `id`; headline,
    // severity, sender, area, times sit in diagnostic sensors of the region's device (slot n = the n-th sensor of each
    // translation_key in numeric order of the ids), the full text only in the answer of nina.get_details (asked once
    // per warning, kept in details). hass = the frontend hass (states, entities, callWS).
    var NINA_KEYS = ['headline', 'severity', 'sender', 'affected_areas', 'more_info_url', 'sent', 'start', 'expires'];
    var numSort = function (x, y) { return x.localeCompare(y, 'en', { numeric: true }); };
    var details = {}, asked = {};
    var ninaFields = function (hass, id) {
      var S = (hass && hass.states) || {}, E = (hass && hass.entities) || {}, r = E[id], f = {};
      if (!r || !r.device_id) return f;
      var mates = Object.keys(E).filter(function (x) { var e = E[x]; return e && e.device_id === r.device_id && e.platform === 'nina'; });
      var slots = mates.filter(function (x) { return x.indexOf('binary_sensor.') === 0 && E[x].translation_key === 'warning'; }).sort(numSort);
      var n = slots.indexOf(id);
      if (n < 0) return f;
      NINA_KEYS.forEach(function (key) {
        var list = mates.filter(function (x) { return x.indexOf('sensor.') === 0 && E[x].translation_key === key; }).sort(numSort);
        var st = S[list[n]];
        if (st && !/^(unknown|unavailable)$/.test(st.state)) f[key] = st.state;
      });
      return f;
    };
    // When the answer comes, the cards that read warnings are drawn again (it has the description and the advice).
    var reads = function (el) {
      var c = el && el._config;
      if (!c) return false;
      try { var j = JSON.stringify(c); return j.indexOf('casoraWarnings') !== -1 || j.indexOf('casoraAlerts') !== -1 || j.indexOf('weather_warning') !== -1; } catch (e) { return false; }
    };
    var fetchNina = function (hass, id) {
      var st = hass && hass.states && hass.states[id], wid = st && st.attributes && st.attributes.id;
      if (!wid || !hass.callWS) return;
      var key = id + '|' + wid;
      if (asked[key]) return;
      asked[key] = true;
      hass.callWS({ type: 'call_service', domain: 'nina', service: 'get_details', target: { entity_id: id }, return_response: true })
        .then(function (res) {
          var d = res && res.response && (res.response[id] || res.response);
          if (!d || typeof d !== 'object') return;
          details[key] = d;
          if (typeof window.casoraKickAll === 'function') window.casoraKickAll('nina', reads);
        }, function () { /* an older NINA without the action: the sensors are enough */ });
    };
    // A NINA slot in the 2026.11 shape as one entry (with sender and region), or null for any other binary_sensor.
    var nina = function (hass, id) {
      var E = hass && hass.entities, r = E && E[id], st = hass && hass.states && hass.states[id];
      if (!r || r.platform !== 'nina' || r.translation_key !== 'warning' || !st || st.state !== 'on') return null;
      fetchNina(hass, id);
      var f = ninaFields(hass, id), d = details[id + '|' + (st.attributes || {}).id] || {};
      var lv = level(String(d.severity || f.severity || '').replace(/^./, function (c) { return c.toUpperCase(); }));
      return { entity: id, level: lv, severity: severity(lv), headline: str(d.headline || f.headline), description: str(d.description),
        instruction: str(d.recommended_actions), event: '', start: d.start || f.start || d.sent || f.sent || null,
        end: d.expires || f.expires || null, updated: d.sent || f.sent || null, msgType: '', sender: str(d.sender || f.sender),
        region: str(d.affected_areas || f.affected_areas) };
    };
    // hass (optional): reads a NINA slot of HA 2026.11+ through its device (nina above); without it only attributes.
    var of = function (st, id, hass) {
      if (!active(st, id)) return [];
      var eid = String(id || st.entity_id || '');
      var a = attrs(st);
      if (!isLevelSensor(st, id)) {
        if (hass && !a.headline && !a.title && !a.severity) { var nw = nina(hass, eid); if (nw) return [nw]; }
        var lv = level(a.severity);
        return [{ entity: eid, level: lv, severity: severity(lv), headline: str(a.headline || a.title),
          description: str(a.description), instruction: str(a.instruction), event: str(a.event),
          start: a.effective || a.onset || a.sent || a.start_time || null, end: a.expires || a.end_time || null,
          updated: a.sent || null, msgType: str(a.message_type || a.msgType) }];
      }
      var out = [];
      for (var n = 1; n <= count(st); n++) {
        var k = 'warning_' + n + '_';
        if (a[k + 'headline'] == null && a[k + 'name'] == null && a[k + 'level'] == null) continue;
        var l = clamp(a[k + 'level']);
        out.push({ entity: eid, level: l, severity: severity(l), headline: str(a[k + 'headline']),
          description: str(a[k + 'description']), instruction: str(a[k + 'instruction']),
          event: str(a[k + 'name'] || a[k + 'type']), start: a[k + 'start'] || null, end: a[k + 'end'] || null,
          updated: a.last_update || null, msgType: '' });
      }
      return out;
    };
    // All warnings of these sensors, most severe first (stable within a level). hass as for of().
    var list = function (states, ids, hass) {
      var out = [];
      [].concat(ids || []).forEach(function (id) {
        if (!id || !states || !states[id]) return;
        of(states[id], id, hass).forEach(function (w) { out.push(w); });
      });
      return out.map(function (w, i) { return [w, i]; })
        .sort(function (x, y) { return y[0].level - x[0].level || x[1] - y[1]; })
        .map(function (p) { return p[0]; });
    };
    var top = function (states, ids, hass) { var l = list(states, ids, hass); return l.length ? l[0].level : 0; };
    // The other warning slots of a warning sensor's device (#196: the tile on „Warnung 1“ alone missed Warnung 2–5).
    // Siblings are binary_sensors of the same device with the same platform and translation_key, so a device's
    // other binary_sensors (connectivity, problem) stay out; without device or translation_key: none.
    // E = hass.entities (frontend entity registry); in slot order (…_2 before …_10).
    var siblings = function (id, E) {
      var r = E && typeof id === 'string' && id.indexOf('binary_sensor.') === 0 ? E[id] : null;
      if (!r || !r.device_id || !r.translation_key) return [];
      return Object.keys(E).filter(function (x) {
        var e = E[x];
        return x !== id && x.indexOf('binary_sensor.') === 0 && !!e && e.device_id === r.device_id
          && e.platform === r.platform && e.translation_key === r.translation_key;
      }).sort(function (a, b) { return a.localeCompare(b, 'en', { numeric: true }); });
    };
    // The sensors a weather warning tile reads: its entity and its „Warnungs-Sensoren“ together, without doubles
    // (#196: a filled list replaced the entity, so the tile's own warning went missing), plus, with E
    // (hass.entities), the other warning slots of their devices (siblings above).
    var sources = function (entityId, sensors, E) {
      var out = [];
      var put = function (id) { if (typeof id === 'string' && id && out.indexOf(id) < 0) out.push(id); };
      [].concat(entityId || [], Array.isArray(sensors) ? sensors : []).forEach(put);
      if (E && typeof E === 'object') out.slice().forEach(function (id) { siblings(id, E).forEach(put); });
      return out;
    };
    // A warning slot of „Wetter & Warnungen“ (platform wetter, translation_key warning: binary_sensor
    // „Warnung 1…5“, NINA's attributes, ids without the NINA prefix; #196). reg = hass.entities[id].
    var isSlot = function (reg) { return !!reg && reg.platform === 'wetter' && reg.translation_key === 'warning'; };
    // A NINA warning slot by the registry (since HA 2026.11 its id no longer starts with binary_sensor.nina_warning_).
    var isNina = function (reg) { return !!reg && reg.platform === 'nina' && reg.translation_key === 'warning'; };
    // Warning area: DWD region_name, the region attribute of a combined integration, else nothing.
    var region = function (st) { var a = attrs(st); return str(a.region_name || a.region) || null; };
    // Kind of warning for the bell, the warning tile and its popup (one name everywhere, u09-11): a DWD event name
    // ("SCHWERE STURMBÖEN" → "Schwere Sturmböen"), else the headline's "… vor STURMBÖEN", else the event, else the
    // headline itself without a lead-in like „Gefahreninformation:“ (NINA), else generic. Only all-caps text is
    // recased, word by word (German nouns), with short joining words kept small.
    var SMALL = /^(mit|und|oder|von|vor|im|in|am|an|bei|bis|der|die|das|den|dem|des|with|and|or|of|de|y|o|con)$/;
    var kind = function (w) {
      var hl = str(w && w.headline);
      var m = hl.match(/vor (.+)$/i);
      var ev = str(w && w.event);
      // DWD names its events in capitals ("SCHWERE STURMBÖEN"); other sources (Meteoalarm "Moderate wind warning")
      // keep the headline first as before.
      var t = ev && ev === ev.toUpperCase() && /[A-ZÄÖÜ]/.test(ev) ? ev : (m ? m[1] : ev)
        || hl.split(' - ')[0].replace(/\s*\d{4}$/, '').replace(/^[^:]{3,30}:\s+/, '');
      if (!t) return 'Wetterwarnung';
      if (t !== t.toUpperCase()) return t.charAt(0).toUpperCase() + t.slice(1);
      return t.toLowerCase().split(/(\s+)/).map(function (p, i) {
        return /^\s+$/.test(p) || (i && SMALL.test(p)) ? p : p.charAt(0).toUpperCase() + p.slice(1);
      }).join('');
    };
    return { list: list, of: of, top: top, sources: sources, siblings: siblings, isSlot: isSlot, isNina: isNina, nina: nina, _details: details, active: active, isLevelSensor: isLevelSensor,
      isAdvance: isAdvance, level: level, severity: severity, region: region, kind: kind };
  })();

  function cfg() {
    var own = (window.casoraSettings && window.casoraSettings('notify')) || {};
    return Object.assign({}, DEFAULTS, own, window.CASORA_NOTIFY_LOCAL || {});
  }

  // The sources picked in the open dashboard's weather warning tiles (entity, variables.sensors), or null without a tile
  // (owner, 01.11.2026: the bell shows the warnings of the tile's source only; it listed every warning sensor of the
  // house while the tile said „Keine Warnungen“ for its own). Memo per dashboard config.
  function pickedWarnings() {
    var lc = window._casoraLovelaceCfg && window._casoraLovelaceCfg();
    if (!lc) return null;
    var M = pickedWarnings.m;
    if (M && M.cfg === lc) return M.ids;
    var ids = [];
    (function walk(x, d) {
      if (!x || typeof x !== 'object' || d > 12) return;
      if (Array.isArray(x)) { x.forEach(function (y) { walk(y, d + 1); }); return; }
      var t = [].concat(x.template || []);
      if (t.some(function (n) { return /^casora_(popup_)?weather_warning$/.test(n); })) {
        var v = x.variables || {};
        [].concat(x.entity || [], Array.isArray(v.sensors) ? v.sensors : []).forEach(function (e) {
          if (typeof e === 'string' && e.indexOf('[[[') < 0 && ids.indexOf(e) < 0) ids.push(e);
        });
      }
      Object.keys(x).forEach(function (k) { if (k !== 'variables') walk(x[k], d + 1); });
    })(lc.views, 0);
    pickedWarnings.m = { cfg: lc, ids: ids.length ? ids : null };
    return pickedWarnings.m.ids;
  }

  // A warning source: the NINA/Meteoalarm prefix from the settings, a DWD level sensor (any name), a warning slot of
  // „Wetter & Warnungen“ or any sensor picked in a weather warning tile (#196: those kept HA's generic
  // „Sicherheitswarnung“ row); isWarning: with a weather warning tile on the dashboard only the source(s) it shows.
  var _hass = null;
  // The picked sources with the other warning slots of their devices (#196: a tile on „Warnung 1“ alone shows
  // Warnung 2–5 too, so the bell does). Memo per picked list and entity registry.
  function pickedSources() {
    var picked = pickedWarnings();
    var E = _hass && _hass.entities;
    if (!picked || !E) return picked;
    var M = pickedSources.m;
    if (M && M.picked === picked && M.E === E) return M.ids;
    pickedSources.m = { picked: picked, E: E, ids: window.casoraWarnings.sources(null, picked, E) };
    return pickedSources.m.ids;
  }
  function isWarnSource(id, st) {
    var p = cfg().warn_prefix;
    var reg = _hass && _hass.entities && _hass.entities[id];
    var picked = pickedSources();
    return (!!p && id.indexOf(p) === 0)
      || (window.casoraWarnings.isLevelSensor(st, id) && !window.casoraWarnings.isAdvance(st, id))
      || window.casoraWarnings.isSlot(reg)
      || window.casoraWarnings.isNina(reg)
      || (!!picked && picked.indexOf(id) > -1);
  }
  function isWarning(id, st) {
    if (!isWarnSource(id, st)) return false;
    var picked = pickedSources();
    return !picked || picked.indexOf(id) > -1;
  }

  // Active as a warning source: binary_sensor on, DWD level > 0 with warnings.
  function warnOn(s) { return s === 'on' || parseInt(s, 10) > 0; }

  // Slot devices in the logbook (Warnung 1–5 of one device): the integration moves its warnings between the slots
  // (a new warning pushes Frost from slot 1 to slot 2, Frost moves back when the other ends), so a slot going off is
  // no all-clear and two slots were two stacks of one device („Terrasse Entwarnung“ and „Entwarnung“). The bell
  // reads such a device as one source: „Wetterwarnung“ when the device's count of active slots rises, „Entwarnung“
  // only when it drops to none, both under the device's first slot. Built per logbook fetch (prepare).
  var _slotLog = null, _slotWatched = null;
  // The watched slots of the device of id, sorted (first = the device's row), or null for a single sensor.
  function slotFamily(id, st) {
    var E = _hass && _hass.entities;
    if (!E || id.indexOf('binary_sensor.') !== 0) return null;
    var fam = [id].concat(window.casoraWarnings.siblings(id, E)).filter(function (x) {
      return x === id || (isWarning(x, _hass.states[x]) && (!_slotWatched || _slotWatched.indexOf(x) > -1));
    });
    if (fam.length < 2) return null;
    return fam.sort(function (a, b) { return a.localeCompare(b, 'en', { numeric: true }); });
  }
  function slotLog(entries) {
    var S = (_hass && _hass.states) || {};
    var out = {}, fams = {}, headOf = {};
    (entries || []).forEach(function (e) {
      var id = e && e.entity_id;
      if (!id || e.state == null) return;
      if (!(id in headOf)) {
        var fam = isWarning(id, S[id]) ? slotFamily(id, S[id]) : null;
        headOf[id] = fam ? fam[0] : null;
        if (fam && !fams[fam[0]]) fams[fam[0]] = { slots: fam, rows: [] };
      }
      if (headOf[id]) fams[headOf[id]].rows.push(e);
    });
    Object.keys(fams).forEach(function (head) {
      var F = fams[head];
      var rows = F.rows.slice().sort(function (a, b) { return Number(a.when) - Number(b.when); });
      // A slot's state before its first change in the window is the other one (the logbook lists changes);
      // a slot without changes kept its current state throughout.
      var on = {};
      F.slots.forEach(function (x) {
        var first = rows.filter(function (r) { return r.entity_id === x && !/^(unavailable|unknown)$/.test(String(r.state)); })[0];
        on[x] = first ? !warnOn(String(first.state)) : !!(S[x] && warnOn(S[x].state));
      });
      var n = function () { return F.slots.filter(function (x) { return on[x]; }).length; };
      rows.forEach(function (r) {
        var s = String(r.state), key = r.entity_id + '@' + r.when;
        if (/^(unavailable|unknown)$/.test(s)) { out[key] = { head: head, v: null }; return; }
        var before = n();
        on[r.entity_id] = warnOn(s);
        var after = n();
        out[key] = { head: head, v: after > before ? 'warn' : before && !after ? 'clear' : null };
      });
    });
    return out;
  }

  // 12 or 24 hours like the dashboard clock (profile, else the HA user's language): „until 2:03 PM“ in English.
  function hhmm(iso, hass) {
    var t = Date.parse(iso || '');
    if (!isFinite(t)) return '';
    var d = new Date(t);
    return typeof window.casoraClockText === 'function' ? window.casoraClockText(hass, window.casoraUse12(hass), d) : '';   // no second copy of the clock rule
  }
  // The warnings banner (55-alerts.js) names the end the same way.
  window.casoraHHMM = hhmm;

  // "… ist offen" öffnet upstream das Schloss-Popup. Wir leiten auf das
  // Türen-&-Fenster-Popup um. Da keine sichtbare Karte dieses Template nutzt,
  // halten wir eine unsichtbare Auslöser-Karte vor, die openTarget() im DOM findet.
  var CONTACT_TPL = 'casora_badge_contact_group';
  var _contactCard = null;

  function ensureContactCard(hass) {
    if (!_contactCard) {
      try {
        var el = document.createElement('button-card');
        el.setConfig({ type: 'custom:button-card', template: CONTACT_TPL });
        el.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;'
          + 'opacity:0;pointer-events:none;';
        el.setAttribute('aria-hidden', 'true');
        document.body.appendChild(el);  // casora-window: none, an off-screen button-card, translated as a button-card
        _contactCard = el;
      } catch (e) {
        return false;
      }
    }
    if (hass) _contactCard.hass = hass;
    return true;
  }

  // Zone → Ortsangabe mit passender Präposition. Feste Zuordnung in
  // CASORA_NOTIFY_LOCAL.zone_phrases, sonst Faustregel nach Wortende.
  function zonePhrase(z, c) {
    var map = c.zone_phrases || {};
    if (map[z]) return map[z];
    if (/arbeit$/i.test(z)) return 'auf der Arbeit';
    if (/(hof|platz|see|strand|hafen|meer|berg)$/i.test(z)) return 'am ' + z;
    if (/(schule|uni|kita|praxis|klinik|firma|stadt|halle|kirche|apotheke|bank)$/i.test(z)) return 'in der ' + z;
    if (/(büro|studio|haus|heim|zentrum|kino|hotel|restaurant|café|cafe|center|markt|park|werk|lager|amt)$/i.test(z)) return 'im ' + z;
    return 'bei ' + z;                               // Personen, Läden, Firmennamen
  }

  function areaName(hass, id) {
    var e = hass.entities && hass.entities[id];
    if (!e) return '';
    var aid = e.area_id || (e.device_id && hass.devices && hass.devices[e.device_id]
      && hass.devices[e.device_id].area_id);
    return (aid && hass.areas && hass.areas[aid] && hass.areas[aid].name) || '';
  }

  // The all-clear is good news: green like the security ok colour, not the red of the warning icon (owner, 15.11.2026).
  var ALL_CLEAR = 'var(--casora-security-ok-color, var(--casora-color-green, #6AAE78))';

  var ext = {
    // Verlauf: welche Entitäten aus dem Logbuch gelesen werden.
    watch: function (hass) {
      _hass = hass;
      var c = cfg();
      var out = [];
      Object.keys(hass.states).forEach(function (id) {
        if (c.post && id === c.mail) out.push(id);
        else if (c.warnings && isWarning(id, hass.states[id])) out.push(id);
      });
      return out;
    },

    // History: the whole logbook of one fetch, before describe() reads it entry by entry (slot devices, slotLog).
    prepare: function (entries, hass, api, ids) {
      _hass = hass;
      _slotWatched = Array.isArray(ids) ? ids : null;
      _slotLog = slotLog(entries);
    },

    // Verlauf: Logbuch-Eintrag -> Zeile. undefined = nicht unsere Entität.
    describe: function (entry, st, prev, api) {
      var c = cfg();
      var id = entry.entity_id || '';
      var s = String(entry.state == null ? '' : entry.state);

      // Alarmanlage (25.09.): "Alarmo umgeschaltet auf Abwesend" statt "Alarm scharf – Abwesend".
      if (id.indexOf('alarm_control_panel.') === 0) {
        var MODE = { armed_home: 'Zuhause', armed_away: 'Abwesend', armed_night: 'Nacht', armed_vacation: 'Urlaub', armed_custom_bypass: 'Bypass' };
        var an = entry.name || (api && api.nameOf ? api.nameOf(st) : '') || 'Alarm';
        // Symbole wie die Alarm-Badge je Zustand (03.10.2026), sec = ruhiges Farbsystem im Mitteilungszentrum.
        var ic = window.casoraSecurityIcon ? window.casoraSecurityIcon(id, s, st && st.attributes) : 'lock-fill';
        // Weich (05.10.2026): dieselben Wörter wie Kachel, Badge und Popup (casoraSecurityWord).
        var sw = window._casoraSoft && window._casoraSoft() && window.casoraSecurityWord ? window.casoraSecurityWord(id, s) : null;
        if (sw && s === 'triggered') sw = 'ausgelöst';
        if (sw) return { label: an + ' ' + sw.replace(/^./, function (c) { return c.toLowerCase(); }), icon: ic, tone: s === 'triggered' ? 'bad' : s === 'disarmed' ? 'warn' : 'good', sec: true };
        if (MODE[s]) return { label: an + ' umgeschaltet auf ' + MODE[s], icon: ic, tone: 'good', sec: true };
        if (s === 'disarmed') return { label: an + ' ausgeschaltet', icon: ic, tone: 'warn', sec: true };
        if (s === 'triggered') return { label: an + ' ausgelöst', icon: ic, tone: 'bad', sec: true };
        return null;
      }

      // Personen in einer Zone: "ist im Büro" statt "ist bei Büro".
      if (id.indexOf('person.') === 0 && s && !{ home: 1, not_home: 1, unknown: 1, unavailable: 1 }[s]) {
        var who = entry.name || (api && api.nameOf ? api.nameOf(st) : id);
        var pic = st && st.attributes && st.attributes.entity_picture;
        return { label: who + ' ist ' + zonePhrase(s, c), tone: 'var(--casora-color-blue, #0A84FF)',
          icon: 'person', image: pic || undefined, imageFit: 'cover', once: 'person:' + who };
      }

      if (id === c.mail) {
        if (s !== 'on' || prev === 'unavailable' || prev === 'unknown') return null;
        return { label: 'Neue Post im Briefkasten', icon: 'mdi:mailbox', tone: 'accent' };
      }

      var slot = _slotLog && _slotLog[id + '@' + entry.when];
      if (slot) {
        // A slot device as one source (slotLog): a running warning of the device stands as a live row above.
        var S = (_hass && _hass.states) || {};
        var live = (slotFamily(slot.head, S[slot.head]) || [slot.head]).some(function (x) { return S[x] && warnOn(S[x].state); });
        if (slot.v === 'warn' && !live) {
          return { label: 'Wetterwarnung', sub: 'Amtliche Warnung', icon: 'exclamation', tone: 'warn', entity: slot.head };
        }
        if (slot.v === 'clear') {
          return { label: 'Entwarnung', sub: 'Wetterwarnung aufgehoben', icon: 'exclamation', tone: 'good', hue: ALL_CLEAR, entity: slot.head };
        }
        return null;
      }
      if (isWarning(id, st)) {
        // Eine laufende Warnung steht schon als Live-Zeile mit Details oben.
        if (warnOn(s) && st && warnOn(st.state)) return null;
        if (warnOn(s)) {
          return { label: 'Wetterwarnung', sub: 'Amtliche Warnung', icon: 'exclamation', tone: 'warn' };
        }
        if (!warnOn(s) && s !== 'unavailable' && s !== 'unknown' && warnOn(prev)) {
          return { label: 'Entwarnung', sub: 'Wetterwarnung aufgehoben', icon: 'exclamation', tone: 'good', hue: ALL_CLEAR };
        }
        return null;
      }

      return undefined;
    },

    // Live-Zeilen: NINA mit Details statt generischer "Sicherheitswarnung",
    // dazu Müllabfuhr heute/morgen.
    standing: function (hass, rows, api) {
      _hass = hass;
      var c = cfg();
      var S = hass.states;
      rows = fixBattery(hass, rows, api, c);
      var out = rows.filter(function (r) {
        // Every warning source leaves the generic safety row – also one the tile does not show (else it came back as
        // „Sicherheitswarnung“).
        return !(r.entity && isWarnSource(r.entity, S[r.entity]) && String(r.id || '').indexOf('casora:safety:') === 0);
      });

      // Kombi-Sensoren: Einzelsensoren ausblenden, Kipp-Stellung als "gekippt".
      var merged = c.contact_merged || {};
      var hidden = {};
      Object.keys(merged).forEach(function (k) {
        if (S[k]) (merged[k] || []).forEach(function (id) { hidden[id] = true; });
      });
      out = out.filter(function (r) {
        return !(String(r.id || '').indexOf('casora:open:') === 0 && hidden[r.entity]);
      });
      // Ohne eingetragenen Kombi-Sensor: Kontakt + Kippsensor desselben Geräts
      // (z. B. Terrassentür) nur einmal melden – der Hauptkontakt gewinnt.
      var R = hass.entities || {}, mainDev = {};
      var isOpenRow = function (r) { return String(r.id || '').indexOf('casora:open:') === 0 && !!r.entity; };
      var devOf = function (id) { return R[id] && R[id].device_id; };
      var isTilt = function (id) {
        var a = (S[id] && S[id].attributes) || {};
        // Nur reine Kippsensoren; ein Kombi-Sensor mit tilt-Attribut ist der Hauptkontakt.
        return /kipp|tilt/i.test(id + ' ' + (a.friendly_name || ''));
      };
      // Gleicher Name ohne „Kippsensor/Kontakt“ zählt auch (zwei Sensoren, ein Kombi-Sensor daneben).
      var normName = function (id) {
        var a = (S[id] && S[id].attributes) || {};
        var n = String(a.friendly_name || '').toLowerCase().replace(/kipp\w*|tilt\w*|kontakt\w*|contact|sensor/g, '').replace(/\s+/g, '');
        return n ? 'n:' + n : 'x:' + id;
      };
      out.forEach(function (r) {
        if (!isOpenRow(r) || isTilt(r.entity)) return;
        if (devOf(r.entity)) mainDev[devOf(r.entity)] = true;
        mainDev[normName(r.entity)] = true;
      });
      out = out.filter(function (r) {
        return !(isOpenRow(r) && isTilt(r.entity) && (mainDev[devOf(r.entity)] || mainDev[normName(r.entity)]));
      });
      out.forEach(function (r) {
        if (String(r.id || '').indexOf('casora:open:') !== 0) return;
        var a = (S[r.entity] && S[r.entity].attributes) || {};
        if (a.tilt === true && typeof r.label === 'string') {
          r.label = r.label.replace(/ ist offen$/, ' ist gekippt');
          // Gekippt = offen: dasselbe Symbol wie die Fenster-/Tür-Badge.
          r.icon = window.casoraSecurityIcon ? window.casoraSecurityIcon(r.entity, 'on', a) : 'window-open';
        }
        // Nur "Fenster"/"Tür" im Namen → Raum davor ("Schlafzimmer Fenster ist offen").
        var m = typeof r.label === 'string' && r.label.match(/^(Fenster|Tür|Tor) (ist .*)$/);
        var room = m && areaName(hass, r.entity);
        if (room) r.label = room + ' ' + m[1] + ' ' + m[2];
      });

      if (c.contact_popup !== false && out.some(function (r) { return String(r.id || '').indexOf('casora:open:') === 0; })
        && ensureContactCard(hass)) {
        out.forEach(function (r) {
          if (String(r.id || '').indexOf('casora:open:') === 0) r.opens = [CONTACT_TPL];
        });
      }

      if (c.warnings) {
        var WR = window.casoraWarnings;
        Object.keys(S).forEach(function (id) {
          var st = S[id];
          if (!isWarning(id, st)) return;
          // One row per warning: a binary_sensor carries one, a DWD level sensor warning_count of them.
          WR.of(st, id, hass).forEach(function (w, i) {
            var until = hhmm(w.end, hass);
            var kind = WR.kind(w);
            out.push({
              id: 'casora:warning:' + id + (i ? ':' + i : ''),
              when: Date.parse(st.last_changed || '') || Date.now(),
              label: 'Wetterwarnung: ' + kind,
              sub: (WARN_LEVEL[w.severity] || 'Warnung') + (until ? ' · bis ' + until : ''),
              icon: 'exclamation',
              tone: w.level >= 3 ? 'bad' : 'warn',
              hue: window.casoraWarnHue(w.severity),
              entity: id,
              // Tap opens the warning popup even without a warning tile on the dashboard (hidden tile of
              // the template for this sensor); without opens it fell back to the plain entity popup (#66).
              opens: ['casora_weather_warning', 'casora_popup_weather_warning'],
              rank: 1,
              seen: [id + '|' + kind + '|' + w.severity + '|' + String(w.end || '')],
            });
          });
        });
      }

      if (c.waste) {
        var now = new Date();
        var today = [];
        var tomorrow = [];
        var W = window.casoraDevice && window.casoraDevice.waste
          ? window.casoraDevice.waste(hass, c.waste_sensors ? { trash_sensors: c.waste_sensors, trash_duty_entity: c.waste_duty } : null)
          : { bins: [], duty: null };
        // #211: a pickup confirmed as put out (waste tile icon or popup, 50-waste-out.js) leaves the bell too; undone, it is back.
        var WO = window._casoraWasteOut;
        var outDays = WO && WO.isOut && WO.isOut(W) ? W.days : null;
        W.bins.forEach(function (b) {
          if (outDays != null && b.days === outDays) return;
          if (b.days === 0) today.push(b.label);
          else if (b.days === 1) tomorrow.push(b.label);
        });
        // The Home zone's hour and midnight (as an instant): the "today until" / "tomorrow from" gates count there.
        var hw = window.casoraHomeWall(now, hass);
        var day0 = now.getTime() - ((hw.hour * 60 + hw.minute) * 60 + hw.second) * 1000 - now.getTime() % 1000;
        // Tap opens the waste tile's popup, like tapping the tile (without opens or entity the row was not tappable).
        var WASTE_OPENS = ['casora_trash'];
        var dutyText = W.duty === null ? null
          : (W.duty ? 'Du bist diesen Monat dran' : 'Du bist diesen Monat nicht dran');

        if (today.length && hw.hour < c.waste_until_hour) {
          out.push({
            id: 'casora:waste:today:' + W.today,
            when: day0,
            label: 'Abfall heute',
            sub: today.join(', '),
            icon: 'trash',
            tone: 'accent',
            opens: WASTE_OPENS,
          });
        }
        if (tomorrow.length && hw.hour >= c.waste_from_hour) {
          out.push({
            id: 'casora:waste:tomorrow:' + W.today,
            when: day0 + c.waste_from_hour * 3600000,
            label: 'Abfall morgen',
            sub: tomorrow.join(', ') + (dutyText ? ' · ' + dutyText : ''),
            icon: 'trash',
            tone: 'accent',
            opens: WASTE_OPENS,
          });
        }
      }

      /* Haushaltsgeräte: fällige Pflege / Störungen (gleiche Helfer wie die Startseite).
         Tipp öffnet über die Dashboard-Karte das Geräte-Popup. */
      (c.appliance_care || [])
        .forEach(function (x) {
          var h = S[x[0]], dev = S[x[1]];
          if (!h || h.state !== 'on' || !dev) return;
          var items = [], bad = false;
          try {
            if (x[3] === 'dishwasher' && window._casoraDish) {
              var dc = window._casoraDish.resolve(dev, { appliance_state: x[1] }, S, hass);
              window._casoraDish.todo(dc, S).forEach(function (t) { items.push(t[0]); if (t[1] === 'bad') bad = true; });
            } else if (window._casoraLaundry) {
              items = window._casoraLaundry.due(dev, { appliance_state: x[1], device_type: x[3] === 'dryer' ? 'dryer' : null }, S)
                .map(function (t) { return t + ' fällig'; });
            }
          } catch (e) {}
          out.push({
            id: 'casora:care:' + x[0],
            when: Date.parse(h.last_changed || '') || Date.now(),
            label: x[2] + ': ' + (items[0] || 'Pflege fällig'),
            sub: items.length > 1 ? items.slice(1).join(', ') : 'Zum Öffnen tippen',
            icon: x[3],
            tone: bad ? 'bad' : 'warn',
            entity: x[1],
            seen: [x[0] + '|' + items.join(',')],
          });
        });

      return out;
    },
  };

  window.CASORA_NOTIFY_EXTENSIONS = (window.CASORA_NOTIFY_EXTENSIONS || []).concat([ext]);
})();

// ── Desktop: Tablet-Navbar (Glas-Pille) ausrichten ────────────────────────
// Die Pille hängt direkt am Dokument (persistentHost), erbt also nur globale
// Variablen. Nur für Maus-Geräte, das echte Tablet bleibt unverändert.
(function () {
  if (document.getElementById('casora-desktop-navpill')) return;
  var st = document.createElement('style');
  st.id = 'casora-desktop-navpill';
  st.textContent = '@media (hover: hover) and (pointer: fine), (min-width: 1601px) { html {'
    + ' --casora-chrome-row-top-tablet: 33px;'        /* mittig zu den runden Knöpfen oben rechts */
    + ' --casora-chrome-side-reserve-tablet: 265px;'  /* Platz für HA-Seitenleiste bzw. Knöpfe */
    + ' } }'
    /* Aktiv-Markierung: seitlich optisch gleicher Abstand wie oben/unten
       (an der runden Kappe wirken 4px enger als an der geraden Kante) */
    + ' html { --casora-nav-pill-inset-x-tablet: 6px; }';
  document.head.appendChild(st);
})();


// ── Desktop: Glas-Pille im Inhaltsbereich zentrieren (27.09.2026) ─────────────
// Die Pille hängt fest am Fenster und wurde über die volle Breite zentriert –
// mit offener HA-Seitenleiste lag sie links über der Leiste und rechts über den
// runden Knöpfen. Hier bekommt sie den Bereich neben der Seitenleiste, mit
// Platz für die Knöpfe; bei vielen Räumen scrollt sie in sich.
(function () {
  if (window._casoraPillPlace) return;
  window._casoraPillPlace = true;
  /* From 768 px, where the phone redirect ends (max-width 767px, casora-redirect.js); 769 left 768 without a bar
     (Prüfrunde d05-01). */
  /* Wider than the tablet range (1600px) is desktop whatever the pointer reports (#338, casora_room). */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px), (min-width: 1601px)');
  var RESERVE = 275;   // runde Knöpfe rechts (und gleich viel links, damit die Pille mittig bleibt)
  function walk(root, sel, out, d) {
    if (!root || d > 10 || !root.querySelectorAll) return;
    root.querySelectorAll(sel).forEach(function (e) { out.push(e); });
    root.querySelectorAll('*').forEach(function (e) { if (e.shadowRoot) walk(e.shadowRoot, sel, out, d + 1); });
  }
  function lovelacePanel() {
    try {
      var ha = document.querySelector('home-assistant');
      var main = ha && ha.shadowRoot && ha.shadowRoot.querySelector('home-assistant-main');
      var res = main && main.shadowRoot && main.shadowRoot.querySelector('partial-panel-resolver');
      return (res && (res.querySelector('ha-panel-lovelace') || (res.shadowRoot && res.shadowRoot.querySelector('ha-panel-lovelace')))) || null;
    } catch (e) { return null; }
  }
  var cache = { host: null, panel: null, at: 0 }, t0 = Date.now();
  /* The narrow pill's left margin inside the content (content starts at left): 20 px from the edge, or 12 px after
     the clock's right edge when a clock stands in that row (d05-09). */
  window._casoraPillLeft = function (left) {
    var cr = Number(window._casoraClockRight) || 0;
    // Up, never to the nearest pixel: the clock guard hides the clock when the pill is less than 12 px away, and a
    // clock edge at x.1–x.4 rounded down to 11.x px (the clock vanished depending on the time's digits, r623).
    return Math.max(20, cr > 0 ? Math.ceil(cr - left + 12) : 0);
  };
  /* #268: the left edge of the Now Playing wave in the bar's row while it shows (0 without one). The wave is a
     custom field of the room card (casora_now_playing_header registers itself in window._casoraWaves); it widens the
     round buttons on the right, which the fixed reserve did not know. Unscaled box: the wave grows in with a scale. */
  window._casoraPillRight = function (barTop, barBottom) {
    var best = 0, set = window._casoraWaves;
    if (!set) return 0;
    set.forEach(function (card) {
      if (!card.isConnected) { set.delete(card); return; }
      var wv = card.shadowRoot && card.shadowRoot.querySelector('.np-head-wave');
      if (!wv || getComputedStyle(wv).getPropertyValue('--np-head-open').trim() !== '1') return;
      var r = wv.getBoundingClientRect();
      if (!r.width || !r.height || (barBottom > barTop && (r.bottom <= barTop || r.top >= barBottom))) return;
      var l = (r.left + r.right) / 2 - wv.offsetWidth / 2;
      if (!best || l < best) best = l;
    });
    return best;
  };
  setInterval(function () {
    if (document.hidden) return;
    /* Casora (06.10.2026): Die Suche durch den ganzen Baum samt Shadow-DOM lief alle 3 s
       auf jedem Gerät – am Handy der größte Leerlauf-Verbrauch. Ohne Maus wird nur eine
       schon gefundene Leiste zurückgesetzt (nie gesucht); mit Maus neu suchen, wenn die
       Leiste fehlt (in den ersten 20 s wie bisher sofort, danach höchstens alle 3 s) oder weg ist, sonst nur alle 30 s zur Sicherheit. */
    if (!fine.matches) {
      var h0 = cache.host, st0 = h0 && h0.shadowRoot && h0.shadowRoot.getElementById('casora-desk-pill');
      if (st0) { st0.remove(); h0.style.left = ''; h0.style.width = ''; h0.removeAttribute('data-casora-narrow'); }
      return;
    }
    var age = Date.now() - cache.at;
    if (age > 30000 || (!cache.host && (age > 3000 || Date.now() - t0 < 20000)) || (cache.host && !cache.host.isConnected)
        || (cache.panel && !cache.panel.isConnected)) {
      var h = [], p = [];
      // Nav bars register themselves (casora-core.js); the panel sits at a fixed place in HA's tree.
      // Walk the page only when either is not found that way.
      if (window._casoraNavBars) window._casoraNavBars.forEach(function (b) { h.push(b); });
      else walk(document, 'casora-nav-bar', h, 0);
      var lp = lovelacePanel();
      if (lp) p.push(lp); else walk(document, 'ha-panel-lovelace', p, 0);
      cache = { host: h.filter(function (x) { return x.isConnected; })[0] || null, panel: p[0] || null, at: Date.now() };
    }
    var host = cache.host;
    if (!host || host._variant !== 'tablet' || !host.shadowRoot) return;
    var st = host.shadowRoot.getElementById('casora-desk-pill');
    var left = cache.panel ? Math.max(0, Math.round(cache.panel.getBoundingClientRect().left)) : 0;
    var w = window.innerWidth - left;
    var max = Math.max(240, w - 2 * RESERVE);
    /* Casora (30.09.2026): Schmaler Inhaltsbereich (Tablet-Breite 1024 mit offener
       Seitenleiste = 768 px): die symmetrische Reserve ließ nur die 240-px-Mindestbreite
       übrig – zwei bis drei Räume, Namen abgeschnitten („aschküche“). Rechts brauchen
       nur die runden Knöpfe Platz; links liegt die Uhr, die der Uhr-Wächter unten
       ausblendet, sobald die Pille über ihr liegt. Also rechts Knöpfe freihalten,
       links fast bis zum Rand, und die Pille in diesem Bereich zentrieren. */
    var narrow = w - 2 * RESERVE < 420;
    if (narrow) {
      /* d05-09 (owner, 26.11.2026): the clock is not hidden under the pill any more – the pill starts beside it
         (window._casoraClockRight, measured by the clock guard below; 0 without a clock). */
      var RIGHT = 232, LEFT = window._casoraPillLeft(left);
      left += LEFT;
      w = Math.max(240, w - LEFT - RIGHT);
      max = w;
    }
    /* #268: the bar ends a gap before the wave like the wave before the bell (12 px), with or without it. */
    var bb = host.shadowRoot.querySelector('.bar'), br = bb && bb.getBoundingClientRect();
    var wl = window._casoraPillRight(br ? br.top : 0, br ? br.bottom : 0);
    if (wl > 0) {
      var limit = wl - 12;
      if (narrow) { w = Math.max(240, Math.min(w, limit - left)); max = w; }
      else max = Math.max(240, Math.min(max, Math.floor(2 * (limit - (left + w / 2)))));
    }
    if (!st) {
      st = document.createElement('style'); st.id = 'casora-desk-pill';
      st.textContent = '.bar { max-width: var(--casora-desk-pill-max, none) !important; overflow-x: auto !important; scrollbar-width: none; } .bar::-webkit-scrollbar { display: none; }'
        /* schmal: etwas engere Namen, damit mehr Räume in die Pille passen */
        + ' :host([data-casora-narrow]) .label { padding: 0 var(--casora-nav-label-pad-x-tablet-narrow, 12px) !important; font-size: 15px !important; }'
        + ' :host([data-casora-narrow]) .route + .route { margin-left: 2px !important; }';
      host.shadowRoot.appendChild(st);
    }
    if (host.hasAttribute('data-casora-narrow') !== narrow) host.toggleAttribute('data-casora-narrow', narrow);
    var L = left + 'px', W = w + 'px', M = max + 'px';
    if (host.style.left !== L) host.style.left = L;
    if (host.style.width !== W) host.style.width = W;
    if (host.style.getPropertyValue('--casora-desk-pill-max') !== M) host.style.setProperty('--casora-desk-pill-max', M);
  }, 400);
})();

// ── Desktop: Uhrzeit nicht unter der Glas-Pille (27.09.2026) ──────────────────
// Die Uhr sitzt links in derselben Zeile wie die Pille. Viele Räume machen die
// Pille so breit, dass sie über der Uhr liegt – dann die Uhr ausblenden, bis
// wieder Platz ist (breiteres Fenster, Seitenleiste zu).
(function () {
  if (window._casoraTimeGuard) return;
  window._casoraTimeGuard = true;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine), (min-width: 1601px)');
  var els = { bar: null, times: [], at: 0 };
  // One walk for both: the bar and the clocks (was a whole-page walk each, every 30 s).
  function walk(root, bars, times, d) {
    if (!root || d > 14 || !root.querySelectorAll) return;
    root.querySelectorAll('casora-nav-bar').forEach(function (e) { bars.push(e); });
    root.querySelectorAll('#time').forEach(function (e) { times.push(e); });
    root.querySelectorAll('*').forEach(function (e) { if (e.shadowRoot) walk(e.shadowRoot, bars, times, d + 1); });
  }
  function find() {
    var bars = [], times = [];
    walk(document, bars, times, 0);
    var host = bars.filter(function (b) { return b.isConnected; })[0];
    els = { bar: host && host.shadowRoot && host.shadowRoot.querySelector('.bar'), times: times, at: Date.now() };
  }
  // With the date shown, time and date count one by one (#337): a large clock's wide date lies below the pill and must
  // not hide the clock.
  function linesOf(t) {
    var bc = t.querySelector && t.querySelector('button-card'), two = bc && bc.shadowRoot && bc.shadowRoot.querySelector('.casora-clock-date');
    var r = t.getBoundingClientRect();
    return two && two.children.length ? [].map.call(two.children, function (c) { return c.getBoundingClientRect(); }) : [r];
  }
  setInterval(function () {
    if (!fine.matches || document.hidden) return;
    /* Neu suchen nur, wenn Leiste/Uhr fehlen oder weg sind (höchstens alle 4 s), sonst alle 30 s. */
    var age = Date.now() - els.at;
    if (age > 30000 || (els.bar && !els.bar.isConnected)
        || (age > 4000 && (!els.bar || !els.times.length || els.times.some(function (t) { return !t.isConnected; })))) find();
    var b = els.bar && els.bar.getBoundingClientRect();
    // d05-09: the right edge of the clock in the pill's row, for the narrow pill to start beside it (_casoraPillLeft).
    var cr = 0;
    els.times.forEach(function (t) {
      if (!t.isConnected) return;
      var hit = false;
      linesOf(t).forEach(function (r) {
        if (!(r.width > 0) || (b && !(r.bottom > b.top && r.top < b.bottom))) return;
        cr = Math.max(cr, r.right);
        if (b && b.width > 0 && r.right + 12 > b.left && r.left < b.right + 12) hit = true;
      });
      var want = hit ? 'hidden' : '';
      if (t.style.visibility !== want) t.style.visibility = want;
    });
    window._casoraClockRight = cr;
  }, 700);
})();

// ── HA-Kopfzeile ausblenden (27.09.2026, seit 1.3.2 auch neben kiosk-mode) ─────
// Casora-Dashboards speichern kiosk_mode.hide_header (Standard: an). Casora blendet
// die Kopfzeile dann selbst aus (mit oder ohne das Zusatzmodul kiosk-mode) –
// sonst liegen HA-Tabs und Knöpfe über der Glas-Navigation. Mit ?edit=1
// oder im Bearbeitungsmodus bleibt sie sichtbar.
(function () {
  if (window._casoraHeaderGuard) return;
  window._casoraHeaderGuard = true;
  var ID = 'casora-hide-header';
  var CSS = '.header, .toolbar { display: none !important; }'
    + ' #view { padding-top: env(safe-area-inset-top) !important; min-height: 100vh !important; }'
    + ' :host { --header-height: 0px !important; }';
  function root() {
    try {
      var r = document.querySelector('home-assistant').shadowRoot.querySelector('home-assistant-main').shadowRoot;
      var p = r.querySelector('partial-panel-resolver');
      var l = p && p.querySelector('ha-panel-lovelace');
      return l && l.shadowRoot && l.shadowRoot.querySelector('hui-root');
    } catch (e) { return null; }
  }
  function want(hr) {
    // Auch mit kiosk-mode: Der blendet beim ersten Laden (App, leerer Cache) die Kopfzeile aus, ließ aber ihren
    // Platz (--header-height 56) im Abstand oben stehen – der Seitenkopf rutschte 56 px nach unten, bis zum
    // Neuladen (iPhone-Messung 11.10.2026). Casoras Regel ist dieselbe Absicht und schadet neben kiosk-mode nicht.
    if (/[?&](edit=1|disable_km)/.test(location.search)) return false;   // kiosk-mode: ?disable_km zeigt die Kopfzeile
    var ll = hr.lovelace;
    if (!ll || !ll.config || ll.editMode) return false;
    var km = ll.config.kiosk_mode;
    if (!km) return false;
    var phone = window.matchMedia('(max-width: 767px)').matches;
    var ms = km.mobile_settings;
    return !!(phone && ms && ms.hide_header !== undefined ? ms.hide_header : km.hide_header);
  }
  // Readiness belongs here: tile loading asks for a result without knowing this style's ID or CSS.
  window._casoraHeaderReady = function (hr) {
    return !hr || !hr.shadowRoot || !want(hr) || !!hr.shadowRoot.getElementById(ID);
  };
  var lastOn;
  function tick() {
    var hr = root();
    if (!hr || !hr.shadowRoot) return;
    var st = hr.shadowRoot.getElementById(ID);
    var on = want(hr);
    var changed = lastOn !== undefined && on !== lastOn;
    lastOn = on;
    if (on && !st) {
      st = document.createElement('style'); st.id = ID; st.textContent = CSS;
      hr.shadowRoot.appendChild(st);
      changed = true;
    } else if (!on && st) {
      st.remove();
      changed = true;
    }
    if (changed && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new Event('casora-header-readiness-changed'));
    }
  }
  window._casoraHeaderTick = tick;
  setInterval(tick, 300);
})();

// ── Übersetzung für den Popup-Baukasten (27.09.2026) ──────────────────────────
// Die Bausteine von window._casoraUI (hero, group, segments …) liefern fertiges
// HTML, das teils direkt ins Popup geschrieben wird. Ihre Ausgabe hier einmal
// durch window.casoraTr schicken (bei Deutsch ohne Wirkung).
(function () {
  if (window._casoraUITr) return;
  window._casoraUITr = true;
  var SKIP = { esc: 1, prime: 1, icon: 1, tokens: 1, v: 1 };
  function wrap(UI) {
    if (!UI || UI.__tr) return;
    Object.keys(UI).forEach(function (k) {
      var f = UI[k];
      if (SKIP[k] || typeof f !== 'function') return;
      UI[k] = function () {
        var out = f.apply(this, arguments);
        return typeof out === 'string' && window.casoraTr ? window.casoraTr(out) : out;
      };
    });
    UI.__tr = true;
  }
  (function tryWrap(n) {
    if (window._casoraUI) wrap(window._casoraUI);
    else if (n < 200) setTimeout(function () { tryWrap(n + 1); }, 50);
  })(0);
})();

// ── Popup-Tippschutz beim Drücken (24.09.2026) ─────────────────────────────
// Mit der Maus kommt der Klick beim Popup erst an, wenn die angeklickte Kachel
// (z. B. Lampen-Icon im Licht-Gruppen-Popup) schon neu gezeichnet wird – der
// Hintergrund-Test des Popups findet dann keine Kachel und schließt es. Darum
// schon beim Drücken prüfen: liegt der Zeiger auf einer Kachel, ist der folgende
// Klick kein Tipp auf den Hintergrund.
(function () {
  if (window._casoraDownGuard) return;
  window._casoraDownGuard = true;
  document.addEventListener('pointerdown', function (ev) {
    var pop = window.casoraPopup && window.casoraPopup.element;
    if (!pop || !pop.hasAttribute('open') || !pop.content || typeof pop._overWidget !== 'function') return;
    var p = (ev.composedPath && ev.composedPath()) || [];
    if (p.indexOf(pop.content) === -1) return;
    try {
      if (pop._overWidget(ev)) {
        window._casoraSuppressDismiss = Math.max(window._casoraSuppressDismiss || 0, Date.now() + 1500);
      }
    } catch (e) {}
  }, true);
})();

// Badge-Reihen der Raumkarte seitwärts blättern (30.09.2026): Eine aufgeklappte
// Unter-Badge-Reihe (Szenen, Beleuchtung, Klima …) war breiter als der Bildschirm und
// ließ sich nicht verschieben. Die Raumkarte ruft das bei jedem Zeichnen auf (einmal je
// Reihe verdrahtet). Reicht der Platz, bleibt die Reihe overflow:visible (die Einflug-
// Animation von oben bleibt ungeschnitten); ist sie zu breit, bekommt sie data-cs-scroll
// (CSS in casora_room: overflow-x:auto) und einen weichen Rand (data-cs-fade l/r) auf der
// Seite, auf der noch Badges liegen. Touch und Trackpad seitwärts bleiben nativ; das
// Mausrad (senkrecht) scrollt die Reihe, solange sie in diese Richtung kann, an den Enden
// wieder die Seite; Ziehen mit der Maus ab 6 px, der Klick danach wird geschluckt –
// wie die Kachelreihe in smart-row.js.
window._casoraBadgeRows = function (root) {
  if (!root || !root.querySelectorAll) return;
  var rows = root.querySelectorAll('#badges, #badges_climate, #badges_presence, #badges_media, '
    + '#badges_lights, #badges_security, #badges_energy, #badges_scenes, '
    // Handy (casora_mobile_filter_badges / casora_mobile_sensor_chips): dieselben weichen Ränder.
    + '#climate_row, #security_row, #energy_row, #rooms_row, '
    // Raumseite am Handy: Unter-Reihen der Sammel-Badges (wie am Desktop, 05.10.2026).
    + '#room_sub_climate, #room_sub_security, #room_sub_lights, #room_sub_presence, #room_sub_energy, #room_sub_media');
  if (!rows.length) {
    // Erstes Zeichnen: die Felder stehen erst nach dem Rendern im Schatten-DOM.
    // Höchstens 20 Versuche (6 s) – Karten ohne Badge-Reihen sollen nicht ewig nachfragen.
    if (!root._casoraBrWait && (root._casoraBrTries || 0) < 20) {
      root._casoraBrWait = true;
      root._casoraBrTries = (root._casoraBrTries || 0) + 1;
      setTimeout(function () { root._casoraBrWait = false; window._casoraBadgeRows(root); }, 300);
    }
    return;
  }
  root._casoraBrTries = 0;
  Array.prototype.forEach.call(rows, window._casoraFadeRow);
};

// Eine waagrecht scrollende Reihe verdrahten (weicher Rand data-cs-fade l/r, Mausrad,
// Ziehen mit der Maus). Mehrfach aufrufen ist unschädlich: ab dem zweiten Mal wird nur
// neu gemessen. Auch für die Raum-Chips im Licht-Popup (casora_popup_light, 03.10.2026);
// den Maskenverlauf liefert die jeweilige Karte per CSS.
window._casoraFadeRow = function (row) {
  if (!row || !row.addEventListener) return;
  if (row._casoraBr) { row._casoraBr(); return; }
  var max = function () { return row.scrollWidth - row.clientWidth; };
  // Was wirklich übersteht (03.10.2026): WebKit (Safari, HA-App am Mac) zählt bei den
  // Badges abgeschnittenen Inhalt (ha-card overflow:hidden) in scrollWidth mit – je Badge
  // bis ~9 px. Eine Reihe mit Platz bis zum Kartenrand galt so als zu breit und blieb rechts
  // ausgeblendet. Maßgeblich ist darum der rechte Rand der sichtbaren Kästen (button-card
  // als Ganzes, in abschneidende Kästen nicht hinein), Schatten-DOM eingeschlossen.
  var real = function () {
    var r = row.getBoundingClientRect();
    var right = -Infinity, n = 0;
    var walk = function (el, d) {
      var kids = (el.shadowRoot || el).children;
      for (var i = 0; i < kids.length && n < 400; i++) {
        var k = kids[i];
        n++;
        var b = k.getBoundingClientRect();
        if (b.width > 0 && b.right > right) right = b.right;
        if (d > 7 || k.localName === 'button-card') continue;
        if (k.shadowRoot || k.children.length) {
          var ov = getComputedStyle(k).overflowX;
          if (ov === 'visible' || k.shadowRoot) walk(k, d + 1);
        }
      }
    };
    walk(row, 0);
    if (right === -Infinity) return max();
    var pad = parseFloat(getComputedStyle(row).paddingRight) || 0;
    return Math.ceil(right - r.left - row.clientLeft + row.scrollLeft + pad - row.clientWidth);
  };
  var edges = function () {
    var m = max();
    // Nur wenn auch die Kästen überstehen (sonst Rundung/Phantom-Breite, s. real()).
    if (m > 2 && real() <= 2) m = 0;
    var over = m > 2 && row.clientWidth > 0;
    if (over !== row.hasAttribute('data-cs-scroll')) row.toggleAttribute('data-cs-scroll', over);
    if (!over && row.scrollLeft) row.scrollLeft = 0;
    var f = !over ? '' : ((row.scrollLeft > 2 ? 'l' : '') + (row.scrollLeft < m - 2 ? ' r' : '')).trim();
    if ((row.getAttribute('data-cs-fade') || '') !== f) {
      if (f) row.setAttribute('data-cs-fade', f); else row.removeAttribute('data-cs-fade');
    }
  };
  var queued = false;
  var now = function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; edges(); });
  };
  // Aufklappen: die Badges bekommen ihre Breite erst nach ein paar Bildern.
  var settle = null, settle2 = null;
  var ro = null;
  var later = function () {
    // Reihe aus dem DOM (Karte neu gezeichnet): Beobachter abmelden; kommt sie wieder,
    // meldet der nächste Aufruf der Raumkarte ihn neu an.
    if (!row.isConnected) {
      if (ro) { ro.disconnect(); ro = null; }
      clearTimeout(settle);
      clearTimeout(settle2);
      return;
    }
    if (!ro && window.ResizeObserver) { ro = new ResizeObserver(later); ro.observe(row); }
    now();
    clearTimeout(settle);
    clearTimeout(settle2);
    settle = setTimeout(now, 450);
    // Noch einmal nach der Einflug-Federung: deren Überschwinger (wenige px) darf nicht die
    // letzte Messung sein – danach meldet sich sonst nichts mehr (keine Größenänderung).
    settle2 = setTimeout(now, 1200);
  };
  row._casoraBr = later;
  var scrolls = function () { return row.hasAttribute('data-cs-scroll') && max() > 1; };
  row.addEventListener('wheel', function (e) {
    if (e.ctrlKey || !scrolls()) return;
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; // Trackpad/Shift seitwärts: nativ
    var unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? row.clientWidth : 1;
    var dy = e.deltaY * unit;
    if ((dy > 0 && row.scrollLeft >= max() - 1) || (dy < 0 && row.scrollLeft <= 0)) return;
    e.preventDefault();
    row.scrollLeft += dy;
  }, { passive: false });
  var drag = null;
  var move = function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) { drag.moved = true; row.style.cursor = 'grabbing'; }
    e.preventDefault();
    row.scrollLeft = drag.left - dx;
  };
  var end = function () {
    if (!drag) return;
    var moved = drag.moved;
    drag = null;
    row.style.cursor = '';
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerup', end, true);
    window.removeEventListener('pointercancel', end, true);
    if (moved) {
      // Der Klick nach echtem Ziehen löst keine Badge aus.
      var eat = function (ev) { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(function () { window.removeEventListener('click', eat, true); }, 0);
    }
  };
  row.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !scrolls()) return;
    drag = { x: e.clientX, left: row.scrollLeft, moved: false };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
  });
  row.addEventListener('dragstart', function (e) { if (drag && drag.moved) e.preventDefault(); });
  row.addEventListener('scroll', now, { passive: true });
  // Fenstergröße deckt der ResizeObserver ab (in later() angemeldet) – kein window-resize.
  setTimeout(later, 600);
  later();
};

// ── Handy-Startseite: Abstand Kopfleiste → „Zuhause“ nach langer Pause (05.10.2026) ─────────
// Gemeldet: Nach längerer Zeit im Hintergrund stand die Zeile „Zuhause / Wetter“ am Handy rund
// 150 px zu tief unter der Kopfleiste; Aktualisieren behob es. Im Test (WebKit: Viewport-
// Wechsel, verstecken/zeigen, pageshow, Verbindungsabbruch) ließ es sich nicht nachstellen.
// Darum hier robust: Den natürlichen Abstand des Kopfs zum Seitenanfang einmal merken; nach
// Rückkehr (pageshow, sichtbar nach ≥ 20 s im Hintergrund) neu messen; Größenwechsel merken nur neu. Ist der Kopf
// mehr als 40 px tiefer, erst alles neu berechnen lassen (resize-Ereignis), hilft das nicht,
// die Seite neu laden. Was dabei auffiel, steht in localStorage „casora.gapTrace“ (Diagnose).
(function () {
  if (window._casoraGapGuard) return;
  window._casoraGapGuard = true;
  var MQ = window.matchMedia('(max-width: 767px) and (orientation: portrait)');
  var natural = null, hiddenAt = 0, backAt = 0, busy = false;
  function isHead(e) {
    var t = e._config && e._config.template;
    return [].concat(t || []).indexOf('casora_mobile_weather') > -1;
  }
  function findHead() {
    var hit = null;
    (function walk(r, d) {
      if (hit || !r || d > 14 || !r.querySelectorAll) return;
      var list = r.querySelectorAll('button-card');
      for (var i = 0; i < list.length; i++) if (isHead(list[i])) { hit = list[i]; return; }
      var all = r.querySelectorAll('*');
      for (var j = 0; j < all.length && !hit; j++) if (all[j].shadowRoot) walk(all[j].shadowRoot, d + 1);
    })(document, 0);
    return hit;
  }
  function viewOf(el) {
    var n = el;
    for (var i = 0; i < 30 && n; i++) {
      if (n.tagName === 'HUI-VIEW') return n;
      n = n.parentElement || (n.getRootNode && n.getRootNode().host) || null;
    }
    return null;
  }
  function measure() {
    if (!MQ.matches || !/-mobile\//.test(location.pathname)) return null;
    var h = findHead(), v = h && viewOf(h);
    if (!h || !v) return null;
    var hr = h.getBoundingClientRect(), vr = v.getBoundingClientRect();
    if (!hr.height || !vr.height) return null;
    return { gap: Math.round(hr.top - vr.top), head: h, view: v };
  }
  function trace(m, why) {
    try {
      var out = { at: new Date().toISOString(), why: why, natural: natural, gap: m.gap,
        ih: window.innerHeight, vv: window.visualViewport ? Math.round(window.visualViewport.height) : null, chain: [] };
      var n = m.head;
      for (var i = 0; i < 12 && n && n !== m.view; i++) {
        var s = n.previousElementSibling, sib = [];
        while (s) { var r = s.getBoundingClientRect(); if (r.height > 4) sib.push((s.tagName || '') + ':' + Math.round(r.height)); s = s.previousElementSibling; }
        var cs = getComputedStyle(n);
        out.chain.push((n.tagName || '') + ' mt=' + cs.marginTop + ' pt=' + cs.paddingTop + (sib.length ? ' vor=' + sib.join(',') : ''));
        n = n.parentElement || (n.getRootNode && n.getRootNode().host) || null;
      }
      var all = JSON.parse(localStorage.getItem('casora.gapTrace') || '[]');
      all.push(out);
      localStorage.setItem('casora.gapTrace', JSON.stringify(all.slice(-5)));
    } catch (e) {}
  }
  function check(why) {
    if (busy) return;
    var m = measure();
    if (!m) return;
    if (natural == null) { natural = m.gap; return; }
    if (m.gap <= natural + 40) { if (m.gap < natural) natural = m.gap; return; }
    busy = true;
    trace(m, why);
    window.dispatchEvent(new Event('resize'));
    setTimeout(function () {
      var m2 = measure();
      busy = false;
      if (!m2 || m2.gap <= natural + 40) return;
      trace(m2, why + ':reload');
      // Nicht mitten in einer Bedienung: offenes Popup oder Raum lässt die Seite stehen.
      if (window.casoraPopup && window.casoraPopup.surface) return;
      // Nie in einer Schleife: höchstens ein Neuladen pro Minute.
      try { if (Date.now() - Number(sessionStorage.getItem('casora.gapReload') || 0) < 60000) return; } catch (e) {}
      try { sessionStorage.setItem('casora.gapReload', String(Date.now())); } catch (e) {}
      location.reload();
    }, 900);
  }
  // Erste Messung, wenn die Seite steht (einmal nach dem Laden, nur Startseite ohne Filter).
  var tries = 0;
  var iv = setInterval(function () {
    if (++tries > 40 || natural != null) { clearInterval(iv); return; }
    if (document.hidden) return;
    var m = measure();
    if (m) natural = m.gap;
  }, 1500);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt >= 20000) { backAt = Date.now(); setTimeout(function () { check('visible'); }, 1500); }
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { backAt = Date.now(); setTimeout(function () { check('pageshow'); }, 1500); } });
  // Größe/Drehung ändern den Abstand zu Recht (Schriftgröße, Querformat): dann nur neu merken,
  // nie neu laden. Gilt für window- und visualViewport-resize, solange die Seite sichtbar ist.
  var rt = null;
  function remeasure() {
    if (document.hidden) return;
    clearTimeout(rt);
    rt = setTimeout(function () {
      // Kurz nach der Rückkehr entscheidet check(), nicht das Neu-Merken (iOS meldet dabei oft ein resize).
      if (busy || Date.now() - backAt < 6000) return;
      var m = measure(); if (m) natural = m.gap;
    }, 1500);
  }
  window.addEventListener('resize', remeasure);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', remeasure);
})();

/* Klima sub-badges in the air quality badge's tones (owner, 27.10.2026): 0 good (green), 1 medium (orange), 2 bad
   (red). Temperature in °C (a °F reading is converted first): 19–24 good, 17–19 and 24–26 medium, outside bad.
   Humidity: 40–60 % good, 30–40 and 60–70 % medium, outside bad. null: no reading. unit: the sensor's
   unit_of_measurement (°F/F → Fahrenheit), else °C. Used by the badges (casora_badge_temp/_humidity) and the
   phone's Klima popup (35-phone-hub.js). dev/unit/comfort_level.mjs */
// aq-sensors:begin
/* #384: the readings an air quality badge and its popup rate. sensors: the room's readings (Studio, „Popup detail“);
   quality: the room's air quality sensor. A quality sensor that reports a number of a reading with known limits (CO₂,
   PM2.5, PM10, VOC, NO₂, CO: by device class, else by its id, as the limits in casora_climate_popup) is one of the
   readings, in front. Before, such a sensor was rated by a word in its state only: a CO₂ sensor in ppm gave a bare
   number on the badge and the temperature wheel in the popup. A word state or a number without known limits (a bare
   score) adds nothing. dev/unit/air_quality_numeric_sensor.mjs */
window.casoraAqSensors = function (sensors, quality, states) {
  var list = (Array.isArray(sensors) ? sensors : []).filter(Boolean);
  if (!quality || typeof quality !== 'string' || list.indexOf(quality) > -1) return list;
  var st = states && states[quality];
  var raw = st ? String(st.state == null ? '' : st.state).trim() : '';
  if (!raw || !isFinite(Number(raw))) return list;
  var id = quality.toLowerCase(), dc = String((st.attributes || {}).device_class || '').toLowerCase();
  if (dc === 'temperature' || dc === 'humidity') return list;
  var known = /^(carbon_dioxide|carbon_monoxide|pm25|pm10|nitrogen_dioxide)$/.test(dc) || dc.indexOf('volatile_organic') > -1
    || /pm25|pm2_5|pm10|co2|carbon_dioxide|kohlendioxid|carbon_monoxide|kohlenmonoxid|voc|volatile_organic|no2|nitrogen_dioxide/.test(id);
  return known ? [quality].concat(list) : list;
};
// aq-sensors:end
/* Average of a badge's sensors (#96: Home's temperature/humidity from the rooms). ids: the badge's list (avg_sensors);
   with fewer than two readings the badge's own entity counts as before. Returns the state as text (1 decimal), like
   entity.state, so the badge's words, colours and rounding stay the same. dev/unit/climate_average.mjs */
window.casoraAvgState = function (hass, ids, entity) {
  var own = entity ? entity.state : undefined;
  if (!Array.isArray(ids) || ids.length < 2) return own;
  var S = (hass && hass.states) || {}, seen = {}, vals = [];
  ids.forEach(function (id) {
    if (!id || seen[id]) return;
    seen[id] = true;
    var n = parseFloat((S[id] || {}).state);
    if (isFinite(n)) vals.push(n);
  });
  if (vals.length < 2) return vals.length ? String(vals[0]) : own;
  var sum = vals.reduce(function (t, n) { return t + n; }, 0);
  return (Math.round(sum / vals.length * 10) / 10).toFixed(1);
};
/* #202: the bands depend on the room's type (window.casoraComfortBands below). Without a room (ctx missing) the
   standard scale above applies unchanged. ctx: a room name, or { room, entity, hass, state, type, since }. A type
   without a rating (outdoor) gives null like a missing reading. dev/unit/comfort_room_types.mjs */
window.casoraComfortLevel = function (kind, v, unit, ctx) {
  var n = parseFloat(v);
  if (!isFinite(n)) return null;
  var b = window.casoraComfortBands(ctx);
  if (!b) return null;
  if (kind === 'temp') {
    var c = /F/i.test(String(unit || '')) ? (n - 32) * 5 / 9 : n;
    if (c >= b.temp_ideal_min && c <= b.temp_ideal_max) return 0;
    if (c >= b.temp_low && c <= b.temp_high) return 1;
    return 2;
  }
  if (kind === 'humidity') {
    // Bathroom and kitchen: humid air after a shower or cooking is normal – red only once it stayed high a while
    // (asked on every reading, so a drop below the limit ends the run).
    var since = b.hum_sustain ? window.casoraComfortHighSince(ctx, b.hum_high) : null;
    if (n >= b.hum_ideal_min && n <= b.hum_ideal_max) return 0;
    if (n >= b.hum_low && n <= b.hum_high) return 1;
    if (n > b.hum_high && b.hum_sustain) return since != null && Date.now() - since >= b.hum_sustain * 60000 ? 2 : 1;
    return 2;
  }
  return null;
};
/* Room types (#202, maintainer 15.11.2026): recommended values per type, °C and % relative humidity. Basis: the
   German Environment Agency (UBA) recommendations for indoor climate and DIN EN 16798-1 category II (living rooms at
   least 20 °C in winter, at most 26 °C in summer); mould risk on cold walls below 16–18 °C and from 60–70 % humidity.
   Per type: ideal min/max (green), warning limits low/high (outside red, in between orange). Optional, words only:
   temp_soft_low (orange below it says „Kalt“), hum_soft_high (orange above it says „Feucht“); hum_sustain: minutes
   above hum_high before red. standard is the scale before #202. aussen (outdoor/unheated): no rating at all.
   The Studio (Settings › Home & devices › Room climate) shows and overrides these; only changed values are stored
   (settings section climate: { rooms: { <room name>: <type> }, types: { <type>: { <field>: number } } }). */
(function () {
  var T = {
    standard: { temp_ideal_min: 19, temp_ideal_max: 24, temp_low: 17, temp_high: 26, hum_ideal_min: 40, hum_ideal_max: 60, hum_low: 30, hum_high: 70 },
    wohnen: { temp_ideal_min: 20, temp_ideal_max: 23, temp_low: 17, temp_high: 26, hum_ideal_min: 40, hum_ideal_max: 60, hum_low: 30, hum_high: 70 },
    schlafen: { temp_ideal_min: 17, temp_ideal_max: 20, temp_low: 16, temp_high: 26, hum_ideal_min: 40, hum_ideal_max: 60, hum_low: 30, hum_high: 70 },
    bad: { temp_ideal_min: 21, temp_ideal_max: 24, temp_low: 18, temp_high: 26, hum_ideal_min: 40, hum_ideal_max: 65, hum_low: 30, hum_high: 70,
      hum_soft_high: 75, hum_sustain: 60 },
    kueche: { temp_ideal_min: 19, temp_ideal_max: 22, temp_low: 17, temp_high: 26, hum_ideal_min: 40, hum_ideal_max: 60, hum_low: 30, hum_high: 70,
      hum_soft_high: 75, hum_sustain: 60 },
    nebenraum: { temp_ideal_min: 16, temp_ideal_max: 21, temp_low: 15, temp_high: 26, hum_ideal_min: 40, hum_ideal_max: 60, hum_low: 30, hum_high: 70 },
    keller: { temp_ideal_min: 10, temp_ideal_max: 18, temp_low: 3, temp_high: 26, hum_ideal_min: 45, hum_ideal_max: 60, hum_low: 0, hum_high: 70,
      temp_soft_low: 8 },
    aussen: null,
  };
  window.casoraComfortTable = T;
  // The Studio's order and the editable fields (the words-only and duration keys stay in the table).
  window.casoraComfortTypes = ['wohnen', 'schlafen', 'bad', 'kueche', 'nebenraum', 'keller', 'aussen', 'standard'];
  window.casoraComfortFields = ['temp_ideal_min', 'temp_ideal_max', 'temp_low', 'temp_high', 'hum_ideal_min', 'hum_ideal_max', 'hum_low', 'hum_high'];
  var fold = function (s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss').replace(/[_\-\/]+/g, ' ').trim();
  };
  // Room name → type, first match wins (German and English, umlauts folded: „Küche“ → „kueche“).
  var RULES = [
    ['aussen', /garten|garden|balkon|balcon|terrass|terrace|garage|carport|aussen|draussen|outdoor|outside|patio|veranda|loggia|yard/],
    ['keller', /keller|basement|cellar|lager/],
    ['nebenraum', /\bwc\b|toilet|\bklo\b|waschkueche|laundry/],
    ['bad', /\bbad|bad\b|bath|dusch|shower|baeder/],
    ['schlafen', /schlaf|bedroom|\bbed\b|sleep/],
    ['kueche', /kueche|kitchen|\bkochen/],
    ['nebenraum', /flur|diele|\bgang\b|hall|treppe|stair|abstell|hauswirtschaft|\bhwr\b|storage|vorrat|windfang|eingang|entrance|corridor|utility|ankleide|closet|dressing/],
    ['wohnen', /wohn|\bess|arbeit|buero|office|kinder|living|dining|kids|study|lounge|spielzimmer|playroom|gaestezimmer|guest|nursery|child/],
  ];
  // The HA area's icon when its name says nothing (mdi names).
  var ICONS = [
    ['schlafen', /\bbed/], ['bad', /shower|bathtub|\bbath/], ['nebenraum', /toilet|stairs|hanger|washing-machine|shoe/],
    ['kueche', /stove|fridge|silverware|chef-hat|pot-steam|countertop/], ['keller', /wine/],
    ['aussen', /tree|flower|garage|grill|pool|nature|balcony|fence|pine|sprout|outdoor|home-roof/],
    ['wohnen', /sofa|television|desk|monitor|teddy|toy|human-child|baby|bookshelf|table-chair|chair-rolling|lamp/],
  ];
  window.casoraComfortAutoType = function (name, icon) {
    var s = fold(name);
    for (var i = 0; i < RULES.length; i++) if (s && RULES[i][1].test(s)) return RULES[i][0];
    var ic = String(icon || '').toLowerCase();
    for (var j = 0; j < ICONS.length; j++) if (ic && ICONS[j][1].test(ic)) return ICONS[j][0];
    return 'standard';
  };
  var own = function () {
    try {
      var c = window.casoraSettings ? window.casoraSettings('climate') : ((window.CASORA_SETTINGS || {}).climate || {});
      return c && typeof c === 'object' ? c : {};
    } catch (e) { return {}; }
  };
  var known = function (k) { return Object.prototype.hasOwnProperty.call(T, k); };
  // The type the Studio set for a room (or HA area) of this name, case-insensitive; null = automatic.
  var chosen = function (name) {
    var R = own().rooms, s = String(name == null ? '' : name).trim().toLowerCase();
    if (!R || typeof R !== 'object' || !s) return null;
    for (var k in R) if (Object.prototype.hasOwnProperty.call(R, k) && k.trim().toLowerCase() === s && known(R[k])) return R[k];
    return null;
  };
  var hassOf = function (ctx) {
    if (ctx && ctx.hass && ctx.hass.states) return ctx.hass;
    var ha = typeof document !== 'undefined' && document.querySelector ? document.querySelector('home-assistant') : null;
    return (ha && ha.hass) || null;
  };
  // The HA area of a sensor: its own, else its device's (entity and device registry in hass).
  var areaOf = function (hass, id) {
    var H = hass || {}, reg = (H.entities || {})[id];
    if (!reg) return null;
    var aid = reg.area_id || (reg.device_id ? ((H.devices || {})[reg.device_id] || {}).area_id : null);
    var a = aid ? (H.areas || {})[aid] : null;
    return a && a.name ? { name: a.name, icon: a.icon || '' } : null;
  };
  window.casoraComfortAreaOf = areaOf;
  /* The room's type: the Studio's choice for the room, else from its name; a room whose name says nothing (and
     Home) takes its sensor's HA area – the Studio's choice for that area, else its name or icon. */
  window.casoraComfortType = function (ctx) {
    if (!ctx) return 'standard';
    if (typeof ctx === 'string') ctx = { room: ctx };
    if (ctx.type && known(ctx.type)) return ctx.type;
    var c = ctx.room ? chosen(ctx.room) : null;
    if (c) return c;
    var a = ctx.room ? window.casoraComfortAutoType(ctx.room) : 'standard';
    if (a !== 'standard' || !ctx.entity) return a;
    var ar = areaOf(hassOf(ctx), ctx.entity);
    if (!ar) return 'standard';
    return chosen(ar.name) || window.casoraComfortAutoType(ar.name, ar.icon);
  };
  // The bands of the room's type with the Studio's values over the defaults; null for a type without a rating.
  window.casoraComfortBands = function (ctx) {
    var k = window.casoraComfortType(ctx), d = T[k];
    if (!d) return null;
    var o = (own().types || {})[k] || {}, out = { type: k };
    for (var f in d) if (Object.prototype.hasOwnProperty.call(d, f)) out[f] = d[f];
    window.casoraComfortFields.forEach(function (f) { var n = Number(o[f]); if (o[f] !== '' && o[f] != null && isFinite(n)) out[f] = n; });
    return out;
  };
  /* Since when a sensor reads above limit (ms), for the bathroom's duration rule: the reading's last change at the
     latest; one history look back (90 min) moves the start to where the run above limit began. Kept per sensor while
     it stays above. ctx.since (tests) wins. null: unknown. */
  var HIGH = {};
  window.casoraComfortHighSince = function (ctx, limit) {
    if (!ctx || typeof ctx !== 'object') return null;
    if (ctx.since != null) return Number(ctx.since);
    var hass = hassOf(ctx), id = ctx.entity, st = ctx.state || (hass && hass.states && hass.states[id]);
    if (!id || !st) return null;
    if (!(parseFloat(st.state) > limit)) { delete HIGH[id]; return null; }
    var h = HIGH[id];
    if (h && h.limit === limit) return h.since;
    h = HIGH[id] = { limit: limit, since: Date.parse(st.last_changed) || Date.now() };
    if (hass && hass.callApi) {
      var start = new Date(Date.now() - 90 * 60000);
      hass.callApi('GET', 'history/period/' + start.toISOString() + '?filter_entity_id=' + encodeURIComponent(id)
        + '&end_time=' + encodeURIComponent(new Date().toISOString()) + '&minimal_response&no_attributes')
        .then(function (r) {
          var list = (r && r[0]) || [], s = null;
          for (var i = list.length - 1; i >= 0; i--) {
            if (!(parseFloat(list[i].state) > limit)) break;
            s = Math.max(Date.parse(list[i].last_changed) || start.getTime(), start.getTime());
          }
          if (s != null && HIGH[id] === h) h.since = Math.min(h.since, s);
        }).catch(function () { /* keep last_changed */ });
    }
    return h.since;
  };
  /* A badge's rating (#202): { level, word, type, none }. The room's own type rates the badge's reading (the average
     of its sensors); a badge that sums up several rooms (Home: sensors in different HA areas, the room itself without
     a type) rates each sensor by its own area's type and shows the worst. none: a type without a rating (outdoor). */
  window.casoraComfortOf = function (kind, hass, entity, vars) {
    var V = vars || {}, S = (hass && hass.states) || {};
    var uOf = function (st) {
      return kind === 'temp' ? ((st && st.attributes && st.attributes.unit_of_measurement) || V.temp_unit
        || (hass && hass.config && hass.config.unit_system && hass.config.unit_system.temperature) || '') : '';
    };
    var rate = function (val, st, ctx) {
      if (!window.casoraComfortBands(ctx)) return { level: null, word: null, type: 'aussen', none: true };
      return { level: window.casoraComfortLevel(kind, val, uOf(st), ctx), word: window.casoraComfortWord(kind, val, uOf(st), ctx),
        type: window.casoraComfortType(ctx), none: false };
    };
    var ids = (Array.isArray(V.avg_sensors) ? V.avg_sensors : []).filter(function (x, i, a) {
      return x && a.indexOf(x) === i && S[x] && isFinite(parseFloat(S[x].state));
    });
    if (ids.length >= 2 && window.casoraComfortType({ room: V.room_name }) === 'standard' && !chosen(V.room_name)) {
      var per = ids.map(function (x) { return { id: x, t: window.casoraComfortType({ entity: x, hass: hass }) }; });
      if (per.some(function (p) { return p.t !== 'standard'; })) {
        var worst = null;
        per.forEach(function (p) {
          var r = rate(S[p.id].state, S[p.id], { type: p.t, entity: p.id, hass: hass, state: S[p.id] });
          if (r.level !== null && (!worst || r.level > worst.level)) worst = r;
        });
        return worst || { level: null, word: null, type: 'aussen', none: true };
      }
    }
    var v = window.casoraAvgState ? window.casoraAvgState(hass, V.avg_sensors, entity) : entity && entity.state;
    return rate(v, entity, { room: V.room_name || '', entity: entity && entity.entity_id, hass: hass, state: entity });
  };
})();
window.casoraComfortColor = function (lv) {
  return lv === 0 ? 'var(--casora-badge-air-quality-good-color, var(--casora-color-green, #34C759))'
    : lv === 1 ? 'var(--casora-badge-air-quality-poor-color, var(--casora-color-orange, #FF9F0A))'
    : lv === 2 ? 'var(--casora-badge-air-quality-bad-color, var(--casora-color-red, #FF453A))'
    : 'var(--disabled-text-color)';
};
/* The word to a reading on the same bands (owner, 27.10.2026): temperature „Angenehm“ / „Kühl“ (17–19 °C) /
   „Warm“ (24–26 °C) / „Kalt“ (< 17) / „Heiß“ (> 26); humidity „Gut“ / „Etwas trocken“ (30–40) / „Etwas feucht“
   (60–70) / „Sehr trocken“ (< 30) / „Sehr feucht“ (> 70). null: no reading. #202: the numbers come from the room's
   type (ctx as for casoraComfortLevel); orange below temp_soft_low says „Kalt“, above hum_soft_high „Feucht“. */
window.casoraComfortWord = function (kind, v, unit, ctx) {
  var lv = window.casoraComfortLevel(kind, v, unit, ctx);
  if (lv === null) return null;
  var n = parseFloat(v), b = window.casoraComfortBands(ctx);
  if (kind === 'temp') {
    var c = /F/i.test(String(unit || '')) ? (n - 32) * 5 / 9 : n, low = c < b.temp_ideal_min;
    if (lv === 0) return 'Angenehm';
    if (lv === 1) return low ? (b.temp_soft_low != null && c < b.temp_soft_low ? 'Kalt' : 'Kühl') : 'Warm';
    return low ? 'Kalt' : 'Heiß';
  }
  if (kind === 'humidity') {
    var dry = n < b.hum_ideal_min;
    if (lv === 0) return 'Gut';
    if (lv === 1) return dry ? 'Etwas trocken' : (b.hum_soft_high != null && n > b.hum_soft_high ? 'Feucht' : 'Etwas feucht');
    return dry ? 'Sehr trocken' : 'Sehr feucht';
  }
  return null;
};
/* Sub-badges with a sensor that is unavailable/unknown stay visible, muted, with their kind's icon and „Offline“
   (owner, 01.11.2026) – no longer hidden, no „?“ and no „Nicht verfügbar“. */
window.casoraBadgeOffline = function (state) {
  var s = String(state == null ? '' : state).trim().toLowerCase();
  return !s || s === 'unknown' || s === 'unavailable';
};
window.casoraBadgeOfflineColor = 'var(--casora-badge-offline-color, var(--disabled-text-color))';
window.casoraBadgeOfflineName = function (title) {
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  return '<div class="badge-wrap casora-badge-offline"><div class="badge-title">' + esc(title) + '</div>'
    + '<div class="badge-sub">' + esc('Offline') + '</div></div>';
};
