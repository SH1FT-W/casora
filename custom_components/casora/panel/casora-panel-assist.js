// Geräte-Assistent für das Casora-Studio.
//
// „Ich habe ein neues Gerät – bau es ein“: Der Assistent sucht Geräte aus HAs
// Registry, die noch auf keiner Kachel des Dashboards stehen, ordnet sie über den
// HA-Bereich einem Raum zu und schlägt einen Kacheltyp vor (Domain, bei
// bekannten Geräten der translation_key – Drucker, Geschirrspüler …). Man kann
// je Gerät den Typ ändern oder es weglassen. Optional: ein Satz wie „Bau den
// Luftreiniger im Büro ein“ – mit KI (HA ai_task, falls eingerichtet), sonst
// über Namen von Gerät und Raum.
//
// Eingebaut wird wie im Editor von Hand: Kacheln kommen in den Raum, das
// Dashboard ist „geändert“, Rückgängig funktioniert, gespeichert wird mit Speichern.
(() => {
  if (window.casoraAssist) return;

  // Kacheltyp je Domain (Reihenfolge = Vorrang, wenn ein Gerät mehrere hat).
  const BY_DOMAIN = [
    ["climate", "thermostat"], ["vacuum", "vacuum"], ["lawn_mower", "casora_lawn_mower"], ["alarm_control_panel", "casora_alarm"],
    ["lock", "lock"], ["cover", "cover"], ["media_player", "media"], ["camera", "casora_camera"],
    ["fan", "fan"], ["humidifier", "humidifier"], ["light", "light"],
  ];
  // Besondere Geräte über sprachunabhängige Schlüssel der Integration.
  // Für Gerätekacheln zählt der Zustand, nicht Energie- oder Leistungszähler.
  // Reihenfolge = Vorrang: erst der Gesamtzustand, eine Phase („aktuelle Phase“) nur zur Not.
  const STATE_LIKE = [/(^|_)(zustand|betriebszustand|operation_state|washer_state|dryer_state|state)$/i,
    /(^|_)status$/i, /(^|_)(program_phase|phase)$/i];
  // keys: the integration's translation_key, in this order (main entity first) – WashData washer_state.
  // keyNeedsName: the key alone is not enough (WashData calls a dryer "washer_state" too).
  // notName: devices with this name are something else.
  // Printers and dishwashers come from the shared finder (printerOf, dishwashers below), not from here.
  const SPECIAL = [
    { type: "@air_purifier", name: /luftrein|purifier|air ?clean/i, domain: "fan" },
    { type: "casora_washer", keys: ["washer_state", "sensor_operation_state", "operation_state"], keyNeedsName: true,
      name: /wasch(?!trockn)|washer|washing/i, domain: "sensor", prefer: STATE_LIKE },
    { type: "casora_dryer", keys: ["dryer_state", "washer_state", "sensor_operation_state", "operation_state"], keyNeedsName: true,
      name: /trockner|dryer/i, domain: "sensor", prefer: STATE_LIKE },
  ];
  // Erste Entität zum ersten passenden Muster (Liste = Vorrang).
  const firstBy = (list, tests, of) => { for (const t of tests) { const hit = list.find((e) => t(of(e))); if (hit) return hit; } return null; };

  function norm(s) {
    return String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  }

  // Alle Entitäten, die im Dashboard schon vorkommen (Kacheln, Variablen, Listen).
  function usedEntities(rooms, hass) {
    const used = new Set();
    const states = hass.states || {};
    JSON.stringify(rooms, (k, v) => {
      if (typeof v === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(v) && states[v]) used.add(v);
      return v;
    });
    // A light group on the dashboard already shows its members (nested groups too, Prüfrunde u01-01).
    const open = [...used];
    while (open.length) {
      const id = open.pop();
      if (!/^(light|group)\./.test(id)) continue;
      const m = ((states[id] || {}).attributes || {}).entity_id;
      (Array.isArray(m) ? m : []).forEach((x) => { if (typeof x === "string" && states[x] && !used.has(x)) { used.add(x); open.push(x); } });
    }
    return used;
  }

  // Entitäten eines Geräts – über den Geräte-Finder (scripts/local/00-finder.js),
  // der im Panel aber nicht immer geladen ist; dann direkt aus der Registry.
  function devEntities(hass, id) {
    if (window.casoraDevice) return window.casoraDevice.entities(hass, id, { children: false });
    const R = hass.entities || {}, S = hass.states || {};
    return Object.keys(R).filter((eid) => R[eid] && R[eid].device_id === id && !R[eid].hidden).sort().map((eid) => ({
      entity_id: eid, key: R[eid].translation_key || null, domain: eid.split(".")[0],
      device_id: id, dc: ((S[eid] || {}).attributes || {}).device_class, category: R[eid].entity_category || null,
    }));
  }

  function devName(d) { return (d && (d.name_by_user || d.name)) || ""; }

  // Devices behind a hub (Hue bridge, Zigbee coordinator, Matter bridge …) carry via_device_id. They count when they
  // have something to operate; parts of another device (printer camera, AMS, dock) stay out.
  const VIA_DOMAINS = new Set(["light", "cover", "lock", "climate", "fan", "humidifier", "media_player", "vacuum", "lawn_mower"]);
  // A ceiling fan or a garage door with a light: the light gets its own tile next to the device's tile.
  const LIGHT_TOO = new Set(["fan", "cover"]);

  // Vorschläge: [{id, device, name, room, area, type, entity, reason}]
  function suggest(hass, rooms, types) {
    const D = hass.devices || {}, A = hass.areas || {};
    const used = usedEntities(rooms, hass);
    const typeIds = new Set(types.map((t) => t.id));
    // „@name“: Casora-Typ über das Etikett finden (ids sind in Casora nicht festgeschrieben).
    const alias = {};
    types.forEach((t) => { if (/air purifier/i.test(t.label)) alias["@air_purifier"] = t.id; });
    Object.keys(alias).forEach((k) => typeIds.add(k));
    const roomOfArea = (aid) => {
      const an = norm((A[aid] || {}).name);
      return an ? rooms.find((r) => norm(r.name) === an) || null : null;
    };
    const out = [];
    // Waschmaschine/Trockner über den gemeinsamen Finder (scripts/local/00-finder.js):
    // offizielle Hersteller-Integration vor WashData, je Bereich nur die beste Quelle.
    const LF = window.casoraLaundryFind;
    const laundry = new Map(LF ? LF.all(hass).map((c) => [c.device, c]) : []);
    // Dishwashers: the shared recognition (Home Connect, Miele …) – an oven or coffee machine with the same
    // operation_state key is no dishwasher, whatever its name (issue #48 follow-up: a Spanish "Horno").
    const dishes = new Map(LF && LF.dishwashers ? LF.dishwashers(hass).map((c) => [c.device, c]) : []);
    // Ovens: the shared finder (casoraOvenFind in 00-finder.js) – Home Connect core / Local, by the cavity or an oven programme.
    const OF = window.casoraOvenFind;
    const ovens = new Map(OF ? OF.all(hass).map((c) => [c.device, c]) : []);
    const FF = window.casoraFridgeFind;
    const fridges = new Map(FF ? FF.all(hass).map((c) => [c.device, c]) : []);
    // Coffee machines: the anchors of the coffee card (casora-panel-b-ux.js coffeeAnchors, same rules as 25-coffee.js) –
    // the maker's integration, else a plug on a device named like a coffee machine.
    const coffee = new Map(typeIds.has("casora_coffee") && typeof window.__casoraCoffeeAnchors === "function"
      ? window.__casoraCoffeeAnchors(hass).map((c) => [c.device, c]) : []);
    // 3D printers: the printer card's rule and table (casoraDevice.isPrinter/printerFields in 00-finder.js);
    // the main entity is the print status, else the stage.
    const CD = window.casoraDevice;
    const printerOf = (id, list) => {
      if (!CD || !CD.isPrinter || !CD.isPrinter(hass, id)) return null;
      const PF = CD.printerFields || {};
      const keys = [].concat((PF.status || {}).keys || [], (PF.stage || {}).keys || []);
      return firstBy(list.filter((e) => e.domain === "sensor"), keys.map((k) => (x) => x === k), (e) => e.key);
    };
    Object.keys(D).forEach((id) => {
      const d = D[id];
      if (!d || d.entry_type === "service" || d.disabled_by) return;
      const list = devEntities(hass, id).filter((e) => !e.category && (hass.states || {})[e.entity_id]);
      if (d.via_device_id && !list.some((e) => VIA_DOMAINS.has(e.domain))) return;
      // Already on the dashboard: any entity except measurements (power sensors land in the room's energy list
      // on their own and used to hide the lamp of the same plug or dimmer).
      if (!list.length || list.some((e) => used.has(e.entity_id) && !/^(sensor|binary_sensor)$/.test(e.domain))) return;
      // Dasselbe Wäschegerät über eine schwächere Quelle (WashData neben der Hersteller-Integration): weglassen.
      if (LF && !laundry.has(id) && LF.classify(hass, id)) return;
      let name = devName(d);
      let type = null, entity = null, reason = "";
      const lc = laundry.get(id);
      if (lc) {
        const t = lc.role === "dryer" ? "casora_dryer" : "casora_washer";
        if (typeIds.has(t)) { type = t; entity = lc.state; reason = "key"; }
      }
      const dw = !type && dishes.get(id);
      if (dw && typeIds.has("casora_dishwasher")) { type = "casora_dishwasher"; entity = dw.state; reason = "key"; }
      const ov = !type && ovens.get(id);
      if (ov && typeIds.has("casora_oven")) { type = "casora_oven"; entity = ov.anchor; reason = "key"; }
      // Fridges and freezers: the shared finder (casoraFridgeFind in 00-finder.js) – Liebherr, Home Connect, a device named
      // like a fridge; its main entity (zone temperature, setpoint or door) is the tile's entity.
      const fr = !type && fridges.get(id);
      if (fr && typeIds.has("casora_fridge")) { type = "casora_fridge"; entity = fr.anchor; reason = fr.source === "generic" ? "name" : "key"; }
      const cof = !type && coffee.get(id);
      if (cof) { type = "casora_coffee"; entity = cof.anchor; reason = cof.plug ? "name" : "key"; }
      const pr = !type && typeIds.has("casora_3d_printer") && printerOf(id, list);
      if (pr) { type = "casora_3d_printer"; entity = pr.entity_id; reason = "key"; }
      for (const s of SPECIAL) {
        if (type) break;
        if (!typeIds.has(s.type)) continue;
        if (LF && (s.type === "casora_washer" || s.type === "casora_dryer")) continue;
        if (s.notName && s.notName.test(name)) continue;
        const named = !!(s.name && s.name.test(name));
        const inDomain = list.filter((e) => !s.domain || e.domain === s.domain);
        const byKey = s.keys && (!s.keyNeedsName || named)
          ? firstBy(inDomain, s.keys.map((k) => (x) => x === k), (e) => e.key) : null;
        // Nur über den Namen: bei Typen ohne Schlüssel, oder mit Vorrangliste für den Zustand.
        const same = !byKey && named && (!s.keys || s.prefer) ? inDomain : [];
        const byName = same.length ? ((s.prefer && firstBy(same, s.prefer.map((re) => (x) => re.test(x)), (e) => e.key || "")
          || s.prefer && firstBy(same, s.prefer.map((re) => (x) => re.test(x)), (e) => e.entity_id))
          || same.find((e) => !/energy|energie|power|leistung|verbrauch|kosten|cost/i.test(e.entity_id)) || same[0]) : null;
        const hit = byKey || byName;
        if (hit) { type = s.type; entity = hit.entity_id; reason = byKey ? "key" : "name"; break; }
      }
      // Robot vacuum maps and printer cameras are no surveillance cameras – the same rule as the Cameras tile
      // (casoraDevice.notSurveillance in scripts/local/00-finder.js).
      const isCam = (x) => x.domain === "camera" && !(CD && CD.notSurveillance && CD.notSurveillance(hass, x.entity_id, true));
      if (!type) {
        for (const [dom, t] of BY_DOMAIN) {
          const e = list.find((x) => x.domain === dom && (dom !== "camera" || isCam(x)));
          if (e && typeIds.has(t)) { type = t; entity = e.entity_id; reason = "domain"; break; }
        }
      }
      if (!type) return;
      if (alias[type]) type = alias[type];
      // Geräte, die nach ihrer Adresse heißen (z. B. „127_0_0_1“ bei Generic-Kameras):
      // lieber den Namen der Entität zeigen.
      if (/^[\d_.:\-]+$/.test(name) || /^(\d{1,3}[._]){3}\d{1,3}/.test(name)) {
        const fn = (((hass.states || {})[entity] || {}).attributes || {}).friendly_name;
        if (fn) name = fn;
      }
      // Room from the entity's own area first (a two-channel dimmer can light two rooms), else the device's.
      const R = hass.entities || {};
      const areaOf = (eid) => ((R[eid] || {}).area_id) || d.area_id;
      // Every light of the device as its own tile: one per channel, plus the light of a fan or garage door.
      const lights = type === "light" || LIGHT_TOO.has(type) ? list.filter((e) => e.domain === "light" && !used.has(e.entity_id)) : [];
      if (typeIds.has("light") && (lights.length > 1 || (lights.length && type !== "light"))) {
        if (type !== "light" && !used.has(entity)) {
          const r0 = roomOfArea(areaOf(entity));
          out.push({ id, device: id, name, room: r0 ? r0.name : null, area: (A[areaOf(entity)] || {}).name || null, type, entity, reason, rank: 9 });
        }
        lights.forEach((e) => {
          const fn = (((hass.states || {})[e.entity_id] || {}).attributes || {}).friendly_name;
          const ri = roomOfArea(areaOf(e.entity_id));
          out.push({ id: id + ":" + e.entity_id, device: id, name: (lights.length > 1 || type !== "light") && fn ? fn : name,
            room: ri ? ri.name : null, area: (A[areaOf(e.entity_id)] || {}).name || null, type: "light", entity: e.entity_id, reason: "domain", rank: 9 });
        });
        return;
      }
      if (used.has(entity)) return;
      const room = roomOfArea(areaOf(entity));
      // One physical device through two integrations (maker integration + WashData, no area): only once, the better
      // source wins (rank 0 = maker, 1 = WashData). Only when the ranks differ; equal ranks are two real devices
      // that merely share a name (e.g. speakers named after the room) and both stay.
      const rank = lc ? lc.rank : dw ? dw.rank : 9;
      const dup = out.findIndex((x) => x.type === type && x.rank !== rank && norm(x.name) === norm(name) && x.area === ((A[areaOf(entity)] || {}).name || null));
      if (dup >= 0 && !(out[dup].rank > rank)) return;
      if (dup >= 0) out.splice(dup, 1);
      out.push({ id, device: id, name, room: room ? room.name : null, area: (A[areaOf(entity)] || {}).name || null, type, entity, reason, rank });
    });
    // Weather stations: sensors only, often modules behind a base – found by what they measure (wind or rain together
    // with the outdoor air, casoraWeatherStationFind), one tile per station while none of its tiles is there.
    const WF = window.casoraWeatherStationFind;
    if (WF && typeIds.has("casora_weather_station")) WF.all(hass).forEach((s) => {
      const d = D[s.device] || {}, e = (hass.entities || {})[s.anchor] || {}, aid = e.area_id || d.area_id, r = roomOfArea(aid);
      // Already there, also when the tile stands on another sensor of the same station.
      const R = hass.entities || {}, there = /casora_weather_station/.test(JSON.stringify(rooms)) && [...used].some((x) => R[x] && s.devices.indexOf(R[x].device_id) >= 0);
      if (d.disabled_by || there || used.has(s.anchor)) return;
      out.push({ id: s.device, device: s.device, name: devName(d), room: r ? r.name : null, area: (A[aid] || {}).name || null,
        type: "casora_weather_station", entity: s.anchor, reason: "key", rank: 9 });
    });
    // Fußball: Team-Tracker-Sensoren haben kein Gerät – je Team eine Fußball-Kachel, vorgeschlagen für die
    // Startseite („Zuhause“). Erkannt an der Integration, sonst an den Attributen des Sensors.
    if (typeIds.has("casora_football")) {
      const R = hass.entities || {}, S = hass.states || {};
      const home = rooms.find((r) => r.path === "home") || rooms[0] || null;
      Object.keys(S).filter((eid) => /^sensor\./.test(eid)).sort().forEach((eid) => {
        const r = R[eid] || {}, a = (S[eid] || {}).attributes || {};
        if (!(window.casoraTeamTracker && window.casoraTeamTracker(r, S[eid])) || r.hidden || r.disabled_by || used.has(eid) || r.device_id) return;
        out.push({ id: eid, device: null, name: a.friendly_name || eid, room: home ? home.name : null, area: null,
          type: "casora_football", entity: eid, reason: "key", rank: 9 });
      });
    }
    // Pulse: one tile for the whole house on Home, while there is no Pulse tile yet and the Pulse card counts Pulse as
    // installed (casoraPulseInstalled). The main entity is Pulse's "Problems" sensor (integration + translation_key,
    // not the entity id); without it empty ("Automatic").
    if (typeIds.has("casora_pulse") && window.casoraPulseInstalled && window.casoraPulseInstalled(hass)
      && !JSON.stringify(rooms).includes("casora_pulse")) {
      const R = hass.entities || {}, S = hass.states || {};
      const eid = Object.keys(R).sort().find((id) => R[id] && R[id].platform === "pulse" && R[id].translation_key === "problems" && S[id]);
      if (!eid || !used.has(eid)) {
        const home = rooms.find((r) => r.path === "home") || rooms[0] || null;
        out.push({ id: eid || "casora_pulse", device: null, name: "Pulse", room: home ? home.name : null, area: null,
          type: "casora_pulse", entity: eid || "", reason: "key", rank: 9 });
      }
    }
    // Solar-Tipp und Raumklima kommen nicht von selbst dazu – nur über „Kachel hinzufügen“.
    // Räume in Dashboard-Reihenfolge, darin nach Name.
    const order = new Map(rooms.map((r, i) => [r.name, i]));
    out.sort((a, b) => (order.has(a.room) ? order.get(a.room) : 999) - (order.has(b.room) ? order.get(b.room) : 999)
      || a.name.localeCompare(b.name));
    return out;
  }

  // Alltagswörter je Kacheltyp – damit „Spülmaschine“ den Geschirrspüler findet.
  const SYNONYMS = {
    casora_dishwasher: ["spuelmaschine", "geschirrspueler", "spueler", "dishwasher"],
    casora_oven: ["backofen", "ofen", "herd", "oven"],
    casora_fridge: ["kuehlschrank", "kuehl", "gefrierschrank", "gefrier", "tiefkuehl", "fridge", "freezer", "refrigerator"],
    casora_washer: ["waschmaschine", "waesche", "washer", "washing"],
    casora_dryer: ["trockner", "waeschetrockner", "dryer"],
    vacuum: ["sauger", "staubsauger", "saugroboter", "roboter", "wischer", "vacuum", "robot"],
    casora_3d_printer: ["drucker", "3d", "printer"],
    thermostat: ["heizung", "thermostat", "fussbodenheizung", "heizkoerper", "heating"],
    light: ["licht", "lampe", "leuchte", "light", "lamp"],
    cover: ["jalousie", "rollladen", "rollo", "markise", "blind", "shade"],
    lock: ["schloss", "tuerschloss", "lock"],
    media: ["fernseher", "tv", "lautsprecher", "homepod", "sonos", "speaker", "musik"],
    casora_camera: ["kamera", "camera", "klingel", "doorbell"],
    fan: ["ventilator", "fan"],
    casora_weather_station: ["wetterstation", "wetter", "windmesser", "regenmesser", "weather", "station"],
  };
  const PURIFIER = ["luftreiniger", "purifier", "luft"];
  // Füllwörter zählen nicht („den“ steckt sonst in „Fussbodenheizung“).
  const STOP = new Set(("der die das den dem des ein eine einen einem einer im in ins am an auf aus bei mit "
    + "und oder zu zum zur von vom fuer ich habe hab hat neu neue neuer neues bau baue bitte mal sie es er "
    + "da dort hier the a an to in on of and add new my please it put").split(" "));

  // Ohne KI: Wörter aus dem Satz mit Geräte- und Raumnamen abgleichen.
  function localMatch(text, items, rooms, types) {
    const words = norm(text).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
    if (!words.length) return null;
    const purifierId = ((types || []).find((t) => /air purifier/i.test(t.label)) || {}).id;
    const syn = (type) => (type === purifierId ? PURIFIER : SYNONYMS[type] || []);
    const score = (s) => words.filter((w) => w.length > 2 && norm(s).includes(w)).length;
    const typeScore = (type) => (words.some((w) => syn(type).some((x) => w.includes(x) || (x.length > 3 && x.includes(w) && w.length > 3))) ? 1 : 0);
    const room = rooms.map((r) => [r, score(r.name)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1])[0];
    // Wörter, die den Raum nennen, zählen nicht für den Gerätenamen („Jalousie Küche“).
    const roomWords = room ? words.filter((w) => w.length > 2 && norm(room[0].name).includes(w)) : [];
    const nameScore = (s) => words.filter((w) => w.length > 2 && !roomWords.includes(w) && norm(s).includes(w)).length;
    const picks = items.map((it) => [it, nameScore(it.name) + typeScore(it.type)
        + (room && it.room === room[0].name ? 0.5 : 0) + (it.area ? score(it.area) * 0.1 : 0)])
      .filter((x) => x[1] >= 1).sort((a, b) => b[1] - a[1]);
    if (!picks.length) return null;
    const best = picks[0][1];
    return { ids: picks.filter((x) => x[1] >= best).map((x) => x[0].id), room: room ? room[0].name : null, via: "local" };
  }

  // Mit KI: HA ai_task (Einstellungen → KI-Aufgaben). Antwort als feste Struktur.
  async function aiMatch(hass, text, items, rooms, types) {
    const ents = Object.keys(hass.states || {}).filter((e) => e.startsWith("ai_task."));
    if (!ents.length) return null;
    const lines = items.map((it) => `${it.id} | ${it.name} | Raum: ${it.room || it.area || "-"} | Typ: ${it.type}`);
    const res = await hass.callWS({
      type: "execute_script",
      sequence: [{
        action: "ai_task.generate_data",
        data: {
          task_name: "Casora Geräte-Assistent",
          instructions: "Ein Nutzer richtet sein Home-Assistant-Dashboard ein und schreibt: \"" + text + "\"\n\n"
            + "Welche dieser Geräte meint er? Gib ihre IDs zurück. Nennt er einen Raum, gib ihn genau wie in der Raumliste zurück. "
            + "Nennt er eine Kachelart, gib die passende Typ-ID zurück.\n\nGeräte (ID | Name | Raum | Typ):\n" + lines.join("\n")
            + "\n\nRäume: " + rooms.map((r) => r.name).join(", ")
            + "\nTyp-IDs: " + types.map((t) => t.id + " (" + t.label + ")").join(", "),
          entity_id: ents[0],
          structure: {
            ids: { selector: { text: { multiple: true } }, description: "IDs der gemeinten Geräte" },
            room: { selector: { text: {} }, description: "Raum oder leer" },
            type: { selector: { text: {} }, description: "Typ-ID oder leer" },
          },
        },
        response_variable: "r",
      }, { stop: "done", response_variable: "r" }],
    });
    const data = (res && res.response && res.response.data) || {};
    const ids = [].concat(data.ids || []).map(String).filter((id) => items.some((it) => it.id === id));
    if (!ids.length) return null;
    const room = rooms.find((r) => norm(r.name) === norm(data.room)) ? rooms.find((r) => norm(r.name) === norm(data.room)).name : null;
    const type = types.some((t) => t.id === data.type) ? data.type : null;
    return { ids, room, type, via: "ai" };
  }

  // „Bau den Luftreiniger im Büro ein“ bei drei Luftreinigern im Haus: Die KI nennt
  // gern alle gleichartigen Geräte. Steht eins davon schon im genannten Raum, ist es gemeint;
  // sonst gehen Geräte ohne Raum vor.
  function narrowToRoom(ids, room, items) {
    if (!room || ids.length < 2) return ids;
    const of = (id) => items.find((x) => x.id === id) || {};
    const here = ids.filter((id) => of(id).room === room);
    if (here.length) return here;
    const free = ids.filter((id) => !of(id).room);
    return free.length ? free : ids;
  }

  // Kind of a suggestion for the assistant's filter chips (03.11.2026, owner: filter and tick instead of all at once).
  function kindOf(type) {
    const t = String(type || "");
    if (t === "light") return "lamps";
    if (/^(thermostat|fan|air_purifier|humidifier|@air_purifier)$/.test(t)) return "climate";
    if (t === "media") return "media";
    if (/^(lock|lock_group|casora_camera|camera|casora_alarm)$/.test(t)) return "security";
    if (t === "cover") return "blinds";
    if (/^(vacuum|casora_lawn_mower|casora_washer|casora_dryer|casora_dishwasher|casora_oven|casora_fridge|casora_coffee|casora_3d_printer)$/.test(t)) return "household";
    return "other";
  }
  // Parts of a lamp: a device with several lights (a Govee strip's segments, a ceiling light's outer ring) offers each
  // one; the parts start unticked. A part is named like the device's main light plus a word ("Deckenleuchte
  // Außenring" beside "Deckenleuchte"), or like a segment/zone/ring. Returns Map id → name of what it belongs to.
  const PART_RE = /\b(segment|seg\.)\s*\d+\b|au(ß|ss)enring|innenring|lampenfl(ä|ae)che|\bzone\s*\d+\b/i;
  function partsOf(hass, items) {
    const out = new Map(), byDev = new Map();
    (items || []).forEach((it) => {
      if (it.type !== "light" || !it.device) return;
      if (!byDev.has(it.device)) byDev.set(it.device, []);
      byDev.get(it.device).push(it);
    });
    byDev.forEach((list, dev) => {
      if (list.length < 2) return;
      const dn = devName(((hass && hass.devices) || {})[dev]);
      let main = list.find((it) => norm(it.name) === norm(dn)) || null;
      if (!main) {
        const short = list.slice().sort((a, b) => a.name.length - b.name.length)[0];
        if (list.every((it) => it === short || norm(it.name).startsWith(norm(short.name) + " "))) main = short;
      }
      list.forEach((it) => {
        if (it === main) return;
        const sub = main && norm(it.name).startsWith(norm(main.name) + " ");
        if (sub || PART_RE.test(it.name)) out.set(it.id, main ? main.name : dn || it.name);
      });
    });
    return out;
  }
  // Ticked at the start: everything with a room, except parts of a lamp.
  function defaultOn(hass, items) {
    const parts = partsOf(hass, items);
    return new Map((items || []).map((it) => [it.id, !!it.room && !parts.has(it.id)]));
  }

  // A plan from casora.setup_plan (issue 131, setup_plan.py) as rows of the device assistant. A device the
  // assistant lists already keeps its row (same device and main entity), otherwise the plan adds one; the plan sets
  // room (the dashboard room named like the HA area, as for suggestions), type and name.
  // Returns { extra: rows to add, set: Map id → { room, type, name }, focus: ids of the plan, in plan order }.
  function planItems(hass, plan, all, rooms, types) {
    const A = (hass && hass.areas) || {};
    const typeIds = new Set((types || []).map((t) => t.id));
    const extra = [], set = new Map(), focus = [];
    ((plan && plan.rooms) || []).forEach((pr) => {
      const an = norm((A[pr.area_id] || {}).name || pr.area);
      const room = an ? (rooms || []).find((r) => norm(r.name) === an) || null : null;
      (pr.tiles || []).forEach((t) => {
        if (!t || !t.main_entity || !t.device_id) return;
        const same = (x) => x.device === t.device_id && x.entity === t.main_entity;
        let it = (all || []).find(same) || extra.find(same);
        if (!it) {
          it = { id: "plan:" + t.device_id + ":" + t.main_entity, device: t.device_id, name: t.name || t.device || t.main_entity,
            room: room ? room.name : null, area: (A[pr.area_id] || {}).name || pr.area || null, type: t.tile,
            entity: t.main_entity, reason: "plan", rank: 9 };
          extra.push(it);
        }
        if (set.has(it.id)) return;
        set.set(it.id, { room: room ? room.name : null, type: typeIds.has(t.tile) ? t.tile : it.type, name: t.name || it.name });
        focus.push(it.id);
      });
    });
    return { extra, set, focus };
  }

  window.casoraAssist = { suggest, localMatch, aiMatch, usedEntities, narrowToRoom, kindOf, partsOf, defaultOn, planItems };

  customElements.whenDefined("casora-panel").then(() => {
    const P = customElements.get("casora-panel").prototype;
    if (P._casoraAssist) return;

    // Welcher Badge-Bereich zu einem Kacheltyp gehört (für die Badges nach dem Einbauen).
    const BADGE_OF_TYPE = { light: "lights", thermostat: "climate", lock: "security", lock_group: "security",
      casora_camera: "security", camera: "security", media: "media" };

    P._casoraAssist = function (o) {
      o = o || {};
      const I = window.__casoraPanelInternals;
      const s0 = this._state;
      if (!s0 || !s0.compact) return;
      const rooms = s0.compact.rooms;
      const types = I.TILE_TYPES.filter((t) => !t.hidden && (!t.onlyIf || t.onlyIf(this._hass)));
      const all = suggest(this._hass, rooms, types);
      // A plan from the user's own assistant (o.plan, casora.setup_plan): its rows, with its rooms, types and names.
      const plan = o.plan ? planItems(this._hass, o.plan, all, rooms, types) : null;
      if (plan) {
        plan.extra.forEach((it) => all.push(it));
        all.forEach((it) => { const v = plan.set.get(it.id); if (v) it.name = v.name; });
      }
      // Ticked: what gets built. Parts of a lamp (segments, rings) start unticked, the rest with a room ticked.
      const parts = partsOf(this._hass, all);
      const on0 = defaultOn(this._hass, all);
      const picks = new Map(all.map((it) => [it.id, { on: on0.get(it.id), room: it.room, type: it.type }]));
      if (plan) plan.set.forEach((v, id) => picks.set(id, { on: !!v.room, room: v.room, type: v.type }));
      let focus = plan ? plan.focus : null; // what the request (or the plan) is about: only these devices are shown
      let kind = "";    // filter chip, "" = all kinds
      let query = "";   // search in names and entity ids
      // Collapsed room groups: on opening only rooms with a ticked device are open (owner 03.11.2026).
      const folded = new Set();
      all.forEach((it) => folded.add(picks.get(it.id).room || ""));
      all.forEach((it) => { if (picks.get(it.id).on) folded.delete(picks.get(it.id).room || ""); });
      // Every group with a plan row starts open – also "Not in a room yet" (area without a room here).
      if (plan) plan.focus.forEach((id) => folded.delete(picks.get(id).room || ""));

      if (!this.shadowRoot.getElementById("casora-assist-css")) {
        const st = document.createElement("style");
        st.id = "casora-assist-css";
        st.textContent = ".frow.casora-arow{flex-wrap:wrap;row-gap:8px}"
          + ".frow.casora-arow .rtext{flex:1 1 0;min-width:0}"
          + ".casora-sels{display:flex;gap:8px;flex:1 1 100%;min-width:0}"
          + ".casora-sels>.combo{flex:1 1 0;min-width:0;width:auto;max-width:none}"
          // Am Handy sind Felder sonst weiß wie die Karte, in der sie hier liegen.
          + ":host(.phone) .casora-sels>.combo>input{background:var(--casora-studio-field,rgba(118,118,128,0.12))}"
          // Tick per device, room header with count and All/None, kind chips (03.11.2026).
          + ".casora-acheck{flex:0 0 26px;width:26px;height:26px;border-radius:50%;border:2px solid var(--line-strong,rgba(0,0,0,.25));"
          + "background:transparent;display:grid;place-items:center;padding:0;cursor:pointer;color:#fff;margin-right:2px}"
          + ".casora-acheck svg{width:15px;height:15px;opacity:0}"
          + ".casora-acheck[aria-checked=true]{background:var(--accent);border-color:var(--accent)}"
          + ".casora-acheck[aria-checked=true] svg{opacity:1}"
          + ".frow.casora-arow.off .rtext{opacity:.55}"
          + ".casora-apart{font-size:12px;color:var(--ink-3,var(--secondary-text-color))}"
          + ".casora-ahead{display:flex;align-items:center;gap:8px;margin:18px 4px 6px}"
          + ".casora-ahead>button.casora-afold{flex:1 1 auto;display:flex;align-items:center;gap:6px;background:none;border:0;padding:0;"
          + "font:inherit;font-weight:600;color:inherit;cursor:pointer;text-align:left;min-width:0}"
          + ".casora-afold svg{width:14px;height:14px;transition:transform .15s ease;flex:0 0 14px}"
          + ".casora-afold[aria-expanded=false] svg{transform:rotate(-90deg)}"
          + ".casora-acount{font-weight:500;color:var(--ink-3,var(--secondary-text-color))}"
          + ".casora-aall{background:none;border:0;padding:4px 6px;font:inherit;font-size:13px;color:var(--accent);cursor:pointer}"
          + ".casora-chips{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 4px}"
          + ".casora-chip{border:0;border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer;"
          + "background:var(--chip,var(--casora-studio-field,rgba(118,118,128,0.12)));color:inherit}"
          + ".casora-chip.on{background:var(--fill,var(--accent));color:var(--on-fill,var(--on-accent,#fff))}";
        this.shadowRoot.appendChild(st);
      }
      const s = this._flowScreen({
        icon: "rooms",
        title: "Device Assistant",
        lede: plan
          ? "Your assistant suggests these tiles. Check where each one should go, add them, then save."
          : all.length
          ? "These devices aren't on your dashboard yet. Check where each one should go, or describe what you want to add."
          : "Every device with a matching tile is already on your dashboard.",
        back: o.back,
      });

      // Eingabe: „Bau den Luftreiniger im Büro ein“
      const ask = this._flowGroup(s.body, { header: "Describe it (optional)" });
      // Eingabefelder übersetzt der Panel-Übersetzer nicht – Platzhalter hier nach Sprache.
      const askLang = String((this._hass.locale && this._hass.locale.language) || this._hass.language || "").slice(0, 2);
      const askRow = this._flowRow(ask, { title: "Request", input: "",
        placeholder: { de: "z.\u00a0B. Bau den Luftreiniger im Büro ein", es: "p.\u00a0ej. Pon el purificador de aire en el despacho" }[askLang]
          || "e.g. Add the air purifier to the office" });
      const askIn = askRow.input;
      const note = document.createElement("div");
      note.className = "ffoot casora-assist-note";
      ask.parentNode.appendChild(note);
      if (plan) note.textContent = "Suggested by your assistant";

      const listHost = document.createElement("div");
      s.body.appendChild(listHost);

      const roomNames = rooms.map((r) => r.name);
      // Anzeige: die Übersicht mit Standardnamen als „Zuhause“/„Home“ (HA-Sprache).
      const shownRoom = (n) => { const r = rooms.find((x) => x.name === n); return r ? I.roomLabel(r, rooms, this._hass) : n; };
      // Filter: kind chips (only kinds that occur) and a search over names and entity ids.
      const KINDS = [["lamps", "Lamps"], ["climate", "Climate"], ["media", "Media"], ["security", "Security"],
        ["blinds", "Blinds"], ["household", "Household"], ["other", "Other"]];
      const filt = document.createElement("div");
      if (all.length > 1) s.body.insertBefore(filt, listHost);
      const chips = document.createElement("div");
      chips.className = "casora-chips";
      filt.appendChild(chips);
      const findList = this._flowGroup(filt, {});
      const findRow = this._flowRow(findList, { title: "Search", input: "", placeholder: "Name or entity" });
      findRow.input.addEventListener("input", () => { query = norm(findRow.input.value.trim()); render(); });
      const drawChips = () => {
        chips.innerHTML = "";
        const count = (k) => all.filter((it) => !k || kindOf(picks.get(it.id).type) === k).length;
        [["", "All"]].concat(KINDS).forEach(([k, label]) => {
          const n = count(k);
          if (k && !n) return;
          const b = document.createElement("button");
          b.type = "button";
          b.className = "casora-chip";
          b.setAttribute("aria-pressed", kind === k ? "true" : "false");
          if (kind === k) b.classList.add("on");
          const lb = document.createElement("span");
          lb.textContent = label;
          const nb = document.createElement("span");
          nb.textContent = " · " + n;
          nb.setAttribute("data-no-i18n", "");
          b.appendChild(lb);
          b.appendChild(nb);
          b.addEventListener("click", () => { kind = kind === k ? "" : k; drawChips(); render(); });
          chips.appendChild(b);
        });
      };

      const visible = (it) => (!focus || focus.includes(it.id))
        && (!kind || kindOf(picks.get(it.id).type) === kind)
        && (!query || norm(it.name).includes(query) || norm(it.entity).includes(query));
      const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5.5 12.5 4 4 9-9"/></svg>';
      const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
      const render = () => {
        listHost.innerHTML = "";
        const shown = all.filter(visible);
        const groups = new Map();
        shown.forEach((it) => {
          const k = picks.get(it.id).room || "";
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(it);
        });
        [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : roomNames.indexOf(a) - roomNames.indexOf(b)))
          .forEach((k) => {
            const items = groups.get(k);
            // Header: fold, "Room · x of y", All / None (for the shown devices of this room).
            const head = document.createElement("div");
            head.className = "casora-ahead";
            const fold = document.createElement("button");
            fold.type = "button";
            fold.className = "casora-afold";
            fold.setAttribute("aria-expanded", folded.has(k) ? "false" : "true");
            fold.innerHTML = CHEV;
            const nm = document.createElement("span");
            nm.textContent = k ? shownRoom(k) : "Not in a room yet";
            if (k) nm.setAttribute("data-no-i18n", "");
            const cnt = document.createElement("span");
            cnt.className = "casora-acount";
            const nOn = items.filter((it) => picks.get(it.id).on).length;
            cnt.textContent = nOn + " of " + items.length;
            fold.appendChild(nm);
            fold.appendChild(document.createTextNode(" · "));
            fold.appendChild(cnt);
            fold.addEventListener("click", () => { if (folded.has(k)) folded.delete(k); else folded.add(k); render(); });
            head.appendChild(fold);
            if (k) {
              const allOn = nOn === items.length;
              const tog = document.createElement("button");
              tog.type = "button";
              tog.className = "casora-aall";
              tog.textContent = allOn ? "None" : "All";
              tog.addEventListener("click", () => { items.forEach((it) => { picks.get(it.id).on = !allOn; }); render(); });
              head.appendChild(tog);
            }
            listHost.appendChild(head);
            if (folded.has(k)) return;
            const g = this._flowGroup(listHost, {});
            items.forEach((it) => {
              const p = picks.get(it.id);
              const part = parts.get(it.id);
              const r = this._flowRow(g, {
                mask: I.iconUrl(I.roomGlyph(k || "Home")), tint: p.on ? I.FLOW_TINT.teal : I.FLOW_TINT.gray,
                title: it.name, sub: it.entity,
              });
              r.row.classList.add("wrap2", "casora-arow");
              if (!p.on) r.row.classList.add("off");
              // The tick: a button of its own (the row holds the selects, it cannot be one button).
              const chk = document.createElement("button");
              chk.type = "button";
              chk.className = "casora-acheck";
              chk.setAttribute("role", "checkbox");
              chk.setAttribute("aria-checked", p.on ? "true" : "false");
              chk.setAttribute("aria-label", it.name);
              chk.innerHTML = CHECK;
              chk.addEventListener("click", () => {
                p.on = !p.on;
                if (p.on && !p.room) { p.on = false; }
                render();
              });
              r.row.insertBefore(chk, r.row.firstChild);
              const b = r.row.querySelector(".rtext > b");
              if (b) b.setAttribute("data-no-i18n", "");
              if (part) {
                const hint = document.createElement("span");
                hint.className = "casora-apart";
                hint.textContent = "Part of " + part;
                hint.setAttribute("data-casora-part", "");
                const rt = r.row.querySelector(".rtext");
                if (rt) rt.appendChild(hint);
              }
              // Studio-Auswahlfelder (gleiche Fläche, Doppelpfeil, Studio-Menü) statt Browser-Selects.
              const roomLabels = { "": "Don't add" };
              roomNames.forEach((n) => { roomLabels[n] = shownRoom(n); });
              const roomSel = this._combo(p.room || "", [""].concat(roomNames), "", (v) => {
                p.room = v || null; p.on = !!v; render();
              }, { fixed: true, labels: roomLabels });
              roomSel.input.setAttribute("data-no-i18n", "");
              const typeLabels = {};
              types.forEach((t) => { typeLabels[t.id] = t.label; });
              const typeSel = this._combo(p.type, types.map((t) => t.id), "", (v) => { if (v) { p.type = v; drawChips(); } },
                { fixed: true, labels: typeLabels });
              const sels = document.createElement("div");
              sels.className = "casora-sels";
              sels.appendChild(roomSel.wrap);
              sels.appendChild(typeSel.wrap);
              r.row.appendChild(sels);
            });
          });
        if (!shown.length && all.length) {
          const g = this._flowGroup(listHost, {});
          this._flowRow(g, { title: "No device matches the filter." });
        }
        // Built: every ticked device with a room, whatever the filter shows (the filter only narrows the view).
        const n = [...picks.entries()].filter(([id, p]) => p.on && p.room && (!focus || focus.includes(id))).length;
        go.textContent = "Add " + n + (n === 1 ? " tile" : " tiles");
        go.disabled = !n;
      };

      this._flowCancel(s.acts);
      const go = this._flowButton(s.acts, "Add", () => {
        const byName = new Map(rooms.map((r) => [r.name, r]));
        const touched = new Map();
        const lamps = [];
        let n = 0;
        all.forEach((it) => {
          const p = picks.get(it.id);
          if (!p.on || !p.room || (focus && !focus.includes(it.id))) return;
          const room = byName.get(p.room);
          const type = types.find((t) => t.id === p.type);
          if (!room || !type) return;
          // The name is a device/entity name from HA, stored in the dashboard: guarded against "[[[ … ]]]" (HACS review 5).
          // casoraNoEval (casora-core.js) when loaded, else the same guard: a text starting with "[[[" gets a zero-width space.
          const noEval = (v) => (window.casoraNoEval ? window.casoraNoEval(v) : (typeof v === 'string' && /^\s*\[\[\[/.test(v) ? '\u200b' + v : v));
          const tile = { type: "custom:button-card", template: I.clone(type.template), entity: it.entity, name: noEval(it.name) };
          room.tiles.push(tile);
          n++;
          if (!touched.has(room)) touched.set(room, new Set());
          const cat = BADGE_OF_TYPE[type.id];
          if (cat) touched.get(room).add(cat);
          if (type.id === "light") lamps.push([room, it.entity]);
        });
        // Badges im Raum: passend zu den neuen Geräten (Licht → Beleuchtung …) aus seinem
        // HA-Bereich ergänzen; ein Raum ganz ohne Badges bekommt alle, die passen. Was schon
        // eingetragen oder ausgeschaltet ist, bleibt (window.casoraBasis.fillBadges).
        const B = window.casoraBasis;
        if (B && B.fillBadges) {
          const home = rooms[0];
          const bare = (V) => !Object.keys(V || {}).some((k) => /^(light_entity_\d+|light_group_entity|climate_entity_\d+|temp_sensor_\d+|humidity_sensor|security_|energy_power_entity|media_player_\d+)/.test(k) && V[k] != null && V[k] !== "");
          const targets = [...touched.keys()].filter((r) => r !== home && !I.isHomeRoom(r, rooms)).map((r) => {
            r.variables = r.variables || {};
            return { name: r.name, vars: r.variables, only: bare(r.variables) ? null : touched.get(r) };
          });
          try { B.fillBadges(this._hass, targets); } catch (e) { /* ohne Badges weiter */ }
        }
        // A lamp that came later also goes on a Lights badge that is already filled (fillBadges leaves those alone).
        if (B && B.addLight) lamps.forEach(([room, eid]) => { try { B.addLight(this._hass, rooms, room, eid); } catch (e) { /* tile stays */ } });
        this._exitFlow(true);
        this._markDirty();
        this._renderTabs();
        this._renderForm();
        this._syncPreview();
        // From a plan: an ordinary unsaved change the user saves (issue 131); the plan is done.
        if (plan) {
          if (window.casoraSetupPlan) window.casoraSetupPlan.clear(this, o.plan.plan_id);
          this._status(n === 1 ? "1 tile added – save to keep it" : n + " tiles added – save to keep them", "ok");
          return;
        }
        // Bestätigt ist bestätigt: gleich speichern, sonst gehen die Kacheln beim
        // Verlassen verloren – das übersieht man als neuer Nutzer leicht.
        (async () => {
          let ok = false;
          try { ok = await this._save(); } catch (e) { ok = false; }
          this._status(ok ? (n === 1 ? "1 tile added and saved" : n + " tiles added and saved")
            : (n === 1 ? "1 tile added – save to keep it" : n + " tiles added – save to keep them"), ok ? "ok" : "err");
        })();
      }) || s.acts.lastElementChild;

      const run = async () => {
        // A plan keeps its focus: a request only narrows within the plan, never widens to all suggestions.
        const planFocus = plan ? plan.focus : null;
        const text = (askIn.value || "").trim();
        if (!text) { focus = planFocus; note.textContent = plan ? "Suggested by your assistant" : ""; render(); return; }
        note.textContent = "Thinking…";
        let m = null;
        try { m = await aiMatch(this._hass, text, all, rooms, types); } catch (e) { m = null; }
        if (!m) m = localMatch(text, all, rooms, types);
        if (m && plan) m.ids = m.ids.filter((id) => plan.focus.includes(id));
        if (!m || !m.ids.length) { focus = planFocus; note.textContent = "No matching device found."; render(); return; }
        m.ids = narrowToRoom(m.ids, m.room, all);
        focus = m.ids;
        m.ids.forEach((id) => {
          const p = picks.get(id);
          p.on = true;
          if (m.room) p.room = m.room;
          if (m.type) p.type = m.type;
          if (!p.room) p.on = false;
        });
        note.textContent = m.via === "ai" ? "Suggested by AI" : "Matched by name";
        render();
      };
      askIn.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); run(); } });
      askIn.addEventListener("change", run);
      drawChips();
      render();
      if (o.text) { askIn.value = o.text; run(); }
    };
  });
})();

