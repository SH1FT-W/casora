// Studio → Settings: sections for the whole home (27.09.2026; since 30.09.2026
// in the Settings page of casora-panel-settings.js instead of a page of its own)
//
// Settings that apply to the whole home rather than one dashboard: waste,
// calendar, bell, hidden scenes, door/window groups, Now Playing,
// eBike, default room. Stored in the integration (casora/settings/*), read
// by the dashboards as window.CASORA_SETTINGS. Without stored values the page
// /config/www/casora/einstellungen.js (the earlier way) takes over.
(function () {
  const CSS = ".frow.casora-prow{flex-wrap:wrap;row-gap:8px}"
    + ".frow.casora-prow .rtext{flex:1 1 100%;min-width:0}"
    + ".casora-pctl{display:flex;gap:8px;flex:1 1 100%;min-width:0;align-items:center;flex-wrap:wrap}"
    + ".casora-pctl>.combo{flex:1 1 260px;min-width:0;width:auto;max-width:none}"
    // Base width 100 instead of 160: on the phone (337 px row) short field + field + ✕ fit in one row –
    // before, the ✕ slipped alone into a row of its own below (zone wording, bell).
    + ".casora-pctl>input.fin{flex:1 1 100px;min-width:0;text-align:left;padding:7px 12px;border-radius:var(--r-m);height:var(--k-h, 38px);box-sizing:border-box;"
    + "background:var(--field, var(--casora-studio-field, rgba(118,118,128,.18)));border:none;color:inherit;font:inherit}"
    + ".casora-pctl>input.fin.casora-short{flex:0 1 130px}"
    + ".casora-pctl>input[type=color]{flex:0 0 38px;width:38px;height:32px;padding:0;border:none;border-radius:var(--r-s);background:none;cursor:pointer}"
    // Remove as in the builder: ✕ without a surface, red only on hover; 32 px, 44 px on the phone.
    + ".casora-x{flex:0 0 auto;width:var(--k-hit, 32px);height:var(--k-hit, 32px);border-radius:50%;border:none;cursor:pointer;"
    + "background:transparent;color:var(--ink-3);display:grid;place-items:center;padding:0}"
    + ".casora-x svg{width:14px;height:14px}"
    + ".casora-pagain{flex:0 0 auto;min-height:var(--k-hit, 32px);padding:0 12px;border:none;border-radius:calc(var(--k-hit, 32px) / 2);cursor:pointer;background:var(--casora-studio-field, rgba(255,255,255,.14));color:inherit;font:inherit;font-weight:600}"
    + ".casora-x:is(:hover,:focus-visible){background:color-mix(in srgb, var(--casora-studio-danger, #d70015) 13%, transparent);color:var(--casora-studio-danger, #d70015)}"
    // Fields stand out from the card (on the phone --field is as light as the card).
    + ".frow.casora-prow .casora-pctl .combo>input,.frow.casora-prow .casora-pctl>input.fin{background:var(--casora-studio-field, var(--field));"
    + "border:0;border-radius:var(--r-m);height:var(--k-h, 38px);box-sizing:border-box;color:var(--ink);font-size:var(--t-callout)}"
    + ".frow.casora-prow .casora-pctl>input.fin{padding:0 12px}"
    + ".frow.casora-prow .casora-pctl .combo.hasface:not(.typing)>input{color:transparent}"
    + ".casora-pctl input[type=checkbox]{accent-color:var(--accent)}"
    + ".casora-chips{display:flex;flex-wrap:wrap;gap:6px}"
    // Room climate (#202): short number fields with their words („bis“, „unter“) in one line.
    + ".casora-pctl>input.fin.casora-pnum{flex:0 0 64px;width:64px;text-align:center;padding:0 6px}"
    + ".casora-pword{flex:0 0 auto;font-size:var(--t-foot);color:var(--ink-2)}"
    + ".casora-chip{border:none;border-radius:999px;padding:6px 11px;cursor:pointer;font:500 var(--t-foot) var(--casora-font-studio, system-ui);"
    + "background:var(--casora-studio-chip-hi, rgba(118,118,128,.24));color:inherit}"
    + ".casora-chip.on{background:var(--casora-studio-done, #0a84ff);color:#fff}"
    // Calendar color: the same color button as for scenes (just the dot, menu with the Casora colors).
    + ".casora-pctl>.scpick{gap:0;margin-right:0;flex:0 0 auto}"
    + ".casora-pctl>.scpick .scval{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}"
    + ".casora-pctl>.scpick .swatch{width:16px;height:16px;flex-basis:16px}"
    // Own bin types: the icon button has a field's ground, so the bin on it does not read as a second delete button.
    + ".casora-pctl>.scpick.casora-binicon{width:44px;padding:0;justify-content:center;border-radius:var(--r-m);height:var(--k-h, 38px);background:var(--field)}"
    + ".frow .casora-pwarn{flex:0 0 100%;font-size:var(--t-foot);color:var(--casora-popup-ui-warn, #FF9F0A)}"
    + ".casora-tog{display:flex;align-items:center;gap:6px;font-size:var(--t-foot);opacity:.85;white-space:nowrap}"
    // Switches instead of browser checkboxes – as everywhere else in the Studio.
    + ".casora-tog{gap:8px}"
    + ".casora-tog input[type=checkbox]{-webkit-appearance:none;appearance:none;position:relative;flex:none;width:36px;height:22px;margin:0;"
    + "border-radius:11px;background:var(--sw-off, rgba(120,120,128,.24));cursor:pointer;transition:background .2s}"
    + ".casora-tog input[type=checkbox]::before{content:'';position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;"
    + "background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}"
    + ".casora-tog input[type=checkbox]:checked{background:var(--sw-on, #34c759)}"
    + ".casora-tog input[type=checkbox]:checked::before{transform:translateX(14px)}"
    + ".casora-tog input[type=checkbox]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}"
    // Phone: the 36×22 switch and its text get a 44 px tap height (the label toggles it); the look stays.
    + ":host(.phone) .casora-tog{position:relative}"
    + ":host(.phone) .casora-tog::before{content:'';position:absolute;left:-4px;right:-4px;top:50%;height:44px;transform:translateY(-50%)}"
    // Calendar: name, color, switch and ✕ in one line (the ✕ used to wrap into a line of its own on the phone).
    + ".frow.casora-calrow .casora-pctl>input.fin.casora-short{flex:1 1 72px}"
    + ".frow.casora-calrow .casora-pctl>.casora-x{margin-left:auto}"
    + ".fgroup.casora-pfocus .flist{box-shadow:0 0 0 2px var(--casora-studio-done, #0a84ff);transition:box-shadow .3s}"
    // "Advanced" has one look everywhere (u03-08, owner 26.11.2026): like the settings page's disclosure row (.cn-adv) –
    // the word bold in text colour, " ›" after it, " ⌄" when open; no chevron on the right.
    + ".frow.casora-pmore .rtext b{color:var(--ink);font-size:var(--t-body);font-weight:650}"
    + ".frow.casora-pmore .rtext b::after{content:' ›';color:var(--ink-2)}"
    + ".frow.casora-pmore.open .rtext b::after{content:' ⌄'}"
    + ".frow.casora-pmore .rchev{display:none}"
    // Light: blue in the darker Apple tone so text stays ≥ 4.5:1.
    + ":host(.is-light) .casora-chip{background:var(--casora-studio-chip, rgba(118,118,128,.12))}:host(.is-light) .casora-chip.on{background:var(--casora-studio-link, #0071e3)}"
    + ":host(.is-light) .fgroup.casora-pfocus .flist{box-shadow:0 0 0 2px var(--casora-studio-link, #0071e3)}";

  const clone = (x) => JSON.parse(JSON.stringify(x || {}));
  // New calendars: Casora blue as in the color menu (formerly fixed #0A84FF, which stays readable).
  const CAL_DEFAULT = "var(--casora-color-blue, #0088FF)";
  const BIN_ICON = "mdi:trash-can-outline";
  const BIN_DEFAULT = "var(--casora-color-orange, #FF9230)";
  const ICONS = ["", "tv", "apple_tv", "homepod", "playstation", "speaker"];
  // #202: room types of the room climate (keys of casoraComfortTable, 01-basis.js) and its fields.
  const TYPE_LABELS = { wohnen: "Living", schlafen: "Sleeping", bad: "Bath", kueche: "Kitchen", nebenraum: "Hallway and utility",
    keller: "Cellar and storage", aussen: "Outdoor and unheated", standard: "Standard" };
  const FIELD_LABELS = { temp_ideal_min: "Ideal from", temp_ideal_max: "Ideal to", temp_low: "Warning below", temp_high: "Warning above",
    hum_ideal_min: "Ideal from", hum_ideal_max: "Ideal to", hum_low: "Warning below", hum_high: "Warning above" };
  const ICON_LABELS = { "": "Icon: Automatic", tv: "TV", apple_tv: "Apple TV", homepod: "HomePod",
    playstation: "PlayStation", speaker: "Speaker" };

  // Bring everything into a fixed shape so the UI does not have to check every time.
  function normalize(src) {
    const s = clone(src);
    const w = s.waste = s.waste || {};
    w.sensors = w.sensors || {};
    w.duty_months = Array.isArray(w.duty_months) ? w.duty_months : [];
    s.calendars = Array.isArray(s.calendars) ? s.calendars : [];
    s.calendar_options = s.calendar_options && typeof s.calendar_options === "object" ? s.calendar_options : {};
    s.bin_types = s.bin_types && typeof s.bin_types === "object" ? s.bin_types : {};
    const n = s.notify = s.notify || {};
    n.zone_phrases = n.zone_phrases || {};
    n.battery_exclude = Array.isArray(n.battery_exclude) ? n.battery_exclude : [];
    n.contact_merged = n.contact_merged || {};
    n.appliance_care = Array.isArray(n.appliance_care) ? n.appliance_care : [];
    s.scenes = s.scenes || {};
    s.scenes.exclude = Array.isArray(s.scenes.exclude) ? s.scenes.exclude : [];
    s.contacts = s.contacts || {};
    s.contacts.groups = Array.isArray(s.contacts.groups) ? s.contacts.groups : [];
    s.contacts.hidden = Array.isArray(s.contacts.hidden) ? s.contacts.hidden : [];
    s.contacts.away_only = Array.isArray(s.contacts.away_only) ? s.contacts.away_only : [];
    s.contacts.names = s.contacts.names && typeof s.contacts.names === "object" ? s.contacts.names : {};
    s.security = s.security && typeof s.security === "object" ? s.security : {};
    s.security.covers = Array.isArray(s.security.covers) ? s.security.covers : [];
    s.security.detectors_exclude = Array.isArray(s.security.detectors_exclude) ? s.security.detectors_exclude : [];
    s.media = s.media || {};
    s.media.players = s.media.players || {};
    s.media.hidden = Array.isArray(s.media.hidden) ? s.media.hidden : [];
    s.cameras = Array.isArray(s.cameras) ? s.cameras : [];
    s.ebike = s.ebike || {};
    s.basis = s.basis || {};
    // #202: room types and changed recommended values (climate.rooms: name → type, climate.types: type → fields).
    const c = s.climate = s.climate && typeof s.climate === "object" ? s.climate : {};
    c.rooms = c.rooms && typeof c.rooms === "object" ? c.rooms : {};
    c.types = c.types && typeof c.types === "object" ? c.types : {};
    // Warnings and pollen banner (55-alerts.js): banner false = off, pollen = picked types.
    const al = s.alerts = s.alerts && typeof s.alerts === "object" ? s.alerts : {};
    al.pollen = Array.isArray(al.pollen) ? al.pollen : [];
    return s;
  }

  // Drop empty entries – only what is really set gets stored.
  function prune(x) {
    if (Array.isArray(x)) return x.map(prune).filter((v) => v !== undefined);
    if (x && typeof x === "object") {
      const out = {};
      Object.keys(x).forEach((k) => {
        if (k === "") return;
        const v = prune(x[k]);
        // Own bin types: an entry without a word is dropped from what is stored, not from the draft.
        if (k === "bin_types" && v && Array.isArray(v.list)) v.list = v.list.filter((e) => e && e.words && e.words.length);
        if (v !== undefined) out[k] = v;
      });
      return Object.keys(out).length ? out : undefined;
    }
    return x === "" || x === null || x === undefined ? undefined : x;
  }

  async function fileSettings() {
    const before = window.CASORA_SETTINGS;
    try {
      window.CASORA_SETTINGS = undefined;
      await import("/casora_assets/einstellungen.js?t=" + Date.now());
      return window.CASORA_SETTINGS || null;
    } catch (e) {
      return null;
    } finally {
      window.CASORA_SETTINGS = before;
    }
  }

  // Players the Casora dashboards show: media_player_1…10 of the room cards and of the
  // phone playback (Studio "Now Playing"; same source as _casoraNPSources).
  async function dashboardPlayers(hass) {
    const ids = [];
    let list = [];
    try { list = await hass.callWS({ type: "lovelace/dashboards/list" }); } catch (e) { return ids; }
    // The integration reads the players from the configurations it has in memory (casora/dashboards/kinds);
    // only without that answer each whole configuration is fetched here.
    let kinds = null;
    try { kinds = (await hass.callWS({ type: "casora/dashboards/kinds" })).dashboards || null; } catch (e) { /* older integration */ }
    for (const d of list) {
      if (!/^casora/.test(d.url_path || "") && d.mode !== "storage") continue;
      const k = kinds && kinds[d.url_path];
      if (k) {
        (k.players || []).forEach((v) => { if (hass.states[v] && !ids.includes(v)) ids.push(v); });
        continue;
      }
      let cfg;
      try { cfg = await hass.callWS({ type: "lovelace/config", url_path: d.url_path }); } catch (e) { continue; }
      if (!/"casora_(room|mobile_now_playing)"/.test(JSON.stringify(cfg.views || []))) continue;
      (function walk(o) {
        if (!o || typeof o !== "object") return;
        if (Array.isArray(o)) { o.forEach(walk); return; }
        const tpl = [].concat(o.template || []);
        if (o.variables && tpl.some((x) => /^casora_(room|mobile_now_playing|now_playing)$/.test(x))) {
          for (let i = 1; i <= 10; i++) {
            const v = o.variables["media_player_" + i];
            // Only existing players (not Hemma examples like media_player.YOUR_ENTITY).
            if (typeof v === "string" && /^media_player\./.test(v) && hass.states[v] && !ids.includes(v)) ids.push(v);
          }
        }
        Object.keys(o).forEach((k) => { if (k !== "button_card_templates") walk(o[k]); });
      })(cfg.views || []);
    }
    return ids.sort((a, b) => {
      const n = (x) => String(((hass.states[x] || {}).attributes || {}).friendly_name || x).toLowerCase();
      return n(a).localeCompare(n(b));
    });
  }

  // For the Settings page (casora-panel-settings.js): loading and saving stay the same.
  window.casoraPersonal = { normalize, prune, fileSettings, CSS };

  customElements.whenDefined("casora-panel").then(() => {
    const P = customElements.get("casora-panel").prototype;
    if (P._casoraPersonal) return;

    // The sections of the settings (casora-panel-settings.js): waste, calendar, doors
    // and windows, scenes, Now Playing, devices, bell, default room, Hemma search.
    // S is the draft (normalize), keys the sections of this subpage, render rebuilds.
    P._casoraPersonalGroups = function (host, S, keys, render) {
      const self = this;
      const hass = this._hass;
      const want = (k) => keys.includes(k);
      const tr = (x) => (window.casoraI18n ? window.casoraI18n.t(x) : x);
      const group = (key, opts) => {
        const list = self._flowGroup(host, opts);
        list.parentElement.dataset.pkey = key;
        return list;
      };
      let g;
      if (!this.shadowRoot.getElementById("casora-personal-css")) {
        const st = document.createElement("style");
        st.id = "casora-personal-css";
        st.textContent = CSS;
        this.shadowRoot.appendChild(st);
      }

      // ── Building blocks ────────────────────────────────────────────────────
      // cls: device_class filter as in the panel (_entityList), list or {domain: [...]}.
      const ent = (value, domains, onChange, ph, cls, opts) => self._combo(value || "", self._entityList(domains, cls),
        ph || (self._pickHint ? self._pickHint(domains) : ""), onChange, opts).wrap;
      // A field with one slot has no row to delete: its × empties it (#501).
      const CLEAR = { clearable: true };
      const txt = (value, ph, onChange, short) => {
        const i = document.createElement("input");
        i.className = "fin" + (short ? " casora-short" : "");
        i.value = value || "";
        i.spellcheck = false;
        if (ph) i.placeholder = window.casoraI18n ? window.casoraI18n.t(ph) : ph;
        i.setAttribute("data-no-i18n", "");
        i.oninput = () => onChange(i.value);
        return i;
      };
      const pick = (value, options, labels, onChange) => self._combo(value || "", options, "", onChange,
        { fixed: true, labels }).wrap;
      const del = (onTap) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "casora-x";
        b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>';
        b.title = "Remove";
        b.setAttribute("aria-label", "Remove");
        b.onclick = () => { onTap(); render(); };
        return b;
      };
      const row = (list, title, controls, sub) => {
        const r = self._flowRow(list, { title, sub });
        r.row.classList.add("casora-prow");
        const c = document.createElement("div");
        c.className = "casora-pctl";
        controls.filter(Boolean).forEach((x) => c.appendChild(x));
        r.row.appendChild(c);
        return r.row;
      };
      const addRow = (list, label, onTap) => self._flowRow(list, {
        icon: "plus", tint: I().FLOW_TINT.teal, title: label, onTap: () => { onTap(); render(); } });
      const I = () => window.__casoraPanelInternals || { FLOW_TINT: {} };
      const mapRows = (obj) => Object.keys(obj).map((k) => [k, obj[k]]);
      const setMap = (obj, oldKey, newKey, value) => {
        if (oldKey !== newKey) delete obj[oldKey];
        obj[newKey] = value;
      };

      // Advanced items behind "More options": closed while nothing is set there;
      // once expanded or collapsed it stays so until the Studio reloads.
      // what: own label per section – two identical "More options …" on one page confuse.
      const more = (list, key, isSet, build, what) => {
        const st = self._casoraPMore = self._casoraPMore || {};
        const open = st[key] !== undefined ? st[key] : !!isSet;
        // Header ("Advanced") first, the content expands below it.
        const r = self._flowRow(list, { title: open ? what[1] : what[0], chevron: true,
          onTap: () => { st[key] = !open; render(); } });
        r.row.classList.add("casora-pmore");
        r.row.classList.toggle("open", open);
        r.row.setAttribute("aria-expanded", open ? "true" : "false");
        if (open) build();
      };

      // Color button as for scenes (casora-panel.js, scene colors): dot, menu with the
      // Casora colors (in Weich e.g. "Dark red"). Stored as there:
      // var(--casora-color-…, #hex); older hex values stay readable and show as
      // "Custom color" until a Casora color is picked.
      const colorPick = (value, onChange) => {
        const P = I();
        const ACC = P.CASORA_ACCENTS || [];
        const tr = (x) => (window.casoraI18n ? window.casoraI18n.t(x) : x);
        const css = (v) => (P.swatchCss ? P.swatchCss(v) : v);
        const known = (v) => ACC.find((a) => a.id === v);
        const name = (v) => { const a = known(v); return a ? (P.accentLabel ? P.accentLabel(a) : a.label) : "Custom color"; };
        let cur = value || "";
        const b = document.createElement("button");
        b.type = "button";
        b.className = "scpick";
        b.setAttribute("data-no-i18n", "");
        const val = document.createElement("span");
        val.className = "scval";
        const sw = document.createElement("span");
        sw.className = "swatch";
        const paint = () => {
          sw.style.background = css(cur) || "transparent";
          val.textContent = tr(name(cur));
          b.setAttribute("aria-label", tr("Color") + ": " + tr(name(cur)));
        };
        paint();
        b.appendChild(val);
        b.appendChild(sw);
        b.onclick = () => {
          const items = [];
          if (cur && !known(cur)) items.push({ id: cur, label: "Custom color", swatch: css(cur), checked: true });
          (P.accentsShown ? P.accentsShown(cur) : ACC).forEach((a) => items.push({ id: a.id, label: name(a.id), swatch: css(a.id), checked: cur === a.id }));
          if (!items.length || typeof self._menuAt !== "function") return;
          self._menuAt(b, items, (id) => {
            if (!id || id === cur) return;
            cur = id;
            onChange(id);
            paint();
            if (typeof self._csBar === "function") self._csBar();
          });
        };
        return b;
      };
      // A switch row like on every other settings page: the title says what „on“ does, the switch sits on the right
      // (Prüfrunde u04-09: these rows had a checkbox with a word behind it on the left, and „Leave out“ on meant off).
      // _boolSwitch reports its default (false here) as undefined; the rows store plain true/false, so pass !!v.
      const swRow = (list, title, on, onChange, sub) => {
        const r = self._flowRow(list, { title, sub });
        if (typeof self._boolSwitch === "function") r.row.appendChild(self._boolSwitch(on, false, (v) => onChange(!!v), window.casoraI18n ? window.casoraI18n.t(title) : title));
        return r.row;
      };

      if (want("waste")) {
        // Waste
        g = group("waste", { header: "Waste collection",
          footer: "Without bins here, Casora uses every Waste Collection Schedule sensor." });
        // Heading only above the first row – not "Bin" in front of every bin.
        // A bin without a name was dropped on save (prune, issue #27): picking a sensor fills in its
        // name as the picker shows it, without the device in front (the place, the integration name).
        // Picking another sensor replaces a filled-in name, not a typed one; an emptied name field
        // gets the filled-in name back instead of dropping the bin.
        const binName = (v) => {
          if (!v) return "";
          const m = typeof self._entMeta === "function" ? self._entMeta(v) : null;
          return String((m && m.short) || self._prettyEntity(v) || v).replace(/^waste collection schedule\s+/i, "").trim();
        };
        mapRows(S.waste.sensors).forEach(([id, label], i) => {
          row(g, i ? "" : "Bin", [
            ent(id, ["sensor"], (v) => {
              const cur = S.waste.sensors[id];
              setMap(S.waste.sensors, id, v, cur && cur !== binName(id) ? cur : binName(v));
              render();
            }),
            txt(label, "Name", (v) => { S.waste.sensors[id] = v.trim() ? v : binName(id); }, true),
            del(() => { delete S.waste.sensors[id]; }),
          ], i ? undefined : "The waste sensor and the name the tile and the bell show.");
        });
        addRow(g, "Add bin", () => { S.waste.sensors[""] = ""; });
        row(g, "Waste calendar", [ent(S.waste.calendar, ["calendar"], (v) => { S.waste.calendar = v; }, null, null, CLEAR)],
          "More dates in the popup");
        // Own bin types: only the user's entries; the list starts empty. Entries without a word are dropped on save.
        const bins = Array.isArray(S.bin_types.list) ? S.bin_types.list : [];
        // The label sits on the first entry row; with no entries, a bare label row gives the Add button below one.
        if (!bins.length) row(g, "Bin types", []);
        bins.forEach((e, i) => {
          const icon = document.createElement("button");
          icon.type = "button";
          icon.className = "scpick casora-binicon";
          icon.setAttribute("data-no-i18n", "");
          const ic = document.createElement("ha-icon");
          ic.setAttribute("icon", e.icon || BIN_ICON);
          icon.appendChild(ic);
          icon.setAttribute("aria-label", tr("Icon") + ": " + (e.icon || BIN_ICON));
          icon.onclick = async () => self._iconSheet(null, (await self._mdiList()) || [], { title: "Icon",
            current: e.icon || "", onPick: (n) => { e.icon = n; render(); } });
          row(g, i ? "" : "Bin types", [
            txt((e.words || []).join(", "), "Words, comma-separated", (v) => {
              e.words = v.split(",").map((w) => w.trim()).filter(Boolean); }, true),
            colorPick(e.color || BIN_DEFAULT, (v) => { e.color = v; }), icon,
            del(() => { bins.splice(i, 1); }),
          ]).classList.add("casora-calrow");
        });
        addRow(g, "Add", () => { (S.bin_types.list = bins).push({ words: [], color: BIN_DEFAULT }); });
        // Month calendar in the waste popup (03.10.2026), on by default since 20.10.2026; only "off" is stored (false).
        const calSw = self._flowRow(g, { title: "Calendar in the waste popup", sub: "Month with the pickup days in the bin colors" });
        if (typeof self._boolSwitch === "function") {
          calSw.row.appendChild(self._boolSwitch(S.waste.calendar_popup !== false, true, (v) => {
            if (v === false) S.waste.calendar_popup = false; else delete S.waste.calendar_popup;
          }, window.casoraI18n ? window.casoraI18n.t("Calendar in the waste popup") : "Calendar in the waste popup"));
        }
        const chips = document.createElement("div");
        chips.className = "casora-chips";
        // A „your turn“ sensor decides alone (finder): the months are greyed out meanwhile (Prüfrunde u08-05).
        const bySensor = !!S.waste.duty_entity;
        if (bySensor) chips.style.opacity = "0.45";
        const fmt = new Intl.DateTimeFormat((hass.locale && hass.locale.language) || hass.language || "en", { month: "short", timeZone: "UTC" });   // month names only
        for (let m = 1; m <= 12; m++) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "casora-chip" + (S.waste.duty_months.includes(m) ? " on" : "");
          b.textContent = fmt.format(new Date(Date.UTC(2026, m - 1, 1)));
          b.setAttribute("data-no-i18n", "");
          b.disabled = bySensor;
          b.onclick = () => {
            const i = S.waste.duty_months.indexOf(m);
            if (i >= 0) S.waste.duty_months.splice(i, 1); else S.waste.duty_months.push(m);
            S.waste.duty_months.sort((a, c) => a - c);
            b.classList.toggle("on");
          };
          chips.appendChild(b);
        }
        // "Your turn" (service months), sensor and reminder are not for everyone: under "Advanced",
        // closed by default (even when something is set there).
        more(g, "waste", false, () => {
          row(g, "Your turn in", [chips], bySensor ? "The sensor decides" : "Months you put the bins out");
          row(g, "Your turn sensor", [ent(S.waste.duty_entity, ["sensor", "binary_sensor", "input_boolean"],
            (v) => { S.waste.duty_entity = v; render(); }, null, null, CLEAR)], "Instead of fixed months");
          // No "Reminder automation" row: the popup's "Push the evening before" switch is gone (popup v3 is clean).
        }, ["Advanced", "Advanced"]);
      }

      if (want("alerts")) {
        // Warnings and pollen banner (owner, 08.12.2026; scripts/local/55-alerts.js): on unless switched off (only
        // „off“ is stored), pollen only for the types picked here, none picked = no pollen.
        const AL = window.casoraAlerts;
        if (!AL) {
          // The module lives with the dashboards: load it (and the dashboard words for the pollen names) once.
          if (!self._casoraAlertsLoad) {
            const imp = window.casoraImportScript || ((p) => import("/casora_scripts/" + p));
            self._casoraAlertsLoad = Promise.all([window.casoraTr ? null : imp("casora-i18n.js").catch(() => {})])
              .then(() => imp("local/55-alerts.js")).then(() => render(), () => { self._casoraAlertsLoad = null; });
          }
        }
        const found = AL ? AL.pollenAll(hass) : [];
        g = group("alerts", { header: "Warnings and pollen",
          footer: found.length
            ? "Official warnings come from DWD, NINA and GeoSphere Austria by themselves. Pollen shows from “moderate” up, only for the types picked here."
            : "Official warnings come from DWD, NINA and GeoSphere Austria by themselves. For pollen, add DWD Pollenflug or Polleninformation from the Marketplace." });
        const al = S.alerts;
        const sw = self._flowRow(g, { title: "Banner on Home", sub: "One line under the greeting when a warning or pollen is due" });
        if (typeof self._boolSwitch === "function") {
          sw.row.appendChild(self._boolSwitch(al.banner !== false, true, (v) => {
            if (v === false) al.banner = false; else delete al.banner;
          }, tr("Banner on Home")));
        }
        const types = found.length ? found.map((p) => p.type) : (AL ? AL.POLLEN_DWD.slice() : []);
        al.pollen.forEach((t) => { if (types.indexOf(t) < 0) types.push(t); });
        const chips = document.createElement("div");
        chips.className = "casora-chips";
        const dt = window.casoraTr || ((x) => x);
        types.forEach((t) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "casora-chip" + (al.pollen.includes(t) ? " on" : "");
          b.textContent = dt((AL && AL.POLLEN[t]) || t);
          b.setAttribute("data-no-i18n", "");
          b.setAttribute("aria-pressed", al.pollen.includes(t) ? "true" : "false");
          b.onclick = () => {
            const i = al.pollen.indexOf(t);
            if (i >= 0) al.pollen.splice(i, 1); else al.pollen.push(t);
            b.classList.toggle("on", i < 0);
            b.setAttribute("aria-pressed", i < 0 ? "true" : "false");
            if (typeof self._csBar === "function") self._csBar();
          };
          chips.appendChild(b);
        });
        if (types.length) row(g, "Pollen", [chips], "Types that matter to you");
      }

      if (want("cameras")) {
        g = group("cameras", { header: "Cameras" });
        const cameras = S.cameras;
        const registry = hass.entities || {}, devices = hass.devices || {};
        const nameOf = (id) => self._prettyEntity(id) || id;
        const ids = self._entityList(["camera"], null).filter((id) => {
          const meta = registry[id] || {};
          return id.startsWith("camera.") && !meta.hidden && !meta.hidden_by && !meta.disabled_by && !meta.entity_category;
        });
        const changed = () => { if (self._csBar) self._csBar(); render(); };
        if (!cameras.length && !ids.length) self._flowRow(g, { title: "No Cameras", sub: "Nothing found in Home Assistant." });
        cameras.forEach((camera, index) => {
          const fold = document.createElement("div");
          fold.className = "cn-fold camera-fold";
          const toggle = document.createElement("button");
          toggle.type = "button";
          toggle.className = "cn-bhead";
          toggle.textContent = camera.name || nameOf(camera.entity_id);
          toggle.setAttribute("data-no-i18n", "");
          const key = camera.entity_id;
          const open = self._csCameraOpen === key;
          toggle.setAttribute("aria-expanded", String(open));
          toggle.onclick = () => { self._csCameraOpen = open ? null : key; render(); };
          fold.appendChild(toggle);
          if (open) {
            const list = self._flowGroup(fold, { header: "Camera detections" });
            const values = () => Array.isArray(camera.detection_triggers) ? camera.detection_triggers : [];
            const choices = () => self._entityList(["binary_sensor", "event"], null)
              .filter((id) => !values().includes(id))
              .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
            const picker = self._combo("", choices(), "Add sensor or event", (id) => {
              if (!choices().includes(id)) return;
              if (!Array.isArray(camera.detection_triggers)) camera.detection_triggers = [];
              camera.detection_triggers.push(id);
              changed();
            }, { entity: true, source: choices });
            row(list, "Detection from", [picker.wrap],
              "Sensors or events that count as a detection at this camera. The name comes from Home Assistant.");
            values().forEach((id, triggerIndex) => {
              row(list, nameOf(id), [del(() => {
                camera.detection_triggers.splice(triggerIndex, 1);
                if (!camera.detection_triggers.length) delete camera.detection_triggers;
                if (self._csBar) self._csBar();
              })]).setAttribute("data-no-i18n", "");
            });
            const removeCamera = del(() => { cameras.splice(index, 1); self._csCameraOpen = null; if (self._csBar) self._csBar(); });
            const removeLabel = tr("Remove") + ": " + (camera.name || nameOf(camera.entity_id));
            removeCamera.title = removeLabel;
            removeCamera.setAttribute("aria-label", removeLabel);
            row(list, "Remove", [removeCamera]);
          }
          if (open) fold.classList.add("open");
          g.appendChild(fold);
        });
        const choices = ids.filter((id) => !cameras.some((camera) => camera.entity_id === id));
        if (choices.length) {
          row(g, "Add a camera", [self._combo("", choices, "Add a camera", (id) => {
            if (!choices.includes(id)) return;
            const device = registry[id] && registry[id].device_id;
            const info = device && devices[device];
            cameras.push({ entity_id: id, device_id: device || null,
              name: (info && (info.name_by_user || info.name)) || nameOf(id) });
            self._csCameraOpen = id;
            changed();
          }, { entity: true }).wrap]);
        }
      }

      if (want("calendars")) {
        // Calendar
        const redrawCalendar = () => { if (self._rebuildPreview) self._rebuildPreview(); };
        const calendarWarnings = [];
        const refreshCalendarWarnings = () => calendarWarnings.forEach((refresh) => refresh());
        const scanWasteCalendars = () => {
          if (!window.casoraWasteScan || !S.calendars.length) return;
          window.casoraWasteScan(hass, S.calendars.map((c) => c && c.entity)).then((did) => {
            refreshCalendarWarnings();
            if (did) redrawCalendar();
          });
        };
        g = group("calendars", { header: "Calendars",
          footer: "Without calendars here, the calendar tile, the greeting and the screensaver show all of them except holidays, working days and waste." });
        const imp = window.casoraImportScript || ((p) => import("/casora_scripts/" + p));
        if (!window.casoraWasteCalendar) {
          if (!self._casoraWasteImport) {
            self._casoraWasteImport = true;
            imp("local/00-finder.js").then(() => {
              self._casoraWasteImport = false;
              refreshCalendarWarnings();
              scanWasteCalendars();
              redrawCalendar();
            }, () => { self._casoraWasteImport = false; });
          }
        } else scanWasteCalendars();
        S.calendars.forEach((c, i) => {
          const col = colorPick(c.color || CAL_DEFAULT, (v) => { c.color = v; });
          const tog = document.createElement("label");
          tog.className = "casora-tog";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.setAttribute("role", "switch");
          cb.checked = c.tile !== false;
          cb.onchange = () => { if (cb.checked) delete c.tile; else c.tile = false; redrawCalendar(); };
          tog.appendChild(cb);
          tog.appendChild(document.createTextNode("On tile"));
          // No row label: the group header (and on its own page the title) already says "Calendars".
          const calRow = row(g, "", [
            ent(c.entity, ["calendar"], (v) => { c.entity = v; refreshWarning(); scanWasteCalendars(); redrawCalendar(); }),
            txt(c.name, "Name", (v) => { c.name = v; }, true), col, tog,
            del(() => { S.calendars.splice(i, 1); redrawCalendar(); }),
          ], i ? undefined : "Calendar, name, color and whether it shows on the tile.");
          calRow.classList.add("casora-calrow");
          const w = document.createElement("div");
          w.className = "casora-pwarn";
          w.textContent = "Abfallkalender: Die Begrüßungszeile lässt ihn aus.";
          const refreshWarning = () => {
            const show = c.entity && window.casoraWasteCalendar && window.casoraWasteCalendar(hass, c.entity, S.waste && S.waste.calendar);
            if (show && w.parentElement !== calRow) calRow.appendChild(w);
            else if (!show && w.parentElement === calRow) calRow.removeChild(w);
          };
          calendarWarnings.push(refreshWarning);
          refreshWarning();
        });
        addRow(g, "Add calendar", () => { S.calendars.push({ entity: "", name: "", color: CAL_DEFAULT }); redrawCalendar(); });
        row(g, "Hide when the title contains", [txt(S.calendar_filter, "", (v) => { S.calendar_filter = v; redrawCalendar(); })],
          "Separate entries with commas. An entry is a word or a phrase and matches whole words only; capitals do not matter. The calendar popup still shows them.");
        row(g, "Hide on screensavers when the title contains", [txt(S.calendar_filter_screensaver, "", (v) => { S.calendar_filter_screensaver = v; redrawCalendar(); })],
          "Like above, but only on the screensavers. The Agenda tile, the greeting and the calendar popup still show them.");
        // Timed first: the Agenda tile ranks a timed event above a running all-day one. Off by default.
        swRow(g, "Agenda tile: timed events today first", !!S.calendar_options.timed_first, (on) => { S.calendar_options.timed_first = on; redrawCalendar(); },
          "Shows a timed event later today before an all-day event that is running.");
      }

      if (want("contacts")) {
        // Doors and windows
        g = group("contacts", { header: "Doors and windows",
          footer: "Groups of contact sensors for the security popups. Empty: every door and window sensor. Hidden ones and own names apply to the security badges and popups." });
        S.contacts.groups.forEach((c, i) => {
          row(g, i ? "" : "Group", [
            ent(c.id, ["binary_sensor"], (v) => { c.id = v; }),
            txt(c.label, "Label", (v) => { c.label = v; }, true),
            del(() => { S.contacts.groups.splice(i, 1); }),
          ], i ? undefined : "A group sensor of doors and windows, with its own name.");
        });
        addRow(g, "Add group", () => { S.contacts.groups.push({ id: "", label: "" }); });
        // #69: single doors and windows left out of the security badge and popups, and own names for them.
        const CONTACT = ["door", "window", "opening", "garage_door"];
        S.contacts.hidden.forEach((id, i) => {
          row(g, i ? "" : "Hidden", [
            ent(id, ["binary_sensor"], (v) => { S.contacts.hidden[i] = v; }, null, CONTACT, { withRoom: true }),
            del(() => { S.contacts.hidden.splice(i, 1); }),
          ], i ? undefined : "This door or window does not count for security.");
        });
        addRow(g, "Hide a door or window", () => { S.contacts.hidden.push(""); });
        // #141: counts only while the house is away (alarm armed away or everyone gone, casoraSecurityAway) – a window
        // left open for air while someone is home is no security matter (contacts.away_only, 00-finder.js contacts()).
        S.contacts.away_only.forEach((id, i) => {
          row(g, i ? "" : "Only when away", [
            ent(id, ["binary_sensor"], (v) => { S.contacts.away_only[i] = v; }, null, CONTACT, { withRoom: true }),
            del(() => { S.contacts.away_only.splice(i, 1); }),
          ], i ? undefined : "This door or window only counts for security when nobody is home or the alarm is armed away.");
        });
        addRow(g, "Count a door or window only when away", () => { S.contacts.away_only.push(""); });
        mapRows(S.contacts.names).forEach(([id, name], i) => {
          row(g, i ? "" : "Own name", [
            ent(id, ["binary_sensor"], (v) => { setMap(S.contacts.names, id, v, S.contacts.names[id] || ""); render(); }, null, CONTACT, { withRoom: true }),
            txt(name, "Name", (v) => { S.contacts.names[id] = v; }, true),
            del(() => { delete S.contacts.names[id]; }),
          ], i ? undefined : "The name this door or window has in the security popups.");
        });
        addRow(g, "Rename a door or window", () => { if (!("" in S.contacts.names)) S.contacts.names[""] = ""; });
      }

      if (want("security")) {
        // Covers in security (#76, scripts/local/34-security-covers.js): which covers count on Home, and whether
        // only from sunset to sunrise (on by default; only "off" is stored). No cover picked = feature off.
        const sec = S.security;
        // #209: detectors in Security (00-finder.js casoraSecDetectors). Smoke and water detectors count by default,
        // motion sensors only when switched on (motion: true) and then only while nobody is home.
        // #220: smoke (with gas and CO) and water have a switch each (smoke_detectors, water_detectors, only "off" is
        // stored). Without them the common switch of #209 (detectors: false) decides for both; the first change here
        // writes both as they are and drops the common one.
        const det = group("security_detectors", { header: "Detectors",
          footer: "Smoke and water detectors show under Security on Home and in their room; one that reports leads the badge in red. Motion counts only while nobody is home." });
        const DET_KEYS = ["smoke_detectors", "water_detectors"];
        const detOn = (k) => (typeof sec[k] === "boolean" ? sec[k] : sec.detectors !== false);
        const detSet = (k, v) => {
          const now = {};
          DET_KEYS.forEach((x) => { now[x] = detOn(x); });
          now[k] = v;
          delete sec.detectors;
          DET_KEYS.forEach((x) => { if (now[x] === false) sec[x] = false; else delete sec[x]; });
        };
        [["smoke_detectors", "Smoke detectors", "Also gas and carbon monoxide"],
          ["water_detectors", "Water detectors", "Leak sensors; a weather station's rain sensor does not count"]].forEach(([k, title, sub]) => {
          const r = self._flowRow(det, { title, sub });
          if (typeof self._boolSwitch === "function") {
            r.row.appendChild(self._boolSwitch(detOn(k), true, (v) => detSet(k, v),
              window.casoraI18n ? window.casoraI18n.t(title) : title));
          }
        });
        const motRow = self._flowRow(det, { title: "Motion sensors", sub: "Count only while nobody is home" });
        if (typeof self._boolSwitch === "function") {
          motRow.row.appendChild(self._boolSwitch(sec.motion === true, false, (v) => {
            if (v === true) sec.motion = true; else delete sec.motion;
          }, window.casoraI18n ? window.casoraI18n.t("Motion sensors") : "Motion sensors"));
        }
        // #220: single detectors that never count (security.detectors_exclude), picked from the ones Casora found
        // (casoraSecDetHouse, without motion); picked ones stay in the list so they can be changed.
        const found = (() => {
          const H = window.casoraSecDetHouse ? window.casoraSecDetHouse(hass) : null;
          const ids = H ? H.ids.filter((x) => H.kind[x] !== "motion")
            : self._entityList(["binary_sensor"], ["smoke", "gas", "carbon_monoxide", "moisture"]);
          sec.detectors_exclude.forEach((x) => { if (x && !ids.includes(x)) ids.push(x); });
          return ids.sort();
        })();
        sec.detectors_exclude.forEach((id, i) => {
          row(det, i ? "" : "Not counted", [
            self._combo(id || "", found, self._pickHint ? self._pickHint(["binary_sensor"]) : "",
              (v) => { sec.detectors_exclude[i] = v; }, { withRoom: true }).wrap,
            del(() => { sec.detectors_exclude.splice(i, 1); }),
          ], i ? undefined : "This detector does not count for security.");
        });
        addRow(det, "Leave out a detector", () => { sec.detectors_exclude.push(""); });
        g = group("security", { header: "Blinds and gates",
          footer: "Picked covers that are not fully closed show on Home in the security row as “Blinds” and count as not secure. Nothing picked: nothing changes." });
        const nightRow = self._flowRow(g, { title: "Evening and night only", sub: "From sunset to sunrise" });
        if (typeof self._boolSwitch === "function") {
          nightRow.row.appendChild(self._boolSwitch(sec.covers_night !== false, true, (v) => {
            if (v === false) sec.covers_night = false; else delete sec.covers_night;
          }, window.casoraI18n ? window.casoraI18n.t("Evening and night only") : "Evening and night only"));
        }
        // #199: keep the "Blinds" badge on Home all the time, as a quick way to every picked cover (off by default,
        // only "on" is stored). Security still counts open covers only as set above.
        const alwaysRow = self._flowRow(g, { title: "Always show", sub: "The Blinds badge stays on Home, also by day and with all closed." });
        if (typeof self._boolSwitch === "function") {
          alwaysRow.row.appendChild(self._boolSwitch(sec.covers_always === true, false, (v) => {
            if (v === true) sec.covers_always = true; else delete sec.covers_always;
          }, window.casoraI18n ? window.casoraI18n.t("Always show") : "Always show"));
        }
        // Issue 138: a cover at rest at or below this position counts as closed – gates and the picked covers
        // (window.casoraCoverOpen, 34-security-covers.js). Whole percent 0–20; empty or 0 = as before, not stored.
        // A draft like the rest: _csSave checks the range before anything is written.
        const upRow = self._flowRow(g, { title: "Counts as closed up to", sub: "For gates or blinds left open a crack for air." });
        const upWrap = document.createElement("div");
        upWrap.className = "cs-num";
        const upIn = document.createElement("input");
        upIn.type = "text";
        upIn.inputMode = "numeric";
        upIn.className = "casora-psec-upto";
        upIn.placeholder = "0";
        upIn.value = sec.closed_up_to != null ? String(sec.closed_up_to) : "";
        upIn.setAttribute("aria-label", window.casoraI18n ? window.casoraI18n.t("Counts as closed up to") : "Counts as closed up to");
        upIn.setAttribute("data-no-i18n", "");
        upIn.oninput = () => {
          const v = upIn.value.trim();
          if (!v) delete sec.closed_up_to;
          else sec.closed_up_to = /^\d+$/.test(v) ? Number(v) : NaN;
          if (sec.closed_up_to === 0) delete sec.closed_up_to;
          if (typeof self._csBar === "function") self._csBar();
        };
        const upUnit = document.createElement("span");
        upUnit.textContent = "%";
        upUnit.setAttribute("data-no-i18n", "");
        upWrap.append(upIn, upUnit);
        upRow.row.appendChild(upWrap);
        // Garage doors, gates and doors already count as "gate open" in the security badge.
        const GATE = ["garage", "gate", "door"];
        const reg = hass.entities || {};
        const listed = Object.keys(hass.states).filter((id) => {
          if (!id.startsWith("cover.")) return false;
          const e = reg[id];
          if (e && (e.hidden || e.entity_category)) return false;
          return !GATE.includes(String((hass.states[id].attributes || {}).device_class || "").toLowerCase());
        });
        // Picked ones stay in the list (also when gone or hidden) so they can be unpicked.
        sec.covers.forEach((id) => { if (id && !listed.includes(id)) listed.push(id); });
        const meta = (id) => (typeof self._entMeta === "function" ? self._entMeta(id) : { name: self._prettyEntity(id), area: "" });
        listed.sort((a, b) => String(meta(a).name).localeCompare(String(meta(b).name)));
        // Own „counts as closed up to“ of one cover or gate (security.closed_up_to_by, whole percent 0–99, checked in
        // _csSave); empty = the general value above, shown as placeholder.
        const ownInput = (id, name) => {
          const ow = document.createElement("div");
          ow.className = "cs-num";
          const oi = document.createElement("input");
          oi.type = "text";
          oi.inputMode = "numeric";
          oi.className = "casora-psec-own-in";
          oi.placeholder = String(sec.closed_up_to || 0);
          const by = sec.closed_up_to_by || {};
          oi.value = by[id] != null ? String(by[id]) : "";
          oi.setAttribute("aria-label", (window.casoraI18n ? window.casoraI18n.t("Counts as closed up to") : "Counts as closed up to") + " – " + name);
          oi.setAttribute("data-no-i18n", "");
          oi.oninput = () => {
            const v = oi.value.trim();
            sec.closed_up_to_by = sec.closed_up_to_by && typeof sec.closed_up_to_by === "object" ? sec.closed_up_to_by : {};
            if (!v) delete sec.closed_up_to_by[id];
            else sec.closed_up_to_by[id] = /^\d+$/.test(v) ? Number(v) : NaN;
            if (!Object.keys(sec.closed_up_to_by).length) delete sec.closed_up_to_by;
            if (typeof self._csBar === "function") self._csBar();
          };
          const ou = document.createElement("span");
          ou.textContent = "%";
          ou.setAttribute("data-no-i18n", "");
          ow.append(oi, ou);
          return ow;
        };
        // Gates count without being picked, so each has just its own value (issue 138; the reporter looked for the
        // garage door in the list of blinds).
        const gates = Object.keys(hass.states).filter((id) => {
          if (!id.startsWith("cover.")) return false;
          const e = reg[id];
          if (e && (e.hidden || e.entity_category)) return false;
          return GATE.includes(String((hass.states[id].attributes || {}).device_class || "").toLowerCase());
        }).sort((a, b) => String(meta(a).name).localeCompare(String(meta(b).name)));
        // Issue 145: covers shown as "percent closed", one by one (security.percent_closed). Only the display turns around.
        const coverIds = Object.keys(hass.states).filter((id) => id.startsWith("cover."))
          .sort((a, b) => String(hass.states[a].attributes.friendly_name || a).localeCompare(String(hass.states[b].attributes.friendly_name || b)));
        if (coverIds.length) {
          const pc = self._flowGroup(host, { header: "Show percent as closed",
            footer: "60 % then means 60 % closed and the tile lights up only while it is not fully open. On an awning, Extend and Retract swap. Everything Casora counts stays the same." });
          pc.parentElement.dataset.pkey = "percent_closed";
          coverIds.forEach((id) => {
            const on = Array.isArray(sec.percent_closed) && sec.percent_closed.includes(id);
            const name = hass.states[id].attributes.friendly_name || id;
            const r = self._flowRow(pc, { title: name, raw: true });
            r.row.appendChild(self._boolSwitch(on, false, (v) => {
              const list = (Array.isArray(sec.percent_closed) ? sec.percent_closed : []).filter((x) => x !== id);
              if (v) list.push(id);
              if (list.length) sec.percent_closed = list; else delete sec.percent_closed;
            }, name));
          });
        }
        if (gates.length) {
          const list = self._flowGroup(host, { header: "Gates: counts as closed up to" });
          list.parentElement.classList.add("casora-psec-gates");
          gates.forEach((id) => {
            const m = meta(id), name = (m && (m.short || m.name)) || id;
            const r = self._flowRow(list, { title: name, raw: true, sub: "Empty: the value above" });
            r.row.appendChild(ownInput(id, name));
          });
        }
        if (!listed.length) {
          self._flowRow(g, { title: "No covers found", dim: true });
        } else {
          // Grouped by area as in the entity picker (_entGroups), areas alphabetically, "no area" last.
          const groups = typeof self._entGroups === "function" ? self._entGroups(listed) : [["", listed]];
          groups.sort((a, b) => (!a[0]) - (!b[0]) || String(a[0]).localeCompare(String(b[0])));
          groups.forEach(([area, ids]) => {
            const list = self._flowGroup(host, { header: area || "No area" });
            if (area) list.parentElement.querySelector(".fhead").setAttribute("data-no-i18n", "");
            list.parentElement.classList.add("casora-psec-covers");
            ids.forEach((id) => {
              const m = meta(id);
              const st = hass.states[id];
              const r = self._flowRow(list, { title: (m && (m.short || m.name)) || id, raw: true,
                sub: st ? (m.device && m.device !== m.name ? m.device : "") : "Not found in Home Assistant",
                check: sec.covers.includes(id), onTap: () => {
                  const i = sec.covers.indexOf(id);
                  if (i >= 0) sec.covers.splice(i, 1); else sec.covers.push(id);
                  // Unpicked: its own value goes too; render shows or hides the row below.
                  if (i >= 0 && sec.closed_up_to_by) delete sec.closed_up_to_by[id];
                  render();
                } });
              const sub = r.row.querySelector(".rtext > span");
              if (sub && st) sub.setAttribute("data-no-i18n", "");
              // Issue 138 follow-up: an own „counts as closed up to“ per picked cover.
              if (sec.covers.includes(id)) {
                const own = self._flowRow(list, { title: "Counts as closed up to", sub: "Empty: the value above" });
                own.row.classList.add("casora-psec-own");
                own.row.appendChild(ownInput(id, (m && (m.short || m.name)) || id));
              }
            });
          });
        }
      }

      if (want("scenes")) {
        // Scenes
        g = group("scenes", { header: "Hidden scenes",
          footer: "Hidden in every dashboard. To hide a scene in one dashboard only, use Scenes in the Studio." });
        S.scenes.exclude.forEach((id, i) => {
          row(g, i ? "" : "Scene", [
            ent(id, ["scene"], (v) => { S.scenes.exclude[i] = v; }),
            del(() => { S.scenes.exclude.splice(i, 1); }),
          ], i ? undefined : "Casora never offers this scene.");
        });
        addRow(g, "Hide a scene", () => { S.scenes.exclude.push(""); });
      }

      if (want("media")) {
        // Now Playing: all players the Casora dashboards show (Studio "Now
        // Playing"), with icon auto and volume via the player. Only what differs is
        // stored; players added by hand stay in the list with a marker (listed).
        g = group("media", { header: "Now Playing",
          footer: "Which players a dashboard shows is set in the Studio under Now Playing. Here you set the icon and volume for all dashboards." });
        // Re-read once a minute: players changed in the Studio show up the next time it opens.
        if (!self._casoraNPShown || Date.now() - (self._casoraNPAt || 0) > 60000) {
          self._casoraNPAt = Date.now();
          self._casoraNPShown = self._casoraNPShown || [];
          const was = JSON.stringify(self._casoraNPShown);
          dashboardPlayers(hass).then((ids) => {
            self._casoraNPShown = ids;
            if (JSON.stringify(ids) !== was && host.isConnected) render();
          });
        }
        const shown = self._casoraNPShown;
        // #194: how much „Quieter“ and „Louder“ change the volume (quick menu, media popup): 1, 2, 5 or 10 %.
        // Nothing stored = as before (shown as 10 %, the player's own step); a draft like the rest.
        const volChips = document.createElement("div");
        volChips.className = "casora-chips casora-pvolstep";
        volChips.setAttribute("role", "radiogroup");
        volChips.setAttribute("aria-label", window.casoraI18n ? window.casoraI18n.t("Volume step") : "Volume step");
        const volNow = [1, 2, 5, 10].includes(Number(S.media.volume_step)) ? Number(S.media.volume_step) : 10;
        [1, 2, 5, 10].forEach((v) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "casora-chip" + (v === volNow ? " on" : "");
          b.textContent = v + " %";
          b.dataset.step = String(v);
          b.setAttribute("role", "radio");
          b.setAttribute("aria-checked", String(v === volNow));
          b.setAttribute("data-no-i18n", "");
          b.onclick = () => {
            S.media.volume_step = v;
            volChips.querySelectorAll(".casora-chip").forEach((x) => {
              const on = x === b;
              x.classList.toggle("on", on);
              x.setAttribute("aria-checked", String(on));
            });
            if (typeof self._csBar === "function") self._csBar();
          };
          volChips.appendChild(b);
        });
        row(g, "Volume step", [volChips], "How much Quieter and Louder change the volume.");
        const icon = (c, onSet) => pick(c.icon || "", ICONS, ICON_LABELS, (v) => { if (v) c.icon = v; else delete c.icon; onSet && onSet(); });
        const vol = (c, onSet) => ent(c.volume_entity, ["number", "media_player"],
          (v) => { if (v) c.volume_entity = v; else delete c.volume_entity; onSet && onSet(); }, "Volume: through the player", null, CLEAR);
        const friendly = (id) => { const st = hass && hass.states[id]; return (st && st.attributes && st.attributes.friendly_name) || id; };
        const noI18n = (r) => r.querySelectorAll(".rtext > b, .rtext > span").forEach((x) => x.setAttribute("data-no-i18n", ""));
        shown.filter((id) => !S.media.hidden.includes(id)).forEach((id) => {
          // No entry yet: only create it once it differs (prune clears it away again when empty).
          const c = S.media.players[id] || {};
          const put = () => { S.media.players[id] = c; };
          noI18n(row(g, friendly(id), [icon(c, put), vol(c, put), del(() => { S.media.hidden.push(id); })], id));
        });
        // Taken out of Now Playing on every dashboard (#151): the row brings it back.
        S.media.hidden.forEach((id, i) => {
          const back = document.createElement("button");
          back.type = "button";
          back.className = "casora-pagain";
          back.textContent = "Show again";
          back.onclick = () => { S.media.hidden.splice(i, 1); render(); };
          noI18n(row(g, friendly(id), [back], id + " · " + (window.casoraI18n ? window.casoraI18n.t("Hidden") : "Hidden")));
        });
        mapRows(S.media.players).filter(([id]) => !shown.includes(id) && !S.media.hidden.includes(id)).forEach(([id, cfg]) => {
          const c = cfg || {};
          row(g, "Player", [
            ent(id, ["media_player"], (v) => { setMap(S.media.players, id, v, c); render(); }),
            icon(c), vol(c),
            del(() => { delete S.media.players[id]; }),
          ], "Player, icon and volume in the Now Playing bar.");
        });
        addRow(g, "Add player", () => { S.media.players[""] = { listed: true }; });
      }

      if (want("devices")) {
        // eBike: only via the Bosch eBike integration (Bosch Smart System), nothing to set.
        g = group("devices", { header: "More devices",
          footer: "The e-bike tile is for bikes with the Bosch Smart System. Its values come from the Bosch eBike integration (Marketplace: Xunil99/ha-bosch-ebike)." });
        const reg = hass.entities || {};
        const bike = Object.keys(hass.states).some((id) => id.startsWith("sensor.")
          && ((reg[id] && reg[id].translation_key === "days_since_last_ride") || /_days_since_last_ride$/.test(id)));
        self._flowRow(g, { title: "E-bike", sub: "Bosch Smart System",
          detail: bike ? "Detected" : "Not detected" });
      }

      if (want("climate")) {
        // #202: room climate by room type – each room's type (automatic from its name) and the recommended values of
        // each type (casoraComfortTable, 01-basis.js). Only what differs from automatic and the defaults is stored.
        const C = S.climate;
        const tr = (x) => (window.casoraI18n ? window.casoraI18n.t(x) : x);
        const TBL = window.casoraComfortTable, TYPES = window.casoraComfortTypes || [];
        const autoOf = window.casoraComfortAutoType || (() => "standard");
        const areaOf = window.casoraComfortAreaOf || (() => null);
        const noI18n = (r) => r.querySelectorAll(".rtext > b").forEach((x) => x.setAttribute("data-no-i18n", ""));
        g = group("climate", { header: "Rooms",
          footer: "Automatic picks the type from the room's name. Outdoor rooms show their values without a rating." });
        if (!TBL) {
          row(g, "Room climate", [], "Open a dashboard in the Studio to change this.");
        } else {
          // The rooms of this dashboard, then the HA areas of their climate sensors that are not a room of their own,
          // then names set earlier that are gone now (so they can be set back to automatic).
          const all = (self._state && self._state.compact && self._state.compact.rooms) || [];
          const isHome = (r) => (I().isHomeRoom ? I().isHomeRoom(r, all) : r.path === "home");
          const names = [], seen = new Set(), sensorOf = {};
          const add = (n, sensor) => {
            const k = String(n || "").trim();
            if (!k || seen.has(k.toLowerCase())) return;
            seen.add(k.toLowerCase());
            names.push(k);
            if (sensor) sensorOf[k] = sensor;
          };
          const sensors = (V) => ["temp_sensor_1", "temp_sensor_2", "temp_sensor_3", "temp_sensor_4", "temp_sensor_5", "humidity_sensor"]
            .map((f) => V && V[f]).filter((x) => typeof x === "string" && x);
          all.filter((r) => !isHome(r)).forEach((r) => add(typeof self._roomShown === "function" ? self._roomShown(r) : r.name, sensors(r.variables)[0]));
          all.forEach((r) => sensors(r.variables).forEach((id) => { const a = areaOf(hass, id); if (a) add(a.name, id); }));
          Object.keys(C.rooms).forEach((n) => add(n));
          if (!names.length) row(g, "Room climate", [], "Open a dashboard in the Studio to change this.");
          names.forEach((n, i) => {
            // Automatic as the dashboard does it: the name, else the HA area of the room's sensor (name or icon).
            let auto = autoOf(n);
            const a = auto === "standard" && sensorOf[n] ? areaOf(hass, sensorOf[n]) : null;
            if (a) auto = autoOf(a.name, a.icon);
            const key = Object.keys(C.rooms).find((k) => k.trim().toLowerCase() === n.toLowerCase());
            const labels = { "": tr("Automatic") + " (" + tr(TYPE_LABELS[auto] || auto) + ")" };
            TYPES.forEach((t) => { labels[t] = tr(TYPE_LABELS[t] || t); });
            const sel = pick(key ? C.rooms[key] : "", [""].concat(TYPES), labels, (v) => {
              if (key && key !== n) delete C.rooms[key];
              if (v) C.rooms[n] = v; else delete C.rooms[n];
            });
            sel.classList.add("casora-pclimtype");
            sel.dataset.room = n;
            const r = row(g, n, [sel], i ? undefined : "Rated by the recommended values of its type.");
            r.classList.add("casora-pclimroom");
            noI18n(r);
          });

          // Recommended values: one type at a time (chips), its four ranges as numbers, a reset when changed.
          const EDIT = TYPES.filter((t) => TBL[t]);
          let cur = EDIT.includes(self._casoraClimType) ? self._casoraClimType : EDIT[0];
          g = group("climate_values", { header: "Recommended values",
            footer: "The values follow the recommendations of the German Environment Agency (UBA) and DIN EN 16798-1." });
          const chips = document.createElement("div");
          chips.className = "casora-chips casora-pclimchips";
          chips.setAttribute("role", "radiogroup");
          chips.setAttribute("aria-label", tr("Room type"));
          EDIT.forEach((t) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "casora-chip" + (t === cur ? " on" : "");
            b.dataset.type = t;
            b.textContent = tr(TYPE_LABELS[t] || t);
            b.setAttribute("data-no-i18n", "");
            b.setAttribute("role", "radio");
            b.setAttribute("aria-checked", String(t === cur));
            b.onclick = () => { self._casoraClimType = t; render(); };
            chips.appendChild(b);
          });
          row(g, "Room type", [chips], "Pick a type to see and change its values.");
          const D = TBL[cur], own = () => (C.types[cur] = C.types[cur] || {});
          const num = (f, unit) => {
            const i = document.createElement("input");
            i.className = "fin casora-short casora-pnum";
            i.inputMode = "decimal";
            i.dataset.field = f;
            i.setAttribute("data-no-i18n", "");
            const v = C.types[cur] && C.types[cur][f] != null ? C.types[cur][f] : D[f];
            i.value = window.casoraNum ? window.casoraNum(v, 0, 1) : String(v);
            i.setAttribute("aria-label", tr(FIELD_LABELS[f]) + " (" + unit + ")");
            i.oninput = () => {
              const n = parseFloat(String(i.value).replace(",", "."));
              if (!isFinite(n) || n === D[f]) delete own()[f]; else own()[f] = n;
              if (!Object.keys(own()).length) delete C.types[cur];
            };
            return i;
          };
          const word = (x) => {
            const s = document.createElement("span");
            s.className = "casora-pword";
            s.textContent = /^(°C|%)$/.test(x) ? x : tr(x);
            s.setAttribute("data-no-i18n", "");
            return s;
          };
          row(g, "Ideal temperature", [num("temp_ideal_min", "°C"), word("to"), num("temp_ideal_max", "°C"), word("°C")],
            "Green and comfortable in between.");
          row(g, "Temperature warning", [word("below"), num("temp_low", "°C"), word("above"), num("temp_high", "°C"), word("°C")],
            "Red below and above, orange in between.");
          row(g, "Ideal humidity", [num("hum_ideal_min", "%"), word("to"), num("hum_ideal_max", "%"), word("%")],
            "Green and good in between.");
          row(g, "Humidity warning", [word("below"), num("hum_low", "%"), word("above"), num("hum_high", "%"), word("%")],
            D.hum_sustain ? "Above it only turns red after an hour: after a shower or cooking humid air is normal."
              : "Red below and above, orange in between.");
          if (C.types[cur] && Object.keys(C.types[cur]).length) addRow(g, "Use recommended values", () => { delete C.types[cur]; });
        }
      }

      if (want("battery")) {
        // The bell reads this list; it sits with the devices (settings rework).
        g = group("battery", { header: "Batteries" });
        S.notify.battery_exclude.forEach((id, i) => {
          row(g, i ? "" : "No battery warning", [
            ent(id, ["sensor"], (v) => { S.notify.battery_exclude[i] = v; }, null, ["battery"]),
            del(() => { S.notify.battery_exclude.splice(i, 1); }),
          ], i ? undefined : "The bell never warns about this battery.");
        });
        addRow(g, "Add battery exception", () => { S.notify.battery_exclude.push(""); });
      }

      if (want("notify")) {
        // Bell
        g = group("notify", { header: "Notifications",
          footer: "For all dashboards. Which messages a dashboard shows is set in the Studio under Notifications." });
        mapRows(S.notify.zone_phrases).forEach(([zone, phrase], i) => {
          row(g, i ? "" : "Zone wording", [
            txt(zone, "Zone", (v) => { setMap(S.notify.zone_phrases, zone, v, S.notify.zone_phrases[zone]); zone = v; }, true),
            txt(phrase, "e.g. at the office", (v) => { S.notify.zone_phrases[zone] = v; }),
            del(() => { delete S.notify.zone_phrases[zone]; }),
          ], i ? undefined : "“is at the office” instead of “is at Office”");
        });
        addRow(g, "Add zone wording", () => { S.notify.zone_phrases[""] = ""; });
        row(g, "Mailbox", [ent(S.notify.mail, ["binary_sensor", "input_boolean"], (v) => { S.notify.mail = v; }, null,
          { binary_sensor: ["door", "window", "opening", "garage_door", "motion", "occupancy", "presence", "vibration", "moving", "tamper"] }, CLEAR)],
          "Shows a hint when new mail arrives");
        mapRows(S.notify.contact_merged).forEach(([combo, members]) => {
          const m = Array.isArray(members) ? members : [];
          const setM = (j, v) => { m[j] = v; S.notify.contact_merged[combo] = m.filter(Boolean); };
          row(g, "Combined contact", [
            ent(combo, ["binary_sensor"], (v) => { setMap(S.notify.contact_merged, combo, v, m); render(); }, "Combined sensor"),
            ent(m[0], ["binary_sensor"], (v) => setM(0, v), "Contact", ["door", "window", "opening", "garage_door"]),
            ent(m[1], ["binary_sensor"], (v) => setM(1, v), "Tilt", ["door", "window", "opening", "garage_door", "vibration", "moving"]),
            del(() => { delete S.notify.contact_merged[combo]; }),
          ], "One door or window with two sensors");
        });
        addRow(g, "Add combined contact", () => { S.notify.contact_merged[""] = []; });
        S.notify.appliance_care.forEach((a, i) => {
          row(g, "Appliance care", [
            ent(a[0], ["binary_sensor"], (v) => { a[0] = v; }, "Care needed"),
            ent(a[1], ["sensor"], (v) => { a[1] = v; }, "Appliance state"),
            txt(a[2], "Name", (v) => { a[2] = v; }, true),
            del(() => { S.notify.appliance_care.splice(i, 1); }),
          ], i ? undefined : "A reminder when an appliance needs care, e.g. descaling.");
        });
        addRow(g, "Add appliance care", () => { S.notify.appliance_care.push(["", "", "", ""]); });
      }

      if (want("basis")) {
        // Default room: how "Start from Scratch" fills the rooms (casora-panel-basis.js).
        const B = S.basis;
        const D = (window.casoraBasis && window.casoraBasis.DEFAULTS) || { order: [], group_min: 2, skip_leds: true, favorites: true };
        g = group("basis", { header: "Standard room",
          footer: "How Casora fills the rooms of a new dashboard. Tap a tile type to move it one place forward." });
        const order = Array.isArray(B.order) && B.order.length ? B.order.slice() : D.order.slice();
        const types = (I().TILE_TYPES || []);
        const chipsO = document.createElement("div");
        chipsO.className = "casora-chips";
        order.forEach((id, i) => {
          const t = types.find((x) => x.id === id);
          const b = document.createElement("button");
          b.type = "button";
          b.className = "casora-chip";
          b.textContent = (i + 1) + ". " + ((window.casoraI18n ? window.casoraI18n.t((t && t.label) || id) : (t && t.label) || id));
          b.setAttribute("data-no-i18n", "");
          b.onclick = () => { if (!i) return; order.splice(i - 1, 0, order.splice(i, 1)[0]); B.order = order; render(); };
          chipsO.appendChild(b);
        });
        row(g, "Order in a room", [chipsO], "Which tile types come first in a new room.");
        const GROUP = ["2", "3", "4", "0"];
        row(g, "Combine into one tile", [pick(B.group_min >= 99 ? "0" : String(B.group_min != null ? B.group_min : D.group_min), GROUP,
          Object.fromEntries(Object.entries({ 2: "From 2 devices", 3: "From 3 devices", 4: "From 4 devices", 0: "Never" })
            .map(([k, v]) => [k, window.casoraI18n ? window.casoraI18n.t(v) : v])),
          (v) => { B.group_min = Number(v) || 99; })], "Lights, blinds and locks of a room");
        // skip_leds stays as stored (true or missing = left out); the switch shows the positive: LEDs are added.
        swRow(g, "Add status LEDs", B.skip_leds === false, (v) => { B.skip_leds = !v; }, "Router, access point and camera lights");
        swRow(g, "Favorites on Home", B.favorites !== false, (v) => { B.favorites = v; }, "Filled automatically with locks, lights and blinds of all rooms");
        if (B.order || B.group_min != null || B.skip_leds === false || B.favorites === false) {
          addRow(g, "Reset standard room", () => { S.basis = {}; });
        }
      }

      if (want("umzug")) {
        // Find Hemma dashboards (migration)
        g = group("umzug", { header: "Hemma dashboards" });
        swRow(g, "Look for Hemma dashboards", !(S.umzug || {}).off, (v) => {
          S.umzug = Object.assign({}, S.umzug || {});
          if (v) delete S.umzug.off; else S.umzug.off = true;
        }, "Offers to move a Hemma dashboard when the Studio opens");
      }
    };

    // Formerly a page of its own ("Home settings"), now part of the Settings: a jump with a focus lands on the tile and
    // block that hold that group (casora-panel-settings.js route).
    P._casoraPersonal = function (o) {
      o = o || {};
      if (typeof this._csShow !== "function") return undefined;
      return this._csShow("home", o.focus);
    };

    // In the Studio pages Scenes, Now Playing and Notifications: hint at
    // what applies to all dashboards, with a jump there.
    const LINKS = {
      Scenes: ["scenes", (S) => {
        const n = ((S.scenes || {}).exclude || []).filter(Boolean).length;
        return n ? ["In every dashboard: {n} hidden", n] : ["Hide scenes in every dashboard", 0];
      }],
      "Now Playing": ["media", () => ["Player icons and volume controls for every dashboard", 0]],
      Notifications: ["notify", () => ["Mailbox, battery exceptions and more for every dashboard", 0]],
    };
    // The Studio scene list needs what is hidden everywhere, the tile inspector the settings it
    // shows (_casoraSettingSwitch). Read once.
    const readSettings = (panel) => {
      if (panel._casoraSettingsRead || !panel._hass) return;
      // Shared with the Community tiles (_settingsOnce): one request while the Studio opens.
      panel._casoraSettingsRead = (typeof panel._settingsOnce === "function"
        ? panel._settingsOnce().then((x) => x || {})
        : panel._hass.callWS({ type: "casora/settings/get" }).then((x) => (x && x.settings) || {})).catch(() => ({}));
      panel._casoraSettingsRead.then((S) => {
        panel._casoraSettingsNow = S;
        const hide = ((S.scenes || {}).exclude || []).filter(Boolean);
        const was = JSON.stringify(panel._casoraSceneHide || []);
        panel._casoraSceneHide = hide;
        if (was !== JSON.stringify(hide) && panel._state && !panel._flowMode) {
          panel.shadowRoot.querySelectorAll(".casora-plink").forEach((x) => x.remove());
          panel._renderForm();
          panel._rebuildPreview();
        }
      });
    };

    // Tile inspector (field with setting: true, key "<area>.<key>"): a switch for a Casora setting
    // instead of a tile variable – the waste tile's "Calendar in the waste popup" is the same value
    // as the switch under Settings → Home & Devices (issue #27; only "off" is stored). Like the
    // Design it is saved right away for all dashboards; set replaces everything, so read fresh and
    // change only this value, as the Settings page does.
    P._casoraSettingSwitch = function (f) {
      const [area, key] = String((f && f.key) || "").split(".");
      if (!area || !key || typeof this._boolSwitch !== "function") return null;
      const tr = (x) => (window.casoraI18n ? window.casoraI18n.t(x) : x);
      const on = (S) => {
        const v = ((S || {})[area] || {})[key];
        return v === undefined || v === null || v === "" ? !!f.boolDefault : !!v;
      };
      readSettings(this);
      const was = on(this._casoraSettingsNow || window.CASORA_SETTINGS);
      const save = async (v) => {
        const h = this._hass;
        try {
          const r0 = (await h.callWS({ type: "casora/settings/get" })) || {};
          let cur = r0.settings || {};
          // Still the older file (einstellungen.js): carry it over, as saving under Settings does.
          if (!r0.stored) {
            const file = await fileSettings();
            if (file && Object.keys(file).length) cur = file;
          }
          cur = clone(cur);
          const sec = cur[area] || {};
          if (v === undefined) delete sec[key]; else sec[key] = v;
          if (Object.keys(sec).length) cur[area] = sec; else delete cur[area];
          const r = await h.callWS({ type: "casora/settings/set", settings: cur });
          const S = (r && r.settings) || cur;
          window.CASORA_SETTINGS = S;
          this._casoraSettingsNow = S;
          this._casoraSettingsRead = Promise.resolve(S);
          // The Settings page reads again instead of showing its older copy; unsaved edits there
          // take the value, so saving them keeps it.
          const cs = this._cs;
          if (cs && cs.S && typeof this._csDirty === "function" && this._csDirty()) {
            const d = cs.S[area] = cs.S[area] || {};
            if (v === undefined) delete d[key]; else d[key] = v;
          } else if (cs) cs.at = 0;
          this._status(tr("Saved – reload open dashboards to apply"), "ok");
        } catch (e) {
          this._status(tr("Could not save: ") + ((e && e.message) || e), "err");
          this._renderForm();
        }
      };
      const sw = this._boolSwitch(was, f.boolDefault, save, tr(f.label));
      // Settings not read yet (or saved under Settings since): draw again once they are there.
      if (this._casoraSettingsRead) {
        this._casoraSettingsRead.then((S) => { if (on(S) !== was && sw.isConnected) this._renderForm(); });
      }
      return sw;
    };
    // Tile inspector (field with settingsLink: "<group>"): what is set there and a jump to it, instead of
    // a tile variable – the calendar tile shows the calendars under Settings → Home & devices › Calendars (issue #31).
    const LINK_TEXT = {
      calendars: (S) => {
        const n = (S.calendars || []).filter((c) => c && c.entity).length;
        // A filter counts when one entry holds a word. One rule: casoraCalendarFilterEntries in
        // local/06a-kalender-filter.js (NFC, then a run of letters, marks or digits). The Studio loads that file only
        // on demand, so this keeps a copy of the rule for the case it is not there yet; change both together.
        const on = window.casoraCalendarFilterEntries ? window.casoraCalendarFilterEntries(S).length > 0
          : String(S.calendar_filter || "").normalize("NFC").split(",").some((e) => /[\p{L}\p{M}\p{N}]/u.test(e));
        if (on) return [n ? (n === 1 ? "1 calendar, filter on" : "{n} calendars, filter on") : "All calendars, filter on", n];
        return n ? [n === 1 ? "1 calendar" : "{n} calendars", n] : ["All calendars", 0];
      },
    };
    P._casoraSettingsLink = function (f) {
      const focus = f && f.settingsLink;
      if (!LINK_TEXT[focus]) return null;
      readSettings(this);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "casora-plink";
      b.setAttribute("data-no-i18n", "");
      b.onclick = () => this._casoraPersonal({ focus });
      const paint = (S) => {
        const [msg, n] = LINK_TEXT[focus](S || {});
        const tr = window.casoraI18n ? window.casoraI18n.t(msg) : msg;
        b.textContent = tr.replace("{n}", n) + " ›";
      };
      paint(this._casoraSettingsNow || window.CASORA_SETTINGS);
      if (this._casoraSettingsRead) this._casoraSettingsRead.then(paint);
      return b;
    };
    // Request already while loading (in parallel with the dashboard config): when the answer came after
    // the first draw, the inspector and preview were built a second time right away.
    const load = P._load;
    P._load = function () {
      try { readSettings(this); } catch (e) { /* ignore */ }
      return load.apply(this, arguments);
    };
    const renderForm = P._renderForm;
    P._renderForm = function () {
      const r = renderForm.apply(this, arguments);
      const pane = this.$("pane");
      if (!pane || !this._hass) return r;
      readSettings(this);
      Object.keys(LINKS).forEach((k) => {
        const card = pane.querySelector('section.card[data-k="' + k + '"]');
        if (!card || card.querySelector(".casora-plink")) return;
        const [focus, text] = LINKS[k];
        const b = document.createElement("button");
        b.type = "button";
        b.className = "casora-plink";
        b.onclick = () => this._casoraPersonal({ focus });
        const paint = (S) => {
          const [msg, n] = text(S || {});
          const tr = window.casoraI18n ? window.casoraI18n.t(msg) : msg;
          b.textContent = tr.replace("{n}", n) + " \u203a";
        };
        paint(window.CASORA_SETTINGS);
        b.setAttribute("data-no-i18n", "");
        card.appendChild(b);
        if (focus === "scenes") this._casoraSettingsRead.then(paint);
      });
      if (!this.shadowRoot.getElementById("casora-plink-css")) {
        const st = document.createElement("style");
        st.id = "casora-plink-css";
        st.textContent = ".casora-plink{appearance:none;display:block;width:100%;margin:10px 0 0;padding:10px 0 2px;border:0;"
          + "background:none;box-shadow:none;text-align:left;font:500 var(--t-foot)/1.35 var(--casora-font-studio, system-ui);color:var(--casora-studio-link, #0a84ff);cursor:pointer}"
          + ".casora-plink:hover{opacity:.8;filter:none}"
          + ".row>.casora-plink{margin:0;padding:4px 0}"
          + ":host(.is-light) .casora-plink{color:var(--casora-studio-link, #0071e3)}";
        this.shadowRoot.appendChild(st);
      }
      return r;
    };
  });
})();

