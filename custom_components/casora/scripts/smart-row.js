// smart-row.js

const EMPTY_SET = new Set();
const activeStates     = () => window.CASORA_ACTIVE_STATES || EMPTY_SET;
const filterCategories = () => window.CASORA_FILTER_CATEGORIES || {};
// HA leaf elements whose own shadow root never holds an ha-card (ha-card's is a slot, the icons and
// the ripple draw only themselves). _patchHaCardsDeep skips them: each one used to wait 40 frames
// for an ha-card that never comes, three times per tile (~250k calls while a phone dashboard loads).
const NO_CARD_INSIDE = new Set(['ha-card', 'ha-ripple', 'ha-svg-icon', 'ha-state-icon', 'ha-icon']);

(function measureSafeArea() {
  function measure() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;right:0;width:0;height:0;pointer-events:none;visibility:hidden;';
    probe.style.paddingLeft  = 'env(safe-area-inset-left, 0px)';
    probe.style.paddingRight = 'env(safe-area-inset-right, 0px)';
    document.body.appendChild(probe);  // casora-window: none, a hidden probe that measures the safe area, no text
    const cs = getComputedStyle(probe);
    const l = cs.paddingLeft, r = cs.paddingRight;
    probe.remove();
    document.documentElement.style.setProperty('--casora-measured-safe-left', l);
    document.documentElement.style.setProperty('--casora-measured-safe-right', r);
  }
  if (document.body) measure();
  else document.addEventListener('DOMContentLoaded', measure, { once: true });
  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', measure);
})();

const PAGE_ANIM_MS  = 900;  // time for the card entrance animation to finish
// Page load: until the page goes to another path, tiles show as soon as they are built and sorted, without an
// entrance. The browser is never idle while the modules start, so a row that waited for that kept finished tiles
// invisible for up to a second. Later rows (a room change) keep their entrance.
// The path is stored when the first row starts to build: HA may rewrite the URL (/my-dash -> /my-dash/home) before that.
let loadPath = null;
let pageLoad = true;
['location-changed', 'popstate'].forEach((t) => window.addEventListener(t, () => {
  if (loadPath && window.location?.pathname !== loadPath) pageLoad = false;
}, true));
// How long a row builds tiles before it lets the browser paint: on a page load there is nothing to keep smooth yet.
const BUILD_MS = 8, BUILD_LOAD_MS = 50;
const SORT_DELAY_MS = 2500; // hold time before a state change triggers a sort
// P-V2 (1.3): erst nach Ruhe umsortieren – nie unter dem Finger. Jede Bedienung irgendwo auf der Seite
// (Tippen, Tasten, Mausrad) schiebt das Umsortieren, bis QUIET_MS lang nichts passiert ist; solange ein
// Casora-Popup offen ist oder die Maus über der Reihe steht, wartet es ebenfalls.
const QUIET_MS = 2000;
// Load phase of a row: until then late colours (modules, sensors) still sort; afterwards the order holds.
const SETTLE_MS = 10000;
// The page load also ends SETTLE_MS after the loader is done, so a wall tablet that stays on one path gets the
// normal build steps and entrance for later rows. The event may have come before this module ran: then the flag is set.
function endPageLoad() {
  pageLoad = false;
  (window._casoraSmartRows || []).forEach((r) => r._endPageLoad());
}
if (window._casoraLocalLoaded) setTimeout(endPageLoad, SETTLE_MS);
else window.addEventListener('casora-local-loaded', () => setTimeout(endPageLoad, SETTLE_MS), { once: true });
// A tile's ha-card (the button-card's shadow root), where the page load's inline transition goes.
const tileHaCard = (w) => w.firstElementChild?.shadowRoot?.querySelector('ha-card') || null;
// A state change no tile of the row watches: one look at the row this long after the first one (#227).
const UNWATCHED_MS = 5000;
// Module fertig (casora-local-loaded): nach den beiden Neuzeichnungen (06: sofort, nach 1,5 s) jede
// Reihe in der Ladephase gleich nachsortieren (_settleSort). Ein Listener für alle Reihen.
if (!window._casoraRowSettle) {
  window._casoraRowSettle = true;
  window.addEventListener('casora-local-loaded', () => {
    [400, 1900].forEach((ms) => setTimeout(() => (window._casoraSmartRows || []).forEach((r) => r._settleSort && r._settleSort()), ms));
  });
}
if (!window._casoraLastInput) {
  window._casoraLastInput = 0;
  const markInput = () => { window._casoraLastInput = Date.now(); };
  ['pointerdown', 'pointerup', 'keydown', 'wheel', 'touchstart', 'touchmove', 'touchend', 'scroll'].forEach((t) =>
    window.addEventListener(t, markInput, { capture: true, passive: true }));
  // A tap (a swipe ends in pointercancel), for the hold below.
  window.addEventListener('pointerup', () => { window._casoraLastTap = Date.now(); }, { capture: true, passive: true });
}
// "Sort tiles" (Studio › Controls › Tiles, variable tile_sort; read by casora-core.js). After the load phase:
//   calm (default) – re-sort only after CALM_MS without any use, no popup open, pointer not over the row;
//   open – keep the order until the page opens again (Prüfung 2 fam-04/E19);
//   now  – re-sort after QUIET_MS like before E19.
// window.CASORA_SORT_MODE overrides the setting; window.CASORA_LIVE_SORT = true means 'now'.
const CALM_MS = 30000;
const HOVER_HOLD_MS = 5000;
// After a tap the order holds this long, also with "Right away" and while loading: the tile just switched moved away 2 s
// later, and the second tap on the same spot hit its neighbour.
const TAP_HOLD_MS = 8000;
function sortMode() {
  if (window.CASORA_LIVE_SORT === true) return 'now';
  let m = window.CASORA_SORT_MODE;
  if (m !== 'calm' && m !== 'open' && m !== 'now') {
    try { m = window._casoraSortModeRefresh ? window._casoraSortModeRefresh() : window._casoraSortMode; }
    catch (e) { m = window._casoraSortMode; }
  }
  return m === 'open' || m === 'calm' ? m : 'now';
}
// Pure decision for a pending re-sort (unit test: dev/unit/kachelreihe_sortiermodus.mjs).
// s = { mode, settled, idle (ms since the last input), tap (ms since the last tap), popup, hover, noAnim } →
// { act: 'skip' } | { act: 'wait', ms } | { act: 'sort', keep } (keep = hold the visible tile in place).
function sortDecision(s) {
  const live = !!s.settled;
  if (live && s.mode === 'open') return { act: 'skip' };
  if (s.noAnim) return { act: 'sort', keep: false };
  const calm = live && s.mode !== 'now';
  const quiet = calm ? CALM_MS : QUIET_MS;
  // A resting pointer holds "right away" back only briefly: on a desktop it would otherwise hold it for good.
  if (s.popup || (s.hover && (calm || s.idle < HOVER_HOLD_MS))) return { act: 'wait', ms: calm ? 2000 : 600 };
  if (s.tap != null && s.tap < TAP_HOLD_MS) return { act: 'wait', ms: Math.max(250, Math.min(5000, TAP_HOLD_MS - s.tap)) };
  // Look again at least every 5 s: a mode switched meanwhile (Studio, CASORA_LIVE_SORT) takes effect soon.
  if (s.idle < quiet) return { act: 'wait', ms: Math.max(250, Math.min(5000, quiet - s.idle)) };
  return { act: 'sort', keep: calm };
}
window._casoraSortDecide = sortDecision;
window._casoraSortModeNow = sortMode;
const SORT_MS       = 450;  // FLIP slide duration
const EASE_FORWARD  = 'cubic-bezier(0.4, 0, 0.2, 1)';
const EASE_BACK     = 'cubic-bezier(0.4, 0, 0.2, 1)';
const STAGGER_MS    = 0;    // all cards move together

function resolveCardConfig(cfg) {
  let c = cfg, depth = 0;
  while (c?.type === 'conditional' && c.card && depth++ < 4) c = c.card;
  return c;
}

// Opt in with ?casora_rowlog=1 on the dashboard URL. Off, this costs one
// property read per call and prints nothing.
let ROWLOG = null;
function rowLog() {
  if (ROWLOG === null) {
    try { ROWLOG = /[?&]casora_rowlog=1/.test(location.search) || !!window.CASORA_ROW_DEBUG; }
    catch (e) { ROWLOG = false; }
  }
  if (!ROWLOG) return;
  console.info.apply(console, ['casora-row'].concat([].slice.call(arguments)));
}

// Home Assistants Sichtbarkeit „user“ (visibility: [{condition: 'user', users: [...]}]): HA wertet
// sie nur in hui-card aus, Casoras Reihe legt ihre Karten selbst an. Leere Liste = niemand
// (ausgeblendeter Raum). Andere Bedingungen bleiben unbeachtet (gelten als erfüllt).
function userHides(cfg, user) {
  const list = cfg && Array.isArray(cfg.visibility) ? cfg.visibility : null;
  if (!list) return false;
  return list.some((v) => v && v.condition === 'user' && Array.isArray(v.users)
    && !(user && user.id && v.users.indexOf(user.id) !== -1));
}

function currentUser() {
  try { const h = document.querySelector('home-assistant'); return (h && h.hass && h.hass.user) || null; }
  catch (e) { return null; }
}

function isCardDisabled(cfg, phone, user) {
  if (userHides(cfg, user || currentUser())) return true;
  const c = resolveCardConfig(cfg);
  if (c !== cfg && userHides(c, user || currentUser())) return true;
  const v = c && c.variables && c.variables.enabled;
  if (v === false || v === 'false' || v === 0 || v === '0') return true;
  const s = c && c.variables && c.variables.surfaces;
  if (s === 'phone')   return !phone;
  if (s === 'desktop') return !!phone;
  return false;
}

// A card with no template is one Casora only stores: it draws whatever it likes
// at whatever height, and the tracks here are fixed.
function isRawCard(cfg) {
  const c = resolveCardConfig(cfg);
  return !!c && !c.template && !String(c.type || '').startsWith('custom:casora-');
}

// button-card's templates, reached the way button-card reaches them.
let _llTpl = null;
function llTemplates() {
  if (_llTpl) return _llTpl;
  try {
    let e = document.querySelector('home-assistant');
    e = e && e.shadowRoot && e.shadowRoot.querySelector('home-assistant-main');
    e = e && (e.shadowRoot || e);
    e = e && e.querySelector('partial-panel-resolver, ha-drawer partial-panel-resolver');
    e = e && (e.shadowRoot || e);
    e = e && e.querySelector('ha-panel-lovelace');
    e = e && e.shadowRoot && e.shadowRoot.querySelector('hui-root');
    const t = e && e.lovelace && e.lovelace.config
      && e.lovelace.config.button_card_templates;
    if (t) _llTpl = t;
    return t || {};
  } catch (e) { return {}; }
}

// `show_when: active` steht meist in der Vorlage (z. B. casora_updates), nicht an der Karte.
// Nur die Karte zu lesen ließ die Kachel erst in voller Höhe erscheinen und dann zuklappen –
// am Handy sprang alles darunter nach oben (Hemma 2.2.0, MIT).
function startsClosed(cfg) {
  const c = resolveCardConfig(cfg);
  if (!c) return false;
  const own = c.variables?.show_when;
  if (own !== undefined && own !== null && own !== '') return String(own) === 'active';
  const names = Array.isArray(c.template) ? c.template : (c.template ? [c.template] : []);
  const tpl = llTemplates();
  const seen = new Set();
  // Wie button-card: die zuletzt genannte Vorlage gewinnt, Eltern nur, wenn sie nichts sagt.
  const walk = (name, depth) => {
    if (!name || depth > 4 || seen.has(name)) return undefined;
    seen.add(name);
    const t = tpl[name];
    if (!t) return undefined;
    const up = Array.isArray(t.template) ? t.template : (t.template ? [t.template] : []);
    const v = t.variables?.show_when;
    if (v !== undefined && v !== null && v !== '') return String(v);
    for (let k = up.length - 1; k >= 0; k--) {
      const r = walk(up[k], depth + 1);
      if (r !== undefined) return r;
    }
    return undefined;
  };
  for (let k = names.length - 1; k >= 0; k--) {
    const r = walk(names[k], 0);
    if (r !== undefined) return r === 'active';
  }
  return false;
}

