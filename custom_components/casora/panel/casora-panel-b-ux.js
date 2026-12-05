// Neues Studio: Orientierung und Wege (UX-Runde 06.10.2026, Vorschläge V-01 … V-14)
//
// Ergänzt das neue Studio (casora-panel-b.js, -b-plus.js, -b-mehr.js) um das, was die
// Nutzertests an Orientierung vermisst haben:
// - Drei Ebenen sichtbar: Leiste von klein (Raum) nach groß (alle Dashboards), „Gilt für: …“
//   in Menüs und im Inspektor
// - Inspektor-Kopf mit Weg („Wohnzimmer › Kacheln“) und Geltungsbereich, auch im Handy-Blatt
// - „…“ heißt „Hilfe & Extras“: Einführung, Tastenkürzel, Assistenten, Import, Hilfe; alles über
//   das Dashboard steht im Titelmenü; am Handy Rückgängig und Zeitreise oben sichtbar
// - Hinzufügen vom Gerät her: „Was soll auf das Dashboard?“ – Gerät suchen, Casora wählt die
//   Kachelart; die bisherige Typauswahl bleibt als „Andere Kachelart …“
// - Kachel-Editor gestuft: oben Gerät, Name, Symbol, An/Aus; „Sichtbar & sicher“ und „Popup“
//   zugeklappt mit Zusammenfassung rechts (aufgeklappt bleibt, was man einmal geöffnet hat)
// - Sichtbarkeit an einer Stelle: Satz „Wer sieht das, wo, mit Rückfrage“, Auge an eingeschränkten
//   Kacheln in der Vorschau, „Ansehen als …“ (anderer HA-Benutzer), Raum ausblenden in der
//   Darstellung und „Lieber nur ausblenden“ vor dem Löschen eines Raums
// - Anklickbares zeigt sich: beim Zeigen ein Etikett („Foto ändern“, „Kachel bearbeiten“); im
//   Foto-Bereich zwei sichtbare Knöpfe „Foto wählen“ und „Eigenes hochladen“
// - Tablet: Beschriftungen der Werkzeugleiste stufenweise kürzen (erst Suche, dann
//   „Einstellungen“), statt bei Platzmangel gleich alle wegzulassen
// - Nach der Einführung drei kleine nächste Schritte im Inhalt-Blatt (Foto, Szene, Handy),
//   die sich selbst abhaken; ✕ blendet sie für immer aus
// - Untertitel der Reiter (Inhalt, Dashboard, Einstellungen) als Hinweis und im Inhalt-Blatt
// - Wörterbuch: Badges und Popups mit einem Halbsatz erklärt
// Datenmodell, Speichern und Rückgängig bleiben die des Panels – hier wird nur angeschlossen.
(() => {
  const W = typeof window !== "undefined" ? window : globalThis;
  const tr = (x) => (W.casoraI18n && W.casoraI18n.t ? W.casoraI18n.t(x) : x);
  const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] !== undefined ? o[k] : m));

  // Untertitel der Reiter (V-02): ein Satz, was darin steckt.
  const SUB = {
    list: "Photo, badges, tiles and popups of {room}",
    dash: "Controls, weather, time, notifications and scenes – for this dashboard",
    home: "Every setting by topic – for this dashboard and all dashboards",
  };

  // Fachwörter mit Halbsatz (V-08): in der Inhalt-Liste unter „Badges“ und „Popups“.
  const WHAT = { Badges: "The small facts at the top of the room", Popups: "The window that opens when you tap a tile" };

  // Geltungsbereich (V-01): dieser Raum · dieses Dashboard · alle Dashboards.
  // ctx: { sel: {group, key} | null, page: "settings" | "updates" | "rewind" | null, arrange, list,
  //        dashSection(key) → true, wenn der Abschnitt zum ganzen Dashboard gehört }
  function scopeOf(ctx) {
    if (ctx.page === "settings" || ctx.page === "updates") return "all";
    if (ctx.page === "rewind" || ctx.arrange) return "dash";
    const sel = ctx.sel;
    if (!sel) return ctx.list ? "room" : "";
    if (sel.group === "tiles" || sel.group === "badges") return "room";
    if (sel.group === "rooms") {
      return ctx.dashSection && ctx.dashSection(sel.key) ? "dash" : "room";
    }
    return "";
  }
  const SCOPE = {
    room: "Applies to: {room}",
    thisroom: "Applies to: this room",
    dash: "Applies to: this dashboard",
    all: "Applies to: all dashboards",
  };

  // Weg über dem Titel (V-07): wo liegt das Geöffnete? Nur bei Teilen eines Raums – Dashboard
  // und Einstellungen sagt schon die Zeile „Gilt für“. Ergebnis: Liste von Wörtern (ohne Titel).
  function pathOf(ctx) {
    const sel = ctx.sel;
    if (!sel || ctx.page) return [];
    if (sel.group === "tiles") return [ctx.room, "Tiles"];
    if (sel.group === "badges") return [ctx.room, "Badges"];
    if (sel.group === "rooms" && scopeOf(ctx) === "room") return [ctx.room];
    return [];
  }

  // ── Hinzufügen vom Gerät her (V-04) ────────────────────────────────────────────────
  // Kachelart je Domain (wie der Geräte-Assistent, casora-panel-assist.js); Rest: „Gerät mit Tasten“.
  const BY_DOMAIN = { light: "light", climate: "thermostat", media_player: "media", fan: "fan", cover: "cover", lock: "lock",
    vacuum: "vacuum", humidifier: "humidifier", camera: "casora_camera", alarm_control_panel: "casora_alarm", switch: "casora_switch",
    input_boolean: "entity_actions", script: "entity_actions", scene: "entity_actions", button: "entity_actions",
    input_button: "entity_actions", remote: "entity_actions", lawn_mower: "casora_lawn_mower",
    // u08-03: plants as well, like "Other tile type › Plant" lists them.
    plant: "plant" };
  const ADD_DOMAINS = Object.keys(BY_DOMAIN);
  const OWN_CARDS = new Set(["casora_lawn_mower", "casora_coffee", "casora_pet"]);
  // Alltagswörter je Kachelart – „Licht“ findet auch „Stehlampe“.
  const WORDS = { light: "licht lampe leuchte light lamp", cover: "jalousie rollladen rollo markise blind", thermostat: "heizung thermostat klima heating",
    media: "fernseher tv musik lautsprecher speaker", lock: "schloss tür tuer lock", vacuum: "sauger staubsauger saugroboter vacuum",
    casora_switch: "schalter steckdose switch plug", plant: "pflanze pflanzen blume zimmerpflanze gießen giessen plant flower", fan: "ventilator lüfter fan", casora_camera: "kamera camera", casora_alarm: "alarm sicherheit",
    casora_coffee: "kaffee kaffeemaschine vollautomat espresso coffee", casora_pet: "haustier hund katze tracker tractive pet dog cat",
    casora_chart: "diagramm chart verlauf graph statistik cpu prozessor server system monitor",
    casora_velair: "velair zeitplan klima klimaanlage heizung thermostat schedule climate",
    casora_smart_heating: "smart heating control heizung heizplan zeitplan raum thermostat heizkörper heating schedule room radiator",
    casora_tv_remote: "fernbedienung fernseher tv firemote android tv google tv chromecast shield remote television",
    casora_shopping: "einkaufsliste einkauf bring liste todo shopping list grocery",
    casora_heat_pump: "wärmepumpe waermepumpe heizung warmwasser verdichter kompressor vicare nibe daikin heat pump hot water compressor",
    casora_kettle: "wasserkocher kocher tee wasser xiaomi kettle",
    casora_map: "karte landkarte map personen zonen standort geo location",
    casora_smart_meter: "smart meter stromzähler gaszähler zähler strom gas kosten verbrauch hildebrand glow octopus electricity gas meter cost usage",
    casora_co: "co kohlenmonoxid co-melder melder gas carbon monoxide detector alarm matter",
    casora_oven: "backofen ofen herd backen home connect oven",
    // E03 (test 2): "Abfall"/"Müll" found nothing – tile types are found by their everyday words as well.
    casora_trash: "abfall müll muell mülltonne tonne biotonne restmüll restabfall bioabfall papier altpapier gelber sack wertstoff abfuhr abholung abfallkalender waste trash garbage bin recycling collection",
    casora_tasks: "aufgaben todo liste tasks checklist", casora_calendar: "kalender termine calendar events", casora_entity_list: "liste geräteliste übersicht list entities devices overview",
    casora_weather_warning: "unwetter warnung dwd nina wetter warning", casora_solar_tip: "solar sonne pv photovoltaik",
    casora_vent: "lüften raumklima luft co2 vent air", casora_football: "fußball fussball verein bundesliga football soccer team",
    casora_car: "auto fahrzeug wagen car", casora_ebike: "fahrrad e-bike ebike bike",
    energy_tile: "energie strom verbrauch energy power", network: "internet netzwerk router wlan network wifi",
    battery: "batterie akku batterien battery", updates: "updates aktualisierung" };
  // A waste tile, also inside a visibility wrapper.
  function isTrashTile(t) {
    const v = t && t.type === "conditional" && t.card ? t.card : t;
    const tl = v && v.template;
    return (Array.isArray(tl) ? tl : [tl]).includes("casora_trash");
  }
  // Tile types whose words match every token of the query (E03): [{type, score}] best first.
  function rankTypes(types, q, max) {
    const toks = foldTx(q).split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const out = [];
    types.forEach((t, i) => {
      const name = foldTx(tr(t.label)) + " " + foldTx(t.label);
      const all = name + " " + foldTx(WORDS[t.id] || "");
      let sc = 0;
      for (const k of toks) {
        if (all.indexOf(k) < 0) return;
        sc += name.indexOf(k) === 0 ? 30 : name.indexOf(k) >= 0 ? 20 : 8;
      }
      out.push({ t, sc, i });
    });
    out.sort((a, b) => b.sc - a.sc || a.i - b.i);
    return out.slice(0, max || 4).map((x) => x.t);
  }
  function typeFor(entity, typeIds, suggested) {
    if (suggested && typeIds.has(suggested)) return suggested;
    const t = BY_DOMAIN[String(entity || "").split(".")[0]];
    if (t && typeIds.has(t)) return t;
    // A community card that is not added: do not offer the device here.
    const ty = t && ((W.__casoraPanelInternals || {}).TILE_TYPES || []).find((x) => x.id === t);
    if (ty && ty.community) return null;
    return typeIds.has("entity_actions") ? "entity_actions" : null;
  }
  // Kaffeevollautomaten erkennen (Kurzfassung von scripts/local/25-coffee.js – das Studio lädt die Dashboard-Module
  // nicht): Integration oder Kaffee-Schlüssel am Gerät (Home Connect und Miele bauen auch Waschmaschinen).
  // Integrations that only build coffee machines (25-coffee.js SOURCES; Home Connect, Miele and Philips build other
  // appliances too – there the coffee keys decide).
  const COFFEE_PLATFORMS = new Set(["delonghi_primadonna", "delonghi_coffee", "delonghi_coffeelink", "jura", "jura_wifi", "melitta_barista", "lamarzocco"]);
  // „machinestatus“ nur als ganzer Schlüssel (De'Longhi): als Teil traf er „Washing Machine Status“ einer Waschmaschine.
  const COFFEE_KEY = /coffee(counter|temperature|cups)|beanamount|beancontainer|coffeebeans|totalcoffee|brewingactive|brewactive|makebeverage|beveragecounter|^espressomainstate$|^ritamachinestate$/;
  const COFFEE_OPT = /coffeemaker|cappuccino|espresso|lattemacchiato/;
  const coffeeNk = (x) => String(x == null ? "" : x).toLowerCase().replace(/[\s_.\-]/g, "");
  // Wie im Modul (keyOf): home_connect_alt nennt alle Entitäten einer Art gleich (statuses, settings, options, programs),
  // Jura und Melitta haben keine Schlüssel – dann zählt das Ende der Entity-ID.
  const COFFEE_GENERIC = new Set(["statuses", "settings", "options", "programs", "homeconnectstatus"]);
  const coffeeKey = (e) => { const k = coffeeNk(e.translation_key); return COFFEE_GENERIC.has(k) ? "" : k; };
  const coffeeTail = (e) => coffeeNk(String(e.entity_id).split(".")[1] || "");
  // Device names of the generic plug fallback (same rule as 25-coffee.js COFFEE_NAME / NOT_COFFEE_NAME).
  const COFFEE_NAME = /kaffee|coffee|espresso|barista|siebtr(a|ä|ae)ger/i;
  const NOT_COFFEE_NAME = /m(u|ü|ue)hle|grinder|milchaufsch|frother|tassenw(a|ä|ae)rmer|cup ?warmer/i;
  // Live-Kamera einer Reolink-Klingel (je Gerät eine, sub vor main): aus 24-klingel.js (KL.liveCam), sobald das
  // Dashboard-Modul geladen ist – das Studio lädt es dafür einmal nach. Bis dahin dieselbe Regel hier.
  let klingelLoad = false;
  function bellCam(h, id) {
    const KL = W._casoraKlingel;
    if (KL && KL.liveCam) return KL.liveCam(h, id);
    if (!klingelLoad) { klingelLoad = true; (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/24-klingel.js").catch(() => {}); }
    const R = (h && h.entities) || {}, S = (h && h.states) || {}, e = R[id];
    const tk = String((e && e.translation_key) || "");
    if (!e || !e.device_id || !/^(sub|main)$/.test(tk)) return false;
    // Nur Kameras der Reolink-Integration (casora_mock = Test-HA) – eine fremde Kamera am selben Gerät nicht.
    if (e.platform && e.platform !== "reolink" && e.platform !== "casora_mock") return false;
    const dev = W.casoraDeviceEntities ? W.casoraDeviceEntities(R, e.device_id)
      : Object.keys(R).filter((x) => R[x] && R[x].device_id === e.device_id);
    if (!dev.some((x) => R[x].translation_key === "visitor" && x.startsWith("binary_sensor."))) return false;
    return tk === "sub" || !dev.some((x) => x !== id && R[x].translation_key === "sub" && x.startsWith("camera.") && S[x] && !R[x].hidden && !R[x].disabled_by);
  }
  function coffeeAnchors(h) {
    const R = (h && h.entities) || {}, S = (h && h.states) || {}, D = (h && h.devices) || {};
    const byDev = new Map();
    Object.keys(R).forEach((id) => {
      const e = R[id];
      if (!e || !e.device_id || !S[id] || e.hidden) return;
      if (!byDev.has(e.device_id)) byDev.set(e.device_id, []);
      byDev.get(e.device_id).push(e);
    });
    const out = [];
    byDev.forEach((list, dev) => {
      const yes = list.some((e) => COFFEE_PLATFORMS.has(e.platform)
        || COFFEE_KEY.test(coffeeKey(e) || coffeeTail(e)) || coffeeKey(e) === "machinestatus"
        // Getränke am Stromverlauf erkannt (delonghi, krups): Anlernstand + letztes Programm.
        || (coffeeKey(e) === "lastprogram" && list.some((x) => coffeeKey(x) === "learning"))
        // options is not always a list (a sensor of another integration had a plain string): only lists count.
        || [].concat(((S[e.entity_id] || {}).attributes || {}).options || []).some((o) => COFFEE_OPT.test(coffeeNk(o))));
      const d = D[dev] || {};
      if (!yes) {
        // Generic fallback (as 25-coffee.js isPlugItems): a plug on a device named like a coffee machine – on/off and,
        // with a power sensor, its watts. Its switch carries the tile.
        const nm = d.name_by_user || d.name || "";
        if (!COFFEE_NAME.test(nm) || NOT_COFFEE_NAME.test(nm)) return;
        const ok = (e) => !e.entity_category && !e.disabled_by;
        const sw = list.find((e) => ok(e) && e.entity_id.startsWith("switch."));
        if (!sw) return;
        const pw = list.find((e) => ok(e) && e.entity_id.startsWith("sensor.")
          && (((S[e.entity_id] || {}).attributes || {}).device_class === "power" || ((S[e.entity_id] || {}).attributes || {}).unit_of_measurement === "W"));
        out.push({ anchor: sw.entity_id, device: dev, name: nm, plug: true, also: pw ? [pw.entity_id] : [] });
        return;
      }
      const k = (e) => coffeeKey(e);
      // Ohne Schlüssel: Ende der Entity-ID (…_bsh_common_status_operationstate, <mac>_product, …_recipe, …_state).
      const t = (e, re) => !k(e) && re.test(coffeeTail(e));
      // The tile needs an entity the Studio lists: De'Longhi BT marks its status sensor diagnostic, then the power
      // switch carries the tile (the module finds the status on the device). Before, the machine was not offered at all.
      const pick = list.filter((e) => !e.entity_category && !e.disabled_by);
      const sensor = pick.find((e) => e.entity_id.startsWith("sensor.") && (/operationstate$|^(machinestatus|devicestatus|status|state|espressomainstate|ritamachinestate)$/.test(k(e))
        || t(e, /operationstate$|devicestatus$|machinestatus$/))) || pick.find((e) => e.entity_id.startsWith("sensor.") && t(e, /state$/) && e.platform === "melitta_barista");
      const power = pick.find((e) => e.entity_id.startsWith("switch.") && (/^(power|powerstate|switchpowerstate|main)$/.test(k(e)) || t(e, /powerstate$/)));
      const sel = pick.find((e) => e.entity_id.startsWith("select.") && (/^(selectedprogram|selectprogram|makebeverage|beverage|product|recipe)$/.test(k(e))
        || t(e, /programs$|product$|recipe$|recipeselect$/)));
      const a = sensor || power || sel;
      if (!a) return;
      out.push({ anchor: a.entity_id, device: dev, name: d.name_by_user || d.name || "", also: power && power !== a ? [power.entity_id] : [] });
    });
    return out;
  }
  // Also used by the panel's tile suggestions (_tileCandidates), so a new coffee tile only suggests coffee machines.
  W.__casoraCoffeeAnchors = coffeeAnchors;
  coffeeAnchors.platforms = COFFEE_PLATFORMS;
  // Also used by _tileCandidates: a new doorbell tile suggests the doorbell's live camera as a sure match.
  W.__casoraBellCam = bellCam;
  const foldTx = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
  // Geräte-Treffer: jedes Wort muss in Name, Bereich oder Art vorkommen; vorn im Namen zählt mehr,
  // Neues (ohne Kachel) und Vorschläge des Assistenten vor Vorhandenem.
  function rankDevices(list, q, max) {
    const toks = foldTx(q).split(/\s+/).filter(Boolean);
    const out = [];
    list.forEach((c, i) => {
      const name = foldTx(c.name), all = name + " " + foldTx(c.area) + " " + foldTx(c.kind) + " " + foldTx(c.words);
      let sc = 0;
      for (const t of toks) {
        if (all.indexOf(t) < 0) return;
        sc += name.indexOf(t) === 0 ? 30 : name.indexOf(" " + t) >= 0 ? 20 : name.indexOf(t) >= 0 ? 10 : 4;
      }
      sc += (c.fresh ? 6 : 0) + (c.suggested ? 4 : 0) + (c.here ? 3 : 0);
      out.push({ c, sc, i });
    });
    out.sort((a, b) => b.sc - a.sc || a.i - b.i);
    return out.slice(0, max || 40).map((x) => x.c);
  }

  // „Neu in <Raum>“ (Nutzertest 4, P 5a: nur 5 Einträge, die neue Stehlampe fehlte): alle Geräte des
  // Raums ohne Kachel. Vorne die erkannten (Assistent) und bewusst in den Bereich gelegten, dann nach
  // Art (Licht vor Tasten); die ersten `first` stehen sofort da, der Rest hinter „+N weitere“.
  const NEW_ORDER = ["light", "cover", "thermostat", "fan", "media", "lock", "vacuum", "humidifier", "casora_camera", "casora_alarm", "casora_switch", "entity_actions"];
  function newInRoom(all, ri, first) {
    const rank = (c) => (c.suggested || c.loose ? 0 : 1) * 100 + (NEW_ORDER.indexOf(c.type) < 0 ? 50 : NEW_ORDER.indexOf(c.type));
    const l = all.filter((c) => c.fresh && !c.scene && c.roomIndex === ri)
      .map((c, i) => [c, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
    const n = Math.max(first, l.filter((c) => c.suggested || c.loose).length);
    return { shown: l.slice(0, n), rest: l.slice(n) };
  }
  // Nothing new in the room (V18, newcomer round): a room without an HA area has no devices of its own, so "every
  // device already has a tile" was wrong. Rooms find their area by name (casora-panel.js _roomArea), not by a setting.
  function emptyRoomText(hasArea) {
    return hasArea ? "Every device in {room} already has a tile. Search for one above."
      : "{room} has no area in Home Assistant, so Casora has nothing to suggest here. Search for a device above, or give an area in Home Assistant the name {room}.";
  }
  W.__casoraStudioUx = { SUB, WHAT, SCOPE, scopeOf, pathOf, typeFor, rankDevices, rankTypes, BY_DOMAIN, newInRoom, WORDS, emptyRoomText };
  if (typeof customElements === "undefined" || !W.document) return;

  const CSS = `
    /* Grauer Satz unter dem Titel im Inspektor (Inhalt-Blatt) */
    .insphead.uxhas { height:auto !important; min-height:0 !important; }
    .insphead.uxhas > .navrow.uxrow { margin-bottom:20px !important; }
    .insphead .uxpath { position:absolute !important; inset:auto !important; left:var(--uxl, 0px) !important; right:0 !important;
      top:calc(100% + 1px) !important; display:block !important; height:auto !important;
      font-size:12.5px; line-height:1.3; font-weight:500; color:var(--ink-2, rgba(127,127,127,.95));
      white-space:normal; overflow:hidden; pointer-events:none; text-shadow:none; }
    :host(.bmode.phone) .inspector .insphead .uxpath { color:color-mix(in srgb, var(--ink) 55%, transparent) !important; }
    /* Halbsatz unter „Badges“ / „Popups“ */
    .uxwhat { display:block; margin-top:1px; font-size:12.5px; line-height:1.3; font-weight:500; letter-spacing:0;
      color:var(--ink-2, rgba(127,127,127,.95)); white-space:normal; text-shadow:none; }
    /* Leiter in der Werkzeugleiste: Raum | Dashboard | alle Dashboards */
    .btools .btool[data-b="dash"], .btools .btool[data-b="home"] { position:relative; margin-left:13px; }
    .btools .btool[data-b="dash"]::before, .btools .btool[data-b="home"]::before { content:""; position:absolute; left:-8px; top:9px; bottom:9px;
      width:1px; background:var(--hair, rgba(127,127,127,.28)); pointer-events:none; }
    /* „Gilt für: …“ oben im Menü */
    .combo-menu > .combo-intro { padding:6px 12px 8px; margin:0 0 4px; font-size:12.5px; line-height:1.3; font-weight:500;
      color:var(--ink-2, rgba(127,127,127,.95)); border-bottom:.5px solid var(--hair, rgba(127,127,127,.2)); white-space:normal; }
    .combo-opt .uxsub { display:block; font-size:12px; line-height:1.25; font-weight:500; opacity:.62; margin-top:1px; white-space:normal; }
    .combo-opt:has(.uxsub) .lbl { display:flex; flex-direction:column; }
    /* Handy: Rückgängig und Zeitreise sichtbar oben (V-09) */
    :host(.bmode.phone:not(.flow)) .toprow > .navpill > button#undo,
    :host(.bmode.phone:not(.flow)) .toprow > .navpill > button#brewind.has { display:inline-flex !important; align-items:center; justify-content:center;
      width:36px; min-width:36px; padding:0; }
    :host(.bmode.phone:not(.flow)) .toprow > .navpill > button#undo:disabled { opacity:.38; }
    /* Solange „Speichern“ neben „Fertig“ steht, macht die Zeitreise Platz (bleibt im Menü „···“) –
       sonst wurde der Dashboard-Name zu „Te…“ gekürzt. */
    :host(.bmode.phone:not(.flow)) .toprow > .navpill:has(> #savenow:not([hidden])) > button#brewind.has { display:none !important; }
    :host(.bmode.phone:not(.flow)) .toprow > .navpill > button#brewind svg,
    :host(.bmode.phone:not(.flow)) .toprow > .navpill > button#undo svg { width:20px; height:20px; }
    /* Hinzufügen vom Gerät her */
    .uxadd .uxaddh { padding:14px 16px 0; font-size:15px; }
    .uxadd .uxaddh b { font-weight:650; }
    .uxadd .mres { min-height:120px; }
    .uxadd .uxmorerow { display:block; margin:2px 0 4px; padding:8px 10px; border:0; border-radius:12px; background:none; cursor:pointer;
      font:inherit; font-size:14px; font-weight:600; color:var(--casora-studio-done, var(--accent, #B67A50)); text-align:left; }
    .uxadd .uxmorerow:hover { background:var(--wash-fill, rgba(118,118,128,.12)); }
    .uxadd .uxmore { display:flex; flex-wrap:wrap; gap:6px; padding:8px 10px 12px; border-top:.5px solid var(--hair, rgba(127,127,127,.22)); }
    .uxadd .uxlink { border:0; border-radius:999px; padding:6px 12px; font:inherit; font-size:13px; font-weight:600; cursor:pointer;
      background:var(--wash-fill, rgba(118,118,128,.12)); color:var(--ink-2, inherit); box-shadow:none; }
    .uxadd .uxlink:hover { color:var(--ink, inherit); }
    .btools .btool.uxplus { padding:0 8px; }
    :host(.phone) .uxadd .mbox { max-height:82vh; }
    /* Kachel-Editor: zugeklappte Gruppen mit Zusammenfassung rechts */
    .advsum .uxsum { margin-left:auto; padding-left:10px; min-width:0; max-width:62%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
      font-weight:500; color:var(--ink-3, var(--ink-2, rgba(127,127,127,.9))); text-align:right; }
    .adv.open .advsum .uxsum { display:none; }
    /* „Sichtbarkeit & Rückfrage“ bleibt einzeilig; die Zusammenfassung daneben kürzt sich. */
    .adv.uxvis .advsum > span:not(.uxsum) { white-space:nowrap; flex:none; }
    /* Its title is long (in German about all the room there is): the summary goes on a line of its own below, readable
       in full ("Nur Anna · überall"), instead of "All…" beside it (Prüfrunde u10-09). */
    .adv.uxvis .advsum { flex-wrap:wrap; row-gap:2px; padding-top:8px; padding-bottom:8px; }
    .adv.uxvis .advsum .uxsum { flex:1 0 100%; max-width:none; margin-left:0; padding-left:21px; text-align:left;
      white-space:normal; overflow:visible; font-size:13px; }
    .adv.uxvis.open .advsum { padding-top:0; padding-bottom:0; }
    .tile > .tbody > .adv.uxvis .advbody > .subcard { margin:0 0 10px; padding:0; background:none; box-shadow:none; }
    .tile > .tbody > .adv.uxvis .advbody > .row:first-child { padding-top:2px; }
    /* Sichtbar & sicher: Satz oben in der Gruppe, Auge an eingeschränkten Kacheln */
    .uxvissent { font-size:13px; line-height:1.4; color:var(--ink-2, rgba(127,127,127,.95)); margin:2px 0 8px; }
    :host(.bmode) .card.map .mtile.uxlim { position:relative; }
    :host(.bmode) .card.map .mtile.uxlim::after { content:""; position:absolute; top:7px; right:7px; width:14px; height:14px; border-radius:50%;
      background-color:currentColor; opacity:.5; pointer-events:none;
      -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z'/%3E%3Ccircle cx='12' cy='12' r='3'/%3E%3C/svg%3E") center / contain no-repeat;
      mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z'/%3E%3Ccircle cx='12' cy='12' r='3'/%3E%3C/svg%3E") center / contain no-repeat; }
    /* Ansehen als … */
    :host(.bmode) .card.map .uxashide { display:none !important; }
    .uxas { display:inline-flex; align-items:center; gap:7px; height:36px; padding:0 14px; border:0; border-radius:999px; cursor:pointer;
      font:inherit; font-size:var(--t-foot, 13.5px); font-weight:600; background:var(--chip, rgba(127,127,127,.14)); color:var(--ink-2, inherit); box-sizing:border-box; }
    .uxas svg { width:16px; height:16px; flex:none; }
    .uxas.on { background:var(--accent-tint, rgba(148,96,59,.16)); color:var(--accent, #94603B); }
    /* Handy: kein Platz neben dem Umschalter – „Ansehen als“ gibt es am Desktop und Tablet. */
    :host(.bmode.phone) .uxas { display:none; }
    .uxasnote { margin:8px auto 0; padding:6px 12px; border-radius:999px; font-size:13px; font-weight:600; width:max-content; max-width:90%;
      background:var(--accent-tint, rgba(148,96,59,.16)); color:var(--accent, #94603B); }
    /* Etikett beim Zeigen in der Vorschau */
    .uxhov { position:fixed; z-index:40; pointer-events:none; padding:3px 9px; border-radius:999px; font-size:12px; font-weight:650;
      white-space:nowrap; background:rgba(28,24,21,.82); color:#fff; box-shadow:0 2px 8px rgba(0,0,0,.18); opacity:0; transition:opacity .12s; }
    .uxhov.on { opacity:1; }
    /* Foto: sichtbare Knöpfe statt nur Zeigen */
    .uxphoto { display:flex; flex-wrap:wrap; gap:8px; margin:10px 0 2px; }
    .uxphoto button { border:0; border-radius:10px; padding:8px 12px; font:inherit; font-size:var(--t-foot, 14px); font-weight:600; cursor:pointer;
      background:var(--chip, rgba(127,127,127,.14)); color:var(--ink, inherit); box-shadow:none; }
    /* Tablet: stufenweise kürzen */
    :host(.bmode.uxs1) #msearch .mlab, :host(.bmode.uxs1) #msearch .mkb { display:none; }
    /* Als Lupe so groß wie die runden Nachbarn (Community, Rückgängig …): 36px (r87). */
    :host(.bmode.uxs1) #msearch { padding:0; width:36px; height:36px; justify-content:center; }
    :host(.bmode.uxs2) .btool[data-b="home"] .blabel, :host(.bmode.uxs2) .btool[data-b="rooms"] .blabel { display:none; }
    /* Stufe 3 (Tablet, Nutzertest 3): Symbol mit kleiner Beschriftung darunter statt nur Symbol –
       Raum, Inhalt, Dashboard und Einstellungen waren sonst nicht zu unterscheiden. */
    :host(.bmode.uxs3:not(.phone)) .btools .btool:not(.broom):not(.uxplus) { flex-direction:column; justify-content:center; gap:1px;
      height:40px; padding:0 3px; }
    :host(.bmode.uxs3:not(.phone)) .btools { gap:2px; }
    :host(.bmode.uxs3:not(.phone)) .btools .btool[data-b="dash"], :host(.bmode.uxs3:not(.phone)) .btools .btool[data-b="home"] { margin-left:7px; }
    :host(.bmode.uxs3:not(.phone)) .btools .btool[data-b="dash"]::before, :host(.bmode.uxs3:not(.phone)) .btools .btool[data-b="home"]::before { left:-4px; }
    :host(.bmode.uxs3:not(.phone)) .btools .btool.uxplus { display:none; }
    :host(.bmode.uxs3:not(.phone)) .btools .btool:not(.broom):not(.uxplus) svg { width:16px; height:16px; }
    :host(.bmode.uxs3:not(.phone)) .btools .btool:not(.broom):not(.uxplus) .blabel { display:block !important; font-size:10px; line-height:1.1; letter-spacing:-.01em;
      font-weight:600; max-width:84px; }
    /* Raumname statt Beschriftungen (uxsr): übrige Knöpfe nur als Symbol, enger gesetzt, damit der
       Name möglichst viel Platz bekommt; der Raumknopf kürzt sich mit „…“. */
    :host(.bmode.uxsr:not(.phone)) .btools { gap:0; margin-left:2px; flex:1 1 auto; }
    :host(.bmode.uxsr:not(.phone)) .toprow > .roomtitle { flex-shrink:0; }
    :host(.bmode.uxsrp:not(.phone)) .btools .btool.uxplus { display:none; }
    /* Der leere Abstandhalter kostete zwei Lücken – die Leiste füllt selbst bis zur Lupe. */
    :host(.bmode.uxsr:not(.phone)) .toprow > .spacer { display:none; }
    :host(.bmode.uxsr:not(.phone)) .btools .btool:not(.broom) .blabel { display:none; }
    :host(.bmode.uxsr:not(.phone)) .btools .btool:not(.broom) { padding:0 6px; flex:none; }
    :host(.bmode.uxsr:not(.phone)) .btools .btool[data-b="dash"], :host(.bmode.uxsr:not(.phone)) .btools .btool[data-b="home"] { margin-left:9px; }
    :host(.bmode.uxsr:not(.phone)) .btools .btool[data-b="dash"]::before, :host(.bmode.uxsr:not(.phone)) .btools .btool[data-b="home"]::before { left:-5px; }
    :host(.bmode.uxsr:not(.phone)) .btools .btool.broom { min-width:0; flex:0 1 auto; padding:0 6px; gap:5px; }
    :host(.bmode.uxsr:not(.phone)) .btools .btool.broom .blabel { display:block !important; max-width:none; min-width:0; }
    /* Ganz eng: das „+“ der Leiste weicht (Platz „Kachel hinzufügen“ in der Vorschau bleibt). */
    :host(.bmode.btight) .btools .btool.uxplus { display:none; }
    /* Nur Symbole (btight, Tablet hochkant mit „Speichern“): so eng wie uxsr, sonst ragte das Zahnrad
       über die Lupe (Nutzertest 7). */
    :host(.bmode.btight:not(.phone)) .btools { gap:2px; }
    :host(.bmode.btight:not(.phone)) .btools .btool { padding:0 6px; flex:none; }
    :host(.bmode.btight:not(.phone)) .btools .btool[data-b="dash"], :host(.bmode.btight:not(.phone)) .btools .btool[data-b="home"] { margin-left:9px; }
    :host(.bmode.btight:not(.phone)) .btools .btool[data-b="dash"]::before, :host(.bmode.btight:not(.phone)) .btools .btool[data-b="home"]::before { left:-5px; }
    /* Tastenkürzel */
    .uxkeys { display:grid; grid-template-columns:auto 1fr; gap:8px 14px; margin:2px 4px 6px; font-size:14px; align-items:center; }
    .uxkeys kbd { font:inherit; font-size:12.5px; font-weight:650; padding:2px 7px; border-radius:7px; white-space:nowrap; justify-self:start;
      background:var(--wash-fill, rgba(118,118,128,.14)); }
    :host(.bmode.phone) .inspector .uxwhat { color:color-mix(in srgb, var(--ink) 55%, transparent) !important; }
  `;

  customElements.whenDefined("casora-panel").then(() => {
    const P = customElements.get("casora-panel").prototype;
    if (P.__casoraUx) return;
    P.__casoraUx = true;
    const wrap = (name, make) => { const orig = P[name]; if (typeof orig === "function") P[name] = make(orig); };
    const on = (p) => p.classList.contains("bmode") && !p.classList.contains("flow");
    const rooms$ = (p) => (p._state && p._state.compact && p._state.compact.rooms) || [];
    const room$ = (p) => rooms$(p)[p._room];

    P._uxCss = function () {
      const root = this.shadowRoot;
      if (root && !root.getElementById("bux-css")) {
        const st = document.createElement("style");
        st.id = "bux-css";
        st.textContent = CSS;
        root.appendChild(st);
      }
    };

    // ── Untertitel der Reiter (V-02) ─────────────────────────────────────
    P._uxRoomName = function () {
      const r = room$(this);
      return r ? this._roomLabel(r) : "";
    };
    P._uxTips = function () {
      const root = this.shadowRoot;
      const room = this._uxRoomName();
      const set = (sel, key) => root.querySelectorAll(sel).forEach((b) => {
        const t = fill(tr(SUB[key]), { room });
        if (b.title !== t) b.title = t;
      });
      set('.btools [data-b="list"]', "list");
      set('.btools [data-b="dash"]', "dash");
      set('.btools [data-b="home"]', "home");
    };

    // Grauer Satz unter dem Titel des Inspektors.
    P._uxScope = function () {
      const I = W.__casoraPanelInternals || {};
      // Settings by topic (start and topic pages, also the new structure "n-"): their rows say what they apply to,
      // the head says nothing.
      if (this._csOpen && /^(start|t-|n-)/.test(String(this._csPage || ""))) return "";
      const page = this._csOpen ? "settings" : this._cuOpen ? "updates" : this._cvOpen ? "rewind" : null;
      const list = !!this._bOpen && !this._sel && !page && !this._bRooms;
      return scopeOf({ sel: this._sel, page, arrange: !!this._bRooms && !this._sel && !page, list,
        dashSection: (k) => !!(I.SECTIONS || []).find((x) => x.group === "rooms" && x.label === k && x.scope === "dashboard") });
    };
    P._uxScopeText = function (sc) {
      return SCOPE[sc] ? fill(tr(SCOPE[sc]), { room: this._uxRoomName() }) : "";
    };
    P._uxHeadText = function () {
      if (!this._state || !(this._bOpen || (this._bPage && this._bPage()))) return "";
      const sc = this._uxScope();
      if (sc === "room" && !this._sel) return fill(tr(SUB.list), { room: this._uxRoomName() });
      // Teil eines Raums: „Wohnzimmer › Kacheln · Gilt für: diesen Raum“.
      const I = W.__casoraPanelInternals || {};
      const page = this._csOpen || this._cuOpen || this._cvOpen;
      const path = pathOf({ sel: this._sel, page, room: this._uxRoomName(),
        dashSection: (k) => !!(I.SECTIONS || []).find((x) => x.group === "rooms" && x.label === k && x.scope === "dashboard") });
      if (path.length) return path.map((x, i) => (i ? tr(x) : x)).join(" \u203a ") + " \u00b7 " + tr(SCOPE.thisroom);
      // Zeitreise (V-06): „Frühere Stände · Gilt für: dieses Dashboard“.
      if (this._cvOpen) return tr("Earlier versions") + " \u00b7 " + this._uxScopeText(sc);
      return this._uxScopeText(sc);
    };
    P._uxHead = function () {
      const root = this.shadowRoot;
      const head = root && root.querySelector(".inspector > .insphead");
      if (!head) return;
      const text = on(this) ? this._uxHeadText() : "";
      const rows = [...head.querySelectorAll(":scope > .navrow")];
      const row = rows.reverse().find((r) => r.style.display !== "none" && getComputedStyle(r).display !== "none");
      head.querySelectorAll(".uxpath").forEach((n) => { if (!text || n.parentElement !== row) n.remove(); });
      rows.forEach((r) => {
        r.classList.toggle("uxrow", !!text && r === row);
        if (!(text && r === row)) r.style.removeProperty("margin-bottom");
      });
      head.classList.toggle("uxhas", !!text && !!row);
      if (!text || !row) return;
      let line = row.querySelector(":scope > .uxpath");
      if (!line) {
        line = document.createElement("div");
        line.className = "uxpath";
        line.setAttribute("data-no-i18n", "");
        row.appendChild(line);
      }
      if (line.textContent !== text) line.textContent = text;
      line.title = text;
      // Bündig mit dem Titel (hinter „Zurück“).
      const h = row.querySelector("h3");
      const l = h && h.getClientRects().length ? Math.max(0, Math.round(h.getBoundingClientRect().left - row.getBoundingClientRect().left)) : 0;
      line.style.setProperty("--uxl", l + "px");
      // Zweizeilig (schmales Blatt): Platz darunter nach der echten Höhe.
      row.style.setProperty("margin-bottom", Math.max(20, line.offsetHeight + 6) + "px", "important");
    };

    // Handy: Überschriften im Inhalt-Blatt mit Untertitel.
    P._uxPhoneHeads = function () {
      if (!this.classList.contains("phone")) return;
      const heads = [...this.shadowRoot.querySelectorAll("#pane .sidehead.phonehead, .inspector .sidehead.phonehead")];
      if (!heads.length) return;
      // „nur dieses Dashboard“ → dieselbe Zeile wie überall: „Gilt für: dieses Dashboard“.
      // Der Abschnitt „Einstellungen“ (cu-sidehead) gilt für alle Dashboards – stand fälschlich
      // auf „dieses Dashboard“ (Nutzertest T1).
      heads.slice(1).forEach((h) => {
        const t = tr(h.classList.contains("cu-sidehead") ? SCOPE.all : SCOPE.dash);
        let sm = h.querySelector("small");
        if (!sm && h.classList.contains("cu-sidehead")) { sm = document.createElement("small"); h.appendChild(sm); }
        if (sm && sm.textContent !== t) { sm.textContent = t; sm.setAttribute("data-no-i18n", ""); }
      });
      const first = heads[0];
      if (first && !first.querySelector("small")) {
        first.appendChild(Object.assign(document.createElement("small"), { textContent: fill(tr(SUB.list), { room: this._uxRoomName() }) }));
      }
    };

    // Badges und Popups: ein Halbsatz unter dem Wort (Liste am Desktop und Blatt am Handy).
    P._uxWhat = function () {
      const pane = this.shadowRoot.getElementById("pane");
      if (!pane) return;
      pane.querySelectorAll(".grouphead.stackhead > h3, .card.grouprow > .chead > h2").forEach((h) => {
        if (h.querySelector(".uxwhat")) return;
        const t = [...h.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
        const k = Object.keys(WHAT).find((x) => x === t || tr(x) === t);
        if (!k) return;
        const s = document.createElement("small");
        s.className = "uxwhat";
        s.setAttribute("data-no-i18n", "");
        s.textContent = tr(WHAT[k]);
        h.appendChild(s);
      });
    };

    P._uxPaint = function () {
      if (!this.shadowRoot) return;
      this._uxCss();
      this._uxTips();
      this._uxHead();
      this._uxPhoneHeads();
      this._uxWhat();
      this._uxMore();
      this._uxAddBtn();
      this._uxTileEditor();
      this._uxRoomVis();
      this._uxPhotoBtns();
    };

    // ── Menüs: „Gilt für: …“ oben (V-01) ───────────────────────────────
    wrap("_menuAt", (orig) => function (anchor, items, onPick, mopts) {
      let intro = "", subs = null;
      if (on(this) && Array.isArray(items)) {
        if (items.some((x) => x && /^sec:/.test(x.id || ""))) {
          intro = tr(SCOPE.dash);
          // Die Zeile oben sagt es schon – keine zweite Überschrift „Nur dieses Dashboard“.
          items = items.map((x) => (x && /^sec:/.test(x.id || "") ? { ...x, quiet: true } : x));
          // Das Design (gilt für alle Dashboards) steht seit 07.10.2026 unter „Einstellungen“; der Verweis
          // „Design (für alle Dashboards) ›“ unten im Menü sagt es selbst – keine Ausnahme-Zeile mehr.
        } else if (items.some((x) => x && /^page:/.test(x.id || ""))) {
          intro = tr(SCOPE.all);
          items = items.map((x) => (x && (/^page:/.test(x.id || "") || x.id === "updates") ? { ...x, quiet: true } : x));
        }
      }
      const r = orig.call(this, anchor, items, onPick, mopts);
      if (intro) {
        const menus = this.shadowRoot.querySelectorAll(".combo-menu");
        const menu = menus[menus.length - 1];
        if (menu && !menu.querySelector(".combo-intro")) {
          const d = document.createElement("div");
          d.className = "combo-intro";
          d.setAttribute("data-no-i18n", "");
          d.textContent = intro;
          menu.insertBefore(d, menu.firstChild);
          if (subs) Object.keys(subs).forEach((k) => {
            const it = items.find((x) => x && x.id === "sec:" + k);
            const opt = it && [...menu.querySelectorAll(".combo-opt")].find((o) => {
              const l = o.querySelector(".lbl");
              return l && (l.textContent === it.label || l.textContent === tr(it.label));
            });
            const lbl = opt && opt.querySelector(".lbl");
            if (lbl && !lbl.querySelector(".uxsub")) {
              const sm = document.createElement("span");
              sm.className = "uxsub";
              sm.setAttribute("data-no-i18n", "");
              sm.textContent = tr(subs[k]);
              lbl.appendChild(sm);
            }
          });
        }
      }
      return r;
    });

    // ── „…“ = Hilfe & Extras, Titelmenü = dieses Dashboard (V-09) ─────────
    const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
    wrap("_menuAt", (orig) => function (anchor, items, onPick, mopts) {
      if (on(this) && Array.isArray(items) && items.some((x) => x && x.id === "hints")) {
        const phone = this.classList.contains("phone");
        // Was oben sichtbar ist (Handy: Rückgängig, Zeitreise) und was zum Dashboard gehört
        // (Dashboard öffnen → Titelmenü), steht hier nicht noch einmal.
        const DROP = phone ? ["casora_versions", "open"] : ["casora_versions"];
        items = items.filter((x) => !(x && DROP.indexOf(x.id) >= 0));
        if (!phone && !items.some((x) => x && x.id === "uxkeys")) {
          // Hinter „Hinweise“: „Kurze Einführung“ (casora-panel-b-plus.js) rückt davor.
          const h = items.findIndex((x) => x && x.id === "hints");
          items = items.slice();
          items.splice(h + 1, 0, { id: "uxkeys", label: "Keyboard shortcuts", icon: "help", group: items[h].group });
          const pick = onPick;
          onPick = (id) => (id === "uxkeys" ? setTimeout(() => this._uxKeys(anchor), 60) : pick(id));
        }
        const r = orig.call(this, anchor, items, onPick, mopts);
        // Handy: die Zeitreise fügt casora-panel-versions.js ganz innen an – sie steht oben neben
        // Rückgängig und im Titelmenü, hier nicht noch einmal.
        // Ebenso Rückgängig und Suchen (beides oben); Wiederholen und „N Änderungen“ bleiben.
        if (phone) this._uxDropOpt(["Rewind…", "Rewind", "Undo", "Search…"]);
        return r;
      }
      return orig.call(this, anchor, items, onPick, mopts);
    });
    // Handy: im Raummenü stehen die Aktionen für diesen Raum oben – bei vielen Räumen lagen
    // „Raum ausblenden“ und „Umbenennen“ sonst unter der Liste, erst nach Scrollen erreichbar.
    wrap("_menuAt", (orig) => function (anchor, items, onPick, mopts) {
      if (on(this) && this.classList.contains("phone") && Array.isArray(items)
        && items.some((x) => x && x.id === "rename" && x.group === "This Room") && items.filter((x) => x && /^go:/.test(x.id || "")).length > 6) {
        const mine = items.filter((x) => x && x.group === "This Room");
        items = mine.concat(items.filter((x) => !(x && x.group === "This Room")));
      }
      return orig.call(this, anchor, items, onPick, mopts);
    });
    P._uxDropOpt = function (labels) {
      const menus = this.shadowRoot.querySelectorAll(".combo-menu");
      const menu = menus[menus.length - 1];
      if (!menu) return;
      const want = new Set(labels.concat(labels.map(tr)));
      menu.querySelectorAll(".combo-opt").forEach((o) => {
        const l = o.querySelector(".lbl");
        if (!l || !want.has(l.textContent.trim())) return;
        const g = o.dataset.g;
        o.remove();
        if (!menu.querySelector('.combo-opt[data-g="' + g + '"]')) menu.querySelectorAll('.combo-head[data-g="' + g + '"], .combo-sep[data-g="' + g + '"]').forEach((n) => n.remove());
      });
    };
    P._uxKeys = function (anchor) {
      const m = isMac();
      const K = [[m ? "⌘K" : "Ctrl+K", "Search"], [m ? "⌘Z" : "Ctrl+Z", "Undo"], [m ? "⇧⌘Z" : "Ctrl+Y", "Redo"],
        [m ? "⌘S" : "Ctrl+S", "Save"], ["Esc", "Close"], ["Enter", "Edit the selected item"],
        [m ? "⌥ ←/→" : "Alt+←/→", "Move a tile or badge"]];
      const box = document.createElement("div");
      const h = document.createElement("h4");
      h.textContent = tr("Keyboard shortcuts");
      const g = document.createElement("div");
      g.className = "uxkeys";
      K.forEach(([k, t]) => {
        const a = document.createElement("kbd");
        a.textContent = k;
        const b = document.createElement("span");
        b.textContent = tr(t);
        g.append(a, b);
      });
      box.setAttribute("data-no-i18n", "");
      box.append(h, g);
      if (this._mPop) this._mPop(anchor || this.shadowRoot.getElementById("more"), box, "uxkeyspop");
    };
    // Titelmenü: Zeitreise (auch am Handy) und am Handy „Dashboard öffnen“.
    wrap("_bDocItems", (orig) => function () {
      const items = orig.apply(this, arguments);
      if (!this._dashUrl || this._flowMode || !on(this)) return items;
      const out = items.slice();
      const at = out.findIndex((x) => x.id === "doc:qr" || x.id === "doc:addmobile" || x.id === "doc:delete");
      const g = (out[0] && out[0].group) || "This dashboard";
      const add = [];
      if (typeof this._cvFromMenu === "function" && !out.some((x) => x.id === "doc:versions")) add.push({ id: "doc:versions", label: "Rewind", icon: "clock", group: g });
      if (this.classList.contains("phone")) add.unshift({ id: "doc:open", label: "Open dashboard", icon: "open", group: g });
      out.splice(at >= 0 ? at : out.length, 0, ...add);
      return out;
    });
    wrap("_bDocPick", (orig) => function (id) {
      if (id === "doc:open") {
        this._bRooms = false;
        if (this._openDash) this._leaveSettingsOk().then((ok) => ok && this._openDash(true));
        return true;
      }
      return orig.apply(this, arguments);
    });
    P._uxMore = function () {
      const more = this.shadowRoot.getElementById("more");
      if (!more) return;
      const t = tr("Help & extras");
      if (more.title !== t) { more.title = t; more.setAttribute("aria-label", t); }
      // Handy: Zeitreise-Knopf neben Rückgängig (casora-panel-b-plus.js legt ihn an).
      if (this._bRewindBtn) this._bRewindBtn();
    };

    // ── Hinzufügen vom Gerät her (V-04) ─────────────────────────────────
    // Alle Geräte, die eine Kachel tragen können: [{entity, name, area, roomIndex, type, kind, fresh, suggested}]
    P._uxDevices = function () {
      const h = this._hass || {};
      const I = W.__casoraPanelInternals || {};
      const R = h.entities || {}, D = h.devices || {}, S = h.states || {}, A = h.areas || {};
      const rooms = rooms$(this);
      const types = (I.TILE_TYPES || []).filter((t) => !t.hidden && (!t.onlyIf || t.onlyIf(h)));
      const typeIds = new Set(types.map((t) => t.id));
      const label = (id) => { const t = types.find((x) => x.id === id); return t ? tr(t.label) : ""; };
      const A2 = W.casoraAssist;
      const used = A2 && A2.usedEntities ? A2.usedEntities(rooms, h) : new Set();
      // Vorschläge des Geräte-Assistenten: Geräte ohne Kachel, mit erkannter Art (Drucker, Waschmaschine …).
      let sugg = [];
      try { sugg = A2 && A2.suggest ? A2.suggest(h, rooms.map((r) => ({ name: r.name, tiles: r.tiles || [] })), types) : []; } catch (e) { sugg = []; }
      const byEntity = new Map(sugg.map((x) => [x.entity, x]));
      const areaOf = (id) => { const e = R[id]; return (e && (e.area_id || (D[e.device_id] || {}).area_id)) || null; };
      const roomOfArea = new Map();
      rooms.forEach((r, i) => { const a = this._roomArea ? this._roomArea(r) : null; if (a && !roomOfArea.has(a)) roomOfArea.set(a, i); });
      const out = [];
      const seen = new Set();
      // Config/diagnostic entities stay out, device_trackers not (HA marks them all diagnostic, issue #25).
      const category = I.listCategory || ((id, e) => e.entity_category);
      // first: the given name wins over the registry's (a Decision sensor's registry name is „Decision“, Prüfrunde u08-01).
      const push = (id, name, suggested, first) => {
        if (seen.has(id) || !S[id]) return;
        const e = R[id];
        if (e && (e.hidden || category(id, e) || e.disabled_by)) return;
        // Frigate camera (only Frigate sets device_class "camera"): the community card, if it is added.
        // Birdseye (combined view) has neither camera_name nor client_id – no single Frigate camera (as 23-frigate.js F.is).
        const fa = S[id].attributes || {};
        // A camera the assistant suggests as a plain camera still becomes the community card when it is added
        // (before, the Reolink doorbell stayed "Camera" and was missing as a doorbell).
        const cam = !suggested || suggested === "casora_camera";
        const frig = cam && id.startsWith("camera.") && typeIds.has("casora_frigate")
          && fa.device_class === "camera" && !/birdseye/i.test(id)
          && (fa.camera_name || /^(unavailable|unknown)$/.test(String(S[id].state))) ? "casora_frigate" : null;
        // Reolink-Türklingel: die Community-Karte, wenn sie hinzugefügt ist – je Gerät eine Kamera (sub vor main,
        // 24-klingel.js liveCam; vorher stand die Klingel zweimal in der Liste).
        const bell = cam && !frig && id.startsWith("camera.") && typeIds.has("casora_reolink_doorbell") && bellCam(h, id)
          ? "casora_reolink_doorbell" : null;
        const type = typeFor(id, typeIds, frig || bell || suggested);
        if (!type) return;
        seen.add(id);
        const aid = areaOf(id);
        const ri = aid && roomOfArea.has(aid) ? roomOfArea.get(aid) : -1;
        // Vom Nutzer vergebener Name aus der Entitäten-Registry zuerst („Stehlampe“ statt „Lightstrip“).
        const own = e && typeof e.name === "string" && e.name.trim();
        const dv = e && e.device_id && D[e.device_id];
        // A scene is a scene, not an "Entity with buttons" (E15, T14).
        const scene = id.startsWith("scene.");
        out.push({ entity: id, name: (first && name) || own || name || (S[id].attributes || {}).friendly_name || id, area: aid && A[aid] ? A[aid].name : "",
          dev: dv ? String(dv.name_by_user || dv.name || "") : "", scene,
          roomIndex: ri, type, kind: scene ? tr("Scene") : label(type), fresh: !used.has(id), suggested: !!suggested, here: ri === this._room,
          // Entität ohne Gerät, aber selbst einem Bereich zugeordnet: bewusst dorthin gelegt – zählt
          // als „neu“ (Nutzertest: Liste „Neu in Schlafzimmer“ blieb leer).
          loose: !!(e && !e.device_id && e.area_id),
          words: (WORDS[type] || "") + " " + ((S[id].attributes || {}).friendly_name || "") });
      };
      // Coffee machine: one tile per device on its status sensor (else power/drinks, a named plug's switch); the power
      // switch is then not offered again as a switch.
      if (typeIds.has("casora_coffee")) coffeeAnchors(h).forEach((x) => { push(x.anchor, x.name, "casora_coffee"); x.also.forEach((id) => seen.add(id)); });
      // Pet tracker (community card, when added): one tile per Tractive device_tracker, named like the pet - HA names
      // the tracker after its hardware ("Tracker 1A2B3C4D"), the pet's name is on the device behind it (issue #25).
      if (typeIds.has("casora_pet") && I.isPetTracker) Object.keys(S).forEach((id) => {
        if (I.isPetTracker(h, id)) push(id, I.petName(h, id), "casora_pet");
      });
      // Chart (community card #50, when added): the CPU load of every System-Monitor-like device (translation_key
      // processor_use) – every other numeric sensor would flood the list; those are picked in the tile's own field.
      if (typeIds.has("casora_chart")) Object.keys(S).forEach((id) => {
        if (id.startsWith("sensor.") && (R[id] || {}).translation_key === "processor_use") push(id, "", "casora_chart");
      });
      // Velair (community card #32, when added): every climate Velair plans as this card instead of the plain thermostat.
      if (typeIds.has("casora_velair") && W.casoraVelairFind) W.casoraVelairFind.climates(h).forEach((id) => push(id, "", "casora_velair"));
      // Smart Heating Control (community card #240, when added): one tile per room on its Decision sensor (casoraShcFind),
      // named after the room (the sensor itself is „<room> Decision“).
      if (typeIds.has("casora_smart_heating") && W.casoraShcFind) W.casoraShcFind.rooms(h).forEach((id) => push(id, String(((S[id] || {}).attributes || {}).room_name || ""), "casora_smart_heating", true));
      // TV remote (community card #269, when added): every remote of the Android TV Remote integration, named after its
      // device (the TV).
      if (typeIds.has("casora_tv_remote") && W.casoraTvRemoteFind) W.casoraTvRemoteFind.remotes(h).forEach((id) => {
        const dv = D[(R[id] || {}).device_id];
        push(id, dv ? String(dv.name_by_user || dv.name || "") : "", "casora_tv_remote");
      });
      // Shopping list (community card #82, when added): Bring! lists and to-do lists named like a shopping list – other
      // to-do lists (chores, projects) are picked in the tile's own field.
      if (typeIds.has("casora_shopping")) Object.keys(S).forEach((id) => {
        if (id.startsWith("todo.") && ((R[id] || {}).platform === "bring" || /einkauf|shopping|grocer|kaufen/i.test(id + " " + ((S[id].attributes || {}).friendly_name || "")))) push(id, "", "casora_shopping");
      });
      // Kettle (community card #87, when added): one tile per kettle on its water temperature (casoraKettleFind).
      if (typeIds.has("casora_kettle") && W.casoraKettleFind) W.casoraKettleFind.all(h).forEach((k) => push(k.anchor, "", "casora_kettle"));
      // Heat pump (issue 132): climates that look like one (name, or water_heater and compressor on the same device).
      if (typeIds.has("casora_heat_pump") && W.casoraHeatPumpFind) Object.keys(S).forEach((id) => {
        if (id.startsWith("climate.") && W.casoraHeatPumpFind.isPump(h, id)) push(id, "", "casora_heat_pump");
      });
      // Smart meter (card request 208, when added): one tile per meter on its anchor (casoraSmartMeterFind).
      if (typeIds.has("casora_smart_meter") && W.casoraSmartMeterFind) W.casoraSmartMeterFind.all(h).forEach((m) => push(m.anchor, "", "casora_smart_meter"));
      // CO detector (community card 124, when added): every carbon monoxide sensor (device_class) as this card.
      if (typeIds.has("casora_co")) Object.keys(S).forEach((id) => {
        if (id.startsWith("sensor.") && (S[id].attributes || {}).device_class === "carbon_monoxide") push(id, "", "casora_co");
      });
      // Waste (E03/E04): one entry for the whole collection, found by its bins' names too ("Bioabfall"). Anchored on the
      // waste calendar or the first bin sensor; picking it adds the waste tile, which finds bins and calendar itself.
      if (typeIds.has("casora_trash") && !rooms.some((r) => (r.tiles || []).some((t) => isTrashTile(t)))) {
        const bins = Object.keys(S).filter((id) => id.startsWith("sensor.") && ((R[id] || {}).platform === "waste_collection_schedule"
          || (S[id].attributes || {}).daysTo !== undefined));
        const cal = Object.keys(S).find((id) => id.startsWith("calendar.") && ((R[id] || {}).platform === "waste_collection_schedule"
          || /abfall|m(ü|ue)ll|waste|trash|garbage/i.test(id + " " + ((S[id].attributes || {}).friendly_name || ""))));
        const anchor = cal || bins.sort()[0];
        if (anchor && !seen.has(anchor)) {
          seen.add(anchor);
          const home = rooms.findIndex((r) => I.isHomeRoom && I.isHomeRoom(r, rooms));
          out.push({ entity: anchor, name: label("casora_trash"), area: "", dev: "", roomIndex: home, type: "casora_trash",
            kind: label("casora_trash"), fresh: true, suggested: true, here: home === this._room, loose: false, waste: true,
            words: (WORDS.casora_trash || "") + " " + bins.map((id) => (S[id].attributes || {}).friendly_name || "").join(" ") });
        }
      }
      sugg.forEach((x) => push(x.entity, x.name, x.type));
      Object.keys(S).forEach((id) => { if (ADD_DOMAINS.indexOf(id.split(".")[0]) >= 0) push(id, "", byEntity.has(id) ? byEntity.get(id).type : null); });
      // Buttons and switches of a device that already has its own card (lawn mower, coffee machine, pet with the tracker
      // behind it) are part of that card, not offered again on their own.
      const owned = new Set();
      out.filter((x) => OWN_CARDS.has(x.type)).forEach((x) => {
        const d = (R[x.entity] || {}).device_id;
        if (d) { owned.add(d); if (D[d] && D[d].via_device_id) owned.add(D[d].via_device_id); }
      });
      return out.filter((x) => !/^(entity_actions|casora_switch)$/.test(x.type) || !owned.has((R[x.entity] || {}).device_id));
    };

    // Die bisherige Typauswahl („Andere Kachelart …“) – unverändert aus casora-panel-b.js.
    const addTile0 = P._bAddTile;
    P._uxAddByType = function () { return addTile0.apply(this, arguments); };
    P._bAddTile = function () {
      if (!on(this) || !this._state) return addTile0.apply(this, arguments);
      return this._uxAdd();
    };

    // o (1.4, Karussell): {title, onPick(c), onClose()} – Gerät wählen statt Kachel anlegen.
    P._uxAdd = function (o) {
      o = o || {};
      if (!this._state) return;
      if (this._mCss) this._mCss();
      this._uxCss();
      if (this._openCombo) this._openCombo();
      if (this._mPopClose) this._mPopClose();
      if (this._bToastHide) this._bToastHide();
      const root = this.shadowRoot;
      if (root.querySelector(".uxadd")) { root.querySelector(".uxadd input").focus(); return; }
      // Immer nur ein Blatt: am Handy schließt das Inhalt-Blatt, bevor dieses aufgeht.
      if (this.classList.contains("phone") && this.classList.contains("binsp")) this._bClose();
      const phone = this.classList.contains("phone");
      const from = root.activeElement;
      const room = room$(this);
      const roomName = this._uxRoomName();
      const I = W.__casoraPanelInternals || {};
      const overview = !!(room && I.isHomeRoom && I.isHomeRoom(room, rooms$(this)) && !(this._roomArea && this._roomArea(room)));
      const all = this._uxDevices();
      const box = document.createElement("div");
      box.className = "msearch uxadd";
      box.innerHTML = '<div class="mbox" role="dialog" aria-modal="true"><div class="uxaddh"><b></b></div><div class="mfield">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
        + '<input type="text" enterkeyhint="go" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="uxres" aria-autocomplete="list">'
        + '<span class="mesc">esc</span></div><div class="mres" id="uxres" role="listbox"></div><div class="uxmore"></div></div>';
      box.setAttribute("data-no-i18n", "");
      box.querySelector(".uxaddh b").textContent = tr(o.title || "What should go on the dashboard?");
      box.querySelector(".mbox").setAttribute("aria-label", tr(o.title || "What should go on the dashboard?"));
      const input = box.querySelector("input");
      input.placeholder = tr("Search a device, e.g. floor lamp");
      input.setAttribute("aria-label", tr("Search a device"));
      if (phone) box.querySelector(".mesc").remove();
      const res = box.querySelector(".mres");
      let list = [], at = 0, moreOpen = false;
      let picked = false;
      const close = (refocus) => {
        document.removeEventListener("keydown", esc, true);
        box.remove();
        if (refocus && from && from.focus) from.focus();
        if (o.onClose && !picked) o.onClose();
      };
      const pick = (c) => { picked = true; close(false); if (c.typeOnly) this._uxAddType(c.type); else if (o.onPick) o.onPick(c); else this._uxAddDevice(c); };
      const addTypes = ((I.TILE_TYPES || []).filter((t) => !t.hidden && (!t.onlyIf || t.onlyIf(this._hass))));
      const mark = () => {
        res.querySelectorAll(".mrow").forEach((b, k) => { b.classList.toggle("on", k === at); b.setAttribute("aria-selected", k === at ? "true" : "false"); });
        input.setAttribute("aria-activedescendant", "uxopt" + at);
        const cur = res.querySelector("#uxopt" + at);
        if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
      };
      const head = (t) => { const d = document.createElement("div"); d.className = "mhead"; d.textContent = t; res.appendChild(d); };
      const row = (c, k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mrow" + (k === at ? " on" : "");
        b.id = "uxopt" + k;
        b.setAttribute("role", "option");
        b.innerHTML = '<span class="mtx"><b></b><span class="msub"></span></span><span class="mkind"></span>';
        b.querySelector("b").textContent = c.name;
        if (c.typeOnly) {
          b.querySelector(".msub").textContent = tr("New tile of this type");
          b.querySelector(".mkind").textContent = tr("Tile type");
        } else {
          const where = c.area || tr("No area");
          // Same name and area twice ("Operation state · No area"): the device tells them apart (T14).
          const twin = c.dev && list.some((o) => o !== c && !o.typeOnly && o.name === c.name && (o.area || "") === (c.area || ""));
          const w2 = twin ? where + " \u00b7 " + c.dev : where;
          b.querySelector(".msub").textContent = c.fresh ? w2 : w2 + " \u00b7 " + tr("already has a tile");
          b.querySelector(".mkind").textContent = c.kind;
          // Für Profis: die Entitäts-ID beim Zeigen.
          b.title = c.entity;
        }
        b.onpointermove = () => { if (at !== k) { at = k; mark(); } };
        b.onclick = () => pick(c);
        res.appendChild(b);
      };
      const paint = () => {
        res.innerHTML = "";
        const q = input.value.trim();
        if (q) {
          const devs = rankDevices(all, q, 40);
          // Tile types by name and everyday words ("Abfall", "Diagramm"), below the devices (E03).
          const kinds = o.onPick ? [] : rankTypes(addTypes, q, 4).map((t) => ({ typeOnly: true, type: t.id, name: tr(t.label), entity: "" }));
          list = devs.concat(kinds);
          at = Math.min(at, Math.max(0, list.length - 1));
          if (!list.length) {
            const e = document.createElement("div");
            e.className = "mempty";
            e.textContent = tr("No device found. Try another word, or pick a tile type below.");
            res.appendChild(e);
          }
          devs.forEach(row);
          if (kinds.length) {
            if (devs.length) head(tr("Tile types"));
            kinds.forEach((c, k) => row(c, devs.length + k));
          }
        } else {
          // Leer: was neu ist und noch keine Kachel hat – im Raum bzw. in der Übersicht nach Raum.
          // Scenes are no new devices (E15): they stay findable by search.
          const fresh = all.filter((c) => c.fresh && (c.suggested || c.loose) && !c.scene);
          if (overview) {
            list = [];
            const order = rooms$(this).map((r, i) => i);
            const groups = new Map();
            fresh.forEach((c) => { const k = c.roomIndex; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); });
            const keys = [...groups.keys()].sort((a, b) => (a < 0 ? 999 : order.indexOf(a)) - (b < 0 ? 999 : order.indexOf(b)));
            keys.forEach((k) => { groups.get(k).slice(0, 6).forEach((c) => list.push(c)); });
            let last = null;
            list.forEach((c, k) => {
              const t = c.roomIndex >= 0 ? fill(tr("New in {room} – no tile yet"), { room: this._roomLabel(rooms$(this)[c.roomIndex]) })
                : tr("Without a room – no tile yet");
              if (t !== last) { last = t; head(t); }
              row(c, k);
            });
          } else {
            const part = newInRoom(all, this._room, 6);
            list = moreOpen ? part.shown.concat(part.rest) : part.shown;
            head(fill(tr("New in {room} – no tile yet"), { room: roomName }));
            list.forEach(row);
            if (part.rest.length && !moreOpen) {
              const b = document.createElement("button");
              b.type = "button";
              b.className = "uxmorerow";
              b.textContent = fill(tr("+{n} more"), { n: part.rest.length });
              b.setAttribute("aria-expanded", "false");
              b.onclick = () => { moreOpen = true; paint(); const r = res.querySelector("#uxopt" + part.shown.length); if (r) r.focus(); };
              res.appendChild(b);
            }
          }
          if (!list.length) {
            const e = document.createElement("div");
            e.className = "mempty";
            e.textContent = fill(tr(emptyRoomText(overview || !!(this._roomArea && this._roomArea(room)))), { room: roomName });
            res.appendChild(e);
          }
          at = Math.min(at, Math.max(0, list.length - 1));
        }
        mark();
      };
      // Unten klein: die übrigen Wege (Typauswahl bleibt erreichbar).
      const more = box.querySelector(".uxmore");
      const extra = (label, run, ok) => {
        if (ok === false || o.onPick) return;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "uxlink";
        b.textContent = tr(label);
        b.onclick = () => { close(false); run(); };
        more.appendChild(b);
      };
      extra("Other tile type…", () => this._uxAddByType());
      extra("Carousel…", () => { const r = room$(this); if (r && this._addCarousel) this._addCarousel(r); });
      extra("Scene from the current state…", () => this._bSceneFromState(), typeof this._bSceneFromState === "function"
        && !!(this._hass && this._hass.user && this._hass.user.is_admin));
      extra("Badge…", () => { this._bLeavePages && this._bLeavePages(); this._sel = null; this._group = "badges"; this._stackOpenReq = "badges"; this._bOpen = true; this._renderForm(); });
      extra("Custom card (YAML)…", () => { const r = room$(this); if (r && this._addCustomCard) this._addCustomCard(r); });
      // 1.5: Community (casora-panel-community.js) – Community-Karten und Kartenwunsch.
      extra("Community cards…", () => this._comCatalog(), typeof this._comCatalog === "function");
      extra("Request a card…", () => this._comWish(), typeof this._comWish === "function");
      input.addEventListener("input", () => { at = 0; paint(); });
      input.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
          ev.preventDefault();
          if (!list.length) return;
          at = (at + (ev.key === "ArrowDown" ? 1 : -1) + list.length) % list.length;
          mark();
        } else if (ev.key === "Enter") {
          ev.preventDefault();
          if (list[at]) pick(list[at]);
        }
      });
      const esc = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); close(true); } };
      document.addEventListener("keydown", esc, true);
      box.addEventListener("pointerdown", (ev) => { if (ev.target === box) close(true); });
      root.appendChild(box);
      // per-03 (10.10.2026): Fläche erst rechts der angedockten HA-Seitenleiste – sonst lag der Kasten
      // (Fenstermitte) am Tablet 1024 halb darunter.
      box.style.left = Math.max(0, Math.round(this.getBoundingClientRect().left)) + "px";
      paint();
      // Am Handy nicht gleich die Tastatur: erst sehen, was neu ist.
      if (!phone) setTimeout(() => input.focus(), 20);
    };

    // Gerät gewählt: Kachelart steht fest; liegt das Gerät in einem anderen Raum, kurz fragen wohin.
    // o.direct (aus der Suche ⌘K): ohne Rückfrage in den Raum des Geräts, sonst in den offenen Raum.
    P._uxAddDevice = async function (c, o) {
      const rooms = rooms$(this);
      let ri = this._room;
      if (o && o.direct) { if (c.roomIndex >= 0) ri = c.roomIndex; } else if (c.roomIndex >= 0 && c.roomIndex !== ri) {
        const res = await this._ask({
          title: tr("Where should the tile go?"),
          picks: [
            { id: "dev", title: fill(tr("In {room}"), { room: this._roomLabel(rooms[c.roomIndex]) }), sub: tr("Where the device is") },
            { id: "cur", title: fill(tr("In {room}"), { room: this._roomLabel(rooms[ri]) }), sub: tr("The room open now") },
          ],
          confirmLabel: tr("Add"),
        });
        if (!res || !res.pick) return;
        if (res.pick === "dev") ri = c.roomIndex;
      }
      const room = rooms[ri];
      const I = W.__casoraPanelInternals || {};
      const type = (I.TILE_TYPES || []).find((t) => t.id === c.type);
      if (!room || !type) return;
      const tile = I.newTile ? I.newTile(type) : { type: "custom:button-card", template: type.template, entity: "", name: tr(type.label) };
      // Waste: the tile finds bins and calendar itself (Automatic) – no device of its own.
      if (c.waste) { /* nothing to fill */ } else if (this._fillTile) this._fillTile(tile, type, c.entity); else tile.entity = c.entity;
      // Der Name ohne den Raum („Stehlampe Schlafzimmer“ im Schlafzimmer → „Stehlampe“).
      const B = W.casoraBasis;
      tile.name = window.casoraNoEval(B && B.shortName ? B.shortName(c.name, this._roomLabel(room)) : c.name);   // name from HA (HACS review 5)
      if (ri !== this._room) {
        this._room = ri;
        this._renderTabs();
      }
      room.tiles = room.tiles || [];
      if (this.classList.contains("phone")) this._bAfterAdd = { room, n: room.tiles.length };
      room.tiles.push(tile);
      // A lamp added later also goes on the Lights badge (casora-panel-basis.js addLight).
      if (c.type === "light" && B && B.addLight) B.addLight(this._hass, rooms, room, c.entity);
      this._markDirty();
      this._renderForm();
      this._rebuildPreview && requestAnimationFrame(() => this._rebuildPreview());
    };
    // A tile type from the search (E03): as "Other tile type…" → that type, in the open room.
    P._uxAddType = async function (id) {
      const I = W.__casoraPanelInternals || {};
      const room = room$(this);
      const type = (I.TILE_TYPES || []).find((t) => t.id === id);
      if (!room || !type || !this._addTileAsk) return;
      room.tiles = room.tiles || [];
      if (this.classList.contains("phone")) this._bAfterAdd = { room, n: room.tiles.length };
      if (!(await this._addTileAsk(room, type))) return;
      this._markDirty();
      this._renderForm();
      this._rebuildPreview && requestAnimationFrame(() => this._rebuildPreview());
    };
    P._uxAddBtn = function () {
      const tools = this.shadowRoot.querySelector(".btools");
      if (!tools || tools.querySelector('[data-b="add"]')) return;
      const list = tools.querySelector('[data-b="list"]');
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btool uxplus";
      b.dataset.b = "add";
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
      b.title = tr("Add a tile");
      b.setAttribute("aria-label", tr("Add a tile"));
      b.onclick = () => { this._bFrom = b; this._bAddTile(); };
      if (list) list.after(b); else tools.appendChild(b);
    };

    // ── Kachel-Editor gestuft (V-11) ──────────────────────────────────────
    const FOLD = "casora.studio.fold.";
    const foldGet = (k) => { try { return localStorage.getItem(FOLD + k) === "1"; } catch (e) { return false; } };
    const foldSet = (k, v) => { try { if (v) localStorage.setItem(FOLD + k, "1"); else localStorage.removeItem(FOLD + k); } catch (e) { /* nur jetzt */ } };
    const labelOf = (row) => { const l = row && row.querySelector(":scope > label, :scope > .lab"); return l ? l.textContent.trim() : ""; };
    const isLabel = (row, en) => { const t = labelOf(row); return t === en || t === tr(en); };
    // Eine aufklappbare Gruppe wie „Popup“ (gleiche Optik), Inhalt = nodes. key merkt sich offen/zu.
    // summary: the grey line shown while the row is closed, already translated.
    P._uxFold = function (key, title, nodes, cls, summary) {
      const det = document.createElement("div");
      det.className = "adv " + (cls || "");
      const sum = document.createElement("button");
      sum.className = "advsum";
      sum.type = "button";
      sum.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>';
      const lab = document.createElement("span");
      lab.textContent = tr(title);
      lab.setAttribute("data-no-i18n", "");
      const val = document.createElement("span");
      val.className = "uxsum";
      val.setAttribute("data-no-i18n", "");
      if (summary) val.textContent = summary;
      sum.append(lab, val);
      const body = document.createElement("div");
      body.className = "advbody";
      nodes.forEach((n) => body.appendChild(n));
      det.append(sum, body);
      const open = foldGet(key);
      det.classList.toggle("open", open);
      sum.setAttribute("aria-expanded", open ? "true" : "false");
      sum.onclick = () => {
        const now = !det.classList.contains("open");
        foldSet(key, now);
        if (this._openAdv) this._openAdv(det, sum, now, true);
        else { det.classList.toggle("open", now); sum.setAttribute("aria-expanded", now ? "true" : "false"); }
      };
      return det;
    };
    // Zusammenfassung „Sichtbar & sicher“: wer, wo, Rückfrage (V-10 nennt es im Satz).
    P._uxVisSummary = function (shell) {
      const inner = (shell && shell.type === "conditional" && shell.card) || shell || {};
      const V = inner.variables || {}, SV = (shell && shell.variables) || {};
      const vis = Array.isArray(shell && shell.visibility) ? shell.visibility.find((x) => x && x.condition === "user" && Array.isArray(x.users)) : null;
      const ids = vis ? vis.users : [];
      const users = this._mUsersCache || [];
      const names = ids.map((id) => (users.find((u) => u.id === id) || {}).name).filter(Boolean);
      const surf = SV.surfaces || V.surfaces;
      // A tile switched off is seen by nobody, whatever else is set (Prüfrunde u02-07).
      if (V.enabled === false || SV.enabled === false) return tr("Hidden");
      const parts = [];
      parts.push(ids.length ? (names.length ? fill(tr("Only {names}"), { names: names.join(", ") }) : tr("Only some people")) : tr("Everyone"));
      parts.push(surf === "phone" ? tr("phone only") : surf === "desktop" ? tr("desktop only") : tr("everywhere"));
      if (V.view_only === true) parts.push(tr("view only"));
      else if (V.confirm_toggle === true) parts.push(tr("asks first"));
      if (shell && shell.type === "conditional") parts.push(tr("with a condition"));
      return parts.join(" \u00b7 ");
    };
    // Titel der Gruppe nach ihrem Inhalt: Rückfrage (.row.mask) und Halten (.row.mhold, casora-panel-b-mehr.js).
    const visTitle = (el) => {
      const asks = !!(el && el.querySelector(".row.mask"));
      const holds = !!(el && el.querySelector(".row.mhold"));
      return asks && holds ? "Visibility, ask first & hold" : asks ? "Visibility & ask first" : holds ? "Visibility & hold" : "Visibility";
    };
    P._uxVisTitle = visTitle;
    P._uxTileEditor = function () {
      if (!this._sel || this._sel.group !== "tiles") return;
      const box = this.shadowRoot.querySelector("#pane #band-tiles .tile.sel");
      const body = box && box.querySelector(":scope > .tbody");
      if (!body) return;
      // Schon gestuft (z. B. aus _bApply mitten im Zeichnen): später angefügte Gruppen
      // („Vor dem Schalten fragen“/„Wer sieht das?“, casora-panel-b-mehr.js) noch hineinholen.
      const room = room$(this);
      const shell = room && (room.tiles || []).find((t) => this._tileKey(t) === this._sel.key);
      const have = body.querySelector(":scope > .adv.uxvis");
      if (have) {
        const late = body.querySelector(":scope > .subcard.mgroup");
        if (late) have.querySelector(".advbody").appendChild(late);
        const lab = have.querySelector(".advsum > span");
        if (lab) lab.textContent = tr(visTitle(have.querySelector(".advbody")));
        const v = have.querySelector(".uxsum");
        if (v) v.textContent = this._uxVisSummary(shell);
        return;
      }
      const mg = body.querySelector(":scope > .subcard.mgroup");
      const optRows = [...body.querySelectorAll(":scope > .subcard > .row[data-opt]")];
      const showOn = optRows.find((r) => isLabel(r, "Show on"));
      const move = [];
      if (showOn) {
        // „Anzeigen auf“ samt seinem Hinweis (falls einer folgt).
        const next = showOn.nextElementSibling && showOn.nextElementSibling.classList.contains("hint") ? showOn.nextElementSibling : null;
        move.push(showOn);
        if (next) move.push(next);
      }
      if (mg) move.push(mg);
      // Anzeige-Bedingung (casora-panel.js, _condEditor): bei jeder Kachel hier, nicht oben.
      const ca = body.querySelector(".condarea");
      if (ca) move.push(ca);
      if (!move.length) return;
      // Mit „Vor dem Schalten fragen“ bzw. „Halten“ sagt der Titel das (Nutzertest 3: unter „Sichtbarkeit“ nicht vermutet).
      const det = this._uxFold("vis", visTitle(mg), move, "uxvis");
      // Vor „Popup“ (erste vorhandene Aufklapp-Gruppe), sonst ans Ende.
      const adv = body.querySelector(":scope > .adv");
      if (adv) adv.before(det); else body.appendChild(det);
      // Am Handy andere Bedingung gespeichert, oder gerade eine angelegt: aufgeklappt zeigen.
      const phoneDiff = ca && ca.querySelector(".condphone:not([hidden])");
      if ((phoneDiff || (this._pendingFirstCond && this._pendingFirstCond === this._sel.key)) && !det.classList.contains("open")) {
        det.classList.add("open");
        const s0 = det.querySelector(".advsum");
        if (s0) s0.setAttribute("aria-expanded", "true");
      }
      // Leere Optionen-Karte samt Überschrift weg.
      body.querySelectorAll(":scope > .subcard").forEach((c) => {
        if (!c.children.length) { const t = c.previousElementSibling; if (t && t.classList.contains("subtitle")) t.remove(); c.remove(); }
      });
      const sum = () => { const v = det.querySelector(".uxsum"); if (v) v.textContent = this._uxVisSummary(shell); };
      sum();
      // Schalter darin ändern die Zusammenfassung sofort (die Auswahl „Wer sieht das?“ beim nächsten Zeichnen).
      det.addEventListener("click", () => setTimeout(sum, 60));
      if (this._mUsers) this._mUsers().then((u) => { this._mUsersCache = u; sum(); });
      // „Popup“: Zusammenfassung rechts – Standard oder wie viel eigens gesetzt ist.
      const pop = [...body.querySelectorAll(":scope > .adv:not(.uxvis)")].find((a) => { const s2 = a.querySelector(".advsum span"); return s2 && (s2.textContent === "Popup" || s2.textContent === tr("Popup")); });
      if (pop && !pop.querySelector(".uxsum")) {
        const n = [...pop.querySelectorAll(".advbody input")].filter((i) => i.type !== "checkbox" && i.value && i.value.trim()).length;
        const v = document.createElement("span");
        v.className = "uxsum";
        v.setAttribute("data-no-i18n", "");
        v.textContent = n ? (n === 1 ? tr("1 set") : fill(tr("{n} set"), { n })) : tr("Standard");
        pop.querySelector(".advsum").appendChild(v);
      }
    };

    // ── Sichtbar & sicher (V-10) ──────────────────────────────────────────
    const usersOf = (shell) => {
      const c = shell && Array.isArray(shell.visibility) ? shell.visibility.find((x) => x && x.condition === "user" && Array.isArray(x.users)) : null;
      return c ? c.users : [];
    };
    // Ein Satz: wer, wo, Rückfrage.
    P._uxVisSentence = function (shell) {
      const inner = (shell && shell.type === "conditional" && shell.card) || shell || {};
      const V = inner.variables || {}, SV = (shell && shell.variables) || {};
      const ids = usersOf(shell);
      const names = ids.map((id) => ((this._mUsersCache || []).find((u) => u.id === id) || {}).name).filter(Boolean);
      const surf = SV.surfaces || V.surfaces;
      if (V.enabled === false || SV.enabled === false) return tr("Hidden – nobody sees this tile on the dashboard.");
      const who = ids.length ? fill(tr("Visible only to {names}"), { names: names.join(", ") || tr("some people") }) : tr("Everyone sees this tile");
      const where = surf === "phone" ? tr("on the phone only") : surf === "desktop" ? tr("on the desktop only") : tr("on desktop and phone");
      let out = who + " – " + where + ".";
      if (V.view_only === true) out += " " + tr("It only shows, nothing switches.");
      else if (V.confirm_toggle === true) out += " " + tr("The dashboard asks before switching.");
      if (shell && shell.type === "conditional") out += " " + tr("It only shows when its condition is met.");
      return out;
    };
    wrap("_uxTileEditor", (orig) => function () {
      const r = orig.apply(this, arguments);
      const det = this.shadowRoot.querySelector("#pane #band-tiles .tile.sel .adv.uxvis");
      const room = room$(this);
      const shell = det && room && (room.tiles || []).find((t) => this._tileKey(t) === this._sel.key);
      if (det && shell) {
        const body = det.querySelector(".advbody");
        let p0 = body.querySelector(":scope > .uxvissent");
        if (!p0) { p0 = document.createElement("div"); p0.className = "uxvissent"; p0.setAttribute("data-no-i18n", ""); body.insertBefore(p0, body.firstChild); }
        p0.textContent = this._uxVisSentence(shell);
        // Namen der Benutzer kommen nach: dann Satz und Zusammenfassung noch einmal.
        if (!this._mUsersCache && this._mUsers && !this._uxUsersAsked) {
          this._uxUsersAsked = true;
          this._mUsers().then((u) => { this._mUsersCache = u; this._uxUsersAsked = false; if (u && u.length) this._uxTileEditor(); });
        }
      }
      return r;
    });

    // Raum (Darstellung): „Wer sieht das?“ und „Raum vorübergehend ausblenden“ unter einer Überschrift.
    P._uxRoomVis = function () {
      const pane = this.shadowRoot.getElementById("pane");
      const app = pane && pane.querySelector('[data-k="Appearance"]');
      const room = room$(this);
      const who = app && app.querySelector(".mwho");
      const I = W.__casoraPanelInternals || {};
      if (!who || !room || app.querySelector(".uxroomvis") || (I.isHomeRoom && I.isHomeRoom(room, rooms$(this)))) return;
      const head = document.createElement("div");
      head.className = "subhead uxroomvis";
      head.textContent = tr("Visibility");
      head.setAttribute("data-no-i18n", "");
      who.before(head);
      const row = document.createElement("div");
      row.className = "row";
      const l = document.createElement("label");
      l.textContent = tr("Hide this room for now");
      l.setAttribute("data-no-i18n", "");
      const hidden = !!(room.variables || {}).casora_hidden;
      const sw = this._boolSwitch(hidden, false, (v) => this._mHideRoom && this._mHideRoom(this._room, v), tr("Hide this room for now"));
      row.append(l, sw);
      const h = document.createElement("div");
      h.className = "hint";
      h.setAttribute("data-no-i18n", "");
      h.textContent = tr("It disappears from the dashboard and comes back exactly as it is – nothing gets deleted.");
      who.after(row, h);
    };

    // Vorschau: Auge an Kacheln, die nicht alle überall sehen, und „Ansehen als …“.
    P._uxMarkPreview = function () {
      const map = this.shadowRoot.querySelector(".card.map");
      const room = room$(this);
      if (!map || !room) return;
      const as = this._uxAs || null;
      const tiles = room.tiles || [];
      map.querySelectorAll(".mtile[data-mk^='t:'], .mtile[data-jump]").forEach((el) => {
        const key = el.dataset.mk ? el.dataset.mk.slice(2) : el.dataset.jump;
        const t = tiles.find((x) => this._tileKey(x) === key);
        if (!t) { el.classList.remove("uxlim", "uxashide"); return; }
        const inner = (t.type === "conditional" && t.card) || t;
        const V = inner.variables || {}, SV = t.variables || {};
        const ids = usersOf(t);
        const lim = !!(ids.length || SV.surfaces || V.surfaces || V.confirm_toggle === true || V.view_only === true || t.type === "conditional");
        el.classList.toggle("uxlim", lim && !el.classList.contains("bghost"));
        if (lim && !el.dataset.uxtip) { el.dataset.uxtip = "1"; el.title = this._uxVisSentence(t); }
        el.classList.toggle("uxashide", !!as && ids.length > 0 && ids.indexOf(as) < 0);
      });
      const bu = (room.variables || {}).casora_badge_users || {};
      // Sicherheits-Badge: zählt wie im Dashboard nur, was dieser Mensch an Kacheln sehen darf
      // (casora_entity_users, casora-core.js) – ohne Sichtbares verschwindet es auch hier.
      let secGone = false;
      if (as) {
        const eu = {};
        rooms$(this).forEach((r) => (r.tiles || []).forEach((t) => {
          const inn = (t.type === "conditional" && t.card) || t;
          const ids = usersOf(t);
          if (ids.length && typeof inn.entity === "string") eu[inn.entity] = (eu[inn.entity] || []).concat(ids);
        }));
        const RV = room.variables || {};
        const sec = [RV.security_lock_entity, RV.security_lock_entity_2].concat(RV.security_locks || [], RV.security_cameras || [],
          [1, 2, 3, 4, 5, 6, 7, 8].map((i) => RV["security_entity_" + i])).filter(Boolean);
        secGone = sec.length > 0 && sec.every((id) => eu[id] && eu[id].indexOf(as) < 0);
      }
      map.querySelectorAll('.pbadge[data-mk^="b:"]').forEach((el) => {
        const bid = String(el.dataset.mk).replace(/^b:/, "").split(":")[0];
        const ids = Array.isArray(bu[bid]) ? bu[bid] : [];
        el.classList.toggle("uxashide", !!as && ((ids.length > 0 && ids.indexOf(as) < 0) || (bid === "security" && secGone)));
      });
      // Aufgeklappte Unter-Badges gehören zur offenen Badge: ist sie für diesen Menschen weg, die Zeile
      // auch (Nutzertest 5, H-T4: „Schloss 1 entriegelt“ stand bei „Ansehen als: Kind“ weiter da).
      map.querySelectorAll(".mini-subs").forEach((sub) => {
        const host = sub.parentElement || map;
        const open = host.querySelector('.mini-badges .pbadge.open') || map.querySelector('.mini-badges .pbadge.open');
        sub.classList.toggle("uxashide", !!as && !!open && open.classList.contains("uxashide"));
      });
      // The room bar shows only the rooms this person sees, as on their dashboard (Prüfrunde u10-04); the room at hand
      // stays (with the sentence below), the Studio's room list is untouched.
      const allR = rooms$(this);
      const hideAs = (W.__casoraPanelInternals || {}).hiddenFromAs || (() => false);
      map.querySelectorAll(".mini-tab[data-ri]").forEach((el) => {
        const r = allR[+el.dataset.ri];
        el.classList.toggle("uxashide", !!as && r !== room && hideAs(r, as));
      });
      // Raum für diesen Menschen nicht sichtbar: ein Satz über der Vorschau.
      const canvas = this.shadowRoot.querySelector(".canvas");
      let note = canvas && canvas.querySelector(".uxasnote");
      const ru = (room.variables || {}).casora_users || [];
      const user = as && (this._mUsersCache || []).find((u) => u.id === as);
      const roomHidden = !!as && ((ru.length && ru.indexOf(as) < 0) || (room.variables || {}).casora_hidden);
      if (roomHidden && canvas) {
        if (!note) { note = document.createElement("div"); note.className = "uxasnote"; note.setAttribute("data-no-i18n", ""); const pl = canvas.querySelector(".plinth"); if (pl) pl.before(note); else canvas.appendChild(note); }
        note.textContent = fill(tr("{name} does not see this room"), { name: user ? user.name : "" });
      } else if (note) note.remove();
    };
    P._uxAsChip = function () {
      const canvas = this.shadowRoot.querySelector(".canvas");
      const row = canvas && canvas.querySelector(".segrow");
      if (!row || !(this._hass && this._hass.user && this._hass.user.is_admin)) return;
      let chip = row.querySelector(".uxas");
      if (!chip) {
        chip = document.createElement("button");
        chip.type = "button";
        chip.className = "uxas";
        chip.setAttribute("aria-haspopup", "menu");
        chip.setAttribute("data-no-i18n", "");
        chip.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 20a6.5 6.5 0 0 0-3-5.5"/></svg><span class="uxaslab"></span>';
        chip.onclick = async () => {
          const users = this._mUsers ? await this._mUsers() : [];
          this._mUsersCache = users;
          const me = this._hass.user.id;
          const items = [{ id: "", label: tr("Me (everything)"), checked: !this._uxAs }]
            .concat(users.filter((u) => u.id !== me).map((u) => ({ id: u.id, label: u.name, checked: this._uxAs === u.id })));
          this._menuAt(chip, items, (id) => {
            this._uxAs = id || null;
            // Badge-Texte (z. B. „1 Schloss“) neu zählen – nur, was dieser Mensch sieht.
            if (this._rebuildPreview) this._rebuildPreview();
            this._uxPaintAs();
          });
        };
        const hid = row.querySelector(".bhid");
        if (hid) hid.before(chip); else row.appendChild(chip);
      }
      this._uxPaintAs();
    };
    P._uxPaintAs = function () {
      const chip = this.shadowRoot.querySelector(".canvas .segrow .uxas");
      const user = this._uxAs && (this._mUsersCache || []).find((u) => u.id === this._uxAs);
      if (chip) {
        const t = fill(tr("View as: {name}"), { name: user ? user.name : tr("Me") });
        chip.querySelector(".uxaslab").textContent = t;
        chip.title = t + " – " + tr("how the dashboard looks for another Home Assistant user");
        chip.setAttribute("aria-label", t);
        chip.classList.toggle("on", !!user);
      }
      this._uxMarkPreview();
    };
    wrap("_bDecorate", (orig) => function () {
      const r = orig.apply(this, arguments);
      try { if (on(this)) { this._uxCss(); this._uxAsChip(); this._uxMarkPreview(); this._uxHover(); } } catch (e) { console.warn("Casora Studio:", e); }
      return r;
    });

    // „Raum löschen“: zuerst „Lieber nur ausblenden“ – oft ist nur „im Winter weg“ gemeint.
    wrap("_roomMenuAction", (orig) => async function (id, i) {
      const rooms = rooms$(this);
      const r = rooms[i];
      const I = W.__casoraPanelInternals || {};
      if (id !== "delete" || !on(this) || !r || !this._mHideRoom || (I.isHomeRoom && I.isHomeRoom(r, rooms))
        || (this._roomDeleteBlock && this._roomDeleteBlock(i))
        // Already hidden: offering to hide it makes no sense, the plain question asks (Prüfrunde u02-11).
        || (r.variables && r.variables.casora_hidden)) return orig.apply(this, arguments);
      const res = await this._ask({
        title: fill(tr("Delete “{room}”?"), { room: this._roomLabel(r) }),
        message: tr("Deleted for good when you save. Only not needed for a while? Hide it – it comes back exactly as it is."),
        confirmLabel: tr("Just hide it"),
        altLabel: tr("Delete"),
        extend: ({ acts }) => { const a = acts.querySelector(".askalt"); if (a) a.classList.add("danger"); },
      });
      if (!res) return undefined;
      if (res === true) return this._mHideRoom(i, true);
      // Löschen: die eigene Rückfrage des Panels ist schon beantwortet.
      const ask = this._ask;
      this._ask = () => Promise.resolve(true);
      try { return await orig.call(this, id, i); } finally { this._ask = ask; }
    });

    // ── Anklickbares zeigt sich (V-12) ────────────────────────────────────
    const HOV = { photo: "Change the photo", room: "Room name and photo", weather: "Weather", time: "Time", np: "Now Playing" };
    P._uxHover = function () {
      const map = this.shadowRoot.querySelector(".card.map");
      if (!map || map._uxHov) return;
      map._uxHov = true;
      const tag = () => {
        let t = this.shadowRoot.querySelector(".uxhov");
        if (!t) { t = document.createElement("div"); t.className = "uxhov"; t.setAttribute("aria-hidden", "true"); t.setAttribute("data-no-i18n", ""); this.shadowRoot.appendChild(t); }
        return t;
      };
      const hide = () => { const t = this.shadowRoot.querySelector(".uxhov"); if (t) t.classList.remove("on"); };
      map.addEventListener("pointerover", (ev) => {
        if (ev.pointerType !== "mouse" || this.classList.contains("phone") || !on(this)) return;
        const el = ev.target.closest && ev.target.closest("[data-mk], [data-pv]");
        if (!el) return hide();
        const mk = el.dataset.mk || "", pv = el.dataset.pv || "";
        let text = "";
        if (el.classList.contains("bghost")) text = tr("Hidden tile – edit");
        else if (el.classList.contains("ghost") && el.classList.contains("mtile")) text = tr("Add a tile");
        else if (mk.indexOf("t:") === 0) text = tr("Edit tile");
        else if (mk.indexOf("b:") === 0) text = tr("Edit badge");
        else if (HOV[pv]) text = tr(HOV[pv]);
        if (!text) return hide();
        const r = el.getBoundingClientRect();
        if (r.width < 24 || r.height < 14) return hide();
        const t = tag();
        t.textContent = text;
        // Oben links im Teil, bei kleinen Teilen (Badges) darüber.
        const small = r.height < 44;
        t.style.left = Math.round(r.left + (small ? 0 : 8)) + "px";
        t.style.top = Math.round(small ? r.top - 24 : r.top + 8) + "px";
        t.classList.add("on");
      });
      map.addEventListener("pointerleave", hide);
      map.addEventListener("pointerdown", hide);
    };
    // Foto-Bereich der Darstellung: zwei sichtbare Knöpfe.
    P._uxPhotoBtns = function () {
      const pane = this.shadowRoot.getElementById("pane");
      const shots = pane && pane.querySelector('[data-k="Appearance"] .shots');
      if (!shots || (shots.nextElementSibling && shots.nextElementSibling.classList.contains("uxphoto"))) return;
      const box = document.createElement("div");
      box.className = "uxphoto";
      const mk = (label, run) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = tr(label);
        b.setAttribute("data-no-i18n", "");
        b.onclick = run;
        box.appendChild(b);
      };
      mk("Choose a photo", () => {
        const row = shots.previousElementSibling;
        const c = row && (row.querySelector(".combo input") || row.querySelector(".combo"));
        if (c) { c.focus && c.focus(); c.click(); }
      });
      // Ask day or night first: the button used to hit the day slot, so a night photo replaced the day one.
      mk("Upload your own", (ev) => {
        const btn = ev.currentTarget;
        const slots = shots.querySelectorAll(".shot");
        const items = [{ id: "0", label: tr("Day") }, { id: "1", label: tr("Night") }];
        this._menuAt(btn, items, (id) => { const d = slots[Number(id)]; if (d) d.click(); });
      });
      shots.after(box);
    };

    // ── Tablet: Beschriftungen nach Platz (V-13) ───────────────────────────
    // Wie _bFitTools (casora-panel-b.js) gemessen, aber in Stufen: 1 = Suche nur als Lupe,
    // 2 = dazu Raum und Einstellungen nur als Symbol, 3 = alle als Symbol mit kleiner Beschriftung
    // darunter, 4 = alle nur als Symbol (btight).
    P._uxTight = function () {
      const tools = this.shadowRoot.querySelector(".btools");
      const row = tools && tools.parentElement;
      if (!row || !tools.getClientRects().length) return false;
      const tr0 = tools.getBoundingClientRect();
      let next = tools.nextElementSibling;
      while (next && (!next.getClientRects().length || next.getBoundingClientRect().width < 2)) next = next.nextElementSibling;
      const lab = row.querySelector("#roomtitle .rt-label");
      const pill = [...this.shadowRoot.querySelectorAll(".navpill")].find((x) => x.getClientRects().length && x.getBoundingClientRect().left > tr0.left);
      return row.scrollWidth > row.clientWidth + 1 || tools.scrollWidth > tools.clientWidth + 1 || !!(next && next.getBoundingClientRect().left < tr0.right + 8)
        || !!(lab && lab.scrollWidth > lab.clientWidth + 1) || !!(pill && pill.getBoundingClientRect().left < tr0.right + 20);
    };
    // Gemessen wird mit dem längsten Raumnamen des Dashboards (Nutzertest 4: bei „Wohnzimmer“
    // verschwanden die Beschriftungen, bei „Flur“ standen sie da). Letzte Stufe: auch der Raumname
    // nur als Symbol – vorher lagen Lupe und Zahnrad hochkant übereinander.
    // Vergleich 06.10. (#f7): Statt nur Symbolen (Stufe 2/3) zeigt der Raumknopf den Raumnamen,
    // die übrigen Knöpfe nur ihr Symbol (uxsr). Passt der Name nicht ganz, kürzt er sich mit „…“
    // (voller Name im Tooltip und für Screenreader). Erst wenn kaum etwas vom Namen bliebe: nur Symbole.
    const roomFits = (self) => {
      const rl = self.shadowRoot.querySelector('.btools [data-b="rooms"] .blabel');
      if (self._uxTight()) return false;
      return !rl || rl.clientWidth >= Math.min(48, rl.scrollWidth);
    };
    // Feste Plätze (Nutzertest 7): Der Raumknopf behält die Breite, die er mit dem längsten Raumnamen
    // hat – sonst wanderten Liste, Plus, Dashboard und Zahnrad mit jedem Raumwechsel.
    const pinRoomWidth = (self) => {
      const rb = self.shadowRoot.querySelector('.btools [data-b="rooms"]');
      if (!rb || self.classList.contains("phone") || !rb.getClientRects().length) return;
      rb.style.width = Math.ceil(rb.getBoundingClientRect().width) + "px";
      rb.style.flex = "none";
    };
    wrap("_bFitTools", (orig) => function () {
      this.classList.remove("uxs1", "uxs2", "uxs3", "uxsr", "uxsrp");
      const rb0 = this.shadowRoot.querySelector('.btools [data-b="rooms"]');
      if (rb0) { rb0.style.width = ""; rb0.style.flex = ""; }
      const ra0 = this.shadowRoot.querySelector('.btools [data-b="roomact"]');
      if (ra0) ra0.style.marginRight = "";
      const lab = this.shadowRoot.querySelector('.btools [data-b="rooms"] .blabel');
      const keep = lab ? lab.textContent : null;
      if (lab && this._state) {
        let long = keep;
        (this._state.compact.rooms || []).forEach((x) => { const t = this._roomLabel(x); if (t && t.length > long.length) long = t; });
        lab.textContent = long;
      }
      try {
        const r = orig.apply(this, arguments);
        if (!this.classList.contains("btight") || this.classList.contains("phone")) { pinRoomWidth(this); return r; }
        this.classList.remove("btight");
        this.classList.add("uxs1");
        if (!this._uxTight()) { pinRoomWidth(this); return r; }
        // Weiter mit dem längsten Raumnamen gemessen (gleiche Leiste in jedem Raum, rb15);
        // gekürzt mit „…“ ist erlaubt, solange genug vom Namen bleibt.
        this.classList.add("uxsr");
        // Name gekürzt: erst das „+“ weichen lassen (der Platz „Kachel hinzufügen“ bleibt in der Vorschau).
        const rl = this.shadowRoot.querySelector('.btools [data-b="rooms"] .blabel');
        if (rl && rl.scrollWidth > rl.clientWidth + 1) this.classList.add("uxsrp");
        if (roomFits(this)) { pinRoomWidth(this); return r; }
        this.classList.remove("uxsr", "uxsrp");
        this.classList.add("btight", "uxs1", "uxs2");
        pinRoomWidth(this);
        return r;
      } finally {
        if (lab && keep !== null) lab.textContent = keep;
        // P-V3 (1.3): ⋯ direkt hinter dem Namen – den festen Platz (längster Name) hält der Abstand hinter ⋯.
        const rbx = this.shadowRoot.querySelector('.btools [data-b="rooms"]');
        const ra = this.shadowRoot.querySelector('.btools [data-b="roomact"]');
        if (ra) ra.style.marginRight = "";
        if (rbx && ra && rbx.style.width && !this.classList.contains("phone")) {
          const W = parseFloat(rbx.style.width);
          rbx.style.width = "";
          const w = rbx.getBoundingClientRect().width;
          if (w > W) rbx.style.width = W + "px";
          // Ungerundet: gerundet wanderten Liste, Dashboard und Zahnrad je nach Name um bis zu 1 px (rb22).
          else ra.style.marginRight = (W - w) + "px";
        }
      }
    });

    wrap("_markDirty", (orig) => function () {
      const r = orig.apply(this, arguments);
      // Satz „Alle sehen diese Kachel …“ gleich mitziehen (Nutzertest 7: blieb nach „Wer sieht das?“ stehen).
      try { this._uxVisRefresh(); } catch (e) { /* egal */ }
      return r;
    });
    P._uxVisRefresh = function () {
      const p0 = this.shadowRoot.querySelector("#pane #band-tiles .tile.sel .adv.uxvis .uxvissent");
      const room = room$(this);
      if (!p0 || !room || !this._sel || this._sel.group !== "tiles") return;
      const shell = (room.tiles || []).find((t) => this._tileKey(t) === this._sel.key);
      if (!shell) return;
      p0.textContent = this._uxVisSentence(shell);
      const v = p0.closest(".adv.uxvis").querySelector(".uxsum");
      if (v && this._uxVisSummary) v.textContent = this._uxVisSummary(shell);
    };
    // ── Anschließen ─────────────────────────────────────────────────────
    const after = (name) => wrap(name, (orig) => function () {
      const r = orig.apply(this, arguments);
      try { if (this.classList.contains("bmode")) this._uxPaint(); } catch (e) { console.warn("Casora Studio:", e); }
      if (r && typeof r.then === "function") r.then(() => { try { if (this.classList.contains("bmode")) this._uxPaint(); } catch (e) { /* egal */ } });
      return r;
    });
    ["_renderForm", "_bApply", "_bRoomsPaint", "_csOpenPage", "_cuOpenPage", "_cvRender"].forEach(after);
  });
})();
