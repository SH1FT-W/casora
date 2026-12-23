// ── Update-Popup: KI-Check (23.09.2026) ─────────────────────────────────────
// Rendert die Einschätzungen aus sensor.casora_update_ki_analyse (Automation
// "Casora: Update-KI-Analyse", Claude liest die Release-Notes und prüft sie
// gegen dieses System). Das Template casora_popup_updates ruft nur
// window._casoraUpdAi(states, h) auf, die Logik bleibt hier update-sicher.
(function () {
  var SENSOR = 'sensor.casora_update_ki_analyse';
  /* Neutrale Pillen (Offen/Unklar/Fehler): --casora-upd-ai-neutral, Weich setzt einen lesbaren Ton
     (Sand-Grund über color-mix, dunkle Schrift); ohne Variable bleibt das bisherige Weiß. */
  var LV = {
    breaking: { t: 'Breaking', c: 'var(--casora-popup-ui-bad, #FF453A)', i: 'mdi:alert-octagon' },
    action:   { t: 'Handeln', c: 'var(--casora-popup-ui-warn, #FF9F0A)', i: 'mdi:alert' },
    info:     { t: 'Unkritisch', c: 'var(--casora-popup-ui-good, #30D158)', i: 'mdi:check-circle' },
    unknown:  { t: 'Unklar', c: 'var(--casora-upd-ai-neutral, rgba(255,255,255,0.45))', i: 'mdi:help-circle' },
    running:  { t: 'Prüft …', c: 'var(--casora-color-teal, #00C3D0)', i: 'mdi:robot-outline' },
    error:    { t: 'Fehler', c: 'var(--casora-upd-ai-neutral, rgba(255,255,255,0.45))', i: 'mdi:alert-circle-outline' },
    none:     { t: 'Offen', c: 'var(--casora-upd-ai-neutral, rgba(255,255,255,0.45))', i: 'mdi:robot-outline' },
  };
  var RANK = { breaking: 0, action: 1, running: 2, unknown: 3, error: 4, none: 5, info: 6 };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ago = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return '';
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.';
  };
  var OPEN = window._casoraUpdAiOpen = window._casoraUpdAiOpen || {};

  /* Gesperrt: KI sagt breaking/action für genau diese Version und die
     Einschätzung ist noch nicht bestätigt (ack). Nutzen Popup-Zeilen und
     der "Alle aktualisieren"-Kopf im Template. */
  var entryOf = function (id, states) {
    var s = states[SENSOR], e = states[id];
    if (!s || !e || e.state !== 'on') return null;
    var list = (s.attributes && s.attributes.analysen) || [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (it && it.id === id && String(it.to) === String(e.attributes.latest_version)) return it;
    }
    return null;
  };
  /* KI-Update-Check aus (Einstellungen → KI, 1.0.3): der Sensor trägt zeitplan "off".
     Dann keine KI-Zeilen, keine Sperre, keine KI-Zusammenfassung. */
  window._casoraUpdAiOff = function (states) {
    var s = states && states[SENSOR];
    return !!(s && s.attributes && s.attributes.zeitplan === 'off');
  };
  window._casoraUpdAiBlocked = function (id, states) {
    if (window._casoraUpdAiOff(states)) return false;
    var it = entryOf(id, states);
    return !!(it && it.status === 'done' && (it.level === 'breaking' || it.level === 'action') && !it.ack);
  };

  /* 1.0.5: Aktion mit Handy-Knopf (casora-core .hui-actx): Text, Symbol und Vorlese-Text getrennt setzen. */
  var setAct = function (a, txt, icon) {
    var at = a.querySelector('.hui-at');
    if (!at) { a.textContent = txt; return; }
    at.textContent = txt;
    var ic = a.querySelector('.hui-ab ha-icon');
    if (ic && icon) ic.setAttribute('icon', icon);
    a.setAttribute('aria-label', typeof window.casoraTr === 'function' ? window.casoraTr(txt) : txt);
  };
  /* Die Update-Zeilen baut das Popup einmal beim Öffnen, deshalb wird die
     Sperre direkt im DOM gesetzt/aufgehoben: data-casora-mi (öffnet den
     HA-Installationsdialog) und das Live-Label werden geparkt, die Zeile
     ausgegraut. Nur Zeilen mit Live-Aktion (Liste "Verfügbare Updates"),
     nicht die Übersprungen-Zeilen. */
  var deep = function (root, sel, out) {
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, sel, out); });
    return out;
  };
  var sweep = function () {
    var ha = document.querySelector('home-assistant');
    var hass = ha && ha.hass; if (!hass) return;
    var acts = deep(ha.shadowRoot, '[data-casora-live="act"], [data-casora-live-blocked]', []);
    acts.forEach(function (a) {
      var row = a.closest('.hui-row'); if (!row) return;
      var id = a.getAttribute('data-casora-ent'); if (!id) return;
      var block = window._casoraUpdAiBlocked(id, hass.states);
      var isB = a.hasAttribute('data-casora-live-blocked');
      /* Wie die Bestätigungszeilen im Aquarium-Popup: Tipp auf die Zeile
         schiebt rechts „Bestätigen“ rein (casora-core: data-casora-arm +
         .hui-cf/data-casora-cf), erst das gibt das Update frei. Logo und
         Name bleiben bis dahin ausgegraut. */
      var inner = row.querySelector('.hui-inner');
      var dim = inner ? [inner.children[0], inner.children[1]] : [];
      if (block && !isB) {
        a.setAttribute('data-casora-live-blocked', a.getAttribute('data-casora-live'));
        a.removeAttribute('data-casora-live');
        a.setAttribute('data-casora-txt', (a.querySelector('.hui-at') || a).textContent);
        a.setAttribute('data-casora-col', a.style.color);
        setAct(a, 'Freigeben', 'mdi:lock-open-variant-outline');
        a.style.color = 'var(--casora-popup-ui-warn, #FF9F0A)';
        if (row.hasAttribute('data-casora-mi')) { row.setAttribute('data-casora-mi-blocked', row.getAttribute('data-casora-mi')); row.removeAttribute('data-casora-mi'); }
        row.setAttribute('data-casora-arm', '');
        // The row may already carry a confirm slot that installs (update rows: tap → „Starten“). While blocked it
        // must acknowledge instead, else a tap installed without the release (owner review 05.11.2026).
        var ack = JSON.stringify(window.casoraSvc('casora_update_ki_bestaetigen', { entity_id: id }));
        var cf = row.querySelector('.hui-cf');
        if (cf) {
          cf.setAttribute('data-casora-cf-orig', cf.getAttribute('data-casora-cf') || '');
          cf.setAttribute('data-casora-cf-otxt', cf.textContent);
        } else {
          cf = document.createElement('div');
          cf.className = 'hui-cf';
          cf.setAttribute('data-casora-cf-new', '');
          row.appendChild(cf);
        }
        cf.setAttribute('data-casora-cf', ack);
        cf.textContent = 'Bestätigen';
        dim.forEach(function (d) { if (d) d.style.opacity = '0.5'; });
      } else if (!block && isB) {
        a.setAttribute('data-casora-live', a.getAttribute('data-casora-live-blocked'));
        a.removeAttribute('data-casora-live-blocked');
        setAct(a, a.getAttribute('data-casora-txt') || 'Aktualisieren', 'mdi:download');
        a.style.color = a.getAttribute('data-casora-col') || '';
        if (row.hasAttribute('data-casora-mi-blocked')) { row.setAttribute('data-casora-mi', row.getAttribute('data-casora-mi-blocked')); row.removeAttribute('data-casora-mi-blocked'); }
        row.removeAttribute('data-casora-arm');
        row.classList.remove('armed');
        var cf2 = row.querySelector('.hui-cf');
        if (cf2 && cf2.hasAttribute('data-casora-cf-orig')) {
          cf2.setAttribute('data-casora-cf', cf2.getAttribute('data-casora-cf-orig'));
          cf2.textContent = cf2.getAttribute('data-casora-cf-otxt') || cf2.textContent;
          cf2.removeAttribute('data-casora-cf-orig'); cf2.removeAttribute('data-casora-cf-otxt');
        } else if (cf2) cf2.remove();
        dim.forEach(function (d) { if (d) d.style.opacity = ''; });
      }
    });
  };
  /* Auf-/Zuklappen selbst steuern: Im Popup schluckt ein Klick-Handler
     (preventDefault) das native <details>-Toggle, mit der Maus tat sich
     nichts. Capture auf window läuft vor allem anderen; Touch über
     touchend (ohne Wischen), der Folge-Klick wird dann ignoriert. */
  var sumOf = function (ev) {
    var path = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (n && n.tagName === 'SUMMARY' && n.parentNode && n.parentNode.dataset && n.parentNode.dataset.id
          && n.closest && n.closest('.hua')) return n;
      if (n && n.classList && n.classList.contains('hua')) return null;
    }
    return null;
  };
  /* Release-Notes-Link: auch der Klick auf <a> wird im Popup verschluckt, daher selbst öffnen. */
  var linkOf = function (ev) {
    var path = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (n && n.classList && n.classList.contains('hua-link')) return n;
      if (n && n.classList && n.classList.contains('hua')) return null;
    }
    return null;
  };
  var openLink = function (a) { var u = a.getAttribute('href'); if (u && /^https?:\/\//.test(u)) window.open(u, '_blank', 'noopener'); };
  var flip = function (sm) {
    var d = sm.parentNode;
    d.open = !d.open;
    OPEN[d.dataset.id] = d.open;
  };
  var tStart = null, tFlip = 0;
  window.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches[0];
    tStart = t ? { x: t.clientX, y: t.clientY } : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    var ln = linkOf(ev);
    if (ln && tStart) {
      var t0 = ev.changedTouches && ev.changedTouches[0];
      if (t0 && (Math.abs(t0.clientX - tStart.x) > 10 || Math.abs(t0.clientY - tStart.y) > 10)) return;
      tFlip = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation();
      openLink(ln); return;
    }
    var sm = sumOf(ev); if (!sm || !tStart) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientX - tStart.x) > 10 || Math.abs(t.clientY - tStart.y) > 10)) return;
    flip(sm); tFlip = Date.now();
    if (ev.cancelable) ev.preventDefault();
    ev.stopPropagation();
  }, { capture: true, passive: false });
  window.addEventListener('click', function (ev) {
    var ln = linkOf(ev);
    if (ln) { ev.preventDefault(); ev.stopPropagation(); if (Date.now() - tFlip >= 700) openLink(ln); return; }
    var sm = sumOf(ev); if (!sm) return;
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - tFlip < 700) return;
    flip(sm);
  }, true);

  /* Logos: HACS setzt entity_picture auf brands.home-assistant.io. Integrationen,
     die dort fehlen (z. B. uix), liefern dort das Bild "icon not available",
     bringen ihr Icon aber in custom_components/<domain>/brand/ mit. HA stellt es
     unter /api/brands/integration/<domain>/icon.png bereit, nur mit Anmeldung
     (roh per <img> = 403), daher per fetchWithAuth als Blob-URL laden und im
     Popup einsetzen. Ergebnis je Domain gemerkt (false = kein lokales Icon). */
  var BR = window._casoraBrand = window._casoraBrand || {};
  var CDN = window._casoraBrandCdn = window._casoraBrandCdn || {};
  var brandFallback = function (img) {
    var ic = document.createElement('ha-icon');
    ic.setAttribute('icon', 'mdi:puzzle-outline');
    ic.setAttribute('data-casora-brand-fallback', '');
    ic.style.cssText = '--mdc-icon-size:19px;width:19px;height:19px;display:flex;'
      + 'color:var(--casora-soft-glyph-off, var(--casora-popup-ui-tertiary, rgba(255,255,255,0.42)));';
    if (img.parentNode) img.parentNode.replaceChild(ic, img);
  };
  var bytesOf = function (hass, d) {
    return hass.fetchWithAuth('/api/brands/integration/' + d + '/icon.png')
      .then(function (r) { return r.ok && /^image\//.test(r.headers.get('content-type') || '') ? r.blob() : null; })
      .then(function (blob) { return blob ? blob.arrayBuffer().then(function (buf) { return { blob: blob, buf: buf }; }) : null; })
      .catch(function () { return null; });
  };
  var phP = null;
  var placeholder = function (hass) { return phP || (phP = bytesOf(hass, 'casora_kein_markenbild')); };
  var sameBytes = function (a, b) {
    if (!a || !b || a.byteLength !== b.byteLength) return false;
    var x = new Uint8Array(a), y = new Uint8Array(b);
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  };
  // root: where to look for brand images (the open popup); without it the whole HA tree.
  var brandSweep = function (root) {
    var ha = document.querySelector('home-assistant');
    var hass = ha && ha.hass; if (!hass || !hass.fetchWithAuth) return;
    deep(root || ha.shadowRoot, 'img[src*="brands.home-assistant.io/_/"]', []).forEach(function (img) {
      var m = String(img.getAttribute('src')).match(/brands\.home-assistant\.io\/_\/([^/]+)\/(dark_)?icon/);
      if (!m) return;
      var d = m[1];
      /* Gar kein Markenbild (04.10.2026, z. B. Volkswagen Connect): neutrales Ersatzsymbol
         (Puzzleteil im Kreis) statt des Bildes „icon not available“. Erkennung: HAs
         /api/brands/integration liefert für fehlende Domains denselben Platzhalter wie für eine
         sicher unbekannte Domain (Bytevergleich); ältere HA ohne diesen Weg: die CDN-Adresse
         ohne „_“ antwortet dann mit 404 statt mit dem Platzhalter. */
      if (BR[d] === 'missing') { brandFallback(img); return; }
      if (typeof BR[d] === 'string') { img.src = BR[d]; return; }
      if (BR[d] === false) {
        if (CDN[d] === 'missing') { brandFallback(img); return; }
        if (CDN[d] !== undefined) return;
        CDN[d] = null;
        var probe = new Image();
        probe.onload = function () { CDN[d] = 'ok'; };
        probe.onerror = function () { CDN[d] = 'missing'; brandSweep(); };
        probe.src = 'https://brands.home-assistant.io/' + d + '/icon.png';
        return;
      }
      if (BR[d] !== undefined) return;
      BR[d] = null;
      Promise.all([bytesOf(hass, d), placeholder(hass)]).then(function (x) {
        var b = x[0], ph = x[1];
        if (b && ph && sameBytes(b.buf, ph.buf)) BR[d] = 'missing';
        else BR[d] = b ? URL.createObjectURL(b.blob) : false;
        // Other callers skip a domain while its fetch runs, so the finished fetch fixes the whole tree.
        brandSweep();
      }).catch(function () { BR[d] = false; brandSweep(); });
    });
  };
  window._casoraBrandSweep = brandSweep;
  /* Bei jedem Popup-Öffnen nachfassen (auch ohne anstehende Updates, dann gibt es keinen KI-Check). */
  var wrapOpen = function () {
    var P = window.casoraPopup;
    if (!P || !P.open) return false;
    if (P._hbWrapped) return true;
    var o = P.open;
    P.open = function () {
      var r = o.apply(this, arguments);
      // Searched from the popup; one that closed meanwhile has no brand images left to fix.
      [300, 1000, 2500, 5000].forEach(function (t) { setTimeout(function () { var s = window.casoraPopup.surface; if (s) brandSweep(s); }, t); });
      return r;
    };
    P._hbWrapped = true;
    return true;
  };
  if (!wrapOpen()) { var nW = 0, ivW = setInterval(function () { if (wrapOpen() || ++nW > 240) clearInterval(ivW); }, 250); }
  window._casoraUpdAiSweep = function () {
    [0, 250, 800, 2000].forEach(function (t) { setTimeout(sweep, t); });
    /* Der Verlauf lädt asynchron nach, deshalb länger nachfassen. */
    [0, 300, 1000, 2500, 5000].forEach(function (t) { setTimeout(brandSweep, t); });
  };

  window._casoraUpdAi = function (states, h) {
    h = h || {};
    var INK = h.INK || 'var(--casora-popup-tiles-text-primary, #fff)';
    var INK3 = h.INK3 || 'var(--casora-popup-ui-tertiary, rgba(255,255,255,0.42))';
    var ids = Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0 && states[id].state === 'on'; });
    if (!ids.length || window._casoraUpdAiOff(states)) return '';
    var s = states[SENSOR];
    var list = (s && s.attributes && s.attributes.analysen) || [];
    var byId = {};
    list.forEach(function (it) { if (it && it.id) byId[it.id] = it; });

    var items = ids.map(function (id) {
      var a = states[id].attributes || {};
      var it = byId[id];
      if (it && String(it.to) !== String(a.latest_version)) it = null;
      var key = !it ? 'none' : it.status === 'running' ? 'running' : it.status === 'error' ? 'error' : (LV[it.level] ? it.level : 'unknown');
      return { id: id, it: it, key: key, name: h.nameOf ? h.nameOf(id) : ((window.casoraEntityName ? window.casoraEntityName.of(null, id, a.friendly_name) : a.friendly_name) || id) };
    }).sort(function (x, y) { return (RANK[x.key] - RANK[y.key]) || x.name.localeCompare(y.name); });

    window._casoraUpdAiSweep();
    var nBad = items.filter(function (x) { return x.key === 'breaking' && !(x.it && x.it.ack); }).length;
    var nAct = items.filter(function (x) { return x.key === 'action' && !(x.it && x.it.ack); }).length;

    var css = '<style>'
      + '.hua details{border-top:1px solid var(--casora-popup-divider, rgba(255,255,255,0.08));}'
      + '.hua details:first-of-type{border-top:none;}'
      + '.hua summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:12px;min-height:52px;'
      +   'padding:8px var(--casora-popup-row-pad-x, 16px);-webkit-tap-highlight-color:transparent;}'
      + '.hua summary::-webkit-details-marker{display:none;}'
      + '@media (hover:hover){.hua summary:hover{background:var(--casora-popup-row-hover, rgba(255,255,255,0.045));}}'
      + '.hua .nm{font-size:var(--casora-popup-row-label-size, 17px);font-weight:var(--casora-popup-row-label-weight, 400);letter-spacing:-0.01em;color:' + INK + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '.hua .hl{font-size:var(--casora-popup-sub-size, 13px);color:' + INK3 + ';margin-top:1px;white-space:normal;overflow-wrap:anywhere;line-height:1.3;}'
      + '.hua .pl{flex:none;font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;white-space:nowrap;}'
      + '.hua .cv{flex:none;opacity:.35;transition:transform .2s;}'
      + '.hua details[open] .cv{transform:rotate(180deg);}'
      + '.hua .bd{padding:0 var(--casora-popup-row-pad-x, 16px) 14px calc(var(--casora-popup-row-pad-x, 16px) + 44px);'
      +   'font-size:13.5px;line-height:1.45;color:' + INK + ';white-space:normal;overflow-wrap:anywhere;}'
      + '.hua .lb{font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + INK + ';margin:10px 0 3px;}'
      + '.hua ul{margin:0;padding-left:18px;} .hua li{margin:2px 0;}'
      + '.hua .ft{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;font-size:12.5px;color:' + INK3 + ';}'
      + '.hua .ft a{color:var(--casora-color-teal, #00C3D0);text-decoration:none;}'
      + '.hua .ak{margin-top:14px;cursor:pointer;text-align:center;font-size:15px;font-weight:600;color:#000;'
      +   'background:var(--casora-color-teal, #00C3D0);padding:11px 14px;border-radius:14px;}'
      + '.hua .hn{margin-top:12px;font-size:13px;font-weight:600;color:var(--casora-popup-ui-warn, #FF9F0A);}'
      + '.hua .ok{margin-top:12px;font-size:13px;font-weight:600;color:var(--casora-popup-ui-good, #30D158);}'
      + '.hua .bt{margin-left:auto;cursor:pointer;font-size:13px;font-weight:600;color:var(--casora-color-teal, #00C3D0);'
      +   'background:rgba(0,195,208,0.14);padding:6px 12px;border-radius:999px;}'
      + '</style>';

    var lead = function (id, key) {
      var pic = h.logoOf ? h.logoOf(id) : null;
      // Logo in der Form der übrigen Symbole und randfüllend wie in den Update-Listen (14.10.2026).
      var lr = 'var(--casora-soft-icon-radius, 9px)';
      return '<div style="width:32px;height:32px;flex:none;display:grid;place-items:center;border-radius:' + lr + ';overflow:hidden;">'
        + (pic ? '<img src="' + esc(pic) + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:' + lr + ';background:#fff;filter:var(--casora-logo-filter, none);display:block;">'
               : '<ha-icon icon="' + LV[key].i + '" style="--mdc-icon-size:22px;color:' + LV[key].c + ';"></ha-icon>')
        + '</div>';
    };
    var svc = function (id, script) {
      return ' data-casora-svc="' + esc(JSON.stringify(window.casoraSvc(script || 'casora_update_ki_pruefen', { entity_id: id }))) + '"';
    };

    var rows = items.map(function (x) {
      var it = x.it || {}, L = LV[x.key];
      var sub = x.key === 'none' ? 'Noch nicht geprüft'
        : x.key === 'running' ? (window._casoraAiWait ? window._casoraAiWait('Claude liest die Release-Notes …', s) : 'Claude liest die Release-Notes …')
        : x.key === 'error' ? (it.error || 'Prüfung fehlgeschlagen')
        : (it.headline || '');
      if ((x.key === 'breaking' || x.key === 'action') && !it.ack) sub = (sub ? sub + ' · ' : '') + 'Update gesperrt';
      var pill = '<span class="pl" style="color:' + L.c + ';background:color-mix(in srgb, ' + L.c + ' 16%, transparent);">' + L.t + '</span>';
      var body = '';
      if (it.summary) body += '<div>' + esc(it.summary) + '</div>';
      if (it.affects && it.affects.length) body += '<div class="lb">Betrifft bei dir</div><ul>' + it.affects.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
      if (it.todo && it.todo.length) body += '<div class="lb">Zu tun</div><ul>' + it.todo.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
      var src = it.source && /^https?:\/\//.test(it.source) ? '<a class="hua-link" href="' + esc(it.source) + '" target="_blank" rel="noopener">Release-Notes</a>' : '';
      // The time is an element of its own: as bare text after the link it was „ · geprüft vor 3 Std.“, and a text that
      // starts with the separator matches no phrase (#175).
      var when = it.checked && x.key !== 'none' ? '<span>' + esc((x.key === 'running' ? 'läuft seit ' : 'geprüft ') + ago(it.checked)) + '</span>' : '';
      var needAck = (x.key === 'breaking' || x.key === 'action');
      if (needAck && !it.ack) {
        body += '<div class="hn">Zum Freigeben oben in der Update-Zeile auf „Freigeben“ tippen und bestätigen.</div>';
      } else if (needAck && it.ack) {
        body += '<div class="ok">✓ Freigegeben' + (it.ack_at ? ' ' + esc(ago(it.ack_at)) : '') + '</div>';
      }
      body += '<div class="ft">' + [src, when].filter(Boolean).join(' · ')
        + (x.key !== 'running' ? '<span class="bt"' + svc(x.id) + '>' + (x.key === 'none' ? 'Jetzt prüfen' : 'Neu prüfen') + '</span>' : '')
        + '</div>';
      /* Standard zugeklappt (Wunsch); aufgeklappt bleibt, was man
         selbst geöffnet hat. */
      var isOpen = !!OPEN[x.id];
      return '<details data-id="' + esc(x.id) + '"' + (isOpen ? ' open' : '')
        + '>'
        + '<summary>' + lead(x.id, x.key)
        + '<div style="flex:1;min-width:0;"><div class="nm">' + esc(x.name) + '</div>'
        + (sub ? '<div class="hl">' + esc(sub) + '</div>' : '') + '</div>'
        + pill + '<ha-icon class="cv" icon="mdi:chevron-down" style="--mdc-icon-size:20px;color:' + INK + ';"></ha-icon>'
        + '</summary><div class="bd">' + body + '</div></details>';
    }).join('');

    var cap = nBad ? nBad + (nBad === 1 ? ' Breaking Change betrifft dich' : ' Breaking Changes betreffen dich')
      : nAct ? (nAct === 1 ? '1 Update braucht Aufmerksamkeit' : nAct + ' Updates brauchen Aufmerksamkeit')
      : null;
    /* KI-Symbol wie bei Pflanzen-Doktor/Energie-Coach/Rad-Check (mdi:creation, 16px, Teal). headOut setzt t ungeescaped ein. */
    var kiLbl = '<span style="display:var(--casora-upd-ai-head-display, inline-flex);align-items:center;gap:6px;">'
      + '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 16px;width:16px;height:16px;margin:var(--casora-upd-ai-glyph-my, 0px) 0;">'
      + '<ha-icon icon="mdi:creation" style="--mdc-icon-size:16px;width:16px;height:16px;display:flex;align-items:center;justify-content:center;line-height:0;color:var(--casora-color-teal, #00C3D0);"></ha-icon></span>'
      + '<span>KI-Check</span></span>';
    /* Popup-Standard (24.09.2026): Überschrift außen (Sheet) bzw. in der Karte (Info), per --casora-lbl-out/-in umgeschaltet. */
    var headOut = '<div style="display:var(--casora-lbl-out, block);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + INK + ');padding:var(--casora-upd-ai-head-pad, 2px 4px 10px);">' + kiLbl + '</div>';  /* +2/+2 = Innenabstand des „Alle aktualisieren“-Buttons links, sonst sitzt rechts 4 px höher; Weich unter „Mehr“: --casora-upd-ai-head-pad/-glyph-my, damit „KI-Check“ wie „System“ sitzt */
    /* Weich (04.10.2026): Überschrift exakt wie UI.label (System, Zuletzt aktualisiert …) – gleiche
       Schrift, Höhe und Abstände, das Funkel-Symbol macht die Zeile nicht höher. Sonst stand
       „KI-Check“ einige Pixel tiefer als die Überschrift der Nachbarspalte. Zeilen: Name wie alle
       Weich-Zeilen (14,5 px fett), Unterzeile 12,5 px in Zweitfarbe. */
    var soft = !!(window._casoraUI && window._casoraUI.soft && window._casoraUI.soft());
    if (soft) {
      headOut = '<div class="hui-slbl" style="font-family:var(--primary-font-family, system-ui);display:var(--casora-lbl-out, flex);align-items:center;gap:6px;margin:0 6px 10px;">'
        + '<ha-icon icon="mdi:creation" style="--mdc-icon-size:14px;width:14px;height:14px;margin:-2px 0;flex:none;display:flex;color:var(--casora-color-teal, #00C3D0);"></ha-icon>'
        + '<div style="font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));">KI-Check</div></div>';
      css += '<style>.hua .nm{font-size:14.5px;font-weight:700;letter-spacing:-0.01em;line-height:1.3;}'
        + '.hua .hl{font-size:12.5px;font-weight:500;line-height:1.3;color:var(--casora-soft-sub, ' + INK3 + ');}</style>';
    }
    var head = '<div style="display:var(--casora-lbl-in, none);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + INK + ');padding:var(--casora-popup-row-pad-y, 8px) var(--casora-popup-row-pad-x, 16px) 10px;">' + kiLbl + '</div>';
    return headOut + css
      + '<div class="hua" style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
      + 'overflow:hidden;box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
      + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);font-family:var(--primary-font-family, system-ui);text-align:left;">'
      + head
      + (cap ? '<div style="padding:12px var(--casora-popup-row-pad-x, 16px) 4px;font-size:13px;font-weight:600;color:'
          + (nBad ? LV.breaking.c : LV.action.c) + ';">' + esc(cap) + '</div>' : '')
      + rows + '</div>';
  };
})();

// ── Fußbodenheizung-Popup (23.09.2026) ───────────────────────────────────────
// Template casora_popup_fbh (über casora_thermostat gelegt) ruft nur
// window._casoraFbhPopup(entity, variables, states, hass) auf, die Logik bleibt
// hier update-sicher. Zwei Modi:
//  - Gruppe (climate mit member_entities bzw. entity_id, siehe casoraClimateMembers):
//    Haus-Temperatur, Verlauf, Modus mit Bestätigung, Räume + Heizkörper getrennt.
//    Keine gemeinsame Zieltemperatur (1.3): Räume werden meist unterschiedlich
//    eingestellt – Tipp auf einen Raum öffnet das Raum-Popup mit Stepper und Balken.
//  - Einzelraum (Bosch Room Climate) bzw. Heizkörper (Zigbee-TRV): Ist/Soll,
//    Verlauf, Stepper + Balken, Modus, Details (Anforderung, Absenkung,
//    Kindersicherung bzw. Akku/Ventil/Fenster/Boost).
(function () {
  if (window._casoraFbh) return;
  var F = window._casoraFbh = {};

  var num = function (v) { var n = parseFloat(v); return isNaN(n) ? null : n; };
  var ok = function (s) { return s && s.state !== 'unknown' && s.state !== 'unavailable'; };
  /* Zahl aus einem Zustand oder null – auch bei Text wie „none“ (sonst würfe fmt(null)). */
  var nv = function (s) { return s && ok(s) ? num(s.state) : null; };
  var fmt = function (n) { return n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
  /* Temperatur-Einheit von Home Assistant (°C/°F) – die Werte kommen schon darin (06.10.2026). */
  var TU = function () {
    var ha = document.querySelector('home-assistant'), us = ha && ha.hass && ha.hass.config && ha.hass.config.unit_system;
    return (us && us.temperature) || '°C';
  };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var MODES = { off: 'Aus', heat: 'Heizen', auto: 'Automatik' };
  var ORDER = ['off', 'heat', 'auto'];

  /* Klima-Gruppe erkennen (1.3): member_entities (Template-Climate, climate_group) oder entity_id
     (HA-Gruppen-Stil). Liefert die vorhandenen climate-Mitglieder, sonst [] (Einzel-Thermostat). */
  window.casoraClimateMembers = function (e, states) {
    var a = (e && e.attributes) || {};
    var list = Array.isArray(a.member_entities) ? a.member_entities : Array.isArray(a.entity_id) ? a.entity_id : [];
    return list.filter(function (m) { return typeof m === 'string' && m.indexOf('climate.') === 0 && m !== e.entity_id && (!states || states[m]); });
  };
  /* Statuszeile einer Gruppe im Kopf: „2 heizen · 21–23°“ – wer heizt bzw. an ist, dazu die
     Spanne der Zieltemperaturen der eingeschalteten Räume (statt einer gemeinsamen Zieltemperatur). */
  var short = function (n) { return n % 1 ? fmt(n) : String(Math.round(n)); };
  window.casoraClimateGroupLine = function (ids, states, isHeating) {
    var on = (ids || []).filter(function (m) { var s = states[m]; return s && s.state !== 'off' && s.state !== 'unavailable' && s.state !== 'unknown'; });
    if (!on.length) return 'Alle Räume aus';
    var heat = on.filter(function (m) { if (isHeating) return isHeating(m);
      var x = window.casoraClimateActive ? window.casoraClimateActive(states[m]) : {}; return !!(x && x.heating); });
    var head = heat.length ? (heat.length === 1 ? '1 heizt' : heat.length + ' heizen')
      : on.length === ids.length ? 'Alle an' : on.length + ' von ' + ids.length + ' an';
    var ts = on.map(function (m) { return num(states[m].attributes.temperature); }).filter(function (t) { return t != null; });
    if (!ts.length) return head;
    var lo = Math.min.apply(null, ts), hi = Math.max.apply(null, ts);
    return head + ' · ' + (lo === hi ? short(lo) : short(lo) + '–' + short(hi)) + '°';
  };

  /* Geräte-Geschwister: Bosch Room Climate (call_for_heat …) über translation_keys, das
     Wandthermostat als eigenes Gerät im selben Bereich (child_lock, Temperatur, Feuchte). */
  F.info = function (id, states, hass) {
    var reg = (hass && hass.entities) || {};
    var dev = reg[id] && reg[id].device_id;
    var sib = dev ? Object.keys(reg).filter(function (e) { return reg[e].device_id === dev && e !== id && states[e]; }) : [];
    var pick = function (re) { for (var i = 0; i < sib.length; i++) if (re.test(sib[i])) return sib[i]; return null; };
    var o = { id: id, trv: !!pick(/_valve_adapt_status$|_pi_heating_demand$/) };
    var cfh = pick(/_roomclimatecontrol_call_for_heat$/);
    /* Casora: Bosch-Raumklima über translation_keys (sprachunabhängig); das
       Wandthermostat ist ein eigenes Gerät im selben Bereich mit child_lock. */
    var CD = window.casoraDevice;
    if (CD && hass && dev) {
      var K = CD.map(hass, id, {
        cfh: { keys: ['call_for_heat'], domain: 'binary_sensor' }, next: { keys: ['next_setpoint_temperature'], domain: 'sensor' },
        dip: { keys: ['temperature_drop_enabled'], domain: 'switch' }, dipVal: { keys: ['temperature_drop_value'], domain: 'number' },
        override: { keys: ['schedule_override_active'], domain: 'binary_sensor' }, pause: { keys: ['summer_mode'], domain: 'binary_sensor' },
        air: { keys: ['ventilation_mode'], domain: 'binary_sensor' } });
      if (K.cfh) {
        cfh = K.cfh;
        ['next', 'dip', 'dipVal', 'override', 'pause', 'air'].forEach(function (k) { if (K[k]) o['_k_' + k] = K[k]; });
        var D = hass.devices || {}, me = D[dev] || {};
        var wall = me.area_id ? Object.keys(D).filter(function (d) {
          if (d === dev || D[d].area_id !== me.area_id || D[d].manufacturer !== me.manufacturer) return false;
          var mine = Object.keys(reg).filter(function (e) { return reg[e].device_id === d; });
          return mine.some(function (e) { return reg[e].translation_key === 'child_lock'; })
            && mine.some(function (e) { return e.indexOf('sensor.') === 0 && states[e] && states[e].attributes.device_class === 'temperature'; });
        })[0] : null;
        if (wall) {
          var W = CD.map(hass, Object.keys(reg).filter(function (e) { return reg[e].device_id === wall; })[0],
            { lock: { keys: ['child_lock'], domain: 'switch' }, temp: { dc: 'temperature', domain: 'sensor' }, hum: { dc: 'humidity', domain: 'sensor' } });
          o._wall = W;
        }
      }
    }
    o.cfh = cfh;
    ['next', 'dip', 'dipVal', 'override', 'pause', 'air'].forEach(function (k) { if (o['_k_' + k]) o[k] = o['_k_' + k]; delete o['_k_' + k]; });
    if (o._wall) { ['lock', 'temp', 'hum'].forEach(function (k) { if (o._wall[k] && states[o._wall[k]]) o[k] = o._wall[k]; }); delete o._wall; }
    if (o.trv) {
      o.temp = pick(/_local_temperature$/);
      o.lock = pick(/_child_lock$/);
      o.bat = pick(/_battery$/);
      o.batLow = pick(/_battery_low$/);
      o.valve = pick(/_valve_adapt_status$/);
      o.err = pick(/_error_state$/);
      o.win = pick(/_window_detection$/);
      o.boost = pick(/_boost_heating$/);
      o.opMode = pick(/_operating_mode$/);
      o.demand = pick(/_pi_heating_demand$/);
    }
    var fn = (states[id] && states[id].attributes.friendly_name) || id;
    // HA 2026.11+: a user-given entity name carries the device's name in front („Flur Fußbodenheizung Flur“). When the
    // friendly name is exactly „<device> <own name>“, the row takes the own name (docs/ha-annahmen.md, FriendlyName).
    // Any such name, not only a doubled one as casoraEntityName shows it: the row names the room, the kind word goes below.
    var own = window.casoraEntityName ? window.casoraEntityName.own(hass, id, fn) : '';
    if (own) fn = own;
    o.name = String(fn).replace(/^(Fu(ß|ss)bodenheizung|Room Climate)\s*/i, '').trim() || fn;
    return o;
  };
  F.curTemp = function (o, states) {
    var s = o.temp && states[o.temp];
    var v = s && ok(s) ? num(s.state) : null;
    // No sensor of its own: the room's reading, as its Klima badge shows it (review 2, E09).
    if (v == null && !o.temp && window.casoraRoomTempOf) v = window.casoraRoomTempOf(o.id, states);
    return v != null ? v : num(states[o.id] && states[o.id].attributes.current_temperature);
  };
  F.heating = function (o, states) {
    var e = states[o.id]; if (!e) return false;
    if (o.cfh && states[o.cfh] && states[o.cfh].state === 'on') return true;
    var a = window.casoraClimateActive ? window.casoraClimateActive(e) : {};
    return !!(a && a.heating);
  };
  /* Same words as the thermostat tile: Heizt/Kühlt auf, "Bereit" at the target ("An" next to a number said
     nothing, "Ziel 22°" repeated the stage); with a range heating aims at its lower and cooling at its upper bound. */
  F.status = function (o, states) {
    var e = states[o.id]; if (!e) return '—';
    var at = e.attributes || {}, t = num(at.temperature), lo = num(at.target_temp_low), hi = num(at.target_temp_high);
    var deg = function (n) { return n != null ? fmt(n) + ' ' + TU() : null; };
    var tt = deg(t) || (lo != null && hi != null ? fmt(lo) + '–' + fmt(hi) + ' ' + TU() : null);
    var a = window.casoraClimateActive ? window.casoraClimateActive(e) || {} : {};
    if (e.state === 'unavailable') return 'Offline';
    if (e.state === 'off') return 'Aus';
    if (a.cooling) { var c = deg(t != null ? t : hi); return c ? 'Kühlt auf ' + c : 'Kühlt'; }
    if (F.heating(o, states)) { var h = deg(t != null ? t : lo); return h ? 'Heizt auf ' + h : 'Heizt'; }
    if (e.state === 'auto' || e.state === 'heat_cool') return tt ? 'Automatik · ' + tt : 'Automatik';
    // At the target the tile's word „Bereit“; the target stands on the stage (V5, owner 14.11.2026).
    if (e.state === 'heat' || e.state === 'cool') return 'Bereit';
    if (e.state === 'dry') return 'Entfeuchten';
    if (e.state === 'fan_only') return 'Nur Lüfter';
    return tt ? 'Bereit · ' + tt : 'Bereit';
  };

  var plate = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
    + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
    + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);';

  /* Zieltemperatur: Stepper (−/+) und optional der ziehbare Balken aus dem Thermostat-Popup.
     Mehrere Ziele (Haus): Knöpfe und Balken stellen alle in einem Aufruf ein. */
  F.stepper = function (targets, value, a, label, withBar) {
    var UI = window._casoraUI, T = UI.tokens;
    var step = num(a.target_temp_step) || 0.5;
    var F_ = TU() === '°F', lo = num(a.min_temp) != null ? num(a.min_temp) : (F_ ? 41 : 5), hi = num(a.max_temp) != null ? num(a.max_temp) : (F_ ? 86 : 30);
    var tgt = { entity_id: targets.length === 1 ? targets[0] : targets };
    /* Schnelles Tippen (14.10.2026): −/+ zählen sofort lokal weiter, set_temperature geht erst
       nach kurzer Pause raus. Bis HA den neuen Wert meldet, zeigt jedes Neuzeichnen den lokalen Wert. */
    var pd = (window._casoraStepPend || {})[JSON.stringify(tgt.entity_id)];
    if (pd && Date.now() - pd.t < 5000 && !(pd.sent && Math.abs(value - pd.v) < 1e-6)) value = pd.v;
    var btn = function (svg, d, dis) {
      return '<div class="fb-st-b' + (dis ? ' dis' : '') + '"'
        + ' data-fb-step="' + esc(JSON.stringify({ id: tgt.entity_id, d: d, v: value, lo: lo, hi: hi, st: step })) + '"'
        + '>' + svg + '</div>';
    };
    var out = '<style>'
      + '.fb-st{display:flex;align-items:center;justify-content:space-between;gap:12px;font-family:' + T.font + ';' + plate + 'padding:12px;}'
      + '.fb-st-b{width:52px;height:52px;flex:none;border-radius:999px;display:grid;place-items:center;cursor:pointer;line-height:0;color:' + T.ink + ';touch-action:manipulation;'
      +   'background:var(--casora-popup-seg-fill, rgba(255,255,255,0.16));transition:background-color .16s ease,transform .12s ease;user-select:none;-webkit-user-select:none;}'
      + '.fb-st-b.dis{opacity:.3;cursor:default;}.fb-st-b svg{pointer-events:none;}'
      /* Antippen sichtbar wie beim Licht-Popup (Helligkeit ±). */
      + '.fb-st-b:not(.dis):active{transform:scale(var(--casora-press-scale,.97));}'
      + '@media (hover:hover){.fb-st-b:not(.dis):hover{background:var(--casora-popup-seg-fill-hover, rgba(255,255,255,0.24));}}'
      + '.fb-st-v{text-align:center;pointer-events:none;}'
      + '.fb-st-v .l{font-size:13px;color:' + T.ink2 + ';}'
      + '.fb-st-v .n{font-size:30px;font-weight:500;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;color:' + T.ink + ';}'
      + '.fb-st-v .n span{font-size:16px;font-weight:400;color:' + T.ink2 + ';}'
      /* Weich: Sand-Pille, runde Knöpfe in Steuerfläche, Etikett in Großbuchstaben. */
      + (window._casoraHH && window._casoraHH.on() ? '.fb-st{padding:10px;border-radius:var(--casora-popup-row-radius, 24px);}'
        + '.fb-st-b{background:var(--casora-soft-control-fill, rgba(140,115,90,0.10));}'
        + '@media (hover:hover){.fb-st-b:not(.dis):hover{background:var(--casora-soft-row-hover, rgba(140,115,90,0.11));}}'
        + '.fb-st-v .l{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--casora-soft-label, ' + T.ink2 + ');}'
        + '.fb-st-v .n{font-weight:700;}' : '')
      + '</style><div class="fb-st">'
      + btn('<svg width="20" height="20" viewBox="0 0 20 20" style="display:block"><path d="M4 10H16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', -step, value <= lo)
      + '<div class="fb-st-v"><div class="l">' + esc(label) + '</div><div class="n">' + esc(fmt(value)) + '<span> ' + esc(TU()) + '</span></div></div>'
      + btn('<svg width="20" height="20" viewBox="0 0 20 20" style="display:block"><path d="M4 10H16M10 4V16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', step, value >= hi)
      + '</div>';
    if (withBar) out += F.bar(tgt.entity_id, value, lo, hi, step);
    return out;
  };
  /* The draggable target bar on its own (stepper above, Popup v3 stage S2 below −/+). */
  F.bar = function (eid, value, lo, hi, step) {
    var T = window._casoraUI.tokens;
    var k = ((value - lo) / (hi - lo) * 100).toFixed(1);
    return '<style>'
        + '.fb-tb{margin-top:6px;padding:14px 4px 4px;cursor:pointer;touch-action:none;}'
        + '.fb-tb-t{position:relative;height:8px;border-radius:999px;pointer-events:none;'
        +   'background:var(--casora-temp-gradient, linear-gradient(90deg,#0A84FF 0%,#64D2FF 30%,#FF9F0A 65%,#FF453A 100%));}'
        + '.fb-tb-k{position:absolute;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:999px;background:#fff;'
        +   'box-shadow:0 1px 4px rgba(0,0,0,.45);transition:left .15s ease;}'
        + '.fb-tb-s{display:flex;justify-content:space-between;font-size:12px;color:' + T.ink3 + ';margin-top:6px;font-variant-numeric:tabular-nums;}'
        + '</style>'
        + '<div class="fb-tb" data-fb-bar="' + esc(JSON.stringify({ lo: lo, hi: hi, st: step, id: eid })) + '">'
        + '<div class="fb-tb-t"><div class="fb-tb-k" style="left:' + esc(k) + '%"></div></div>'
        + '<div class="fb-tb-s"><span>' + esc(fmt(lo)) + ' ' + esc(TU()) + '</span><span>' + esc(fmt(hi)) + ' ' + esc(TU()) + '</span></div></div>';
  };
  /* Popup v3 „Bühne“ (popup-richtlinien-v3.md §4 S2, §4.4): one room – the target as the stage with the same −/+
     (data-fb-step, quick taps count, one set_temperature after the pause) and the same bar; the modes as quick tiles.
     The template gives variant 'v3' (the content is built before the frame takes it, so this follows the same rule:
     Soft, no localStorage casora_popup_variant other than 'v3'). The whole house (F.houseStage): stage S2 with the
     shared target „Ziel aller Räume“ (§4.4), − / + move every room's target by one step. */
  /* Single thermostat popup v3 (owner, 01.11.2026): the temperature history under the dial, as the floor heating room
     has it – the room sensor set on the tile, else the thermostat's own reading (current_temperature). Returns the
     chart plate ('' without a reading); the slot is filled by _hpChartInit once the popup is open. */
  window._casoraThermoChart = function (id, sensor, states) {
    var st = states && states[id];
    if (!st || typeof window._hpChartCfg !== 'function' || !(window._casoraHH && window._casoraHH.on())) return '';
    /* Without a sensor on the tile: the room's sensor whose reading dial and tile show as „Jetzt“
       (casoraThermoHistoryOf, as F.curTemp) – the Verlauf drew the thermostat's own current_temperature under
       „Jetzt 21,4 °C“ and read 21,0. */
    var src = window.casoraThermoHistoryOf ? window.casoraThermoHistoryOf(id, sensor || null, states) : null;
    var key = src ? src.entity : sensor && states[sensor] ? sensor : id;
    if (key === id && num((st.attributes || {}).current_temperature) == null) return '';
    var cfg = window._hpChartCfg(key, 'Temperatur', '24h', 'c2', 120);
    if (key === id) { cfg.series[0].attribute = 'current_temperature'; cfg.series[0].unit = TU(); }
    if (window._hpSmooth) window._hpSmooth(key);
    if (typeof window._hpChartInit === 'function') window._hpChartInit(key);
    return window._casoraHH.chart(window._hpChartTitle(key), plate);
  };
  F.v3 = function () {
    if (!(window._casoraHH && window._casoraHH.on() && window._casoraUI && window._casoraUI.stage)) return false;
    try { var v = localStorage.getItem('casora_popup_variant'); return !v || v === 'v3'; } catch (e) { return true; }
  };
  F.stage = function (c, states) {
    var UI = window._casoraUI, e = states[c.id], a = e.attributes || {};
    var step = num(a.target_temp_step) || 0.5;
    var F_ = TU() === '°F', lo = num(a.min_temp) != null ? num(a.min_temp) : (F_ ? 41 : 5), hi = num(a.max_temp) != null ? num(a.max_temp) : (F_ ? 86 : 30);
    var tv = num(a.temperature);
    var pd = (window._casoraStepPend || {})[JSON.stringify(c.id)];
    if (tv != null && pd && Date.now() - pd.t < 5000 && !(pd.sent && Math.abs(tv - pd.v) < 1e-6)) tv = pd.v;
    var cur = F.curTemp(c, states);
    var foot = cur != null ? 'Jetzt ' + fmt(cur) + ' ' + TU() : null;
    var live = e.state !== 'off' && e.state !== 'unavailable' && tv != null;
    // Dial (richtlinien §4.8): the ring is the target from blue to red, the dot the room temperature, the modes are moons.
    var dl = { min: lo, max: hi, step: step, heat: true, current: cur,
      moons: function () { return F.quick(c.id, states, c.group); } };
    if (!live) return UI.stage('value', Object.assign(dl, { caption: 'Zieltemperatur', value: tv != null ? tv : '–', unit: tv != null ? TU() : '',
      state: e.state === 'unavailable' ? 'na' : 'off', foot: foot }));
    var b = function (d, dis) { return { dis: dis, attrs: { 'data-fb-step': JSON.stringify({ id: c.id, d: d, v: tv, lo: lo, hi: hi, st: step }) } }; };
    return UI.stage('value', Object.assign(dl, { caption: F.heating(c, states) ? 'Heizt auf' : 'Zieltemperatur', value: tv, unit: TU(), valCls: 'fb-st-v',
      dialSvc: { domain: 'climate', service: 'set_temperature', field: 'temperature', target: { entity_id: c.id } },
      minus: b(-step, tv <= lo), plus: b(step, tv >= hi), foot: foot }));
  };
  F.quick = function (id, states, confirmOn, members) {
    var UI = window._casoraUI;
    var e = states[id]; if (!e || e.state === 'unavailable') return '';
    // A group's mode moon is chosen only when the mode holds for every room (review 2, DD-07).
    var isOn = function (m) {
      if (!members || !members.length) return e.state === m;
      return members.every(function (x) { return states[x] && states[x].state === m; });
    };
    var list = (e.attributes.hvac_modes || []).map(String).filter(function (m) { return MODES[m]; })
      .sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); });
    if (list.length < 2) return '';
    var ICON = { off: 'mdi:power', heat: 'mdi:heating-coil', auto: 'mdi:calendar-clock' };
    return UI.quick(list.map(function (m) {
      return { icon: ICON[m], text: MODES[m], active: isOn(m),
        svc: { domain: 'climate', service: 'set_hvac_mode', data: { hvac_mode: m }, target: { entity_id: id } },
        // The whole house switches every room: turning it on asks first (as the mode list of variant B did).
        confirm: confirmOn && m !== 'off' && !isOn(m) ? 'Einschalten' : null };
    }), 'Modus');
  };
  /* Popup v3, the whole house (§4.7 fallback rule S7): there is no shared target since 1.3, so the stage is the house
     average (house sensor, else the rooms' mean) – the rooms are set one by one from the list. */
  F.houseStage = function (c, states) {
    var UI = window._casoraUI;
    var v = c.houseTemp && states[c.houseTemp] && ok(states[c.houseTemp]) ? num(states[c.houseTemp].state) : null;
    if (v == null) {
      var temps = c.rooms.map(function (r) { return F.curTemp(r, states); }).filter(function (t) { return t != null && !isNaN(t); });
      if (temps.length) v = Math.round(temps.reduce(function (a, b) { return a + b; }, 0) / temps.length * 10) / 10;
    }
    var all = c.rooms.concat(c.trvs).filter(function (r) { return states[r.id]; });
    var e = states[c.id];
    var ids = all.map(function (r) { return r.id; });
    var moons = function () { return F.quick(c.id, states, c.group, ids); };
    // §4.4 (review 2, DD-07): the stage is the shared target of the rooms that heat or follow a plan – one target
    // „Ziel aller Räume“, different targets their mean with „Ø“; − / + move every target by one step.
    var on = all.filter(function (r) { var rs = states[r.id]; return rs.state !== 'off' && rs.state !== 'unavailable' && num(rs.attributes.temperature) != null; });
    var a0 = (states[(on[0] || all[0] || {}).id] || e || {}).attributes || {};
    var step = num(a0.target_temp_step) || 0.5;
    var F_ = TU() === '°F', lo = num(a0.min_temp) != null ? num(a0.min_temp) : (F_ ? 41 : 5), hi = num(a0.max_temp) != null ? num(a0.max_temp) : (F_ ? 86 : 30);
    var foot = v != null ? 'Jetzt Ø ' + fmt(v) + ' ' + TU() : null;
    var dl = { min: lo, max: hi, step: step, heat: true, current: v, label: 'Ziel aller Räume', moons: moons };
    if (!on.length) {
      return UI.stage('value', Object.assign(dl, { value: null, unit: '', state: e && e.state === 'unavailable' ? 'na' : 'off', foot: foot }));
    }
    var tg = {};
    on.forEach(function (r) { tg[r.id] = num(states[r.id].attributes.temperature); });
    var vals = on.map(function (r) { return tg[r.id]; });
    var same = vals.every(function (x) { return Math.abs(x - vals[0]) < 1e-6; });
    var base = same ? vals[0] : Math.round(vals.reduce(function (x, y) { return x + y; }, 0) / vals.length / step) * step;
    base = Math.round(base * 100) / 100;
    var key = on.map(function (r) { return r.id; }).sort();
    var shown = base;
    var pd = (window._casoraStepPend || {})[JSON.stringify(key)];
    if (pd && Date.now() - pd.t < 5000) shown = pd.v;
    var b = function (d, dis) {
      return { dis: dis, attrs: { 'data-fb-step': JSON.stringify({ id: key, d: d, v: shown, base: base, tg: tg, lo: lo, hi: hi, st: step }) } };
    };
    // Final review 01.11.2026: the knob turns like a single room – on release every room that is on takes the chosen
    // target (one call for all; rooms that are off stay off). The caption one line: the head already counts the rooms.
    return UI.stage('value', Object.assign(dl, { caption: same ? 'Ziel aller' : 'Ø Ziel', value: shown, unit: TU(), valCls: 'fb-st-v',
      dialSvc: { domain: 'climate', service: 'set_temperature', field: 'temperature', data: { temperature: shown }, target: { entity_id: on.map(function (r) { return r.id; }) } },
      minus: b(-step, shown <= lo), plus: b(step, shown >= hi), foot: foot }));
  };

  /* Modus als iOS-Auswahlliste mit Haken. confirmOn: Einschalten nur mit Bestätigung (Aquarium-Muster). */
  F.modeSeg = function (id, states) {
    var UI = window._casoraUI;
    var e = states[id]; if (!e || e.state === 'unavailable') return '';
    var list = (e.attributes.hvac_modes || []).map(String).filter(function (m) { return MODES[m]; })
      .sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); });
    if (list.length < 2) return '';
    return (window._casoraHH && window._casoraHH.on() ? window._casoraHH.label('Modus')
      : '<div style="font-family:var(--primary-font-family,system-ui);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);'
      + 'color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary,#fff));text-align:left;padding:0 4px 8px;">Modus</div>')
      + '<style>.fb-seg .hui-seg{flex-wrap:nowrap;gap:6px;}.fb-seg .hui-sg{flex:1 1 0;min-width:0;padding:11px 4px;}</style>'
      + '<div class="fb-seg">' + UI.segments(list.map(function (m) {
        return { label: MODES[m], active: e.state === m,
          svc: { domain: 'climate', service: 'set_hvac_mode', data: { hvac_mode: m }, target: { entity_id: id } } };
      })) + '</div>';
  };
  F.modes = function (id, states, confirmOn, title) {
    var UI = window._casoraUI;
    var e = states[id]; if (!e || e.state === 'unavailable') return '';
    var list = (e.attributes.hvac_modes || []).map(String).filter(function (m) { return MODES[m]; })
      .sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); });
    var ICON = { off: 'mdi:power', heat: 'mdi:heating-coil', auto: 'mdi:calendar-clock' };
    var SUB = { off: null, heat: 'Feste Zieltemperatur', auto: 'Nach Zeitplan' };
    /* Aktiver Modus wie die aktive Zeile im Netzwerk-Popup: hinterlegt, Icon in Modusfarbe, kein Haken. */
    var COL = { off: 'rgba(255,255,255,0.55)', heat: 'var(--casora-tone-heat, var(--casora-color-red, #FF453A))', auto: 'var(--casora-color-teal, #00C3D0)' };
    var html = UI.group(list.map(function (m) {
      var on = e.state === m;
      return {
        icon: ICON[m], iconTone: on ? (m === 'off' && window._casoraHH && window._casoraHH.on() ? 'var(--casora-soft-seg-on-ink, rgba(58,50,43,0.55))' : COL[m]) : 'rgba(255,255,255,0.18)',
        label: MODES[m], sub: SUB[m],
        svc: on ? null : { domain: 'climate', service: 'set_hvac_mode', data: { hvac_mode: m }, target: { entity_id: id } },
        confirm: (!on && confirmOn && m !== 'off') ? 'Einschalten' : null,
      };
    }), title || 'Modus');
    var at = html.indexOf('>' + MODES[e.state] + '<');
    var rs = at > -1 ? html.lastIndexOf('class="hui-row', at) : -1;
    if (rs > -1) html = html.slice(0, rs) + 'class="fb-sel ' + html.slice(rs + 7);
    html = '<style>.hui-row.fb-sel{background:var(--casora-popup-row-hover, rgba(255,255,255,0.08));}</style>' + html;
    return window._casoraHH ? window._casoraHH.sel(html) : html;
  };

  // issue 105: a switch on the right (the shared UI.row.toggle), greyed out while the entity is unavailable.
  var toggleRow = function (eid, icon, label, sub, states) {
    var s = states[eid]; if (!s) return null;
    var on = s.state === 'on';
    return window._casoraUI.row.toggle({ icon: icon, label: label, sub: sub || null, on: on && ok(s), disabled: !ok(s), reason: 'Nicht verfügbar',
      svc: { domain: 'switch', service: on ? 'turn_off' : 'turn_on', target: { entity_id: eid } } });
  };

  /* ── Abschnitte (werden in [[[ ]]]-Feldern mit triggers_update aufgerufen) ── */
  F.sec = function (name, c, states, hass) {
    var UI = window._casoraUI; if (!UI) return '';
    var e = states[c.id]; if (!e) return '';
    var a = e.attributes || {};

    if (name === 'hero') {
      if (c.group) {
        var rooms = c.rooms.map(function (r) { return r; });
        var all = c.rooms.concat(c.trvs);
        var heat = all.filter(function (r) { return F.heating(r, states); });
        var v = c.houseTemp && states[c.houseTemp] && ok(states[c.houseTemp]) ? num(states[c.houseTemp].state) : null;
        if (v == null) {
          /* Kein Haus-Temperatursensor: Mittel der Raumtemperaturen der Gruppe. */
          var temps = rooms.map(function (r) { return F.curTemp(r, states); }).filter(function (t) { return t != null && !isNaN(t); });
          if (temps.length) v = Math.round(temps.reduce(function (a, b) { return a + b; }, 0) / temps.length * 10) / 10;
        }
        /* 1.3: ohne gemeinsame Zieltemperatur fasst die Statuszeile zusammen (wer heizt, Spanne der Ziele). */
        var sub = window.casoraClimateGroupLine(all.map(function (r) { return r.id; }), states,
          function (m) { return heat.some(function (r) { return r.id === m; }); });
        return UI.hero({ label: window._casoraHH && window._casoraHH.on() ? null : 'Durchschnitt im Haus', value: v != null ? fmt(v) : '—', unit: v != null ? TU() : null,
          sub: sub, subTone: heat.length ? 'warn' : null, center: true });
      }
      var cur = F.curTemp(c, states);
      var hum = c.hum && nv(states[c.hum]) != null ? Math.round(nv(states[c.hum])) + ' % Luftfeuchtigkeit' : null;
      return UI.hero({ label: window._casoraHH && window._casoraHH.on() ? null : (c.trv ? 'Temperatur am Heizkörper' : 'Raumtemperatur'), value: cur != null ? fmt(cur) : '—', unit: cur != null ? TU() : null,
        sub: [F.status(c, states), hum].filter(Boolean).join(' · '), subTone: F.heating(c, states) ? 'warn' : null, center: true });
    }

    if (name === 'v3hero') {
      var hum3 = c.hum && nv(states[c.hum]) != null ? Math.round(nv(states[c.hum])) + ' % Luftfeuchtigkeit' : null;
      return UI.hero({ value: F.status(c, states), valueTone: F.heating(c, states) ? 'warn' : null, sub: hum3, center: true });
    }

    if (name === 'house') {
      /* 1.3: keine gemeinsame Zieltemperatur mehr (Stepper/Balken für alle Räume) – Räume werden
         meist unterschiedlich eingestellt, das geht einzeln über die Raum-Zeilen. Bleibt: Modus, Hauptschalter. */
      /* Popup-Standard (24.09.2026): Überschrift wie überall „Modus“ (vorher „Ganzes Haus“). */
      var out = F.modes(c.id, states, true, 'Modus');
      var ms = c.master && states[c.master];
      /* Weich (Entschlacken): Hauptschalter steht unter „Mehr“ (sec 'master'). */
      if (ms && !(window._casoraHH && window._casoraHH.on())) {
        var mon = ms.state === 'on';
        out += '<div style="height:12px"></div>' + UI.group([UI.row.toggle({ icon: 'mdi:power-plug-outline', on: mon, disabled: !ok(ms), reason: 'Nicht verfügbar',
          label: 'Hauptschalter', sub: mon ? 'Heizkreise mit Strom versorgt' : 'Heizkreise stromlos',
          svc: { domain: 'switch', service: mon ? 'turn_off' : 'turn_on', target: { entity_id: c.master } },
          confirm: mon ? 'Ausschalten' : 'Einschalten' })]);
      }
      return out;
    }

    if (name === 'master') {
      var ms2 = c.master && states[c.master];
      if (!ms2) return '';
      var mon2 = ms2.state === 'on';
      return UI.group([UI.row.toggle({ icon: 'mdi:power-plug-outline', on: mon2, disabled: !ok(ms2), reason: 'Nicht verfügbar',
        label: 'Hauptschalter', sub: mon2 ? 'Heizkreise mit Strom versorgt' : 'Heizkreise stromlos',
        svc: { domain: 'switch', service: mon2 ? 'turn_off' : 'turn_on', target: { entity_id: c.master } },
        confirm: mon2 ? 'Ausschalten' : 'Einschalten' })], 'Strom');
    }

    if (name === 'history') {
      /* Weich (Entschlacken): Verlauf als Zeile unter „Mehr“ – öffnet den HA-Verlauf. */
      var hid = c.group ? c.houseTemp : c.temp;
      if (!hid || !states[hid]) return '';
      return UI.group([{ icon: 'mdi:chart-bell-curve-cumulative', iconTone: 'accent', label: c.group ? 'Temperatur im Haus' : 'Temperatur',
        sub: 'Verlauf der letzten 24 Stunden', entity: hid }], 'Verlauf');
    }

    if (name === 'rooms' || name === 'trvs' || name === 'allrooms') {
      /* allrooms (Weich): Räume und Heizkörper in einer Liste. */
      var list = name === 'rooms' ? c.rooms : name === 'trvs' ? c.trvs : c.rooms.concat(c.trvs);
      if (!list.length) return '';
      var html = UI.group(list.map(function (r) {
        var s = states[r.id];
        var t = F.curTemp(r, states), h = F.heating(r, states);
        var sub = F.status(r, states);
        if (r.trv && r.bat && nv(states[r.bat]) != null) sub += ' · Akku ' + Math.round(nv(states[r.bat])) + ' %';
        return { icon: r.trv ? 'mdi:radiator' : 'mdi:heating-coil',
          iconTone: h ? 'var(--casora-tone-heat, var(--casora-color-red, #FF453A))' : (s && s.state !== 'off' && s.state !== 'unavailable' ? 'accent' : 'rgba(255,255,255,0.18)'),
          label: r.name, sub: sub, value: t != null ? fmt(t) + ' ' + TU() : null, entity: r.id,
          /* Weich: eingeschalteter Raum/Heizkörper als aktive Zeile (heller Grund, Zustand in Ton) –
             wie die Thermostat-Kachel nach hvac_mode, nicht nur solange er gerade heizt. */
          active: !!(s && s.state !== 'off' && s.state !== 'unavailable' && s.state !== 'unknown') };
      }), name === 'trvs' ? 'Heizkörper' : (function () {
        // Popup v3: counting heading „Räume · 2 heizen“ (richtlinien §6).
        if (name !== 'allrooms' || !F.v3()) return 'Räume';
        var nh = list.filter(function (r) { return F.heating(r, states); }).length;
        return nh ? 'Räume · ' + nh + ' heizen' : 'Räume';
      })());
      list.forEach(function (r) {
        html = html.replace('data-casora-mi="' + esc(r.id) + '"', 'data-fbh-room="' + esc(JSON.stringify(c.roomTpl ? { id: r.id, name: r.name, tpl: c.roomTpl } : { id: r.id, name: r.name })) + '"');
      });
      return html;
    }

    if (name === 'hcoach') {
      /* Heizungs-Coach (23.09.2026): sensor.casora_heizungs_coach, wöchentlich nur in der Heizsaison. */
      var hc = states['sensor.casora_heizungs_coach']; if (!hc) return '';
      var ha = hc.attributes || {};
      var T = UI.tokens;
      /* Heizdauer 7 Tage: Wärmeanforderung der Räume aus dem Verlauf (Casora). */
      var cfhs = (c.rooms || []).map(function (r) { return r.cfh; }).filter(Boolean);
      var hrs = window.casoraDevice && window.casoraDevice.onHours ? window.casoraDevice.onHours(cfhs, 7) : null;
      if (hrs == null) hrs = 0;
      var running = ha.status === 'running', has = !!ha.fazit;
      var Zc = { gut: ['Alles im grünen Bereich', 'var(--casora-popup-ui-good, #30D158)', 'mdi:check-circle'],
                 beobachten: ['Beobachten', 'var(--casora-popup-ui-warn, #FF9F0A)', 'mdi:eye-outline'],
                 handeln: ['Handeln', 'var(--casora-color-red-text, var(--casora-popup-ui-bad, #FF453A))', 'mdi:alert'] };
      var ic = function (nm, px, col) { return '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 ' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;"><ha-icon icon="' + esc(nm) + '" style="--mdc-icon-size:' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;display:flex;align-items:center;justify-content:center;line-height:0;color:' + esc(col) + ';"></ha-icon></span>'; };
      var li = function (arr, col) { return '<ul style="margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + esc(col) + ';white-space:normal;">' + arr.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>'; };
      var body;
      if (running) body = '<div style="font-size:15px;color:' + T.ink + ';">' + esc(window._casoraAiWait ? window._casoraAiWait('Claude wertet die Heizwoche aus …', hc) : 'Claude wertet die Heizwoche aus …') + '</div>';
      else if (has) {
        var z = Zc[ha.zustand];
        body = (z ? '<div style="display:flex;align-items:center;gap:8px;">' + ic(z[2], 20, z[1]) + '<span style="font-size:var(--casora-fs16,16px);font-weight:600;color:' + esc(z[1]) + ';">' + esc(z[0]) + '</span></div>' : '')
          + '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink + ';margin-top:8px;white-space:normal;">' + esc(ha.fazit) + '</div>'
          + ((ha.erkenntnisse || []).length ? li(ha.erkenntnisse, T.ink2) : '')
          + ((ha.tipps || []).length ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:12px 0 0;">Tipps</div>' + li(ha.tipps, T.ink) : '');
      } else body = '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink2 + ';white-space:normal;">'
        + (hrs < 1 ? 'Die Auswertung startet mit der Heizsaison: Sobald geheizt wird, prüft Claude jeden Montag Heizdauer, Raumtemperaturen, Heizen bei offenem Fenster und den Heizkörper im Bad.'
                   : 'Claude prüft Heizdauer, Raumtemperaturen, Heizen bei offenem Fenster und den Heizkörper im Bad der letzten 7 Tage.') + '</div>';
      var hsvc = window.casoraSvc('casora_heizungs_coach');
      var svc = ' data-casora-svc="' + esc(JSON.stringify(hsvc)) + '"';
      // Kein Knopf, der ins Leere läuft: nur, wenn der Heizungs-Coach-Dienst da ist (eigenes Skript
      // bzw. casora.heizungs_coach). Vorher hing das fälschlich am eBike-Skript (01.10.2026).
      var hsv = hass && hass.services;
      var canRun = !hsv || !!(hsv[hsvc.domain] && hsv[hsvc.domain][hsvc.service]);
      var btn = (running || !canRun) ? '' : '<span' + svc + ' style="display:inline-flex;cursor:pointer;font-size:14px;font-weight:600;padding:9px 14px;border-radius:999px;margin-top:11px;'
      // Trefferfläche 44 px: unsichtbarer Rand (3 px, Fläche nur im Innern), Lage unverändert.
      + 'border:3px solid transparent;background-clip:padding-box;margin-bottom:-3px;'
        + (has ? 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));' : 'color:#000;background:var(--casora-color-teal, #00C3D0);') + '">' + (has ? 'Neu auswerten' : 'Jetzt auswerten') + '</span>';
      var ago = function (ts) { var t = Date.parse(ts); if (isNaN(t)) return ''; var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
        return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.'; };
      var hcHead = '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 4px 8px;display:flex;align-items:center;gap:6px;">'
        + ic('mdi:creation', 16, 'var(--casora-color-teal, #00C3D0)') + '<span style="flex:1 1 auto;text-align:left;">Heizungs-Coach</span>'
        + '<span style="font-size:13px;font-weight:500;color:' + T.ink3 + ';">' + (hrs ? esc(fmt(hrs).replace(',0', '') + ' Std. geheizt (7 T.)') : '') + '</span></div>';
      /* Weich: Titel in der Platte wie der Lüftungs-Coach. */
      var hcSoft = window._casoraHH && window._casoraHH.on();
      if (hcSoft) hcHead = hcHead.replace('padding:0 4px 8px;', 'padding:0 0 10px;');
      return '<div style="font-family:' + T.font + ';text-align:left;">'
        + (hcSoft ? '' : hcHead)
        + '<div style="' + plate + 'padding:16px 18px;">' + (hcSoft ? hcHead : '') + body
        + (has && !running && ha.erstellt ? '<div style="font-size:12px;color:' + T.ink3 + ';margin-top:10px;">Auswertung der letzten 7 Tage · ' + esc(ago(ha.erstellt)) + '</div>' : '')
        + btn + '</div></div>';
    }

    if (name === 'stage') return c.group ? F.houseStage(c, states) : F.stage(c, states);
    // The modes are the dial's moons (F.stage / F.houseStage).
    if (name === 'quick') return '';
    if (name === 'v3house') {
      /* Status line: who heats and the range of the targets (the average is the stage). */
      var allH = c.rooms.concat(c.trvs);
      return UI.hero({ value: window.casoraClimateGroupLine(allH.map(function (r) { return r.id; }), states,
        function (m) { return allH.some(function (r) { return r.id === m && F.heating(r, states); }); }), center: true });
    }
    if (name === 'ctl') {
      /* Popup-Standard (24.09.2026): Raum-Modus als Tasten-Leiste wie beim Luftreiniger – oben „Modus“,
         darunter die Zieltemperatur. Das ganze Haus behält die Liste mit Bestätigung (Schutz vor versehentlichem Einschalten). */
      var out2 = F.modeSeg(c.id, states);
      var tv = num(a.temperature);
      if (e.state !== 'off' && e.state !== 'unavailable' && tv != null) {
        out2 += (out2 ? '<div style="height:18px"></div>' : '') + F.stepper([c.id], tv, a, 'Zieltemperatur', true);
      }
      return out2;
    }

    if (name === 'det') {
      var rows = [];
      if (c.trv) {
        var dm = c.demand && nv(states[c.demand]) != null ? Math.round(nv(states[c.demand])) : null;
        if (dm != null) rows.push({ icon: 'mdi:valve', iconTone: dm > 0 ? 'var(--casora-tone-heat, var(--casora-color-red, #FF453A))' : 'rgba(255,255,255,0.18)', label: 'Ventilöffnung', value: dm + ' %' });
        if (c.opMode && states[c.opMode]) {
          var OM = { pause: 'Pause', manual: 'Manuell', schedule: 'Zeitplan', automatic: 'Automatik', auto: 'Automatik' };
          rows.push({ icon: 'mdi:cog-outline', label: 'Betriebsart', value: OM[states[c.opMode].state] || states[c.opMode].state, entity: c.opMode });
        }
        var br = c.boost && toggleRow(c.boost, 'mdi:rocket-launch-outline', 'Boost', 'Kurz volle Leistung', states); if (br) rows.push(br);
        var wr = c.win && toggleRow(c.win, 'mdi:window-open-variant', 'Fenster-Erkennung', 'Schließt bei Temperatursturz', states); if (wr) rows.push(wr);
      } else {
        if (c.cfh && states[c.cfh]) {
          var cf = states[c.cfh].state === 'on';
          rows.push({ icon: 'mdi:fire', iconTone: cf ? 'var(--casora-tone-heat, var(--casora-color-red, #FF453A))' : 'rgba(255,255,255,0.18)', label: 'Wärmeanforderung', value: cf ? 'Aktiv' : 'Keine', valueTone: cf ? 'warn' : null });
        }
        if (c.next && nv(states[c.next]) != null) rows.push({ icon: 'mdi:clock-outline', label: 'Nächste Solltemperatur', value: fmt(nv(states[c.next])) + ' ' + TU() });
        if (c.dip && states[c.dip]) {
          var dv = c.dipVal && nv(states[c.dipVal]) != null ? fmt(nv(states[c.dipVal])) + ' ' + TU() : null;
          var dr = toggleRow(c.dip, 'mdi:thermometer-chevron-down', 'Temperaturabsenkung', dv ? 'Absenkung um ' + dv : null, states); if (dr) rows.push(dr);
        }
        /* Nur zeigen, wenn aktiv. Heizpause ist außerhalb der Heizsaison normal, daher neutral. */
        [[c.pause, 'mdi:pause-circle-outline', 'Heizpause', null], [c.override, 'mdi:calendar-edit', 'Zeitplan überschrieben', 'accent'], [c.air, 'mdi:weather-windy', 'Lüften erkannt', 'accent']]
          .forEach(function (x) { if (x[0] && states[x[0]] && states[x[0]].state === 'on') rows.push({ icon: x[1], iconTone: x[3] || (window._casoraHH ? window._casoraHH.tone('rgba(255,255,255,0.30)') : 'rgba(255,255,255,0.30)'), label: x[2], value: 'Aktiv' }); });
      }
      var lr = c.lock && toggleRow(c.lock, 'mdi:lock-outline', 'Kindersicherung', 'Tasten am Gerät gesperrt', states); if (lr) rows.push(lr);
      var out3 = rows.length ? UI.group(rows, c.trv ? 'Heizkörper' : 'Raum') : '';
      if (c.trv) {
        var dev = [];
        if (c.bat && states[c.bat]) {
          var b = nv(states[c.bat]) != null ? Math.round(nv(states[c.bat])) : null;
          /* battery_low meldet schon bei 89 % "on", daher nur die Prozentzahl. */
          var tn = b == null ? null : window.casoraBattery ? window.casoraBattery.tone(window.casoraBattery.level(b)) : b <= 20 ? 'warn' : null;
          dev.push({ icon: 'mdi:battery', iconTone: tn || 'good', label: 'Akku', value: b != null ? b + ' %' : '—', valueTone: tn });
        }
        if (c.valve && states[c.valve]) {
          var VS = { success: 'Angepasst', none: 'Nicht angepasst', ready_to_calibrate: 'Bereit zur Anpassung', calibration_in_progress: 'Läuft …', error: 'Fehler' };
          var vs = states[c.valve].state;
          dev.push({ icon: 'mdi:tune-vertical', label: 'Ventil-Anpassung', value: VS[vs] || vs, valueTone: vs === 'error' ? 'bad' : null });
        }
        if (c.err && states[c.err]) {
          var es = states[c.err].state;
          dev.push({ icon: 'mdi:alert-circle-outline', iconTone: es === 'ok' ? 'rgba(255,255,255,0.18)' : 'bad', label: 'Gerätestatus', value: es === 'ok' ? 'OK' : es, valueTone: es === 'ok' ? 'good' : 'bad' });
        }
        if (dev.length) out3 += '<div style="height:18px"></div>' + UI.group(dev, 'Gerät');
      }
      return out3;
    }
    return '';
  };

  /* Weich: Ring-Symbol für die Fußbodenheizung (die Thermostat-Kachel hat kein #icon). */
  var prevRing = window.casoraRingGlyph;
  window.casoraRingGlyph = function (src, key) {
    if (/casora_popup_fbh/.test(key)) return 'mdi:heating-coil';
    return typeof prevRing === 'function' ? prevRing(src, key) : null;
  };
  /* D-19: Thermostat-Kachel zeigt die Heizschlange (casoraIconUrl('heating_coil')) – der Popup-Kopf
     dasselbe Symbol statt eines Thermometers (wie bei der Jalousie, Audit M2). */
  var prevRingUrl = window.casoraRingUrl;
  window.casoraRingUrl = function (src, key) {
    if (/\bcasora_thermostat\b|casora_popup_fbh/.test(key) && typeof window.casoraIconUrl === 'function') return window.casoraIconUrl('heating_coil');
    return typeof prevRingUrl === 'function' ? prevRingUrl(src, key) : null;
  };

  /* ── Popup-Karte ── */
  window._casoraFbhPopup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    if (!UI || !entity) return { type: 'vertical-stack', cards: [] };
    var id = entity.entity_id;
    var members = window.casoraClimateMembers(entity, states);
    var c;
    if (members.length) {
      var infos = members.map(function (m) { return F.info(m, states, hass); });
      c = { id: id, group: true, rooms: infos.filter(function (i) { return !i.trv; }), trvs: infos.filter(function (i) { return i.trv; }),
        // The thermostat group (casora_thermostat) opens its rooms as thermostats, the floor heating as floor heating.
        roomTpl: Array.isArray(variables.room_tpl) ? variables.room_tpl : null,
        houseTemp: variables.temp_sensor && states[variables.temp_sensor] ? variables.temp_sensor : null,
        master: variables.master_switch || (window.casoraDevice ? window.casoraDevice.map(hass, id, { m: { keys: ['main_switch'], domain: 'switch' } }).m : null) || null };
    } else {
      c = F.info(id, states, hass);
    }
    var cj = JSON.stringify(c);
    var watch = [id];
    var addW = function (o) { ['id', 'temp', 'hum', 'cfh', 'next', 'dip', 'dipVal', 'override', 'pause', 'air', 'lock', 'bat', 'batLow', 'valve', 'err', 'win', 'boost', 'opMode', 'demand']
      .forEach(function (k) { if (o[k]) watch.push(o[k]); }); };
    if (c.group) { c.rooms.concat(c.trvs).forEach(addW); if (c.houseTemp) watch.push(c.houseTemp); if (c.master) watch.push(c.master);
      watch.push('sensor.casora_heizungs_coach'); } else addW(c);
    watch = watch.filter(function (w, i) { return watch.indexOf(w) === i && states[w]; });

    var fields = {}, fstyle = {};
    var sec = function (n) { return '[[[ return window._casoraFbh ? window._casoraFbh.sec(' + JSON.stringify(n) + ', ' + cj + ', states, hass) : ""; ]]]'; };
    var add = function (n, v) { fields[n] = v; fstyle[n] = [{ 'justify-self': 'stretch' }]; };

    add('hero', sec('hero'));
    var chartId = c.group ? c.houseTemp : c.temp, v3c = F.v3();
    /* v3 (owner, 06.11.2026): without a sensor of its own the climate entity's reading (current_temperature, a climate
       group's mean) – as the single thermostat (_casoraThermoChart); the heating group had no chart at all. */
    var chartAttr = !chartId && v3c && num(((states[id] || {}).attributes || {}).current_temperature) != null;
    if (chartAttr) chartId = id;
    if (chartId && typeof window._hpChartCfg === 'function') {
      /* v3: Verlauf section 120 high in the palette's orange (richtlinien §7). */
      var cfgC = window._hpChartCfg(chartId, c.group ? 'Temperatur im Haus' : 'Temperatur', '24h', v3c ? 'c2' : '#FF9F0A', v3c ? 120 : 150);
      if (chartAttr) { cfgC.series[0].attribute = 'current_temperature'; cfgC.series[0].unit = TU(); }
      if (window._hpSmooth) window._hpSmooth(chartId);
      add('chart', window._casoraHH && window._casoraHH.on() ? window._casoraHH.chart(window._hpChartTitle(chartId), plate)
        : '<div style="' + plate + 'padding:var(--casora-soft-plate-pad, 14px 10px 6px);">'
        + '<div class="hp-ct" style="font-family:var(--primary-font-family,system-ui);font-size:15px;font-weight:600;'
        + 'letter-spacing:-0.01em;color:var(--casora-popup-tiles-text-primary,#fff);text-align:left;padding:0 6px;">'
        + esc(window._hpChartTitle(chartId)) + '</div>'
        + '<div class="hp-chart-slot" style="min-height:150px;margin:6px 0 0;"></div></div>');
      if (typeof window._hpChartInit === 'function') window._hpChartInit(chartId);
    }
    var leftKeys, rightKeys;
    if (c.group) { add('house', sec('house')); add('rooms', sec('rooms')); add('trvs', sec('trvs'));
      if (states['sensor.casora_heizungs_coach']) add('hcoach', sec('hcoach'));
      /* Popup-Standard (24.09.2026): Coach ist Info → rechts unter Räume/Heizkörper. */
      leftKeys = ['house']; rightKeys = ['rooms', 'trvs'].concat(fields.hcoach ? ['hcoach'] : []); }
    else { add('ctl', sec('ctl')); add('det', sec('det')); leftKeys = ['ctl']; rightKeys = ['det']; }
    if (c.group && window._casoraSplit) { var _sp = window._casoraSplit('fbh', leftKeys, rightKeys); leftKeys = _sp.left; rightKeys = _sp.right; }

    /* Weich (Entschlacken 01.10.2026): Haus – Kopf mit Ø-Temperatur, links Modus (seit 1.3 ohne Zieltemperatur),
       rechts eine Liste aus Räumen und Heizkörpern; Heizungs-Coach, Hauptschalter und Verlauf unter
       „Mehr“. Raum – Kopf, Verlauf, links Modus/Zieltemperatur, rechts Raum-/Gerätedetails unter „Mehr“. */
    var HH = window._casoraHH;
    if (HH && HH.on() && HH.layout) {
      var mcode = function (parts) {
        return 'const F = window._casoraFbh, H = window._casoraHH; const c = ' + cj + ';\n'
          + 'return F && H ? H.more("fbh", ' + JSON.stringify(parts) + '.map(function (n) { return F.sec(n, c, states, hass); })) : "";';
      };
      if (c.group && F.v3()) {
        /* v3 (clean, richtlinien §8): status line, stage S2 with the shared target, the house modes as moons, the
           temperature Verlauf under the dial (§7.1, owner 06.11.2026), the rooms as the list (a row opens its room) –
           no coach, main switch or settings. */
        var g3 = { hero: sec('v3house'), stage: sec('stage'), allrooms: sec('allrooms') };
        if (fields.chart) g3.chart = fields.chart;
        return HH.layout({ entity: id, watch: watch, fields: g3, top: ['hero'], stage: 'stage', left: fields.chart ? ['chart'] : [], right: ['allrooms'] });
      }
      if (c.group) {
        var g = { hero: fields.hero, house: fields.house, allrooms: sec('allrooms'),
          more: HH.moreCard(watch, mcode(['hcoach', 'master', 'history']), id) };
        /* Blueprint v2 (rule 8): several thermostats – „Weitere Einstellungen“ first offers the choice. */
        var devIds = c.rooms.concat(c.trvs).map(function (x) { return x.id; }).filter(function (x) { return x && states[x]; });
        return HH.layout({ entity: id, watch: watch, fields: g, left: ['house'], right: ['allrooms', 'more'],
          settings: devIds.length ? devIds : null });
      }
      if (F.v3()) {
        /* v3: state word (and humidity) in the status line, stage + quick, then Verlauf 120 high, Einstellungen, Mehr. */
        var r3 = { hero: sec('v3hero'), stage: sec('stage'), chart: fields.chart,
          more: HH.moreCard(watch, mcode(['det']), id) };
        return HH.layout({ entity: id, watch: watch, fields: r3, top: ['hero'], stage: 'stage', left: ['chart'],
          right: ['more'], settings: id });
      }
      var r1 = { hero: fields.hero, chart: fields.chart, ctl: fields.ctl, more: HH.moreCard(watch, mcode(['det']), id) };
      return HH.layout({ entity: id, watch: watch, fields: r1, top: ['hero', 'chart'], left: ['ctl'], right: ['more'], settings: id });
    }

    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }', 'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
    ].join('\n');
    var makeCol = function (keys) {
      return window._casoraColumn(keys, { entity: id, watch: watch, field: function (k) { return fields[k]; }, style: function (k) { return fstyle[k]; } });
    };
    var top = {}, topStyle = {}, topAreas = [];
    ['hero', 'chart'].forEach(function (k) { if (fields[k] !== undefined) { top[k] = fields[k]; topStyle[k] = fstyle[k]; topAreas.push(k); } });
    /* Einzelraum/Heizkörper (25.09.2026): nur Modus + Details – untereinander statt links fast leer.
       Ein Raster (01.10.2026): dieselbe Breite wie Hero und Diagramm darüber, keine schmalere Mittelspalte. */
    var colS = c.group ? [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }]
      : [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }, { 'min-width': '0' }];
    top.left = { card: makeCol(leftKeys) }; topStyle.left = colS;
    top.right = { card: makeCol(rightKeys) }; topStyle.right = colS;
    var narrow = topAreas.concat(['left', 'right']).map(function (k) { return '"' + k + '"'; }).join(' ');
    var wide = topAreas.map(function (k) { return '"' + k + ' ' + k + '"'; }).join(' ') + (c.group ? ' "left right"' : ' "left left" "right right"');
    return {
      type: 'custom:button-card', entity: id, triggers_update: watch,
      card_mod: { style: wrapperStyle + '\nha-card.disabled { pointer-events: auto !important; }' },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: ' + wide + ' !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: 20px !important; } }',
      tap_action: { action: 'none' }, show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': narrow }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: topStyle,
      },
      custom_fields: top,
    };
  };

  /* ── Eingaben: Raum antippen → Raum-Popup; Temperaturbalken tippen/ziehen ── */
  var pathFind = function (ev, attr) {
    var p = (ev.composedPath && ev.composedPath()) || [ev.target];
    for (var i = 0; i < p.length; i++) if (p[i] && p[i].getAttribute && p[i].hasAttribute(attr)) return p[i];
    return null;
  };
  var openRoom = function (el) {
    var d; try { d = JSON.parse(el.getAttribute('data-fbh-room')); } catch (e) { return; }
    var open = window._casoraNotifyOpenViaCard; if (!open) return;
    if (window.casoraHaptic) window.casoraHaptic('light');
    window._casoraSuppressDismiss = Date.now() + 600;
    // ‹ zurück ins Gruppen-Popup, wie bei Licht/Jalousie (casora-core.js)
    var P = window.casoraPopup, prev = P && P.current;
    window._casoraBackNext = prev ? { fn: function () { P.open(prev); }, at: Date.now() } : null;
    open(d.id, function (okd) { if (!okd && window.casoraPopup) window.casoraPopup.moreInfo(d.id); },
      { type: 'custom:button-card', template: Array.isArray(d.tpl) ? d.tpl : ['casora_thermostat', 'casora_popup_fbh'], entity: d.id, _title: d.name, variables: {} });
  };
  var ts = null, tDone = 0;
  window.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches[0]; ts = t ? { x: t.clientX, y: t.clientY } : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    var el = pathFind(ev, 'data-fbh-room'); if (!el || !ts) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientX - ts.x) > 10 || Math.abs(t.clientY - ts.y) > 10)) return;
    tDone = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation();
    openRoom(el);
  }, { capture: true, passive: false });
  window.addEventListener('click', function (ev) {
    var el = pathFind(ev, 'data-fbh-room'); if (!el) return;
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - tDone < 700) return;
    openRoom(el);
  }, true);

  /* Balken: Wert beim Ziehen anzeigen, set_temperature erst beim Loslassen. */
  var bar = null;
  var barVal = function (b, x) {
    var tr = b.el.querySelector('.fb-tb-t'); var r = tr.getBoundingClientRect();
    var f = Math.max(0, Math.min(1, (x - r.left) / r.width));
    return Math.round((b.c.lo + f * (b.c.hi - b.c.lo)) / b.c.st) * b.c.st;
  };
  var barPaint = function (b, v) {
    var k = b.el.querySelector('.fb-tb-k'); if (k) k.style.left = ((v - b.c.lo) / (b.c.hi - b.c.lo) * 100) + '%';
    var root = b.el.getRootNode(); var n = root && root.querySelector && root.querySelector('.fb-st-v .n');
    if (n && n.firstChild) n.firstChild.nodeValue = fmt(v);
  };
  var barStart = function (ev, x) {
    var el = pathFind(ev, 'data-fb-bar'); if (!el) return false;
    var c; try { c = JSON.parse(el.getAttribute('data-fb-bar')); } catch (e) { return false; }
    bar = { el: el, c: c, v: null }; bar.v = barVal(bar, x); barPaint(bar, bar.v);
    ev.stopPropagation(); return true;
  };
  var barEnd = function () {
    if (!bar) return; var b = bar; bar = null;
    // Popup inzwischen zu: nichts mehr einstellen.
    if (!b.el.isConnected) return;
    if (window.casoraHaptic) window.casoraHaptic('selection');
    var ha = document.querySelector('home-assistant');
    var P = window._casoraStepPend, pk = JSON.stringify(b.c.id);
    if (P && P[pk]) { clearTimeout(P[pk].tm); delete P[pk]; }
    if (ha && ha.hass && b.v != null) ha.hass.callService('climate', 'set_temperature', { temperature: b.v }, { entity_id: b.c.id });
  };
  window.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; if (t) barStart(ev, t.clientX); }, { capture: true, passive: true });
  window.addEventListener('touchmove', function (ev) {
    if (!bar) return; var t = ev.touches && ev.touches[0]; if (!t) return;
    if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); bar.v = barVal(bar, t.clientX); barPaint(bar, bar.v);
  }, { capture: true, passive: false });
  window.addEventListener('touchend', function (ev) { if (bar) { ev.stopPropagation(); if (ev.cancelable) ev.preventDefault(); barEnd(); } }, { capture: true, passive: false });
  // iOS bricht die Berührung ab (Systemgeste, Mitteilung): Ziehen beenden, ohne etwas einzustellen.
  window.addEventListener('touchcancel', function () { bar = null; }, { capture: true, passive: true });
  window.addEventListener('mousedown', function (ev) { if (barStart(ev, ev.clientX)) ev.preventDefault(); }, true);
  window.addEventListener('mousemove', function (ev) { if (bar) { bar.v = barVal(bar, ev.clientX); barPaint(bar, bar.v); } }, true);
  window.addEventListener('mouseup', function () { barEnd(); }, true);

  /* − / + of the target: every tap counts at once (display, bar, limits), set_temperature goes out 600 ms
     after the last tap – one call instead of a chain. */
  var stepTap = function (el) {
    if (el.classList.contains('dis')) return;
    if (window._casoraPopupOpenedAt && Date.now() - window._casoraPopupOpenedAt < 600) return;
    var c; try { c = JSON.parse(el.getAttribute('data-fb-step')); } catch (e) { return; }
    if (window.casoraHaptic) window.casoraHaptic('selection');
    var P = window._casoraStepPend = window._casoraStepPend || {}, key = JSON.stringify(c.id), p = P[key];
    var cur = p && Date.now() - p.t < 5000 ? p.v : c.v;
    var v = Math.round(Math.min(c.hi, Math.max(c.lo, Math.round((cur + c.d) / c.st) * c.st)) * 100) / 100;
    if (v === cur) return;
    if (p) clearTimeout(p.tm);
    p = P[key] = { v: v, t: Date.now(), sent: false };
    // In the dial (richtlinien §4.8) − / + sit in the wheel's middle: the box is the stage, the ring follows.
    var box = (el.closest && el.closest('.hui-stage')) || el.parentNode, root = el.getRootNode();
    var n = box && box.querySelector('.fb-st-v .n'); if (n && n.firstChild) n.firstChild.nodeValue = fmt(v);
    var dlx = box && box.querySelector && box.querySelector('.hui-dl');
    if (dlx && window._casoraUI && window._casoraUI.dialPaint) window._casoraUI.dialPaint(dlx, window._casoraUI.dialPct(v, c.lo, c.hi));
    var k = root && root.querySelector && root.querySelector('.fb-tb-k'); if (k) k.style.left = ((v - c.lo) / (c.hi - c.lo) * 100) + '%';
    if (box) box.querySelectorAll('[data-fb-step]').forEach(function (b) {
      var d; try { d = JSON.parse(b.getAttribute('data-fb-step')).d; } catch (e) { return; }
      b.classList.toggle('dis', d < 0 ? v <= c.lo : v >= c.hi);
    });
    p.tm = setTimeout(function () {
      p.sent = true; p.t = Date.now();
      var ha = document.querySelector('home-assistant');
      if (!ha || !ha.hass) return;
      // The whole house (F.houseStage): every room's target moves by the same steps from the targets it had.
      if (Array.isArray(c.id) && c.tg) {
        var dv = v - c.base;
        Object.keys(c.tg).forEach(function (rid) {
          var t = Math.round(Math.min(c.hi, Math.max(c.lo, Math.round((Number(c.tg[rid]) + dv) / c.st) * c.st)) * 100) / 100;
          if (Math.abs(t - Number(c.tg[rid])) > 1e-6) ha.hass.callService('climate', 'set_temperature', { temperature: t }, { entity_id: rid });
        });
        return;
      }
      ha.hass.callService('climate', 'set_temperature', { temperature: v }, { entity_id: c.id });
    }, 600);
  };
  /* One gesture on − / + (iPad/iPhone 26.11.2: the floor heating's − / + did nothing). The FBH popup is a
     button-card inside a button-card: the outer one stops the touchstart and dispatches a copy from its own
     container (isTrusted false, path without the button), which used to reset the touch – the touchend then
     found nothing. Now a gesture starts on the first trusted pointerdown (touch/pen) or touchstart on a
     button, re-sent copies of the same touch never reset it, and whichever end comes first (pointerup or
     touchend, both arrive on iOS) steps once; the other end and the click echo are swallowed. A finger may
     wander STEP_SLOP px. */
  var STEP_SLOP = 16;
  var stepG = null, stepTouchAt = 0;
  // Opt-in diagnostics for a real device: localStorage 'casora-debug-touch' = '1' writes what − / + saw to
  // the HA log (logger casora.touch, level warning), a few lines bundled per second.
  var dbgBuf = [], dbgT = null, dbgN = 0, dbgMin = 0;
  var dbg = window._casoraTouchDbg = window._casoraTouchDbg || function (msg) {
    var on = false; try { on = window.localStorage.getItem('casora-debug-touch') === '1'; } catch (e) { on = false; }
    if (!on) return;
    dbgBuf.push(new Date().toISOString().slice(11, 23) + ' ' + msg);
    if (dbgT) return;
    dbgT = setTimeout(function () {
      dbgT = null;
      var now = Date.now(); if (now - dbgMin > 60000) { dbgMin = now; dbgN = 0; }
      var lines = dbgBuf.splice(0, dbgBuf.length);
      if (++dbgN > 30) return;   // at most 30 log entries a minute
      var ha = document.querySelector('home-assistant');
      if (ha && ha.hass) ha.hass.callService('system_log', 'write', { level: 'warning', logger: 'casora.touch', message: lines.join('\n') }).catch(function () {});
    }, 1000);
  };
  var stepWhy = function (el) {
    if (el.classList.contains('dis')) return 'disabled';
    if (window._casoraPopupOpenedAt && Date.now() - window._casoraPopupOpenedAt < 600) return 'popup just opened';
    return '';
  };
  // Measured from where the finger came down, not from the button: the phone sheet follows a dragging finger.
  var stepNear = function (g, x, y) {
    return x == null || (Math.abs(x - g.x) < STEP_SLOP && Math.abs(y - g.y) < STEP_SLOP);
  };
  var stepStart = function (ev, x, y, src) {
    var el = pathFind(ev, 'data-fb-step');
    if (!el) {
      // A copy of the running touch (button-card re-dispatch) or the touchstart after its pointerdown: keep it.
      if (stepG && !stepG.done && (!ev.isTrusted || Date.now() - stepG.at < 400)) { dbg('fb-step ' + ev.type + ' ignored (' + (ev.isTrusted ? 'other target' : 're-sent copy') + ')'); return; }
      stepG = null; return;
    }
    if (stepG && !stepG.done && stepG.el === el && Date.now() - stepG.at < 400) { dbg('fb-step ' + src + ' joins gesture'); return; }
    stepG = { el: el, x: x, y: y, at: Date.now(), done: false };
    dbg('fb-step ' + src + ' start ' + (el.getAttribute('aria-label') || '') + ' @' + Math.round(x) + ',' + Math.round(y) + (ev.isTrusted ? '' : ' (synthetic)'));
  };
  // Returns true when the event belonged to a − / + gesture (the caller swallows it).
  var stepEnd = function (ev, x, y, src) {
    var g = stepG; if (!g) return false;
    if (g.done) { stepG = null; dbg('fb-step ' + src + ' end (already stepped)'); return true; }
    g.done = true;
    stepTouchAt = Date.now();
    if (!stepNear(g, x, y)) { dbg('fb-step ' + src + ' moved away (' + Math.round(x - g.x) + ',' + Math.round(y - g.y) + ')'); return true; }
    // Redrawn while the finger was down (a state update): the button now under the finger takes the tap.
    if (!g.el.isConnected && x != null) {
      var hit = document.elementFromPoint(x, y);
      while (hit && hit.shadowRoot) { var inner = hit.shadowRoot.elementFromPoint(x, y); if (!inner || inner === hit) break; hit = inner; }
      var nb = hit && hit.closest && hit.closest('[data-fb-step]');
      if (nb) g.el = nb;
    }
    var why = stepWhy(g.el);
    dbg('fb-step ' + src + ' tap ' + (why ? 'blocked: ' + why : 'steps') + (g.el.isConnected ? '' : ' (button detached)'));
    stepTap(g.el);
    return true;
  };
  window.addEventListener('pointerdown', function (ev) {
    if (ev.pointerType !== 'touch' && ev.pointerType !== 'pen') return;
    if (!ev.isTrusted) return;
    stepStart(ev, ev.clientX, ev.clientY, 'pointerdown');
  }, { capture: true, passive: true });
  window.addEventListener('pointerup', function (ev) {
    if (ev.pointerType !== 'touch' && ev.pointerType !== 'pen') return;
    if (stepEnd(ev, ev.clientX, ev.clientY, 'pointerup')) ev.stopPropagation();
  }, true);
  window.addEventListener('pointercancel', function (ev) {
    if (stepG && !stepG.done && ev.pointerType !== 'mouse') { dbg('fb-step pointercancel'); stepG = null; }
  }, { capture: true, passive: true });
  window.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches[0];
    if (t) stepStart(ev, t.clientX, t.clientY, 'touchstart');
  }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    if (!stepG) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (!stepEnd(ev, t ? t.clientX : null, t ? t.clientY : null, 'touchend')) return;
    stepG = null; stepTouchAt = Date.now();
    ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
  }, { capture: true, passive: false });
  window.addEventListener('touchcancel', function () { if (stepG) dbg('fb-step touchcancel'); stepG = null; }, { capture: true, passive: true });
  window.addEventListener('click', function (ev) {
    var el = pathFind(ev, 'data-fb-step'); if (!el) return;
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - stepTouchAt < 700) return;
    dbg('fb-step click ' + (stepWhy(el) || 'steps'));
    stepTap(el);
  }, true);
})();

// ── Küche: Rezept der Woche + Cookidoo-Speiseplan (23.09.2026) ──────────────
// Kachel casora_recipe (['casora_entity','casora_popup_recipe']) ruft nur
// window._casoraRecipe.tile()/popup() auf. Kachel: geplantes Cookidoo-Rezept
// (Cookidoo-Speiseplan, nächste 7 Tage), sonst die KI-Idee aus
// sensor.casora_rezept_der_woche. Popup: Idee (Link, Andere Idee), Zutaten,
// Speiseplan 7 Tage, Einkaufsliste zum Abhaken (Cookidoo).
(function () {
  if (window._casoraRecipe) return;
  var R = window._casoraRecipe = { cal: {}, todo: {} };
  /* Cookidoo über translation_keys (Speiseplan, Einkaufsliste, Zusätzliche Käufe) – sprachunabhängig. */
  var IDEA = 'sensor.casora_rezept_der_woche';
  var ckey = function (key, dom) {
    var ha = document.querySelector('home-assistant'), h = ha && ha.hass;
    return (h && window.casoraDevice && window.casoraDevice.keyAny(h, key, dom)) || null;
  };
  var cal = function () { return ckey('meal_plan', 'calendar'); };
  var todo = function () { return ckey('ingredient_list', 'todo'); };
  var extra = function () { return ckey('additional_item_list', 'todo'); };
  var DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  // The week plan is a list of calendar days at the house (Home zone), not of instants: a day is its UTC midnight here,
  // named and compared in UTC.
  var utcDay = function (key) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(key || '')); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  var homeDay = function (t) { var w = window.casoraHomeWall(t); return new Date(Date.UTC(w.year, w.month - 1, w.day)); };
  var daysTo = function (d) { return Math.round((d - homeDay(Date.now())) / 86400000); };
  /* Kurzer Wochentag in Versalien in der HA-Sprache (DP-20: „SO/MO/HEUTE“ standen auch englisch da);
     Deutsch unverändert „SO“, „MO“ … */
  var dayUp = function (d) {
    var t = null;
    try { t = d.toLocaleDateString(window.casoraLocale ? window.casoraLocale() : 'de-DE', { weekday: 'short', timeZone: 'UTC' }).replace(/\.$/, ''); } catch (e) { t = null; }
    return (t || DAYS[d.getUTCDay()]).toUpperCase();
  };
  var todayUp = function () { return (window.casoraTr ? window.casoraTr('Heute') : 'Heute').toUpperCase(); };
  var DAYL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var dayName = function (d) {
    return window.casoraDayWord(daysTo(d)) || DAYL[d.getUTCDay()];
  };
  var mins = function (m) {
    m = Number(m); if (!m) return null;
    return m >= 60 ? Math.floor(m / 60) + ' Std.' + (m % 60 ? ' ' + (m % 60) + ' Min.' : '') : m + ' Min.';
  };
  var parseMin = function (desc) { var m = String(desc || '').match(/Total Time:\s*([\d.]+)/); return m ? Math.round(parseFloat(m[1]) / 60) : null; };
  var find = function (root, sel, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) find(n.shadowRoot, sel, out); });
    return out;
  };
  var repaint = function (cls, html) {
    var ha = document.querySelector('home-assistant');
    find(ha && ha.shadowRoot, '.' + cls).forEach(function (n) { n.innerHTML = (window.casoraTr || function (x) { return x; })(html()); });
  };

  /* Nächstes geplantes Rezept direkt aus dem Kalender-Zustand (message/start_time), ohne Abruf. */
  R.next = function (states) {
    var c = states[cal()]; if (!c || !c.attributes || !c.attributes.message) return null;
    var t = utcDay(c.attributes.start_time);   // "2026-12-22 00:00:00" on Home Assistant's clock
    // Six days ahead by the calendar (across 25.10. that is 145 hours).
    if (!t || daysTo(t) > 6) return null;
    return { name: c.attributes.message, when: t, min: parseMin(c.attributes.description) };
  };
  /* Kurzname für die Kachel (24.09.2026): nur der Kern des Gerichts, der volle Name steht im Popup.
     "Reispfanne mit Hähnchen und Pilzen" -> "Reispfanne"; sonst an einer Wortgrenze mit … kürzen. */
  R.short = function (name, max) {
    max = max || 20;
    var full = String(name || '').trim();
    if (full.length <= max) return full;
    var t = full.split(/\s+(?:mit|und|an|auf|nach|in|im|vom|aus|zum|zur)\s+|\s*[,(–—]\s*|\s+-\s+/i)[0].trim() || full;
    if (t.length <= max) return t;
    var cut = t.slice(0, max + 1).replace(/\s+\S*$/, '');
    return (cut.length >= 8 ? cut : t.slice(0, max)).replace(/[\s,.-]+$/, '') + '…';
  };
  R.tile = function (entity, states) {
    // Mealie (issue #140, below): its own week plan; without Mealie the Cookidoo path as before.
    if (R.mealieOn && R.mealieOn()) { R.loadMealie(); return R.mTile().full; }
    var n = R.next(states);
    if (n) return dayName(n.when) + ' · ' + R.short(n.name);
    var s = states[IDEA];
    if (s && s.attributes.status === 'running') return window._casoraAiWait ? window._casoraAiWait('Sucht ein Rezept …', s) : 'Sucht ein Rezept …';
    if (!s || s.state === 'unknown' || s.state === 'unavailable') return 'Nichts geplant';
    var m = mins(s.attributes.minuten);
    return R.short(s.state) + (m ? ' · ' + m : '');
  };

  /* Meal plan, 7 days from the calendar store: a new answer (push, new day) replaces the placeholders in the popup. */
  R.loadCal = function (hass) {
    var C = R.cal;
    if (!hass || !hass.connection || !cal()) return;
    var s = new Date(window.casoraHomeDayStart(Date.now(), hass)), e = new Date(window.casoraHomeDayStart(Date.now(), hass, 7));
    var ask = window.casoraCalendarEvents(hass, cal(), { s: s, e: e });
    if (ask === C.ask) return;
    C.ask = ask;
    ask
      .then(function (r) { if (r.failed) throw r; C.list = r.map(function (ev) {
        var st = ev.start && (ev.start.dateTime || ev.start.date);
        var day = String(st).length === 10;
        return { name: ev.summary, when: day ? utcDay(st) : homeDay(st), at: day ? window.casoraHomeDayTime(st, 720) : Date.parse(st), min: parseMin(ev.description) };
      }).sort(function (a, b) { return a.at - b.at; }); C.err = false; })
      .catch(function () { C.err = true; })
      .then(function () { repaint('hr-cal', R.calHtml); repaint('hr-week', R.weekHtml); repaint('hr-hero', function () { return R.heroHtml(); }); repaint('hr-stage', function () { return R.stageHtml(); }); repaint('hr-line', function () { return R.lineHtml(); }); });
  };
  window.addEventListener('casora-calendar-changed', function () {
    var ha = document.querySelector('home-assistant');
    if (R.cal.ask && ha) R.loadCal(ha.hass);
  });
  R.heroHtml = function (states) {
    var UI = window._casoraUI; if (!UI) return '';
    if (!states) { var ha0 = document.querySelector('home-assistant'); states = (ha0 && ha0.hass && ha0.hass.states) || {}; }
    var nx = R.next(states) || ((R.cal.list || []).filter(function (x) { return daysTo(x.when) <= 6; })[0] || null);
    if (!nx) return UI.hero({ value: R.cal.list ? 'Nichts geplant' : '…', sub: R.cal.list ? 'Speiseplan der nächsten 7 Tage ist leer' : null, center: true });
    return UI.hero({ value: dayName(nx.when) + ': ' + R.short(nx.name), sub: nx.min ? mins(nx.min) : null, center: true });
  };
  /* Popup v3 (prod test 01.11.2026): the stage is the dish of today from the meal plan, else the idea of the week – its
     name large and wrapping (3 lines, then „…“, like issue #3), the time, the reason and the idea's actions as pills.
     The right column holds only the meal plan and the shopping list, so nothing stands twice. */
  R.today = function (states) {
    var n = R.next(states);
    if (n && dayName(n.when) === 'Heute') return n;
    return (R.cal.list || []).filter(function (x) { return dayName(x.when) === 'Heute'; })[0] || null;
  };
  var STAGE_CSS = '<style>.hrs{display:flex;flex-direction:column;gap:6px;min-width:0;}'
    + '.hrs-cap{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--casora-soft-sub, rgba(46,39,33,0.6));}'
    + '.hrs-cap ha-icon{--mdc-icon-size:16px;width:16px;height:16px;display:flex;margin:0 !important;flex:none;color:color-mix(in srgb, var(--casora-color-teal, #4E9E95) 70%, var(--casora-popup-tiles-text-primary, #2E2721));}'
    // white-space:normal – button-card inherits nowrap and the name was cut hard at the plate's edge (prod test 01.11.).
    + '.hrs-n{font-size:26px;font-weight:800;line-height:1.2;letter-spacing:-0.02em;color:var(--casora-popup-tiles-text-primary, #2E2721);'
    + 'display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:normal;overflow-wrap:break-word;hyphens:manual;}'
    + '.hrs-m{font-size:15px;font-weight:600;color:var(--casora-soft-sub, rgba(46,39,33,0.6));}'
    + '.hrs-w{margin-top:6px;font-size:15px;font-weight:500;line-height:1.45;white-space:normal;color:var(--casora-popup-tiles-text-primary, #2E2721);}'
    + '.hrs-b{display:flex;flex-wrap:wrap;gap:10px;}.hrs-b .hui-st-act{flex:0 0 auto;}'
    // Cookidoo button: the brand's green (theme token, cookidoo.de accent g700 – their lighter g500 is only 3 : 1 under
    // white text, g700 5 : 1), white word and symbol, the same in light and dark; full width of the stage.
    + '.hrs .hui-st-act.hrs-ck{margin-top:14px;background:var(--casora-brand-cookidoo, var(--casora-color-green-deep, var(--casora-color-green)));color:#fff;}'
    + '.hrs-ck ha-icon{--mdc-icon-size:20px;width:20px;height:20px;display:flex;color:#fff;}'
    + '.hrs-ck span{min-width:0;overflow:hidden;text-overflow:ellipsis;}</style>';
  /* Cookidoo app (owner 04.11.2026, again after the v3 rework had dropped it): which page and how to open it.
     Page: the shopping list /shopping/<locale> – of the paths every cookidoo.* domain lists in its
     apple-app-site-association (/recipes/recipe/*, /shopping/* …) the one that fits the popup; the meal plan
     (/planning/…) is no app link. Market and locale from the idea's own Cookidoo link (same account), else from HA's
     country and language; unknown → cookidoo.international. */
  var CK_MARKET = { DE: ['de', 'de-DE'], AT: ['at', 'de-AT'], CH: ['ch', 'de-CH', 'fr-CH', 'it-CH'], GB: ['co.uk', 'en-GB'],
    FR: ['fr', 'fr-FR'], ES: ['es', 'es-ES'], IT: ['it', 'it-IT'], PL: ['pl', 'pl-PL'], PT: ['pt', 'pt-PT'],
    BE: ['be', 'nl-BE', 'fr-BE'], CZ: ['cz', 'cs-CZ'], AU: ['com.au', 'en-AU'], CA: ['ca', 'en-CA'], US: ['com', 'en-US'] };
  var CK_LANG = { de: 'DE', fr: 'FR', es: 'ES', it: 'IT', pl: 'PL', pt: 'PT', cs: 'CZ' };
  // A Cookidoo recipe page: an app path on every cookidoo.* domain (apple-app-site-association /recipes/recipe/*).
  var CK_RECIPE = /^https:\/\/cookidoo\.[a-z]{2,3}(?:\.[a-z]{2})?\/recipes\/recipe\/[a-z]{2}(?:-[A-Z]{2})?\/[A-Za-z0-9-]+\/?(?:[?#][^\s"<>]*)?$/;
  R.ckWeb = function (states, hass) {
    var a = ((states || {})[IDEA] || {}).attributes || {};
    var m = /^https:\/\/(cookidoo\.[a-z]{2,3}(?:\.[a-z]{2})?)\/recipes\/recipe\/([a-z]{2}(?:-[A-Z]{2})?)\//.exec(String(a.link || ''));
    if (m) return 'https://' + m[1] + '/shopping/' + m[2];
    var lang = String((hass && (hass.locale && hass.locale.language || hass.language)) || 'de').replace(/_/g, '-');
    var cc = String((hass && hass.config && hass.config.country) || (/^[a-z]{2}-([A-Za-z]{2})$/i.exec(lang) || [])[1] || CK_LANG[lang.slice(0, 2).toLowerCase()] || '').toUpperCase();
    var mk = CK_MARKET[cc];
    if (!mk) return 'https://cookidoo.international/shopping/en';
    var ll = lang.slice(0, 2).toLowerCase();
    var loc = mk.slice(1).filter(function (l) { return l.slice(0, 2) === ll; })[0] || mk[1];
    return 'https://cookidoo.' + mk[0] + '/shopping/' + loc;
  };
  /* How the button opens the app on this device (ua: user agent, haApp: the Home Assistant companion app on Android).
     iOS/iPadOS and desktop: the https page in a new window – the HA app hands window.open to the system
     (openURLInBrowser → UIApplication.open), which follows the Universal Link into the Cookidoo app; without the app
     (and on a computer) cookidoo.de opens. Android: cookidoo.* has assetlinks.json for com.vorwerk.cookidoo
     (cookidoo.com: …cookidoo.us), but which paths the app takes is not public. The HA app starts „app://<package>“
     itself (the app, else its Play Store page); a browser gets an intent: URL with the page as fallback. */
  /* A recipe page (owner 11.12.2026) in the HA app on Android: app:// only starts the app's home screen and an intent:
     forced onto the package fails with a snackbar if the app does not take the path, so the https page goes to the
     HA app's external link handling (ACTION_VIEW): the Cookidoo app if it claims /recipes/recipe/*, else the browser. */
  R.ckTarget = function (web, ua, haApp) {
    if (!/Android/i.test(String(ua || ''))) return { url: web, how: 'open' };
    var pkg = /^https:\/\/cookidoo\.com\//.test(web) ? 'com.vorwerk.cookidoo.us' : 'com.vorwerk.cookidoo';
    if (haApp && CK_RECIPE.test(web)) return { url: web, how: 'assign' };
    if (haApp) return { url: 'app://' + pkg, how: 'assign' };
    return { url: 'intent://' + web.replace(/^https:\/\//, '') + '#Intent;scheme=https;package=' + pkg
      + ';S.browser_fallback_url=' + encodeURIComponent(web) + ';end', how: 'assign' };
  };
  R.ckOpen = function (web) {
    var nav = window.navigator || {};
    var ua = String(nav.userAgent || '');
    var t = R.ckTarget(web, ua, !!window.externalApp || /Home ?Assistant\//i.test(ua));
    if (t.how === 'assign') window.location.assign(t.url);
    else window.open(t.url, '_blank', 'noopener');
  };
  /* recipe: the Cookidoo recipe page the stage shows (owner 11.12.2026) – the button opens it in the app; without one
     the shopping list. Search is no app path in the apple-app-site-association (checked 11.12.2026), so an unknown
     recipe gets no search link. */
  R.ckHtml = function (states, hass, recipe) {
    var t = recipe ? 'Rezept in Cookidoo öffnen' : 'Cookidoo-App öffnen';
    return '<div class="hui-st-act hrs-ck" role="button" tabindex="0" aria-label="' + esc(t) + '" data-casora-ck="1" data-casora-link="'
      + esc(recipe || R.ckWeb(states, hass)) + '"><ha-icon icon="mdi:chef-hat"></ha-icon><span>' + esc(t) + '</span></div>';
  };
  R.stageHtml = function (states) {
    var UI = window._casoraUI; if (!UI || !UI.stage) return '';
    if (!states) { var ha0 = document.querySelector('home-assistant'); states = (ha0 && ha0.hass && ha0.hass.states) || {}; }
    var capHtml = function (icon, text) { return '<div class="hrs-cap"><ha-icon icon="' + esc(icon) + '"></ha-icon><span>' + esc(text) + '</span></div>'; };
    var pillHtml = function (text, attrHtml, primary) {
      return '<div class="hui-st-act' + (primary ? ' pri' : '') + '" role="button" tabindex="0" aria-label="' + esc(text) + '" ' + attrHtml + '><span>' + esc(text) + '</span></div>';
    };
    var hass0 = (function () { var ha1 = document.querySelector('home-assistant'); return ha1 && ha1.hass; })();
    var html, recipe = '';
    var td = R.today(states);
    if (td) {
      // „Heute geplant“ is the status line – the caption names the source instead of saying it twice.
      html = capHtml('mdi:chef-hat', 'Speiseplan') + '<div class="hrs-n">' + esc(td.name) + '</div>'
        + (td.min ? '<div class="hrs-m">' + esc(mins(td.min) + ' · Thermomix') + '</div>' : '');
    } else {
      var s = states[IDEA], a = (s && s.attributes) || {};
      var running = a.status === 'running';
      var has = !!s && s.state !== 'unknown' && s.state !== 'unavailable';
      html = capHtml('mdi:creation', 'Vorschlag von Claude');
      if (running) html += '<div class="hrs-n">' + esc(window._casoraAiWait ? window._casoraAiWait('Claude sucht ein Rezept …', s) : 'Claude sucht ein Rezept …') + '</div>';
      else if (has) {
        html += '<div class="hrs-n">' + esc(s.state) + '</div>'
          + '<div class="hrs-m">' + esc([mins(a.minuten), 'Thermomix'].filter(Boolean).join(' · ')) + '</div>'
          + (a.warum ? '<div class="hrs-w">' + esc(a.warum) + '</div>' : '');
      } else html += '<div class="hrs-n">' + (a.status === 'error' ? 'Keine Idee gefunden' : 'Noch keine Idee') + '</div>';
      // A known Cookidoo recipe goes on the green button below, not on a pill of its own.
      var link = has && !running && CK_RECIPE.test(a.link || '');
      if (link) recipe = a.link;
      var pillsHtml = (has && !running && (a.zutaten || []).length && window.casoraSvc ? pillHtml('Auf die Einkaufsliste', 'data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_rezept_auf_liste'))) + '"', false) : '')
        + (!running && window.casoraSvc ? pillHtml(has ? 'Andere Idee' : 'Idee holen', 'data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_rezept_neu'))) + '"', !has && !link) : '');
      if (pillsHtml) html += '<div class="hrs-b" style="margin-top:10px;">' + pillsHtml + '</div>';
    }
    // The Cookidoo app under both stages (today's dish and the idea): the whole popup is Cookidoo's meal plan and list.
    html += R.ckHtml(states, hass0, recipe);
    return UI.stage('content', { html: STAGE_CSS + '<div class="hrs">' + html + '</div>' });
  };
  /* Status line (§3): a short word – what the stage is – never the recipe's name again (prod test 01.11.2026: the name
     stood in the head a second time). */
  R.lineHtml = function (states) {
    var UI = window._casoraUI; if (!UI || !UI.line) return '';
    if (!states) { var ha0 = document.querySelector('home-assistant'); states = (ha0 && ha0.hass && ha0.hass.states) || {}; }
    if (R.today(states)) return UI.line('Heute geplant', []);
    var s = states[IDEA], a = (s && s.attributes) || {};
    if (a.status === 'running') return UI.line(window._casoraAiWait ? window._casoraAiWait('Sucht ein Rezept …', s) : 'Sucht ein Rezept …', []);
    return UI.line(s && s.state !== 'unknown' && s.state !== 'unavailable' ? 'Idee der Woche' : 'Nichts geplant', []);
  };
  /* Weich: Speiseplan mit Datums-Plakette (FR / 3) statt sieben gleicher Besteck-Symbole –
     der Tag ist die eigentliche Information. Heute in Akzentfarbe, Zeilen schlanker. */
  // d03-11 (§6): one plate per section, rows without a gap and a hairline between them – the plate of UI.group
  // (softGroup) from the same --casora-pv-* tokens; their fallbacks are the single pills of before.
  // $B = the list, $R = its rows (fixed class names only).
  var PLATE_RULES = '$B{display:flex;flex-direction:column;gap:var(--casora-pv-stack-gap, 8px);background:var(--casora-pv-stack-fill, transparent);'
    + 'border-radius:var(--casora-pv-stack-radius, 0px);overflow:var(--casora-pv-stack-overflow, visible);}'
    + '$R{position:relative;background:var(--casora-pv-row-fill, var(--casora-soft-row-fill, rgba(140,115,90,0.07)));'
    + 'border-radius:var(--casora-pv-row-radius, var(--casora-popup-row-radius, 24px));}'
    + '$R + $R::before{content:"";position:absolute;top:0;right:0;height:1px;pointer-events:none;'
    + 'left:var(--casora-pv-divider-inset, 0px);background:var(--casora-pv-divider, transparent);}';
  var PLATE_HRW = PLATE_RULES.replace(/\$B/g, '.hrw').replace(/\$R/g, '.hrw-r');
  var PLATE_HRL = PLATE_RULES.replace(/\$B/g, '.hrl').replace(/\$R/g, '.hrl-r');
  var CAL_CSS = '<style>.hrw{text-align:left;}' + PLATE_HRW
    + '.hrw-r{display:flex;align-items:center;gap:12px;min-height:var(--casora-soft-row-h, 58px);box-sizing:border-box;padding:var(--casora-soft-row-pad, 10px 16px 10px 10px);}'
    + '.hrw-b{flex:none;width:var(--casora-soft-icon-size, 38px);height:var(--casora-soft-icon-size, 38px);border-radius:var(--casora-soft-icon-radius, 50%);display:flex;flex-direction:column;align-items:center;justify-content:center;'
    + 'background:var(--casora-soft-icon-off, rgba(140,115,90,0.12));color:var(--casora-popup-tiles-text-primary, #2E2721);line-height:1;}'
    // 10 px in full ink: 9 px at .7 fell to 2,7 : 1 (review 2, DD-18).
    + '.hrw-b b{font-size:10px;font-weight:700;letter-spacing:.04em;}'
    + '.hrw-b span{font-size:14px;font-weight:700;margin-top:1px;font-variant-numeric:tabular-nums;}'
    // Today's plaque: the ink inkOn picks; the dark one is darkened further, and the weekday keeps full ink – the
    // see-through dark glyph at .85 was 3,4 : 1 on teal (10 px text needs 4,5 : 1).
    + '.hrw-r.now .hrw-b{background:var(--casora-soft-icon-on, #276B64);color:' + esc((function () {
      var ink = (window._casoraInkOn && window._casoraInkOn('var(--casora-soft-icon-on, #276B64)', 4.5)) || 'var(--casora-soft-glyph, #fff)';
      return /glyph-dark/.test(ink) ? 'color-mix(in srgb, ' + ink + ' 45%, black)' : ink;
    })()) + ';}'
    + '.hrw-t{flex:1;min-width:0;}'
    + '.hrw-n{font-size:14.5px;font-weight:700;letter-spacing:-0.01em;color:var(--casora-popup-tiles-text-primary, #2E2721);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
    + '.hrw-s{font-size:12.5px;font-weight:500;color:var(--casora-soft-sub, rgba(46,39,33,0.6));margin-top:1px;}'
    + '.hrw-m{flex:none;font-size:12.5px;font-weight:600;color:var(--casora-soft-sub, rgba(46,39,33,0.6));}</style>';
  R.calSoft = function () {
    var C = R.cal, HH = window._casoraHH;
    var lbl = HH.label('Speiseplan');
    var row = function (cls, badge, name, sub, right) {
      return '<div class="hrw-r' + cls + '">' + badge + '<div class="hrw-t"><div class="hrw-n">' + esc(name) + '</div>'
        + (sub ? '<div class="hrw-s">' + esc(sub) + '</div>' : '') + '</div>' + (right ? '<div class="hrw-m">' + esc(right) + '</div>' : '') + '</div>';
    };
    var empty = '<div class="hrw-b"><ha-icon icon="mdi:calendar-blank-outline" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;"></ha-icon></div>';
    if (!C.list) return CAL_CSS + lbl + '<div class="hrw">' + row('', empty, C.err ? 'Speiseplan nicht verfügbar' : 'Wird geladen …') + '</div>';
    if (!C.list.length) return CAL_CSS + lbl + '<div class="hrw">' + row('', empty, 'Nichts geplant', 'In der Cookidoo-App auf "Meine Woche" planen') + '</div>';
    return CAL_CSS + lbl + '<div class="hrw">' + C.list.map(function (x) {
      var dn = dayName(x.when), rel = dn === 'Heute' || dn === 'Morgen';
      return row(dn === 'Heute' ? ' now' : '', '<div class="hrw-b"><b>' + esc(dayUp(x.when)) + '</b><span>' + x.when.getUTCDate() + '</span></div>',
        x.name, rel ? dn : null, x.min ? mins(x.min) : null);
    }).join('') + '</div>';
  };
  /* Weich, breit: Wochenleiste – sieben Tage nebeneinander (heute hervorgehoben, freie Tage
     als Strich). Schmal (Handy) dieselbe Liste wie sonst, sieben Kacheln wären dort zu eng. */
  // #week (Feld der Karte) schnitt den Schatten der „Heute“-Kachel hart ab (popup-raender, 14.10.2026).
  var WEEK_CSS = '<style>#week{overflow:visible !important;}.hrk-w{display:none;}'
    + '@media (min-width: 761px) { .hrk-w{display:block;} .hrk-l{display:none;} }'
    + '.hrk{display:grid;grid-template-columns:repeat(7, minmax(0, 1fr));gap:8px;text-align:left;}'
    + '.hrk-d{min-height:104px;box-sizing:border-box;padding:12px 10px 12px 12px;border-radius:20px;display:flex;flex-direction:column;'
    + 'background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));}'
    + '.hrk-d.now{background:var(--casora-soft-row-selected, #fff);box-shadow:var(--casora-soft-row-selected-shadow, none);}'
    + '.hrk-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 5px;min-width:0;color:var(--casora-soft-sub, rgba(46,39,33,0.6));}'
    + '.hrk-h b{font-size:11px;font-weight:700;letter-spacing:.08em;}'
    + '.hrk-h span{font-size:17px;font-weight:700;color:var(--casora-popup-tiles-text-primary, #2E2721);font-variant-numeric:tabular-nums;}'
    + '.hrk-d.now .hrk-h b, .hrk-d.now .hrk-h span{color:var(--casora-soft-icon-on, #276B64);}'
    + '.hrk-n{margin-top:auto;padding-top:10px;font-size:13px;font-weight:700;line-height:1.25;letter-spacing:-0.01em;color:var(--casora-popup-tiles-text-primary, #2E2721);'
    /* white-space:normal: button-card inherits nowrap – the name then never wrapped and was cut without „…“
       (issue #3). Two lines, then an ellipsis; a word longer than the cell breaks, never one that fits (no hyphenation: „Ter-min“). */
    + 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:normal;overflow-wrap:break-word;hyphens:manual;}'
    + '.hrk-n.off{color:var(--casora-soft-sub, rgba(46,39,33,0.45));font-weight:500;}'
    + '.hrk-m{font-size:11.5px;font-weight:500;color:var(--casora-soft-sub, rgba(46,39,33,0.6));margin-top:2px;}</style>';
  R.weekHtml = function () {
    var C = R.cal, HH = window._casoraHH;
    var strip = '';
    if (C.list) {
      var t0 = homeDay(Date.now());
      for (var i = 0; i < 7; i++) {
        // Calendar days, not 24 h steps: in the week the clocks change, Monday was a second Sunday (gate 24.10.2026).
        var d = new Date(+t0 + i * 86400000);   // UTC days have 24 hours
        var meals = C.list.filter(function (x) { return +x.when === +d; });
        var m0 = meals[0];
        strip += '<div class="hrk-d' + (i === 0 ? ' now' : '') + '"><div class="hrk-h"><b>' + esc(i === 0 ? todayUp() : dayUp(d)) + '</b><span>' + d.getUTCDate() + '</span></div>'
          + (m0 ? '<div class="hrk-n">' + esc(m0.name) + (meals.length > 1 ? ' +' + (meals.length - 1) : '') + '</div>' + (m0.min ? '<div class="hrk-m">' + esc(mins(m0.min)) + '</div>' : '')
            : '<div class="hrk-n off">–</div>') + '</div>';
      }
    }
    return WEEK_CSS + '<div class="hrk-w">' + HH.label('Speiseplan') + (C.list ? '<div class="hrk">' + strip + '</div>' : R.calSoft().replace(HH.label('Speiseplan'), '')) + '</div>'
      + '<div class="hrk-l">' + R.calSoft() + '</div>';
  };
  R.calHtml = function () {
    var UI = window._casoraUI, C = R.cal;
    if (window._casoraHH && window._casoraHH.on()) return R.calSoft();
    if (!C.list) return UI.group([{ icon: 'mdi:calendar-blank-outline', iconTone: 'rgba(255,255,255,0.18)', label: C.err ? 'Speiseplan nicht verfügbar' : 'Wird geladen …' }], 'Speiseplan');
    if (!C.list.length) return UI.group([{ icon: 'mdi:calendar-blank-outline', iconTone: 'rgba(255,255,255,0.18)', label: 'Nichts geplant', sub: 'In der Cookidoo-App auf "Meine Woche" planen' }], 'Speiseplan');
    return UI.group(C.list.map(function (x) {
      return { icon: 'mdi:silverware-fork-knife', iconTone: dayName(x.when) === 'Heute' ? 'accent' : 'rgba(255,255,255,0.18)',
        label: x.name, sub: dayName(x.when) + (x.min ? ' · ' + mins(x.min) : '') };
    }), 'Speiseplan');
  };

  /* Einkaufsliste: Cookidoo-Einkaufsliste (Zutaten geplanter Rezepte, nur abhaken) und
     "Zusätzliche Käufe" (dorthin schreibt "Auf die Einkaufsliste"). Beide per WS geladen,
     neu sobald sich eine der beiden Listen ändert. Erledigte eingeklappt. */
  R.loadTodo = function (hass, key) {
    var T = R.todo;
    if (T.busy || T.key === key || !hass || !hass.callWS) return;
    T.busy = true;
    var get = function (id) {
      if (!id) return Promise.resolve([]);
      return hass.callWS({ type: 'todo/item/list', entity_id: id })
        .then(function (r) { return ((r && r.items) || []).map(function (i) { i._list = id; return i; }); })
        .catch(function () { return []; });
    };
    Promise.all(R.todoIds(hass).map(get))
      .then(function (r) { T.items = [].concat.apply([], r); T.err = false; T.key = key; })
      .catch(function () { T.err = true; })
      .then(function () { T.busy = false; repaint('hr-todo', R.todoHtml); });
  };
  /* Zutat → Icon + Kategorienfarbe (erstes passendes Stichwort gewinnt). */
  var FOOD = [
    [/käse|parmesan|mozzarella|feta|gouda|emmentaler|ricotta|mascarpone/, 'mdi:cheese', '#FFD60A'],
    [/milch|sahne|joghurt|quark|schmand|crème|creme|butter/, 'mdi:cup', '#64D2FF'],
    [/\beier?\b/, 'mdi:egg', '#FFD60A'],
    [/nudel|pasta|makkaroni|spaghetti|penne|lasagne|tortellini/, 'mdi:pasta', '#FF9F0A'],
    [/reis\b|risotto/, 'mdi:rice', '#FF9F0A'],
    [/mehl|zucker|grieß|haferflocken|stärke|backpulver|hefe/, 'mdi:sack', '#FF9F0A'],
    [/brot|brötchen|baguette|toast/, 'mdi:baguette', '#FF9F0A'],
    [/hähnchen|huhn|hühn|pute|rind|schwein|hack|speck|schinken|wurst|fleisch|lamm/, 'mdi:food-drumstick', '#FF453A'],
    [/fisch|lachs|thunfisch|garnele|shrimp|kabeljau/, 'mdi:fish', '#0A84FF'],
    [/pilz|champignon/, 'mdi:mushroom', '#AC8E68'],
    [/zitrone|limette|orange|apfel|birne|banane|beere|obst/, 'mdi:fruit-citrus', '#FFD60A'],
    [/wein\b|weißwein|rotwein/, 'mdi:bottle-wine', '#BF5AF2'],
    [/öl\b|olivenöl|rapsöl/, 'mdi:bottle-tonic-outline', '#FFD60A'],
    [/brühe|fond|gewürzpaste/, 'mdi:pot-steam', '#FF9F0A'],
    [/wasser/, 'mdi:water', '#64D2FF'],
    [/salz|pfeffer|curry|muskat|paprikapulver|zimt|kreuzkümmel|gewürz|chili/, 'mdi:shaker-outline', '#FF9F0A'],
    [/petersilie|basilikum|schnittlauch|koriander|thymian|rosmarin|kräuter|salat|spinat|rucola/, 'mdi:leaf', '#30D158'],
    [/kürbis|kartoffel|karotte|möhre|zwiebel|schalotte|knoblauch|lauch|zucchini|paprika|tomate|gurke|brokkoli|blumenkohl|sellerie|gemüse|erbse|bohne|linse|mais/, 'mdi:carrot', '#30D158'],
  ];
  var foodOf = function (name) {
    var n = String(name || '').toLowerCase();
    for (var i = 0; i < FOOD.length; i++) if (FOOD[i][0].test(n)) return FOOD[i];
    return [null, 'mdi:basket-outline', 'rgba(255,255,255,0.55)'];
  };
  // The shopping list card (36-shopping.js) gives its items the same icons.
  R.foodOf = foodOf;
  /* Weich: Kategorienfarben aus der Weich-Palette statt greller iOS-Systemfarben; das neutrale
     Korb-Symbol (sonst weiß auf Sand, kaum sichtbar) in der gedämpften Symbolfarbe. */
  var SOFT_FOOD = { '#FFD60A': 'var(--casora-color-yellow)', '#64D2FF': 'var(--casora-color-blue)',
    '#FF9F0A': 'var(--casora-color-orange)', '#FF453A': 'var(--casora-color-red)', '#0A84FF': 'var(--casora-color-blue)',
    '#AC8E68': 'var(--casora-color-sand, #9A8672)', '#BF5AF2': 'var(--casora-color-pink)', '#30D158': 'var(--casora-color-green)',
    'rgba(255,255,255,0.55)': 'var(--casora-soft-glyph-off, rgba(58,50,43,0.55))' };
  // A list item's symbol and its colour in the current look (the tasks tile uses them too); f[0] is null without a match.
  R.foodLook = function (name, soft) { var f = foodOf(name); return soft && SOFT_FOOD[f[2]] ? [f[0], f[1], SOFT_FOOD[f[2]]] : f; };
  R.todoHtml = function () {
    var UI = window._casoraUI, T = R.todo, K = UI.tokens;
    var head = function (t) { return '<div style="font-family:' + K.font + ';font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);text-align:left;color:var(--casora-h15-c, ' + K.ink + ');padding:0 4px 8px;">' + esc(t) + '</div>'; };
    if (!T.items) return UI.group([{ icon: 'mdi:cart-outline', iconTone: 'rgba(255,255,255,0.18)', label: T.err ? 'Einkaufsliste nicht verfügbar' : 'Wird geladen …' }], 'Einkaufsliste');
    var open = T.items.filter(function (i) { return i.status !== 'completed'; });
    var done = T.items.filter(function (i) { return i.status === 'completed'; });
    var css = '<style>'
      + '.hrl{background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);overflow:hidden;'
      +   'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);'
      +   'font-family:' + K.font + ';text-align:left;}'
      + '.hrl-r{display:flex;align-items:center;gap:12px;min-height:52px;padding:6px 16px;cursor:pointer;-webkit-tap-highlight-color:transparent;}'
      + '.hrl-r + .hrl-r{border-top:1px solid var(--casora-popup-divider, rgba(255,255,255,0.08));}'
      + '@media (hover:hover){.hrl-r:hover{background:var(--casora-popup-row-hover, rgba(255,255,255,0.045));}}'
      + '.hrl-i{width:32px;height:32px;flex:none;border-radius:9px;display:grid;place-items:center;pointer-events:none;}'
      + '.hrl-t{flex:1;min-width:0;pointer-events:none;}'
      + '.hrl-n{font-size:16px;color:' + K.ink + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '.hrl-s{font-size:13px;color:' + K.ink3 + ';margin-top:1px;}'
      + '.hrl-d .hrl-n{color:' + K.ink3 + ';text-decoration:line-through;}'
      + '.hrl-d .hrl-i{opacity:.45;}'
      + '.hrl-c{display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 26px;width:26px;height:26px;pointer-events:none;}'
      + '</style>';
    /* Weich: Etikett darüber, die Zeilen auf einer Platte wie UI.group (d03-11, §6); die Haken bleiben dieselben Zeilen. */
    var sf = window._casoraHH && window._casoraHH.on();
    if (sf) css += '<style>.hrl{box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;}' + PLATE_HRL
      + '.hrl-r{min-height:var(--casora-soft-row-h, 58px);box-sizing:border-box;padding:var(--casora-soft-row-pad, 10px 16px 10px 10px);transition:background-color .18s ease;}'
      + '.hrl-r + .hrl-r{border-top:none;}'
      + '@media (hover:hover){.hrl-r:hover{background:var(--casora-soft-row-hover, rgba(140,115,90,0.11));}}'
      + '.hrl-i{width:var(--casora-soft-icon-size, 38px);height:var(--casora-soft-icon-size, 38px);border-radius:var(--casora-soft-icon-radius, 50%);}'
      + '.hrl-n{font-size:var(--casora-soft-row-fs, 14.5px);font-weight:700;letter-spacing:-0.01em;}'
      + '.hrl-s{font-size:var(--casora-soft-sub-fs, 12.5px);font-weight:500;color:var(--casora-soft-sub, ' + K.ink2 + ');}'
      + '.hrl-c ha-icon{color:var(--casora-soft-glyph-off, rgba(58,50,43,0.55)) !important;}'
      + '.hrl-d .hrl-c ha-icon{color:var(--casora-popup-ui-good, #30D158) !important;}</style>';
    /* Haken statt Kästchen: offen = blasser Umriss-Haken, erledigt = grüner gefüllter Haken. */
    var tick = function (isDone) {
      return '<ha-icon icon="' + (isDone ? 'mdi:check-circle' : 'mdi:check-circle-outline') + '" style="--mdc-icon-size:26px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;line-height:0;color:'
        + (isDone ? 'var(--casora-popup-ui-good, #30D158)' : 'rgba(255,255,255,0.28)') + ';"></ha-icon>';
    };
    var row = function (i, isDone) {
      var f = foodOf(i.summary);
      if (sf && SOFT_FOOD[f[2]]) f = [f[0], f[1], SOFT_FOOD[f[2]]];
      var svc = { domain: 'todo', service: 'update_item', data: { item: i.uid || i.summary, status: isDone ? 'needs_action' : 'completed' }, target: { entity_id: i._list } };
      return '<div class="hrl-r' + (isDone ? ' hrl-d' : '') + '" data-casora-svc="' + esc(JSON.stringify(svc)) + '">'
        // Soft: the symbol leans to the text colour (as a chosen moon's symbol) – light green and blue on their own
        // tint were 2,1 and 2,7 : 1 on the light plate (3 : 1 needed).
        + '<div class="hrl-i" style="background:color-mix(in srgb, ' + f[2] + ' 22%, transparent);"><ha-icon icon="' + f[1] + '" style="--mdc-icon-size:19px;width:19px;height:19px;display:flex;color:'
        + esc(sf ? 'color-mix(in srgb, ' + f[2] + ' 65%, ' + K.ink + ')' : f[2]) + ';"></ha-icon></div>'
        + '<div class="hrl-t"><div class="hrl-n">' + esc(i.summary) + '</div>' + (i.description ? '<div class="hrl-s">' + esc(i.description) + '</div>' : '') + '</div>'
        + '<span class="hrl-c">' + tick(isDone) + '</span></div>';
    };
    var rows = open.map(function (i) { return row(i, false); }).join('');
    var okC = sf ? 'var(--casora-color-green)' : '#30D158';
    if (!open.length) rows += '<div class="hrl-r" style="cursor:default;"><div class="hrl-i" style="background:' + (sf ? 'color-mix(in srgb, ' + okC + ' 22%, transparent)' : 'rgba(48,209,88,0.2)') + ';"><ha-icon icon="mdi:cart-check" style="--mdc-icon-size:19px;width:19px;height:19px;display:flex;color:' + okC + ';"></ha-icon></div>'
      + '<div class="hrl-t"><div class="hrl-n">Alles eingekauft</div>' + (done.length ? '' : '<div class="hrl-s">Einkaufsliste ist leer</div>') + '</div></div>';
    if (done.length) {
      rows += '<div class="hrl-r" data-hr-done=""><div class="hrl-i" style="background:rgba(255,255,255,0.08);"><ha-icon icon="' + (T.showDone ? 'mdi:chevron-up' : 'mdi:chevron-down') + '" style="--mdc-icon-size:19px;width:19px;height:19px;display:flex;color:' + K.ink3 + ';"></ha-icon></div>'
        + '<div class="hrl-t"><div class="hrl-n" style="color:' + K.ink3 + ';">' + done.length + ' erledigt</div></div>'
        + '<div class="hrl-s" style="flex:none;pointer-events:none;">' + (T.showDone ? 'Ausblenden' : 'Anzeigen') + '</div></div>';
      if (T.showDone) rows += done.map(function (i) { return row(i, true); }).join('');
    }
    /* Info-Popup (24.09.2026): Überschrift in der Karte. */
    if (sf) return css + window._casoraHH.label('Einkaufsliste' + (open.length ? ' · ' + open.length + ' offen' : '')) + '<div class="hrl">' + rows + '</div>';
    return css + '<div class="hrl">' + head('Einkaufsliste' + (open.length ? ' · ' + open.length + ' offen' : '')).replace('padding:0 4px 8px;', 'padding:var(--casora-popup-row-pad-y, 8px) var(--casora-popup-row-pad-x, 16px) 10px;') + rows + '</div>';
  };

  /* ── Mealie (issue #140): a second source of the same tile and popup ──────────────────────────────────────────
     With HA's mealie integration (entities of platform „mealie“: one calendar per meal type, shopping lists as
     todo) the tile and the popup show Mealie's week instead of Cookidoo and the idea of the week. The data comes
     from Casora's websocket casora/mealie/plan (mealie_plan.py: mealie.get_mealplan for today … +6 days and
     mealie.get_recipe for the featured dish), kept five minutes. Today's dish is dinner, else lunch, else breakfast
     (the server picks it, mealie_plan.MAIN); with nothing today the next planned day. Without Mealie nothing here
     runs and the Cookidoo path stays as it was. */
  var MEAL_TYPES = { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', side: 'Beilage',
    dessert: 'Dessert', snack: 'Snack', drink: 'Getränk' };
  var ML = R.ml = { data: null, ts: 0, day: '', busy: false, err: false };
  var hassNow = function () { var ha = document.querySelector('home-assistant'); return ha && ha.hass; };
  var mlMemo = { reg: null, out: null };
  /* Mealie's entities by registry platform and translation_key (never by entity id): calendars, shopping lists. */
  R.mealieReg = function (hass) {
    var reg = (hass && hass.entities) || null;
    if (!reg) return { cals: [], lists: [] };
    if (mlMemo.reg === reg && mlMemo.out) return mlMemo.out;
    var cals = [], lists = [];
    Object.keys(reg).forEach(function (eid) {
      var e = reg[eid];
      if (!e || e.platform !== 'mealie') return;
      if (eid.indexOf('calendar.') === 0 && MEAL_TYPES[e.translation_key]) cals.push(eid);
      else if (eid.indexOf('todo.') === 0 && e.translation_key === 'shopping_list') lists.push(eid);
    });
    mlMemo.reg = reg; mlMemo.out = { cals: cals.sort(), lists: lists.sort() };
    return mlMemo.out;
  };
  R.mealieOn = function (hass) { return R.mealieReg(hass || hassNow()).cals.length > 0; };
  var todayIso = function () { return homeDay(Date.now()).toISOString().slice(0, 10); };   // the day mealie_plan.py plans from
  /* Kick only the recipe tiles (their state_display calls this module), not every card of the dashboard. */
  var kickTiles = function () {
    if (!window.casoraKickAll) return;
    window.casoraKickAll('mealie', function (el) { var c = el._config || el.config || {}; return String(c.state_display || '').indexOf('_casoraRecipe') > -1; });
  };
  R.loadMealie = function (hass, force) {
    hass = hass || hassNow();
    if (ML.busy || !hass || !hass.callWS) return;
    if (!force && ML.ts && Date.now() - ML.ts < 300000 && ML.day === todayIso()) return;
    ML.busy = true;
    Promise.resolve(hass.callWS({ type: 'casora/mealie/plan' }))
      .then(function (r) { ML.data = r || null; ML.err = false; })
      .catch(function () { ML.err = true; })
      .then(function () {
        ML.busy = false; ML.ts = Date.now(); ML.day = todayIso();
        ['hr-mstage', 'hr-mline', 'hr-mweek', 'hr-ming', 'hr-msteps'].forEach(function (c) { repaint(c, function () { return R.mSecHtml(c.slice(3)); }); });
        kickTiles();
        // The open dashboard asks again after five minutes: the tile's next drawing calls loadMealie.
        clearTimeout(ML.timer); ML.timer = setTimeout(kickTiles, 300500);
      });
  };
  /* null while loading, then 'none' / 'unavailable' / 'ok'. */
  R.mState = function () {
    if (!ML.data) return ML.err ? 'unavailable' : null;
    return ML.data.state || 'unavailable';
  };
  R.mFeatured = function () { return R.mState() === 'ok' ? (ML.data.featured || null) : null; };
  var servText = function (m) {
    if (m.servings) return m.servings === 1 ? '1 Portion' : String(m.servings).replace('.', ',') + ' Portionen';
    return m.yield_text || null;
  };
  /* time · servings · first tag, as far as Mealie knows them. */
  R.mDetails = function (m, tags) {
    if (!m || m.note) return [];
    return [m.minutes ? mins(m.minutes) : m.time_text, servText(m)].concat((m.tags || []).slice(0, tags == null ? 1 : tags)).filter(Boolean);
  };
  var mName = function (m) { return (m && m.name) || (m && m.note ? 'Notiz' : 'Ohne Namen'); };
  /* Tile: „Heute · Kürbissuppe“ and, where it fits, the details behind it (casoraStateFit takes the short form). */
  R.mTile = function () {
    var st = R.mState();
    if (!st) return { full: 'Wird geladen …', short: null };
    if (st === 'unavailable') return { full: 'Nicht verfügbar', short: null };
    var f = R.mFeatured();
    if (!f) return { full: 'Nichts geplant', short: null };
    var when = utcDay(f.date), head = (when ? dayName(when) : 'Heute') + ' · ' + R.short(mName(f));
    var det = R.mDetails(f);
    return { full: det.length ? head + ' · ' + det.join(' · ') : head, short: det.length ? head : null };
  };
  R.tileShort = function () {
    if (!R.mealieOn(hassNow())) return null;
    return R.mTile().short;
  };
  var M_CSS = '<style>'
    + '.hrm-img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:var(--casora-popup-row-radius, 20px);margin-bottom:8px;'
    + 'background:var(--casora-soft-control-fill, rgba(140,115,90,0.10));}'
    + '.hrm-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;}'
    + '.hrm-tag{font-size:12px;font-weight:600;line-height:1;padding:6px 10px;border-radius:999px;white-space:nowrap;'
    + 'background:var(--casora-soft-control-fill, rgba(140,115,90,0.10));color:var(--casora-soft-sub, rgba(46,39,33,0.7));}'
    + '.hrs-w.hrm-d{display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;}'
    + '.hrm-day .hrw-t{display:flex;flex-direction:column;gap:6px;}'
    + '.hrm-day .hrw-n{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}'
    + '.hrm-off{color:var(--casora-soft-sub, rgba(46,39,33,0.55)) !important;font-weight:500 !important;}'
    + '.hrm-pl{background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:14px 18px;text-align:left;'
    + 'box-shadow:var(--casora-popup-plate-shadow, none);}'
    + '.hrm-pl ul{margin:0;padding-left:18px;font-size:15px;font-weight:500;line-height:1.6;color:var(--casora-popup-tiles-text-primary, #2E2721);white-space:normal;}'
    + '.hrm-pl li.h{list-style:none;margin:8px 0 2px -18px;font-size:13px;font-weight:700;color:var(--casora-soft-sub, rgba(46,39,33,0.7));}'
    + '.hrm-pl li.h:first-child{margin-top:0;}'
    + '.hrm-st{display:flex;gap:12px;align-items:flex-start;padding:10px 0;}'
    + '.hrm-st + .hrm-st{border-top:1px solid var(--casora-pill-divider, rgba(140,115,90,0.14));}'
    + '.hrm-no{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;'
    + 'background:var(--casora-soft-icon-off, rgba(140,115,90,0.12));color:var(--casora-popup-tiles-text-primary, #2E2721);}'
    + '.hrm-tx{flex:1;min-width:0;font-size:15px;font-weight:500;line-height:1.5;white-space:normal;overflow-wrap:break-word;color:var(--casora-popup-tiles-text-primary, #2E2721);}'
    + '.hrm-tx b{display:block;font-size:13px;font-weight:700;color:var(--casora-soft-sub, rgba(46,39,33,0.7));}'
    + '.hrm-pl .hui-more{margin-top:4px;}'
    + '</style>';
  var LONG = 12;     // §6: from 12 lines the first 12 and „Alle (n) anzeigen“
  var STEPS = 4;     // steps are long text: the first four, the rest behind „Alle (n) anzeigen“
  R.mStageHtml = function () {
    var UI = window._casoraUI; if (!UI || !UI.stage) return '';
    var capHtml = function (icon, text) { return '<div class="hrs-cap"><ha-icon icon="' + esc(icon) + '"></ha-icon><span>' + esc(text) + '</span></div>'; };
    var st = R.mState(), f = R.mFeatured(), bodyHtml;
    if (!st) bodyHtml = capHtml('mdi:silverware-fork-knife', 'Speiseplan') + '<div class="hrs-n">Wird geladen …</div>';
    else if (st === 'unavailable') bodyHtml = capHtml('mdi:silverware-fork-knife', 'Speiseplan') + '<div class="hrs-n">Mealie nicht erreichbar</div>';
    else if (!f) bodyHtml = capHtml('mdi:silverware-fork-knife', 'Speiseplan') + '<div class="hrs-n">Nichts geplant</div>'
      + '<div class="hrs-w">In Mealie für die nächsten 7 Tage planen</div>';
    else {
      var when = utcDay(f.date), dn = when ? dayName(when) : 'Heute';
      var det = f.detail || {};
      var meta = [f.minutes ? mins(f.minutes) : f.time_text, servText(f)].filter(Boolean);
      var desc = f.note ? f.text : det.description;
      bodyHtml = (f.image ? '<img class="hrm-img" src="' + window.casoraSafeUrl(f.image) + '" alt="" loading="lazy" decoding="async">' : '')
        // The caption names the meal (and the day when it is not today) – „Heute geplant“ is the status line.
        + capHtml(f.note ? 'mdi:note-text-outline' : 'mdi:silverware-fork-knife', (MEAL_TYPES[f.type] || 'Speiseplan') + (dn === 'Heute' ? '' : ' · ' + dn))
        + '<div class="hrs-n">' + esc(mName(f)) + '</div>'
        + (meta.length ? '<div class="hrs-m">' + esc(meta.join(' · ')) + '</div>' : '')
        + ((f.tags || []).length ? '<div class="hrm-tags">' + f.tags.slice(0, 4).map(function (t) { return '<span class="hrm-tag">' + esc(t) + '</span>'; }).join('') + '</div>' : '')
        + (desc ? '<div class="hrs-w hrm-d">' + esc(desc) + '</div>' : '');
    }
    return UI.stage('content', { html: STAGE_CSS + M_CSS + '<div class="hrs">' + bodyHtml + '</div>' });
  };
  R.mLineHtml = function () {
    var UI = window._casoraUI; if (!UI || !UI.line) return '';
    var st = R.mState(), f = R.mFeatured();
    if (!st) return UI.line('Wird geladen …', []);
    if (st === 'unavailable') return UI.line('Nicht erreichbar', []);
    if (!f) return UI.line('Nichts geplant', []);
    var when = utcDay(f.date);
    return UI.line(when && dayName(when) === 'Heute' ? 'Heute geplant' : 'Nächstes Gericht', []);
  };
  /* The week: one row per day (date plaque like the Cookidoo plan), each meal with its type and time. */
  R.mWeekHtml = function () {
    var HH = window._casoraHH, lblHtml = HH ? HH.label('Speiseplan') : '';
    var rowHtml = function (now, badgeHtml, innerHtml) { return '<div class="hrw-r hrm-day' + (now ? ' now' : '') + '">' + badgeHtml + '<div class="hrw-t">' + innerHtml + '</div></div>'; };
    var plainHtml = '<div class="hrw-b"><ha-icon icon="mdi:calendar-blank-outline" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;"></ha-icon></div>';
    var st = R.mState();
    if (st !== 'ok') return CAL_CSS + M_CSS + lblHtml + '<div class="hrw">' + rowHtml(false, plainHtml, '<div class="hrw-n">' + (st ? 'Speiseplan nicht verfügbar' : 'Wird geladen …') + '</div>') + '</div>';
    var days = ML.data.days || [];
    return CAL_CSS + M_CSS + lblHtml + '<div class="hrw">' + days.map(function (d, i) {
      var when = utcDay(d.date); if (!when) return '';
      var badgeHtml = '<div class="hrw-b"><b>' + esc(dayUp(when)) + '</b><span>' + when.getUTCDate() + '</span></div>';
      var innerHtml = (d.meals || []).length ? d.meals.map(function (m) {
        var sub = [MEAL_TYPES[m.type] || m.type].concat(m.minutes ? [mins(m.minutes)] : []).join(' · ');
        return '<div><div class="hrw-n">' + esc(mName(m)) + '</div><div class="hrw-s">' + esc(sub) + '</div></div>';
      }).join('') : '<div class="hrw-n hrm-off">Nichts geplant</div>';
      return rowHtml(i === 0, badgeHtml, innerHtml);
    }).join('') + '</div>';
  };
  R.mIngHtml = function () {
    var f = R.mFeatured(), det = f && f.detail, HH = window._casoraHH, UI = window._casoraUI;
    var ing = (det && det.ingredients) || [];
    if (!ing.length) return '';
    var lines = ing.filter(function (x) { return x.text; }).length;
    var liHtml = function (x) { return x.title ? '<li class="h">' + esc(x.title) + '</li>' : '<li>' + esc(x.text) + '</li>'; };
    var cut = ing.length, seen = 0;
    if (lines > LONG) for (var i = 0; i < ing.length; i++) { if (ing[i].text && ++seen > LONG) { cut = i; break; } }
    var rest = ing.slice(cut);
    var serv = servText(f);
    var labelHtml = HH ? HH.label('Zutaten' + (serv ? ' · ' + serv : '')) : '';
    var shownHtml = ing.slice(0, cut).map(liHtml).join(''), restHtml = rest.map(liHtml).join('');
    return M_CSS + labelHtml
      + '<div class="hrm-pl"><ul>' + shownHtml + '</ul>'
      + (rest.length && UI && UI.more ? UI.more('mealie-ing', '<ul>' + restHtml + '</ul>', { label: 'Alle ' + lines + ' anzeigen', less: 'Weniger anzeigen', keep: true }) : '')
      + '</div>';
  };
  R.mStepsHtml = function () {
    var f = R.mFeatured(), det = f && f.detail, HH = window._casoraHH, UI = window._casoraUI;
    var steps = (det && det.steps) || [];
    if (!steps.length) return '';
    var oneHtml = function (s, i) {
      return '<div class="hrm-st"><span class="hrm-no">' + esc(i + 1) + '</span><div class="hrm-tx">'
        + (s.title ? '<b>' + esc(s.title) + '</b>' : '') + esc(s.text) + '</div></div>';
    };
    var rest = steps.slice(STEPS), labelHtml = HH ? HH.label('Zubereitung') : '';
    var topHtml = steps.slice(0, STEPS).map(oneHtml).join(''), restHtml = rest.map(function (s, i) { return oneHtml(s, i + STEPS); }).join('');
    return M_CSS + labelHtml
      + '<div class="hrm-pl" style="padding-top:4px;padding-bottom:4px;">' + topHtml
      + (rest.length && UI && UI.more ? UI.more('mealie-steps', restHtml, { label: 'Alle ' + steps.length + ' anzeigen', less: 'Weniger anzeigen', keep: true }) : '')
      + '</div>';
  };
  R.mSecHtml = function (name) {
    if (name === 'mstage') return R.mStageHtml();
    if (name === 'mline') return R.mLineHtml();
    if (name === 'mweek') return R.mWeekHtml();
    if (name === 'ming') return R.mIngHtml();
    if (name === 'msteps') return R.mStepsHtml();
    return '';
  };
  /* Shopping lists of the popup: Mealie's lists, else Cookidoo's list and its „Zusätzliche Käufe“. */
  R.todoIds = function (hass) {
    hass = hass || hassNow();
    if (R.mealieOn(hass)) return R.mealieReg(hass).lists;
    return [todo(), extra()];
  };

  R.sec = function (name, states, hass) {
    var UI = window._casoraUI; if (!UI) return '';
    var T = UI.tokens;
    var SF = !!(window._casoraHH && window._casoraHH.on());
    if (name === 'hero') {
      /* Weich (Entschlacken): „Heute: Kürbissuppe“ bzw. das nächste geplante Rezept – aus dem
         Kalenderzustand, sonst aus dem geladenen Speiseplan (dann zeichnet loadCal nach). */
      return '<div class="hr-hero">' + R.heroHtml(states) + '</div>';
    }
    if (name === 'stage') return '<div class="hr-stage">' + R.stageHtml(states) + '</div>';
    // Mealie (issue #140): stage, status line, week, ingredients, steps – drawn again when casora/mealie/plan answers.
    if (/^m(stage|line|week|ing|steps)$/.test(name)) { R.loadMealie(hass); return '<div class="hr-' + esc(name) + '">' + R.mSecHtml(name) + '</div>'; }
    if (name === 'line') return '<div class="hr-line">' + R.lineHtml(states) + '</div>';
    if (name === 'app' && SF) {
      /* Weich: als beschriftete Zeile wie „Zutaten der Idee“ – steht im breiten „Mehr“ bündig daneben. */
      return '<div style="font-family:' + T.font + ';text-align:left;">' + window._casoraHH.label('Cookidoo')
        + '<div data-casora-link="https://cookidoo.de/shopping/de-DE" style="display:flex;align-items:center;gap:12px;min-height:var(--casora-soft-row-h, 58px);box-sizing:border-box;padding:var(--casora-soft-row-pad, 10px 16px 10px 10px);cursor:pointer;'
        + 'border-radius:var(--casora-popup-row-radius, 24px);background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));-webkit-tap-highlight-color:transparent;">'
        + '<div style="flex:none;width:var(--casora-soft-icon-size, 38px);height:var(--casora-soft-icon-size, 38px);border-radius:var(--casora-soft-icon-radius, 50%);display:grid;place-items:center;background:var(--casora-soft-icon-off, rgba(140,115,90,0.12));pointer-events:none;">'
        + '<ha-icon icon="mdi:chef-hat" style="--mdc-icon-size:19px;width:19px;height:19px;display:flex;color:var(--casora-popup-tiles-text-primary, #2E2721);"></ha-icon></div>'
        + '<div style="flex:1;min-width:0;pointer-events:none;"><div style="font-size:14.5px;font-weight:700;letter-spacing:-0.01em;color:' + T.ink + ';">Cookidoo-App öffnen</div>'
        + '<div style="font-size:12.5px;font-weight:500;color:var(--casora-soft-sub, ' + T.ink2 + ');margin-top:1px;">Einkaufsliste und Wochenplan bearbeiten</div></div>'
        + '<ha-icon icon="mdi:open-in-new" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;pointer-events:none;color:var(--casora-soft-glyph-off, rgba(58,50,43,0.55));"></ha-icon></div></div>';
    }
    if (name === 'app') {
      return '<div style="font-family:' + T.font + ';text-align:left;">' + (window._casoraHH ? window._casoraHH.pillCss : '')
        + '<div class="hh-pills" style="justify-content:flex-start;"><div class="hh-pill" data-casora-link="https://cookidoo.de/shopping/de-DE">'
        + '<ha-icon icon="mdi:open-in-new" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;pointer-events:none;"></ha-icon>'
        + '<span style="pointer-events:none;">Cookidoo-App öffnen</span></div></div></div>';
    }
    if (name === 'idea' || name === 'ideaBand') {
      var band = name === 'ideaBand';
      var n = R.next(states), s = states[IDEA];
      var a = (s && s.attributes) || {};
      var running = a.status === 'running';
      var has = s && s.state !== 'unknown' && s.state !== 'unavailable';
      var plate = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
        + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);padding:18px 20px;font-family:' + T.font + ';text-align:left;';
      /* Weich (Audit K6): Hauptaktion in Ton wie die übrigen Aktionsknöpfe, Nebenaktionen sandfarben –
         vorher türkisgrüne Pillen, die es sonst nirgends gibt. */
      var softBtn = !!(window._casoraSoft && window._casoraSoft());
      var btn = function (label, attr, primary) {
        return '<span ' + attr + ' style="display:inline-flex;align-items:center;cursor:pointer;font-size:14px;font-weight:600;border-radius:999px;'
          // 1.2 (P7): Weich wie alle Text-Hauptknöpfe 44 hoch, voll rund.
          + (softBtn ? 'box-sizing:border-box;min-height:44px;padding:0 18px;' : 'padding:9px 14px;')
          // Blueprint v2 (rule 4): the main action in the header tile's colour with dark ink.
          + (softBtn ? (primary ? 'color:var(--casora-popup-action-ink, rgba(46,34,20,.9));background:var(--casora-popup-accent, var(--casora-soft-primary, #B67A50));'
            : 'color:' + T.ink + ';background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));')
          : primary ? (window._casoraHH && window._casoraHH.on() ? 'color:var(--casora-popup-ui-on-action, #fff);background:var(--casora-popup-ui-action, #276B64);'
            : 'color:#000;background:var(--casora-color-teal, #00C3D0);') : 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));')
          + '">' + esc(label) + '</span>';
      };
      var out = '';
      /* Weich: das geplante Rezept steht im Kopf. */
      if (n && !SF) {
        out += '<div style="' + plate + 'margin-bottom:18px;">'
          + '<div style="font-size:13px;color:' + T.ink2 + ';">Geplant · ' + esc(dayName(n.when)) + '</div>'
          + '<div style="font-size:var(--casora-fs24,24px);font-weight:var(--casora-fw24,600);letter-spacing:-0.02em;color:' + T.ink + ';margin-top:2px;">' + esc(n.name) + '</div>'
          + (n.min ? '<div style="font-size:14px;color:' + T.ink2 + ';margin-top:4px;">' + esc(mins(n.min)) + '</div>' : '')
          + '</div>';
      }
      /* Weich: Etikett über der Karte wie bei Speiseplan/Einkaufsliste – die Spalten beginnen bündig. */
      if (SF) out += window._casoraHH.label('Idee der Woche');
      /* Band (breit): Text links, Knöpfe rechts untereinander; schmal wie gehabt untereinander. */
      if (band) out += '<style>@media (min-width: 761px) { .hri-band { display:flex; align-items:center; gap:28px; }'
        + ' .hri-band > .hri-t { flex:1 1 auto; min-width:0; } .hri-band > .hri-b { flex:0 0 auto; flex-direction:column; align-items:stretch; margin-top:0 !important; }'
        + ' .hri-band > .hri-b > span { justify-content:center; } }</style>';
      out += '<div class="hri' + (band ? ' hri-band' : '') + '" style="' + plate + '"><div class="hri-t">'
        + '<div style="display:flex;align-items:center;justify-content:flex-start;gap:6px;font-size:13px;color:' + T.ink2 + ';">'
        + '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 16px;width:16px;height:16px;"><ha-icon icon="mdi:creation" style="--mdc-icon-size:16px;width:16px;height:16px;display:flex;align-items:center;justify-content:center;line-height:0;color:var(--casora-color-teal, #00C3D0);"></ha-icon></span>'
        + '<span style="flex:1 1 auto;text-align:left;">' + (SF ? 'Vorschlag von Claude' : 'Idee der Woche von Claude') + '</span></div>';
      if (running) {
        out += '<div style="font-size:20px;font-weight:600;color:' + T.ink + ';margin-top:6px;">' + esc(window._casoraAiWait ? window._casoraAiWait('Claude sucht ein Rezept …', s) : 'Claude sucht ein Rezept …') + '</div>';
      } else if (has) {
        var m = mins(a.minuten);
        out += '<div style="font-size:' + (n ? '20' : '24') + 'px;font-weight:' + (softBtn ? 700 : 600) + ';letter-spacing:-0.02em;color:' + T.ink + ';margin-top:4px;">' + esc(s.state) + '</div>'
          + '<div style="font-size:14px;color:' + T.ink2 + ';margin-top:4px;">' + esc([m, 'Thermomix'].filter(Boolean).join(' · ')) + '</div>'
          + (a.warum ? '<div style="font-size:14px;line-height:1.45;color:' + T.ink + ';margin-top:10px;white-space:normal;">' + esc(a.warum) + '</div>' : '');
      } else {
        out += '<div style="font-size:18px;font-weight:600;color:' + T.ink + ';margin-top:6px;">' + (a.status === 'error' ? 'Keine Idee gefunden' : 'Noch keine Idee') + '</div>';
      }
      var rec = has && !running && CK_RECIPE.test(a.link || '');
      out += '</div><div class="hri-b" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">'
        // A known Cookidoo recipe (owner 11.12.2026): one button opens it in the app (R.ckOpen), no second app button.
        + (rec ? btn('Rezept in Cookidoo öffnen', 'data-casora-ck="1" data-casora-link="' + esc(a.link) + '"', true) : '')
        + (has && !running && (a.zutaten || []).length ? btn('Auf die Einkaufsliste', 'data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_rezept_auf_liste'))) + '"', false) : '')
        + (!running ? btn(has ? 'Andere Idee' : 'Idee holen', 'data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_rezept_neu'))) + '"', !has) : '')
        /* Cookidoo-App (24.09.2026): /shopping/* ist ein Universal Link der Cookidoo-App (apple-app-site-association),
           iPhone/iPad springt damit in die App (Einkaufsliste), ohne App bzw. am Mac öffnet cookidoo.de. */
        + (SF || rec ? '' : btn('Cookidoo-App öffnen', 'data-casora-link="https://cookidoo.de/shopping/de-DE"', false))
        + '</div></div>';
      return out;
    }
    if (name === 'ing') {
      var z = (states[IDEA] && states[IDEA].attributes.zutaten) || [];
      if (!z.length || (states[IDEA].attributes.status === 'running')) return '';
      /* Weich: Etikett über der Platte statt Titel darin. */
      if (window._casoraHH && window._casoraHH.on()) return '<div style="font-family:' + T.font + ';text-align:left;">' + window._casoraHH.label('Zutaten der Idee')
        + '<div style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:14px 18px;">'
        + '<ul style="margin:0;padding-left:18px;font-size:14.5px;font-weight:500;line-height:1.7;color:' + T.ink + ';white-space:normal;">'
        + z.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div></div>';
      return '<div style="font-family:' + T.font + ';text-align:left;">'
        + '<div style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:14px 18px;'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);">'
        + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 0 10px;">Zutaten der Idee</div>'
        + '<ul style="margin:0;padding-left:18px;font-size:15px;line-height:1.7;color:' + T.ink + ';white-space:normal;">'
        + z.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div></div>';
    }
    if (name === 'cal') { R.loadCal(hass); return '<div class="hr-cal">' + R.calHtml() + '</div>'; }
    if (name === 'week') { R.loadCal(hass); return '<div class="hr-week">' + R.weekHtml() + '</div>'; }
    if (name === 'todo' || name === 'todoWide') {
      var opts2 = name === 'todoWide';
      var ts = states[todo()], tx = states[extra()];
      // Reload when one of the lists changes (Mealie: its shopping lists, else Cookidoo's two).
      R.loadTodo(hass, R.mealieOn(hass) ? R.todoIds(hass).map(function (id) { var x = states[id]; return x ? x.state + '|' + x.last_updated : 'x'; }).join('/')
        : (ts ? ts.state + '|' + ts.last_updated : 'x') + '/' + (tx ? tx.state + '|' + tx.last_updated : 'x'));
      return '<div class="hr-todo' + (opts2 ? ' hr-todo-2' : '') + '">' + R.todoHtml() + '</div>'
        + (opts2 ? '<style>@media (min-width: 761px) { .hr-todo-2 .hrl { display:grid !important; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:8px 26px !important; } }</style>' : '')
        + (ts && Number(ts.state) > 0 ? '' : '');
    }
    return '';
  };

  R.popup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    /* Ohne feste Entität: Rezept-Sensor bzw. Cookidoo-Kalender/-Liste als Anker (sonst leeres Popup). */
    if (!entity || !entity.entity_id) entity = { entity_id: [IDEA, cal(), todo()].filter(function (w) { return w && states[w]; })[0] || IDEA };
    if (!UI) return { type: 'vertical-stack', cards: [] };
    /* Mealie (issue #140): status line, stage with today's dish, right the week, ingredients, steps and Mealie's
       shopping list – no idea of the week, no Cookidoo app. */
    var HHm = window._casoraHH;
    // Every design uses this layout (the classic two-column fallback below only knows Cookidoo's sections).
    if (R.mealieOn(hass) && HHm && HHm.layout) {
      var mreg = R.mealieReg(hass);
      var mwatch = [entity.entity_id].concat(mreg.cals, mreg.lists).filter(function (w, i, a) { return a.indexOf(w) === i && states[w]; });
      var mf = {};
      ['mline', 'mstage', 'mweek', 'ming', 'msteps', 'todo'].forEach(function (k) {
        mf[k] = '[[[ return window._casoraRecipe ? window._casoraRecipe.sec(' + JSON.stringify(k) + ', states, hass) : ""; ]]]';
      });
      R.loadMealie(hass);
      return HHm.layout({ entity: entity.entity_id, watch: mwatch, fields: mf, top: ['mline'], stage: 'mstage', left: [], right: ['mweek', 'ming', 'msteps', 'todo'] });
    }
    var watch = [entity.entity_id, IDEA, cal(), todo(), extra()].filter(function (w, i, a) { return a.indexOf(w) === i && states[w]; });
    var fields = {}, fstyle = {};
    var add = function (k) { fields[k] = '[[[ return window._casoraRecipe ? window._casoraRecipe.sec(' + JSON.stringify(k) + ', states, hass) : ""; ]]]'; fstyle[k] = [{ 'justify-self': 'stretch' }]; };
    ['idea', 'ideaBand', 'ing', 'cal', 'week', 'todo', 'todoWide'].forEach(add);
    /* Weich (Entschlacken 01.10.2026): Kopf „Heute: …“, Speiseplan als Wochenleiste, Idee der Woche
       als breites Band, Einkaufsliste zweispaltig; Zutaten der Idee und „Cookidoo-App öffnen“ unter „Mehr“. */
    var HH = window._casoraHH;
    /* Popup v3: own status line, the stage (today's dish, else the idea of the week with its actions), right the meal
       plan and the shopping list; no „Mehr“ (ingredients of the idea, „Cookidoo-App öffnen“). */
    if (HH && HH.on() && HH.layout && UI.v3 && UI.v3() && UI.stage) {
      add('stage'); add('line');
      return HH.layout({ entity: entity.entity_id, watch: watch, fields: fields, top: ['line'], stage: 'stage', left: [], right: ['cal', 'todo'] });
    }
    if (HH && HH.on() && HH.layout) {
      add('hero');
      /* Einspaltig (alles volle Breite): „Mehr“ teilt sich aufgeklappt selbst auf zwei Spalten
         (wie das breite Mehr im Zwei-Spalten-Aufbau). */
      fields.more = HH.moreCard(watch, 'const R = window._casoraRecipe, H = window._casoraHH;\n'
        + 'return R && H ? H.more("recipe", ["ing", "app"].map(function (n) { return R.sec(n, states, hass); }))'
        + ' + "<style>@media (min-width: 761px) { .hui-more.open > .hui-mbd { display: block !important; column-count: 2; column-gap: var(--casora-popup-col-gap, 26px); }'
        + ' .hui-more.open > .hui-mbd > * { break-inside: avoid; -webkit-column-break-inside: avoid; display: block; margin: 0; padding-bottom: 18px; }'
        + ' .hui-more.open > .hui-mbd > style { display: none; margin: 0; } }</style>" : "";', entity.entity_id);
      /* Variante C: alles in Bändern über die volle Breite – Wochenleiste, Idee, Einkaufsliste
         zweispaltig, „Mehr“. Keine Spalte kann leer auslaufen. */
      return HH.layout({ entity: entity.entity_id, watch: watch, fields: fields, top: ['hero', 'week', 'ideaBand'], left: ['todoWide'], right: ['more'] });
    }
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }', 'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
    ].join('\n');
    var makeCol = function (keys) {
      return window._casoraColumn(keys, { entity: entity.entity_id, watch: watch, field: function (k) { return fields[k]; }, style: function (k) { return fstyle[k]; } });
    };
    return {
      type: 'custom:button-card', entity: entity.entity_id,
      card_mod: { style: wrapperStyle + '\nha-card.disabled { pointer-events: auto !important; }' },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: "left right" !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: 20px !important; } }',
      tap_action: { action: 'none' }, show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': '"left" "right"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: { left: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }], right: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }] },
      },
      custom_fields: (function () { var sp = window._casoraSplit ? window._casoraSplit('recipe', ['idea', 'ing'], ['cal', 'todo'], { leftMovable: ['ing'] }) : { left: ['idea', 'ing'], right: ['cal', 'todo'] };
        return { left: { card: makeCol(sp.left) }, right: { card: makeCol(sp.right) } }; })(),
    };
  };

  /* Erledigt-Zeile der Einkaufsliste auf-/zuklappen (nur Anzeige). */
  var hrDone = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) if (p[i] && p[i].hasAttribute && p[i].hasAttribute('data-hr-done')) return true;
    return false;
  };
  var hrT = 0, hrS = null;
  window.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; hrS = t ? { x: t.clientX, y: t.clientY } : null; }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    if (!hrDone(ev) || !hrS) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientX - hrS.x) > 10 || Math.abs(t.clientY - hrS.y) > 10)) return;
    hrT = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation();
    R.todo.showDone = !R.todo.showDone; repaint('hr-todo', R.todoHtml);
  }, { capture: true, passive: false });
  window.addEventListener('click', function (ev) {
    if (!hrDone(ev)) return;
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - hrT < 700) return;
    R.todo.showDone = !R.todo.showDone; repaint('hr-todo', R.todoHtml);
  }, true);

  /* Links in Popups (data-casora-link): Klicks werden dort verschluckt, daher selbst öffnen. */
  if (!window._casoraLinkHandler) {
    window._casoraLinkHandler = true;
    var ts0 = null, tDone = 0;
    var linkOf = function (ev) {
      var p = (ev.composedPath && ev.composedPath()) || [];
      for (var i = 0; i < p.length; i++) if (p[i] && p[i].getAttribute && p[i].hasAttribute('data-casora-link')) return p[i];
      return null;
    };
    var go = function (el) {
      var u = el.getAttribute('data-casora-link');
      // The Cookidoo button opens the app per platform (R.ckOpen).
      if (el.hasAttribute('data-casora-ck') && /^https:\/\/cookidoo\./.test(u || '') && R.ckOpen) { R.ckOpen(u); return; }
      if (/^https?:\/\//.test(u || '')) { window.open(u, '_blank', 'noopener'); return; }
      // Seite in HA (Pulse-Panel „/pulse“): Popup schließen, dann wie HAs eigene Navigation.
      // Mit einfachem Abfrageteil (HAs Verlauf „/history?entity_id=…“, Mähroboter 1.5).
      if (/^\/[a-z0-9_-]+(\/[\w-]*)*(\?[\w.%:=&+-]*)?$/i.test(u || '')) {
        try { window.casoraPopup && window.casoraPopup.close(); } catch (e) { /* schon zu */ }
        history.pushState(null, '', u);
        window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
      }
    };
    window.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; ts0 = t ? { x: t.clientX, y: t.clientY } : null; }, { capture: true, passive: true });
    window.addEventListener('touchend', function (ev) {
      var el = linkOf(ev); if (!el || !ts0) return;
      var t = ev.changedTouches && ev.changedTouches[0];
      if (t && (Math.abs(t.clientX - ts0.x) > 10 || Math.abs(t.clientY - ts0.y) > 10)) return;
      tDone = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); go(el);
    }, { capture: true, passive: false });
    window.addEventListener('click', function (ev) {
      var el = linkOf(ev); if (!el) return;
      ev.preventDefault(); ev.stopPropagation();
      if (Date.now() - tDone >= 700) go(el);
    }, true);
  }
})();

// ── Auto-Kachel + Popup (Auto über EU-Data-Act, 23.09.2026) ─────────────
// Template casora_car (['casora_entity','casora_popup_car']) ruft nur
// window._casoraCar.tile()/level()/popup() auf. variables.car = altes Entitäts-Präfix,
// sonst die Kachel-Entität (ihr Gerät ist das Auto), sonst das Gerät mit den meisten
// Fahrzeug-Rollen. Nur lesend; Daten kommen je nach Integration verzögert.
(function () {
  if (window._casoraCar) return;
  var C = window._casoraCar = {};
  /* Tanken-Modul (12-tanken.js) nur in Casoras eigener Fassung – ein fremdes _casoraTank (altes
     _hemmaTank über casora-kompat) hat eine andere watch()/row() und kippte das ganze Popup (Issue #14). */
  var tank = function () { var T = window._casoraTank; return T && T.casora === true ? T : null; };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { var n = parseFloat(v); return isNaN(n) ? null : n; };
  var ok = function (s) { return s && s.state !== 'unknown' && s.state !== 'unavailable'; };
  var fmtN = function (n, d) { return n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var ago = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return null;
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.';
  };
  var DOORS = [['tur_vorne_links', 'Fahrertür'], ['tur_vorne_rechts', 'Beifahrertür'], ['tur_hinten_links', 'Tür hinten links'], ['tur_hinten_rechts', 'Tür hinten rechts'], ['heckklappe', 'Heckklappe'], ['motorhaube', 'Motorhaube']];
  var WINS = [['fenster_vorne_links', 'Fenster vorne links'], ['fenster_vorne_rechts', 'Fenster vorne rechts'], ['fenster_hinten_links', 'Fenster hinten links'], ['fenster_hinten_rechts', 'Fenster hinten rechts'], ['schiebedach', 'Schiebedach']];
  var LOCKS = ['turschloss_vorne_links', 'turschloss_vorne_rechts', 'turschloss_hinten_links', 'turschloss_hinten_rechts', 'heckklappenschloss'];

  // Casora: Entitäten über Rollen statt über eine bestimmte Integration (02.10.2026).
  // Je Rolle: translation_keys bekannter Integrationen (k) und Endungen der Entitäts-ID
  // auf Deutsch und Englisch (e, Reihenfolge = Vorrang), Domänen (d), Ausschlüsse (x).
  // Getestet mit cupra_eu_data_act und volkswagen_connect; die Endungen decken auch
  // Tesla, BMW, Škoda/MySkoda, Mercedes und E-Autos (Akku statt Tank) ab, soweit sie
  // ihre Entitäten so benennen. Das Auto ist das Gerät mit den meisten Treffern.
  var B = ['binary_sensor'], S = ['sensor'];
  var ROLES = {
    reichweite_kombiniert: { d: S, k: ['cruising_range_combined', 'range_combined', 'remaining_range_total', 'total_range', 'range', 'range_km'],
      e: ['reichweite_kombiniert', 'range_combined', 'cruising_range_combined', 'remaining_range_total', 'total_range', 'range_total',
        'total_range_last_sent',
        'range_primary', 'est_battery_range', 'battery_range', 'electric_range', 'remaining_range', 'reichweite', 'range'], x: /(scr|adblue)_(range|reichweite)$|range_secondary$/ },
    tankfullstand: { d: S, k: ['fuel_level_current_level', 'fuel_level', 'remaining_fuel_percent', 'fuel_percentage'],
      e: ['tankfullstand', 'tankstand', 'kraftstoffstand', 'fuel_level_current_level', 'fuel_level', 'remaining_fuel_percent', 'fuel_percentage', 'fuel_level_percentage', 'tank_level',
        'tank_level_2'] },
    // 1.4.1: Tankinhalt in Litern (Volvo fuel_amount „Kraftstoffmenge“) – gezeigt, wenn kein Füllstand in % da ist.
    tankmenge: { d: S, k: ['fuel_amount'], e: ['kraftstoffmenge', 'tankinhalt', 'fuel_amount', 'fuel_remaining', 'tank_level'] },
    akku: { d: S, k: ['battery_level', 'state_of_charge', 'remaining_battery_percent', 'battery_percentage'],
      e: ['akkustand', 'ladezustand', 'state_of_charge_last_known', 'state_of_charge', 'battery_level', 'remaining_battery_percent', 'battery_percentage', 'battery_soc', 'soc'] },
    kilometerstand: { d: S, k: ['mileage', 'odometer'], e: ['kilometerstand', 'mileage', 'odometer', 'odometer_km'] },
    scr_reichweite: { d: S, k: ['scr_range', 'adblue_range'], e: ['scr_reichweite', 'scr_range', 'adblue_range', 'adblue_reichweite'] },
    olstand: { d: S, k: ['oil_level_actual_level', 'oil_level'], e: ['olstand', 'oil_level'] },
    '12v_batteriespannung': { d: S, k: ['boardnetBatteryVoltageIndication', 'battery_voltage_12v'],
      e: ['12v_batteriespannung', 'boardnetbatteryvoltageindication', '12v_battery_voltage', 'battery_voltage_12v', 'aux_battery_voltage'] },
    aussentemperatur: { d: S, k: ['outside_temperature', 'outside_temp'], e: ['aussentemperatur', 'outside_temperature', 'outside_temp', 'exterior_temperature'] },
    datenstand: { d: S, k: ['data_captured', 'last_updated', 'last_update'], e: ['datenstand', 'data_captured', 'last_data_update', 'last_updated', 'last_update'] },
    tur_vorne_links: { d: B, k: ['open_state_front_left_door'], e: ['tur_vorne_links', 'front_left_door', 'door_front_left', 'front_driver_door', 'door_state_front_driver'] },
    tur_vorne_rechts: { d: B, k: ['open_state_front_right_door'], e: ['tur_vorne_rechts', 'front_right_door', 'door_front_right', 'front_passenger_door', 'door_state_front_passenger'] },
    tur_hinten_links: { d: B, k: ['open_state_rear_left_door'], e: ['tur_hinten_links', 'rear_left_door', 'door_rear_left', 'rear_driver_door', 'door_state_rear_driver'] },
    tur_hinten_rechts: { d: B, k: ['open_state_rear_right_door'], e: ['tur_hinten_rechts', 'rear_right_door', 'door_rear_right', 'rear_passenger_door', 'door_state_rear_passenger'] },
    heckklappe: { d: B, k: ['open_state_tailgate', 'trunk', 'trunk_open'], e: ['heckklappe', 'kofferraum', 'tailgate', 'trunk', 'trunk_open', 'boot', 'rear_trunk', 'liftgate'] },
    motorhaube: { d: B, k: ['open_state_front_engine_bonnet', 'bonnet', 'hood'], e: ['motorhaube', 'bonnet', 'hood', 'engine_hood', 'bonnet_open', 'frunk', 'front_trunk'] },
    fenster_vorne_links: { d: B, k: ['state_front_left_door_window_lifter'], e: ['fenster_vorne_links', 'front_left_window', 'window_front_left', 'front_driver_window', 'window_open_front_driver'] },
    fenster_vorne_rechts: { d: B, k: ['state_front_right_door_window_lifter'], e: ['fenster_vorne_rechts', 'front_right_window', 'window_front_right', 'front_passenger_window', 'window_open_front_passenger'] },
    fenster_hinten_links: { d: B, k: ['state_rear_left_door_window_lifter'], e: ['fenster_hinten_links', 'rear_left_window', 'window_rear_left', 'rear_driver_window', 'window_open_rear_driver'] },
    fenster_hinten_rechts: { d: B, k: ['state_rear_right_door_window_lifter'], e: ['fenster_hinten_rechts', 'rear_right_window', 'window_rear_right', 'rear_passenger_window', 'window_open_rear_passenger'] },
    schiebedach: { d: B, k: ['state_sunroof_motor_hood_1', 'sunroof'], e: ['schiebedach', 'sunroof', 'sun_roof', 'sunroof_open', 'panorama_roof'] },
    // Sammelmelder (BMW, Škoda …): eine Entität für alle Türen/Fenster/Klappen.
    turen: { d: B, k: ['doors', 'doors_open'], e: ['turen', 'doors', 'doors_open', 'door_state', 'any_door_open'] },
    fenster: { d: B, k: ['windows', 'windows_open'], e: ['fenster', 'windows', 'windows_open', 'window_state'] },
    klappen: { d: B, k: ['lids'], e: ['klappen', 'lids', 'lids_open'] },
    // Schlösser: binary_sensor der Klasse „lock“ (an = entriegelt) oder lock-Entität.
    turschloss_vorne_links: { d: B, k: ['locked_state_front_left_door'], e: ['turschloss_vorne_links', 'front_left_door_lock', 'door_lock_front_left'] },
    turschloss_vorne_rechts: { d: B, k: ['locked_state_front_right_door'], e: ['turschloss_vorne_rechts', 'front_right_door_lock', 'door_lock_front_right'] },
    turschloss_hinten_links: { d: B, k: ['locked_state__rear_left_door'], e: ['turschloss_hinten_links', 'rear_left_door_lock', 'door_lock_rear_left'] },
    turschloss_hinten_rechts: { d: B, k: ['locked_state_rear_right_door'], e: ['turschloss_hinten_rechts', 'rear_right_door_lock', 'door_lock_rear_right'] },
    heckklappenschloss: { d: B, k: ['locked_state_tailgate'], e: ['heckklappenschloss', 'tailgate_lock', 'trunk_lock'] },
    verriegelung: { d: B, k: ['door_lock_state', 'doors_locked'], e: ['verriegelung', 'door_lock_state', 'doors_locked', 'vehicle_locked', 'central_lock', 'locked'] },
    schloss: { d: ['lock'], k: [], e: ['turschloss', 'door_lock', 'doors', 'lock', 'central_locking', 'vehicle_lock'] },
    feststellbremse: { d: B, k: ['parking_brake'], e: ['feststellbremse', 'parking_brake', 'park_brake', 'handbrake'] },
    /* Datums-Rollen (date): nur Datum, Zeitstempel oder Resttage – ein km-Sensor mit gleicher Endung
       (vag_connect „nachste_inspektion“ = service_km) zählt nicht (Issue #15). */
    nachste_inspektion: { d: S, date: true, k: ['inspection_due_date', 'inspection_due', 'service_inspection_time', 'service_due_at', 'service_due_in_days'],
      e: ['nachste_inspektion', 'inspektionsdatum', 'inspection_due_date', 'inspection_due', 'service_inspection_time', 'service_due_date', 'next_service', 'next_inspection'] },
    inspektionsdistanz: { d: S, k: ['inspectionDistance', 'inspection_due_2', 'service_inspection_distance', 'service_km'],
      e: ['inspektionsdistanz', 'inspection_distance', 'inspection_due_2', 'service_inspection_distance', 'service_due_distance', 'next_service_distance'] },
    nachster_olwechsel: { d: S, date: true, k: ['oil_change_due_date', 'oil_service_time', 'oil_service_due', 'oil_service_at', 'oil_service_due_in_days'],
      e: ['nachster_olwechsel', 'olwechseldatum', 'oil_change_due_date', 'oil_change_due', 'oil_service_time', 'oil_service_due'] },
    strecke_kurzzeit: { d: S, k: ['short_term_data_mileage'], e: ['strecke_kurzzeit'] },
    fahrzeit_kurzzeit: { d: S, k: ['short_term_data_travel_time'], e: ['fahrzeit_kurzzeit'] },
    o_verbrauch_benzin_kurzzeit: { d: S, k: ['short_term_data_average_fuel_consumption'], e: ['o_verbrauch_benzin_kurzzeit'] },
    strecke_langzeit: { d: S, k: ['long_term_data_mileage'], e: ['strecke_langzeit'] },
    fahrzeit_langzeit: { d: S, k: ['long_term_data_travel_time'], e: ['fahrzeit_langzeit'] },
    o_verbrauch_benzin_langzeit: { d: S, k: ['long_term_data_average_fuel_consumption'], e: ['o_verbrauch_benzin_langzeit'] },
    o_geschwindigkeit_langzeit: { d: S, k: ['long_term_data_average_speed'], e: ['o_geschwindigkeit_langzeit'] },
    jetzt_aktualisieren: { d: ['button'], k: ['refresh'], e: ['jetzt_aktualisieren', 'refresh', 'force_refresh', 'refresh_data', 'update_data'] },
  };
  Object.keys(ROLES).forEach(function (r) { var R0 = ROLES[r]; R0.re = R0.e.map(function (x) { return new RegExp('(^|_)' + x + '$'); }); });
  // Rollen, an denen ein Fahrzeug-Gerät zu erkennen ist (eine davon muss dabei sein).
  var CORE = ['reichweite_kombiniert', 'kilometerstand', 'tankfullstand', 'tankmenge', 'akku'];
  // Bestes Ergebnis je Rolle für eine Entität: 0 = translation_key, 1… = Rang der Endung.
  // Abgeleitete Helfer am Auto-Gerät (z. B. utility_meter „monthly_mileage“) sind nie die Rolle selbst.
  var HELPER = /^(utility_meter|statistics|derivative|integration|template|filter|min_max|threshold|trend|history_stats)$/;
  /* Strecke statt Datum: Einheit km/mi/m oder device_class distance (Issue #15). */
  var isDist = function (st) {
    var a = (st && st.attributes) || {};
    return a.device_class === 'distance' || /^(km|mi|m)$/i.test(a.unit_of_measurement || '');
  };
  /* Elektrische Reichweite nur als Ausweich-Treffer für die Reichweite: Beim Verbrenner/Hybrid gewinnt
     jede andere Reichweite (deutsche IDs „…_elektrische_reichweite“, Issue #16), beim E-Auto bleibt sie. */
  // BMW CarData (#89): „range_ev_remaining_range“ is the electric range of a plug-in hybrid.
  var ELEC = /(^|_)(elektrische|electric)_(reichweite|range)$|(^|_)range_ev_remaining_range$/;
  var rank = function (role, eid, x, st) {
    var R0 = ROLES[role], dom = eid.split('.')[0], obj = eid.slice(dom.length + 1);
    if (R0.d.indexOf(dom) < 0 || (R0.x && R0.x.test(obj))) return -1;
    if (x && x.platform && HELPER.test(x.platform)) return -1;
    if (R0.date && isDist(st)) return -1;
    // A tank in % is the level, in litres or gallons the amount (BMW CarData: range_tank_level L, _2 %, #89);
    // a target charge is no charge level.
    var unit = String(((st && st.attributes) || {}).unit_of_measurement || '');
    if (role === 'tankfullstand' && unit && unit !== '%') return -1;
    if (role === 'tankmenge' && unit && !/^(l|gal)$/i.test(unit)) return -1;
    if (role === 'akku' && /(^|_)target_(state_of_charge|soc)$/.test(obj)) return -1;
    if (x && x.translation_key && R0.k.indexOf(x.translation_key) >= 0) return 0;
    for (var i = 0; i < R0.re.length; i++) if (R0.re[i].test(obj)) return i + 1 + (role === 'reichweite_kombiniert' && ELEC.test(obj) ? 100 : 0);
    return -1;
  };
  var mapDevice = function (R, dev) {
    var best = {}, map = {};
    var root = document.querySelector('home-assistant'), ST = (root && root.hass && root.hass.states) || {};
    Object.keys(R).forEach(function (e) {
      var x = R[e]; if (!x || x.device_id !== dev || x.hidden || x.disabled_by) return;
      Object.keys(ROLES).forEach(function (role) {
        var r = rank(role, e, x, ST[e]);
        if (r >= 0 && (best[role] == null || r < best[role])) { best[role] = r; map[role] = e; }
      });
    });
    return map;
  };
  var carCache = { reg: null, map: {} };
  // p: altes Präfix (variables.car) ODER eine Entität des Autos (Kachel-Entität) ODER leer.
  C.map = function (p) {
    /* Präfix/Entität nur als Text (YAML erlaubt z. B. eine Zahl – p.indexOf warf, Popup ging nicht auf). */
    p = p == null || p === '' ? null : String(p);
    var root = document.querySelector('home-assistant');
    var hass = root && root.hass;
    var R = (hass && hass.entities) || {};
    if (carCache.reg !== R) carCache = { reg: R, map: {} };
    var ck = p || '';
    if (carCache.map[ck]) return carCache.map[ck];
    var dev = null;
    if (p && p.indexOf('.') > 0 && R[p]) dev = R[p].device_id;
    else if (p && R['sensor.' + p + '_reichweite_kombiniert']) dev = R['sensor.' + p + '_reichweite_kombiniert'].device_id;
    /* Altes Präfix mit anderen Endungen („…_reichweite“, „…_tankstand“): Gerät einer Entität mit diesem Präfix. */
    if (!dev && p && p.indexOf('.') < 0) {
      var pre = Object.keys(R).filter(function (e) { return e.indexOf('sensor.' + p + '_') === 0 && R[e] && R[e].device_id; })[0];
      if (pre) dev = R[pre].device_id;
    }
    if (!dev) {
      // Kandidaten: Geräte mit einer Kernrolle; gewählt wird das mit den meisten Rollen.
      var devs = {};
      Object.keys(R).forEach(function (e) {
        var x = R[e]; if (!x || !x.device_id || devs[x.device_id]) return;
        if (CORE.some(function (role) { return rank(role, e, x) >= 0; })) devs[x.device_id] = true;
      });
      var top = 0;
      Object.keys(devs).sort().forEach(function (d) {
        var m = mapDevice(R, d), n = Object.keys(m).length;
        /* Wenige Entitäten (z. B. nur Reichweite, Kilometerstand, Tankstand): zwei Kernrollen reichen. */
        var core = CORE.filter(function (role) { return m[role]; }).length;
        if ((n >= 4 || core >= 2) && n > top) { top = n; dev = d; carCache.map['dev|' + d] = m; }
      });
    }
    var m = dev ? (carCache.map['dev|' + dev] || mapDevice(R, dev)) : {};
    carCache.map[ck] = m;
    return m;
  };
  C.id = function (p, suffix, domain) {
    p = p == null || p === '' ? null : String(p);
    var hit = C.map(p)[suffix];
    if (hit && (!domain || hit.split('.')[0] === domain)) return hit;
    return p && p.indexOf('.') < 0 ? domain + '.' + p + '_' + suffix : null;
  };

  // Datum aus einem Wartungssensor: Datum/Zeitstempel oder Resttage (Einheit d/Tage).
  var toDate = function (x) {
    if (!ok(x) || isDist(x)) return null;
    var u = (x.attributes && x.attributes.unit_of_measurement) || '';
    if (/^(d|days?|tage?)$/i.test(u) && num(x.state) != null) return new Date(Date.now() + num(x.state) * 86400000);
    // A plain date (YYYY-MM-DD) is that day in the zone it is shown in; new Date() would read it as UTC (west of it: the day before).
    var ymd = String(x.state).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return new Date(window.casoraDayStart(ymd));
    var t = new Date(x.state); return isNaN(t) ? null : t;
  };
  C.toDate = toDate;
  C.read = function (p, states) {
    var s = function (k) { var id = C.id(p, k, 'sensor'); return id && states[id]; };
    var b = function (k) { var id = C.id(p, k, 'binary_sensor'); return id && states[id]; };
    var val = function (k) { var x = s(k); return ok(x) ? num(x.state) : null; };
    var unit = function (k) { var x = s(k); return (x && x.attributes && x.attributes.unit_of_measurement) || null; };
    var on = function (k) { var x = b(k); return !!(x && x.state === 'on'); };
    var openDoors = DOORS.filter(function (d) { return on(d[0]); }).map(function (d) { return d[1]; });
    var openWins = WINS.filter(function (d) { return on(d[0]); }).map(function (d) { return d[1]; });
    // Sammelmelder nur, wenn keine Einzelmelder offen sind (sonst doppelt).
    if (!openDoors.length && on('turen')) openDoors.push('Türen');
    if (!openDoors.length && on('klappen')) openDoors.push('Klappen');
    if (!openWins.length && on('fenster')) openWins.push('Fenster');
    var lk = LOCKS.concat(['verriegelung']).map(function (k) { return b(k); }).filter(ok);
    var unlocked = lk.filter(function (x) { return x.state === 'on'; }).length;
    var lockEnt = (function () { var id = C.id(p, 'schloss', 'lock'); return id && states[id]; })();
    var locked = lk.length ? unlocked === 0 : null;
    if (ok(lockEnt)) { locked = lockEnt.state === 'locked' && locked !== false; known = true; }
    var range = s('reichweite_kombiniert'), stampS = s('datenstand');
    /* Tank/Akku nur als Prozent (manche Integrationen melden Liter/Gallonen – das ist kein Füllstand in %). */
    var pct = function (k) { var u = unit(k); return u && u !== '%' ? null : val(k); };
    var fuel = pct('tankfullstand'), soc = pct('akku');
    /* Strecken in der Einheit des Sensors (Meilen statt fest „km“); Schwellen rechnen in km. */
    var du = function (k) { return /^mi$/i.test(unit(k) || '') ? 'mi' : 'km'; };
    var dk = function (k) { var v = val(k); return v == null ? null : du(k) === 'mi' ? v * 1.609 : v; };
    /* Liegt überhaupt ein Tür-/Fenster-/Schloss-/Bremswert vor? Sonst kein „Alles zu“ ohne Daten. */
    var known = DOORS.concat(WINS).map(function (d) { return d[0]; }).concat(['turen', 'fenster', 'klappen', 'feststellbremse'], LOCKS, ['verriegelung'])
      .some(function (k) { return ok(b(k)); });
    return {
      rangeU: du('reichweite_kombiniert'), kmU: du('kilometerstand'), inspU: du('inspektionsdistanz'), scrU: du('scr_reichweite'),
      inspKmKm: dk('inspektionsdistanz'), scrKm: dk('scr_reichweite'), known: known,
      range: val('reichweite_kombiniert'), tank: fuel != null ? fuel : soc, ev: fuel == null && soc != null, km: val('kilometerstand'),
      /* A battery to charge: a level sensor, also on a plug-in hybrid and while the car sleeps (unavailable) (#174). */
      plug: soc != null || !!(function () { var id = C.id(p, 'akku', 'sensor'); return id && states[id]; })(),
      tankL: val('tankmenge'), tankLU: /^l$/i.test(unit('tankmenge') || 'l') ? 'l' : unit('tankmenge'),
      scr: val('scr_reichweite'), oil: val('olstand'), v12: val('12v_batteriespannung'),
      out: val('aussentemperatur'), outUnit: unit('aussentemperatur') || '°C', open: openDoors.concat(openWins), openDoors: openDoors, openWins: openWins, locked: locked,
      brake: on('feststellbremse'), brakeKnown: ok(b('feststellbremse')),
      insp: s('nachste_inspektion'), inspKm: val('inspektionsdistanz'), oilDate: s('nachster_olwechsel'),
      shortKm: val('strecke_kurzzeit'), shortL: val('o_verbrauch_benzin_kurzzeit'), shortMin: val('fahrzeit_kurzzeit'),
      longKm: val('strecke_langzeit'), longL: val('o_verbrauch_benzin_langzeit'), longMin: val('fahrzeit_langzeit'), longV: val('o_geschwindigkeit_langzeit'),
      stamp: (range && range.attributes && range.attributes.data_captured_at) || (ok(stampS) && !isNaN(Date.parse(stampS.state)) ? stampS.state : null),
      refresh: (function () { var id = C.id(p, 'jetzt_aktualisieren', 'button'); return id && states[id] ? id : null; })(),
    };
  };
  /* 0 = alles gut, 1 = Hinweis (Tank knapp, nicht verriegelt), 2 = etwas offen */
  C.level = function (p, states) {
    var r = C.read(p, states);
    if (r.open.length) return 2;
    if (r.locked === false || (r.tank != null && r.tank <= 15)) return 1;
    return 0;
  };
  /* State text of the tile's own entity (p is an entity, not an old prefix), null when there is none. */
  C.ownText = function (p, states) {
    var ps = p == null ? '' : String(p), own = ps.indexOf('.') > 0 ? states[ps] : null;
    if (!ok(own)) return null;
    var root = document.querySelector('home-assistant');
    if (window._casoraStateText) return window._casoraStateText(root && root.hass, own);
    var on = num(own.state), u = (own.attributes && own.attributes.unit_of_measurement) || '';
    return on != null ? fmtN(on, Math.abs(on) < 100 && on % 1 ? 1 : 0) + (u ? ' ' + u : '') : String(own.state);
  };
  C.tile = function (p, states) {
    var r = C.read(p, states);
    if (r.open.length) return r.open.length === 1 ? r.open[0] + ' offen' : r.open.length + ' Öffnungen offen';
    /* Kachel zeigt den Schließzustand (Wunsch), Reichweite/Tank stehen im Popup. */
    if (r.locked === false) return 'Nicht verriegelt';
    if (r.locked === true) return 'Verriegelt';
    /* No door or lock values (#89, e.g. BMW CarData): the tile's own entity as the Studio shows it, else range or fill level. */
    var own = C.ownText(p, states);
    if (own) return own;
    if (r.range != null) return fmtN(r.range) + ' ' + r.rangeU;
    if (r.tank != null) return (r.ev ? 'Akku ' : 'Tank ') + fmtN(Math.round(r.tank)) + ' %';
    return 'Keine Daten';
  };

  /* Vehicle picture (#89). variables.vehicle_image: 'auto' (default) = an image entity on the car's device (BMW CarData
     „…_vehicle_image“ and the like), 'none' = no picture, anything else = the name of a photo uploaded in the Studio
     (private, signed through casoraPhotoUrl like the room photos). Without a picture the popup stays as before. */
  var IMG_HINT = /(^|_)(vehicle_image|vehicle|car_image|car|fahrzeugbild|fahrzeug|picture|bild)(_|$)/;
  C.imageEntity = function (p) {
    p = p == null || p === '' ? null : String(p);
    var root = document.querySelector('home-assistant'), R = (root && root.hass && root.hass.entities) || {};
    var dev = p && p.indexOf('.') > 0 && R[p] ? R[p].device_id : null;
    if (!dev) {
      var M = C.map(p);
      Object.keys(M).some(function (k) { var x = R[M[k]]; dev = x && x.device_id; return !!dev; });
    }
    if (!dev) return null;
    var ids = Object.keys(R).filter(function (e) { var x = R[e]; return e.indexOf('image.') === 0 && x && x.device_id === dev && !x.hidden && !x.disabled_by; });
    ids.sort(function (a, b) { return (IMG_HINT.test(b.slice(6)) ? 1 : 0) - (IMG_HINT.test(a.slice(6)) ? 1 : 0) || (a < b ? -1 : 1); });
    return ids[0] || null;
  };
  C.image = function (p, states, v) {
    v = v == null || v === '' ? 'auto' : String(v);
    if (v === 'none') return null;
    if (v !== 'auto') {
      var u = window.casoraPhotoUrl ? window.casoraPhotoUrl(v) : '';
      return u ? { url: u, own: true } : null;
    }
    var id = C.imageEntity(p), s = id && states[id];
    var pic = s && s.state !== 'unavailable' && s.attributes && s.attributes.entity_picture;
    return pic ? { url: pic, id: id, own: false } : null;
  };
  /* Fill level as words („Akku 64 %“, „Tank 55 %“, „Tankinhalt 40 l“), null without one. */
  C.fillText = function (r) {
    return r.tank != null ? (r.ev ? 'Akku ' : 'Tank ') + fmtN(Math.round(r.tank)) + ' %'
      : r.tankL != null ? 'Tankinhalt ' + fmtN(r.tankL) + ' ' + r.tankLU : null;
  };
  C.sec = function (name, p, states, o) {
    var UI = window._casoraUI; if (!UI) return '';
    o = o || {};
    var r = C.read(p, states);
    if (name === 'hero' || name === 'stage') {
      var lv = C.level(p, states);
      var sub = [r.open.length ? r.open.join(', ') + ' offen' : (r.locked === false ? 'Nicht verriegelt' : r.locked ? 'Verriegelt' : null),
        r.stamp ? 'Stand ' + ago(r.stamp) : null].filter(Boolean).join(' · ');
      var SFh = window._casoraHH && window._casoraHH.on();
      /* Weich (Entschlacken): „Reichweite 140 km“ als Hauptwert; „kommt verzögert“ als kleiner Zusatz am Datenstand. */
      if (SFh) sub = [r.open.length ? r.open.join(', ') + ' offen' : (r.locked === false ? 'Nicht verriegelt' : r.locked ? 'Verriegelt' : null),
        r.stamp ? 'Stand ' + esc(ago(r.stamp)) + ' (verzögert)' : null].filter(Boolean).join(' · ');
      /* No range found (#89): the tile's own value, as on the tile. */
      var ownH = r.range == null ? C.ownText(p, states) : null;
      /* Popup v3 (richtlinien §4 S7): range (else the tile's own value, #89) as the sentence, symbol in traffic-light
         colour of the head's level; facts fill level (or litres), lock/doors and the data age; „Tanken“ stays under it. */
      if (name === 'stage') {
        var im = C.image(p, states, o.img);
        var lock = r.open.length ? r.open.join(', ') + ' offen' : (r.locked === false ? 'Nicht verriegelt' : r.locked ? 'Verriegelt' : null);
        /* Neither range nor an own value: the fill level is the sentence, as on the tile – „Keine Daten“ stood next
           to a known battery level (gate 26.11.2); then it is no fact of its own. */
        var fillS = r.range == null && !ownH ? C.fillText(r) : null;
        var factsC = [];
        if (fillS) { /* already the sentence */ }
        else if (r.tank != null) factsC.push({ label: r.ev ? 'Akku' : 'Tank', value: fmtN(Math.round(r.tank)) + ' %' });
        else if (r.tankL != null) factsC.push({ label: 'Tankinhalt', value: fmtN(r.tankL) + ' ' + r.tankLU });
        /* The lock stands in the head's status line (sec 'line'), not again in the wheel (Prüfrunde d03-02). */
        if (r.stamp) factsC.push({ label: 'Datenstand', value: ago(r.stamp) });
        /* With a picture (#89): the picture in the middle of the wheel, under it only the range; fill level, lock and the
           data age move to the head's status line (sec 'line', §3). */
        return UI.stage('status', { tone: lv === 2 ? 'bad' : lv === 1 ? 'warn' : 'good', icon: r.ev ? 'mdi:car-electric' : 'mdi:car',
          image: im ? im.url : null, imageOwn: !!(im && im.own),
          value: im && r.range != null ? fmtN(r.range) : null, unit: im && r.range != null ? r.rangeU : null, caption: im && r.range != null ? 'Reichweite' : null,
          text: r.range != null ? 'Reichweite ' + fmtN(r.range) + ' ' + r.rangeU : ownH || fillS || 'Keine Daten', facts: factsC,
          // Dial (richtlinien §4.8): the tank or battery level fills the ring.
          progress: r.tank != null ? Math.max(0, Math.min(1, r.tank / 100)) : null });
      }
      var out = UI.hero({ label: SFh || ownH ? null : 'Reichweite', value: r.range != null ? (SFh ? 'Reichweite ' : '') + fmtN(r.range) : ownH || '—', unit: r.range != null ? r.rangeU : null,
        sub: sub, subTone: lv === 2 ? 'bad' : lv === 1 ? 'warn' : 'good', center: true });
      /* Weich 1.1.2: Tank als schmale Leiste unter dem Kopf (wie die Geräte-Popups); rechts leer,
         die Reichweite steht im Kopf. Warn-Ton ab 15 %. */
      if (r.tank != null && window._casoraHH && window._casoraHH.on()) {
        return out + '<div style="height:var(--casora-popup-sec-gap, 22px)"></div>' + window._casoraHH.pbar({ pct: Math.max(2, Math.min(100, r.tank)), left: (r.ev ? 'Akku ' : 'Tank ') + Math.round(r.tank) + ' %', tone: r.tank <= 15 ? 'warn' : 'accent' })
          /* Tanken (1.2, 12-tanken.js): Zeile direkt unter der Tankleiste, nur wenn eingerichtet. */
          + (tank() ? tank().row(p, states) : '');
      }
      if (r.tank != null) {
        var col = r.tank <= 15 ? 'var(--casora-popup-ui-warn, #FF9F0A)' : 'var(--casora-color-teal, #00C3D0)';
        out += '<div style="max-width:420px;margin:14px auto 0;font-family:var(--primary-font-family, system-ui);">'
          + '<div style="display:flex;justify-content:space-between;font-size:13px;color:var(--casora-popup-ui-tertiary, rgba(255,255,255,0.55));margin-bottom:6px;">'
          + '<span>' + (r.ev ? 'Akku' : 'Tank') + '</span><span>' + esc(fmtN(r.tank)) + ' %</span></div>'
          + '<div style="height:8px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden;">'
          + '<div style="height:100%;width:' + Math.max(2, Math.min(100, r.tank)) + '%;border-radius:999px;background:' + esc(col) + ';"></div></div></div>';
      }
      /* Kein Füllstand in %, aber Tankinhalt in Litern (1.4.1, Volvo): als Zeile unter dem Kopf. */
      if (r.tank == null && r.tankL != null) {
        out += '<div style="height:var(--casora-popup-sec-gap, 22px)"></div>'
          + UI.group([{ icon: 'mdi:gas-station', iconTone: 'var(--casora-color-teal, #00C3D0)', label: 'Tankinhalt', value: fmtN(r.tankL) + ' ' + r.tankLU }], null);
      }
      /* Tankstand gerade unbekannt (z. B. nach einem Neustart, Auto-Integration noch nicht da): Tanken trotzdem zeigen. */
      if (r.tank == null && tank() && window._casoraHH && window._casoraHH.on()) {
        var tr0 = tank().row(p, states);
        if (tr0) out += '<div style="height:var(--casora-popup-sec-gap, 22px)"></div>' + tr0;
      }
      return out;
    }
    if (name === 'line') {
      /* Head status line of the v3 popup (#89, §3): the lock first. With a picture also fill level and data age – the
         wheel shows the range, the line never repeats it; without a picture those two are the wheel's facts, the line
         says only the lock (Prüfrunde d03-02: „Verriegelt“ stood in head, wheel and list). */
      var lockL = r.open.length ? r.open.join(', ') + ' offen' : (r.locked === false ? 'Nicht verriegelt' : r.locked ? 'Verriegelt' : null);
      var picL = o.img && o.img !== 'auto' ? o.img !== 'none' : !!C.image(p, states, o.img || 'auto');
      /* Without range and own value the wheel says the fill level (stage above), the line does not repeat it. */
      var fillL = !picL || (r.range == null && !C.ownText(p, states)) ? null : C.fillText(r);
      var bitsL = [lockL, fillL, picL && r.stamp ? 'Stand ' + ago(r.stamp) : null].filter(Boolean);
      if (!bitsL.length) return '';
      var lvL = C.level(p, states);
      return UI.line(bitsL[0], bitsL.slice(1, 3), { tone: lockL && lvL ? (lvL === 2 ? 'bad' : 'warn') : null });
    }
    if (name === 'tank_s') {
      /* Popup v3: range and fill level (or litres) live in the dial only (owner, 01.11.2026) – the section „Tank“
         (EV: „Akku“) keeps „Tanken“ with the cheapest price when it is set up (12-tanken.js), else it is left out. */
      var rowsT = [];
      var itT = tank() && tank().item ? tank().item(p, states) : null;
      if (itT) rowsT.push(itT);
      /* Chargers nearby for a car with a battery to charge, plug-in hybrids too (45-charging.js, #168, #174); no row
         without a key. */
      var CH = window._casoraCharge;
      var itC = r.plug && CH && CH.item ? CH.item(p, states) : null;
      if (itC) rowsT.push(itC);
      return rowsT.length ? UI.group(rowsT, r.ev ? 'Akku' : 'Tank') : '';
    }
    if (name === 'state_s' || name === 'state_s3') {
      /* Weich: nur Abweichungen, sonst ein Satz. */
      var dev = [];
      if (r.open.length) dev.push({ icon: 'mdi:alert', iconTone: 'bad', label: r.open.length === 1 ? r.open[0] + ' offen' : 'Offen', sub: r.open.length > 1 ? r.open.join(', ') : null });
      if (r.locked === false) dev.push({ icon: 'mdi:lock-open-variant', iconTone: 'warn', label: 'Nicht verriegelt' });
      // v3: the level itself stands in the dial – the warning row does not repeat the number (owner, 01.11.2026).
      if (r.tank != null && r.tank <= 15) dev.push({ icon: r.ev ? 'mdi:battery-10' : 'mdi:gas-station', iconTone: 'warn', label: r.ev ? 'Akku fast leer' : 'Tank fast leer',
        value: name === 'state_s3' ? null : fmtN(r.tank) + ' %', valueTone: 'warn' });
      /* Keine Tür-/Fenster-/Schlosswerte (alles „unavailable“, Integration ohne Melder): kein „Alles zu“. */
      if (!dev.length && !r.known) dev.push({ icon: 'mdi:help-circle-outline', iconTone: 'rgba(255,255,255,0.18)', label: 'Keine Daten' });
      /* v3: the lock stands in the head line – the list does not say it again (Prüfrunde d03-02). */
      if (!dev.length) dev.push({ icon: 'mdi:check-circle-outline', iconTone: 'good', label: r.locked == null || name === 'state_s3' ? 'Alles zu' : 'Alles zu und verriegelt',
        sub: r.brake ? 'Feststellbremse angezogen' : null });
      /* Popup v3 (#89, richtlinien §8 exception): the odometer users asked for (BMW CarData „mileage“ too) stays as a row. */
      if (name === 'state_s3' && r.km != null) dev.push({ icon: 'mdi:counter', iconTone: 'rgba(255,255,255,0.18)', label: 'Kilometerstand', value: fmtN(r.km) + ' ' + r.kmU });
      return UI.group(dev, 'Zustand');
    }
    if (name === 'service_s') {
      /* Weich: nur Fälliges (Inspektion/Ölwechsel in 30 Tagen bzw. 1.500 km, Öl, AdBlue, 12 V). */
      var dd = toDate;
      var fmtD = function (t) { return t.toLocaleDateString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: window.casoraTimeZone() }); };
      var soon = function (t) { return t && (t - Date.now()) < 30 * 86400000; };
      var due = [], it = dd(r.insp), oc = dd(r.oilDate);
      if (soon(it) || (r.inspKmKm != null && r.inspKmKm <= 1500)) due.push({ icon: 'mdi:wrench-clock', iconTone: 'warn', label: 'Inspektion', sub: r.inspKm != null ? 'in ' + fmtN(r.inspKm) + ' ' + r.inspU : null, value: it ? fmtD(it) : '—', valueTone: 'warn' });
      if (soon(oc)) due.push({ icon: 'mdi:oil', iconTone: 'warn', label: 'Ölwechsel', value: fmtD(oc), valueTone: 'warn' });
      if (r.oil != null && r.oil < 30) due.push({ icon: 'mdi:oil-level', iconTone: 'warn', label: 'Ölstand', value: fmtN(r.oil) + ' %', valueTone: 'warn' });
      if (r.scrKm != null && r.scrKm < 1000) due.push({ icon: 'mdi:water', iconTone: 'warn', label: 'AdBlue-Reichweite', value: fmtN(r.scr) + ' ' + r.scrU, valueTone: 'warn' });
      if (r.v12 != null && r.v12 < 12.0) due.push({ icon: 'mdi:car-battery', iconTone: 'warn', label: '12-V-Batterie', value: fmtN(r.v12, 1) + ' V', valueTone: 'warn' });
      if (!due.length) due.push({ icon: 'mdi:check-circle-outline', iconTone: 'good', label: 'Nichts fällig',
        sub: it ? 'Nächste Inspektion ' + fmtD(it) : (r.inspKm != null ? 'Nächste Inspektion in ' + fmtN(r.inspKm) + ' ' + r.inspU : null) });
      return UI.group(due, 'Wartung');
    }
    if (name === 'state') {
      var rows = [
        { icon: r.locked === false ? 'mdi:lock-open-variant' : 'mdi:lock', iconTone: r.locked === false ? 'warn' : 'good', label: 'Verriegelung',
          value: r.locked == null ? '—' : r.locked ? 'Verriegelt' : 'Entriegelt', valueTone: r.locked === false ? 'warn' : null },
        { icon: 'mdi:car-door', iconTone: r.openDoors.length ? 'bad' : 'rgba(255,255,255,0.18)',
          label: 'Türen & Klappen', value: r.openDoors.length ? 'Geöffnet' : r.known ? 'Geschlossen' : '—' },
        { icon: 'mdi:car-door-lock', iconTone: r.openWins.length ? 'bad' : 'rgba(255,255,255,0.18)',
          label: 'Fenster & Schiebedach', value: r.openWins.length ? 'Geöffnet' : r.known ? 'Geschlossen' : '—' },
        { icon: 'mdi:car-brake-parking', iconTone: 'rgba(255,255,255,0.18)', label: 'Feststellbremse', value: r.brake ? 'Angezogen' : r.brakeKnown ? 'Gelöst' : '—' },
      ];
      if (r.out != null) rows.push({ icon: 'mdi:thermometer', iconTone: 'rgba(255,255,255,0.18)', label: 'Außentemperatur', value: fmtN(r.out, 1) + ' ' + (r.outUnit || '°C') });
      if (r.open.length) rows.unshift({ icon: 'mdi:alert', iconTone: 'bad', label: 'Offen', sub: r.open.join(', '), valueTone: 'bad' });
      return UI.group(rows, 'Zustand');
    }
    if (name === 'service') {
      var d = function (x) { var t = toDate(x); return t ? t.toLocaleDateString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: window.casoraTimeZone() }) : null; };
      var rows2 = [];
      if (r.km != null) rows2.push({ icon: 'mdi:counter', iconTone: 'rgba(255,255,255,0.18)', label: 'Kilometerstand', value: fmtN(r.km) + ' ' + r.kmU });
      var ins = d(r.insp);
      if (ins || r.inspKm != null) rows2.push({ icon: 'mdi:wrench-clock', iconTone: 'accent', label: 'Inspektion', sub: r.inspKm != null ? 'in ' + fmtN(r.inspKm) + ' ' + r.inspU : null, value: ins || '—' });
      var od = d(r.oilDate);
      if (od) rows2.push({ icon: 'mdi:oil', iconTone: 'accent', label: 'Ölwechsel', value: od });
      if (r.oil != null) rows2.push({ icon: 'mdi:oil-level', iconTone: r.oil < 30 ? 'warn' : 'rgba(255,255,255,0.18)', label: 'Ölstand', value: fmtN(r.oil) + ' %', valueTone: r.oil < 30 ? 'warn' : null });
      if (r.scr != null) rows2.push({ icon: 'mdi:water', iconTone: r.scrKm < 1000 ? 'warn' : 'rgba(255,255,255,0.18)', label: 'AdBlue-Reichweite', value: fmtN(r.scr) + ' ' + r.scrU, valueTone: r.scrKm < 1000 ? 'warn' : null });
      if (r.v12 != null) rows2.push({ icon: 'mdi:car-battery', iconTone: r.v12 < 12.0 ? 'warn' : 'good', label: '12-V-Batterie', value: fmtN(r.v12, 1) + ' V', valueTone: r.v12 < 12.0 ? 'warn' : null });
      return rows2.length ? UI.group(rows2, 'Wartung') : '';
    }
    if (name === 'trips') {
      var hm = function (m) { return m == null ? null : m >= 60 ? Math.floor(m / 60) + ' Std. ' + Math.round(m % 60) + ' Min.' : Math.round(m) + ' Min.'; };
      var rows3 = [];
      if (r.shortKm != null) rows3.push({ icon: 'mdi:map-marker-path', iconTone: 'accent', label: 'Letzte Fahrt', sub: [hm(r.shortMin), r.shortL != null ? fmtN(r.shortL, 1) + ' l/100 km' : null].filter(Boolean).join(' · '), value: fmtN(r.shortKm) + ' km' });
      if (r.longKm != null) rows3.push({ icon: 'mdi:chart-timeline-variant', iconTone: 'rgba(255,255,255,0.18)', label: 'Langzeit', sub: [r.longL != null ? fmtN(r.longL, 1) + ' l/100 km' : null, r.longV != null ? 'Ø ' + fmtN(r.longV) + ' km/h' : null].filter(Boolean).join(' · '), value: fmtN(r.longKm) + ' km' });
      var out3 = rows3.length ? UI.group(rows3, 'Fahrten') : '';
      var info = [{ icon: 'mdi:cloud-sync-outline', iconTone: 'rgba(255,255,255,0.18)', label: 'Datenstand',
        sub: window._casoraHH && window._casoraHH.on() ? null : 'Vom Hersteller, kommt verzögert', value: r.stamp ? ago(r.stamp) : '—' }];
      if (r.refresh) {
        /* Wie beim Aquarium: Tippen → Bestätigungsknopf fährt herein. Unterzeile zeigt den letzten Abruf (24.09.2026). */
        var hhmm = function (t) { return new Date(t).toLocaleTimeString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { hour: '2-digit', minute: '2-digit', timeZone: window.casoraTimeZone() }); };
        var pr = Date.parse((states[r.refresh] || {}).state), rsub = null;
        if (!isNaN(pr) && Date.now() - pr < 30 * 60000) {
          var rs = states[C.id(p, 'reichweite_kombiniert', 'sensor')];
          var got = rs && Date.parse(rs.last_updated) >= pr - 5000;
          /* Kurz halten, die Unterzeile ist einzeilig (24.09.: zu lang). */
          rsub = got ? 'Abgerufen ' + hhmm(pr) + (r.stamp ? ' · Stand ' + hhmm(r.stamp) : '') : 'Angefordert ' + hhmm(pr) + ' …';
        }
        info.push({ icon: 'mdi:refresh', iconTone: 'accent', label: 'Jetzt aktualisieren', sub: rsub,
          svc: { domain: 'button', service: 'press', target: { entity_id: r.refresh } }, confirm: 'Aktualisieren' });
      }
      return out3 + (out3 ? '<div style="height:18px"></div>' : '') + UI.group(info, 'Daten');
    }
    return '';
  };

  C.popup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    /* Altes Präfix oder die Kachel-Entität: deren Gerät ist das Auto (mehrere Autos möglich). */
    var p = variables.car || (entity && entity.entity_id) || null;
    /* Die Kachel findet das Auto über die translation_keys – ohne feste Entität
       ist die Reichweite der Anker (sonst blieb das Popup leer, 30.09.2026). */
    var anchor = (entity && entity.entity_id) || C.id(p, 'reichweite_kombiniert', 'sensor')
      /* Ohne Reichweite-Sensor: eine andere Kernrolle des Autos (sonst leeres Popup). */
      || CORE.map(function (role) { return C.map(p)[role]; }).filter(Boolean)[0] || null;
    if (!UI || !anchor) return { type: 'vertical-stack', cards: [] };
    entity = { entity_id: anchor };
    var watch = [];
    var M = C.map(p);
    Object.keys(M).forEach(function (k) { var id = M[k]; if (id && states[id] && watch.indexOf(id) < 0) watch.push(id); });
    if (tank()) tank().watch(p, states).forEach(function (id) { watch.push(id); });
    /* Vehicle picture (#89): its source from the tile (Studio „Fahrzeugbild“); an old vehicle_image_layout is ignored. */
    var vo = { img: variables.vehicle_image == null || variables.vehicle_image === '' ? 'auto' : String(variables.vehicle_image) };
    var imgEnt = vo.img === 'auto' ? C.imageEntity(p) : null;
    if (imgEnt && watch.indexOf(imgEnt) < 0) watch.push(imgEnt);
    var sec = function (n) { return '[[[ return window._casoraCar ? window._casoraCar.sec(' + JSON.stringify(n) + ', ' + JSON.stringify(p) + ', states, ' + JSON.stringify(vo) + ') : ""; ]]]'; };
    /* Weich (Entschlacken 01.10.2026): Kopf mit Reichweite und Tankbalken, links Zustand (nur Abweichungen),
       rechts Wartung (nur Fälliges); alle Zustandszeilen, Wartungswerte, Fahrten und Daten unter „Mehr“. */
    var HH = window._casoraHH;
    if (HH && HH.on() && HH.layout) {
      /* Popup v3 „Bühne“: the head becomes the status stage (Soft, no localStorage casora_popup_variant other than 'v3'). */
      var v3C = !!(UI.stage && UI.soft && UI.soft()) && (function () { try { var vv = localStorage.getItem('casora_popup_variant'); return !vv || vv === 'v3'; } catch (e) { return true; } })();
      /* The popup brings its own head status line (§3, sec 'line'), with or without a picture (Prüfrunde d03-02). */
      var fc = { line: v3C ? sec('line') : undefined, hero: v3C ? undefined : sec('hero'), stage: v3C ? sec('stage') : undefined, tank_s: v3C ? sec('tank_s') : undefined,
        state_s: sec(v3C ? 'state_s3' : 'state_s'), service_s: sec('service_s'),
        more: HH.moreCard(watch, 'const C = window._casoraCar, H = window._casoraHH;\n'
          + 'return C && H ? H.more("car", ["state", "service", "trips"].map(function (n) { return C.sec(n, ' + JSON.stringify(p) + ', states); })) : "";', entity.entity_id) };
      return HH.layout({ entity: entity.entity_id, watch: watch, fields: fc, top: v3C ? ['line'] : undefined, stage: v3C ? 'stage' : null,
        left: v3C ? ['tank_s', 'state_s'] : ['state_s'], right: ['service_s', 'more'], settings: entity.entity_id });
    }
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }', 'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
    ].join('\n');
    var makeCol = function (keys) {
      return window._casoraColumn(keys, { entity: entity.entity_id, watch: watch, field: sec, style: function () { return [{ 'justify-self': 'stretch' }]; } });
    };
    return {
      type: 'custom:button-card', entity: entity.entity_id, triggers_update: watch,
      card_mod: { style: wrapperStyle + '\nha-card.disabled { pointer-events: auto !important; }' },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: "hero hero" "left right" !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: 20px !important; } }',
      tap_action: { action: 'none' }, show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': '"hero" "left" "right"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: { hero: [{ 'justify-self': 'stretch' }], left: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }], right: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }] },
      },
      custom_fields: (function () { var sp = window._casoraSplit ? window._casoraSplit('car', ['state', 'trips'], ['service'], { leftMovable: ['trips'] }) : { left: ['state', 'trips'], right: ['service'] };
        return { hero: sec('hero'), left: { card: makeCol(sp.left) }, right: { card: makeCol(sp.right) } }; })(),
    };
  };

  /* Schutz: Wirft ein Teil bei unerwarteten Daten, verwirft button-card den Tipp (Popup geht nicht auf)
     bzw. die Kachel bleibt leer. Dann lieber leer und ruhig, mit einer Warnung in der Konsole. */
  var FALLBACK = { level: function () { return 0; }, tile: function () { return 'Keine Daten'; }, sec: function () { return ''; },
    popup: function () { return { type: 'vertical-stack', cards: [] }; } };
  var warned = {};
  Object.keys(FALLBACK).forEach(function (k) {
    var f = C[k];
    C[k] = function () {
      try { return f.apply(this, arguments); } catch (e) {
        if (!warned[k]) { warned[k] = true; console.warn('Casora Auto (' + k + '):', e); }
        return FALLBACK[k].apply(this, arguments);
      }
    };
  });
})();

// ── KI-Kamera-Beschreibung im Kamera-Popup (23.09.2026) ─────────────────────
// Hängt in jedes .cam-detail des Casora-Kamera-Popups (casora_popup_camera,
// unverändert) einen ✦-Knopf in die Knopfreihe und darunter ein Feld mit der
// letzten Beschreibung aus sensor.casora_kamera_ki. Knopf → script.casora_kamera_
// beschreiben. Läuft nur, solange ein Casora-Popup mit Kameras offen ist.
(function () {
  if (window._casoraCamAi) return;
  var A = window._casoraCamAi = {};
  var SENSOR = 'sensor.casora_kamera_ki';
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ago = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return '';
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.';
  };
  var deep = function (root, sel, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, sel, out); });
    return out;
  };
  var entryOf = function (hass, id) {
    var s = hass.states[SENSOR], l = (s && s.attributes && s.attributes.kameras) || [];
    for (var i = 0; i < l.length; i++) if (l[i] && l[i].id === id) return l[i];
    return null;
  };
  /* Ohne Bild nichts zu beschreiben: Kamera fehlt, ist aus oder offline – für jede Integration gleich. */
  var noImage = function (hass, id) {
    var st = hass.states[id];
    return !st || ['unavailable', 'unknown', 'off'].indexOf(String(st.state || '').toLowerCase()) >= 0;
  };
  A.local = A.local || {};
  var MAX_AGE = 30 * 60000;   // ältere Beschreibungen ausblenden
  var boxHtml = function (it) {
    if (!it) return '';
    if (it.status !== 'running' && Date.now() - Date.parse(it.at) > MAX_AGE) return '';
    if (it.status === 'noimage') {
      return '<div style="display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:16px;'
        + 'background:var(--casora-glass-pill-fill, rgba(255,255,255,0.10));font-family:var(--primary-font-family, system-ui);text-align:left;">'
        + '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 18px;width:18px;height:18px;">'
        + '<ha-icon icon="mdi:camera-off-outline" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;line-height:0;color:rgba(255,255,255,0.6);"></ha-icon></span>'
        + '<div style="font-size:14px;line-height:1.4;color:rgba(255,255,255,0.92);white-space:normal;">Die Kamera ist aus oder offline und liefert gerade kein Bild.</div></div>';
    }
    var running = it.status === 'running';
    var col = it.alert ? 'var(--casora-popup-ui-warn, #FF9F0A)' : 'rgba(255,255,255,0.92)';
    var text = running ? (window._casoraAiWait ? window._casoraAiWait('Claude schaut sich das Bild an …', 'sensor.casora_kamera_ki') : 'Claude schaut sich das Bild an …') : it.status === 'error' ? (it.error || 'Kein Bild – die Kamera ist aus, schläft oder ist offline.') : it.text;
    return '<div style="display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:16px;'
      + 'background:var(--casora-glass-pill-fill, rgba(255,255,255,0.10));font-family:var(--primary-font-family, system-ui);text-align:left;">'
      + '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 18px;width:18px;height:18px;margin-top:1px;"><ha-icon icon="mdi:creation" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;line-height:0;color:var(--casora-color-teal, #00C3D0);"></ha-icon></span>'
      + '<div style="min-width:0;"><div style="font-size:14px;line-height:1.4;color:' + esc(col) + ';white-space:normal;">' + esc(text) + '</div>'
      + (running ? '' : '<div style="font-size:12px;color:rgba(255,255,255,0.5);margin-top:3px;">KI-Beschreibung · ' + esc(ago(it.at)) + '</div>')
      + '</div></div>';
  };
  var sweep = function () {
    var P = window.casoraPopup, el = P && P.shown;
    if (!el || !el.isConnected) return;
    var ha = document.querySelector('home-assistant'); var hass = ha && ha.hass; if (!hass) return;
    deep(el.shadowRoot || el, '.cam-detail[data-cam]', []).forEach(function (d) {
      var id = d.getAttribute('data-cam');
      var ctl = d.querySelector('.cam-controls'); if (!ctl) return;
      if (!ctl.querySelector('[data-cam-ai]')) {
        var b = document.createElement('div');
        b.setAttribute('data-cam-ai', id);
        b.setAttribute('data-tip', 'Was ist los?');
        /* 52 px + Beschriftung wie die übrigen Kamera-Knöpfe (01.10.2026). */
        b.style.cssText = 'position:relative;display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;'
          + 'border-radius:50%;flex:0 0 auto;cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;'
          + 'background:var(--casora-glass-pill-fill, rgba(255,255,255,0.12));';
        b.innerHTML = '<ha-icon icon="mdi:creation" style="--mdc-icon-size:22px;color:var(--casora-color-teal, #00C3D0);pointer-events:none;"></ha-icon>'
          + '<span class="cam-lbl">' + (window.casoraTr ? window.casoraTr('Beschreiben') : 'Beschreiben') + '</span>';
        ctl.appendChild(b);
      }
      // Offline (review 2, E26/fam-14): a button whose device is unavailable – or that needs the picture of a camera
      // that is offline – is greyed and does nothing, instead of looking usable and swallowing the tap.
      var camOff = (hass.states[id] || {}).state === 'unavailable' || [].some.call(d.querySelectorAll('.casora-cam-offline'), function (o) { return o.offsetParent !== null; });
      [].forEach.call(ctl.children, function (btn) {
        var ents = [];
        [].forEach.call(btn.attributes || [], function (at) { String(at.value).split(/[^\w.]+/).forEach(function (x) { if (/^[a-z_]+\.[\w]+$/.test(x) && hass.states[x]) ents.push(x); }); });
        var own = ents.filter(function (x) { return x.indexOf('camera.') !== 0; });
        var dead = own.length ? own.every(function (x) { return hass.states[x].state === 'unavailable'; }) : camOff;
        if (dead !== btn.hasAttribute('aria-disabled')) {
          if (dead) { btn.setAttribute('aria-disabled', 'true'); btn.style.opacity = '.5'; btn.style.pointerEvents = 'none'; }
          else { btn.removeAttribute('aria-disabled'); btn.style.opacity = ''; btn.style.pointerEvents = ''; }
        }
      });
      var box = d.querySelector('.cam-ai-box');
      if (!box) {
        box = document.createElement('div'); box.className = 'cam-ai-box';
        ctl.parentNode.insertBefore(box, ctl.nextSibling);
      }
      var it = entryOf(hass, id);
      var loc = A.local[id];
      if (loc && (!it || Date.parse(loc.at) > Date.parse(it.at))) it = loc;
      var key = it ? it.status + '|' + it.at + '|' + Math.floor(Date.now() / 60000) : '';
      if (box._k !== key) { box._k = key; var html = (window.casoraTr || function (x) { return x; })(boxHtml(it)); box.innerHTML = html; box.style.display = html ? '' : 'none'; }
    });
  };
  /* Eigenständiger Bereich (z. B. im Drucker-Popup): Überschrift, Knopf, darunter die Beschreibung. */
  A.inline = function (id, title, label) {
    return '<div class="cam-ai-inline" data-cam="' + esc(id) + '" style="font-family:var(--primary-font-family, system-ui);text-align:left;">'
      /* Kopfzeile so hoch wie eine normale Abschnittsüberschrift (Knopf ragt per negativem Margin hinaus), damit beide Spalten oben bündig starten. */
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 4px 8px;height:18px;box-sizing:content-box;overflow:visible;">'
      + '<div style="display:flex;align-items:center;gap:6px;line-height:18px;font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, #fff));">'
      + '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 16px;width:16px;height:16px;">'
      + '<ha-icon icon="mdi:creation" style="--mdc-icon-size:16px;width:16px;height:16px;display:flex;align-items:center;justify-content:center;line-height:0;color:var(--casora-color-teal, #00C3D0);"></ha-icon></span>'
      + '<span>' + esc(title) + '</span></div>'
      + '<span data-cam-ai="' + esc(id) + '" style="cursor:pointer;font-size:13px;font-weight:600;padding:6px 12px;margin:-6px 0;line-height:16px;border-radius:999px;'
      + 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));">' + esc(label) + '</span></div>'
      + '<div class="cam-ai-box" style="display:none;"></div></div>';
  };
  var sweepInline = function () {
    var P = window.casoraPopup, el = P && P.shown;
    if (!el || !el.isConnected) return;
    var ha = document.querySelector('home-assistant'); var hass = ha && ha.hass; if (!hass) return;
    deep(el.shadowRoot || el, '.cam-ai-inline[data-cam]', []).forEach(function (d) {
      var id = d.getAttribute('data-cam'), box = d.querySelector('.cam-ai-box'); if (!box) return;
      var it = entryOf(hass, id), loc = A.local[id];
      if (loc && (!it || Date.parse(loc.at) > Date.parse(it.at))) it = loc;
      var key = it ? it.status + '|' + it.at + '|' + Math.floor(Date.now() / 60000) : '';
      if (box._k !== key) { box._k = key; var html = (window.casoraTr || function (x) { return x; })(boxHtml(it)); box.innerHTML = html; box.style.display = html ? '' : 'none'; }
    });
  };
  setInterval(function () { sweep(); sweepInline(); }, 1000);

  var fire = function (btn) {
    if (window.casoraHaptic) window.casoraHaptic('light');
    var id = btn.getAttribute('data-cam-ai');
    var ha = document.querySelector('home-assistant');
    if (!id || !ha || !ha.hass) return;
    if (noImage(ha.hass, id)) { A.local[id] = { id: id, status: 'noimage', at: new Date().toISOString() }; setTimeout(sweep, 50); return; }
    delete A.local[id];
    var kc = window.casoraSvc('casora_kamera_beschreiben', { entity_id: id }); ha.hass.callService(kc.domain, kc.service, kc.data);
    setTimeout(function () { sweep(); sweepInline(); }, 300);
  };
  var btnOf = function (ev) {
    var p = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < p.length; i++) if (p[i] && p[i].hasAttribute && p[i].hasAttribute('data-cam-ai')) return p[i];
    return null;
  };
  var s0 = null, tDone = 0;
  window.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; s0 = t ? { x: t.clientX, y: t.clientY } : null; }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    var b = btnOf(ev); if (!b || !s0) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientX - s0.x) > 10 || Math.abs(t.clientY - s0.y) > 10)) return;
    tDone = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation(); fire(b);
  }, { capture: true, passive: false });
  window.addEventListener('click', function (ev) {
    var b = btnOf(ev); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - tDone >= 700) fire(b);
  }, true);
  ['pointerdown', 'pointerup', 'mousedown'].forEach(function (t) {
    window.addEventListener(t, function (ev) { if (btnOf(ev)) ev.stopPropagation(); }, true);
  });
})();

// ── Plant doctor in the plant popup (23.09.2026) ─────────────────────────────
// casora_popup_plant (Casora template) stays as it is: while a popup is open,
// this module looks for the reading rows ([data-hp-metric]) every second, finds
// the plant over their device (plant.* or Pflanzenmonitor Plus) and puts a
// "Pflanzen-Doktor" section under the readings (sensor.casora_pflanzen_ki,
// button → script.casora_pflanzen_doktor).
(function () {
  if (window._casoraPlantAi) return;
  var PA = window._casoraPlantAi = {};
  var SENSOR = 'sensor.casora_pflanzen_ki';
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ago = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return '';
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.';
  };
  var deep = function (root, sel, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, sel, out); });
    return out;
  };
  var icon = function (name, px, col) {
    return '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 ' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;">'
      + '<ha-icon icon="' + esc(name) + '" style="--mdc-icon-size:' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;display:flex;align-items:center;justify-content:center;line-height:0;color:' + esc(col) + ';"></ha-icon></span>';
  };
  var Z = { gut: ['Alles im grünen Bereich', 'var(--casora-popup-ui-good, #30D158)', 'mdi:check-circle'],
            beobachten: ['Beobachten', 'var(--casora-popup-ui-warn, #FF9F0A)', 'mdi:eye-outline'],
            handeln: ['Handeln', 'var(--casora-color-red-text, var(--casora-popup-ui-bad, #FF453A))', 'mdi:alert'] };
  PA.html = function (pid, hass, inSlot) {
    var T = (window._casoraUI && window._casoraUI.tokens) || { ink: '#fff', ink2: 'rgba(255,255,255,0.7)', ink3: 'rgba(255,255,255,0.45)', font: 'system-ui' };
    var l = (hass.states[SENSOR] && hass.states[SENSOR].attributes.pflanzen) || [];
    var it = l.filter(function (x) { return x && x.id === pid; })[0] || null;
    var running = it && it.status === 'running';
    var z = it && Z[it.zustand];
    var body;
    if (running) body = '<div style="font-size:15px;color:' + T.ink + ';">' + esc(window._casoraAiWait ? window._casoraAiWait('Claude wertet die letzten 7 Tage aus …', hass.states[SENSOR]) : 'Claude wertet die letzten 7 Tage aus …') + '</div>';
    else if (it && it.status === 'error') body = '<div style="font-size:15px;color:' + T.ink + ';">' + esc(it.error || 'Auswertung fehlgeschlagen.') + '</div>';
    else if (it && z) {
      body = '<div style="display:flex;align-items:center;justify-content:flex-start;gap:8px;">' + icon(z[2], 20, z[1])
        + '<span style="flex:1 1 auto;text-align:left;font-size:var(--casora-fs16,16px);font-weight:600;color:' + esc(z[1]) + ';">' + esc(z[0]) + '</span></div>'
        + '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink + ';margin-top:8px;white-space:normal;">' + esc(it.fazit) + '</div>'
        + (it.punkte && it.punkte.length ? '<ul style="margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink2 + ';white-space:normal;">' + it.punkte.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '')
        + (it.tipps && it.tipps.length ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:12px 0 3px;">Pflegetipps</div>'
          + '<ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink + ';white-space:normal;">' + it.tipps.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '');
    } else body = '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink2 + ';white-space:normal;">Claude prüft Bodenfeuchte, Licht, Temperatur und Luftfeuchte der letzten 7 Tage passend zur Art und gibt einen Pflegetipp.</div>';
    var svc = ' data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_pflanzen_doktor', { plant: pid }))) + '"';
    var btn = running ? '' : '<span' + svc + ' style="display:inline-flex;cursor:pointer;font-size:14px;font-weight:600;padding:9px 14px;border-radius:999px;margin-top:11px;'
      // Trefferfläche 44 px: unsichtbarer Rand (3 px, Fläche nur im Innern), Lage unverändert.
      + 'border:3px solid transparent;background-clip:padding-box;margin-bottom:-3px;'
      + (it ? 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));' : 'color:#000;background:var(--casora-color-teal, #00C3D0);') + '">'
      + (it ? 'Neu prüfen' : 'Jetzt prüfen') + '</span>';
    /* Weich (01.10.2026): KI-Karte mit Etikett und rundem Knopf aus den Bausteinen. */
    var kc = window._casoraUI && window._casoraUI.kiCard && window._casoraUI.kiCard({
      title: 'Pflanzen-Doktor', body: body, wrapStyle: inSlot ? '' : 'margin-top:18px;',
      foot: it && !running && it.at ? 'KI-Einschätzung · ' + ago(it.at) : '',
      btnSvc: svc, btnText: running ? '' : (it ? 'Neu prüfen' : 'Jetzt prüfen'), primary: !it });
    if (kc) return kc;
    return '<div style="font-family:' + T.font + ';text-align:left;' + (inSlot ? '' : 'margin-top:18px;') + '">'
      + '<div style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:16px 18px;'
      + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);">'
      + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 0 10px;display:flex;align-items:center;justify-content:flex-start;gap:6px;">'
      + icon('mdi:creation', 16, 'var(--casora-color-teal, #00C3D0)') + '<span style="flex:1 1 auto;text-align:left;">Pflanzen-Doktor</span></div>'
      + body + (it && !running && it.at ? '<div style="font-size:12px;color:' + T.ink3 + ';margin-top:10px;">KI-Einschätzung · ' + esc(ago(it.at)) + '</div>' : '')
      + btn + '</div></div>';
  };
  // The plant on the reading's device: plant.* or a Pflanzenmonitor Plus status sensor (window.casoraIsPlant,
  // casora-core.js; until that has loaded only plant.*).
  var isPlant = function (hass, id) {
    return typeof window.casoraIsPlant === 'function' ? window.casoraIsPlant(hass, id) : id.indexOf('plant.') === 0;
  };
  var plantOf = function (hass, sensorId) {
    var reg = hass.entities || {}, dev = reg[sensorId] && reg[sensorId].device_id;
    if (!dev) return null;
    var ids = Object.keys(reg).filter(function (e) { return reg[e].device_id === dev && isPlant(hass, e); });
    return ids[0] || null;
  };
  PA.plantOf = plantOf;
  var sweep = function () {
    var P = window.casoraPopup, el = P && P.shown;
    if (!el || !el.isConnected) return;
    var ha = document.querySelector('home-assistant'); var hass = ha && ha.hass; if (!hass || !hass.states[SENSOR]) return;
    var row = deep(el.shadowRoot || el, '[data-hp-metric]', [])[0]; if (!row) return;
    var pid = plantOf(hass, row.getAttribute('data-hp-metric')); if (!pid) return;
    var root = row.getRootNode();
    /* Eigener Platz im Raster (.plant-ai-slot, rechte Spalte), sonst unter die Messwerte (#all) hängen. */
    var slot = root && root.querySelector && root.querySelector('.plant-ai-slot');
    var box;
    if (slot) { box = slot; box._slot = true; }
    else {
      var host = (root && root.getElementById && root.getElementById('all')) || (row.parentNode && row.parentNode.parentNode) || null; if (!host) return;
      box = host.querySelector('.plant-ai');
      if (!box) { box = document.createElement('div'); box.className = 'plant-ai'; host.appendChild(box); }
    }
    var l = hass.states[SENSOR].attributes.pflanzen || [];
    var it = l.filter(function (x) { return x && x.id === pid; })[0];
    var key = pid + '|' + (it ? it.status + '|' + it.at : '') + '|' + Math.floor(Date.now() / 60000);
    if (box._k !== key) { box._k = key; box.innerHTML = (window.casoraTr || function (x) { return x; })(PA.html(pid, hass, !!box._slot)); }
  };
  setInterval(sweep, 1000);
})();

// ── Energie-Coach im Energie-Popup (23.09.2026) ──────────────────────────────
// Das Energie-Popup (casora_popup_energy) hat einen Platzhalter
// <div class="casora-coach">. Solange ein Popup offen ist, füllt dieses Modul ihn
// jede Sekunde (nur bei Änderung) aus sensor.casora_energie_coach.
(function () {
  if (window._casoraCoach) return;
  var SENSOR = 'sensor.casora_energie_coach';
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ago = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return '';
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.';
  };
  var deep = function (root, sel, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, sel, out); });
    return out;
  };
  var icon = function (name, px, col) {
    return '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 ' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;">'
      + '<ha-icon icon="' + esc(name) + '" style="--mdc-icon-size:' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;display:flex;align-items:center;justify-content:center;line-height:0;color:' + esc(col) + ';"></ha-icon></span>';
  };
  window._casoraCoach = function (s) {
    var T = (window._casoraUI && window._casoraUI.tokens) || { ink: '#fff', ink2: 'rgba(255,255,255,0.7)', ink3: 'rgba(255,255,255,0.45)', font: 'system-ui' };
    var a = (s && s.attributes) || {};
    var running = a.status === 'running';
    var has = !!a.fazit;
    var body;
    if (running) body = '<div style="font-size:15px;color:' + T.ink + ';">' + esc(window._casoraAiWait ? window._casoraAiWait('Claude wertet die letzte Woche aus …', s) : 'Claude wertet die letzte Woche aus …') + '</div>';
    else if (!has) body = '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink2 + ';white-space:normal;">Claude wertet einmal pro Woche (sonntags 18 Uhr) Netzbezug, Solar und die großen Geräte aus und sagt, wo sich Strom sparen lässt.</div>';
    else {
      var eur = Number(a.ersparnis_eur);
      body = (eur > 0 ? '<div style="display:inline-flex;align-items:baseline;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(48,209,88,0.16);margin-bottom:10px;">'
          + '<span style="font-size:17px;font-weight:700;color:var(--casora-popup-ui-good, #30D158);">≈ ' + esc(eur.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + ' €</span>'
          + '<span style="font-size:13px;color:' + T.ink2 + ';">pro Woche sparbar</span></div>' : '')
        + '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink + ';white-space:normal;">' + esc(a.fazit) + '</div>'
        + ((a.erkenntnisse || []).length ? '<ul style="margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink2 + ';white-space:normal;">' + a.erkenntnisse.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '')
        + ((a.tipps || []).length ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:12px 0 3px;">Tipps</div>'
          + '<ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink + ';white-space:normal;">' + a.tipps.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '');
    }
    var svc = ' data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_energie_coach'))) + '"';
    var btn = running ? '' : '<span' + svc + ' style="display:inline-flex;cursor:pointer;font-size:14px;font-weight:600;padding:9px 14px;border-radius:999px;margin-top:11px;'
      // Trefferfläche 44 px: unsichtbarer Rand (3 px, Fläche nur im Innern), Lage unverändert.
      + 'border:3px solid transparent;background-clip:padding-box;margin-bottom:-3px;'
      + (has ? 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));' : 'color:#000;background:var(--casora-color-teal, #00C3D0);') + '">'
      + (has ? 'Neu auswerten' : 'Jetzt auswerten') + '</span>';
    return '<div style="font-family:' + T.font + ';text-align:left;">'
      + '<div style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:16px 18px;'
      + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);">'
      + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 0 10px;display:flex;align-items:center;justify-content:flex-start;gap:6px;">'
      + icon('mdi:creation', 16, 'var(--casora-color-teal, #00C3D0)') + '<span style="flex:1 1 auto;text-align:left;">Energie-Coach</span></div>'
      + body + (has && !running && a.erstellt ? '<div style="font-size:12px;color:' + T.ink3 + ';margin-top:10px;">Auswertung der letzten 7 Tage · ' + esc(ago(a.erstellt)) + '</div>' : '')
      + btn + '</div></div>';
  };
  var sweep = function () {
    var P = window.casoraPopup, el = P && P.shown;
    if (!el || !el.isConnected) return;
    var ha = document.querySelector('home-assistant'); var hass = ha && ha.hass; if (!hass) return;
    var s = hass.states[SENSOR]; if (!s) return;
    var key = s.attributes.status + '|' + s.attributes.erstellt + '|' + s.last_updated + '|' + Math.floor(Date.now() / 60000);
    deep(el.shadowRoot || el, '.casora-coach', []).forEach(function (box) {
      if (box._k !== key) { box._k = key; box.innerHTML = (window.casoraTr || function (x) { return x; })(window._casoraCoach(s)); }
    });
  };
  setInterval(sweep, 1000);
})();

// ── E-bike tile + popup (Bosch Smart System / ha_bosch_ebike, 23.09.2026; rebuilt 24.10.2026) ──
// Template casora_ebike (['casora_entity','casora_popup_ebike']) only calls
// window._casoraBike.tile()/level()/popup(). Data comes from the integration Bosch eBike
// (HACS: Xunil99/ha-bosch-ebike, 1.19.x): one device per bike with every entity on it.
// Finding the bike: no longer one translation_key plus entity-id suffixes (forum report
// 24.10.2026: in a German HA the ids read sensor.<rad>_tage_seit_letzter_fahrt, so the old prefix
// logic found only the theft sensor) but the device – every device whose entities carry the
// integration's keys (or its platform, or a theft sensor), then all entities of that device,
// mapped by translation_key with the English entity-id suffix as fallback (battery, range, theft
// and location entities have no key). Settings ebike: {prefix, prefix_garage, capacity} still
// add a bike by entity-id prefix. Older ids (…_service_due_in_kilometres, …_total_ride_duration,
// …_last_ride_avg_rider_power, …_last_ride_battery_consumption) stay as alternatives.
(function () {
  if (window._casoraBike) return;
  var B = window._casoraBike = {};
  var hassOf = function () { var ha = document.querySelector('home-assistant'); return (ha && ha.hass) || null; };
  var num = function (v) { var n = parseFloat(v); return isNaN(n) ? null : n; };
  var ok = function (s) { return s && s.state !== 'unknown' && s.state !== 'unavailable' && s.state !== 'Unknown' && s.state !== ''; };
  var fmtN = function (n, d) { return n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var v = function (states, id) { var s = id && states[id]; return ok(s) ? num(s.state) : null; };
  var t = function (states, id) { var s = id && states[id]; return ok(s) ? String(s.state) : null; };
  var PLATFORMS = ['ha_bosch_ebike', 'bosch_ebike'];
  // Keys only the Bosch eBike integration uses (cars share odometer/service_due_in_days, so not those).
  var BIKE_KEYS = ['days_since_last_ride', 'total_distance_activities', 'last_ride_distance', 'active_assist_modes',
    'maintenance_overview', 'estimated_range_full', 'motor_total_hours', 'energy_charged_365d', 'service_due_odometer',
    'total_rides', 'walk_assist_speed', 'max_assist_speed', 'total_duration', 'last_ride_battery_wh'];
  // Bosch assist-mode application codes (profile_extra.py of the integration); older installs still
  // carry the code in the entity id (…_reachable_range_a100m00040) and in „Active Assist Modes“.
  var CODES = { A100M00040: 'ECO', A100ECOP37: 'ECO+', A100M00030: 'TOUR', A100MAAAA0: 'TOUR+', A100M00020: 'SPORT', A100M00010: 'TURBO',
    A100M0AUTO: 'AUTO', A100EAAAB0: 'eMTB', A100MSPIC7: 'eMTB+', A100MSPIC8: 'eMTB+', A100MAAAB0: 'eMTB', A100G0AUTO: 'AUTO',
    A100GAAAA0: 'TURBO', A100GAAAD0: 'ECO', A100ECOP38: 'ECO+', A100GAAAC0: 'TOUR', A100GAAAF0: 'TOUR+', A100GAAAB0: 'eMTB',
    A100E10040: 'ECO', A100E1AAA0: 'TOUR+', A100ESPNT0: 'SPRINT', A100E10010: 'TURBO', A100M3AUTO: 'AUTO', A100M30020: 'TURBO',
    A100M3AAB0: 'eMTB', A100E34AA0: 'TOUR+', A100M40010: 'TURBO', A100M30040: 'ECO', A100M3AAA0: 'TOUR+', A100M40040: 'ECO',
    A100M40020: 'SPORT', A100M30030: 'TOUR', A100E3AAB0: 'eMTB' };
  // „ECO“ → „Eco“, „TOUR+“ → „Tour+“; mixed case (eMTB) stays.
  var modeName = function (s) {
    s = String(s || '').trim();
    var c = CODES[s.toUpperCase()] || s;
    return c === c.toUpperCase() && /[A-Z]/.test(c) ? c.charAt(0) + c.slice(1).toLowerCase() : c;
  };
  B.modeName = modeName;

  // Field → [domain, translation_keys, entity-id suffixes (English names, old and new)].
  var SPEC = {
    km: ['sensor', ['odometer'], ['odometer']],
    daysSince: ['sensor', ['days_since_last_ride'], ['days_since_last_ride']],
    dueDays: ['sensor', ['service_due_in_days'], ['service_due_in_days']],
    dueKm: ['sensor', ['service_due_in_km'], ['service_due_in_km', 'service_due_in_kilometres', 'service_due_in_kilometers']],
    dueDate: ['date', ['service_due_date'], ['service_due_date']],
    dueDateSensor: ['sensor', ['next_service_date'], ['next_service_date']],
    dueOdo: ['number', ['service_due_odometer'], ['service_due_odometer', 'service_due_km']],
    dueOdoSensor: ['sensor', ['next_service_odometer'], ['next_service_odometer']],
    rangeFull: ['sensor', ['estimated_range_full'], ['estimated_range_full', 'estimated_range_full_battery']],
    rangeNow: ['sensor', ['estimated_range_current'], ['estimated_range_current']],
    band: ['sensor', [], ['range_band']],
    charged365: ['sensor', ['energy_charged_365d'], ['energy_charged_365d', 'energy_charged_365_days']],
    chargedTotal: ['sensor', ['total_charged_energy'], ['total_charged_energy']],
    capacity: ['number', ['battery_capacity'], ['battery_capacity']],
    cycles: ['sensor', [], ['charge_cycles']],
    lifetime: ['sensor', [], ['wh_lifetime']],
    soh: ['sensor', [], ['state_of_health']],
    lastDate: ['sensor', ['last_ride_date'], ['last_ride_date']],
    lastTitle: ['sensor', ['last_ride_title'], ['last_ride_title']],
    lastDist: ['sensor', ['last_ride_distance'], ['last_ride_distance']],
    lastDur: ['sensor', ['last_ride_duration'], ['last_ride_duration']],
    lastAvg: ['sensor', ['last_ride_avg_speed'], ['last_ride_avg_speed']],
    lastMax: ['sensor', ['last_ride_max_speed'], ['last_ride_max_speed']],
    lastUp: ['sensor', ['last_ride_elevation_gain'], ['last_ride_elevation_gain']],
    lastPower: ['sensor', ['last_ride_avg_power'], ['last_ride_avg_power', 'last_ride_avg_rider_power']],
    lastCad: ['sensor', ['last_ride_avg_cadence'], ['last_ride_avg_cadence']],
    lastWh: ['sensor', ['last_ride_battery_wh'], ['last_ride_battery_wh', 'last_ride_battery_consumption']],
    rides: ['sensor', ['total_rides'], ['total_rides']],
    dist: ['sensor', ['total_distance_activities'], ['total_distance_activities']],
    hours: ['sensor', ['total_duration'], ['total_duration', 'total_ride_duration']],
    up: ['sensor', ['total_elevation_gain'], ['total_elevation_gain']],
    speed: ['sensor', ['avg_speed_all_rides'], ['avg_speed_all_rides']],
    kcal: ['sensor', ['total_calories'], ['total_calories']],
    motorH: ['sensor', ['motor_total_hours'], ['motor_total_hours']],
    assistH: ['sensor', ['motor_assist_hours'], ['motor_assist_hours']],
    modesActive: ['sensor', ['active_assist_modes'], ['active_assist_modes']],
    maint: ['sensor', ['maintenance_overview'], ['maintenance_overview', 'maintenance_items_due']],
    theft: ['binary_sensor', [], ['theft_reported']],
    swUpdate: ['binary_sensor', [], ['software_update_available']],
    location: ['device_tracker', [], ['last_known_location']],
  };

  /* All bikes of the house: [{dev, name, ids, capacity}], sorted by device name; a bike from the
     settings (prefix) comes first. Presence by `in` (button-card's state proxy answers it without subscribing
     the card): a read per entity subscribed the tile to every entity of the house, so it redrew on every change. */
  var scan = function (hass, states) {
    var R = (hass && hass.entities) || {}, D = (hass && hass.devices) || {};
    var score = {};
    Object.keys(R).forEach(function (eid) {
      var e = R[eid]; if (!e || !(eid in states)) return;
      var s = 0;
      if (PLATFORMS.indexOf(e.platform) >= 0) s += 2;
      if (e.translation_key && BIKE_KEYS.indexOf(e.translation_key) >= 0) s += 1;
      if (eid.indexOf('binary_sensor.') === 0 && /_theft_reported$/.test(eid)) s += 1;
      if (s) { var d = e.device_id || '-'; score[d] = (score[d] || 0) + s; }
    });
    var ofDev = function (d) {
      return Object.keys(R).filter(function (eid) { var e = R[eid]; return e && (e.device_id || '-') === d && !e.hidden; });
    };
    var bikes = Object.keys(score).filter(function (d) { return score[d] >= 2; }).map(function (d) {
      var ids = d !== '-' && window.casoraDevice ? window.casoraDevice.entities(hass, d).map(function (x) { return x.entity_id; }) : ofDev(d);
      return { dev: d, name: String((D[d] && (D[d].name_by_user || D[d].name)) || ''), ids: ids.filter(function (eid) { return eid in states; }) };
    }).sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
    // Entities of the integration without a device (older account-wide battery capacity) go to the first bike.
    var loose = bikes.filter(function (b) { return b.dev === '-'; })[0];
    if (loose && bikes.length > 1) { bikes = bikes.filter(function (b) { return b !== loose; }); bikes[0].ids = bikes[0].ids.concat(loose.ids); }
    // Settings: ebike.prefix / prefix_garage (entity-id prefixes) and capacity.
    var cfg = (window.CASORA_SETTINGS || {}).ebike || {};
    var pre = [cfg.prefix, cfg.prefix_garage].filter(Boolean);
    if (pre.length || cfg.capacity) {
      var ids = Object.keys(states).filter(function (k) {
        var o = k.split('.')[1] || '';
        return k === cfg.capacity || pre.some(function (p) { return o.indexOf(p + '_') === 0; });
      });
      if (ids.length) {
        var same = bikes.filter(function (b) { return b.ids.some(function (x) { return ids.indexOf(x) >= 0; }); })[0];
        if (same) { ids.forEach(function (x) { if (same.ids.indexOf(x) < 0) same.ids.push(x); }); same.capacity = cfg.capacity || null; bikes = [same].concat(bikes.filter(function (b) { return b !== same; })); }
        else bikes.unshift({ dev: 'cfg', name: cfg.prefix || '', ids: ids, capacity: cfg.capacity || null });
      }
    }
    // Without a registry (or an integration that sets no keys): the old way, by entity-id endings.
    if (!bikes.length) {
      var pref = {};
      Object.keys(states).forEach(function (k) {
        var m = /^(?:binary_sensor|sensor)\.(.+)_(theft_reported|days_since_last_ride|odometer)$/.exec(k);
        if (m) pref[m[1]] = (pref[m[1]] || 0) + (m[2] === 'odometer' ? 1 : 2);
      });
      Object.keys(pref).filter(function (p) { return pref[p] >= 2; }).sort().forEach(function (p) {
        bikes.push({ dev: 'id:' + p, name: p, ids: Object.keys(states).filter(function (k) { return (k.split('.')[1] || '').indexOf(p + '_') === 0; }) });
      });
    }
    return bikes;
  };

  /* Entity map of one bike: field → entity id (null when the bike has no such entity). */
  var mapOf = function (bike, hass, states) {
    var R = (hass && hass.entities) || {};
    var rows = bike.ids.map(function (eid) {
      var e = R[eid] || {}, o = eid.split('.');
      return { id: eid, dom: o[0], obj: o[1] || '', key: e.translation_key || null };
    });
    var first = function (list) { return list.map(function (r) { return r.id; }).sort()[0] || null; };
    var byKey = function (dom, keys) {
      for (var i = 0; i < keys.length; i++) {
        var hit = first(rows.filter(function (r) { return r.dom === dom && r.key === keys[i]; }));
        if (hit) return hit;
      }
      return null;
    };
    var bySuf = function (dom, sufs) {
      for (var i = 0; i < sufs.length; i++) {
        var s = sufs[i];
        var hit = first(rows.filter(function (r) { return r.dom === dom && (r.obj === s || r.obj.slice(-s.length - 1) === '_' + s); }));
        if (hit) return hit;
      }
      return null;
    };
    var M = {};
    Object.keys(SPEC).forEach(function (f) { var s = SPEC[f]; M[f] = byKey(s[0], s[1]) || bySuf(s[0], s[2]); });
    if (bike.capacity && states[bike.capacity]) M.capacity = bike.capacity;
    /* Battery level of the cloud bike, if the integration has one (a % sensor of device class battery). */
    M.soc = first(rows.filter(function (r) { var a = (states[r.id] || {}).attributes || {}; return r.dom === 'sensor' && a.device_class === 'battery' && a.unit_of_measurement === '%'; }));
    if (!M.dueDate) M.dueDate = M.dueDateSensor;
    if (!M.dueOdo) M.dueOdo = M.dueOdoSensor;
    /* Range per assist mode: „Reachable Range <mode>“ sensors (no key); the mode from the name, older ids carry the code. */
    M.modes = rows.filter(function (r) { return r.dom === 'sensor' && /_reachable_range_[a-z0-9_+]+$/.test(r.obj); }).map(function (r) {
      var fn = ((states[r.id] || {}).attributes || {}).friendly_name || '';
      var m = /reachable range (.+)$/i.exec(fn);
      var raw = m ? m[1] : r.obj.replace(/^.*_reachable_range_/, '');
      return { id: r.id, label: modeName(raw) };
    });
    return M;
  };

  var cache = { reg: null, n: 0, t: 0, bikes: null, maps: {} };
  /* All bikes of the house (cached while the registry and the number of states stay the same). */
  B.bikes = function (states) {
    var hass = hassOf(), R = hass && hass.entities, raw = (hass && hass.states) || states || {};
    var fresh = cache.bikes && cache.reg === R && Date.now() - cache.t < 15000;
    /* Counting the states of the proxy costs a walk over all of them: only when HA's states object changed. */
    if (fresh && cache.raw === raw) return cache.bikes;
    var n = Object.keys(raw).length;
    if (fresh && cache.n === n) { cache.raw = raw; return cache.bikes; }
    cache = { reg: R, raw: raw, n: n, t: Date.now(), bikes: scan(hass, states || {}), maps: {} };
    return cache.bikes;
  };
  /* The bike of the tile (entity of the tile, else the first) with its entity map. */
  B.find = function (states, entity) {
    states = states || {};
    var bikes = B.bikes(states), eid = entity && (entity.entity_id || (typeof entity === 'string' ? entity : null));
    var bike = eid ? bikes.filter(function (b) { return b.ids.indexOf(eid) >= 0; })[0] : null;
    var hass = hassOf();
    if (!bike && eid) {
      var e = hass && hass.entities && hass.entities[eid];
      if (e && e.device_id) bike = bikes.filter(function (b) { return b.dev === e.device_id; })[0];
    }
    bike = bike || bikes[0] || null;
    var M = bike ? (cache.maps[bike.dev] || (cache.maps[bike.dev] = mapOf(bike, hass, states))) : {};
    return { bike: bike, M: M, anchor: bike ? (M.daysSince || M.km || M.dist || M.theft || bike.ids[0] || null) : null };
  };
  B.map = function (states, entity) { return B.find(states, entity).M; };

  /* eBike Bridge (ESP32 firmware of the same project, esphome/ in Xunil99/ha-bosch-ebike, #88): live BLE values on an
     ESPHome device of its own, with fixed English names („eBike Battery SoC (Live)“, dual bridge „eBike 1 …“), so the
     ids end in ebike[_N]_<field>. A group counts as a bridge only with one of its own fields (SoC, live odometer,
     charger). It belongs to the tile when the tile's entity is one of its entities, else when the house has exactly
     one bridge and at most one bike (the bridge does not say which bike it reads). */
  var LIVE_RE = /^(?:(.*)_)?(ebike(?:_\d)?)_(battery_soc_live|odometer_live|speed|cadence|rider_power|ambient_brightness|charge_time_to_80_estimate|charge_time_to_100_estimate|connected|light|charger_connected|light_reserve|diagnosis_active|in_motion)$/;
  var LIVE_F = { battery_soc_live: 'soc', odometer_live: 'odo', speed: 'speed', cadence: 'cadence', rider_power: 'power', ambient_brightness: 'lux',
    charge_time_to_80_estimate: 'eta80', charge_time_to_100_estimate: 'eta100', connected: 'connected', light: 'light',
    charger_connected: 'charger', light_reserve: 'reserve', diagnosis_active: 'diag', in_motion: 'moving' };
  var bridgesOf = function (states) {
    if (cache.bridges && cache.raw === ((hassOf() || {}).states || states)) return cache.bridges;
    var G = {};
    Object.keys(states).forEach(function (eid) {
      var d = eid.split('.')[0], m = LIVE_RE.exec(eid.slice(d.length + 1));
      if (!m || (d !== 'sensor' && d !== 'binary_sensor')) return;
      var f = LIVE_F[m[3]];
      if ((d === 'binary_sensor') !== /^(connected|light|charger|reserve|diag|moving)$/.test(f)) return;
      var k = (m[1] || '') + '|' + m[2], g = G[k] || (G[k] = { key: k, ids: [], M: {} });
      if (!g.M[f]) { g.M[f] = eid; g.ids.push(eid); }
    });
    var out = Object.keys(G).sort().map(function (k) { return G[k]; }).filter(function (g) { return g.M.soc || g.M.odo || g.M.charger; });
    cache.bridges = out;
    return out;
  };
  B.bridge = function (states, entity) {
    states = states || {};
    var eid = entity && (entity.entity_id || (typeof entity === 'string' ? entity : null));
    B.bikes(states);
    var all = bridgesOf(states);
    var own = eid ? all.filter(function (g) { return g.ids.indexOf(eid) >= 0; })[0] : null;
    return own || (all.length === 1 && B.bikes(states).length <= 1 ? all[0] : null);
  };
  /* Last known value of a bridge sensor (#88): with the bike off or out of reach the bridge reports unknown. Fetched
     once per sensor from the recorder (history of 7 days, else the long-term statistics of a year: the last day, then
     its last hour) and kept until the sensor reports again; a failed fetch is retried after 10 minutes. */
  var LK = B._last = {};
  var toMs = function (x) { return typeof x === 'number' ? (x < 1e11 ? x * 1000 : x) : Date.parse(x); };
  var kick = function (ids) {
    if (!window.casoraKick) return;
    var walk = function (root, depth) {
      if (!root || depth > 14 || !root.querySelectorAll) return;
      root.querySelectorAll('*').forEach(function (el) {
        var c = el.localName === 'button-card' && el._config;
        if (c && ids.indexOf(c.entity) >= 0) window.casoraKick(el);
        if (el.shadowRoot) walk(el.shadowRoot, depth + 1);
      });
    };
    try { walk(document, 0); } catch (e) { /* the next state push redraws */ }
  };
  var fetchLast = function (id, ids) {
    var h = hassOf(); if (!h || !h.callWS) return;
    var now = Date.now(), iso = function (ms) { return new Date(ms).toISOString(); };
    LK[id] = { busy: true, at: now };
    var stats = function (start, end, period) {
      var msg = { type: 'recorder/statistics_during_period', start_time: iso(start), statistic_ids: [id], period: period, types: ['mean', 'state'] };
      if (end) msg.end_time = iso(end);
      return h.callWS(msg).then(function (r) { var rows = (r && r[id]) || []; return rows[rows.length - 1] || null; });
    };
    var val = function (row) { var x = row && (row.state != null ? row.state : row.mean); return x == null ? null : num(x); };
    h.callWS({ type: 'history/history_during_period', start_time: iso(now - 7 * 864e5), end_time: iso(now), entity_ids: [id],
      minimal_response: true, no_attributes: true, significant_changes_only: false }).then(function (r) {
      var rows = (r && r[id]) || [];
      for (var i = rows.length - 1; i >= 0; i--) { var n = num(rows[i].s); if (n != null) return { v: n, t: toMs(rows[i].lu || rows[i].lc) }; }
      return stats(now - 365 * 864e5, null, 'day').then(function (d) {
        if (val(d) == null) return null;
        return stats(toMs(d.start), toMs(d.end), 'hour').then(function (hr) {
          var row = val(hr) != null ? hr : d;
          return { v: val(row), t: Math.min(now, toMs(row.end)) };
        }, function () { return { v: val(d), t: Math.min(now, toMs(d.end)) }; });
      });
    }).then(function (res) { LK[id] = { at: now, v: res ? res.v : null, t: res ? res.t : null }; },
      function () { LK[id] = { at: now, v: null, failed: true }; })
      .then(function () { kick(ids); });
  };
  /* {v, t} of the sensor while it reports nothing, null otherwise (also while loading). */
  B.lastKnown = function (states, id, ids) {
    if (!id) return null;
    if (ok(states[id])) { delete LK[id]; return null; }
    var e = LK[id];
    if (!e || (e.failed && Date.now() - e.at > 600000)) { fetchLast(id, ids || [id]); e = LK[id]; }
    return e && e.v != null ? e : null;
  };
  var agoMs = function (t) {
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.';
  };
  B.ago = agoMs;
  /* Device name of the bike (popup title), null without a bike. */
  B.name = function (states, entity) { var F = B.find(states || {}, entity); return F.bike && F.bike.name ? F.bike.name : null; };

  /* Date of a date entity (YYYY-MM-DD, that day in the Display zone it is shown in) or a timestamp sensor; null otherwise. */
  var DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
  var toDate = function (s) {
    if (!s) return null;
    var d = new Date(DATE_ONLY.test(s) ? window.casoraDayStart(s) : s);
    return isNaN(d) ? null : d;
  };
  B.read = function (states, entity) {
    states = states || {};
    var F = B.find(states, entity), M = F.M;
    var km = v(states, M.km), dist = v(states, M.dist);
    var dueRaw = t(states, M.dueDate), dueDate = toDate(dueRaw);
    var dueDays = v(states, M.dueDays);
    if (dueDays == null && dueDate) {
      // Due by the calendar of the house (Home zone).
      dueDays = Math.round((window.casoraHomeDayStart(DATE_ONLY.test(dueRaw) ? dueRaw : dueDate) - window.casoraHomeDayStart(Date.now())) / 86400000);
    }
    var dueKm = v(states, M.dueKm), dueOdo = v(states, M.dueOdo);
    var theft = M.theft && states[M.theft];
    /* Bridge: live battery and odometer (the cloud's odometer lags behind until the next sync). */
    var G = B.bridge(states, entity), L = (G && G.M) || {};
    var on = function (id) { var s = id && states[id]; return ok(s) ? s.state === 'on' : null; };
    var live = G ? { soc: v(states, L.soc), odo: v(states, L.odo), charging: on(L.charger) === true, eta80: v(states, L.eta80), eta100: v(states, L.eta100),
      connected: on(L.connected), moving: on(L.moving) === true, speed: v(states, L.speed), cadence: v(states, L.cadence), power: v(states, L.power),
      lux: v(states, L.lux), light: on(L.light), reserve: on(L.reserve) === true, diag: on(L.diag) === true, ids: G.ids } : null;
    if (live) {
      /* Bike off or out of reach (#88): last known battery and odometer of the bridge, else the cloud's battery. */
      var lkIds = G.ids.concat(F.bike ? F.bike.ids : []);
      if (live.soc != null) delete LK[L.soc];
      if (live.odo != null) delete LK[L.odo];
      if (live.soc == null) {
        var ls = B.lastKnown(states, L.soc, lkIds);
        if (ls) { live.soc = ls.v; live.socAt = ls.t; }
        else if (v(states, M.soc) != null) live.soc = v(states, M.soc);
        if (live.soc != null) live.charging = false;
      }
      if (live.odo == null) { var lo = B.lastKnown(states, L.odo, lkIds); if (lo && (km == null || lo.v > km)) km = lo.v; }
    }
    if (live && live.odo != null) km = live.odo;
    if (dueKm == null && dueOdo != null && km != null) dueKm = Math.round((dueOdo - km) * 10) / 10;
    return {
      found: !!F.bike || !!live, theft: !!(theft && theft.state === 'on'), live: live,
      km: km, dist: dist,
      serviceDue: (dueDays != null && dueDays <= 0) || (dueKm != null && dueKm <= 0),
      dueDays: dueDays, dueKm: dueKm, dueDate: dueDate,
      daysSince: v(states, M.daysSince),
      rangeFull: v(states, M.rangeFull),
      maint: v(states, M.maint),
    };
  };
  /* Entities of the bike – for the popup (triggers_update) and the bike check (ki.py). */
  B.ids = function (states, entity) {
    var F = B.find(states, entity);
    return F.bike ? F.bike.ids.slice() : [];
  };
  /* Bike check (Casora AI, ki.py): result in sensor.casora_ebike_ki; older own packages wrote
     sensor.hemma_ebike_ki – that counts as fallback while Casora has nothing yet. */
  var EB_KI = ['sensor.casora_ebike_ki', 'sensor.hemma_ebike_ki'];
  B.kiSensors = function (states) { return EB_KI.filter(function (k) { return !!states[k]; }); };
  B.ki = function (states) {
    for (var i = 0; i < EB_KI.length; i++) {
      var s = states[EB_KI[i]], a = s && s.attributes;
      if (a && (a.fazit || a.status)) return a;
    }
    return null;
  };
  var aiReady = function (states) {
    return window._casoraAiReady ? window._casoraAiReady(states) : Object.keys(states).some(function (k) { return k.indexOf('ai_task.') === 0; });
  };
  B.hasAi = function (states) { return aiReady(states) || !!(B.ki(states) || {}).fazit; };
  B.level = function (states, entity) {
    var r = B.read(states, entity);
    return r.theft ? 2 : r.serviceDue ? 1 : 0;
  };
  B.tile = function (states, entity) {
    var r = B.read(states, entity);
    if (r.theft) return 'Diebstahl gemeldet';
    /* Bridge: the live battery first (#88, as the Studio shows the tile's SoC entity); a due service keeps the orange symbol. */
    if (r.live && r.live.soc != null) return (r.live.charging ? 'Lädt · ' : 'Akku ') + fmtN(Math.round(r.live.soc)) + ' %' + (r.live.socAt ? ' · ' + agoMs(r.live.socAt) : '');
    if (r.serviceDue) return 'Service fällig';
    if (r.daysSince != null) return r.daysSince < 1 ? 'Heute gefahren' : r.daysSince < 2 ? 'Gestern gefahren' : 'Letzte Fahrt vor ' + fmtN(Math.round(r.daysSince)) + ' T.';
    var km = r.km != null ? r.km : r.dist;
    return km != null ? fmtN(Math.round(km)) + ' km' : 'Keine Daten';
  };

  B.sec = function (name, states, entity) {
    var UI = window._casoraUI; if (!UI) return '';
    states = states || {};
    var r = B.read(states, entity), M = B.map(states, entity);
    var DIM = 'rgba(255,255,255,0.18)';
    var SF = !!(window._casoraHH && window._casoraHH.on());
    /* No bike at all: under the head say where the values come from (Settings → House & devices). */
    var where = !r.found && UI.note ? '<div style="height:6px"></div>' + UI.note('Für Räder mit Bosch Smart System: Die Werte kommen aus der Integration Bosch eBike (Marketplace: Xunil99/ha-bosch-ebike).') : '';
    /* Head: odometer, else the total distance of the recorded rides. */
    var kmV = r.km != null ? r.km : r.dist, kmLabel = r.km != null ? 'Kilometerstand' : 'Distanz gesamt';
    var sub = r.theft ? 'Diebstahl gemeldet' : r.serviceDue ? 'Service fällig' : (r.daysSince != null ? 'Letzte Fahrt vor ' + fmtN(Math.round(r.daysSince)) + ' Tagen' : null);
    /* Popup v3 (richtlinien §4 S7): the battery as the stage – symbol in traffic-light colour, „Akku 80 %“ / „Lädt ·
       80 %“ (theft and a due service first), facts odometer, battery age and the last ride. */
    if (name === 'stage') {
      var Lb = r.live || {}, soc = Lb.soc != null ? Lb.soc : v(states, M.soc);
      var txt = r.theft ? 'Diebstahl gemeldet' : r.serviceDue ? 'Service fällig'
        : soc != null ? (Lb.charging ? 'Lädt · ' : 'Akku ') + fmtN(Math.round(soc)) + ' %' : (r.found ? 'Kein Akkustand' : 'Keine Daten');
      var facts = [];
      if (soc != null && (r.theft || r.serviceDue)) facts.push({ label: 'Akku', value: fmtN(Math.round(soc)) + ' %' });
      if (kmV != null) facts.push({ label: kmLabel, value: fmtN(Math.round(kmV)) + ' km' });
      if (Lb.socAt) facts.push({ label: 'Akkustand', value: agoMs(Lb.socAt) });
      if (r.daysSince != null) facts.push({ label: 'Letzte Fahrt', value: Math.round(r.daysSince) === 1 ? 'vor 1 Tag' : 'vor ' + fmtN(Math.round(r.daysSince)) + ' Tagen' });
      return UI.stage('status', { tone: r.theft ? 'bad' : r.serviceDue || (soc != null && soc <= 15 && !Lb.charging) ? 'warn' : soc == null ? 'off' : 'good',
        icon: r.theft ? 'mdi:shield-alert-outline' : Lb.charging ? 'mdi:battery-charging' : soc == null ? 'mdi:battery-unknown' : 'mdi:battery',
        text: txt, facts: facts, state: r.found ? null : 'na',
        // Dial: the battery fills the ring.
        progress: soc != null ? Math.max(0, Math.min(1, soc / 100)) : null }) + where;
    }
    /* Soft (declutter): odometer as main value, sub line „Service fällig“ or the last ride. */
    if (name === 'hero' && SF) {
      return UI.hero({ value: kmV != null ? fmtN(Math.round(kmV)) + ' km' : '—',
        sub: sub, subTone: r.theft ? 'bad' : r.serviceDue ? 'warn' : null, center: true }) + where;
    }
    if (name === 'hero') {
      return UI.hero({ label: kmLabel, value: kmV != null ? fmtN(Math.round(kmV)) : '—', unit: kmV != null ? 'km' : null,
        sub: sub, subTone: r.theft ? 'bad' : r.serviceDue ? 'warn' : null, center: true }) + where;
    }
    if (name === 'live') {
      /* Live values of the eBike Bridge (#88): battery and charging, light; speed, cadence and power only while riding. */
      var Lv = r.live; if (!Lv) return '';
      var rowsL = [], mins = function (m) { m = Math.round(m); return m < 60 ? m + ' Min.' : Math.floor(m / 60) + ' Std. ' + (m % 60) + ' Min.'; };
      if (Lv.soc != null) rowsL.push({ icon: Lv.charging ? 'mdi:battery-charging' : 'mdi:battery', iconTone: Lv.soc <= 15 && !Lv.charging ? 'warn' : 'accent', label: 'Akkustand',
        sub: Lv.socAt ? 'Zuletzt ' + agoMs(Lv.socAt) : Lv.charging ? 'Lädt' : null, value: fmtN(Math.round(Lv.soc)) + ' %' });
      if (Lv.charging && Lv.eta80 != null && Lv.soc != null && Lv.soc < 80) rowsL.push({ icon: 'mdi:timer-sand', iconTone: DIM, label: 'Bis 80 %', value: mins(Lv.eta80) });
      if (Lv.charging && Lv.eta100 != null && Lv.soc != null && Lv.soc < 100) rowsL.push({ icon: 'mdi:timer-sand-complete', iconTone: DIM, label: 'Bis 100 %', value: mins(Lv.eta100) });
      if (Lv.moving) {
        if (Lv.speed != null) rowsL.push({ icon: 'mdi:speedometer', iconTone: DIM, label: 'Geschwindigkeit', value: fmtN(Lv.speed, 1) + ' km/h' });
        if (Lv.power != null) rowsL.push({ icon: 'mdi:arm-flex-outline', iconTone: DIM, label: 'Eigene Leistung', sub: Lv.cadence != null ? 'Trittfrequenz ' + fmtN(Lv.cadence) + ' U/min' : null, value: fmtN(Lv.power) + ' W' });
      }
      if (Lv.light != null) rowsL.push({ icon: Lv.light ? 'mdi:car-light-high' : 'mdi:car-light-dimmed', iconTone: DIM, label: 'Licht', value: Lv.light ? 'An' : 'Aus' });
      if (Lv.reserve) rowsL.push({ icon: 'mdi:battery-alert-variant-outline', iconTone: 'warn', label: 'Lichtreserve', value: 'Aktiv', valueTone: 'warn' });
      if (Lv.lux != null) rowsL.push({ icon: 'mdi:brightness-6', iconTone: DIM, label: 'Helligkeit', value: fmtN(Lv.lux) + ' lx' });
      if (Lv.diag) rowsL.push({ icon: 'mdi:stethoscope', iconTone: DIM, label: 'Diagnose', value: 'Aktiv' });
      if (Lv.connected != null) rowsL.push({ icon: Lv.connected ? 'mdi:bluetooth-connect' : 'mdi:bluetooth-off', iconTone: DIM, label: 'Verbindung', value: Lv.connected ? 'Verbunden' : 'Nicht verbunden' });
      return rowsL.length ? UI.group(rowsL, 'Live') : '';
    }
    if (name === 'range') {
      var rows = (M.modes || []).map(function (m) {
        var x = v(states, m.id);
        return x == null ? null : { icon: 'mdi:map-marker-distance', iconTone: 'accent', label: m.label, value: fmtN(x) + ' km' };
      }).filter(Boolean);
      /* No per-mode sensors: the band „37–80 km“ (min_km/max_km attributes) stands in. */
      if (!rows.length && M.band && ok(states[M.band])) {
        var ba = states[M.band].attributes || {}, lo = num(ba.min_km), hi = num(ba.max_km);
        rows.push({ icon: 'mdi:map-marker-distance', iconTone: 'accent', label: 'Reichweite',
          value: lo != null && hi != null ? (lo === hi ? fmtN(lo) : fmtN(lo) + '–' + fmtN(hi)) + ' km' : String(states[M.band].state) });
      }
      /* Active assist modes (codes or names) as the last row. */
      var am = t(states, M.modesActive);
      // The modes as the row's second line: as a value they cut the title to „Unterstütz…“ (review 2, DH-20).
      if (am) rows.push({ icon: 'mdi:bike-fast', iconTone: DIM, label: 'Unterstützungsmodi', sub: am.split(/\s*,\s*/).filter(Boolean).map(modeName).join(', ') });
      return rows.length ? UI.group(rows, 'Reichweite je Modus') : '';
    }
    if (name === 'last_s') {
      /* Popup v3 (maintainer review 31.10.2026): the last ride in one row – distance, duration, date – only when the
         integration reports them (Bosch eBike: last_ride_distance, last_ride_duration, last_ride_date). */
      var dS = t(states, M.lastDate), ldS = v(states, M.lastDist), durS = v(states, M.lastDur);
      var durU = M.lastDur && states[M.lastDur] ? String((states[M.lastDur].attributes || {}).unit_of_measurement || 'min') : 'min';
      if (durS != null) durS = durU === 'h' ? durS * 60 : durU === 's' ? durS / 60 : durS;
      if (ldS == null && durS == null) return '';
      var dayS = null;
      if (dS) { var tS = toDate(dS); dayS = tS ? tS.toLocaleDateString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: window.casoraTimeZone() }) : dS; }
      return UI.group([{ icon: 'mdi:bike', iconTone: 'accent', label: t(states, M.lastTitle) || 'Fahrt',
        sub: [durS != null ? (durS >= 60 ? Math.floor(durS / 60) + ' Std. ' + Math.round(durS % 60) + ' Min.' : fmtN(Math.round(durS)) + ' Min.') : null, dayS].filter(Boolean).join(' · ') || null,
        value: ldS != null ? fmtN(ldS, 1) + ' km' : '' }], 'Letzte Fahrt');
    }
    if (name === 'last') {
      var d = t(states, M.lastDate), ld = v(states, M.lastDist);
      if (!d && ld == null) return '';
      var rows2 = [
        { icon: 'mdi:bike', iconTone: 'accent', label: t(states, M.lastTitle) || 'Fahrt', sub: d, value: ld != null ? fmtN(ld, 1) + ' km' : '' },
      ];
      var dur = v(states, M.lastDur), avg = v(states, M.lastAvg), up = v(states, M.lastUp), mx = v(states, M.lastMax);
      if (dur != null) rows2.push({ icon: 'mdi:timer-outline', iconTone: DIM, label: 'Fahrzeit', value: fmtN(Math.round(dur)) + ' Min.' });
      if (avg != null) rows2.push({ icon: 'mdi:speedometer', iconTone: DIM, label: 'Ø Tempo', sub: mx != null ? 'max. ' + fmtN(mx, 1) + ' km/h' : null, value: fmtN(avg, 1) + ' km/h' });
      if (up != null) rows2.push({ icon: 'mdi:elevation-rise', iconTone: DIM, label: 'Höhenmeter', value: fmtN(up) + ' m' });
      var pw = v(states, M.lastPower), cad = v(states, M.lastCad);
      if (pw != null) rows2.push({ icon: 'mdi:arm-flex-outline', iconTone: DIM, label: 'Eigene Leistung', sub: cad != null ? 'Trittfrequenz ' + fmtN(cad) + ' U/min' : null, value: fmtN(pw) + ' W' });
      var wh = v(states, M.lastWh);
      if (wh != null) rows2.push({ icon: 'mdi:battery-arrow-down-outline', iconTone: DIM, label: 'Akku verbraucht', value: fmtN(wh, 1) + ' Wh' });
      return UI.group(rows2, 'Letzte Fahrt');
    }
    if (name === 'total') {
      var rows3 = [];
      var n = v(states, M.rides), dist = r.dist, h = v(states, M.hours);
      if (n != null) rows3.push({ icon: 'mdi:counter', iconTone: 'accent', label: 'Fahrten', sub: dist != null ? fmtN(Math.round(dist)) + ' km aufgezeichnet' : null, value: fmtN(n) });
      else if (dist != null && r.km != null) rows3.push({ icon: 'mdi:map-marker-distance', iconTone: 'accent', label: 'Distanz gesamt', value: fmtN(Math.round(dist)) + ' km' });
      if (h != null) rows3.push({ icon: 'mdi:clock-outline', iconTone: DIM, label: 'Fahrzeit gesamt', value: fmtN(Math.round(h)) + ' Std.' });
      var el = v(states, M.up); if (el != null) rows3.push({ icon: 'mdi:elevation-rise', iconTone: DIM, label: 'Höhenmeter gesamt', value: fmtN(el) + ' m' });
      var sp = v(states, M.speed); if (sp != null) rows3.push({ icon: 'mdi:speedometer', iconTone: DIM, label: 'Ø Tempo', value: fmtN(sp, 1) + ' km/h' });
      var kc = v(states, M.kcal); if (kc != null) rows3.push({ icon: 'mdi:fire', iconTone: DIM, label: 'Kalorien', value: fmtN(kc) + ' kcal' });
      return rows3.length ? UI.group(rows3, 'Gesamt') : '';
    }
    if (name === 'battery') {
      var rows4 = [];
      /* Battery values of the integration: range, charge cycles, health, energy.
         Soft: the ranges sit under „Reichweite je Modus“. */
      var rNow = SF ? null : v(states, M.rangeNow);
      if (rNow != null) rows4.push({ icon: 'mdi:map-marker-distance', iconTone: 'accent', label: 'Reichweite jetzt', value: '≈ ' + fmtN(rNow) + ' km' });
      var cap = v(states, M.capacity);
      var cyc = v(states, M.cycles); if (cyc != null) rows4.push({ icon: 'mdi:battery-sync-outline', iconTone: 'accent', label: 'Ladezyklen', sub: cap ? 'PowerTube ' + fmtN(cap) + ' Wh' : null, value: fmtN(cyc, 1) });
      else if (cap) rows4.push({ icon: 'mdi:battery-high', iconTone: 'accent', label: 'Akkukapazität', value: fmtN(cap) + ' Wh' });
      var soh = v(states, M.soh); if (soh != null) rows4.push({ icon: 'mdi:battery-heart-variant', iconTone: soh < 80 ? 'warn' : 'good', label: 'Akku-Gesundheit', value: fmtN(soh) + ' %' });
      var life = v(states, M.lifetime); if (life != null) rows4.push({ icon: 'mdi:lightning-bolt', iconTone: DIM, label: 'Energie gesamt', value: fmtN(life / 1000, 1) + ' kWh' });
      var y = v(states, M.charged365); if (y != null) rows4.push({ icon: 'mdi:ev-station', iconTone: DIM, label: 'Geladen (12 Monate)', value: fmtN(y / 1000, 2) + ' kWh' });
      else { var yt = v(states, M.chargedTotal); if (yt != null) rows4.push({ icon: 'mdi:ev-station', iconTone: DIM, label: 'Geladen gesamt', value: fmtN(yt, 2) + ' kWh' }); }
      if (SF) return rows4.length ? UI.group(rows4, 'Akku') : '';
      if (r.rangeFull != null) rows4.push({ icon: 'mdi:map-marker-distance', iconTone: DIM, label: 'Reichweite voller Akku', value: '≈ ' + fmtN(r.rangeFull) + ' km' });
      return rows4.length ? UI.group(rows4, 'Akku') : '';
    }
    if (name === 'ai' || name === 'ai_tips') {
      if (name === 'ai_tips' && !SF) return '';
      /* Bike check (AI, only by button, service casora.ebike_check) */
      var ready = aiReady(states);
      var a = B.ki(states) || {}, T = UI.tokens;
      if (!ready && !a.fazit) return '';
      var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
      var ic = function (nm, px, col) { return '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 ' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;"><ha-icon icon="' + esc(nm) + '" style="--mdc-icon-size:' + esc(px) + 'px;width:' + esc(px) + 'px;height:' + esc(px) + 'px;display:flex;align-items:center;justify-content:center;line-height:0;color:' + esc(col) + ';"></ha-icon></span>'; };
      var Z = { gut: ['Alles im grünen Bereich', 'var(--casora-popup-ui-good, #30D158)', 'mdi:check-circle'], beobachten: ['Beobachten', 'var(--casora-popup-ui-warn, #FF9F0A)', 'mdi:eye-outline'], handeln: ['Handeln', 'var(--casora-color-red-text, var(--casora-popup-ui-bad, #FF453A))', 'mdi:alert'] };
      var li = function (arr, col) { return '<ul style="margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + esc(col) + ';white-space:normal;">' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; };
      var running = a.status === 'running', has = !!a.fazit, z = Z[a.zustand], body;
      /* Soft (declutter): only the verdict is visible, points and tips under „Mehr“ (ai_tips). */
      if (SF && name === 'ai_tips') {
        if (running || !has || !((a.punkte || []).length || (a.tipps || []).length)) return '';
        return '<div style="font-family:' + T.font + ';text-align:left;">' + window._casoraHH.label('Rad-Check im Detail')
          + '<div style="background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));border-radius:var(--casora-popup-row-radius, 24px);padding:6px 18px 16px;">'
          + ((a.punkte || []).length ? li(a.punkte, T.ink2) : '')
          + ((a.tipps || []).length ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:14px 0 0;">Tipps</div>' + li(a.tipps, T.ink) : '')
          + '</div></div>';
      }
      if (SF) a = Object.assign({}, a, { punkte: [], tipps: [] });
      if (running) body = '<div style="font-size:15px;color:' + T.ink + ';">' + esc(window._casoraAiWait ? window._casoraAiWait('Claude prüft das Rad …', 'sensor.casora_ebike_ki') : 'Claude prüft das Rad …') + '</div>';
      else if (has) body = (z ? '<div style="display:flex;align-items:center;gap:8px;">' + ic(z[2], 20, z[1]) + '<span style="font-size:var(--casora-fs16,16px);font-weight:600;color:' + esc(z[1]) + ';">' + esc(z[0]) + '</span></div>' : '')
        + '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink + ';margin-top:8px;white-space:normal;">' + esc(a.fazit) + '</div>'
        + ((a.punkte || []).length ? li(a.punkte, T.ink2) : '')
        + ((a.tipps || []).length ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:12px 0 0;">Tipps</div>' + li(a.tipps, T.ink) : '');
      else body = '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink2 + ';white-space:normal;">Claude prüft Service, Verschleißteile nach Kilometern und die Akku-Pflege passend zur Jahreszeit.</div>';
      var ago = function (ts) { var q = Date.parse(ts); if (isNaN(q)) return ''; var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - q) : Math.max(0, Math.round((Date.now() - q) / 60000))); return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.'; };
      var svc = ' data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_ebike_check', { entities: B.ids(states, entity) }))) + '"';
      /* Blueprint v2: the shared AI card (✦ heading, verdict, text, time, „Neu prüfen“ – main action in the device colour). */
      if (SF && UI.kiCard) {
        var kc = UI.kiCard({ title: 'Rad-Check', body: body, foot: has && !running && a.erstellt ? 'KI-Einschätzung · ' + ago(a.erstellt) : null,
          btnText: running || !ready ? '' : (has ? 'Neu prüfen' : 'Jetzt prüfen'), btnSvc: svc, primary: !has });
        if (kc) return kc;
      }
      var btn = running || !ready ? '' : '<span' + svc + ' style="display:inline-flex;cursor:pointer;font-size:14px;font-weight:600;padding:9px 14px;border-radius:999px;margin-top:11px;'
      // 44 px hit area: invisible border (3 px, fill only inside), position unchanged.
      + 'border:3px solid transparent;background-clip:padding-box;margin-bottom:-3px;'
        + (has ? 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));' : 'color:#000;background:var(--casora-color-teal, #00C3D0);') + '">' + (has ? 'Neu prüfen' : 'Jetzt prüfen') + '</span>';
      return '<div style="font-family:' + T.font + ';text-align:left;">'
        + '<div style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:16px 18px;'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);">'
        + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 0 10px;display:flex;align-items:center;gap:6px;">'
        + ic('mdi:creation', 16, 'var(--casora-color-teal, #00C3D0)') + '<span style="flex:1 1 auto;text-align:left;">Rad-Check</span></div>'
        + body + (has && !running && a.erstellt ? '<div style="font-size:12px;color:' + T.ink3 + ';margin-top:10px;">KI-Einschätzung · ' + esc(ago(a.erstellt)) + '</div>' : '')
        + btn + '</div></div>';
    }
    if (name === 'service') {
      var rows5 = [];
      var daysTxt = r.dueDays != null ? (r.dueDays <= 0 ? 'seit ' + fmtN(Math.round(-r.dueDays)) + ' Tagen fällig' : 'in ' + fmtN(Math.round(r.dueDays)) + ' Tagen') : null;
      /* Next service: date (sub: days), without a date the days themselves; nothing known → no row. */
      if (r.dueDate || daysTxt) {
        rows5.push({ icon: 'mdi:wrench-clock', iconTone: r.serviceDue ? 'warn' : 'accent', label: 'Nächster Service',
          sub: r.dueDate ? daysTxt : null,
          value: r.dueDate ? r.dueDate.toLocaleDateString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: window.casoraTimeZone() }) : (r.dueDays <= 0 ? 'Fällig' : daysTxt),
          valueTone: r.serviceDue ? 'warn' : null });
      }
      if (r.dueKm != null) rows5.push({ icon: 'mdi:road-variant', iconTone: r.dueKm <= 0 ? 'warn' : DIM, label: 'Service nach Strecke', value: r.dueKm <= 0 ? 'Fällig' : 'in ' + fmtN(Math.round(r.dueKm)) + ' km', valueTone: r.dueKm <= 0 ? 'warn' : null });
      if (r.maint != null && r.maint > 0) rows5.push({ icon: 'mdi:tools', iconTone: 'warn', label: 'Wartung', value: fmtN(r.maint) + ' fällig', valueTone: 'warn' });
      var mh = SF ? null : v(states, M.motorH), ah = v(states, M.assistH);
      if (mh != null) rows5.push({ icon: 'mdi:engine-outline', iconTone: DIM, label: 'Motorstunden', sub: ah != null ? 'davon ' + fmtN(ah) + ' Std. mit Unterstützung' : null, value: fmtN(mh) + ' Std.' });
      var su = M.swUpdate && states[M.swUpdate];
      if (su && su.state === 'on') rows5.push({ icon: 'mdi:update', iconTone: 'accent', label: 'Software-Update', value: 'Verfügbar' });
      var th = M.theft && states[M.theft];
      if (th && ok(th)) rows5.push({ icon: th.state === 'on' ? 'mdi:shield-alert-outline' : 'mdi:shield-check-outline', iconTone: th.state === 'on' ? 'bad' : 'good', label: 'Diebstahl', value: th.state === 'on' ? 'Gemeldet' : 'Nicht gemeldet', valueTone: th.state === 'on' ? 'bad' : null });
      var loc = M.location && states[M.location];
      if (loc && ok(loc)) rows5.push({ icon: 'mdi:map-marker-outline', iconTone: DIM, label: 'Zuletzt gesehen', value: loc.state === 'home' ? 'Zuhause' : loc.state === 'not_home' ? 'Unterwegs' : String(loc.state) });
      return rows5.length ? UI.group(rows5, 'Service & Sicherheit') : '';
    }
    if (name === 'motor') {
      var mh2 = v(states, M.motorH), ah2 = v(states, M.assistH); if (mh2 == null) return '';
      return UI.group([{ icon: 'mdi:engine-outline', iconTone: DIM, label: 'Motorstunden', sub: ah2 != null ? 'davon ' + fmtN(ah2) + ' Std. mit Unterstützung' : null, value: fmtN(mh2) + ' Std.' }], 'Motor');
    }
    return '';
  };

  B.popup = function (entity, variables, states) {
    var UI = window._casoraUI;
    states = states || {};
    var F = B.find(states, entity);
    /* Anchor: the tile's entity when it belongs to the bike, else the bike's own anchor; without
       any bike some entity, so the popup still opens and the head says where the values come from. */
    var eid0 = entity && entity.entity_id, G = B.bridge(states, entity);
    /* A bridge entity on the tile stays the anchor, so the popup keeps that bridge (dual bridge, two bikes). */
    var own = eid0 && ((F.bike && F.bike.ids.indexOf(eid0) >= 0) || (G && G.ids.indexOf(eid0) >= 0)) ? eid0 : null;
    var anchor = own || F.anchor || (entity && entity.entity_id && states[entity.entity_id] ? entity.entity_id : null) || Object.keys(states)[0] || null;
    if (!UI || !anchor) return { type: 'vertical-stack', cards: [] };
    entity = { entity_id: anchor };
    var watch = B.ids(states, entity).concat(B.kiSensors(states), G ? G.ids : []);
    var sec = function (n) { return '[[[ return window._casoraBike ? window._casoraBike.sec(' + JSON.stringify(n) + ', states, entity) : ""; ]]]'; };
    /* Soft (declutter 01.10.2026): head with the battery, left range per mode, right service and the
       verdict of the bike check; last ride, totals, battery details, check tips and motor hours under „Mehr“. */
    var HH = window._casoraHH;
    if (HH && HH.on() && HH.layout) {
      var fb = { hero: sec('hero'), range: sec('range'), service: sec('service') };
      /* Popup v3 „Bühne“: the head becomes the battery stage (Soft, no localStorage casora_popup_variant other than 'v3'). */
      var v3B = !!(UI.stage && UI.soft && UI.soft()) && (function () { try { var vv = localStorage.getItem('casora_popup_variant'); return !vv || vv === 'v3'; } catch (e) { return true; } })();
      if (v3B) { delete fb.hero; fb.stage = sec('stage'); fb.last_s = sec('last_s'); }
      if (G) fb.live = sec('live');
      if (B.hasAi(states)) fb.ai = sec('ai');
      fb.more = HH.moreCard(watch, 'const B = window._casoraBike, H = window._casoraHH;\n'
        + 'return B && H ? H.more("ebike", ["last", "total", "battery", "ai_tips", "motor"].map(function (n) { return B.sec(n, states, entity); })) : "";', entity.entity_id);
      return HH.layout({ entity: entity.entity_id, watch: watch, fields: fb, top: v3B ? [] : undefined, stage: v3B ? 'stage' : null,
        left: G ? ['live', 'range'] : ['range'], right: v3B ? ['service', 'last_s', 'ai'] : ['service', 'ai', 'more'], settings: entity.entity_id });
    }
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }', 'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
    ].join('\n');
    var makeCol = function (keys) {
      return window._casoraColumn(keys, { entity: entity.entity_id, watch: watch, field: sec, style: function () { return [{ 'justify-self': 'stretch' }]; } });
    };
    return {
      type: 'custom:button-card', entity: entity.entity_id, triggers_update: watch,
      card_mod: { style: wrapperStyle + '\nha-card.disabled { pointer-events: auto !important; }' },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: "hero hero" "left right" !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: 20px !important; } }',
      tap_action: { action: 'none' }, show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': '"hero" "left" "right"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }, { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: { hero: [{ 'justify-self': 'stretch' }], left: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }], right: [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }] },
      },
      custom_fields: (function () { var r0 = (B.hasAi(states) ? ['ai'] : []).concat(G ? ['live'] : [], ['service', 'battery']);
        var sp = window._casoraSplit ? window._casoraSplit('ebike', ['range', 'last', 'total'], r0, { leftMovable: ['total'] }) : { left: ['range', 'last', 'total'], right: r0 };
        return { hero: sec('hero'), left: { card: makeCol(sp.left) }, right: { card: makeCol(sp.right) } }; })(),
    };
  };
})();


// ── Update-Popup: System, Verlauf, Übersprungen, KI-Zusammenfassung (25.09.2026) ──
// Template casora_popup_updates ruft nur window._casoraUpdX.ov/sys/hist/skip auf.
// ov: Zusatz für die Unterzeile der Statuskarte (KI-Fazit bzw. letztes Update).
// sys: Versionen Core/OS/Supervisor/HACS/Casora + Backup-Zeile.
// hist: letzte 5 Updates aus dem Recorder (30 Tage), Ergebnis 10 Min. gemerkt.
// skip: übersprungene Versionen, auf-/zuklappbar (Klappen über den KI-Check-Listener, .hua + data-id).
(function () {
  if (window._casoraUpdX) return;
  var X = window._casoraUpdX = {};
  var H = window._casoraUpdHist5 = window._casoraUpdHist5 || {};
  var OPEN = window._casoraUpdAiOpen = window._casoraUpdAiOpen || {};
  var AI = 'sensor.casora_update_ki_analyse';
  var INK = 'var(--casora-popup-tiles-text-primary, #fff)';
  var INK3 = 'var(--casora-popup-ui-tertiary, rgba(255,255,255,0.42))';
  var RED = 'var(--casora-popup-ui-bad, #FF453A)', ORG = 'var(--casora-popup-ui-warn, #FF9F0A)';
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var agoMs = function (t) {
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.'
      : (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) === 1 ? 'gestern' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' Tagen';
  };
  var nameOf = function (states, id) {
    var e = states[id]; if (!e) return id.replace(/^update\./, '');
    return String(e.attributes.title || (window.casoraEntityName ? window.casoraEntityName.of(null, id, e.attributes.friendly_name) : e.attributes.friendly_name) || id).replace(/\s+(Update|Firmware|Software-Aktualisierung)$/i, '').trim() || id;
  };
  var deep = function (root, sel, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll(sel).forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, sel, out); });
    return out;
  };
  var paint = function (sel, fn) {
    var ha = document.querySelector('home-assistant');
    deep(ha && ha.shadowRoot, sel).forEach(function (n) { n.innerHTML = (window.casoraTr || function (x) { return x; })(fn()); });
  };

  // ── Verlauf laden (gemeinsam für hist und ov) ──
  var load = function (states, hass) {
    if ((H.ts && Date.now() - H.ts < 600000) || H.busy || !hass || !hass.callWS) return;
    var ids = Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0; });
    H.busy = true;
    hass.callWS({
      type: 'history/history_during_period',
      start_time: new Date(Date.now() - 30 * 86400000).toISOString(),
      entity_ids: ids, include_start_time_state: true,
      significant_changes_only: false, minimal_response: false, no_attributes: false,
    }).then(function (res) {
      var list = [];
      Object.keys(res || {}).forEach(function (id) {
        // Nur echte Versionswechsel; Geräte, die zwischen Version und leer pendeln, zählen je Version einmal.
        var prev = null, seen = {};
        (res[id] || []).forEach(function (r) {
          if (r.s === 'unavailable' || r.s === 'unknown') return;
          var v = r.a && r.a.installed_version != null ? String(r.a.installed_version).trim() : '';
          if (!v || v === 'unknown' || v === 'None' || /^-/.test(v) || /^0*1?$/.test(v) && Number(v) <= 0) return;
          if (prev != null && v !== prev && !seen[v]) list.push({ id: id, from: prev, to: v, t: (r.lu || r.lc || 0) * 1000 });
          seen[v] = true; prev = v;
        });
      });
      list.sort(function (a, b) { return b.t - a.t; });
      H.list = list; H.err = false;
    }).catch(function () { H.err = true; }).then(function () {
      H.busy = false; H.ts = Date.now();
      var st = (document.querySelector('home-assistant') || {}).hass;
      st = st ? st.states : states;
      paint('.hu-hist5', function () { return histRows(st, H._h); });
      paint('.hu-ovlast', function () { return lastLine(st); });
      if (window._casoraBrandSweep) [100, 800].forEach(function (t) { setTimeout(window._casoraBrandSweep, t); });
    });
  };

  // ── KI-Fazit bzw. letztes Update für die Statuskarte ──
  var lastLine = function (states) {
    var u = H.list && H.list[0];
    // The update's name stays as written (V24): only „Zuletzt … gestern“ around it is translated.
    return u ? 'Zuletzt <span data-no-i18n>' + esc(nameOf(states, u.id)) + '</span> ' + esc(agoMs(u.t)) : '';
  };
  X.ov = function (states, hass, pend) {
    pend = pend || Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0 && states[id].state === 'on'; });
    if (!pend.length || (window._casoraUpdAiOff && window._casoraUpdAiOff(states))) {
      load(states, hass);
      return '<span class="hu-ovlast">' + lastLine(states) + '</span>';
    }
    var list = (states[AI] && states[AI].attributes && states[AI].attributes.analysen) || [];
    var c = { breaking: 0, action: 0, info: 0, running: 0, open: 0 };
    pend.forEach(function (id) {
      var e = states[id], it = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].id === id && String(list[i].to) === String(e.attributes.latest_version)) { it = list[i]; break; }
      }
      if (!it || it.status === 'error') c.open++;
      else if (it.status === 'running') c.running++;
      else if (it.level === 'breaking' && !it.ack) c.breaking++;
      else if (it.level === 'action' && !it.ack) c.action++;
      else c.info++;
    });
    var n = pend.length;
    if (c.breaking) return '<span style="color:' + RED + ';">KI: ' + esc(c.breaking === 1 ? '1 Breaking Change' : c.breaking + ' Breaking Changes') + ' · erst lesen</span>';
    if (c.action) return '<span style="color:' + ORG + ';">KI: ' + esc(c.action === 1 ? '1 Update braucht' : c.action + ' Updates brauchen') + ' Aufmerksamkeit</span>';
    if (c.running) return 'KI prüft noch …';
    if (c.open) return c.info ? 'KI: ' + c.info + ' von ' + n + ' geprüft' : 'KI-Check steht noch aus';
    return 'KI: ' + (n === 1 ? 'unkritisch' : 'alle unkritisch') + ' · Installieren empfohlen';
  };

  // ── System ──
  var SYS_EXTRA = [['update.hacs_update', 'Marketplace'], ['update.casora_update', 'Casora']];
  var fmtNext = function (ts) {
    var t = Date.parse(ts); if (isNaN(t)) return null;
    var d = new Date(t), w = window.casoraWall(t);
    var dd = Math.round((window.casoraDayStart(t) - window.casoraDayStart(Date.now())) / 86400000);
    var hm = String(w.hour).padStart(2, '0') + ':' + String(w.minute).padStart(2, '0');
    return (dd === 0 ? 'heute' : dd === 1 ? 'morgen' : d.toLocaleDateString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: window.casoraTimeZone() })) + ' ' + hm;
  };
  // 26.09.2026: Verlauf so lang wie System (gleich hohe Spalten).
  var sysRowsN = function (states, C) {
    C = C || {};
    var ok = function (id) { var s = states[id]; return s && s.state && s.state !== 'unknown' && s.state !== 'unavailable'; };
    return (C.system || []).concat(SYS_EXTRA).filter(function (sy) { return states[sy[0]]; }).length
      + (ok(C.backupLast) || ok(C.backupNext) ? 1 : 0);
  };
  X.sys = function (states, h) {
    var UI = h.UI, C = h.C || {}, rows = [];
    (C.system || []).concat(SYS_EXTRA).forEach(function (sy) {
      var e = states[sy[0]]; if (!e) return;
      var a = e.attributes, pending = e.state === 'on';
      rows.push({ entity: sy[0], iconTone: 'rgba(0,0,0,0)', image: h.logoOf ? h.logoOf(sy[0]) : null, logo: true, label: sy[1],
        value: a.installed_version || '—',
        sub: pending ? 'Update auf ' + a.latest_version : (a.auto_update ? 'Aktuell · automatisch' : 'Aktuell'),
        valueTone: pending ? 'warn' : null });
    });
    var b = X.backupRow(states, h);
    if (b) rows.push(b);
    return h.headOut('System') + UI.group(rows, null, null, { labelInside: true });
  };
  // Backup: letzter Erfolg, nächster Termin, Warnung bei Fehlschlag oder > 26 Std. Also the System popup's backup row
  // (57-system.js); row.tone: 'bad' failed, 'warn' older than a day or overdue, 'good' otherwise. null without backups.
  X.backupRow = function (states, h) {
    var C = (h && h.C) || {};
    var ok = function (id) { var s = states[id]; return s && s.state && s.state !== 'unknown' && s.state !== 'unavailable' ? s.state : null; };
    var last = ok(C.backupLast), tried = ok(window.casoraDevice && window.casoraDevice.keyAny(h && h.hass ? h.hass : h, 'last_attempted_automatic_backup', 'sensor')), next = ok(C.backupNext);
    var bs = ok(C.backupState);
    if (!last && !next) return null;
    var tl = Date.parse(last), tt = Date.parse(tried);
    var failed = !isNaN(tt) && (isNaN(tl) || tt - tl > 120000);
    var old = !isNaN(tl) && Date.now() - tl > 26 * 3600000;
    var val = bs && bs !== 'idle' ? 'Läuft' : !isNaN(tl) ? agoMs(tl) : '—';
    // Termin in der Vergangenheit: nicht als „Nächstes …“ zeigen, sondern als überfällig.
    var tn = Date.parse(next), due = !isNaN(tn) && tn < Date.now() - 10 * 60000;
    var nx = due ? null : fmtNext(next);
    return { entity: C.backupLast, icon: 'mdi:backup-restore', iconTone: 'rgba(0,0,0,0)', label: 'Backup',
      value: val, valueTone: failed ? 'bad' : old ? 'warn' : null,
      sub: failed ? 'Letzter Versuch fehlgeschlagen' : due ? 'Nächstes Backup überfällig' : nx ? 'Nächstes ' + nx : (old ? 'Älter als ein Tag' : 'Automatisch'),
      tone: failed ? 'bad' : old || due ? 'warn' : 'good' };
  };

  // ── Zuletzt aktualisiert ──
  var histRows = function (states, h) {
    var UI = window._casoraUI; if (!UI || !h) return '';
    if (!H.list) return UI.group([{ icon: 'clock', iconTone: 'rgba(0,0,0,0)', label: H.err ? 'Verlauf nicht verfügbar' : 'Wird geladen …' }], null, null, { labelInside: true });
    if (!H.list.length) return UI.group([{ icon: 'clock', iconTone: 'rgba(0,0,0,0)', label: 'Keine Updates in 30 Tagen' }], null, null, { labelInside: true });
    return UI.group(H.list.slice(0, Math.max(5, sysRowsN(states, h.C))).map(function (u) {
      return { entity: states[u.id] ? u.id : undefined, iconTone: 'rgba(0,0,0,0)', image: h.logoOf ? h.logoOf(u.id) : null, logo: true,
        label: nameOf(states, u.id), sub: (u.from ? u.from + ' → ' : '') + u.to, value: agoMs(u.t) };
    }), null, null, { labelInside: true });
  };
  X.hist = function (states, hass, h) {
    H._h = h;
    load(states, hass);
    return h.headOut('Zuletzt aktualisiert') + '<div class="hu-hist5">' + histRows(states, h) + '</div>';
  };

  // ── Verfügbare Updates (live statt nur beim Öffnen gebaut, 25.09.2026) ──
  // Überspringen/Wieder anzeigen wirkt sofort; Zeilen wie im Template (Aktion live über actionLive).
  var TEAL = 'var(--casora-color-teal, #00C3D0)';
  X.RULES = [
    /* Laufend (04.10.2026): war fast unsichtbar (Füllfarbe) – jetzt Zweitfarbe mit kleinem Kreis (busy, casora-core .hui-busy). */
    { attr: 'in_progress', text: 'Wird aktualisiert', busy: true, color: 'var(--casora-soft-sub, var(--casora-popup-tiles-text-secondary, rgba(255,255,255,0.56)))' },
    { attr: 'state', eq: 'off', and: [{ attr: 'skipped_version' }], text: 'Übersprungen', icon: 'mdi:skip-next', color: INK3 },
    /* Restart owed: casoraNeedsRestart (HACS' text in release_summary or a Marketplace repair issue, HA 2026.11). */
    { attr: 'state', eq: 'off', and: [{ restart: true }], text: 'Neustart erforderlich', icon: 'mdi:restart', color: ORG },
    { attr: 'state', eq: 'off', text: 'Installiert', icon: 'mdi:check', color: 'var(--casora-popup-ui-good, #30D158)' },
  ];
  // Symbol rechts startet das Update (mit Rückfrage „Starten“), ein Tipp auf die Zeile öffnet die Details.
  // Nur wenn die Integration installieren kann (UpdateEntityFeature.INSTALL) und gerade nichts läuft.
  var installOf = function (states, id) {
    var st = states[id], a = (st && st.attributes) || {};
    if (!st || a.in_progress || !(Number(a.supported_features || 0) & 1)) return null;
    var D = window._casoraUpdDetail;
    var spec = D && D.installSpec ? D.installSpec(id, st) : { domain: 'update', service: 'install', data: {}, target: { entity_id: id } };
    return Object.assign({}, spec, { done: 'Update gestartet' });
  };
  X.installOf = installOf;
  // Kind of an update by the integration that owns its entity (hass.entities[id].platform): Home Assistant itself
  // (Supervisor: Core, OS, Supervisor, add-ons), the Marketplace (HACS on older HA), everything else is a device or a
  // device's software (firmware, a router's network app, ...). Owner, 05.11.2026.
  X.KINDS = [['ha', 'Home Assistant'], ['mp', 'Marketplace'], ['dev', 'Geräte']];
  X.kindOf = function (id, hass) {
    var e = hass && hass.entities && hass.entities[id], p = e && e.platform;
    return p === 'hassio' ? 'ha' : p === 'marketplace' || p === 'hacs' ? 'mp' : 'dev';
  };
  // Updates on offer, sorted: every update entity that is on, also one installing right now, so the Updates badge
  // (#167) counts what the popup counts ("4 Updates verfügbar, 1 wird installiert"); nothing at 0. The id is checked before the state is read: through button-card's state proxy every read
  // subscribes the card, and reading all states made the badge watch the whole house.
  X.pending = function (states) {
    states = states || {};
    return Object.keys(states).filter(function (id) {
      if (id.indexOf('update.') !== 0) return false;
      var e = states[id];
      return !!e && e.state === 'on';
    }).sort();
  };
  // ids (already sorted) → [{ key, label, ids }] in the order of X.KINDS, empty kinds left out; the order inside a kind
  // stays. label is null when only one kind has entries (no headings then).
  X.groups = function (ids, hass) {
    hass = hass || (function () { var ha = document.querySelector('home-assistant'); return (ha && ha.hass) || null; })();
    var by = {};
    ids.forEach(function (id) { var k = X.kindOf(id, hass); (by[k] = by[k] || []).push(id); });
    var out = X.KINDS.filter(function (k) { return by[k[0]]; }).map(function (k) { return { key: k[0], label: k[1], ids: by[k[0]] }; });
    if (out.length < 2) out.forEach(function (g) { g.label = null; });
    return out;
  };
  // Rows grouped like X.groups: each kind its own UI.group with its heading (count g.n, else its rows), a gap between
  // them. mk(ids) → rows, wrap(html, rows) for the soft look's tint. first: heading of the first group without a label.
  X.groupedHtml = function (UI, groups, mk, first, wrap) {
    wrap = wrap || function (x) { return x; };
    return groups.map(function (g, i) {
      var rows = mk(g.ids);
      return (i ? '<div style="height:var(--casora-popup-sec-gap, 22px)"></div>' : '')
        + wrap(UI.group(rows, g.label ? g.label + ' · ' + (g.n || g.ids.length) : (i ? null : first || null)), rows);
    }).join('');
  };
  X.list = function (states, h) {
    var UI = h.UI;
    var ids = Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0 && states[id].state === 'on'; })
      .sort(function (a, b) {
        var x = states[a].attributes.friendly_name || a, y = states[b].attributes.friendly_name || b;
        return x.localeCompare(y);
      });
    if (window._casoraUpdAiSweep) window._casoraUpdAiSweep();
    /* 1.0.5: Nichts mehr offen, aber ein Neustart steht aus – die Liste zeigt die Neustart-Zeilen
       (Kopf darüber heißt dann „Wartet auf Neustart“ mit „Jetzt neu starten“). */
    if (!ids.length) {
      var rr = X.restartRows(states, h);
      return rr.length ? UI.group(rr, null) : UI.group([{ icon: 'mdi:check', iconTone: 'rgba(0,0,0,0)', label: 'Keine Updates offen' }], null);
    }
    /* Weich (E3): nur Name, neue Version und KI-Urteil als Punkt (08-weich-kompakt.js). */
    var groups = X.groups(ids, h.hass);
    if (UI.soft && UI.soft() && window._casoraSoftUpd) {
      var SU = window._casoraSoftUpd;
      return X.groupedHtml(UI, groups, function (g) { return SU.rows(states, g); }, null, SU.tint);
    }
    return X.groupedHtml(UI, groups, function (g) { return g.map(function (id) {
      var e = states[id], a = e.attributes || {};
      var ver = (a.installed_version && a.latest_version && a.installed_version !== a.latest_version)
        ? a.installed_version + ' → ' + a.latest_version : (a.installed_version || a.latest_version || null);
      // release_summary ist Markdown/HTML (je nach Integration): erste Textzeile ohne
      // Auszeichnung (#, **, `, [Text](Link), Listenpunkt), gekürzt.
      // Erst Entities auflösen, dann Tags entfernen – sonst würde aus &lt;img …&gt; echtes Markup.
      var sum = String(a.release_summary || '').replace(/&(amp|lt|gt|quot);/g, function (m, x) { return { amp: '&', lt: '<', gt: '>', quot: '"' }[x]; })
        .replace(/<[^>]+>/g, '').split('\n').map(function (l) {
        return l.replace(/^\s*(#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s*)/, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/\*\*|__|`/g, '').trim();
      }).filter(Boolean)[0];
      if (sum && sum.length > 90) sum = sum.slice(0, 88).replace(/\s+\S*$/, '') + ' …';
      return {
        entity: id, iconTone: 'rgba(0,0,0,0)', image: h.logoOf ? h.logoOf(id) : null, logo: true,
        label: String(a.title || (window.casoraEntityName ? window.casoraEntityName.of(null, id, a.friendly_name) : a.friendly_name) || id).replace(/\s+Update$/i, ''),
        sub: [ver, sum].filter(Boolean),
        action: a.in_progress ? 'Wird aktualisiert' : 'Aktualisieren', actionTone: 'accent', actionBusy: !!a.in_progress,
        /* 1.0.5: am Handy runder Download-Knopf statt Text (casora-core .hui-actx). */
        actionIcon: 'mdi:download',
        actionLive: { rules: X.RULES, text: 'Aktualisieren', icon: 'mdi:download', color: TEAL },
        // Symbol startet das Update (Rückfrage „Starten“), Zeile öffnet die Details.
        svc: installOf(states, id), confirm: installOf(states, id) ? 'Starten' : undefined,
      };
    }); }, null);
  };

  // ── Wartet auf Neustart (live, 1.0.5) ──
  // Früher nur beim Öffnen gebaut: Wer im offenen Popup installierte, sah den Bereich erst nach
  // erneutem Öffnen. Gleiche Erkennung wie headCount im Template: aus, Kurzfassung nennt
  // „restart“, installierte = neueste Version.
  X.needsRestart = function (e) {
    if (window.casoraNeedsRestart) return window.casoraNeedsRestart(e);
    if (!e || e.state !== 'off') return false;
    var a = e.attributes || {};
    return String(a.release_summary || '').toLowerCase().indexOf('restart') !== -1
      && !!a.installed_version && a.installed_version === a.latest_version;
  };
  X.restartIds = function (states) {
    return Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0 && X.needsRestart(states[id]); })
      .sort(function (a, b) {
        var x = states[a].attributes.friendly_name || a, y = states[b].attributes.friendly_name || b;
        return x.localeCompare(y);
      });
  };
  X.restartRows = function (states, h) {
    return X.restartIds(states).map(function (id) {
      var a = states[id].attributes || {};
      return { entity: id, iconTone: 'rgba(0,0,0,0)', image: h && h.logoOf ? h.logoOf(id) : null, logo: true,
        label: String(a.title || (window.casoraEntityName ? window.casoraEntityName.of(null, id, a.friendly_name) : a.friendly_name) || id).replace(/\s+Update$/i, ''),
        sub: a.installed_version || null, value: 'Neustart erforderlich', valueTone: 'warn', valueIcon: 'mdi:restart',
        svc: { domain: 'homeassistant', service: 'restart' }, confirm: 'Neustart' };
    });
  };
  // Eigener Bereich nur, solange daneben noch Updates offen sind – sonst stehen die Zeilen in der
  // Liste selbst (X.list). Leer: '' (kein Abstand; der Bereich bringt seinen Abstand oben selbst mit).
  X.restart = function (states, h) {
    var UI = h.UI;
    var pend = Object.keys(states).some(function (id) { return id.indexOf('update.') === 0 && states[id].state === 'on'; });
    if (!pend) return '';
    var rr = X.restartRows(states, h);
    if (!rr.length) return '';
    var soft = UI.soft && UI.soft();
    return '<div style="padding-top:' + (soft ? 'var(--casora-popup-sec-gap, 22px)' : '18px') + '">'
      + (soft ? UI.group(rr, 'Wartet auf Neustart') : h.headOut('Wartet auf Neustart') + UI.group(rr, null)) + '</div>';
  };

  // ── Repairs (#379) ──
  // HA's open repair issues (window.casoraRepairs, casora-core.js) as their own group at the end of the popup's list,
  // under every group of updates, the urgent ones (critical, error) first and in red. They are listed, not counted:
  // the status, the tile and the badge speak of updates only (maintainer 15.12.2026). A row leads to HA's repairs
  // page, where the issue is fixed or ignored (ignored ones drop out here too). Empty for non-admins, like HA's own.
  var REP_WORD = { critical: 'Kritisch', error: 'Fehler' };
  X.repairRows = function (hass) {
    var R = window.casoraRepairs;
    if (!R) return [];
    return R.list(hass).map(function (i) {
      var d = String(i.issue_domain || i.domain || '');
      return {
        iconTone: 'rgba(0,0,0,0)', image: 'https://brands.home-assistant.io/_/' + encodeURIComponent(d) + '/icon.png', logo: true,
        label: i.title, labelLit: true, labelWrap: true,
        // The severity in front, in red for the urgent ones; no value column, it would squeeze the long titles.
        sub: [REP_WORD[i.severity] || null, i.source, i.when ? agoMs(i.when) : null].filter(Boolean).join(' · '),
        subTone: i.urgent ? 'bad' : null, urgent: i.urgent,
        url: '/config/repairs', tappable: true, out: true,
      };
    });
  };
  // The group's HTML ('' without repairs); gap: a spacer above it when something precedes.
  X.repairs = function (UI, hass, gap) {
    var rows = X.repairRows(hass);
    if (!rows.length) return '';
    var html = UI.group(rows, 'Reparaturen · ' + rows.length);
    if (window._casoraBrandSweep) [100, 800].forEach(function (t) { setTimeout(window._casoraBrandSweep, t); });
    return (gap ? '<div style="height:var(--casora-popup-sec-gap, 22px)"></div>' : '') + html;
  };

  // ── Übersprungen (auf-/zuklappbar, Standard zu) ──
  X.skip = function (states, h) {
    var UI = h.UI;
    var sk = Object.keys(states).filter(function (id) { return id.indexOf('update.') === 0 && states[id].attributes.skipped_version; })
      .sort(function (a, b) { return nameOf(states, a).localeCompare(nameOf(states, b)); });
    if (!sk.length) return '';
    var id = '__hu_skipped';
    var body = UI.group(sk.map(function (e) {
      return { entity: e, iconTone: 'rgba(0,0,0,0)', image: h.logoOf ? h.logoOf(e) : null, logo: true, label: nameOf(states, e),
        sub: 'Version ' + states[e].attributes.skipped_version + ' übersprungen',
        action: 'Wieder anzeigen', actionTone: 'accent',
        svc: { domain: 'update', service: 'clear_skipped', target: { entity_id: e } }, confirm: 'Anzeigen' };
    }), null, null, { labelInside: true });
    return '<style>'
      + '.hus,.hus details{display:block;width:100%;}'
      + '.hus summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:6px;padding:0 4px 8px;'
      + 'font-family:var(--primary-font-family, system-ui);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + INK + ');}'
      + '.hus summary::-webkit-details-marker{display:none;}'
      + '.hus .cnt{font-weight:500;color:' + INK3 + ';}'
      + '.hus .cv{margin-left:-2px;transition:transform .2s ease;color:' + INK3 + ';}'
      + '.hus details[open] .cv{transform:rotate(180deg);}'
      + '</style>'
      + '<div class="hua hus"><details data-id="' + esc(id) + '"' + (OPEN[id] ? ' open' : '') + '>'
      + '<summary><span>Übersprungen</span><span class="cnt">' + sk.length + '</span>'
      + '<ha-icon class="cv" icon="mdi:chevron-down" style="--mdc-icon-size:20px;"></ha-icon></summary>'
      + body + '</details></div>';
  };
})();

// ── „Jetzt nach Updates suchen“ (09.10.2026) ─────────────────────────────────
// Knopf im Updates-Popup (Casora-Look: unter der Statuszeile, sonst rechts in der Statuskarte).
// Fragt sofort alle Quellen, statt auf HAs Intervall zu warten – in dieser Reihenfolge:
//  1. Supervisor (nur HA OS/Supervised, Komponente hassio): WS supervisor/api POST /refresh_updates,
//     wie HAs „Nach Updates suchen“ unter Einstellungen › System › Updates (Core, OS, Supervisor, Apps).
//  2. HACS (nur wenn geladen): hacs/repositories/list, dann je installiertes Repo
//     hacs/repository/refresh (wie „Informationen aktualisieren“ in HACS), höchstens 4 gleichzeitig.
//     HA 2026.11+: HAs Marketplace (Nachfolger von HACS, Komponente marketplace) mit denselben Befehlen
//     unter marketplace/…, aber nur mit verbundenem GitHub-Konto (marketplace/info github_connected):
//     ohne fragt jede Auffrischung GitHub anonym (60 Anfragen/Stunde) – dann hält der Katalog die Versionen.
//  3. homeassistant.update_entity für alle update.*-Entitäten (Integrationen wie ESPHome, Casora;
//     Supervisor- und HACS-Entitäten übernehmen dabei die frischen Daten aus 1. und 2.).
// Supervisor- und HACS-Befehle verlangen Admin-Rechte: Nicht-Admins sehen den Knopf trotzdem,
// er löst bei ihnen nur 3. aus (ein normaler Dienstaufruf). Fehler einzelner Quellen werden
// geschluckt; erst wenn auch 3. ganz scheitert, heißt es „Suche fehlgeschlagen“.
// Zeitpunkt der letzten Suche je Browser (localStorage), Ergebnis 30 Min. lang sichtbar.
// dev/unit/updates_suchen.mjs, dev/qa/regress/r101_updates_suchen.mjs
(function () {
  if (window._casoraUpdCheck) return;
  var K = window._casoraUpdCheck = { busy: false, last: null, found: null, foundIds: null, err: false, HACS_PAR: 4, SETTLE: 1500 };
  var LS = 'casora.updCheck';
  try {
    var saved = JSON.parse(localStorage.getItem(LS) || 'null');
    if (saved && typeof saved.t === 'number') {
      K.last = saved.t; K.found = typeof saved.found === 'number' ? saved.found : null; K.err = !!saved.err;
      K.foundIds = Array.isArray(saved.ids) ? saved.ids.filter(function (x) { return typeof x === 'string'; }) : null;
    }
  } catch (e) { /* ohne Speicher: erst nach der ersten Suche */ }
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var tr = function (x) { return (window.casoraTr || function (y) { return y; })(x); };
  var agoMs = function (t) {
    var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.max(0, Math.round((Date.now() - t) / 60000)));
    if (m < 1) return 'gerade eben';
    if (m < 60) return 'vor ' + m + ' Min.';
    if (m < 1440) return 'vor ' + Math.round(m / 60) + ' Std.';
    var d = window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440);
    return d === 1 ? 'gestern' : 'vor ' + d + ' Tagen';
  };
  var pendingOf = function (states) {
    return Object.keys(states || {}).filter(function (id) { return id.indexOf('update.') === 0 && states[id] && states[id].state === 'on'; });
  };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var soft = function () { return typeof window._casoraSoft === 'function' && window._casoraSoft(); };

  // Was der Knopf für diesen Benutzer auslöst (ohne Aufruf, auch für den Unit-Test).
  K.plan = function (hass) {
    var comps = (hass && hass.config && hass.config.components) || [];
    var admin = !!(hass && hass.user && hass.user.is_admin);
    return {
      admin: admin,
      supervisor: admin && comps.indexOf('hassio') > -1,
      hacs: admin && (comps.indexOf('marketplace') > -1 || comps.indexOf('hacs') > -1),
      // Which store: HA's Marketplace (2026.11+) wins, HACS cannot load next to it.
      store: comps.indexOf('marketplace') > -1 ? 'marketplace' : comps.indexOf('hacs') > -1 ? 'hacs' : null,
      entities: Object.keys((hass && hass.states) || {}).filter(function (id) { return id.indexOf('update.') === 0; }).sort(),
    };
  };

  var quiet = function (p) { return Promise.resolve(p).then(function () { return true; }, function () { return false; }); };
  var supervisor = function (hass) {
    return quiet(hass.callWS({ type: 'supervisor/api', endpoint: '/refresh_updates', method: 'post', timeout: null }));
  };
  var hacs = function (hass, store) {
    var pre = store === 'marketplace' ? 'marketplace' : 'hacs';
    var ready = pre === 'marketplace'
      ? Promise.resolve(hass.callWS({ type: 'marketplace/info' })).then(function (i) {
        if (!(i && i.github_connected)) throw new Error('marketplace without GitHub');
      })
      : Promise.resolve();
    return quiet(ready.then(function () { return hass.callWS({ type: pre + '/repositories/list' }); }).then(function (list) {
      var ids = (Array.isArray(list) ? list : []).filter(function (r) { return r && r.installed && r.id != null; })
        .map(function (r) { return String(r.id); });
      var i = 0;
      var next = function () {
        if (i >= ids.length) return Promise.resolve();
        var id = ids[i++];
        return quiet(hass.callWS({ type: pre + '/repository/refresh', repository: id })).then(next);
      };
      var lanes = [];
      for (var k = 0; k < Math.min(K.HACS_PAR, ids.length); k++) lanes.push(next());
      return Promise.all(lanes);
    }));
  };
  // Ein Aufruf für alle; scheitert er (eine Entität wirft), jede einzeln – Fehler geschluckt.
  // notifyOnError = false: kein roter HA-Hinweis „Aktion fehlgeschlagen“.
  var entities = function (hass, ids) {
    if (!ids.length) return Promise.resolve(true);
    var svc = function (x) { return hass.callService('homeassistant', 'update_entity', { entity_id: x }, undefined, false); };
    return quiet(svc(ids)).then(function (ok) {
      if (ok) return true;
      return Promise.all(ids.map(function (id) { return quiet(svc(id)); })).then(function (r) { return r.some(Boolean); });
    });
  };

  K.run = function (hass) {
    if (K.busy || !hass) return Promise.resolve(null);
    var P = K.plan(hass);
    var before = pendingOf(hass.states);
    K.busy = true;
    K.paint();
    var res = { supervisor: null, hacs: null, entities: null, found: 0 };
    return Promise.all([
      P.supervisor ? supervisor(hass).then(function (ok) { res.supervisor = ok; }) : null,
      P.hacs ? hacs(hass, P.store).then(function (ok) { res.hacs = ok; }) : null,
    ]).then(function () {
      // Nach 1. und 2.: Entitäten auch aufnehmen, die HACS/Supervisor eben erst angelegt haben
      // (Zustände frisch aus HA, Aufruf über das übergebene hass).
      var cur = (document.querySelector('home-assistant') || {}).hass || hass;
      var ids = K.plan(cur).entities;
      return entities(hass, ids.length ? ids : P.entities).then(function (ok) { res.entities = ok; });
    }).then(function () { return wait(K.SETTLE); }).then(function () {
      var cur = (document.querySelector('home-assistant') || {}).hass || hass;
      var newIds = pendingOf(cur.states).filter(function (id) { return before.indexOf(id) < 0; });
      res.found = newIds.length;
      K.last = Date.now();
      K.err = res.entities === false && res.supervisor !== true && res.hacs !== true;
      K.found = K.err ? null : res.found;
      K.foundIds = K.err ? null : newIds;
      try { localStorage.setItem(LS, JSON.stringify({ t: K.last, found: K.found, ids: K.foundIds, err: K.err })); } catch (e) { /* egal */ }
      return res;
    }, function () { K.err = true; return res; }).then(function (r) {
      K.busy = false;
      K.paint();
      return r;
    });
  };

  var ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z"/></svg>');
  // Rückmeldung unter bzw. neben dem Knopf (je Stück ein eigener Text für die Übersetzung).
  // states (optional, else HA's current ones): "n new updates found" counts only the found updates that are still
  // pending – once they are installed the line no longer claims them (03.11.2026: "1 neues Update gefunden" stood
  // under a dial that said "Neustart ausstehend").
  K.status = function (states) {
    if (K.busy || !K.last) return [];
    var out = ['Zuletzt gesucht: ' + agoMs(K.last)];
    if (Date.now() - K.last < 30 * 60000) {
      var found = K.found;
      if (found > 0 && Array.isArray(K.foundIds)) {
        var S = states || ((document.querySelector('home-assistant') || {}).hass || {}).states;
        if (S) { var now = pendingOf(S); found = K.foundIds.filter(function (id) { return now.indexOf(id) >= 0; }).length; }
      }
      if (K.err) out.push('Suche fehlgeschlagen');
      else if (found === 0 && K.found === 0) out.push('Keine neuen Updates');
      else if (found === 1) out.push('1 neues Update gefunden');
      else if (found > 1) out.push(found + ' neue Updates gefunden');
    }
    return out;
  };
  var inner = function () {
    var st = K.status();
    return '<div class="huc-b' + (K.busy ? ' busy' : '') + '" role="button" tabindex="0" data-huc=""'
      + (K.busy ? ' aria-busy="true" aria-disabled="true"' : '') + '>'
      + '<span class="huc-g"></span><span>' + esc(K.busy ? 'Suche …' : 'Jetzt nach Updates suchen') + '</span></div>'
      + '<div class="huc-s">' + st.map(function (t, i) {
        return (i ? '<span class="huc-dot"> · </span>' : '') + '<span>' + esc(t) + '</span>';
      }).join('') + '</div>';
  };
  var CSS = '<style>'
    + '.huc{font-family:var(--primary-font-family, system-ui);display:flex;flex-direction:column;align-items:flex-end;gap:2px;margin-left:auto;flex:none;text-align:right;line-height:normal;}'
    + '.huc-b{position:relative;display:inline-flex;align-items:center;gap:7px;cursor:pointer;white-space:nowrap;'
    +   'font-size:15px;font-weight:500;letter-spacing:-0.01em;color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));'
    +   '-webkit-tap-highlight-color:transparent;transition:opacity .2s ease;user-select:none;-webkit-user-select:none;}'
    // Trefferfläche 44 px: unsichtbarer Rand nach oben/unten.
    + '.huc-b::before{content:"";position:absolute;left:-6px;right:-6px;top:-10px;bottom:-10px;}'
    + '.huc-g{flex:none;width:17px;height:17px;background:currentColor;'
    +   "-webkit-mask:url('" + ICON + "') center/contain no-repeat;mask:url('" + ICON + "') center/contain no-repeat;}"
    + '.huc-b.busy{cursor:default;opacity:.7;}'
    + '.huc-b.busy .huc-g{animation:huc-spin 1s linear infinite;}'
    + '@keyframes huc-spin{to{transform:rotate(360deg);}}'
    + '@media (hover:hover){.huc-b:not(.busy):hover{opacity:.7;}}'
    + '.huc-b:not(.busy):active{opacity:.5;}'
    + '.huc-b:focus-visible{outline:2px solid currentColor;outline-offset:3px;border-radius:6px;}'
    + '.huc-s{font-size:13px;color:var(--casora-popup-ui-tertiary, rgba(255,255,255,0.42));}'
    + '.huc-s{max-width:100%;white-space:normal;overflow-wrap:anywhere;}'
    + '.huc-s:empty{display:none;}'
    + '.huc-dot{opacity:.6;}'
    // Schmal: unter den Status, linksbündig.
    + '@media (max-width:600px){.huc:not(.soft){flex:1 1 100%;min-width:0;align-items:flex-start;text-align:left;margin:4px 0 0 42px;}}'
    // Casora-Look: Pille wie „Alles aus“ im Licht-Popup, mittig unter der Statuszeile.
    + '.huc.soft{flex-basis:auto;margin:10px 0 2px;align-items:center;text-align:center;gap:8px;}'
    + '.huc.soft .huc-b{gap:8px;padding:8px 16px 8px 13px;border-radius:999px;font-size:14px;font-weight:600;letter-spacing:0;'
    +   'background:var(--casora-lps-chip, var(--casora-soft-row-fill, rgba(140,115,90,0.07)));color:var(--casora-lps-chip-ink, var(--secondary-text-color));}'
    + '.huc.soft .huc-b::before{left:0;right:0;top:-6px;bottom:-6px;}'
    + '.huc.soft .huc-b:focus-visible{border-radius:999px;}'
    + '@media (hover:hover){.huc.soft .huc-b:not(.busy):hover{opacity:1;filter:brightness(.98);}}'
    + '.huc.soft .huc-s{color:var(--casora-soft-sub, var(--secondary-text-color));}'
    /* Blueprint v2 (rule 9): the search as an action row at the end of the list (icon tile, label, status below). */
    + '.huc.row{position:relative;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:2px;margin:0;text-align:left;'
    +   'min-height:var(--casora-soft-row-h, 60px);box-sizing:border-box;padding:12px 16px 12px 60px;border-radius:var(--casora-popup-row-radius, 24px);'
    +   'background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));}'
    + '.huc.row::before{content:"";position:absolute;left:12px;top:50%;margin-top:-18px;width:36px;height:36px;'
    +   'border-radius:var(--casora-soft-icon-radius, 12px);background:var(--casora-soft-icon-off, rgba(140,115,90,0.12));pointer-events:none;}'
    + '.huc.row .huc-g{position:absolute;left:22px;top:50%;margin-top:-8px;width:16px;height:16px;color:var(--casora-soft-glyph-off, rgba(58,50,43,0.55));}'
    + '.huc.row .huc-b{position:static;font-size:var(--casora-fs-row, 15px);font-weight:700;color:var(--casora-popup-tiles-text-primary, inherit);white-space:normal;}'
    + '.huc.row .huc-b::before{inset:0;left:0;right:0;top:0;bottom:0;border-radius:var(--casora-popup-row-radius, 24px);}'
    + '.huc.row .huc-s{font-size:var(--casora-fs-sub, 13px);font-weight:500;color:var(--casora-soft-sub, var(--secondary-text-color));text-align:left;}'
    + '@media (hover:hover){.huc.row:hover{background:var(--casora-soft-row-hover, rgba(140,115,90,0.11));}.huc.row .huc-b:not(.busy):hover{opacity:1;}}'
    + '</style>';
  // Popup v3: the search is a moon of the dial (data-huc on the moon, 08-weich-kompakt.js); its result under the wheel.
  // While searching the moon's arrow turns (busy moon, casora-core.js) and nothing stands under the wheel – the turning
  // arrow is the signal (maintainer review 02.11.2026); K.status() is empty while busy.
  var v3StatusHtml = function () { return esc(K.status().join(' · ')); };
  K.v3Status = function () {
    return '<style>.huc-v3{font-family:var(--primary-font-family, system-ui);font-size:13px;font-weight:600;text-align:center;'
      + 'color:var(--casora-soft-sub, var(--secondary-text-color));min-height:18px;margin-top:10px;}</style>'
      + '<div class="huc-v3" aria-live="polite">' + v3StatusHtml() + '</div>';
  };
  // HTML für die Vorlage (Statuskarte) bzw. die Weich-Kopfzeile.
  K.html = function (isSoft) {
    var rowHtml = isSoft === 'row' ? inner() : '';
    if (isSoft === 'row') return CSS + '<div class="huc row" data-casora-nodismiss="">' + rowHtml + '</div>';
    if (isSoft == null) isSoft = soft();
    return CSS + '<div class="huc' + (isSoft ? ' soft' : '') + '" data-casora-nodismiss="">' + inner() + '</div>';
  };
  var deep = function (root, out) {
    out = out || [];
    if (!root || !root.querySelectorAll) return out;
    root.querySelectorAll('.huc, .huc-v3, .hui-moon[data-huc]').forEach(function (n) { out.push(n); });
    root.querySelectorAll('*').forEach(function (n) { if (n.shadowRoot) deep(n.shadowRoot, out); });
    return out;
  };
  // Only the open popup is searched (the whole tree would be costly). With only the Studio's preview on screen (no
  // dashboard popup open) the Studio's room preview may show update cards too: then the HA tree as well, as before.
  K.paint = function () {
    var P = window.casoraPopup, pop = P && P.shown, ha = document.querySelector('home-assistant');
    var list = pop ? deep(pop.shadowRoot, deep(pop)) : [];
    if (!pop || (pop === P.preview && pop !== P.element)) {
      deep(ha && ha.shadowRoot).forEach(function (n) { if (list.indexOf(n) < 0) list.push(n); });
    }
    list.forEach(function (n) {
      if (n.classList.contains('huc-v3')) n.innerHTML = tr(v3StatusHtml());
      else if (n.classList.contains('hui-moon')) { n.classList.toggle('busy', !!K.busy); if (K.busy) n.setAttribute('aria-busy', 'true'); else n.removeAttribute('aria-busy'); }
      else n.innerHTML = tr(inner());
    });
  };

  // Antippen: eigene Erfassung (onclick im Popup-HTML ist am Handy unzuverlässig).
  var find = function (ev) {
    var path = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (n && n.hasAttribute && n.hasAttribute('data-huc')) return n;
    }
    return null;
  };
  var go = function () {
    var ha = document.querySelector('home-assistant');
    if (window.casoraHaptic) window.casoraHaptic('light');
    if (ha && ha.hass) K.run(ha.hass);
  };
  var ts = null, tDone = 0;
  window.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches[0]; ts = t ? { x: t.clientX, y: t.clientY } : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    var el = find(ev); if (!el || !ts) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientX - ts.x) > 10 || Math.abs(t.clientY - ts.y) > 10)) return;
    tDone = Date.now(); window._casoraSuppressDismiss = Date.now() + 600;
    if (ev.cancelable) ev.preventDefault(); ev.stopPropagation();
    go();
  }, { capture: true, passive: false });
  window.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (!find(ev)) return;
    ev.preventDefault(); ev.stopPropagation();
    go();
  }, true);
  window.addEventListener('click', function (ev) {
    if (!find(ev)) return;
    ev.preventDefault(); ev.stopPropagation();
    window._casoraSuppressDismiss = Date.now() + 600;
    if (Date.now() - tDone < 700) return;
    go();
  }, true);
})();

// ── HAs eigener Update-Dialog (30.09.2026) ──────────────────────────────────
// Die Zeilen im Update-Popup öffnen HAs Dialog (more-info-update). Dessen Fußleiste
// mit „Überspringen/Aktualisieren“ klebt unten und nimmt als Hintergrund die Dialog-
// Fläche des Themes – bei Casora halbdurchsichtig. Lange Versionshinweise liefen
// dadurch sichtbar unter den Knöpfen durch und waren dort nicht lesbar. Hier: Fußleiste
// deckend (mit Blur), die Hinweise ruhiger gesetzt (Überschriften, Listenabstände).
(function () {
  if (window._casoraUpdDialogFix) return;
  window._casoraUpdDialogFix = true;
  var MD_CSS = ''
    + 'ha-markdown-element h1,ha-markdown-element h2,ha-markdown-element h3,ha-markdown-element h4{'
    + 'font-size:1.02em;font-weight:650;line-height:1.3;margin:1.15em 0 .4em;}'
    + 'ha-markdown-element>:first-child{margin-top:0;}'
    + 'ha-markdown-element ul,ha-markdown-element ol{padding-inline-start:1.3em;margin:.2em 0 .6em;}'
    + 'ha-markdown-element li{margin:.35em 0;line-height:1.45;}'
    + 'ha-markdown-element li::marker{color:var(--secondary-text-color);}'
    + 'ha-markdown-element p{line-height:1.45;}'
    + 'ha-markdown-element code{font-size:.88em;padding:.1em .35em;border-radius:5px;}';
  var rgba = function (c) {
    var m = /rgba?\(([^)]+)\)/.exec(c || '');
    return m ? m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat) : null;
  };
  var fix = function (el) {
    var root = el && el.shadowRoot;
    if (!root) return;
    var foot = root.querySelector('.footer');
    if (foot && !foot._casoraFix) {
      var bg = getComputedStyle(foot).backgroundColor, p = rgba(bg);
      if (p && p.length > 3 && p[3] < 0.9) {
        foot._casoraFix = true;
        // Deckende Grundfarbe passend zur Schrift (helle Schrift → dunkle Fläche), darüber
        // die Theme-Fläche, damit der Ton zum restlichen Dialog passt.
        var t = rgba(getComputedStyle(el).color) || [255, 255, 255];
        var light = (0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2]) / 255 > 0.5;
        foot.style.background = 'linear-gradient(' + bg + ',' + bg + '),' + (light ? 'rgb(22,22,26)' : 'rgb(246,246,248)');
        foot.style.backdropFilter = 'blur(20px) saturate(1.2)';
        foot.style.webkitBackdropFilter = 'blur(20px) saturate(1.2)';
      }
    }
    var md = root.querySelector('ha-markdown');
    if (md && md.shadowRoot && !md.shadowRoot.getElementById('casora-upd-md')) {
      var st = document.createElement('style');
      st.id = 'casora-upd-md';
      st.textContent = MD_CSS;
      md.shadowRoot.appendChild(st);
    }
  };
  customElements.whenDefined('more-info-update').then(function () {
    var C = customElements.get('more-info-update');
    var proto = C && C.prototype;
    if (!proto || proto._casoraUpdFix) return;
    proto._casoraUpdFix = true;
    var orig = proto.updated;
    proto.updated = function () {
      if (orig) orig.apply(this, arguments);
      var self = this;
      try { fix(self); } catch (e) { /* HAs Dialog nie brechen */ }
      // ha-markdown rendert nach dem Laden der Hinweise noch einmal nach.
      requestAnimationFrame(function () { try { fix(self); } catch (e) { /* egal */ } });
    };
  });
})();

// ── Licht-Popup „soft“ (Weich, 01.10.2026) ──────────────────────────────────
// Aufbau wie im Weich-Entwurf: Ring + Titel + Unterzeile, links Helligkeit,
// Lichtfarbe und Szenen, rechts die Leuchten des Raums. Nur aktiv, wenn das
// Theme --casora-popup-layout: soft setzt (Casora); Hemma 2 und Hemma 1
// behalten den bisherigen Aufbau. Die Vorlage casora_popup_light ruft nur
// window._casoraLightSoft.cards(...) auf, Raumdaten kommen aus _casoraLPC.
// Eingaben laufen über die Fenster-Listener unten (Touch mit Schwelle +
// Scroll-Schutz, Klick entprellt) – kein onclick im HTML.
(function () {
  if (window._casoraLightSoft) return;
  var S = window._casoraLightSoft = { els: {} };
  S.on = function () {
    try {
      return getComputedStyle(document.documentElement).getPropertyValue('--casora-popup-layout').trim() === 'soft';
    } catch (e) { return false; }
  };
  var tr = function (t) { return window.casoraTr ? window.casoraTr(t) : t; };
  var esc = function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var attr = function (o) { return esc(JSON.stringify(o)); };
  var hassNow = function () { var ha = document.querySelector('home-assistant'); return ha && ha.hass; };
  var icon = function (n) {
    return window.casoraIconUrl ? window.casoraIconUrl(n) : '/casora_assets/icons/' + n + '.svg';
  };
  var modes = function (st) { return (st && st.attributes && st.attributes.supported_color_modes) || []; };
  var dimmable = function (st) { var m = modes(st); return m.length > 0 && !(m.length === 1 && m[0] === 'onoff'); };
  var hasCt = function (st) { return modes(st).indexOf('color_temp') > -1; };
  var hasCol = function (st) { return modes(st).some(function (m) { return ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].indexOf(m) > -1; }); };
  var pct = function (st) {
    var b = st && st.attributes && st.attributes.brightness;
    return (st && st.state === 'on' && typeof b === 'number') ? Math.max(1, Math.round(b / 2.55)) : null;
  };
  // Raumname aus dem Leuchtennamen nehmen („Spot Terrasse“ → „Spot“), nie leer.
  var short = function (name, room) {
    var n = String(name || '');
    if (!room) return n;
    var r = n.replace(new RegExp('\\s*\\b' + String(room).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b\\s*', 'i'), ' ').trim();
    if (!r) return n;
    // #283: what is left after the cut starts with a capital (casoraCapCut, casora-core.js); an uncut name stays.
    return window.casoraCapCut ? window.casoraCapCut(r, n) : r;
  };
  S.short = function (n, r) { return short(n, r); };
  var nameOf = function (id, states) {
    var st = states[id];
    return (st && st.attributes && (window.casoraEntityName ? window.casoraEntityName.of(null, id, st.attributes.friendly_name) : st.attributes.friendly_name)) || id.split('.').pop().replace(/_/g, ' ');
  };

  /* Bereich eines Raums: Registry der Gruppe, sonst einer Leuchte, sonst ein
     HA-Bereich mit gleichem Namen. Daraus die Szenen des Raums. */
  var areaOf = function (h, id) {
    var re = h && h.entities && h.entities[id];
    if (!re) return null;
    return re.area_id || (re.device_id && h.devices && h.devices[re.device_id] && h.devices[re.device_id].area_id) || null;
  };
  var roomArea = function (h, room) {
    var ids = [room.rid].concat(room.lights || []);
    for (var i = 0; i < ids.length; i++) { var a = areaOf(h, ids[i]); if (a) return a; }
    var want = String(room.name || '').toLowerCase();
    var areas = (h && h.areas) || {};
    for (var k in areas) if (areas[k] && String(areas[k].name || '').toLowerCase() === want) return k;
    return null;
  };
  var scenesOf = function (h, states, room) {
    var a = roomArea(h, room);
    if (!a) return [];
    return Object.keys(states).filter(function (id) {
      return id.indexOf('scene.') === 0 && areaOf(h, id) === a;
    }).sort(function (x, y) { return nameOf(x, states).localeCompare(nameOf(y, states)); });
  };

  /* Was gerade gezeigt wird: ein Raum (Raumauswahl oder Popup aus einem Raum)
     oder das ganze Haus („Alle“). */
  var selOf = function (cfg) {
    var f = window._casoraLF && window._casoraLF[cfg.gid];
    return (f !== undefined) ? f : cfg.init;
  };
  var scopeOf = function (cfg) {
    if (!cfg.rooms) return cfg.flat;
    var s = selOf(cfg);
    return (s >= 0 && cfg.rooms[s]) ? cfg.rooms[s] : null;
  };
  // Issue 118: the one lamp of room idx in the house popup gid, or null (none, several, or a group with lamps).
  S.oneLampOf = function (gid, idx, states) {
    var cfg = ((S.els[gid] || []).filter(function (x) { return x._lpsCfg; })[0] || {})._lpsCfg || (S.cur && S.cur.gid === gid ? S.cur : null);
    var r = cfg && cfg.rooms && cfg.rooms[idx];
    var ids = r ? (r.lights || []).filter(function (x) { return states[x]; }) : [];
    if (ids.length !== 1) return null;
    // A light group is never the room's one lamp: with lamps it is a room of its own, without existing members it is the
    // room's own group (a room listed by its group) – its page is the room's (r240, 03.11.2026: the group's tile opened
    // the house again, under the room's head).
    var m = (states[ids[0]].attributes || {}).entity_id;
    return Array.isArray(m) ? null : ids[0];
  };
  /* The dashboard room a light belongs to (owner, 03.11.2026: every light popup names its room, whatever the way it was
     opened): the room whose light badge holds it – its room group (rid), one of its rows, or a lamp inside a row's group.
     { name, rid, rows } (rows: the room's light rows, a group in the room is one row) or null. */
  S.placeOf = function (id, hass) {
    var rooms = window._casoraHouseLights ? (window._casoraHouseLights(hass) || {}).rooms || [] : [];
    var S0 = (hass && hass.states) || {};
    var mem = function (x) { var a = S0[x] && S0[x].attributes; return a && Array.isArray(a.entity_id) ? a.entity_id : []; };
    var holds = function (x, seen) {
      if (x === id) return true;
      seen = seen || {}; if (seen[x]) return false; seen[x] = 1;
      return mem(x).some(function (y) { return holds(y, seen); });
    };
    var hit = rooms.filter(function (r) { return r.rid === id; })[0]
      || rooms.filter(function (r) { return (r.lights || []).some(function (x) { return holds(x); }); })[0];
    return hit ? { name: String(hit.name || ''), rid: hit.rid || null, rows: (hit.lights || []).slice() } : null;
  };
  /* Head of every light popup (owner, 03.11.2026): label = the room („Zuhause“ for the house), title = „Beleuchtung“;
     a lamp's page: label = its room, title = the lamp without the room. cfg as for render (rooms + init, or flat with
     label = the room's name); own: an own popup title (variables.room_name, no room's name) – only a lamp's page takes
     it, a room's or the house's view is always „Beleuchtung“ (never the room twice). */
  S.headOf = function (cfg, states, own) {
    var T = 'Beleuchtung';
    if (cfg.rooms) {
      var r = cfg.init >= 0 ? cfg.rooms[cfg.init] : null;
      // A room of one lamp chosen up front (its badge climbs to the house, group_rooms) is that lamp's page, as from
      // the house's list (issue 118; owner, 03.11.2026, finding 3).
      var one = r ? (r.lights || []).filter(function (x) { return states[x]; }) : [];
      var m1 = one.length === 1 ? (states[one[0]].attributes || {}).entity_id : null;
      // A group is never that one lamp (S.oneLampOf): the room stays the room.
      if (one.length === 1 && !Array.isArray(m1)) return { eyebrow: r.name, title: short(nameOf(one[0], states), r.name) };
      return { eyebrow: r ? r.name : 'Zuhause', title: T };
    }
    var f = cfg.flat || {};
    if (f.house) return { eyebrow: 'Zuhause', title: T };
    // A lamp in no room of the dashboard and no area belongs to the house: „Zuhause“ (the head keeps its height).
    if (f.lamp) return { eyebrow: f.label || 'Zuhause', title: own || short(nameOf(f.lights[0], states), f.label) };
    return { eyebrow: f.label || f.name || '', title: T };
  };
  /* The lamps' count is the shared one (casoraLightTally, scripts/local/01-basis.js: badge, tile, Studio); the loop is the
     fallback while it is not there, and gives the brightness average. dead: lamps HA cannot reach, in tot, never on. */
  var stat = function (ids, states) {
    var t = window.casoraLightTally ? window.casoraLightTally(null, states, null, { lights: ids }) : null;
    var on = 0, sum = 0, nb = 0, tot = 0;
    ids.forEach(function (id) {
      var st = states[id]; if (!st) return;
      tot++;
      if (st.state === 'on') { on++; var p = pct(st); if (p != null) { sum += p; nb++; } }
    });
    return { on: t ? t.on : on, tot: t ? t.tot : tot, dead: t ? t.dead || 0 : 0, pct: nb ? Math.round(sum / nb) : null };
  };
  var allDead = function (s) { return s.dead > 0 && s.dead >= s.tot; };
  // „ · 1 offline“ after a count; all lamps offline: the count gives way to „Alle offline“ (heading) or „Offline“ (row).
  var offNote = function (s) { return s.dead ? ' · ' + tr(s.dead + ' offline') : ''; };
  var headingCount = function (s, tail) {
    return allDead(s) ? tr('Alle offline') : tr(s.on + ' von ' + s.tot + tail) + offNote(s);
  };
  /* The brightness the dial shows for these lamps (0–100): the average of the dimmable ones that are on (all of them when
     none is dimmable), 100 when only on/off lamps are on, 0 when all are off. One value for the dial and the hold menu
     (window.casoraLightLevel, 22-halten.js; Prüfrunde w03-01: the hold menu said 100 % from the group's own brightness
     beside the dial's 29 %). */
  S.level = function (ids, states) {
    var dim = ids.filter(function (id) { return dimmable(states[id]); });
    var s = stat(dim.length ? dim : ids, states);
    var lit = dim.filter(function (id) { return states[id].state === 'on'; });
    var plainOn = dim.length > 0 && !lit.length && ids.some(function (id) { return states[id] && states[id].state === 'on' && !dimmable(states[id]); });
    return s.on ? (s.pct != null ? s.pct : 100) : plainOn ? 100 : 0;
  };
  window.casoraLightLevel = S.level;
  // noPct: the v3 head – the dial shows the brightness (§3, detail round #4: „3 von 16 an · 73 %“ beside 73 %).
  var subline = function (s, oneLamp, noPct) {
    if (allDead(s)) return tr('Offline');
    var p = s.pct != null && !noPct ? ' · ' + s.pct + ' %' : '';
    if (s.tot <= 1 || oneLamp) return s.on ? tr('An') + p : tr('Aus');
    // One word list in the popup (review 2, DD-16): „Aus“ like the rooms beside it, „2 von 3 an“ like „2 von 10 an“.
    if (!s.on) return tr('Aus') + offNote(s);
    return tr(s.on + ' von ' + s.tot + ' an') + p + offNote(s);
  };

  var CSS = '<style>'
    + 'ha-card.disabled{pointer-events:auto!important;}'
    + '.lps-r{font-family:var(--primary-font-family,system-ui);color:var(--casora-lps-title,var(--primary-text-color));text-align:left;}'
    + '.lps-r *{box-sizing:border-box;}'
    + '.lps-head{display:block;text-align:left;padding:0;}'
    + '.lps-ring{width:78px;height:78px;border-radius:50%;display:grid;place-items:center;cursor:pointer;'
    +   'background:var(--casora-lps-ring-off);box-shadow:0 0 0 10px var(--casora-lps-ring-off-halo);'
    +   'transition:background .25s ease,box-shadow .25s ease,transform .15s ease;-webkit-tap-highlight-color:transparent;}'
    + '.lps-ring.on{background:var(--casora-lps-ring);box-shadow:0 0 0 10px var(--casora-lps-ring-halo),var(--casora-lps-ring-shadow);}'
    + '.lps-ring:active{transform:scale(var(--casora-press-scale,.97));}'
    + '.lps-g{display:block;background:currentColor;-webkit-mask:var(--lps-ic) center/contain no-repeat;mask:var(--lps-ic) center/contain no-repeat;}'
    + '.lps-ring .lps-g{width:34px;height:34px;color:var(--casora-lps-ring-off-ink);}'
    + '.lps-ring.on .lps-g{color:var(--casora-lps-ring-ink);}'
    + '.lps-t{font-size:28px;font-weight:800;letter-spacing:-.7px;line-height:1.2;margin-top:16px;color:var(--casora-lps-title,var(--primary-text-color));}'
    + '.lps-s{font-size:15px;font-weight:500;line-height:1.45;margin-top:4px;color:var(--casora-lps-sub,var(--secondary-text-color));font-variant-numeric:tabular-nums;}'
    + '.lps-s b{font-size:17px;font-weight:700;letter-spacing:-0.01em;color:var(--casora-lps-title,var(--primary-text-color));}'
    + '.lps-s i{font-style:normal;opacity:.6;}'
    /* Trennpunkt an einem Zeilenumbruch: ausgeblendet, dort steht ein Umbruch (_casoraSepScan). */
    + '.lps-s .hui-cut{display:none!important;}'
    + '.lps-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--casora-popup-col-gap,26px);align-items:start;}'
    + '.lps-cols.one{grid-template-columns:minmax(0,1fr);}'
    + '.lps-lbl{font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);margin:var(--casora-pv-label-m,0 0 10px 6px);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));}'
    + '.lps-gap{margin-top:var(--casora-pv-sec-gap,22px);}'
    + '.lps-bar{position:relative;height:66px;border-radius:var(--casora-popup-row-radius,24px);overflow:hidden;cursor:ew-resize;'
    +   'background:var(--casora-lps-track);touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;}'
    + '.lps-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background:var(--casora-lps-fill);transition:width .18s cubic-bezier(.36,0,.16,1);}'
    + '.lps-bar.drag i{transition:none;}'
    + '.lps-bar .v{position:absolute;left:22px;top:50%;transform:translateY(-50%);font-size:17px;font-weight:700;font-variant-numeric:tabular-nums;pointer-events:none;color:var(--casora-lps-sub,var(--secondary-text-color));}'
    + '.lps-bar em{position:absolute;right:22px;top:50%;transform:translateY(-50%);font-style:normal;font-size:14px;font-weight:600;pointer-events:none;white-space:nowrap;color:var(--casora-lps-sub,var(--secondary-text-color));}'
    /* Schrift zweilagig (wie Kontrollzentrum): unten gedämpft auf der Spur, darüber dieselbe Zeile in
       Füllschrift, auf die Füllbreite zugeschnitten – lesbar bei jedem Wert, hell und dunkel. */
    + '.lps-bar b{position:absolute;inset:0;pointer-events:none;font-weight:inherit;transition:clip-path .18s cubic-bezier(.36,0,.16,1);}'
    + '.lps-bar b .v,.lps-bar b em{color:var(--casora-lps-fill-ink,#3A2A14);}'
    + '.lps-bar.drag b{transition:none;}'
    + '@media (prefers-reduced-motion:reduce){.lps-bar i,.lps-bar b{transition:none;}}'
    + '.lps-seg{display:flex;gap:var(--casora-pv-seg-gap,10px);padding:var(--casora-pv-seg-pad,0px);background:var(--casora-pv-seg-track,transparent);border-radius:var(--casora-soft-seg-radius,18px);}'
    + '.lps-sg{flex:1;min-width:0;height:var(--casora-pv-seg-h,46px);border-radius:var(--casora-soft-seg-radius,18px);display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;'
    +   'font-size:13px;font-weight:600;white-space:nowrap;background:var(--casora-pv-seg-fill,var(--casora-lps-seg));color:var(--casora-lps-seg-ink);'
    +   'transition:background .2s ease,color .2s ease,box-shadow .2s ease;-webkit-tap-highlight-color:transparent;}'
    // Gewählte Lichtfarbe wie Weißton/Effekte im Einzel-Licht-Popup: dunkle Pille, helle Schrift (07.10.2026).
    + '.lps-sg.on{background:var(--casora-pv-seg-on,var(--casora-popup-tiles-text-primary,#fff));color:var(--casora-pv-seg-on-ink,var(--casora-popup-ui-on-ink,#000));box-shadow:var(--casora-pv-seg-on-shadow,none);}'
    + '.lps-dot{width:10px;height:10px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px var(--casora-soft-dot-ring,var(--casora-lps-dot-ring,transparent));}'
    + '.lps-chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:20px;}'
    // 1.2 (P4): Aktions-Pille – Höhe und Fläche aus dem Theme (Casora: 40 hoch, Popup-Fläche .10).
    + '.lps-chip{position:relative;box-sizing:border-box;display:inline-flex;align-items:center;min-height:var(--casora-lps-chip-h,0px);padding:10px 16px;border-radius:999px;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;'
    +   'background:var(--casora-lps-chip-fill,var(--casora-lps-chip));color:var(--casora-lps-chip-ink);transition:background .2s ease;-webkit-tap-highlight-color:transparent;}'
    + '.lps-chip.on{background:var(--casora-lps-chip-on);color:var(--casora-lps-chip-on-ink);}'
    // Trefferfläche 44 px (07.10.2026): unsichtbarer Rand nur nach oben/unten – nebeneinander
    // stehende Chips überlappen so nicht (Abstand zwischen den Reihen 8 px = 2 × 4 px).
    + '.lps-chip::before{content:"";position:absolute;left:0;right:0;top:-4px;bottom:-4px;}'
    // Popup rework B (casora-core :host([data-casora-pv])): rows in one plate with hairlines; fallbacks = today.
    + '.lps-rows{display:flex;flex-direction:column;gap:var(--casora-pv-stack-gap,8px);background:var(--casora-pv-stack-fill,transparent);border-radius:var(--casora-pv-stack-radius,0px);overflow:var(--casora-pv-stack-overflow,visible);}'
    + '.lps-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--casora-pv-stack-gap,8px) var(--casora-pv-grid-col-gap,var(--casora-popup-col-gap,26px));background:var(--casora-pv-stack-fill,transparent);border-radius:var(--casora-pv-stack-radius,0px);overflow:var(--casora-pv-stack-overflow,visible);}'
    // Two columns: the first row of the right column starts the plate, no hairline above it.
    + '@media (min-width:761px){.lps-grid > .lps-row:nth-child(2)::before{content:none;}}'
    + '.lps-row{position:relative;display:flex;align-items:center;gap:12px;min-height:var(--casora-soft-row-h,60px);padding:var(--casora-soft-row-pad,12px 16px 12px 12px);border-radius:var(--casora-pv-row-radius,var(--casora-popup-row-radius,24px));'
    +   'background:var(--casora-pv-row-fill,var(--casora-soft-row-fill,var(--casora-lps-row)));cursor:pointer;transition:background .2s ease;-webkit-tap-highlight-color:transparent;}'
    + '.lps-row + .lps-row::before{content:"";position:absolute;top:0;right:0;height:1px;pointer-events:none;left:var(--casora-pv-divider-inset,0px);background:var(--casora-pv-divider,transparent);}'
    + '@media (hover:hover){.lps-row:hover{background:var(--casora-soft-row-hover,var(--casora-lps-row-hover));}.lps-chip:not(.on):hover,.lps-sg:not(.on):hover{filter:brightness(.98);}}'
    + '.lps-ic{width:var(--casora-soft-icon-size,36px);height:var(--casora-soft-icon-size,36px);flex:none;border-radius:var(--casora-soft-icon-radius,12px);display:grid;place-items:center;background:var(--casora-lps-icon-off);}'
    + '.lps-ic .lps-g{width:calc(var(--casora-soft-icon-size,36px) * .5);height:calc(var(--casora-soft-icon-size,36px) * .5);color:var(--casora-soft-glyph-off,var(--casora-lps-icon-off-ink));}'
    + '.lps-row.on .lps-ic{background:var(--casora-lps-icon-on);}'
    // DP-17: Symbol auf Gelb dunkel (Weiß hatte 1,96 : 1) – Farbe aus dem Popup-Kopf (Kontrastwahl).
    + '.lps-row.on .lps-ic .lps-g{color:var(--casora-popup-accent-ink,var(--casora-lps-icon-on-ink));}'
    + '.lps-tx{flex:1;min-width:0;}'
    + '.lps-tx b{display:block;font-size:var(--casora-fs-row,15px);font-weight:700;color:var(--casora-lps-title,var(--primary-text-color));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '.lps-tx small{display:block;font-size:var(--casora-fs-sub,13px);font-weight:500;color:var(--casora-lps-sub,var(--secondary-text-color));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums;}'
    + '.lps-sw{position:relative;width:44px;height:26px;flex:none;border-radius:999px;background:var(--casora-lps-switch-off);cursor:pointer;transition:background .2s ease;}'
    // Trefferfläche 44 px hoch (sichtbar bleibt 44×26), ::after ist der Knopf.
    + '.lps-sw::before{content:"";position:absolute;left:0;right:0;top:-9px;bottom:-9px;}'
    + '.lps-sw::after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:var(--casora-lps-knob);'
    +   'box-shadow:0 1px 3px rgba(0,0,0,.2);transition:left .2s ease;}'
    + '.lps-row.on .lps-sw{background:var(--casora-popup-accent,var(--casora-lps-switch-on));}'
    + '.lps-row.on .lps-sw::after{left:21px;}'
    // Leuchte an = aktive Zeile wie ladende Geräte (Batterien) und gemeldete Werte (Pflanzen):
    // heller Grund, dunkle Schrift, Zustand in Ton (03.10.2026, Vorschlag).
    // DP-07 (1.3): eine Art „aktiv“ in allen Popups (--casora-soft-row-active*: hell Creme, dunkel Sand 14 %).
    + '.lps-row.on{background:var(--casora-soft-row-active,var(--casora-entity-background-active,var(--casora-soft-row-fill)));box-shadow:var(--casora-soft-row-active-shadow,var(--button-card-box-shadow-active-mobile,none));}'
    + '@media (hover:hover){.lps-row.on:hover{background:var(--casora-soft-row-active,var(--casora-entity-background-active,var(--casora-soft-row-fill)));}}'
    + '.lps-row.on .lps-tx b{color:var(--casora-soft-row-active-ink,var(--casora-entity-name-active,var(--casora-lps-title)));}'
    + '.lps-row.on .lps-tx small{color:var(--casora-soft-row-active-sub,var(--casora-entity-state-active-color,var(--casora-lps-sub)));}'
    + '.lps-row.na{opacity:.55;}'
    // The lamp this popup is for: filled like an active tile (the selected segment's look), no tap target of its own.
    + '.lps-row.sel,.lps-row.sel.on,.lps-row.sel:hover{cursor:default;background:var(--casora-soft-seg-on,var(--casora-entity-background-active,rgba(255,253,249,1)));}'
    + '.lps-row.sel .lps-tx b{color:var(--casora-soft-seg-on-ink,var(--casora-entity-name-active,rgba(46,39,33,0.94)));}'
    + '.lps-row.sel .lps-tx small{color:var(--casora-entity-state-active-color,rgba(132,88,56,0.96));}'
    // Off on the light fill: icon and switch in the ink's tint, else they vanish (light-on-light in dark mode).
    + '.lps-row.sel:not(.on) .lps-ic{background:color-mix(in srgb, var(--casora-soft-seg-on-ink,rgba(46,39,33,0.94)) 10%, transparent);}'
    + '.lps-row.sel:not(.on) .lps-ic .lps-g{color:color-mix(in srgb, var(--casora-soft-seg-on-ink,rgba(46,39,33,0.94)) 60%, transparent);}'
    + '.lps-row.sel:not(.on) .lps-sw{background:color-mix(in srgb, var(--casora-soft-seg-on-ink,rgba(46,39,33,0.94)) 22%, transparent);}'
    + '.lps-row.sel:not(.on) .lps-sw::after{background:#fff;}'
    + '@media (max-width:760px){.lps-cols,.lps-grid{grid-template-columns:minmax(0,1fr);}.lps-cols{gap:22px;}.lps-t{font-size:24px;margin-top:12px;}'
    +   '.lps-ring{width:66px;height:66px;}.lps-ring .lps-g{width:29px;height:29px;}}'
    + '@media (prefers-reduced-motion:reduce){.lps-r *{transition:none!important;}}'
    + '</style>';

  var glyph = function (n) { return '<span class="lps-g" style="--lps-ic:url(\'' + esc(icon(n)) + '\')"></span>'; };

  // self: the lamp whose popup this is - its row still switches but does not open the same popup again.
  var lampRow = function (id, states, roomName, self, shown) {
    var st = states[id];
    var on = st && st.state === 'on';
    var na = !st || st.state === 'unavailable' || st.state === 'unknown';
    var sub;
    if (na) sub = tr('Offline');
    else if (on) {
      var p = pct(st), k = st.attributes.color_temp_kelvin;
      sub = tr('An') + (p != null ? ' · ' + p + ' %' : '')
        + ((!st.attributes.color_mode || st.attributes.color_mode === 'color_temp') && k ? ' · ' + tr(whiteWord(id, states, k)) : '');
    } else sub = tr('Aus');   // short as every row (owner, 03.11.2026: no „zuletzt …“ beside „Aus“)
    // A dead lamp is not switched: its tap is 'na', which act() ignores (the id keeps the row order, S.rowOrder).
    var tg = attr({ a: na ? 'na' : 'toggle', id: id });
    var label = shown != null ? shown : short(nameOf(id, states), roomName);
    // The open lamp stays in its room's list, marked as the one in the dial (owner, 01.11.2026): ring + aria-current.
    return '<div class="lps-row' + (on ? ' on' : '') + (na ? ' na' : '') + (self ? ' sel' : '') + '"'
      + (self ? ' aria-current="true"' : ' data-lps-tap="' + attr({ a: 'mi', id: id }) + '"') + '>'
      + '<div class="lps-ic" data-lps-tap="' + tg + '"' + (na ? ' aria-disabled="true"' : '') + '>' + glyph('light') + '</div>'
      + '<div class="lps-tx"><b>' + esc(label) + '</b><small>' + esc(sub) + '</small></div>'
      + '<div class="lps-sw" role="switch" tabindex="0" aria-label="' + esc(label) + '" aria-checked="' + (on ? 'true' : 'false') + '" data-lps-tap="' + tg + '"' + (na ? ' aria-disabled="true"' : '') + '></div>'
      + '</div>';
  };

  // Status line as in all Soft popups: first part bold (state), the rest muted (meta).
  var statusLine = function (sub) {
    var parts = String(sub || '').split(' · ');
    return '<b>' + esc(parts[0]) + '</b>' + parts.slice(1).map(function (p) { return '<i class="hui-sep"> · </i>' + esc(p); }).join('');
  };
  var hero = function (cfg, states) {
    var sc = scopeOf(cfg);
    var title, sub, on, id;
    if (sc) {
      var s = stat(sc.lights, states);
      title = /^(beleuchtung|licht|lichter|lampen|zuhause)$/i.test(String(sc.name)) ? tr('Beleuchtung') : tr('Licht') + ' ' + sc.name;
      // Single lamp with a room (sc.room): title = the lamp, otherwise „Licht <Raum>“ stood above one lamp.
      if (sc.room && sc.lights.length === 1) title = short(nameOf(sc.lights[0], states), sc.name);
      var v3h = !!(window._casoraUI && window._casoraUI.v3 && window._casoraUI.v3());
      sub = subline(s, false, v3h); on = s.on > 0; id = sc.rid;
      // v3: no status line under the title (owner, 03.11.2026) – the dial says the state, the list heading counts.
      if (v3h) sub = '';
    } else {
      // The whole house counts lamps like its badge and tile (owner, 01.11.2026: never rooms).
      var hall = [];
      cfg.rooms.forEach(function (r) { (r.lights || []).forEach(function (x) { if (hall.indexOf(x) < 0) hall.push(x); }); });
      var hs = stat(hall, states);
      title = tr('Beleuchtung');
      // v3: the count stands in the list heading (owner, 03.11.2026), not under the title.
      sub = window._casoraUI && window._casoraUI.v3 && window._casoraUI.v3() ? '' : subline(hs, false);
      on = hs.on > 0; id = cfg.gid;
    }
    /* 1.3 header A: icon, title and main switch sit in the popup header (casora-core.js); here only
       the status line - the frame mirrors it (.hui-line) under the title. „Alles aus“ is now
       the main switch top right (S.head, hook below). */
    void title; void on; void id;
    return sub ? '<div class="lps-head"><div class="lps-s hui-line">' + statusLine(sub) + '</div></div>' : '<div class="lps-head"></div>';
  };

  var houseQ = function (n) {
    return tr(n === 1 ? '1 Licht im Haus ausschalten?' : 'Alle ' + n + ' Lichter im Haus ausschalten?');
  };
  S.houseQ = houseQ;

  /* Room of a single lamp (popup of a lamp, 07.10.2026): the smallest light group holding it
     and at least two lamps. Never a group across several areas (the house's „alle Lichter“) -
     otherwise the whole house stood under „Leuchten im Raum“ and „Alles aus“ switched it off without
     asking (review 1.1.1). No matching group: null, then only this lamp.
     group: a light group standing as one light of its room (_casoraLightScope unit) has a room the same way. */
  S.roomOf = function (id, states, hass, group) {
    if (!id || String(id).indexOf('light.') !== 0 || !states || !states[id]) return null;
    if (!group && Array.isArray((states[id].attributes || {}).entity_id)) return null;
    var E = (hass && hass.entities) || {}, D = (hass && hass.devices) || {};
    var areaOf = function (x) { var e = E[x] || {}; return e.area_id || (e.device_id && D[e.device_id] && D[e.device_id].area_id) || null; };
    var best = null;
    for (var gid in states) {
      if (gid.indexOf('light.') !== 0) continue;
      var m = (states[gid].attributes || {}).entity_id;
      if (!Array.isArray(m) || m.indexOf(id) < 0) continue;
      var ex = m.filter(function (x) { return states[x]; });
      if (ex.length < 2 || (best && ex.length >= best.length)) continue;
      var areas = {};
      ex.forEach(function (x) { var a = areaOf(x); if (a) areas[a] = 1; });
      if (Object.keys(areas).length > 1) continue;
      best = ex;
    }
    return best;
  };

  var ctPresets = function (lamps, states) {
    var lo = Infinity, hi = -Infinity;
    lamps.forEach(function (id) {
      var a = states[id].attributes;
      lo = Math.min(lo, a.min_color_temp_kelvin || 2000);
      hi = Math.max(hi, a.max_color_temp_kelvin || 6500);
    });
    var cl = function (k) { return Math.max(lo, Math.min(hi, k)); };
    return [{ k: cl(2700), l: 'Warm', d: 'warm' }, { k: cl(4000), l: 'Neutral', d: 'neutral' }, { k: cl(6000), l: 'Kalt', d: 'cold' }];
  };
  // The preset a white tone stands at: the nearest one (-1 without a tone). Shared with the hold menu (22-halten.js), so
  // both mark the same button (test round 26.11.2026 u05-07: 5524 K was „Kalt“ here, nothing there).
  var ctNearest = function (pr, k) {
    var best = -1;
    if (k == null || !isFinite(Number(k))) return best;
    (pr || []).forEach(function (p, n) { if (best < 0 || Math.abs(p.k - k) < Math.abs(pr[best].k - k)) best = n; });
    return best;
  };
  S.ctPresets = ctPresets;
  S.ctNearest = ctNearest;
  // The word of the preset a lamp's white tone stands at (no Kelvin number: it means nothing to most users).
  var whiteWord = function (id, states, k) {
    var pr = ctPresets([id], states);
    return pr[ctNearest(pr, k)].l;
  };

  /* Popup v3 „Bühne“ (popup-richtlinien-v3.md §17, Licht): the frame carries data-casora-pv="v3" (template variant,
     localStorage casora_popup_variant) – then stage S1 + scenes as quick choice on the left, the lamps on the right.
     Without it (variant a, themes Standard/Glas) the popup stays as before. */
  var v3On = function () {
    var p = window.casoraPopup && window.casoraPopup.shown;
    return !!(p && p.getAttribute && p.getAttribute('data-casora-pv') === 'v3' && window._casoraUI && window._casoraUI.stage);
  };
  var V3_CSS = '<style>.lps-v3l{display:flex;flex-direction:column;gap:var(--casora-pv-sec-gap,24px);}</style>';
  // White tone → ring colour: warm amber over neutral white to cool blue-white (owner, 01.11.2026).
  var KS = [[2200, [232, 168, 72]], [4000, [242, 226, 196]], [6500, [200, 222, 245]]];
  S.kColor = function (k) {
    var kk = Math.max(KS[0][0], Math.min(KS[2][0], Number(k)));
    var j = kk <= KS[1][0] ? 0 : 1, f = (kk - KS[j][0]) / (KS[j + 1][0] - KS[j][0]);
    return 'rgb(' + [0, 1, 2].map(function (c) { return Math.round(KS[j][1][c] + (KS[j + 1][1][c] - KS[j][1][c]) * f); }).join(',') + ')';
  };
  // Each lit lamp with a white tone or colour, in list order: { id, kind, k, rgb } – kind „ct<i>“ (nearest preset of pr),
  // „white“ (colour mode at saturation < 5), „col“ or „fx“ (an effect runs: no segment fits, the ring keeps its colour).
  S.lampTones = function (ids, states, pr) {
    var out = [];
    ids.forEach(function (id, i) {
      var st = states[id];
      if (!st || st.state !== 'on' || ids.indexOf(id) !== i) return;
      var a = st.attributes || {}, m = a.color_mode, rgb = null, kind = null, k = null;
      // rgb_color is the colour at full brightness, so a real colour has a bright channel. Black ([0, 0, 0], Govee in a
      // scene or segment mode, owner 02.11.2026) or near black is no colour: no ring colour, the ring keeps the accent.
      var c3 = Array.isArray(a.rgb_color) && a.rgb_color.length >= 3 ? a.rgb_color.slice(0, 3).map(function (x) { return Math.round(Number(x) || 0); }) : null;
      var rc = c3 && Math.max(c3[0], c3[1], c3[2]) >= 16 ? 'rgb(' + c3.join(',') + ')' : null;
      if ((!m || m === 'color_temp') && a.color_temp_kelvin) {
        k = Number(a.color_temp_kelvin); rgb = S.kColor(k);
        var best = ctNearest(pr, k);
        kind = best > -1 ? 'ct' + best : 'white';
      } else if (COL_MODES.indexOf(m) > -1) {
        rgb = rc;
        kind = Array.isArray(a.hs_color) && Number(a.hs_color[1]) < 5 ? 'white' : 'col';
      } else return;
      if (fxRuns(st)) kind = 'fx';
      out.push({ id: id, kind: kind, k: k, rgb: rgb });
    });
    return out;
  };
  // Lit lamps that support tone take it; fall back to two-tone lamps only when all are off.
  // onlyOn (the house popup never switches lamps on): no targets while no lamp is lit.
  // Unreachable or missing lamps are left out, so one of them does not hide the row (maintainer, 13.11.2026).
  var whiteTargets = function (ids, states, onlyOn) {
    var lit = ids.filter(function (id) { return states[id] && states[id].state === 'on'; });
    if (lit.length) return lit.filter(function (id) { return hasCt(states[id]) || hasCol(states[id]); });
    if (onlyOn) return [];
    return ids.filter(function (id) { return states[id] && states[id].state === 'off' && hasCt(states[id]); });
  };
  // A shared none entry ends a running effect on the tone targets where possible.
  var ctData = function (k, targets, states) {
    var data = { color_temp_kelvin: k }, effect = S.fxEnd(targets, states);
    if (effect) data.effect = effect;
    return data;
  };
  // Stage S1: brightness of the dimmable lamps (the ones that are on, else all), light colour as the segment.
  // moons: the room's scenes as moons around the dial (a function: its UI.quick call is collected).
  var v3Stage = function (ids, states, onlyOn, moons) {
    var UI = window._casoraUI;
    // Dead lamps are never targeted; none left: the dial is inert (state 'na', as the device tiles).
    var live = ids.filter(function (id) { var s = states[id]; return s && s.state !== 'unavailable' && s.state !== 'unknown'; });
    // Only dead lamps: the unavailable dial as the thermostat's (value stage, "–"), not the slider's "Aus".
    if (!live.length && ids.length) return UI.stage('value', { caption: tr('Helligkeit'), value: '–', unit: '', foot: tr('Offline'), state: 'na' });
    ids = live;
    var dim = ids.filter(function (id) { return dimmable(states[id]); });
    var lit = dim.filter(function (id) { return states[id].state === 'on'; });
    // Only on/off lamps lit beside dimmable ones (a device's status LED, owner 02.11.2026): the head said „1 von n an“
    // while the dial said „Aus“ with an empty ring. An on/off lamp is fully on – the dial shows 100 % with „An“; turning
    // still sets the dimmable lamps.
    var plainOn = dim.length > 0 && !lit.length && ids.some(function (id) { return states[id] && states[id].state === 'on' && !dimmable(states[id]); });
    var v = S.level(ids, states);
    var target = lit.length ? lit : (onlyOn ? [] : dim);
    var ct = ids.filter(function (id) { return hasCt(states[id]); });
    var ctT = whiteTargets(ids, states, onlyOn);
    var seg = null, curLbl = '';
    // Colour lamps (hs/rgb/rgbw/rgbww/xy; an HA group lists its members' modes): „Farbe“ in the segment opens the colour
    // wheel page (33-color-wheel.js) for the ones that are on, else all (owner, 01.11.2026: no colour in the v3 popup).
    var col = ids.filter(function (id) { return hasCol(states[id]); });
    var colOn = col.filter(function (id) { return states[id].state === 'on'; });
    var pr = ct.length ? ctPresets(ct, states) : null;
    // What each lit lamp shows (owner, 01.11.2026, a room in mixed colours): its white tone („ct0..2“ = nearest preset),
    // white in colour mode („white“), a colour („col“) or a running effect („fx“), and its colour for the ring.
    var tones = S.lampTones(ids, states, pr);
    var same = tones.length && tones.every(function (t) { return t.kind === tones[0].kind; }) ? tones[0].kind : null;
    // Colour-only lamps take the tone too (HA emulates color_temp_kelvin as a colour on them, docs/ha-annahmen.md).
    if (ct.length && ctT.length) {
      if (same && same.indexOf('ct') === 0) {
        curLbl = tr(pr[Number(same.slice(2))].l);
      }
      seg = pr.map(function (p, i) {
        return { label: tr(p.l), active: same === 'ct' + i,
          svc: { domain: 'light', service: 'turn_on', data: ctData(p.k, ctT, states), target: { entity_id: ctT } } };
      });
    }
    if (col.length && (!onlyOn || colOn.length)) {
      var colT = colOn.length ? colOn : col;
      // A colour lamp without white tones: „Weiß“ (saturation 0) next to „Farbe“, never a lone field.
      if (!seg) {
        var wd = { hs_color: [0, 0] }, we = S.fxEnd(colT, states);
        if (we) wd.effect = we;
        seg = [{ label: tr('Weiß'), active: same === 'white',
          svc: { domain: 'light', service: 'turn_on', data: wd, target: { entity_id: colT } } }];
      }
      // Only one field is chosen: the one every lit lamp shows; lamps in different modes – none.
      seg = seg.concat([{ label: tr('Farbe'), active: same === 'col', attrs: { 'data-casora-wheel': colT.join(',') } }]);
      if (same === 'col' && !curLbl) curLbl = tr('Farbe');
    }
    // The ring in the lamps' colours: one colour when they agree, else blended along the ring in list order.
    var rc = tones.map(function (t) { return t.rgb; }).filter(function (c, i, arr) { return c && (i === 0 || c !== arr[i - 1]); });
    var ringColor = rc[0] || null;
    // Blend only colours that differ visibly (2700 K next to 2650 K stays one colour).
    var rgbOf = function (c) { return String(c).replace(/[^\d,]/g, '').split(',').map(Number); };
    var far = rc.some(function (c) { var p = rgbOf(c), q = rgbOf(rc[0]); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 30; });
    var ringColors = far ? rc : null;
    // Several lamps on at different brightness: the value is their average – say so (review 2, E08/fam-09).
    var litP = lit.map(function (id) { return pct(states[id]); }).filter(function (p) { return p != null; });
    var avg = litP.length > 1 && litP.some(function (p) { return p !== litP[0]; });
    return UI.stage('slider', { value: v, label: tr('Helligkeit'), icon: 'light', state: v ? null : 'off',
      // Off: the stage value says „Aus“ already – no second „Aus“ under it.
      word: v ? [plainOn ? tr('An') : avg ? tr('Ø von ' + litP.length + ' Lampen') : word(v)].concat(curLbl ? [curLbl] : []).join(' · ') : '',
      words: ['Aus', 'Gedimmt', 'Volle Helligkeit'],
      svc: dim.length && target.length ? { domain: 'light', service: 'turn_on', field: 'brightness_pct', target: { entity_id: target }, zeroOff: true } : null,
      seg: seg, moons: moons || null, ringColor: ringColor, ringColors: ringColors });
  };
  /* The lamp's own effects (Hue scenes/effects, WLED, Govee …; Marco, 01.11.2026): one moon „Effekte“ that opens the
     small menu at the moon (richtlinien §4.8, as „Alle (n)“) with every effect, the running one hinterlegt and
     „Ohne Effekt“ first when the lamp knows a none/off effect. A row calls light.turn_on with the effect. The moon is
     kept (UI.stage keep): never folded into „Alle (n)“ – the scenes make room instead.
     „Ohne Effekt“ is always there (owner, 01.11.2026: an effect started from the menu could not be stopped on lamps
     without a none entry, Govee/Tuya scene lists). The lamp's own none entry when it has one (HA's „off“, Hue; „None“,
     ESPHome; „Solid“, WLED; „stop_effect“, Zigbee2MQTT), else light.turn_on with a plain colour (fxPlain), which ends
     the scene on those integrations (docs/ha-annahmen.md). */
  var FX_NONE = /^(none|off|aus|kein( effekt)?|no[ _]effect|solid|stop[ _]effect)$/i;
  var COL_MODES = ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'];
  // The lamp's plain colour while no effect runs, remembered per lamp so „Ohne Effekt“ can return to it.
  S._plain = S._plain || {};
  var fxList = function (st) {
    var l = st && st.attributes && st.attributes.effect_list;
    return (Array.isArray(l) ? l : []).filter(function (e, i, a) { return typeof e === 'string' && e && a.indexOf(e) === i; });
  };
  // A lamp with at least one real effect; HA light groups (entity_id) are no lamp of their own.
  var hasFx = function (st) {
    if (!st || st.state === 'unavailable' || st.state === 'unknown' || Array.isArray((st.attributes || {}).entity_id)) return false;
    return fxList(st).some(function (e) { return !FX_NONE.test(e); });
  };
  // The effect's name as HA shows it; a raw key HA has no word for („partly_cloudy“, „colorloop“) reads as words
  // („Partly cloudy“, „Colorloop“) – never the raw value (as the aquarium light, 02-devices.js).
  S.fxName = function (st, e, h) {
    var t = e;
    try { if (h && h.formatEntityAttributeValue) t = h.formatEntityAttributeValue(st, 'effect', e) || e; } catch (x) { t = e; }
    return t === e && /^[a-z0-9_]+$/.test(e) ? (e.charAt(0).toUpperCase() + e.slice(1)).replace(/_+/g, ' ') : t;
  };
  var fxIcon = function (e) {
    var k = String(e || '').toLowerCase();
    return /candle|kerze/.test(k) ? 'mdi:candle' : /fire|kamin|flame/.test(k) ? 'mdi:fire'
      : /rainbow|regenbogen|prism|colou?r_?loop|colorloop/.test(k) ? 'mdi:looks'
      : /sparkle|glisten|twinkle|glitter|star|funkel/.test(k) ? 'mdi:shimmer'
      : /sunrise|sunset|sonnen/.test(k) ? 'mdi:weather-sunset' : /breath|pulse|atmen/.test(k) ? 'mdi:heart-pulse'
      : /strobe|blink|flash/.test(k) ? 'mdi:flash-outline' : /night|nacht|moon/.test(k) ? 'mdi:weather-night' : 'mdi:auto-fix';
  };
  // The lamp's own „no effect“ entry: HA's „off“ first, then the other words.
  S.fxNone = function (st) {
    var all = fxList(st), w = all.filter(function (e) { return FX_NONE.test(e); });
    return w.filter(function (e) { return /^off$/i.test(e); })[0] || w[0] || null;
  };
  // A plain colour for light.turn_on that ends a running effect on lamps without a none entry: the colour remembered
  // before the effect, else the lamp's current white tone / colour, else a warm white, else the brightness only.
  S.fxPlain = function (id, st) {
    var a = (st && st.attributes) || {}, m = a.supported_color_modes || [], mem = S._plain[id];
    if (mem) return Object.assign({}, mem);
    if (m.indexOf('color_temp') > -1) {
      var lo = a.min_color_temp_kelvin || 2000, hi = a.max_color_temp_kelvin || 6500;
      var k = a.color_mode === 'color_temp' && a.color_temp_kelvin ? a.color_temp_kelvin : 2700;
      return { color_temp_kelvin: Math.max(lo, Math.min(hi, k)) };
    }
    if (m.some(function (x) { return COL_MODES.indexOf(x) > -1; })) {
      var hs = Array.isArray(a.hs_color) ? a.hs_color : [30, 70];
      return { hs_color: [Number(hs[0]) || 0, Number(hs[1]) || 0] };
    }
    return a.brightness ? { brightness: a.brightness } : {};
  };
  var plainOf = function (st) {
    var a = (st && st.attributes) || {};
    if (a.color_mode === 'color_temp' && a.color_temp_kelvin) return { color_temp_kelvin: a.color_temp_kelvin };
    if (COL_MODES.indexOf(a.color_mode) > -1 && Array.isArray(a.hs_color)) return { hs_color: [Number(a.hs_color[0]) || 0, Number(a.hs_color[1]) || 0] };
    return null;
  };
  // An effect runs on the lamp (a real one, not its none entry).
  var fxRuns = function (st) {
    var e = st && st.state === 'on' && (st.attributes || {}).effect;
    return !!(e && !FX_NONE.test(e) && fxList(st).indexOf(e) > -1);
  };
  // The none entry to send along with a new white tone or colour, so it ends a running effect too (Hue keeps its
  // effect on a plain colour change): only when an effect runs on a target and every target knows the same entry.
  S.fxEnd = function (ids, states) {
    ids = [].concat(ids || []);
    if (!ids.some(function (x) { return fxRuns(states[x]); })) return null;
    var n = ids.map(function (x) { return S.fxNone(states[x]); });
    return n[0] && n.every(function (x) { return x === n[0]; }) ? n[0] : null;
  };
  S.fxMoon = function (id, states, h) {
    var st = states[id];
    if (!hasFx(st)) return null;
    var all = fxList(st), none = S.fxNone(st);
    var fx = all.filter(function (e) { return !FX_NONE.test(e); });
    var on = st.state === 'on', cur = on ? (st.attributes || {}).effect : null;
    var running = on && fx.indexOf(cur) > -1;
    if (on && !running && plainOf(st)) S._plain[id] = plainOf(st);
    var svc = function (e) { return { domain: 'light', service: 'turn_on', data: { effect: e }, target: { entity_id: id } }; };
    var noneSvc = none ? svc(none) : { domain: 'light', service: 'turn_on', data: S.fxPlain(id, st), target: { entity_id: id } };
    var rows = [{ icon: 'mdi:close-circle-outline', text: tr('Ohne Effekt'), active: on && !running, svc: noneSvc }]
      .concat(fx.map(function (e) { return { icon: fxIcon(e), text: S.fxName(st, e, h), active: on && cur === e, svc: svc(e) }; }));
    // Always the right moon (owner, 03.11.2026: „Szenen“ left, „Effekte“ right).
    return { icon: 'mdi:auto-fix', text: tr('Effekte'), keep: true, right: true, menu: rows, active: on && fx.indexOf(cur) > -1 };
  };
  // The one lamp whose effects get a moon: the lamp of a single-lamp popup, else the only lamp of the room / house with
  // effects (several: each lamp's own popup has them, one tap on its row – no lamp picker on the wheel).
  var fxLampOf = function (ids, states) {
    var w = ids.filter(function (id, i, a) { return a.indexOf(id) === i && hasFx(states[id]); });
    return w.length === 1 ? w[0] : null;
  };
  /* Moons of the light stage (owner, 03.11.2026): at most two – „Szenen“ left, a small menu at the moon with the room's
     scenes (also with one scene; none: no moon), marked when one of them holds, and the lamp's „Effekte“ (fxId) right.
     One quick call, collected by UI.stage. */
  var v3Moons = function (sceneList, states, room, fxId, h, lamps) {
    var UI = window._casoraUI;
    var sc = v3SceneItems(sceneList, states, room, lamps);
    var fxm = fxId ? S.fxMoon(fxId, states, h || hassNow()) : null;
    var scm = sc ? { icon: 'mdi:palette', text: tr('Szenen'), keep: true, menu: sc.items,
      active: sc.items.some(function (x) { return x.active; }) } : null;
    var items = (scm ? [scm] : []).concat(fxm ? [fxm] : []);
    if (!items.length) return '';
    return UI.quick(items, tr('Szenen'));
  };
  // The room's scenes as rows of the „Szenen“ menu, the last one used is active.
  // lamps: the room's lamps – a lamp changed later than the scene (2 min to settle, an automation behind the scene may
  // set the lamps a moment later) means the scene no longer holds: not active (owner, 01.11.2026: „Polarlicht“ stayed
  // marked after Warm).
  var v3SceneItems = function (list, states, room, lamps) {
    if (!list.length) return null;
    var last = null, lastT = 0;
    list.forEach(function (id) { var t = Date.parse(states[id].state); if (!isNaN(t) && t > lastT) { lastT = t; last = id; } });
    if (Date.now() - lastT > 12 * 3600000) last = null;
    if (last && (lamps || []).some(function (id) { var t = states[id] && Date.parse(states[id].last_updated || states[id].last_changed); return t > lastT + 120000; })) last = null;
    var items = list.map(function (id) {
      return { icon: (states[id].attributes || {}).icon || 'mdi:palette', text: short(nameOf(id, states), room), active: id === last,
        svc: { domain: 'scene', service: 'turn_on', target: { entity_id: id } } };
    });
    return { items: items };
  };

  // The lamps' names as the list shows them: without the room, and without leading words all of them share
  // („Spot Decke“, „Spot Wand“ → „Decke“, „Wand“; owner, 01.11.2026 – casoraDropCommonPrefix, casora-core.js).
  /* Issue 126: the order of the lamp list a row was tapped in (act, „mi“). A lamp's page lists its room's rows (the room's
     light badge), which a tile's own „Lichter im Popup“ may order differently – the tapped lamp jumped to another place.
     The page keeps the tapped list's order (its other lamps after them); the open lamp stays in its place, marked. */
  S.rowOrder = null;
  window.addEventListener('casora-popup-closed', function () { S.rowOrder = null; });
  /* Issue 126 (owner, 05.11.2026): a single lamp is the end of the chain, however it is opened (from a room's or a
     tile's list, its own tile or chip, a room of one lamp): its page is a single-device page like the thermostat's – the
     dial with brightness and white tone/colour, its own effects, no room scenes, no list of the room's lamps (that
     jumped lamp to lamp, and ‹ went back to the lamp before instead of the list). Only the room lighting overview and a
     tile with its own „Lichter im Popup“ list lamps. cfg as for render; a room chosen up front that holds one lamp (no
     group) is that lamp's page (S.headOf). */
  S.lampAlone = function (cfg, states) {
    if (!cfg) return false;
    if (!cfg.rooms) return !!(cfg.flat && cfg.flat.lamp);
    var r = cfg.init >= 0 && selOf(cfg) === cfg.init ? cfg.rooms[cfg.init] : null;
    var one = r && states ? (r.lights || []).filter(function (x) { return states[x]; }) : [];
    return one.length === 1 && !Array.isArray((states[one[0]].attributes || {}).entity_id);
  };
  S.keepOrder = function (ids, sc) {
    var o = S.rowOrder;
    if (!o || !sc || !sc.lamp || o.indexOf(sc.lights[0]) < 0) return ids;
    var rank = function (id) { var i = o.indexOf(id); return i < 0 ? o.length : i; };
    return ids.map(function (id, i) { return { id: id, i: i }; })
      .sort(function (a, b) { return rank(a.id) - rank(b.id) || a.i - b.i; }).map(function (x) { return x.id; });
  };
  var lampNamesOf = function (list, states, room) {
    var names = list.map(function (id) { return short(nameOf(id, states), room); });
    return window.casoraDropCommonPrefix ? window.casoraDropCommonPrefix(names, list) : names;   // list: issue 116, twins get their room
  };
  var roomBody = function (cfg, sc, states, h) {
    var ids = sc.lights.filter(function (id) { return states[id]; });
    // The whole house (#30): no room to name, and none to strip from lamp and scene names. A lamp's page: its room
    // (sc.label), not its own name (owner, 03.11.2026: the rows kept „Stehlampe Wohnzimmer“).
    var room = sc.house ? null : (sc.label || sc.name);
    if (v3On()) return roomV3(cfg, sc, ids, room, states, h);
    var left = '';
    var dim = ids.filter(function (id) { return dimmable(states[id]); });
    if (dim.length) {
      var s = stat(dim, states);
      var v = s.on ? (s.pct != null ? s.pct : 100) : 0;
      var target = dim.filter(function (id) { return states[id].state === 'on'; });
      left += '<div class="lps-lbl">' + esc(tr('Helligkeit')) + '</div>'
        + '<div class="lps-bar" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + esc(v) + '" data-lps-bar="'
        + attr({ ids: target.length ? target : dim }) + '">'
        + '<i style="width:' + esc(v) + '%"></i>' + barText(v) + '</div>';
    }
    var ct = ids.filter(function (id) { return hasCt(states[id]); });
    var ctT = whiteTargets(ids, states);
    if (ct.length && ctT.length) {
      var ctOn = ct.filter(function (id) { return states[id].state === 'on'; });
      var cur = null;
      ctOn.some(function (id) {
        var a = states[id].attributes;
        if ((!a.color_mode || a.color_mode === 'color_temp') && a.color_temp_kelvin) { cur = a.color_temp_kelvin; return true; }
        return false;
      });
      var pr = ctPresets(ct, states);
      var best = ctNearest(pr, cur);
      left += '<div class="lps-lbl' + (left ? ' lps-gap' : '') + '">' + esc(tr('Lichtfarbe')) + '</div><div class="lps-seg">'
        + pr.map(function (p, i) {
          return '<div class="lps-sg' + (i === best ? ' on' : '') + '" role="button" tabindex="0" data-lps-tap="'
            + attr({ a: 'ct', ids: ctT, k: p.k }) + '">'
            + '<i class="lps-dot" style="background:' + esc(p.d === 'cold' ? 'var(--casora-soft-dot-cold, var(--casora-lps-dot-cold))' : 'var(--casora-lps-dot-' + p.d + ')') + '"></i>' + esc(tr(p.l)) + '</div>';
        }).join('') + '</div>';
    }
    var sc2 = scenesOf(h, states, sceneScope(sc));
    if (sc2.length) {
      var last = null, lastT = 0;
      sc2.forEach(function (id) { var t = Date.parse(states[id].state); if (!isNaN(t) && t > lastT) { lastT = t; last = id; } });
      if (Date.now() - lastT > 12 * 3600000) last = null;
      // 1.3 header A: scenes with their own section heading.
      left += '<div class="lps-lbl' + (left ? ' lps-gap' : '') + '">' + esc(tr('Szenen')) + '</div>'
        + '<div class="lps-chips" style="margin-top:0">' + sc2.map(function (id) {
        return '<div class="lps-chip' + (id === last ? ' on' : '') + '" role="button" tabindex="0" data-lps-tap="' + attr({ a: 'scene', id: id }) + '">'
          + '<span data-no-i18n>' + esc(short(nameOf(id, states), room)) + '</span></div>';
      }).join('') + '</div>';
    }
    var lampList = sc.room ? S.keepOrder(sc.room.filter(function (id) { return states[id]; }), sc) : ids;
    var lampNames = lampNamesOf(lampList, states, room);
    var lampsHtml = lampList.map(function (id, i) {
      // Own row only in the popup of this one lamp - a room picked in the house popup is not its popup.
      return lampRow(id, states, room, !cfg.rooms && sc.lights.length === 1 && id === sc.lights[0], lampNames[i]);
    }).join('');
    var rightHtml = '<div class="lps-lbl">' + esc(tr(sc.house ? 'Lampen' : 'Lampen im Raum')) + '</div><div class="lps-rows">'
      + lampsHtml + '</div>';
    /* Blueprint v2 (rule 8): „Weitere Einstellungen“ last – one lamp: its device page; several: first the choice. */
    var lampIds = (sc.room ? sc.room : ids).filter(function (id) { return states[id] && !Array.isArray((states[id].attributes || {}).entity_id); });
    // A room group without lamps of its own: its group entity (device page of the group).
    if (!lampIds.length) lampIds = ids.slice(0, 1);
    if (!sc.house && window._casoraUI && window._casoraUI.settings && lampIds.length) {
      rightHtml += '<div style="height:var(--casora-popup-sec-gap, 22px)"></div>'
        + window._casoraUI.settings(!cfg.rooms && sc.lights.length === 1 ? sc.lights[0] : lampIds);
    }
    return '<div class="lps-cols' + (left ? '' : ' one') + '">' + (left ? '<div>' + left + '</div>' : '') + '<div>' + rightHtml + '</div></div>';
  };
  // Where a page's scenes come from: a lamp's page takes its room's (owner, 03.11.2026: the same „Szenen“ as the room).
  var sceneScope = function (sc) {
    return sc.lamp && sc.roomRid ? { rid: sc.roomRid, lights: sc.room || sc.lights, name: sc.label || sc.name } : sc;
  };
  var roomV3 = function (cfg, sc, ids, room, states, h) {
    var UI = window._casoraUI;
    // The rows: a lamp's page lists its room's rows (sc.room), a room its own rows (sc.rows: a group in the room is one
    // row, owner 01.11. and 03.11.2026), else every lamp.
    var lampIds0 = (sc.room || sc.rows || ids).filter(function (id) { return states[id]; });
    if (!lampIds0.length) lampIds0 = ids;
    lampIds0 = S.keepOrder(lampIds0, sc);
    // Effects: the lamp of its own popup, else the room's only lamp with effects.
    var single = !cfg.rooms && sc.lights.length === 1;
    var fxId = fxLampOf(single ? [sc.lights[0]] : lampIds0, states);
    // The scene holds while no lamp of the room changed after it: a lamp's page looks at its room's rows like the room's
    // page (review 03.11.2026: the lamp's page marked „Szenen“ after another lamp of the room changed).
    // Issue 126: a single lamp is a single-device page – the stage alone, one column (552, header width), only what
    // belongs to that lamp: its effects, not the room's scenes (owner, 05.11.2026).
    var alone = S.lampAlone(cfg, states);
    var left = v3Stage(ids, states, false, function () { return v3Moons(alone ? [] : scenesOf(h, states, sceneScope(sc)), states, room, fxId, h, sc.lamp && sc.room ? sc.room : ids); });
    var ls = stat(lampIds0, states);
    var lampNames0 = lampNamesOf(lampIds0, states, room);
    var lampsHtml = lampIds0.map(function (id, i) {
      return lampRow(id, states, room, !cfg.rooms && sc.lights.length === 1 && id === sc.lights[0], lampNames0[i]);
    }).join('');
    // Counting heading (richtlinien §6), the only count of the page (owner, 03.11.2026): „Lampen im Raum · 2 von 4 an“.
    var head = tr(sc.house ? 'Lampen' : 'Lampen im Raum') + (ls.tot > 1 ? ' · ' + headingCount(ls, ' an') : '');
    var rightHtml = '<div class="lps-lbl">' + esc(head) + '</div><div class="lps-rows">' + lampsHtml + '</div>';
    var lampIds = (sc.room ? sc.room : ids).filter(function (id) { return states[id] && !Array.isArray((states[id].attributes || {}).entity_id); });
    if (!lampIds.length) lampIds = ids.slice(0, 1);
    // Popup v3 is clean (richtlinien §8): UI.settings gives nothing – no gap for it either.
    var setHtml = !sc.house && UI.settings && lampIds.length ? UI.settings(!cfg.rooms && sc.lights.length === 1 ? sc.lights[0] : lampIds) : '';
    if (setHtml) rightHtml += '<div style="height:var(--casora-popup-sec-gap, 24px)"></div>' + setHtml;
    return V3_CSS + '<div class="lps-cols' + (alone ? ' one' : '') + '"><div class="lps-v3l">' + left + '</div>'
      + (alone ? '' : '<div>' + rightHtml + '</div>') + '</div>';
  };
  var houseV3 = function (cfg, states) {
    var all = [];
    cfg.rooms.forEach(function (r) { (r.lights || []).forEach(function (x) { if (states[x] && all.indexOf(x) < 0) all.push(x); }); });
    // The whole house: the stage dims only lamps that are on (never switches the house on by dragging).
    // The rooms' heading counts lamps, never rooms (owner, 01.11. and 03.11.2026).
    var list = houseBody(cfg, states, true);
    // The house's only lamp with effects gets the moon „Effekte“ (several: each lamp's own popup).
    var fxId = fxLampOf(all, states);
    var stageHtml = v3Stage(all, states, true, fxId ? function () { return v3Moons([], states, null, fxId); } : null);
    return V3_CSS + '<div class="lps-cols"><div class="lps-v3l">' + stageHtml + '</div><div>' + list + '</div></div>';
  };
  var word = function (v) { return v <= 0 ? tr('Aus') : v >= 100 ? tr('Volle Helligkeit') : tr('Gedimmt'); };
  /* Value and word twice: muted on the track, in fill ink clipped to the fill. */
  var barText = function (v) {
    var tHtml = '<span class="v">' + esc(v) + ' %</span><em>' + esc(word(v)) + '</em>';
    return tHtml + '<b aria-hidden="true" style="clip-path:inset(0 ' + (100 - v) + '% 0 0)">' + tHtml + '</b>';
  };

  var houseBody = function (cfg, states, inV3) {
    if (!inV3 && v3On()) return houseV3(cfg, states);
    // v3: the house's count stands here, the only one of the page (owner, 03.11.2026) – lamps, as everywhere.
    var hs = inV3 ? stat([].concat.apply([], cfg.rooms.map(function (r) { return r.lights || []; })).filter(function (x, i, a) { return a.indexOf(x) === i; }), states) : null;
    var hHead = tr('Räume') + (hs && hs.tot > 1 ? ' · ' + headingCount(hs, ' Lampen an') : '');
    return '<div class="lps-lbl">' + esc(hHead) + '</div><div class="' + (inV3 ? 'lps-rows' : 'lps-grid') + '">'
      + cfg.rooms.map(function (r, i) {
        var s = stat(r.lights, states);
        // A room without its own HA group (house list from the rooms, light_rooms_auto): its lamps switch together.
        var sc = r.rid && states[r.rid] ? { a: 'scope', id: r.rid } : { a: 'scope', ids: r.lights };
        return '<div class="lps-row' + (s.on ? ' on' : '') + '" data-lps-tap="' + attr({ a: 'room', gid: cfg.gid, idx: i, name: r.name }) + '">'
          + '<div class="lps-ic" data-lps-tap="' + attr(sc) + '">' + glyph('light') + '</div>'
          + '<div class="lps-tx"><b>' + esc(r.name) + '</b><small>' + esc(subline(s, false)) + '</small></div>'
          + '<div class="lps-sw" role="switch" tabindex="0" aria-label="' + esc(r.name) + '" aria-checked="' + (s.on ? 'true' : 'false') + '" data-lps-tap="' + attr(sc) + '"></div>'
          + '</div>';
      }).join('') + '</div>';
  };

  S.render = function (cfg, part, states, h, el) {
    if (el) {
      el._lpsCfg = cfg; el._lpsPart = part;
      var set = S.els[cfg.gid] = S.els[cfg.gid] || [];
      if (set.indexOf(el) < 0) set.push(el);
      S.els[cfg.gid] = set.filter(function (x) { return x.isConnected || x === el; });
    }
    var innerHtml;
    if (part === 'hero') {
      S.cur = cfg; innerHtml = hero(cfg, states);
      // Hauptschalter im Kopf kennt die Ansicht erst jetzt.
      var pop0 = window.casoraPopup && window.casoraPopup.shown;
      if (pop0 && pop0._syncHeadSwitch) setTimeout(function () { pop0._syncHeadSwitch(); }, 0);
    }
    else { var sc = scopeOf(cfg); innerHtml = sc ? roomBody(cfg, sc, states, h) : houseBody(cfg, states); }
    return CSS + '<div class="lps-r" data-part="' + esc(part) + '">' + innerHtml + '</div>';
  };

  /* Raumauswahl gewechselt: Ring und Inhalt sofort neu zeichnen (die Auswahl
     steht in window._casoraLF, das keine Vorlage beobachtet). */
  S.refresh = function (gid) {
    var h = hassNow(); if (!h) return;
    (S.els[gid] || []).forEach(function (el) {
      var r = el.shadowRoot && el.shadowRoot.querySelector('.lps-r');
      if (!r || !el._lpsCfg) return;
      var tmp = document.createElement('div');
      tmp.innerHTML = S.render(el._lpsCfg, el._lpsPart, h.states, h, null);
      var nr = tmp.querySelector('.lps-r');
      if (nr) r.replaceWith(nr);
    });
    var pop = window.casoraPopup && window.casoraPopup.shown;
    if (pop && pop._syncHeadSwitch) pop._syncHeadSwitch(h);
  };

  /* Hauptschalter im Popup-Kopf (1.3, ersetzt „Alles aus“): Raum bzw. Leuchte an/aus; das ganze Haus
     nur aus – mit Rückfrage, ausgegraut, wenn alles aus ist (wie vorher „Alles aus“). */
  S.head = function (src, hass) {
    // Gilt nur, solange dieses Modul das offene Popup zeichnet: seine Kopf-Karte (hero) ist eingehängt, und
    // S.cur ist deren Ansicht. Bis 26.10.34 reichte auch eine Licht-Vorlage am Auslöser – dann galt S.cur des
    // zuvor offenen Raum-Popups für das Einzellampen-Popup aus casora_light (Lampenzeile im Raum-Popup, Kachel
    // einer Einzellampe), und der Kopfschalter schaltete den ganzen Raum (17.10.2026). Das Einzellampen-Popup
    // hat seinen eigenen Ein/Aus-Knopf und bekommt keinen Kopfschalter.
    if (!S.on() || !S.cur || !hass) return null;
    var live = (S.els[S.cur.gid] || []).some(function (el) { return el.isConnected && el._lpsPart === 'hero'; });
    if (!live) return null;
    return S.headFor(S.cur, hass);
  };
  /* Nur Lichter, nur was der Benutzer sieht („Wer sieht das?“; im Haus auch ohne ausgeblendete Räume). */
  S.headFor = function (cfg, hass) {
    var states = hass.states, sc = scopeOf(cfg);
    /* V9 (14.11.2026): „Wer sieht das?“ needs the dashboard's config, which loads on first use (casoraVisibleIdsNow:
       null until then). On the phone the house light popup was the first to ask after a page load: the lists came
       back null, the hook threw, and no later sync came – the house's „Alle aus“ switch was missing. Until the config
       is there: no switch yet, and the shown popup syncs its head again once it has arrived. */
    if (window.casoraVisibleIdsNow && window.casoraVisibleIdsNow([]) === null) {
      if (window.casoraVisibleIds && !S._visWait) S._visWait = window.casoraVisibleIds([]).then(function () {
        S._visWait = null;
        var p = window.casoraPopup && window.casoraPopup.shown;
        // Only once the config is really there (no HA connection: it stays null – no endless round).
        if (window.casoraVisibleIdsNow([]) !== null && p && p._syncHeadSwitch && p.hasAttribute('open')) p._syncHeadSwitch();
      });
      return null;
    }
    var lights = function (l, house) {
      var ids = (l || []).filter(function (x, i, a) { return states[x] && String(x).indexOf('light.') === 0 && a.indexOf(x) === i; });
      return window.casoraVisibleIdsNow ? window.casoraVisibleIdsNow(ids, house ? { rooms: true } : undefined) : ids;
    };
    var onOf = function (ids) { var hh = hassNow() || hass; return ids.filter(function (x) { return hh.states[x] && hh.states[x].state === 'on'; }); };
    if (sc) {
      var own = lights(sc.lights);
      var grp = function (x) { var a = states[x] && states[x].attributes; return !!(a && Array.isArray(a.entity_id) && a.entity_id.length); };
      /* A lamp's page (also a group standing as one light of its room) has its own main switch for exactly that lamp
         (owner, 03.11.2026) – never the room's (17.10.2026: the head switched the whole room from a lamp's page). */
      // The frame switches it like any device's head switch (its „Vor dem Schalten fragen“ included).
      if (own.length === 1 && (!grp(own[0]) || sc.room || sc.lamp)) return { entities: [own[0]] };
      var ids = lights(sc.lights);
      if (!ids.length) return null;
      return { entities: ids, toggle: function (on) {
        var hh = hassNow() || hass;
        if (on) {
          var offIds = onOf(ids);
          if (offIds.length) hh.callService('light', 'turn_off', {}, { entity_id: offIds });
        } else if (sc.room) {
          hh.callService('light', 'turn_on', {}, { entity_id: lights(sc.lights) });
        } else if (sc.rid && ids.indexOf(sc.rid) >= 0) {
          // The tile entity is one of the room's lamps: switch the lamps as one list.
          var lc = window._casoraLampsCall(ids, hh.states);
          if (lc) hh.callService('light', 'turn_on', {}, lc.data);
        } else if (ids.length > 1 && sc.rid && hh.states[sc.rid] && hh.services && hh.services.casora && hh.services.casora.light_smart_toggle) {
          hh.callService('casora', 'light_smart_toggle', { light_entity: sc.rid });
        } else hh.callService('light', 'turn_on', {}, { entity_id: ids.length > 1 && sc.rid && hh.states[sc.rid] ? sc.rid : ids });
      } };
    }
    var all = lights([].concat.apply([], (cfg.rooms || []).map(function (r) { return r.lights || []; })), true);
    if (!all.length) return null;
    return { entities: all, disabled: true, toggle: function (on) {
      if (!on) return;
      var hh = hassNow() || hass;
      var v = onOf(all);
      if (!v.length) return;
      var off = function () { hh.callService('light', 'turn_off', {}, { entity_id: v }); };
      if (!window.casoraAsk) return off();
      window.casoraAsk({ title: houseQ(v.length), text: '', yes: tr('Ausschalten') }).then(function (ok) { if (ok) off(); });
    } };
  };
  (window._casoraHeadSwitchHooks = window._casoraHeadSwitchHooks || []).push(S.head);

  S.cards = function (cfg, states, h) {
    var rooms = cfg.rooms || [cfg.flat];
    var watch = [cfg.gid];
    rooms.forEach(function (r) {
      watch.push(r.rid); watch = watch.concat(r.lights);
      watch = watch.concat(scenesOf(h, states, r));
    });
    watch = watch.filter(function (w, i) { return w && watch.indexOf(w) === i && states[w]; });
    var ghost = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important;'
        + ' --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; width: 100% !important; max-width: none !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important;'
        + ' backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; will-change: auto !important; }',
      'ha-card.disabled { pointer-events: auto !important; }',
      'ha-card::before, ha-card::after { display: none !important; }',
      'ha-ripple { display: none !important; }',
      '#container { overflow: visible !important; }',
    ].join('\n');
    var cj = JSON.stringify(cfg);
    var mk = function (part, pad) {
      return {
        type: 'custom:button-card', entity: cfg.gid, triggers_update: watch,
        tap_action: { action: 'none' }, hold_action: { action: 'none' },
        show_icon: false, show_name: false, show_label: false, show_state: false,
        card_mod: { style: ghost },
        extra_styles: '@media (max-width: 760px) { ha-card { padding: ' + pad[1] + ' !important; } }',
        styles: {
          card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: pad[0] }, { overflow: 'visible' }],
          grid: [{ 'grid-template-areas': '"lps"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }],
          custom_fields: { lps: [{ 'justify-self': 'stretch' }, { overflow: 'visible' }] },
        },
        custom_fields: {
          lps: '[[[ return window._casoraLightSoft ? window._casoraLightSoft.render(' + cj + ', ' + JSON.stringify(part) + ', states, hass, this) : ""; ]]]',
        },
      };
    };
    return {
      hero: mk('hero', ['22px 14px 20px 14px', '39px 28px 20px 28px']),
      body: mk('body', ['4px 14px 12px 14px', '4px 28px 12px 28px']),
    };
  };

  /* ── Eingaben ── */
  var find = function (ev, a) {
    var p = (ev.composedPath && ev.composedPath()) || [ev.target];
    for (var i = 0; i < p.length; i++) if (p[i] && p[i].hasAttribute && p[i].hasAttribute(a)) return p[i];
    return null;
  };
  var act = function (el) {
    var d; try { d = JSON.parse(el.getAttribute('data-lps-tap')); } catch (e) { return; }
    var h = hassNow(); if (!h || !d || d.a === 'na') return;
    if (window.casoraHaptic) window.casoraHaptic('light');
    window._casoraSuppressDismiss = Date.now() + 600;
    if (d.a === 'toggle') {
      var row = el.closest && el.closest('.lps-row');
      // Rückfrage der Kachel („Vor dem Schalten fragen“) gilt auch hier.
      if (window.casoraAsksFirst && window.casoraAsksFirst(d.id)) {
        window.casoraConfirmSwitch(d.id, 'light.toggle').then(function (ok) {
          if (!ok) return;
          if (row) row.classList.toggle('on');
          h.callService('light', 'toggle', {}, { entity_id: d.id });
        });
        return;
      }
      if (row) row.classList.toggle('on');
      h.callService('light', 'toggle', {}, { entity_id: d.id });
    } else if (d.a === 'scope') {
      if (!d.id && Array.isArray(d.ids) && d.ids.length) {
        // Room without a group: any lamp on → all off, else all on.
        var onIds = d.ids.filter(function (x) { return h.states[x] && h.states[x].state === 'on'; });
        if (onIds.length) h.callService('light', 'turn_off', {}, { entity_id: onIds });
        else h.callService('light', 'turn_on', {}, { entity_id: d.ids });
      } else if (h.services && h.services.casora && h.services.casora.light_smart_toggle) h.callService('casora', 'light_smart_toggle', { light_entity: d.id });
      else h.callService('light', 'toggle', {}, { entity_id: d.id });
    } else if (d.a === 'scene') {
      el.classList.add('on');
      h.callService('scene', 'turn_on', {}, { entity_id: d.id });
    } else if (d.a === 'ct') {
      var sg = el.parentNode && el.parentNode.querySelectorAll('.lps-sg');
      if (sg) sg.forEach(function (x) { x.classList.toggle('on', x === el); });
      h.callService('light', 'turn_on', ctData(d.k, d.ids, h.states), { entity_id: d.ids });
    } else if (d.a === 'room') {
      /* Popup v3 (richtlinien §4.4): a room of the house is a sub page in the same popup – ‹ back to the rooms,
         label = the room, title = „Beleuchtung“ (owner, 03.11.2026). Without v3 the room chips stay and the room is a
         filter. Since the room chips went (review 2, DD-26) the filter alone left no way back to the room list. */
      var P3 = window.casoraPopup, cur3 = P3 && P3.current;
      if (v3On() && cur3 && P3.sub) {
        /* Issue 118 (maintainer, 02.11.2026): a room of one lamp opens that lamp's page straight away \u2013 the room's page
           only repeated it. Kicker = the room, title = the lamp, as from the room's page; \u2039 goes back to the house's
           list. One lamp: the room's only light that is no group with lamps of its own (a room group of one member is
           expanded to it already, a group without existing members is itself the lamp). */
        var one = S.oneLampOf(d.gid, d.idx, h.states);
        if (one && window._casoraNotifyOpenViaCard) {
          window._casoraLF = window._casoraLF || {};
          window._casoraLF[d.gid] = -1;
          // The tapped room names the lamp's page (review 03.11.2026: a lamp in no dashboard room said „Zuhause“).
          window._casoraBackNext = { fn: function () { P3.open(cur3); }, at: Date.now(), eyebrow: d.name || '',
            head: d.name ? { eyebrow: d.name, title: short(nameOf(one, h.states), d.name) } : null };
          window._casoraNotifyOpenViaCard(one, function (ok) { if (!ok && window.casoraPopup) window.casoraPopup.moreInfo(one); }, null, true);
          return;
        }
        window._casoraLF = window._casoraLF || {};
        window._casoraLF[d.gid] = d.idx;
        // Head as every light popup's (owner, 03.11.2026): label = the room, title = „Beleuchtung“.
        P3.sub(Object.assign({}, cur3, {
          title: tr('Beleuchtung'), eyebrow: d.name || cur3.eyebrow, head_fixed: true,
          // The room's own main switch (S.head), never the house's.
          head_switch: null,
          back: function () { if (window._casoraLF) window._casoraLF[d.gid] = -1; P3.open(cur3); },
        }));
        return;
      }
      document.dispatchEvent(new CustomEvent('ll-custom', { detail: { casora_lf_gid: d.gid, casora_lf_action: 'toggle', casora_lf_idx: d.idx } }));
    } else if (d.a === 'mi') {
      // Einzelne Lampe: Casoras Licht-Popup wie an der Kachel, HAs Dialog nur als Rückfall.
      if (window._casoraNotifyOpenViaCard) {
        window._casoraSuppressDismiss = Date.now() + 600;
        // Issue 126: the lamp's page keeps this list's order (S.keepOrder).
        var lst = el.parentNode ? el.parentNode.querySelectorAll('.lps-row > .lps-ic[data-lps-tap]') : [];
        S.rowOrder = Array.prototype.map.call(lst, function (x) { try { return JSON.parse(x.getAttribute('data-lps-tap')).id || null; } catch (e) { return null; } })
          .filter(Boolean);
        if (S.rowOrder.indexOf(d.id) < 0) S.rowOrder = null;
        // ‹ zurück ins Raum-Popup (17.10.2026), wie Raum → Heizkörper (openRoom) und Liste → Detail (casora-core.js).
        var P = window.casoraPopup, prev = P && P.current;
        // The lamp's page: label = the room of the list it was tapped in, title = the lamp without it (review 03.11.2026:
        // also a room group listed under another room). The house's own list names no room: the page names itself.
        var scL = S.cur ? scopeOf(S.cur) : null;
        var roomL = scL && !scL.house ? (scL.label || scL.name || '') : '';
        if (scL && scL.lamp) roomL = scL.label || '';
        window._casoraBackNext = prev ? { fn: function () { P.open(prev); }, at: Date.now(),
          head: roomL ? { eyebrow: roomL, title: short(nameOf(d.id, h.states), roomL) } : null } : null;
        window._casoraNotifyOpenViaCard(d.id, function (ok) { if (!ok && window.casoraPopup) window.casoraPopup.moreInfo(d.id); }, null, true);
        return;
      }
      var ha = document.querySelector('home-assistant');
      var pop = window.casoraPopup && window.casoraPopup.element;
      if (pop) pop._miOpenedAt = Date.now();
      if (ha) ha.dispatchEvent(new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId: d.id } }));
    }
  };
  var ts = null, tDone = 0;
  window.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches[0]; ts = t ? { x: t.clientX, y: t.clientY } : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchend', function (ev) {
    if (bar) return;
    var el = find(ev, 'data-lps-tap'); if (!el || !ts) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    if (t && (Math.abs(t.clientX - ts.x) > 10 || Math.abs(t.clientY - ts.y) > 10)) return;
    if (Date.now() - (window._casoraLastScrollTs || 0) < 400) return;
    tDone = Date.now(); if (ev.cancelable) ev.preventDefault(); ev.stopPropagation();
    act(el);
  }, { capture: true, passive: false });
  window.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var el = ev.composedPath ? ev.composedPath()[0] : ev.target;
    if (!el || !el.hasAttribute || !el.hasAttribute('data-lps-tap') || !/^(switch|button)$/.test(el.getAttribute('role') || '')) return;
    ev.preventDefault(); ev.stopPropagation();
    act(el);
  }, true);
  window.addEventListener('click', function (ev) {
    var el = find(ev, 'data-lps-tap'); if (!el) return;
    ev.preventDefault(); ev.stopPropagation();
    window._casoraSuppressDismiss = Date.now() + 600;
    if (Date.now() - tDone < 700) return;
    act(el);
  }, true);

  /* Helligkeit: Wert beim Ziehen zeigen, Dienst erst beim Loslassen. Am Handy
     entscheidet die erste Bewegung: waagrecht = Regler, senkrecht = Scrollen. */
  var bar = null;
  var barVal = function (b, x) {
    var r = b.el.getBoundingClientRect(); if (!r.width) return 0;
    return Math.max(0, Math.min(100, Math.round((x - r.left) / r.width * 100)));
  };
  var barPaint = function (b, v) {
    var i = b.el.querySelector('i'); if (i) i.style.width = v + '%';
    b.el.querySelectorAll('.v').forEach(function (s) { s.textContent = v + ' %'; });
    b.el.querySelectorAll('em').forEach(function (w) { w.textContent = word(v); });
    var k = b.el.querySelector('b'); if (k) k.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
    b.el.setAttribute('aria-valuenow', String(v));
  };
  var barStart = function (ev, x, y, touch) {
    var el = find(ev, 'data-lps-bar'); if (!el) return false;
    var spec; try { spec = JSON.parse(el.getAttribute('data-lps-bar')); } catch (e) { return false; }
    bar = { el: el, ids: spec.ids, x0: x, y0: y, live: !touch, v: null };
    window._casoraSuppressDismiss = Date.now() + 1500;
    if (!touch) { el.classList.add('drag'); bar.v = barVal(bar, x); barPaint(bar, bar.v); }
    ev.stopPropagation();
    return true;
  };
  var barEnd = function (x) {
    if (!bar) return; var b = bar; bar = null;
    b.el.classList.remove('drag');
    if (window.casoraHaptic) window.casoraHaptic('selection');
    if (b.v == null && x != null) { b.v = barVal(b, x); barPaint(b, b.v); }
    window._casoraSuppressDismiss = Date.now() + 600;
    var h = hassNow(); if (!h || b.v == null || !b.ids || !b.ids.length) return;
    if (b.v <= 0) h.callService('light', 'turn_off', {}, { entity_id: b.ids });
    else h.callService('light', 'turn_on', { brightness_pct: b.v }, { entity_id: b.ids });
  };
  window.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches[0]; if (t) barStart(ev, t.clientX, t.clientY, true);
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', function (ev) {
    if (!bar) return; var t = ev.touches && ev.touches[0]; if (!t) return;
    if (!bar.live) {
      var dx = Math.abs(t.clientX - bar.x0), dy = Math.abs(t.clientY - bar.y0);
      if (dy > 8 && dy > dx) { bar = null; return; }
      if (dx < 6) return;
      bar.live = true; bar.el.classList.add('drag');
    }
    if (ev.cancelable) ev.preventDefault(); ev.stopPropagation();
    bar.v = barVal(bar, t.clientX); barPaint(bar, bar.v);
  }, { capture: true, passive: false });
  window.addEventListener('touchend', function (ev) {
    if (!bar) return;
    var t = ev.changedTouches && ev.changedTouches[0];
    ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
    tDone = Date.now();
    barEnd(t ? t.clientX : null);
  }, { capture: true, passive: false });
  window.addEventListener('touchcancel', function () { if (bar) { bar.el.classList.remove('drag'); bar = null; } }, { capture: true, passive: true });
  window.addEventListener('mousedown', function (ev) { if (ev.button === 0 && barStart(ev, ev.clientX, ev.clientY, false)) ev.preventDefault(); }, true);
  window.addEventListener('mousemove', function (ev) { if (bar && bar.live) { bar.v = barVal(bar, ev.clientX); barPaint(bar, bar.v); } }, true);
  window.addEventListener('mouseup', function () { if (bar) barEnd(null); }, true);
})();
