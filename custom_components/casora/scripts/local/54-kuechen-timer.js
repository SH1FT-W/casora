// ── Kitchen timer (tile casora_kitchen_timer) ──────────────────────────────────────────────────────────────────────
// Timers that run in Home Assistant (timer helpers, domain timer) large on the wall tablet. The tile shows the timer
// that needs attention first: a finished one („Fertig“, the symbol pulses), else the one ending soonest with its
// countdown and a ring for the time left; more timers as a counter pill („4:12 +1“). The popup (v3 „Bühne“) draws the
// lead timer as an S4 dial (countdown in the middle, the ring empties) with +1 Min. / +5 Min. / Stopp as moons and
// Pause / Fortsetzen as the main action; with nothing running an S2 dial sets a new timer (− / +, presets 5 / 10 / 15
// Min. as moons, „Starten“; turning the ring sets the duration too). Right: every timer as a row with one action word.
// A finished timer goes to the bell, sounds a short tone, ends the screensaver and opens its popup (K.finished); „OK“
// counts on every device (K.dismiss). While the screensaver is on show, a small plate on top of it carries the countdown.
// Facts this relies on (HA timer helper, docs/ha-annahmen.md): state active / paused / idle; attributes duration and
// remaining as „H:MM:SS“, finishes_at (ISO, only while active), last_transition („finished“ after it ran out, since
// HA 2026.10); timer.start takes a duration, timer.change adds to a running timer (beyond its duration only from HA
// 2026.12 – before that a restart with the new time left stands in).
// HA 2026.12's timer_list entities (voice timers of ESPHome satellites) are not read here: they keep their timers out of
// the state machine (websocket timer_list/item/subscribe) and no test house has one.
//   window._casoraKitchenTimer.scan(hass, vars, now)   → { all, lead, running, done, idle } (items below)
//   window._casoraKitchenTimer.item(id, st, now)       → { id, name, state, left, total, end, done, doneAt }
//   window._casoraKitchenTimer.fmt(ms)                 → „4:12“, „1:04:12“
//   window._casoraKitchenTimer.tileState(sc)           → „4:12 +1“, „Fertig“, „Pausiert · 4:12“, „Bereit“
//   window._casoraKitchenTimer.tileHtml(sc)            → the tile's state as HTML with a ticking countdown
//   window._casoraKitchenTimer.popup(states, hass, v)  → the popup's cards
//   window._casoraKitchenTimer.sec(part, c, states, hass, el) → hero, stage, list
//   window._casoraKitchenTimer.bellRows(hass, now)     → the bell's rows for finished timers
//   window._casoraKitchenTimer.saverHtml(sc)           → the plate over the screensaver ('' when nothing runs)
(function () {
  if (window._casoraKitchenTimer) return;
  var K = window._casoraKitchenTimer = {};
  var esc = function (t) { return (window.casoraEsc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); })(t); };
  var T = function (x) { return typeof window.casoraTr === 'function' ? window.casoraTr(x) : x; };
  var hassNow = function () { try { var ha = document.querySelector('home-assistant'); return (ha && ha.hass) || null; } catch (e) { return null; } };

  // A finished timer stays on show this long (tile, bell, screensaver) unless someone taps „OK“ on this device.
  K.DONE_MS = 15 * 60000;
  K.PRESETS = [5, 10, 15];
  K.DRAFT_MAX = 180;

  // „H:MM:SS“ (also „1 day, 0:05:00“ from older versions) → ms; null when it is no duration.
  K.parse = function (v) {
    if (typeof v === 'number' && isFinite(v)) return v * 1000;
    var s = String(v == null ? '' : v).trim();
    var d = /^(\d+) days?, (.*)$/.exec(s), days = 0;
    if (d) { days = Number(d[1]); s = d[2]; }
    var m = /^(\d+):(\d{1,2}):(\d{1,2})(?:\.\d+)?$/.exec(s);
    if (!m) return null;
    return ((days * 24 + Number(m[1])) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000;
  };
  // Seconds as the service wants them: „H:MM:SS“.
  K.hms = function (ms) {
    var s = Math.max(0, Math.round(ms / 1000)), two = function (n) { return (n < 10 ? '0' : '') + n; };
    return Math.floor(s / 3600) + ':' + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60);
  };
  // The countdown: whole seconds rounded up, so it shows 0:00 only at the end. „4:12“, from an hour „1:04:12“.
  K.fmt = function (ms) {
    var s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000)), two = function (n) { return (n < 10 ? '0' : '') + n; };
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h ? h + ':' + two(m) + ':' + two(s % 60) : m + ':' + two(s % 60);
  };

  // Last running duration per timer (an idle helper is back at its configured duration): „Nochmal“ starts that again.
  var LS = 'casora_kitchen_timer';
  var mem = { last: {}, seen: {} };
  try { var saved = JSON.parse(localStorage.getItem(LS) || 'null'); if (saved && typeof saved === 'object') mem = { last: saved.last || {}, seen: saved.seen || {} }; } catch (e) { /* first visit */ }
  // Only finish keys of the last day (the first build kept id → last_changed).
  Object.keys(mem.seen).forEach(function (k) { if (k.indexOf('casora:kitchen-timer:') !== 0 || !(Date.now() - mem.seen[k] < 864e5)) delete mem.seen[k]; });
  var keep = function () { try { localStorage.setItem(LS, JSON.stringify(mem)); } catch (e) { /* memory only */ } };

  // „OK“ on a finished timer counts on every device (owner 08.12.2026): the integration's shared list of removed bell
  // messages (casora/notify_hidden, notify_hidden.py) keeps the key of that finish – the bell row's own id, so a bell
  // that shares its list hides the row as well. The list is only ever written on top of what it last said (null:
  // not here yet, the key waits); without the integration's list the device remembers it (mem.seen).
  var shared = { all: 0, rows: null }, sharedOn = false, sharedWait = {};
  K.seenKey = function (id, doneAt) { return 'casora:kitchen-timer:' + id + ':' + doneAt; };
  K.isSeen = function (id, doneAt) {
    var k = K.seenKey(id, doneAt);
    return !!((shared.rows && shared.rows[k] != null) || mem.seen[k] != null || sharedWait[k] != null);
  };
  var sendShared = function (hass) {
    var keys = Object.keys(sharedWait);
    if (!keys.length || !shared.rows || !hass || !hass.connection || typeof hass.connection.sendMessagePromise !== 'function') return;
    var rows = Object.assign({}, shared.rows);
    keys.forEach(function (k) { rows[k] = sharedWait[k]; });
    sharedWait = {};
    shared = { all: shared.all, rows: rows };
    Promise.resolve(hass.connection.sendMessagePromise({ type: 'casora/notify_hidden/set', all: shared.all, rows: rows })).catch(function () { /* this device keeps it (mem.seen) */ });
  };
  K.listen = function (hass) {
    if (sharedOn || !hass || !hass.connection || typeof hass.connection.subscribeMessage !== 'function') return;
    sharedOn = true;
    Promise.resolve(hass.connection.subscribeMessage(function (v) {
      if (!v || typeof v !== 'object') return;
      shared = { all: +v.all || 0, rows: v.rows && typeof v.rows === 'object' ? v.rows : {} };
      sendShared(hass);
      kick();
      K.redraw();
    }, { type: 'casora/notify_hidden/subscribe' })).catch(function () { sharedOn = false; });
  };
  K.dismiss = function (hass, id) {
    var st = hass && hass.states && hass.states[id];
    var it = st ? K.item(id, st, Date.now(), hass) : null;
    if (!it || it.doneAt == null) return false;
    var k = K.seenKey(id, it.doneAt);
    mem.seen[k] = it.doneAt;
    keep();
    sharedWait[k] = it.doneAt;
    sendShared(hass);
    return true;
  };

  K.nameOf = function (hass, id, st) {
    var fn = st && st.attributes && st.attributes.friendly_name;
    var n = window.casoraEntityName ? window.casoraEntityName.of(hass, id, fn) : fn;
    return String(n || String(id || '').replace(/^timer\./, '').replace(/_/g, ' '));
  };

  K.item = function (id, st, now, hass) {
    if (!st) return null;
    var a = st.attributes || {}, t = now == null ? Date.now() : +now;
    var it = { id: id, name: K.nameOf(hass, id, st), state: String(st.state || ''), left: null, total: K.parse(a.duration), end: null,
      done: false, doneAt: null, dead: st.state === 'unavailable' || st.state === 'unknown' };
    if (it.state === 'active') {
      var end = Date.parse(a.finishes_at || '');
      it.end = isFinite(end) ? end : null;
      it.left = it.end != null ? Math.max(0, it.end - t) : K.parse(a.remaining);
    } else if (it.state === 'paused') {
      it.left = K.parse(a.remaining);
    } else if (it.state === 'idle' && a.last_transition === 'finished') {
      var at = Date.parse(st.last_changed || '');
      it.doneAt = isFinite(at) ? at : null;
      it.done = it.doneAt != null && t - it.doneAt < K.DONE_MS && !K.isSeen(id, it.doneAt);
    }
    // The total never under what is left (time added on an older HA restarts with a new duration).
    if (it.left != null && (it.total == null || it.total < it.left)) it.total = it.left;
    it.running = it.state === 'active' || it.state === 'paused';
    return it;
  };

  // The timers: vars.timers when the Studio lists some, else every timer helper that is not hidden.
  K.ids = function (hass, vars) {
    var S = (hass && hass.states) || {}, R = (hass && hass.entities) || {}, own = vars && vars.timers;
    if (Array.isArray(own) && own.length) return own.filter(function (id, i) { return S[id] && own.indexOf(id) === i; });
    return Object.keys(S).filter(function (id) {
      var e = R[id] || {};
      return id.indexOf('timer.') === 0 && !e.hidden && !e.hidden_by && !e.disabled_by;
    }).sort();
  };

  // What the open dashboard's kitchen timer tiles list, for everything outside a tile (screensaver plate, bell, „Fertig“):
  // the timers of all its tiles together. null = every timer: no tile, a tile without a list, or no dashboard open (#381).
  var dashMemo = { cfg: null, vars: null };
  K.dashVars = function (cfg) {
    if (cfg === undefined) cfg = window._casoraLovelaceCfg ? window._casoraLovelaceCfg() : null;
    if (!cfg) return null;
    if (dashMemo.cfg === cfg) return dashMemo.vars;
    var ids = [], tile = false, all = false;
    (function walk(x, d) {
      if (!x || typeof x !== 'object' || d > 14) return;
      if (Array.isArray(x)) { x.forEach(function (y) { walk(y, d + 1); }); return; }
      if ([].concat(x.template || []).indexOf('casora_kitchen_timer') >= 0) {
        var own = x.variables && x.variables.timers;
        tile = true;
        if (Array.isArray(own) && own.length) ids = ids.concat(own); else all = true;
        return;
      }
      Object.keys(x).forEach(function (k) { walk(x[k], d + 1); });
    })(cfg.views, 0);
    dashMemo = { cfg: cfg, vars: tile && !all ? { timers: ids } : null };
    return dashMemo.vars;
  };

  // Order: finished (newest first), running (soonest end first; paused after the running ones by time left), idle.
  K.scan = function (hass, vars, now) {
    var S = (hass && hass.states) || {}, t = now == null ? Date.now() : +now;
    var all = K.ids(hass, vars).map(function (id) { return K.item(id, S[id], t, hass); }).filter(Boolean);
    all.forEach(function (it) { if (it.running && it.total) mem.last[it.id] = it.total; });
    var done = all.filter(function (x) { return x.done; }).sort(function (a, b) { return b.doneAt - a.doneAt; });
    var running = all.filter(function (x) { return x.running; }).sort(function (a, b) {
      var pa = a.state === 'paused' ? 1 : 0, pb = b.state === 'paused' ? 1 : 0;
      return pa - pb || (a.left || 0) - (b.left || 0) || a.name.localeCompare(b.name);
    });
    var idle = all.filter(function (x) { return !x.running && !x.done && !x.dead; });
    var order = done.concat(running);
    return { all: all, done: done, running: running, idle: idle, lead: order[0] || null, count: order.length };
  };
  K.active = function (sc) { return !!(sc && sc.count); };
  K.lastDuration = function (it) { return (it && (mem.last[it.id] || it.total)) || 600000; };

  // ── Tile ──────────────────────────────────────────────────────────────────
  K.tileState = function (sc) {
    if (!sc || !sc.all.length) return 'Kein Timer';
    var L = sc.lead;
    if (!L) return 'Bereit';
    var more = sc.count > 1 ? ' +' + (sc.count - 1) : '';
    if (L.done) return 'Fertig' + more;
    if (L.state === 'paused') return 'Pausiert · ' + K.fmt(L.left) + more;
    return K.fmt(L.left) + more;
  };
  K.tileName = function (sc, fallback) { return sc && sc.lead ? sc.lead.name : (fallback || 'Küchen-Timer'); };
  // A countdown that ticks by itself (casora-countdown below); paused or without an end it stands still.
  K.countHtml = function (it, cls) {
    if (!it) return '';
    var ticking = it.state === 'active' && it.end != null;
    return '<casora-countdown data-no-i18n' + (cls ? ' class="' + esc(cls) + '"' : '')
      + (ticking ? ' data-end="' + esc(it.end) + '" data-total="' + esc(it.total || 0) + '"' : '') + '>' + esc(K.fmt(it.left)) + '</casora-countdown>';
  };
  var pill = function (n) {
    return '<span style="flex:none;margin-left:8px;padding:0 6px;border-radius:999px;font-size:.5em;font-weight:700;vertical-align:middle;'
      + 'background:color-mix(in srgb, currentColor 14%, transparent)" data-no-i18n>+' + esc(n) + '</span>';
  };
  K.tileHtml = function (sc) {
    var L = sc && sc.lead;
    if (!L || L.done) return esc(T(K.tileState(sc)).replace(/ \+\d+$/, '')) + (L && sc.count > 1 ? pill(sc.count - 1) : '');
    var more = sc.count > 1 ? pill(sc.count - 1) : '';
    return (L.state === 'paused' ? '<span class="kt-word">' + esc(T('Pausiert')) + ' · </span>' : '') + K.countHtml(L) + more;
  };
  // Share of the time left (1 = just started, 0 = over), for the rings.
  K.share = function (it, now) {
    if (!it || !it.total) return 0;
    var left = it.state === 'active' && it.end != null ? Math.max(0, it.end - (now == null ? Date.now() : now)) : it.left || 0;
    return Math.max(0, Math.min(1, left / it.total));
  };
  // The ring top right on the tile (36 grid like the progress ring of the washing machine).
  K.ringHtml = function (sc) {
    var L = sc && sc.lead;
    if (!L || L.done) return '';
    var pct = (L.total ? Math.max(0, Math.min(1, (L.left || 0) / L.total)) * 100 : 0).toFixed(2);   // as of the scan; ringTick moves it on
    return '<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;width:100%;height:100%;overflow:visible;">'
      + '<g transform="rotate(-90 18 18)">'
      + '<circle cx="18" cy="18" r="14" fill="none" stroke-width="4" style="stroke:var(--casora-kt-track, color-mix(in srgb, currentColor 16%, transparent))"/>'
      + '<circle class="kt-arc" cx="18" cy="18" r="14" fill="none" stroke-width="4" stroke-linecap="round" pathLength="100"'
      + (L.state === 'active' && L.end != null ? ' data-end="' + esc(L.end) + '" data-total="' + esc(L.total || 0) + '"' : '')
      + ' style="stroke:var(--casora-kt-ring, var(--casora-icon-color-current, var(--casora-color-orange, #DE8A4E)));stroke-dasharray:' + esc(pct) + ' 100"/>'
      + '</g></svg>';
  };
  K.color = function (sc) {
    var L = sc && sc.lead;
    return L && L.done ? 'var(--casora-color-green, #6AAE78)' : 'var(--casora-tone-heat, var(--casora-color-orange, #DE8A4E))';
  };

  // ── Clock („Fertig um 18:42“) in the Display zone (casora-time.js) ──────────
  var h12 = {};   // 12 hours per language, asked once
  K.clock = function (ms, hass) {
    var h = hass || hassNow(), f = h && h.locale && h.locale.time_format;
    var lang = window.casoraLocale ? window.casoraLocale() : '';
    var use12 = f === '12' ? true : f === '24' ? false : h12[lang] != null ? h12[lang] : (h12[lang] = (function () {
      try { return !!new Intl.DateTimeFormat(lang || undefined, { hour: 'numeric' }).resolvedOptions().hour12; } catch (e) { return false; }   // display-zone: fallback, asks the language for 12 or 24 hours only; the time goes through casoraClockText
    })());
    return typeof window.casoraClockText === 'function' ? window.casoraClockText(h, use12, new Date(ms)) : '';   // no second copy of the clock rule
  };

  // ── Services ──────────────────────────────────────────────────────────────
  // timer.change past the duration fails before HA 2026.12 („change_beyond_duration“): then null (the tap handler
  // restarts with the new time left instead).
  K.changeOk = function (hass, it, addMs) {
    var v = String((hass && hass.config && hass.config.version) || '').split('.');
    var y = Number(v[0]), m = Number(v[1]);
    if (y > 2026 || (y === 2026 && m >= 12)) return true;
    return it.left != null && it.total != null && it.left + addMs <= it.total;
  };
  var svc = function (service, id, data) { return { domain: 'timer', service: service, target: { entity_id: id }, data: data || {} }; };
  K.addItem = function (hass, it, min) {
    var ms = min * 60000, text = '+' + min + ' Min.';
    if (it.state !== 'active') return { icon: 'mdi:timer-plus-outline', text: text, dis: true };
    if (K.changeOk(hass, it, ms)) return { icon: 'mdi:timer-plus-outline', text: text, svc: svc('change', it.id, { duration: K.hms(ms) }) };
    return { icon: 'mdi:timer-plus-outline', text: text, attrs: { 'data-kt': 'add', 'data-kt-id': it.id, 'data-kt-min': min } };
  };

  // ── Popup ─────────────────────────────────────────────────────────────────
  K.v3 = function () {
    var UI = window._casoraUI;
    if (!(UI && UI.stage && UI.soft && UI.soft() && window._casoraSoftKit)) return false;
    try { var v = localStorage.getItem('casora_popup_variant'); return !v || v === 'v3'; } catch (e) { return true; }
  };
  // The draft of a new timer (minutes) per timer helper, while the popup is open on this device.
  var draft = {};
  K.draft = function (it) {
    if (!it) return 10;
    if (draft[it.id] == null) draft[it.id] = Math.max(1, Math.min(K.DRAFT_MAX, Math.round((it.total || 600000) / 60000)));
    return draft[it.id];
  };
  // The timer a new one starts on: the first idle helper.
  K.target = function (sc) { return (sc && sc.idle[0]) || null; };
  // Sections drawn with this element (secCard): redrawn when the draft changes.
  var cards = [];
  var kickOne = function (el) {
    if (window.casoraKick) window.casoraKick(el);
    else { try { var h = el._hass || el.hass; if (h) el.hass = Object.assign({}, h); if (el.requestUpdate) el.requestUpdate('_config', undefined); } catch (e) { /* next state */ } }
  };
  var kick = function () {
    cards = cards.filter(function (c) { return c && c.isConnected; });
    cards.forEach(kickOne);
  };

  K.stage = function (sc, hass) {
    var UI = window._casoraUI, L = sc.lead;
    if (L && L.done) {
      var again = K.lastDuration(L);
      // Done is green (design rule: green = ready / ok), the dial and its main action both.
      return '<div class="kt-done" style="--casora-popup-accent:var(--casora-color-green, #6AAE78);--casora-popup-accent-deep:var(--casora-color-green, #6AAE78)">'
        + UI.stage('progress', { caption: L.name, value: 'Fertig', progress: 1, word: 'seit ' + K.clock(L.doneAt, hass),
          moons: [{ icon: 'mdi:restart', text: 'Nochmal', svc: svc('start', L.id, { duration: K.hms(again) }) },
            { icon: 'mdi:timer-plus-outline', text: '+1 Min.', svc: svc('start', L.id, { duration: K.hms(60000) }) }],
          action: { icon: 'mdi:check', text: 'OK', attrs: { 'data-kt': 'ok', 'data-kt-id': L.id } } }) + '</div>';
    }
    if (L) {
      var paused = L.state === 'paused';
      var html = UI.stage('progress', { caption: L.name, value: K.fmt(L.left), progress: K.share(L),
        word: paused ? 'Pausiert' : L.end != null ? 'Fertig um ' + K.clock(L.end, hass) : '',
        moons: [K.addItem(hass, L, 1), K.addItem(hass, L, 5), { icon: 'mdi:stop', text: 'Stopp', svc: svc('cancel', L.id) }],
        action: paused ? { icon: 'mdi:play', text: 'Fortsetzen', svc: svc('start', L.id) } : { icon: 'mdi:pause', text: 'Pause', svc: svc('pause', L.id) } });
      // The countdown and the ring tick in place: the big value becomes a casora-countdown, which finds the dial around it.
      if (!paused && L.end != null) {
        var cd = K.countHtml(L);
        html = html.replace(/(<span class="hui-st-n"[^>]*>)[^<]*(<\/span>)/, function (m, a, b) { return a + cd + b; });
      }
      return '<div class="kt-stage"' + (!paused && L.end != null ? ' data-end="' + esc(L.end) + '" data-total="' + esc(L.total || 0) + '"' : '') + '>' + html + '</div>';
    }
    var tg = K.target(sc);
    if (!tg) return UI.stage('status', { tone: 'off', icon: 'mdi:timer-outline', text: sc.all.length ? 'Nicht verfügbar' : 'Kein Timer' });
    var n = K.draft(tg);
    // S2: the duration of the new timer; − / + change the draft here (no service), the moons start at once.
    var step = n >= 30 ? 5 : 1;
    return '<div class="kt-new" data-kt-id="' + esc(tg.id) + '">' + UI.stage('value', { caption: tg.name, label: 'Dauer', value: n, unit: 'Min.', digits: 0,
      min: 1, max: 60, step: 1, foot: 'Fertig um ' + K.clock(Date.now() + n * 60000, hass),
      // Turning the ring sets the draft as well (no service: casora-dial-local, casora-core.js commit).
      dialSvc: { domain: 'timer', service: 'start', local: 'kitchen-timer', target: { entity_id: tg.id }, field: 'minutes', data: { minutes: n } },
      minus: { dis: n <= 1, attrs: { 'data-kt': 'step', 'data-kt-id': tg.id, 'data-kt-d': -step } },
      plus: { dis: n >= K.DRAFT_MAX, attrs: { 'data-kt': 'step', 'data-kt-id': tg.id, 'data-kt-d': step } },
      // S2 has no main action (popup-richtlinien-v3 §4): „Starten“ is the lit moon after the presets.
      moons: K.PRESETS.map(function (p) { return { icon: 'mdi:timer-outline', text: p + ' Min.', svc: svc('start', tg.id, { duration: K.hms(p * 60000) }) }; })
        .concat([{ icon: 'mdi:play', text: 'Starten', active: true, svc: svc('start', tg.id, { duration: K.hms(n * 60000) }) }]) }) + '</div>';
  };

  K.rows = function (sc, hass) {
    return sc.all.map(function (it) {
      var r = { icon: 'mdi:timer-outline', label: it.name, labelLit: true };
      if (it.dead) return Object.assign(r, { sub: 'Nicht verfügbar' });
      if (it.done) return Object.assign(r, { icon: 'mdi:timer-check-outline', iconTone: 'good', sub: 'Fertig · seit ' + K.clock(it.doneAt, hass), active: true,
        action: 'Nochmal', svc: svc('start', it.id, { duration: K.hms(K.lastDuration(it)) }) });
      if (it.state === 'active') return Object.assign(r, { iconTone: 'var(--casora-tone-heat, var(--casora-color-orange, #DE8A4E))', active: true,
        sub: it.end != null ? 'Fertig um ' + K.clock(it.end, hass) : 'Läuft', value: K.fmt(it.left), action: 'Pause', svc: svc('pause', it.id) });
      if (it.state === 'paused') return Object.assign(r, { sub: 'Pausiert · ' + K.fmt(it.left), active: true, action: 'Fortsetzen', svc: svc('start', it.id) });
      return Object.assign(r, { sub: 'Bereit · ' + Math.round((it.total || 0) / 60000) + ' Min.', action: 'Starten', svc: svc('start', it.id) });
    });
  };

  K.sec = function (part, c, states, hass, el) {
    var UI = window._casoraUI;
    if (!UI || !hass) return '';
    if (el && cards.indexOf(el) < 0) cards.push(el);
    var h = states && states !== hass.states ? Object.assign({}, hass, { states: states }) : hass;
    var sc = K.scan(h, (c && c.vars) || {});
    if (part === 'hero') {
      var L = sc.lead;
      if (!L) return UI.line(sc.all.length ? 'Bereit' : 'Kein Timer', []);
      var word = L.done ? 'Fertig' : L.state === 'paused' ? 'Pausiert' : 'Läuft';
      return UI.line(word, sc.count > 1 ? [sc.count + ' Timer'] : []);
    }
    if (part === 'stage') return K.stage(sc, h);
    if (part === 'list') {
      if (sc.all.length < 2) return '';
      var rows = K.rows(sc, h);
      // The countdown of a running row ticks (value cell): swapped in after the group is built.
      var out = UI.group(rows, 'Timer');
      sc.all.forEach(function (it) {
        if (it.state !== 'active' || it.end == null) return;
        out = out.replace('>' + esc(K.fmt(it.left)) + '<', '>' + K.countHtml(it) + '<');
      });
      return out;
    }
    return '';
  };

  K.popup = function (states, hass, vars) {
    if (!hass) return { type: 'vertical-stack', cards: [] };
    var S = states || hass.states || {}, ids = K.ids(hass, vars);
    if (K.v3()) {
      var KIT = window._casoraSoftKit;
      var cj = JSON.stringify({ vars: { timers: (vars && Array.isArray(vars.timers)) ? vars.timers : null } });
      var call = function (p) { return 'return window._casoraKitchenTimer ? window._casoraKitchenTimer.sec(' + JSON.stringify(p) + ', ' + cj + ', states, hass, this) : "";'; };
      var f = { hero: { card: KIT.secCard(ids, call('hero'), S) }, stage: { card: KIT.secCard(ids, call('stage'), S) },
        list: { card: KIT.secCard(ids, call('list'), S) } };
      return KIT.layout({ fields: f, top: ['hero'], stage: 'stage', left: [], right: ['list'] });
    }
    return { type: 'entities', entities: ids };
  };

  // ── Taps that are no service: the draft, „OK“, adding time on an older HA ──
  K.tap = function (node, hass) {
    var what = node.getAttribute('data-kt'), id = node.getAttribute('data-kt-id');
    if (!what || !id || !hass) return false;
    var st = hass.states && hass.states[id];
    if (what === 'step') {
      var it0 = K.item(id, st, Date.now(), hass);
      draft[id] = Math.max(1, Math.min(K.DRAFT_MAX, K.draft(it0) + Number(node.getAttribute('data-kt-d') || 0)));
      kick();
      return true;
    }
    if (what === 'ok') {
      K.dismiss(hass, id);
      kick();
      K.redraw();
      return true;
    }
    if (what === 'add') {
      var it = K.item(id, st, Date.now(), hass);
      if (!it || it.state !== 'active') return true;
      var ms = Number(node.getAttribute('data-kt-min') || 1) * 60000;
      if (K.changeOk(hass, it, ms)) hass.callService('timer', 'change', { entity_id: id, duration: K.hms(ms) });
      else hass.callService('timer', 'start', { entity_id: id, duration: K.hms(it.left + ms) });
      return true;
    }
    return false;
  };
  // One tap per finger, click or key (casoraTap, #307): a popup that cancels the touchend would swallow a plain click.
  if (typeof document !== 'undefined' && typeof window.casoraTap === 'function') {
    window.casoraTap(document, function (path) {
      for (var i = 0; i < path.length && i < 12; i++) {
        var n = path[i];
        if (n && n.getAttribute && n.getAttribute('data-kt')) return n.classList.contains('dis') ? null : n;
      }
      return null;
    }, function (n) {
      if (typeof window.casoraHaptic === 'function') window.casoraHaptic('light');
      K.tap(n, hassNow());
    });
  }

  K.dialSet = function (id, value) {
    var v = Math.round(Number(value));
    if (!id || !isFinite(v)) return false;
    draft[id] = Math.max(1, Math.min(K.DRAFT_MAX, v));
    kick();
    return true;
  };
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('casora-dial-local', function (ev) {
      var d = ev && ev.detail;
      if (d && d.local === 'kitchen-timer') K.dialSet(d.target && d.target.entity_id, d.value);
    });
  }

  // ── casora-countdown: ticks once a second, paints the dial or ring around it ──
  var paintRing = function (node, share) {
    if (!node) return;
    var arc = node.querySelector && node.querySelector('.kt-arc');
    if (arc) arc.style.strokeDasharray = (share * 100).toFixed(2) + ' 100';
    var dl = node.querySelector && node.querySelector('.hui-dl');
    if (dl && window._casoraUI && window._casoraUI.dialPaint) window._casoraUI.dialPaint(dl, share * 100);
  };
  if (typeof customElements !== 'undefined' && customElements && !customElements.get('casora-countdown')) {
    customElements.define('casora-countdown', class extends HTMLElement {
      connectedCallback() { this._tick(); }
      disconnectedCallback() { clearTimeout(this._t); }
      _tick() {
        clearTimeout(this._t);
        var end = Number(this.dataset.end);
        if (!isFinite(end) || !this.dataset.end) return;
        var left = end - Date.now();
        var txt = K.fmt(left);
        if (this.textContent !== txt) this.textContent = txt;
        var total = Number(this.dataset.total);
        if (total > 0) {
          var host = this.closest('.kt-stage');
          if (host) paintRing(host, Math.max(0, Math.min(1, left / total)));
        }
        if (left <= 0) return;
        // Next whole second of the countdown.
        var wait = left % 1000 || 1000;
        // timer-intl: K.fmt only builds digits, no Intl object
        this._t = setTimeout(this._tick.bind(this), Math.max(50, wait + 20));
      }
    });
  }
  // The tile's ring (not a countdown): a slow tick of its own for every ring with an end, every 5 s.
  K.ringTick = function (root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.kt-arc[data-end]').forEach(function (a) {
      var end = Number(a.getAttribute('data-end')), total = Number(a.getAttribute('data-total'));
      if (total > 0) a.style.strokeDasharray = (Math.max(0, Math.min(1, (end - Date.now()) / total)) * 100).toFixed(2) + ' 100';
    });
  };
  var tiles = [];
  // Every render of a tile (button-card redraws it on state changes) also runs a round right after it: a finish is
  // noticed at once, not only at the next 2-second round (which a busy page may delay).
  var soon = false;
  K.mount = function (el) {
    if (el && tiles.indexOf(el) < 0) tiles.push(el);
    if (!soon && typeof Promise === 'function' && K.redraw) {
      soon = true;
      Promise.resolve().then(function () { soon = false; try { K.redraw(); } catch (e) { K._err = String(e && e.stack || e).slice(0, 400); } });
    }
    return '';
  };

  // ── Bell: a finished timer is a row until it is seen or 15 minutes old ──
  K.bellRows = function (hass, now) {
    var sc = K.scan(hass, K.dashVars(), now);
    return sc.done.map(function (it) {
      return { id: 'casora:kitchen-timer:' + it.id + ':' + it.doneAt, when: it.doneAt, label: it.name + ' ist fertig',
        sub: 'Timer · seit ' + K.clock(it.doneAt, hass), icon: 'mdi:timer-check-outline', tone: 'good', entity: it.id,
        opens: ['casora_kitchen_timer'] };
    });
  };
  window.CASORA_NOTIFY_EXTENSIONS = (window.CASORA_NOTIFY_EXTENSIONS || []).concat([{
    standing: function (hass, rows) { return (rows || []).concat(K.bellRows(hass)); },
  }]);

  // ── Over the screensaver: a small plate with the countdown, top centre at the edge (above a clock at the top) ──
  K.saverHtml = function (sc) {
    var L = sc && sc.lead;
    if (!L) return '';
    var moreHtml = sc.count > 1 ? '<span class="kt-sv-more" data-no-i18n>+' + esc(sc.count - 1) + '</span>' : '';
    var valHtml = L.done ? '<span class="kt-sv-n kt-sv-done">' + esc(T('Fertig')) + '</span>'
      : L.state === 'paused' ? '<span class="kt-sv-n">' + esc(K.fmt(L.left)) + '</span><span class="kt-sv-w">' + esc(T('Pausiert')) + '</span>'
      : K.countHtml(L, 'kt-sv-n');
    return '<div class="kt-sv' + (L.done ? ' done' : '') + '" role="status"><ha-icon icon="' + (L.done ? 'mdi:timer-check-outline' : 'mdi:timer-outline') + '"></ha-icon>'
      + '<span class="kt-sv-name" data-no-i18n>' + esc(L.name) + '</span>' + valHtml + moreHtml + '</div>';
  };
  var SV_CSS = '.kt-sv-host{position:absolute;left:0;right:0;top:14px;display:flex;justify-content:center;z-index:5;pointer-events:none;}'
    + '.kt-sv{display:flex;align-items:center;gap:12px;padding:6px 22px 6px 14px;border-radius:999px;background:rgba(20,18,16,.62);'
    + 'backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#F6EFE6;font-family:var(--primary-font-family, system-ui, sans-serif);'
    + 'box-shadow:0 18px 40px -22px rgba(0,0,0,.6);}'
    + '.kt-sv ha-icon{--mdc-icon-size:26px;color:var(--casora-color-orange, #DE8A4E);}'
    + '.kt-sv.done ha-icon{color:var(--casora-color-green, #6AAE78);}'
    + '.kt-sv-name{font-size:20px;font-weight:700;opacity:.85;max-width:30vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '.kt-sv-n{font-size:36px;font-weight:800;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;line-height:1;}'
    + '.kt-sv-w{font-size:20px;font-weight:600;opacity:.7;}'
    + '.kt-sv-more{font-size:18px;font-weight:700;padding:2px 10px;border-radius:999px;background:rgba(246,239,230,.16);}'
    + '.kt-sv.done{animation:kt-sv-pulse 1.6s ease-in-out infinite;}'
    + '@keyframes kt-sv-pulse{0%,100%{box-shadow:0 0 0 0 rgba(106,174,120,.55);}50%{box-shadow:0 0 0 18px rgba(106,174,120,0);}}'
    + '@media (prefers-reduced-motion: reduce){.kt-sv.done{animation:none;}}';
  var lastSv = '', doneSig = '', tileSig = '', lastSig = '';
  // A timer that finishes while this dashboard is open (owner 08.12.2026): a short tone (Studio switch „Kitchen timer:
  // signal tone“, notify_timer_sound, on unless false), the screensaver ends and the finished timer's popup opens –
  // only on a Casora dashboard in the foreground, not in the Studio, not while the dashboard is edited or someone types,
  // and the popup only when no other popup is open. Browsers play sound only after a touch, click or key on the page
  // (autoplay rules): the tone is ready after the first one; before it a finish stays silent (a wall tablet in kiosk
  // mode usually allows it from the start).
  K.frontOk = function (o) {
    return !!(o && o.dash && !o.hidden && !o.studio && !o.editing && !o.typing);
  };
  var frontNow = function () {
    var ll = window._casoraLLEl, KM = window._casoraKlingelMoment;
    return {
      dash: tiles.some(function (t) { return t && t.isConnected; }) || !!window._casoraLocalLoaded,
      hidden: !!document.hidden,
      studio: /^\/casora-studio/.test(location.pathname),
      editing: !!(ll && ll.lovelace && ll.lovelace.editMode),
      typing: !!(KM && typeof KM.typing === 'function' && KM.typing(document)),
    };
  };
  var audio = null, gesture = false;
  var unlock = function () {
    gesture = true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!audio && AC) audio = new AC();
      if (audio && audio.state === 'suspended' && audio.resume) audio.resume();
    } catch (e) { audio = null; }
  };
  if (typeof window.addEventListener === 'function') ['pointerdown', 'keydown', 'touchend'].forEach(function (t) { window.addEventListener(t, unlock, { capture: true, passive: true }); });
  K.soundOn = function () { var N = window._casoraNotify; return !(N && N.timerSound === false); };
  // Three short high tones (about a second), made in the browser: no sound file.
  K.beep = function () {
    if (!gesture || !audio || !K.soundOn()) return false;
    try {
      var t0 = audio.currentTime + 0.05;
      [0, 0.32, 0.64].forEach(function (d) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine';
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.35, t0 + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.22);
        o.connect(g); g.connect(audio.destination);
        o.start(t0 + d); o.stop(t0 + d + 0.25);
      });
      K._beeps = (K._beeps || 0) + 1;
      return true;
    } catch (e) { return false; }
  };
  // Open the popup like a tap on the tile (the first kitchen timer tile on screen); none on this dashboard: nothing.
  K.openPopup = function () {
    var P = window.casoraPopup;
    if (P && P.current) return false;
    var t = tiles.filter(function (x) { return x && x.isConnected && typeof x._handleAction === 'function'; })[0];
    if (!t) return false;
    try { t._handleAction({ detail: { action: 'tap' } }, { isIcon: false }); return true; } catch (e) { return false; }
  };
  K.finished = function (items) {
    K._lastFinish = { at: Date.now(), ids: items.map(function (x) { return x.id; }), front: false };
    if (!K.frontOk(frontNow())) return;
    K._lastFinish.front = true;
    K._lastFinish.beep = K.beep();
    var SV = window._casoraSaver;
    var was = !!(SV && typeof SV.shown === 'function' && SV.shown());
    if (was && typeof SV.wake === 'function') SV.wake('kitchen-timer');
    // After the screensaver's fade (260 ms).
    // timer-intl: opens a popup once, no Intl object
    setTimeout(function () { K._lastFinish.opened = K.openPopup(); }, was ? 320 : 0);
  };
  var knownDone = null, lastVars = null;
  K.redraw = function () {
    var hass = hassNow();
    if (!hass) return;
    K.listen(hass);
    var vars = K.dashVars(), vsig = JSON.stringify(vars);
    // Another dashboard lists other timers: one that finished a moment ago is not news there.
    if (vsig !== lastVars) { lastVars = vsig; knownDone = null; }
    var sc = K.scan(hass, vars);
    // Finishes seen while this page is open (not the ones it found on loading).
    var keys = sc.done.map(function (x) { return K.seenKey(x.id, x.doneAt); });
    if (knownDone) {
      var fresh = sc.done.filter(function (x, i) { return knownDone.indexOf(keys[i]) < 0 && Date.now() - x.doneAt < 60000; });
      if (fresh.length) K.finished(fresh);
    }
    knownDone = keys;
    K._known = keys;
    // The bell picks up a timer that just finished (else only at its next round, up to a minute later).
    var sig = sc.done.map(function (x) { return x.id + x.doneAt; }).join('|');
    if (sig !== doneSig) { doneSig = sig; if (window._casoraNotify && window._casoraNotify.refresh) { try { window._casoraNotify.refresh(); } catch (e) { /* next round */ } } }
    // The tiles have no triggers_update (every state change in the house would redraw them): redrawn here when a timer
    // changes, else only their ring moves.
    var tsig = sc.all.map(function (x) { var st = hass.states[x.id] || {}; return x.id + st.state + st.last_changed + ((st.attributes || {}).finishes_at || '') + x.done; }).join('|');
    tiles = tiles.filter(function (t) { return t && t.isConnected; });
    if (tsig !== tileSig) { tileSig = tsig; tiles.forEach(function (t) { kickOne(t); }); }
    else tiles.forEach(function (t) { K.ringTick(t.shadowRoot); });
    var lsig = JSON.stringify(mem.last);
    if (lsig !== lastSig) { lastSig = lsig; keep(); }
    var layer = document.querySelector('body > .cs-sv-layer');
    if (!layer) { lastSv = ''; return; }
    var host = layer.querySelector(':scope > .kt-sv-host');
    var html = K.saverHtml(sc);
    if (!host) {
      if (!document.getElementById('kt-sv-css')) { var st = document.createElement('style'); st.id = 'kt-sv-css'; st.textContent = SV_CSS; document.head.appendChild(st); }
      host = document.createElement('div');
      host.className = 'kt-sv-host';
      layer.appendChild(host);
      lastSv = null;
    }
    if (html !== lastSv) { host.innerHTML = html; lastSv = html; }
  };
  // One failing round must not end the rounds; the last error stays readable for tests (K._err).
  if (typeof setInterval === 'function' && typeof document !== 'undefined' && document.querySelector) {
    setInterval(function () { try { K.redraw(); K._rounds = (K._rounds || 0) + 1; } catch (e) { K._err = String(e && e.stack || e).slice(0, 400); } }, 2000);
  }
})();
