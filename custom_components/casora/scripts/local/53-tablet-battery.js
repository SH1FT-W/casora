// ── Wall tablet battery ──────────────────────────────────────────────────────────────────────────────────────────
// A small battery under the top right capsule (bell and ⋯) of the dashboard, on wall tablets only (casoraIsWallTablet:
// not on phones, not on a desktop). Off unless the dashboard turns it on in the Studio (Tapping & tablet › Wall tablet):
// casora_tablet_battery (true = show) and casora_tablet_battery_entity (a battery sensor; empty = automatic). Like the
// other dashboard settings they ride in the hero card of each view.
// Where the level comes from, in this order:
//   1. the battery sensor picked in the Studio,
//   2. Fully Kiosk Browser's own JavaScript interface (window.fully, the page runs in it: this very tablet),
//   3. the battery sensor of HA's Fully Kiosk integration, when the house has exactly one Fully tablet (with two or
//      more Casora cannot tell which one this is: then the Studio pick).
// Charging: Fully's isPlugged(), else a plugged-in / charging binary_sensor on the sensor's device.
// At or below the bell's battery threshold (casoraBattery: 20 % unless the Studio says otherwise) and not charging, the
// bell on this tablet gets an entry „Tablet-Akku schwach“ (≤ 10 % „fast leer“, red); the general battery entry then
// leaves this sensor out (no second line for the same battery).
// The hero card calls attach() from its styles on every render; a timer reads Fully's level every 30 s in between.
//   window._casoraTabletBattery.enabled(vars)          → the Studio switch (off unless true)
//   window._casoraTabletBattery.fullySensor(hass)      → the integration's battery sensor of the only Fully tablet, or ''
//   window._casoraTabletBattery.read(hass, vars, fully) → { pct, charging, entity, via: 'sensor'|'fully' } | null
//   window._casoraTabletBattery.level(b)               → 'ok' | 'low' | 'crit' | 'charging' | 'unknown'
//   window._casoraTabletBattery.html(b)                → markup of the indicator
//   window._casoraTabletBattery.row(b, now)            → the bell entry, or null
//   window._casoraTabletBattery.attach(card, vars, hass) → '0'; called from casora_room's styles
(function () {
  if (window._casoraTabletBattery) return;
  var B = window._casoraTabletBattery = {};
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = function (t) { return typeof window.casoraTr === 'function' ? window.casoraTr(t) : t; };
  var num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : null; };

  B.enabled = function (vars) { var v = vars && vars.casora_tablet_battery; return v === true || v === 'true'; };

  var dcOf = function (st) { return String(((st && st.attributes) || {}).device_class || ''); };
  // The only Fully Kiosk tablet's battery sensor (registry platform fully_kiosk, device_class battery).
  B.fullySensor = function (hass) {
    var R = (hass && hass.entities) || {}, S0 = (hass && hass.states) || {};
    var list = Object.keys(R).filter(function (id) {
      var r = R[id];
      return r && r.platform === 'fully_kiosk' && id.indexOf('sensor.') === 0 && S0[id] && (dcOf(S0[id]) === 'battery' || r.translation_key === 'battery');
    });
    return list.length === 1 ? list[0] : '';
  };
  // Charging from the sensor's device: Fully's „Plugged in“ (translation_key plugged_in), or a binary_sensor of class
  // battery_charging or plug. null = nothing says.
  var chargingOf = function (hass, id) {
    var R = (hass && hass.entities) || {}, S0 = (hass && hass.states) || {}, dev = R[id] && R[id].device_id;
    if (!dev) return null;
    var hit = Object.keys(R).filter(function (x) {
      var r = R[x];
      return r && r.device_id === dev && x.indexOf('binary_sensor.') === 0 && S0[x]
        && (r.translation_key === 'plugged_in' || dcOf(S0[x]) === 'battery_charging' || dcOf(S0[x]) === 'plug');
    }).sort()[0];
    return hit ? S0[hit].state === 'on' : null;
  };
  var fromSensor = function (hass, id) {
    var st = id && hass && hass.states && hass.states[id];
    var pct = st ? num(st.state) : null;
    if (pct == null) return null;
    return { pct: Math.max(0, Math.min(100, pct)), charging: chargingOf(hass, id) === true, entity: id, via: 'sensor' };
  };
  B.read = function (hass, vars, fully) {
    var pick = vars && vars.casora_tablet_battery_entity;
    if (typeof pick === 'string' && /^sensor\.[a-z0-9_]+$/.test(pick)) {
      var p = fromSensor(hass, pick);
      if (p) return p;
    }
    if (fully && typeof fully.getBatteryLevel === 'function') {
      try {
        var n = num(fully.getBatteryLevel());
        if (n != null && n >= 0) return { pct: Math.min(100, n), charging: typeof fully.isPlugged === 'function' ? !!fully.isPlugged() : false, entity: '', via: 'fully' };
      } catch (e) { /* Fully refused: the integration below */ }
    }
    return fromSensor(hass, B.fullySensor(hass));
  };
  B.level = function (b) {
    if (!b || b.pct == null) return 'unknown';
    if (window.casoraBattery) return window.casoraBattery.level(b.pct, { charging: b.charging });
    return b.charging ? 'charging' : b.pct <= 10 ? 'crit' : b.pct <= 20 ? 'low' : 'ok';
  };
  var COLOR = { low: 'var(--casora-battery-low, var(--casora-color-orange, #DE8A4E))', crit: 'var(--casora-battery-crit, var(--casora-color-red, #D35A4E))',
    charging: 'var(--casora-battery-ok, var(--casora-color-green, #6AAE78))' };
  B.html = function (b) {
    if (!b) return '';
    var lv = B.level(b), w = Math.round(Math.max(0, Math.min(100, b.pct)) / 100 * 15 * 10) / 10;
    var fill = COLOR[lv] || 'currentColor';
    var label = T('Akku') + ' ' + Math.round(b.pct) + ' %' + (b.charging ? ', ' + T('Lädt') : '');
    // A battery 24 × 12 (body, cap, level; a bolt over it while charging) and the number beside it.
    return '<span class="ctb" role="img" aria-label="' + esc(label) + '" data-level="' + lv + '">'
      + '<svg viewBox="0 0 24 12" aria-hidden="true"><rect x="0.75" y="0.75" width="19.5" height="10.5" rx="3" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.5"/>'
      + '<rect x="21.5" y="4" width="1.75" height="4" rx=".8" fill="currentColor" fill-opacity=".55"/>'
      + '<rect x="3" y="3" width="' + w + '" height="6" rx="1.4" fill="' + fill + '"/>'
      + (b.charging ? '<path d="M11.6 1.6 7.8 6.6h2.9l-1.3 3.8 3.9-5.1h-2.9z" fill="currentColor" stroke="var(--ctb-ground, #fff)" stroke-width=".6"/>' : '')
      + '</svg><b data-no-i18n>' + Math.round(b.pct) + ' %</b></span>';
  };
  // The bell entry: only at or below the threshold and not charging.
  B.row = function (b, now) {
    var lv = B.level(b);
    if (lv !== 'low' && lv !== 'crit') return null;
    var n = Math.round(b.pct);
    return { id: 'casora:tablet-battery', when: +(now || Date.now()), label: lv === 'crit' ? 'Tablet-Akku fast leer' : 'Tablet-Akku schwach',
      sub: 'Dieses Wandtablet laden', value: n + ' %', icon: 'battery', tone: lv === 'crit' ? 'bad' : 'warn', entity: b.entity || null,
      // The content key (casora-core settleSeen): a new entry only when it changes from weak to almost empty.
      seen: ['tablet-battery|' + lv] };
  };

  if (!window.document || window.document.nodeType !== 9) { B.attach = function () { return '0'; }; return; }
  var isTablet = function () { return !!(window.casoraIsWallTablet && window.casoraIsWallTablet()); };
  var hassOf = function () { var ha = document.querySelector('home-assistant'); return (ha && ha.hass) || null; };

  // Under the capsule, its right edge on the capsule's; the capsule's look (fill, rim, blur) where the design has one.
  var CSS = '.casora-tbat{position:fixed;z-index:20;pointer-events:none;right:calc(var(--hero-gutter, 24px) - var(--casora-chrome-capsule-pad, 3px));'
    + 'top:calc(var(--casora-chrome-btn-top, 12px) + var(--casora-chrome-btn-size, 34px) + var(--casora-chrome-capsule-pad, 3px) + var(--casora-space-2, 8px));'
    + 'height:28px;padding:0 10px 0 8px;display:flex;align-items:center;border-radius:999px;color:var(--casora-chrome-icon-color, var(--primary-text-color));'
    + 'background:var(--casora-chrome-capsule-fill, var(--casora-chrome-fill, rgba(0,0,0,0.40)));box-shadow:var(--casora-chrome-capsule-shadow, none);'
    + 'backdrop-filter:var(--casora-chrome-capsule-backdrop, none);-webkit-backdrop-filter:var(--casora-chrome-capsule-backdrop, none);'
    + '--ctb-ground:var(--card-background-color, #fff);font-family:var(--primary-font-family, inherit);}'
    + '.casora-tbat[hidden]{display:none;}'
    + '.casora-tbat .ctb{display:flex;align-items:center;gap:6px;}.casora-tbat svg{width:24px;height:12px;display:block;}'
    + '.casora-tbat b{font-size:var(--casora-fs-sub, 13px);font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;}'
    + '.casora-tbat [data-level="low"] b{color:var(--casora-battery-low, var(--casora-color-orange, #DE8A4E));}'
    + '.casora-tbat [data-level="crit"] b{color:var(--casora-color-red-text, var(--casora-color-red, #D35A4E));}';

  var cards = typeof Set === 'function' ? new Set() : null;
  var last = null;
  // The indicator in one hero card: drawn, updated or taken away.
  var paint = function (card, vars, hass, b) {
    var root = card && card.shadowRoot, ha = root && root.querySelector('ha-card');
    var el = ha && ha.querySelector(':scope > .casora-tbat');
    if (!b || !B.enabled(vars) || !isTablet()) { if (el) el.remove(); return; }
    if (!ha) return;
    if (!root.getElementById('casora-tbat-css')) {
      var st = document.createElement('style');
      st.id = 'casora-tbat-css';
      st.textContent = CSS;
      root.appendChild(st);
    }
    if (!el) { el = document.createElement('div'); el.className = 'casora-tbat'; ha.appendChild(el); }
    var html = B.html(b);
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
  };
  // The bell refreshes when the low state of this tablet changes (the level alone changes nothing there).
  var lowKey = '';
  var told = function (b, on) {
    var k = on && b ? B.level(b) : '';
    if (k !== 'low' && k !== 'crit') k = '';
    if (k === lowKey) return;
    lowKey = k;
    try { if (window._casoraNotify && typeof window._casoraNotify.refresh === 'function') window._casoraNotify.refresh(); } catch (e) { /* next poll */ }
  };
  B.attach = function (card, vars, hass) {
    try {
      var v = vars || {}, on = B.enabled(v) && isTablet();
      var b = on ? B.read(hass, v, window.fully) : null;
      if (on) { last = { vars: v, b: b }; if (cards) cards.add(card); } else if (cards) cards.delete(card);
      paint(card, v, hass, b);
      told(b, on);
    } catch (e) { /* the head stays as it is */ }
    return '0';
  };
  // Fully's level changes without a state change in HA: read it again every 30 s (the root hass for a sensor).
  setInterval(function () {
    if (!cards || !cards.size || document.hidden) return;
    var hass = hassOf();
    cards.forEach(function (card) {
      if (card.isConnected === false) { cards.delete(card); return; }
      var v = (last && last.vars) || {};
      var b = B.read(hass, v, window.fully);
      last = { vars: v, b: b };
      paint(card, v, hass, b);
      told(b, true);
    });
  }, 30000);

  // The bell: this tablet's entry; the general battery entry leaves out the same sensor.
  var ext = {
    standing: function (hass, rows) {
      if (!last || !last.b || !B.enabled(last.vars) || !isTablet()) return rows;
      var b = B.read(hass, last.vars, window.fully) || last.b;
      var r = B.row(b);
      if (!r) return rows;
      var out = rows.filter(function (x) { return !(x && x.id === 'casora:battery' && b.entity && x.entity === b.entity); });
      out.push(r);
      return out;
    },
  };
  window.CASORA_NOTIFY_EXTENSIONS = (window.CASORA_NOTIFY_EXTENSIONS || []).concat([ext]);
})();
