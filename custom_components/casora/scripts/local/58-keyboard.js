// Keyboard access inside Casora popups (window._casoraKeyboard).
//
// The popups' controls are plain elements with a tap attribute (data-casora-svc, data-hcal, data-lps-tap …); Tab skipped
// them. When someone uses Tab, every control of the open popup gets tabindex, a role and a name; Enter and Space tap it.
// Popups draw themselves anew after a tap: the focus then returns to the same control instead of falling to the page.
// Nothing runs for people who never press Tab. Tiles and badges: 22-halten.js.
(function () {
  if (window._casoraKeyboard) return;
  var K = window._casoraKeyboard = {};
  var MARK = 'data-casora-key';
  // Names for controls that only show a symbol, by the service they call.
  var SERVICE = { media_play_pause: 'Wiedergabe', media_play: 'Abspielen', media_pause: 'Pause', media_next_track: 'Nächster Titel', media_previous_track: 'Vorheriger Titel' };
  var T = function (s) { return window.casoraTr ? window.casoraTr(s) : s; };
  var popup = function () { var p = window.casoraPopup && window.casoraPopup.element; return p && p.isConnected && (p.shadowRoot || p); };
  var tap = function (el) { return Object.keys(el.dataset || {}).some(function (k) { return /^(casora(Svc|Mi|Cf)|hcal|lpsTap)$/.test(k); }); };

  // A control: marked for a tap, a button by role, or the outermost element with a hand cursor.
  K.isControl = function (el, cursor, parentCursor) {
    if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY|LABEL|HA-CARD)$/.test(el.tagName) || el.tagName.indexOf('-') > 0) return false;
    if (el.getAttribute('aria-disabled') === 'true' || el.getAttribute('aria-hidden') === 'true') return false;
    // A lamp's symbol does the same as the named switch in its row: one stop, not two.
    if (el.dataset && el.dataset.lpsTap && el.getAttribute('role') !== 'switch' && el.parentElement
      && [].some.call(el.parentElement.children, function (x) { return x !== el && x.getAttribute('role') === 'switch' && x.dataset.lpsTap === el.dataset.lpsTap; })) return false;
    if (tap(el)) return cursor !== 'default' || el.getAttribute('role') === 'button';
    return el.getAttribute('role') === 'button' || (cursor === 'pointer' && parentCursor !== 'pointer');
  };
  K.nameOf = function (el) {
    try { var s = JSON.parse(el.dataset.casoraSvc || 'null'); return s && SERVICE[s.service] ? T(SERVICE[s.service]) : ''; } catch (e) { return ''; }
  };
  // What a control is, independent of the element: a redraw makes new elements with the same tap and place.
  K.keyOf = function (el) {
    var d = el.dataset || {};
    // Without the value: − / + carry the next target, which changes with each tap.
    var svc = d.casoraStep != null ? 'step' + d.casoraStep : (d.casoraSame || d.casoraSvc || '');
    return [String(el.className || '').split(' ')[0], svc, d.casoraMi || '', d.casoraCf || '', d.hcal || '', d.lpsTap || '',
      svc || d.casoraMi || d.casoraCf || d.hcal || d.lpsTap ? '' : (el.textContent || '').trim()].join('|');
  };
  var each = function (root, fn) {
    [].forEach.call(root.querySelectorAll('*'), function (el) { fn(el); if (el.shadowRoot) each(el.shadowRoot, fn); });
  };
  K.prepare = function () {
    var root = popup();
    if (!root) return;
    each(root, function (el) {
      if (el.hasAttribute('tabindex')) return;
      var up = el.parentElement || (el.getRootNode() && el.getRootNode().host);
      if (!K.isControl(el, getComputedStyle(el).cursor, up ? getComputedStyle(up).cursor : '')) return;
      el.setAttribute('tabindex', '0');
      el.setAttribute(MARK, '');
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
      if (!el.hasAttribute('aria-label') && !(el.textContent || '').trim()) { var n = K.nameOf(el); if (n) el.setAttribute('aria-label', n); }
    });
  };
  var active = function () { var a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  K.restore = function (key, was) {
    var root = popup();
    // Only when the control is gone and nothing else took the focus meanwhile.
    if (!root || (was && was.isConnected)) return;
    var a = active(), host = root.host || root;
    if (a && a !== document.body && a !== host && !(a.contains && a.contains(host))) return;
    K.prepare();
    var hit = null;
    each(root, function (el) { if (!hit && el.hasAttribute('tabindex') && K.keyOf(el) === key) hit = el; });
    if (hit) hit.focus({ preventScroll: true });
  };
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Tab') { if (popup()) { try { K.prepare(); } catch (e) { /* the page keeps its own order */ } } return; }
    if ((ev.key !== 'Enter' && ev.key !== ' ') || ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    var el = ev.composedPath && ev.composedPath()[0];
    if (!el || !el.getAttribute || !popup()) return;
    var key = K.keyOf(el);
    // Early looks too: quick presses in a row (month arrows) otherwise fell to the page.
    [20, 60, 120, 250, 900, 1800].forEach(function (ms) { setTimeout(function () { K.restore(key, el); }, ms); });
    if (!el.hasAttribute(MARK)) return;   // a control with its own keys (switch, slider, button)
    ev.preventDefault(); ev.stopPropagation();
    if (!ev.repeat || el.dataset.casoraStep != null) el.click();
  }, true);
})();
