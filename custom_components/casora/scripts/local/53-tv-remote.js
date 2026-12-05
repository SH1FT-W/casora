// ── TV remote (community card, issue #269) ─────────────────────────────────────────────────────────────────────────
// An Android/Google TV through HA's Android TV Remote integration (remote entity, casoraTvRemoteFind in 00-finder.js).
// Tile: the device's name, on/off and the running app („An · Netflix“). The popup hosts the third-party card Firemote
// (HACS, PRProd/HA-Firemote, element firemote-card) for this device when it is installed and the Android Debug Bridge
// media player Firemote drives is there; otherwise Casora's own compact remote: d-pad with OK, Zurück, Home,
// Play/Pause and the volume (remote.send_command), the apps of the integration's options as a list (remote.turn_on
// with activity) and one row that says what is missing for the full remote.
// Popup v3 (popup-richtlinien-v3.md §4 S8): the remote is the popup's own main area in the stage plate; the head's
// switch turns the TV on and off (remote.turn_on / turn_off); right the apps and the Firemote row.
//   window._casoraTvRemote.appName(raw)          → a readable app name („com.netflix.ninja“ → „Netflix“)
//   window._casoraTvRemote.activity(st)          → the running app, readable, or ''
//   window._casoraTvRemote.apps(st)              → the apps the remote can launch (activity_list)
//   window._casoraTvRemote.tileState(st)         – tile casora_tv_remote („An · Netflix“)
//   window._casoraTvRemote.family(hass, id)      → Firemote's device_family guessed from the device
//   window._casoraTvRemote.firemote(hass, id, vars, vh) → Firemote's card config, null without the ADB player
//   window._casoraTvRemote.mode(hass, id, vars, hasCard, vh) → { kind: 'firemote', cfg } | { kind: 'own', hint }
//   window._casoraTvRemote.popup(entity, hass, vars) – popup casora_popup_tv_remote
//   window._casoraTvRemote.sec(part, c, states, hass, el) – the v3 parts (line, stage, apps, hint)
//   window._casoraTvRemote.press(ev, el)         – a key of the own remote (inline handler)
(function () {
  if (window._casoraTvRemote && typeof window._casoraTvRemote.popup === 'function') return;
  var T = window._casoraTvRemote = {};
  var F = function () { return window.casoraTvRemoteFind; };
  var ACTIVITY = 4; // RemoteEntityFeature.ACTIVITY
  var FIREMOTE_URL = 'https://github.com/PRProd/HA-Firemote';
  var ADB_URL = 'https://www.home-assistant.io/integrations/androidtv/';
  var usable = function (st) { return !!st && st.state !== 'unavailable' && st.state !== 'unknown'; };
  var esc = function (s) { return window.casoraEsc ? window.casoraEsc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // current_activity is the app's name from the integration's options, else the running package: the usual packages
  // read as their app. One table of package=name pairs – product names, not translated (the launcher reads „Startseite“).
  var PACKAGES = {};
  ('com.netflix.ninja=Netflix|com.google.android.youtube.tv=YouTube|com.google.android.youtube.tvkids=YouTube Kids|'
    + 'com.google.android.youtube.tvmusic=YouTube Music|com.amazon.amazonvideo.livingroom=Prime Video|com.disney.disneyplus=Disney+|'
    + 'com.spotify.tv.android=Spotify|com.plexapp.android=Plex|org.jellyfin.androidtv=Jellyfin|org.xbmc.kodi=Kodi|'
    + 'com.apple.atve.androidtv.appletv=Apple TV|com.wbd.stream=Max|com.hbo.hbonow=Max|com.cbs.ott=Paramount+|com.dazn=DAZN|'
    + 'tv.twitch.android.app=Twitch|de.zdf.android.zdfmediathek=ZDFmediathek|de.swr.ard.avp.mobile.android.amazon=ARD Mediathek|'
    + 'de.exaring.waipu=waipu.tv|com.zattoo.player=Zattoo|com.nvidia.tegrazone3=NVIDIA Games').split('|').forEach(function (kv) {
    var i = kv.indexOf('=');
    PACKAGES[kv.slice(0, i)] = kv.slice(i + 1);
  });
  ['com.google.android.apps.tv.launcherx', 'com.google.android.tvlauncher', 'com.google.android.leanbacklauncher'].forEach(function (k) { PACKAGES[k] = 'Startseite'; });
  T.appName = function (raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    return PACKAGES[s] || PACKAGES[s.toLowerCase()] || s;
  };
  T.activity = function (st) {
    if (!usable(st) || st.state !== 'on') return '';
    return T.appName((st.attributes || {}).current_activity);
  };
  T.apps = function (st) {
    var a = (st && st.attributes) || {};
    var list = Array.isArray(a.activity_list) ? a.activity_list : [];
    if (!(Number(a.supported_features || 0) & ACTIVITY) && !list.length) return [];
    return list.filter(function (x, i) { return typeof x === 'string' && x.trim() && list.indexOf(x) === i; });
  };
  T.word = function (st) {
    if (!st || st.state === 'unavailable') return 'Nicht verfügbar';
    if (st.state === 'unknown') return 'Unbekannt';
    return st.state === 'on' ? 'An' : 'Aus';
  };
  T.tileState = function (st) {
    if (!st) return '';
    var app = T.activity(st), w = T.word(st);
    return app ? w + ' · ' + app : w;
  };

  // ── Firemote ──────────────────────────────────────────────────────────────
  // Firemote's device_family by the device's maker and model (androidtv_remote fills both from the TV); a Google/Android
  // TV of another maker gets Chromecast's remote. device_type: a model Firemote knows in that family.
  T.FAMILIES = ['chromecast', 'nvidia-shield', 'onn', 'xiaomi', 'homatics', 'amazon-fire'];
  T.TYPES = { chromecast: 'chromecast-4k', 'nvidia-shield': 'shield-tv-pro-2019', onn: 'onn-4k-streaming-box', xiaomi: 'mi-box-s',
    homatics: 'box-4-4k-plus', 'amazon-fire': 'fire_tv_stick_4k_max_second_gen' };
  T.family = function (hass, id) {
    var R = (hass && hass.entities) || {}, D = (hass && hass.devices) || {};
    var d = D[(R[id] || {}).device_id] || {};
    var t = [d.manufacturer, d.model, d.name].filter(function (x) { return typeof x === 'string'; }).join(' ').toLowerCase();
    if (/nvidia|shield/.test(t)) return 'nvidia-shield';
    if (/(^|[^a-z])onn([^a-z]|$)/.test(t)) return 'onn';
    if (/xiaomi|mi box|mibox|mi tv/.test(t)) return 'xiaomi';
    if (/homatics|dune/.test(t)) return 'homatics';
    if (/amazon|fire ?tv/.test(t)) return 'amazon-fire';
    return 'chromecast';
  };
  // Firemote's size (its option scale, percent): its remotes are 590–870 px high at 100; the popup leaves the window less
  // its head and margins.
  T.scale = function (vh) {
    var h = vh > 0 ? vh : 900;
    return Math.max(45, Math.min(100, Math.floor((h - 230) / 8.2)));
  };
  T.firemote = function (hass, id, vars, vh) {
    var S = (hass && hass.states) || {}, v = vars || {};
    var own = typeof v.firemote_entity === 'string' && /^media_player\./.test(v.firemote_entity) && S[v.firemote_entity] ? v.firemote_entity : null;
    var player = own || (F() ? F().adb(hass, id) : null);
    if (!player) return null;
    var fam = T.FAMILIES.indexOf(v.firemote_family) >= 0 ? v.firemote_family : T.family(hass, id);
    var type = String(v.firemote_type || '').trim() || T.TYPES[fam];
    var cfg = { type: 'custom:firemote-card', entity: player, device_family: fam, device_type: type, compatibility_mode: 'default', scale: T.scale(vh) };
    // Firemote ignores the Android TV Remote entity on Amazon Fire devices.
    if (fam !== 'amazon-fire') cfg.android_tv_remote_entity = id;
    return cfg;
  };
  T.hasCard = function () { return !!(window.customElements && window.customElements.get('firemote-card')); };
  // What the popup shows: the Firemote card, or the own remote with the reason the full one is missing
  // ('install': no Firemote card, 'adb': Firemote is there but not the ADB player it drives).
  T.mode = function (hass, id, vars, hasCard, vh) {
    if (!hasCard) return { kind: 'own', hint: 'install' };
    var cfg = T.firemote(hass, id, vars, vh);
    return cfg ? { kind: 'firemote', cfg: cfg } : { kind: 'own', hint: 'adb' };
  };

  // ── Own remote ────────────────────────────────────────────────────────────
  // Commands of androidtv_remote's remote.send_command (key codes without KEYCODE_).
  T.KEYS = { up: 'DPAD_UP', down: 'DPAD_DOWN', left: 'DPAD_LEFT', right: 'DPAD_RIGHT', ok: 'DPAD_CENTER', back: 'BACK', home: 'HOME',
    play: 'MEDIA_PLAY_PAUSE', voldown: 'VOLUME_DOWN', mute: 'VOLUME_MUTE', volup: 'VOLUME_UP' };
  var hassNow = function () { var ha = document.querySelector('home-assistant'); return ha && ha.hass; };
  T.svc = function (id, key) { return { domain: 'remote', service: 'send_command', data: { entity_id: id, command: T.KEYS[key] } }; };
  // Tap path (#307): a finger tap counts on touchend (a popup may cancel it and Chromium then sends no click); a finger
  // that moved more than 10 px is a scroll, and the click echo after a tap is swallowed. Mouse and keyboard: the click.
  var touch = null, touchAt = 0;
  T.touch = function (ev) {
    var t = ev && ev.touches && ev.touches[0];
    if (ev) ev.stopPropagation();
    touch = t ? { x: t.clientX, y: t.clientY } : null;
  };
  T.press = function (ev, el) {
    var type = ev && ev.type;
    if (type === 'touchend') {
      var t = ev.changedTouches && ev.changedTouches[0];
      if (touch && t && (Math.abs(t.clientX - touch.x) > 10 || Math.abs(t.clientY - touch.y) > 10)) return;
      touchAt = Date.now();
      if (ev.cancelable !== false) ev.preventDefault();
      ev.stopPropagation();
    } else {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      if (type === 'click' && Date.now() - touchAt < 700) return;
    }
    var h = hassNow(), id = el && el.getAttribute('data-tvr-ent'), key = el && el.getAttribute('data-tvr-key');
    if (!h || !id || !T.KEYS[key] || (el.closest && el.closest('[aria-disabled="true"]'))) return;
    if (window.casoraHaptic) window.casoraHaptic('light');
    var s = T.svc(id, key);
    h.callService(s.domain, s.service, s.data);
  };
  var PAD_CSS = '.tvr{display:flex;flex-direction:column;align-items:center;gap:var(--casora-space-5, 20px);padding:4px 0;}'
    + '.tvr[aria-disabled="true"]{opacity:.5;pointer-events:none;}'
    + '.tvr-pad{position:relative;width:224px;height:224px;border-radius:50%;background:var(--casora-soft-control-fill, rgba(127,127,127,0.12));}'
    + '.tvr-k{appearance:none;border:0;margin:0;padding:0;font:inherit;color:var(--primary-text-color);background:none;cursor:pointer;'
    + 'display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;'
    + 'transition:transform var(--casora-dur-feedback, 160ms) var(--casora-ease-feedback, ease),background-color var(--casora-dur-feedback, 160ms) ease;}'
    + '.tvr-k:active{transform:scale(var(--casora-press-scale, .97));}'
    + '.tvr-k:focus-visible{outline:2px solid var(--casora-popup-accent, currentColor);outline-offset:2px;}'
    + '.tvr-d{position:absolute;width:64px;height:64px;border-radius:50%;--mdc-icon-size:36px;}'
    + '.tvr-d.u{top:4px;left:80px}.tvr-d.d{bottom:4px;left:80px}.tvr-d.l{left:4px;top:80px}.tvr-d.r{right:4px;top:80px}'
    + '.tvr-ok{position:absolute;left:62px;top:62px;width:100px;height:100px;border-radius:50%;font-size:var(--casora-fs-heading, 17px);font-weight:700;'
    + 'background:var(--casora-soft-row-fill, rgba(127,127,127,0.1));box-shadow:var(--casora-shadow-rest, 0 1px 3px rgba(0,0,0,0.12));}'
    + '.tvr-row{display:flex;gap:var(--casora-space-4, 16px);}'
    + '.tvr-b{width:56px;height:56px;border-radius:50%;background:var(--casora-soft-control-fill, rgba(127,127,127,0.12));--mdc-icon-size:24px;}'
    + '.tvr-d ha-icon{--mdc-icon-size:36px;width:36px;height:36px;}.tvr-b ha-icon{--mdc-icon-size:24px;width:24px;height:24px;}'
    + '@media (hover:hover){.tvr-d:hover,.tvr-b:hover{background-color:var(--casora-soft-control-hover, rgba(127,127,127,0.18));}}'
    + '@media (prefers-reduced-motion:reduce){.tvr-k{transition:none;}}';
  var KEY_LABEL = { up: 'Nach oben', down: 'Nach unten', left: 'Nach links', right: 'Nach rechts', ok: 'OK', back: 'Zurück', home: 'Startseite',
    play: 'Wiedergabe/Pause', voldown: 'Leiser', mute: 'Stummschalten', volup: 'Lauter' };
  // D-pad arrows as filled carets (as on a real remote; the chevron is the row's › arrow, richtlinien §15).
  var KEY_ICON = { up: 'mdi:menu-up', down: 'mdi:menu-down', left: 'mdi:menu-left', right: 'mdi:menu-right',
    back: 'mdi:arrow-u-left-top', home: 'mdi:home-outline', play: 'mdi:play-pause', voldown: 'mdi:volume-minus', mute: 'mdi:volume-mute', volup: 'mdi:volume-plus' };
  T.padHtml = function (id, dead) {
    var tr = window.casoraTr || function (x) { return x; };
    var key = function (k, cls) {
      return '<button type="button" class="tvr-k ' + esc(cls) + '" data-tvr-key="' + esc(k) + '" data-tvr-ent="' + esc(id) + '" aria-label="' + esc(tr(KEY_LABEL[k])) + '"'
        + ' ontouchstart="window._casoraTvRemote&&window._casoraTvRemote.touch(event)"'
        + ' ontouchend="window._casoraTvRemote&&window._casoraTvRemote.press(event,this)"'
        + ' onclick="window._casoraTvRemote&&window._casoraTvRemote.press(event,this)">'
        + (k === 'ok' ? esc(tr('OK')) : '<ha-icon icon="' + esc(KEY_ICON[k]) + '"></ha-icon>') + '</button>';
    };
    return '<style>' + PAD_CSS + '</style><div class="tvr" data-casora-nodismiss=""' + (dead ? ' aria-disabled="true"' : '') + '>'
      + '<div class="tvr-pad">' + key('up', 'tvr-d u') + key('left', 'tvr-d l') + key('ok', 'tvr-ok') + key('right', 'tvr-d r') + key('down', 'tvr-d d') + '</div>'
      + '<div class="tvr-row">' + key('back', 'tvr-b') + key('home', 'tvr-b') + key('play', 'tvr-b') + '</div>'
      + '<div class="tvr-row">' + key('voldown', 'tvr-b') + key('mute', 'tvr-b') + key('volup', 'tvr-b') + '</div></div>';
  };

  // ── Popup ─────────────────────────────────────────────────────────────────
  T.v3 = function () {
    var UI = window._casoraUI;
    if (!(UI && UI.stage && UI.soft && UI.soft() && window._casoraSoftKit)) return false;
    try { var v = localStorage.getItem('casora_popup_variant'); return !v || v === 'v3'; } catch (e) { return true; }
  };
  // The head's switch turns the TV on and off (it is what the tile's symbol switches).
  (window._casoraHeadSwitchHooks = window._casoraHeadSwitchHooks || []).push(function (src, hass) {
    var tpl = [].concat((src && src._config && src._config.template) || []).join(' ');
    if (!/\bcasora_tv_remote\b/.test(tpl)) return null;
    var id = src._stateObj && src._stateObj.entity_id;
    if (!id || id.indexOf('remote.') !== 0) return null;
    return { entities: [id], toggle: function (on, ids, h) { (h || hass).callService('remote', on ? 'turn_off' : 'turn_on', { entity_id: ids }); } };
  });

  // The v3 parts: c = { id, cfg (Firemote's config) | hint }.
  T.sec = function (part, c, states, hass, el) {
    var UI = window._casoraUI;
    if (!UI || !c) return '';
    var S = states || (hass && hass.states) || {}, st = S[c.id];
    if (part === 'line') {
      var app = T.activity(st);
      return UI.line(T.word(st), app ? [app] : []);
    }
    if (part === 'stage') {
      if (c.cfg) {
        // Firemote is created once into the stage's slot and follows hass itself (_casoraStageCard, 01-basis.js). The slot is
        // as high as the remote will be, so nothing jumps when it comes (§9).
        if (window._casoraStageCard) window._casoraStageCard(el, c.cfg);
        var hgt = Math.round(600 * (c.cfg.scale || 100) / 100);
        return UI.stage('content', { html: '<div data-casora-stage-card="" style="display:flex;justify-content:center;min-height:' + hgt + 'px;'
          + '--ha-card-border-width:0;--ha-card-box-shadow:none;"></div>' });
      }
      if (!st) return UI.stage('status', { icon: 'mdi:remote-tv-off', tone: 'off', text: 'Fernbedienung fehlt', dial: false });
      return UI.stage('content', { html: T.padHtml(c.id, !usable(st)), state: usable(st) ? null : 'na' });
    }
    if (part === 'apps') {
      var list = T.apps(st);
      if (!list.length) return '';
      var cur = usable(st) && st.state === 'on' ? String((st.attributes || {}).current_activity || '') : '';
      var rows = list.map(function (name) {
        var on = !!cur && (cur === name || T.appName(cur) === name);
        return { icon: 'mdi:application-outline', iconTone: on ? 'accent' : null, label: name, active: on, value: on ? 'Läuft' : null,
          svc: usable(st) ? { domain: 'remote', service: 'turn_on', data: { entity_id: c.id, activity: name } } : null };
      });
      // Long lists (§6): the first 12, the rest behind „Alle (n) anzeigen“.
      var out = UI.group(rows.slice(0, 12), 'Apps');
      if (rows.length > 12 && UI.more) out += UI.more('tvr-apps', UI.group(rows.slice(12)), { keep: true, label: 'Alle ' + rows.length + ' anzeigen', less: 'Weniger' });
      return out;
    }
    if (part === 'hint') {
      if (!c.hint) return '';
      var row = c.hint === 'adb'
        ? { icon: 'mdi:remote-tv', label: 'Firemote braucht ADB', sub: 'Für die volle Fernbedienung die Integration Android Debug Bridge für dieses Gerät einrichten.', subWrap: true, url: ADB_URL }
        : { icon: 'mdi:remote-tv', label: 'Volle Fernbedienung mit Firemote', sub: 'Die Karte Firemote aus HACS installieren, dann steht sie hier.', subWrap: true, url: FIREMOTE_URL };
      return UI.group([row], 'Firemote');
    }
    return '';
  };

  T.popup = function (entity, hass, vars) {
    var id = entity && entity.entity_id;
    if (!id || !hass) return { type: 'vertical-stack', cards: [] };
    var S = hass.states || {};
    var m = T.mode(hass, id, vars, T.hasCard(), window.innerHeight);
    if (T.v3()) {
      var K = window._casoraSoftKit;
      var cj = JSON.stringify({ id: id, cfg: m.cfg || null, hint: m.hint || null });
      var call = function (p) { return 'return window._casoraTvRemote ? window._casoraTvRemote.sec(' + JSON.stringify(p) + ', ' + cj + ', states, hass, this) : "";'; };
      var f = { line: { card: K.secCard([id], call('line'), S) },
        // Firemote's stage watches nothing: it is drawn once, the card follows hass on its own.
        stage: { card: K.secCard(m.cfg ? [] : [id], call('stage'), S) } };
      var right = [];
      if (!m.cfg) {
        if (T.apps(S[id]).length) { f.apps = { card: K.secCard([id], call('apps'), S) }; right.push('apps'); }
        f.hint = { card: K.secCard([], call('hint'), S) }; right.push('hint');
      }
      return K.layout({ fields: f, top: ['line'], stage: 'stage', left: [], right: right, entity: id });
    }
    // Other looks: Firemote as it is, else HA's row of the remote.
    if (m.cfg) return { type: 'vertical-stack', cards: [m.cfg] };
    return { type: 'vertical-stack', cards: [{ type: 'entities', entities: [id] }] };
  };
})();