// Returns the card's filter category, or null if it should always be shown.
function getFilterCategory(card) {
  const cfg = resolveCardConfig(card?._config);
  if (!cfg) return null;
  const direct = cfg.variables?.mobile_filter_category;
  if (direct !== null && direct !== undefined) return direct;
  const tmpl = cfg.template;
  const list = Array.isArray(tmpl) ? tmpl : (tmpl ? [tmpl] : []);
  const cats = filterCategories();
  for (const t of list) {
    if (Object.prototype.hasOwnProperty.call(cats, t)) return cats[t];
  }
  if (list.includes('casora_mobile_header')) {
    const slug = String(cfg.name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (Object.prototype.hasOwnProperty.call(HEADER_CATEGORIES, slug)) return HEADER_CATEGORIES[slug];
  }
  return null;
}

const ROW_TEMPLATE_FLAGS = {
  casora_mobile_weather:        { full_width: true },
  casora_mobile_header:         { full_width: true },
  casora_mobile_filter_badges:  { full_width: true, no_filter: true },
  casora_mobile_sensor_chips:   { full_width: true, no_filter: true, collapsed_spacer: true },
  casora_mobile_now_playing:    { full_width: true, no_filter: true },
  casora_scene_row:             { full_width: true },
};

// A header is generic, so the category it labels comes from its name.
const HEADER_CATEGORIES = { scenes: 'unfiltered' };

// Größe am Handy „Automatisch“ (1.5): Kacheln in einem Rahmen neu zeichnen (auch in bedingten Karten).
function kickTiles(root) {
  const walk = (el, d) => {
    if (!el || d > 12) return;
    if (el.tagName === 'BUTTON-CARD') { if (window.casoraKick) window.casoraKick(el); return; }
    for (const k of [...(el.shadowRoot ? el.shadowRoot.children : []), ...(el.children || [])]) walk(k, d + 1);
  };
  walk(root, 0);
}

// variables.size is the Studio's "Size on phone": it sits on the desktop tile too
// (mirrored to the phone on save), so only a phone row may read it. Desktop and
// tablet rows drop it and keep only what a template itself declares large.
const getCardSize = (rawCfg, phone) => {
  let cfg = resolveCardConfig(rawCfg);
  if (!phone && cfg?.variables?.size !== undefined) {
    const { size, ...rest } = cfg.variables;
    cfg = { ...cfg, variables: rest };
  }
  return window.casoraCardSize?.(cfg) ||
    (String(cfg?.variables?.size || '').toLowerCase() === 'large' ? 'large' : 'small');
};

function cardFlag(cfg, flag) {
  if (!cfg) return false;
  if (cfg[flag] !== undefined) return !!cfg[flag];
  const inner = resolveCardConfig(cfg);
  if (inner !== cfg) return cardFlag(inner, flag);
  if (flag === 'no_filter'  && cfg.type === 'custom:casora-filter-overlay') return true;
  if (flag === 'full_width' && cfg.type === 'custom:casora-smart-row') return true;
  const tmpl = cfg.template;
  const list = Array.isArray(tmpl) ? tmpl : (tmpl ? [tmpl] : []);
  return list.some((t) => ROW_TEMPLATE_FLAGS[t]?.[flag] === true);
}

function isDesktop() {
  const p = window.matchMedia('(max-width: 767px) and (orientation: portrait), (max-height: 500px) and (orientation: portrait)').matches;
  const l = window.matchMedia('(max-height: 500px) and (orientation: landscape), (max-height: 600px) and (orientation: landscape) and (hover: hover)').matches;
  return !p && !l;
}

// ── Erstes Laden am Handy (30.09.2026) ─────────────────────────────────────────
// Das Handy-Home zeigt nur Kopf, Badges und Favoriten; die Raum-Abschnitte
// darunter blendet casora-mobile-nav aus (_slimHome). Die Leiste kommt aber erst
// mit den Modulen des Laders (casora-local.js), am Handy im Mobilfunk mitunter
// viele Sekunden nach dieser Reihe – bis dahin standen alle Räume ungefiltert da.
// Jetzt bleibt in der äußeren Home-Reihe alles ab der ersten Überschrift
// verdeckt, bis die Leiste aufgeräumt hat und der Lader fertig ist; dauert es
// länger als 300 ms, zeigen drei ruhige Punkte, dass noch etwas kommt. Nach
// höchstens BOOT_MAX_MS erscheint alles, auch wenn eins davon ausbleibt.
// Nur wenn die Ansicht eine casora-mobile-nav mit Aufräumen hat – Desktop,
// Tablet und die Studio-Vorschau bleiben unberührt.
const BOOT_MAX_MS = 8000;

// Fixed tablet rows can finish sorting before the theme sets their column width
// or layout-offsets.js has measured HA's docked drawer. Zero is valid in kiosk mode.
function tabletPending(row) {
  const style = getComputedStyle(row);
  if (style.position !== 'fixed') return false;
  if (style.getPropertyValue('--casora-entity-col-width-desktop') &&
      !style.getPropertyValue('--casora-entity-col-width-current')) return true;
  const main = document.querySelector('home-assistant')?.shadowRoot?.querySelector('home-assistant-main')?.shadowRoot;
  const drawer = main?.querySelector('ha-drawer');
  const panel = main?.querySelector('partial-panel-resolver');
  if (!drawer || !panel) return false;
  return !drawer.shadowRoot || Math.abs(row.getBoundingClientRect().left - panel.getBoundingClientRect().left) >= 1;
}
// Weich: the cover also waits for the list "Aktuelle Wiedergabe" (09-weich-wiedergabe.js) while it is not drawn yet.
// The template casora_mobile_now_playing marks its card: data-casora-np once rendered, data-casora-np-empty when
// nothing plays. A card not built or not rendered yet counts as pending; 09 reports its first phone render with
// window._casoraNPPhoneDrawn and casora-np-phone-drawn, also for an empty list.
const npPending = (row) => {
  if (window._casoraNPPhoneDrawn || !(typeof window._casoraSoft === 'function' && window._casoraSoft())) return false;
  // All modules are loaded and 09 is not among them: the list can never come, so do not wait for it.
  if (window._casoraLocalLoaded && !window._casoraNPSoft) return false;
  const i = ((row._config && row._config.cards) || []).findIndex((c) => tplList(c).includes('casora_mobile_now_playing'));
  if (i < 0) return false;
  // row._cards is index-aligned with config.cards; it is still the old build (or empty) while _bootSetup runs.
  const el = row._cards && row._cards[i];
  if (el === null) return false;
  if (!el || !el.isConnected) return true;
  return !el.hasAttribute('data-casora-np') || !el.hasAttribute('data-casora-np-empty');
};
function huiRoot(el) {
  for (let n = el, i = 0; n && i < 80; i++, n = n.parentNode || n.host) {
    if (n.localName === 'hui-root') return n;
  }
  return null;
}
function headerPending(row) {
  const root = huiRoot(row);
  return !!(root && typeof window._casoraHeaderReady === 'function' && !window._casoraHeaderReady(root));
}
const bootPending = (row) => !(window._casoraHomeSlim && (window._casoraLocalStarted || window._casoraLocalLoaded))
  || npPending(row) || headerPending(row);

function tplList(cfg) {
  const t = cfg && cfg.template;
  return Array.isArray(t) ? t : (t ? [t] : []);
}

// Konfiguration der casora-mobile-nav in der Ansicht, in der el steckt (über
// hui-root nach oben gesucht), sonst null.
function slimNavConfig(el) {
  const root = huiRoot(el);
  const views = root && root.lovelace && root.lovelace.config && root.lovelace.config.views;
  if (!Array.isArray(views)) return null;
  let found = null;
  const walk = (x, depth) => {
    if (found || !x || typeof x !== 'object' || depth > 12) return;
    if (Array.isArray(x)) { x.forEach((y) => walk(y, depth + 1)); return; }
    if (x.type === 'custom:casora-mobile-nav') { found = x; return; }
    for (const k of ['cards', 'sections', 'card', 'elements']) if (x[k]) walk(x[k], depth + 1);
  };
  walk(views, 0);
  return found && found.slim_home !== false ? found : null;
}

// ── Phone Home builds its room sections later (w02-02) ─────────────────────────
// The phone's Home row carries every room's header and tile row, hidden by casora-mobile-nav (_slimHome): with
// 30 rooms that was ~200 button-cards drawn while the page loads, none of them seen. Those cards are now made
// after the load (DEFER_AFTER_MS past casora-local-loaded, a few per idle slot), or at once when something needs
// them: a filter (room or category page, whose overlay reads the section configs), the phone hub
// (window.casoraBuildDeferred) or the row's own filter change. Their wrappers (data-idx, slim marks) exist from
// the start. Pure rule, same as _slimHome in 04-navigation.js: the cards from a room's (or the scenes') header up
// to the next other header, and scene rows.
const DEFER_AFTER_MS = 1500;
function slimDeferIndices(cards, nav, tr) {
  const out = new Set();
  if (!nav || nav.slim_home === false || !Array.isArray(cards)) return out;
  if (!cards.some((c) => c && c.type === 'custom:casora-filter-overlay')) return out;
  const t = tr || ((x) => x);
  const names = new Set(['Szenen', 'Scenes', t('Szenen')]);
  // #410: with the rooms on Home (home_rooms) only the scenes wait.
  if (nav.home_rooms !== true) (nav.rooms || []).forEach((r) => { if (r && r.name) names.add(r.name); });
  let hiding = false;
  cards.forEach((c, i) => {
    const tl = tplList(c);
    if (tl.includes('casora_mobile_header')) hiding = names.has(c.name);
    if (hiding || tl.includes('casora_scene_row')) out.add(i);
  });
  return out;
}
// The indices of one room's section: its header up to the next header (a room page needs no other room).
function sectionIndices(cards, name) {
  const out = new Set();
  let on = false;
  (cards || []).forEach((c, i) => {
    if (tplList(c).includes('casora_mobile_header')) on = c.name === name;
    if (on) out.add(i);
  });
  return out;
}
window._casoraSlimDefer = slimDeferIndices;
// Builds every row's postponed cards now (synchronous: the card elements and their configs are there on return);
// with a room name only that room's section, the rest keeps coming on idle.
window.casoraBuildDeferred = function (room) {
  let n = 0;
  (window._casoraSmartRows || []).forEach((r) => {
    if (r._deferred && r._deferred.size) n += r._buildDeferred(null, room ? sectionIndices(r._config.cards, room) : null);
  });
  return n;
};

class CasoraSmartRow extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass            = null;
    this._config          = null;
    this._helpers         = null;
    this._cards           = [];
    this._wrappers        = [];
    this._haCards         = [];  // per-index ha-card cache for _isActiveByDom
    this._hiddenState     = [];  // last observed per-index hidden state
    this._reported        = new Set();  // indices whose card has announced its visibility
    this._cardsCreated    = false;
    this._initialized     = false;
    this._initializing    = false;
    this._activeSet       = new Set();
    this._activationOrder = [];
    this._sortTimer       = null;
    this._entranceTimer   = null;
    this._sortAndReveal   = null;
    this._resumeEntrance  = null;
    this._cancelTabletWait = null;
    this._tabletDeadline  = null;
    this._rafId           = null;
    this._sortEnabled     = true;
    this._lastKnownFilter = undefined;
    this._animHiding      = new Set();
    this._animShowing     = new Set();
    this._vizRetry1       = null;  // coalescing guards for the staggered
    this._vizRetry2       = null;  // re-checks in _updateWrapperVisibility
    this._vizSweep        = null;
  }

  connectedCallback() {
    (window._casoraSmartRows = window._casoraSmartRows || new Set()).add(this);
    if (this._deferred && this._deferred.size) this._scheduleDeferred();
    if (!this._onVisChange) {
      this._onVisChange = (ev) => {
        const el = ev.composedPath ? ev.composedPath()[0] : ev.target;
        if (el === this) return;  // our own notice is for the outer row
        const i = this._cards.indexOf(el);
        if (i >= 0) this._reported.add(i);
        this._updateWrapperVisibility();
      };
      this.addEventListener('card-visibility-changed', this._onVisChange);
    }
    // Aufbau wurde abgebrochen oder kam vor dem Einhängen: jetzt nachholen.
    if (!this._cardsCreated && !this._initializing && this._hass && this._config) this._init();
    this._casoraMouseScroll();
    // A cached row reconnects without rebuilding. Resume at the interrupted step.
    const resume = this._resumeEntrance;
    this._resumeEntrance = null;
    resume?.();
    if (!this._initialized || !this._wrappers.length) return;
    if (isDesktop()) this.scrollTo({ left: 0, behavior: 'instant' });
    if (!this._probed) { this._probed = true; setTimeout(() => this._probe(), 900); }

    const inactive = this._config.cards.map((_, i) => i)
      .filter(i => !this._activeSet.has(i));
    const currentOrder = [...this._activationOrder, ...inactive];
    currentOrder.forEach((origIdx, pos) => {
      this._wrappers[origIdx].style.setProperty(
        '--casora-anim-delay', `${(pos * 0.04).toFixed(2)}s`
      );
    });
  }

  // Casora (30.09.2026): Am Desktop war die Kachelreihe rechts abgeschnitten, ohne
  // sichtbaren Weg zum Rest. Jetzt: Mausrad (senkrecht) scrollt die Reihe seitwärts,
  // solange sie in diese Richtung noch kann – an den Enden scrollt wieder die Seite;
  // Ziehen mit der Maus (ab 6 px, der Klick danach wird geschluckt) und ein weicher
  // Rand auf der Seite, auf der noch Kacheln liegen (#fade, siehe _css). Touch bleibt nativ.
  _casoraMouseScroll() {
    if (this._casoraMs) {
      // Wieder eingehängt: was disconnectedCallback abgemeldet hat, neu anmelden.
      if (this._casoraEdgesFn) window.addEventListener('resize', this._casoraEdgesFn);
      if (this._casoraRo) {
        this._casoraRo.observe(this);
        const box = this.shadowRoot && this.shadowRoot.getElementById('container');
        if (box) this._casoraRo.observe(box);
      }
      this._casoraEdges(); return;
    }
    this._casoraMs = true;
    const scrolls = () => getComputedStyle(this).overflowX !== 'visible'
      && this.scrollWidth - this.clientWidth > 1;
    const max = () => this.scrollWidth - this.clientWidth;
    this.addEventListener('wheel', (e) => {
      if (e.ctrlKey || !scrolls()) return;
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; // Trackpad seitwärts: nativ
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.clientWidth : 1;
      const dy = e.deltaY * unit;
      if ((dy > 0 && this.scrollLeft >= max() - 1) || (dy < 0 && this.scrollLeft <= 0)) return;
      e.preventDefault();
      this.scrollLeft += dy;
    }, { passive: false });

    let drag = null;
    const end = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      this.style.scrollSnapType = '';
      this.style.cursor = '';
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      if (moved) {
        // Der Klick nach einem echten Ziehen öffnet keine Kachel.
        const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener('click', eat, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', eat, true), 0);
      }
    };
    const move = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        this.style.scrollSnapType = 'none';
        this.style.cursor = 'grabbing';
      }
      e.preventDefault();
      this.scrollLeft = drag.left - dx;
    };
    this.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !scrolls()) return;
      // Regler, Eingabefelder u. ä. behalten ihr eigenes Ziehen.
      const t = e.composedPath()[0];
      if (t && t.closest && t.closest('input, textarea, select, ha-slider, ha-control-slider, [data-casora-nodrag]')) return;
      // Auch über Shadow-Grenzen: die Swipe-Kachel zieht selbst und reicht am Stapelende an die Reihe weiter.
      if (e.composedPath().some((n) => n.nodeType === 1 && n.hasAttribute('data-casora-nodrag'))) return;
      drag = { x: e.clientX, left: this.scrollLeft, moved: false };
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', end, true);
      window.addEventListener('pointercancel', end, true);
    });
    this.addEventListener('dragstart', (e) => { if (drag && drag.moved) e.preventDefault(); });

    // Höchstens einmal pro Bild messen: _casoraEdges liest die Lage aller Kacheln und schreibt
    // Masken – je Scroll-Ereignis aufgerufen ruckelte das Wischen (05.10.2026).
    const edges = () => {
      if (this._casoraEdgesRaf) return;
      this._casoraEdgesRaf = requestAnimationFrame(() => { this._casoraEdgesRaf = 0; this._casoraEdges(); });
    };
    // Während des Wischens keine Masken: eine Maske auf einer Kachel mit Glas-Unschärfe muss jedes
    // Bild neu gezeichnet werden und ließ das Wischen ruckeln. Erst wenn die Reihe ruht, kommt der
    // Verlauf zurück (scrollend, sonst 140 ms ohne Scroll-Ereignis).
    const settle = () => {
      clearTimeout(this._casoraScrollT);
      this._casoraScrollT = 0;
      if (this.hasAttribute('casora-scrolling')) this.removeAttribute('casora-scrolling');
      edges();
    };
    this.addEventListener('scroll', () => {
      // Swiping the row counts as use: no re-sort while it moves (sortDecision; not composed, so window misses it).
      window._casoraLastInput = Date.now();
      // Kein Hover beim Wischen: am Touchpad steht der Zeiger über der Reihe, jede durchlaufende
      // Kachel startete ihren Hover-Übergang (Anheben, Schatten) mitten in der Bewegung.
      if (!this.hasAttribute('casora-scrolling')) this.setAttribute('casora-scrolling', '');
      // Der Verlauf sitzt fest auf der Reihe (_casoraFade): beim Wischen wird nichts neu
      // gezeichnet, nur an den Enden wechselt er einmal (links/rechts ein oder aus).
      edges();
      clearTimeout(this._casoraScrollT);
      this._casoraScrollT = setTimeout(settle, 140);
    }, { passive: true });
    // scrollend kommt in Chromium nach jedem einzelnen Rad-Schritt: kurz warten, ob weitergewischt
    // wird, sonst wird zwischen zwei Schritten jedes Mal neu gemessen und maskiert.
    this.addEventListener('scrollend', () => {
      clearTimeout(this._casoraScrollT);
      this._casoraScrollT = setTimeout(settle, 80);
    }, { passive: true });
    // Gemerkt, damit disconnectedCallback ihn abmelden kann (sonst hielte window die Reihe fest).
    this._casoraEdgesFn = edges;
    window.addEventListener('resize', edges);
    if (window.ResizeObserver) {
      this._casoraRo = new ResizeObserver(edges);
      this._casoraRo.observe(this);
      const box = this.shadowRoot && this.shadowRoot.getElementById('container');
      if (box) { this._casoraRoBox = true; this._casoraRo.observe(box); }
    }
    setTimeout(() => this._casoraEdges(), 1000);
  }

  // The tiles slide in from the right (casoraFadeInRight in the tile template): while they move, the last
  // one reaches past the row and scrollWidth grows. animationend does not leave the tile's shadow root, so
  // the row would keep the dots and fade it measured mid-slide (r9531). Measure again once they have landed.
  _casoraEdgesAfterEntrance() {
    requestAnimationFrame(() => {
      const done = [];
      for (const w of this._wrappers) {
        const root = w.firstElementChild && w.firstElementChild.shadowRoot;
        if (!root) continue;
        for (const el of root.querySelectorAll('ha-card')) {
          for (const a of (el.getAnimations ? el.getAnimations() : [])) {
            const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : null;
            if (t && t.iterations === Infinity) continue;
            done.push(a.finished.catch(() => {}));
          }
        }
      }
      Promise.all(done).then(() => { if (this.isConnected) this._casoraEdges(); });
    });
  }

  _casoraRowMode() {
    let v = '';
    try { v = localStorage.getItem('casora_row_overflow') || ''; } catch (e) { /* gesperrt */ }
    const cs = getComputedStyle(this);
    if (!v) v = cs.getPropertyValue('--casora-row-overflow').trim();
    if (!v && cs.getPropertyValue('--casora-row-arrows').trim() === 'block') v = 'arrows';
    return /^(arrows|fade|more)$/.test(v) ? v : '';
  }

  // Sichtbare Kacheln in Anzeigereihenfolge (ohne die von „more“ ausgeblendeten mitzuzählen).
  _casoraShown() {
    return this._wrappers
      .map((w, i) => ({ w, i, o: Number(w.style.order || i) }))
      .filter(({ w }) => w.style.display !== 'none')
      .sort((a, b) => a.o - b.o || a.i - b.i)
      .map(({ w }) => w);
  }

  _casoraEdges() {
    const mode = this._casoraRowMode();
    if (this.getAttribute('casora-row-mode') !== mode) {
      if (mode) this.setAttribute('casora-row-mode', mode); else this.removeAttribute('casora-row-mode');
    }
    if (mode !== 'more' && this._casoraPagingSig) {
      this._casoraPagingSig = '';
      this._wrappers.forEach((w) => w.removeAttribute('data-casora-page-off'));
    }
    if (mode !== 'fade' && this._casoraFaded) {
      this._casoraFaded = false;
      this._wrappers.forEach((w) => { delete w.dataset.casoraFade; w.style.removeProperty('-webkit-mask-image'); w.style.removeProperty('mask-image'); });
      this._casoraHostFade = '';
      this.style.removeProperty('-webkit-mask-image');
      this.style.removeProperty('mask-image');
    }
    if (mode === 'more') this._casoraPaging();
    // Auch bei „fade“: rückt eine Kachel nach vorn (Sortieren nach Zustand), trägt sie sonst ihre
    // Randmaske mit und der Verlauf steht mitten in der Reihe (05.10.2026).
    if ((mode === 'more' || mode === 'fade') && !this._casoraMo && this._container && window.MutationObserver) {
      // Sortieren/Ein-/Ausblenden ändert style an den Hüllen – dann neu aufteilen.
      this._casoraMo = new MutationObserver((recs) => {
        // Nur die Hüllen der Reihe (Sortieren, Ein-/Ausblenden). Die Karten darin ändern ihren Stil
        // bei jeder Zustandsänderung in HA – darauf neu zu messen, ließ die Reihe hängen (05.10.2026).
        if (!recs.some((r) => r.target.parentNode === this._container)) return;
        if (this._casoraMoRaf) return;
        this._casoraMoRaf = requestAnimationFrame(() => { this._casoraMoRaf = null; this._casoraEdges(); });
      });
      this._casoraMo.observe(this._container, { subtree: true, attributes: true, attributeFilter: ['style'] });
      // Nach dem Verschieben (FLIP-Übergang) noch einmal an der Endposition messen.
      // Höchstens einmal pro Bild: Hover-Übergänge der Kacheln enden beim Wischen laufend.
      const settle = () => {
        if (this._casoraMoRaf) return;
        this._casoraMoRaf = requestAnimationFrame(() => { this._casoraMoRaf = null; this._casoraEdges(); });
      };
      this._container.addEventListener('transitionend', settle);
      this._container.addEventListener('animationend', settle);
    }
    const can = getComputedStyle(this).overflowX !== 'visible';
    const m = this.scrollWidth - this.clientWidth;
    // Der weiche Rand ist so breit wie der sichtbare Teil der Reihe (nicht der Scrollbereich).
    const vw = this.clientWidth + 'px';
    if (this.style.getPropertyValue('--hsr-view') !== vw) this.style.setProperty('--hsr-view', vw);
    this.toggleAttribute('casora-more-l', can && this.scrollLeft > 2);
    this.toggleAttribute('casora-more-r', can && m > 2 && this.scrollLeft < m - 2);
    if (mode === 'fade') this._casoraFade(can, m);
    if (this._casoraRo && !this._casoraRoBox) {
      const box = this.shadowRoot && this.shadowRoot.getElementById('container');
      if (box) { this._casoraRoBox = true; this._casoraRo.observe(box); }
    }
  }

  // Variante „fade“: nur die angeschnittene Kachel blendet zum Rand hin aus (Maske je Kachel,
  // nicht auf der Reihe – sonst verlören alle Glas-Kacheln ihre Unschärfe), plus Seitenpunkte.
  _casoraFade(can, m) {
    const dots = this.shadowRoot && this.shadowRoot.getElementById('dots');
    // Variante „fade“: der Verlauf sitzt als Maske fest auf der Reihe (wie ein Fenster, unter dem die
    // Kacheln durchlaufen). Früher lag er auf der jeweiligen Randkachel und musste beim Wischen jedes
    // Bild neu berechnet und samt Glasfläche neu gezeichnet werden (05.10.2026). Die Weich-Kacheln
    // sind fast deckend, dass ihre Unschärfe nun nur den Inhalt der Reihe sieht, fällt nicht auf.
    const INSET = 20, FADE = 150;
    const l = can && this.scrollLeft > 2;
    const r = can && m > 2 && this.scrollLeft < m - 2;
    const g = (l || r)
      ? 'linear-gradient(to right, '
        + (l ? `transparent ${INSET}px, #000 ${INSET + FADE}px` : '#000 0')
        + ', '
        + (r ? `#000 calc(100% - ${INSET + FADE}px), transparent calc(100% - ${INSET}px)` : '#000 100%')
        + ')'
      : '';
    this._casoraFaded = true;
    if (this._casoraHostFade !== g) {
      this._casoraHostFade = g;
      if (g) { this.style.setProperty('-webkit-mask-image', g); this.style.setProperty('mask-image', g); }
      else { this.style.removeProperty('-webkit-mask-image'); this.style.removeProperty('mask-image'); }
    }
    // Reste der alten Kachelmasken einmal entfernen.
    if (!this._casoraHostFadeClean) {
      this._casoraHostFadeClean = true;
      for (const w of this._wrappers) {
        if (!w.dataset.casoraFade && !w.style.maskImage && !w.style.webkitMaskImage) continue;
        delete w.dataset.casoraFade;
        w.style.removeProperty('-webkit-mask-image');
        w.style.removeProperty('mask-image');
      }
    }
    if (!dots) return;
    const n = can && m > 2 ? Math.min(8, Math.ceil(this.scrollWidth / Math.max(1, this.clientWidth))) : 0;
    const act = n > 1 ? Math.round((this.scrollLeft / m) * (n - 1)) : 0;
    if (dots.childElementCount !== n) {
      dots.innerHTML = '';
      for (let i = 0; i < n; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.tabIndex = -1;
        b.setAttribute('data-casora-nodrag', '');
        b.setAttribute('aria-label', String(i + 1));
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const max = this.scrollWidth - this.clientWidth;
          this.scrollTo({ left: n > 1 ? (i / (n - 1)) * max : 0, behavior: 'smooth' });
        });
        dots.appendChild(b);
      }
    }
    [...dots.children].forEach((b, i) => b.classList.toggle('on', i === act));
  }

  // Variante „more“: so viele ganze Kacheln, wie neben die „+N weitere“-Kachel passen.
  // Antippen zeigt die nächsten; auf der letzten Seite führt sie zurück zum Anfang.
  _casoraPaging() {
    const more = this.shadowRoot && this.shadowRoot.getElementById('more');
    if (!more || !this._container) return;
    const shown = this._casoraShown();
    const phone = getComputedStyle(this).overflowX === 'visible';
    const cs = getComputedStyle(this._container);
    const gap = parseFloat(cs.columnGap) || 8;
    const rail = parseFloat(cs.paddingLeft) || 0;
    const first = shown.find((w) => !w.hasAttribute('data-casora-page-off')) || shown[0];
    const tile = first ? (first.offsetWidth || parseFloat(getComputedStyle(first).width) || 300) : 300;
    const capW = 132;
    const avail = this.clientWidth - rail - 24;
    const all = shown.length;
    let per = all;
    if (!phone && all * tile + (all - 1) * gap > avail) per = Math.max(1, Math.floor((avail - capW) / (tile + gap)));
    const pages = per >= all ? 1 : Math.ceil(all / per);
    let page = Math.min(this._casoraPage || 0, pages - 1);
    const sig = [phone, this.clientWidth, per, page, shown.map((w) => this._wrappers.indexOf(w)).join('.')].join('|');
    if (sig === this._casoraPagingSig) return;
    this._casoraPagingSig = sig;
    this._casoraPage = page;
    const tr = window.casoraTr || ((x) => x);
    shown.forEach((w, i) => w.toggleAttribute('data-casora-page-off', pages > 1 && (i < page * per || i >= (page + 1) * per)));
    if (pages <= 1) { more.removeAttribute('data-on'); return; }
    const rest = all - (page + 1) * per;
    more.setAttribute('data-on', rest > 0 ? 'next' : 'back');
    this._casoraPageNext = rest > 0 ? page + 1 : 0;
    more.firstChild.textContent = rest > 0 ? `+${rest}` : '';
    more.lastChild.textContent = rest > 0 ? tr('weitere') : tr('Zum Anfang');
    more.setAttribute('aria-label', rest > 0 ? `+${rest} ${tr('weitere')}` : tr('Zum Anfang'));
    if (this.scrollLeft) this.scrollTo({ left: 0, behavior: 'instant' });
  }

  _probe() {
    if (!/[?&]casorarowprobe=1/.test(location.search)) return;
    const R = (el) => {
      if (!el) return 'none';
      const r = el.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)}`
        + ` top ${Math.round(r.top)} bottom ${Math.round(r.bottom)}`;
    };
    const name = (el) => !el ? 'none'
      : el.tagName.toLowerCase() + (el.id ? '#' + el.id : '')
        + (typeof el.className === 'string' && el.className.trim()
            ? '.' + el.className.trim().split(/\s+/)[0] : '');
    const unit = (u) => {
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;top:0;left:0;width:0;height:100${u};visibility:hidden;`;
      document.body.appendChild(d);  // casora-window: none, a hidden probe that measures a CSS unit, no text
      const h = Math.round(d.getBoundingClientRect().height);
      d.remove();
      return h;
    };
    const box = this.shadowRoot.getElementById('container');
    const wrap = box && box.querySelector('.card-wrapper');
    const card = wrap && wrap.firstElementChild;
    const inner = card && card.shadowRoot && card.shadowRoot.querySelector('ha-card');
    const cs = getComputedStyle(this);
    const rows = [
      `window        ${window.innerWidth}x${window.innerHeight}`,
      `100svh        ${unit('svh')}        100dvh ${unit('dvh')}`,
      `row host      ${R(this)}   position ${cs.position}`,
      `offsetParent  ${name(this.offsetParent)}   ${R(this.offsetParent)}`,
      `#container    ${R(box)}   padding-bottom ${box ? getComputedStyle(box).paddingBottom : '?'}`,
      `card wrapper  ${R(wrap)}`,
      `card host     ${R(card)}   ${name(card)}`,
      `ha-card       ${R(inner)}`,
    ];
    const out = document.createElement('div');
    out.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;'
      + 'background:#000;color:#0f0;font:11px/1.5 ui-monospace,Menlo,monospace;'
      + 'padding:10px;white-space:pre-wrap;');
    out.textContent = 'CASORA ROW PROBE  (tap to dismiss)\n\n' + rows.join('\n');
    out.addEventListener('click', () => out.remove());
    document.body.appendChild(out);  // casora-window: none, developer probe output, stays literal
  }

  disconnectedCallback() {
    this._cancelTabletWait?.();
    if (this._entranceTimer !== null) {
      clearTimeout(this._entranceTimer);
      this._entranceTimer = null;
      this._resumeEntrance = this._sortAndReveal;
    }
    window._casoraSmartRows?.delete(this);
    if (this._sortTimer) { clearTimeout(this._sortTimer); this._sortTimer = null; }
    if (this._rafId)     { cancelAnimationFrame(this._rafId); this._rafId = null; }
    if (this._vizRetry1) { clearTimeout(this._vizRetry1); this._vizRetry1 = null; }
    if (this._vizRetry2) { clearTimeout(this._vizRetry2); this._vizRetry2 = null; }
    if (this._vizSweep)  { clearTimeout(this._vizSweep);  this._vizSweep  = null; }
    if (this._calmT)     { clearTimeout(this._calmT);     this._calmT     = null; }
    if (this._casoraEdgesFn) window.removeEventListener('resize', this._casoraEdgesFn);
    if (this._casoraRo) this._casoraRo.disconnect();
    // Left before the page load ended: window._casoraSmartRows no longer holds this row, so endPageLoad would not reach
    // it. Its tiles get HA's transition and entrance back now; coming back to this view plays them as usual.
    if (this._noEntrance) {
      this._noEntrance = false;
      this._endPageLoad();
      this._wrappers.forEach((w) => w.style.removeProperty('--casora-anim-name'));
    }
  }

  // The page load is over (endPageLoad): HA's transition comes back, unless something else set one meanwhile.
  _endPageLoad() {
    this._wrappers.forEach((w) => {
      const hc = tileHaCard(w);
      if (hc && hc.style.transition === 'none') hc.style.removeProperty('transition');
    });
  }

  static getConfigElement() { return document.createElement('div'); }
  static getStubConfig()    { return { cards: [] }; }

  setConfig(config) {
    if (!Array.isArray(config.cards)) throw new Error('casora-smart-row: cards array required');
    this._config      = config;
    this._sortEnabled = config.sort !== false;
    this._scrollMode  = config.scroll_mode !== undefined
      ? !!config.scroll_mode
      : /^\/[^/]*[-_]mobile(\/|$)/i.test(window.location.pathname);
    this._rowPadding  = config.row_padding ??
      (this._sortEnabled
        ? '0 var(--casora-rail-left, 16px) 0 max(var(--casora-measured-safe-left, 0px), var(--casora-rail-left, 16px))'
        : null);
  }

  set hass(hass) {
    // The filter is per device, so the entity is rewritten before any card in
    // the row sees it. casora-core may not have loaded yet, in which case this
    // is the shared value it always was.
    this._rawHass = hass;
    const F = window._casoraFilter;
    if (F && !this._filterOff) {
      // Schwach gehalten: sonst blieb jede Reihe aus geschlossenen Popups im Speicher.
      const ref = typeof WeakRef === 'function' ? new WeakRef(this) : { deref: () => this };
      const off = this._filterOff = F.onChange(() => {
        const row = ref.deref();
        if (!row) { off(); return; }
        if (row._rawHass) row.hass = row._rawHass;
      });
    } else if (!F && !this._filterWait) {
      // P-01: Filter kommt später – dann einmal nachziehen und anmelden (sonst wirkt eine frühe
      // Raumwahl erst beim nächsten Zustand aus HA).
      this._filterWait = true;
      window.addEventListener('casora-filter-ready', () => {
        this._filterWait = false;
        if (this._rawHass) this.hass = this._rawHass;
      }, { once: true });
    }
    hass = F ? F.apply(hass) : hass;
    const prev = this._hass;
    this._hass = hass;

    if (!this._cardsCreated) {
      if (!this._initializing) this._init();
      return;
    }

    // A room or category page reads the hidden sections: build them before the page's overlay gets this hass.
    if (this._deferred && this._deferred.size) {
      const f = hass && hass.states && hass.states['input_select.casora_mobile_filter'];
      if (f && f.state && f.state !== 'all') {
        // A room page reads its own section only; a category page (lights, climate …) reads every room.
        const nav = /^room_/.test(f.state) ? slimNavConfig(this) : null;
        const room = nav && (nav.rooms || []).find((r) => r && r.key === f.state);
        this._buildDeferred(null, room && room.name ? sectionIndices(this._config.cards, room.name) : null);
      }
    }

    for (const card of this._cards) {
      if (card) card.hass = hass;
    }

    if (!this._initialized) return;

    // #227: every state change in the house arrives here. Each one re-checked the whole row five times (this
    // frame, 100/250/500 ms, 1.5 s), every check a forced style recalculation: with a busy house that was a
    // layout per state change on Home, all day. A change no tile of this row watches gets one calm look instead.
    if (!this._hassMatters(prev, hass)) {
      if (!this._calmT) {
        this._calmT = setTimeout(() => {
          this._calmT = null;
          if (!this._initialized || !this.isConnected) return;
          this._updateWrapperVisibility();
          this._updateSort();
          this._autoSize();
          this._applyCap();
        }, UNWATCHED_MS);
      }
      return;
    }

    if (!this._rafId) {
      this._rafId = requestAnimationFrame(() => {
        this._rafId = null;
        this._updateWrapperVisibility();
        this._updateSort();
        this._autoSize();
        this._applyCap();
      });
    }
    // A tile can turn inactive a beat after this frame (its card re-renders later, or reads
    // several sensors), and then nothing re-checked the row until the next change: "Warnungen"
    // stayed among the active tiles until a reload (26.10.2026). Look once more.
    if (!this._lateSortT) {
      this._lateSortT = setTimeout(() => {
        this._lateSortT = null;
        if (this._initialized && this.isConnected) this._updateSort();
      }, 1500);
    }
  }

  // Can this hass change what the row shows or how it is sorted? Yes unless every tile is a button-card that
  // tells which entities it watches (_monitoredEntities, button-card 7) and none of those, nor the tile's own
  // entity / active_entities, changed since the hass before. Anything unknown counts as yes.
  _hassMatters(prev, hass) {
    if (!prev || !hass || prev === hass || !prev.states || !hass.states) return true;
    // Load phase: tiles colour late (modules arrive after the cards), keep looking on every update.
    if (!this._sortSettled()) return true;
    if (this._scrollMode && window._casoraFilter && window._casoraFilter.get() !== this._lastKnownFilter) return true;
    for (const k in hass) if (k !== 'states' && hass[k] !== prev[k]) return true;
    const a = prev.states, b = hass.states, cards = this._cards || [], cfgs = this._config.cards;
    if (cards.length < cfgs.length) return true;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i], mon = card && card._monitoredEntities;
      if (!card || card.localName !== 'button-card' || !Array.isArray(mon) || !card._initialSetupComplete) return true;
      for (let j = 0; j < mon.length; j++) if (a[mon[j]] !== b[mon[j]]) return true;
      const cfg = resolveCardConfig(cfgs[i]);
      if (cfg && typeof cfg.entity === 'string' && a[cfg.entity] !== b[cfg.entity]) return true;
      const act = cfg && cfg.active_entities;
      if (Array.isArray(act)) for (let j = 0; j < act.length; j++) if (a[act[j]] !== b[act[j]]) return true;
    }
    return false;
  }

  // WebKit reports display:none for everything inside a hidden subtree.
  _isCardHiddenExplicit(card, wrapper) {
    if (wrapper && wrapper.dataset.off === '1') return true;
    return !!card && (card.hidden || card.style.display === 'none');
  }

  _heldClosed(i) {
    if (this._reported.has(i)) return false;
    return startsClosed(this._config.cards[i]);
  }

  _isCardHidden(card, wrapper) {
    if (wrapper && wrapper.dataset.off === '1') return true;
    if (!card) return false;
    if (card.hidden || card.style.display === 'none') return true;
    if (!wrapper || wrapper.style.display !== 'none') {
      return getComputedStyle(card).display === 'none';
    }
    wrapper.style.display = '';
    const hidden = getComputedStyle(card).display === 'none';
    wrapper.style.display = 'none';
    return hidden;
  }

  // _isCardHidden for every card with a single style recalculation. Asking card by card while the loop
  // also writes wrapper styles (or opens a hidden wrapper to probe it) forced one recalculation per card,
  // the largest cost of a room switch on the phone. Reads first, writes after.
  _hiddenFlags() {
    const wrappers = this._wrappers || [], cards = this._cards || [];
    const n = Math.max(wrappers.length, cards.length);
    const out = new Array(n).fill(false);
    const probe = [], opened = [];
    for (let i = 0; i < n; i++) {
      const wrapper = wrappers[i], card = cards[i];
      if (wrapper && wrapper.dataset && wrapper.dataset.off === '1') out[i] = true;
      else if (!card) out[i] = false;
      else if (card.hidden || card.style.display === 'none') out[i] = true;
      else probe.push(i);
    }
    for (const i of probe) {
      const wrapper = wrappers[i];
      if (wrapper && wrapper.style.display === 'none') { wrapper.style.display = ''; opened.push(wrapper); }
    }
    for (const i of probe) out[i] = getComputedStyle(cards[i]).display === 'none';
    for (const wrapper of opened) wrapper.style.display = 'none';
    return out;
  }

  _updateWrapperVisibility() {
    if (!this._initialized) return;

    // The filter entity is global: only scroll_mode rows may honor it.
    const filter = this._scrollMode
      ? (window._casoraFilter
          ? window._casoraFilter.get()
          : this._hass?.states['input_select.casora_mobile_filter']?.state)
      : undefined;
    const filterChanged = this._lastKnownFilter !== undefined && filter !== this._lastKnownFilter;
    this._lastKnownFilter = filter;

    const isFilterHidden = (card) => {
      if (!filter || filter === 'all') return false;
      const cat = getFilterCategory(card);
      if (cat === null || cat === undefined) return false;
      if (cat === 'unfiltered') return true;
      return filter !== cat;
    };

    if (!this._sortEnabled) {
      // Repeat at intervals to catch both quick and slow card renders.
      const sync = () => {
        const hiddenNow = this._hiddenFlags();
        this._wrappers.forEach((wrapper, i) => {
          const card = this._cards[i];
          if (!card) return;
          const hide = isFilterHidden(card) || hiddenNow[i]
            || this._heldClosed(i);
          if (!hide) delete wrapper.dataset.showWhen;
          wrapper.style.display = hide ? 'none' : '';
        });
      };
      sync();
      setTimeout(sync, 50);
      setTimeout(sync, 500);
      return;
    }

    const DUR  = 220;
    const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';

    const horizontal = isDesktop();
    const gap = horizontal
      ? (parseFloat(getComputedStyle(this._container).columnGap) || 0)
      : 0;

    const clearAnimStyles = (wrapper) => {
      wrapper.style.transition  = '';
      wrapper.style.height      = '';
      wrapper.style.width       = '';
      wrapper.style.flex        = '';
      wrapper.style.marginRight = '';
      wrapper.style.opacity     = '';
      wrapper.style.overflow    = '';
      const card = wrapper.firstElementChild;
      if (card) {
        card.style.width = '';
        if (card.style.display === 'block') card.style.display = '';
      }
    };

    const hideWrapper = (wrapper, animate) => {
      if (wrapper.style.display === 'none') return;
      if (this._animHiding.has(wrapper)) return;
      if (this._animShowing.has(wrapper)) {
        this._animShowing.delete(wrapper);
        clearAnimStyles(wrapper);
      }
      if (!animate) { wrapper.style.display = 'none'; return; }
      this._animHiding.add(wrapper);
      const axis = horizontal ? 'width' : 'height';
      const size = horizontal ? wrapper.offsetWidth : wrapper.offsetHeight;
      if (horizontal) {
        wrapper.style.flex  = `0 0 ${size}px`;
        wrapper.style.width = size + 'px';
      } else {
        wrapper.style.height = size + 'px';
      }
      wrapper.style.overflow   = 'hidden';
      wrapper.style.opacity    = '1';
      wrapper.style.transition =
        `${axis} ${DUR}ms ${EASE}, flex-basis ${DUR}ms ${EASE}, ` +
        `margin-right ${DUR}ms ${EASE}, opacity ${DUR}ms ${EASE}`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!this._animHiding.has(wrapper)) return;
        if (horizontal) {
          wrapper.style.flex        = '0 0 0px';
          wrapper.style.width       = '0px';
          wrapper.style.marginRight = `-${gap}px`;
        } else {
          wrapper.style.height = '0';
        }
        wrapper.style.opacity = '0';
      }));
      setTimeout(() => {
        if (!this._animHiding.has(wrapper)) return;
        this._animHiding.delete(wrapper);
        wrapper.style.display = 'none';
        clearAnimStyles(wrapper);
      }, DUR);
    };

    const showWrapper = (wrapper, animate) => {
      delete wrapper.dataset.showWhen;
      if (this._animShowing.has(wrapper)) return;
      if (this._animHiding.has(wrapper)) {
        this._animHiding.delete(wrapper);
        clearAnimStyles(wrapper);
        wrapper.style.display = '';
        return;
      }
      if (wrapper.style.display !== 'none') return;
      wrapper.style.display = '';
      if (wrapper.dataset.size === 'large') this._scheduleLargeFill(wrapper);
      if (!animate) return;
      this._animShowing.add(wrapper);
      const axis = horizontal ? 'width' : 'height';
      const size = horizontal ? wrapper.offsetWidth : wrapper.offsetHeight;
      const card = wrapper.firstElementChild;
      if (horizontal && card) {
        card.style.display = 'block';
        card.style.width   = size + 'px';
      }
      if (horizontal) {
        wrapper.style.flex        = '0 0 0px';
        wrapper.style.width       = '0px';
        wrapper.style.marginRight = `-${gap}px`;
      } else {
        wrapper.style.height = '0';
      }
      wrapper.style.overflow   = 'hidden';
      wrapper.style.opacity    = '0';
      wrapper.style.transition =
        `${axis} ${DUR}ms ${EASE}, flex-basis ${DUR}ms ${EASE}, ` +
        `margin-right ${DUR}ms ${EASE}, opacity ${DUR}ms ${EASE}`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!this._animShowing.has(wrapper)) return;
        if (horizontal) {
          wrapper.style.flex        = `0 0 ${size}px`;
          wrapper.style.width       = size + 'px';
          wrapper.style.marginRight = '0px';
        } else {
          wrapper.style.height = size + 'px';
        }
        wrapper.style.opacity = '1';
      }));
      setTimeout(() => {
        if (!this._animShowing.has(wrapper)) return;
        this._animShowing.delete(wrapper);
        clearAnimStyles(wrapper);
      }, DUR + 50);
    };

    const snap = !!window._casoraNoFilterAnim;

    const show = (firstCall) => {
      const hiddenNow = this._hiddenFlags();
      this._wrappers.forEach((wrapper, i) => {
        const card = this._cards[i];
        if (!card) return;
        if (isFilterHidden(card)) {
          hideWrapper(wrapper, firstCall && filterChanged && !snap);
          this._hiddenState[i] = true;
          return;
        }
        const hidden = hiddenNow[i];
        const was    = this._hiddenState[i];
        this._hiddenState[i] = hidden;

        if (hidden) {
          if (was === false || this._isCardHiddenExplicit(card, wrapper)) {
            hideWrapper(wrapper, !snap && was === false);
          }
          return;
        }
        if (this._heldClosed(i)) return;
        showWrapper(wrapper, !snap && (was === true || (firstCall && filterChanged)));
      });
      // Only bring a collapsed row back when something in it is visible. Showing it unconditionally made a row
      // with nothing to show (empty favorites) flash in on every state change until the sweep below hid it again
      // 500 ms later, pushing everything under it down (the outer row's grid gap) each time.
      const anyShown = this._emptyHintShown() || this._wrappers.some((w) =>
        w.style.display !== 'none' || this._animShowing.has(w));
      if (anyShown) this.style.display = '';
    };

    show(true);

    if (!this._vizRetry1) this._vizRetry1 = setTimeout(() => {
      this._vizRetry1 = null;
      show(false);
    }, 100);
    if (!this._vizRetry2) this._vizRetry2 = setTimeout(() => {
      this._vizRetry2 = null;
      show(false);
    }, 250);
    if (this._vizSweep) return;
    this._vizSweep = setTimeout(() => {
      this._vizSweep = null;
      if (!this._initialized) return;
      this._config.cards.forEach((_, i) => this._reported.add(i));
      // A room without tiles that shows its empty hint stays visible; otherwise every state change
      // showed the row (show() above) and this sweep hid it again 500 ms later: the hint flickered.
      let anyVisible = this._emptyHintShown();
      const hiddenNow = this._hiddenFlags();
      this._wrappers.forEach((wrapper, i) => {
        const card = this._cards[i];
        if (!card) return;
        if (isFilterHidden(card) || hiddenNow[i]) {
          this._hiddenState[i] = true;
          if (!this._animHiding.has(wrapper)) hideWrapper(wrapper, false);
        } else {
          this._hiddenState[i] = false;
          // Der Rundgang gibt zurückgehaltene show_when-Kacheln frei: eine von Anfang an aktive
          // meldet nie card-visibility-changed, sonst bliebe sie bis zum nächsten Zustand verborgen.
          if (wrapper.style.display === 'none' && !this._animShowing.has(wrapper)
              && startsClosed(this._config.cards[i])) {
            showWrapper(wrapper, false);
          }
          if (wrapper.style.display !== 'none' || this._animShowing.has(wrapper)) anyVisible = true;
        }
      });
      const next = anyVisible ? '' : 'none';
      if (this.style.display !== next) {
        this.style.display = next;
        // Tell an outer row (phone home) that this one collapsed or came back: it re-checked its wrappers only on
        // the next state change, so an empty row kept its grid gap until then and everything below jumped later.
        this.dispatchEvent(new Event('card-visibility-changed', { bubbles: true, composed: true }));
      }
    }, 500);
  }

  // The empty-room line. Only an admin may open the Studio (fam-07): others get the plain line "Noch keine Geräte",
  // no plus, no link (Prüfrunde u10-01: a child tapped it and HA sent them to another dashboard without a word).
  _buildEmptyHint() {
    const tr = window.casoraTr || ((x) => x);
    const u = this._hass && this._hass.user;
    const admin = u ? u.is_admin !== false : (!window.casoraIsAdmin || window.casoraIsAdmin());
    const hint = document.createElement('div');
    hint.className = 'empty-hint';
    if (!admin) {
      hint.classList.add('plain');
      hint.innerHTML = '<span></span>';
      hint.lastChild.textContent = tr('Noch keine Geräte');
      return hint;
    }
    hint.setAttribute('role', 'link');
    hint.innerHTML = '<ha-icon icon="mdi:plus"></ha-icon><span></span>';
    hint.lastChild.textContent = tr('Noch keine Geräte – im Studio hinzufügen');
    hint.addEventListener('click', () => {
      const seg = (window.location.pathname || '').split('/').filter(Boolean);
      window.location.assign('/casora-studio' + (seg[1] ? '/' + seg[1] : '')
        + (seg[0] ? '?dash=' + encodeURIComponent(seg[0]) : ''));
    });
    return hint;
  }

  // A row without tiles gets the empty line, on the phone (scroll mode) too: the phone's "Favoriten" after "Leer
  // beginnen" was a bare heading with no way on (Prüfrunde u01-04). Room sections on the phone home are hidden by the
  // bottom nav, the room and category pages build their own grids, so it shows where the desktop row shows it.
  _wantsEmptyHint() {
    return !((this._config && this._config.cards) || []).length;
  }

  // True when the empty-room hint exists and the design shows it (--casora-empty-row-display).
  _emptyHintShown() {
    const h = this._emptyHint;
    return !!(h && h.isConnected && getComputedStyle(h).display !== 'none');
  }

  _patchNoFilterCard(card) {
    card.style.setProperty('filter',         'none', 'important');
    card.style.setProperty('-webkit-filter', 'none', 'important');
    // Retries catch nested cards that haven't rendered on the first pass.
    this._patchHaCardsDeep(card);
    setTimeout(() => this._patchHaCardsDeep(card), 400);
    setTimeout(() => this._patchHaCardsDeep(card), 1200);
  }

  _patchHaCardsDeep(root, attempts = 0) {
    const sr = root.shadowRoot;
    if (!sr) {
      if (attempts < 40) requestAnimationFrame(() => this._patchHaCardsDeep(root, attempts + 1));
      return;
    }
    const haCards = sr.querySelectorAll('ha-card');
    if (!haCards.length && attempts < 40) {
      requestAnimationFrame(() => this._patchHaCardsDeep(root, attempts + 1));
      return;
    }
    haCards.forEach(h => {
      h.style.setProperty('will-change',               'auto', 'important');
      h.style.setProperty('transition',                'none', 'important');
      h.style.setProperty('filter',                    'none', 'important');
      h.style.setProperty('-webkit-filter',            'none', 'important');
      h.style.setProperty('--casora-card-hover-filter', 'none');
    });
    sr.querySelectorAll('*').forEach(el => {
      if (el.shadowRoot && !NO_CARD_INSIDE.has(el.localName)) this._patchHaCardsDeep(el, 0);
    });
  }

  _scheduleLargeFill(wrapper) {
    const run = () => this._stampLargeFill(wrapper);
    requestAnimationFrame(run);
    setTimeout(run, 400);
    setTimeout(run, 1200);
    // casora-local-patch: Swipe-Karten setzen ihre Höhe später selbst neu – Stempel regelmäßig erneuern.
    if (!wrapper._casoraLargeFillInterval) {
      wrapper._casoraLargeFillInterval = setInterval(() => {
        // Ausgehängt oder nicht mehr groß: beenden (ein neues „groß“ startet es wieder).
        if (!wrapper.isConnected || wrapper.dataset.size !== 'large') {
          clearInterval(wrapper._casoraLargeFillInterval);
          wrapper._casoraLargeFillInterval = null;
          return;
        }
        run();
      }, 600);
    }
  }

  _stampLargeFill(el, depth = 0) {
    if (!el || depth > 16) return false;
    if (el.tagName === 'HA-CARD') return true;
    // Inline, not computed: a hidden subtree reads as none all the way down.
    if (el.style && el.style.display === 'none') return false;

    let onPath = false;
    const roots = el.shadowRoot ? [el.shadowRoot, el] : [el];
    for (const root of roots) {
      for (const kid of root.children || []) {
        if (this._stampLargeFill(kid, depth + 1)) onPath = true;
      }
    }

    if (onPath && depth > 0 && el.tagName.includes('-')) {
      if (getComputedStyle(el).display === 'inline') el.style.display = 'block';
      el.style.height    = '100%';
      el.style.flexGrow  = '1';
      el.style.minHeight = '0';
    }
    return onPath;
  }

  get hass() { return this._hass; }

  // Resolves once the row has made its cards and wrappers (_init done; at once if it is). The phone hub reads a
  // room row right after casoraBuildDeferred made it, before its own build ran (w02-02).
  whenBuilt() {
    if (this._cardsCreated) return Promise.resolve();
    return new Promise((r) => { (this._builtWaiters = this._builtWaiters || []).push(r); });
  }

  _markBuilt() {
    const w = this._builtWaiters;
    this._builtWaiters = null;
    if (w) w.forEach((r) => r());
  }

  // Builds postponed cards (slimDeferIndices) in config order; budgetMs null = all now, else stop after that long;
  // only = a set of indices to build (the rest stays postponed). Returns how many were built.
  _buildDeferred(budgetMs, only) {
    const d = this._deferred;
    if (!d || !d.size || !this._helpers) return 0;
    const t0 = performance.now();
    let n = 0;
    for (const i of [...d].sort((a, b) => a - b)) {
      if (only && !only.has(i)) continue;
      if (budgetMs != null && n && performance.now() - t0 > budgetMs) break;
      d.delete(i);
      const wrapper = this._wrappers[i];
      if (!wrapper) continue;
      let card = null;
      try {
        card = this._helpers.createCardElement(this._config.cards[i]);
      } catch (e) {
        console.warn('casora-smart-row: failed to create card', this._config.cards[i], e);
      }
      if (!card) continue;
      this._cards[i] = card;
      this._haCards[i] = null;
      // The boot veil's dots stay the wrapper's last child (_bootMark).
      const dots = wrapper.querySelector && wrapper.querySelector(':scope > .casora-boot-wait');
      wrapper.insertBefore(card, dots || null);
      if (this._hass) card.hass = this._hass;
      n++;
    }
    return n;
  }

  // After the load: the postponed cards a few at a time while the browser is idle.
  _scheduleDeferred() {
    if (!this._deferred || !this._deferred.size || this._deferPending) return;
    this._deferPending = true;
    const idle = window.requestIdleCallback
      ? (fn) => window.requestIdleCallback(fn, { timeout: 2000 })
      : (fn) => setTimeout(fn, 50);
    const step = () => {
      if (!this.isConnected || !this._deferred.size) { this._deferPending = false; return; }
      this._buildDeferred(8);
      if (this._deferred.size) idle(step);
      else this._deferPending = false;
    };
    const start = () => setTimeout(() => idle(step), DEFER_AFTER_MS);
    if (window._casoraLocalLoaded) start();
    else window.addEventListener('casora-local-loaded', start, { once: true });
  }

  _whenTabletReady(reveal, resume) {
    if (this._scrollMode || !tabletPending(this)) {
      this._tabletDeadline = null;
      return reveal();
    }
    const deadline = this._tabletDeadline ??= performance.now() + BOOT_MAX_MS;
    let frame;
    const stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      this._cancelTabletWait = null;
    };
    this._cancelTabletWait = () => {
      stop();
      this._resumeEntrance = resume;
    };
    const show = () => {
      stop();
      this._tabletDeadline = null;
      reveal();
    };
    const wait = () => {
      if (pageLoad && tabletPending(this)) frame = requestAnimationFrame(wait);
      else show();
    };
    const timer = setTimeout(show, Math.max(0, deadline - performance.now()));
    frame = requestAnimationFrame(wait);
  }

  // Verdeckt ab der ersten Überschrift, solange Home am Handy noch nicht aufgeräumt ist (siehe oben).
  _bootSetup() {
    this._bootRelease();
    const cards = (this._config && this._config.cards) || [];
    this._bootFrom = -1;
    if (!bootPending(this)) return;
    if (!cards.some((c) => c && c.type === 'custom:casora-filter-overlay')) return;
    const first = cards.findIndex((c) => tplList(c).includes('casora_mobile_header'));
    if (first < 0 || !slimNavConfig(this)) return;
    this._bootFrom = first;
    this.setAttribute('casora-boot', '');
    this._bootCheck = () => { if (!bootPending(this)) this._bootRelease(); };
    window.addEventListener('casora-home-slim', this._bootCheck);
    window.addEventListener('casora-local-started', this._bootCheck);
    window.addEventListener('casora-local-loaded', this._bootCheck);
    window.addEventListener('casora-np-phone-drawn', this._bootCheck);
    window.addEventListener('casora-header-readiness-changed', this._bootCheck);
    this._bootTimer = setTimeout(() => this._bootRelease(), BOOT_MAX_MS);
  }

  _bootMark(wrapper, i) {
    if (!(this._bootFrom >= 0) || i < this._bootFrom) return;
    wrapper.dataset.bootVeil = '1';
    if (i !== this._bootFrom) return;
    wrapper.dataset.bootFirst = '1';
    const dots = document.createElement('div');
    dots.className = 'casora-boot-wait';
    dots.setAttribute('role', 'status');
    dots.setAttribute('aria-label', 'Lädt');
    dots.innerHTML = '<i></i><i></i><i></i>';
    wrapper.appendChild(dots);
  }

  _bootRelease() {
    if (this._bootTimer) { clearTimeout(this._bootTimer); this._bootTimer = null; }
    if (this._bootCheck) {
      window.removeEventListener('casora-home-slim', this._bootCheck);
      window.removeEventListener('casora-local-started', this._bootCheck);
      window.removeEventListener('casora-local-loaded', this._bootCheck);
      window.removeEventListener('casora-np-phone-drawn', this._bootCheck);
      window.removeEventListener('casora-header-readiness-changed', this._bootCheck);
      this._bootCheck = null;
    }
    if (!this.hasAttribute('casora-boot')) return;
    this.removeAttribute('casora-boot');
    this.shadowRoot.querySelectorAll('.casora-boot-wait').forEach((d) => d.remove());
  }

  async _init() {
    this._initializing = true;
    if (loadPath === null && window.location?.pathname) loadPath = window.location.pathname;

    if (!this._helpers) this._helpers = await window.loadCardHelpers();
    // Abgebrochener Aufbau (Zeile war zwischendurch nicht im DOM): neu beginnen.
    this.shadowRoot.innerHTML = '';
    this._emptyHint = null;
    if (!this.isConnected) { this._initializing = false; return; }

    const styleEl = document.createElement('style');
    styleEl.textContent = this._css();
    this.shadowRoot.appendChild(styleEl);

    // Spur: Reihe und weicher Rand liegen in derselben Rasterzelle, so breit wie der
    // ganze Scrollbereich – nur so bleibt der Rand (position: sticky) beim Blättern stehen.
    const track = document.createElement('div');
    track.id = 'track';
    const container = document.createElement('div');
    container.id = 'container';
    track.appendChild(container);
    const fade = document.createElement('div');
    fade.id = 'fade';
    fade.setAttribute('aria-hidden', 'true');
    fade.innerHTML = '<i class="l"></i><i class="r"></i>';
    track.appendChild(fade);
    // Pfeile (Weich-Audit H2, 05.10.2026): Am Rand abgeschnittene Kacheln sahen kaputt aus –
    // ein Pfeil zeigt, dass es weitergeht, und blättert um eine Seite. Sichtbar nur, wenn das
    // Theme --casora-row-arrows setzt (Weich) und in diese Richtung noch Kacheln liegen.
    const arrows = document.createElement('div');
    arrows.id = 'arrows';
    arrows.innerHTML = '<button class="l" type="button" tabindex="-1" data-casora-nodrag></button><button class="r" type="button" tabindex="-1" data-casora-nodrag></button>';
    arrows.querySelectorAll('button').forEach((b) => {
      const dir = b.classList.contains('l') ? -1 : 1;
      b.setAttribute('aria-label', dir < 0 ? 'Zurück' : 'Weiter');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        // Ohne Einrasten (Maus/Touchpad) selbst an einer Kachelkante landen.
        const step = dir * Math.max(200, this.clientWidth * 0.7);
        const host = this.getBoundingClientRect().left + (parseFloat(getComputedStyle(this).scrollPaddingLeft) || 0);
        const want = this.scrollLeft + step;
        let left = want, best = Infinity;
        for (const w of this._casoraShown()) {
          const pad = w.dataset.casoraFade ? 48 : 0;
          const x = this.scrollLeft + w.getBoundingClientRect().left + pad - host;
          if (Math.abs(x - want) < best) { best = Math.abs(x - want); left = x; }
        }
        this.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      });
    });
    track.appendChild(arrows);
    // H2-Varianten (05.10.2026), wählbar per Theme --casora-row-overflow (arrows | fade | more)
    // oder zum Ausprobieren localStorage casora_row_overflow:
    //   fade – abgeschnittene Kachel blendet am Rand weich aus, darunter Seitenpunkte;
    //   more – nur ganze Kacheln, die letzte Stelle zeigt „+N weitere“ und blättert weiter.
    const dots = document.createElement('div');
    dots.id = 'dots';
    track.appendChild(dots);
    const more = document.createElement('div');
    more.id = 'more';
    more.setAttribute('role', 'button');
    more.setAttribute('data-casora-nodrag', '');
    more.style.order = '99999';
    more.innerHTML = '<b></b><span></span>';
    more.addEventListener('click', (e) => {
      e.stopPropagation();
      this._casoraPage = this._casoraPageNext || 0;
      this._casoraPagingSig = '';
      this._casoraEdges();
    });
    container.appendChild(more);
    this.shadowRoot.appendChild(track);
    this._container = container;
    this._bootSetup();
    // Phone Home: the hidden room sections are built after the load (slimDeferIndices).
    this._deferred = new Set();
    this._deferIdx = this._scrollMode
      ? slimDeferIndices(this._config.cards, slimNavConfig(this), window.casoraTr) : new Set();
    // Raum ohne Kacheln (Fix-Runde 1, A-16): dezente Leerzeile mit Weg ins Studio. Sichtbar nur,
    // wenn das Design --casora-empty-row-display setzt (Weich); sonst bleibt die Fläche leer wie bisher.
    if (this._wantsEmptyHint()) {
      const hint = this._buildEmptyHint();
      container.appendChild(hint);
      this._emptyHint = hint;
    }

    rowLog('build start', { sort: this._sortEnabled,
      scroll: this._scrollMode, cards: (this._config.cards || []).length });

    // Sort disabled: render in config order, no detection or reordering.
    if (!this._sortEnabled) {
      this._cards = this._config.cards.map((cfg, i) => {
        // Same rule as the sorted path below: an off card is never built.
        if (isCardDisabled(cfg, this._scrollMode, this._hass && this._hass.user)) return null;
        if (this._deferIdx.has(i)) { this._deferred.add(i); return null; }
        try {
          const card = this._helpers.createCardElement(cfg);
          card.hass = this._hass;
          return card;
        } catch (e) {
          console.warn('casora-smart-row: failed to create card', cfg, e);
          return null;
        }
      });
      this._wrappers = this._cards.map((card, i) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'card-wrapper';
        wrapper.dataset.idx = String(i);
        wrapper.style.setProperty('--casora-position-index', String(i));
        if (cardFlag(this._config.cards[i], 'full_width')) wrapper.dataset.fullwidth = '1';
        if (cardFlag(this._config.cards[i], 'collapsed_spacer')) wrapper.dataset.collapsedSpacer = '1';
        if (isCardDisabled(this._config.cards[i], this._scrollMode, this._hass && this._hass.user)) {
          wrapper.dataset.off = '1';
          wrapper.style.display = 'none';
          this._hiddenState[i] = true;
        } else if (startsClosed(this._config.cards[i])) {
          wrapper.dataset.showWhen = '1';
          wrapper.style.display = 'none';
          this._hiddenState[i] = true;
        }
        if (card) wrapper.appendChild(card);
        this._bootMark(wrapper, i);
        container.appendChild(wrapper);
        return wrapper;
      });
      this._cards.forEach((card, i) => {
        if (card && cardFlag(this._config.cards[i], 'no_filter')) this._patchNoFilterCard(card);
      });
      this._cardsCreated = true;
      this._initialized  = true;
      this._initializing = false;
      this._updateWrapperVisibility();
      this._markBuilt();
      this._scheduleDeferred();
      return;
    }

    const yieldFrame = () => new Promise((r) => requestAnimationFrame(() => r()));



    this._cards       = [];
    this._wrappers    = [];
    this._haCards     = [];
    this._hiddenState = [];
    this._reported.clear();
    let budget = performance.now();

    for (let i = 0; i < this._config.cards.length; i++) {
      const cfg = this._config.cards[i];
      let card = null;
      const off = isCardDisabled(cfg, this._scrollMode, this._hass && this._hass.user);
      const later = !off && this._deferIdx.has(i);
      if (later) this._deferred.add(i);
      if (!off && !later) {
        try {
          card = this._helpers.createCardElement(cfg);
        } catch (e) {
          console.warn('casora-smart-row: failed to create card', cfg, e);
        }
      }

      const wrapper = document.createElement('div');
      wrapper.className = 'card-wrapper';
      wrapper.dataset.idx = String(i);
      wrapper.style.setProperty('--casora-position-index', String(i));
      if (cardFlag(cfg, 'full_width')) wrapper.dataset.fullwidth = '1';
      if (isRawCard(cfg)) wrapper.dataset.raw = '1';
      if (cardFlag(cfg, 'collapsed_spacer')) wrapper.dataset.collapsedSpacer = '1';
      if (getCardSize(cfg, this._scrollMode) === 'large') {
        wrapper.dataset.size = 'large';
        this._scheduleLargeFill(wrapper);
      }
      if (off) {
        wrapper.dataset.off = '1';
        wrapper.style.display = 'none';
        this._hiddenState[i] = true;
      } else if (startsClosed(cfg)) {
        wrapper.dataset.showWhen = '1';
        wrapper.style.display = 'none';
        this._hiddenState[i] = true;
      }
      wrapper.style.setProperty('--casora-init-play', 'paused');
      if (card) wrapper.appendChild(card);
      this._bootMark(wrapper, i);
      container.appendChild(wrapper);

      this._cards.push(card);
      this._wrappers.push(wrapper);

      if (card) card.hass = this._hass;

      if (i < this._config.cards.length - 1 && performance.now() - budget > (pageLoad ? BUILD_LOAD_MS : BUILD_MS)) {
        await yieldFrame();
        budget = performance.now();
        // Weggeräumt (z. B. Weiterleitung Handy ↔ Desktop): nicht weiterbauen –
        // Karten außerhalb eines Dashboards finden ihre Vorlagen nicht.
        if (!this.isConnected) { this._initializing = false; return; }
      }
    }

    const painted = this._cards.filter(Boolean)
      .map((c) => c.updateComplete).filter((p) => p && typeof p.then === 'function');
    if (painted.length) { try { await Promise.all(painted); } catch (e) {} }
    // A timer, not a frame: requestAnimationFrame does not fire in a background
    // tab, and the row must never wait on one to become visible.
    await new Promise((r) => setTimeout(r, 0));
    this._builtAt = Date.now();
    rowLog('revealed', {});

    this._cardsCreated = true;
    this._initializing = false;
    this._markBuilt();
    this._scheduleDeferred();

    container.addEventListener('pointerdown', () => {
      if (this._sortTimer !== null) this._scheduleSort();
    }, { passive: true });

    const sortAndReveal = () => {
      this._entranceTimer = null;
      this._sortAndReveal = null;
      if (!this.isConnected) {
        this._resumeEntrance = sortAndReveal;
        return;
      }
      const hiddenNow = this._hiddenFlags();
      this._wrappers.forEach((wrapper, i) => {
        if (!hiddenNow[i]) return;
        wrapper.style.display = 'none';
        // Seeded so the first reveal reads as a transition and animates open.
        this._hiddenState[i] = true;
      });

      const active = [], inactive = [];
      const hiddenAll = this._hiddenFlags();
      this._config.cards.forEach((_, i) => {
        (this._isActive(i, hiddenAll[i]) ? active : inactive).push(i);
      });
      const order = [...active, ...inactive];

      this._activeSet       = new Set(active);
      this._shownActive     = new Set(active);
      this._activationOrder = [...active];
      this._autoSize();

      // Active cards move to the front, keeping config order among themselves.
      order.forEach((origIdx, pos) => { this._wrappers[origIdx].style.order = pos; });
      this._casoraSnapBack();
      // Inline on the wrapper, so it beats anything inherited.
      order.forEach((origIdx, sortedPos) => {
        this._wrappers[origIdx].style.setProperty('--casora-anim-delay',
          `${(sortedPos * 0.04).toFixed(2)}s`);
      });

      if (!!window._casoraFromBg) {
        this._wrappers.forEach(w => w.style.removeProperty('--casora-init-play'));
        this._casoraEdgesAfterEntrance();
        this._initialized = true;
        this._updateWrapperVisibility();
        return;
      }

      const release = () => {
        this._wrappers.forEach(w => w.style.removeProperty('--casora-init-play'));
        this._casoraEdgesAfterEntrance();
        setTimeout(() => {
          this._initialized = true;
          // Nur ein hass-Update löst sonst einen Durchgang aus: eine von Anfang an aktive
          // show_when-Kachel würde bis dahin zurückgehalten (Hemma 2.2.0).
          this._updateWrapperVisibility();
          setTimeout(() => this._settleSort(), 2000);
          setTimeout(() => this._settleSort(), 5000);
        }, pageLoad ? 0 : PAGE_ANIM_MS);  // a page load has no entrance to wait for
      };

      const startEntrance = () => {
        if (!pageLoad) {
          if (window.requestIdleCallback) window.requestIdleCallback(release, { timeout: 500 });
          else requestAnimationFrame(() => requestAnimationFrame(release));
          return;
        }
        this._whenTabletReady(reveal, startEntrance);
      };
      const reveal = () => {
        this._noEntrance = true;
        this._wrappers.forEach((w) => {
          w.style.setProperty('--casora-anim-name', 'none');
          // The theme may land after the tile showed: its height must jump, not glide ("transition: all" of ha-card).
          const hc = tileHaCard(w);
          if (hc) hc.style.transition = 'none';
        });
        release();
      };
      startEntrance();

    };
    this._sortAndReveal = sortAndReveal;
    this._entranceTimer = setTimeout(sortAndReveal, 100);
  }

  // ── Active detection ────────────────────────────────────────────────────────

  _findHaCard(el, depth = 0) {
    if (!el || depth > 6) return null;
    if (el.tagName === 'HA-CARD') return el;
    const roots = el.shadowRoot ? [el.shadowRoot, el] : [el];
    for (const root of roots) {
      for (const kid of root.children || []) {
        const found = this._findHaCard(kid, depth + 1);
        if (found) return found;
      }
    }
    return null;
  }

  _isActiveByDom(index) {
    const card = this._cards[index];
    if (!card) return null;
    let ha = this._haCards[index];
    if (!ha || !ha.isConnected) {
      ha = this._findHaCard(card);
      this._haCards[index] = ha;
    }
    if (!ha) return null;
    let v = ha.style.getPropertyValue('--casora-active-overlay-opacity').trim();
    if (!v) v = getComputedStyle(ha).getPropertyValue('--casora-active-overlay-opacity').trim();
    if (!v) return null;
    return v === '1';
  }

  _isActiveByState(index) {
    const cfg = resolveCardConfig(this._config.cards[index]);
    if (cardFlag(cfg, 'full_width')) return false;
    if (!this._hass) return false;
    const isOn = (eid) => {
      const st = this._hass.states[eid];
      return st ? activeStates().has((st.state || '').toLowerCase()) : false;
    };
    // casora-local-patch: Karten ohne einzelnes Entity (auto-entities/Swipe-Karussell) melden
    // über active_entities, ob sie aktiv sind (eine davon aktiv genügt).
    if (Array.isArray(cfg?.active_entities) && cfg.active_entities.length) return cfg.active_entities.some(isOn);
    if (!cfg?.entity) return false;
    return isOn(cfg.entity);
  }

  // Sammelkarten (auto-entities/Swipe mit active_entities): Aktiv ist, was eine ihrer Kacheln zeigt.
  // _findHaCard erreicht deren Kacheln nicht (zu tief) und fiel auf active_entities zurück – ein Hilfs-
  // sensor „prüfen“ = on zog so eine grau „Alles ok“ zeigende Aquarium-Kachel vor die aktiven (10.10.2026).
  // Kein Kachel-Element gerendert → null (dann wie bisher active_entities).
  _isActiveByTiles(index) {
    const cfg = resolveCardConfig(this._config.cards[index]);
    if (!Array.isArray(cfg?.active_entities) || !cfg.active_entities.length) return null;
    const tiles = [];
    const walk = (el, d) => {
      if (!el || d > 16) return;
      if (el.tagName === 'BUTTON-CARD') {
        const ha = el.shadowRoot && el.shadowRoot.querySelector('ha-card');
        if (ha) tiles.push(ha);
        return;
      }
      if (el.shadowRoot) for (const k of el.shadowRoot.children) walk(k, d + 1);
      for (const k of el.children || []) walk(k, d + 1);
    };
    walk(this._cards[index], 0);
    if (!tiles.length) return null;
    return tiles.some((ha) => (ha.style.getPropertyValue('--casora-active-overlay-opacity').trim()
      || getComputedStyle(ha).getPropertyValue('--casora-active-overlay-opacity').trim()) === '1');
  }

  // hidden: the card's _isCardHidden answer when the caller already has it (_hiddenFlags).
  _isActive(index, hidden) {
    if (this._heldClosed(index)) return false;
    if (hidden === undefined ? this._isCardHidden(this._cards[index], this._wrappers[index]) : hidden) return false;
    // casora-local-patch: always_active verankert eine Karte vorne in der Aktiv-Gruppe (Kamera-Karussell).
    if (cardFlag(resolveCardConfig(this._config.cards[index]), 'always_active')) return true;
    const tiles = this._isActiveByTiles(index);
    if (tiles !== null) return tiles;
    const dom = this._isActiveByDom(index);
    return dom !== null ? dom : this._isActiveByState(index);
  }

  // ── Größe am Handy „Automatisch“ (1.5) ──────────────────────────────────────
  // variables.size = 'auto': groß, solange casoraAutoLarge es sagt (casora-core.js). Höchstens
  // AUTO_MAX Kacheln werden so gleichzeitig groß (Rang, dann Reihenfolge); immer große (Kamera,
  // Karussell) zählen nicht mit. Nur am Handy – Desktop und Tablet kennen keine Handy-Größe.
  // #410: a room's row on the phone's Home with the rooms instead of the favourites (04-navigation.js _slimHome sets
  // _homeCap) shows its first HOME_CAP tiles in the row's order (active ones first); the room page shows them all.
  _applyCap() {
    const cap = this._homeCap || 0, ws = this._wrappers || [];
    if (!this.shadowRoot || !ws.length) return;
    if (cap && !this.shadowRoot.getElementById('casora-cap-css')) {
      const st = document.createElement('style'); st.id = 'casora-cap-css';
      st.textContent = '.card-wrapper[data-cap]{display:none !important;}';
      this.shadowRoot.appendChild(st);
    }
    const shown = ws.map((w, i) => ({ w, o: w.style.order !== '' ? Number(w.style.order) : i }))
      .filter((x) => x.w.dataset.off !== '1' && x.w.style.display !== 'none').sort((a, b) => a.o - b.o);
    const keep = new Set(cap ? shown.slice(0, cap).map((x) => x.w) : ws);
    ws.forEach((w) => { if (keep.has(w)) { if (w.hasAttribute('data-cap')) w.removeAttribute('data-cap'); } else if (!w.hasAttribute('data-cap')) w.setAttribute('data-cap', ''); });
  }

  _autoSize() {
    if (!this._scrollMode || !this._sortEnabled || !this._wrappers.length || !window.casoraAutoLarge) return;
    const AUTO_MAX = 2;
    // Obergrenze für die ganze Seite, nicht je Reihe: alle Handy-Reihen melden ihre Kandidaten.
    const REG = window._casoraAutoRows = window._casoraAutoRows || new Set();
    REG.add(this);
    this._autoAlways = new Set();
    this._autoCand = [];
    this._config.cards.forEach((raw, i) => {
      const cfg = resolveCardConfig(raw);
      if (String(cfg?.variables?.size || '').toLowerCase() !== 'auto') return;
      const w = this._wrappers[i];
      if (!w || w.dataset.off === '1') return;
      w.dataset.sizeAuto = '1';
      if (w.style.display === 'none') return;
      const v = window.casoraAutoLarge(cfg, this._hass, this._isActive(i));
      if (v === 2) this._autoAlways.add(i);
      else if (v === 1) this._autoCand.push({ row: this, i, r: window.casoraAutoLarge.rank(cfg), o: Number(w.style.order) || i });
    });
    const rows = [...REG].filter((r) => r.isConnected);
    REG.forEach((r) => { if (!r.isConnected) REG.delete(r); });
    // Reihen in Seitenreihenfolge, darin nach Rang, dann Position.
    rows.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const all = [];
    rows.forEach((r, ri) => (r._autoCand || []).forEach((c) => all.push({ ...c, ri })));
    all.sort((a, b) => (b.r - a.r) || (a.ri - b.ri) || (a.o - b.o));
    rows.forEach((r) => r._autoApply(all.slice(0, AUTO_MAX).filter((c) => c.row === r).map((c) => c.i)));
  }

  _autoApply(winners) {
    const want = new Set([...(this._autoAlways || []), ...winners]);
    this._wrappers.forEach((w, i) => {
      if (!w || w.dataset.sizeAuto !== '1') return;
      const big = want.has(i);
      if (big === (w.dataset.size === 'large')) return;
      if (big) { w.dataset.size = 'large'; this._scheduleLargeFill(w); }
      else delete w.dataset.size;
      // Die Kachel liest ihre Größe selbst (size_large) – neu zeichnen, damit das Layout mitwechselt.
      kickTiles(w);
    });
  }

  // ── Sort logic ──────────────────────────────────────────────────────────────

  // Ladephase: Kacheln, deren Aktiv-Zustand Casora-Module braucht (Pulse, Geräte …), färben sich erst
  // nach casora-local-loaded (06 zeichnet sofort und nach 1,5 s neu). Bis 10 s nach dem Aufbau gleich
  // nachsortieren – über _updateSort warteten sie SORT_DELAY_MS plus Ruhezeit hinten (Checkup 10/2026).
  _settleSort() {
    if (!this._initialized || !this.isConnected) return;
    if (Date.now() - (this._builtAt || 0) > SETTLE_MS || (window.casoraPopup && window.casoraPopup.surface)) return this._updateSort();
    if (!this._sortEnabled || !this._wrappers.length) return;
    const now = new Set();
    const hiddenNow = this._hiddenFlags();
    this._config.cards.forEach((_, i) => { if (this._isActive(i, hiddenNow[i])) now.add(i); });
    if (now.size === this._activeSet.size && [...now].every((i) => this._activeSet.has(i))) return;
    this._activeSet = now;
    this._activationOrder = [...now].sort((a, b) => a - b);
    if (this._sortTimer) { clearTimeout(this._sortTimer); this._sortTimer = null; }
    this._applyOrder(true);
  }

  _updateSort() {
    if (!this._sortEnabled || !this._wrappers.length) return;
    // Prüfung 2 fam-04/E19: a tile someone just used must not move away under the finger. After the load
    // phase the mode decides (sortMode): 'open' keeps the order until the next page load, 'calm' re-sorts
    // only after a quiet spell (_sortWhenQuiet), 'now' as before.
    if (this._sortSettled() && sortMode() === 'open') return;

    const newActive = new Set();
    const hiddenNow = this._hiddenFlags();
    this._config.cards.forEach((_, i) => {
      if (this._isActive(i, hiddenNow[i])) newActive.add(i);
    });

    let changed = false;
    for (const i of newActive)      { if (!this._activeSet.has(i)) { changed = true; break; } }
    if (!changed) for (const i of this._activeSet) { if (!newActive.has(i)) { changed = true; break; } }
    if (!changed) return;

    this._activationOrder = [...newActive].sort((a, b) => a - b);
    this._activeSet = newActive;

    this._scheduleSort();
  }

  // Load phase over: SETTLE_MS after the row was built (_settleSort's window).
  _sortSettled() { return !!this._builtAt && Date.now() - this._builtAt > SETTLE_MS; }

  _scheduleSort() {
    if (!this._sortEnabled) return;
    if (this._sortTimer) clearTimeout(this._sortTimer);
    const delay = window._casoraNoFilterAnim ? 100 : SORT_DELAY_MS;
    this._sortTimer = setTimeout(() => this._sortWhenQuiet(), delay);
  }

  // Umsortieren erst, wenn niemand bedient (P-V2): sonst in kleinen Schritten neu versuchen.
  _sortWhenQuiet() {
    this._sortTimer = null;
    let hover = false;
    try { hover = isDesktop() && this.matches(':hover'); } catch (e) { /* alter Browser */ }
    const d = sortDecision({
      mode: sortMode(), settled: this._sortSettled(), noAnim: !!window._casoraNoFilterAnim, hover,
      idle: Date.now() - (window._casoraLastInput || 0), tap: Date.now() - (window._casoraLastTap || 0),
      popup: !!(window.casoraPopup && window.casoraPopup.surface),
    });
    if (d.act === 'skip') return;
    if (d.act === 'wait') { this._sortTimer = setTimeout(() => this._sortWhenQuiet(), d.ms); return; }
    this._applyOrder(true, d.keep);
  }

  // ── FLIP animation ──────────────────────────────────────────────────────────

  // Casora (26.09.2026): Nach dem Umsortieren rastet der Browser per scroll-snap
  // wieder auf der Kachel ein, die vorher vorne stand – die Reihe stand dann
  // nach dem Laden ~700 px weit gescrollt, aktive Kacheln lagen links außerhalb.
  // Am Desktop zurück an den Anfang, solange niemand selbst gescrollt hat.
  _casoraSnapBack() {
    if (!isDesktop()) return;
    if (!this._casoraTouched) {
      this._casoraTouched = true;
      const mark = () => { this._casoraUserScroll = Date.now(); };
      ['wheel', 'pointerdown', 'touchstart', 'keydown'].forEach((t) => this.addEventListener(t, mark, { passive: true }));
    }
    const go = () => {
      if (Date.now() - (this._casoraUserScroll || 0) < 3000) return;
      if (this.scrollLeft > 10) this.scrollTo({ left: 0, behavior: 'instant' });
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 450);
  }

  // Live re-sort ('calm'): the tile someone looks at stays where it is. Anchor = the first visible tile that
  // keeps its group (active/idle); null when the row stands at its start (then it stays at the start).
  _sortAnchor() {
    if (this.scrollLeft <= 10) return null;
    const box = this.getBoundingClientRect();
    const shown = this._shownActive || new Set();
    let first = null;
    const seen = this._wrappers.map((w, i) => ({ w, i, r: w.getBoundingClientRect() }))
      .filter((x) => x.r.width > 0 && x.r.right > box.left + 1 && x.r.left < box.right - 1)
      .sort((a, b) => a.r.left - b.r.left);
    for (const x of seen) {
      if (!first) first = x;
      if (shown.has(x.i) === this._activeSet.has(x.i)) return { w: x.w, left: x.r.left };
    }
    return first ? { w: first.w, left: first.r.left } : null;
  }

  _keepAnchor(anchor) {
    if (!anchor) { if (this.scrollLeft > 0) this.scrollTo({ left: 0, behavior: 'instant' }); return; }
    const dx = anchor.w.getBoundingClientRect().left - anchor.left;
    if (Math.abs(dx) >= 1) this.scrollTo({ left: this.scrollLeft + dx, behavior: 'instant' });
  }

  _applyOrder(animate, keep) {
    if (!this._wrappers.length) return;
    rowLog('applyOrder', { animate: !!animate, keep: !!keep,
      sinceBuilt: Date.now() - (this._builtAt || 0),
      noFilterAnim: !!window._casoraNoFilterAnim });

    const inactive = this._config.cards.map((_, i) => i).filter(i => !this._activeSet.has(i));
    const newOrder  = [...this._activationOrder, ...inactive];
    const anchor = keep ? this._sortAnchor() : null;
    this._shownActive = new Set(this._activeSet);
    // Order + scroll: a live re-sort keeps the visible tile, the load phase goes back to the start (desktop).
    const place = () => {
      newOrder.forEach((origIdx, pos) => { this._wrappers[origIdx].style.order = pos; });
      this._applyCap();
      if (keep) { this._keepAnchor(anchor); return; }
      if (isDesktop()) this.scrollTo({ left: 0, behavior: 'instant' });
      this._casoraSnapBack();
    };

    if (!animate || window._casoraNoFilterAnim || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      place();
      return;
    }

    const firstRects = this._wrappers.map(w => w.getBoundingClientRect());
    if (keep) place();
    else {
      newOrder.forEach((origIdx, pos) => { this._wrappers[origIdx].style.order = pos; });
      this._casoraSnapBack();
    }
    const lastRects = this._wrappers.map(w => w.getBoundingClientRect());

    if (!keep && isDesktop() && this.scrollLeft > 10) {
      this.scrollTo({ left: 0, behavior: 'smooth' });
    }

    const deltas = this._wrappers.map((_, i) => ({
      dx: firstRects[i].left - lastRects[i].left,
      dy: firstRects[i].top  - lastRects[i].top,
    }));

    this._wrappers.forEach(w => w.style.setProperty('--hsr-anim-paused', 'paused'));

    deltas.forEach(({ dx, dy }, i) => {
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      this._wrappers[i].style.transition = 'none';
      this._wrappers[i].style.transform  = `translate(${dx}px, ${dy}px)`;
    });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        deltas.forEach(({ dx, dy }, i) => {
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
          const toFront = dx > 0 || dy > 0;
          this._wrappers[i].style.transition =
            `transform ${SORT_MS}ms ${toFront ? EASE_FORWARD : EASE_BACK} ${toFront ? 0 : STAGGER_MS}ms`;
          this._wrappers[i].style.transform = '';
        });

        setTimeout(() => {
          this._wrappers.forEach(w => {
            w.style.transition = '';
            w.style.removeProperty('--hsr-anim-paused');
          });
        }, SORT_MS + STAGGER_MS + 50);
      });
    });
  }

  // ── Styles ──────────────────────────────────────────────────────────────────

  _css() {
    return `
      :host {
        /* Text size: the row grows with --casora-tz, at most 115 % (more overlaps the chips); rail and insets keep their screen size. */
        --hsr-z: min(var(--casora-tz, 1), 1.15);
        --hsr-rail: calc(var(--casora-entity-left-inset-current, var(--casora-entity-left-inset-desktop, var(--casora-rail-left, var(--page-gutter, 8vw)))) / var(--hsr-z));
        zoom: var(--hsr-z);
        display: block;
        position: absolute;
        z-index: 3;
        /* Rail lives in the container's padding, so cards leave at the display
           edge instead of clipping on a line mid-screen. */
        inset: auto
          calc(var(--casora-entity-right-inset-current, var(--casora-entity-right-inset-desktop, var(--casora-rail-left, var(--page-gutter, 8vw)))) / var(--hsr-z))
          calc(var(--casora-entity-bottom-current, var(--casora-entity-bottom-desktop, 0px)) / var(--hsr-z))
          0;
        scroll-padding-left: var(--hsr-rail);
        box-sizing: border-box;
        overflow-x: auto;
        overflow-y: clip;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-x;
        /* contain statt auto: am Anfang der Reihe lief das Touchpad-Wischen nach links (samt
           Ausrollen) sonst an die Seite weiter und startete die Zurück-Geste des Browsers
           (Safari/Chrome am Mac) – die Reihe hing am Ende des Zurückwischens (05.10.2026).
           Nach rechts gibt es meist keine Vorwärts-Seite, darum fiel es nur rückwärts auf. */
        overscroll-behavior-x: contain;
        overscroll-behavior-y: none;
        overflow-anchor: none;
        scrollbar-width: none;
        -ms-overflow-style: none;
        direction: ltr;
      }
      :host::-webkit-scrollbar { display: none; }
      /* Einrasten nur bei Touch. Mit Touchpad/Mausrad zog proximity-Snap die Reihe bei jedem
         Wischschritt zur letzten Kachelkante zurück (Chromium) bzw. hielt sie fest und rastete
         nach dem Loslassen nach (WebKit) – das Wischen fühlte sich hakelig an (05.10.2026). */
      @media (pointer: coarse) { :host { scroll-snap-type: x proximity; } }
      /* Weicher Rand, wo noch Kacheln liegen (30.09.2026) – bewusst OHNE mask-image auf der
         Reihe: eine Maske macht sie zur Backdrop-Wurzel, dann blurren die Glas-Kacheln darin
         nicht mehr den Hintergrund. Stattdessen liegen zwei Schleier (#fade .l/.r) über den
         Rändern: eigener backdrop-filter, dessen Maske nur den Schleier selbst ausblendet
         (zum Rand hin zunehmende Unschärfe). Sie nehmen keine Klicks an und stehen per
         position: sticky still, während die Kacheln darunter durchlaufen. */
      #track {
        display: grid;
        width: max-content;
        min-width: 100%;
      }
      #track > #container, #track > #fade, #track > #arrows { grid-area: 1 / 1; }
      #arrows {
        display: var(--casora-row-arrows, none);
        position: sticky;
        left: 0;
        z-index: 3;
        width: var(--hsr-view, 100%);
        pointer-events: none;
      }
      #arrows > button {
        position: absolute;
        /* Mitte der Kacheln: Spur oben 20px, unten der Zeilenabstand */
        top: calc(20px + (100% - 20px - var(--casora-entity-row-pad-bottom-current, 40px)) / 2);
        width: 44px;
        height: 44px;
        margin: -22px 0 0;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: var(--casora-row-arrow-fill, var(--casora-nav-more-fill, rgba(255, 255, 255, 0.92)));
        box-shadow: var(--button-card-box-shadow, 0 6px 18px rgba(0, 0, 0, 0.16));
        cursor: pointer;
        pointer-events: auto;
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.2s ease, visibility 0.2s;
        -webkit-tap-highlight-color: transparent;
      }
      #arrows > button::before {
        content: "";
        position: absolute;
        inset: 0;
        margin: auto;
        width: 20px;
        height: 20px;
        background-color: var(--casora-row-arrow-ink, var(--casora-nav-chevron, rgba(58, 50, 43, 0.7)));
        -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9 5.5l6.5 6.5L9 18.5' fill='none' stroke='%23000' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
        mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9 5.5l6.5 6.5L9 18.5' fill='none' stroke='%23000' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
      }
      #arrows > .l { left: 16px; }
      #arrows > .l::before { transform: rotate(180deg); }
      #arrows > .r { right: 16px; }
      :host([casora-more-l]) #arrows > .l,
      :host([casora-more-r]) #arrows > .r { opacity: 1; visibility: inherit; }
      /* Arrows only in the "arrows" look. "fade" shows no arrows, not even with a mouse (maintainer 07.11.2026,
         undoes E32): the faded edge and the dots are the hint. */
      :host([casora-row-mode]:not([casora-row-mode="arrows"])) #arrows { display: none; }
      /* Variante „fade“: Seitenpunkte mittig unter der Reihe, im unteren Zeilenabstand. */
      #track > #dots { grid-area: 1 / 1; }
      #dots {
        display: none;
        position: sticky;
        left: 0;
        z-index: 3;
        width: var(--hsr-view, 100%);
        align-self: end;
        justify-content: center;
        gap: 2px;
        box-sizing: border-box;
        padding-left: var(--hsr-rail);
        height: var(--casora-entity-row-pad-bottom-current, 40px);
        align-items: center;
        pointer-events: none;
      }
      :host([casora-row-mode="fade"]) #dots { display: flex; }
      #dots > button {
        width: 18px;
        height: 18px;
        padding: 0;
        border: none;
        background: none;
        cursor: pointer;
        pointer-events: auto;
        display: grid;
        place-items: center;
        -webkit-tap-highlight-color: transparent;
      }
      #dots > button::before {
        content: "";
        width: 6px;
        height: 6px;
        border-radius: 3px;
        background: var(--casora-row-dot, var(--casora-text-2, rgba(58, 50, 43, 0.6)));
        opacity: 0.32;
        transition: width 0.25s ease, opacity 0.25s ease;
      }
      #dots > button.on::before { width: 16px; opacity: 0.8; }
      #dots > button.on { width: 26px; }
      /* Touch (V1, 14.11.2026): each dot is 44 wide (they cannot grow without overlapping, so the dots sit 44
         apart on touch) and fills the row's bottom padding down to the screen edge, where the tablet row ends.
         It must not reach up over the tiles: a 44 high dot took the bottom 12 px of every tile above it,
         e.g. a swipe stack's own dots (r30). */
      @media (pointer: coarse) {
        #dots { gap: 0; }
        #dots > button, #dots > button.on { width: 44px; height: 100%; }
      }
      /* Variante „more“: Reihe blättert nicht frei, ausgeblendete Kacheln fehlen ganz. */
      :host([casora-row-mode="more"]) { overflow-x: hidden; scroll-snap-type: none; }
      .card-wrapper[data-casora-page-off] { display: none !important; }
      /* „fade“: die maskierte Hülle bekommt rundum Platz für den Kachelschatten (gleich großer
         negativer Außenabstand, Layout bleibt gleich). Die Maske reicht so über den Schatten,
         der nicht mehr an der Box abbricht. Klicks nimmt nur die Kachel, nicht der Rand. */
      :host([casora-scrolling]) .card-wrapper,
      :host([casora-scrolling]) .card-wrapper * { pointer-events: none !important; }
      :host([casora-row-mode="fade"]) .card-wrapper[data-casora-fade] {
        box-sizing: content-box;
        padding: 48px;
        margin: -48px;
        /* Einrasten weiter an der Kachelkante, nicht am Schattenrand. */
        scroll-margin: -48px;
        pointer-events: none;
      }
      :host([casora-row-mode="fade"]) .card-wrapper[data-casora-fade] > * { pointer-events: auto; }
      #more { display: none; }
      :host([casora-row-mode="more"]) #more[data-on] {
        display: flex;
        flex: 0 0 132px;
        align-self: stretch;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        box-sizing: border-box;
        border-radius: var(--ha-card-border-radius, 24px);
        background: var(--casora-row-more-fill, var(--ha-card-background, var(--card-background-color)));
        box-shadow: var(--button-card-box-shadow, none);
        -webkit-backdrop-filter: var(--ha-card-backdrop-filter, none);
        backdrop-filter: var(--ha-card-backdrop-filter, none);
        color: var(--casora-text-1, var(--primary-text-color));
        cursor: pointer;
        pointer-events: auto;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
        animation: hsr-more-in 0.3s ease both;
      }
      #more > b { font-size: 30px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; }
      #more > span { font-size: 14px; font-weight: 500; color: var(--casora-text-2, var(--secondary-text-color)); display: flex; align-items: center; gap: 2px; }
      #more > span::after {
        content: "";
        width: 14px;
        height: 14px;
        background-color: currentColor;
        -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9 5.5l6.5 6.5L9 18.5' fill='none' stroke='%23000' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
        mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9 5.5l6.5 6.5L9 18.5' fill='none' stroke='%23000' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
      }
      #more[data-on="back"] > b { display: none; }
      #more[data-on="back"] > span { flex-direction: row-reverse; }
      #more[data-on="back"] > span::after { transform: rotate(180deg); }
      @keyframes hsr-more-in { from { opacity: 0; } to { opacity: 1; } }
      #fade {
        position: sticky;
        left: 0;
        z-index: 2;
        width: var(--hsr-view, 100%);
        pointer-events: none;
      }
      #fade > i {
        --hsr-fade-w: clamp(56px, 8vw, 120px);
        position: absolute;
        top: 20px;
        bottom: var(--casora-entity-row-pad-bottom-current, 40px);
        width: var(--hsr-fade-w);
        opacity: 0;
        pointer-events: none;
        -webkit-backdrop-filter: blur(26px);
        backdrop-filter: blur(26px);
        transition: opacity 0.25s ease;
      }
      /* Nur Unschärfe, keine Tönung: wo keine Kachel liegt, bleibt der Schleier unsichtbar
         (das Raumfoto ist dort ohnehin weich). */
      #fade > .l {
        left: 0;
        -webkit-mask-image: linear-gradient(to right, #000, #000 35%, rgba(0, 0, 0, 0.7) 65%, transparent);
        mask-image: linear-gradient(to right, #000, #000 35%, rgba(0, 0, 0, 0.7) 65%, transparent);
      }
      #fade > .r {
        right: 0;
        -webkit-mask-image: linear-gradient(to left, #000, #000 35%, rgba(0, 0, 0, 0.7) 65%, transparent);
        mask-image: linear-gradient(to left, #000, #000 35%, rgba(0, 0, 0, 0.7) 65%, transparent);
      }
      /* Kein Rand-Effekt (30.09.): Schleier bleibt ausgeblendet. */
      #fade { display: none; }
      @media (prefers-reduced-motion: reduce) {
        #fade > i { transition: none; }
      }

      /* A tablet anchors the row to the SCREEN, not to the flow. Absolute
         positioning hands the bottom edge to whatever containing block the view
         ends up with, which on an iPad stopped 56px short of the display and no
         padding value could reach past it. Desktop is left alone: its own
         containing block does reach the bottom, which is why its gutter reads
         right and this one did not. Run ?casorarowprobe=1 to see the boxes.
         The screen edge is the panel's: a docked HA sidebar would otherwise
         cover the first tile (--casora-content-left, layout-offsets.js). */
      @media (min-width: 768px) and (max-width: 1600px) and (min-height: 501px) and (pointer: coarse),
             (min-width: 768px) and (max-width: 1600px) and (min-height: 501px) and (hover: none) {
        :host { position: fixed; left: var(--casora-content-left, 0px); }
      }

      /* Only the wrappers take taps, so the host can't block the navbar. */
      .card-wrapper { pointer-events: auto; }

      #container {
        display: flex;
        flex-direction: row;
        align-items: flex-end;
        gap: var(--casora-tile-row-gap-desktop, 8px);
        padding: 20px calc(var(--casora-entity-shadow-pad-right-current, var(--casora-entity-shadow-pad-right-desktop, 0px))
          + var(--casora-entity-row-pad-end-current, 0px)) var(--casora-entity-row-pad-bottom-current, 40px) var(--hsr-rail);
        min-width: max-content;
        box-sizing: border-box;
      }

      .empty-hint {
        display: var(--casora-empty-row-display, none);
        align-items: center;
        gap: 10px;
        box-sizing: border-box;
        /* The text wraps on a phone: it ran out of its pill. */
        min-height: 62px;
        width: max-content;
        flex: 0 0 auto;
        max-width: calc(100vw - 2 * var(--casora-rail-left, 16px));
        padding: 8px 24px 8px 18px;
        border-radius: 24px;
        background: var(--casora-empty-row-fill, transparent);
        box-shadow: var(--casora-empty-row-shadow, none);
        color: var(--casora-text-2, var(--secondary-text-color));
        font-size: 14.5px;
        font-weight: 500;
        line-height: 1.3;
        cursor: pointer;
        pointer-events: auto;
        -webkit-tap-highlight-color: transparent;
      }
      .empty-hint ha-icon { --mdc-icon-size: 20px; color: var(--casora-tone-general, currentColor); }
      .empty-hint.plain { cursor: default; padding-left: 24px; }

      .card-wrapper {
        flex: 0 0 var(--casora-entity-col-width-current, var(--casora-entity-col-width-desktop, 300px));
        width: var(--casora-entity-col-width-current, var(--casora-entity-col-width-desktop, 300px));
        scroll-snap-align: start;
      }

      /* Phones reach this row only through the mobile dashboard, so portrait
         and landscape share one in-flow scrolling layout. */
      @media (max-width: 767px) and (orientation: portrait),
             (max-height: 500px) and (orientation: portrait),
             (max-height: 500px) and (orientation: landscape), (max-height: 600px) and (orientation: landscape) and (hover: hover) {
        :host {
          position: relative;
          z-index: auto;
          inset: auto;
          display: block;
          width: 100%;
          overflow: visible;
          touch-action: auto;
          overscroll-behavior: auto;
          pointer-events: auto;
        }
        #container {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          align-content: start;
          gap: 8px;
          padding: ${this._rowPadding || '0'};
          min-width: unset;
          overflow: visible;
          box-sizing: border-box;
          ${this._sortEnabled ? `
          /* Fixed tracks make a large tile exactly two small ones tall and give
             a row-spanning item an unambiguous height. Dense backfills the hole
             a large tile leaves beside it. */
          grid-auto-rows: var(--casora-tile-row-h-current, 66px);
          grid-auto-flow: row dense;
          /* Kachelabstand im Raster (der Look darf ihn setzen, Standard 8px). */
          gap: var(--casora-tile-row-gap-mobile, 8px);
          align-items: stretch;
          ` : `
          /* Outer row: weather, badges, headers, Now Playing all size to content. */
          grid-auto-rows: min-content;
          align-items: start;
          `}
        }
        .card-wrapper { flex: unset; width: auto; scroll-snap-align: none; will-change: auto; }
        /* Handy: die Reihe blättert nicht, sie ist ein Raster im Fluss – kein Rand. */
        #track { display: block; width: auto; min-width: 0; }
        #fade, #arrows, #dots, #more { display: none !important; }
        ${this._sortEnabled ? `
        /* Child combinator load-bearing - see the collapsed-spacer rule below. */
        #container > .card-wrapper[data-size="large"] { grid-row: span 2; }
        /* Passes the track height down for the card's own height:100%. */
        #container > .card-wrapper > * { display: block; height: 100%; }
        /* Bedingte Karte (conditional): HA legt die Kachel in ein inline-hui-card, dort
           griff height:100% nicht und die Kachel nahm ihre Eigenhöhe (Alarm-Kachel 4-9 px
           höher als die Spur, der Abstand darunter schrumpfte). Höhe bis zur Kachel durchreichen. */
        #container > .card-wrapper > hui-conditional-card > hui-card,
        #container > .card-wrapper > hui-conditional-card > hui-card > * { display: block; height: 100%; }
        /* And holds a pasted card to it. Safari leaks past overflow alone. */
        #container > .card-wrapper[data-raw="1"] {
          overflow: hidden;
          border-radius: var(--casora-tile-radius-phone, 26px);
          clip-path: inset(0 round var(--casora-tile-radius-phone, 26px));
        }
        /* That display beats the hidden attribute's UA display:none, so a card
           that has turned itself off still paints whenever its wrapper is open.
           Collapsing the wrapper is what normally keeps it off screen, and that
           is a JS pass with retries - it has a window. This closes it. */
        #container > .card-wrapper > *[hidden] { display: none; }
        ` : ''}
        .card-wrapper[data-fullwidth="1"] { grid-column: 1 / -1 !important; width: 100% !important; flex: none !important; }
        /* Leere Wiedergabe-Reihe: ein negativer Rand an ihr selbst verschob sie nur in ihrer
           Spur, der doppelte Zeilenabstand blieb (+8 px über dem nächsten Abschnitt). Darum den
           Nachfolger hochziehen (Hemma 2.2.0, MIT). */
        #container > .card-wrapper:has([data-casora-np]) + .card-wrapper {
          transition: margin-top 0.5s var(--casora-ease-enter, cubic-bezier(0.32, 0.72, 0, 1));
        }
        #container > .card-wrapper:has([data-casora-np-empty]) + .card-wrapper {
          margin-top: -8px;
        }
        #container > .card-wrapper[data-collapsed-spacer] {
          display: none;
        }
        .card-wrapper[data-off] { display: none !important; }
      }

      /* Landscape has enough width for a third column of entity cards. */
      @media (max-height: 500px) and (orientation: landscape), (max-height: 600px) and (orientation: landscape) and (hover: hover) {
        #container { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }

      /* Erstes Laden am Handy: verdeckt, bis Home aufgeräumt ist (_bootSetup). */
      :host([casora-boot]) #container > .card-wrapper[data-boot-veil] { visibility: hidden; }
      /* Die Punkte sitzen in der ersten Überschrift: dort nur deren Karte ausblenden. */
      :host([casora-boot]) #container > .card-wrapper[data-boot-veil]:not([data-boot-first]),
      :host([casora-boot]) #container > .card-wrapper[data-boot-first] > :not(.casora-boot-wait) { opacity: 0; }
      :host([casora-boot]) #container > .card-wrapper[data-boot-first] { position: relative; }
      #container > .card-wrapper > .casora-boot-wait {
        position: absolute; left: 0; right: 0; top: 30px; height: auto !important;
        display: flex; justify-content: center; gap: 7px;
        visibility: visible; pointer-events: none; opacity: 0;
        animation: casora-boot-in 0.4s ease 0.3s forwards;
      }
      :host(:not([casora-boot])) #container > .card-wrapper > .casora-boot-wait { display: none; }
      .casora-boot-wait i {
        width: 7px; height: 7px; border-radius: 50%;
        background: var(--primary-text-color, #fff);
        animation: casora-boot-dot 1.2s ease-in-out infinite;
      }
      .casora-boot-wait i:nth-child(2) { animation-delay: 0.15s; }
      .casora-boot-wait i:nth-child(3) { animation-delay: 0.3s; }
      @keyframes casora-boot-in { to { opacity: 1; } }
      @keyframes casora-boot-dot {
        0%, 80%, 100% { opacity: 0.18; transform: scale(0.8); }
        40% { opacity: 0.6; transform: scale(1); }
      }
      @media (prefers-reduced-motion: reduce) {
        .casora-boot-wait i { animation: none; opacity: 0.4; }
      }
    `;
  }
}

customElements.define('casora-smart-row', CasoraSmartRow);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'casora-smart-row',
  name: 'Casora Smart Row',
  description: 'Smart entity row — active cards slide to the front on desktop',
});
