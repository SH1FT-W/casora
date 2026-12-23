// ── Weich: Netzwerk- und Energie-Popup entschlackt (01.10.2026) ────────────────
// Nur im Weich-Design (window._casoraSoft()). casora_popup_network/_energy rufen
// window._casoraSoftNet.build(ctx) bzw. window._casoraSoftEnergy.build(ctx) auf und
// bekommen eine fertige ui-Karte zurück; in Standard und Glas bleibt alles wie bisher.
// Aufbau wie das Licht-Popup: Ring + Titel (casora-popup), eine Unterzeile, Diagramm
// über volle Breite, links Bedienung, rechts Liste, unten rechts „Mehr“ (UI.more).
// Live: Jeder Bereich ist eine eigene button-card mit triggers_update, die nur
// window._casoraSoft*.sec(...) aufruft – der Popup-Inhalt selbst wird nur beim Öffnen gebaut.
(function () {
  if (window._casoraSoftNet) return;
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var LANG = function (hass) { return (hass && hass.locale && hass.locale.language) || 'de'; };
  var num = function (states, id) {
    if (!id || !states[id]) return null;
    var n = parseFloat(states[id].state);
    return isNaN(n) ? null : n;
  };
  // Throughput in Mbit/s whatever unit the sensor has (00-finder.js, #426).
  var rate = function (states, id) {
    var n = window.casoraMbit && id && states[id] ? window.casoraMbit(states[id]) : num(states, id);
    return n == null || isNaN(n) ? null : n;
  };
  // #223: today's usage – of a running meter (a Shelly's total energy) its change from HA's statistics
  // (casoraUsagePeriod, 48-energie-verlauf.js), never its reading; null while they load.
  var usageToday = function (states, id, hass) {
    var U = window.casoraUsagePeriod;
    if (!U || !hass || !id || U.kind(states, id) !== 'check') return num(states, id);
    var v = U.value(hass, id, 'day');
    return typeof v === 'number' ? v : null;
  };
  /* Leistung in Watt, auch wenn der Sensor kW/MW meldet (B-TPL-03). */
  var watt = function (states, id) {
    var n = num(states, id); if (n == null) return null;
    var u = (states[id].attributes || {}).unit_of_measurement;
    return u === 'kW' ? n * 1000 : u === 'MW' ? n * 1e6 : u === 'mW' ? n / 1000 : n;
  };
  var raw = function (states, id) { return (id && states[id]) ? states[id].state : null; };
  var ok = function (s) { return s != null && s !== 'unknown' && s !== 'unavailable'; };
  var fN = function (v, hass) { return v == null ? '—' : (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString(LANG(hass)); };
  var fW = function (v, hass) {
    return v == null ? '—' : (Math.abs(v) >= 1000 ? (Math.round(v / 100) / 10).toLocaleString(LANG(hass)) + ' kW' : Math.round(v) + ' W');
  };
  var ago = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return null;
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    // Kalendertage statt 24-h-Blöcke (#11): vor 36 Stunden ist „vor 1 T.“, nicht „vor 2 T.“.
    var dd = Math.round((window.casoraDayStart(Date.now()) - window.casoraDayStart(t)) / 86400000);
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 || dd < 1 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + dd + ' T.';
  };
  var since = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return null;
    var h = Math.max(0, (Date.now() - t) / 3600000);
    // Dauer: unter 1 Std. in Minuten (nicht „0 Std.“), ab gerundet 24 Std. ganze Tage (nicht „24 Std.“).
    if (h < 1) return Math.max(1, Math.round(h * 60)) + ' Min.';
    if (Math.round(h) < 24) return Math.round(h) + ' Std.';
    var days = Math.max(1, Math.floor(h / 24));
    return days + (days === 1 ? ' Tag' : ' Tagen');
  };

  // ── Gemeinsame Karten ─────────────────────────────────────────────────────
  var CARD_CSS = ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; }'
    + '\nha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important;'
    + ' backdrop-filter: none !important; -webkit-backdrop-filter: none !important; overflow: visible !important; cursor: default !important;'
    + ' will-change: auto !important; pointer-events: auto !important; }'
    + '\nha-card:hover { box-shadow: none !important; border-color: transparent !important; }'
    + '\nha-ripple { display: none !important; }';
  var bare = function (extra) {
    return {
      type: 'custom:button-card',
      tap_action: { action: 'none' }, hold_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      card_mod: { style: CARD_CSS },
      extra_styles: 'ha-card.disabled{pointer-events:auto!important;}' + (extra || ''),
    };
  };
  // Bereich mit eigenem triggers_update; code ist der Rumpf der Vorlage (… return html).
  var secCard = function (watch, code, states) {
    var c = bare(' .hui-plate{animation:none!important;}'
      + ' .hui-sub{display:block!important;max-width:100%;}'
      + ' .hui-sub2::before{content:none!important;}'
      + ' @keyframes casora-plate-in { from { opacity: 0; transform: perspective(900px) translateZ(-70px); }'
      + ' to { opacity: 1; transform: perspective(900px) translateZ(0); } }'
      + ' ha-card { animation: var(--casora-popup-plate-enter, none); animation-delay: var(--casora-popup-plate-delay, 0ms); }');
    c.triggers_update = (watch || []).filter(function (id, i, a) { return id && states[id] && a.indexOf(id) === i; });
    c.styles = {
      card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0' }],
      grid: [{ 'grid-template-areas': '"c"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }],
      custom_fields: { c: [{ 'justify-self': 'stretch' }, { 'text-align': 'left' }, { overflow: 'visible' }] },
    };
    c.custom_fields = { c: '[[[\n' + code + '\n]]]' };
    return c;
  };
  var call = function (obj, part, C) {
    return 'return window.' + obj + ' ? window.' + obj + '.sec(' + JSON.stringify(part) + ', ' + JSON.stringify(C) + ', states, hass) : "";';
  };
  // Diagramm-Platte aus dem Popup, ohne Kopfzeile (die Werte stehen in der Unterzeile). Die Legende
  // bleibt (1.2): mehrere Kurven nie nur über die Farbe unterscheiden.
  var chartCard = function (metricCard, extra) {
    if (!metricCard) return null;
    var f = metricCard.custom_fields || {}, st = (metricCard.styles && metricCard.styles.custom_fields) || {};
    var keys = ['ct', 'chart', 'legend'].filter(function (k) { return f[k] !== undefined; });
    if (!keys.length) return null;
    var cf = {}, cs = {};
    keys.forEach(function (k) { cf[k] = f[k]; cs[k] = st[k] || [{ 'justify-self': 'stretch' }]; });
    /* Blueprint v2: the chart's title is a normal section heading (17/700), not a small grey caption. */
    if (typeof cf.ct === 'string') cf.ct = cf.ct.replace(/(<div class="hp-ct" style=")[^"]*"/, '$1font-family:var(--primary-font-family,system-ui);'
      + 'font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);'
      + 'color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));margin:0 2px 8px;text-align:left;"');
    if (extra) { cf.x = extra; cs.x = [{ 'justify-self': 'stretch' }, { overflow: 'visible' }]; keys.push('x'); }
    var styles = Object.assign({}, metricCard.styles);
    styles.card = (metricCard.styles.card || []).map(function (o) { return o.padding ? { padding: '16px 18px 18px 18px' } : o; });
    styles.grid = [{ 'grid-template-areas': keys.map(function (k) { return '"' + k + '"'; }).join(' ') },
      { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'row-gap': '0' }];
    styles.custom_fields = cs;
    return Object.assign({}, metricCard, { styles: styles, custom_fields: cf });
  };
  /* Breites „Mehr“: aufgeklappt zwei ausgeglichene Spalten (wie MORE_WIDE_CSS in 02-devices.js). */
  var MORE_WIDE_CSS = '\n@media (min-width: 761px) {'
    + ' .hui-more.open > .hui-mbd { display: block !important; column-count: 2; column-gap: var(--casora-popup-col-gap, 26px) !important; }'
    + ' .hui-more.open > .hui-mbd > * { break-inside: avoid; -webkit-column-break-inside: avoid; display: block; margin: 0; padding-bottom: 18px; }'
    + ' .hui-more.open > .hui-mbd > style { display: none; margin: 0; } }';
  // Every nested card is left to itself (do_not_eval). An inner button-card evaluates its templates itself; otherwise
  // the outer card evaluated them too, watched their entities and rebuilt all children on every attribute change –
  // the section flashed empty (Pulse → device → history flickered, 17.10.2026). Any other card (chart, camera
  // picture …) holds no template at all: evaluated by the outer card, a series or camera name shaped "[[[ … ]]]"
  // ran as JavaScript (HACS review 5).
  var own = function (f) {
    return f && f.card && typeof f.card === 'object' && f.do_not_eval === undefined ? Object.assign({}, f, { do_not_eval: true }) : f;
  };
  // Aufbau: top (volle Breite) – dann links/rechts; schmal eine Spalte in Lesereihenfolge.
  var layout = function (o) {
    var o0 = o, narrow = typeof window !== 'undefined' && window.innerWidth <= 760;
    /* Blueprint v2 (rule 8): o.settings = device entity → section „Einstellungen“ with „Weitere Einstellungen“ as the
       last section (right column before „Mehr“, or at the end of the only column; phone: last before „Mehr“). */
    var UIb = window._casoraUI;
    if (o.settings && UIb && UIb.settings && o.fields.set == null) {
      o = Object.assign({}, o, { fields: Object.assign({}, o.fields, { set: UIb.settings(o.settings, o.settingsRows) }) });
      var rr = o.right.filter(function (k) { return k !== 'more' && o.fields[k] != null && o.fields[k] !== ''; });
      if (!rr.length) o.left = o.left.concat(['set']);
      else o.right = o.right.indexOf('more') > -1 ? o.right.slice(0, o.right.indexOf('more')).concat(['set'], o.right.slice(o.right.indexOf('more'))) : o.right.concat(['set']);
      if (o.narrowOrder) o.narrowOrder = o.narrowOrder.filter(function (k) { return k !== 'more'; }).concat(['set', 'more']);
    }
    var has = function (k) { return o.fields[k] != null && o.fields[k] !== ''; };
    var top = (o.top || []).filter(has), L = (o.left || []).filter(has), R = (o.right || []).filter(has);
    /* Popup v3 (richtlinien §2, §14): stage and quick choice on top of the left column (S5 picture: across both). */
    var v3 = [o.stage, o.quick].filter(function (k) { return k && has(k) && top.indexOf(k) < 0; });
    if (v3.length) {
      L = L.filter(function (k) { return v3.indexOf(k) < 0; }); R = R.filter(function (k) { return v3.indexOf(k) < 0; });
      var wideSt = o.stage && v3[0] === o.stage && (o.stageWide || /data-casora-stage=\\?"S5/.test(String(o.fields[o.stage])));
      if (wideSt) { top = top.concat([o.stage]); v3 = v3.slice(1); }
      // §2: left only the stage and its quick choice, the lists on the right (review 2, DD-13: „WLAN“ under the wheel).
      // §7.1 (01.11.2026): the one Verlauf sits under the wheel (phone: stage → Verlauf → lists).
      var H = window._casoraHH, hist = !wideSt && H && H.histKey ? H.histKey(o, has) : null;
      if (hist && top.indexOf(hist) > -1) hist = null;
      if (v3.length) { R = L.concat(R).filter(function (k) { return k !== hist; }); L = v3.concat(hist ? [hist] : []); }
      else L = v3.concat(L);
      var head = v3.concat(hist ? [hist] : []);
      if (o.narrowOrder) o = Object.assign({}, o, { narrowOrder: head.concat(o.narrowOrder.filter(function (k) { return head.indexOf(k) < 0; })) });
      else if (hist) o = Object.assign({}, o, { narrowOrder: L.concat(R) });
    }
    if (!L.length && R.length > 1 && o.moveLeft) { L = R.filter(function (k) { return o.moveLeft.indexOf(k) > -1; }); R = R.filter(function (k) { return L.indexOf(k) < 0; }); }
    /* Wie B-11 in den Geräte-Popups (H.layout, 02-devices.js): Steht rechts nur „Mehr“, wird das Popup
       einspaltig und „Mehr“ ist die letzte Zeile. Sonst saß die Mehr-Pille oben rechts höher als das
       Etikett links (z. B. Updates ohne KI-Warnung: „Mehr“ über „Verfügbare Updates“, 03.10.2026). */
    var oneMore = false;
    if (L.length && R.length === 1 && R[0] === 'more') { L = L.concat(R); R = []; oneMore = true; }
    /* Column balance (casora-core colBalance, owner 02.11.2026): from the measured heights the right column's first
       sections continue under the stage (rule A), or a short right column joins the left one (rule B, one column). */
    var CB = UIb && UIb.colBalance, bal = null;
    if (!narrow && L.length && R.length && CB && !o.noBalance) {
      var items = R.filter(function (k) { return k !== 'more'; });
      bal = { id: CB.id('k', o.fields, L.join(',') + '|' + items.join(','), o.entity || o.settings), head: L.slice(), items: items };
      var plan = CB.split(bal.id, items.length);
      bal.k = plan.k; bal.one = plan.one;
      // Rule B: like B-11, „Mehr“ is the last row and spreads over two columns when expanded.
      if (plan.one) { oneMore = R.indexOf('more') > -1; L = L.concat(R); R = []; }
      else if (plan.k) { var mv = items.slice(0, plan.k); L = L.concat(mv); R = R.filter(function (k) { return mv.indexOf(k) < 0; }); }
    }
    var fs0 = function (i) { return [{ 'justify-self': 'stretch' }, { overflow: 'visible' }, { 'min-width': '0' }, { '--casora-popup-plate-delay': (i * 55) + 'ms' }]; };
    // o.fieldStyle: Zusatzstile je Feld (z. B. ein meist ausgeblendetes Diagramm ohne Rasterabstand).
    var fs = function (i, k) { return fs0(i).concat((o.fieldStyle && o.fieldStyle[k]) || []); };
    var col = function (keys, first) {
      var c = bare();
      var cs = {}, cf = {};
      keys.forEach(function (k, i) { cf[k] = own(o.fields[k]); cs[k] = fs(first + i * 2, k); });
      c.styles = {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0' }],
        grid: [{ 'grid-template-areas': keys.map(function (k) { return '"' + k + '"'; }).join(' ') },
          { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'row-gap': 'var(--casora-popup-sec-gap, 22px)' }, { 'align-content': 'start' }],
        custom_fields: cs,
      };
      c.custom_fields = cf;
      return c;
    };
    var areas, cols, cf = {}, cs = {};
    if (narrow || !L.length || !R.length) {
      var keys = top.concat(o.narrowOrder ? L.concat(R).sort(function (x, y) { return o.narrowOrder.indexOf(x) - o.narrowOrder.indexOf(y); }) : L.concat(R));
      areas = keys.map(function (k) { return '"' + k + '"'; }).join(' ');
      cols = 'minmax(0, 1fr)';
      keys.forEach(function (k, i) { cf[k] = own(o.fields[k]); cs[k] = fs(i, k); });
      /* Einspaltiges „Mehr“ am breiten Popup: aufgeklappt zwei ausgeglichene Spalten (MORE_WIDE_CSS greift erst ab 761 px). */
      if (oneMore && cf.more && cf.more.card) {
        cf.more = own({ card: Object.assign({}, cf.more.card, { extra_styles: (cf.more.card.extra_styles || '') + MORE_WIDE_CSS }) });
      }
    } else {
      /* „Mehr“ wie in den Geräte-Popups unter beiden Spalten über die volle Breite; aufgeklappt
         verteilen sich die Abschnitte auf zwei Spalten statt rechts zu stapeln (links blieb sonst leer). */
      var wideMore = R.length > 1 && R[R.length - 1] === 'more' && o.fields.more && o.fields.more.card;
      if (wideMore) R = R.slice(0, -1);
      areas = top.map(function (k) { return '"' + k + ' ' + k + '"'; }).join(' ') + ' "main side"' + (wideMore ? ' "more more"' : '');
      cols = 'minmax(0, 1fr) minmax(0, 1fr)';
      top.forEach(function (k, i) { cf[k] = own(o.fields[k]); cs[k] = fs(i, k); });
      cf.main = own({ card: col(L, top.length) }); cs.main = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }, { 'min-width': '0' }];
      cf.side = own({ card: col(R, top.length + 1) }); cs.side = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }, { 'min-width': '0' }];
      if (wideMore) {
        cf.more = own({ card: Object.assign({}, o.fields.more.card, { extra_styles: (o.fields.more.card.extra_styles || '') + MORE_WIDE_CSS }) });
        cs.more = fs(top.length + 2, 'more');
      }
    }
    var ui = bare();
    ui.card_mod = { style: CARD_CSS + '\n@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }' };
    ui.styles = {
      card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0 26px 24px 26px' }],
      grid: [{ 'grid-template-areas': areas }, { 'grid-template-columns': cols }, { 'row-gap': 'var(--casora-popup-sec-gap, 22px)' },
        { 'column-gap': 'var(--casora-popup-col-gap, 26px)' }, { 'align-items': 'start' }],
      custom_fields: cs,
    };
    ui.custom_fields = cf;
    /* Rule 12 (symmetry): both columns start at the same height – casora-core aligns the marked pair. */
    if (cf.main && cf.side && window._casoraUI && window._casoraUI.colsMark) ui.extra_styles = (ui.extra_styles || '') + window._casoraUI.colsMark('main', 'side');
    // One column on a wide screen: the frame takes 552 instead of 900 (§2, review 2 DD-12; casora-core reads it).
    if (!narrow) ui.casora_cols = cf.main && cf.side ? 2 : 1;
    if (bal) {
      if (bal.one) ui.casora_bal_one = true;
      ui.extra_styles = (ui.extra_styles || '') + CB.reg(bal.id, { k: bal.k, one: bal.one, head: bal.head, items: bal.items, cols: ['main', 'side'], cfg: ui,
        rebuild: function () { return layout(o0); } });
    }
    return ui;
  };
  var pill = function (UI, text, svc, tone) {
    return '<span' + (svc ? ' data-casora-svc="' + UI.esc(JSON.stringify(svc)) + '"' : '')
      + ' style="display:inline-flex;align-items:center;gap:7px;cursor:' + (svc ? 'pointer' : 'default') + ';font-size:13px;font-weight:700;'
      + 'padding:8px 14px;border-radius:999px;background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));'
      // Trefferfläche 44 px (07.10.2026): unsichtbarer Rand oben/unten, Fläche nur im Innern, Lage unverändert.
      + (svc ? 'border-block:6px solid transparent;background-clip:padding-box;margin-block:-6px;' : '') + 'color:'
      + UI.esc(tone || 'var(--casora-popup-ui-action, var(--casora-color-teal, #4E9E95))') + ';white-space:nowrap;">' + UI.esc(text) + '</span>';
  };

  // Bausteine für weitere entschlackte Popups (08-weich-kompakt.js).
  window._casoraSoftKit = { secCard: secCard, layout: layout, chartCard: chartCard, bare: bare, pill: pill, CARD_CSS: CARD_CSS };

  // ── Network ───────────────────────────────────────────────────────────────
  var NET_STATE = {
    connected: 'Online', disconnected: 'Offline', pending: 'Ausstehend', firmware_mismatch: 'Firmware passt nicht',
    upgrading: 'Update läuft', provisioning: 'Wird eingerichtet', heartbeat_missed: 'Keine Rückmeldung',
    adopting: 'Wird übernommen', deleting: 'Wird entfernt', inform_error: 'Meldefehler',
    adoption_failed: 'Übernahme fehlgeschlagen', isolated: 'Isoliert',
    on: 'Online', off: 'Offline', online: 'Online', offline: 'Offline',
  };
  // One rating for the list and the details, shared with the Standard popup (casoraDevice.netRate, #98).
  var devInfo = function (states, d) {
    var CD = window.casoraDevice;
    if (CD && CD.netRate) return CD.netRate(states, d);
    var st = raw(states, d.state);
    var online = d.state ? ['connected', 'on', 'online'].indexOf(st) > -1 : true;
    var offline = d.state ? ['disconnected', 'off', 'offline'].indexOf(st) > -1 : false;
    var upd = !!(d.update && raw(states, d.update) === 'on');
    return { st: st, online: online, offline: offline, upd: upd, entity: d.state || d.restart,
      word: online ? (upd ? 'Update verfügbar' : 'Online') : offline ? 'Offline' : 'Unbekannt',
      text: !d.state ? 'Online' : ok(st) ? (NET_STATE[st] || st) : 'Unbekannt',
      tone: online ? (upd ? 'warn' : 'good') : offline ? 'bad' : 'warn' };
  };

  // Internet fields (#98): what the Studio set (entity, optionally one of its attributes), otherwise what the
  // finder finds on the download sensor's device (FRITZ!Box, FRITZ!Portal, UniFi …). Same in the Standard popup.
  var netInet = function (hass, v, dl) {
    var CD = window.casoraDevice, auto = (CD && CD.netFields && dl) ? CD.netFields(hass, dl) : {}, out = {};
    [['isp', 'entity_isp'], ['wan_name', 'entity_wan_name'], ['ipv4', 'entity_wan_ipv4'], ['ipv6', 'entity_wan_ipv6']].forEach(function (p) {
      if (v[p[1]]) { out[p[0]] = v[p[1]]; out[p[0] + '_attr'] = v[p[1] + '_attribute'] || null; }
      else { out[p[0]] = auto[p[0]] || null; out[p[0] + '_attr'] = auto[p[0] + '_attr'] || null; }
    });
    return out;
  };
  var netVal = function (states, id, attr) {
    var CD = window.casoraDevice;
    return CD && CD.netValue ? CD.netValue(states, id, attr) : raw(states, id);
  };
  var N = window._casoraSoftNet = {};
  // K10 (Weich audit): one colour per device type – network is blue. State only through warn/error colours.
  var NET_TONE = 'var(--casora-tone-media, #5B8FC9)';
  N.build = function (ctx) {
    var UI = window._casoraUI, states = ctx.states, hass = ctx.hass, v = ctx.variables || {}, ids = ctx.ids || {};
    if (!UI || !UI.more) return null;
    var net = window.casoraDevice && window.casoraDevice.network ? window.casoraDevice.network(hass) : {};
    var pick = function (k, nk) { return Array.isArray(v[k]) && v[k].length ? v[k] : (net[nk] || []); };
    var inet = netInet(hass, v, ids.dl);
    var C = {
      dl: ids.dl, ul: ids.ul, status: ids.status, ping: ids.ping || v.entity_speedtest_ping,
      stDown: v.entity_speedtest_download, stUp: v.entity_speedtest_upload, stLast: v.entity_speedtest_last_run,
      stRunning: v.entity_speedtest_running, stButton: v.entity_speedtest_button,
      isp: inet.isp, ispAttr: inet.isp_attr, wanName: inet.wan_name, wanNameAttr: inet.wan_name_attr,
      ip4: inet.ipv4, ip4Attr: inet.ipv4_attr, ip6: inet.ipv6, ip6Attr: inet.ipv6_attr,
      tp: [[ids.wiredDl, 'LAN-Download', 'arrow-down'], [ids.wiredUl, 'LAN-Upload', 'arrow-up'],
           [ids.wifiDl, 'WLAN-Download', 'wifi'], [ids.wifiUl, 'WLAN-Upload', 'wifi']].filter(function (t) { return t[0]; }),
      latency: v.network_extended === false ? [] : pick('latency_entities', 'latency'),
      devices: v.network_extended === false ? [] : pick('network_devices', 'devices'),
      wlans: v.network_extended === false ? [] : pick('wlan_entities', 'wlans'),
      locks: v.lock_entities || [],
      acts: (ctx.actions || []).filter(function (a) { return a && a[0]; }),
    };
    var f = {};
    // Popup v3 (richtlinien §4 S7, §8, #98): „Ist mein Internet ok, wie schnell?“ – online state, down/up and ping as the
    // status stage with „Speedtest starten“ in it; Wi-Fi switches and the rated devices as lists, the throughput chart
    // as the one history. The section „Internet“ (provider, public IP, latency per target) stays: users asked for it
    // in #98 (richtlinien §8, exception). Throughput per band and device details go („Mehr“).
    if (UI.v3 && UI.v3() && UI.stage) {
      f.stage = { card: secCard([C.dl, C.ul, C.status, C.ping, C.stDown, C.stUp, C.stButton, C.stRunning, C.stLast], call('_casoraSoftNet', 'stage', C), states) };
      // The head's status line (§3): Wi-Fi in words – not the tile entity's value („0 kWh“) nor the wheel's rates.
      if (N.sec('line', C, states, hass)) f.line = { card: secCard(C.wlans.map(function (w) { return w.sw; }).concat(C.wlans.map(function (w) { return w.clients || w.total; })), call('_casoraSoftNet', 'line', C), states) };
      if (ctx.metricCard) f.metric = { card: chartCard(ctx.metricCard, null) };
      if (C.wlans.length) f.wl = { card: secCard(C.wlans.map(function (w) { return w.sw; }).concat(C.wlans.map(function (w) { return w.clients || w.total; })), call('_casoraSoftNet', 'wl', C), states) };
      // Latency is not watched (it changes all the time); the rows swap it as text (data-hp-live-join).
      if (N.sec('inet', C, states, hass)) f.inet = { card: secCard([C.isp, C.wanName, C.ip4, C.ip6], call('_casoraSoftNet', 'inet', C), states) };
      if (C.devices.filter(function (d) { return states[d.state] || states[d.pulse] || states[d.restart]; }).length) {
        f.nd = { card: secCard([].concat.apply([], C.devices.map(function (d) { return [d.state, d.pulse, d.update]; })), call('_casoraSoftNet', 'nd', C), states) };
      }
      return layout({ fields: f, top: f.line ? ['line'] : [], stage: 'stage', left: ['wl', 'inet'], right: ['nd', 'metric'], moveLeft: ['nd'], narrowOrder: ['wl', 'inet', 'nd', 'metric'] });
    }
    f.hero = { card: secCard([C.dl, C.ul, C.status, C.ping], call('_casoraSoftNet', 'hero', C), states) };
    var st = C.stButton && states[C.stButton]
      ? { card: secCard([C.stButton, C.stRunning, C.stLast], call('_casoraSoftNet', 'st', C), states) } : null;
    f.metric = { card: chartCard(ctx.metricCard, st) };
    if (!ctx.metricCard) delete f.metric;
    if (C.wlans.length) f.wl = { card: secCard(C.wlans.map(function (w) { return w.sw; }).concat(C.wlans.map(function (w) { return w.clients || w.total; })), call('_casoraSoftNet', 'wl', C), states) };
    if (C.devices.filter(function (d) { return states[d.state] || states[d.pulse] || states[d.restart]; }).length) {
      f.nd = { card: secCard([].concat.apply([], C.devices.map(function (d) { return [d.state, d.pulse, d.update]; })), call('_casoraSoftNet', 'nd', C), states) };
    }
    /* More: CPU/RAM/temperature and latency deliberately not in triggers_update (they change
       all the time, an open restart confirmation would close) – casora-notify-local swaps
       latency and throughput as text. */
    var watch = C.locks.map(function (l) { return l.sw; })
      .concat([C.isp, C.wanName, C.ip4, C.ip6, C.stDown, C.stUp, C.stLast])
      .concat([].concat.apply([], C.devices.map(function (d) { return [d.state, d.pulse, d.update, d.uptime, d.restart]; })))
      .concat(C.acts.map(function (a) { return a[2]; }));
    if (N.sec('more', C, states, hass)) f.more = { card: secCard(watch, call('_casoraSoftNet', 'more', C), states) };
    return layout({ fields: f, top: ['hero', 'metric'], left: ['wl'], right: ['nd', 'more'], moveLeft: ['nd'] });
  };

  N.sec = function (part, C, states, hass, withSpeed) {
    var UI = window._casoraUI;
    if (!UI) return '';
    if (part === 'hero') {
      var dl = rate(states, C.dl), ul = rate(states, C.ul), p = num(states, C.ping);
      var s = raw(states, C.status);
      var stt = (s === 'on' || s === 'off') ? s : ((dl != null || ul != null) ? 'on' : null);
      var rates = [dl != null ? fN(dl, hass) + ' ↓' : null, ul != null ? fN(ul, hass) + ' ↑' : null].filter(Boolean).join(' · ');
      var sub = [rates ? rates + ' Mbit/s' : null, p != null && p > 0 ? (p < 1 ? '< 1' : Math.round(p)) + ' ms' : null].filter(Boolean).join(' · ');
      return UI.hero({ center: true, value: stt === 'on' ? 'Online' : stt === 'off' ? 'Offline' : '—',
        sub: stt === 'off' ? 'Keine Verbindung' : (sub || null), subTone: stt === 'off' ? 'bad' : null, read: '*' });
    }
    if (part === 'stage') {
      var dl7 = rate(states, C.dl), ul7 = rate(states, C.ul), p7 = num(states, C.ping);
      // Without live throughput: the last speedtest (when it is its own sensor).
      if (dl7 == null && ul7 == null) { dl7 = rate(states, C.stDown); ul7 = rate(states, C.stUp); }
      var s7 = raw(states, C.status);
      var on7 = (s7 === 'on' || s7 === 'off') ? s7 === 'on' : ((dl7 != null || ul7 != null) ? true : null);
      var run7 = raw(states, C.stRunning) === 'on';
      var last7 = ok(raw(states, C.stLast)) ? ago(raw(states, C.stLast)) : null;
      var facts7 = on7 === false ? [] : [
        dl7 != null ? { label: 'Download', value: fN(dl7, hass) + ' Mbit/s' } : null,
        ul7 != null ? { label: 'Upload', value: fN(ul7, hass) + ' Mbit/s' } : null,
        p7 != null && p7 > 0 ? { label: 'Ping', value: (p7 < 1 ? '< 1' : Math.round(p7)) + ' ms' } : null];
      var act7 = C.stButton && states[C.stButton] ? (run7 ? { text: 'Speedtest läuft …', icon: 'mdi:speedometer' }
        : { text: 'Speedtest starten', sub: last7 ? 'Zuletzt ' + last7 : null, icon: 'mdi:speedometer',
          svc: { domain: 'button', service: 'press', target: { entity_id: C.stButton } } }) : null;
      return UI.stage('status', {
        tone: on7 === true ? 'good' : on7 === false ? 'bad' : 'off', state: on7 == null ? 'na' : null,
        icon: on7 === false ? 'mdi:web-off' : 'mdi:web', text: on7 === true ? 'Online' : on7 === false ? 'Keine Verbindung' : 'Unbekannt',
        facts: facts7, action: act7,
      });
    }
    if (part === 'st') {
      var running = raw(states, C.stRunning) === 'on';
      var when = ok(raw(states, C.stLast)) ? ago(raw(states, C.stLast)) : null;
      return '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-top:10px;font-family:var(--primary-font-family, system-ui);">'
        + (running ? pill(UI, 'Speedtest läuft …', null, 'var(--casora-popup-ui-warn, #FF9F0A)')
                   : pill(UI, 'Speedtest starten', { domain: 'button', service: 'press', target: { entity_id: C.stButton } }))
        + (when && !running ? '<span style="font-size:12.5px;font-weight:500;color:var(--casora-soft-sub, rgba(0,0,0,0.5));">Zuletzt ' + UI.esc(when) + '</span>' : '')
        + '</div>';
    }
    if (part === 'line') {
      // „2 WLANs an · 66 Geräte“: how many Wi-Fi networks are on and how many devices use them.
      var wOn = 0, wCl = 0, wHas = false, wSeen = {};
      (C.wlans || []).forEach(function (w) {
        if (!states[w.sw] || raw(states, w.sw) !== 'on') return;
        wOn++;
        /* #226: several WLANs sharing one counter (`total`) – that sum counts once. */
        if (!w.clients && w.total && wSeen[w.total]) return;
        if (!w.clients && w.total) wSeen[w.total] = true;
        var c0 = num(states, w.clients || w.total);
        if (c0 != null) { wCl += Math.round(c0); wHas = true; }
      });
      var wN = (C.wlans || []).filter(function (w) { return states[w.sw]; }).length;
      if (!wN || !UI.line) return '';
      return UI.line(wOn === 0 ? 'WLAN aus' : wOn === 1 ? '1 WLAN an' : wOn + ' WLANs an', wHas ? [wCl === 1 ? '1 Gerät' : wCl + ' Geräte'] : []);
    }
    if (part === 'wl') {
      /* Switching on directly, off only after asking (it might cut off the device the popup is open on). */
      var rows = [];
      (C.wlans || []).forEach(function (w) {
        if (!states[w.sw]) return;
        var on = raw(states, w.sw) === 'on';
        var cl = num(states, w.clients);
        /* Blueprint v2 (rule 6): a real switch instead of the word „An“; switching off still asks first. */
        var tr0 = UI.row.toggle({ icon: 'wifi', label: w.label, on: on,
          sub: on ? (cl != null ? Math.round(cl) + ' Clients' : 'Aktiv') : 'Ausgeschaltet',
          svc: { domain: 'switch', service: on ? 'turn_off' : 'turn_on', target: { entity_id: w.sw } },
          confirm: on ? 'Ausschalten' : undefined });
        tr0.iconTone = on ? NET_TONE : null;
        rows.push(tr0);
      });
      return rows.length ? UI.group(rows, 'WLAN') : '';
    }
    if (part === 'nd') {
      var drows = (C.devices || []).filter(function (d) { return states[d.state] || states[d.pulse] || states[d.restart]; }).map(function (d) {
        var i = devInfo(states, d);
        return { entity: i.entity, icon: d.icon, iconTone: i.tone === 'good' ? NET_TONE : i.tone, label: d.label,
          value: i.word, valueTone: i.tone === 'good' ? null : i.tone,
          // Active row when something needs doing (offline, update, problem), like the plant/battery popups.
          active: i.tone !== 'good' };
      });
      return drows.length ? UI.group(drows, 'Geräte') : '';
    }
    if (part === 'inet') {
      // Internet (#98): provider (also from an attribute, „Wert aus“), public IPv4/IPv6, latency per target; the ping
      // is only at the top. withSpeed: the last speedtest as a row (the v2 „Mehr“; v3 has it in the stage).
      var irows = [];
      var sd = rate(states, C.stDown), su = rate(states, C.stUp);
      if (withSpeed && (sd != null || su != null) && C.stDown !== C.dl) {
        var w2 = ok(raw(states, C.stLast)) ? ago(raw(states, C.stLast)) : null;
        irows.push({ entity: C.stDown, icon: 'mdi:speedometer', iconTone: NET_TONE, label: 'Speedtest',
          value: fN(sd, hass) + ' ↓  ' + fN(su, hass) + ' ↑', sub: ['Mbit/s', w2].filter(Boolean).join(' · ') });
      }
      var isp = netVal(states, C.isp, C.ispAttr), wan = netVal(states, C.wanName, C.wanNameAttr);
      if (ok(isp)) {
        irows.push({ entity: C.isp, icon: 'mdi:web', iconTone: NET_TONE, label: 'Anbieter',
          value: isp.replace(/\s+(AG|GmbH|SE|KG|Inc\.?|Ltd\.?)$/i, ''), sub: ok(wan) ? wan.replace(/\s*\(.*\)\s*$/, '') : null });
      }
      var ip4 = netVal(states, C.ip4, C.ip4Attr), ip6 = netVal(states, C.ip6, C.ip6Attr);
      if (ok(ip4) || ok(ip6)) {
        irows.push({ entity: ok(ip4) ? C.ip4 : C.ip6, icon: 'mdi:ip-network-outline', iconTone: NET_TONE,
          label: 'Öffentliche IP', value: ok(ip4) ? ip4 : '', sub: ok(ip6) ? ip6 : null });
      }
      var lat = (C.latency || []).map(function (l) { return { n: l[1], v: num(states, l[0]), id: l[0] }; }).filter(function (l) { return l.v != null; });
      if (lat.length) {
        irows.push({ entity: lat[0].id, icon: 'mdi:timer-outline', iconTone: NET_TONE, label: 'Latenz',
          value: lat.map(function (l) { return Math.round(l.v) + ' ms'; }).join(' / '),
          sub: lat.map(function (l) { return l.n; }).join(' / '), liveAttr: 'state', liveSuffix: ' ms' });
      }
      if (irows.length) {
        var ih0 = UI.group(irows, 'Internet');
        if (lat.length) ih0 = ih0.split('data-casora-live="text" data-casora-ent="' + UI.esc(lat[0].id) + '"')
          .join('data-hp-live-join="' + UI.esc(lat.map(function (l) { return l.id; }).join(',')) + '"');
        return ih0;
      }
      return '';
    }
    if (part === 'more') {
      var secs = [];
      // Locks
      var lrows = [];
      (C.locks || []).forEach(function (l) {
        if (!states[l.sw]) return;
        var on = raw(states, l.sw) === 'on';
        // issue 105: a switch on the right (UI.row.toggle) instead of the word „An“/„Aus“; both directions still ask.
        lrows.push(UI.row.toggle({ icon: on ? 'mdi:shield-lock-outline' : 'mdi:shield-off-outline', iconTone: 'warn', on: on,
          label: l.label, sub: on ? 'Aktiv' : 'Aufgehoben',
          svc: { domain: 'switch', service: on ? 'turn_off' : 'turn_on', target: { entity_id: l.sw } },
          confirm: on ? 'Aufheben' : 'Aktivieren' }));
      });
      if (lrows.length) secs.push(UI.group(lrows, 'Sperren'));
      var ih = N.sec('inet', C, states, hass, true);
      if (ih) secs.push(ih);
      // Throughput LAN/Wi-Fi
      var trows = (C.tp || []).map(function (t) {
        return { entity: t[0], icon: t[2], /* Weich tones as in the chart (upload petrol, download blue) instead of loud iOS series colours. */
          iconTone: /upload/i.test(t[1]) ? 'var(--casora-tone-general, #4E9E95)' : 'var(--casora-tone-media, #5B8FC9)',
          label: t[1], value: rate(states, t[0]) == null ? '—' : fN(rate(states, t[0]), hass) + ' Mbit/s', liveAttr: 'state', liveSuffix: ' Mbit/s' };
      });
      if (trows.length) secs.push(UI.group(trows, 'Durchsatz').split('data-casora-live="text" data-casora-ent=').join('data-hp-live='));
      // Devices in detail: state in words, uptime, CPU/RAM/temperature, restart
      var grows = (C.devices || []).filter(function (d) { return states[d.state] || states[d.pulse] || states[d.restart]; }).map(function (d) {
        var i = devInfo(states, d);
        var cpu = num(states, d.cpu), mem = num(states, d.mem), tmp = num(states, d.temp);
        var up = ok(raw(states, d.uptime)) ? since(raw(states, d.uptime)) : null;
        var line1 = i.text + (i.online && up && i.source !== 'pulse' ? ' seit ' + up : '');
        var line2 = [i.upd ? 'Firmware-Update verfügbar' : null, cpu != null ? 'CPU ' + Math.round(cpu) + ' %' : null,
          mem != null ? 'RAM ' + Math.round(mem) + ' %' : null,
          tmp != null ? Math.round(tmp) + ' ' + (((states[d.temp] || {}).attributes || {}).unit_of_measurement || '°C') : null].filter(Boolean).join(' · ');
        var r = { entity: i.entity, icon: d.icon, iconTone: i.tone === 'good' ? NET_TONE : i.tone, label: d.label, sub: [line1, line2].filter(Boolean) };
        if (d.restart && states[d.restart]) {
          r.action = 'Neu starten'; r.confirm = true;
          r.svc = { domain: 'button', service: 'press', target: { entity_id: d.restart } };
        }
        return r;
      });
      if (!grows.length) {
        (C.acts || []).forEach(function (a) {
          var id = a[0], dom = String(id).split('.')[0];
          if (!states[id]) return;
          var nm = a[1] || (a[2] && hass && hass.entities && hass.entities[a[2]] && hass.entities[a[2]].name)
            || (window.casoraEntityName ? window.casoraEntityName.of(hass, id, (states[id].attributes || {}).friendly_name) : (states[id].attributes || {}).friendly_name) || id;
          grows.push({ entity: a[2] || id, icon: 'access_point', iconTone: 'accent', label: nm, action: 'Neu starten', confirm: true,
            svc: dom === 'button' ? { domain: 'button', service: 'press', target: { entity_id: id } }
                                  : { domain: 'homeassistant', service: 'turn_on', target: { entity_id: id } } });
        });
      }
      if (grows.length) secs.push(UI.group(grows, 'Gerätedetails'));
      return secs.length ? UI.more('net', secs.map(function (x) { return '<div>' + x + '</div>'; }).join(''), { count: secs.length }) : '';
    }
    return '';
  };

  // ── Energie ───────────────────────────────────────────────────────────────
  var COACH = 'sensor.casora_energie_coach';
  var E = window._casoraSoftEnergy = {};
  // #331: the popup's own solar and battery sensors: they and their devices' other sensors are no consumers
  // (_casoraAutoConsumers, sources).
  E.autoSources = function (C) {
    return [C.solar, C.battery, C.batt, C.charge, C.discharge].concat(C.pv || []).filter(function (id) { return typeof id === 'string' && id; });
  };
  E.build = function (ctx) {
    var UI = window._casoraUI, states = ctx.states, v = ctx.variables || {};
    if (!UI || !UI.more) return null;
    var solar = v.entity_solar_power || null;
    var C = {
      home: ctx.powerId, costToday: ctx.costTodayId, today: ctx.todayId, cur: ctx.costCurrency || '',
      solar: solar, soc: v.entity_battery_soc || null, grid: v.entity_netz_power || null, battery: v.entity_battery_power || null,
      solarToday: v.entity_solar_today || null, gridToday: v.entity_netz_today || null,
      charge: v.entity_battery_charge, discharge: v.entity_battery_discharge,
      output: v.entity_solarbank_output, export: v.entity_grid_export,
      exportTotal: v.entity_grid_export_total, savings: v.entity_savings,
      state: v.entity_solarbank_state, mode: v.entity_solarbank_mode,
      error: v.entity_solarbank_error, energy: v.entity_solarbank_energy,
      capacity: v.entity_solarbank_capacity, temp: v.entity_solarbank_temp,
      loadTarget: v.entity_solarbank_load_target, pv: v.entity_pv_strings || [],
      limit: v.entity_output_limit, exportSwitch: v.entity_export_switch,
      socMin: v.entity_soc_min, socMax: v.entity_soc_max,
    };
    var has = function (id) { return !!(id && states[id]); };
    // 06.10.2026: room without a sensor of its own: the sum of the devices on top, below each
    // summand with its value; skipped ones (unreachable, no power, behind a metering plug) marked.
    var parts = !ctx.powerId && window._casoraPowerSum && Array.isArray(v.power_entities) && v.power_entities.some(Boolean)
      ? { energy_entities: v.power_entities.filter(Boolean), energy_parent: v.power_parent || null } : null;
    if (parts) { C.sum = parts; C.icons = v.power_icons || null; }
    var sumIds = parts ? window._casoraPowerIds(parts) : [];
    // #44: Home's list is the house from HA's energy settings: grid, solar and battery as such (before the hero,
    // which counts a sleeping inverter as 0 W, not as a device without a value).
    var srcs = parts && window.casoraEnergySources ? window.casoraEnergySources(ctx.hass, sumIds) : null;
    if (srcs) C.sources = srcs;
    // #79: a room's list also shows the consumers measured in its HA area that it does not add up (not excluded).
    var pex = Array.isArray(v.power_exclude) ? v.power_exclude.filter(Boolean) : [];
    var listArea = parts && !srcs ? E.listArea(ctx.hass, v, sumIds.concat(pex)) : null;
    if (listArea) { C.area = listArea; if (pex.length) C.exclude = pex; }
    var f = {};
    if (ctx.metricCard) f.metric = { card: chartCard(ctx.metricCard) };
    var fl = ctx.fields || {}, autoTop = null;
    if (typeof fl.use === 'string' && fl.use) f.use = UI.label('Verbrauch') + fl.use;
    // #44: the house popup (the settings' list, or a house sensor without an area) lists the "individual devices" of
    // HA's energy dashboard when there are any (casoraEnergyConsumers, 00-finder.js), instead of the automatic top list.
    var area = ctx.powerId ? autoArea(ctx, v) : null;
    var haCons = window.casoraEnergyConsumers && (srcs || (ctx.powerId && !area)) ? window.casoraEnergyConsumers(ctx.hass) : null;
    var haIds = haCons ? window.casoraEnergyConsumers.ids(haCons) : [];
    // #62: the energy flow (E1) with the tile's solar fields as before, and for the house also from HA's energy
    // settings (its solar, battery and grid sensors); "Woher kommt der Strom" then is the flow, not a list.
    var house = !!(srcs || (ctx.powerId && !area));
    var fs = (solar && has(C.solar)) || house ? E.flowSources(C, ctx.hass, states, house) : null;
    // Standard look (ctx.only 'top'): no E1 flow there, so the sources stay rows ("Woher kommt der Strom").
    if (fs && ctx.only !== 'top') C.flowOn = true;
    // The hero's "x % aus Solar und Akku" reads the flow's sensors when the tile has no solar and grid fields.
    if (fs) C.flowSrc = fs;
    // A room's popup (not the house, no solar of its own): the stage's ring is the room's share of the house now
    // (owner decision 04.11.2026, E.houseShare); the house's sensors are watched by the stage.
    if (!house && !fs && (ctx.powerId || parts)) C.room = true;
    f.hero = { card: secCard([C.home, C.grid, C.costToday, C.today, C.error].concat(sumIds, fs ? E.flowSources.ids(fs) : []),
      call('_casoraSoftEnergy', 'hero', C), states) };
    // #44: the settings' sources, then the consumers as with a house sensor (the parts are no consumers).
    if (srcs) {
      var cand0 = { ids: [] };
      if (haCons) C.auto = { ha: true };
      else if (window._casoraAutoConsumers) {
        C.auto = { exclude: sumIds.concat(C.solar, C.grid).filter(Boolean), sources: E.autoSources(C), area: null, max: 5 };
        cand0 = window._casoraAutoConsumers(ctx.hass, states, C.auto);
      }
      // The battery rows show the charge level: its sensor is watched too.
      var socIds = window.casoraEnergyBatterySoc ? (srcs.battery || []).map(function (id) { return window.casoraEnergyBatterySoc(ctx.hass, id); }) : [];
      f.top = { card: secCard(sumIds.concat(socIds, haIds, cand0.ids.slice(0, 60)), call('_casoraSoftEnergy', 'sources', C), states) };
    } else if (parts) {
      var extra0 = C.area ? E.roomExtras(ctx.hass, states, C) : { ids: [] };
      f.top = { card: secCard(sumIds.concat(extra0.ids.slice(0, 60)), call('_casoraSoftEnergy', 'parts', C), states) };
    }
    else if (typeof fl.top === 'string' && fl.top) f.top = UI.label('Verbraucher') + fl.top;
    // #331: sensors chosen in the Studio next to the tile's own power sensor are its consumer list (the template's
    // rows, fl.top, the ones drawing power). While none of them draws, nothing else is listed in their place.
    else if (ctx.powerId && Array.isArray(v.power_entities) && v.power_entities.some(Boolean)) { /* the chosen list stands */ }
    else if (haCons) {
      C.auto = { ha: true };
      f.top = { card: secCard([C.home].concat(haIds), call('_casoraSoftEnergy', 'auto', C), states) };
    } else if (ctx.powerId && window._casoraAutoConsumers) {
      // 07.10.2026: no consumers assigned, Casora finds the largest itself (up to 5 by power).
      // Popup of a room (sensor with an area, not a house sensor): only that area, and there every consumer,
      // also at 0 W (#79: the list must not depend on what the others draw); the house keeps its top 5.
      C.auto = { exclude: [C.home, C.solar, C.grid, C.charge, C.discharge, C.output, C.export, C.loadTarget]
        .concat(C.pv).filter(Boolean), sources: E.autoSources(C), area: area, max: area ? 99 : 5 };
      if (area) C.auto.zero = true;
      var cand = window._casoraAutoConsumers(ctx.hass, states, C.auto);
      if (cand.ids.length) autoTop = f.top = { card: secCard([C.home].concat(cand.ids.slice(0, 60)), call('_casoraSoftEnergy', 'auto', C), states) };
    }
    // Standard look (casora_popup_energy): the same consumer list as here, so units, the rooms' complete list (#79),
    // HA's individual devices and the house's sources (#44) read alike in every look.
    if (ctx.only === 'top') return f.top && f.top.card ? own(f.top) : null;
    var inner = ctx.inner || {};
    var cj = 'const C = ' + JSON.stringify(C) + ';\n';
    if (fs) {
      // Standard and Glass keep their own circle flow (casora_popup_energy).
      f.flow = { card: secCard(E.flowSources.ids(fs).concat(C.home),
        'return window._casoraSoftEnergy ? window._casoraSoftEnergy.flow(' + JSON.stringify(Object.assign({}, C, { fs: fs })) + ', states, hass, this) : "";', states) };
    }
    if (solar && inner.common) {
      /* Controls run with the existing body (same services), only the label is soft. */
      var ctl = inner.ctl ? inner.ctl.replace("plate(title('Steuerung') + parts.join(div))", "UI.label('Steuerung') + plate(parts.join(div))") : "return '';";
      var code = inner.common + cj + 'const __ctl = (() => {\n' + ctl + '\n})();\n'
        + 'return window._casoraSoftEnergy ? window._casoraSoftEnergy.sec("more", C, states, hass, __ctl) : "";';
      var watch = [C.mode, C.limit, C.exportSwitch, C.socMin, C.socMax, C.state, C.error, C.energy, C.capacity, C.temp,
        C.loadTarget, C.solarToday, C.gridToday, C.export, C.exportTotal, C.savings, COACH].concat(C.pv);
      if (E.sec('more', C, states, null, '')) f.more = { card: secCard(watch, code, states) };
      else if (inner.ctl && (has(C.mode) || has(C.limit) || has(C.exportSwitch))) f.more = { card: secCard(watch, code, states) };
    }
    // Empty state (round 2): without daily meters, consumers and solar not just the chart but a calm row with the
    // next step, like "Noch kein Gerät zugeordnet".
    if (!f.use && (!f.top || f.top === autoTop) && !f.flow && !f.more) {
      f.use = UI.group([{ icon: 'mdi:link-variant-off', iconTone: 'var(--casora-popup-ui-dim, rgba(255,255,255,0.18))',
        label: 'Noch keine Tageswerte', sub: (!window.casoraIsAdmin || window.casoraIsAdmin()) ? 'Welche Geräte hier zählen, legst du im Studio fest.' : null, subWrap: true }], 'Verbrauch');
    }
    var wide = !!(solar || f.flow);
    /* Popup v3 (richtlinien §4 S6, §5, §8): „Jetzt“ and the energy flow as the stage (without the flow: the power
       chart); the quick choice opens the house, solar, grid and battery pages (20-energie-fokus.js) in this popup;
       right the consumption and the consumers. No „Mehr“ (controls, coach, details of the solar bank). */
    if (UI.v3 && UI.v3() && UI.stage && ctx.only !== 'top') {
      E._ctx3 = { variables: v, inner: inner, metricCard: ctx.metricCard || null };
      // pages: the flow's circles may open the quick choice's pages (E.flowTaps).
      var C3 = Object.assign({}, C, fs ? { fs: fs, pages: true } : {});
      var w3 = [C.home, C.grid, C.costToday, C.today].concat(sumIds, fs ? E.flowSources.ids(fs) : [], C.room ? E.houseIds(ctx.hass) : []);
      var f3 = { stage: { card: secCard(w3, 'return window._casoraSoftEnergy ? window._casoraSoftEnergy.stage3(' + JSON.stringify(C3) + ', states, hass, this) : "";', states) } };
      // Status line in words (lifted into the head), never the stage's watts (richtlinien §3).
      f3.hero = { card: secCard(w3, 'return window._casoraSoftEnergy ? window._casoraSoftEnergy.status3(' + JSON.stringify(C3) + ', states, hass) : "";', states) };
      // The tiles carry live values (V6): a card that follows the flow's sensors, like the stage.
      if (E.quick3(C3, ctx.states, ctx.hass)) f3.quick = { card: secCard(w3, 'return window._casoraSoftEnergy ? window._casoraSoftEnergy.quick3(' + JSON.stringify(C3) + ', states, hass) : "";', states) };
      // With the flow as the stage there is no chart for „Heute“/„Diesen Monat“ to switch (data-hp-metric did nothing,
      // r90 01.11.2026): the rows open the reading's own page like every other reading row.
      if (f.use) f3.use = fs && typeof f.use === 'string' ? f.use.replace(/data-hp-metric="/g, 'data-casora-mi="') : f.use;
      if (f.top) f3.top = f.top;
      // The house: „Verbrauch je Gerät ›“ (48-energie-verlauf.js) when HA's energy settings list individual devices.
      var EVh = house && window._casoraEnergyHistory;
      if (EVh && EVh.devices(ctx.hass).length) {
        EVh.prefetch(ctx.hass);
        f3.hist = { card: secCard([], 'return window._casoraEnergyHistory ? window._casoraEnergyHistory.sec("entry", null, states, hass, this) : "";', states) };
      }
      // #210: house, grid and solar in kWh over today / this week / this month (same range and request as the page).
      if (EVh && EVh.sources(window.casoraEnergyPrefs ? window.casoraEnergyPrefs(ctx.hass) : null)) {
        EVh.prefetch(ctx.hass);
        f3.flows = { card: secCard([], 'return window._casoraEnergyHistory ? window._casoraEnergyHistory.sec("flows", null, states, hass, this) : "";', states) };
      }
      // „Verlauf“ (one row) leads the right column: the column balance moves leading sections under the stage, so it
      // lands there (§7.1) and the column gap stays small with the section „Energie“ (r457, 19.11.2026: 253 → ~37 px).
      return layout({ fields: f3, top: ['hero'], stage: 'stage', quick: 'quick', left: [], right: ['hist', 'use', 'top', 'flows'], moveLeft: [],
        narrowOrder: ['stage', 'quick', 'top', 'use', 'flows', 'hist'] });
    }
    return layout({ fields: f, top: ['hero', 'metric'], left: wide ? ['flow'] : ['top'],
      right: wide ? ['use', 'top', 'more'] : ['use', 'more'], moveLeft: ['top'],
      /* Blueprint v2: the phone reads like the desktop, left before right – the consumers before „Verbrauch“. */
      narrowOrder: ['flow', 'top', 'use', 'more'] });
  };

  // ── Popup v3: stage and quick choice ──────────────────────────────────────
  // The stage's HTML stays the same while the popup is open (the flow writes its values into its nodes, flowLive):
  // the number and the line under it are written into the drawn stage, so the flow is never redrawn.
  var T = function (x) { return window.casoraTr ? window.casoraTr(x) : x; };
  var v3Bits = function (C, states) {
    var p = watt(states, C.home), grid = watt(states, C.grid), bits = [];
    if (C.sum && window._casoraPowerSum) { var R0 = window._casoraPowerSum(C.sum, states); p = isFinite(R0.sum) ? R0.sum : null; }
    var fsrc = C.fs || C.flowSrc;
    var imp = C.solar && grid != null ? Math.max(grid, 0) : null;
    if (imp == null && fsrc && fsrc.has && (fsrc.has.solar || fsrc.has.battery) && fsrc.has.grid) imp = E.flowValues(fsrc, states).imp;
    // The share of solar and battery is said in words in the status line (E.status3); the stage keeps „Jetzt“.
    if (p != null && p < -20) bits.push('Einspeisung');
    return { p: p, line: bits.join(' · ') };
  };
  // Status line in words (owner, 01.11.2026: never the stage's watts again): where the power comes from, the
  // battery, else today's use. Pure for dev/unit/energy_status_words.mjs: { main, rest, tone }.
  var OFFL = function (st) { return ['unavailable', 'unknown', ''].indexOf(String(st == null ? '' : st).toLowerCase()) > -1; };
  // Words need more than standby noise (5 W); the lines and numbers of the flow count from FLOW_ON (#429).
  var WORD_ON = 5;
  E.statusWords = function (C, states, hass) {
    var p = watt(states, C.home);
    if (C.sum && window._casoraPowerSum) { var R0 = window._casoraPowerSum(C.sum, states); p = isFinite(R0.sum) ? R0.sum : null; }
    var F = C.fs || C.flowSrc, v = F && F.has ? E.flowValues(F, states) : null, h = (v && v.has) || {};
    var act = function (w) { return w != null && w > WORD_ON; };
    var rest = [], main = null, tone = null;
    if (!C.sum && C.home && states[C.home] && OFFL(states[C.home].state) && !(v && (act(v.solar) || act(v.imp)))) return { main: 'Offline', rest: [], tone: null };
    if (h.battery && v) {
      if (v.lade) rest.push(act(v.chg) ? 'Akku lädt' : act(v.dis) ? 'Akku entlädt' : 'Akku bereit');
      else if (v.soc != null) rest.push('Akku ' + Math.round(v.soc) + ' %');
    }
    if (v && v.gridOff) main = 'Netz offline';
    else if (v && act(v.exp) && !act(v.imp)) main = 'Einspeisung ins Netz';
    else if (v && p != null && p > WORD_ON && (h.solar || h.battery) && h.grid && v.imp != null) {
      var share = Math.round(Math.max(0, Math.min(1, 1 - v.imp / p)) * 100);
      var sol = h.solar && act(v.solar), bat = h.battery && act(v.dis);
      if (share >= 50 && (sol || bat)) main = (sol && bat ? 'Solar und Akku decken ' : sol ? 'Solar deckt ' : 'Akku deckt ') + share + ' %';
      else main = 'Bezug aus dem Netz';
    } else if (v && act(v.imp)) main = 'Bezug aus dem Netz';
    if (!main) {
      var kwh = usageToday(states, C.today, hass), cost = money(num(states, C.costToday), C.cur, hass);
      if (p != null && p < -20) main = 'Einspeisung ins Netz';
      else if (kwh != null) { main = 'Heute ' + fN(kwh, hass) + ' kWh'; if (cost) rest.push(cost); }
      else main = p == null ? 'Noch keine Werte' : p <= WORD_ON ? 'Kein Verbrauch' : 'Verbraucht Strom';
    }
    return { main: main, rest: rest.slice(0, 2), tone: tone };
  };
  E.status3 = function (C, states, hass) {
    var UI = window._casoraUI, w = E.statusWords(C, states, hass);
    return UI && UI.line ? UI.line(w.main, w.rest, { tone: w.tone }) : '';
  };
  // Room popup (owner decision 04.11.2026, variant B): the stage is a dial whose ring is the room's share of the house's
  // consumption now. The house is HA's energy settings (casoraEnergyHouse, 00-finder.js: grid + solar + battery with
  // HA's signs). null – the plate as before – without the settings, without a value of the house or the room, when
  // the room feeds in, or when the room's own sensor is one of the house's. Above the house (readings a moment apart):
  // 100 %, never more. Pure for dev/unit/energy_room_share.mjs: { room, house, pct }.
  E.houseIds = function (hass) {
    var EH = window.casoraEnergyHouse && hass ? window.casoraEnergyHouse(hass) : null;
    return EH && EH.ids ? EH.ids.slice() : [];
  };
  E.houseShare = function (C, states, hass, roomW) {
    if (!C || !C.room || roomW == null || !isFinite(roomW) || roomW < 0) return null;
    var EH = window.casoraEnergyHouse && hass ? window.casoraEnergyHouse(hass) : null;
    if (!EH || !EH.ids || !EH.ids.length || (C.home && EH.ids.indexOf(C.home) > -1)) return null;
    // The grid has to read: without it the sum is not the house. A sleeping inverter (no value) counts as 0 W.
    if (!(EH.grid || []).some(function (id) { return watt(states, id) != null; })) return null;
    var house = 0;
    EH.ids.forEach(function (id) { var w = watt(states, id); if (w != null) house += w; });
    if (!(house > 0)) return null;
    var room = Math.min(roomW, house);
    return { room: room, house: house, pct: Math.round(room / house * 100) };
  };
  // Room popup without a house value (owner, 07.11.2026: the ring instead of the big number; second round the same day:
  // the ring learns the room's usual range, one spike must not leave it empty). The ring's full scale is the room's
  // usual power: the 95th percentile of its hourly maxima over the last 30 days (HA's long-term statistics, in W; a room
  // that adds up devices sums their maxima per hour), rounded up to a nice step (E.niceScale) – „Üblich bis 500 W“.
  // Fewer than 3 days of hours: the peak of the last 24 hours from the 5-minute statistics instead („Spitze 24 Std.“).
  // Without statistics the plate stays. Above the scale the ring is full, never more; the scale is not redrawn live.
  // Pure for dev/unit/energy_room_peak.mjs.
  E.bucketSums = function (rows, ids) {
    var by = {}, keys = [];
    (ids || []).forEach(function (id) {
      ((rows && rows[id]) || []).forEach(function (p) {
        var t = typeof p.start === 'number' ? p.start : Date.parse(p.start), v = Number(p.max);
        if (!isFinite(t) || p.max == null || !isFinite(v)) return;
        if (!(t in by)) { by[t] = 0; keys.push(t); }
        by[t] += Math.max(0, v);
      });
    });
    return keys.map(function (k) { return by[k]; });
  };
  E.peakOf = function (rows, ids) {
    var s = E.bucketSums(rows, ids);
    return s.length ? Math.max.apply(null, s) : null;
  };
  // Nearest-rank percentile (p in 0 … 100).
  E.percentile = function (list, p) {
    var a = (list || []).filter(function (x) { return isFinite(x); }).sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    return a[Math.max(0, Math.min(a.length - 1, Math.ceil(p / 100 * a.length) - 1))];
  };
  // Round up to 1 · 1,5 · 2 · 2,5 · 3 · 4 · 5 · 7,5 × 10ⁿ (… 100, 150, 200, 250, 300, 400, 500, 750, 1000 …), at least 10 W.
  var NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10];
  E.niceScale = function (w) {
    if (w == null || !isFinite(w)) return null;
    if (w <= 10) return 10;
    var e = Math.pow(10, Math.floor(Math.log10(w)));
    for (var i = 0; i < NICE.length; i++) { var s = Math.round(NICE[i] * e * 1000) / 1000; if (s >= w - 1e-9) return s; }
    return 10 * e;
  };
  var HOURS_MIN = 72;
  // { max, kind: 'usual' | 'peak' } from the answers of the hourly (30 days) and 5-minute (24 hours) statistics, or null.
  E.scaleOf = function (hourRows, fiveRows, ids) {
    var hours = E.bucketSums(hourRows, ids);
    if (hours.length >= HOURS_MIN) {
      var p95 = E.percentile(hours, 95), nice = p95 > 0 ? E.niceScale(p95) : null;
      if (nice) return { max: nice, kind: 'usual' };
    }
    var pk = E.peakOf(fiveRows, ids);
    return pk != null ? { max: pk, kind: 'peak' } : null;
  };
  // Value now against the scale: { room, max, pct }; the usual range stays as it is (the ring is full above it), the
  // 24 h peak is never below the value now.
  E.peakShare = function (roomW, sc) {
    if (roomW == null || !isFinite(roomW) || roomW < 0 || !sc || sc.max == null || !isFinite(sc.max)) return null;
    var top = sc.kind === 'usual' ? sc.max : Math.max(sc.max, roomW);
    if (!(top > 0)) return null;
    return { room: roomW, max: top, pct: Math.min(100, Math.round(roomW / top * 100)) };
  };
  // The room's sensors with a power value (its own, else the summed devices; a device behind a metering plug stays
  // out like in the sum).
  E.peakIds = function (C, states) {
    if (C.home) return [C.home];
    if (!C.sum || !window._casoraPowerSum) return [];
    return window._casoraPowerSum(C.sum, states).items
      .filter(function (it) { return it.skip === '' || it.skip === 'off'; }).map(function (it) { return it.id; });
  };
  // The scale, fetched at most once an hour per room; the stage is drawn again when it comes (casoraKick).
  // Returns { max, kind }, 'wait' while the first answer is out, or null (no statistics: the plate stays).
  var SCALE = {};
  E.roomScale = function (ids, hass, el) {
    if (!ids || !ids.length || !hass || typeof hass.callWS !== 'function') return null;
    var ck = ids.slice().sort().join('|'), key = Math.floor(Date.now() / 36e5), hit = SCALE[ck];
    if (hit && (hit.key === key || hit.busy)) {
      if (el && hit.busy && hit.wait.indexOf(el) < 0) hit.wait.push(el);
      return hit.busy && !hit.done ? 'wait' : hit.sc;
    }
    var cell = SCALE[ck] = { key: key, busy: true, done: hit ? hit.done : false, sc: hit ? hit.sc : null, wait: el ? [el] : [] };
    var ask = function (ms, period) {
      return hass.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(Date.now() - ms).toISOString(),
        statistic_ids: ids, period: period, types: ['max'], units: { power: 'W' } });
    };
    ask(30 * 864e5, 'hour')
      .then(function (h) {
        // Enough hours: no second request.
        if (E.bucketSums(h, ids).length >= HOURS_MIN) return E.scaleOf(h, null, ids);
        return ask(864e5, '5minute').then(function (f) { return E.scaleOf(h, f, ids); });
      })
      .then(function (sc) { cell.sc = sc; }, function () { if (!cell.done) cell.sc = null; })
      .then(function () {
        cell.busy = false; cell.done = true;
        var ws = cell.wait; cell.wait = [];
        ws.forEach(function (x) { try { if (window.casoraKick) window.casoraKick(x); } catch (e) { /* popup closed */ } });
      });
    return cell.done ? cell.sc : 'wait';
  };
  E.stage3 = function (C, states, hass, self) {
    var UI = window._casoraUI;
    var b = v3Bits(C, states);
    // The house sensor without a value while the flow under the number still knows the house (#308: a sensor that is
    // unavailable now and then): the number of the flow's house circle and of the quick tile, not a dash beside them.
    // Only while that number is known: with a grid it needs the grid's value, without one (an island) a solar or
    // battery sensor with a value. A sensor of HA's energy settings without a value counts as 0 W in the flow (a
    // sleeping inverter, #44), so with every sensor gone the flow's house is „0 W“: the number stays a dash then.
    var F0 = C.fs, flowLive0 = !!F0 && (F0.solar || []).concat(F0.batHa || [], F0.gridHa || [], [F0.chg, F0.dis, F0.batTile, F0.grid, F0.exp])
      .some(function (id) { return id && watt(states, id) != null; });
    if (b.p == null && flowLive0) {
      var v0 = E.flowValues(F0, states);
      if (!(F0.has && F0.has.grid) || v0.imp != null || v0.exp != null) b.p = E.flowE1Model(v0).nodes.home.w;
    }
    var w = b.p == null ? null : (Math.abs(b.p) < 20 && b.p < 0 ? 0 : Math.abs(b.p));
    var txt = w == null ? '—' : fW(w, hass), cut = txt.lastIndexOf(' ');
    var num0 = cut > 0 ? txt.slice(0, cut) : txt, unit0 = cut > 0 ? txt.slice(cut + 1) : '';
    // The ring: the room's share of the house (E.houseShare), else its power against its usual range (E.roomScale; while
    // the scale is on its way an empty ring, so the stage does not jump from the plate to the dial).
    var hs = C.fs ? null : E.houseShare(C, states, hass, b.p), sh = null;
    if (hs) sh = { room: hs.room, max: hs.house, line: T(hs.pct + ' % vom Haus') };
    else if (C.room && w != null && b.p >= 0) {
      var sc = E.roomScale(E.peakIds(C, states), hass, self), ps = sc && sc !== 'wait' ? E.peakShare(w, sc) : null;
      // No break inside „24 Std.“ or „500 W“: on the phone the line wraps only between words, never in the value.
      var scW = ps ? fW(ps.max, hass).replace(' ', '\u00a0') : '';
      if (ps) sh = { room: ps.room, max: ps.max, line: sc.kind === 'usual' ? T('Üblich bis\u00a0' + scW) : T('Spitze\u00a024\u00a0Std.: ' + scW) };
      else if (sc === 'wait') sh = { room: 0, max: 1, line: T('Jetzt') };
    }
    var line0 = sh ? sh.line : b.line || T('Jetzt');
    // The stage's HTML stays while the popup is open; only a switch between ring and plate (the house's value comes or
    // goes) or the sensor going offline draws it anew. The dial's SVG carries a new filter id on every build, so its
    // HTML is kept as built (else the chart under the wheel was mounted again on every state, r569).
    // With a flow that still has a value the stage is not inert (#308): its circles are sensors of their own and open
    // their pages, an unavailable house sensor dimmed them all and took their taps (.hui-stage.na). Inert only when
    // the flow's sensors are gone as well.
    var na = !flowLive0 && C.home && states[C.home] && states[C.home].state === 'unavailable' ? 'na' : null;
    var mode = (sh ? 'ring' : 'plate') + '|' + na;
    if (self && self._e3 && self._e3.m !== mode) {
      self._e3 = null;
      // The stage is drawn anew: the flow in it too, with the values of now (its kept HTML has those of its first build).
      if (C.fs && window._casoraFlowMemo) window._casoraFlowMemo.delete(self);
    }
    var memo = self ? (self._e3 || (self._e3 = { n: num0, u: unit0, l: line0, m: mode, sh: sh })) : { n: num0, u: unit0, l: line0, m: mode, sh: sh };
    if (self) setTimeout(function () {
      var r = self.shadowRoot, n = r && r.querySelector('.hui-st-n'), u = r && r.querySelector('.hui-st-u');
      var t = r && r.querySelector(sh ? '.hui-stage .hui-dl .hui-st-w' : '.hui-st-trend'), dl = sh && r && r.querySelector('.hui-stage .hui-dl');
      if (n && !n.hasAttribute('data-casora-reading') && n.textContent !== num0) n.textContent = num0;
      if (u && !u.hasAttribute('data-casora-reading') && u.textContent !== unit0) u.textContent = unit0;
      if (t && !t.hasAttribute('data-casora-reading') && t.textContent !== line0) t.textContent = line0;
      // The ring follows the room and the house without redrawing the stage (and the chart under it).
      if (dl && UI && UI.dialPaint && UI.dialPct) UI.dialPaint(dl, UI.dialPct(sh.room, 0, sh.max));
    }, 0);
    var chart = '', flowHtml = C.fs ? E.flow(C, states, hass, self) : '';
    if (C.fs) chart = '<style>.hui-stage [data-casora-flow]{background:none!important;box-shadow:none!important;padding:0!important;}'
      + '.hui-stage .hui-slbl{display:none!important;}</style>' + flowHtml;
    else if (C.home && window._hpPlantCfg && window._hpPlantCfg[C.home]) {
      var cfg = window._hpPlantCfg[C.home];
      cfg.height = window.innerWidth <= 760 ? 140 : 160; cfg.readout = 'hero';
      if (window._hpStageChart) window._hpStageChart(self, C.home, true);
      chart = '<div class="hp-chart-slot" style="min-height:' + Number(cfg.height) + 'px;pointer-events:auto;"></div>';
    }
    var html = memo.sh && memo.html ? memo.html : UI.stage('chart', { value: memo.n, unit: memo.u, trend: memo.l || T('Jetzt'), chart: chart,
      read: C.fs ? null : C.home || null, ring: memo.sh ? { min: 0, max: memo.sh.max, value: memo.sh.room } : null, state: na });
    if (memo.sh) memo.html = html;
    return html;
  };
  // Quick choice: Haus · Solar · Netz · Akku – only the parts the flow has; each opens its page in this popup.
  // V6 (owner, 14.11.2026): each tall tile carries its value as the sub line („620 W“, „1,8 kW“, „78 %“; the grid
  // feeding in „↑ 520 W“) – the same numbers as the flow's circles (E.flowE1Model). Rendered live (secCard in the popup).
  E.quick3Subs = function (F, states, hass) {
    var n = E.flowE1Model(E.flowValues(F, states)).nodes, out = {};
    out.home = n.home.w == null ? null : fW(n.home.w, hass);
    out.solar = n.solar.w == null ? null : fW(n.solar.w, hass);
    out.grid = n.grid.w == null ? (n.grid.off ? T('Offline') : null)
      : (n.grid.label === 'Einspeisung' ? '\u2191\u00a0' : '') + fW(n.grid.w, hass);
    out.battery = n.battery.soc != null ? Math.round(n.battery.soc) + '\u00a0%' : n.battery.w == null ? null : fW(n.battery.w, hass);
    return out;
  };
  E.quick3 = function (C, states, hass) {
    var UI = window._casoraUI, F = C.fs;
    if (!F || !UI || !UI.quick) return '';
    var sub = {};
    try { sub = E.quick3Subs(F, states, hass); } catch (e) { sub = {}; }
    var items = [{ icon: 'mdi:home-lightning-bolt-outline', text: 'Haus', sub: sub.home, page: 'energy-focus|home' }];
    if (F.solar) items.push({ icon: 'mdi:solar-power-variant', text: 'Solar', sub: sub.solar, page: 'energy-focus|solar' });
    if (F.grid || F.gridHa || F.exp) items.push({ icon: 'mdi:transmission-tower', text: 'Netz', sub: sub.grid, page: 'energy-focus|grid' });
    if (F.batHa || F.chg || F.dis || F.batTile || F.soc) items.push({ icon: 'mdi:home-battery-outline', text: 'Akku', sub: sub.battery, page: 'energy-focus|battery' });
    return items.length > 1 ? UI.quick(items) : '';
  };
  (window._casoraPages || (window._casoraPages = {}))['energy-focus'] = function (focus) {
    var ha = document.querySelector('home-assistant'), h = ha && ha.hass, X = E._ctx3 || {}, FO = window._casoraEnergyFocus;
    if (!h || !FO || !FO.build || !window.casoraPopup || !window.casoraPopup.sub) return;
    var card = FO.build({ hass: h, states: h.states, variables: Object.assign({}, X.variables || {}, { energy_focus: focus }),
      metricCard: X.metricCard, inner: X.inner });
    var TITLE = { home: 'Haus', solar: 'Solar', grid: 'Netz', battery: 'Akku' };
    // Two columns (stage, list): as wide as the energy popup, its sheet styles kept.
    var prev = window.casoraPopup.current;
    if (card) window.casoraPopup.sub({ title: TITLE[focus] || 'Energie', eyebrow: T('Energie'), content: card, popup_styles: prev && prev.popup_styles,
      head_entity: card._casoraHead || undefined,
      style: card && card._casoraNarrow ? '--popup-min-width: min(552px, calc(100vw - 16px)); --popup-max-width: min(552px, calc(100vw - 16px));'
        : '--popup-min-width: min(900px, calc(100vw - 16px)); --popup-max-width: min(900px, calc(100vw - 16px));' });
  };

  // ── Energy flow as bars (1.2.1, design B "Sankey light") ─────────────────
  // On top the home's power with the battery level, below "Woher" (shares of the home's power) and "Wohin Solar".
  // No animation. Since #62 only the sub-badge popups' halves (C.only); live like the fix against the blinking: the
  // HTML stays the same per card, new values, widths and visibility go straight into the existing nodes.
  // A line runs as soon as its displayed power is not 0 (whole watts), like the numbers beside it (#429; was 5 W).
  var FLOW_ON = 0.5;
  // Whole percentages adding up to exactly 100 (the largest remainder gets the difference).
  var shares = function (parts) {
    var sum = parts.reduce(function (s, p) { return s + p.w; }, 0);
    if (!sum) return parts.map(function () { return 0; });
    var raw = parts.map(function (p) { return p.w / sum * 100; });
    var out = raw.map(Math.floor), rest = 100 - out.reduce(function (s, x) { return s + x; }, 0);
    raw.map(function (x, i) { return [x - out[i], i]; }).sort(function (a, b) { return b[0] - a[0]; })
      .slice(0, rest).forEach(function (r) { out[r[1]]++; });
    return out;
  };
  // v: { solar, chg, dis, outp, grid, exp, home, soc, akku (Akku vorhanden), lade (Lade-/Entladesensor vorhanden) }
  E.flowModel = function (v) {
    var act = function (w) { return w != null && w > FLOW_ON; };
    var pos = function (w) { return w == null ? null : Math.max(0, w); };
    var exporting = act(v.exp);
    var dis = pos(v.dis), chg = pos(v.chg), netz = exporting ? 0 : pos(v.grid);
    // Solar that stays in the home: what is left after battery and feed-in (else output minus discharge),
    // at most what the home still needs after battery and grid.
    var avail = v.solar != null ? Math.max(0, v.solar - (chg || 0) - (exporting ? v.exp : 0))
      : (v.outp != null ? Math.max(0, v.outp - (dis || 0)) : null);
    var need = v.home != null ? Math.max(0, v.home - (dis || 0) - (netz || 0)) : null;
    var sHome = avail == null ? need : need == null ? avail : Math.min(avail, need);
    var side = function (list) {
      var on = list.filter(function (p) { return act(p.w); }), pc = shares(on);
      return list.map(function (p) { var i = on.indexOf(p); return { k: p.k, w: p.w, on: i > -1, pct: i > -1 ? pc[i] : 0 }; });
    };
    var from = side([{ k: 'solar', w: sHome }, { k: 'akku', w: dis }, { k: 'netz', w: netz }]);
    var to = side([{ k: 'haus', w: sHome }, { k: 'akku', w: chg }, { k: 'exp', w: exporting ? v.exp : 0 }]);
    var any = function (l) { return l.some(function (p) { return p.on; }); };
    return {
      home: v.home, soc: v.soc, solar: v.solar, akku: !!v.akku,
      akkuSub: !v.lade ? 'Akku' : act(chg) ? 'Akku lädt' : act(dis) ? 'Akku entlädt' : 'Akku bereit',
      from: from, fromEmpty: !any(from) ? (v.home == null ? 'Noch keine Werte' : 'Kein Verbrauch') : null,
      to: to, solarOn: act(v.solar), toEmpty: !act(v.solar) ? 'Solar liefert gerade nichts' : !any(to) ? 'Noch keine Aufteilung' : null,
    };
  };
  var FLOW_COL = { solar: 'var(--casora-color-yellow, #E8B04A)', akku: 'var(--casora-color-blue, #5B8FC9)',
    netz: 'var(--casora-color-sand, #9A8672)', exp: 'var(--casora-color-green, #6AAE78)', haus: 'var(--casora-color-teal, #4E9E95)' };
  var FLOW_NAME = { solar: 'Solar', akku: 'Akku', netz: 'Netz', exp: 'Einspeisung', haus: 'Haus' };
  var flowHtml = function (C, FK) {
    var INK = 'var(--casora-popup-tiles-text-primary, #3A322B)', INK2 = 'var(--casora-popup-tiles-text-secondary, rgba(58,50,43,.62))';
    var mi = function (id) { return id ? ' data-casora-mi="' + esc(id) + '"' : ''; };
    // C.only ('from' | 'to', sub-badge popups 15.10.2026): only this half, without the home row and subtitles.
    var only = C.only === 'from' || C.only === 'to' ? C.only : null;
    var sec = function (key, title, keys) {
      return '<div data-b="' + key + '">'
        + (title ? '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:16px;">'
        + '<div style="font-size:14.5px;font-weight:700;">' + title + '</div>'
        + '<div data-b="' + key + '-total" style="font-size:14.5px;font-weight:600;color:' + INK2 + ';font-variant-numeric:tabular-nums;"></div></div>' : '')
        + '<div data-b="' + key + '-bar" style="display:flex;gap:3px;margin-top:' + (title ? 10 : 14) + 'px;height:12px;">'
        + keys.map(function (k) { return '<div data-seg="' + k + '" style="flex:1 1 0;min-width:10px;border-radius:999px;background:' + FLOW_COL[k] + ';"></div>'; }).join('')
        + '</div><div data-b="' + key + '-leg" style="display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:9px;">'
        + keys.map(function (k) {
          return '<div data-leg="' + k + '" style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;color:' + INK2 + ';white-space:nowrap;">'
            + '<span style="width:8px;height:8px;border-radius:50%;flex:none;background:' + FLOW_COL[k] + ';"></span><span>' + FLOW_NAME[k] + '</span>'
            + '<b data-v style="font-weight:700;color:' + INK + ';font-variant-numeric:tabular-nums;"></b>'
            + '<span data-p style="opacity:.8;font-variant-numeric:tabular-nums;"></span></div>';
        }).join('')
        + '</div><div data-b="' + key + '-hint" style="margin-top:8px;font-size:12.5px;font-weight:500;color:' + INK2 + ';"></div></div>';
    };
    // Blueprint v2 (rule 5/12): the section heading „Energiefluss“ sits above the card like „Verbrauch“ beside it,
    // so both columns start level (owner 26.10.2026); the partial view (only) keeps the sub-badge popup's own label.
    var flowLbl = !only && window._casoraUI && window._casoraUI.label ? window._casoraUI.label('Energiefluss') : '';
    return flowLbl + '<div data-casora-flow="' + FK + '" data-casora-kind="b" style="background:var(--casora-popup-row-fill, #FEFCF7);'
      + 'border-radius:var(--casora-popup-row-radius, 24px);padding:18px 20px 20px;box-shadow:var(--casora-popup-plate-shadow, none);'
      + 'font-family:var(--primary-font-family, Inter, system-ui);color:' + INK + ';text-align:left;">'
      // Partial view: the label sits outside (UI.label in the sub-badge popup), like the other sections there.
      + (only || flowLbl ? '' : '<div style="font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));">Energiefluss</div>')
      + (only ? '' : '<div style="display:flex;align-items:center;gap:14px;margin-top:' + (flowLbl ? 0 : 14) + 'px;">'
      + '<div' + mi(C.home) + ' style="width:44px;height:44px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;cursor:pointer;'
      + 'background:color-mix(in srgb, ' + FLOW_COL.haus + ' 16%, transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb, ' + FLOW_COL.haus + ' 70%, transparent);">'
      + '<ha-icon icon="mdi:home-outline" style="--mdc-icon-size:21px;color:' + FLOW_COL.haus + ';display:flex;pointer-events:none;"></ha-icon></div>'
      + '<div style="flex:1;min-width:0;"><div data-b="home" style="font-size:24px;font-weight:700;letter-spacing:-0.02em;line-height:1.1;font-variant-numeric:tabular-nums;"></div>'
      + '<div style="font-size:12.5px;font-weight:500;color:' + INK2 + ';margin-top:2px;">Verbrauch im Haus</div></div>'
      + '<div data-b="akku"' + mi(C.soc) + ' style="text-align:right;cursor:pointer;"><div data-b="soc" style="font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;"></div>'
      + '<div data-b="akkusub" style="font-size:12.5px;font-weight:500;color:' + INK2 + ';"></div></div></div>'
      + '<div style="height:1px;background:var(--casora-popup-ui-divider, rgba(140,115,90,.14));margin:16px 0 0;"></div>')
      + (only === 'to' ? '' : sec('from', only ? '' : 'Woher', ['solar', 'akku', 'netz']))
      + (only === 'from' ? '' : sec('to', only ? '' : 'Wohin Solar', ['haus', 'akku', 'exp']))
      + '</div>';
  };
  // Writes the model into the existing nodes; text only when it really changes (the translation swaps the text
  // afterwards, so the value last written is remembered).
  var flowApply = function (box, m, hass) {
    var q = function (s, r) { return (r || box).querySelector(s); };
    var txt = function (el, s) { if (el && el.dataset.t !== s) { el.dataset.t = s; el.textContent = s; } };
    // Hiding remembers the element's own display (flex), showing restores it.
    var show = function (el, on) {
      if (!el) return;
      var hid = el.style.display === 'none';
      if (on && hid) el.style.display = el.dataset.d || '';
      else if (!on && !hid) { el.dataset.d = el.style.display; el.style.display = 'none'; }
    };
    txt(q('[data-b="home"]'), fW(m.home, hass));
    show(q('[data-b="akku"]'), m.akku);
    txt(q('[data-b="soc"]'), m.soc != null ? Math.round(m.soc) + ' %' : '—');
    txt(q('[data-b="akkusub"]'), m.akkuSub);
    var side = function (key, parts, total, empty, quiet) {
      // Partial view (C.only): the other half is missing; do not write into the segments of the present one.
      if (!q('[data-b="' + key + '-bar"]')) return;
      var on = parts.some(function (p) { return p.on; });
      show(q('[data-b="' + key + '-total"]'), !quiet);
      txt(q('[data-b="' + key + '-total"]'), fW(total, hass));
      show(q('[data-b="' + key + '-bar"]'), on || !quiet);
      show(q('[data-b="' + key + '-leg"]'), on);
      show(q('[data-b="' + key + '-hint"]'), !on);
      txt(q('[data-b="' + key + '-hint"]'), on ? '' : empty || '');
      var bar = q('[data-b="' + key + '-bar"]');
      if (bar) { var bg = on ? '' : 'var(--casora-popup-ui-fill, rgba(140,115,90,.08))'; if (bar.style.background !== bg) { bar.style.background = bg; bar.style.borderRadius = on ? '' : '999px'; } }
      parts.forEach(function (p) {
        var seg = q('[data-seg="' + p.k + '"]', bar), leg = q('[data-b="' + key + '-leg"] [data-leg="' + p.k + '"]');
        show(seg, p.on); show(leg, p.on);
        if (seg && p.on) { var fx = Math.round(p.w) + ' 1 0'; if (seg.dataset.fx !== fx) { seg.dataset.fx = fx; seg.style.flex = fx; } }
        if (leg) { txt(q('[data-v]', leg), p.on ? fW(p.w, hass) : ''); txt(q('[data-p]', leg), p.on ? p.pct + ' %' : ''); }
      });
    };
    side('from', m.from, m.home, m.fromEmpty, false);
    // Solar off: no bar, only the calm hint.
    side('to', m.to, m.solar, m.toEmpty, !m.solarOn);
  };
  // Building blocks for the sub-badge popups (20-energie-fokus.js).
  E.kit = { secCard: secCard, layout: layout, chartCard: chartCard, call: call };
  // Live without rebuilding (fix against the blinking flow, r96): the HTML stays the same per card; after the first
  // build, apply() writes new values straight into the existing nodes and the card gets the same HTML back.
  var flowLive = function (C, self, buildHtml, apply) {
    var FK = 'b' + Array.from(JSON.stringify(C)).reduce(function (h, ch) { return (h * 31 + ch.charCodeAt(0)) | 0; }, 7).toString(36);
    var host = (self && typeof self === 'object') ? self : window;
    var MEMO = window._casoraFlowMemo || (window._casoraFlowMemo = new WeakMap());
    var memo = MEMO.get(host) || {};
    MEMO.set(host, memo);
    var deep = function (root, s) {
      if (!root) return null;
      var hit = root.querySelector(s);
      if (hit) return hit;
      var all = root.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) if (all[i].shadowRoot) { var r = deep(all[i].shadowRoot, s); if (r) return r; }
      return null;
    };
    var sel = '[data-casora-flow="' + FK + '"]', mm = memo[FK];
    if (mm && !(mm.el && mm.el.isConnected)) mm.el = deep(host.shadowRoot, sel) || deep(host.renderRoot !== host.shadowRoot ? host.renderRoot : null, sel);
    if (mm && mm.el && mm.el.isConnected) { apply(mm.el); return mm.html; }
    // First build: the frame with the values in it, returned as HTML (afterwards only apply()).
    var tpl = document.createElement('template');
    tpl.innerHTML = buildHtml(FK);
    // The section label may precede the card (blueprint v2), so look the card up instead of taking the first child.
    apply(tpl.content.querySelector('[data-casora-flow]') || tpl.content.firstElementChild);
    var html = tpl.innerHTML;
    memo[FK] = { html: html, el: null };
    return html;
  };
  E.flow = function (C, states, hass, self) {
    // #62: the energy popup shows the flow like HA's energy dashboard (E1); the sub-badge popups keep their half
    // of the bars (C.only).
    if (C.fs && !C.only) return E.flowE1(C, states, hass, self);
    var has = function (id) { return !!(id && states[id]); };
    var lade = has(C.charge) || has(C.discharge);
    var m = E.flowModel({ solar: watt(states, C.solar), chg: watt(states, C.charge), dis: watt(states, C.discharge),
      outp: watt(states, C.output), grid: watt(states, C.grid), exp: watt(states, C.export), home: watt(states, C.home),
      soc: num(states, C.soc), akku: has(C.soc) || lade, lade: lade });
    return flowLive(C, self, function (FK) { return flowHtml(C, FK); }, function (el) { flowApply(el, m, hass); });
  };

  // ── Energy flow like HA's energy dashboard (#62, design E1) ────────────────
  // Circles for grid (left), solar (top), home (right) and battery (bottom), plus a low-carbon circle above the grid
  // when HA's CO2 signal integration is set up; only the sources that exist. Lines between them carry slow dots in
  // the direction of the flow (none with reduced motion); the home's ring shows where its power comes from.
  //
  // E.flowSources(C, hass, states, house): which sensors feed the flow, or null when there is nothing to draw
  // (neither solar nor a battery). The tile's fields (Studio) come first; for the house popup HA's energy settings
  // fill in what the tile does not name (casoraEnergyPowers, 00-finder.js). Signs: the tile's grid sensor is positive
  // on import (negative = feed-in) and its battery power positive while charging (as the Standard popup reads it);
  // HA's grid is positive on import, its battery positive while discharging.
  var co2Of = function (hass, states) {
    // HA's energy dashboard takes the CO2 signal entry's sensor in % (fossil fuel share of the grid).
    var R = (hass && hass.entities) || {};
    for (var id in R) {
      var e = R[id], s = states[id];
      if (e && e.platform === 'co2signal' && s && (s.attributes || {}).unit_of_measurement === '%') return id;
    }
    return null;
  };
  E.flowSources = function (C, hass, states, house) {
    var has = function (id) { return !!(id && states[id]); };
    var pw = house && window.casoraEnergyPowers ? window.casoraEnergyPowers(hass) : { grid: [], solar: [], battery: [] };
    var F = {};
    if (has(C.solar)) F.solar = [C.solar]; else if (pw.solar.length) { F.solar = pw.solar.slice(); F.solarHa = true; }
    // The battery of HA's energy settings wins over the auto-detected Anker Solix charge/discharge sensors
    // (C.charge/C.discharge, no Studio fields); Anker only as the fallback. A battery field of the tile stays first – its
    // device's charge/discharge sensors (clean signs) before its power, but never those of another device: a second
    // Solarbank's charge sensor showed 74 W instead of the tile battery's 700 W (test house 31.10.2026).
    var devOf = function (id) { var e = id && hass && hass.entities && hass.entities[id]; return (e && e.device_id) || null; };
    var ankerDev = devOf(C.charge || C.discharge), tileDev = devOf(C.battery);
    var ankerOk = !has(C.battery) || !ankerDev || !tileDev || ankerDev === tileDev;
    if (pw.battery.length && !has(C.battery)) F.batHa = pw.battery.slice();
    else if ((has(C.charge) || has(C.discharge)) && ankerOk) { F.chg = C.charge || null; F.dis = C.discharge || null; }
    else if (has(C.battery)) {
      // The same power sensor in HA's energy settings has HA's sign (positive = discharging): read it that way in the
      // tile too – the tile said „Akku entlädt“ where the house badge (HA's settings) said „lädt“ (detail round #1).
      var pwAll = window.casoraEnergyPowers ? window.casoraEnergyPowers(hass) : { battery: [] };
      if ((pwAll.battery || []).indexOf(C.battery) > -1) F.batHa = [C.battery]; else F.batTile = C.battery;
    }
    if (has(C.grid) || has(C.export)) { F.grid = C.grid || null; F.exp = C.export || null; }
    else if (pw.grid.length) F.gridHa = pw.grid.slice();
    if (has(C.soc)) F.soc = C.soc;
    // #91: also for the tile's battery field and the charge/discharge sensors, not only HA's settings.
    else if (window.casoraEnergyBatterySoc) {
      [F.batHa && F.batHa[0], F.batTile, F.chg, F.dis].some(function (id) { return id && (F.soc = window.casoraEnergyBatterySoc(hass, id) || null); });
    }
    // #308: several batteries in HA's energy settings: one level for all of them (casoraEnergySocMix), not the first's.
    if (!has(C.soc) && F.batHa && F.batHa.length > 1 && window.casoraEnergyUnits) {
      var socs = window.casoraEnergyUnits(hass, 'battery').filter(function (u) { return F.batHa.indexOf(u.power) > -1 && u.soc; })
        .map(function (u) { return { id: u.soc, capacity: u.capacity }; });
      if (socs.length) { F.socs = socs; delete F.soc; }
    }
    var bat = !!(F.chg || F.dis || F.batTile || F.batHa || F.soc), grid = !!(F.grid || F.exp || F.gridHa);
    if (!F.solar && !bat) return null;
    if (has(C.home)) F.home = C.home; else if (C.sum) F.sum = C.sum;
    if (!F.home && !F.sum && !grid) return null;
    if (house && grid) F.co2 = co2Of(hass, states);
    F.has = { solar: !!F.solar, battery: bat, grid: grid, co2: !!F.co2 };
    return F;
  };
  // Sensors the flow reads (for the card's triggers_update).
  E.flowSources.ids = function (F) {
    var out = [];
    ['solar', 'batHa', 'gridHa'].forEach(function (k) { (F[k] || []).forEach(function (id) { out.push(id); }); });
    ['chg', 'dis', 'batTile', 'grid', 'exp', 'soc', 'home', 'co2'].forEach(function (k) { if (F[k]) out.push(F[k]); });
    (F.socs || []).forEach(function (x) { out.push(x.id); });
    if (F.sum && window._casoraPowerIds) out = out.concat(window._casoraPowerIds(F.sum));
    return out;
  };
  // The flow's charge level: its one sensor, or for several batteries their combined level (#308).
  E.flowSoc = function (F, states) {
    if (!F) return null;
    if (F.socs && window.casoraEnergySocMix) {
      return window.casoraEnergySocMix(F.socs.map(function (x) { return { soc: num(states, x.id), capacity: x.capacity }; }));
    }
    return num(states, F.soc);
  };
  // Values in watts from the sensors (E.flowSources); null where nothing is known.
  E.flowValues = function (F, states) {
    var sum = function (ids, sleep) {
      var t = null;
      (ids || []).forEach(function (id) {
        var w = watt(states, id);
        // #44: a solar or battery sensor of HA's settings without a value is an inverter asleep (0 W).
        if (w == null && sleep && states[id]) w = 0;
        if (w != null) t = (t || 0) + w;
      });
      return t;
    };
    var pos = function (w) { return w == null ? null : Math.max(0, w); };
    var neg = function (w) { return w == null ? null : Math.max(0, -w); };
    var v = { has: F.has, solar: F.solar ? sum(F.solar, !!F.solarHa) : null };
    if (F.chg || F.dis) { v.chg = pos(watt(states, F.chg)); v.dis = pos(watt(states, F.dis)); }
    else if (F.batTile) {
      var b = watt(states, F.batTile); v.chg = pos(b); v.dis = neg(b);
      // The tile's sign is positive = charging, but many integrations report HA's (positive = discharging). When solar,
      // grid and home are known, the sign whose balance adds up wins (detail round #1: „Akku entlädt“ while charging).
      var sB = F.solar ? sum(F.solar, !!F.solarHa) : 0, gB = watt(states, F.grid), xB = watt(states, F.exp), hB = F.home ? watt(states, F.home) : null;
      if (b != null && b !== 0 && hB != null && gB != null) {
        var impB = Math.max(0, gB), expB = xB != null ? Math.max(0, xB) : Math.max(0, -gB);
        var rest = function (c, d) { return Math.abs((sB || 0) + impB - expB + d - c - hB); };
        if (rest(neg(b), pos(b)) + 50 < rest(pos(b), neg(b))) { v.chg = neg(b); v.dis = pos(b); }
      }
    }
    else if (F.batHa) { var h = sum(F.batHa, true); v.dis = pos(h); v.chg = neg(h); }
    if (F.grid || F.exp) {
      var g = watt(states, F.grid), x = watt(states, F.exp);
      v.imp = pos(g); v.exp = x != null ? pos(x) : neg(g);
    } else if (F.gridHa) { var gh = sum(F.gridHa, false); v.imp = pos(gh); v.exp = neg(gh); }
    // Grid sensors there but none with a value (unavailable/unknown): „Offline“, not „—“ (owner, 01.11.2026).
    var gIds = [F.grid, F.exp].concat(F.gridHa || []).filter(function (id) { return id && states[id]; });
    v.gridOff = gIds.length > 0 && v.imp == null && v.exp == null
      && gIds.every(function (id) { return ['unavailable', 'unknown', ''].indexOf(String(states[id].state || '').toLowerCase()) > -1; });
    v.lade = !!(F.chg || F.dis || F.batTile || F.batHa);
    v.soc = E.flowSoc(F, states);
    if (F.home) v.home = watt(states, F.home);
    else if (F.sum && window._casoraPowerSum) { var R = window._casoraPowerSum(F.sum, states); v.home = isFinite(R.sum) ? R.sum : null; }
    var fossil = num(states, F.co2);
    v.co2 = fossil == null ? null : Math.max(0, Math.min(100, 100 - fossil));
    return v;
  };
  // Dot pattern: one dot every DOT_GAP units; the speed grows with the power, but only a little (calm), in steps of
  // a quarter second so that small changes keep the same pace.
  var DOT_GAP = 44;
  E.flowDur = function (w) {
    var speed = 14 + 8 * Math.log10(1 + Math.max(0, w || 0) / 100);
    return Math.round(DOT_GAP / speed * 4) / 4;
  };
  // The model: which circles and lines, who feeds whom, the home's shares. Pure, for dev/unit/energy_flow_e1.mjs.
  // v: { has: { solar, grid, battery, co2 }, solar, imp, exp, chg, dis, home, soc, co2, lade } (watts ≥ 0 or null)
  E.flowE1Model = function (v) {
    var h = v.has || {};
    var known = function (w) { return w != null && isFinite(w); };
    var z = function (w) { return known(w) ? Math.max(0, w) : 0; };
    var act = function (w) { return w != null && w > FLOW_ON; };
    var solar = h.solar ? z(v.solar) : 0, imp = h.grid ? z(v.imp) : 0, exp = h.grid ? z(v.exp) : 0;
    var chg = h.battery ? z(v.chg) : 0, dis = h.battery ? z(v.dis) : 0;
    // Like HA's energy distribution: feed-in comes from solar first, the rest of it from the battery; the battery
    // charges from solar first, the rest from the grid; what is left of each source goes to the home.
    var bToG = Math.min(dis, Math.max(0, exp - solar));
    var sToG = Math.min(solar, Math.max(0, exp - bToG));
    var sRest = solar - sToG;
    var sToB = Math.min(chg, sRest);
    var gToB = Math.min(Math.max(0, chg - sToB), imp);
    var bToH = Math.max(0, dis - bToG), gToH = Math.max(0, imp - gToB);
    var sToH = Math.max(0, sRest - sToB);
    var home = known(v.home) ? Math.max(0, v.home) : null;
    // Solar the home cannot use (no feed-in or battery sensor) is not invented as home power.
    if (home != null) sToH = Math.min(sToH, Math.max(0, home - bToH - gToH));
    var any = [v.solar, v.imp, v.exp, v.chg, v.dis].some(known);
    if (home == null && any) home = sToH + bToH + gToH;
    var edge = function (show, w, rev) {
      w = show ? w : 0;
      return { show: !!show, w: w, on: !!show && act(w), rev: !!rev, dur: E.flowDur(w) };
    };
    var parts = [{ k: 'solar', w: sToH }, { k: 'battery', w: bToH }, { k: 'grid', w: gToH }].filter(function (p) { return act(p.w); });
    var pc = shares(parts);
    var exporting = act(exp) && !act(imp);
    return {
      top: !!(h.solar || (h.co2 && h.grid)), bottom: !!h.battery,
      nodes: {
        grid: { show: !!h.grid, w: !known(v.imp) && !known(v.exp) ? null : exporting ? exp : imp,
          off: !!v.gridOff, label: exporting ? 'Einspeisung' : 'Netz' },
        solar: { show: !!h.solar, w: known(v.solar) ? solar : null, label: 'Solar' },
        battery: { show: !!h.battery, soc: known(v.soc) ? v.soc : null,
          w: !known(v.chg) && !known(v.dis) ? null : act(chg) ? chg : act(dis) ? dis : 0,
          label: !v.lade ? 'Akku' : act(chg) ? 'Akku lädt' : act(dis) ? 'Akku entlädt' : 'Akku bereit' },
        home: { show: true, w: home, label: 'Haus' },
        co2: { show: !!(h.co2 && h.grid), pct: known(v.co2) ? v.co2 : null, label: 'CO₂-neutral' },
      },
      edges: {
        sh: edge(h.solar, sToH), sg: edge(h.solar && h.grid, sToG), sb: edge(h.solar && h.battery, sToB),
        gh: edge(h.grid, gToH), gb: edge(h.grid && h.battery, Math.max(gToB, bToG), bToG > gToB), bh: edge(h.battery, bToH),
        co2: { show: !!(h.co2 && h.grid), w: 0, on: false, rev: false, dur: E.flowDur(0) },
      },
      ring: parts.map(function (p, i) { return { k: p.k, pct: pc[i] }; }),
    };
  };
  // Stage geometry in px (300 wide fits a 393 px phone unscaled; it never scales up, only down on smaller phones).
  var E1 = { W: 300, xL: 44, xC: 150, xR: 256, R: 38, RC: 30, off: 10, dy: 8, k: 22, gap: 104 };
  E.flowE1Geo = function (top, bottom) {
    var y0 = top ? 64 : null, y1 = top ? 64 + E1.gap : 46, y2 = bottom ? y1 + E1.gap : null;
    return { y0: y0, y1: y1, y2: y2, H: (bottom ? y2 : y1) + E1.R + 26 };
  };
  var E1_COL = { solar: 'var(--casora-color-yellow, #E8B04A)', battery: 'var(--casora-color-blue, #5B8FC9)',
    grid: 'var(--casora-color-sand, #9A8672)', home: 'var(--casora-color-teal, #4E9E95)', co2: 'var(--casora-color-green, #6AAE78)' };
  var E1_ICON = { solar: 'mdi:solar-power-variant', battery: 'mdi:home-battery-outline', grid: 'mdi:transmission-tower',
    home: 'mdi:home-outline', co2: 'mdi:leaf' };
  // Each line in its source's colour, from the edge of its source circle to the edge of its target (the circles are
  // see-through in the Casora look, so no line may run under them).
  var E1_FROM = { sh: 'solar', sg: 'solar', sb: 'solar', gh: 'grid', gb: 'grid', bh: 'battery', co2: 'co2' };
  E.flowE1Paths = function (g) {
    var c = E1, P = {}, l = c.xC - c.off, r = c.xC + c.off;
    var n = function (x) { return String(Math.round(x * 10) / 10); };
    var vOff = Math.sqrt(c.R * c.R - c.off * c.off), hOff = Math.sqrt(c.R * c.R - c.dy * c.dy);
    if (g.y0 != null) {
      P.sh = 'M' + r + ' ' + n(g.y0 + vOff) + ' V' + (g.y1 - c.dy - c.k) + ' Q' + r + ' ' + (g.y1 - c.dy) + ' ' + (r + c.k) + ' ' + (g.y1 - c.dy) + ' H' + n(c.xR - hOff);
      P.sg = 'M' + l + ' ' + n(g.y0 + vOff) + ' V' + (g.y1 - c.dy - c.k) + ' Q' + l + ' ' + (g.y1 - c.dy) + ' ' + (l - c.k) + ' ' + (g.y1 - c.dy) + ' H' + n(c.xL + hOff);
      P.co2 = 'M' + c.xL + ' ' + (g.y0 + c.RC) + ' V' + (g.y1 - c.R);
    }
    if (g.y0 != null && g.y2 != null) P.sb = 'M' + c.xC + ' ' + (g.y0 + c.R) + ' V' + (g.y2 - c.R);
    P.gh = 'M' + (c.xL + c.R) + ' ' + g.y1 + ' H' + (c.xR - c.R);
    if (g.y2 != null) {
      P.gb = 'M' + n(c.xL + hOff) + ' ' + (g.y1 + c.dy) + ' H' + (l - c.k) + ' Q' + l + ' ' + (g.y1 + c.dy) + ' ' + l + ' ' + (g.y1 + c.dy + c.k) + ' V' + n(g.y2 - vOff);
      P.bh = 'M' + r + ' ' + n(g.y2 - vOff) + ' V' + (g.y1 + c.dy + c.k) + ' Q' + r + ' ' + (g.y1 + c.dy) + ' ' + (r + c.k) + ' ' + (g.y1 + c.dy) + ' H' + n(c.xR - hOff);
    }
    return P;
  };
  // The dots of a line, pure for dev/unit/energy_flow_e1.mjs: one dot every DOT_GAP px along the path d (M, V, H and
  // Q, absolute), each walking one gap per cycle. Returns { L, dots: [[{ p, x, y, o }, …], …] } with p = 0…1 inside
  // the cycle, x/y in stage px and o = 0 where the dot has left the line's end.
  // The dots are elements moved by transform (not a dashed stroke moved by stroke-dashoffset): a transform animation
  // runs in the browser's compositor, so it stays smooth while a state update keeps the page busy.
  E.flowE1Dots = function (d) {
    var t = String(d || '').match(/[MVHQ]|-?[\d.]+/g) || [], pts = [], x = 0, y = 0, i = 0;
    var add = function (nx, ny) {
      var q = pts[pts.length - 1];
      pts.push({ x: nx, y: ny, s: q ? q.s + Math.sqrt((nx - q.x) * (nx - q.x) + (ny - q.y) * (ny - q.y)) : 0 });
      x = nx; y = ny;
    };
    while (i < t.length) {
      var c = t[i++];
      if (c === 'M') add(+t[i++], +t[i++]);
      else if (c === 'V') add(x, +t[i++]);
      else if (c === 'H') add(+t[i++], y);
      else if (c === 'Q') {
        var x0 = x, y0 = y, cx = +t[i++], cy = +t[i++], ex = +t[i++], ey = +t[i++];
        for (var j = 1; j <= 12; j++) {
          var u = j / 12, v = 1 - u;
          add(v * v * x0 + 2 * v * u * cx + u * u * ex, v * v * y0 + 2 * v * u * cy + u * u * ey);
        }
      }
    }
    var L = pts.length ? pts[pts.length - 1].s : 0, dots = [];
    var at = function (s) {
      for (var k = 1; k < pts.length; k++) {
        if (s <= pts[k].s) {
          var a = pts[k - 1], b = pts[k], f = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
          return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        }
      }
      return pts.length ? { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y } : { x: 0, y: 0 };
    };
    var track = function (a0) {
      var end = Math.min(a0 + DOT_GAP, L), fr = [];
      var put = function (s, o) { var q = at(s); fr.push({ p: (s - a0) / DOT_GAP, x: q.x, y: q.y, o: o }); };
      put(a0, 1);
      pts.forEach(function (q) { if (q.s > a0 + 0.01 && q.s < end - 0.01) put(q.s, 1); });
      if (end > a0) put(end, 1);
      // Past the line's end the dot is gone at once, as a dash past its path's end was.
      if (end < a0 + DOT_GAP) {
        var last = fr[fr.length - 1];
        fr.push({ p: Math.min(1, last.p + 0.0001), x: last.x, y: last.y, o: 0 });
        if (fr[fr.length - 1].p < 1) fr.push({ p: 1, x: last.x, y: last.y, o: 0 });
      }
      return fr;
    };
    for (var a0 = 0; pts.length > 1 && a0 < L - 0.01; a0 += DOT_GAP) dots.push(track(a0));
    return { L: L, dots: dots };
  };
  var DOT = 6;
  var e1DotName = function (tag, k, i) { return 'casora-flow-dot-' + tag + '-' + k + '-' + i; };
  // The dots scale with the stage like the lines do: translate() in cqw, the stage's width (it is a size container).
  // Before it the same way in percent of the dot's own size, for a browser without container units. Percent alone
  // put the dots beside the lines on narrow iPhones (#308): WebKit takes the percent of the dot's box snapped to
  // device pixels, and a 5.74 px dot snapped to 6 or 5.5 px is 4 % off, 6 px in the middle of the stage.
  // Plain CSS without &, <, >, quotes: it passes esc() unchanged (a <style> is raw text).
  var e1Css = function (P, keys, tag) {
    var n = function (v) { return String(Math.round(v * 100) / 100); };
    var css = '[data-e1-dot]{position:absolute;inset:0;pointer-events:none;transition:opacity var(--casora-dur-feedback, 160ms) ease;}'
      + '[data-e1-dot] i{position:absolute;left:0;top:0;width:' + n(DOT / E1.W * 100) + '%;aspect-ratio:1;margin:-' + n(DOT / E1.W * 50) + '% 0 0 -' + n(DOT / E1.W * 50) + '%;'
      + 'border-radius:50%;background:currentColor;animation-duration:inherit;animation-direction:inherit;animation-timing-function:linear;animation-iteration-count:infinite;}'
      + '@media (prefers-reduced-motion:reduce){[data-e1-dot]{display:none;}[data-e1-dot] i{animation:none;}}';
    keys.forEach(function (k) {
      E.flowE1Dots(P[k]).dots.forEach(function (fr, i) {
        var fade = fr.some(function (f) { return !f.o; });
        css += '@keyframes ' + e1DotName(tag, k, i) + '{' + fr.map(function (f) {
          return n(f.p * 100) + '%{transform:translate(' + n(f.x / DOT * 100) + '%,' + n(f.y / DOT * 100) + '%);'
            + 'transform:translate(' + n(f.x / E1.W * 100) + 'cqw,' + n(f.y / E1.W * 100) + 'cqw);' + (fade ? 'opacity:' + f.o + ';' : '') + '}';
        }).join('') + '}';
      });
    });
    return css;
  };
  // What a circle opens: its sensor's page ({ mi }), or – #308 follow-up – with several solar sources or batteries the
  // page of the quick-choice tile under the flow ({ page }), not the first one's sensor. pages: the popup has those
  // pages (popup v3, E.quick3); without them the first sensor as before.
  E.flowTaps = function (F, pages) {
    var first = function (ids) { return Array.isArray(ids) ? ids[0] : ids; };
    var mi = { grid: first(F.gridHa) || F.grid || F.exp, solar: first(F.solar), battery: F.soc || F.batTile || first(F.batHa) || F.chg || F.dis,
      home: F.home, co2: F.co2 };
    var out = {};
    Object.keys(mi).forEach(function (k) { if (mi[k]) out[k] = { mi: mi[k] }; });
    if (pages && F.solar && F.solar.length > 1) out.solar = { page: 'energy-focus|solar' };
    if (pages && F.batHa && F.batHa.length > 1) out.battery = { page: 'energy-focus|battery' };
    return out;
  };
  var e1Html = function (F, m, FK, C) {
    var INK = 'var(--casora-popup-tiles-text-primary, #3A322B)', INK2 = 'var(--casora-popup-tiles-text-secondary, rgba(58,50,43,.62))';
    var FILL = 'var(--casora-popup-row-fill, #FEFCF7)';
    var g = E.flowE1Geo(m.top, m.bottom), P = E.flowE1Paths(g), c = E1;
    var tap = E.flowTaps(F, C && C.pages);
    var svg = '<svg viewBox="0 0 ' + esc(c.W) + ' ' + esc(g.H) + '" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;" aria-hidden="true">';
    var dotKeys = [], dotsHtml = '', tag = (m.top ? 't' : 'n') + (m.bottom ? 'b' : 'n');
    Object.keys(m.edges).forEach(function (k) {
      if (!m.edges[k].show || !P[k]) return;
      var col = E1_COL[E1_FROM[k]];
      svg += '<path data-e1-line="' + esc(k) + '" d="' + esc(P[k]) + '" fill="none" stroke="' + esc(col) + '" stroke-width="2" stroke-linecap="round" style="opacity:.35;"></path>';
      if (k === 'co2') return;
      dotKeys.push(k);
      dotsHtml += '<div data-e1-dot="' + esc(k) + '" aria-hidden="true" style="color:' + esc(col) + ';opacity:0;">'
        + E.flowE1Dots(P[k]).dots.map(function (fr, i) { return '<i style="animation-name:' + esc(e1DotName(tag, k, i)) + ';"></i>'; }).join('') + '</div>';
    });
    svg += '</svg>' + dotsHtml;
    var pos = { grid: [c.xL, g.y1], solar: [c.xC, g.y0], battery: [c.xC, g.y2], home: [c.xR, g.y1], co2: [c.xL, g.y0] };
    var node = function (k) {
      var n = m.nodes[k];
      if (!n.show) return '';
      var x = pos[k][0] / c.W * 100, y = pos[k][1] / g.H * 100, rr = k === 'co2' ? c.RC : c.R, above = k === 'solar' || k === 'co2';
      // [icon top, value top, watts top, icon size] inside the padding box (circles with a 2 px border, home without).
      var lay = { co2: [9, 30, 0, 18], battery: [8, 32, 50, 22], home: [15, 41, 0, 22] }[k] || [13, 39, 0, 22];
      // Home: a ring of segments in the colours of its sources (its own svg in px, so it never scales).
      var ringSvg = k !== 'home' ? ''
        : '<svg viewBox="0 0 76 76" style="position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);pointer-events:none;" aria-hidden="true">'
          + '<circle data-e1-ring="none" cx="38" cy="38" r="37" fill="none" stroke="' + esc(E1_COL.home) + '" stroke-width="2"></circle>'
          + ['solar', 'battery', 'grid'].map(function (s) {
            return '<circle data-e1-ring="' + esc(s) + '" cx="38" cy="38" r="37" fill="none" stroke="' + esc(E1_COL[s]) + '" stroke-width="3" pathLength="100" stroke-dasharray="0 100" style="display:none;"></circle>';
          }).join('') + '</svg>';
      return '<div data-e1-node="' + esc(k) + '"' + (tap[k] ? ' data-casora-' + (tap[k].page ? 'page' : 'mi') + '="' + esc(tap[k].page || tap[k].mi) + '"' : '') + ' style="position:absolute;left:' + esc(x.toFixed(3)) + '%;top:' + esc(y.toFixed(3)) + '%;'
        + 'width:' + esc(rr * 2) + 'px;height:' + esc(rr * 2) + 'px;margin:-' + esc(rr) + 'px 0 0 -' + esc(rr) + 'px;box-sizing:border-box;border-radius:50%;'
        + 'background:' + FILL + ';' + (k === 'home' ? '' : 'border:2px solid ' + esc(E1_COL[k]) + ';')
        + 'cursor:' + (tap[k] ? 'pointer' : 'default') + ';">'
        + ringSvg
        // Fixed places inside the circle (icon, value, battery's watts), so nothing moves when a value changes.
        + '<ha-icon icon="' + esc(E1_ICON[k]) + '" style="position:absolute;left:50%;top:' + esc(lay[0]) + 'px;margin-left:-' + esc(lay[3] / 2) + 'px;'
        + '--mdc-icon-size:' + esc(lay[3]) + 'px;width:' + esc(lay[3]) + 'px;height:' + esc(lay[3]) + 'px;color:color-mix(in srgb, ' + esc(E1_COL[k]) + ' 50%, ' + INK + ');display:flex;pointer-events:none;"></ha-icon>'
        + '<div data-e1-v style="position:absolute;left:0;right:0;top:' + esc(lay[1]) + 'px;text-align:center;font-size:' + (k === 'co2' ? 12 : 13) + 'px;font-weight:700;line-height:16px;'
        + 'font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none;"></div>'
        + (k === 'battery' ? '<div data-e1-s style="position:absolute;left:0;right:0;top:' + esc(lay[2]) + 'px;text-align:center;font-size:12px;font-weight:500;line-height:14px;color:' + INK2 + ';'
          + 'font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none;"></div>' : '')
        + '<div data-e1-l style="position:absolute;left:50%;transform:translateX(-50%);' + (above ? 'bottom:100%;margin-bottom:6px;' : 'top:100%;margin-top:6px;')
        + 'font-size:12px;font-weight:600;line-height:16px;color:' + INK2 + ';white-space:nowrap;pointer-events:none;"></div>'
        + '</div>';
    };
    var nodesHtml = ['co2', 'solar', 'grid', 'home', 'battery'].map(node).join('');
    // Blueprint v2: heading above the card (see the bar variant).
    var e1Lbl = window._casoraUI && window._casoraUI.label ? window._casoraUI.label('Energiefluss') : '';
    return e1Lbl + '<div data-casora-flow="' + esc(FK) + '" data-casora-kind="e1" style="background:' + FILL + ';'
      + 'border-radius:var(--casora-popup-row-radius, 24px);padding:18px 20px 20px;box-shadow:var(--casora-popup-plate-shadow, none);'
      + 'font-family:var(--primary-font-family, Inter, system-ui);color:' + INK + ';text-align:left;">'
      + (e1Lbl ? '' : '<div style="font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));">Energiefluss</div>')
      + '<div data-e1-stage style="position:relative;container-type:inline-size;width:100%;max-width:' + esc(c.W) + 'px;aspect-ratio:' + esc(c.W) + ' / ' + esc(g.H) + ';margin:' + (e1Lbl ? 0 : 14) + 'px auto 0;">'
      + svg + nodesHtml + '</div><style>' + esc(e1Css(P, dotKeys, tag)) + '</style></div>';
  };
  // Writes the model into the existing nodes; text only when it really changes (the translation swaps it afterwards).
  var e1Apply = function (box, m, hass) {
    var q = function (s, r) { return (r || box).querySelector(s); };
    var txt = function (el, s) { if (el && el.dataset.t !== s) { el.dataset.t = s; el.textContent = s; } };
    var set = function (el, prop, val) { if (el && el.style[prop] !== val) el.style[prop] = val; };
    Object.keys(m.nodes).forEach(function (k) {
      var n = m.nodes[k], el = q('[data-e1-node="' + esc(k) + '"]');
      if (!el) return;
      txt(q('[data-e1-l]', el), n.label);
      if (k === 'co2') txt(q('[data-e1-v]', el), n.pct == null ? '—' : Math.round(n.pct) + ' %');
      else if (k === 'battery') {
        txt(q('[data-e1-v]', el), n.soc != null ? Math.round(n.soc) + ' %' : fW(n.w, hass));
        txt(q('[data-e1-s]', el), n.soc != null && n.w != null ? fW(n.w, hass) : '');
      } else txt(q('[data-e1-v]', el), n.w == null && n.off ? 'Offline' : fW(n.w, hass));
    });
    Object.keys(m.edges).forEach(function (k) {
      var e = m.edges[k], line = q('[data-e1-line="' + esc(k) + '"]'), dot = q('[data-e1-dot="' + esc(k) + '"]');
      set(line, 'opacity', e.on ? '0.9' : '0.35');
      // The dots keep running while hidden: switching them on never starts a new animation.
      set(dot, 'opacity', e.on ? '1' : '0');
      // Running dots change speed through their playback rate: a new animation-duration would make them jump.
      // (Duration and direction sit on the line's wrapper, its dots inherit them.)
      var ans = dot && dot.isConnected ? [].slice.call(dot.children).map(function (c) { return c.getAnimations ? c.getAnimations()[0] : null; }).filter(Boolean) : [];
      if (ans.length && ans[0].updatePlaybackRate && dot.style.animationDuration) {
        var rate = (parseFloat(dot.style.animationDuration) || 2) / e.dur;
        ans.forEach(function (an) { if (Math.abs((an.playbackRate || 1) - rate) > 0.01) an.updatePlaybackRate(rate); });
      } else set(dot, 'animationDuration', e.dur + 's');
      set(dot, 'animationDirection', e.rev ? 'reverse' : 'normal');
      if (k === 'gb' && line) {
        var col = E1_COL[e.rev ? 'battery' : 'grid'];
        if (line.getAttribute('stroke') !== col) line.setAttribute('stroke', col);
        set(dot, 'color', col);
      }
    });
    // Home ring: one segment per source in its share, clockwise from the top; the plain ring without any flow.
    var at = 0;
    ['solar', 'battery', 'grid'].forEach(function (s) {
      var seg = q('[data-e1-ring="' + esc(s) + '"]'), p = m.ring.filter(function (x) { return x.k === s; })[0];
      if (!seg) return;
      set(seg, 'display', p ? '' : 'none');
      if (p) {
        var da = p.pct + ' ' + (100 - p.pct), off = String(-at);
        if (seg.getAttribute('stroke-dasharray') !== da) seg.setAttribute('stroke-dasharray', da);
        if (seg.getAttribute('stroke-dashoffset') !== off) seg.setAttribute('stroke-dashoffset', off);
        at += p.pct;
      }
    });
    set(q('[data-e1-ring="none"]'), 'display', m.ring.length ? 'none' : '');
  };
  E.flowE1 = function (C, states, hass, self) {
    var F = C.fs, m = E.flowE1Model(E.flowValues(F, states));
    return flowLive(C, self, function (FK) { return e1Html(F, m, FK, C); }, function (el) { e1Apply(el, m, hass); });
  };

  // Area for the automatic consumers: the room of the popup (room_name = area name) or the area
  // of the power sensor if it is not one for the whole house; else the whole house.
  var HOUSE_NAME = /haus|house|home|wohnung|zuhause|gesamt|total|netz|grid|verbrauch|consumption|energie|energy/i;
  var autoArea = function (ctx, v) {
    var h = ctx.hass || {}, areas = h.areas || {}, norm = function (x) { return String(x || '').trim().toLowerCase(); };
    var rn = norm(v.room_name);
    if (rn) for (var k in areas) if (areas[k] && norm(areas[k].name) === rn) return k;
    var e = (h.entities || {})[ctx.powerId];
    if (!e) return null;
    var a = e.area_id || (e.device_id && h.devices && h.devices[e.device_id] && h.devices[e.device_id].area_id) || null;
    var nm = ctx.powerId + ' ' + ((ctx.states[ctx.powerId] || {}).attributes || {}).friendly_name;
    return a && !HOUSE_NAME.test(nm) ? a : null;
  };
  E.autoArea = autoArea;
  // #79: the HA area of a room's list: the area named like the room, else the one area all its sensors are in
  // (a powercalc sensor without one counts in its source's area). Several areas (Home's sum of the rooms): none.
  E.listArea = function (hass, v, ids) {
    var h = hass || {}, areas = h.areas || {}, R = h.entities || {}, D = h.devices || {};
    var norm = function (x) { return String(x || '').trim().toLowerCase(); };
    var rn = norm(v && v.room_name);
    if (rn) for (var k in areas) if (areas[k] && norm(areas[k].name) === rn) return k;
    var of = function (id, deep) {
      var e = R[id];
      if (!e) return null;
      var a = e.area_id || (e.device_id && D[e.device_id] && D[e.device_id].area_id) || null;
      var src = !a && !deep && e.platform === 'powercalc' ? ((((h.states || {})[id] || {}).attributes) || {}).source_entity : null;
      return a || (src && src !== id ? of(src, true) : null);
    };
    var seen = null;
    for (var i = 0; i < (ids || []).length; i++) {
      var a = of(ids[i]);
      if (!a) continue;
      if (seen && seen !== a) return null;
      seen = a;
    }
    return seen;
  };
  // Consumers in C.area that the list neither adds up nor excludes, one per device (a device with a sensor in the
  // list or excluded stays out): { list: [{ id, w }], ids: sensors to watch }.
  E.roomExtras = function (hass, states, C) {
    if (!C || !C.area || !window._casoraAutoConsumers || !window._casoraPowerIds) return { list: [], ids: [] };
    var R = (hass && hass.entities) || {};
    var known = window._casoraPowerIds(C.sum || {}).concat(C.exclude || []);
    var devs = {};
    known.forEach(function (id) { var d = (R[id] || {}).device_id; if (d) devs[d] = 1; });
    var A = window._casoraAutoConsumers(hass, states, { area: C.area, zero: true, max: 99, exclude: known, visible: autoVisible });
    return { list: A.top.filter(function (x) { var d = (R[x.id] || {}).device_id; return !(d && devs[d]); }), ids: A.ids };
  };
  // #79: one order for a room's consumers, whatever the others draw: drawing ones by power, then the ones at 0 W in
  // the list's order, then ones measured in the room outside the sum (by power), last the ones without a value.
  // items: { w, skip, out }. consRank > 0: the row's icon is pale (everything but the drawing ones).
  E.consRank = function (x) { return x.skip ? 3 : x.out ? 2 : x.w > 0 ? 0 : 1; };
  E.consOrder = function (items) {
    return (items || []).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) {
      var ra = E.consRank(a.x), rb = E.consRank(b.x);
      if (ra !== rb) return ra - rb;
      var d = ra === 0 || ra === 2 ? (b.x.w || 0) - (a.x.w || 0) : 0;
      return d || a.i - b.i;
    }).map(function (o) { return o.x; });
  };
  var DIM = 'var(--casora-popup-ui-dim, rgba(58,50,43,0.25))';
  // „Wer sieht das?“: admins see everything; others only what the dashboard config does not hide,
  // nothing while it still loads (it is mostly there from the dashboard start).
  var autoVisible = function (ids) {
    var now = window.casoraVisibleIdsNow ? window.casoraVisibleIdsNow(ids) : ids;
    if (now) return now;
    return (!window.casoraIsAdmin || window.casoraIsAdmin()) ? ids : [];
  };

  // #62: long consumer lists show the largest five, the rest behind "Alle N anzeigen" (open while the popup is).
  var CONS_TOP = 5;
  E.consSplit = function (rows, n) {
    n = n || CONS_TOP;
    return rows.length > n ? { top: rows.slice(0, n), rest: rows.slice(n) } : { top: rows, rest: [] };
  };
  var consList = function (UI, rows) {
    // The largest five and „Alle anzeigen“ share one cut of the names (UI.popupNames): a consumer that moves into the
    // first five keeps its name.
    var nm = UI.popupNames ? UI.popupNames(rows) : function (x) { return x; };
    var s = E.consSplit(rows.map(nm));
    return UI.group(s.top) + (s.rest.length
      ? '<div style="margin-top:var(--casora-space-2, 8px);">'
        + UI.more('energy-cons', UI.group(s.rest), { label: 'Alle ' + rows.length + ' anzeigen', less: 'Weniger anzeigen', keep: true }) + '</div>'
      : '');
  };

  var money = function (v, cur, hass) {
    if (v == null) return null;
    var s = v.toLocaleString(LANG(hass), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return cur === '$' ? '$' + s : (s + ' ' + (cur || '')).trim();
  };

  E.sec = function (part, C, states, hass, ctlHtml) {
    var UI = window._casoraUI;
    if (!UI) return '';
    if (part === 'hero') {
      var p = watt(states, C.home), grid = watt(states, C.grid);
      var bits = [];
      if (C.sum && window._casoraPowerSum) {
        var R0 = window._casoraPowerSum(C.sum, states);
        p = isFinite(R0.sum) ? R0.sum : null;
        // #44: a solar or battery sensor of HA's energy settings without a value is an inverter asleep (0 W).
        var asleep = C.sources ? (C.sources.solar || []).concat(C.sources.battery || []) : [];
        var off0 = R0.items.filter(function (x) { return x.skip === 'off' && asleep.indexOf(x.id) < 0; }).length;
        if (off0) bits.push(off0 === 1 ? '1 Gerät ohne Wert' : off0 + ' Geräte ohne Wert');
      }
      if (p != null && p < -20) bits.push('Einspeisung');
      // Share of the house's power from solar and battery: from the tile's solar and grid fields, else from the
      // energy flow's sensors (HA's energy settings), so it also shows with only the energy dashboard set up.
      var imp = C.solar && grid != null ? Math.max(grid, 0) : null;
      var fsrc = C.flowSrc;
      if (imp == null && fsrc && fsrc.has && (fsrc.has.solar || fsrc.has.battery) && fsrc.has.grid) imp = E.flowValues(fsrc, states).imp;
      if (p != null && p > 0 && imp != null) {
        var aut = Math.max(0, Math.min(1, 1 - imp / p));
        bits.push(Math.round(aut * 100) + ' % aus Solar und Akku');
      }
      // #91: the battery's charge level, like HA's energy dashboard (the flow's SoC sensor, also when found automatically).
      var socH = fsrc && (fsrc.soc || fsrc.socs) ? E.flowSoc(fsrc, states) : null;
      if (socH != null) bits.push('Akku ' + Math.round(socH) + ' %');
      var cost = money(num(states, C.costToday), C.cur, hass);
      var kwh = usageToday(states, C.today, hass);
      if (cost) bits.push('heute ' + cost);
      else if (kwh != null) bits.push('heute ' + fN(kwh, hass) + ' kWh');
      var err = raw(states, C.error);
      /* Anker code 40 = device asleep (battery empty, at night), no error. */
      var bad = ok(err) && err !== '0' && err !== '40' && String(err).toLowerCase() !== 'none';
      /* Without a power sensor the first value becomes the main line ("Heute 3,72 kWh") instead of "— · heute …". */
      var main = p == null ? null : fW(Math.abs(p) < 20 && p < 0 ? 0 : Math.abs(p), hass);
      if (main == null && bits.length) { main = bits.shift(); main = main.charAt(0).toUpperCase() + main.slice(1); }
      var heroH = UI.hero({ center: true, value: main == null ? '—' : main,
        sub: bits.join(' · ') || null, read: C.home || null,
        chip: bad ? { text: 'Solarbank-Fehler ' + err, tone: 'bad' } : null });
      /* 1.2: when the chart shows columns (row "Heute"/"Diesen Monat"), tapping the power switches back to the
         power curve, like the power row in the Standard look. */
      if (C.home && window._hpPlantCfg && window._hpPlantCfg[C.home]) {
        var tp = function (k) { return 'window._hpPlantTap&&window._hpPlantTap(event,\'' + k + '\')'; };
        heroH = '<div data-hp-metric="' + esc(C.home) + '" data-casora-nodismiss="" style="cursor:pointer;pointer-events:auto;"'
          + ' ontouchstart="' + tp('s') + '" ontouchend="' + tp('t') + '" onclick="' + tp('c') + '">' + heroH + '</div>';
      }
      return heroH;
    }
    if (part === 'sources' && C.sources) {
      // Signs as in HA: grid below 0 is feed-in, battery above 0 discharges, below 0 charges.
      var ROLE = [['grid', 'Netz', 'mdi:transmission-tower'], ['solar', 'Solar', 'mdi:solar-power-variant'],
        ['battery', 'Akku', 'mdi:home-battery-outline']];
      var srows = [];
      ROLE.forEach(function (r) {
        (C.sources[r[0]] || []).forEach(function (id) {
          var w = watt(states, id);
          // Solar and battery without a value: asleep (at night), 0 W rather than unreachable.
          if (w == null && r[0] !== 'grid' && states[id]) w = 0;
          var how = w == null ? 'Nicht erreichbar' : r[0] === 'grid' && w < -FLOW_ON ? 'Einspeisung'
            : r[0] === 'battery' && w > FLOW_ON ? 'Entlädt' : r[0] === 'battery' && w < -FLOW_ON ? 'Lädt' : null;
          // #44: the battery's charge level („Lädt · 78 %“) when its device has a percent sensor.
          var soc = r[0] === 'battery' && window.casoraEnergyBatterySoc ? num(states, window.casoraEnergyBatterySoc(hass, id)) : null;
          var socT = soc != null ? Math.round(soc) + ' %' : null;
          srows.push({ entity: id, icon: r[2], label: r[1], sub: how && socT ? how + ' · ' + socT : (how || socT),
            value: fW(w == null ? null : Math.abs(w), hass) });
        });
      });
      var autoHtml = C.auto ? E.sec('auto', C, states, hass) : '';
      // #62: with the energy flow above, the sources are its circles, not a second list.
      return (srows.length && !C.flowOn ? UI.label('Woher kommt der Strom') + UI.group(srows) : '') + autoHtml;
    }
    // The house's power for the consumers' shares: the sensor, else the sum of the list.
    var homeW = function () {
      var home = watt(states, C.home);
      if (home == null && C.sum && window._casoraPowerSum) {
        var RH = window._casoraPowerSum(C.sum, states);
        home = isFinite(RH.sum) ? RH.sum : null;
      }
      return home;
    };
    var wText = function (w) { return w < 10 ? (Math.round(w * 10) / 10).toLocaleString(LANG(hass)) + ' W' : fW(w, hass); };
    if (part === 'auto' && C.auto && C.auto.ha && window.casoraEnergyConsumers) {
      // #44: exactly the "individual devices" of HA's energy dashboard, by power; a device without a power sensor
      // shows today's energy (or just its meter), one whose sensor is unreachable says so.
      var L = window.casoraEnergyConsumers(hass) || [];
      var vis = autoVisible(L.map(function (x) { return x.power || x.id; })) || [];
      var homeH = homeW();
      var hrows = L.filter(function (x) { return vis.indexOf(x.power || x.id) > -1; }).map(function (x) {
        var pct = x.w != null && homeH > 0 ? Math.round(x.w / homeH * 100) : null;
        var sub = pct > 0 && pct <= 100 ? pct + ' % des aktuellen Verbrauchs'
          : x.power && x.w == null ? 'Nicht erreichbar' : x.kwh != null && x.daily ? 'heute' : null;
        return { entity: x.power || x.id, icon: 'plug', iconTone: x.w != null && x.w <= 0 ? DIM : null, label: x.name, sub: sub,
          value: x.w != null ? wText(Math.max(0, x.w)) : x.kwh != null ? fN(x.kwh, hass) + ' kWh' : null };
      });
      return hrows.length ? UI.label('Verbraucher') + consList(UI, hrows) : '';
    }
    if (part === 'auto' && C.auto && window._casoraAutoConsumers) {
      var A = window._casoraAutoConsumers(hass, states, Object.assign({}, C.auto, { visible: autoVisible }));
      var home = homeW();
      var anm = function (id) {
        var a = (states[id] && states[id].attributes) || {};
        var t = String((window.casoraEntityName ? window.casoraEntityName.of(hass, id, a.friendly_name) : a.friendly_name) || (hass && hass.entities && hass.entities[id] && hass.entities[id].name) || id);
        return window.casoraCleanName ? window.casoraCleanName(t) : (t.replace(/\s*((aktuelle|momentane)\s+leistung|current\s+(power|consumption)|power|leistung)$/i, '').trim() || t);
      };
      var arows2 = E.consOrder(A.top.map(function (x) { return { id: x.id, w: x.w, skip: x.w == null ? 'off' : '' }; })).map(function (x) {
        var pct = home > 0 && x.w > 0 ? Math.round(x.w / home * 100) : null;
        return { entity: x.id, icon: 'plug', iconTone: E.consRank(x) ? DIM : null, label: anm(x.id),
          sub: pct > 0 && pct <= 100 ? pct + ' % des aktuellen Verbrauchs' : null,
          value: x.w == null ? 'Nicht erreichbar' : wText(Math.max(0, x.w)), valueTone: x.w == null ? 'warn' : null };
      });
      /* #44: "Top N" says the list is the largest ones, not every consumer adding up to the total.
         #79: a room lists all of its consumers (zero): five, the rest behind "Alle N anzeigen". */
      if (C.auto.zero) return arows2.length ? UI.label('Verbraucher') + consList(UI, arows2) : '';
      return arows2.length ? UI.label(arows2.length > 1 ? 'Top ' + arows2.length + ' Verbraucher' : 'Verbraucher') + UI.group(arows2) : '';
    }
    if (part === 'parts' && C.sum && window._casoraPowerSum) {
      var R = window._casoraPowerSum(C.sum, states);
      var nm = function (id) {
        var a = (states[id] && states[id].attributes) || {};
        var t = String((window.casoraEntityName ? window.casoraEntityName.of(hass, id, a.friendly_name) : a.friendly_name) || (hass && hass.entities && hass.entities[id] && hass.entities[id].name) || id);
        return t.replace(/\s*(power|leistung)$/i, '').trim() || t;
      };
      var WHY = { off: 'Nicht erreichbar', nopower: 'Keine Leistung', parent: 'Steckt hinter' };
      // #79: every consumer of the room, in one order that does not depend on what the others draw (E.consOrder),
      // also the ones measured in the room's area that the list does not add up; five, the rest behind "Alle N".
      var extra = C.area ? E.roomExtras(hass, states, C).list : [];
      var all = E.consOrder(R.items.concat(extra.map(function (x) { return { id: x.id, w: x.w, skip: '', out: true }; })));
      var rows = all.map(function (x) {
        var icon = (C.icons || {})[x.id] || 'plug', dim = E.consRank(x) ? DIM : null;
        if (x.skip) {
          return { entity: x.id, icon: icon, iconTone: dim,
            label: nm(x.id), sub: 'Nicht in der Summe' + (x.skip === 'parent' ? ' · ' + WHY.parent + ' ' + nm(x.parent) : ''),
            value: x.skip === 'parent' ? '—' : WHY[x.skip], valueTone: x.skip === 'off' ? 'warn' : null };
        }
        var pct = !x.out && R.sum > 0 && x.w > 0 ? Math.round(x.w / R.sum * 100) : null;
        var w = x.out && x.w != null ? Math.max(0, x.w) : x.w;
        return { entity: x.id, icon: icon, iconTone: dim, label: nm(x.id),
          sub: x.out ? 'Nicht in der Summe' : pct ? pct + ' % der Summe' : null,
          value: w == null ? WHY.off : w > 0 && w < 10 ? (Math.round(w * 10) / 10).toLocaleString(LANG(hass)) + ' W' : fW(w, hass),
          valueTone: w == null ? 'warn' : null };
      });
      var head = 'In der Summe' + (R.used < all.length ? ' · ' + R.used + ' von ' + all.length : '');
      return rows.length ? UI.label(head) + consList(UI, rows) : '';
    }
    if (part === 'more') {
      var secs = [];
      if (ctlHtml) secs.push(ctlHtml);
      // Energy coach: one row, expandable with summary, tips and "Neu auswerten"
      var cs = states[COACH];
      if (cs) {
        var a = cs.attributes || {};
        var running = a.status === 'running';
        var eur = Number(a.ersparnis_eur);
        var head = { icon: 'mdi:creation', iconTone: 'accent', label: 'Energie-Coach',
          value: running ? 'Läuft …' : (eur > 0 ? '≈ ' + money(eur, '€', hass) : null),
          sub: running ? (window._casoraAiWait ? window._casoraAiWait('Claude wertet die letzte Woche aus …', cs) : 'Claude wertet die letzte Woche aus …') : (eur > 0 ? 'pro Woche sparbar' : (a.fazit ? null : 'Noch keine Auswertung')) };
        var ink = 'var(--casora-popup-tiles-text-primary, #3A322B)', ink2 = 'var(--casora-soft-sub, rgba(58,50,43,0.6))';
        var body = '<div style="font-family:var(--primary-font-family, system-ui);padding:2px 6px 0;text-align:left;white-space:normal;">'
          + (a.fazit ? '<div style="font-size:14px;line-height:1.45;color:' + ink + ';">' + esc(a.fazit) + '</div>' : '')
          + ((a.erkenntnisse || []).length ? '<ul style="margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.5;color:' + ink2 + ';">'
            + a.erkenntnisse.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '')
          + ((a.tipps || []).length ? UI.label('Tipps').replace('margin:0 6px 10px', 'margin:12px 0 4px')
            + '<ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.5;color:' + ink + ';">'
            + a.tipps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '')
          + (a.erstellt ? '<div style="font-size:12px;color:' + ink2 + ';margin-top:10px;">Auswertung der letzten 7 Tage · ' + esc(ago(a.erstellt) || '') + '</div>' : '')
          + (running ? '' : '<div style="margin-top:12px;">' + pill(UI, a.fazit ? 'Neu auswerten' : 'Jetzt auswerten',
              window.casoraSvc ? window.casoraSvc('casora_energie_coach') : null) + '</div>')
          + '</div>';
        secs.push('<div>' + UI.group([head])
          + '<div style="margin-top:8px;">' + UI.more('energy-coach', body, { sub: true, label: 'Tipps', less: 'Weniger' }) + '</div></div>');
      }
      // Self-sufficiency details (the self-supply share is already in the status line)
      var arows = [];
      var sT = num(states, C.solarToday), nT = num(states, C.gridToday);
      if (sT != null && nT != null && sT + nT > 0) {
        arows.push({ entity: C.solarToday, icon: 'mdi:solar-power-variant', iconTone: '#FFD600', label: 'Solaranteil heute',
          value: Math.round(sT / (sT + nT) * 100) + ' %', sub: 'Solar ' + fN(sT, hass) + ' kWh · Netz ' + fN(nT, hass) + ' kWh' });
      }
      var exp = watt(states, C.export), expTot = num(states, C.exportTotal);
      // Meter in Wh, kWh or MWh; divided by 1000 below for kWh.
      if (expTot != null) expTot *= ({ kWh: 1000, MWh: 1e6 }[(states[C.exportTotal].attributes || {}).unit_of_measurement] || 1);
      if (exp != null || expTot != null) {
        arows.push({ entity: C.export || C.exportTotal, icon: 'mdi:transmission-tower-export', iconTone: '#30D158', label: 'Einspeisung',
          value: fW(exp, hass), sub: expTot != null ? 'Gesamt ' + fN(expTot / 1000, hass) + ' kWh' : null });
      }
      var sav = num(states, C.savings);
      if (sav != null) {
        var cur = (states[C.savings].attributes || {}).unit_of_measurement || '€';
        arows.push({ entity: C.savings, icon: 'mdi:piggy-bank-outline', iconTone: '#30D158', label: 'Ersparnis gesamt',
          value: money(sav, cur, hass) });
      }
      if (arows.length) secs.push(UI.group(arows, 'Autarkie'));
      // Solarbank details (without the battery level, which is in the energy flow)
      var STATE = {
        detection: 'Erkennung', protection_charge: 'Schutzladung', bypass: 'Bypass',
        bypass_discharge: 'Bypass und Entladen', discharge: 'Entlädt', charge: 'Lädt',
        charge_bypass: 'Lädt und Bypass', charge_ac: 'Lädt aus dem Netz', charge_priority: 'Ladevorrang',
        wakeup: 'Aufwachen', cold_wakeup: 'Kaltstart', fully_charged: 'Voll geladen',
        full_bypass: 'Voll, Bypass', standby: 'Standby', unknown: 'Unbekannt',
      };
      var srows = [];
      var err = raw(states, C.error);
      if (ok(err) && err !== '0' && err !== '40' && String(err).toLowerCase() !== 'none') {
        srows.push({ entity: C.error, icon: 'mdi:alert-circle-outline', iconTone: 'bad', label: 'Fehler', labelTone: 'bad', value: 'Code ' + err });
      }
      var st = raw(states, C.state);
      if (st != null) {
        srows.push({ entity: C.state, icon: 'mdi:swap-horizontal', iconTone: '#BF5AF2', label: 'Betriebszustand',
          value: ok(st) ? (STATE[st] || st) : 'Offline', valueTone: ok(st) ? null : 'warn' });
      }
      var en = num(states, C.energy), capv = num(states, C.capacity);
      if (capv != null || en != null) {
        srows.push({ entity: C.capacity || C.energy, icon: 'mdi:battery-outline', iconTone: '#0A84FF', label: 'Kapazität',
          value: capv != null ? fN(capv / 1000, hass) + ' kWh' : '—',
          sub: en != null ? (en < 1000 ? Math.round(en) + ' Wh' : fN(en / 1000, hass) + ' kWh') + ' gespeichert' : null });
      }
      (Array.isArray(C.pv) ? C.pv : []).forEach(function (id, i) {
        if (!states[id]) return;
        srows.push({ entity: id, icon: 'mdi:solar-panel', iconTone: '#FFD600', label: 'Modul ' + (i + 1), value: fW(watt(states, id), hass) });
      });
      var temp = num(states, C.temp);
      if (temp != null) {
        srows.push({ entity: C.temp, icon: 'mdi:thermometer', iconTone: temp >= 45 ? 'bad' : '#FF9F0A', label: 'Temperatur',
          value: Math.round(temp) + ' ' + ((states[C.temp].attributes || {}).unit_of_measurement || '°C') });
      }
      var lt = watt(states, C.loadTarget);
      if (lt != null) srows.push({ entity: C.loadTarget, icon: 'mdi:tune-vertical', iconTone: 'accent', label: 'Lastvorgabe', value: fW(lt, hass) });
      if (srows.length) secs.push(UI.group(srows, 'Solarbank'));
      return secs.length ? UI.more('energy', secs.map(function (x) { return '<div>' + x + '</div>'; }).join(''), { count: secs.length }) : '';
    }
    return '';
  };
})();