// Nach „Dashboard erstellen“: Geräte einbauen als Nebenweg auf dem Fertig-Bildschirm –
// kein zweiter Assistent, der sich vordrängt. Hat „Räume füllen“ die Geräte schon
// verteilt, heißt er „Weitere Geräte einbauen“. Hauptknopf bleibt „Dashboard öffnen“.
customElements.whenDefined("casora-panel").then(() => {
  const P = customElements.get("casora-panel").prototype;
  if (P.__casoraAssistDone) return;
  P.__casoraAssistDone = true;
  const orig = P._flowDone;
  P._flowDone = function (opts) {
    orig.call(this, opts);
    if (!opts || opts.fromYaml || !this._fx || !this._fx.foot) return;
    // Die Leiste stapelt von unten: ganz unten, unter „Bearbeiten“.
    const b = this._flowButton(this._fx.foot, opts.filled ? "Add More Devices" : "Add Devices", () => this._flowLeave(() => {
      this._remember(opts.url_path);
      this._routeUsed = true; this._room = 0;
      this._refreshDashboards(opts.url_path);
      // Warten, bis der Editor das neue Dashboard geladen hat.
      const t0 = Date.now();
      const wait = () => {
        if (this._dashUrl === opts.url_path && this._state && this._state.compact && !this._flowMode) return this._casoraAssist();
        if (Date.now() - t0 < 15000) setTimeout(wait, 250);
      };
      setTimeout(wait, 400);
    }), true);
    this._fx.foot.insertBefore(b, this._fx.foot.firstChild);
  };
});

