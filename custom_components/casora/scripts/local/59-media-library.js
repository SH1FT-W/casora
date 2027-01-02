// ── Media library: browse and start music, radio and videos from the media popup (window._casoraMediaLibrary) ─────────
//
// The media popup gets a row „Mediathek“ when the player can be browsed (MediaPlayerEntityFeature BROWSE_MEDIA 131072 and
// PLAY_MEDIA 512). It opens a page of its own with Home Assistant's media tree for this player
// (media_player/browse_media): what can be opened is opened, what can only be played plays at once and the page stays, so
// the next pick is one tap away. Covers as a shelf where the items have pictures, a numbered list for tracks.
//   L.can(st)              → whether the player is offered the library
//   L.kind(node)           → 'covers' | 'list': how the children of a node are shown
//   L.match(nodes, words)  → the children whose title holds every word (the field „In dieser Liste suchen“)
//   L.play(id, node, how)  → the service call; how: '' plays now, 'add' appends to the queue (MEDIA_ENQUEUE 2097152)
//   L.bar(st, wide, viewOnly) → what the bar under the page shows for the player (nothing while it is not playing)
//   L.open(entityId)       opens the page; ‹ in the head leads one level up, from the start page to the popup before
// The bar under the page shows the song of the player (position, pause or play, next, volume on wide screens); its
// title opens the Player popup, whose ‹ comes back to this level (_openPlayer).
// Players with SEARCH_MEDIA (4194304) search their whole service (media_player/search_media), the others the open list.
// Titles and pictures come from the service: text through textContent only, picture addresses through casoraSafeUrl.
(function () {
  if (window._casoraMediaLibrary) return;
  var L = window._casoraMediaLibrary = {};
  var BROWSE = 131072, PLAY = 512, ENQUEUE = 2097152, SEARCH = 4194304;
  var SEEK = 2, PAUSE = 1, VOLUME = 4, NEXT = 32, RESUME = 16384;
  var STEP = 60;   // rows drawn at once; the next ones when the end comes near
  var T = function (s) { return window.casoraTr ? window.casoraTr(s) : s; };
  var has = function (st, bit) { return (Number(((st || {}).attributes || {}).supported_features || 0) & bit) !== 0; };
  var hassNow = function () { var ha = document.querySelector('home-assistant'); return (ha && ha.hass) || null; };

  L.can = function (st) { return !!st && st.state !== 'unavailable' && st.state !== 'unknown' && has(st, BROWSE) && has(st, PLAY); };
  L.kind = function (node) {
    var c = (node && node.children) || [];
    if (!c.length) return 'list';
    var tracks = c.filter(function (x) { return !x.can_expand && /^(track|music|episode|podcast)$/.test(String(x.media_class || '')); }).length;
    if (tracks > c.length / 2) return 'list';
    return c.filter(function (x) { return !!x.thumbnail; }).length >= c.length / 2 ? 'covers' : 'list';
  };
  var fold = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss'); };
  L.match = function (nodes, q) {
    var words = fold(q).split(/\s+/).filter(Boolean);
    return (nodes || []).filter(function (n) { var t = fold(n.title); return words.every(function (w) { return t.indexOf(w) > -1; }); });
  };
  // The bar: a player that is not playing or paused (off, idle, unavailable) has no song to show, so no bar. A View only
  // player (viewOnly) shows the song without controls. The volume only on wide screens.
  L.bar = function (st, wide, viewOnly) {
    var a = (st && st.attributes) || {}, show = !!st && /^(playing|paused|buffering)$/.test(st.state);
    var ctl = show && !viewOnly, playing = !!st && st.state === 'playing', dur = parseFloat(a.media_duration);
    return {
      show: show,
      line: show && dur > 0,
      knob: show && dur > 0 && !viewOnly && has(st, SEEK),
      playPause: ctl && (playing ? has(st, PAUSE) : has(st, RESUME)),
      next: ctl && has(st, NEXT),
      volume: ctl && !!wide && has(st, VOLUME) && a.volume_level != null,
    };
  };
  L.play = function (id, node, how) {
    var data = { media_content_id: node.media_content_id, media_content_type: node.media_content_type };
    if (how) data.enqueue = how;
    return { domain: 'media_player', service: 'play_media', data: data, target: { entity_id: id } };
  };
  // Music Assistant's own play action starts an album or playlist at one song (start_item, Home Assistant 2026.11 on).
  // Only for a player of that integration whose action offers the field; the rest keeps L.play.
  L.isMA = function (hass, id) { var e = ((hass || {}).entities || {})[id]; return !!e && e.platform === 'music_assistant'; };
  L.canPlayOn = function (hass, id) {
    var f = ((((hass || {}).services || {}).music_assistant || {}).play_media || {}).fields || {};
    return L.isMA(hass, id) && !!f.start_item;
  };
  // An opened album or playlist: its songs are listed, and a song tapped in it plays on from there.
  var songList = function (n) { return !!n && /^(album|playlist)$/.test(String(n.media_class || '')); };
  L.playOn = function (id, list, song) {
    var data = { media_id: list.media_content_id, media_type: list.media_content_type, enqueue: 'replace', start_item: song.media_content_id };
    return { domain: 'music_assistant', service: 'play_media', data: data, target: { entity_id: id } };
  };
  // Symbol of an item without a picture.
  var ICONS = { album: 'mdi:album', artist: 'mdi:account-music', playlist: 'mdi:playlist-music', track: 'mdi:music-note', music: 'mdi:music', genre: 'mdi:guitar-acoustic',
    podcast: 'mdi:podcast', episode: 'mdi:podcast', channel: 'mdi:radio', url: 'mdi:radio', app: 'mdi:apps', movie: 'mdi:movie-open', tv_show: 'mdi:television-classic',
    season: 'mdi:television-classic', video: 'mdi:play-box', image: 'mdi:image', game: 'mdi:gamepad-variant' };
  L.icon = function (n) { return ICONS[n && n.media_class] || ICONS[n && n.children_media_class] || 'mdi:folder-music'; };
  // The word under a result of a whole-service search. Radio (class music) and audiobook (class directory) get none: Music Assistant
  // sends them with classes that say nothing about their kind.
  var WORDS = { track: 'Song', album: 'Album', artist: 'Künstler', playlist: 'Playlist', podcast: 'Podcast' };

  // The row in the media popup (47-media-extra.js puts it above the speakers).
  L.rowHtml = function (id) {
    var UI = window._casoraUI;
    if (!UI) return '';
    return '<div data-casora-library="' + window.casoraEsc(id) + '" role="button" tabindex="0" style="cursor:pointer;">'
      + UI.group([{ icon: 'mdi:music-box-multiple', iconTone: 'accent', label: 'Mediathek', sub: 'Playlists, Alben und Radio', tappable: true }], null) + '</div>';
  };

  // Own layer (position + z-index): the popup's ground is positioned and would be painted over plain text and rows.
  var CSS = ':host{display:block;position:relative;z-index:1;padding:0 16px 6px;font-family:var(--casora-font,inherit);color:var(--ml-ink);text-align:left;'
    + '--ml-ground:linear-gradient(var(--casora-popup-tint,var(--ha-dialog-surface-background,var(--ha-dialog-background,rgba(0,0,5,0.5)))),var(--casora-popup-tint,var(--ha-dialog-surface-background,var(--ha-dialog-background,rgba(0,0,5,0.5)))))'
    + ',var(--ha-dialog-surface-background,var(--ha-dialog-background,rgb(24,23,27)));}'
    + '*{box-sizing:border-box;}button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;}'
    + 'button:focus-visible,input:focus-visible{outline:2px solid var(--ml-ink);outline-offset:2px;}'
    + '.bar{display:flex;align-items:center;gap:10px;min-height:44px;margin-bottom:12px;}'
    + '.ti{flex:1 1 auto;min-width:0;font-size:20px;font-weight:650;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '.all{flex:none;display:inline-flex;align-items:center;gap:6px;height:44px;padding:0 18px;border-radius:22px;background:var(--ml-ink);color:var(--ml-on);font-weight:650;font-size:15px;}'
    + '.find{display:block;width:100%;height:44px;border:0;border-radius:var(--casora-popup-row-radius,20px);background:var(--ml-fill);color:var(--ml-ink);font:inherit;font-size:16px;padding:0 16px;margin-bottom:16px;-webkit-appearance:none;}'
    + '.find::placeholder{color:var(--ml-ink2);opacity:1;}'
    + '.covers{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(132px,42%),1fr));gap:18px 14px;}'
    + '.cv{display:block;width:100%;min-width:0;}'
    + '.pic{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:1;border-radius:14px;overflow:hidden;background:var(--ml-fill);color:var(--ml-ink2);}'
    + '.pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}.pic ha-icon{--mdc-icon-size:34px;}'
    + '.nm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:8px;font-size:14px;line-height:1.3;font-weight:550;overflow-wrap:anywhere;}'
    + '.list{border-radius:var(--casora-popup-row-radius,20px);background:var(--ml-fill);overflow:hidden;}'
    + '.row{display:flex;align-items:center;min-height:56px;}.row + .row{border-top:1px solid var(--ml-line);}'
    + '.go{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 6px 8px 14px;}'
    + '.go .pic{flex:none;width:40px;border-radius:9px;}.go .pic ha-icon{--mdc-icon-size:22px;}'
    + '.go .nm{margin:0;font-size:15.5px;}.tx{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;}'
    + '.ty{margin-top:2px;font-size:12.5px;line-height:1.3;color:var(--ml-ink2);}.num{flex:none;width:26px;text-align:center;color:var(--ml-ink2);font-variant-numeric:tabular-nums;font-size:14px;}'
    + '.act{flex:none;width:48px;height:48px;display:grid;place-items:center;color:var(--ml-ink2);}'
    + '.on .nm{color:var(--ml-acc);}.on .num{color:var(--ml-acc);}'
    + '.msg{padding:28px 8px;text-align:center;color:var(--ml-ink2);font-size:15px;line-height:1.45;}.msg button{display:inline-block;margin-top:14px;height:44px;padding:0 20px;border-radius:22px;background:var(--ml-fill);color:var(--ml-ink);font-weight:600;}'
    + '.np{position:sticky;bottom:0;z-index:2;margin:0 -16px;padding:8px 16px 14px;background:var(--ml-ground);}.np:empty{display:none;}'
    + '.np-row{display:flex;align-items:center;gap:12px;}'
    + '.np-me{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:12px;min-height:52px;}'
    + '.np-me .pic{flex:none;width:52px;border-radius:10px;}.np-me .pic ha-icon{--mdc-icon-size:22px;}'
    + '.np-tx{display:flex;flex-direction:column;min-width:0;}'
    + '.np-t,.np-s{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.np-t{font-size:15px;font-weight:650;}.np-s{font-size:13px;color:var(--ml-ink2);}'
    + '.np-k{flex:none;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--ml-line);color:var(--ml-ink);cursor:pointer;}'
    + '.np-k.lg{background:var(--ml-acc);color:var(--ml-on);}.np-k ha-icon{--mdc-icon-size:26px;}'
    + '.np-vol{flex:0 0 min(220px,30%);min-width:0;}'
    // The time played, the line and the length on one row; the line's finger area is 44 px high, its layout 5 px.
    + '.hm-prog{display:flex;align-items:center;gap:10px;margin-bottom:6px;}'
    + '.hm-pos,.hm-len{flex:none;min-width:40px;font-size:12px;line-height:1;color:var(--ml-ink2);font-variant-numeric:tabular-nums;white-space:nowrap;}.hm-pos{text-align:right;}'
    + '.hm-seek{position:relative;flex:1 1 auto;min-width:0;padding:22px 0;margin:-22px 0;cursor:pointer;touch-action:pan-y;outline:none;user-select:none;-webkit-user-select:none;}'
    + '.hm-track{position:relative;flex:1 1 auto;min-width:0;height:5px;border-radius:999px;background:var(--ml-line);}.hm-seek .hm-track{overflow:visible;}'
    + '.hm-fill{position:relative;height:100%;border-radius:999px;background:var(--ml-ink);}'
    + '.hm-knob{position:absolute;right:-8px;top:50%;width:16px;height:16px;margin-top:-8px;border-radius:50%;background:#fff;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.28);transition:transform .12s ease;}'
    + '.hm-seek.drag .hm-knob,.hm-seek:focus-visible .hm-knob{transform:scale(1.25);}'
    + '.busy{opacity:.55;pointer-events:none;}@media (prefers-reduced-motion:no-preference){.pic img{transition:opacity .2s ease;}}';

  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  var icon = function (name) { var i = document.createElement('ha-icon'); i.setAttribute('icon', name); i.setAttribute('aria-hidden', 'true'); return i; };

  var defined = function () { return !!customElements.get('casora-media-library'); };
  if (!defined()) customElements.define('casora-media-library', class extends HTMLElement {
    setConfig(c) {
      // Opened by L.open (or back from the Player popup): the way back and the levels kept come with it.
      var p = L._pending && L._pending.id === c.entity ? L._pending : null;
      L._pending = null;
      this._id = c.entity;
      this._from = p ? p.from : this._from;
      this._path = p && p.path ? p.path : [];
      if (this.shadowRoot) return;
      this.attachShadow({ mode: 'open' });
      window.casoraTap(this.shadowRoot, 'button', function (b) { if (b._do) b._do(); });
      // A press on the bar (a finger or the mouse on the seek or the volume) holds the bar still until the gesture is over.
      // The gesture's end is heard on window in the capture phase: a tap handler stops the touchend further down, and the
      // seek and the slider handle their own touchend after this one. So the repaint waits until that event is handled.
      // A finger's pointerup comes before its touchend: the touch ends at touchend (or touchcancel) once no finger is left.
      var end = this._npDragEnd = () => {
        if (!this._npDrag) return;
        this._npDrag = false;
        if (this._npDirty) setTimeout(() => this._npPaint(), 0);
      };
      var notTouch = (ev) => { if (ev.pointerType !== 'touch') end(); };
      var noFinger = (ev) => { if (!ev.touches || !ev.touches.length) end(); };
      this._npWin = [['pointerup', notTouch], ['pointercancel', notTouch], ['touchend', noFinger], ['touchcancel', noFinger],
        ['resize', () => this._npPaint()]];   // the volume shows from 760 px wide on: the window's width, at once
      this._npWin.forEach((x) => window.addEventListener(x[0], x[1], true));
      // Only a press that starts on the bar holds it, not a row of the list.
      this.shadowRoot.addEventListener('pointerdown', (ev) => { if (this._np && this._np.contains(ev.target)) this._npDrag = true; });
    }
    set hass(h) {
      var first = !this._hass;
      this._hass = h;
      if (first && this._id) { if (this._path.length) this._restore(); else this._go(null); }
      else { this._mark(); this._npPaint(); }
    }
    disconnectedCallback() {
      (this._npWin || []).forEach((x) => window.removeEventListener(x[0], x[1], true));
      this._npFade(false);
      if (this._io) this._io.disconnect();
      clearTimeout(this._qT);
    }
    getCardSize() { return 8; }
    get _st() { return (((this._hass || {}).states) || {})[this._id]; }

    // Opens a node (null: the player's start page). An older answer that comes late is dropped.
    async _go(node, keepPath) {
      var run = this._run = (this._run || 0) + 1;
      this._keep();
      this._paintBusy();
      try {
        var msg = { type: 'media_player/browse_media', entity_id: this._id };
        if (node) { msg.media_content_id = node.media_content_id; msg.media_content_type = node.media_content_type; }
        var got = await this._hass.callWS(msg);
        if (run !== this._run) return;
        if (!keepPath) this._path.push(got || { title: '', children: [] });
        this._q = ''; this._found = null;
        this._paint();
        if (this.isConnected) this._scrollTo(0);  // left in the meantime: the popup open now keeps its position
      } catch (e) {
        if (run === this._run) this._paintError(node, e);
      }
    }
    _paintBusy() {
      var b = this.shadowRoot.querySelector('.body');
      if (b) { b.classList.add('busy'); return; }
      this._frame().appendChild(el('div', 'msg', T('Wird geladen …')));
    }
    _paintError(node, e) {
      var unable = e && (e.code === 'not_supported' || e.code === 'not_found');
      var f = this._frame();
      this._failed = true;
      var m = el('div', 'msg', T(unable ? 'Dieser Player bietet gerade keine Mediathek an.' : 'Die Mediathek antwortet nicht.'));
      if (!unable) {
        m.appendChild(el('br'));
        var again = el('button', '', T('Nochmal versuchen')); again.type = 'button';
        again._do = () => this._go(node);
        m.appendChild(again);
      }
      m.setAttribute('role', 'status');
      f.appendChild(m);
    }
    _frame() {
      var U = (window._casoraUI && window._casoraUI.tokens) || {};
      var r = this.shadowRoot;
      r.textContent = '';
      var s = el('style'); s.textContent = CSS; r.appendChild(s);
      this.style.setProperty('--ml-ink', U.ink || '#fff');
      this.style.setProperty('--ml-ink2', U.ink2 || 'rgba(255,255,255,0.6)');
      this.style.setProperty('--ml-on', 'var(--casora-popup-ui-on-ink, #000)');
      this.style.setProperty('--ml-fill', 'var(--casora-popup-row-fill, rgba(255,255,255,0.10))');
      this.style.setProperty('--ml-line', 'var(--casora-popup-row-line, rgba(127,127,127,0.18))');
      this.style.setProperty('--ml-acc', 'var(--casora-popup-accent, var(--primary-color))');
      var b = el('div', 'body'); r.appendChild(b);
      this._np = el('div', 'np'); r.appendChild(this._np);
      this._npKey = null; this._npDrag = false; this._npDirty = false;
      this._npPaint();
      return b;
    }
    // Remembers what the page shows on the current level (words, search results, scroll position) before another level
    // takes its place. A search still on its way is dropped, so its late answer changes nothing.
    // Not while an error page is on screen: the level was saved before that page replaced it.
    _keep() {
      var top = this._path[this._path.length - 1], c = this._scroller();
      if (top && !this._failed) top._view = { q: this._q, found: this._found, rows: this._drawn || 0, scroll: c ? c.scrollTop : 0 };
      this._dropSearch();
    }
    _dropSearch() { clearTimeout(this._qT); this._qT = null; }
    _scroller() { var P = window.casoraPopup, s = P && P.surface; return (s && s.querySelector('.content')) || null; }
    _scrollTo(y) { var c = this._scroller(); if (c) c.scrollTop = y; }
    // One level up (the ‹ in the popup's head); false on the start page: the popup goes back itself.
    up() {
      this._dropSearch();
      if (this._failed && this._path.length) this._failed = false;
      else if (this._path.length > 1) this._path.pop();
      else return false;
      this._showView(this._path[this._path.length - 1]._view || {});
      return true;
    }
    // The level on screen again from what _keep saved (after ‹, or when the page comes back from the Player popup).
    _restore() { this._showView((this._path[this._path.length - 1] || {})._view || {}); }
    _showView(v) {
      this._q = v.q || ''; this._found = v.found || null; this._note = ''; this._run = (this._run || 0) + 1;
      this._paint(v.rows);
      this._scrollTo(v.scroll || 0);
      // A search that did not finish before the level was left runs again; a finished one keeps its results.
      if (has(this._st, SEARCH) && this._q.length > 1 && !this._found) this._type(this._q, true, v.rows);
    }
    // The Player popup of this player. Its ‹ comes back here: the same levels, words and scroll, no new browse.
    _openPlayer() {
      if (!window._casoraNotifyOpenViaCard) return;
      var id = this._id, from = this._from, path = this._path.slice(0), P = window.casoraPopup;
      this._keep();
      window._casoraBackNext = { at: Date.now(), fn: function () {
        if (L.open(id, from, path)) return;
        // The player is unavailable now: the library cannot open; back to the popup it came from, else close.
        if (from) P.open(from); else P.close();
      } };
      // The arguments of the player call (09-weich-wiedergabe.js, 47-media-extra.js): noTile and popupOnly.
      window._casoraNotifyOpenViaCard(id, function (ok) {
        if (ok) return;
        window._casoraBackNext = null;
        if (P) P.moreInfo(id);
      }, null, true, false, true);
    }
    // The bar under the page. Paints only what changed: a new bar when the song, the volume or the controls change, and
    // no repaint while a finger holds a slider (it is painted once the finger lifts). The position runs on its own.
    _npPaint() {
      var np = this._np;
      if (!np) return;
      var st = this._st, a = (st && st.attributes) || {}, UI = window._casoraUI;
      var wide = window.innerWidth > 760, viewOnly = !!(window.casoraViewOnly && window.casoraViewOnly(this._id));
      var b = L.bar(st, wide, viewOnly);
      this._npFade(!!b.show && !!UI);
      // A bar that leaves ends its hold too: the touchend of that finger lands on the removed bar and never reaches the window.
      if (!b.show || !UI) { this._npKey = null; this._npDrag = this._npDirty = false; np.textContent = ''; return; }
      if (this._npDrag) { this._npHeldLength(a); this._npDirty = true; return; }
      this._npDirty = false;
      var pic = a.entity_picture_local || a.entity_picture || '';
      var muted = !!a.is_volume_muted, vol = Math.round((Number(a.volume_level) || 0) * 100);
      var key = JSON.stringify([b, st.state, a.media_title, a.media_artist, a.app_name, a.source, a.media_album_name, pic, vol, muted, a.media_duration]);
      if (key !== this._npKey) { this._npKey = key; this._npBuild(np, b, st, a, pic, muted, vol, UI); }
      this._npSync(st, a);
    }
    // A finger holds the bar: the held elements stay, so a new length is written into them in place. The seek code reads
    // the length from data-np-dur; no valid length (radio) writes an empty one, so the seek sends nothing. A still finger
    // shows its place in the new length (the fill keeps its width). On this branch the seek code keeps the seconds of the
    // last finger move, so a finger that does not move after the change still releases at the old seconds, until the drag
    // is held as a place on the line (the core change of another branch).
    _npHeldLength(a) {
      var f = this._npFill, s = this._npSeek;
      if (!f || !s) return;
      var dur = parseFloat(a.media_duration), ok = dur > 0 && isFinite(dur), v = ok ? String(dur) : '';
      if (s.getAttribute('data-np-dur') === v) return;
      [s, f, this._npPos].forEach(function (n) { if (n) n.setAttribute('data-np-dur', v); });
      if (!ok) return;
      var C = window._casoraNPClock, sec = dur * parseFloat(f.style.width) / 100;
      s.setAttribute('aria-valuemax', String(Math.round(dur)));
      if (this._npLen) this._npLen.textContent = C(dur);
      if (s.classList.contains('drag')) {
        if (this._npPos) this._npPos.textContent = C(sec);
        this._npSeekAria(sec, dur);
      }
    }
    // The seek's aria place: sec seconds of a song dur seconds long.
    _npSeekAria(sec, dur) {
      var s = this._npSeek;
      if (!s) return;
      s.setAttribute('aria-valuenow', String(Math.round(sec)));
      s.setAttribute('aria-valuetext', window._casoraNPClock(sec) + ' / ' + window._casoraNPClock(dur));
    }
    // The popup's bottom fade (more-below) would lie over the bar: while the bar shows, the popup has np-bar.
    _npFade(on) {
      var P = window.casoraPopup, pop = P && P.element;
      if (!pop) return;
      if (on) pop.setAttribute('np-bar', ''); else pop.removeAttribute('np-bar');
    }
    _npBuild(np, b, st, a, pic, muted, vol, UI) {
      // The focus on a key of the old bar goes to the same key of the new one (the pause key is a play key then).
      var was = this.shadowRoot && this.shadowRoot.activeElement, wasKey = was && was._npKind, keys = {};
      np.textContent = '';
      this._npFill = this._npPos = this._npSeek = this._npLen = null;
      var id = this._id, playing = st.state === 'playing';
      if (b.line) {
        var dur = parseFloat(a.media_duration);
        var prog = el('div', 'hm-prog'), at = this._npPos = el('span', 'hm-pos');
        var track = el('div', 'hm-track'), fill = el('div', 'hm-fill');
        fill.setAttribute('data-np-ent', id); at.setAttribute('data-np-ent', id);
        prog.appendChild(at);
        if (b.knob) {
          var seek = this._npSeek = el('div', 'hm-seek');
          seek.setAttribute('role', 'slider'); seek.setAttribute('tabindex', '0');
          seek.setAttribute('aria-label', T('Wiedergabeposition')); seek.setAttribute('aria-valuemin', '0');
          seek.setAttribute('aria-valuemax', String(Math.round(dur)));
          seek.setAttribute('data-np-seek', id); seek.setAttribute('data-np-dur', String(dur));
          fill.appendChild(el('i', 'hm-knob'));
          track.appendChild(fill); seek.appendChild(track); prog.appendChild(seek);
        } else { track.appendChild(fill); prog.appendChild(track); }
        prog.appendChild(this._npLen = el('span', 'hm-len', window._casoraNPClock(dur)));
        np.appendChild(prog);
        this._npFill = fill;
      }
      var row = el('div', 'np-row');
      var me = el('button', 'np-me'); me.type = 'button';
      me.setAttribute('aria-label', String(a.media_title || ''));
      me._do = () => this._openPlayer();
      me.appendChild(this._pic({ thumbnail: pic, media_class: 'music' }));
      var tx = el('span', 'np-tx');
      tx.appendChild(el('span', 'np-t', String(a.media_title || a.app_name || a.source || '')));
      tx.appendChild(el('span', 'np-s', String(a.media_artist || a.media_album_name || '')));
      me.appendChild(tx);
      row.appendChild(me);
      var key = (kind, name, word, svc, data, cls) => {
        // No tabindex here: 58-keyboard.js gives it on Tab (as to every popup control), and then Enter and Space tap the key.
        var k = el('div', 'np-k' + (cls ? ' ' + cls : '')); k.setAttribute('role', 'button'); k._npKind = kind; keys[kind] = k;
        k.setAttribute('aria-label', T(word));
        k.setAttribute('data-casora-svc', JSON.stringify({ domain: 'media_player', service: svc, data: data || {}, target: { entity_id: id } }));
        k.appendChild(icon(name)); row.appendChild(k);
      };
      if (b.playPause) key('pp', playing ? 'mdi:pause' : 'mdi:play', playing ? 'Pause' : 'Abspielen', playing ? 'media_pause' : 'media_play', null, 'lg');
      if (b.next) key('next', 'mdi:skip-next', 'Nächster Titel', 'media_next_track');
      if (b.volume) {
        var v = el('div', 'np-vol'); v.setAttribute('role', 'group'); v.setAttribute('aria-label', T('Lautstärke'));
        // Muted: the fill stands at 0 and the value reads „Stumm“, as the Player popup's slider does.
        v.innerHTML = UI.slider({ value: muted ? 0 : vol, label: muted ? T('Stumm') : '', bar: true, softHeight: 44,
          svc: { domain: 'media_player', service: 'volume_set', field: 'volume_level', scale: [0, 1, 0.01], target: { entity_id: id } } });
        // A Tab stop with a role, a name and a value, as the Player popup's slider (its keys come from casora-core.js).
        var sl = v.querySelector('.hui-sl');
        if (sl) {
          sl.setAttribute('role', 'slider'); sl.setAttribute('tabindex', '0'); sl.setAttribute('aria-label', T('Lautstärke'));
          sl.setAttribute('aria-valuemin', '0'); sl.setAttribute('aria-valuemax', '100'); sl.setAttribute('aria-valuenow', String(muted ? 0 : vol));
          sl._npKind = 'vol'; keys.vol = sl;
        }
        row.appendChild(v);
      }
      np.appendChild(row);
      if (wasKey && keys[wasKey]) { var K = window._casoraKeyboard; if (K && K.prepare) K.prepare(); keys[wasKey].focus({ preventScroll: true }); }
    }
    // Position and length of the song: the fill runs on from HA's position (_casoraNPBarSync), the label shows it.
    // The label carries the same data as the fill: the one-second tick in casora-core.js counts it on while it plays.
    // No position: the line stands at 0 and the label reads 0:00, as in the Player popup.
    _npSync(st, a) {
      var f = this._npFill;
      if (!f) return;
      var dur = parseFloat(a.media_duration), playing = st.state === 'playing', at = this._npPos, C = window._casoraNPClock;
      var pos = a.media_position == null ? '' : String(a.media_position);
      [f, at].forEach(function (n) {
        if (!n) return;
        n.setAttribute('data-np-pos', pos);
        n.setAttribute('data-np-dur', String(dur));
        n.setAttribute('data-np-at', String(Date.parse(a.media_position_updated_at || '') || 0));
        n.setAttribute('data-np-play', playing ? '1' : '0');
      });
      var p = window._casoraNPPos ? window._casoraNPPos({ entity: this._id, pos: a.media_position, dur: dur, posAt: a.media_position_updated_at, playing: playing }) : null;
      var now = p ? p.pos : 0;
      if (at) at.textContent = C(now);
      this._npSeekAria(now, dur);
      if (p && window._casoraNPBarSync) window._casoraNPBarSync(f);
      else f.style.width = '0%';
    }
    _bar(f) {
      var node = this._path[this._path.length - 1];
      if (this._path.length < 2 && !(node && node.can_play)) return;
      var bar = el('div', 'bar');
      var h = el('div', 'ti', (node && node.title) || ''); h.setAttribute('role', 'heading'); h.setAttribute('aria-level', '2');
      bar.appendChild(h);
      if (node && node.can_play) {
        var all = el('button', 'all'); all.type = 'button'; all.appendChild(icon('mdi:play')); all.appendChild(el('span', '', T('Abspielen')));
        all._do = () => this._play(node, '', all);
        bar.appendChild(all);
      }
      f.appendChild(bar);
    }
    // min: rows to draw at least (a level that was scrolled deep comes back with the rows it had).
    _paint(min) {
      this._failed = false;
      var node = this._path[this._path.length - 1];
      if (!node) return;
      var f = this._frame(), kids = node.children || [];
      this._bar(f);
      var wide = has(this._st, SEARCH);
      if (wide || kids.length > 8) {
        var q = el('input', 'find'); q.type = 'search'; q.value = this._q || '';
        q.placeholder = T(wide ? 'Titel, Alben, Playlists suchen' : 'In dieser Liste suchen');
        q.setAttribute('aria-label', q.placeholder);
        q.oninput = () => this._type(q.value, wide);
        f.appendChild(q);
      }
      var box = el('div', 'hits'); f.appendChild(box);
      this._hits(box, this._shown(node), node, min);
    }
    _shown(node) { return this._found || (this._q ? L.match(node.children, this._q) : node.children || []); }
    _type(v, wide, min) {
      this._q = v.trim(); this._found = null;
      var ask = wide && this._q.length > 1;
      this._note = ask ? 'Wird geladen …' : '';
      clearTimeout(this._qT);
      var node = this._path[this._path.length - 1], box = this.shadowRoot.querySelector('.hits');
      this._hits(box, this._shown(node), node, min);
      if (!ask) return;
      var asked = this._q, t = this._qT = setTimeout(() => {
        this._hass.callWS({ type: 'media_player/search_media', entity_id: this._id, search_query: asked }).then((r) => {
          if (this._qT !== t || this._q !== asked) return;
          this._found = (r && r.result) || []; this._note = '';
          this._hits(this.shadowRoot.querySelector('.hits'), this._found, { children: this._found });
        }, () => {
          if (this._qT !== t || this._q !== asked) return;
          this._note = 'Die Mediathek antwortet nicht.';
          if (!this._shown(node).length) this._hits(this.shadowRoot.querySelector('.hits'), [], node);  // matches stay as drawn
        });
      }, 350);
    }
    _hits(box, list, node, min) {
      if (!box) return;
      box.textContent = '';
      if (this._io) this._io.disconnect();
      this._drawn = 0;
      if (!list.length) {
        var none = el('div', 'msg', T(this._q ? this._note || 'Nichts gefunden' : 'Hier ist nichts zum Abspielen.')); none.setAttribute('role', 'status');
        box.appendChild(none); return;
      }
      // Results of a whole-service search: always a list, each with its word.
      var found = list === this._found;
      var covers = !found && L.kind({ children: list }) === 'covers', host = el('div', covers ? 'covers' : 'list');
      box.appendChild(host);
      var numbered = !covers && songList(node) && !this._q, at = 0;
      var more = () => {
        var to = Math.max(at + STEP, min || 0);
        list.slice(at, to).forEach((n, i) => host.appendChild(covers ? this._cover(n) : this._line(n, numbered ? at + i + 1 : 0, found)));
        at = this._drawn = to;
        this._mark();
        if (at >= list.length || typeof IntersectionObserver !== 'function') return;
        this._io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { this._io.disconnect(); more(); } }, { rootMargin: '600px' });
        this._io.observe(host.lastElementChild);
      };
      more();
    }
    _pic(n) {
      var p = el('span', 'pic'); p.appendChild(icon(L.icon(n)));
      var src = n.thumbnail && window.casoraSafeUrl ? window.casoraSafeUrl(n.thumbnail) : '';
      if (src) { var im = el('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.onerror = function () { im.remove(); }; im.src = src; p.appendChild(im); }
      return p;
    }
    _tap(n, b) { return () => (n.can_expand ? this._go(n) : n.can_play ? this._play(n, '', b, this._level()) : undefined); }
    // The opened album or playlist, when a song tapped in it plays on from there; null for search results and other levels.
    _level() {
      var top = this._path[this._path.length - 1];
      var list = !this._found && songList(top) && top.media_content_id;
      return list && L.canPlayOn(this._hass, this._id) ? top : null;
    }
    _cover(n) {
      var b = el('button', 'cv'); b.type = 'button'; b._node = n;
      b.appendChild(this._pic(n)); b.appendChild(el('span', 'nm', n.title || ''));
      b._do = this._tap(n, b);
      return b;
    }
    _line(n, num, found) {
      var r = el('div', 'row'); r._node = n;
      var b = el('button', 'go'); b.type = 'button';
      b.appendChild(num ? el('span', 'num', String(num)) : this._pic(n));
      var tx = el('span', 'tx'); tx.appendChild(el('span', 'nm', n.title || ''));
      if (found && WORDS[n.media_class]) tx.appendChild(el('span', 'ty', T(WORDS[n.media_class])));
      b.appendChild(tx);
      if (n.can_expand) b.appendChild(icon('mdi:chevron-right'));
      b._do = this._tap(n, r);
      r.appendChild(b);
      var act = (ic, word, fn) => { var a = el('button', 'act'); a.type = 'button'; a.setAttribute('aria-label', T(word) + ': ' + (n.title || '')); a.title = T(word); a.appendChild(icon(ic)); a._do = fn; r.appendChild(a); return a; };
      if (n.can_play && n.can_expand) act('mdi:play', 'Abspielen', () => this._play(n, '', r));
      if (n.can_play && has(this._st, ENQUEUE)) act('mdi:playlist-plus', 'Zur Warteschlange', () => this._play(n, 'add', r));
      return r;
    }
    _play(n, how, node, list) {
      var s = list ? L.playOn(this._id, list, n) : L.play(this._id, n, how);
      if (window.casoraHaptic) window.casoraHaptic('light');
      node.classList.add('busy');
      this._hass.callService(s.domain, s.service, s.data, s.target, false).then(() => {
        node.classList.remove('busy');
        if (!how) { this._last = list ? null : n.media_content_id; this._mark(); }
        if (how) this._say('Zur Warteschlange hinzugefügt', n.title);  // playing shows by itself: marked, and in the head
      }, () => { node.classList.remove('busy'); this._say('Konnte nicht abgespielt werden', n.title); });
    }
    _say(word, title) {
      this.dispatchEvent(new CustomEvent('hass-notification', { bubbles: true, composed: true, detail: { message: T(word) + (title ? ': ' + title : '') } }));
    }
    // The item that plays right now, by the player's own content id.
    _mark() {
      var st = this._st, id = st && /^(playing|buffering|paused)$/.test(st.state) ? st.attributes.media_content_id : null;
      if (!this.shadowRoot) return;
      this.shadowRoot.querySelectorAll('.row, .cv').forEach((x) => {
        var on = !!(x._node && x._node.media_content_id && (x._node.media_content_id === id || (id && x._node.media_content_id === this._last)));
        x.classList.toggle('on', on);
        if (on) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current');
      });
    }
  });

  // from: the popup to return to (default: the one open now); path: the levels to show again (back from the Player popup).
  L.open = function (id, from, path) {
    var P = window.casoraPopup, hass = hassNow(), st = hass && hass.states[id];
    if (!P || !L.can(st)) return false;
    if (arguments.length < 2) from = P.current;
    L._pending = { id: id, from: from, path: path || null };
    var name = window.casoraEntityName ? window.casoraEntityName.of(hass, id, st.attributes.friendly_name) : st.attributes.friendly_name;
    P.open({ title: 'Mediathek', eyebrow: String(name || ''), dismiss_on_background: false, head_switch: false,
      // No width of its own: it keeps the media popup's.
      popup_styles: (from || {}).popup_styles, back: function () {
        var surf = P.surface, el = surf && surf.querySelector('casora-media-library');
        if (el && el.up()) {
          // The browser's back used up the page's history entry: the popup notes a new one, so the next back works too.
          var frame = surf.getRootNode().host;
          if (frame && typeof frame._backSync === 'function') frame._backSync(false);
          return;
        }
        if (from) P.open(from); else P.close();
      },
      content: { type: 'custom:casora-media-library', entity: id } });
    return true;
  };
  if (window.casoraTap) window.casoraTap(window, '[data-casora-library]', function (hit) { L.open(hit.getAttribute('data-casora-library')); });
})();
