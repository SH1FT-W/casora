// ── Warnings and pollen banner (owner, 08.12.2026) ────────────────────────────────────────────────────────────────
// One calm line when something is due: under the Home greeting (desktop), under the title of the phone's Home and
// as a small line on the screensaver. A tap opens the weather warning popup (casora_popup_weather_warning) with the
// full texts, validity and source. Nothing shows while nothing is due.
//
// Warning sources, found by the entity registry (hass.entities: platform, translation_key, device_id), not by name:
//   dwd_weather_warnings        level sensor current_warning_level (casoraWarnings.of; the advance sensor stays out)
//   nina                        binary_sensor translation_key warning. Since HA 2026.11 a slot carries only `id`; its
//                               texts sit in diagnostic sensors of the same device (headline, severity, sender,
//                               affected_areas, more_info_url, start, expires: slot n ↔ the n-th of each key) and in
//                               the response of nina.get_details (description, recommended_actions). Up to 2026.10
//                               the slot had them as attributes (casoraWarnings.of reads those).
//   wetter                      „Wetter & Warnungen“ slots (casoraWarnings.isSlot)
//   geosphere_austria_warnings  sensor active_warning_level: none|yellow|orange|red, attributes type/start/end
// NINA repeats DWD's weather warnings: same headline, or the same kind in an overlapping time, is one entry with
// both sources.
// Pollen (shown only for the types picked in Studio › Settings › Warnings and pollen, from „mittel“ up):
//   dwd_pollenflug              (HACS) one sensor per type and region, state 0–3 in half steps, state_tomorrow
//   polleninformation           (HACS) one sensor per allergen, numeric_state 0–4, tomorrow_numeric_state, allergen_slug
// Settings: casoraSettings('alerts') = { banner: false (only „off“ is stored), pollen: ['birch', …] }.
//   window.casoraAlerts.warnings(hass, ids?)  merged warnings, most severe first
//   window.casoraAlerts.pollen(hass, picked?) picked types at „mittel“ or more, strongest first
//   window.casoraAlerts.banner(hass, o)        the banner's HTML ('' = nothing due)
//   window.casoraAlerts.line(hass)             { text, hue } for the screensaver, or null
//   window.casoraAlerts.open()                 opens the popup
// Test: dev/unit/warnungen_banner.mjs.
(function () {
  if (window.casoraAlerts) return;
  var A = {};
  var str = function (v) { return v == null ? '' : String(v); };
  var tr = function (x) { return typeof window.casoraTr === 'function' ? window.casoraTr(x) : x; };
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var W = function () { return window.casoraWarnings || null; };
  var numSort = function (a, b) { return a.localeCompare(b, 'en', { numeric: true }); };
  var t = function (v) { var n = Date.parse(v || ''); return isFinite(n) ? n : NaN; };

  A.cfg = function () {
    var s = (typeof window.casoraSettings === 'function' && window.casoraSettings('alerts')) || {};
    return { banner: s.banner !== false, pollen: Array.isArray(s.pollen) ? s.pollen.filter(function (x) { return typeof x === 'string' && x; }) : [] };
  };

  // ── Warnings ─────────────────────────────────────────────────────────────────────────────────────────────────────
  var SEV = ['Minor', 'Moderate', 'Severe', 'Extreme'];
  var GEO_LEVEL = { yellow: 1, orange: 2, red: 3 };
  var GEO_KIND = { storm: 'Sturm', rain: 'Regen', snow: 'Schnee', black_ice: 'Glatteis', thunderstorm: 'Gewitter', heat: 'Hitze', cold: 'Kälte' };
  var NINA_KEYS = ['headline', 'severity', 'sender', 'affected_areas', 'more_info_url', 'sent', 'start', 'expires'];

  // The warning sources of the house: [{ id, kind: 'dwd'|'nina'|'wetter'|'geo' }], in a stable order.
  A.sources = function (hass) {
    var S = (hass && hass.states) || {}, E = (hass && hass.entities) || {}, WR = W(), out = [];
    Object.keys(S).sort(numSort).forEach(function (id) {
      var r = E[id], st = S[id];
      if (r && r.disabled_by) return;
      var p = r && r.platform, k = r && r.translation_key;
      if (id.indexOf('binary_sensor.') === 0) {
        if (p === 'nina' && k === 'warning') out.push({ id: id, kind: 'nina' });
        else if (WR && WR.isSlot(r)) out.push({ id: id, kind: 'wetter' });
      } else if (id.indexOf('sensor.') === 0) {
        if (p === 'geosphere_austria_warnings' && k === 'active_warning_level') out.push({ id: id, kind: 'geo' });
        else if (p === 'dwd_weather_warnings' ? k === 'current_warning_level'
          : !r && WR && WR.isLevelSensor(st, id) && !WR.isAdvance(st, id)) out.push({ id: id, kind: 'dwd' });
      }
    });
    return out;
  };

  // NINA since HA 2026.11: the texts of slot id from the diagnostic sensors of its device (slot n ↔ the n-th sensor of
  // each translation_key, numeric order of the entity ids), plus a get_details answer once it has arrived.
  var details = {};
  A._details = details;
  var ninaFields = function (hass, id) {
    var S = hass.states || {}, E = hass.entities || {}, r = E[id];
    var f = {};
    if (!r || !r.device_id) return f;
    var mates = Object.keys(E).filter(function (x) { var e = E[x]; return e && e.device_id === r.device_id && e.platform === 'nina'; });
    var slots = mates.filter(function (x) { return x.indexOf('binary_sensor.') === 0 && E[x].translation_key === 'warning'; }).sort(numSort);
    var n = slots.indexOf(id);
    if (n < 0) return f;
    NINA_KEYS.forEach(function (key) {
      var list = mates.filter(function (x) { return x.indexOf('sensor.') === 0 && E[x].translation_key === key; }).sort(numSort);
      var st = S[list[n]];
      if (st && !/^(unknown|unavailable)$/.test(st.state)) f[key] = st.state;
    });
    return f;
  };
  // Ask nina.get_details once per warning (the slot's `id` attribute changes with the warning).
  var asked = {};
  A.fetchNina = function (hass, id) {
    var st = hass && hass.states && hass.states[id], wid = st && st.attributes && st.attributes.id;
    if (!wid || !hass.callWS) return;
    var key = id + '|' + wid;
    if (asked[key]) return;
    asked[key] = true;
    hass.callWS({ type: 'call_service', domain: 'nina', service: 'get_details', target: { entity_id: id }, return_response: true })
      .then(function (res) {
        var d = res && res.response && (res.response[id] || res.response);
        if (d && typeof d === 'object') details[key] = d;
      }, function () { /* an older NINA without the action: the sensors are enough */ });
  };
  var ninaOf = function (hass, id) {
    var st = hass.states[id], a = (st && st.attributes) || {};
    if (!st || st.state !== 'on') return [];
    // Up to HA 2026.10 the slot had its texts as attributes, as „Wetter & Warnungen“ still does.
    if (a.headline || a.severity) return W() ? W().of(st, id) : [];
    var f = ninaFields(hass, id);
    var d = details[id + '|' + a.id] || {};
    var lv = W() ? W().level(String(d.severity || f.severity || '').replace(/^./, function (c) { return c.toUpperCase(); })) : 1;
    return [{ entity: id, level: lv, severity: SEV[lv - 1], headline: str(d.headline || f.headline), description: str(d.description),
      instruction: str(d.recommended_actions), event: '', start: d.start || f.start || d.sent || f.sent || null,
      end: d.expires || f.expires || null, updated: d.sent || f.sent || null, msgType: '', sender: str(d.sender || f.sender),
      region: str(d.affected_areas || f.affected_areas) }];
  };
  var geoOf = function (st, id) {
    var a = (st && st.attributes) || {}, lv = GEO_LEVEL[str(st && st.state)];
    if (!lv) return [];
    var ev = GEO_KIND[str(a.type)] || '';
    return [{ entity: id, level: lv, severity: SEV[lv - 1], headline: ev || 'Wetterwarnung', description: '', instruction: '',
      event: ev, start: a.start || null, end: a.end || null, updated: null, msgType: '' }];
  };
  var SOURCE = { dwd: 'DWD', nina: 'NINA', wetter: 'NINA', geo: 'GeoSphere Austria' };

  // Headline without the official lead-in, lower case, single spaces: „Amtliche WARNUNG vor FROST“ = „warnung vor frost“.
  var norm = function (s) { return str(s).toLowerCase().replace(/^amtliche\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); };
  var kindOf = function (w) { return W() ? norm(W().kind(w)) : norm(w.event || w.headline); };
  var overlap = function (a, b) {
    var a0 = t(a.start), a1 = t(a.end), b0 = t(b.start), b1 = t(b.end);
    if (!isFinite(a1) || !isFinite(b1)) return false;
    return (isFinite(a0) ? a0 : -Infinity) <= b1 && (isFinite(b0) ? b0 : -Infinity) <= a1;
  };
  // Two entries of different sources are one warning: the same headline (and, when both have times, overlapping),
  // or the same kind in an overlapping time. One source never merges with itself (two frosts of one sensor stay two).
  A.same = function (a, b) {
    var shared = a.sources.some(function (s) { return b.sources.indexOf(s) > -1; });
    if (shared) return false;
    var hl = norm(a.headline) && norm(a.headline) === norm(b.headline);
    var timed = isFinite(t(a.end)) && isFinite(t(b.end));
    if (hl) return !timed || overlap(a, b);
    return !!kindOf(a) && kindOf(a) === kindOf(b) && overlap(a, b);
  };
  // Merge the entries of all sources into one list, most severe first, then the earliest end.
  A.merge = function (list) {
    var out = [];
    (list || []).forEach(function (w) {
      var hit = out.find(function (x) { return A.same(x, w); });
      if (!hit) { out.push(Object.assign({}, w, { sources: w.sources.slice(), entities: [w.entity] })); return; }
      // The richer text wins (DWD's has the instruction), the higher level, the wider time.
      if (str(w.description).length > str(hit.description).length) ['headline', 'description', 'instruction', 'event'].forEach(function (k) { if (w[k]) hit[k] = w[k]; });
      if (w.level > hit.level) { hit.level = w.level; hit.severity = w.severity; }
      if (isFinite(t(w.start)) && (!isFinite(t(hit.start)) || t(w.start) < t(hit.start))) hit.start = w.start;
      if (isFinite(t(w.end)) && (!isFinite(t(hit.end)) || t(w.end) > t(hit.end))) hit.end = w.end;
      w.sources.forEach(function (s) { if (hit.sources.indexOf(s) < 0) hit.sources.push(s); });
      if (!hit.sender && w.sender) hit.sender = w.sender;
      hit.entities.push(w.entity);
    });
    // The weather service first, then NINA (which mostly passes it on).
    var ORDER = ['DWD', 'GeoSphere Austria', 'NINA'];
    out.forEach(function (w) { w.sources.sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); }); });
    return out.map(function (w, i) { return [w, i]; }).sort(function (x, y) {
      var e = function (w) { var n = t(w.end); return isFinite(n) ? n : Infinity; };
      return y[0].level - x[0].level || e(x[0]) - e(y[0]) || x[1] - y[1];
    }).map(function (p) { return p[0]; });
  };
  // All warnings of the house (or of the given ids), merged. Entries carry sources (['DWD', 'NINA']) and entities.
  A.warnings = function (hass, ids) {
    if (!hass || !hass.states) return [];
    var all = A.sources(hass), WR = W();
    var pick = Array.isArray(ids) && ids.length ? ids : null;
    var kinds = {};
    all.forEach(function (s) { kinds[s.id] = s.kind; });
    // Ids a tile picked by hand that are no source of their own (an old NINA prefix sensor, a template) read as before.
    var list = (pick || all.map(function (s) { return s.id; }));
    var raw = [];
    list.forEach(function (id) {
      var st = hass.states[id], kind = kinds[id];
      if (!st) return;
      var got = kind === 'nina' ? ninaOf(hass, id) : kind === 'geo' ? geoOf(st, id) : WR ? WR.of(st, id) : [];
      if (kind === 'nina' && got.length) A.fetchNina(hass, id);
      var src = SOURCE[kind] || (id.indexOf('binary_sensor.') === 0 ? 'NINA' : 'DWD');
      got.forEach(function (w) { raw.push(Object.assign({ sender: '', region: (WR && WR.region(st)) || '' }, w, { sources: [src] })); });
    });
    return A.merge(raw);
  };

  // ── Pollen ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // Type keys = the slug of polleninformation (English name); DWD's names map onto them.
  A.POLLEN = {
    hazel: 'Hasel', alder: 'Erle', ash: 'Esche', birch: 'Birke', grasses: 'Gräser', rye: 'Roggen', mugwort: 'Beifuß', ragweed: 'Ambrosia',
    oak: 'Eiche', beech: 'Buche', plane_tree: 'Platane', willow: 'Weide', linden: 'Linde', elm: 'Ulme', plantain: 'Wegerich',
    dock_sorrel: 'Ampfer', nettle_family: 'Brennnessel', olive: 'Olive', cypress_family: 'Zypresse', sweet_chestnut: 'Edelkastanie',
    tree_of_heaven: 'Götterbaum', fungal_spores: 'Pilzsporen',
  };
  // The eight DWD types first: the Studio offers these when no pollen sensor is there yet.
  A.POLLEN_DWD = ['hazel', 'alder', 'ash', 'birch', 'grasses', 'rye', 'mugwort', 'ragweed'];
  var DWD_NAME = { hasel: 'hazel', erle: 'alder', esche: 'ash', birke: 'birch', graeser: 'grasses', gräser: 'grasses', roggen: 'rye',
    beifuss: 'mugwort', beifuß: 'mugwort', ambrosia: 'ragweed' };
  A.TIER_WORD = ['keine', 'gering', 'mittel', 'stark'];
  // A pollen value on one scale: 0 none, 1 low, 2 moderate („mittel“), 3 high („stark“).
  //   DWD 0–3 in half steps: 2 „mittlere“ = 2, from 2.5 („mittlere bis hohe“) = 3, 1.5 („geringe bis mittlere“) = 1.
  //   polleninformation 0–4: 2 „mäßig“ = 2, 3 „hoch“ and 4 „sehr hoch“ = 3.
  A.tier = function (platform, v) {
    var n = parseFloat(v);
    if (!isFinite(n) || n <= 0) return 0;
    if (platform === 'polleninformation') return n >= 3 ? 3 : n >= 2 ? 2 : 1;
    return n >= 2.5 ? 3 : n >= 2 ? 2 : 1;
  };
  // The type of a pollen sensor, or null: polleninformation names it (allergen_slug), DWD's id and name carry the
  // German word („sensor.pollenflug_birke_124“, „Pollenflug Birke 124“).
  A.pollenType = function (hass, id) {
    var st = hass.states[id], r = (hass.entities || {})[id], a = (st && st.attributes) || {};
    if (!st || !r) return null;
    if (r.platform === 'polleninformation') {
      var slug = str(a.allergen_slug).toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');
      return slug || null;
    }
    if (r.platform !== 'dwd_pollenflug') return null;
    var words = (id + ' ' + str(a.friendly_name)).toLowerCase().split(/[^a-zäöüß]+/);
    for (var i = 0; i < words.length; i++) if (DWD_NAME[words[i]]) return DWD_NAME[words[i]];
    return null;
  };
  // Every pollen sensor: [{ type, name, tier, value, tomorrow, entity }], one per type (the strongest region).
  A.pollenAll = function (hass) {
    var S = (hass && hass.states) || {}, E = (hass && hass.entities) || {}, by = {};
    Object.keys(S).sort(numSort).forEach(function (id) {
      var r = E[id];
      if (id.indexOf('sensor.') !== 0 || !r || r.disabled_by || (r.platform !== 'dwd_pollenflug' && r.platform !== 'polleninformation')) return;
      var type = A.pollenType(hass, id);
      if (!type) return;
      var st = S[id], a = st.attributes || {}, pi = r.platform === 'polleninformation';
      var today = pi ? a.numeric_state : st.state, next = pi ? a.tomorrow_numeric_state : a.state_tomorrow;
      var x = { type: type, name: A.POLLEN[type] || str(a.name_en || type), tier: A.tier(r.platform, today), value: parseFloat(today) || 0,
        tomorrow: next == null ? null : A.tier(r.platform, next), entity: id };
      if (!by[type] || x.tier > by[type].tier) by[type] = x;
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  };
  // The picked types at „mittel“ or more, strongest first.
  A.pollen = function (hass, picked) {
    var want = Array.isArray(picked) ? picked : A.cfg().pollen;
    if (!want.length) return [];
    return A.pollenAll(hass).filter(function (p) { return want.indexOf(p.type) > -1 && p.tier >= 2; })
      .sort(function (a, b) { return b.tier - a.tier || b.value - a.value || want.indexOf(a.type) - want.indexOf(b.type); });
  };
  A.pollenText = function (list) {
    return list.map(function (p) { return tr(p.name) + ' ' + tr(A.TIER_WORD[p.tier]); }).join(' · ');
  };

  // ── Colours and words ────────────────────────────────────────────────────────────────────────────────────────────
  A.hue = function (level) { return window.casoraWarnHue ? window.casoraWarnHue(SEV[Math.max(1, Math.min(4, level)) - 1]) : 'var(--casora-color-orange, #FF9230)'; };
  A.pollenHue = function (tier) { return tier >= 3 ? 'var(--casora-color-orange, #FF9230)' : 'var(--casora-color-yellow, #FFCC00)'; };
  // „bis 18:00“, „bis morgen 06:00“, „bis Freitag 06:00“ in the Display zone; '' without an end or when it is over.
  A.until = function (hass, end, now) {
    var e = t(end), n = +(now || Date.now());
    if (!isFinite(e) || e <= n) return '';
    var hm = window.casoraHHMM ? window.casoraHHMM(end, hass) : '';
    if (!hm) return '';
    var days = window.casoraDayStart ? Math.round((window.casoraDayStart(e, hass) - window.casoraDayStart(n, hass)) / 86400000) : 0;
    var day = days === 0 ? '' : days === 1 ? tr('morgen') : window.casoraDayWord ? window.casoraDayWord(new Date(window.casoraDayStart(e, hass) + 43200000), {
      now: new Date(window.casoraDayStart(n, hass) + 43200000), tr: tr,
      weekday: function (d) { return d.toLocaleDateString(window.casoraLocale ? window.casoraLocale() : 'de-DE', { weekday: 'long', timeZone: window.casoraTimeZone ? window.casoraTimeZone(hass) : undefined }); },
    }) : '';
    // One piece for the translation (phrases: „^bis (.+)$“ → „until {1}“), the day already in the user's words.
    return tr('bis ' + [day, hm].filter(Boolean).join(' '));
  };
  // The banner's two parts: the most severe warning (+ how many more) and the pollen. null = nothing due.
  A.state = function (hass, now) {
    if (!hass || !hass.states || !A.cfg().banner) return null;
    var ws = A.warnings(hass), ps = A.pollen(hass);
    if (!ws.length && !ps.length) return null;
    var w = ws[0], warn = null;
    if (w) {
      var kind = tr(W() ? W().kind(w) : (w.event || w.headline || 'Wetterwarnung'));
      var until = A.until(hass, w.end, now);
      warn = { level: w.level, hue: A.hue(w.level), text: [kind, until, ws.length > 1 ? '+' + (ws.length - 1) + ' ' + tr('weitere') : ''].filter(Boolean).join(' · ') };
    }
    var pol = ps.length ? { tier: ps[0].tier, hue: A.pollenHue(ps[0].tier), text: A.pollenText(ps) } : null;
    return { warn: warn, pollen: pol, ids: ws.reduce(function (a, x) { return a.concat(x.entities); }, []) };
  };
  // One memo per states object and settings: the hero card asks three times per draw (field, its display, the name).
  var memo = { S: null, set: null, v: null, at: 0 };
  var stateOf = function (hass) {
    var set = window.CASORA_SETTINGS || null, now = Date.now();
    if (memo.S === hass.states && memo.set === set && memo.E === hass.entities && now - memo.at < 60000) return memo.v;
    memo = { S: hass.states, set: set, E: hass.entities, at: now, v: A.state(hass, now) };
    return memo.v;
  };

  // ── Banner ───────────────────────────────────────────────────────────────────────────────────────────────────────
  var ICON = { warn: 'mdi:alert', pollen: 'mdi:flower-pollen' };
  var pill = function (kind, part) {
    var ink = (window._casoraInkOn && window._casoraInkOn(part.hue)) || '#fff';
    return '<span class="casora-alerts-pill" style="display:inline-flex;align-items:center;gap:8px;min-width:0;max-width:100%;box-sizing:border-box;'
      + 'padding:5px 14px 5px 5px;border-radius:999px;background:color-mix(in srgb, ' + part.hue + ' 18%, var(--casora-entity-background, rgba(255,255,255,0.72)));'
      + '-webkit-backdrop-filter:var(--casora-entity-backdrop, none);backdrop-filter:var(--casora-entity-backdrop, none);'
      + 'box-shadow:inset 0 0 0 1px color-mix(in srgb, ' + part.hue + ' 30%, transparent);">'
      + '<span style="flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:' + part.hue + ';">'
      + '<ha-icon icon="' + ICON[kind] + '" style="--mdc-icon-size:15px;width:15px;height:15px;display:flex;color:' + ink + ';"></ha-icon></span>'
      + '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(part.text) + '</span></span>';
  };
  // o.place: 'home' (under the desktop greeting) or 'phone'. The texts are translated here (data-no-i18n).
  // What the cards drew last (A.banner) or were last asked to draw (A.recheck).
  var shown = '';
  A.banner = function (hass, o) {
    if (!hass) return '';
    var s = stateOf(hass);
    shown = sigOf(s);
    if (!s) return '';
    var parts = [];
    if (s.warn) parts.push(pill('warn', s.warn));
    if (s.pollen) parts.push(pill('pollen', s.pollen));
    var label = [s.warn && s.warn.text, s.pollen && s.pollen.text].filter(Boolean).join(' · ');
    var phone = o && o.place === 'phone';
    return '<div data-casora-alerts data-no-i18n role="button" tabindex="0" aria-label="' + esc(tr('Warnungen') + ': ' + label) + '"'
      // On the phone the title leaves room for the weather on the right; the line below it takes the full width.
      + ' style="display:flex;flex-wrap:wrap;gap:8px;margin-top:' + (phone ? '10px;width:calc(100vw - 2 * var(--casora-rail-left, 16px));max-width:none' : '12px;max-width:100%')
      + ';cursor:pointer;pointer-events:auto;'
      + 'font-size:var(--casora-fs-row, 15px);font-weight:600;letter-spacing:0;line-height:1.2;white-space:nowrap;text-align:left;'
      + 'color:var(--casora-entity-name, var(--primary-text-color));-webkit-tap-highlight-color:transparent;">' + parts.join('') + '</div>';
  };
  // The screensaver's small line: the warning, else the pollen.
  A.line = function (hass) {
    if (!hass || !hass.states) return null;
    var s = stateOf(hass);
    if (!s) return null;
    var p = s.warn || s.pollen;
    return { text: [s.warn && s.warn.text, s.pollen && s.pollen.text].filter(Boolean).join(' · '), hue: p.hue };
  };

  // ── Open ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  A.open = function () {
    var ha = document.querySelector('home-assistant'), hass = ha && ha.hass;
    var open = window._casoraNotifyOpenViaCard;
    if (!hass || !open) return false;
    var s = A.state(hass) || { ids: [] };
    var ids = s.ids.filter(function (x, i, a) { return a.indexOf(x) === i; });
    var cfg = { type: 'custom:button-card', template: 'casora_popup_weather_warning', variables: { sensors: ids, casora_alerts: true }, _title: 'Warnungen' };
    if (ids[0]) cfg.entity = ids[0];
    open(ids[0] || null, function () {}, cfg, true, true);
    return true;
  };
  var from = function (e) {
    var path = (e.composedPath && e.composedPath()) || [];
    for (var i = 0; i < path.length; i++) if (path[i] && path[i].hasAttribute && path[i].hasAttribute('data-casora-alerts')) return path[i];
    return null;
  };
  var last = 0;
  var go = function (e) {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    if (!from(e)) return;
    e.preventDefault(); e.stopPropagation();
    if (Date.now() - last < 600) return;
    last = Date.now();
    if (window.casoraHaptic) window.casoraHaptic('light');
    A.open();
  };
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('click', go, true);
    window.addEventListener('keydown', go, true);
    // Touch: the card's action handler swallows the click after a tap on the phone (as 38-search.js).
    var tap0 = null;
    window.addEventListener('touchstart', function (e) {
      var p = e.touches && e.touches[0];
      tap0 = p && e.touches.length === 1 && from(e) ? { x: p.clientX, y: p.clientY } : null;
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', function (e) {
      var p = e.touches && e.touches[0];
      if (tap0 && p && (Math.abs(p.clientX - tap0.x) > 10 || Math.abs(p.clientY - tap0.y) > 10)) tap0 = null;
    }, { capture: true, passive: true });
    window.addEventListener('touchend', function (e) {
      if (!tap0 || !from(e)) { tap0 = null; return; }
      tap0 = null;
      go(e);
    }, true);
  }

  // button-card draws a card again only when an entity named in its config changes; the banner's sources are found
  // at run time, so the phone header (and the hero) would keep an old line. A light check every 10 s: when what
  // the banner says changed, the cards that show it are drawn again (a settings change redraws all cards anyway).
  var sigOf = function (s) { return s ? JSON.stringify([s.warn && s.warn.text, s.warn && s.warn.hue, s.pollen && s.pollen.text, s.ids]) : ''; };
  A.sig = function (hass) { return sigOf(hass ? A.state(hass, Date.now()) : null); };
  var shows = function (el) {
    var c = el && el._config;
    if (!c) return false;
    var parts = [c.name].concat(Object.keys(c.custom_fields || {}).map(function (k) { return c.custom_fields[k]; }));
    return parts.some(function (t) { return typeof t === 'string' && t.indexOf('casoraAlerts') !== -1; });
  };
  A.recheck = function () {
    var ha = typeof document !== 'undefined' && document.querySelector && document.querySelector('home-assistant');
    var hass = ha && ha.hass;
    if (!hass || (typeof document.hidden === 'boolean' && document.hidden)) return;
    var sig;
    try { sig = A.sig(hass); } catch (e) { return; }
    if (sig === shown) return;
    shown = sig;
    memo = { S: null };
    if (typeof window.casoraKickAll === 'function') window.casoraKickAll('alerts', shows);
  };
  if (typeof window.setInterval === 'function' && typeof document !== 'undefined') {
    window.setInterval(A.recheck, 10000);
  }

  window.casoraAlerts = A;
})();
