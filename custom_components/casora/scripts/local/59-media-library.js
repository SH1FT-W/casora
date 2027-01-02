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
//   L.open(entityId)       opens the page; ‹ in the head leads one level up, from the start page to the popup before
// Players with SEARCH_MEDIA (4194304) search their whole service (media_player/search_media), the others the open list.
// Titles and pictures come from the service: text through textContent only, picture addresses through casoraSafeUrl.
(function () {
  if (window._casoraMediaLibrary) return;
  var L = window._casoraMediaLibrary = {};
  var BROWSE = 131072, PLAY = 512, ENQUEUE = 2097152, SEARCH = 4194304;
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
    return '<div data-casora-library="' + window.casoraEsc(id) + '" data-casora-open="" role="button" tabindex="0" style="cursor:pointer;">'
      + UI.group([{ icon: 'mdi:music-box-multiple', iconTone: 'accent', label: 'Mediathek', sub: 'Playlists, Alben und Radio', tappable: true }], null) + '</div>';
  };

  // Own layer (position + z-index): the popup's ground is positioned and would be painted over plain text and rows.
  var CSS = ':host{display:block;position:relative;z-index:1;padding:0 16px 6px;font-family:var(--casora-font,inherit);color:var(--ml-ink);text-align:left;}'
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
    + '.busy{opacity:.55;pointer-events:none;}@media (prefers-reduced-motion:no-preference){.pic img{transition:opacity .2s ease;}}';

  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  var icon = function (name) { var i = document.createElement('ha-icon'); i.setAttribute('icon', name); i.setAttribute('aria-hidden', 'true'); return i; };

  var defined = function () { return !!customElements.get('casora-media-library'); };
  if (!defined()) customElements.define('casora-media-library', class extends HTMLElement {
    setConfig(c) {
      this._id = c.entity;
      this._path = [];
      if (this.shadowRoot) return;
      this.attachShadow({ mode: 'open' });
      window.casoraTap(this.shadowRoot, 'button', function (b) { if (b._do) b._do(); });
    }
    set hass(h) {
      var first = !this._hass;
      this._hass = h;
      if (first && this._id) this._go(null);
      else this._mark();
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
      var top = this._path[this._path.length - 1], v = top._view || {};
      this._q = v.q || ''; this._found = v.found || null; this._note = ''; this._run = (this._run || 0) + 1;
      this._paint(v.rows);
      this._scrollTo(v.scroll || 0);
      // A search that did not finish before the level was left runs again; a finished one keeps its results.
      if (has(this._st, SEARCH) && this._q.length > 1 && !this._found) this._type(this._q, true, v.rows);
      return true;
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
    disconnectedCallback() { if (this._io) this._io.disconnect(); clearTimeout(this._qT); }
  });

  L.open = function (id) {
    var P = window.casoraPopup, hass = hassNow(), st = hass && hass.states[id];
    if (!P || !L.can(st)) return false;
    var from = P.current;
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
