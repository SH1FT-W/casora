// ── Weich: Panel hinter der Medien-Welle oben rechts (05.10.2026, 1.0.7, Entwurf A „Liste“) ─────
// Nur im Weich-Design und nur am Desktop/Tablet (am Handy gibt es keine Welle). Ein Tipp auf die
// Welle öffnet ein ruhiges Menü unter ihr – Optik wie das Mitteilungsmenü (casoraMenuGlass) –,
// darin seit 09.10.2026 die erste Wiedergabe als Cover-Bühne und weitere als Cover-Streifen
// (09-weich-wiedergabe.js, paint mit stage). Ein Tipp auf eine
// Zeile öffnet das große Medien-Popup wie bisher; Tipp daneben oder Escape schließt. Stoppt die
// letzte Wiedergabe, blendet das Panel sich selbst aus (die Welle verschwindet wie bisher).
//
// Anbindung an die Vorlagen:
//   casora_now_playing        → meldet sich über mount() an (Liste = variables.settled, dieselbe
//                               wie der Kachel-Stapel); im Welle-Betrieb trägt der Host das Attribut
//                               data-casora-welle und blendet den Stapel (#np_main) aus.
//   casora_now_playing_header → Tipp ruft toggle() statt den Helfer casora_now_playing_minimized
//                               umzuschalten; die Füllung der Welle folgt --casora-welle-min.
// Andere Designs und das Handy behalten den Kachel-Stapel über den Helfer.
(function () {
  if (window._casoraWelle) return;
  var W = window._casoraWelle = {};

  var soft = function () { return typeof window._casoraSoft === 'function' && window._casoraSoft(); };
  var phone = function () { return window.matchMedia('(max-width: 767px), (max-height: 500px)').matches; };
  var T = function (de) { return window.casoraTr ? window.casoraTr(de) : de; };
  var getHass = function () { var h = document.querySelector('home-assistant'); return h && h.hass; };
  var tplOf = function (el) { return el && el._config ? [].concat(el._config.template || []) : []; };

  W.on = function () { return soft() && !phone(); };

  // ── Angemeldete Karten (casora_now_playing) ──
  var cards = [];
  W.mount = function (card, vars) {
    try {
      if (!card) return 0;
      var c = null;
      for (var i = 0; i < cards.length; i++) if (cards[i].card === card) { c = cards[i]; break; }
      if (!c) { c = { card: card }; cards.push(c); }
      c.vars = vars || {};
      if (!timer) timer = setInterval(tick, 1000);
      mark(c);
      if (menu && pe.card && pe.src === c) requestAnimationFrame(function () { paint(false); });
    } catch (e) { /* nie die Vorlage brechen */ }
    return W.on() ? 1 : 0;
  };

  // Welle und Stapel einer Karte in den Welle-Betrieb schalten (oder zurück).
  function header(c) {
    var sr = c.card.shadowRoot, f = sr && sr.getElementById('np_head');
    return (f && f.querySelector('button-card')) || null;
  }
  function mark(c) {
    var on = W.on();
    if (c.card.hasAttribute('data-casora-welle') !== on) c.card.toggleAttribute('data-casora-welle', on);
    var hd = header(c);
    if (hd) {
      if (hd.hasAttribute('data-casora-welle') !== on) hd.toggleAttribute('data-casora-welle', on);
      hd.style.setProperty('--casora-welle-min', menu && pe.src === c ? '0' : '1');
    }
  }

  // Karten, die vor diesem Modul gerendert haben, einmal neu rendern lassen (wie 09).
  function discover() {
    try {
      if (!soft()) return;
      (function walk(r, d) {
        if (!r || d > 14) return;
        r.querySelectorAll('*').forEach(function (el) {
          if (el.localName === 'button-card' && tplOf(el).indexOf('casora_now_playing') >= 0
            && !cards.some(function (c) { return c.card === el; })) {
            var h = el._hass || el.hass;
            if (h) el.hass = Object.assign({}, h);
            if (typeof el.requestUpdate === 'function') el.requestUpdate('_config', undefined);
          }
          if (el.shadowRoot) walk(el.shadowRoot, d + 1);
        });
      })(document, 0);
    } catch (e) { /* nur Nachfassen */ }
  }
  // Two passes are enough (each walks the whole page; four cost ~6 600 querySelectorAll('*'), Prüfung 2 DH-17).
  [600, 5000].forEach(function (t) { setTimeout(discover, t); });

  var timer = 0;
  function tick() {
    var now = Date.now();
    cards = cards.filter(function (c) {
      if (c.card.isConnected) { c.gone = 0; return true; }
      if (!c.gone) c.gone = now;
      return now - c.gone < 120000;
    });
    cards.forEach(function (c) { if (c.card.isConnected) mark(c); });
    forgetEnded();
    if (!menu) autoOpen();
    if (menu) {
      /* Raumwechsel (Kopfkarte neu): an die Welle der sichtbaren Kopfkarte umhängen statt schließen.
         Ein Popup/Menü darüber oder keine Welle sichtbar: nur vorübergehend zu, nicht als „selbst
         zugeklappt“ – autoOpen holt die Liste zurück (08.10.2026). */
      if (W.on() && pe.src && !pe.src.card.isConnected && !busyElsewhere()) reanchor();
      if (!W.on() || !pe.src || !pe.src.card.isConnected || busyElsewhere()) close();
      else paint(false);
    }
    if (!cards.length && !menu) { clearInterval(timer); timer = 0; }
  }

  // ── Offen oder zu merken (05.10.2026) ──
  // Läuft etwas, ist die Liste offen – auch nach dem Neuladen. Klappt man sie selbst zu (Welle oder
  // Escape), bleibt sie auf diesem Gerät zu, bis eine neue Wiedergabe startet. Schließt sie sich
  // von selbst (nichts läuft mehr, Seitenwechsel), zählt das nicht als „zu“.
  var KEY = 'casora.welle.offen';
  function memo() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function remember(open, sig) { try { localStorage.setItem(KEY, JSON.stringify({ open: !!open, sig: sig || '' })); } catch (e) { /* privat */ } }
  function playSig(c) {
    // By entity, not by slot (mp1, mp2 …): the same player has another slot on Home than in its room (#373).
    return list(c).map(function (r) { return (r.entity || r.key) + '=' + String(r.mtitle || r.title || '').replace(/\|/g, '/'); }).sort().join('|');
  }
  // Closed by hand counts until a new playback starts. A player that stopped (5 s, so not the gap between two
  // tracks) is dropped from the memory: started again, by a scene say, it is new even with the same title (#373).
  var ended = {};
  function forgetEnded() {
    var m = memo(), h = getHass();
    if (m.open !== false || !m.sig || !h || !h.states) { ended = {}; return; }
    var now = Date.now(), was = String(m.sig).split('|');
    var keep = was.filter(function (x) {
      var id = x.split('=')[0];
      if (id.indexOf('media_player.') !== 0) return true;
      var s = h.states[id];
      if (s && ['playing', 'buffering', 'paused'].indexOf(s.state) >= 0) { delete ended[id]; return true; }
      if (!ended[id]) ended[id] = now;
      return now - ended[id] < 5000;
    });
    if (keep.length !== was.length) remember(false, keep.join('|'));
  }
  function busyElsewhere() {
    var pop = window.casoraPopup && window.casoraPopup.element;
    if (pop && pop.hasAttribute('open')) return true;
    try { if (window._casoraNotify && window._casoraNotify.isOpen) return true; } catch (e) { /* egal */ }
    // 26.10.63: the ⋯ menu and the bar's rooms/scenes menu hide the list as the bell does (it floated over them).
    return !!document.querySelector('.casora-notify-menu, .casora-settings-menu, .hmn-menu');
  }
  function autoOpen() {
    // Tests, die das Antippen der Welle prüfen, schalten das automatische Öffnen ab.
    if (window.CASORA_QA_NO_WELLE_AUTO || !W.on() || busyElsewhere()) return;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (!c.card.isConnected) continue;
      var sig = playSig(c);
      if (!sig) continue;
      var m = memo();
      if (m.open === false) {
        // Zugeklappt: nur eine neue Wiedergabe (Player/Titel, den es beim Zuklappen nicht gab) öffnet wieder.
        var was = String(m.sig || '').split('|');
        if (!sig.split('|').some(function (x) { return was.indexOf(x) < 0; })) return;
      }
      var hd = header(c), wv = hd && hd.shadowRoot && hd.shadowRoot.querySelector('.np-head-wave');
      var r = (wv || hd) && (wv || hd).getBoundingClientRect();
      if (!r || !r.width || !r.height) continue;   // Welle noch nicht sichtbar
      if (open(wv || hd)) remember(true);
      return;
    }
  }
  // Offene Liste an die Welle einer anderen sichtbaren Kopfkarte hängen (nach Raumwechsel).
  function reanchor() {
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c === pe.src || !c.card.isConnected || !list(c).length) continue;
      var hd = header(c), wv = hd && hd.shadowRoot && hd.shadowRoot.querySelector('.np-head-wave');
      var r = (wv || hd) && (wv || hd).getBoundingClientRect();
      if (!r || !r.width || !r.height) continue;
      var old = pe.src;
      pe.src = c; pe.card = wv || hd; pe.sig = null;
      if (old) mark(old);
      mark(c); paint(true); place();
      return true;
    }
    return false;
  }
  // Selbst zugeklappt: merken, was gerade lief.
  function userClose() {
    var src = pe.src;
    remember(false, src ? playSig(src) : '');
    close();
  }

  // Was gerade läuft – dieselbe Regel wie die Sichtbarkeit der Welle (casora_now_playing_header,
  // variables.open): ist die Liste leer, verschwindet die Welle, und das Panel schließt sich.
  function list(c) {
    var v = (c && c.vars) || {}, h = getHass();
    if (!h || typeof window._casoraNP !== 'function') return [];
    var on = v.enabled;
    if (on === false || ['false', '0', 'no', 'off', 'disabled'].indexOf(String(on == null ? '' : on).trim().toLowerCase()) >= 0) return [];
    try {
      var pin = v.pin_entity && h.states[v.pin_entity];
      return window._casoraNP(h.states, Object.assign({}, v, { pinned_key: (pin && pin.state) || '' })) || [];
    } catch (e) { return []; }
  }

  // Die (ausgeblendete) Stapel-Kachel zu einer Zeile – ihr Tipp öffnet das gewohnte Medien-Popup.
  function original(key) {
    var c = pe.src, sr = c && c.card.shadowRoot;
    var f = sr && sr.getElementById('np_main'), stack = f && f.querySelector('button-card');
    var ssr = stack && stack.shadowRoot;
    var l = Array.isArray(c.vars.settled) ? c.vars.settled : [];
    for (var i = 0; i < l.length && ssr; i++) {
      if (!l[i]) continue;
      if (l[i].key !== key) continue;
      var slot = ssr.getElementById('s' + (i + 1));
      return (slot && slot.querySelector('button-card')) || null;
    }
    return null;
  }

  // ── Panel ──
  var CSS = ''
    // 09.10.2026, Entwurf C „Cover-Bühne“: die erste Wiedergabe als vom Cover eingefärbte Bühne
    // (Cover, Titel, Interpret, „Gerät · Raum“, Fortschritt mit Zeiten, ⏮ ⏯ ⏭, Lautstärke), weitere
    // als Cover-Streifen darunter (09-weich-wiedergabe.js, paint mit stage). 8 px Rand im Fenster.
    + '.w{padding:8px}'
    + '.l.tn .r{border-radius:20px}'
    // 1.3 (11.10.2026): Cover-Streifen im schmaleren Fenster mitverkleinert (Cover 52 → 44, Schrift 15/12,5 →
    // 14/12). Die Tasten behalten ihre Trefferfläche. Raumkarte und Handy bleiben wie sie sind.
    + '.tn .r:not(.st) .cv{width:44px;height:44px;border-radius:var(--casora-r-small, 12px)}'
    + '.tn .r:not(.st) .t{font-size:var(--casora-fs-value, 14px)}'
    + '.tn .r:not(.st) .s{font-size:var(--casora-fs-label, 12px)}'
    // Nur eine Wiedergabe: die Bühne füllt das Fenster selbst – kein zweiter Rahmen drumherum.
    + '.w:has(.r.st):not(:has(.r:not(.st))){padding:0}'
    + '.w:has(.r.st):not(:has(.r:not(.st))) .l{background:none;box-shadow:none;padding:0;border-radius:0}'
    + '.w:has(.r.st):not(:has(.r:not(.st))) .r.st{border-radius:0}';

  var menu = null, body = null, wrap = null, head = null;
  // Eintrag im Format von 09 (_casoraNPSoft.paint/bind): Zeilen, Signatur, Öffnen.
  var pe = { kind: 'wave', card: null, src: null, rows: {}, list: [], sig: null,
    original: function (key) { return original(key); },
    onOpen: function () { close(); } };

  function place() {
    if (!menu || !pe.card) return;
    var GLASS = window.casoraMenuGlass;
    var wv = pe.card.shadowRoot && pe.card.shadowRoot.querySelector('.np-head-wave');
    var r = (wv || pe.card).getBoundingClientRect();
    // Rechts bündig mit der Kopfleiste (Stapel-Breite), wie bisher die Kacheln unter der Welle.
    var outer = pe.src && pe.src.card.getBoundingClientRect();
    var right = Math.max(r.right, outer && outer.width ? outer.right : 0);
    var w = menu.offsetWidth;
    menu.style.top = (GLASS ? GLASS.dropTop(r, 12) : Math.round(r.bottom + 12)) + 'px';
    menu.style.left = Math.round(Math.max(12, Math.min(right - w, window.innerWidth - w - 12))) + 'px';
    body.style.maxHeight = Math.max(160, Math.min(560, window.innerHeight - parseFloat(menu.style.top) - 24
      - (head ? head.offsetHeight : 0))) + 'px';
  }

  function paint(force) {
    if (!menu) return;
    var h = getHass(); if (!h) return;
    var l = list(pe.src);
    // Letzte Wiedergabe beendet: sanft schließen statt einen leeren Zustand zu zeigen.
    if (!l.length) { close(true); return; }
    if (force) pe.sig = null;
    var NP = window._casoraNPSoft;
    if (!NP || !NP.paint) return;
    var built = NP.paint(pe, wrap, l, h.states, { panel: true, stage: true });
    // Gruppen zählen (gleicher Titel auf mehreren Playern = eine Wiedergabe).
    var n = NP.group ? NP.group(l).length : l.length;
    var label = n === 1 ? T('Läuft gerade') : T(n + ' Wiedergaben');
    if (menu.getAttribute('aria-label') !== label) menu.setAttribute('aria-label', label);
    if (built !== null) place();
  }

  function open(anchor) {
    var GLASS = window.casoraMenuGlass, NP = window._casoraNPSoft;
    if (!GLASS || !NP || !NP.paint) return false;
    var src = null;
    for (var up = anchor, i = 0; up && i < 6 && !src; i++) {
      var rn = up.getRootNode && up.getRootNode();
      up = rn && rn.host;
      cards.forEach(function (c) { if (c.card === up) src = c; });
    }
    if (!src || !list(src).length) return false;
    pe.card = anchor; pe.src = src; pe.sig = null;

    menu = document.createElement('div');
    menu.className = 'casora-welle-menu';
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', T('Aktuelle Wiedergabe'));
    menu.setAttribute('data-no-i18n', '');
    // 1.3 (11.10.2026): 332 statt 392 breit – am Tablet war die Bühne zu wuchtig (Maße in 09, .st).
    Object.assign(menu.style, {
      position: 'fixed', zIndex: '99999', boxSizing: 'border-box',
      width: 'min(332px, calc(100vw - 24px))', padding: '0', overflow: 'hidden',
    });
    GLASS.apply(menu);
    // Wie das Mitteilungsmenü: weicher Schatten des Designs statt Glas-Rand.
    menu.style.boxShadow = 'var(--casora-notify-shadow, ' + menu.style.boxShadow + ')';
    // D1 (1.2): gemeinsamer Fensterrahmen (Radius 28, deckend, ein Schatten).
    if (GLASS.frame) GLASS.frame(menu);

    var inner = document.createElement('div');
    Object.assign(inner.style, { borderRadius: 'inherit', overflow: 'hidden', clipPath: 'inset(0 round ' + GLASS.radius + ')' });
    // D1 (1.2): ohne Kopfzeile („2 Wiedergaben“ steht nur noch als aria-label am Fenster).

    body = document.createElement('div');
    Object.assign(body.style, { overflowY: 'auto', overscrollBehavior: 'contain', boxSizing: 'border-box' });
    var host = document.createElement('div');
    var sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = '<style>' + NP.CSS + CSS + '</style><div class="w"></div>';
    wrap = sr.querySelector('.w');
    NP.bind(pe, sr);
    body.appendChild(host);
    inner.appendChild(body);
    menu.appendChild(inner);
    menu.setAttribute('data-casora-window', ''); document.body.appendChild(menu);
    GLASS.lockScroll && GLASS.lockScroll(menu, body);

    paint(true);
    place();
    GLASS.enter(menu);
    mark(src);

    setTimeout(function () {
      if (!menu) return;
      window.addEventListener('keydown', onKey, true);
      /* Kein Schließen mehr beim Tippen daneben (08.10.2026): die Liste geht nur über die Welle (oder
         Escape) zu, sonst von selbst, wenn nichts mehr läuft. */
      window.addEventListener('resize', onResize);
    }, 0);
    return true;
  }

  function onKey(e) { if (e.key === 'Escape') userClose(); }
  function onAway(e) {
    var path = (e.composedPath && e.composedPath()) || [e.target];
    if (!menu || path.indexOf(menu) !== -1) return;
    // Tipp auf die Welle selbst: deren Aktion schließt (toggle).
    if (pe.card && path.indexOf(pe.card) !== -1) return;
    userClose();
  }
  function onResize() {
    if (!menu) return;
    if (!W.on()) { close(); return; }
    place();
  }

  // gentle: von selbst geschlossen (letzte Wiedergabe beendet) – langsamer ausblenden, im Takt der Welle.
  function close(gentle) {
    if (!menu) return;
    var m = menu, src = pe.src;
    menu = null; body = null; wrap = null; head = null;
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onAway, true);
    window.removeEventListener('resize', onResize);
    if (src) mark(src);
    pe.sig = null;
    var GLASS = window.casoraMenuGlass;
    if (gentle === true || !GLASS) {
      m.style.pointerEvents = 'none';
      m.style.transition = 'opacity 320ms cubic-bezier(0.32,0.72,0,1), transform 320ms cubic-bezier(0.32,0.72,0,1)';
      m.style.opacity = '0';
      m.style.transform = 'translateY(-4px)';
      setTimeout(function () { if (m.parentNode) m.remove(); }, 360);
    } else GLASS.exit(m, function () { if (m.parentNode) m.remove(); });
  }

  // Ausblenden oder abgelaufene Pausen-Frist (casora-core.js): Karten neu rechnen lassen – die
  // Sichtbarkeit der Welle (variables.open) nutzt dieselbe gefilterte Liste – und das Menü nachziehen.
  window.addEventListener('casora-np-changed', function () {
    cards.forEach(function (c) {
      if (!c.card.isConnected) return;
      try { if (window.casoraKick) window.casoraKick(c.card); } catch (e) { /* egal */ }
    });
    if (menu) paint(true);
  });

  W.toggle = function (anchor) {
    if (menu) { userClose(); return; }
    // Ein anderes Menü (Mitteilungen, Einstellungen) zuerst schließen, wie die Glocke es tut.
    try { if (window._casoraNotify) window._casoraNotify.close(); } catch (e) { /* egal */ }
    var pop = window.casoraPopup && window.casoraPopup.element;
    if (pop && pop.hasAttribute('open')) { window.casoraPopup.close(); return; }
    if (open(anchor)) remember(true);
  };
  W.close = close;
  Object.defineProperty(W, 'isOpen', { get: function () { return !!menu; } });
})();