// Suggestion from the user's own assistant (issue 131): casora.setup_plan keeps a pending plan; the Studio shows it as
// a banner above the preview. Review opens the device assistant with the plan (same rows and the same "Add" as by
// hand, then an unsaved change to save), Discard drops it. Checked when a dashboard loads and when the Studio window
// gets the focus back (the assistant usually runs in another window). Admins only, like the websocket commands.
(() => {
  if (window.casoraSetupPlan) return;
  const tr = (s) => (window.casoraI18n ? window.casoraI18n.t(s) : s);

  // "Suggestion from your assistant: 3 devices in 2 rooms" (English; translated through patterns).
  function title(plan) {
    const rooms = ((plan && plan.rooms) || []).filter((r) => (r.tiles || []).length);
    const n = rooms.reduce((a, r) => a + r.tiles.length, 0), m = new Set(rooms.map((r) => r.area_id)).size;
    return "Suggestion from your assistant: " + (n === 1 ? "1 device" : n + " devices") + " in " + (m === 1 ? "1 room" : m + " rooms");
  }

  async function get(panel) {
    const h = panel && panel._hass;
    if (!h || !h.user || !h.user.is_admin) return null;
    try { return ((await h.callWS({ type: "casora/setup_plan/get" })) || {}).plan || null; } catch (e) { return null; }
  }

  function drop(panel) {
    const b = panel.shadowRoot && panel.shadowRoot.querySelector(".cp-plan");
    if (b) b.remove();
  }

  async function clear(panel, planId) {
    drop(panel);
    try { await panel._hass.callWS(planId ? { type: "casora/setup_plan/clear", plan_id: planId } : { type: "casora/setup_plan/clear" }); } catch (e) { /* stays pending */ }
  }

  // Review: on the plan's dashboard (switch to it first), then the device assistant with the plan.
  async function review(panel, plan) {
    if (plan.dashboard && plan.dashboard !== panel._dashUrl) {
      panel._setDash(plan.dashboard);
      if (typeof panel._remember === "function") panel._remember(plan.dashboard);
      await panel._load();
    }
    // Say why nothing opens instead of a silent button.
    const say = (m) => { if (typeof panel._status === "function") panel._status(tr(m), "err"); };
    if (plan.dashboard && panel._dashUrl !== plan.dashboard) return say("The dashboard of this suggestion is gone. Discard it and ask your assistant again.");
    if (!panel._state) return say("The dashboard could not be loaded. Reload the page, then try again.");
    if (panel._flowMode) return say("Finish or close the open step first.");
    panel._casoraAssist({ plan });
  }

  function paint(panel, plan) {
    const root = panel.shadowRoot;
    const stage = root && root.querySelector(".body > .stage");
    let b = root && root.querySelector(".cp-plan");
    if (!plan || !stage) { if (b) b.remove(); return; }
    if (b && b.dataset.plan === plan.plan_id) return;
    if (!root.getElementById("casora-plan-css")) {
      const st = document.createElement("style");
      st.id = "casora-plan-css";
      st.textContent = ".cp-plan{display:flex;align-items:center;flex-wrap:wrap;gap:10px 12px;margin:10px 16px 6px;padding:12px 14px;"
        + "border-radius:var(--r-l);background:var(--casora-popup-row-fill,rgba(255,255,255,.08));color:var(--ink)}"
        + ".cp-plan .cp-pt{flex:1 1 240px;min-width:0}"
        + ".cp-plan .cp-pt b{display:block;font:600 var(--t-callout) var(--casora-font-studio, system-ui);letter-spacing:-.01em}"
        + ".cp-plan .cp-pt span{display:block;margin-top:2px;font:400 var(--t-foot) var(--casora-font-studio, system-ui);color:var(--ink-2);line-height:1.35}"
        + ".cp-plan .cp-pa{display:flex;gap:8px;flex:0 0 auto}"
        + ".cp-plan button{appearance:none;border:0;border-radius:999px;min-height:36px;padding:0 14px;font:600 var(--t-foot) var(--casora-font-studio, system-ui);cursor:pointer;"
        + "background:var(--casora-studio-chip,rgba(118,118,128,.14));color:inherit}"
        + ".cp-plan button.cp-go{background:var(--accent);color:var(--on-accent,#fff)}";
      root.appendChild(st);
    }
    if (b) b.remove();
    b = document.createElement("div");
    b.className = "cp-plan";
    b.dataset.plan = plan.plan_id || "";
    b.setAttribute("role", "region");
    b.setAttribute("data-no-i18n", "");
    const txt = document.createElement("div");
    txt.className = "cp-pt";
    const t = document.createElement("b");
    t.textContent = tr(title(plan));
    const sub = document.createElement("span");
    sub.textContent = tr("Nothing is changed yet. Review it in the device assistant, add the tiles and save.");
    txt.appendChild(t);
    txt.appendChild(sub);
    const acts = document.createElement("div");
    acts.className = "cp-pa";
    const no = document.createElement("button");
    no.type = "button";
    no.textContent = tr("Discard");
    no.onclick = async () => { await clear(panel, plan.plan_id); panel._status(tr("Suggestion discarded"), "ok"); };
    const go = document.createElement("button");
    go.type = "button";
    go.className = "cp-go";
    go.textContent = tr("Review");
    go.onclick = () => review(panel, plan);
    acts.appendChild(no);
    acts.appendChild(go);
    b.appendChild(txt);
    b.appendChild(acts);
    stage.parentNode.insertBefore(b, stage);
  }

  async function check(panel) {
    if (!panel || panel._casoraPlanBusy) return;
    panel._casoraPlanBusy = true;
    try { paint(panel, await get(panel)); } finally { panel._casoraPlanBusy = false; }
  }

  window.casoraSetupPlan = { title, get, clear, check, paint };

  customElements.whenDefined("casora-panel").then(() => {
    const P = customElements.get("casora-panel").prototype;
    if (P.__casoraSetupPlan || typeof P._load !== "function") return;
    P.__casoraSetupPlan = true;
    const load = P._load;
    P._load = async function () {
      const r = await load.apply(this, arguments);
      check(this);
      if (!this._casoraPlanFocus) {
        this._casoraPlanFocus = () => { if (this.isConnected && document.visibilityState !== "hidden") check(this); };
        // Through _gOn: disconnectedCallback removes it (HA builds a new panel on every visit).
        if (typeof this._gOn === "function") this._gOn(window, "focus", this._casoraPlanFocus);
      }
      return r;
    };
  });
})();
