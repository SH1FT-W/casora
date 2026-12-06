// Studio → Einstellungen → Glocke & Meldungen: „Nicht melden“ (1.1.2)
//
// Geräte/Sensoren, die nie einen Eintrag in der Glocke erzeugen sollen. Gespeichert als
// Casora-Einstellung notify.exclude (casora/settings/*, window.CASORA_SETTINGS) – gilt für alle
// Dashboards, Desktop und Handy. Die Glocke (casora-core.js, excludes) lässt diese Entitäten aus,
// auch im Zähler. Zur Auswahl stehen nur Entitäten, die überhaupt melden können
// (window.casoraNotifySources aus scripts/local/00-finder.js) – nach Raum, mit Suche, Meldungsart
// und ob sie gerade melden. Eigener Abschnitt unter dem Bereich „Benachrichtigungen“.
(function () {
  const W = window;
  const tr = (s) => (W.casoraI18n ? W.casoraI18n.t(s) : s);
  const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));

  // Meldungsart je Quelle (Schlüssel aus casoraNotifySources).
  const KIND = {
    window: "Window open", door: "Door open", garage: "Garage open", battery: "Low battery",
    lock: "Lock", alarm: "Alarm", doorbell: "Doorbell", person: "Arrivals and departures",
    vacuum: "Vacuum", appliance: "Appliance done", update: "Update", water: "Water detected",
    smoke: "Smoke detected", gas: "Gas detected", co: "Carbon monoxide", safety: "Safety warning",
    co2: "High carbon dioxide", plant: "Plant care", mail: "Mailbox", warning: "Weather warning",
    care: "Appliance care", pulse: "Pulse",
  };
  const kinds = (x) => x.kinds.map((k) => tr(KIND[k] || k)).join(", ");

  const CSS = ".gx-add .mbox{max-height:min(78vh, 680px)}"
    + ".gx-add .gx-addh{padding:16px 16px 0;font-size:var(--t-callout, 15px);font-weight:650}"
    + ".gx-add .gx-addh span{display:block;margin-top:3px;font-size:var(--t-foot, 13px);font-weight:400;color:var(--ink-2, #8a8a8e)}"
    + ".gx-add .mrow .mtx{display:flex;flex-direction:column;align-items:flex-start;gap:1px}"
    + ".gx-add .mrow .mtx b{max-width:100%;overflow:hidden;text-overflow:ellipsis}"
    + ".gx-add .mrow .msub{margin-left:0;max-width:100%;overflow:hidden;text-overflow:ellipsis}"
    + ".gx-add .mrow[data-now] .mkind{color:var(--casora-studio-warn, #ff9f0a);font-weight:600}"
    + ".frow.gx-row .rtext{flex:1 1 auto;min-width:0}"
    + ".frow.gx-row .casora-x{margin-left:auto}"
    + ":host(.is-light) .gx-add .mrow[data-now] .mkind{color:#b25000}";

  const areaName = (hass, id) => {
    const R = hass.entities || {}, D = hass.devices || {}, A = hass.areas || {};
    const e = R[id];
    const aid = e && (e.area_id || (D[e.device_id] || {}).area_id);
    return (aid && A[aid] && A[aid].name) || "";
  };
  const missing = (id) => {
    const o = String(id).split(".").slice(1).join(".").replace(/_/g, " ").trim();
    return o ? o.charAt(0).toUpperCase() + o.slice(1) : String(id);
  };
  const nameOf = (hass, id) => {
    const st = (hass.states || {})[id];
    return (st && st.attributes && st.attributes.friendly_name) || id;
  };

  // Geräte, die die Glocke dieses Dashboards zusätzlich beobachtet (Studio „Benachrichtigungen“).
  const dashAppliances = (panel) => {
    const out = [];
    const rooms = (panel._state && panel._state.compact && panel._state.compact.rooms) || [];
    rooms.forEach((r) => {
      const v = (r && r.variables && r.variables.notification_appliances) || [];
      (Array.isArray(v) ? v : []).forEach((id) => { if (typeof id === "string" && !out.includes(id)) out.push(id); });
    });
    return out;
  };

  // Alle meldefähigen Entitäten mit Name, Raum, Arten – ohne die schon ausgenommenen.
  const candidates = (panel, S) => {
    const hass = panel._hass || {};
    if (typeof W.casoraNotifySources !== "function") return [];
    const ex = (S.notify && S.notify.exclude) || [];
    return W.casoraNotifySources(hass, { appliances: dashAppliances(panel), notify: S.notify || {} })
      .filter((x) => !ex.includes(x.entity))
      .map((x) => ({ ...x, name: nameOf(hass, x.entity), room: areaName(hass, x.entity), what: kinds(x) }));
  };

  // Auswahl wie „Was soll aufs Dashboard?“ (casora-panel-b-ux.js): Suchfeld, Liste nach Raum.
  const css = (panel) => {
    const root = panel.shadowRoot;
    if (root && !root.getElementById("gx-css")) {
      const st = document.createElement("style");
      st.id = "gx-css";
      st.textContent = CSS;
      root.appendChild(st);
    }
  };

  function openPicker(panel, S, render) {
    const root = panel.shadowRoot;
    if (panel._mCss) panel._mCss();
    css(panel);
    if (root.querySelector(".gx-add")) { root.querySelector(".gx-add input").focus(); return; }
    const all = candidates(panel, S);
    const rows = (q) => {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      const hit = (c) => {
        const hay = (c.name + " " + c.room + " " + c.what + " " + c.entity).toLowerCase();
        return words.every((w) => hay.includes(w));
      };
      const shown = all.filter(hit);
      // Nach Raum (alphabetisch, ohne Raum zuletzt); im Raum: was gerade meldet zuerst, dann Name.
      const rooms = [...new Set(shown.map((c) => c.room))]
        .sort((a, b) => (!a) - (!b) || a.localeCompare(b));
      const out = [];
      rooms.forEach((r) => {
        out.push({ head: r || tr("No area") });
        shown.filter((c) => c.room === r)
          .sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name))
          .forEach((c) => out.push({ name: c.name, sub: c.what, kind: c.active ? tr("Reports now") : "", title: c.entity,
            item: c, data: c.active ? { entity: c.entity, now: "1" } : { entity: c.entity } }));
      });
      if (!out.length) out.push({ empty: all.length ? tr("No device found. Try another word.") : tr("No device here can create an entry in the bell.") });
      return out;
    };
    panel._searchSheet({
      cls: "gx-add", ids: "gx", label: tr("Search a device"), title: tr("Which device should the bell ignore?"),
      sub: tr("Only devices that can create an entry in the bell."), placeholder: tr("Search a device, room or message"),
      rows, focusOnPhone: false,
      onPick: (c) => {
        S.notify = S.notify || {};
        S.notify.exclude = Array.isArray(S.notify.exclude) ? S.notify.exclude : [];
        if (!S.notify.exclude.includes(c.entity)) S.notify.exclude.push(c.entity);
        render();
      },
    });
  }

  customElements.whenDefined("casora-panel").then(() => {
    const P = customElements.get("casora-panel").prototype;
    if (P.__casoraGlocke) return;
    P.__casoraGlocke = true;
    // Gleicher Finder wie im Dashboard; im Studio sonst erst über casora-panel-types.js geladen.
    if (!W.casoraNotifySources) (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/00-finder.js").catch(() => {});

    P._casoraBellExclude = function (host, S, render) {
      const hass = this._hass || {};
      css(this);
      // Beim Anzeigen nichts in den Entwurf schreiben – sonst meldet das Studio sofort „Ungespeicherte Änderungen“.
      const ex = Array.isArray(S.notify && S.notify.exclude) ? S.notify.exclude : [];
      const list = this._flowGroup(host, { header: tr("Don't notify"),
        footer: tr("These devices never create an entry in the bell – in every dashboard, on desktop and phone.") });
      list.parentElement.dataset.pkey = "notify_exclude";
      const src = {};
      if (typeof W.casoraNotifySources === "function") {
        W.casoraNotifySources(hass, { appliances: dashAppliances(this), notify: S.notify || {} }).forEach((x) => { src[x.entity] = x; });
      }
      ex.forEach((id, i) => {
        const x = src[id];
        const room = areaName(hass, id);
        // 1.2 (P11): fehlende Entität wie bei Kacheln – lesbarer Name, „Gerät fehlt“, ID nur beim Zeigen.
        const gone = !(hass.states || {})[id];
        const sub = gone ? tr("Device missing")
          : [room, x ? kinds(x) : ""].filter(Boolean).join(" · ");
        const r = this._flowRow(list, { title: gone ? missing(id) : nameOf(hass, id), sub, raw: true });
        r.row.classList.add("gx-row");
        r.row.dataset.entity = id;
        r.row.title = id;
        const s = r.row.querySelector(".rtext > span");
        if (s) s.setAttribute("data-no-i18n", "");
        const b = document.createElement("button");
        b.type = "button";
        b.className = "casora-x";
        b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>';
        b.title = tr("Notify again");
        b.setAttribute("aria-label", tr("Notify again") + ": " + nameOf(hass, id));
        b.onclick = () => { ex.splice(i, 1); render(); };
        r.row.appendChild(b);
      });
      const I = W.__casoraPanelInternals || { FLOW_TINT: {} };
      const add = this._flowRow(list, { icon: "plus", tint: (I.FLOW_TINT || {}).teal, title: tr("Add device…"),
        onTap: () => openPicker(this, S, render) });
      add.row.classList.add("gx-addrow");
    };

    // Unter den Bereich „Benachrichtigungen“ (casora-panel-personal.js) hängen, ohne ihn umzubauen.
    const groups = P._casoraPersonalGroups;
    if (typeof groups !== "function") return;
    P._casoraPersonalGroups = function (host, S, keys, render) {
      const r = groups.apply(this, arguments);
      if ((keys || []).includes("notify")) {
        try { this._casoraBellExclude(host, S, render); } catch (e) { console.warn("Casora: bell exceptions", e); }
      }
      return r;
    };
  });
})();
