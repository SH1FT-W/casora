// ── Mobile-Navigation unten (custom:casora-mobile-nav, 23.09.2026) ─────────────
// Schwebende Glas-Pille wie die Tablet-casora-nav, nur für das Mobile-Dashboard:
// Home (Filter "all" + nach oben), Räume (Menü nach oben → Raum-Overlay über
// input_select.casora_mobile_filter, wie die Raum-Überschriften), Szenen
// (room_scenes). Die Leiste wird an document.body gehängt (kein Stacking-Problem
// mit den Overlays); die Karte selbst ist nur ein Platzhalter/Abstand unten.
// ── Gemeinsame Szenenliste (24.09.2026) ────────────────────────────────────────
// Eine Quelle für: Szenen-Badge im Tablet/Desktop-Header (scene_entities der
// Home-View ruft window.casoraNavScenes auf), Tablet/Desktop-casora-nav und
// Mobile-Nav. Ausschließen über scenes.exclude in den Einstellungen. Automatisch raus: scene.casora*,
// versteckte/deaktivierte Szenen und *_restore_*-Schnappschüsse aus scene.create.
(function () {
  // Eigene Ausschlüsse: CASORA_SETTINGS.scenes.exclude (Studio → „Persönliches“, früher einstellungen.js).
  var SCENE_EXCLUDE = (((window.CASORA_SETTINGS || {}).scenes || {}).exclude || []).slice();
  var RESTORE = /(^|_)restore(_|$)/;
  window.casoraSceneExclude = SCENE_EXCLUDE;
  // The loader may start on the remembered settings and get newer ones later (casora-local.js): same array, new content.
  window.addEventListener('casora-settings-changed', function () {
    var now = (((window.CASORA_SETTINGS || {}).scenes || {}).exclude || []);
    SCENE_EXCLUDE.length = 0;
    Array.prototype.push.apply(SCENE_EXCLUDE, now);
  });
  window.casoraNavScenes = function (hass, extra) {
    var states = (hass && hass.states) || {};
    var reg = (hass && hass.entities) || {};
    var ex = SCENE_EXCLUDE.concat(Array.isArray(extra) ? extra : []);
    var name = function (id) { return (states[id].attributes && states[id].attributes.friendly_name) || id; };
    return Object.keys(states).filter(function (id) {
      if (id.indexOf('scene.') !== 0 || id.indexOf('scene.casora') === 0) return false;
      if (ex.indexOf(id) >= 0 || RESTORE.test(id.slice(6))) return false;
      var e = reg[id];
      return !(e && (e.hidden || e.hidden_by || e.disabled || e.disabled_by));
    }).sort(function (a, b) { return name(a).localeCompare(name(b)); });
  };
  /* casora-nav (casora-core, Tablet/Desktop): Szenenmenü mit derselben Ausschlussliste.
     Nur die Config für den einen Aufruf erweitern, casora-core selbst bleibt unverändert. */
  customElements.whenDefined('casora-nav').then(function () {
    var C = customElements.get('casora-nav');
    if (!C || !C.prototype._menuItems || C.prototype._casoraSceneWrap) return;
    var orig = C.prototype._menuItems;
    C.prototype._casoraSceneWrap = true;
    C.prototype._menuItems = function (route) {
      if (!route || !(route.menu === 'scenes' || !route.popup)) return orig.call(this, route);
      var saved = this._config;
      var cfg = saved || {};
      this._config = Object.assign({}, cfg, { scene_exclude: SCENE_EXCLUDE.concat(cfg.scene_exclude || []) });
      var items;
      try { items = orig.call(this, route); } finally { this._config = saved; }
      return (items || []).filter(function (it) { return !(it.id && RESTORE.test(String(it.id).slice(6))); });
    };
  });
})();

// ── Room list grouped by floor (#224, #157) ─────────────────────────────────────
// One rule for the phone's room sheet and the room bar's list (tablet, display): a house with HA floors gets one
// heading per floor (hass.floors in HA's own order, Settings › Areas), rooms without a floor last under "Weitere
// Räume". A room finds its HA area like the rest of the dashboard: area name or area id equal to the room's name
// (or path / filter key). No floors, no room on a floor or everything on one floor: the plain list as before.
//   window.casoraRoomArea(hass, names)          → area_id | null
//   window.casoraRoomFloors(hass, rooms, names) → [{ floor_id, title, rooms }] | null (null = no grouping)
//   window.casoraGroupRoomItems(hass, items)    → items with { header } rows in front of each group
// casora-room-floors:start
(function () {
  if (window.casoraRoomFloors) return;
  var T = function (de) { return window.casoraTr ? window.casoraTr(de) : de; };
  var fold = function (x) {
    return String(x == null ? '' : x).toLowerCase().trim()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[\u0370-\u1dff\u3040-\ud7ff]/g, function (c) { return c.charCodeAt(0).toString(16); })   // other scripts, as in casoraRoomKey (#396)
      .replace(/[^a-z0-9]+/g, '');
  };
  // Folded name → area id, names before ids (an area named "Büro" wins over another area whose id is "buero").
  var memo = { areas: null, idx: null };
  var indexOf = function (A) {
    if (memo.areas === A) return memo.idx;
    var idx = {};
    Object.keys(A).forEach(function (id) { var n = fold(A[id] && A[id].name); if (n && !idx[n]) idx[n] = id; });
    Object.keys(A).forEach(function (id) { var n = fold(id); if (n && !idx[n]) idx[n] = id; });
    memo = { areas: A, idx: idx };
    return idx;
  };
  window.casoraRoomArea = function (hass, names) {
    var A = (hass && hass.areas) || {}, idx = indexOf(A);
    for (var i = 0; i < (names || []).length; i++) {
      var n = fold(names[i]);
      if (n && idx[n]) return idx[n];
    }
    return null;
  };
  var namesOf = function (r) {
    return [r.name, r.label, r.room_name, r.path, typeof r.key === 'string' ? r.key.replace(/^room_/, '') : null];
  };
  window.casoraRoomFloors = function (hass, rooms, names) {
    var F = (hass && hass.floors) || {}, A = (hass && hass.areas) || {};
    var fids = Object.keys(F);
    if (!fids.length || !rooms || !rooms.length) return null;
    var by = {}, other = [], any = false;
    rooms.forEach(function (r) {
      var a = window.casoraRoomArea(hass, names ? names(r) : (r.names || namesOf(r)));
      var f = a && A[a] ? A[a].floor_id : null;
      if (f && F[f]) { (by[f] = by[f] || []).push(r); any = true; } else other.push(r);
    });
    if (!any) return null;
    var groups = fids.filter(function (f) { return by[f]; }).map(function (f) {
      return { floor_id: f, title: String((F[f] && F[f].name) || f), rooms: by[f] };
    });
    if (other.length) groups.push({ floor_id: null, title: T('Weitere Räume'), rooms: other });
    return groups.length > 1 ? groups : null;
  };
  window.casoraGroupRoomItems = function (hass, items) {
    var g = window.casoraRoomFloors(hass, items);
    if (!g) return items;
    var out = [];
    g.forEach(function (x) { out.push({ header: x.title, floor_id: x.floor_id }); out.push.apply(out, x.rooms); });
    return out;
  };
})();
// casora-room-floors:end

