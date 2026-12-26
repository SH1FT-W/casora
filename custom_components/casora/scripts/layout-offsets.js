// layout-offsets.js
(function () {
  if (window._casoraLayoutOffsets) return;
  window._casoraLayoutOffsets = true;

  var html = document.documentElement;

  // Tile rows register themselves (window._casoraSmartRows in smart-row.js). The page is walked
  // only while that registry is missing (no tile row yet, or older scripts in the cache); one walk serves all
  // lookups until the next microtask.
  var scanned = null;
  function scan() {
    if (scanned) return scanned;
    var out = scanned = [];
    (function walk(root, depth) {
      if (!root || depth > 20 || !root.querySelectorAll) return;
      var all = root.querySelectorAll('*'), sr = [], i, el;
      for (i = 0; i < all.length; i++) {
        el = all[i];
        if (el.localName === 'casora-smart-row') out.push(el);
        if (el.shadowRoot) sr.push(el.shadowRoot);
      }
      for (i = 0; i < sr.length; i++) walk(sr[i], depth + 1);
    })(document, 0);
    Promise.resolve().then(function () { scanned = null; });
    return out;
  }

  function tileRows() {
    var set = window._casoraSmartRows;
    if (!set) return scan();
    var out = [];
    set.forEach(function (el) { if (el.isConnected) out.push(el); });
    return out;
  }

  function isVisible(el) {
    var r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  // ── Sidebar width ─────────────────────────────────────────────────────────
  var lastSidebarW = -1;
  var sidebarDebounce = null;
  var sidebarObserversReady = false;

  function findSidebar() {
    try {
      var ha = document.querySelector('home-assistant');
      if (!ha || !ha.shadowRoot) return null;
      var ham = ha.shadowRoot.querySelector('home-assistant-main');
      if (!ham || !ham.shadowRoot) return null;
      var sb = ham.shadowRoot.querySelector('ha-sidebar');
      if (sb) return sb;
      var dr = ham.shadowRoot.querySelector('ha-drawer');
      if (!dr) return null;
      return dr.shadowRoot ? dr.shadowRoot.querySelector('ha-sidebar') : dr.querySelector('ha-sidebar');
    } catch (e) {
      return null;
    }
  }

  function setSidebarWidth(w) {
    if (w !== lastSidebarW) {
      lastSidebarW = w;
      html.style.setProperty('--casora-sidebar-w', w + 'px');
    }
  }

  // ── Content left edge ────────────────────────────────────────────────────
  // Where HA's panel area starts: the docked sidebar's width (full or
  // collapsed), 0 when the sidebar is hidden (kiosk, "hide sidebar") or only
  // slides in as a modal drawer on a narrow screen. Tablet layouts pin the
  // room card and the tile row to the viewport with position: fixed, so they
  // read this to start beside a docked sidebar instead of underneath it.
  // --casora-sidebar-w can't serve: an open modal drawer has a width too.
  var lastContentLeft = -1;

  function findPanelArea() {
    try {
      var ha = document.querySelector('home-assistant');
      var ham = ha && ha.shadowRoot && ha.shadowRoot.querySelector('home-assistant-main');
      return (ham && ham.shadowRoot && ham.shadowRoot.querySelector('partial-panel-resolver')) || null;
    } catch (e) {
      return null;
    }
  }

  function applyContentLeft() {
    var area = findPanelArea();
    if (!area) return;
    var r = area.getBoundingClientRect();
    if (r.width <= 0) return;
    var left = Math.max(0, Math.round(r.left));
    if (left !== lastContentLeft) {
      lastContentLeft = left;
      html.style.setProperty('--casora-content-left', left + 'px');
    }
  }

  function applySidebar() {
    applyContentLeft();
    var sb = findSidebar();
    if (!sb) return false;

    var r = sb.getBoundingClientRect();
    var w = (r.width > 0 && r.right > 0) ? Math.round(r.width) : 0;

    if (w > 0) {
      if (sidebarDebounce) { clearTimeout(sidebarDebounce); sidebarDebounce = null; }
      setSidebarWidth(w);
    } else if (!sidebarDebounce) {
      sidebarDebounce = setTimeout(function () {
        sidebarDebounce = null;
        var sb2 = findSidebar();
        if (sb2) {
          var r2 = sb2.getBoundingClientRect();
          setSidebarWidth((r2.width > 0 && r2.right > 0) ? Math.round(r2.width) : 0);
        }
      }, 300);
    }
    return true;
  }

  function setupSidebarObservers() {
    if (sidebarObserversReady) return;
    var sb = findSidebar();
    if (!sb) return;
    sidebarObserversReady = true;

    try {
      var ro = new ResizeObserver(applySidebar);
      ro.observe(sb);
      var area = findPanelArea();
      if (area) ro.observe(area);
    } catch (e) {}
    try {
      var mo = new MutationObserver(applySidebar);
      mo.observe(sb, { attributes: true });
      if (sb.parentNode) mo.observe(sb.parentNode, { attributes: true, childList: true });
    } catch (e) {}
  }

  function initSidebar() {
    if (applySidebar()) { setupSidebarObservers(); return; }
    var attempts = 0;
    var iv = setInterval(function () {
      if (++attempts > 60) { clearInterval(iv); return; }
      if (applySidebar()) { clearInterval(iv); setupSidebarObservers(); }
    }, 250);
  }

  function isDesktopOrTablet() {
    try {
      return !(window.matchMedia('(max-width: 767px)').matches &&
               window.matchMedia('(orientation: portrait)').matches);
    } catch (e) {
      return true;
    }
  }

  function findActiveEntityRow() {
    var found = tileRows();
    for (var i = 0; i < found.length; i++) {
      var el = found[i];
      if (el._scrollMode === false && isVisible(el)) return el;
    }
    return null;
  }

  // The child of the column that holds the tile row. Cards placed under the row are its later siblings.
  function rowCell(row) {
    var node = row;
    while (node.parentElement && node.parentElement.children.length < 2) {
      node = node.parentElement;
    }
    return node.parentElement ? node : null;
  }

  // A card placed under the tile row is still in normal flow, so its height has to come off the
  // tile area or the view grows past the viewport and the whole dashboard scrolls.
  var lastExtras = -1;
  function extrasHeight() {
    var row = findActiveEntityRow();
    var cell = row && rowCell(row);
    if (!cell) return 0;
    var kids = cell.parentElement.children;
    var total = 0, seen = false;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] === cell) { seen = true; continue; }
      if (!seen) continue;
      var r = kids[i].getBoundingClientRect();
      if (r.height <= 0) continue;
      total += r.height;
      // The gap a card sits in counts too, or the view is short by it.
      try {
        var cs = getComputedStyle(kids[i]);
        total += (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
      } catch (e) {}
    }
    return total;
  }

  function applyExtras() {
    if (!isDesktopOrTablet()) return;
    var px = Math.round(extrasHeight());
    if (px === lastExtras) return;
    lastExtras = px;
    html.style.setProperty('--casora-extras-h', px + 'px');
  }

  // ── Watching the extras ───────────────────────────────────────────────────
  // Watches the tile row, its column and the page: a card that loads late or changes height
  // resizes the column, a zoom or a window change resizes the page.
  var extrasRO = null, extrasWatched = [], extrasRow = null, extrasQueued = false, extrasSeries = null;

  function queueExtras() {
    if (extrasQueued) return;
    extrasQueued = true;
    requestAnimationFrame(function () {
      extrasQueued = false;
      applyExtras();
    });
  }

  function observeExtras(el) {
    if (!el || extrasWatched.indexOf(el) !== -1) return;
    extrasWatched.push(el);
    try { extrasRO.observe(el); } catch (e) {}
  }

  // True once the tile row is found and watched.
  function watchExtras() {
    applyExtras(); // also without a tile row: the last room's cards must not count here
    var row = findActiveEntityRow();
    var cell = row && rowCell(row);
    if (!cell) return false;
    if (!extrasRO) {
      try { extrasRO = new ResizeObserver(queueExtras); } catch (e) { return false; }
    }
    extrasRow = row;
    observeExtras(row);
    observeExtras(cell.parentElement);
    observeExtras(html);
    return true;
  }

  function endSeries() {
    if (!extrasSeries) return;
    clearInterval(extrasSeries.iv);
    extrasSeries = null;
  }

  // Watches the tile row now, or polls for it (every 250 ms, 20 times at most). Phone portrait does nothing.
  function initExtras() {
    if (!isDesktopOrTablet()) return;
    if (watchExtras()) { endSeries(); return; }
    if (extrasSeries) { extrasSeries.attempts = 0; return; }
    var series = extrasSeries = { attempts: 0 };
    series.iv = setInterval(function () {
      if (!isDesktopOrTablet() || watchExtras() || ++series.attempts >= 20) endSeries();
    }, 250);
  }

  window.addEventListener('resize', queueExtras);
  var turnT = null;
  window.addEventListener('resize', function () {
    // A turned phone: the tile row may appear only now.
    if (turnT || !isDesktopOrTablet() || (extrasRow && extrasRow.isConnected)) return;
    turnT = setTimeout(function () { turnT = null; initExtras(); }, 300);
  });
  window.addEventListener('resize', applyContentLeft);
  // "Animate room changes" off (window.casoraRoomAtOnce, casora-core.js): a room switch shows the new room at once, so
  // after the first load no title fades and no tile slides in. Set on the dashboard itself, so popups keep their
  // animation. On the phone: _roomMove in filter-overlay.js. On (the default): the variables are removed again.
  var ENTRY_ANIM_VARS = [['--casora-anim-name', 'none'], ['--casora-hero-anim-dur', '0s'], ['--casora-hero-anim-delay', '0s']];
  function noEntryAnimation(ev) {
    // HA adds the view to the address of a dashboard that just opened: no room switch.
    if (ev.detail && ev.detail.replace) return;
    try {
      var root = document.querySelector('home-assistant').shadowRoot.querySelector('home-assistant-main').shadowRoot
        .querySelector('ha-panel-lovelace').shadowRoot.querySelector('hui-root');
      var i;
      if (window.casoraRoomAtOnce()) {
        for (i = 0; i < ENTRY_ANIM_VARS.length; i++) root.style.setProperty(ENTRY_ANIM_VARS[i][0], ENTRY_ANIM_VARS[i][1]);
      } else {
        for (i = 0; i < ENTRY_ANIM_VARS.length; i++) root.style.removeProperty(ENTRY_ANIM_VARS[i][0]);
      }
    } catch (e) { /* no dashboard open */ }
  }
  window.addEventListener('location-changed', noEntryAnimation);

  window.addEventListener('location-changed', function () {
    // Drop stale observations and re-discover once the new view has rendered.
    if (extrasRO) { try { extrasRO.disconnect(); } catch (e) {} }
    extrasWatched = [];
    extrasRow = null;
    lastExtras = -1;
    // Early passes, so a new room has its height before it has been on screen long.
    setTimeout(queueExtras, 60);
    setTimeout(queueExtras, 180);
    setTimeout(initExtras, 400);
  });

  setTimeout(initSidebar, 200);
  setTimeout(initSidebar, 1500);
  setTimeout(initSidebar, 5000);

  setTimeout(initExtras, 200);
  setTimeout(initExtras, 1500);
})();
