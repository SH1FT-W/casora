// ── System: one tile and one popup for the house's own health (maintainer 16.12.2026) ──
// Templates casora_system (tile), casora_popup_system and casora_badge_system call window._casoraSystem.
// Sections, each only when it has something, in this order:
//   Probleme   HA's open repairs (window.casoraRepairs, casora-core.js; admins only), the urgent ones first
//   Updates    the Updates popup's list (window._casoraSoftUpd.sec('list'), 08-weich-kompakt.js) with install and „Alle“
//   Batterien  batteries under the tile's limit (battery_limit, default 20 %), found like the Batteries tile
//              (window.casoraBattery.scan), rows as the Batteries popup draws them (window._casoraSoftBat.row)
//   Offline    devices whose entities have been unavailable for more than an hour (hidden and disabled ones ignored)
//   System     the backup row of the Updates popup (window._casoraUpdX.backupRow), Home Assistant Core and OS, and
//              disk, processor and memory when System Monitor is set up
// Every section can be switched off in the Studio (tile variables system_problems, system_updates, system_batteries,
// system_offline, system_info; on unless false). The tile and the badge name the most important first
// („1 Problem · 4 Updates“); the badge counts problems and updates only.
(function () {
  if (window._casoraSystem) return;
  var S = window._casoraSystem = {};
  var HOUR = 3600000;
  var SECTIONS = ['problems', 'updates', 'batteries', 'offline', 'info'];
  var VAR = { problems: 'system_problems', updates: 'system_updates', batteries: 'system_batteries', offline: 'system_offline', info: 'system_info' };
  var bad = function (s) { return s == null || s === 'unavailable' || s === 'unknown' || s === ''; };
  var num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : null; };
  var pctText = function (n) { return (window.casoraNum ? window.casoraNum(Math.round(n), 0, 0) : String(Math.round(n))) + ' %'; };
  // The counted words, whole, so the translation finds them („1 Gerät offline“, „3 Geräte offline“).
  var W = {
    problems: function (n) { return n === 1 ? '1 Problem' : n + ' Probleme'; },
    updates: function (n) { return n === 1 ? '1 Update' : n + ' Updates'; },
    batteries: function (n) { return n === 1 ? '1 Batterie schwach' : n + ' Batterien schwach'; },
    offline: function (n) { return n === 1 ? '1 Gerät offline' : n + ' Geräte offline'; },
    hints: function (n) { return n === 1 ? '1 Hinweis' : n + ' Hinweise'; },
  };
  S.WORDS = W;

  // ── Options ──
  // vars: the tile's variables. Every section is on unless switched off (false, also „false“ from YAML).
  S.opts = function (vars) {
    var v = vars || {}, o = {};
    SECTIONS.forEach(function (k) { var x = v[VAR[k]]; o[k] = !(x === false || x === 'false'); });
    var lim = Number(v.battery_limit);
    o.limit = v.battery_limit != null && v.battery_limit !== '' && isFinite(lim) && lim > 0 && lim <= 100 ? lim : 20;
    return o;
  };
  S.SECTIONS = SECTIONS;
  S.VAR = VAR;

  // ── Data ──
  var hassNow = function (h) {
    if (h && h.states) return h;
    var ha = document.querySelector('home-assistant');
    return (ha && ha.hass) || h || null;
  };
  var devName = function (hass, did) {
    var d = hass && hass.devices && hass.devices[did];
    return d ? String(d.name_by_user || d.name || '').trim() : '';
  };
  var areaName = function (hass, aid) { var a = aid && hass && hass.areas && hass.areas[aid]; return a ? a.name : null; };
  // An entity's own time of the change (casoraSinceMs knows restored states), else last_changed.
  var sinceOf = function (st) {
    if (!st) return null;
    if (typeof window.casoraSinceMs === 'function') { var t0 = window.casoraSinceMs(st); if (t0 != null && isFinite(t0)) return t0; }
    var t = Date.parse(st.last_changed || '');
    return isFinite(t) ? t : null;
  };
  // Updates on offer, as the Updates popup counts them (window._casoraUpdX.pending); without it every update.* that is on.
  S.updates = function (states) {
    var X = window._casoraUpdX;
    if (X && X.pending) return X.pending(states);
    return Object.keys(states || {}).filter(function (id) { return id.indexOf('update.') === 0 && states[id] && states[id].state === 'on'; }).sort();
  };
  // Batteries under the limit, lowest first: [{ id, name, v }]. The same pick as the Batteries tile (casoraBattery.scan:
  // personal devices and the house battery stay out); a level, not a word („low“), is needed to compare with the limit.
  S.batteries = function (states, hass, limit) {
    var B = window.casoraBattery, out = [];
    var list = B && B.scan ? B.scan(states, {}, hass).all : Object.keys(states || {}).filter(function (id) {
      var e = states[id]; return id.indexOf('sensor.') === 0 && e && (e.attributes || {}).device_class === 'battery' && num(e.state) != null;
    }).map(function (id) { return states[id]; });
    list.forEach(function (e) {
      var v = num(e && e.state);
      if (v == null || v > limit) return;
      var ent = hass && hass.entities && hass.entities[e.entity_id];
      var name = (ent && ent.device_id && devName(hass, ent.device_id))
        || String((e.attributes || {}).friendly_name || e.entity_id).replace(/\s+(Batterie|Battery|Akku)$/i, '');
      out.push({ id: e.entity_id, name: name, v: Math.round(v) });
    });
    return out.sort(function (a, b) { return a.v - b.v || a.name.localeCompare(b.name); });
  };
  // Devices offline for more than an hour: [{ device, name, area, since, ids }], the longest offline first. A device is
  // offline when every one of its main entities (no category: a diagnostic „last seen“ often stays) is unavailable, or
  // unknown where that means a lost device (casoraTileOffline); hidden entities, disabled devices and Casora's own are
  // left out. hass.entities lists no disabled entities.
  S.offline = function (hass, now) {
    var h = hassNow(hass), out = [];
    if (!h || !h.entities || !h.states) return out;
    var by = {};
    Object.keys(h.entities).forEach(function (id) {
      var e = h.entities[id];
      if (!e || !e.device_id || e.hidden || e.hidden_by || e.entity_category || /\.casora_/.test(id)) return;
      var st = h.states[id];
      if (!st) return;
      (by[e.device_id] = by[e.device_id] || []).push(st);
    });
    var t = now || Date.now();
    Object.keys(by).forEach(function (did) {
      var d = h.devices && h.devices[did];
      if (!d || d.disabled_by) return;
      var list = by[did], lost = 0, latest = null;
      for (var i = 0; i < list.length; i++) {
        var st = list[i], s = String(st.state == null ? '' : st.state).toLowerCase();
        var off = s === 'unavailable' || (s === 'unknown' && window.casoraTileOffline && window.casoraTileOffline(st, h.states, {}));
        if (!off) return;
        if (s === 'unavailable') lost++;
        var at = sinceOf(st);
        if (at != null && (latest == null || at > latest)) latest = at;
      }
      if (!lost || latest == null || t - latest < HOUR) return;
      out.push({ device: did, name: devName(h, did) || list[0].entity_id, area: areaName(h, d.area_id), since: latest,
        ids: list.map(function (x) { return x.entity_id; }) });
    });
    return out.sort(function (a, b) { return a.since - b.since || a.name.localeCompare(b.name); });
  };
  var memo = { key: null, val: null };
  // The plain states of HA's root element for a hass of the same house (same registry), else the hass itself. Through
  // button-card's state proxy every read subscribes the card: batteries and offline devices walk the whole house, so the
  // tile and the badge redrew on every change anywhere. They are found here and subscribe to what they show (scan).
  var plain = function (h) {
    var ha = document.querySelector('home-assistant'), root = ha && ha.hass;
    return root && root.states && h && root.entities === h.entities ? root : h;
  };
  // Everything the tile, badge and popup need: { o, problems, updates, batteries, offline, count, hints, parts, tone }.
  // count: how many in each section that is switched on; hints: all of them; parts: the words, most important first.
  S.scan = function (hass, states, vars) {
    var h = hassNow(hass), st = states || (h && h.states) || {};
    var o = S.opts(vars);
    var R = window.casoraRepairs;
    if (R && h) R.watch(h);
    var problems = o.problems && R ? R.list(h) : [];
    var key = [o.batteries, o.offline, o.limit].join('|');
    // Batteries and offline devices walk the whole house: once per state of it (and of the registry), from its plain
    // states. The badge asks for neither.
    var heavy, ph = plain(h), ps = ph !== h ? ph.states : st;
    if (!o.batteries && !o.offline) heavy = { batteries: [], offline: [], watch: [] };
    else if (memo.key === key && memo.states === ps && memo.ents === (h && h.entities) && Date.now() - memo.at < 60000) heavy = memo.val;
    else {
      heavy = { batteries: o.batteries ? S.batteries(ps, ph, o.limit) : [], offline: o.offline ? S.offline(ph) : [], watch: [] };
      if (o.batteries) heavy.watch = Object.keys(ps).filter(function (id) { return ps[id] && (ps[id].attributes || {}).device_class === 'battery'; });
      heavy.offline.forEach(function (d) { heavy.watch = heavy.watch.concat(d.ids); });
      memo = { key: key, states: ps, ents: h && h.entities, at: Date.now(), val: heavy };
    }
    // Read through the caller's states: the card redraws when a battery changes or an offline device comes back. A device
    // counts as offline after an hour, so the minute tick brings it in (without sensor.time the sun, every few minutes).
    if (ph !== h) {
      heavy.watch.forEach(function (id) { return st[id]; });
      if (o.offline && (!st['sensor.time'] || bad(st['sensor.time'].state))) void st['sun.sun'];
    }
    var updates = o.updates ? S.updates(st) : [];
    var count = { problems: problems.length, updates: updates.length, batteries: heavy.batteries.length, offline: heavy.offline.length };
    var parts = [];
    if (count.problems) parts.push(W.problems(count.problems));
    if (count.updates) parts.push(W.updates(count.updates));
    if (count.batteries) parts.push(W.batteries(count.batteries));
    if (count.offline) parts.push(W.offline(count.offline));
    var hints = count.problems + count.updates + count.batteries + count.offline;
    return { o: o, problems: problems, updates: updates, batteries: heavy.batteries, offline: heavy.offline, count: count,
      hints: hints, parts: parts, badge: count.problems + count.updates,
      tone: count.problems ? 'bad' : count.updates ? 'warn' : count.batteries || count.offline ? 'caution' : 'good' };
  };

  // ── Tile and badge ──
  S.OK = 'Alles in Ordnung';
  // „1 Problem · 4 Updates“: the two most important, else „Alles in Ordnung“.
  S.tileState = function (s) { return s && s.parts.length ? s.parts.slice(0, 2).join(' · ') : S.OK; };
  S.active = function (s) { return !!(s && s.hints); };
  var COLOR = {
    bad: 'var(--casora-color-red, #FF453A)', warn: 'var(--casora-color-orange, #FF9F0A)',
    caution: 'var(--casora-color-yellow, #E8B04A)', good: 'var(--casora-color-green, #30D158)',
  };
  S.color = function (s) { return COLOR[(s && s.tone) || 'good'] || COLOR.good; };
  // Casora's own glyphs (casoraIconUrl): a warning sign while something waits, the shield with a tick when all is well.
  S.icon = function (s) { return s && s.hints ? 'attention2' : 'shield_check'; };
  // The badge's own scan: without batteries and offline devices, which it does not show.
  S.badgeScan = function (hass, states) { return S.scan(hass, states, { system_batteries: false, system_offline: false }); };
  // Badge: problems and updates only (batteries and offline devices have badges and tiles of their own).
  S.badgeText = function (s) { return s ? s.parts.filter(function (p) { return /Problem|Update/.test(p); }).join(' · ') : ''; };
  S.badgeColor = function (s) { return s && s.count.problems ? COLOR.bad : COLOR.warn; };

  // ── Popup ──
  var C0 = function (vars, hass) {
    var D = window.casoraDevice, h = hassNow(hass);
    var v = vars || {};
    return {
      o: S.opts(v),
      backupLast: v.entity_backup_last || (D && h ? D.keyAny(h, 'last_successful_automatic_backup', 'sensor') : null),
      backupNext: v.entity_backup_next || (D && h ? D.keyAny(h, 'next_scheduled_automatic_backup', 'sensor') : null),
      backupState: v.entity_backup_state || (D && h ? D.keyAny(h, 'backup_manager_state', 'sensor') : null),
    };
  };
  // System Monitor's sensors (platform systemmonitor) by translation key: the first of each.
  var SM_KEYS = ['disk_use_percent', 'disk_free', 'processor_use', 'memory_use_percent'];
  S.monitor = function (hass) {
    var h = hassNow(hass), out = {};
    if (!h || !h.entities) return out;
    Object.keys(h.entities).sort().forEach(function (id) {
      var e = h.entities[id];
      if (!e || e.platform !== 'systemmonitor' || SM_KEYS.indexOf(e.translation_key) < 0 || out[e.translation_key]) return;
      if (h.states[id]) out[e.translation_key] = id;
    });
    return out;
  };
  // Rows of the section „System“: backup, Home Assistant (Core and OS), disk, processor and memory.
  S.infoRows = function (states, hass, C) {
    var h = hassNow(hass), rows = [], X = window._casoraUpdX;
    var b = X && X.backupRow ? X.backupRow(states, { C: C, hass: h }) : null;
    if (b) rows.push(b);
    var core = states['update.home_assistant_core_update'], os = states['update.home_assistant_operating_system_update'];
    var cv = (core && core.attributes && core.attributes.installed_version) || (h && h.config && h.config.version) || null;
    var ov = os && os.attributes && os.attributes.installed_version;
    if (cv) {
      rows.push({ entity: core ? 'update.home_assistant_core_update' : undefined, icon: 'mdi:home-assistant', iconTone: 'rgba(0,0,0,0)',
        label: 'Home Assistant', sub: ['Core ' + cv, ov ? 'OS ' + ov : null].filter(Boolean).join(' · '),
        value: core && core.state === 'on' ? 'Update' : null, valueTone: core && core.state === 'on' ? 'warn' : null });
    }
    var M = S.monitor(h), val = function (k) { var e = M[k] && states[M[k]]; return e && !bad(e.state) ? num(e.state) : null; };
    var disk = val('disk_use_percent'), free = val('disk_free'), cpu = val('processor_use'), ram = val('memory_use_percent');
    if (disk != null) {
      var fu = M.disk_free && states[M.disk_free] && (states[M.disk_free].attributes || {}).unit_of_measurement;
      rows.push({ entity: M.disk_use_percent, icon: 'mdi:harddisk', iconTone: 'rgba(0,0,0,0)', label: 'Speicherplatz',
        sub: free != null ? (window.casoraNum ? window.casoraNum(free, 0, free < 10 ? 1 : 0) : String(Math.round(free))) + ' ' + (fu || 'GiB') + ' frei' : null,
        value: pctText(disk), valueTone: disk >= 90 ? 'bad' : disk >= 80 ? 'warn' : null });
    }
    if (cpu != null || ram != null) {
      rows.push({ entity: M.processor_use || M.memory_use_percent, icon: 'mdi:memory', iconTone: 'rgba(0,0,0,0)',
        label: cpu != null && ram != null ? 'Prozessor · RAM' : cpu != null ? 'Prozessor' : 'RAM',
        value: [cpu != null ? pctText(cpu) : null, ram != null ? pctText(ram) : null].filter(function (x) { return x != null; }).join(' · ') });
    }
    return rows;
  };
  // The ids a section's card redraws on (button-card triggers_update).
  var watchOf = function (part, s, states, hass, C) {
    if (part === 'upd') return Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0; }).concat(['sensor.casora_update_ki_analyse']);
    if (part === 'bat') return s.batteries.map(function (b) { return b.id; });
    if (part === 'off') return [].concat.apply([], s.offline.map(function (d) { return d.ids; }));
    if (part === 'sys') {
      var M = S.monitor(hass);
      return [C.backupLast, C.backupNext, C.backupState, 'update.home_assistant_core_update', 'update.home_assistant_operating_system_update']
        .concat(Object.keys(M).map(function (k) { return M[k]; }));
    }
    return [];
  };
  var PARTS = [['prob', 'problems'], ['upd', 'updates'], ['bat', 'batteries'], ['off', 'offline'], ['sys', 'info']];
  // Which sections the popup lays out when it opens: on, and with something to show.
  S.sections = function (s, states, hass, C) {
    return PARTS.filter(function (p) {
      if (!s.o[p[1]]) return false;
      if (p[0] === 'upd') { var X = window._casoraUpdX; return s.updates.length > 0 || !!(X && X.restartIds && X.restartIds(states).length); }
      if (p[0] === 'sys') return S.infoRows(states, hass, C).length > 0;
      return s.count[p[1]] > 0;
    }).map(function (p) { return p[0]; });
  };
  // Popup width: the stage beside the lists (two), or the stage alone (one).
  S.width = function (hass, states, vars) {
    var h = hassNow(hass), C = C0(vars, h);
    return S.sections(S.scan(h, states, vars), states || (h && h.states) || {}, h, C).length ? 'two' : 'one';
  };
  S.popup = function (states, hass, vars) {
    var K = window._casoraSoftKit, UI = window._casoraUI;
    var empty = { type: 'vertical-stack', cards: [] };
    if (!K || !UI) return empty;
    var C = C0(vars, hass), s = S.scan(hass, states, vars);
    var call = function (part) {
      return 'return window._casoraSystem ? window._casoraSystem.sec(' + JSON.stringify(part) + ', ' + JSON.stringify(C) + ', states, hass) : "";';
    };
    var upd = Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0; });
    var all = [].concat(upd, watchOf('bat', s, states, hass, C), watchOf('sys', s, states, hass, C));
    var v3 = !!(UI.v3 && UI.v3() && UI.stage);
    var f = {};
    if (v3) f.stage = { card: K.secCard(all, call('stage'), states) };
    f.hero = { card: K.secCard(all, call(v3 ? 'head' : 'hero'), states) };
    var secs = S.sections(s, states, hass, C);
    secs.forEach(function (k) { f[k] = { card: K.secCard(watchOf(k, s, states, hass, C), call(k), states) }; });
    if (v3) return K.layout({ fields: f, top: ['hero'], stage: 'stage', left: [], right: secs });
    return K.layout({ fields: f, top: ['hero'], left: secs, right: [] });
  };
  S.sec = function (part, C, states, hass) {
    var UI = window._casoraUI;
    if (!UI) return '';
    C = C || {};
    var vars = {};
    SECTIONS.forEach(function (k) { if (C.o && C.o[k] === false) vars[VAR[k]] = false; });
    if (C.o && C.o.limit != null) vars.battery_limit = C.o.limit;
    var s = S.scan(hass, states, vars), X = window._casoraUpdX, U = window._casoraSoftUpd;
    // Head status line (richtlinien §3): the most important two in words, red with a problem; never the stage's count.
    if (part === 'head') return s.parts.length ? UI.line(s.parts.slice(0, 2).join(' · '), [], { tone: s.tone === 'bad' ? 'bad' : 'warn' }) : '';
    // Older looks: the head line says it all (no stage).
    if (part === 'hero') {
      var bf = U && U.backupFact ? U.backupFact(C, states) : null;
      return UI.line(s.hints ? W.hints(s.hints) : S.OK, s.parts.concat(bf ? [bf.label + ' ' + bf.value] : []),
        { tone: s.hints ? (s.tone === 'caution' ? 'warn' : s.tone) : 'good' });
    }
    if (part === 'stage') {
      // One weighted segment per section (red problems, orange updates, yellow batteries and offline devices) and the
      // backup's own (green, orange when old, red when it failed); all green when there is nothing.
      var segs = [];
      if (s.count.problems) segs.push({ ok: false, tone: 'bad', w: s.count.problems, label: W.problems(s.count.problems) });
      if (s.count.updates) segs.push({ ok: false, tone: 'warn', w: s.count.updates, label: W.updates(s.count.updates) });
      if (s.count.batteries) segs.push({ ok: false, tone: 'caution', w: s.count.batteries, label: W.batteries(s.count.batteries) });
      if (s.count.offline) segs.push({ ok: false, tone: 'caution', w: s.count.offline, label: W.offline(s.count.offline) });
      var br = s.o.info && X && X.backupRow ? X.backupRow(states, { C: C, hass: hass }) : null;
      if (br) segs.push({ ok: br.tone === 'good', tone: br.tone, w: 1, label: 'Backup ' + br.value });
      if (!segs.length) segs = null;
      var facts = [];
      var bf7 = s.o.info && U && U.backupFact ? U.backupFact(C, states) : null;
      if (bf7) facts.push(bf7);
      // Install all and „Suchen“ as in the Updates popup (moons, no navigation; richtlinien §5).
      var A = s.o.updates && U && U.stageActs ? U.stageActs(states) : null;
      return UI.stage('status', {
        tone: s.hints ? (s.tone === 'caution' ? 'warn' : s.tone) : 'good',
        icon: s.hints ? 'attention2' : 'mdi:check-circle-outline',
        text: s.hints ? W.hints(s.hints) : S.OK,
        facts: facts, segs: segs,
        // „Alle“ installs updates: orange as in the Updates popup, not the red of a problem.
        moons: A ? A.moons : null, action: A && A.action ? Object.assign({}, A.action, A.action === A.act ? { tone: 'warn' } : {}) : null, extra: A ? A.extra : '',
      });
    }
    if (part === 'prob') {
      if (!s.o.problems || !X || !X.repairRows) return '';
      var rr = X.repairRows(hass);
      if (!rr.length) return '';
      if (window._casoraBrandSweep) [100, 800].forEach(function (t) { setTimeout(window._casoraBrandSweep, t); });
      return UI.group(rr, 'Probleme · ' + rr.length);
    }
    if (part === 'upd') return s.o.updates && U && U.sec ? U.sec('list', {}, states, hass) : '';
    if (part === 'bat') {
      if (!s.o.batteries || !s.batteries.length) return '';
      var SB = window._casoraSoftBat;
      var rows = s.batteries.map(function (b) {
        return (SB && SB.row ? SB.row(states, b.id, b.name, s.o.limit) : null)
          || { entity: b.id, icon: 'mdi:battery-low', label: b.name, value: b.v + ' %', valueTone: 'warn' };
      }).filter(Boolean);
      return UI.group(rows, 'Batterien unter ' + pctText(s.o.limit) + ' · ' + rows.length);
    }
    if (part === 'off') {
      if (!s.o.offline || !s.offline.length) return '';
      return UI.group(s.offline.map(function (d) {
        var w = window.casoraSinceWord ? window.casoraSinceWord(d.since) : '';
        return { icon: 'mdi:lan-disconnect', iconTone: 'warn', label: d.name, labelWrap: true,
          sub: [w ? 'Offline · ' + w : 'Offline', d.area].filter(Boolean).join(' · '),
          url: '/config/devices/device/' + encodeURIComponent(d.device), tappable: true, out: true };
      }), 'Offline · ' + s.offline.length);
    }
    if (part === 'sys') {
      if (!s.o.info) return '';
      var ir = S.infoRows(states, hass, C);
      return ir.length ? UI.group(ir.map(function (r) { var c = Object.assign({}, r); delete c.tone; return c; }), 'System') : '';
    }
    return '';
  };
})();
