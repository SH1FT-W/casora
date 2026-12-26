// Casora tile types for the Studio panel.
//
// The panel only knows Casora's built-in types and only takes foreign templates
// that do not start with "casora_" – but Casora's templates do
// (stage 3: renaming). This list loads before the panel and is appended there to
// TILE_TYPES so the editor and preview recognize the tiles.
// Labels in English; translation via translations/panel/*.json.
// Field specs as in the panel (key/label/domains/advanced/group …). In addition:
//   find – where Casora finds the entity itself when the field stays empty
//          ({keys, domain, dc} on the device of the tile entity, {plug} = smart plug,
//          {dish: field} = the dishwasher card's lookup, casoraLaundryFind.dish in 00-finder.js,
//          {vac: field} = the vacuum card's table, casoraDevice.vacuumFields,
//          {print: field} = the 3D printer card's table, casoraDevice.printerFields,
//          {laundry: field} = the washer/dryer card's source fields, casoraLaundryFind.forEntity).
//          The Studio shows the match as a placeholder ("Auto: …"); the
//          AI helper only fills what the finder does not find.
// Dashboard scripts in the Studio with the ?v= a dashboard loads them with (its Lovelace resource, local modules
// with the loader's stamp): cached for a year instead of asked again on every open, and the same module
// instance as on a dashboard opened in this page (a different URL would run the module a second time).
// casoraImportScript("local/00-finder.js") / ("casora-i18n.js"); without the resource list the plain path.
if (!window.casoraImportScript) {
  let resP = null;
  const resources = () => resP || (resP = (async () => {
    try {
      const h = document.querySelector("home-assistant")?.hass;
      return (h && h.callWS && (await h.callWS({ type: "lovelace/resources" }))) || [];
    } catch (e) { return []; }
  })());
  window.casoraScriptUrl = async (path) => {
    const list = await resources();
    const find = (name) => list.map((r) => String((r && r.url) || "")).find((u) => u.split("?")[0] === "/casora_scripts/" + name);
    const own = find(path);
    if (own) return own;
    let v = window.casoraLoadedStamp || null;
    if (!v) { try { const l = find("casora-local.js"); v = l && new URL(l, location.href).searchParams.get("v"); } catch (e) { v = null; } }
    return "/casora_scripts/" + path + (v && path.startsWith("local/") ? "?v=" + encodeURIComponent(v) : "");
  };
  window.casoraImportScript = (path) => window.casoraScriptUrl(path).then((u) => import(u));
}
const ICON = { key: "icon", label: "Icon", type: "icon" };
// Frigate stream fields (#61): choices = the camera's go2rtc streams from the Frigate integration
// (23-frigate.js F.streamChoices; the Studio loads the module once if no dashboard did). Until the list
// is there (or without any), only "Default"/"Standard". dynOptions(hass, entityId, redraw) → {options, labels} | null.
let frigateLoad = null;
const frigateStreams = (phone) => (hass, id, redraw) => {
  const W = window;
  const t = (s) => (W.casoraI18n && typeof W.casoraI18n.t === "function" ? W.casoraI18n.t(s) : s);
  const F = W._casoraFrigate;
  if (!F || typeof F.streamChoices !== "function") {
    if (!frigateLoad) frigateLoad = (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/23-frigate.js").then(() => { if (redraw) redraw(); }, () => {});
    return null;
  }
  const ch = F.streamChoices(hass, id, redraw);
  if (!ch) return null;
  const word = { sub: "Sub stream", main: "Main stream" };
  const labels = { standard: t("Standard") };
  ch.streams.forEach((n) => { labels[n] = ch.kind[n] ? `${t(word[ch.kind[n]])} · ${n}` : n; });
  labels[""] = phone ? (ch.sub ? `${t("Automatic")} · ${labels[ch.sub]}` : t("Same as desktop")) : t("Standard");
  return { options: phone ? ch.options : ch.options.filter((o) => o !== "standard"), labels };
};
const TITLE = { key: "room_name", label: "Popup title", type: "text", advanced: true };
// Popups whose title is otherwise the tile name (window.casoraPopupTitle).
// Domains a group can live in: old group.* and the group helpers; the picker keeps only real groups (accept "group").
const GROUP_DOMAINS = ["group", "light", "switch", "cover", "fan", "binary_sensor", "sensor", "media_player", "lock",
  "input_boolean", "climate", "event", "notify", "valve"];
const TITLE_NAME = { ...TITLE, placeholder: "The tile's name" };
const PLUG = { key: "plug_entity", label: "Smart plug", domains: ["switch"], find: { plug: "switch" },
  advanced: true, group: "Popup", hint: "Measures power and energy; the popup shows usage and cost." };
// No electricity price per tile (issue #77): it is set once for all dashboards (Settings › Outdoor values & electricity
// price, else HA's energy dashboard); window.casoraPriceKwh ignores an old price_kwh of a tile.
// Hex, because the charts write the color straight into the SVG.
const CHART = (ph) => ({ key: "chart_color", label: "Chart color", type: "text", placeholder: ph || "#00C3D0",
  advanced: true, hint: "A hex color, e.g. #30D158." });
// How the tile shows program, time left and end while it runs (02-devices.js L.face); empty = the dashboard's setting.
const TILE_INFO = { key: "tile_info", label: "Details while running", type: "select", options: ["", "turn", "lines", "one"],
  optionLabels: { "": "Like the dashboard", turn: "Taking turns in one line", lines: "Several lines", one: "Only the state" } };
const LAUNDRY = [
  ICON,
  PLUG,
  TILE_INFO,
  // find.laundry: the card's own source fields (casoraLaundryFind.forEntity in 00-finder.js, every integration).
  { key: "appliance_progress", label: "Progress", domains: ["sensor"], classes: ["progress"], find: { laundry: "progress" }, advanced: true },
  { key: "appliance_remaining", label: "Time remaining", domains: ["sensor"], classes: ["duration", "timestamp"], find: { laundry: "remaining" }, advanced: true },
  TITLE,
  CHART(),
];
// 3D printer: _casoraPrint.resolve() takes these variables before the device finder; find.print names the
// field of the card's own table (casoraDevice.printerFields in 00-finder.js).
const PRINT_FIELDS = [
  { key: "entity_state", label: "Print stage", domains: ["sensor"], find: { print: "stage" },
    advanced: true, group: "Print job", placeholder: "This tile's entity" },
  { key: "entity_task_name", label: "Job name", domains: ["sensor"], find: { print: "task" }, advanced: true },
  { key: "entity_layer", label: "Current layer", domains: ["sensor"], find: { print: "layer" }, advanced: true },
  { key: "entity_layers_total", label: "Total layers", domains: ["sensor"], find: { print: "layers" }, advanced: true },
  { key: "entity_start_time", label: "Start time", domains: ["sensor"], find: { print: "start" }, advanced: true },
  { key: "entity_end_time", label: "End time", domains: ["sensor"], find: { print: "end" }, advanced: true },
  { key: "entity_weight", label: "Filament weight", domains: ["sensor"], find: { print: "weight" }, advanced: true },
  { key: "entity_error", label: "Print error", domains: ["binary_sensor"], find: { print: "err" }, advanced: true },
  { key: "entity_nozzle_temp", label: "Nozzle temperature", domains: ["sensor"], classes: ["temperature"],
    find: { print: "noz" }, advanced: true, group: "Temperatures" },
  { key: "entity_nozzle_target", label: "Nozzle target", domains: ["sensor", "number"],
    find: { print: "nozT" }, advanced: true },
  { key: "entity_bed_temp", label: "Bed temperature", domains: ["sensor"], classes: ["temperature"],
    find: { print: "bed" }, advanced: true },
  { key: "entity_bed_target", label: "Bed target", domains: ["sensor", "number"],
    find: { print: "bedT" }, advanced: true },
  { key: "entity_active_slot", label: "Active filament", domains: ["sensor"], find: { print: "activeSlot" },
    advanced: true, group: "Filament" },
  ...[1, 2, 3, 4].map((n) => ({ key: "entity_ams_slot_" + n, label: "AMS slot " + n, domains: ["sensor"], advanced: true,
    placeholder: "Automatic" })),
  { key: "btn_pause", label: "Pause button", domains: ["button"], find: { print: "pause" },
    advanced: true, group: "Buttons" },
  { key: "btn_resume", label: "Resume button", domains: ["button"], find: { print: "resume" }, advanced: true },
  { key: "btn_stop", label: "Stop button", domains: ["button"], find: { print: "stop" }, advanced: true },
  CHART(),
];
// Flexible tile: every domain the tile or its value rows may show (the Studio lists entities per domain).
const FREE_DOMAINS = [
  "sensor", "binary_sensor", "switch", "light", "fan", "cover", "lock", "climate", "humidifier", "media_player",
  "vacuum", "lawn_mower", "input_boolean", "input_number", "input_select", "input_text", "input_datetime", "number",
  "select", "text", "counter", "timer", "button", "input_button", "script", "scene", "automation", "person",
  "device_tracker", "alarm_control_panel", "camera", "weather", "sun", "update", "water_heater", "valve", "siren",
  "remote", "event", "calendar", "todo", "plant", "image", "date", "datetime", "time",
];
// HA labels for the entity list's "HA label" (#59): the label registry, fetched once; until it is there only the
// placeholder. dynOptions(hass, entityId, redraw) → {options, labels} | null.
let labelReg = null, labelLoad = null;
const haLabels = (hass, id, redraw) => {
  if (labelReg) {
    const names = {};
    labelReg.forEach((l) => { names[l.label_id] = l.name || l.label_id; });
    return { options: labelReg.map((l) => l.label_id), labels: names };
  }
  if (!labelLoad && hass && typeof hass.callWS === "function") {
    labelLoad = hass.callWS({ type: "config/label_registry/list" })
      .then((r) => { labelReg = Array.isArray(r) ? r.filter((l) => l && l.label_id) : []; if (redraw) redraw(); }, () => { labelReg = []; });
  }
  return null;
};
// Entries of an entity list in the Studio (sections field): the dashboard's own resolution from
// scripts/local/34-entity-list.js, loaded once; null until it is there.
let listLoad = null;
window.casoraListEntries = (hass, V, redraw) => {
  const L = window._casoraEntityList;
  if (L && hass) return L.resolve(hass, hass.states, L.cfg(V || {}));
  if (!listLoad) listLoad = (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/34-entity-list.js").then(() => { if (redraw) redraw(); }, () => {});
  return null;
};
window.CASORA_TILE_TYPES = [
  { id: "casora_3d_printer", label: "3D printer", template: "casora_3d_printer", domains: ["sensor"],
    entityLabel: "Print status", icon: "3D_Printer", fields: [
      ICON,
      { key: "printer_name", label: "Printer name", type: "text", placeholder: "Device name",
        hint: "Empty: the printer's name in Home Assistant." },
      { ...PLUG },
      { key: "entity_camera", label: "Camera", domains: ["camera"], find: { print: "cam" }, advanced: true },
      { key: "entity_light", label: "Chamber light", domains: ["light"], find: { print: "light" }, advanced: true },
      { key: "entity_progress", label: "Progress", domains: ["sensor"], classes: ["progress"], find: { print: "progress" }, advanced: true },
      ...PRINT_FIELDS,
    ] },
  { id: "casora_washer", label: "Washing machine", template: "casora_waschmaschine", domains: ["sensor"],
    entityLabel: "Status sensor", entityPlaceholder: "State of the machine (e.g. Home Connect, Miele or WashData)", icon: "laundry-room", fields: LAUNDRY },
  { id: "casora_dryer", label: "Dryer", template: "casora_trockner", domains: ["sensor"],
    entityLabel: "Status sensor", entityPlaceholder: "State of the machine (e.g. Home Connect, Miele or WashData)", icon: "dryer", fields: LAUNDRY },
  { id: "casora_dishwasher", label: "Dishwasher", template: "casora_geschirrspueler", domains: ["sensor"],
    entityLabel: "Operation state", entityPlaceholder: "State of the dishwasher (e.g. Home Connect)", icon: "dishwasher", fields: [
      ICON,
      PLUG,
      TILE_INFO,
      // find.dish: the card's own lookup (00-finder.js casoraLaundryFind.dish: keys per integration, German names last).
      // Home Connect in HA core: program as select (active_program), door as enum sensor (open/closed/locked).
      { key: "entity_program", label: "Active program", domains: ["sensor", "select"], find: { dish: "program" }, advanced: true },
      { key: "entity_door", label: "Door", domains: ["binary_sensor", "sensor"], classes: { binary_sensor: ["door", "opening"], sensor: ["enum"] },
        find: { dish: "door" }, advanced: true },
      { key: "entity_salt", label: "Salt", domains: ["sensor"], find: { dish: "salt" }, advanced: true },
      { key: "entity_rinse_aid", label: "Rinse aid", domains: ["sensor"], find: { dish: "rinse" }, advanced: true },
      { key: "btn_start", label: "Start button", domains: ["button"], find: { dish: "start" }, advanced: true },
      { key: "btn_stop", label: "Stop button", domains: ["button"], find: { dish: "stop" }, advanced: true },
      TITLE_NAME,
      // More popup values (Home Connect, Miele); empty = the dish lookup.
      { key: "entity_phase", label: "Program phase", domains: ["sensor"], find: { dish: "phase" }, advanced: true },
      { key: "appliance_progress", label: "Progress", domains: ["sensor"], classes: ["progress"],
        find: { dish: "progress" }, advanced: true },
      { key: "appliance_remaining", label: "Time remaining", domains: ["sensor"],
        find: { dish: "remaining" }, advanced: true },
      { key: "entity_energy_est", label: "Energy forecast", domains: ["sensor"], find: { dish: "energyEst" }, advanced: true },
      { key: "entity_water_est", label: "Water forecast", domains: ["sensor"], find: { dish: "waterEst" }, advanced: true },
      { key: "entity_filter", label: "Check filter", domains: ["binary_sensor"],
        find: { dish: "filterCheck" }, advanced: true },
      { key: "sw_extra_dry", label: "Extra dry", domains: ["switch"], find: { dish: "extraDry" },
        advanced: true, group: "Options" },
      { key: "sw_half_load", label: "Half load", domains: ["switch"], find: { dish: "halfLoad" }, advanced: true },
      { key: "sw_speed", label: "Faster", domains: ["switch"], find: { dish: "speed" }, advanced: true },
      { key: "sw_silence", label: "Quieter", domains: ["switch"], find: { dish: "silence" }, advanced: true },
      { key: "entity_power", label: "Power", domains: ["sensor"], classes: ["power"], advanced: true,
        hint: "Only without a smart plug." },
      { key: "entity_energy", label: "Energy", domains: ["sensor"], classes: ["energy"], advanced: true,
        hint: "Only without a smart plug." },
      CHART(),
    ] },
  // Oven (04.11.2026): Home Connect in HA core and Home Connect Local (homeconnect_ws); pick one entity of the oven (the
  // operation state, else the cavity temperature) – casoraOvenFind (scripts/local/00-finder.js) finds the rest on the
  // device and writes the tile („Aus“, „Heizt auf 180 °C“, „152 °C“); the popup is window._casoraOven.
  // Before, an oven only reached a tile as „Dishwasher“ or „Appliance with a cycle“ (with the dishwasher's symbol).
  { id: "casora_oven", label: "Oven", template: "casora_oven", domains: ["sensor"], icon: "stove",
    color: "var(--casora-color-orange, #FF9F0A)", entityLabel: "Oven", entityPlaceholder: "Operation state or cavity temperature of the oven",
    fields: [ICON, TITLE_NAME] },
  // Coffee machine (a regular device card, formerly a community card): pick one entity of the device (status,
  // power or drink selection); scripts/local/25-coffee.js finds the rest on the device – Home Connect (core,
  // homeconnect_ws, home_connect_alt), Miele, De'Longhi, Jura, Melitta/Nivona, La Marzocco, the power-curve integrations
  // or a plug on a device named like a coffee machine. TILE_MAIN_FIND.coffee suggests only real coffee machines.
  { id: "casora_coffee", label: "Coffee machine", template: "casora_coffee", domains: ["sensor", "switch", "select"],
    icon: "coffee-maker", color: "var(--casora-color-teal, #00C3D0)", entityLabel: "Coffee machine",
    entityPlaceholder: "State or power of the machine (e.g. Home Connect, Miele, De'Longhi or Jura)",
    // Picked by hand only: no find, so the Studio neither suggests nor fills a plug.
    fields: [ICON, TITLE_NAME, { ...PLUG, find: undefined, hint: "The tile's on/off switches this plug instead of the machine." }] },
  { id: "casora_aquarium", label: "Aquarium", template: "casora_aquarium_tank", domains: ["sensor"], classes: ["temperature"],
    entityLabel: "Water temperature", icon: "fish", fields: [
      ICON,
      { key: "tank_name", label: "Tank name", type: "text", placeholder: "Tile name",
        hint: "Heading in the popup. Empty: the tile's name." },
      // Target range (1.1.2): outside it "Check", more than 2 °C (3.6 °F) off "Alarm" (_casoraAqTempRange).
      { key: "temp_min", label: "Lowest water temperature", type: "number", placeholder: "24", advanced: true, group: "Popup",
        hint: "Below this the tile warns. Same unit as the thermometer." },
      { key: "temp_max", label: "Highest water temperature", type: "number", placeholder: "26", advanced: true,
        hint: "Above this the tile warns; more than 2 °C off raises an alarm." },
      { key: "light_entity", label: "Light", domains: ["light"], advanced: true },
      // Color channels (1.1.2): empty = number entities on the light's device with a color word, else the light's rgb/rgbw.
      { key: "light_channels", label: "Color channels", type: "list", domains: ["number"], advanced: true,
        when: (v) => !!v.light_entity, placeholder: "add channel number.",
        hint: "Empty: Casora finds the channels itself (numbers of the light's device, else the light's own colors)." },
      { key: "status_entity", label: "Status sensor", domains: ["sensor", "binary_sensor"], advanced: true,
        hint: "Optional. Warns on warning/critical (also German) or when a problem sensor is on." },
      { key: "leak_entity", label: "Leak sensor", domains: ["binary_sensor"], classes: ["moisture"], advanced: true },
      { key: "leak_battery", label: "Leak sensor battery", domains: ["sensor"], classes: ["battery"], advanced: true },
      { key: "temp_battery", label: "Thermometer battery", domains: ["sensor"], classes: ["battery"],
        find: { dc: "battery", domain: "sensor" }, advanced: true },
      // Battery hints (window.casoraBatteryHints, scripts/casora-core.js): "Auto" is not
      // stored – the variable is then missing, as on existing dashboards.
      { key: "battery_hints", label: "Battery hints", type: "select", advanced: true,
        options: ["", "always", "never"], optionLabels: { "": "Automatic", always: "Always", never: "Never" },
        when: (v) => !!(v.leak_battery || v.temp_battery || v.battery_hints),
        hint: "Automatic: a weak battery does not highlight this tile when the dashboard already has a Batteries tile." },
      { key: "light_reachable", label: "Light reachable", domains: ["binary_sensor"], advanced: true,
        hint: "Warns when the light has been unreachable for 30 minutes." },
      // Light control and dosing pump (1.0.3): freely chosen entities. Older tiles with the
      // prefixes helialux / dosing_prefix keep working; the fields only show while they are set.
      { key: "light_profile", label: "Light profile", domains: ["select"], advanced: true, group: "Light control",
        hint: "The light's own day profiles, e.g. of a Juwel HeliaLux." },
      { key: "light_schedule_switch", label: "Schedule switch", domains: ["switch"], advanced: true,
        hint: "Switches between your automation and the light's own program." },
      // Meaning of "on" (1.1.2): Auto = window._casoraAqSwitchMeaning (HeliaLux on = HA, auto mode on = lamp).
      { key: "light_schedule_on", label: "Schedule switch on means", type: "select", advanced: true,
        options: ["", "ha", "lamp"],
        optionLabels: { "": "Automatic", ha: "Home Assistant controls the light", lamp: "The light runs its own program" },
        when: (v) => !!(v.light_schedule_switch || v.helialux || v.light_schedule_on),
        hint: "Automatic: recognized from the switch (e.g. manual color simulation = Home Assistant, auto mode = the light)." },
      { key: "helialux", label: "Light control (older setting)", type: "text", advanced: true,
        when: (v) => !!v.helialux, placeholder: "Entity prefix",
        hint: "Entity prefix from an older version. Used while the two fields above are empty." },
      // Equipment (1.1.2): pump, heater, skimmer … – service from the domain (switch, light, fan, climate …).
      // Older tiles with devices from YAML keep working unchanged (window._casoraAqDevices).
      { key: "tech_entities", label: "Equipment", type: "list", domains: ["switch", "light", "fan", "climate", "input_boolean", "humidifier"],
        advanced: true, group: "Equipment", placeholder: "add pump, heater …",
        hint: "Pump, heater, skimmer … Shown under “Equipment” in the popup and switchable there." },
      { key: "tech_names", label: "Name", type: "map", over: "tech_entities", kind: "text", advanced: true,
        when: (v) => Array.isArray(v.tech_entities) && v.tech_entities.length > 0 },
      { key: "tech_alarm", label: "Alarm when off", type: "map", over: "tech_entities", kind: "bool", advanced: true,
        when: (v) => Array.isArray(v.tech_entities) && v.tech_entities.length > 0 },
      { key: "tech_confirm", label: "Ask before switching off", type: "map", over: "tech_entities", kind: "bool", advanced: true,
        when: (v) => Array.isArray(v.tech_entities) && v.tech_entities.length > 0 },
      // Dosing pump picker (26.11.9): fills the fields below from the pump's entities (casoraBasis.dosingFill); a pump in
      // the tank's area (or the only one) is offered, never set on its own.
      { key: "dosing_device", label: "Dosing pump", type: "dosingpump", advanced: true, group: "Dosing pump",
        hint: "Pick the pump: Casora fills the dose buttons and their values below. You can change each field afterwards." },
      { key: "dosing_buttons", label: "Dose buttons", type: "list", domains: ["button"], advanced: true,
        placeholder: "add dose button.", hint: "One button per channel. Pressing it doses the set amount." },
      { key: "dosing_names", label: "Channel name", type: "map", over: "dosing_buttons", kind: "text", advanced: true,
        when: (v) => Array.isArray(v.dosing_buttons) && v.dosing_buttons.length > 0 },
      { key: "dosing_volume", label: "Dose volume", type: "map", over: "dosing_buttons", domains: ["number"], advanced: true,
        when: (v) => Array.isArray(v.dosing_buttons) && v.dosing_buttons.length > 0 },
      { key: "dosing_today", label: "Dosed today", type: "map", over: "dosing_buttons", domains: ["sensor"], advanced: true,
        when: (v) => Array.isArray(v.dosing_buttons) && v.dosing_buttons.length > 0 },
      { key: "dosing_total", label: "Dosed in total", type: "map", over: "dosing_buttons", domains: ["sensor"], advanced: true,
        when: (v) => Array.isArray(v.dosing_buttons) && v.dosing_buttons.length > 0 },
      // 26.11.9: container and days left per channel – the popup warns below 20 % or 7 days (02-devices.js).
      { key: "dosing_remaining", label: "Container left", type: "map", over: "dosing_buttons", domains: ["sensor"], advanced: true,
        when: (v) => Array.isArray(v.dosing_buttons) && v.dosing_buttons.length > 0 },
      { key: "dosing_capacity", label: "Container size", type: "map", over: "dosing_buttons", domains: ["sensor", "number"], advanced: true,
        when: (v) => Array.isArray(v.dosing_buttons) && v.dosing_buttons.length > 0 },
      { key: "dosing_days_left", label: "Lasts for", type: "map", over: "dosing_buttons", domains: ["sensor"], advanced: true,
        when: (v) => Array.isArray(v.dosing_buttons) && v.dosing_buttons.length > 0 },
      { key: "dosing_prefix", label: "Dosing pump (older setting)", type: "text", advanced: true,
        when: (v) => !!v.dosing_prefix, placeholder: "Entity prefix",
        hint: "Entity prefix from an older version. Used while no dose buttons are chosen." },
      CHART("#30D158"),
    ] },
  { id: "casora_camera", label: "Camera", template: "casora_camera", domains: ["camera"], icon: "camera", fields: [
      ICON,
      TITLE_NAME,
      // "Status from: …" (1.1.1): an image via a proxy reports "ready" although the camera is gone.
      // casora-core.js casoraCamOffline – tile, security and camera badge, popup.
      { key: "status_entity", label: "Status from", domains: ["camera", "binary_sensor"],
        classes: { binary_sensor: ["connectivity"] }, advanced: true, placeholder: "This camera",
        hint: "Optional. Another camera or a connection sensor that tells whether the camera is reachable, e.g. when the picture comes through a proxy (go2rtc, Frigate, Scrypted) that stays ready although the camera is gone. Picture and popup stay with this camera." },
      // "Still image from: …" (1.2.1): the tile's image from another camera.*/image.* –
      // without an entry, automatically a snapshot entity of the same camera (casora-core.js casoraCamStill).
      { key: "still_entity", label: "Still image from", domains: ["camera", "image"], advanced: true,
        placeholder: "Automatic",
        hint: "Optional. Another camera or image entity whose picture the tile shows. Without it, Casora uses a snapshot entity of the same camera if there is one (e.g. Reolink snapshots), otherwise this camera. The popup always shows this camera live." },
      // "Refresh image" (1.2.1): polling interval of the still image as a tile setting (casora-core.js casoraCamRefresh).
      { key: "refresh_s", label: "Refresh image", type: "select", advanced: true, tileLevel: true,
        options: ["5", "", "30", "60", "0", "detect"],
        optionLabels: { "5": "Every 5 seconds", "": "Every 10 seconds", "30": "Every 30 seconds", "60": "Every 60 seconds", "0": "Never", "detect": "Only on detection" },
        hint: "How often the tile fetches a new still image while it is visible. The tile says \"Up to date\" while the picture is fresh and shows its age in the warning color when the camera stops delivering. “Never” fetches one picture when the tile appears and then leaves the camera alone, for battery cameras. “Only on detection” does the same and fetches one new picture when the camera detects a person or motion." },
      { key: "alert_window_minutes", label: "Recent activity (minutes)", type: "number", advanced: true, group: "Popup",
        placeholder: "5", hint: "A dot marks a camera with activity in this window." },
      { key: "show_stream_variants", label: "Show stream variants", type: "bool", advanced: true, group: "Popup",
        hint: "Also list snapshot cameras and every stream of a camera (hidden by default)." },
    ] },
  { id: "casora_alarm", label: "Alarm", template: "casora_alarm", domains: ["alarm_control_panel"], icon: "shield_check",
    color: "var(--casora-color-red, #FF453A)", fields: [
      // casora_popup_alarm reads alarm_entity, then the tile entity, then Alarmo.
      { key: "alarm_entity", label: "Popup alarm panel", domains: ["alarm_control_panel"], advanced: true, group: "Popup",
        placeholder: "alarm_control_panel.alarmo", hint: "The alarm the popup arms and disarms." },
      { ...TITLE, placeholder: "Automatic" },
    ] },
  // Sources: a safety binary_sensor (NINA, Meteoalarm, "Wetter & Warnungen") or a DWD warning level sensor
  // (sensor with warning_count, issue #55) – accept: "weather_warning" lets the picker offer the latter.
  { id: "casora_weather_warning", label: "Weather warning", template: "casora_weather_warning", domains: ["binary_sensor", "sensor"],
    classes: ["safety"], accept: "weather_warning",
    icon: "attention2", color: "var(--casora-color-orange, #FF9F0A)", fields: [
      ICON,
      { key: "sensors", type: "list", sortable: false, label: "Warning sensors", domains: ["binary_sensor", "sensor"], classes: ["safety"], accept: "weather_warning",
        placeholder: "Add a warning sensor", hint: "E.g. the NINA or Meteoalarm warnings or the DWD warning level for your town. The other warnings of the same device come along by themselves." },
      { ...TITLE, placeholder: "Warnings" },
    ] },
  { id: "casora_solar_tip", label: "Solar tip", template: "casora_solar_tip", domains: ["binary_sensor"], ownData: true,
    icon: "sun", color: "var(--casora-color-yellow, #FFCC00)", fields: [ICON, TITLE] },
  // #235: on an outdoor room's page the popup charts the house's outdoor sensors and the room area's own; outdoor_sensors
  // adds sensors by hand (a garden whose sensors sit in no area or another one).
  { id: "casora_vent", label: "Room climate", template: "casora_vent", domains: ["binary_sensor", "sensor"], ownData: true,
    icon: "wind", color: "var(--casora-color-teal, #00C3D0)", fields: [ICON, TITLE,
      { key: "outdoor_sensors", type: "list", label: "More outdoor sensors", domains: ["sensor"], classes: ["temperature"],
        placeholder: "Add a temperature sensor",
        hint: "For a garden, terrace or balcony: these temperature sensors join the chart in the popup, with the sensors of the room's area." },
    ] },
  // E05 (test 2): the tile finds its bins and calendar itself. The calendar is the one field a newcomer needs, so it
  // comes first; the optional bin sensor sits under More and lists only waste sensors (accept "waste"), not every sensor.
  { id: "casora_trash", label: "Waste collection", template: "casora_trash", domains: ["sensor"], ownData: true,
    accept: "waste", entityAdvanced: true, entityLabel: "Waste sensor",
    icon: "trash", fields: [
      { key: "trash_calendar", label: "Waste calendar", domains: ["calendar"], accept: "waste_calendar",
        placeholder: "Automatic", hint: "E.g. the calendar of Waste Collection Schedule – the tile finds the bins in it." },
      ICON,
      { ...TITLE, placeholder: "Waste" },
      // Same switch as Settings → Home & Devices → Waste collection: a Casora setting for every
      // waste tile, not a tile variable (setting: casora-panel-personal.js, _casoraSettingSwitch).
      { key: "waste.calendar_popup", setting: true, type: "bool", boolDefault: true, advanced: true,
        label: "Calendar in the waste popup", sub: "Month with the pickup days in the bin colors",
        hint: "Applies to all waste tiles" },
      // No reminder automation: popup v3 is clean (popup-richtlinien-v3.md §8) and no longer shows its switch.
    ] },
  // Calendar (issue #31): template and popup existed, the Studio did not offer the tile. Which calendars it
  // shows, their names and colors are a Casora setting for every calendar tile (Settings → Calendar), so the
  // tile asks for no calendar of its own (noEntity; the popup anchors on the first one). An entity from
  // older dashboards keeps working. The icon shows today's date, so no icon field.
  { id: "casora_calendar", label: "Calendar", template: "casora_calendar", domains: ["calendar"], noEntity: true,
    icon: "calendar-day", color: "var(--casora-color-red, #FF453A)", fields: [
      { key: "calendars", settingsLink: "calendars", label: "Calendars",
        hint: "Which calendars the tile and popup show, with name and color – the same for every calendar tile." },
      { ...TITLE, placeholder: "Calendar" },
    ] },
  // Vehicle picture (#89): the integration's image entity, an own photo or none (in the middle of the popup's wheel).
  { id: "casora_car", label: "Car", template: "casora_car", domains: ["sensor"], ownData: true, icon: "car_side_w2", fields: [ICON,
    { key: "vehicle_image", label: "Vehicle picture", type: "vehicleimage" }, TITLE] },
  { id: "casora_ebike", label: "E-bike", template: "casora_ebike", domains: ["sensor"], ownData: true, icon: "ebike", fields: [ICON, TITLE] },
  // Underfloor heating: thermostat tile with a Casora popup – behaves like a thermostat
  // (like) but has its own name and id, otherwise "Thermostat" would appear twice in the picker.
  { id: "fbh", like: "thermostat", label: "Floor heating", template: ["casora_thermostat", "casora_popup_fbh"],
    domains: ["climate"], icon: "heating_coil", fields: [
      { key: "temp_sensor", label: "Temperature sensor", domains: ["sensor"], classes: ["temperature"] },
      { key: "show_toggle", label: "Toggle button", type: "bool", boolDefault: true },
      { key: "master_switch", label: "Main switch", domains: ["switch"], find: { keys: ["main_switch"], domain: "switch" },
        advanced: true, group: "Popup", hint: "For a heating group: the switch that turns the whole system on or off." },
      TITLE_NAME,
    ] },
  { id: "casora_recipe", label: "Recipe of the week", template: "casora_recipe", domains: ["sensor"], ownData: true,
    icon: "chef-hat", color: "var(--casora-color-orange, #FF9F0A)", fields: [ICON, TITLE] },
  // Switch: tiles migrated from Hemma 1 and older versions (…_switch) and new ones – sockets, pumps, lamps on a switch.
  { id: "casora_switch", label: "Switch", template: "casora_switch", domains: ["switch"], icon: "power_on",
    color: "var(--casora-color-teal, #00C3D0)", fields: [
      ICON,
      { key: "show_toggle", label: "Toggle button", type: "bool", boolDefault: false },
      TITLE_NAME,
    ] },
  // Football (07.10.2026): one Team Tracker sensor per tile. The tile reads team, opponent, league and crest
  // from the sensor (scripts/local/11-fussball.js); TILE_MAIN_FIND in the panel only suggests Team Tracker sensors.
  { id: "casora_football", label: "Football", template: "casora_football", domains: ["sensor"], icon: "soccer",
    color: "var(--casora-color-green, #30D158)", entityLabel: "Team (Team Tracker)",
    entityPlaceholder: "A Team Tracker sensor", fields: [
      { key: "show_when_match", label: "Show", type: "select", options: ["", "week", "matchday", "around", "live"],
        optionLabels: { "": "Always", week: "In match weeks", matchday: "On match day",
          around: "Around the match", live: "Only live" },
        hint: "In match weeks: from 7 days before a match. During a match the tile always shows; afterwards it keeps the result until the next morning." },
      { key: "hours_before", label: "Hours before kick-off", type: "number", placeholder: "3",
        when: (v) => v.show_when_match === "around" },
      { key: "hours_after", label: "Show the result for (hours)", type: "number", placeholder: "Until the next morning",
        when: (v) => ["week", "matchday", "around"].includes(v.show_when_match) },
      TITLE_NAME,
    ] },
  // Pulse (battery/radio watchdog, own integration): tile + popup from the Pulse entities
  // (scripts/local/14-pulse.js). Main entity = Pulse's "Problems" sensor (finds itself);
  // only offered when Pulse is installed (onlyIf), the device assistant suggests it for the home page.
  { id: "casora_pulse", label: "Pulse", template: "casora_pulse", domains: ["sensor"], ownData: true, icon: "pulse",
    color: "var(--casora-color-green, #30D158)", entityLabel: "Pulse problems", entityPlaceholder: "Automatic",
    onlyIf: (hass) => !!window.casoraPulseInstalled && window.casoraPulseInstalled(hass),
    fields: [ICON, { ...TITLE, placeholder: "Pulse" }] },
  // Robot lawn mower (regular device card since 26.10; community card in 1.5): any lawn_mower entity. Status,
  // battery and connection; mow, pause, back to the station and park. Battery, connection, error, next start,
  // cutting height, blade usage, rain delay and work areas come from the entities on the same device, by the
  // integration's translation_keys (scripts/local/16-maeher.js SOURCES: Husqvarna Automower, Gardena smart system,
  // Worx Landroid, Segway Navimow, Ecovacs GOAT, Mammotion). Gardena also provides activity and error code as attributes.
  { id: "casora_lawn_mower", label: "Robot lawn mower", template: "casora_lawn_mower", domains: ["lawn_mower"],
    icon: "lawn-mower", color: "var(--casora-color-green, #30D158)", entityLabel: "Lawn mower",
    fields: [ICON, TITLE_NAME] },
  // Pet tracker (community card, card request #25): every Tractive device_tracker; battery, status, live tracking,
  // sound, light and activity come from the pet and its tracker device (scripts/local/26-haustier.js).
  { id: "casora_pet", label: "Pet tracker", template: "casora_pet", domains: ["device_tracker"],
    icon: "paw", color: "var(--casora-color-teal, #00C3D0)", entityLabel: "Pet", entityPlaceholder: "Choose your pet",
    community: { desc: "Where your pet is, battery and tracker status on the tile. The popup shows the map, live tracking, sound and light, today's activity against the daily goal, rest, sleep and the places of the last days. For Tractive.",
      needs: "tractive", needsText: "For every pet in the Tractive integration",
      needsMissing: "Tractive integration not installed yet" },
    fields: [ICON, TITLE_NAME] },
  // Shopping list (community card, card request #82): a to-do list – Bring! or any other. Tile: open items; popup: tick off,
  // put back, add (Casora's question with a text field, „Milch, 1 l“ = item and Bring specification), clear the ticked ones
  // (scripts/local/36-shopping.js, HA's to-do API; the popup is HA's to-do list card until popup v3).
  // Tasks: several to-do lists on one tile (43-aufgaben.js); no entity of its own, like the calendar.
  { id: "casora_tasks", label: "Tasks", template: "casora_tasks", domains: ["todo"], noEntity: true, icon: "tasks",
    color: "var(--casora-color-green, #30D158)",
    onlyIf: (hass) => !!(hass && hass.states && Object.keys(hass.states).some((id) => id.startsWith("todo."))),
    fields: [{ key: "lists", label: "Lists", type: "list", noAnchor: true, domains: ["todo"], placeholder: "Add list …", hint: "Empty: every to-do list in your home." },
      ICON, { ...TITLE, placeholder: "Tasks" }] },
  // Kitchen timer: Home Assistant's timer helpers on one tile (54-kuechen-timer.js); no entity of its own, like Tasks.
  // Tile: the timer ending soonest with its countdown (a finished one first); popup: the countdown on a dial, add time,
  // pause, stop, or set a new timer; the screensaver shows a running timer on top.
  { id: "casora_kitchen_timer", label: "Kitchen timer", template: "casora_kitchen_timer", domains: ["timer"], noEntity: true, icon: "kitchen-timer",
    color: "var(--casora-tone-heat, var(--casora-color-orange, #FF9F0A))",
    onlyIf: (hass) => !!(hass && hass.states && Object.keys(hass.states).some((id) => id.startsWith("timer."))),
    fields: [{ key: "timers", label: "Timers", type: "list", noAnchor: true, domains: ["timer"], placeholder: "Add timer …", hint: "Empty: every timer helper in your home." },
      ICON, { ...TITLE, placeholder: "Kitchen timer" }] },
  { id: "casora_shopping", label: "Bring! shopping list", template: "casora_shopping", domains: ["todo"],
    icon: "cart", color: "var(--casora-color-green, #30D158)", entityLabel: "List", entityPlaceholder: "Choose your shopping list",
    community: { desc: "How many items are open on the tile. The popup lists them with Bring's specification, ticks one off with a tap, adds new ones and clears the ticked ones. For Bring! and every other to-do list in Home Assistant.",
      needs: "todo", needsText: "For every to-do list, Bring! first", needsMissing: "No to-do list yet" },
    fields: [ICON, TITLE_NAME] },
  // Kettle (community card, card request #87): a kettle's water temperature – Xiaomi BLE's Smart Kettle (YM-K1501, V-SK152)
  // or any device named like a kettle (casoraKettleFind in 00-finder.js). Tile: temperature and whether it heats; popup: ring
  // with the water temperature, target and keep warm where the integration has them (scripts/local/37-kettle.js; HA rows until popup v3).
  { id: "casora_kettle", label: "Kettle", template: "casora_kettle", domains: ["sensor", "water_heater"],
    icon: "kettle", color: "var(--casora-color-orange, #FF9F0A)", entityLabel: "Water temperature", entityPlaceholder: "Your kettle's temperature",
    onlyIf: (hass) => !!(window.casoraKettleFind && window.casoraKettleFind.present(hass)),
    community: { desc: "Water temperature and whether it heats on the tile. The popup shows the temperature in a ring, since when it heats and its history; target temperature, modes and keep warm when your kettle's integration has them. For Xiaomi's Smart Kettle (Xiaomi BLE) and other kettles in Home Assistant." },
    fields: [ICON,
      { key: "power_entity", label: "Heating on/off", domains: ["binary_sensor"] },
      { key: "heater_entity", label: "Water heater entity", domains: ["water_heater"] },
      { key: "target_entity", label: "Target temperature", domains: ["number"] },
      { key: "keep_warm_entity", label: "Keep warm", domains: ["switch"] },
      TITLE_NAME] },
  // Map (community card, card request 159): a title and a symbol on the tile, no device needed; the popup is Home
  // Assistant's own map card, large (scripts/local/44-landkarte.js). Without entities: all persons and zones.
  { id: "casora_map", label: "Area map", template: "casora_map", domains: [], noEntity: true, icon: "map",
    color: "var(--casora-color-teal, #00C3D0)",
    community: { desc: "Home Assistant's map right on the tile, with the title and who is home. A tap opens it large in the popup: persons and zones, geo location data if you like, the way people took and the zoom you set. Without the map: a small tile with a title and a symbol.", darkShots: true },
    fields: [
      { key: "map_tile", label: "Map on the tile", type: "bool", boolDefault: true,
        hint: "The tile shows the map itself, large. Off: a small tile with a title and a symbol." },
      { key: "map_entities", label: "On the map", type: "list", noAnchor: true, domains: ["person", "zone", "device_tracker"], placeholder: "Add device …",
        hint: "Empty: all persons and zones." },
      { key: "map_geo", label: "Geo location data", type: "select", options: ["", "all"], optionLabels: { "": "None", all: "All sources" },
        // The sources this home has (attribute source of geo_location entities); a stored one stays selectable.
        dynOptions: (hass) => {
          const found = [...new Set(Object.keys((hass && hass.states) || {}).filter((id) => id.startsWith("geo_location."))
            .map((id) => (hass.states[id].attributes || {}).source).filter(Boolean))].sort();
          return { options: ["", "all", ...found], labels: {} };
        },
        hint: "Earthquakes, wildfires and other sources that put points on the map." },
      { key: "map_hours", label: "History (hours)", type: "number", placeholder: "0",
        hint: "How many hours of the way people took are drawn. 0: none." },
      { key: "map_zoom", label: "Default zoom", type: "number", placeholder: "14",
        hint: "How far the map zooms in when it fits everyone: 1 (world) to 20. Empty: Home Assistant's default." },
      { key: "map_theme", label: "Map look", type: "select", options: ["", "light", "dark"],
        optionLabels: { "": "Follows the theme", light: "Light map", dark: "Dark map" } },
      ICON, TITLE_NAME] },
  // Fuel prices: one Home fuel type (Studio → Fuel prices, section Nearby) as a whole-house tile, no entity.
  // A tap opens the Tanken view around home (scripts/local/12-tanken-zuhause.js). Offered only once a Home fuel type
  // sensor exists (a car's own Tanken sensor carries car_device_id and never counts).
  { id: "casora_fuel_prices", label: "Fuel prices tile", addDesc: "Cheapest price nearby", template: "casora_fuel_prices", domains: [], noEntity: true,
    icon: "mdi:gas-station", color: "var(--casora-color-teal, #00C3D0)",
    onlyIf: (hass) => !!(hass && hass.states && Object.keys(hass.states).some((id) => id.startsWith("sensor.casora_tanken_zuhause_")
      && !(hass.states[id].attributes || {}).car_device_id)),
    fields: [TITLE_NAME] },
  // Chargers nearby (issue 375): the car popup's list around home as a whole-house tile, no car, no entity
  // (scripts/local/45-charging.js). Without an Open Charge Map key the tile and its popup say where to set it.
  { id: "casora_charging", label: "Chargers nearby", addDesc: "Public chargers around your home", template: "casora_charging", domains: [], noEntity: true,
    icon: "ev-charger", color: "var(--casora-color-teal, #00C3D0)", fields: [ICON, TITLE_NAME] },
  // System (maintainer 16.12.2026): the house's own health on one tile, no entity (scripts/local/57-system.js). Tile:
  // „1 Problem · 4 Updates“ or „Alles in Ordnung“; popup: one ring over HA's repairs, the updates, weak batteries,
  // devices offline for over an hour and the backup, versions and System Monitor. Each section can be switched off; all
  // are on by default (stored only when off).
  { id: "casora_system", label: "System", addDesc: "Problems, updates, batteries and backup", template: "casora_system", domains: [], noEntity: true,
    icon: "attention2", color: "var(--casora-color-orange, #FF9F0A)",
    fields: [ICON, TITLE_NAME,
      { key: "system_problems", label: "Problems", type: "bool", boolDefault: true, section: "Popup sections",
        hint: "Home Assistant's repairs (admins only, like in Home Assistant)." },
      { key: "system_updates", label: "Updates", type: "bool", boolDefault: true, section: "Popup sections",
        hint: "The list of the Updates popup, with install and All." },
      { key: "system_batteries", label: "Batteries", type: "bool", boolDefault: true, section: "Popup sections",
        hint: "Batteries under the limit below." },
      { key: "battery_limit", label: "Battery limit (%)", type: "number", placeholder: "20", section: "Popup sections",
        hint: "Batteries at or under this level are listed. Empty: 20 %." },
      { key: "system_offline", label: "Offline", type: "bool", boolDefault: true, section: "Popup sections",
        hint: "Devices unavailable for more than an hour. Hidden and disabled ones are left out." },
      { key: "system_info", label: "System values", type: "bool", boolDefault: true, section: "Popup sections",
        hint: "Backup, Home Assistant versions, and disk, processor and memory with System Monitor." }] },
  // CO detector (community card, card request 124): a sensor with device_class carbon_monoxide (Matter's CO concentration
  // in ppm). Tile: the reading, the symbol in the color of its level (green, from 30 ppm yellow, from 50 orange, from 100
  // red); popup: the reading on a dial with the levels, Verlauf 24 h / 7 days, what to do, battery, self-test and alarm of
  // the same device (scripts/local/42-co.js).
  { id: "casora_co", label: "CO detector", template: "casora_co", domains: ["sensor"], classes: ["carbon_monoxide"],
    icon: "co", color: "var(--casora-color-green, #30D158)", entityLabel: "Carbon monoxide", entityPlaceholder: "Your CO sensor",
    onlyIf: (hass) => !!(hass && hass.states && Object.keys(hass.states).some((id) => id.startsWith("sensor.")
      && ((hass.states[id].attributes || {}).device_class === "carbon_monoxide"))),
    community: { desc: "Carbon monoxide in ppm on the tile, the symbol in the color of its level: green, from 30 ppm yellow, from 50 orange, from 100 red. The popup shows the value in a ring with the four levels, the history of 24 hours and 7 days, what to do when it rises and when it was last raised, plus battery, self-test and alarm of the detector. For every CO sensor, e.g. Matter smoke and CO alarms.",
      // The dark tile shot was taken mid-animation (Prüfrunde u02-13): only the popup has a dark image for now.
      darkShots: "popup" },
    fields: [ICON, TITLE_NAME] },
  // Smart meter (community card, card request 208): a smart meter's daily counters (Hildebrand Glow, Octopus Energy …):
  // electricity and gas consumption (energy) and cost (monetary), standing charge and the day's total, found on the tile's
  // integration (casoraSmartMeterFind in 00-finder.js). Tile: today's cost (or usage) of electricity and gas; popup: a day,
  // week or month of usage and cost from the long-term statistics, with a chart (scripts/local/50-smart-meter.js).
  { id: "casora_smart_meter", label: "Smart meter", template: "casora_smart_meter", domains: ["sensor"], classes: ["energy", "monetary", "gas"],
    icon: "energy", color: "var(--casora-color-yellow, #FFD60A)", entityLabel: "Meter sensor", entityPlaceholder: "Your smart meter's sensor",
    onlyIf: (hass) => !!(window.casoraSmartMeterFind && window.casoraSmartMeterFind.present(hass)),
    community: { desc: "Today's electricity and gas cost side by side on the tile, or the usage in kWh. The popup shows the day, the week or the month: usage and cost of electricity and gas apart, standing charge and total, and a chart with bars per hour or day. Week and month come from Home Assistant's statistics of the daily counters. For smart meters without solar, e.g. Hildebrand Glow and Octopus Energy." },
    fields: [ICON,
      { key: "tile_value", label: "On the tile", type: "select", options: ["cost", "usage"], optionLabels: { cost: "Cost", usage: "Usage" } },
      { key: "elec_energy_entity", label: "Electricity usage", domains: ["sensor"], classes: ["energy"], find: { smartmeter: "elec_energy_entity" }, group: "Electricity" },
      { key: "elec_cost_entity", label: "Electricity cost", domains: ["sensor"], classes: ["monetary"], find: { smartmeter: "elec_cost_entity" }, group: "Electricity" },
      { key: "gas_energy_entity", label: "Gas usage", domains: ["sensor"], classes: ["energy", "gas"], find: { smartmeter: "gas_energy_entity" }, group: "Gas" },
      { key: "gas_cost_entity", label: "Gas cost", domains: ["sensor"], classes: ["monetary"], find: { smartmeter: "gas_cost_entity" }, group: "Gas" },
      { key: "standing_entity", label: "Standing charge", domains: ["sensor"], classes: ["monetary"], find: { smartmeter: "standing_entity" }, group: "Cost" },
      { key: "total_cost_entity", label: "Total cost", domains: ["sensor"], classes: ["monetary"], find: { smartmeter: "total_cost_entity" }, group: "Cost" },
      TITLE_NAME] },
  // Heat pump (issue 132): a climate with program, hot water and compressor – thermostat tile underneath, own popup
  // (44-waermepumpe.js). Everything but the climate is optional; empty fields are found on the climate's device.
  { id: "casora_heat_pump", like: "thermostat", label: "Heat pump", template: "casora_heat_pump", domains: ["climate"],
    icon: "heat_pump", color: "var(--casora-color-orange, #FF9F0A)", entityLabel: "Heating (climate)", entityPlaceholder: "The heat pump's climate entity",
    fields: [
      { key: "temp_sensor", label: "Temperature sensor", domains: ["sensor"], classes: ["temperature"], placeholder: "None",
        hint: "Shown on the dial when the heating reports no temperature of its own." },
      { key: "water_heater_entity", label: "Hot water", domains: ["water_heater"], find: { heatpump: "water" }, group: "Hot water" },
      { key: "charge_button", label: "One-time charge", domains: ["button"], find: { heatpump: "charge" }, group: "Hot water" },
      { key: "compressor_entity", label: "Compressor", domains: ["binary_sensor"], find: { heatpump: "compressor" }, group: "Status" },
      { key: "pump_entity", label: "Heating circuit pump", domains: ["binary_sensor"], find: { heatpump: "pump" }, group: "Status" },
      { key: "circulation_entity", label: "Hot water circulation pump", domains: ["binary_sensor"], find: { heatpump: "circulation" }, group: "Status" },
      { key: "frost_entity", label: "Frost protection", domains: ["binary_sensor"], find: { heatpump: "frost" }, group: "Status" },
      { key: "outdoor_entity", label: "Outdoor temperature", domains: ["sensor"], classes: ["temperature"], find: { heatpump: "outdoor" }, group: "Values" },
      { key: "supply_entity", label: "Supply temperature", domains: ["sensor"], classes: ["temperature"], find: { heatpump: "supply" }, group: "Values" },
      { key: "return_entity", label: "Return temperature", domains: ["sensor"], classes: ["temperature"], find: { heatpump: "return" }, group: "Values" },
      // Shown only when chosen (feedback on the first beta: mostly fixed figures, not for the popup's first page).
      { key: "cop_entity", label: "Coefficient of performance", domains: ["sensor"], placeholder: "None", group: "Values" },
      { key: "power_entity", label: "Compressor power", domains: ["sensor"], classes: ["power"], placeholder: "None", group: "Values" },
      TITLE_NAME,
    ] },
  // Weather station (card request 383): a personal station of any make, one tile over its single sensors. The tile's entity is
  // one of them (the wind, else the rain); the rest is found on the station's devices by what they measure
  // (casoraWeatherStationFind in 00-finder.js) and can be chosen per reading, also when the station is spread over several
  // devices. Tile and popup: scripts/local/56-weather-station.js.
  { id: "casora_weather_station", label: "Weather station", addDesc: "Wind, rain and outdoor readings of your own station", template: "casora_weather_station",
    domains: ["sensor"], classes: ["wind_speed", "wind_direction", "precipitation", "precipitation_intensity", "temperature", "humidity", "atmospheric_pressure"],
    icon: "weather-station", color: "var(--casora-color-teal, #4E9E95)", entityLabel: "A sensor of the station", entityPlaceholder: "Best the wind speed",
    fields: [ICON,
      { key: "wind_entity", label: "Wind speed", domains: ["sensor"], classes: ["wind_speed", "speed"], find: { weatherstation: "wind" }, group: "Wind" },
      { key: "gust_entity", label: "Wind gusts", domains: ["sensor"], classes: ["wind_speed", "speed"], find: { weatherstation: "gust" }, group: "Wind" },
      { key: "bearing_entity", label: "Wind direction", domains: ["sensor"], find: { weatherstation: "bearing" }, group: "Wind",
        hint: "The direction the wind comes from, in degrees or as letters." },
      { key: "rain_rate_entity", label: "Rain intensity", domains: ["sensor"], classes: ["precipitation_intensity"], find: { weatherstation: "rate" }, group: "Rain" },
      { key: "rain_entity", label: "Rain total", domains: ["sensor"], classes: ["precipitation"], find: { weatherstation: "rain" }, group: "Rain",
        hint: "A sensor that counts up, per day, month, year or forever. Casora adds up the last 24 hours from it." },
      { key: "rain_week_entity", label: "Rain this week", domains: ["sensor"], classes: ["precipitation"], find: { weatherstation: "week" }, group: "Rain" },
      { key: "rain_month_entity", label: "Rain this month", domains: ["sensor"], classes: ["precipitation"], find: { weatherstation: "month" }, group: "Rain" },
      { key: "temp_entity", label: "Outdoor temperature", domains: ["sensor"], classes: ["temperature"], find: { weatherstation: "temp" }, group: "Values" },
      { key: "humidity_entity", label: "Outdoor humidity", domains: ["sensor"], classes: ["humidity"], find: { weatherstation: "humidity" }, group: "Values" },
      { key: "pressure_entity", label: "Air pressure", domains: ["sensor"], classes: ["atmospheric_pressure", "pressure"], find: { weatherstation: "pressure" }, group: "Values" },
      { key: "uv_entity", label: "UV index", domains: ["sensor"], find: { weatherstation: "uv" }, group: "Values" },
      { key: "solar_entity", label: "Sunlight", domains: ["sensor"], classes: ["irradiance", "illuminance"], find: { weatherstation: "solar" }, group: "Values" },
      TITLE_NAME] },
  // Velair (community card, issue #32): a climate Velair (HACS, domain velair) plans. Tile = the thermostat tile;
  // the popup adds Velair's schedule (today, week, on/off, editing a day) from Velair's WebSocket API and services
  // (scripts/local/31-velair.js, casoraVelairFind in 00-finder.js). Only offered when an entity has the platform velair.
  { id: "casora_velair", like: "thermostat", label: "Velair", template: "casora_velair", domains: ["climate"],
    icon: "velair", color: "var(--casora-color-orange, #FF9F0A)", entityLabel: "Climate", entityPlaceholder: "A climate Velair plans",
    onlyIf: (hass) => !!(window.casoraVelairFind && window.casoraVelairFind.present(hass)),
    community: { desc: "Temperature, target and mode on the tile like the thermostat. The popup sets the target temperature and the mode and shows Velair's mode; a row opens Velair's schedule: the week at a glance with each slot's target, schedule on or off and editing a day's slots. For climates planned by the Velair integration.",
      needs: "velair", needsText: "For every climate Velair plans", needsMissing: "Velair integration not installed yet" },
    // No icon field: the thermostat tile draws its own heating coil.
    fields: [
      { key: "temp_sensor", label: "Temperature sensor", domains: ["sensor"], classes: ["temperature"] },
      { key: "show_toggle", label: "Toggle button", type: "bool", boolDefault: true },
      // As on the thermostat tile (issue 170): casora_velair is casora_thermostat, which draws the line.
      { key: "sparkline", label: "Trend on tile", type: "bool", advanced: true, tileLevel: true,
        hint: "A small line of the room temperature over the last 24 hours." },
      TITLE_NAME] },
  // Smart Heating Control (community card, issue #240): a room of the HACS integration Smart Heating Control (domain
  // advanced_climate), which has no climate entity – the tile's entity is the room's Decision sensor (casoraShcFind in
  // 00-finder.js). Tile: room temperature, target and whether it heats; popup: the target on the dial (a manual change),
  // Automatik and the levels as moons, a row opens the week (profiles with their days, switching the profile, editing a
  // profile's slots) – scripts/local/51-smart-heating.js. Only offered when a room's Decision sensor is there.
  { id: "casora_smart_heating", label: "Smart Heating Control", template: "casora_smart_heating", domains: ["sensor"],
    icon: "smart_heating", color: "var(--casora-color-orange, #FF9F0A)", entityLabel: "Room", entityPlaceholder: "A room of Smart Heating Control",
    onlyIf: (hass) => !!(window.casoraShcFind && window.casoraShcFind.present(hass)),
    community: { desc: "Room temperature, target and whether the room heats on the tile. The popup sets the target as a manual change, goes back to automatic or picks a level, and shows the decision, the manual change and the house mode; a row opens the schedule: the week at a glance with each slot's level, switching the profile and editing a profile's time slots. For the rooms of the Smart Heating Control integration.",
      needs: "advanced_climate", needsText: "For every room of Smart Heating Control", needsMissing: "Smart Heating Control integration not installed yet" },
    fields: [ICON, TITLE_NAME] },
  // TV remote (community card, card request #269): an Android/Google TV's remote entity of HA's Android TV Remote
  // integration (casoraTvRemoteFind in 00-finder.js). Tile: name, on/off and the running app; popup: the third-party card
  // Firemote for this TV when it is installed (it drives the TV through the Android Debug Bridge player on the same
  // device), else Casora's own remote with the apps – scripts/local/53-tv-remote.js. Only offered with that integration.
  { id: "casora_tv_remote", label: "TV remote", template: "casora_tv_remote", domains: ["remote"],
    icon: "tv_remote", color: "var(--casora-color-blue, #5B8FC9)", entityLabel: "Remote", entityPlaceholder: "Your TV's remote",
    onlyIf: (hass) => !!(window.casoraTvRemoteFind && window.casoraTvRemoteFind.present(hass)),
    community: { desc: "Name, on or off and the running app on the tile. The popup shows the Firemote card for your TV when Firemote is installed from HACS: the full remote that looks like the real one. Without Firemote it shows Casora's own remote: arrows and OK, back, home, play/pause and volume, the apps to start and a hint what the full remote needs. For Android and Google TVs with the Android TV Remote integration.",
      needs: "androidtv_remote", needsText: "For every TV of Android TV Remote", needsMissing: "Android TV Remote integration not installed yet", darkShots: true },
    fields: [ICON,
      { key: "firemote_entity", label: "Firemote: media player", domains: ["media_player"], advanced: true,
        hint: "Firemote controls the TV through the Android Debug Bridge integration's media player. Empty: the one on the same device." },
      { key: "firemote_family", label: "Firemote: device family", type: "select", advanced: true,
        options: ["", "chromecast", "nvidia-shield", "onn", "xiaomi", "homatics", "amazon-fire"],
        optionLabels: { "": "Automatic", chromecast: "Google TV", "nvidia-shield": "NVIDIA Shield", onn: "onn.", xiaomi: "Xiaomi", homatics: "Homatics", "amazon-fire": "Amazon Fire" },
        hint: "Which remote Firemote draws. Automatic: from the device's maker." },
      { key: "firemote_type", label: "Firemote: device model", type: "text", advanced: true, placeholder: "Automatic",
        hint: "The model as Firemote names it, e.g. shield-tv-2019 or chromecast-hd. Empty: a usual model of the family." },
      TITLE_NAME] },
  // Chart (community card, card request #50): any numeric sensor with a state class (CPU load of System Monitor,
  // temperature, power, energy). Tile: value with unit and a 24 h sparkline; popup: Casora's own chart over
  // 24 h / 7 / 30 days / a year as a line or bars with up to four sensors and the statistics of the main one
  // (scripts/local/27-chart.js). chart_kind: '' automatic (bars for counters, line for readings) | line | bar | heat
  // (heatmap, issue 100: days × hours in the popup, a small 7-day grid on the tile); chart_span: '' 24 h | 7d | 30d | 1y – the range the popup opens with.
  { id: "casora_chart", label: "Chart", template: "casora_chart", domains: ["sensor"], pickInEditor: true,
    icon: "chart", color: "var(--casora-color-teal, #00C3D0)", entityLabel: "Sensor", entityPlaceholder: "A sensor with numbers",
    community: { desc: "Current value with unit and a 24-hour sparkline on the tile. The popup draws Casora's own chart over 24 hours, 7 or 30 days or a year as a line or bars with up to four sensors, a legend and the lowest, highest and average value – for any numeric sensor such as CPU load, temperature, power, energy or rainfall." },
    fields: [ICON, TITLE_NAME,
      { key: "chart_kind", label: "Display", type: "select", options: ["", "line", "bar", "heat"],
        optionLabels: { "": "Automatic", line: "Line", bar: "Bars", heat: "Heatmap" },
        hint: "Automatic draws bars for meters (energy, water, rainfall – sensors that count up) and a line for readings such as temperature or CPU load. Bars show one column per hour, day or month. The heatmap colors every hour by its value, one row per day (the year: one row per month), and the tile then shows the last 7 days as a small grid. The popup has a switch too, remembered until the page is reloaded." },
      { key: "chart_span", label: "Range when opening", type: "select", options: ["", "7d", "30d", "1y"],
        optionLabels: { "": "24 hours", "7d": "7 days", "30d": "30 days", "1y": "Year" },
        hint: "The range the popup shows first. The year draws twelve months." },
      // #72: the first sensor had no label of its own, only entity_2…4 had one.
      { key: "label_1", label: "Label", type: "text", advanced: true, placeholder: "The sensor's name",
        hint: "Name of this sensor in the popup's legend." },
      { key: "chart_color", label: "Line color", type: "color", advanced: true,
        hint: "Color of this sensor's line in the popup. The sparkline on the tile stays neutral." },
      { key: "entity_2", label: "Second sensor", domains: ["sensor"], group: "Popup",
        hint: "Up to three more sensors in the popup chart. With the same unit they share one chart; with different units the popup shows a switch between them." },
      { key: "label_2", label: "Label", type: "text", advanced: true, placeholder: "The sensor's name", when: (v) => !!v.entity_2 },
      { key: "color_2", label: "Color", type: "color", advanced: true, when: (v) => !!v.entity_2 },
      { key: "entity_3", label: "Third sensor", domains: ["sensor"], when: (v) => !!v.entity_2 },
      { key: "label_3", label: "Label", type: "text", advanced: true, placeholder: "The sensor's name", when: (v) => !!v.entity_3 },
      { key: "color_3", label: "Color", type: "color", advanced: true, when: (v) => !!v.entity_3 },
      { key: "entity_4", label: "Fourth sensor", domains: ["sensor"], when: (v) => !!v.entity_3 },
      { key: "label_4", label: "Label", type: "text", advanced: true, placeholder: "The sensor's name", when: (v) => !!v.entity_4 },
      { key: "color_4", label: "Color", type: "color", advanced: true, when: (v) => !!v.entity_4 },
    ] },
  // Frigate (community card, from card request #22): camera tile for cameras of the Frigate integration
  // (only Frigate sets device_class "camera"), plus detections, snapshots and switches on the same device
  // (scripts/local/23-frigate.js). Fields like the camera tile, without the popup fields of the camera overview.
  { id: "casora_frigate", label: "Frigate camera", template: "casora_frigate", domains: ["camera"], classes: ["camera"],
    icon: "camera", entityLabel: "Frigate camera",
    // "Seen" (frigate/reviews/viewed) applies per Frigate user = the integration's user (23-frigate.js F.mark).
    community: { desc: "Live camera with what Frigate detected last. The popup shows the live view and the latest alerts and detections; its main switch turns detection on and off. “Seen” is stored by Frigate for the user the integration signs in with – so everyone in Home Assistant shares the same state.",
      needs: "frigate", needsText: "For every camera of the Frigate integration",
      needsMissing: "Frigate integration not installed yet", darkShots: true },
    fields: [ICON, TITLE_NAME,
      { key: "status_entity", label: "Status from", domains: ["camera", "binary_sensor"],
        classes: { binary_sensor: ["connectivity"] }, advanced: true, placeholder: "This camera",
        hint: "Optional. Another camera or a connection sensor that tells whether the camera is reachable, e.g. when the picture comes through a proxy (go2rtc, Frigate, Scrypted) that stays ready although the camera is gone. Picture and popup stay with this camera." },
      { key: "refresh_s", label: "Refresh image", type: "select", advanced: true, tileLevel: true,
        options: ["5", "", "30", "60", "0", "detect"],
        optionLabels: { "5": "Every 5 seconds", "": "Every 10 seconds", "30": "Every 30 seconds", "60": "Every 60 seconds", "0": "Never", "detect": "Only on detection" },
        hint: "How often the tile fetches a new still image while it is visible. The tile says \"Up to date\" while the picture is fresh and shows its age in the warning color when the camera stops delivering. “Never” fetches one picture when the tile appears and then leaves the camera alone, for battery cameras. “Only on detection” does the same and fetches one new picture when the camera detects a person or motion." },
      // Frigate 2: live image instead of a still (23-frigate.js tileWatch) – only while visible and in front, else torn down.
      { key: "live_tile", label: "Live on the tile", type: "bool", boolDefault: false, advanced: true, tileLevel: true,
        hint: "Plays the muted live stream on the tile instead of the still image – only while the tile is visible and the page is open, so it uses more data only then. Without a stream (or if it fails) the tile keeps the still image." },
      // #61: which go2rtc stream of the camera plays (23-frigate.js F.pickStream); phone default = the sub stream.
      { key: "stream_tile", label: "Stream on the tile", type: "select", advanced: true, tileLevel: true,
        options: [""], optionLabels: { "": "Standard" }, dynOptions: frigateStreams(false),
        when: (v) => v.live_tile === true || v.live_tile === "true",
        hint: "Which of the camera's streams plays live on the tile. “Standard” is the stream Home Assistant knows for this camera; the others come from Frigate (go2rtc)." },
      { key: "stream_tile_phone", label: "Stream on the tile (phone)", type: "select", advanced: true, tileLevel: true,
        options: ["", "standard"], optionLabels: { "": "Automatic", standard: "Standard" }, dynOptions: frigateStreams(true),
        when: (v) => v.live_tile === true || v.live_tile === "true",
        hint: "On a phone. “Automatic” takes the camera's sub stream when Frigate has one – it needs less data – otherwise the same stream as on the desktop." },
      { key: "stream_popup", label: "Stream in the popup (default)", type: "select", advanced: true,
        options: [""], optionLabels: { "": "Standard" }, dynOptions: frigateStreams(false),
        hint: "The stream the popup starts with. With more than one stream the popup shows a switch below the picture; the choice there holds until the browser is closed." },
      { key: "stream_popup_phone", label: "Stream in the popup on the phone", type: "select", advanced: true,
        options: ["", "standard"], optionLabels: { "": "Automatic", standard: "Standard" }, dynOptions: frigateStreams(true),
        hint: "On a phone. “Automatic” starts with the sub stream when Frigate has one, otherwise with the desktop's stream." },
    ] },
  // Reolink doorbell (community card, from card request #23): camera tile for the live camera of a Reolink
  // doorbell (device with the "visitor" doorbell button), plus rings, detections, quick replies, siren and
  // settings on the same device (scripts/local/24-klingel.js). "Talk" is experimental and off by default.
  { id: "casora_reolink_doorbell", label: "Reolink doorbell", template: "casora_reolink_doorbell", domains: ["camera"],
    icon: "doorbell", entityLabel: "Doorbell camera",
    onlyIf: (hass) => !!(hass && hass.entities && Object.values(hass.entities).some((e) => e && e.translation_key === "visitor")),
    community: { desc: "Doorbell with live picture that says when someone rang. The popup has the live view with sound, quick replies, the siren, who rang lately and the doorbell's volume (ring, talk, speaker).",
      needs: "reolink", needsText: "For every Reolink doorbell", needsMissing: "Reolink integration not installed yet",
      darkShots: true },
    fields: [ICON, TITLE_NAME,
      { key: "still_entity", label: "Still image from", domains: ["camera", "image"], advanced: true,
        placeholder: "Automatic",
        hint: "Optional. Another camera or image entity whose picture the tile shows. Without it, Casora uses a snapshot entity of the same camera if there is one (e.g. Reolink snapshots), otherwise this camera. The popup always shows this camera live." },
      { key: "refresh_s", label: "Refresh image", type: "select", advanced: true, tileLevel: true,
        // "Only on detection" (#399): like "Never", plus one picture per ring or detection (casora-core.js casoraCamMode).
        options: ["5", "", "30", "60", "0", "detect"],
        optionLabels: { "5": "Every 5 seconds", "": "Every 10 seconds", "30": "Every 30 seconds", "60": "Every 60 seconds", "0": "Never", "detect": "Only on detection" },
        hint: "How often the tile fetches a new still image while it is visible. The tile says \"Ready\" while the picture is fresh and shows its age in the warning color when the doorbell stops delivering. “Never” fetches one picture when the tile appears and then leaves the camera alone, for battery cameras. “Only on detection” does the same and fetches one new picture when someone rings or the doorbell detects a person or motion." },
      { key: "talk", label: "Talk (experiment)", type: "bool", advanced: true, group: "Popup",
        hint: "Adds a Talk button under the live picture: your microphone goes to the doorbell through Home Assistant's own WebRTC connection. Only works over HTTPS, with the doorbell connected in your network (RTSP), and only if the doorbell accepts it – many Reolink doorbells don't. If it doesn't, the popup says so and listening keeps working." },
      // Second camera (#23): switcher on the live image in the popup; large image while listening/talking (tablet request).
      { key: "camera2", label: "Second camera", domains: ["camera"], group: "Popup",
        hint: "Optional. Another camera, for example the entrance. The popup then shows a switch on the live picture to change between the doorbell and this camera. Talking always goes to the doorbell." },
      { key: "big_on_audio", label: "Large picture when listening/talking", type: "bool", boolDefault: true, advanced: true, group: "Popup",
        hint: "Tapping Listen or Talk opens the live picture large over the popup. Close it with ×, Esc or by swiping down." },
    ] },
  // Fridge / freezer (24.10.2026): pick one entity of the appliance (a zone temperature, setpoint or door);
  // scripts/local/00-finder.js casoraFridgeFind finds the rest on the device – Liebherr (HA core), Home Connect
  // (core, homeconnect_ws, home_connect_alt) or a device named like a fridge. ownData: without an entity the tile
  // takes the house's fridge. find.fridge: the finder's field names (z1temp, z1set, z2temp, z2set, door, supercool …).
  { id: "casora_fridge", label: "Fridge", template: "casora_fridge", domains: ["sensor", "number", "binary_sensor", "climate"], ownData: true,
    icon: "fridge", color: "var(--casora-color-teal, #00C3D0)", entityLabel: "Fridge", entityPlaceholder: "A zone temperature, setpoint or door of the fridge",
    fields: [
      ICON,
      TITLE_NAME,
      { key: "entity_zone1_temp", label: "Zone 1 temperature", domains: ["sensor"], classes: ["temperature"], find: { fridge: "z1temp" },
        advanced: true, group: "Zones" },
      { key: "entity_zone1_set", label: "Zone 1 setpoint", domains: ["number", "climate"], find: { fridge: "z1set" }, advanced: true },
      { key: "entity_zone2_temp", label: "Zone 2 temperature", domains: ["sensor"], classes: ["temperature"], find: { fridge: "z2temp" }, advanced: true },
      { key: "entity_zone2_set", label: "Zone 2 setpoint", domains: ["number", "climate"], find: { fridge: "z2set" }, advanced: true },
      { key: "entity_door", label: "Door", domains: ["binary_sensor"], classes: ["door", "opening"], find: { fridge: "door" }, advanced: true },
      { key: "sw_super_cool", label: "SuperCool", domains: ["switch"], find: { fridge: "supercool" }, advanced: true, group: "Modes" },
      { key: "sw_super_frost", label: "SuperFrost", domains: ["switch"], find: { fridge: "superfrost" }, advanced: true },
      { key: "sw_night", label: "Night mode", domains: ["switch"], find: { fridge: "night" }, advanced: true },
      { key: "sw_party", label: "Party mode", domains: ["switch"], find: { fridge: "party" }, advanced: true },
    ] },
  // Flexible tile (issue #52, forum wish): any entity or none; the popup is assembled from sections – values
  // (up to 8 rows), 24 h history, the entity's own controls and the shared own cards (scripts/local/28-free-tile.js).
  // The entity is optional (ownData, emptyWord): "Add a tile" adds it straight away with the title only, the
  // preview shows no "Automatic" for it. Many domains, so the Studio suggests no device of its own.
  { id: "casora_free", label: "Universal tile", template: "casora_free", domains: FREE_DOMAINS, ownData: true, emptyWord: "",
    icon: "universal", color: "var(--casora-color-teal, #00C3D0)", entityLabel: "Entity", entityPlaceholder: "Optional – any device",
    fields: [
      ICON,
      { ...TITLE_NAME, advanced: false },
      { key: "free_values", label: "Values", type: "list", domains: FREE_DOMAINS, placeholder: "Add device …",
        hint: "Up to 8 devices as rows in the popup, each with name and state. Tapping a row opens its details." },
      { key: "free_value_labels", label: "Label", type: "map", over: "free_values", kind: "text",
        when: (v) => Array.isArray(v.free_values) && v.free_values.length > 0 },
      { key: "free_chart", label: "History (24 h)", type: "bool", boolDefault: false,
        hint: "A chart of the last 24 hours – of this tile's entity, or of the one chosen below. Only numeric values have a history." },
      { key: "free_chart_entity", label: "History of", domains: ["sensor", "number", "input_number", "counter"],
        placeholder: "This tile's entity", when: (v) => !!v.free_chart },
      { key: "free_controls", label: "Controls", type: "bool", boolDefault: true,
        hint: "The device's own controls in the popup: on/off, brightness, cover buttons, lock, media keys, target temperature." },
      { key: "free_status", label: "Large status", type: "bool", boolDefault: true,
        hint: "The device's symbol and state at the top of the popup. Off: the state stays in the popup's head." },
      { key: "free_since", label: "Text under the status", type: "text", placeholder: "Since 8 min",
        hint: "Your own words instead of the time since the last change. {time} inserts that time." },
    ] },
  // Entity list (card request #59): settings from a group (in the group's order), a hand-picked list or everything with an
  // HA label, as popup rows with their own control – switch, time, − / +, choice – in one or two columns (Auto: one on the
  // phone), with optional section headings (scripts/local/34-entity-list.js). No entity of its own: the fields say what
  // it lists. list_source: '' group | pick | label; list_layout: '' auto | 1 | 2; list_sections: [{title, before}].
  { id: "casora_entity_list", label: "Entity list", template: "casora_entity_list", domains: [], noEntity: true,
    icon: "list", color: "var(--casora-color-teal, #00C3D0)", fields: [
      ICON,
      TITLE_NAME,
      { key: "list_source", label: "Where do the entries come from?", type: "select", seg: true, options: ["", "pick", "label"],
        optionLabels: { "": "Group", pick: "Pick", label: "HA label" } },
      { key: "list_group", label: "Group", domains: GROUP_DOMAINS, accept: "group", when: (v) => !v.list_source || v.list_source === "group",
        hint: "The list keeps the group's order." },
      { key: "list_entities", label: "Entries", type: "list", domains: FREE_DOMAINS, placeholder: "Add device …",
        when: (v) => v.list_source === "pick", hint: "In the order you add them." },
      { key: "list_label", label: "HA label", type: "select", options: [""], optionLabels: { "": "Choose a label" },
        dynOptions: haLabels, when: (v) => v.list_source === "label",
        hint: "Every device with this label in Home Assistant, sorted by name." },
      { key: "list_layout", label: "Display", type: "select", seg: true, options: ["1", "2", ""],
        optionLabels: { "1": "One column", "2": "Two columns", "": "Auto" },
        hint: "Auto: one column on the phone, two on larger screens." },
      { key: "list_sections", label: "Sections", type: "headings",
        hint: "Optional. Type a heading such as “Per month”, then choose the entry it goes before." },
    ] },
  // "Mehr" (card request #59): one tile for lists and charts that need no tile of their own. Lists are groups (each shown
  // like an entity list), charts are sensors (each shown as the Chart tile's popup); a tap opens it in the same popup
  // with ‹ back (scripts/local/34-entity-list.js). Defined right here instead of pointing at other tiles.
  { id: "casora_more", label: "More", template: "casora_more", domains: [], noEntity: true,
    icon: "grid", color: "var(--casora-color-teal, #00C3D0)", fields: [
      ICON,
      TITLE_NAME,
      { key: "more_lists", label: "Lists", type: "list", domains: GROUP_DOMAINS, accept: "group", placeholder: "Add group …",
        hint: "Each group becomes a list in the popup, with its devices in the group's order." },
      { key: "more_list_labels", label: "Name", type: "map", over: "more_lists", kind: "text",
        when: (v) => Array.isArray(v.more_lists) && v.more_lists.length > 0 },
      { key: "more_charts", label: "Charts", type: "list", domains: ["sensor"], placeholder: "Add sensor …",
        hint: "Each sensor opens as a chart like the Chart tile's popup: 24 hours, 7 or 30 days or a year." },
      { key: "more_chart_labels", label: "Name", type: "map", over: "more_charts", kind: "text",
        when: (v) => Array.isArray(v.more_charts) && v.more_charts.length > 0 },
      // Tiles already on the dashboard (#59): a tap opens that tile's own popup, with its own settings.
      { key: "more_tiles", label: "Tiles", type: "list", tiles: true, placeholder: "Add tile …",
        hint: "Each opens the popup of its tile on this dashboard, with that tile's own settings (a Chart tile with its periods, for example)." },
      { key: "more_tile_labels", label: "Name", type: "map", over: "more_tiles", kind: "text",
        when: (v) => Array.isArray(v.more_tiles) && v.more_tiles.length > 0 },
    ] },
  // Aquarium overview (Hemma 1 and older versions "…_aquarium"): up to three tanks in one tile. Only for
  // editing migrated tiles – new tanks get the aquarium tile (casora_aquarium_tank).
  { id: "casora_aquariums", label: "Aquariums", template: "casora_aquarium", hidden: true, domains: ["sensor"],
    classes: ["temperature"], entityLabel: "Water temperature", icon: "fish", fields: [
      ICON,
      { key: "entity_freshwater", label: "Freshwater tank", domains: ["sensor"], classes: ["temperature"] },
      { key: "entity_saltwater", label: "Saltwater tank", domains: ["sensor"], classes: ["temperature"] },
      { key: "entity_turtle", label: "Turtle tank", domains: ["sensor"], classes: ["temperature"] },
      TITLE,
    ] },
];

// Community cards (1.5): tile types with `community: {desc, needs?, preview?}` – built from card requests,
// they ship with the release but only show in "Add a tile" once added under Community
// (window.casoraCommunityOn, casora-panel-community.js). The Studio always recognizes existing tiles.
//   desc   – short description (English, translation in translations/panel)
//   needs  – integration (domain) the card needs; if it is missing, a hint says so
//   needsText / needsMissing – readable hint for it (otherwise "Needs <integration>")
//   preview – preview image, otherwise /casora_assets/community/<id>.webp; popup image optional <id>-popup.webp
//   darkShots – own preview images for the dark profile: <id>-dark.webp / <id>-popup-dark.webp (falls back to light);
//            "popup" – only the popup has a dark image, the tile shows the light one
//   retired – card is discontinued: no longer in the community list (except for those who added it –
//            there only "Remove") and never again in "Add a tile"; existing tiles keep
//            working, the editor shows a hint. A later release can then delete the tile type and template.
window.casoraCommunityType = (t) => {
  if (!t || !t.community || t._communityWrapped) return t;
  const own = t.onlyIf;
  t.onlyIf = (hass) => !t.community.retired && !!(window.casoraCommunityOn && window.casoraCommunityOn.has(t.id)) && (!own || own(hass));
  if (t.community.retired && Array.isArray(t.fields) && t.fields.length) {
    t.fields = [{ ...t.fields[0], hint: "This Community card is being retired. Your tiles keep working for now; a later update removes it." }].concat(t.fields.slice(1));
  }
  t._communityWrapped = true;
  return t;
};
window.CASORA_TILE_TYPES.forEach(window.casoraCommunityType);

// Symbole, die Casora mitliefert, aber das Panel nicht kennt (Auswahlliste + Kachelliste).
window.CASORA_EXTRA_ICONS = Object.fromEntries([
  "3D_Printer", "dryer", "dishwasher", "fish", "camera", "attention2", "sun", "trash", "car", "car_side",
  "car_side_w2", "ebike", "chef-hat", "shield_check", "shield_lock", "shield_moon", "shield_off",
  "shield_alarm", "shield_bypass", "shield_vacation", "calendar", "calendar-day", "window-open",
  "window-closed", "heating_coil", "wind", "rooms", "soccer", "pulse", "lawn-mower", "coffee-maker", "paw",
  "coffee-espresso", "coffee-doppio", "coffee-cup", "coffee-cappuccino", "coffee-latte", "coffee-tall", "coffee-water",
  "coffee-milk", "coffee-tea", "chart", "velair", "list", "tasks", "grid", "cart", "universal", "kettle", "co", "heat_pump",
  "coffee-milk", "coffee-tea", "chart", "velair", "list", "tasks", "grid", "cart", "universal", "kettle", "co", "map", "smart_heating", "kitchen-timer", "ev-charger", "weather-station", "tv_remote",
].map((n) => [n, "/casora_assets/icons/" + n + ".svg"]));

// Preview: show conditional cards (type: conditional) as the dashboard does –
// invisible while the condition is not met, otherwise the card inside.
// Returns: {hidden: true} | {inner: <card>} | {} (draw unchanged).
(() => {
  const asList = (v) => (Array.isArray(v) ? v : v === undefined ? [] : [v]).map(String);
  function check(c, states) {
    if (!c || typeof c !== "object") return true;
    const kind = c.condition || (c.entity ? "state" : "");
    if (kind === "and") return (c.conditions || []).every((x) => check(x, states));
    if (kind === "or") return (c.conditions || []).some((x) => check(x, states));
    if (kind === "not") return !(c.conditions || []).some((x) => check(x, states));
    const st = c.entity && states[c.entity];
    const val = st ? String(st.state) : "unavailable";
    if (kind === "state") {
      if (c.state !== undefined && !asList(c.state).includes(val)) return false;
      if (c.state_not !== undefined && asList(c.state_not).includes(val)) return false;
      return true;
    }
    if (kind === "numeric_state") {
      const n = Number(val);
      if (!Number.isFinite(n)) return false;
      if (c.above !== undefined && !(n > Number(c.above))) return false;
      if (c.below !== undefined && !(n < Number(c.below))) return false;
      return true;
    }
    return true; // show screen, user, time …
  }
  // Cards the dashboard actually shows at this spot (0, 1 or more).
  function shown(card, states) {
    if (!card || typeof card !== "object") return [];
    if (card.type === "custom:button-card") return [card];
    if (card.type === "conditional") {
      if (!(card.conditions || []).every((c) => check(c, states))) return [];
      return shown(card.card, states);
    }
    if (card.type === "custom:auto-entities") {
      // Only explicit entries (entity_id + optional state) – as in Casora's dashboards.
      const out = [];
      for (const inc of ((card.filter || {}).include || [])) {
        if (!inc || !inc.entity_id || String(inc.entity_id).includes("*")) continue;
        const st = states[inc.entity_id];
        if (!st) continue;
        if (inc.state !== undefined && !asList(inc.state).includes(String(st.state))) continue;
        const opt = Object.assign({ type: "custom:button-card", entity: inc.entity_id }, inc.options || {});
        out.push(...shown(opt, states));
      }
      return out;
    }
    // Swipe card: the first tile in it stands in for it.
    if (Array.isArray(card.cards)) {
      for (const c of card.cards) { const s = shown(c, states); if (s.length) return [s[0]]; }
    }
    return [];
  }
  // Pages of a swipe card – also when it sits inside a condition or auto-entities collects its
  // pages (air purifiers, aquariums). Otherwise 0. Previously collected pages sat side by side in the
  // preview and came and went with every toggle (flicker).
  const isSwipe = (c) => !!c && /swipe|carousel/.test(String(c.type || ""));
  function swipePages(card, states) {
    let c = card, n = 0;
    while (c && c.type === "conditional" && c.card && n++ < 4) c = c.card;
    if (!c || typeof c !== "object") return 0;
    if (isSwipe(c) && Array.isArray(c.cards)) return c.cards.filter((x) => shown(x, states).length).length;
    if (c.type === "custom:auto-entities" && isSwipe(c.card)) return shown(c, states).length;
    return 0;
  }
  window.casoraPreviewUnwrap = (tile, hass) => {
    if (!tile || tile.type === "custom:button-card" || !tile.type) return {};
    const cards = shown(tile, (hass && hass.states) || {});
    if (!cards.length) return { hidden: true };
    const pages = swipePages(tile, (hass && hass.states) || {});
    if (pages) return { inner: cards[0], pages };
    // Swipe card: one tile as on the dashboard, plus page dots for the others.
    if (cards.length === 1 && tile.type !== "conditional" && Array.isArray(tile.cards)) {
      const pages = tile.cards.filter((c) => shown(c, (hass && hass.states) || {}).length).length;
      return { inner: cards[0], pages };
    }
    return cards.length === 1 ? { inner: cards[0] } : { cards };
  };
})();

// Preview: icon and state text of Casora tiles from their template chain,
// so the preview shows the same as the dashboard (state_display runs with
// the same values). Errors silently fall back to the panel behavior.
(() => {
  // Fallback for device states when the template builds its text via a module
  // not loaded in the panel (e.g. washing machine via _casoraLaundry).
  const WORDS = {
    de: { running: "Läuft", run: "Läuft", starting: "Startet", ending: "Endet", paused: "Pausiert",
          user_paused: "Pausiert", finished: "Fertig", finish: "Fertig", off: "Aus", idle: "Bereit",
          ready: "Bereit", anti_wrinkle: "Knitterschutz", rinse: "Spülen", clean: "Reinigen",
          delay_wait: "Startet später", printing: "Druckt", on: "An" },
    en: { running: "Running", run: "Running", off: "Off", idle: "Ready", ready: "Ready", finished: "Finished" },
    es: { running: "En marcha", run: "En marcha", starting: "Iniciando", ending: "Termina", paused: "En pausa",
          user_paused: "En pausa", finished: "Terminado", finish: "Terminado", off: "Apagado", idle: "Listo",
          ready: "Listo", anti_wrinkle: "Antiarrugas", rinse: "Aclarar", clean: "Limpiar",
          delay_wait: "Empieza más tarde", printing: "Imprimiendo", on: "Encendido" },
  };
  const OURS = new Set((window.CASORA_TILE_TYPES || []).map((t) => t.template));
  const OWN_DATA = new Set(["casora_trash"]);
  // T04 (test 2): lights and locks are the panel's own types (not in CASORA_TILE_TYPES), so the preview guessed
  // "Alle an"/"Entriegelt" while the dashboard counted "24 An"/"2 entriegelt" – their templates run here too.
  // u08-07: plants too (the preview said „Pflanze – Braucht Aufmerksamkeit“ beside the dashboard's „Yucca – Steht zu nass“).
  // z3: media, cameras and covers likewise – the preview gave every TV, Apple TV, PlayStation and the cameras tile
  // the speaker/doorbell fallback, and a blinds group "Geöffnet" where the dashboard says "Alle geöffnet".
  const PANEL_OWN = ["casora_light", "casora_lock", "casora_plant", "casora_media", "casora_cameras", "casora_cover"];
  PANEL_OWN.forEach((n) => OURS.add(n));
  const names = (t) => (Array.isArray(t) ? t : t ? [t] : []);
  const isOurs = (tile) => names(tile && tile.template).some((n) => OURS.has(n));
  // Also tile types with a template list (underfloor heating: casora_thermostat + casora_popup_fbh).
  const OURS_ANY = new Set((window.CASORA_TILE_TYPES || []).flatMap((t) => names(t.template)).concat(["casora_plant"]));
  const isOursAny = (tile) => names(tile && tile.template).some((n) => OURS_ANY.has(n));

  function resolve(templates, list, seen = new Set()) {
    const out = { variables: {} };
    for (const n of names(list)) {
      if (seen.has(n) || !templates || !templates[n]) continue;
      seen.add(n);
      const t = templates[n];
      const base = resolve(templates, t.template, seen);
      Object.assign(out.variables, base.variables, t.variables || {});
      for (const k of ["state_display", "icon", "entity_picture", "entity", "name"]) {
        if (t[k] !== undefined) out[k] = t[k];
        else if (base[k] !== undefined && out[k] === undefined) out[k] = base[k];
      }
    }
    return out;
  }

  function run(code, ctx) {
    if (typeof code !== "string") return code;
    const m = code.match(/^\s*\[\[\[([\s\S]*)\]\]\]\s*$/);
    if (!m) return code;
    // eslint-disable-next-line no-new-func
    const fn = new Function("states", "entity", "variables", "hass", "user", "html", m[1]);
    return fn(ctx.states, ctx.entity, ctx.variables, ctx.hass, ctx.hass && ctx.hass.user, (s) => s);
  }

  function ctxFor(tile, ent, hass, tpl) {
    const variables = Object.assign({}, tpl.variables, tile.variables || {});
    const ctx = { states: (hass && hass.states) || {}, entity: ent, variables, hass };
    // Like button-card: evaluate variables in order, later ones see earlier ones.
    for (const k of Object.keys(variables)) {
      const v = variables[k];
      if (typeof v === "string" && v.includes("[[[")) {
        try { variables[k] = run(v, ctx); } catch (e) { variables[k] = undefined; }
      }
    }
    return ctx;
  }

  // Room climate (casora_vent) and solar tip (casora_solar_tip) build their text via
  // window._casoraVent / _casoraSolar from scripts/local/05-standard-medien.js – without the
  // module the preview only said "Off". Load it once (pure functions, no cards).
  let medien = false, fussball = false, kaffee = false, fridge = false, finder = false;
  const needMedien = (tile) => {
    const tn = names(tile && tile.template);
    // Waste: bins and calendar via window.casoraDevice.waste (scripts/local/00-finder.js) – without it the
    // preview said "Automatic" while the dashboard showed "2 days · Organic" (E06).
    if (!finder && !(window.casoraDevice && window.casoraDevice.waste) && tn.includes("casora_trash")) {
      finder = true;
      (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/00-finder.js").catch(() => {});
    }
    // Fridge: state ("7 °C · −18 °C", "Tür offen") via window._casoraFridge (scripts/local/30-fridge.js).
    if (!fridge && !window._casoraFridge && tn.includes("casora_fridge")) {
      fridge = true;
      (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/30-fridge.js").catch(() => {});
    }
    // Coffee machine: state ("Ready", "Cappuccino · 40 %") via window._casoraCoffee (scripts/local/25-coffee.js);
    // without the module the preview showed the integration's raw state ("Brewing").
    if (!kaffee && !window._casoraCoffee && tn.includes("casora_coffee")) {
      kaffee = true;
      (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/25-coffee.js").catch(() => {});
    }
    // Football: text ("Sat 18:30 · vs …") from window._casoraFootball (scripts/local/11-fussball.js).
    if (!fussball && !window._casoraFootball && tn.includes("casora_football")) {
      fussball = true;
      // After the finder: the football text takes its day words from window.casoraDayWord (00-finder.js).
      const imp = window.casoraImportScript || ((p) => import("/casora_scripts/" + p));
      imp("local/00-finder.js").catch(() => {}).then(() => imp("local/11-fussball.js")).catch(() => {});
    }
    if (medien || (window._casoraVent && window._casoraSolar)) return;
    if (!tn.some((n) => n === "casora_vent" || n === "casora_solar_tip")) return;
    medien = true;
    (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/05-standard-medien.js").catch(() => {});
  };

  // The house light tile (light_rooms_auto) counts the rooms' lights via window._casoraHouseLights, which reads the
  // dashboard's config – in the Studio the rooms being edited (casoraBasis.houseLights, the same rule).
  // What the dashboard reads from its config, from the rooms being edited: the rooms' lights (Home's own view is no
  // room there, as window._casoraHouseLights skips the first view) and Home's light badge.
  const studioHouse = (rooms) => {
    const B = window.casoraBasis;
    const home = rooms.find((r) => r && r.path === "home") || rooms[0];
    const others = rooms.length > 1 ? rooms.filter((r) => r !== home) : rooms;
    return {
      lights: (h) => B.houseLights(h, others),
      // The house tile follows Home's light badge (window._casoraHomeLightVars): Home's variables being edited.
      home: () => (window._casoraHomeLightVarsOf && home ? window._casoraHomeLightVarsOf(home.variables) : null),
    };
  };
  const withHouseLights = (rooms, fn) => {
    const B = window.casoraBasis;
    if (!rooms || !B || !B.houseLights) return fn();
    const was = window._casoraHouseLights, wasHome = window._casoraHomeLightVars;
    const sh = studioHouse(rooms);
    window._casoraHouseLights = sh.lights;
    window._casoraHomeLightVars = sh.home;
    try { return fn(); } finally {
      if (was === undefined) delete window._casoraHouseLights; else window._casoraHouseLights = was;
      if (wasHome === undefined) delete window._casoraHomeLightVars; else window._casoraHomeLightVars = wasHome;
    }
  };
  // The popup preview is a live popup: its cards read the house's lights whenever a lamp changes, long after the
  // call that opened it, so the two readers stay swapped while it is open (#206: the preview listed the tile's own
  // lamps, the dashboard the rooms'). getRooms: the rooms being edited, null once the preview is gone (then the
  // readers answer as before, also when off() was never reached).
  let houseHeld = null;
  window.casoraStudioHouseLights = {
    on(getRooms) {
      this.off();
      const B = window.casoraBasis;
      if (!B || !B.houseLights || typeof getRooms !== "function") return;
      const was = window._casoraHouseLights, wasHome = window._casoraHomeLightVars;
      const lights = (h) => { const r = getRooms(); return r ? studioHouse(r).lights(h) : was ? was(h) : { rooms: [], ids: [], subs: [] }; };
      const home = () => { const r = getRooms(); return r ? studioHouse(r).home() : wasHome ? wasHome() : null; };
      window._casoraHouseLights = lights;
      window._casoraHomeLightVars = home;
      houseHeld = { was, wasHome, lights, home };
    },
    off() {
      const H = houseHeld;
      houseHeld = null;
      if (!H) return;
      // Only what is still ours (the dashboard module loaded meanwhile sets its own).
      if (window._casoraHouseLights === H.lights) { if (H.was === undefined) delete window._casoraHouseLights; else window._casoraHouseLights = H.was; }
      if (window._casoraHomeLightVars === H.home) { if (H.wasHome === undefined) delete window._casoraHomeLightVars; else window._casoraHomeLightVars = H.wasHome; }
    },
  };
  // The room a popup names above its title (casora-core.js roomLabelOf) is the dashboard's room of the tile's entity,
  // window._casoraRoomOf, which reads the open dashboard's config – the Studio has none, so a device without an HA area
  // said „Zuhause“ in the preview and „Waschküche“ on the dashboard (#279). While the preview is open the lookup reads
  // the rooms being edited by the same rule: Home is no room, only an entity in exactly one room has one.
  const studioRoomOf = (rooms) => {
    const skip = /^(home|favoriten|favorites|zuhause)$/i;
    const home = rooms.find((r) => r && r.path === "home") || rooms[0];
    const map = {};
    (rooms.length > 1 ? rooms.filter((r) => r !== home) : rooms).forEach((r) => {
      const name = String((r && r.name) || "").trim();
      if (!name || skip.test(name)) return;
      (function walk(list, d) {
        if (!Array.isArray(list) || d > 8) return;
        list.forEach((c) => {
          if (!c || typeof c !== "object") return;
          if (typeof c.entity === "string" && !names(c.template).includes("casora_room")) {
            const m = (map[c.entity] = map[c.entity] || []);
            if (!m.includes(name)) m.push(name);
          }
          walk(c.cards, d + 1);
        });
      })(r.tiles, 0);
    });
    return (eid) => (eid && map[eid] && map[eid].length === 1 ? map[eid][0] : null);
  };
  let roomOfHeld = null;
  window.casoraStudioRoomOf = {
    on(getRooms) {
      this.off();
      if (typeof getRooms !== "function") return;
      const was = window._casoraRoomOf;
      // Built per call: the rooms change in place while they are edited (a few dozen tiles, cheap).
      const lookup = (eid) => {
        const r = getRooms();
        return r ? studioRoomOf(r)(eid) : was ? was(eid) : null;
      };
      window._casoraRoomOf = lookup;
      roomOfHeld = { was, lookup };
    },
    off() {
      const H = roomOfHeld;
      roomOfHeld = null;
      if (!H || window._casoraRoomOf !== H.lookup) return;
      if (H.was === undefined) delete window._casoraRoomOf; else window._casoraRoomOf = H.was;
    },
  };
  // A thermostat's room temperature (window.casoraRoomTempOf) reads the dashboard's room headers – in the Studio the
  // rooms being edited, Home ({ home }) last as on the dashboard (test round 26.11.2026 d02-06: the preview showed the
  // thermostat's own 21,7°, the dashboard the room's 23,3°).
  const studioTempRooms = (rooms) => {
    const home = rooms.find((r) => r && r.path === "home") || rooms[0];
    return rooms.map((r) => ({ vars: (r && r.variables) || {}, home: r === home }));
  };
  const withStudioRooms = (rooms, fn) => {
    if (!Array.isArray(rooms)) return fn();
    const was = window._casoraRoomTempSource;
    window._casoraRoomTempSource = () => studioTempRooms(rooms);
    try { return fn(); } finally {
      if (was === undefined) delete window._casoraRoomTempSource; else window._casoraRoomTempSource = was;
    }
  };
  window.casoraWithStudioRooms = withStudioRooms;
  window.casoraTileState = (tile, ent, hass, templates, rooms) => withHouseLights(rooms, () => tileState(tile, ent, hass, templates));
  const tileState = (tile, ent, hass, templates) => {
    // Entity list and Mehr (#59) have no entity: their text comes from the dashboard module.
    const tl = names(tile && tile.template);
    if (hass && (tl.includes("casora_entity_list") || tl.includes("casora_more"))) {
      const L = window._casoraEntityList;
      if (!L) { if (window.casoraListEntries) window.casoraListEntries(null, null); return null; }
      const V = (tile && tile.variables) || {};
      const txt = tl.includes("casora_more") ? L.moreTile(hass, hass.states, V) : L.tileState(hass, hass.states, V);
      return typeof window.casoraTr === "function" ? window.casoraTr(txt) : txt;
    }
    if (!isOurs(tile)) return null;
    // Tiles that find their data themselves (waste) have a text without an entity, as on the dashboard (E06).
    if (!ent && !OWN_DATA.has(tl[0])) return null;
    needMedien(tile);
    try {
      const tpl = resolve(templates, tile.template);
      const fallback = () => {
        if (!ent) return null;
        const lang = ((hass && ((hass.locale && hass.locale.language) || hass.language)) || "en").split("-")[0];
        const w = (WORDS[lang] || {})[String(ent.state).toLowerCase()];
        if (w) return w;
        // Numbers: round sensibly and append the unit (e.g. 1191.59 → "1.192 km").
        const n = Number(ent.state);
        const unit = ent.attributes && ent.attributes.unit_of_measurement;
        if (ent.state !== "" && Number.isFinite(n)) {
          const digits = Math.abs(n) >= 100 ? 0 : 1;
          const txt = n.toLocaleString(lang, { maximumFractionDigits: digits });
          // English without a space before % ("62%"), like HA itself.
          return unit ? txt + (unit === "%" && lang === "en" ? "" : " ") + unit : txt;
        }
        // HA's German "Ein" reads "An" on the dashboard (casora-i18n.js).
        const f = hass && hass.formatEntityState ? hass.formatEntityState(ent) : null;
        return f === "Ein" ? "An" : f;
      };
      if (!tpl.state_display) return fallback();
      let v;
      try { v = run(tpl.state_display, ctxFor(tile, ent, hass, tpl)); } catch (e) { return fallback(); }
      if (v == null || v === "") return fallback();
      if (typeof v === "number" || /^-?\d+(\.\d+)?$/.test(String(v).trim())) return fallback();
      // A template without its module often returns just the raw state ("off") → translate.
      if (ent && String(v).trim() === String(ent.state)) return fallback();
      // DOMParser instead of a div: a detached div loads <img> and runs onerror.
      // Template texts are German; the dashboard translates them in button-card (casora-i18n.js),
      // the preview does it here – otherwise an English UI showed "3 Räume" or "Bereit" (07.10.2026).
      const tv = typeof window.casoraTr === "function" ? window.casoraTr(String(v)) : String(v);
      const d = new DOMParser().parseFromString(tv, "text/html");
      // casoraStateFit holds a second, short form (.sf-s) the dashboard shows only on narrow tiles – read the
      // long one ("Heizt auf 21°" was "Heizt auf 21°Heizt").
      if (d.body) d.body.querySelectorAll(".sf-s").forEach((n) => n.remove());
      // The whole markup does not match a phrase when casoraStateFit wraps the text ("Morgen 11:00 · Müllabfuhr" of the
      // Agenda tile stayed German): translate the text that is left once more, as the dashboard does per text node.
      const txt = ((d.body && d.body.textContent) || "").trim();
      return (txt && typeof window.casoraTr === "function" ? window.casoraTr(txt) : txt) || null;
    } catch (e) {
      return null;
    }
  };

  // Entity as on the dashboard: tiles without their own entity whose template picks it itself
  // (alarm: alarm_entity, Alarmo by default). Previously the preview said "Device missing" while the
  // dashboard showed the tile as "Alarmo · Zuhause" (user test 6, H-T4).
  window.casoraTileEntity = (tile, hass, templates) => {
    if (!tile || tile.entity) return (tile && tile.entity) || null;
    if (!isOursAny(tile)) return null;
    try {
      const tpl = resolve(templates, tile.template);
      if (typeof tpl.entity !== "string" || !tpl.entity) return null;
      const id = tpl.entity.includes("[[[") ? run(tpl.entity, ctxFor(tile, null, hass, tpl)) : tpl.entity;
      return typeof id === "string" && hass && hass.states && hass.states[id] ? id : null;
    } catch (e) {
      return null;
    }
  };

  // Name as on the dashboard (name of the template chain, e.g. casora_entity: the entity's display name,
  // warning tile "Warnings"). Empty (no entity, depending on the design) → the preview keeps the name of the
  // tile type. A default name without an entity is translated like on the dashboard. null = nothing of its own.
  window.casoraTileName = (tile, ent, hass, templates) => {
    if (!tile || tile.name || !isOursAny(tile)) return null;
    try {
      const tpl = resolve(templates, tile.template);
      const v = run(tpl.name, ctxFor(tile, ent, hass, tpl));
      if (typeof v !== "string" || !v.trim() || v.includes("<")) return null;
      // Without an entity the name comes from the template (usually its fixed German casora_default_name, also
      // when read through a variable). Translate it as the dashboard does, so the preview and the name field's
      // placeholder match. An entity's own name is a device name and stays as it is.
      return !ent && typeof window.casoraTr === "function" ? window.casoraTr(v.trim()) : v.trim();
    } catch (e) {
      return null;
    }
  };

  // z3: casora_entity's state "casora_offline" (dashed warning rim, "Offline" in the warning colour, no switch) with
  // the template chain's variables – show_offline: false (cameras tile) opts out there and here. Needs casoraTileOffline
  // (casora-core.js); without it nothing is marked, as before.
  window.casoraTileIsOffline = (tile, ent, hass, templates) => {
    if (!ent || !isOurs(tile) || typeof window.casoraTileOffline !== "function") return false;
    try {
      const tpl = resolve(templates, tile.template);
      if (tpl.variables.show_offline === undefined) return false;  // not a casora_entity tile
      const ctx = ctxFor(tile, ent, hass, tpl);
      if (ctx.variables.show_offline === false) return false;
      return !!window.casoraTileOffline(ent, ctx.states, ctx.variables);
    } catch (e) {
      return false;
    }
  };

  // z3: the club crest of the football tile, from its template's entity_picture (window._casoraFootball, loaded by
  // needMedien) – the preview showed the grey ball where the dashboard shows the logo. A plain Casora icon is no crest.
  const ART_TEMPLATES = new Set(["casora_football"]);
  window.casoraTileArtUrl = (tile, ent, hass, templates) => {
    if (!ent || !names(tile && tile.template).some((n) => ART_TEMPLATES.has(n))) return null;
    try {
      const tpl = resolve(templates, tile.template);
      const url = run(tpl.entity_picture, ctxFor(tile, ent, hass, tpl));
      if (!url || typeof url !== "string" || url.includes("[[[") || /\/casora_assets\/icons\/|^data:image\/svg\+xml/.test(url)) return null;
      return url;
    } catch (e) {
      return null;
    }
  };

  window.casoraTileIconUrl = (tile, ent, hass, templates) => {
    if (!isOurs(tile)) return null;
    try {
      const tpl = resolve(templates, tile.template);
      const name = run(tpl.variables && tpl.variables.icon, ctxFor(tile, ent, hass, tpl));
      if (!name || typeof name !== "string") return null;
      if (name.startsWith("mdi:")) return null;
      return name.includes("/") ? name : "/casora_assets/icons/" + name + ".svg";
    } catch (e) {
      return null;
    }
  };
})();

// Editor helpers for Casora tiles: device finder as placeholder and "Complete with AI".
(() => {
  // The same finder as on the dashboard (scripts/local/00-finder.js) – no DOM, registry only.
  if (!window.casoraDevice) (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("local/00-finder.js").catch(() => {});
  // Dashboard translation (German → user language) for texts the preview takes over from the
  // dashboard scripts (e.g. security subline "Alles sicher", 07.10.2026).
  if (!window.casoraTr) (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("casora-i18n.js").catch(() => {});
  // Chart card (1.2) for the optional sparklines in the preview.
  if (!window.casoraChart) (window.casoraImportScript || ((p) => import("/casora_scripts/" + p)))("casora-chart.js").catch(() => {});

  const lang = (hass) => (((hass && ((hass.locale && hass.locale.language) || hass.language)) || "en").split("-")[0]);
  const T = {
    de: { auto: "Automatisch: ", ai: "Mit KI ergänzen", busy: "KI sucht …", none: "Die KI hat nichts Passendes gefunden.",
          done: (n) => n === 1 ? "1 Feld ergänzt – bitte prüfen." : n + " Felder ergänzt – bitte prüfen.",
          all: "Alles belegt oder automatisch gefunden.", fail: "KI-Aufgabe fehlgeschlagen: ",
          noai: "Für die KI-Hilfe unter Einstellungen → KI-Aufgaben eine Standard-KI festlegen.",
          lead: "Felder, die Casora nicht selbst findet, kann die KI aus deinen Entitäten vorschlagen." },
    en: { auto: "Automatic: ", ai: "Complete with AI", busy: "AI is looking…", none: "The AI found nothing that fits.",
          done: (n) => n === 1 ? "1 field filled – please check." : n + " fields filled – please check.",
          all: "Everything is set or found automatically.", fail: "AI task failed: ",
          noai: "To use the AI helper, pick a default AI under Settings → AI tasks.",
          lead: "The AI can suggest the fields Casora cannot find on its own." },
    es: { auto: "Automático: ", ai: "Completar con IA", busy: "La IA está buscando…", none: "La IA no encontró nada adecuado.",
          done: (n) => n === 1 ? "1 campo completado: revísalo." : n + " campos completados: revísalos.",
          all: "Todo está asignado o se encontró automáticamente.", fail: "Falló la tarea de IA: ",
          noai: "Para usar la ayuda de IA, elige una IA predeterminada en Ajustes → Tareas de IA.",
          lead: "La IA puede proponer los campos que Casora no encuentra por sí sola." },
  };
  const t = (hass) => T[lang(hass)] || T.en;
  const nameOf = (hass, id) => {
    const s = hass && hass.states && hass.states[id];
    const r = hass && hass.entities && hass.entities[id];
    return (r && r.name) || (s && s.attributes && s.attributes.friendly_name) || id;
  };

  function found(f, tile, hass) {
    const CD = window.casoraDevice;
    if (!CD || !f.find || !tile || !tile.entity || !hass) return null;
    try {
      // The finder's own search (e.g. vacuum card: vacuumMap).
      if (f.find.fn) return (typeof CD[f.find.fn] === "function" && CD[f.find.fn](hass, tile.entity)) || null;
      // Robot vacuum: the card's field table, robot and dock (siblings) like the card.
      if (f.find.vac) {
        const spec = (CD.vacuumFields || {})[f.find.vac];
        return spec ? CD.map(hass, tile.entity, { x: spec }, { siblings: true }).x || null : null;
      }
      // 3D printer: the card's field table, on the tile entity's device like the card.
      if (f.find.print) {
        const spec = (CD.printerFields || {})[f.find.print];
        return spec ? CD.map(hass, tile.entity, { x: spec }).x || null : null;
      }
      // Washer/dryer: the source the card uses (maker integration, WashData …) and its field.
      if (f.find.laundry) {
        const LF = window.casoraLaundryFind;
        const c = LF && LF.forEntity(hass, tile.entity);
        return (c && c.f && c.f[f.find.laundry]) || null;
      }
      // Dishwasher: the same lookup as the card (keys per integration from the shared table).
      if (f.find.dish) {
        const LF = window.casoraLaundryFind;
        return (LF && LF.dish && LF.dish.field(hass, tile.entity, f.find.dish)) || null;
      }
      // Heat pump (issue 132): on the climate's device, by translation_key, else the entity's own words.
      if (f.find.heatpump) {
        const HF = window.casoraHeatPumpFind;
        return (HF && HF.field(hass, tile.entity, f.find.heatpump)) || null;
      }
      // Weather station (card request 383): the reading's role on the station's devices, as the card reads it.
      if (f.find.weatherstation) {
        const WF = window.casoraWeatherStationFind;
        return (WF && WF.field(hass, tile.entity, f.find.weatherstation)) || null;
      }
      // Smart meter (card request 208): the same meter the card uses, on the tile's integration.
      if (f.find.smartmeter) {
        const SF = window.casoraSmartMeterFind;
        return (SF && SF.field(hass, tile.entity, f.find.smartmeter)) || null;
      }
      // Fridge: the shared fridge finder (Liebherr, Home Connect, generic) and its field.
      if (f.find.fridge) {
        const FF = window.casoraFridgeFind;
        return (FF && FF.field(hass, tile.entity, f.find.fridge)) || null;
      }
      if (f.find.plug) {
        const p = CD.companionPlug(hass, tile.entity);
        return (p && p[f.find.plug]) || null;
      }
      // Network tile (#98): upload, status, ping, provider, IP … on the download sensor's device.
      if (f.find.net) {
        const n = CD.netFields ? CD.netFields(hass, tile.entity) : {};
        return n[f.find.net] || null;
      }
      const spec = Object.assign({ domain: (f.domains || [])[0] }, f.find);
      return CD.map(hass, tile.entity, { x: spec }).x || null;
    } catch (e) {
      return null;
    }
  }
  // The entered entity does not exist (anymore): hint at what is used instead.
  window.casoraFieldMissing = (f, tile, hass, cur) => {
    if (!f.find || !f.find.fn || !cur || typeof cur !== "string" || !hass || (hass.states || {})[cur]) return null;
    const id = found(f, tile, hass);
    const l = lang(hass);
    const MISS = {
      de: ["Eingetragene Entität fehlt – keine Karte gefunden.", "Eingetragene Entität fehlt – automatisch: "],
      es: ["Falta la entidad elegida: no se encontró ningún mapa.", "Falta la entidad elegida; automático: "],
    }[l] || ["The chosen entity is missing – no map found.", "The chosen entity is missing – automatic: "];
    if (!id) return MISS[0];
    return MISS[1] + nameOf(hass, id);
  };
  // The found entity itself (to prefill new tiles in the Studio).
  window.casoraFieldEntity = (f, tile, hass) => found(f, tile, hass);
  window.casoraFieldFound = (f, tile, hass) => {
    const id = found(f, tile, hass);
    if (!id) return null;
    // Only a real name, never the entity ID ("Auto" instead of "Auto: sensor.time").
    const name = nameOf(hass, id);
    // A value the finder takes from an attribute (FRITZ!Portal's provider): "Internetverbindung · provider".
    const attr = f.find && f.find.net && window.casoraDevice && window.casoraDevice.netFields
      ? (window.casoraDevice.netFields(hass, tile.entity) || {})[f.find.net + "_attr"] : null;
    return name && name !== id ? t(hass).auto + name + (attr ? " · " + attr : "") : t(hass).auto.replace(/:\s*$/, "");
  };
  // Why an empty field shows that entity (the hint under it): the English line with {source} still to fill
  // (the Studio translates first), and the integration that provides it. "On the same device" also for a
  // device linked to the tile's (robot and dock), "in the same room" for the same area. null: nothing found.
  window.casoraFieldWhy = (f, tile, hass) => {
    const id = found(f, tile, hass);
    if (!id) return null;
    const R = hass.entities || {}, D = hass.devices || {};
    const e = R[id] || {}, a = R[tile.entity] || {};
    const via = (x) => (D[x] || {}).via_device_id;
    const sameDev = !!(e.device_id && a.device_id && (e.device_id === a.device_id
      || via(e.device_id) === a.device_id || via(a.device_id) === e.device_id));
    const areaOf = (r) => r.area_id || (D[r.device_id] || {}).area_id || null;
    const source = integrationTitle(hass, e.platform);
    // The plug field: a plug device named like the tile's device (companionPlug).
    const where = f.find.plug ? ": the plug named after this device" : sameDev ? " on the same device"
      : (areaOf(e) && areaOf(e) === areaOf(a) ? " in the same room" : "");
    const text = "Found automatically" + where + (source ? " ({source})." : ".");
    return { id, text, source };
  };
  // Readable integration name: HA's own title if loaded, else a few known spellings, else the domain in
  // words ("home_connect" → "Home Connect").
  const INTEGRATION_TITLES = { ha_washdata: "WashData", washdata: "WashData", tumble: "Tumble", homeconnect_ws: "Home Connect Local",
    home_connect_alt: "Home Connect Alt", mqtt: "MQTT", zha: "ZHA", esphome: "ESPHome", smartthings: "SmartThings",
    lg_thinq: "LG ThinQ", smartthinq_sensors: "SmartThinQ", hon: "hOn", bambu_lab: "Bambu Lab", octoprint: "OctoPrint",
    xiaomi_miot: "Xiaomi Miot", tplink: "TP-Link", tuya: "Tuya", shelly: "Shelly" };
  function integrationTitle(hass, d) {
    if (!d) return "";
    try {
      const l = hass && hass.localize && hass.localize("component." + d + ".title");
      if (l && typeof l === "string") return l;
    } catch (e) { /* fall back */ }
    return INTEGRATION_TITLES[d] || String(d).split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }

  const isOurs = (type) => type && (String(type.id).startsWith("casora_"));
  const entityFields = (type) => (type.fields || []).filter((f) => f.domains && (!f.type || f.type === "entity"));
  const aiEntity = (hass) => {
    const ids = Object.keys((hass && hass.states) || {}).filter((e) => e.startsWith("ai_task."));
    return ids[0] || null;
  };
  const tr = (s) => (window.casoraI18n && window.casoraI18n.t ? window.casoraI18n.t(s) : s);

  // Candidates: entities on the tile's device and in the same area; without a tile entity
  // every entity of the domains the tile needs.
  function candidates(hass, tile, domains) {
    const R = hass.entities || {}, D = hass.devices || {}, S = hass.states || {};
    // Diagnostic entities stay out, device_trackers not (the pet tile's tracker, issue #25).
    const category = (window.__casoraPanelInternals || {}).listCategory || ((id, e) => e.entity_category);
    const areaOf = (id) => {
      const e = R[id];
      if (!e) return null;
      return e.area_id || ((D[e.device_id] || {}).area_id) || null;
    };
    const anchor = tile.entity;
    const dev = anchor && R[anchor] && R[anchor].device_id;
    const area = anchor ? areaOf(anchor) : null;
    const want = new Set(domains);
    const out = Object.keys(S).filter((id) => {
      if (!want.has(id.split(".")[0])) return false;
      const e = R[id];
      if (e && (e.hidden || category(id, e) === "diagnostic")) return false;
      if (!anchor) return true;
      if (e && dev && (e.device_id === dev || (D[e.device_id] || {}).via_device_id === dev)) return true;
      // Off the device only switches in the same room (smart plugs) – otherwise
      // the AI picks the wrong one, e.g. for the dryer.
      if (dev && !id.startsWith("switch.")) return false;
      return !!area && areaOf(id) === area;
    });
    return out.slice(0, 400).map((id) => {
      const s = S[id], e = R[id] || {};
      const d = D[e.device_id] || {};
      return { id, name: e.name || (s.attributes && s.attributes.friendly_name) || id,
        dc: (s.attributes && s.attributes.device_class) || "", device: d.name_by_user || d.name || "" };
    });
  }

  async function askAI(panel, type, tile, missing, withMain) {
    const hass = panel._hass;
    const domains = [...new Set(missing.flatMap((f) => f.domains).concat(withMain ? type.domains : []))];
    const cands = candidates(hass, tile, domains);
    if (!cands.length) return {};
    const fieldLines = (withMain ? [`- entity | ${tr(type.entityLabel || "Entity")} (${tr(type.label)}) | ${type.domains.join(", ")}`] : [])
      .concat(missing.map((f) => `- ${f.key} | ${tr(f.label)} | ${f.domains.join(", ")}`));
    const structure = {};
    (withMain ? ["entity"] : []).concat(missing.map((f) => f.key)).forEach((k) => {
      structure[k] = { selector: { text: {} }, description: "entity_id oder leer" };
    });
    const res = await hass.callWS({
      type: "execute_script",
      sequence: [{
        action: "ai_task.generate_data",
        data: {
          task_name: "Casora Kachel-Felder",
          entity_id: aiEntity(hass),
          instructions: "Casora Kachel-Felder\nEine Home-Assistant-Dashboard-Kachel vom Typ \"" + tr(type.label) + "\""
            + (tile.name ? " mit dem Namen \"" + tile.name + "\"" : "")
            + (tile.entity ? " zeigt die Entität " + tile.entity + " (" + nameOf(hass, tile.entity) + ")." : ".")
            + "\nOrdne jedem Feld die passende Entität aus der Kandidatenliste zu. Nur IDs aus der Liste, "
            + "nur Domains, die beim Feld stehen. Passt nichts eindeutig, lass das Feld leer.\n\n"
            + "Felder (Schlüssel | Bedeutung | erlaubte Domains):\n" + fieldLines.join("\n")
            + "\n\nKandidaten (entity_id | Name | device_class | Gerät):\n"
            + cands.map((c) => `${c.id} | ${c.name} | ${c.dc} | ${c.device}`).join("\n"),
          structure,
        },
        response_variable: "r",
      }, { stop: "done", response_variable: "r" }],
    });
    return (res && res.response && res.response.data) || {};
  }

  window.casoraTileExtras = (panel, { type, tile, body }) => {
    if (!isOurs(type) || !body) return;
    const hass = panel._hass;
    const fields = entityFields(type);
    // Without extra fields only if the tile needs a device – not for tiles that find their data
    // themselves (solar tip, room climate, car, e-bike, recipe).
    if (!fields.length && (tile.entity || type.ownData || type.noEntity)) return;
    const row = document.createElement("div");
    row.className = "hint casora-ai";
    row.dataset.noI18n = "";
    row.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px;padding-bottom:10px";
    const txt = document.createElement("span");
    txt.style.flex = "1 1 200px";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "editbtn";
    btn.style.cssText = "flex:0 0 auto";
    btn.textContent = "✨ " + t(hass).ai;
    const has = !!aiEntity(hass);
    txt.textContent = has ? t(hass).lead : t(hass).noai;
    btn.disabled = !has;
    btn.onclick = async () => {
      const vars = tile.variables || {};
      const missing = fields.filter((f) => !vars[f.key] && !found(f, tile, hass));
      const withMain = !tile.entity && !type.noEntity && !type.ownData;
      if (!missing.length && !withMain) { txt.textContent = t(hass).all; return; }
      btn.disabled = true;
      txt.textContent = t(hass).busy;
      let data;
      try {
        data = await askAI(panel, type, tile, missing, withMain);
      } catch (e) {
        btn.disabled = false;
        txt.textContent = t(hass).fail + ((e && e.message) || e);
        return;
      }
      btn.disabled = false;
      const S = hass.states || {};
      const ok = (id, doms) => typeof id === "string" && S[id] && doms.includes(id.split(".")[0]);
      let n = 0;
      if (withMain && ok(data.entity, type.domains)) {
        tile.entity = data.entity;
        if (!(tile.name || "").trim()) tile.name = window.casoraNoEval(nameOf(hass, data.entity));   // name from HA (HACS review 5)
        n++;
      }
      missing.forEach((f) => {
        const id = data[f.key];
        if (!ok(id, f.domains)) return;
        if (!tile.variables) tile.variables = {};
        tile.variables[f.key] = id;
        n++;
      });
      if (!n) { txt.textContent = t(hass).none; return; }
      if (panel._markDirty) panel._markDirty();
      panel._renderForm();
      panel._status && panel._status(t(hass).done(n), "ok");
    };
    row.appendChild(txt);
    row.appendChild(btn);
    body.appendChild(row);
  };
})();

// Hemma → Casora: translate dashboards from Hemma (import) into Casora names.
// Same rule as the casora.umstellen service (umstellen.py):
//   • "hemma" → "casora" in templates, cards, CSS variables and template JS,
//   • entities only if they belong to Casora (panel/umbenennung.json), otherwise they
//     stay – e.g. sensors from your own packages,
//   • your own files under /local/hemma/ and dashboard URLs stay.
// Renamed copies (every "hemma" e.g. as "zuhaus") the same way, with their prefix.
(() => {
  let own = new Set(), prefixes = [];
  fetch(new URL("./umbenennung.json", import.meta.url)).then((r) => r.json()).then((j) => {
    own = new Set(j.eigene || []);
    prefixes = j.praefixe || [];
  }).catch(() => {});
  const DOMAINS = new Set(("sensor binary_sensor input_boolean input_text input_select input_number input_datetime "
    + "input_button script automation switch light climate cover media_player camera calendar todo select number "
    + "button fan vacuum lock alarm_control_panel scene update weather plant person zone device_tracker counter "
    + "timer event image text time date humidifier water_heater valve lawn_mower siren remote").split(" "));
  const isOwn = (obj, pre) => {
    const n = "casora_" + obj.slice(pre.length + 1);
    return own.has(n) || prefixes.some((p) => n.indexOf(p) === 0);
  };
  // Renamed Hemma copy ("zuhaus_room", "--zuhaus-…", /local/zuhaus/): the dashboard's
  // prefix. The pages start with a room card "<prefix>_room", and the templates
  // (if any) mostly carry the same prefix. Otherwise null.
  const PREFIX_RE = /^[a-z][a-z0-9]*$/;
  function prefixOf(cfg) {
    const views = (cfg && Array.isArray(cfg.views)) ? cfg.views : [];
    const count = {};
    views.forEach((v) => {
      const c = v && (v.cards || [])[0];
      const t = c && c.type === "custom:button-card" && [].concat(c.template || [])[0];
      const m = typeof t === "string" && t.match(/^([a-z][a-z0-9]*)_room$/);
      if (m && m[1] !== "casora") count[m[1]] = (count[m[1]] || 0) + 1;
    });
    const tpl = Object.keys((cfg && cfg.button_card_templates) || {});
    const hits = Object.keys(count)
      .filter((p) => !tpl.length || tpl.filter((n) => n.indexOf(p + "_") === 0).length * 2 > tpl.length)
      .sort((p, q) => count[q] - count[p]);
    return hits[0] || null;
  }
  function renameOne(s, pre) {
    const keep = [];
    const hold = (m) => { keep.push(m); return "\u0001" + (keep.length - 1) + "\u0001"; };
    // Prefixes other than "hemma" only at the start of a word – not inside a foreign word.
    const at = pre === "hemma" ? "" : "(?<![A-Za-z])";
    const up = pre.toUpperCase();
    s = s.replace(new RegExp("/" + pre + "-studio", "g"), "/casora-studio");
    s = s.replace(new RegExp("\\b([a-z_]+)\\.(" + pre + "_[a-z0-9_]*)", "g"), (m, d, o) => (DOMAINS.has(d) && !isOwn(o, pre) ? hold(m) : m));
    s = s.replace(new RegExp("/local/" + pre + "/", "g"), hold);
    s = s.replace(new RegExp("([\"'(\\s])(/[a-z0-9-]*" + pre + "[a-z0-9-]*)(?=[/\"'?#])", "g"), (m, a, b) => a + hold(b));
    s = s.replace(new RegExp(at + pre, "gi"), (w) => (w === up ? "CASORA" : w[0] !== w[0].toLowerCase() ? "Casora" : "casora"));
    return s.replace(/\u0001(\d+)\u0001/g, (_, i) => keep[+i]);
  }
  // prefix: prefix of a renamed copy (e.g. "zuhaus"); "hemma" is always translated as well.
  const otherPrefix = (p) => (p && p !== "hemma" && p !== "casora" && PREFIX_RE.test(p) ? p : null);
  function renameText(s, prefix) {
    const p = otherPrefix(prefix);
    return renameOne(p ? renameOne(s, p) : s, "hemma");
  }
  window.casoraRename = (cfg, prefix) => {
    if (!cfg || typeof cfg !== "object") return cfg;
    const p = otherPrefix(prefix === undefined ? prefixOf(cfg) : prefix);
    const txt = JSON.stringify(cfg);
    if (!(p ? new RegExp("hemma|" + p, "i") : /hemma/i).test(txt)) return cfg;
    return JSON.parse(renameText(txt, p));
  };
  window.casoraPrefixOf = prefixOf;
})();
