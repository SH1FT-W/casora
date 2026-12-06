// ── Tanken for a Home fuel type: tile „Tanken“ and its popup ─────────────────────────────────────────
// A Home fuel type (Studio → Fuel prices, section „In der Nähe“) is one Tanken sensor without a car:
// sensor.casora_tanken_zuhause_<kraftstoff>, origin home, no car_device_id, source null when no fuel price source is
// set up. The tile („Tanken“, whole house, no entity) shows one type as one line („1,74 € · E10“), two or three as one
// chip per type in the order E5, E10, Diesel („E10 1,74 € · Diesel 1,63 €“), or, when the chips do not fit, the cheapest
// price and a count („1,63 € · Diesel +2“).
// The tap opens the popup „Tanken“ and draws the Tanken view around home into it (window._casoraTank.open, 12-tanken.js);
// with two or three types a Schnellwahl above the view switches between them.
//   window._casoraFuelPrices.sensors(states) → the Home fuel type sensors in the order E5, E10, Diesel
//   window._casoraFuelPrices.sensor(states)  → the first of them: the view starts on it
//   window._casoraFuelPrices.tile(states)    → the tile's text: „1,74 € · E10“, „E10 – · Diesel 1,63 €“, „Kein Kraftstoff gewählt“,
//                                              „Keine Preisquelle“
//   window._casoraFuelPrices.tileShort(states) → the short form for a narrow tile: „1,63 € · Diesel +2“ (empty for one type)
//   window._casoraFuelPrices.popup(states, hass, vars) → the popup's card (a placeholder; the view is drawn into it)
//   window._casoraFuelPrices.body(states, hass) → the popup's body: the view (placeholder) or the empty stage
(function () {
  if (window._casoraFuelPrices) return;
  var F = window._casoraFuelPrices = {};
  var PREFIX = 'sensor.casora_tanken_zuhause_';
  var ORDER = ['e5', 'e10', 'diesel'];
  var LABEL = { e5: 'E5', e10: 'E10', diesel: 'Diesel' };
  // The shared Tanken price format (12-tanken.js): the sensor's source decides the decimals.
  var price = function (n, source) { return window._casoraTank.price(n, source); };
  // The shared escaper (casora-local.js); the copy only stands in when the loader has not run.
  var esc = window.casoraEsc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // The Home fuel type sensors, in the fixed order E5, E10, Diesel (the Studio switches); a car's sensor is none of them.
  F.sensors = function (states) {
    var out = [];
    ORDER.forEach(function (k) {
      var st = states && states[PREFIX + k];
      if (st && !(st.attributes || {}).car_device_id) out.push(st);
    });
    return out;
  };
  // The first one: the view starts on it.
  F.sensor = function (states) { return F.sensors(states)[0] || null; };

  // ── Tile ─────────────────────────────────────────────────────────────────
  // The price of one sensor („1,74“), or null: no open station, or the sensor has no attributes yet.
  var priceOf = function (st) {
    var n = parseFloat(st.state);
    return isNaN(n) ? null : price(n, (st.attributes || {}).source);
  };
  // The label: the sensor's fuel attribute, else the entity id (…_zuhause_e10), since a sensor still unavailable at HA start
  // has no attributes yet. A renamed entity id is no fallback to slice, so the attribute wins when it is there.
  var labelOf = function (st) {
    var k = String((st.attributes || {}).fuel || String(st.entity_id || '').slice(PREFIX.length)).toLowerCase();
    return LABEL[k] || k;
  };
  var down = function (st) { return st.state === 'unavailable'; };
  var alive = function (list) { return list.filter(function (st) { return !down(st); }); };
  var noSource = function (list) { return list.every(function (st) { return (st.attributes || {}).source == null; }); };
  // „1,74 €“, or „–“ for no open station.
  var priceText = function (st) { var p = priceOf(st); return p == null ? '–' : p + ' €'; };
  // The line on the tile: no Home fuel type switched on; unavailable (HA start, the sensors have no attributes yet) as
  // other tiles word it; no price source (the sensors are there, source null); otherwise the prices. One type reads
  // „1,74 € · E10“; two or three read as chips, „E10 1,74 € · Diesel 1,63 €“ („–“ for a type with no open station).
  F.tile = function (states) {
    var list = F.sensors(states);
    if (!list.length) return 'Kein Kraftstoff gewählt';
    var live = alive(list);
    if (!live.length) return 'Nicht verfügbar';
    if (noSource(live)) return 'Keine Preisquelle';
    if (list.length === 1) return priceText(list[0]) + ' · ' + labelOf(list[0]);
    return list.map(function (st) { return labelOf(st) + ' ' + (down(st) ? '–' : priceText(st)); }).join(' · ');
  };
  // The short form for a tile too narrow for the chips (casoraStateFit measures and picks): the cheapest open price, its
  // fuel and „+“ for the other types: „1,63 € · Diesel +2“. One type, none, or an empty state (unavailable, no source):
  // nothing to count, no short form, so the state's own words stay.
  F.tileShort = function (states) {
    var list = F.sensors(states), live = alive(list);
    if (list.length < 2 || !live.length || noSource(live)) return '';
    var best = null;
    live.forEach(function (st) {
      var n = parseFloat(st.state);
      if (!isNaN(n) && (!best || n < parseFloat(best.state))) best = st;
    });
    best = best || live[0];
    return priceText(best) + ' · ' + labelOf(best) + ' +' + (list.length - 1);
  };

  // ── Popup ────────────────────────────────────────────────────────────────
  // The Tanken view draws into the open popup (12-tanken.js K.open): it waits until the popup's content exists and
  // stops when the view is already open (a re-render of the body asks again).
  // picks: with two or three types the Schnellwahl above the view ([{ sid, text }] in the tile's order), else null.
  F.openView = function (sid, title, picks) {
    var K = window._casoraTank;
    if (!K || typeof K.open !== 'function') return;
    var tries = 0;
    var go = function () {
      if (K.active()) return;
      var P = window.casoraPopup, pop = P && P.element;
      if (!pop || !pop.hasAttribute('open')) return;
      if (!K.open(sid, pop, null, title, picks) && ++tries < 40) setTimeout(go, 25);
    };
    setTimeout(go, 0);
  };
  // The popup's body: the Tanken view (a placeholder here, the view is drawn into the popup), or, with no Home fuel
  // type or no price source, the stage with the set-up line. An unavailable sensor still opens the view, which waits
  // for prices with its own texts. Never an empty popup.
  // The open popup's own title (its name from the tile, already translated): the view keeps it.
  var titleOf = function (pop) {
    var h = pop && pop.shadowRoot && pop.shadowRoot.querySelector('.header-title');
    return h ? h.textContent : null;
  };
  F.body = function (states, hass) {
    var UI = window._casoraUI, P = window.casoraPopup, pop = P && P.element;
    var st = F.sensor(states);
    if (!st || (st.state !== 'unavailable' && (st.attributes || {}).source == null)) {
      // The head of the popup already says the state (the tile's line); the stage gives only the way to fix it.
      return UI ? UI.stage('status', { dial: false, empty: { icon: 'mdi:gas-station-off-outline', text: 'Einstellen im Studio → Tanken' } }) : '';
    }
    var list = F.sensors(states);
    F.openView(st.entity_id, titleOf(pop), list.length > 1 ? list.map(function (x) { return { sid: x.entity_id, text: labelOf(x) }; }) : null);
    return '<div class="casora-fuel-view" data-casora-fuel="' + esc(st.entity_id) + '"></div>';
  };
  // The popup's card: a button-card with the body in its one field (the same shape as the Solar tip's popup).
  F.popup = function () {
    return {
      type: 'custom:button-card', entity: undefined, show_icon: false, show_name: false, show_label: false, show_state: false,
      tap_action: { action: 'none' }, hold_action: { action: 'none' },
      card_mod: { style: ':host { --ha-card-background: transparent !important; --ha-card-box-shadow: none !important; } ha-card { background: transparent !important; border: none !important; box-shadow: none !important; }' },
      styles: { card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: 'var(--casora-soft-card-top, 6px) 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': '"b"' }, { 'grid-template-columns': '1fr' }], custom_fields: { b: [{ 'justify-self': 'stretch' }] } },
      custom_fields: { b: '[[[ return window._casoraFuelPrices ? window._casoraFuelPrices.body(states, hass) : ""; ]]]' },
    };
  };

  window._casoraFuelPrices = F;
})();