(function () {
  if (customElements.get('casora-mobile-nav')) return;
  var FILTER = 'input_select.casora_mobile_filter';
  /* Beschriftung in der HA-Sprache (Deutsch ist die Quellsprache der Phrasen). */
  var T = function (de) { return window.casoraTr ? window.casoraTr(de) : de; };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* SF-Symbol-SVGs aus /casora_assets/icons (bathroom.svg selbst gezeichnet, gleicher Stil). */
  var SFI = '/casora_assets/icons/';
  /* The bar's own glyphs travel inline (Prüfung 2 DH-17/fam-18): fetched as files they stood as empty
     circles for a second or two on a cold start. Scenes use the palette (mdi), as everywhere else in Casora. */
  var svgUri = function (body) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.2 -0.2 24.4 24.4" fill="none" stroke="#000" '
      + 'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>');
  };
  var INLINE = {
    rooms: svgUri('<rect x="3" y="3" width="18" height="18" rx="4.2"/><path d="M12.6 3v8.4M3 11.4h18M9.2 11.4V21"/>'),
  };
  window.casoraNavGlyph = function (name) { return INLINE[name] || null; };
  /* Seitenverhältnis (viewBox B/H) je SVG: gleiche optische Größe statt "contain" (Bett ist breit, Kühlschrank hoch). */
  var SF_RATIO = { 'living-room': 1.147, kitchen: 0.627, desktop: 1.144, bedroom: 1.518, bathroom: 1.048,
    'door-open': 0.716, 'laundry-room': 1.051, plant: 1.154 };
  var ROOM_ICON = { wohnzimmer: SFI + 'living-room.svg', kueche: SFI + 'kitchen.svg', buero: SFI + 'desktop.svg', schlafzimmer: SFI + 'bedroom.svg',
    badezimmer: SFI + 'bathroom.svg', kinderzimmer: SFI + 'kids-room.svg', flur: SFI + 'door-open.svg', hauswirtschaftsraum: SFI + 'laundry-room.svg', terrasse: SFI + 'plant.svg' };

  var css = function () {
    if (document.getElementById('casora-mnav-css')) return;
    var st = document.createElement('style');
    st.id = 'casora-mnav-css';
    st.textContent = ''
      + '.hmn-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(6px + env(safe-area-inset-bottom, 0px) * 0.4);z-index:100;'
      +   'width:min(calc(100vw - 32px), 280px);height:60px;border-radius:30px;box-sizing:border-box;padding:6px;display:flex;gap:4px;'
      +   'background:var(--casora-mnav-bg, rgba(40,40,44,0.55));backdrop-filter:blur(28px) saturate(180%);-webkit-backdrop-filter:blur(28px) saturate(180%);'
      +   'box-shadow:0 10px 30px -10px rgba(0,0,0,0.55), inset 0 0.5px 0 rgba(255,255,255,0.22);'
      +   'font-family:var(--primary-font-family, system-ui);transition:opacity .3s ease, transform .5s cubic-bezier(.22,1.3,.36,1);}'
      /* Toasts (HA's notification stack, casora-core.js casoraNotice) stand above the bar, not on it (fam-20). */
      + 'html:has(.hmn-bar:not(.hmn-hidden)){--casora-toast-lift:72px;}'
      + '.hmn-bar.hmn-hidden{opacity:0;pointer-events:none;transform:translateX(-50%) translateY(calc(100% + 40px));transition:opacity .22s ease .06s, transform .28s cubic-bezier(.4,0,1,1);}'
      + '.hmn-btn{flex:1 1 0;border:0;background:transparent;color:var(--casora-mnav-fg, rgba(255,255,255,0.72));border-radius:24px;display:flex;flex-direction:column;'
      +   'align-items:center;justify-content:center;gap:2px;font:inherit;font-size:11px;font-weight:500;letter-spacing:.01em;'
      +   'cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .2s ease,color .2s ease;}'
      + '.hmn-btn ha-icon{--mdc-icon-size:24px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;line-height:0;}'
      + '.hmn-btn.on{background:var(--casora-mnav-on-fill, rgba(255,255,255,0.14));color:var(--casora-mnav-label-on, var(--casora-mnav-fg-on, #fff));font-weight:var(--casora-mnav-label-on-weight, 500);}'
      + '.hmn-btn .hmn-svg{width:24px;height:24px;display:block;background:currentColor;-webkit-mask:var(--hmn-svg) center/contain no-repeat;mask:var(--hmn-svg) center/contain no-repeat;}'
      + '.hmn-btn.on ha-icon,.hmn-btn.on .hmn-svg{color:var(--casora-mnav-icon-on, var(--casora-color-teal, #00C3D0));}'
      + '.hmn-btn:active{background:var(--casora-mnav-press-fill, rgba(255,255,255,0.20));}'
      + '.hmn-btn>span:not(.hmn-bic){max-width:100%;padding:0 4px;box-sizing:border-box;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '.hmn-menu{position:fixed;z-index:152;transform:translateY(8px);opacity:0;'
      +   'bottom:calc(76px + env(safe-area-inset-bottom, 0px) * 0.4);width:max-content;min-width:170px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:var(--casora-mnav-menu-pad, 6px);'
      +   'border-radius:26px;background:var(--casora-mnav-menu-bg, rgba(40,40,44,0.72));backdrop-filter:blur(28px) saturate(180%);-webkit-backdrop-filter:blur(28px) saturate(180%);'
      +   'box-shadow:0 14px 40px -12px rgba(0,0,0,0.6), inset 0 0.5px 0 rgba(255,255,255,0.22);font-family:var(--primary-font-family, system-ui);'
      +   'transition:opacity .18s ease, transform .22s cubic-bezier(.2,.8,.3,1);max-height:calc(100vh - 160px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}'
      + '.hmn-menu.open{opacity:1;transform:translateY(0);}'
      /* Hintergrund-Scrim wie bei den Casora-Popups (gleiche Tönung/Blur, gleiche Kurven; Werte kommen aus dem Theme). */
      + '.hmn-scrim{position:fixed;inset:0;z-index:150;opacity:0;touch-action:none;overscroll-behavior:none;background:var(--hmn-scrim, rgba(0,0,0,0.40));'
      +   'backdrop-filter:var(--hmn-scrim-bd, blur(6px) saturate(1.35));-webkit-backdrop-filter:var(--hmn-scrim-bd, blur(6px) saturate(1.35));'
      +   'transition:opacity 480ms cubic-bezier(0.25, 0.6, 0.3, 1);}'
      /* Scrim muss über der sticky Badge-Karte (z 100) und der Glocken-Pille (z 113) liegen; Leiste nur bei offenem Menü darüber. */
      + '.hmn-bar.hmn-up{z-index:151;}'
      /* Raum-/Kategorie-Seiten scrollen in einer eigenen festen Ebene: Safaris Glas-Unschärfe erfasst sie nicht,
         die Kacheln lagen scharf auf der Leiste. Dort die Leiste fast deckend. */
      + '.hmn-bar.hmn-over{background-color:var(--casora-mnav-pane, var(--casora-mnav-over, rgba(30,33,38,0.9))) !important;}'
      + '.hmn-scrim.open{opacity:1;}'
      + '.hmn-scrim.out{transition-duration:220ms;}'
      + '.hmn-item .hmn-sub{display:block;font-size:12px;line-height:14px;color:var(--casora-mnav-fg-sub, rgba(255,255,255,0.55));margin-top:1px;}'
      + '.hmn-item span{white-space:nowrap;}'
      /* Lange Raumnamen (Stresshaus): mit … kürzen statt über den Menürand zu laufen – 30.09.2026. */
      + '.hmn-item>span{min-width:0;overflow:hidden;text-overflow:ellipsis;}'
      + '.hmn-item{display:grid;grid-template-columns:var(--casora-menu-ic-col, 22px) minmax(0,1fr);align-items:center;column-gap:var(--casora-menu-ic-gap, 14px);width:100%;height:var(--casora-menu-row-h, 48px);min-height:var(--casora-menu-row-h, 48px);padding:var(--casora-mnav-item-pad, 0 20px 0 14px);line-height:19px;'
      +   'border:0;border-radius:var(--casora-mnav-item-radius, var(--casora-menu-item-radius, 20px));background:transparent;color:var(--casora-mnav-fg-on, #fff);font:inherit;font-size:15px;font-weight:var(--casora-menu-item-weight, inherit);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;}'
      + '.hmn-item ha-icon{--mdc-icon-size:20px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;line-height:0;color:color-mix(in srgb, var(--casora-mi-tone, transparent) var(--casora-menu-tone-mix, 0%), var(--casora-mnav-fg-icon, rgba(255,255,255,0.8)));}'
      + '.hmn-item.on{background:var(--casora-mnav-on-fill, rgba(255,255,255,0.14));}'
      /* Schriftstärke der Menüzeilen: Weich wie die Menüs der Desktop-Raumleiste (normal, aktiv 500). */
      + '.hmn-item{font-weight:var(--casora-mnav-item-weight, var(--casora-menu-item-weight, inherit));}'
      + '.hmn-item.on{font-weight:var(--casora-mnav-item-on-weight, var(--casora-mnav-item-weight, var(--casora-menu-item-weight, inherit)));}'
      + '.hmn-item .hmn-svg{width:20px;height:20px;display:block;background:color-mix(in srgb, var(--casora-mi-tone, transparent) var(--casora-menu-tone-mix, 0%), var(--casora-mnav-fg-icon, rgba(255,255,255,0.8)));-webkit-mask:var(--hmn-svg) center/contain no-repeat;mask:var(--hmn-svg) center/contain no-repeat;}'
      + '.hmn-item.on ha-icon{color:color-mix(in srgb, var(--casora-mi-tone, transparent) var(--casora-menu-tone-mix, 0%), var(--casora-color-teal, #00C3D0));}'
      + '.hmn-item.on .hmn-svg{background:color-mix(in srgb, var(--casora-mi-tone, transparent) var(--casora-menu-tone-mix, 0%), var(--casora-color-teal, #00C3D0));}'

      + '.hmn-item:active{background:var(--casora-mnav-press-fill, rgba(255,255,255,0.20));}'
      /* Weich (1.0.7, Entwurf B „Nur Symbole“): kompakte Kapsel nur mit Symbolen; das aktive Ziel wird zur
         Pille mit Wort. Richtung 1 „Weiße Pille“ (08.10.2026, passend zum C-Blatt): jede Taste trägt den
         Sand-Kreis 36 der C-Zeile (hmn-bic) mit dunkler Glyphe 22; die aktive Taste ist die gewählte C-Zeile –
         weiße Pille (--casora-entity-background-active, weicher Schatten), Kreis in Ton mit weißer Glyphe,
         Name 15/600. Maße bleiben: Platte 60/30, Innenrand 6, Tasten 58 × 48, Radius 24 = 30 − 6,
         Kreis 18 = 24 − 6 (konzentrisch). Klasse hmn-ic setzt _render(), solange das Weich-Design aktiv ist. */
      + '.hmn-bic{display:contents;}'
      + '.hmn-bar.hmn-ic{width:auto;max-width:calc(100vw - 32px);gap:2px;}'
      + '.hmn-bar.hmn-ic .hmn-btn{flex:none;width:58px;flex-direction:row;gap:10px;padding:0;}'
      + '.hmn-bar.hmn-ic .hmn-btn>span:not(.hmn-bic){display:none;}'
      + '.hmn-bar.hmn-ic .hmn-bic{display:flex;flex:none;box-sizing:border-box;width:var(--casora-ic-row, 36px);height:var(--casora-ic-row, 36px);border-radius:50%;align-items:center;justify-content:center;'
      +   'background:var(--casora-icon-circle-bg, rgba(140,115,90,0.12));color:var(--casora-popup-tiles-text-primary, var(--casora-mnav-fg, currentColor));transition:background .2s ease,color .2s ease;}'
      + '.hmn-bar.hmn-ic .hmn-bic ha-icon{--mdc-icon-size:22px;width:22px;height:22px;color:inherit;}'
      + '.hmn-bar.hmn-ic .hmn-bic .hmn-svg{width:22px;height:22px;color:inherit;background:currentColor;}'
      + '.hmn-bar.hmn-ic .hmn-btn.on{width:auto;min-width:58px;padding:0 18px 0 6px;'
      +   'background:var(--casora-entity-background-active, var(--casora-mnav-pill, #FFFDF9));color:var(--casora-entity-name-active, var(--casora-mnav-pill-ink, #2E2721));'
      +   'box-shadow:var(--button-card-box-shadow-active-mobile, none);}'
      + '.hmn-bar.hmn-ic .hmn-btn.on .hmn-bic{background:var(--casora-primary-disc, var(--primary-color, #B67A50));color:var(--casora-on-primary, #fff);}'
      + '.hmn-bar.hmn-ic .hmn-btn.on>span:not(.hmn-bic){display:block;font-size:var(--casora-fs-row, 15px);font-weight:600;padding:0;letter-spacing:-0.01em;max-width:150px;}'
      + '.hmn-bar.hmn-ic .hmn-btn:not(.on):active{background:var(--casora-mnav-press-fill, rgba(255,255,255,0.20));}'
      /* 1.3 Tokens: Druck wie alle Tasten (nur Casora/Nebel – Klasse hmn-ic). */
      + '.hmn-bar.hmn-ic .hmn-btn{transition:background .2s ease,color .2s ease,transform var(--casora-dur-feedback, .16s) var(--casora-ease-feedback, ease);}'
      + '.hmn-bar.hmn-ic .hmn-btn:active{transform:scale(var(--casora-press-scale, .97));}'
      + '.hmn-bar.hmn-ic .hmn-btn.on:active{filter:brightness(.94);}'
      /* Handy-Leiste B (1.3, nur Casora/Nebel): Glocke und ⋯ (die Kopf-Kapsel samt Halter aus filter-overlay)
         wandern rechts in die Leiste, hinter einen Trenner; oben bleiben nur Titel und Wetter. Alle Tasten
         50 breit (Ziel 50 × 48), die aktive nur als weiße Pille mit Ton-Kreis – ihr Name steht schon groß
         als Seitentitel darüber („Zuhause“ doppelt, Entwurf nav-h-B). Die Kapsel liest die --casora-mchrome-*-Werte. */
      + '.hmn-sep,.hmn-dock{display:none;}'
      /* The capsule waits hidden until it sits here (casora_mobile_chrome, 31.10.2026). */
      + '.hmn-dock{--casora-mchrome-vis:visible;}'
      + '.hmn-bar.hmn-act .hmn-sep{display:block;flex:none;align-self:center;width:1px;height:24px;margin:0 3px;background:var(--casora-pill-divider, rgba(255,255,255,0.18));}'
      + '.hmn-bar.hmn-act .hmn-dock{display:flex;align-items:center;flex:none;height:48px;'
      +   '--casora-mchrome-glass:none;--casora-mchrome-btn-fill:var(--casora-icon-circle-bg, rgba(140,115,90,0.12));--casora-mchrome-btn:36px;'
      +   '--casora-mchrome-slot-pad:7px;--casora-mchrome-pad:0;--casora-mchrome-gap:2px;--casora-chrome-hit:6px;--casora-chrome-hit-pe:auto;--casora-mchrome-bell:19px;--casora-mchrome-dots:18px;--casora-mchrome-assist:18px;'
      +   '--casora-mchrome-sep-vis:hidden;--casora-mchrome-edit-ml:0px;--casora-bell-dot-top:6px;--casora-bell-dot-right:8px;'
      +   '--casora-mchrome-count-top:-2px;--casora-mchrome-count-right:-2px;}'
      + '.hmn-bar.hmn-act .hmn-dock>div{position:relative!important;top:auto!important;right:auto!important;left:auto!important;z-index:auto!important;display:flex;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-btn{width:50px;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-btn.on{width:50px;min-width:50px;padding:0;justify-content:center;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-btn.on>span:not(.hmn-bic){display:none;}'
      /* Phone bar A (08.11.2026): the three destinations are one segment on a sand track with a sliding marker, like the
         popup segments; the tools behind it are flat symbols. Without the Casora look the track does not exist. */
      + '.hmn-seg{display:contents;}.hmn-pill{display:none;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-seg{display:flex;position:relative;flex:none;gap:2px;height:48px;border-radius:24px;background:var(--casora-icon-circle-bg, rgba(140,115,90,0.12));}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-pill{display:block;position:absolute;left:0;top:0;width:50px;height:48px;border-radius:24px;pointer-events:none;'
      +   'background:var(--casora-soft-row-active, var(--casora-entity-background-active, #FFFDF9));box-shadow:var(--casora-soft-row-active-shadow, none);'
      +   'transform:translateX(calc(var(--hmn-i, 0) * 52px));transition:transform var(--casora-nav-indicator-duration, .42s) var(--casora-nav-indicator-ease, ease),opacity .18s ease;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-seg[data-none] .hmn-pill{opacity:0;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-btn{position:relative;z-index:1;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-btn .hmn-bic{background:transparent;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-btn.on{background:transparent;box-shadow:none;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-btn.on .hmn-bic{background:var(--casora-primary-disc, var(--primary-color, #B67A50));color:var(--casora-on-primary, #fff);}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-sep{display:none;}'
      + '.hmn-bar.hmn-act.hmn-ic .hmn-dock{--casora-mchrome-btn-fill:transparent;margin-left:2px;}'
      /* Narrow phones: three tools only fit with less room beside the bar. */
      + '@media (max-width:362px){.hmn-bar.hmn-act.hmn-ic{max-width:calc(100vw - 12px);}}'
      + '@media (prefers-reduced-motion:reduce){.hmn-bar.hmn-act.hmn-ic .hmn-pill{transition:none;}}'
      /* Casora/Weich (Richtung C „Leicht“, 08.10.2026): Räume und Szenen als Blatt wie ein Casora-Handy-Popup –
         volle Breite, unten bündig, nur oben rund (--casora-sheet-radius), Griff wie der Popup-Griff, Titel
         mittig mit Etikett. Zeilen 52 px ohne Platten (Pille 26 = Kreis 18 + 8 Innenabstand, konzentrisch);
         nur der offene Raum bekommt die Fläche der gewählten Popup-Zeile.
         Die Klasse hmn-sheet setzt _openSheet(), nur solange das Weich-Design aktiv ist. */
      /* Schwebend über der Leiste statt ganzflächig (Wunsch 08.10.2026: „wie früher kleiner“): Breite und Höhe
         nach Inhalt (mittig, 260 bis 420 px), ringsum rund, die Leiste bleibt sichtbar darunter. */
      + '.hmn-menu.hmn-sheet{left:0;right:0;bottom:calc(76px + env(safe-area-inset-bottom, 0px) * 0.4);margin:0 auto;width:max-content;min-width:260px;max-width:min(420px, calc(100vw - 24px));padding:0;overscroll-behavior:contain;'
      /* dk-10 (1.3): Radius konzentrisch zur Zeilen-Pille (26) plus Listenrand 8 = 34 – seit den Tokens
         (um-tokens) aus --casora-menu-radius wie Glocke und ⋯-Menü, Schatten „schwebend“. */
      +   'border-radius:var(--casora-menu-radius, 34px) !important;box-shadow:var(--casora-window-shadow, 0 18px 44px -14px rgba(60,40,20,0.35)) !important;'
      +   'display:flex;flex-direction:column;overflow:hidden;opacity:0;'
      +   'max-height:min(520px, calc(100vh - max(env(safe-area-inset-top, 0px), 12px) - 150px));'
      +   'max-height:min(520px, calc(100dvh - max(env(safe-area-inset-top, 0px), 12px) - 150px));'
      +   'transform:translateY(10px) scale(.98);transform-origin:50% 100%;transition:transform var(--casora-dur-enter, .26s) var(--casora-ease-enter, cubic-bezier(.2,.9,.25,1)), opacity .18s ease;color:var(--casora-mnav-fg-on, #fff);}'
      + '.hmn-menu.hmn-sheet.open{transform:none;opacity:1;}'
      + '.hmn-menu.hmn-sheet.hmn-drag{transition:none;}'
      /* #224: the room bar's list (tablet, display) drops from the Home button; top/left/max-height come from _place. */
      + '.hmn-menu.hmn-sheet.hmn-drop{right:auto;bottom:auto;margin:0;transform:translateY(-10px) scale(.98);transform-origin:var(--hmn-origin, 50%) 0;}'
      + '.hmn-menu.hmn-sheet.hmn-drop.open{transform:none;}'
      /* Liste: 10 px Luft zum Blattrand; position:relative, damit offsetTop der Zeilen in der Liste zählt (Mittigstellen). */
      + '.hmn-list{position:relative;flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;'
      +   'padding:var(--casora-space-2, 8px);box-sizing:border-box;}'
      + '.hmn-empty{padding:4px 10px 12px;font-size:var(--casora-fs-row, 15px);color:var(--casora-mnav-fg-sub, rgba(255,255,255,0.55));}'
      /* P-V6: Gruppenüberschrift im Szenen-Menü (Raum / Ganzes Haus), eingerückt wie der Zeilentext. */
      + '.hmn-ghead{padding:var(--casora-space-3, 10px) 14px var(--casora-space-1, 4px) var(--casora-space-4, 16px);font-size:var(--casora-fs-sub, 13px);line-height:16px;font-weight:600;letter-spacing:-0.01em;color:var(--casora-mnav-fg-sub, rgba(255,255,255,0.55));}'
      + '.hmn-ghead:first-child{padding-top:4px;}'
      /* Zeile (Räume und Szenen gleich): Kreis 36 | Name | Zustand rechts. Innenabstand links 8 wie
         Kreis-Radius 18 zur Pille 26; Abstand Kreis–Text ebenfalls 8. */
      + '.hmn-sheet .hmn-item.hmn-row{grid-template-columns:var(--casora-ic-row, 36px) minmax(0,1fr) auto;column-gap:var(--casora-space-2, 8px);height:52px;min-height:52px;'
      +   'padding:0 var(--casora-space-4, 14px) 0 var(--casora-space-2, 8px);border-radius:var(--casora-menu-row-radius, 26px);font-size:var(--casora-fs-row, 15px);line-height:20px;letter-spacing:-0.01em;background:transparent;'
      +   'font-weight:600;transition:transform var(--casora-dur-feedback, .14s) var(--casora-ease-feedback, ease), background-color var(--casora-dur-feedback, .14s) var(--casora-ease-feedback, ease);}'
      /* Offener Raum = gewählte Popup-Zeile: Weiß mit weichem Schatten, Name/Zustand in den Aktiv-Farben. */
      + '.hmn-sheet .hmn-item.hmn-row.on{font-weight:600;background:var(--casora-entity-background-active, var(--casora-mnav-on-fill, rgba(255,255,255,0.14)));'
      +   'box-shadow:var(--button-card-box-shadow-active-mobile, none);color:var(--casora-entity-name-active, inherit);}'
      /* Symbolkreis im Blatt: eigene Klasse hmn-sic – „hmn-ic“ trägt im Weich-Design die Leiste selbst,
         die Regel hatte sie in 1.1.1 auf 40 px Höhe, rund und eingefärbt gezogen (Hotfix 1.1.2).
         Räume: Sand-Kreis mit dunkler Glyphe wie die Popup-Zeilen, Ton nur im offenen Raum.
         Szenen (hmn-tone): Kreis in der Studio-Farbe der Szene (_sceneTone), weiße Glyphe. */
      + '.hmn-sic{flex:none;box-sizing:border-box;width:var(--casora-ic-row, 36px);height:var(--casora-ic-row, 36px);border-radius:50%;display:flex;align-items:center;justify-content:center;'
      +   'background:var(--casora-icon-circle-bg, rgba(140,115,90,0.12));color:var(--casora-popup-tiles-text-primary, currentColor);}'
      + '.hmn-sheet .hmn-item .hmn-sic ha-icon{--mdc-icon-size:20px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;line-height:0;color:inherit;}'
      + '.hmn-sheet .hmn-item .hmn-sic .hmn-svg{width:20px;height:20px;display:block;background:currentColor;-webkit-mask:var(--hmn-svg) center/contain no-repeat;mask:var(--hmn-svg) center/contain no-repeat;}'
      /* Same ink on the theme colour as the active button in the bar. */
      + '.hmn-row.on .hmn-sic{background:var(--hmn-tone, var(--casora-primary-disc, var(--primary-color, #B67A50)));color:var(--casora-msheet-on-ink, var(--casora-on-primary, #fff));}'
      /* dk-17 (1.3): Szenen immer in ihrer Studio-Farbe wie das Szenen-Badge; P-V8: die laufende Szene zusätzlich
         mit leicht in ihrer Farbe getönter Zeile. */
      + '.hmn-row.hmn-tone .hmn-sic{background:var(--hmn-tone);color:var(--casora-msheet-on-ink, #fff);}'
      + '.hmn-sheet[data-kind=scenes] .hmn-item.hmn-row.hmn-tone.on{background:color-mix(in srgb, var(--hmn-tone) var(--casora-scene-on-tint, 18%), transparent);}'
      + '.hmn-txt{display:flex;flex-direction:column;min-width:0;}'
      + '.hmn-name{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
      /* Zustand rechts als kleiner Wert in Text 2 (wie ein Badge-Wert); im offenen Raum in der Aktiv-Zustandsfarbe. */
      + '.hmn-sheet .hmn-sub{display:block;min-width:0;max-width:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--casora-fs-sub, 13px);line-height:16px;font-weight:500;'
      +   'margin:0 0 0 var(--casora-space-5, 20px);font-variant-numeric:tabular-nums;color:var(--casora-text-2, var(--casora-mnav-fg-sub, rgba(255,255,255,0.55)));}'
      + '.hmn-sheet .hmn-row.on .hmn-sub{color:var(--casora-entity-state-active-color, var(--casora-text-2, inherit));}'
      /* Tipp-Rückmeldung wie die Popup-Zeilen: Fläche hinterlegen und leicht schrumpfen (auch per Klasse, falls :active am Handy nicht greift). */
      + '.hmn-sheet .hmn-item.hmn-row:active,.hmn-sheet .hmn-item.hmn-row.hmn-press{background:var(--casora-mnav-press-fill, rgba(255,255,255,0.20));transform:scale(var(--casora-press-scale, .985));}'
      + '.hmn-sheet .hmn-item.hmn-row.on:active,.hmn-sheet .hmn-item.hmn-row.on.hmn-press{background:var(--casora-entity-background-active, var(--casora-mnav-on-fill, rgba(255,255,255,0.14)));filter:brightness(.97);}'
      /* D4 (1.2): die weiße Platte heißt nur „hier bist du“ (Räume). Aktive Szenen ohne Platte: Kreis voll in
         der Szenenfarbe, „Aktiv“ rechts im Akzent. */
      + '.hmn-sheet[data-kind=scenes] .hmn-item.hmn-row.on{background:transparent;box-shadow:none;color:inherit;}'
      + '.hmn-sheet[data-kind=scenes] .hmn-row.on .hmn-sub{color:var(--primary-color, #B67A50);font-weight:600;}'
      + '.hmn-sheet[data-kind=scenes] .hmn-item.hmn-row.on:active,.hmn-sheet[data-kind=scenes] .hmn-item.hmn-row.on.hmn-press{background:var(--casora-mnav-press-fill, rgba(255,255,255,0.20));filter:none;}';
    document.head.appendChild(st);
  };

  var PRELOADED = {};
  class CasoraMobileNav extends HTMLElement {
    setConfig(cfg) { this._cfg = cfg || {}; this._rooms = window.casoraNavRooms ? window.casoraNavRooms(cfg.rooms) : cfg.rooms || []; this._homeText(); this._preload(); }
    /* Raum-Symbole vorab laden (Nutzertest 06.10.2026): beim ersten Öffnen des Räume-Menüs standen sonst
       kurz leere Kreise da, bis die SVGs (mask-image) aus dem Netz kamen. */
    _preload() {
      var self = this;
      setTimeout(function () {
        (self._rooms || []).forEach(function (r) {
          var ic; try { ic = self._roomIcon(r); } catch (e) { return; }
          if (ic && ic.charAt(0) === '/' && !PRELOADED[ic]) { PRELOADED[ic] = new Image(); PRELOADED[ic].src = ic; }
        });
      }, 0);
    }
    /* Home-Knopf heißt wie die Übersicht: eigener Name (home_label, vom Studio gesetzt) wie getippt,
       sonst „Home“ übersetzt („Zuhause“) – wie die Pille der Desktop-Leiste. */
    _homeText() {
      var s = this._bHome && this._bHome.querySelector(':scope > span:not(.hmn-bic)');
      if (!s) return;
      var own = this._cfg && typeof this._cfg.home_label === 'string' ? this._cfg.home_label.trim() : '';
      /* Regel wie überall (casoraRoomName): übersetzt nur mit home_auto (von Casora angelegt,
         unverändert); ohne Markierung steht „Home“ wie gespeichert (04.10.2026). */
      var r = window.casoraRoomName ? window.casoraRoomName(own || 'Home',
        { casora_auto_name: !own && this._cfg && this._cfg.home_auto ? 'home' : undefined, name_literal: !!own }) : null;
      var t = r ? r.text : (own || T('Home'));
      if (r && r.literal) s.setAttribute('data-no-i18n', ''); else s.removeAttribute('data-no-i18n');
      if (s.textContent !== t) s.textContent = t;
      if (this._bHome.getAttribute('aria-label') !== t) this._bHome.setAttribute('aria-label', t);
    }
    getCardSize() { return 1; }
    connectedCallback() {
      css();
      /* Platzhalter im Fluss: Abstand unten, damit die letzte Kachel nicht unter der Leiste liegt. */
      this.style.display = 'block';
      this.style.height = 'calc(84px + env(safe-area-inset-bottom, 0px))';
      if (!this._bar) this._build();
      if (!this._bar.isConnected) document.body.appendChild(this._bar);  // casora-window: none, the bar translates itself (casoraRoomName keeps own room names, r502); watched, it flickered on every hass update
      /* Raum-/Kategorie-Seiten (filter-overlay) scrollen in einem eigenen Fenster: ohne diesen Platz
         unten bleibt die letzte Kachelreihe dauerhaft unter der Leiste liegen. */
      document.documentElement.style.setProperty('--casora-mobile-nav-space', 'calc(84px + env(safe-area-inset-bottom, 0px))');
      /* Die jeweils letzte verbundene Leiste besitzt die Werte am <html>: beim Neuladen räumte die alte Leiste
         (verzögert) erst auf, nachdem die neue sie gesetzt hatte – oben blieb der alte, große Kopfabstand (11.10.2026). */
      this._takeOver();
      window._hmnExt = function (kind, on) { var o = window._hmnOwner; if (o && o.isConnected && o._bar) o._ext(kind, on); };
      var me = this;
      [0, 300, 1000, 2500, 4000].forEach(function (t) { setTimeout(function () { if (me.isConnected && me._bar) me._syncDock(); }, t); });
      /* Sicherung: sitzt die Kapsel unten in der Leiste, gilt oben 8px – setzt irgendwer (Zeitgeber, alte Leiste,
         HA beim Theme-Anwenden) danach wieder den großen Abstand, sofort zurück (Kopf rutschte am iPhone, 11.10.2026). */
      if (!window._hmnResvObs) {
        var root = document.documentElement;
        window._hmnResvObs = new MutationObserver(function () {
          if (!(window._casoraSoft && window._casoraSoft()) || !document.querySelector('.hmn-dock button-card')) return;
          // Already 8px inline: setting it again changes nothing. Skips a forced style recalculation on every
          // style change of <html> (popups lock the page scroll there on each open).
          if (root.style.getPropertyValue('--casora-mhead-reserve').trim() === '8px') return;
          if (getComputedStyle(root).getPropertyValue('--casora-mhead-reserve').trim() !== '8px') root.style.setProperty('--casora-mhead-reserve', '8px', 'important');
        });
        window._hmnResvObs.observe(root, { attributes: true, attributeFilter: ['style'] });
      }
      this._bindScroll();
      this._bindIdle();
      if (window._casoraFilter && !this._fOff) { var me = this; this._fOff = window._casoraFilter.onChange(function () { me._render(); }); }
      this._render();
    }
    /* Wie Tablet-Auto-Home: nach idle_home_minutes (Standard 2, 0 = aus) ohne Bedienung zurück zu Home.
       Nur wenn DIESES Gerät die aktuelle Ansicht gewählt hat (_mine) – der Filter-Helfer ist geräteübergreifend,
       ein ruhendes Handy soll kein anderes aus dem Raum werfen. Ein offenes Casora-Popup hält den Timer an. */
    _bindIdle() {
      if (this._idleIv) return;
      var self = this;
      this._lastAct = Date.now();
      this._bump = function (e) { self._lastAct = Date.now(); if (e) self._tapAt = self._lastAct; };
      ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (t) { window.addEventListener(t, self._bump, { capture: true, passive: true }); });
      this._idleCheck = function () {
        var min = self._cfg.idle_home_minutes != null ? Number(self._cfg.idle_home_minutes) : 2;
        var cur = self._cur();
        if (!min || !self.isConnected || cur === 'all' || cur !== self._mine) { self._bump(); return; }
        if (window.casoraPopup && window.casoraPopup.surface) { self._bump(); return; }
        if (Date.now() - self._lastAct < min * 60000) return;
        self._closeMenu(); self._set('all'); self._mine = null;
        try { window.scrollTo(0, 0); } catch (e) {}
        self._bump();
      };
      this._idleIv = setInterval(this._idleCheck, 10000);
      this._onVis = function () { if (!document.hidden) self._idleCheck(); };
      document.addEventListener('visibilitychange', this._onVis);
    }
    /* Beim Runterscrollen ausblenden, beim Hochscrollen/oben wieder zeigen. Capture auf document
       fängt Fenster-Scroll und den eigenen Scroll-Container der Raum-Overlays; horizontale
       Reihen ändern scrollTop nicht und lösen nichts aus. */
    _bindScroll() {
      if (this._onScroll) return;
      var self = this, last = new WeakMap();
      this._onScroll = function (e) {
        var t = e.target, el = (t === document || t === document.documentElement || t === document.body) ? null : t;
        var y = el ? el.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);
        var key = el || window, prev = last.has(key) ? last.get(key) : y;
        last.set(key, y);
        var d = y - prev;
        clearTimeout(self._idleT);
        self._idleT = setTimeout(function () { self._hide(false); }, 450);
        if (Math.abs(d) < 6 || self._menu) return;
        self._hide(d > 0 && y > 40);
      };
      document.addEventListener('scroll', this._onScroll, { capture: true, passive: true });
    }
    /* Raum-/Kategorie-Overlays scrollen in einem eigenen Container im Shadow-DOM der äußeren Reihe –
       scroll ist nicht composed und kommt am document nie an. Deshalb direkt an jedes _overlayEl hängen. */
    _bindOverlays() {
      if (!this._onScroll) return;
      var self = this, seen = this._ovSeen = this._ovSeen || new WeakSet();
      Array.from(window._casoraSmartRows || []).forEach(function (r) {
        if (!r.shadowRoot) return;
        Array.prototype.forEach.call(r.shadowRoot.querySelectorAll('casora-filter-overlay'), function (fo) {
          var el = fo._overlayEl;
          if (el && !seen.has(el)) { seen.add(el); el.addEventListener('scroll', self._onScroll, { passive: true }); }
        });
      });
    }
    /* Becomes the bar the bell talks to (window._hmnExt). A rebuilt dashboard (HA's lovelace_updated) connects a new
       bar while the bell's window may still be open: the new bar takes over that scrim, or closing the bell asked the
       new bar, which held none, and the old scrim stayed blurred over the whole page. */
    _takeOver() {
      var prev = window._hmnOwner;
      window._hmnOwner = this;
      if (!prev || prev === this || !prev._extKind) return;
      var kind = prev._extKind, sc = prev._scrim;
      prev._scrim = null; prev._extKind = null;
      if (this._scrim || this._extKind) { if (sc && sc !== this._scrim && sc.parentNode) sc.remove(); return; }
      this._extKind = kind;
      this._scrim = sc || null;
      if (this._scrim && this._bar) this._bar.classList.add('hmn-up');
      this._render();
    }
    _hide(on) { if (this._bar) this._bar.classList.toggle('hmn-hidden', !!on); }
    disconnectedCallback() {
      var self = this;
      /* Nur entfernen, wenn die Karte wirklich weg ist (Dashboard gewechselt), nicht bei kurzem Umhängen. */
      setTimeout(function () { if (!self.isConnected) { self._closeMenu(); if (self._bar && self._bar.parentNode) self._bar.remove();
        // A scrim held for the bell's window that no new bar took over (dashboard left): never leave it on the page.
        if (self._scrim) { if (self._scrim.parentNode) self._scrim.remove(); self._scrim = null; self._extKind = null; }
        if (window._hmnOwner === self) {
          window._hmnOwner = null;
          document.documentElement.style.removeProperty('--casora-mobile-nav-space');
          // Nicht im Casora-/Nebel-Look: dort käme sonst auch der Design-Wert (8px) mit weg.
          if (!(window._casoraSoft && window._casoraSoft())) document.documentElement.style.removeProperty('--casora-mhead-reserve');
        }
        if (self._dock) Array.prototype.forEach.call(self._dock.children, function (h) { if (h._hmnHome && h._hmnHome.isConnected) h._hmnHome.appendChild(h); });
        if (self._fOff) { self._fOff(); self._fOff = null; }
        if (self._onScroll) { document.removeEventListener('scroll', self._onScroll, true); self._onScroll = null; }
        if (self._idleIv) { clearInterval(self._idleIv); self._idleIv = null; document.removeEventListener('visibilitychange', self._onVis);
          ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (t) { window.removeEventListener(t, self._bump, true); }); } } }, 400);
    }
    set hass(h) { this._hass = h; this._render(); if (this._menu && this._menu._sheetRefresh) this._menu._sheetRefresh(); if (!this._scPre) { this._scPre = true; try { this._sceneCfg(); } catch (e) {} } }
    _haptic() { try { this.dispatchEvent(new CustomEvent('haptic', { detail: 'light', bubbles: true, composed: true })); } catch (e) {} }
    _set(opt) {
      if (!this._hass) return;
      /* Optimistisch: Markierung sofort umschalten, nicht erst wenn HA den neuen Filter zurückmeldet. */
      this._pend = opt; this._pendT = Date.now() + 3000; this._mine = opt;
      this._render();
      /* Der Filter gilt pro Gerät (window._casoraFilter); der Helfer wird nur noch gespiegelt. */
      var HF = window._casoraFilter;
      if (HF) { HF.set(opt); HF.share(this._hass, opt); }
      else this._hass.callService('input_select', 'select_option', { entity_id: FILTER, option: opt });
    }
    _cur() {
      var HF = window._casoraFilter;
      var real = HF ? HF.get() : (this._hass && this._hass.states[FILTER] ? this._hass.states[FILTER].state : 'all');
      if (this._pend != null) { if (real === this._pend || Date.now() > this._pendT) this._pend = null; else return this._pend; }
      return real;
    }
    _build() {
      var self = this;
      var bar = this._bar = document.createElement('div');
      bar.className = 'hmn-bar';
      /* Gleicher Glas-Look wie Casoras Punkte-Menü / Nav-Menüs (casoraMenuGlass), eigener Radius. */
      if (window.casoraMenuGlass) { window.casoraMenuGlass.apply(bar); bar.style.borderRadius = '30px'; }
      /* Weich (04.10.2026, Variante B): Leiste hebt sich klar von den Kacheln ab, im Dunklen ohne hellen Rand.
         Ohne die Theme-Variablen bleibt der Glas-Look von oben. */
      bar.style.backgroundColor = 'var(--casora-mnav-pane, ' + (bar.style.backgroundColor || 'transparent') + ')';
      bar.style.boxShadow = 'var(--casora-mnav-shadow, ' + (bar.style.boxShadow || 'none') + ')';
      bar.style.backdropFilter = 'var(--casora-mnav-blur, ' + (bar.style.backdropFilter || 'none') + ')';
      bar.style.webkitBackdropFilter = 'var(--casora-mnav-blur, ' + (bar.style.webkitBackdropFilter || 'none') + ')';
      var mk = function (key, icon, label) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'hmn-btn'; b.setAttribute('data-k', key);
        /* Symbol in einer Hülle (hmn-bic): ohne Weich-Design display:contents, in Weich der Sand-Kreis. */
        b.innerHTML = '<span class="hmn-bic">' + self._iconHtml(icon) + '</span><span>' + esc((window.casoraTr || function (x) { return x; })(label)) + '</span>';
        b._icon = icon;
        b.setAttribute('aria-label', (window.casoraTr || function (x) { return x; })(label));
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); self._haptic(); self._tap(key, b); });
        bar.appendChild(b);
        return b;
      };
      this._bHome = mk('home', 'mdi:home-variant', 'Home');
      this._homeText();
      this._bRooms = mk('rooms', SFI + 'rooms.svg?v=3', T('Räume'));
      this._bScenes = mk('scenes', 'mdi:palette-outline', T('Szenen'));
      this._seg = document.createElement('span'); this._seg.className = 'hmn-seg';
      var pill = document.createElement('span'); pill.className = 'hmn-pill';
      this._seg.appendChild(pill);
      [this._bHome, this._bRooms, this._bScenes].forEach(function (b) { self._seg.appendChild(b); });
      bar.appendChild(this._seg);
      this._sep = document.createElement('span'); this._sep.className = 'hmn-sep';
      this._dock = document.createElement('span'); this._dock.className = 'hmn-dock';
      bar.appendChild(this._sep); bar.appendChild(this._dock);
      /* Die Leiste hängt an document.body, neben <home-assistant>: HAs „hass-action“ (Aktionen der
         Kapsel-Knöpfe, z. B. das ⋯-Menü als javascript-Aktion) käme dort nie an. Weiterreichen. */
      bar.addEventListener('hass-action', function (e) {
        var ha = document.querySelector('home-assistant');
        if (e._hmnFwd || !ha) return;
        e.stopPropagation();
        var f = new CustomEvent('hass-action', { detail: e.detail, bubbles: true, composed: true });
        f._hmnFwd = true;
        ha.dispatchEvent(f);
      });
    }
    /* Handy-Leiste B (1.3): Halter der Kopf-Kapsel (filter-overlay, window._casoraChromeHost) in die Leiste
       holen bzw. zurückgeben, wenn das Design wechselt. Der Seitenkopf rückt dafür hoch (--casora-mhead-reserve). */
    _syncDock() {
      var soft = !!(window._casoraSoft && window._casoraSoft());
      var host = soft && window._casoraChromeHost ? window._casoraChromeHost() : null;
      var dock = this._dock, root = document.documentElement;
      if (host && host.isConnected !== false && host.querySelector('button-card')) {
        if (host.parentNode !== dock) {
          host._hmnHome = host.parentNode; dock.appendChild(host);
          ['opacity', 'filter', 'transform', 'transition', 'pointer-events', 'visibility'].forEach(function (k) { host.style.removeProperty(k); });
        }
      } else if (!soft) {
        Array.prototype.forEach.call(dock.children, function (h) { if (h._hmnHome && h._hmnHome.isConnected) h._hmnHome.appendChild(h); else h.remove(); });
      }
      var on = soft && !!dock.querySelector('button-card');
      // Die Kapsel kann in der Leiste einer zweiten (gleichzeitig verbundenen) Instanz sitzen – dann gilt auch hier 8px.
      var dockedAny = soft && !!document.querySelector('.hmn-dock button-card');
      this._bar.classList.toggle('hmn-act', on);
      if (window._hmnOwner && window._hmnOwner !== this && window._hmnOwner.isConnected) return;
      this._takeOver();
      // Casora/Nebel setzen 8px schon im Design; ohne Leisten-Kapsel braucht der Kopf oben wieder Platz (52).
      // 8px is !important: WebKit (iPhone Safari) ignores a plain write over filter-overlay's inline 52px !important.
      if (dockedAny) root.style.setProperty('--casora-mhead-reserve', '8px', 'important');
      else if (soft) {
        // Drops our own 8px first, WebKit would keep it (see above).
        if (root.style.getPropertyValue('--casora-mhead-reserve').trim() === '8px') root.style.removeProperty('--casora-mhead-reserve');
        root.style.setProperty('--casora-mhead-reserve', '52px');
      }
      else root.style.removeProperty('--casora-mhead-reserve');
    }
    /* Pfad statt mdi: → SF-Symbol-SVG aus /casora_assets/icons per mask-image (ha-icon hat unberechenbare Innenmaße). */
    _iconHtml(icon) {
      var name = (String(icon).match(/^\/casora_assets\/icons\/([^/?]+)\.svg/) || [])[1];
      var r = SF_RATIO[(icon.match(/([^/]+)\.svg/) || [])[1]], G = 78;
      /* Casora's own glyphs as data: URIs (bar glyphs here, room symbols from casora-icons.js): no
         request, so no empty circle while it loads (DH-17, E24). */
      var inl = name && (INLINE[name] || (window.CASORA_ICONS && window.CASORA_ICONS[name]));
      var ms = r ? ';-webkit-mask-size:' + (G * Math.sqrt(r)).toFixed(1) + '% ' + (G / Math.sqrt(r)).toFixed(1) + '%;mask-size:' + (G * Math.sqrt(r)).toFixed(1) + '% ' + (G / Math.sqrt(r)).toFixed(1) + '%' : '';
      /* Icon names/paths come from the config: escaped, and no quotes/brackets inside url(). */
      if (inl) return '<i class="hmn-svg" style="' + esc('--hmn-svg:url("' + String(inl).replace(/"/g, '%22') + '")' + ms) + '"></i>';
      return icon.charAt(0) === '/' ? '<i class="hmn-svg" style="--hmn-svg:url(\'' + esc(String(icon).replace(/['"()\\\s]/g, '')) + '\')' + ms + '"></i>' : '<ha-icon icon="' + esc(icon) + '"></ha-icon>';
    }
    _roomIcon(r) { return r.icon || ROOM_ICON[r.key.replace(/^room_/, '')] || 'mdi:door'; }
    /* Rooms button: the open room's symbol, but never the house a second time next to Home (Prüfrunde u06-05).
       A room whose symbol is the house (the Studio's fallback for an unknown name) shows the floor plan instead. */
    _roomBtnIcon(r) {
      var ic = r ? this._roomIcon(r) : '';
      return !ic || /^mdi:home(-variant)?(-outline)?$|\/home\.svg(\?|$)/.test(ic) ? SFI + 'rooms.svg?v=3' : ic;
    }
    _tap(key) {
      if (key === 'rooms' || key === 'scenes') {
        var same = this._menu && this._menuKind === key;
        this._closeMenu();
        if (!same) this._openMenu(key);
        return;
      }
      this._closeMenu();
      if (key === 'home') {
        this._set('all');
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      }
    }
    _items(kind) {
      var self = this, h = this._hass, cur = this._cur();
      if (kind === 'rooms') {
        var rs = this._rooms.filter(window.casoraSeesRoute || function () { return true; }).map(function (r) {
          return { key: r.key, icon: self._roomIcon(r), label: r.label || r.name, on: cur === r.key, run: function () { self._set(r.key); },
            names: [r.name, r.label, String(r.key || '').replace(/^room_/, '')] };
        });
        // #224: grouped by HA floor when the house has floors.
        return window.casoraGroupRoomItems ? window.casoraGroupRoomItems(h, rs) : rs;
      }
      /* Szenen: nur die Szenen aus window.casoraNavScenes (gemeinsame Liste oben), ohne "Alle Szenen" (24.09.2026). */
      var ago = function (ts) { var q = Date.parse(ts); if (isNaN(q)) return ''; var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - q) : Math.max(0, Math.round((Date.now() - q) / 60000)));
        return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' Std.' : 'vor ' + (window.casoraDaysAgo ? window.casoraDaysAgo(m) : Math.round(m / 1440)) + ' T.'; };
      var list = [];
      /* Auswahl der Szenen-Badge (Desktop/Tablet), 1.0.5: das Studio schreibt sie beim Speichern an
         die Leiste; ältere Handy-Dashboards ohne sie lesen sie aus dem Desktop-Dashboard (_deskScenes). */
      var sc = this._sceneCfg();
      var ids = window.casoraNavScenes(h, sc.scene_exclude);
      var all = ids.slice(), fixed = false;
      if (Array.isArray(sc.scenes) && sc.scenes.length) {
        var pick = sc.scenes.filter(function (id) { return h.states[id]; });
        if (pick.length) { ids = pick.filter(function (id) { return (sc.scene_exclude || []).indexOf(id) < 0; }); fixed = true; }
      }
      /* Reihenfolge wie die Szenen-Badges (scene_order zuerst, dann alphabetisch) – 30.09.2026. */
      var so = Array.isArray(sc.scene_order) ? sc.scene_order : [];
      if (so.length) {
        var at = function (x) { var i = so.indexOf(x); return i < 0 ? 999 : i; };
        ids = ids.map(function (id, i) { return [id, i]; })
          .sort(function (a, b) { return (at(a[0]) - at(b[0])) || (a[1] - b[1]); })
          .map(function (p) { return p[0]; });
      }
      /* P-V6 (1.3): In einem Raum immer beide Gruppen – oben „<Raum>“ mit den Szenen des Raums (aus allen
         Szenen: Bereich gleichen Namens bei Szene oder Gerät, sonst Raumname im Szenennamen), darunter
         „Ganzes Haus“ mit den Haus-Szenen (feste Startseiten-Auswahl genau so, sonst die Szenen ohne Raum).
         Ohne Raum-Szenen nur die Haus-Gruppe (ohne Überschrift). Vorher hing es an der festen Auswahl:
         mit ihr fehlten die Raum-Szenen, ohne sie die Haus-Szenen. */
      var room = /^room_/.test(cur) && cur !== 'room_scenes' ? this._rooms.filter(function (r) { return r.key === cur; })[0] : null;
      var groups = null;
      if (room) {
        var areas = h.areas || {}, reg = h.entities || {}, devs = h.devices || {};
        var areaOf = function (id) { var e = reg[id]; return e && (e.area_id || (e.device_id && devs[e.device_id] ? devs[e.device_id].area_id : null)); };
        var names = function (r) { return [r.name, r.label].filter(Boolean).map(function (x) { return String(x).trim().toLowerCase(); }); };
        var inR = function (r, id) {
          var want = names(r);
          var aids = Object.keys(areas).filter(function (a) { return want.indexOf(String(areas[a].name || '').trim().toLowerCase()) > -1; });
          var aid = areaOf(id);
          if (aid) return aids.indexOf(aid) > -1;
          var n = String((h.states[id] && h.states[id].attributes && h.states[id].attributes.friendly_name) || id).toLowerCase();
          return want.some(function (w) { return w && n.indexOf(w) > -1; });
        };
        /* Raum-Szenen wie auf der Raumseite (filter-overlay legt die Liste ab); sonst nach Bereich/Namen. */
        var RS = window._casoraRoomScenes, inRoom = null;
        if (RS && RS.key === cur) { try { inRoom = (RS.list(h) || []).filter(function (id) { return h.states[id]; }); } catch (e) { inRoom = null; } }
        if (!inRoom) inRoom = all.filter(function (id) { return inR(room, id); });
        if (so.length) inRoom.sort(function (a, b) { var x = so.indexOf(a), y = so.indexOf(b); return (x < 0 ? 999 : x) - (y < 0 ? 999 : y); });
        var rooms = this._rooms;
        var house = fixed ? ids : ids.filter(function (id) { return !rooms.some(function (r) { return inR(r, id); }); });
        house = house.filter(function (id) { return inRoom.indexOf(id) < 0; });
        if (inRoom.length) {
          groups = [{ header: room.label || room.name, ids: inRoom }];
          if (house.length) groups.push({ header: T('Ganzes Haus'), ids: house });
        }
      }
      if (!groups) groups = [{ header: null, ids: ids }];
      groups.forEach(function (g) {
      if (g.header) list.push({ header: g.header });
      var ids = g.ids;
      ids.forEach(function (id) {
        var st = h.states[id];
        var sic = (st.attributes && st.attributes.icon) || 'mdi:palette-outline';
        if (window.casoraFilledIcon) sic = window.casoraFilledIcon(sic);
        var SCx = window._casoraSC;
        list.push({ id: id, icon: sic, label: (st.attributes && (window.casoraEntityName ? window.casoraEntityName.of(h, id, st.attributes.friendly_name) : st.attributes.friendly_name)) || id,
          color: window.casoraSceneColor ? window.casoraSceneColor(id) : null,
          /* Aktive Szene wie der offene Raum hinterlegt (1.2) – dieselbe Regel wie die Szenen-Badge („Keine aktiv“). */
          on: !!(SCx && SCx.isActive && SCx.isActive(id, h.states)),
          run: function () { h.callService('scene', 'turn_on', { entity_id: id }); } });
      });
      });
      return list;
    }
    /* Eigene Szenen-Schlüssel der Leiste, sonst die der Startseite des Desktop-Dashboards
       (<name>-mobile → <name>): Heldenkarte der ersten Ansicht, dann casora_scene_row. Einmal je Seite. */
    _sceneCfg() {
      var c = this._cfg || {};
      var has = function (o) { return o && ['scenes', 'scene_exclude', 'scene_order'].some(function (k) { return Array.isArray(o[k]) && o[k].length; }); };
      if (has(c) || 'scene_order' in c || 'scene_exclude' in c) return c;
      var D = window._casoraDeskScenes = window._casoraDeskScenes || {};
      var seg = String(location.pathname || '').split('/')[1] || '';
      var desk = /[-_]mobile$/i.test(seg) ? seg.replace(/[-_]mobile$/i, '') : '';
      if (!desk || !this._hass || !this._hass.connection) return c;
      if (D[desk] === undefined) {
        D[desk] = null;
        var self = this;
        /* Leistung 1.3: nur die Szenen-Auswahl des Desktop-Dashboards (casora/partner_info), nicht seine ganze Konfiguration. */
        var got = window._casoraPartnerInfo ? window._casoraPartnerInfo(this._hass, desk).then(function (i) { return { scenes: i && i.scenes }; })
          : this._hass.connection.sendMessagePromise({ type: 'lovelace/config', url_path: desk }).then(function (cfg) { return { cfg: cfg }; });
        got.then(function (r) {
          var src = r.scenes || {};
          if (r.cfg) {
            var v0 = ((((r.cfg || {}).views || [])[0] || {}).cards || [])[0];
            var t = ((r.cfg || {}).button_card_templates || {}).casora_scene_row;
            src = [v0 && v0.variables, t && t.variables].filter(has)[0] || {};
          }
          D[desk] = { scenes: src.scenes, scene_exclude: src.scene_exclude, scene_order: src.scene_order };
          if (self._menu && self._menuKind === 'scenes') { self._closeMenu(); self._openMenu('scenes'); }
        }, function () { D[desk] = {}; });
      }
      return D[desk] || c;
    }
    _openMenu(kind) {
      if (window._casoraSoft && window._casoraSoft()) return this._openSheet(kind);
      var self = this;
      var m = this._menu = document.createElement('div');
      this._menuKind = kind;
      m.className = 'hmn-menu';
      if (window.casoraMenuGlass) window.casoraMenuGlass.apply(m);
      /* Weich: Fläche und Schatten wie die Menüs der Desktop-Raumleiste. Ohne die Theme-Variablen
         bleibt der Glas-Look von oben. */
      /* Handy-WebKit: die deckende Fläche aus casoraMenuGlass behalten (D-01) – sonst schien die Seite durch. */
      var bg0 = m.style.backgroundColor || 'transparent';
      if (bg0.indexOf('menu-pane-webkit') < 0) m.style.backgroundColor = 'var(--casora-mnav-menu-pane, ' + bg0 + ')';
      m.style.setProperty('--casora-menu-shadow', 'var(--casora-mnav-menu-shadow, var(--casora-elevation-floating-phone, 0 10px 26px rgba(0,0,0,0.18)))');
      this._items(kind).forEach(function (it) {
        if (it.header) { var hd = document.createElement('div'); hd.className = 'hmn-ghead'; hd.setAttribute('data-no-i18n', ''); hd.textContent = it.header; m.appendChild(hd); return; }
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'hmn-item' + (it.on ? ' on' : '');
        b.title = String(it.label || '');
        var ic = self._iconHtml(it.icon);
        if (window.casoraMenuGlass && window.casoraMenuGlass.iconHtml) ic = window.casoraMenuGlass.iconHtml(ic, kind === 'scenes' ? 'light' : 'general');
        /* Szene mit Studio-Farbe: Symbolton in dieser Farbe (B-SZENE). */
        if (it.color) ic = ic.replace(/^<span class="casora-mi"[^>]*>/, '<span class="casora-mi" style="--casora-mi-tone:' + esc(String(it.color).replace(/["<>;{}]/g, '')) + '">');
        b.innerHTML = ic + '<span>' + esc((window.casoraTr || function (x) { return x; })(it.label)) + (it.sub ? '<span class="hmn-sub">' + esc(it.sub) + '</span>' : '') + '</span>';
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); self._haptic(); self._closeMenu(); it.run(); });
        m.appendChild(b);
      });
      this._scrimOpen();
      m.setAttribute('data-casora-window', ''); document.body.appendChild(m);
      /* Erst die Leiste neu zeichnen, dann messen: in Weich (hmn-ic) wird die getippte Taste beim Öffnen
         zur breiten Ton-Pille mit Wort und die Kapsel zentriert sich neu – mit den alten Maßen saß das
         Menü bis zu 35 px neben der Taste (05.10.2026). */
      this._render();
      /* Über dem eigenen Knopf ausrichten, am Bildschirmrand begrenzen; Breite = Inhalt. */
      var btn = kind === 'rooms' ? this._bRooms : this._bScenes;
      var r = btn.getBoundingClientRect(), w = m.offsetWidth;
      m.style.left = Math.round(Math.max(12, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 12))) + 'px';
      /* Mehr Einträge als Platz (z. B. 27 Räume am iPhone): die Liste scrollt, aber ohne Hinweis sahen die
         unteren Räume wie „fehlend“ aus. Höhe so kürzen, dass die letzte sichtbare Zeile halb angeschnitten ist
         (Scroll-Hinweis wie in iOS), und den offenen Raum in die Mitte holen – 30.09.2026. */
      if (m.scrollHeight > m.clientHeight + 1 && m.firstElementChild) {
        var rowH = m.firstElementChild.offsetHeight || 48, pad = parseFloat(getComputedStyle(m).paddingTop) || 6;
        var k = Math.max(1, Math.floor((m.clientHeight - 2 * pad - rowH * 0.5) / rowH));
        m.style.maxHeight = Math.round(pad + k * rowH + rowH * 0.5) + 'px';
        var on = m.querySelector('.hmn-item.on');
        if (on) m.scrollTop = Math.max(0, on.offsetTop - (m.clientHeight - rowH) / 2);
      }
      requestAnimationFrame(function () { m.classList.add('open'); });
      this._away = function (e) {
        /* Ganzen Pfad prüfen: ein Tipp aufs Icon endet im Shadow-DOM von ha-icon, btn.contains() sähe ihn als "außen" –
           dann schloss pointerdown das Menü und der folgende click öffnete es sofort wieder (kein Toggle). */
        var path = e.composedPath ? e.composedPath() : [e.target];
        if (path.indexOf(m) < 0 && path.indexOf(self._bRooms) < 0 && path.indexOf(self._bScenes) < 0) self._closeMenu();
      };
      setTimeout(function () { document.addEventListener('pointerdown', self._away, true); }, 0);
    }
    /* Hintergrund-Scrim für Menü und Blatt (Werte wie die Casora-Popups). */
    _scrimOpen() {
      var sc = this._scrim = document.createElement('div');
      sc.className = 'hmn-scrim';
      /* Wischen auf dem abgedunkelten Hintergrund scrollt die Seite darunter nicht (Hotfix 1.1.2). */
      sc.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
      try {
        var cs = getComputedStyle(document.querySelector('home-assistant') || document.documentElement);
        var sv = (cs.getPropertyValue('--casora-popup-scrim') || cs.getPropertyValue('--mdc-dialog-scrim-color')).trim();
        var bv = (cs.getPropertyValue('--casora-popup-scrim-backdrop') || cs.getPropertyValue('--casora-scrim-backdrop')).trim();
        if (sv) sc.style.setProperty('--hmn-scrim', sv);
        if (bv) sc.style.setProperty('--hmn-scrim-bd', bv);
      } catch (e) {}
      document.body.appendChild(sc);  // casora-window: none, the scrim behind the menu, no text
      if (this._bar) this._bar.classList.add('hmn-up');
      requestAnimationFrame(function () { sc.classList.add('open'); });
    }
    /* „vor 5 Min.“, „gestern“ … wie casora_badge_scene (Szenen-Zustand = Zeitpunkt der letzten Ausführung).
       D13 (1.2): Zeitangaben immer klein wie mitten im Satz. */
    _sceneAgo(id) {
      var S = (this._hass && this._hass.states) || {}, st = S[id], SC = window._casoraSC;
      /* Zuletzt aktiv inkl. Status-Schalter der Szene (#11), ohne neuen Szenen-Kern wie bisher. */
      var t = SC && SC.lastActive ? (SC.lastActive(id, S) || NaN) : Date.parse(st && st.state), tr = window.casoraTr || function (x) { return x; };
      if (!isFinite(t)) return tr('noch nie');
      var m = (window.casoraAgoMin ? window.casoraAgoMin(Date.now() - t) : Math.round((Date.now() - t) / 60000));
      if (m < 1) return tr('gerade eben');
      if (m < 60) return tr('vor ' + m + ' Min.');
      var h = Math.round(m / 60);
      var d = Math.round((window.casoraDayStart(Date.now()) - window.casoraDayStart(t)) / 86400000);
      if (h < 24 || d < 1) return tr('vor ' + h + ' Std.');
      return tr(d === 1 ? 'gestern' : 'vor ' + d + ' Tagen');
    }
    /* Kreisfarbe einer Szene im Blatt: die Studio-Farbe wie überall am Desktop (Szenen-Badge, -Kacheln, -Reihe):
       eigene Farbe aus dem Studio, sonst die Standard-Szenenfarbe (--casora-scene-badge-color, im Casora-Design
       Gelb – dieselbe Quelle wie casora_badge_scene/casora_scenes). Keine geratene Symbolfarbe (Richtung C, 08.10.2026). */
    _sceneTone(id) {
      var own = window.casoraSceneColor ? window.casoraSceneColor(id) : null;
      return own ? String(own).replace(/["<>;{}]/g, '') : 'var(--casora-scene-badge-color, var(--casora-color-yellow, #FFCC00))';
    }
    /* Richtung C „Leicht“ (Casora/Weich, 08.10.2026): Griff, Titel mittig mit Etikett, Räume und Szenen als
       leichte Zeilen (Kreis, Name, Zustand rechts). Ziehen nach unten oder Tipp daneben schließt. */
    _openSheet(kind) {
      var self = this, rooms = kind === 'rooms';
      var items = this._items(kind);
      var m = this._menu = document.createElement('div');
      this._menuKind = kind;
      m.className = 'hmn-menu hmn-sheet';
      m.setAttribute('role', 'dialog');
      m.setAttribute('data-kind', kind);
      if (window.casoraMenuGlass) window.casoraMenuGlass.apply(m);
      var bg0 = m.style.backgroundColor || 'transparent';
      if (bg0.indexOf('menu-pane-webkit') < 0) m.style.backgroundColor = 'var(--casora-mnav-menu-pane, ' + bg0 + ')';
      m.style.setProperty('--casora-menu-shadow', 'var(--casora-mnav-menu-shadow, var(--casora-elevation-floating-phone, 0 10px 26px rgba(0,0,0,0.18)))');
      /* D1 (1.2): derselbe Fensterrahmen wie Glocke, Welle und ⋯-Menü (Radius, deckend, ein Schatten). */
      if (window.casoraMenuGlass && window.casoraMenuGlass.frame) window.casoraMenuGlass.frame(m);
      var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
      var title = T(rooms ? 'Räume' : 'Szenen'), n = items.length;
      m.setAttribute('aria-label', title);
      /* Ohne Überschrift und Anzahl (Wunsch 08.10.2026): nur die Liste, der Titel bleibt als aria-label. */
      var list = el('div', 'hmn-list');
      m.appendChild(list);
      var tap = function (b, it) {
        var up = function () { b.classList.remove('hmn-press'); };
        b.addEventListener('pointerdown', function () { b.classList.add('hmn-press'); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { b.addEventListener(t, up); });
        /* Kurz die Rückmeldung zeigen, dann schließen; die Aktion läuft sofort. */
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation(); self._haptic();
          b.classList.add('hmn-press'); it.run();
          setTimeout(function () { if (self._menu === m) self._closeMenu(); }, 120);
        });
      };
      items.forEach(function (it) {
        if (it.header) { var hd = el('div', 'hmn-ghead', it.header); hd.setAttribute('data-no-i18n', ''); list.appendChild(hd); return; }
        var tone = rooms ? null : self._sceneTone(it.id);
        var b = el('button', 'hmn-item hmn-row' + (it.on ? ' on' : '') + (tone ? ' hmn-tone' : ''));
        b.type = 'button';
        // it.raw: the room bar hands over its names as it shows them (own names stay untranslated).
        var label = it.raw ? String(it.label || '') : (window.casoraTr || function (x) { return x; })(it.label);
        b.title = String(it.label || '');
        var ic = el('span', 'hmn-sic');
        ic.innerHTML = self._iconHtml(it.icon);
        if (tone) b.style.setProperty('--hmn-tone', tone);
        b.appendChild(ic);
        var tx = el('span', 'hmn-txt');
        var nm = tx.appendChild(el('span', 'hmn-name', label));
        if (it.raw) nm.setAttribute('data-no-i18n', '');
        b.appendChild(tx);
        if (!rooms) {
          /* Szenen: rechts, wann sie zuletzt lief – dieselbe Schreibweise wie die Szenen-Badges. */
          var ago = el('span', 'hmn-sub', it.on ? T('Aktiv') : self._sceneAgo(it.id));
          ago.setAttribute('data-sid', it.id);
          b.appendChild(ago);
        }
        if (rooms) {
          /* Räume nur mit Namen, ohne Temperatur/Sensoren rechts (Wunsch 08.10.2026). */
          b.setAttribute('data-k', it.key);
          if (it.on) b.setAttribute('aria-current', 'true');
        }
        tap(b, it);
        list.appendChild(b);
      });
      if (!n) list.appendChild(el('div', 'hmn-empty', T(rooms ? 'Keine Räume' : 'Keine Szenen')));
      /* Zustand live nachziehen, solange das Blatt offen ist (set hass). */
      m._sheetRefresh = rooms ? null : function () {
        var SCx = window._casoraSC, hs = self._hass && self._hass.states;
        Array.prototype.forEach.call(list.querySelectorAll('.hmn-sub[data-sid]'), function (s) {
          var id = s.getAttribute('data-sid'), on = !!(SCx && SCx.isActive && hs && SCx.isActive(id, hs));
          var t = on ? T('Aktiv') : self._sceneAgo(id);
          if (s.textContent !== t) s.textContent = t;
          var row = s.closest('.hmn-row');
          if (row) row.classList.toggle('on', on);
        });
        if (m._fit) m._fit();
      };
      this._scrimOpen();
      if (this._bar) this._bar.classList.add('hmn-up');
      m.setAttribute('data-casora-window', ''); document.body.appendChild(m);
      this._render();
      /* Breite nach Inhalt beim Öffnen festhalten: ändert sich ein Zustand rechts (Fenster geht auf), springt das Fenster nicht. */
      /* Breite nach Inhalt; WebKit rechnet die Namensspalte einige Pixel zu schmal – den Fehlbetrag der
         längsten abgeschnittenen Zeile draufschlagen (höchstens bis max-width). */
      var fit = function () {
        m.style.width = '';
        var w = Math.ceil(m.getBoundingClientRect().width), miss = 0;
        m.style.width = w + 'px';
        Array.prototype.forEach.call(list.querySelectorAll('.hmn-name'), function (x) { miss = Math.max(miss, x.scrollWidth - x.clientWidth); });
        if (miss > 0) m.style.width = (w + miss + 2) + 'px';
      };
      fit();
      /* The room bar's list (#224) hangs below its Home button instead of above the phone's bar. */
      if (this._place) this._place(m);
      /* Wird ein Wert rechts länger („Vor 12 Std.“ → „Gestern“) und schneidet einen Namen ab, darf das Fenster nachwachsen. */
      m._fit = function () {
        if (Array.prototype.some.call(list.querySelectorAll('.hmn-name'), function (x) { return x.scrollWidth > x.clientWidth + 1; })) fit();
      };
      /* Schrift kann nach dem ersten Messen noch nachladen (Namen dann breiter). */
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (m.isConnected) m._fit(); });
      /* Mehr Zeilen als Platz: Liste so kürzen, dass die letzte sichtbare Zeile halb angeschnitten ist
         (Scroll-Hinweis wie in iOS), und den offenen Raum in die Mitte holen. */
      var first = list.querySelector('.hmn-item');  /* nicht die Gruppenüberschrift (P-V6) */
      if (first && list.scrollHeight > list.clientHeight + 1) {
        var padT = parseFloat(getComputedStyle(list).paddingTop) || 0, rowH = first.offsetHeight;
        var k = Math.max(1, Math.floor((list.clientHeight - padT - rowH * 0.5) / rowH));
        list.style.maxHeight = Math.round(k * rowH + rowH * 0.5 + padT) + 'px';
        var on = list.querySelector('.hmn-item.on');
        if (on) list.scrollTop = Math.max(0, on.offsetTop - (list.clientHeight - on.offsetHeight) / 2);
      }
      void m.offsetHeight;
      requestAnimationFrame(function () { m.classList.add('open'); });
      /* Nach unten ziehen schließt (ab 70 px oder schnell), sonst federt das Blatt zurück – am Kopf immer,
         in der Liste, sobald sie oben steht (wie die Casora-Popups). Hotfix 1.1.2: vorher ging es nur am
         Kopf, und am Handy scrollte dabei der Hintergrund mit. */
      var y0 = null, t0 = 0, dy = 0, drag = false;
      var start = function (y) { y0 = y; t0 = Date.now(); dy = 0; drag = false; };
      var move = function (y) {
        if (y0 == null) return false;
        var d = y - y0;
        if (!drag) { if (d <= 4) return false; drag = true; m.classList.add('hmn-drag'); }
        dy = Math.max(0, d); m.style.transform = 'translateY(' + dy + 'px)';
        return true;
      };
      var end = function () {
        if (y0 == null) return;
        y0 = null; m.classList.remove('hmn-drag');
        if (drag && (dy > 70 || (dy > 24 && Date.now() - t0 < 220))) self._closeMenu(); else m.style.transform = '';
        drag = false;
      };
      /* Maus/Stift: am Kopf ziehen. */
      /* Finger: überall im Blatt. In der Liste nur, wenn sie oben steht und nach unten gezogen wird –
         sonst scrollt die Liste selbst. Was das Blatt nicht braucht, geht nie an den Hintergrund. */
      var inList = false;
      m.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        inList = !!(e.target && e.target.closest && e.target.closest('.hmn-list'));
        start(e.touches[0].clientY);
      }, { passive: true });
      m.addEventListener('touchmove', function (e) {
        if (y0 == null || e.touches.length !== 1) return;
        var y = e.touches[0].clientY;
        var canScroll = list.scrollHeight > list.clientHeight + 1;
        if (inList && canScroll && !drag && (y < y0 || list.scrollTop > 0)) return; /* Liste scrollt */
        if (move(y) || !inList || !canScroll) e.preventDefault();
      }, { passive: false });
      m.addEventListener('touchend', end); m.addEventListener('touchcancel', end);
      this._away = function (e) {
        var path = e.composedPath ? e.composedPath() : [e.target];
        if (path.indexOf(m) < 0 && path.indexOf(self._bRooms) < 0 && path.indexOf(self._bScenes) < 0) self._closeMenu();
      };
      this._esc = function (e) { if (e.key === 'Escape') self._closeMenu(); };
      setTimeout(function () { document.addEventListener('pointerdown', self._away, true); document.addEventListener('keydown', self._esc, true); }, 0);
    }
    /* Glocke unten in der Leiste (1.3): ihr Fenster bekommt denselben unscharfen Hintergrund wie Räume/Szenen,
       „Zuhause“ ist solange nicht aktiv (die Glocke zeichnet sich selbst aktiv, casora-core). */
    _ext(kind, on) {
      if (on) {
        if (this._menu) this._closeMenu();
        this._extKind = kind;
        if (!this._scrim) this._scrimOpen();
      } else if (this._extKind === kind) {
        this._extKind = null;
        var sc = this._scrim, bar = this._bar, self = this; this._scrim = null;
        if (sc) { sc.classList.add('out'); sc.classList.remove('open'); setTimeout(function () { if (sc.parentNode) sc.remove(); if (bar && !self._menu && !self._extKind) bar.classList.remove('hmn-up'); }, 260); }
      }
      this._render();
    }
    _closeMenu() {
      var self = this, m = this._menu; if (!m) return;
      this._menu = null;
      document.removeEventListener('pointerdown', this._away, true);
      if (this._esc) { document.removeEventListener('keydown', this._esc, true); this._esc = null; }
      if (this._bar) this._bar.classList.remove('hmn-under');
      m.classList.remove('open', 'hmn-drag');
      m.style.transform = '';
      setTimeout(function () { if (m.parentNode) m.remove(); }, m.classList.contains('hmn-sheet') ? 360 : 220);
      var sc = this._scrim; this._scrim = null;
      var bar = this._bar;
      // Nicht, wenn inzwischen die Glocke offen ist (Szenen → Glocke): sonst lag die Leiste unter deren Scrim (11.10.2026).
      if (sc) { sc.classList.add('out'); sc.classList.remove('open'); setTimeout(function () { if (sc.parentNode) sc.remove(); if (bar && !self._menu && !self._extKind) bar.classList.remove('hmn-up'); }, 260); }
      this._render();
    }
    _render() {
      if (!this._bar || !this._hass) return;
      var cur = this._cur();
      /* Raum umbenannt/gelöscht: der gemerkte Schlüssel zeigt auf keinen Raum mehr – zurück zu Home statt leerer Seite. */
      if (/^room_/.test(cur) && cur !== 'room_scenes' && this._rooms.length && this._pend == null
        && !this._rooms.some(function (r) { return r.key === cur; }) && window._casoraFilter) {
        window._casoraFilter.set('all'); cur = 'all';
      }
      var room = /^room_/.test(cur) && cur !== 'room_scenes';
      this._bar.classList.toggle('hmn-over', !!cur && cur !== 'all');
      this._bar.classList.toggle('hmn-ic', !!(window._casoraSoft && window._casoraSoft()));
      var mk = this._menu ? this._menuKind : (this._extKind || null);
      this._homeText();
      this._bHome.classList.toggle('on', !room && cur !== 'room_scenes' && !mk);
      this._bRooms.classList.toggle('on', mk ? mk === 'rooms' : room);
      this._bScenes.classList.toggle('on', mk ? mk === 'scenes' : cur === 'room_scenes');
      var onAt = [this._bHome, this._bRooms, this._bScenes].findIndex(function (b) { return b.classList.contains('on'); });
      if (onAt >= 0) this._seg.style.setProperty('--hmn-i', onAt);
      this._seg.toggleAttribute('data-none', onAt < 0);
      /* Räume-Knopf zeigt Icon + Namen des offenen Raums (wie im Dropdown), sonst Grundriss (rooms.svg) + "Räume". */
      var ar = room && this._rooms.filter(function (r) { return r.key === cur; })[0];
      var ri = this._roomBtnIcon(ar);
      if (this._bRooms._icon !== ri) {
        this._bRooms._icon = ri;
        this._bRooms.firstElementChild.innerHTML = this._iconHtml(ri);
      }
      var rl = ar ? (ar.label || ar.name) : T('Räume'), ls = this._bRooms.lastElementChild;
      if (ls && ls.textContent !== rl) ls.textContent = rl;
      if (this._bRooms.getAttribute('aria-label') !== rl) this._bRooms.setAttribute('aria-label', rl);
      /* Wie "Räume" laufend nachziehen: beim ersten Aufbau kann die Übersetzung noch fehlen. */
      var ss = this._bScenes.lastElementChild, st = T('Szenen');
      if (ss && ss.textContent !== st) ss.textContent = st;
      if (this._bScenes.getAttribute('aria-label') !== st) this._bScenes.setAttribute('aria-label', st);
      if (cur !== this._lastCur) {
        /* Auch Raumwechsel über andere Wege (Raum-Chips, Header) zählen als "meine", wenn hier gerade getippt wurde. */
        if (this._tapAt && Date.now() - this._tapAt < 4000) this._mine = cur;
        this._lastCur = cur; this._hide(false);
        /* Overlay wird erst beim Öffnen gebaut – kurz nachfassen. */
        var me = this; [150, 600, 1500].forEach(function (t) { setTimeout(function () { me._bindOverlays(); }, t); });
      }
      this._bindOverlays();
      this._slimHome();
      this._syncDock();

    }
  }
  /* With home_rooms (#410, Studio › Phone) the rooms instead of the favourites.
     Home nur noch Kopf/Badges/Chips/Now Playing + Favoriten: Szenen- und Raum-Abschnitte werden
     per Stylesheet im Shadow-Root der äußeren Reihe versteckt (nicht gelöscht) – die Raum- und
     Kategorie-Overlays lesen ihre Karten weiterhin aus genau diesen Abschnitten. !important im
     Stylesheet schlägt das Inline-display, das Overlay/Smart-Row beim Auf-/Zuklappen setzen. */
  /* Einmal melden, dass Home aufgeräumt ist: smart-row hält die Raum-Abschnitte bis dahin verdeckt. */
  var slimDone = function () {
    if (window._casoraHomeSlim) return;
    window._casoraHomeSlim = true;
    try { window.dispatchEvent(new Event('casora-home-slim')); } catch (e) { /* alt */ }
  };
  CasoraMobileNav.prototype._slimHome = function () {
    if (this._cfg.slim_home === false) { slimDone(); return; }
    var rows = Array.from(window._casoraSmartRows || []), host = null;
    for (var i = 0; i < rows.length; i++) { var r = rows[i]; if (r.isConnected && r.shadowRoot && r._config && (r._config.cards || []).some(function (c) { return c && c.type === 'custom:casora-filter-overlay'; })) { host = r; break; } }
    if (!host) { var me = this; if (!this._slimRetry) this._slimRetry = setTimeout(function () { me._slimRetry = null; me._slimHome(); }, 800); return; }
    var sr = host.shadowRoot;
    if (!sr.getElementById('hmn-slim-css')) {
      var st = document.createElement('style'); st.id = 'hmn-slim-css';
      st.textContent = '#container > .card-wrapper[data-hmn-hide]{display:none !important;}';
      sr.appendChild(st);
    }
    /* Über die Konfiguration statt über das DOM: dataset.idx → cards[idx]. */
    var cards = host._config.cards || [], hideNames = {}, hideIdx = {}, hiding = false;
    // #410 "Rooms on Home" (home_rooms): the rooms stay, the favourites go instead.
    var roomsHome = this._cfg.home_rooms === true;
    if (!roomsHome) (this._rooms || []).forEach(function (r) { hideNames[r.name] = 1; });
    hideNames['Szenen'] = 1; hideNames['Scenes'] = 1; hideNames[T('Szenen')] = 1;
    var tpl = function (c, n) { var t = c && c.template; return t === n || (Array.isArray(t) && t.indexOf(n) >= 0); };
    var fav = function (c) { var v = (c && c.variables) || {}; return v.favorites === true || (v.favorites !== false && /^(favorites|favoriten)$/i.test(String(c.name || '').trim())); };
    // A room without tiles stays out of Home (its page still says how to add some).
    var tiles = function (c) { var n = 0; (function walk(x, d) { if (!x || typeof x !== 'object' || d > 8) return; if (Array.isArray(x)) { x.forEach(function (y) { walk(y, d + 1); }); return; }
      if (x.type === 'custom:casora-smart-row') n += (x.cards || []).length; else ['cards', 'card'].forEach(function (k) { walk(x[k], d + 1); }); })(c, 0); return n; };
    var roomNames = {}; (this._rooms || []).forEach(function (r) { roomNames[r.name] = 1; });
    cards.forEach(function (c, i) {
      if (tpl(c, 'casora_mobile_header')) {
        var empty = false;
        if (roomsHome && roomNames[c.name]) { empty = true; for (var j = i + 1; j < cards.length && !tpl(cards[j], 'casora_mobile_header'); j++) if (tiles(cards[j])) { empty = false; break; } }
        hiding = !!hideNames[c.name] || (roomsHome && fav(c)) || empty;
      }
      if (hiding || tpl(c, 'casora_scene_row')) hideIdx[i] = 1;
    });
    Array.prototype.forEach.call(sr.querySelectorAll('#container > .card-wrapper'), function (w) {
      // #410: the rows of the rooms shown on Home keep to four tiles each.
      Array.prototype.forEach.call(w.querySelectorAll('casora-smart-row'), function (row) {
        var cap = roomsHome ? 4 : 0;
        if ((row._homeCap || 0) !== cap) { row._homeCap = cap; if (row._applyCap) row._applyCap(); }
      });
      if (hideIdx[w.dataset.idx]) { if (!w.hasAttribute('data-hmn-hide')) w.setAttribute('data-hmn-hide', ''); }
      else if (w.hasAttribute('data-hmn-hide')) w.removeAttribute('data-hmn-hide');
    });
    /* Reihe baut ihre Karten noch (Frame für Frame): später Nachfassen, erst dann melden. */
    if (host._cardsCreated) slimDone();
    else { var self = this; if (!this._slimRetry) this._slimRetry = setTimeout(function () { self._slimRetry = null; self._slimHome(); }, 300); }
  };
  customElements.define('casora-mobile-nav', CasoraMobileNav);

  // ── The phone's room sheet for the room bar (#224) ───────────────────────────
  // Tablet and display: tapping Home while on Home opens the same list as the phone's Rooms button (same sheet,
  // rows, grouping, closing by tap beside it, Escape or dragging), hung below the Home button. The host borrows the
  // phone bar's methods; it has no bar of its own.
  //   window.casoraRoomSheet.open({ anchor, items, kbd, hass, onClose })  items as the phone's: { key, icon, label, raw, on, run, names }
  //   window.casoraRoomSheet.close() · .isOpen(anchor) · .iconFor(slug, icon)
  var SheetHost = function (o) {
    this._anchor = o.anchor; this._bRooms = o.anchor; this._bScenes = null; this._bar = null;
    this._list = o.items || []; this._kbd = !!o.kbd; this._onClose = o.onClose || null;
  };
  ['_openSheet', '_closeMenu', '_scrimOpen', '_iconHtml', '_sceneTone', '_sceneAgo'].forEach(function (k) {
    SheetHost.prototype[k] = CasoraMobileNav.prototype[k];
  });
  SheetHost.prototype._items = function () { return this._list; };
  SheetHost.prototype._render = function () {};
  SheetHost.prototype._haptic = function () { if (window.casoraHaptic) window.casoraHaptic('light'); };
  SheetHost.prototype._place = function (m) {
    var r = this._anchor.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    var top = Math.round(r.bottom + 10);
    m.classList.add('hmn-drop');
    m.style.top = top + 'px';
    m.style.maxHeight = Math.max(200, Math.min(560, vh - top - 16)) + 'px';
    var w = m.offsetWidth;
    var left = Math.round(Math.max(12, Math.min(r.left + r.width / 2 - w / 2, vw - w - 12)));
    m.style.left = left + 'px';
    m.style.setProperty('--hmn-origin', Math.round(r.left + r.width / 2 - left) + 'px');
  };
  var live = null;
  var shut = function () { if (live) live._closeMenu(); };
  var onRoute = function () { shut(); };
  SheetHost.prototype._closeMenu = function () {
    var had = !!this._menu;
    CasoraMobileNav.prototype._closeMenu.call(this);
    if (!had) return;
    if (live === this) { live = null; window.removeEventListener('location-changed', onRoute, true); }
    if (this._onClose) { try { this._onClose(); } catch (e) {} }
    var a = this._anchor;
    if (a) { a.removeAttribute('aria-expanded'); if (this._kbd && a.isConnected) { try { a.focus({ preventScroll: true }); } catch (e) {} } }
  };
  window.casoraRoomSheet = {
    open: function (o) {
      shut();
      if (!o || !o.anchor) return null;
      css();
      // Same grouping by floor as the phone's list.
      var hs = o.hass || (document.querySelector('home-assistant') || {}).hass;
      if (hs && window.casoraGroupRoomItems) o = Object.assign({}, o, { items: window.casoraGroupRoomItems(hs, o.items || []) });
      var h = live = new SheetHost(o);
      h._openSheet('rooms');
      h._menu.setAttribute('data-casora-room-sheet', '');
      o.anchor.setAttribute('aria-expanded', 'true');
      window.addEventListener('location-changed', onRoute, true);
      if (h._kbd) {
        var f = h._menu.querySelector('.hmn-item.on') || h._menu.querySelector('.hmn-item');
        if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
      }
      return h._menu;
    },
    close: shut,
    isOpen: function (anchor) { return !!(live && live._menu && (!anchor || live._anchor === anchor)); },
    // A room's symbol for the list: its own (Studio), else Casora's for a known room, else the given one unless it is
    // the house (Home's), else a door - the phone bar's order.
    iconFor: function (slug, icon) {
      if (icon && !/^mdi:home(-variant)?(-outline)?$|\/home\.svg(\?|$)/.test(icon)) return icon;
      return ROOM_ICON[String(slug || '').toLowerCase()] || 'mdi:door';
    },
  };
})();

