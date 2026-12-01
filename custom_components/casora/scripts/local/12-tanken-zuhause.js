// ── Tanken for a Home fuel type: tile „Tanken“ and its popup ─────────────────────────────────────────
// A Home fuel type (Studio → Fuel prices, section „In der Nähe“) is one Tanken sensor without a car:
// sensor.casora_tanken_zuhause_<kraftstoff>, origin home, no car_device_id, source null when no fuel price source is
// set up. The tile („Tanken“, whole house, no entity) shows that sensor as one line („1,74 € · E10“).
// The tap opens the popup „Tanken“ and draws the Tanken view around home into it (window._casoraTank.open, 12-tanken.js).
//   window._casoraFuelPrices.sensor(states)  → the Home fuel type sensor to show (first in E5, E10, Diesel order)
//   window._casoraFuelPrices.tile(states)    → the tile's text: „1,74 € · E10“, „– · E10“, „Kein Kraftstoff gewählt“,
//                                              „Keine Preisquelle“
//   window._casoraFuelPrices.popup(states, hass, vars) → the popup's card (a placeholder; the view is drawn into it)
//   window._casoraFuelPrices.body(states, hass) → the popup's body: the view (placeholder) or the empty stage
(function () {
  if (window._casoraFuelPrices) return;
  var F = window._casoraFuelPrices = {};
  var PREFIX = 'sensor.casora_tanken_zuhause_';
  var ORDER = ['e5', 'e10', 'diesel'];
  var LABEL = { e5: 'E5', e10: 'E10', diesel: 'Diesel' };
  var loc = function () { return window.casoraLocale ? window.casoraLocale() : 'de-DE'; };
  var price = function (n) { return Number(n).toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  // The shared escaper (casora-local.js); the copy only stands in when the loader has not run.
  var esc = window.casoraEsc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // The Home fuel type sensor to show. One type shows today; with more, the first in fixed order.
  F.sensor = function (states) {
    for (var i = 0; i < ORDER.length; i++) {
      var st = states && states[PREFIX + ORDER[i]];
      if (st && !(st.attributes || {}).car_device_id) return st;
    }
    return null;
  };

  // ── Tile ─────────────────────────────────────────────────────────────────
  // The line on the tile: no Home fuel type switched on; unavailable (HA start, the sensor has no attributes yet) as
  // other tiles word it; no price source (the sensor is there, source null); otherwise the price and the fuel.
  F.tile = function (states) {
    var st = F.sensor(states);
    if (!st) return 'Kein Kraftstoff gewählt';
    if (st.state === 'unavailable') return 'Nicht verfügbar';
    var a = st.attributes || {};
    if (a.source == null) return 'Keine Preisquelle';
    var n = parseFloat(st.state);
    return (isNaN(n) ? '–' : price(n) + ' €') + ' · ' + (LABEL[a.fuel] || a.fuel || '');
  };

  // ── Popup ────────────────────────────────────────────────────────────────
  // The Tanken view draws into the open popup (12-tanken.js K.open): it waits until the popup's content exists and
  // stops when the view is already open (a re-render of the body asks again).
  F.openView = function (sid, title) {
    var K = window._casoraTank;
    if (!K || typeof K.open !== 'function') return;
    var tries = 0;
    var go = function () {
      if (K.active()) return;
      var P = window.casoraPopup, pop = P && P.element;
      if (!pop || !pop.hasAttribute('open')) return;
      if (!K.open(sid, pop, null, title) && ++tries < 40) setTimeout(go, 25);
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
    F.openView(st.entity_id, titleOf(pop));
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
