// ── Aquarium: dosing pump and light control from the tile fields (1.0.3) ──────
// New: freely chosen entities – dosing_buttons (dose button per channel) with the mappings
// dosing_volume / dosing_today / dosing_total / dosing_names (per button; 26.11.9 also dosing_remaining /
// dosing_days_left / dosing_capacity), light_profile (select)
// and light_schedule_switch (switch: on = HA schedule). Older tiles with the prefixes
// dosing_prefix and helialux keep working unchanged; a chosen field wins.
(function () {
  if (window._casoraAqParts) return;
  window._casoraAqParts = function (variables, states) {
    const V = variables || {}, S = states || {};
    const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    const vol = obj(V.dosing_volume), today = obj(V.dosing_today), total = obj(V.dosing_total), names = obj(V.dosing_names);
    /* 26.11.9: container left, days left, container size per channel (Studio, the dosing pump picker fills them). */
    const left = obj(V.dosing_remaining), days = obj(V.dosing_days_left), size = obj(V.dosing_capacity);
    const labels = Array.isArray(V.dosing_labels) ? V.dosing_labels : [];
    const dp = V.dosing_prefix || null;
    let dose = [];
    const btns = (Array.isArray(V.dosing_buttons) ? V.dosing_buttons : []).filter((b) => typeof b === 'string' && b);
    if (btns.length) {
      dose = btns.map((btn, i) => {
        /* A button in the old pattern (button.<prefix>_dose_pump_<n>) finds its values as before. */
        const m = /^button\.(.+)_dose_pump_(\d+)$/.exec(btn);
        const old = m ? { today: 'sensor.' + m[1] + '_pump_' + m[2] + '_dosed_today',
          total: 'sensor.dosierpumpe_' + m[1] + '_pump_' + m[2] + '_total_ml', vol: 'number.' + m[1] + '_pump_' + m[2] + '_dose_volume' } : {};
        const has = (id) => (id && S[id] ? id : null);
        const ch = { n: i + 1, btn: btn, today: today[btn] || has(old.today), total: total[btn] || has(old.total),
          vol: vol[btn] || has(old.vol), label: names[btn] || labels[i] || null };
        [['left', left], ['days', days], ['size', size]].forEach(([k, m]) => { if (has(m[btn])) ch[k] = m[btn]; });
        return ch;
      });
    } else if (dp) {
      dose = [1, 2, 3, 4].map((n) => ({
        n: n,
        today: 'sensor.' + dp + '_pump_' + n + '_dosed_today',
        total: 'sensor.dosierpumpe_' + dp + '_pump_' + n + '_total_ml',
        vol: 'number.' + dp + '_pump_' + n + '_dose_volume',
        btn: 'button.' + dp + '_dose_pump_' + n,
      })).filter((c) => S[c.btn]);
      /* As before: dosing_labels count across the existing channels. */
      dose.forEach((c, i) => { c.label = labels[i] || null; });
    }
    const hx = V.helialux || null;
    const sw = V.light_schedule_switch || (hx ? 'switch.' + hx + '_manual_color_simulation' : null);
    const sel = V.light_profile || (hx ? 'select.' + hx + '_profil' : null);
    return { dose: dose, light: sw || sel ? { sw: sw, sel: sel, legacy: !!hx && !V.light_schedule_switch && !V.light_profile } : null };
  };

  /* Schedule switch (1.1.2): what does "on" mean? 'ha' = Home Assistant controls the colours (Juwel HeliaLux
     „manuelle Farbsimulation“), 'lamp' = the lamp runs its own program (Chihiros auto_mode,
     Juwel AppControl „Automatik“, auto mode switch). light_schedule_on from the Studio wins;
     detected by translation_key, entity ID and name, when in doubt 'ha' as before. */
  window._casoraAqSwitchMeaning = function (sw, V, hass) {
    const set = V && V.light_schedule_on;
    if (set === 'ha' || set === 'lamp') return set;
    if (!sw) return 'ha';
    const reg = (hass && hass.entities && hass.entities[sw]) || {};
    const st = hass && hass.states && hass.states[sw];
    const keys = [reg.translation_key, sw, reg.name, st && st.attributes && st.attributes.friendly_name]
      .filter(Boolean).map((s) => String(s).toLowerCase());
    const any = (re) => keys.some((k) => re.test(k));
    if (any(/manual|manuell|simulation|override|remote_control|fernsteuer/)) return 'ha';
    if (any(/auto|program|schedule|zeitplan|daylight|tageslicht|cycle|zyklus/)) return 'lamp';
    return 'ha';
  };

  /* Colour channels of the tank lamp (1.1.2): per channel name, colour, value (0–100) and slider service.
     Source: chosen number entities (light_channels), else number entities on the light's device
     with a colour word (Fluval, HeliaLux, Chihiros), else the light's own rgb/rgbw/rgbww. */
  const CH = [
    [/^(royal|actinic|aktinisch|aktinic)$/, 'Aktinisch', '#4F5BD5'],
    [/^(uv|violet|violett|purple)$/, 'UV', '#8E5CC7'],
    [/^(cold|cool|kalt|kaltweiß|kaltweiss|coldwhite|coolwhite)$/, 'Kaltweiß', '#B9CBE2'],
    [/^(warm|warmweiß|warmweiss|warmwhite)$/, 'Warmweiß', '#E3C08A'],
    [/^(moon|mond|mondlicht|moonlight)$/, 'Mondlicht', '#7C8BC4'],
    // Fluval reef lamps also have cyan and pink channels.
    [/^(cyan|türkis|tuerkis)$/, 'Cyan', '#00C3D0'],
    [/^(pink|magenta|rosa)$/, 'Pink', '#D16E7E'],
    [/^(red|rot|r)$/, 'Rot', '#D9534F'],
    [/^(green|grün|gruen|g)$/, 'Grün', '#4E9F5D'],
    [/^(blue|blau|b)$/, 'Blau', '#4C6FD8'],
    [/^(white|weiß|weiss|w)$/, 'Weiß', '#CDBFA8'],
  ];
  window._casoraAqChannelOf = function (text) {
    /* Single letters (r/g/b/w) only as the last word ("kanal_r"), otherwise every "b" matches. */
    const toks = String(text || '').toLowerCase().split(/[^a-zäöüß0-9]+/).filter(Boolean);
    for (let i = 0; i < CH.length; i++) {
      for (let k = 0; k < toks.length; k++) {
        if (toks[k].length === 1 && k !== toks.length - 1) continue;
        if (CH[i][0].test(toks[k])) return { name: CH[i][1], color: CH[i][2] };
      }
    }
    return null;
  };
  window._casoraAqChannels = function (light, V, states, hass) {
    const S = states || {}, s = light && S[light];
    if (!s) return [];
    const reg = (hass && hass.entities) || {};
    const num = (x) => { const n = parseFloat(x); return isNaN(n) ? null : n; };
    const fromNumber = (id, hit) => {
      const n = S[id], a = (n && n.attributes) || {};
      const mn = num(a.min) ?? 0, mx = num(a.max) ?? 100, step = num(a.step) || 1;
      const v = num(n && n.state);
      const r = reg[id] || {};
      const own = hit || window._casoraAqChannelOf([r.translation_key, id.split('.')[1], a.friendly_name].join(' '));
      let name = own ? own.name : String(a.friendly_name || id);
      if (!own && s.attributes.friendly_name) {
        /* Drop the device name in front („Becken Kanal 1“ → „Kanal 1“). */
        const pre = String(s.attributes.friendly_name).split(' ').slice(0, -1).join(' ');
        if (pre && name.indexOf(pre + ' ') === 0) name = name.slice(pre.length + 1);
      }
      return { id: id, name: name, color: own ? own.color : null,
        value: v == null || mx <= mn ? 0 : Math.max(0, Math.min(100, Math.round((v - mn) / (mx - mn) * 100))),
        svc: { domain: 'number', service: 'set_value', field: 'value', scale: [mn, mx, step], target: { entity_id: id } } };
    };
    const pick = Array.isArray(V && V.light_channels) ? V.light_channels.filter((id) => typeof id === 'string' && S[id]) : [];
    if (pick.length) return pick.map((id) => fromNumber(id));
    const dev = reg[light] && reg[light].device_id;
    if (dev) {
      const found = Object.values(reg).filter((e) => e && e.device_id === dev && String(e.entity_id).indexOf('number.') === 0 && S[e.entity_id])
        .map((e) => [e.entity_id, window._casoraAqChannelOf([e.translation_key, e.entity_id.split('.')[1], S[e.entity_id].attributes.friendly_name].join(' '))])
        .filter((x) => x[1]);
      if (found.length) return found.map((x) => fromNumber(x[0], x[1]));
    }
    const a = s.attributes || {};
    const modes = Array.isArray(a.supported_color_modes) ? a.supported_color_modes : [];
    const kind = ['rgbww', 'rgbw', 'rgb'].find((m) => modes.indexOf(m) !== -1 || Array.isArray(a[m + '_color']));
    if (!kind) return [];
    const names = { rgb: ['Rot', 'Grün', 'Blau'], rgbw: ['Rot', 'Grün', 'Blau', 'Weiß'], rgbww: ['Rot', 'Grün', 'Blau', 'Kaltweiß', 'Warmweiß'] }[kind];
    const cur = Array.isArray(a[kind + '_color']) ? a[kind + '_color'] : [];
    return names.map((n, i) => {
      const c = CH.find((x) => x[1] === n);
      return { id: light, name: n, color: c ? c[2] : null, value: Math.round((Number(cur[i]) || 0) / 2.55),
        svc: { domain: 'light', service: 'turn_on', field: kind + '_color', channel: i, size: names.length,
          base: names.map((x, k) => Number(cur[k]) || 0), target: { entity_id: light } } };
    });
  };

  /* Target range of the water temperature (1.1.2, temp_min/temp_max from the Studio): 0 = in range,
     1 = outside (check), 2 = more than 2 °C (3.6 °F) outside (alarm). dir: 'low' | 'high'. */
  window._casoraAqTempRange = function (value, V, unit) {
    const n = parseFloat(value);
    const mn = parseFloat(V && V.temp_min), mx = parseFloat(V && V.temp_max);
    if (isNaN(n) || (isNaN(mn) && isNaN(mx))) return { level: 0, dir: null };
    const far = /F/i.test(String(unit || '')) ? 3.6 : 2;
    if (!isNaN(mn) && n < mn) return { level: mn - n > far ? 2 : 1, dir: 'low' };
    if (!isNaN(mx) && n > mx) return { level: n - mx > far ? 2 : 1, dir: 'high' };
    return { level: 0, dir: null };
  };

  /* Tile: when all is well, only „Alles ok“ without temperature (request 09.10.2026); on problems the
     temperature first as before („26,8° · Prüfen · Temperatur zu hoch“). */
  window._casoraAqTileText = function (entity, ev) {
    const t = (ev && ev.text) || '';
    if (t && ev && !ev.level) return t;
    const n = parseFloat(entity && entity.state);
    if (isNaN(n)) return t;
    const v = n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '°';
    return t ? v + ' · ' + t : v;
  };

  /* Equipment (1.1.2): Studio fields tech_entities (list) with tech_names / tech_alarm / tech_confirm (per
     entry) plus the older devices objects from YAML ({entity, label, icon, alarm, confirm, sub}).
     Duplicate entities count once (devices first). */
  const TECH_ICON = { switch: 'mdi:power-plug', light: 'mdi:lightbulb', fan: 'mdi:fan', climate: 'mdi:thermometer',
    input_boolean: 'mdi:toggle-switch-outline', humidifier: 'mdi:air-humidifier', siren: 'mdi:alarm-light' };
  window._casoraAqDevices = function (V, states) {
    V = V || {};
    const S = states || {};
    const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    const out = (Array.isArray(V.devices) ? V.devices : []).filter((d) => d && d.entity);
    const seen = new Set(out.map((d) => d.entity));
    const names = obj(V.tech_names), alarm = obj(V.tech_alarm), confirm = obj(V.tech_confirm);
    (Array.isArray(V.tech_entities) ? V.tech_entities : []).forEach((id) => {
      if (typeof id !== 'string' || !id || seen.has(id)) return;
      seen.add(id);
      const st = S[id], a = (st && st.attributes) || {};
      out.push({ entity: id, label: names[id] || (window.casoraEntityName ? window.casoraEntityName.of(null, id, a.friendly_name) : a.friendly_name) || id,
        icon: a.icon || TECH_ICON[id.split('.')[0]] || 'mdi:power-plug', alarm: !!alarm[id], confirm: !!confirm[id] });
    });
    return out;
  };
  /* Switch per domain instead of a fixed switch.* (heater as climate, fan, light, helper). on: is the device running? */
  window._casoraAqTechSvc = function (id, on) {
    const dom = String(id || '').split('.')[0];
    const own = ['switch', 'light', 'fan', 'input_boolean', 'climate', 'humidifier', 'siren'].indexOf(dom) !== -1;
    return { domain: own ? dom : 'homeassistant', service: on ? 'turn_off' : 'turn_on', target: { entity_id: id } };
  };
  window._casoraAqTechOn = function (st) {
    if (!st) return false;
    if (String(st.entity_id || '').indexOf('climate.') === 0) return ['off', 'unavailable', 'unknown'].indexOf(st.state) === -1;
    return st.state === 'on';
  };

  /* Temperature status of an own helper: German or English, also as binary_sensor (on = problem). */
  window._casoraAqStatusLevel = function (st) {
    if (!st) return 0;
    const s = String(st.state || '').toLowerCase();
    if (st.entity_id && String(st.entity_id).indexOf('binary_sensor.') === 0) return s === 'on' ? 1 : 0;
    if (/kritisch|critical|alarm|danger|gefahr/.test(s)) return 2;
    if (/warnung|warning|warn|problem|prüfen|check/.test(s)) return 1;
    return 0;
  };
})();

// ── Aquarium tiles (casora_aquarium_tank) ────────────────────────────────
// Logic for tile status and popup lives here instead of the dashboard so it
// survives Casora updates and Studio saves. The templates only call it.
(function () {

  window._casoraAqWrap = function (html) {
    return '<style>.hui-row.hp-sel{background:var(--casora-popup-row-hover, rgba(255,255,255,0.08));}</style>'
      + '<div ontouchstart="window._hpPlantTap&&window._hpPlantTap(event,\'s\');window._casoraAqTap(event,\'s\')"'
      + ' ontouchend="window._hpPlantTap&&window._hpPlantTap(event,\'t\');window._casoraAqTap(event,\'t\')"'
      + ' onclick="window._hpPlantTap&&window._hpPlantTap(event,\'c\');window._casoraAqTap(event,\'c\')">'
      + html + '</div>';
  };
  /* Fertilizer row (data-aq-dose) opens the dosing popup. Since 1.1.2 the light is controlled in the tank popup itself. */
  window._casoraAqTap = function (ev, kind) {
    if (kind === 's') { const t0 = ev.touches && ev.touches[0]; window._aqTy = t0 ? t0.clientY : 0; window._aqTx = t0 ? t0.clientX : 0; return; }
    if (kind === 't') {
      const t = ev.changedTouches && ev.changedTouches[0];
      if (t && (Math.abs(t.clientY - (window._aqTy || 0)) > 10 || Math.abs(t.clientX - (window._aqTx || 0)) > 10)) return;
      window._aqT = Date.now();
    } else if (Date.now() - (window._aqT || 0) < 700) return;
    const p = (ev.composedPath && ev.composedPath()) || [ev.target];
    let dose = null;
    for (let i = 0; i < p.length; i++) {
      const ds = p[i] && p[i].dataset;
      if (!ds) continue;
      if (ds.aqDose) { dose = ds.aqDose; break; }
    }
    if (!dose) return;
    /* The „Dosieren“ button in the row stays separate (confirmation) */
    for (let i = 0; i < p.length; i++) { if (p[i] && p[i].dataset && (p[i].dataset.casoraArm !== undefined || (p[i].classList && p[i].classList.contains('hui-cf')))) return; }
    ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
    window._casoraSuppressDismiss = Date.now() + 600;
    try { window._casoraAqDoseOpen(JSON.parse(decodeURIComponent(dose))); } catch (e) { console.error('casora aquarium dose', e); }
  };

  /* Own Casora popup per fertilizer channel (sheet style, control). Content without tile shadow (else a card in a card). */
  window._casoraAqDoseOpen = function (d) {
    if (!window.casoraPopup || !d || !d.vol) return;
    const _d = JSON.stringify(d);
    const field = (name, code) => [name, code];
    const fields = {}, areas = [], fstyle = {};
    [
      field('hero', `[[[
        const d = ${_d};
        const v = parseFloat(states[d.vol]?.state);
        return window._casoraUI.hero({ value: isNaN(v) ? '—' : v.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
          unit: 'ml', sub: 'Dosiermenge je Stoß', center: true });
      ]]]`),
      field('adjust', `[[[
        const d = ${_d};
        const st = states[d.vol];
        const v = parseFloat(st?.state);
        const mn = Number(st?.attributes?.min ?? 0.2), mx = Number(st?.attributes?.max ?? 999);
        const set = (x) => ({ domain: 'number', service: 'set_value', data: { value: Math.round(Math.min(mx, Math.max(mn, x)) * 10) / 10 }, target: { entity_id: d.vol } });
        const f = (x) => x.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        if (isNaN(v)) return '';
        let out = window._casoraUI.segments([
          { label: '−0,5', svc: set(v - 0.5) }, { label: '−0,1', svc: set(v - 0.1) },
          { label: '+0,1', svc: set(v + 0.1) }, { label: '+0,5', svc: set(v + 0.5) },
        ], 'Anpassen');
        out += '<div style="height:16px"></div>' + window._casoraUI.segments([0.5, 1, 2, 3, 5].map((x) => ({
          label: f(x) + ' ml', active: Math.abs(v - x) < 0.01, svc: set(x) })), 'Schnellwahl');
        return out;
      ]]]`),
      field('rows', `[[[
        const d = ${_d};
        const num = (e) => { const n = parseFloat(states[e]?.state); return isNaN(n) ? null : n; };
        const f = (x) => x.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        const v = num(d.vol), t = num(d.today), g = num(d.total);
        return window._casoraUI.group([
          d.today ? { icon: 'mdi:calendar-today', iconTone: 'rgba(255,255,255,0.18)', label: 'Heute dosiert', value: t == null ? '—' : f(t) + ' ml' } : null,
          d.total ? { icon: 'mdi:sigma', iconTone: 'rgba(255,255,255,0.18)', label: 'Gesamt', value: g == null ? '—' : f(g) + ' ml' } : null,
          { icon: 'mdi:beaker-outline', label: 'Jetzt dosieren', sub: v == null ? null : f(v) + ' ml',
            svc: { domain: 'button', service: 'press', target: { entity_id: d.btn } },
            confirm: (v == null ? '' : f(v) + ' ml ') + 'dosieren' },
        ].filter(Boolean), null);
      ]]]`),
      field('chart', { card: {
        /* Dosed per day (daily maximum of the day counter), bars like „Verbrauch pro Tag“. */
        type: 'custom:casora-chart', kind: 'bar', span: '7d', source: 'history', agg: 'max', height: 130,
        series: [{ entity: d.today, name: 'Dosiert', decimals: 1 }], plate: true, title: 'Dosiert · 7 Tage',
      }, do_not_eval: true }),
    ].filter((x) => x[0] !== 'chart' || d.today).forEach((x) => { areas.push('"' + x[0] + '"'); fields[x[0]] = x[1]; fstyle[x[0]] = [{ 'justify-self': 'stretch' }]; });
    window.casoraPopup.open({
      title: d.label || 'Dünger',
      dismissable: true,
      content: {
        type: 'custom:button-card',
        entity: d.vol,
        triggers_update: [d.vol, d.today, d.total, d.btn],
        tap_action: { action: 'none' },
        show_icon: false, show_name: false, show_label: false, show_state: false,
        card_mod: { style: ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; } ha-card { background: transparent !important; border: none !important; box-shadow: none !important; backdrop-filter: none !important; cursor: default !important; } ha-ripple { display: none !important; }' },
        styles: {
          card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: 'var(--casora-soft-card-top, 6px) 26px 22px 26px' }],
          grid: [{ 'grid-template-areas': areas.join(' ') }, { 'grid-template-columns': '1fr' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
          custom_fields: fstyle,
        },
        custom_fields: fields,
      },
    });
  };

  /* Tappable fields (lamp modes, lamp profile): wrap instead of clipping, hit area 46 px,
     active field bright like the Soft segments („Warm / Neutral / Kalt“). */
  window._casoraAqChips = function (items, label) {
    const UI = window._casoraUI;
    const soft = !!(window._casoraSoft && window._casoraSoft());
    const esc = UI.esc;
    const head = soft ? UI.label(label)
      : '<div style="font-family:var(--primary-font-family,system-ui);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);'
        + 'letter-spacing:var(--casora-h15-ls,-0.01em);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary,#fff));padding:0 4px 8px;text-align:left;">' + esc(label) + '</div>';
    return '<style>'
      + '.aq-chips{display:flex;flex-wrap:wrap;gap:8px;font-family:var(--primary-font-family,system-ui);}'
      + '.aq-chip{min-height:46px;box-sizing:border-box;padding:0 16px;display:flex;align-items:center;cursor:pointer;'
      +   'border-radius:var(--casora-soft-seg-radius, 18px);font-size:13.5px;font-weight:600;line-height:1.2;'
      +   'background:' + (soft ? 'var(--casora-soft-control-fill, rgba(140,115,90,0.10))' : 'var(--casora-popup-seg-fill, rgba(255,255,255,0.16))') + ';'
      +   'color:' + (soft ? 'var(--casora-soft-sub, var(--secondary-text-color))' : 'var(--casora-popup-tiles-text-primary, #fff)') + ';'
      +   'transition:background-color .16s ease, box-shadow .16s ease;}'
      + '.aq-chip.on{' + (soft ? 'background:var(--casora-soft-seg-on, #FFFDF9);color:var(--casora-soft-seg-on-ink, var(--primary-text-color));box-shadow:var(--casora-soft-seg-on-shadow, none);'
                              : 'background:var(--casora-popup-tiles-text-primary, #fff);color:var(--casora-popup-ui-on-ink, #000);') + '}'
      + '@media (prefers-reduced-motion:reduce){.aq-chip{transition:none;}}'
      + '</style>' + head + '<div class="aq-chips">'
      + items.map((it) => '<div class="aq-chip' + (it.active ? ' on' : '') + '"'
        + (it.svc && !it.active ? ' data-casora-svc="' + esc(JSON.stringify(it.svc)) + '"' : '') + '>' + esc(it.label) + '</div>').join('')
      + '</div>';
  };

  /* Light in the tank popup (1.1.2): on/off row, brightness, colour channels (two columns) and the lamp's
     own modes or profile to tap; „Weitere Einstellungen“ (standard design) opens the device page. */
  window._casoraAqLight = function (c, states, hass) {
    const UI = window._casoraUI;
    if (!UI) return '';
    const soft = !!(window._casoraSoft && window._casoraSoft());
    const s = states[c.light];
    const a = (s && s.attributes) || {};
    const dead = !s || s.state === 'unavailable';
    const on = !!s && s.state === 'on';
    const rsx = c.reach && states[c.reach];
    const offMs = rsx && rsx.state === 'off' ? Date.now() - new Date(rsx.last_changed).getTime() : 0;
    const far = offMs > 30 * 60 * 1000;        // only a problem after 30 min (like tile/helper)
    const blip = offMs > 0 && !far;            // short BT dropout, only a neutral hint
    const gap = (px) => '<div style="height:' + px + 'px"></div>';
    const lbl = (t) => soft ? UI.label(t)
      : '<div style="font-family:var(--primary-font-family,system-ui);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);'
        + 'letter-spacing:var(--casora-h15-ls,-0.01em);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary,#fff));padding:0 4px 8px;text-align:left;">' + UI.esc(t) + '</div>';
    /* issue 105: a switch on the right (UI.row.toggle), not the word „An“/„Aus“. */
    let out = UI.group([UI.row.toggle({ icon: 'mdi:lightbulb', label: 'Beckenlicht', on: on, disabled: dead, reason: 'Nicht verfügbar',
      sub: far ? 'Per Bluetooth nicht erreichbar' : blip ? 'Bluetooth-Verbindung kurz unterbrochen' : null,
      /* Turn on with colour values (light_on_data): a bare turn_on left the Juwel lamp dark. */
      svc: on ? { domain: 'light', service: 'turn_off', target: { entity_id: c.light } }
              : { domain: 'light', service: 'turn_on', data: c.lightOn || {}, target: { entity_id: c.light } },
      /* Turn off only after confirmation, like pump/skimmer. */
      confirm: on ? 'Ausschalten' : null })], 'Licht');
    if (dead) return out;
    const modes = Array.isArray(a.supported_color_modes) ? a.supported_color_modes : [];
    if (modes.some((m) => m !== 'onoff')) {
      out += gap(10) + UI.slider({ value: on && a.brightness != null ? Math.round(a.brightness / 2.55) : 0, softHeight: 58, bar: true, icon: 'light',
        svc: { domain: 'light', service: 'turn_on', field: 'brightness_pct', data: on ? null : (c.lightOn || null), target: { entity_id: c.light } } });
    }
    const ch = window._casoraAqChannels(c.light, { light_channels: c.lightChannels }, states, hass);
    if (ch.length) {
      out += gap(18) + lbl('Farbkanäle') + '<div class="aq-chs" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">'
        + ch.map((k, i) => '<div style="min-width:0;--casora-popup-slider-fill:' + UI.esc(k.color || 'var(--casora-popup-ui-accent, #5E9E96)') + ';'
          + (i === ch.length - 1 && ch.length % 2 ? 'grid-column:1 / -1;' : '') + '">'
          + UI.slider({ value: k.value, softHeight: 46, bar: true, small: true, label: k.name, svc: k.svc }) + '</div>').join('')
        + '</div>';
    }
    /* Lamp modes: the light's effects (translated, as HA shows them); "none/off" becomes „Ohne Effekt“. */
    const fxAll = (Array.isArray(a.effect_list) ? a.effect_list : []).filter((e) => typeof e === 'string' && e);
    const noFx = fxAll.filter((e) => /^(none|off|aus|kein)$/i.test(e))[0];
    const fx = fxAll.filter((e) => e !== noFx);
    const fxName = (e) => { try { if (hass && hass.formatEntityAttributeValue) return hass.formatEntityAttributeValue(s, 'effect', e) || e; } catch (x) {} return e; };
    const fxSvc = (e) => ({ domain: 'light', service: 'turn_on', data: { effect: e }, target: { entity_id: c.light } });
    if (fx.length) {
      const items = (noFx ? [{ label: 'Ohne Effekt', active: on && (!a.effect || a.effect === noFx), svc: fxSvc(noFx) }] : [])
        .concat(fx.map((e) => ({ label: fxName(e), active: on && a.effect === e, svc: fxSvc(e) })));
      out += gap(18) + window._casoraAqChips(items, 'Lampen-Modi');
    }
    /* Lamp profile (select): only while the lamp runs its own program (or there is no switch). */
    const sel = c.hx && c.hx.sel && states[c.hx.sel];
    if (sel) {
      const sw = c.hx.sw && states[c.hx.sw] ? c.hx.sw : null;
      const mean = sw ? window._casoraAqSwitchMeaning(sw, { light_schedule_on: c.swOn }, hass) : null;
      const haCtl = sw ? (mean === 'ha') === (states[sw].state === 'on') : false;
      if (!haCtl) {
        const nm = (o) => { try { if (hass && hass.formatEntityState) return hass.formatEntityState(sel, o) || o; } catch (x) {} return o; };
        const seen = new Set();
        const items = (sel.attributes.options || []).filter((o) => { const k = nm(o); if (seen.has(k)) return false; seen.add(k); return true; })
          .map((o) => ({ label: nm(o), active: sel.state === o,
            svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.hx.sel } } }));
        if (items.length) out += gap(18) + window._casoraAqChips(items, 'Lampen-Profil');
      }
    }
    /* Soft: the light's „Weitere Einstellungen“ is the popup's last section (blueprint v2), not a row here. */
    return soft ? out : out + gap(12) + UI.group([UI.settingsRow(c.light, { iconTone: 'rgba(255,255,255,0.18)' })], null);
  };

  /* Popup v3 (maintainer review 31.10.2026): the lamp's channels as a list – per channel its name, value and its own
     slider (number entities of Fluval/HeliaLux/Chihiros, else the light's rgb/rgbw/rgbww); the total brightness is the
     dial. Nothing while the lamp is off or unavailable (a channel then has no meaning).
     Owner, 03.11.2026 (26.11.9, design A „Liste mit Spur“, handbook §8 list sliders): one plate like the other lists;
     per channel a line (colour dot, name, value right) and a slim 6 px track under it with a solid fill in the channel
     colour and a knob. The whole line is the slider (data-casora-slider, axis x: drag, tap, keys as UI.slider). Only
     here – UI.slider keeps its look for the doorbell and the other sliders. */
  window._casoraAqChanSec = function (c, states, hass) {
    const UI = window._casoraUI;
    const s = UI && c.light && states[c.light];
    if (!s || s.state === 'unavailable') return '';
    const ch = window._casoraAqChannels(c.light, { light_channels: c.lightChannels }, states, hass);
    if (ch.length < 2) return '';
    return UI.label((window.casoraTr ? window.casoraTr('Kanäle') : 'Kanäle') + ' · ' + ch.length)
      + window._casoraAqChanList(ch, s.state === 'on', UI);
  };
  window._casoraAqChanList = function (ch, on, UI) {
    const esc = UI.esc;
    const col = (k) => k.color || 'var(--casora-popup-accent, var(--casora-popup-ui-accent, #5E9E96))';
    const pay = (k) => JSON.stringify(Object.assign({ invert: false }, k.svc || {}));
    const cssHtml = '<style>'
      + '.aq-cl{background:var(--casora-popup-row-fill, rgba(140,115,90,0.07));border-radius:var(--casora-popup-row-radius, 20px);padding:4px 16px;'
      +   'box-shadow:var(--casora-popup-plate-shadow, none);}'
      + '.aq-cr{position:relative;padding:12px 0 14px;cursor:ew-resize;touch-action:var(--casora-view-popup-touch-action, none);user-select:none;-webkit-user-select:none;outline:none;}'
      + '.aq-cr + .aq-cr{border-top:1px solid var(--casora-popup-divider, rgba(140,115,90,0.12));}'
      + '.aq-cr:focus-visible .aq-ck{box-shadow:0 0 0 2px var(--casora-popup-accent, #5E9E96);}'
      + '.aq-ct{display:flex;align-items:center;gap:10px;text-align:left;font-family:var(--primary-font-family,system-ui);}'
      + '.aq-cd{width:10px;height:10px;border-radius:50%;flex:none;}'
      + '.aq-cn{flex:1;min-width:0;text-align:left;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'
      +   'color:var(--casora-popup-tiles-text-primary, var(--primary-text-color));}'
      + '.aq-cr .hui-sl-val{position:static;transform:none;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;'
      +   'color:var(--casora-soft-sub, var(--secondary-text-color));}'
      + '.aq-ck{position:relative;height:6px;margin:10px 8px 0;border-radius:3px;background:var(--casora-soft-control-fill, rgba(140,115,90,0.12));}'
      + '.aq-cr .hui-sl-fill{position:absolute;left:0;top:0;bottom:0;min-width:0;border-radius:3px;transition:width .18s cubic-bezier(.36,0,.16,1);}'
      // The knob sits at the end of the fill at every value (also 0 %), so it never has to follow a class while dragging.
      + '.aq-cr .hui-sl-fill::after{content:"";position:absolute;right:-8px;top:50%;width:16px;height:16px;margin-top:-8px;border-radius:50%;'
      +   'background:var(--casora-lps-knob, #fff);box-shadow:var(--casora-sw-ks, 0 1px 3px rgba(0,0,0,0.2));}'
      + '.aq-cr.drag .hui-sl-fill{transition:none;}'
      + '@media (prefers-reduced-motion:reduce){.aq-cr .hui-sl-fill{transition:none;}}'
      + '</style>';
    return cssHtml + '<div class="aq-cl">' + ch.map((k) => {
      const v = on ? Number(k.value) || 0 : 0;
      return '<div class="aq-cr" role="slider" tabindex="0" aria-label="' + esc(k.name) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Number(v) + '"'
        + ' data-casora-axis="x" data-casora-slider="' + esc(pay(k)) + '">'
        + '<div class="aq-ct"><span class="aq-cd" style="background:' + esc(col(k)) + '"></span><span class="aq-cn">' + esc(k.name) + '</span>'
        + '<span class="hui-sl-val">' + Number(v) + '\u202F%</span></div>'
        + '<div class="aq-ck"><div class="hui-sl-fill" style="width:' + Number(v) + '%;background:' + esc(col(k)) + '"></div></div></div>';
    }).join('') + '</div>';
  };

  /* Dosing pump in the v3 tank popup (owner, 03.11.2026, 26.11.9, design A; handbook §8 dosing row). Only with a pump
     (dosing_buttons, or the older dosing_prefix): one row „Dosierung“ in the right column – „4 Kanäle · alles in
     Ordnung“, or the most urgent channel in the warning tone („Calcium reicht noch 3 T.“) when a container is below
     20 % or lasts less than 7 days – and a sub page with one row per channel; a channel's own page sets the dose
     volume (± and quick picks) and doses behind a confirm. Container left, days left and container size come from the
     Studio fields dosing_remaining / dosing_days_left / dosing_capacity (the dosing pump picker fills them). */
  const DOSE_LOW_LEVEL = 0.2, DOSE_LOW_DAYS = 7;
  window._casoraAqDoseInfo = function (c, states) {
    const S = states || {};
    const num = (e) => { const n = parseFloat(e && S[e] && S[e].state); return isNaN(n) ? null : n; };
    return (c.dose || []).map((d, i) => {
      const left = num(d.left), size = num(d.size), days = num(d.days);
      const lvl = left != null && size ? Math.max(0, Math.min(1, left / size)) : null;
      const low = (lvl != null && lvl < DOSE_LOW_LEVEL) || (days != null && days < DOSE_LOW_DAYS);
      return { d: d, name: (c.labels || [])[i] || d.label || ('Kanal ' + d.n), today: num(d.today), total: num(d.total), vol: num(d.vol),
        left: left, size: size, lvl: lvl, days: days, low: low };
    });
  };
  const doseMl = (n) => n.toLocaleString(window.casoraLocale ? window.casoraLocale() : 'de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' ml';
  // Short line under a channel (phone width): „heute 1,5 ml · noch 61 T.“ – the level shows as the bar.
  window._casoraAqDoseSub = function (x) {
    return [x.today != null ? 'heute ' + doseMl(x.today) : null, x.days != null ? 'noch ' + Math.round(x.days) + ' T.' : null]
      .filter(Boolean).join(' · ') || null;
  };
  // The summary row: { warn, sub, value }.
  window._casoraAqDoseSum = function (info) {
    const worst = info.filter((x) => x.low).sort((a, b) => (a.days == null ? 1e9 : a.days) - (b.days == null ? 1e9 : b.days)
      || (a.lvl == null ? 1 : a.lvl) - (b.lvl == null ? 1 : b.lvl))[0];
    const sum = info.reduce((a, x) => a + (x.today || 0), 0);
    return { warn: !!worst,
      sub: worst ? (worst.days != null && worst.days < DOSE_LOW_DAYS ? worst.name + ' reicht noch ' + Math.round(worst.days) + ' T.' : worst.name + ' fast leer')
        : info.length + (info.length === 1 ? ' Kanal' : ' Kanäle') + ' · alles in Ordnung',
      value: info.some((x) => x.today != null) ? 'heute ' + doseMl(sum) : null };
  };
  // Only what the pages need (the tank's whole cfg would ride along in every row).
  const doseArg = (c) => JSON.stringify({ dose: c.dose, labels: c.labels });
  window._casoraAqDoseSec = function (c, states) {
    const UI = window._casoraUI;
    if (!UI) return '';
    const info = window._casoraAqDoseInfo(c, states);
    if (!info.length) return '';
    const s = window._casoraAqDoseSum(info);
    return UI.group([{ icon: 'mdi:beaker-outline', iconTone: s.warn ? 'warn' : 'accent', label: 'Dosierung', sub: s.sub,
      subTone: s.warn ? 'warn' : null, value: s.value, page: 'aqDose|' + doseArg(c) }], null);
  };
  const pages = window._casoraPages || (window._casoraPages = {});
  pages.aqDose = function (arg) {
    const HH = window._casoraHH;
    let c; try { c = JSON.parse(arg); } catch (e) { return; }
    if (!HH || !HH.page || !c || !Array.isArray(c.dose) || !c.dose.length) return;
    const ids = [].concat(...c.dose.map((d) => [d.today, d.vol, d.left, d.days, d.size])).filter(Boolean);
    HH.page('Dosierung', ids, 'const UI = window._casoraUI, c = ' + JSON.stringify(c) + ';\n'
      + 'return UI.section("control", window._casoraAqDoseInfo(c, states).map((x, i) => ({ icon: "mdi:beaker-outline",\n'
      + '  iconTone: x.low ? "warn" : "accent", label: x.name, sub: window._casoraAqDoseSub(x), subTone: x.low ? "warn" : null,\n'
      + '  bar: x.lvl, barTone: x.low ? "warn" : "good",\n'
      + '  page: "aqDoseCh|" + JSON.stringify({ d: x.d, name: x.name }) })), "Kanäle");', c.dose[0].btn);
  };
  /* One channel: its container, days left, today and total, the dose volume (±0,1/±0,5 and quick picks as the single
     channel popup before) and „Jetzt dosieren“ behind a confirm. */
  pages.aqDoseCh = function (arg) {
    const HH = window._casoraHH;
    let o; try { o = JSON.parse(arg); } catch (e) { return; }
    if (!HH || !HH.page || !o || !o.d || !o.d.btn) return;
    const d = o.d;
    HH.page(o.name || 'Dosierung', [d.today, d.total, d.vol, d.left, d.days, d.size, d.btn].filter(Boolean),
      'const UI = window._casoraUI, o = ' + JSON.stringify(o) + ';\n'
      + 'return window._casoraAqDoseChBody(o, states);', d.btn);
  };
  window._casoraAqDoseChBody = function (o, states) {
    const UI = window._casoraUI, d = o.d;
    const x = window._casoraAqDoseInfo({ dose: [d], labels: [o.name] }, states)[0];
    const L = window.casoraLocale ? window.casoraLocale() : 'de-DE';
    const n1 = (n) => n.toLocaleString(L, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const info = [
      x.left != null ? { icon: 'mdi:cup-water', iconTone: x.low ? 'warn' : 'accent', label: 'Behälter',
        value: x.size ? 'noch ' + n1(x.left) + ' von ' + n1(x.size) + ' ml' : 'noch ' + doseMl(x.left),
        valueTone: x.lvl != null && x.lvl < DOSE_LOW_LEVEL ? 'warn' : null, bar: x.lvl, barTone: x.low ? 'warn' : 'good', entity: d.left } : null,
      x.days != null ? { icon: 'mdi:calendar-clock', iconTone: x.days < DOSE_LOW_DAYS ? 'warn' : 'accent', label: 'Reicht noch',
        value: Math.round(x.days) + (Math.round(x.days) === 1 ? ' Tag' : ' Tage'), valueTone: x.days < DOSE_LOW_DAYS ? 'warn' : null, entity: d.days } : null,
      x.today != null ? { icon: 'mdi:calendar-today', label: 'Heute dosiert', value: doseMl(x.today), entity: d.today } : null,
      x.total != null ? { icon: 'mdi:sigma', label: 'Gesamt', value: doseMl(x.total), entity: d.total } : null,
    ].filter(Boolean);
    const gap = '<div style="height:var(--casora-popup-sec-gap, 24px)"></div>';
    let out = info.length ? UI.section('state', info, 'Zustand') + gap : '';
    const st = d.vol && states[d.vol];
    if (st && x.vol != null) {
      const mn = Number(st.attributes && st.attributes.min != null ? st.attributes.min : 0.1);
      const mx = Number(st.attributes && st.attributes.max != null ? st.attributes.max : 999);
      const set = (v) => ({ domain: 'number', service: 'set_value', data: { value: Math.round(Math.min(mx, Math.max(mn, v)) * 10) / 10 }, target: { entity_id: d.vol } });
      // The heading carries the volume („Dosiermenge · 1,0 ml“, §6 a heading may count) – no extra row repeating it.
      out += UI.section('control', UI.segments([{ label: '−0,5', svc: set(x.vol - 0.5) }, { label: '−0,1', svc: set(x.vol - 0.1) },
          { label: '+0,1', svc: set(x.vol + 0.1) }, { label: '+0,5', svc: set(x.vol + 0.5) }], 'Anpassen')
        + '<div style="height:12px"></div>'
        + UI.segments([0.5, 1, 2, 3, 5].map((v) => ({ label: n1(v) + ' ml', active: Math.abs(x.vol - v) < 0.01, svc: set(v) })), 'Schnellwahl'),
        'Dosiermenge · ' + doseMl(x.vol)) + gap;
    }
    out += UI.section('control', [{ icon: 'mdi:water-plus', iconTone: 'accent', label: 'Jetzt dosieren', sub: x.vol != null ? doseMl(x.vol) : null,
      svc: { domain: 'button', service: 'press', target: { entity_id: d.btn } },
      confirm: (x.vol == null ? '' : doseMl(x.vol) + ' ') + 'dosieren' }], false);
    return out;
  };

  /* Control: schedule switch as two rows (active one highlighted); meaning of "on" per lamp. */
  window._casoraAqSteer = function (c, states, hass) {
    const UI = window._casoraUI;
    if (!UI || !c.hx) return '';
    const sw = c.hx.sw && states[c.hx.sw] ? c.hx.sw : null;
    if (!sw) {
      /* Profile without a light: picker as before. */
      const sel = c.hx.sel && states[c.hx.sel];
      if (!sel) return '';
      const nm = (o) => { try { if (hass && hass.formatEntityState) return hass.formatEntityState(sel, o) || o; } catch (x) {} return o; };
      const opts = Array.from(new Set(sel.attributes.options || []));
      return window._casoraSelRows(UI.group(opts.map((o) => ({
        icon: 'mdi:palette-outline', iconTone: sel.state === o ? 'accent' : 'rgba(255,255,255,0.18)', label: nm(o),
        svc: sel.state === o ? null : { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.hx.sel } },
      })), 'Profil'), nm(sel.state));
    }
    const mean = window._casoraAqSwitchMeaning(sw, { light_schedule_on: c.swOn }, hass);
    const isOn = states[sw].state === 'on';
    const haCtl = (mean === 'ha') === isOn;
    const to = (ha) => ({ domain: 'switch', service: (mean === 'ha') === ha ? 'turn_on' : 'turn_off', target: { entity_id: sw } });
    return window._casoraSelRows(UI.group([
      { icon: 'mdi:home-automation', iconTone: haCtl ? 'accent' : 'rgba(255,255,255,0.18)', label: 'Home Assistant',
        sub: 'Farben nach deiner Automation', svc: haCtl ? null : to(true) },
      { icon: 'mdi:calendar-clock', iconTone: !haCtl ? 'accent' : 'rgba(255,255,255,0.18)', label: 'Programm der Lampe',
        sub: 'Eigener Tagesablauf der Lampe', svc: !haCtl ? null : to(false) },
    ], 'Steuerung'), haCtl ? 'Home Assistant' : 'Programm der Lampe');
  };

  /* Popup v3, the aquarium light (owner, 01.11.2026, draft C2): the lamp's profiles (light_profile, a select) – else its
     own modes (the light's effects) – as the dial's moons (more than 4: „Alle (n)“), and „Programm ›“ (Home Assistant or
     the lamp's own program, the schedule switch) as one row with a sub page. The Studio fields stay. */
  const aqIcon = (t) => {
    const k = String(t || '').toLowerCase();
    return /mond|moon|nacht|night/.test(k) ? 'mdi:weather-night' : /abend|evening|sunset|unter/.test(k) ? 'mdi:weather-sunset-down'
      : /morgen|morning|sunrise|auf/.test(k) ? 'mdi:weather-sunset-up' : /pflanz|plant/.test(k) ? 'mdi:sprout'
      : /auto|program|zeitplan|schedule/.test(k) ? 'mdi:calendar-clock' : /manu/.test(k) ? 'mdi:hand-back-right-outline'
      : /tag|day|standard|sun|sonne/.test(k) ? 'mdi:white-balance-sunny' : 'mdi:palette-outline';
  };
  window._casoraAqMoons = function (c, states, hass) {
    const l = c.light && states[c.light];
    const sel = c.hx && c.hx.sel && states[c.hx.sel];
    if (sel && sel.state !== 'unavailable') {
      const nm = (o) => { try { if (hass && hass.formatEntityState) return hass.formatEntityState(sel, o) || o; } catch (x) {} return o; };
      const seen = new Set();
      return (sel.attributes.options || []).filter((o) => { const k = nm(o); if (seen.has(k)) return false; seen.add(k); return true; })
        .map((o) => ({ icon: aqIcon(o + ' ' + nm(o)), text: nm(o), fit: true, active: sel.state === o,
          svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.hx.sel } } }));
    }
    if (!l || l.state === 'unavailable') return [];
    const a = l.attributes || {};
    const fx = (Array.isArray(a.effect_list) ? a.effect_list : []).filter((e) => typeof e === 'string' && e && !/^(none|off|aus|kein)$/i.test(e));
    // A raw effect key HA has no word for („partly_cloudy“) reads as words („Partly cloudy“) – never the raw value.
    const fxName = (e) => { let t = e; try { if (hass && hass.formatEntityAttributeValue) t = hass.formatEntityAttributeValue(l, 'effect', e) || e; } catch (x) {}
      return t === e && /^[a-z0-9_]+$/.test(e) ? (e.charAt(0).toUpperCase() + e.slice(1)).replace(/_/g, ' ') : t; };
    // fit: a long name gets a short word on the moon instead of a smaller size (V16, owner 14.11.2026; casora-core moonFitWord).
    return fx.length >= 2 ? fx.map((e) => ({ icon: aqIcon(e + ' ' + fxName(e)), text: fxName(e), fit: true, active: l.state === 'on' && a.effect === e,
      svc: { domain: 'light', service: 'turn_on', data: { effect: e }, target: { entity_id: c.light } } })) : [];
  };
  // Who sets the colours: 'ha' | 'lamp' | null (no schedule switch).
  window._casoraAqCtl = function (c, states, hass) {
    const sw = c.hx && c.hx.sw && states[c.hx.sw] ? c.hx.sw : null;
    if (!sw || states[sw].state === 'unavailable') return null;
    const mean = window._casoraAqSwitchMeaning(sw, { light_schedule_on: c.swOn }, hass);
    return (mean === 'ha') === (states[sw].state === 'on') ? 'ha' : 'lamp';
  };
  window._casoraAqProgRow = function (c, states, hass) {
    const UI = window._casoraUI, ctl = window._casoraAqCtl(c, states, hass);
    if (!UI || !ctl) return '';
    return UI.group([{ icon: 'mdi:calendar-clock', label: 'Programm', value: ctl === 'ha' ? 'Home Assistant' : 'Lampe',
      page: 'aqProgram|' + JSON.stringify({ sw: c.hx.sw, swOn: c.swOn || null }) }], null);
  };
  (window._casoraPages || (window._casoraPages = {})).aqProgram = function (arg) {
    const HH = window._casoraHH;
    let o; try { o = JSON.parse(arg); } catch (e) { return; }
    if (!HH || !HH.page || !o || !o.sw) return;
    HH.page('Programm', [o.sw], 'const UI = window._casoraUI, o = ' + JSON.stringify(o) + ', st = states[o.sw];\n'
      + 'if (!st) return "";\n'
      + 'const mean = window._casoraAqSwitchMeaning(o.sw, { light_schedule_on: o.swOn }, hass);\n'
      + 'const ha = (mean === "ha") === (st.state === "on");\n'
      + 'const to = (h) => ({ domain: "switch", service: (mean === "ha") === h ? "turn_on" : "turn_off", target: { entity_id: o.sw } });\n'
      + 'return UI.section("control", [\n'
      + '  UI.row.action({ icon: ha ? "mdi:radiobox-marked" : "mdi:radiobox-blank", label: "Home Assistant", sub: "Farben nach deiner Automation", value: ha ? "Aktiv" : null, svc: ha ? null : to(true) }),\n'
      + '  UI.row.action({ icon: !ha ? "mdi:radiobox-marked" : "mdi:radiobox-blank", label: "Programm der Lampe", sub: "Eigener Tagesablauf der Lampe", value: !ha ? "Aktiv" : null, svc: !ha ? null : to(false) })\n'
      + '], false);', o.sw);
  };

  window._casoraAqEval = function (entity, variables, states, hass) {
  /* Three states: Alles ok / Prüfen (orange) / Alarm (red), followed by the most important reason. */
  const num = (e) => { const n = parseFloat(states[e]?.state); return isNaN(n) ? null : n; };
  const dead = (e) => !!e && (!states[e] || ['unavailable', 'unknown'].includes(states[e].state));
  const reg = (hass && hass.entities) || {};
  const powerOf = (eid) => {
    const dev = reg[eid] && reg[eid].device_id;
    if (!dev) return null;
    let p = null;
    Object.values(reg).forEach((e) => {
      if (!p && e.device_id === dev && e.entity_id.startsWith('sensor.')
          && states[e.entity_id]?.attributes?.unit_of_measurement === 'W') p = e.entity_id;
    });
    return p;
  };
  const V = variables || {};
  const alarm = [], warn = [];
  if (V.leak_entity && states[V.leak_entity]?.state === 'on') alarm.push('Wasser erkannt');
  (window._casoraAqDevices ? window._casoraAqDevices(V, states) : (V.devices || [])).forEach((d) => {
    if (!d || !states[d.entity]) return;
    const s = states[d.entity].state;
    if (s === 'unavailable') { warn.push(d.label + ' offline'); return; }
    if (!d.alarm) return;
    if (s === 'off') { alarm.push(d.label + ' aus'); return; }
    const pw = num(powerOf(d.entity));
    // Below 2 W a switched-on device counts as without power (small pumps draw 2–3 W).
    if (s === 'on' && pw != null && pw < 2) alarm.push(d.label + ' ohne Strom');
  });
  /* Target range from the Studio (temp_min/temp_max); the own status sensor stays as an extra. */
  const tr = window._casoraAqTempRange ? window._casoraAqTempRange(entity?.state, V, entity?.attributes?.unit_of_measurement) : { level: 0 };
  if (tr.level) (tr.level === 2 ? alarm : warn).push(tr.dir === 'low' ? 'Temperatur zu niedrig' : 'Temperatur zu hoch');
  const sl = window._casoraAqStatusLevel ? window._casoraAqStatusLevel(V.status_entity && states[V.status_entity])
    : (/kritisch/i.test(String(states[V.status_entity]?.state || '')) ? 2 : /warnung/i.test(String(states[V.status_entity]?.state || '')) ? 1 : 0);
  if (sl === 2 && !tr.level) alarm.push('Temperatur kritisch');
  else if (sl === 1 && !tr.level) warn.push('Temperaturwarnung');
  if (dead(entity?.entity_id)) warn.push('Temperaturfühler offline');
  if (dead(V.leak_entity)) warn.push('Lecksensor offline');
  /* Battery hints (battery_hints, 06.10.2026): if a batteries tile is already on the dashboard, a weak
     probe battery does not turn the tile orange (the value stays in the popup under the sensors). */
  const H = window.casoraBatteryHints;
  if (!H || H.on(V.battery_hints)) [[V.leak_battery, 'Akku Lecksensor'], [V.temp_battery, 'Akku Temperaturfühler']].forEach((b) => {
    const n = num(b[0]);
    // Battery levels (casoraBattery): weak and almost empty are a hint, not an aquarium alarm.
    const lv = n == null ? 'ok' : (window.casoraBattery ? window.casoraBattery.level(n) : (n) <= 10 ? 'crit' : (n) <= 20 ? 'low' : 'ok');
    if (lv === 'low' || lv === 'crit') warn.push(b[1] + ' ' + Math.round(n) + ' %');
  });
  /* Bluetooth lamps drop out briefly all the time (Fluval: ~20×/day, mostly < 5 min, max. ~19 min).
     Only 7 min in a row count as a problem (23.09., before 5 min); same threshold in the helper *_prufen. */
  const BT_TOL_MS = 30 * 60 * 1000;
  const rs = V.light_reachable && states[V.light_reachable];
  if (rs && rs.state === 'off' && Date.now() - new Date(rs.last_changed).getTime() > BT_TOL_MS) warn.push('Licht nicht erreichbar');
  // With a reachability sensor its tolerance also applies to "unavailable" (BT lamps report both on every dropout).
  else if (!rs && dead(V.light_entity)) warn.push('Licht offline');
  const all = alarm.concat(warn);
  if (!all.length) return { level: 0, text: 'Alles ok', reasons: [] };
  const level = alarm.length ? 2 : 1;
  return { level: level, reasons: all,
    text: (level === 2 ? 'Alarm · ' : 'Prüfen · ') + all[0] + (all.length > 1 ? ' +' + (all.length - 1) : '') };
  };
  /* Aquarium doctor (Casora AI, ki.py): result in sensor.casora_aquarium_ki (attribute becken, per
     temperature probe). Older own packages wrote to sensor.hemma_aquarium_ki – that counts as fallback. */
  const AQ_KI = ['sensor.casora_aquarium_ki', 'sensor.hemma_aquarium_ki'];
  window._casoraAqAiItem = function (temp, states) {
    for (let i = 0; i < AQ_KI.length; i++) {
      const raw = states[AQ_KI[i]] && states[AQ_KI[i]].attributes.becken;
      const hit = (Array.isArray(raw) ? raw : []).filter((x) => x && x.id === temp)[0];
      if (hit) return hit;
    }
    return null;
  };
  /* Your own assistant over MCP answers Casora's AI (ai_jobs.py): the result sensors carry assistent: mcp (sensor.py). */
  const KI_SENSORS = ['sensor.casora_energie_coach', 'sensor.casora_heizungs_coach', 'sensor.casora_lueftungs_coach',
    'sensor.casora_kamera_ki', 'sensor.casora_pflanzen_ki', 'sensor.casora_aquarium_ki', 'sensor.casora_ebike_ki',
    'sensor.casora_update_ki_analyse', 'sensor.casora_rezept_der_woche'];
  const isMcp = (s) => !!(s && s.attributes && s.attributes.assistent === 'mcp');
  /* Button only when an AI task is set up (Settings → AI tasks) or your own assistant answers. */
  window._casoraAiReady = function (states) {
    return Object.keys(states || {}).some((k) => k.indexOf('ai_task.') === 0) || KI_SENSORS.some((id) => isMcp((states || {})[id]));
  };
  /* While a feature runs: with your own assistant the job waits until it answers (hours, not seconds), so say that.
     src: the feature's result sensor (state object or entity id). */
  window._casoraAiWait = function (text, src) {
    let s = src;
    if (typeof src === 'string') {
      const ha = document.querySelector('home-assistant');
      s = ha && ha.hass && ha.hass.states ? ha.hass.states[src] : null;
    }
    return isMcp(s) ? 'Wartet auf deinen Assistenten …' : text;
  };
  window._casoraAqAi = function (a, states) {
    const UI = window._casoraUI; if (!UI) return '';
    const T = UI.tokens;
    const it = window._casoraAqAiItem(a.temp, states);
    const ready = window._casoraAiReady(states);
    if (!ready && !it) return '';
    const esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    const ago = (ts) => { const t = Date.parse(ts); return isNaN(t) ? '' : window.casoraAgo(t, true); };
    const Z = { gut: ['Alles im grünen Bereich', 'var(--casora-popup-ui-good, #30D158)', 'mdi:check-circle'],
                beobachten: ['Beobachten', 'var(--casora-popup-ui-warn, #FF9F0A)', 'mdi:eye-outline'],
                handeln: ['Handeln', 'var(--casora-color-red-text, var(--casora-popup-ui-bad, #FF453A))', 'mdi:alert'] };
    const running = it && it.status === 'running';
    const z = it && Z[it.zustand];
    const svc = ' data-casora-svc="' + esc(JSON.stringify(window.casoraSvc('casora_aquarium_doktor', a))) + '"';
    let body = '';
    if (running) body = '<div style="font-size:15px;color:' + T.ink + ';">' + esc(window._casoraAiWait('Claude wertet die letzten 7 Tage aus …', states[AQ_KI[0]])) + '</div>';
    else if (it && it.status === 'error') body = '<div style="font-size:15px;color:' + T.ink + ';">Auswertung fehlgeschlagen.</div>';
    else if (it && z) {
      body = '<div style="display:flex;align-items:center;justify-content:flex-start;gap:8px;text-align:left;">'
        + '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 20px;width:20px;height:20px;"><ha-icon icon="' + z[2] + '" style="--mdc-icon-size:20px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;line-height:0;color:' + z[1] + ';"></ha-icon></span>'
        + '<span style="flex:1 1 auto;min-width:0;text-align:left;font-size:var(--casora-fs16,16px);font-weight:600;color:' + z[1] + ';">' + z[0] + '</span></div>'
        + '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink + ';margin-top:8px;white-space:normal;">' + esc(it.fazit) + '</div>'
        + (it.punkte && it.punkte.length ? '<ul style="margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink2 + ';white-space:normal;">' + it.punkte.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '')
        + (it.tipps && it.tipps.length ? '<div style="font-size:var(--casora-fs-sub,13px);font-weight:700;color:' + T.ink + ';margin:12px 0 3px;">Tipps</div>'
          + '<ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.5;color:' + T.ink + ';white-space:normal;">' + it.tipps.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '');
    } else body = '<div style="font-size:14.5px;line-height:1.45;color:' + T.ink2 + ';white-space:normal;">Claude prüft Temperaturverlauf, Technik und Lecksensor der letzten 7 Tage und sagt, ob alles passt.</div>';
    const btn = running || !ready ? '' : '<span' + svc + ' style="display:inline-flex;cursor:pointer;font-size:14px;font-weight:600;padding:9px 14px;border-radius:999px;margin-top:14px;'
      + (it ? 'color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));background:var(--casora-popup-ui-action-tint, rgba(0,195,208,0.14));' : 'color:#000;background:var(--casora-color-teal, #00C3D0);') + '">'
      + (it ? 'Neu prüfen' : 'Jetzt prüfen') + '</span>';
    /* Soft (01.10.2026): AI card with label and round button from the building blocks. */
    const kc = UI.kiCard && UI.kiCard({ title: 'Aquarium-Doktor', body: body,
      foot: it && !running && it.at ? 'KI-Einschätzung · ' + ago(it.at) : '',
      btnSvc: svc, btnText: running || !ready ? '' : (it ? 'Neu prüfen' : 'Jetzt prüfen'), primary: !it });
    if (kc) return kc;
    return '<div style="font-family:' + T.font + ';text-align:left;">'
      + '<div style="font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 4px 8px;display:flex;align-items:center;justify-content:flex-start;gap:6px;text-align:left;">'
      + '<span style="display:inline-flex;align-items:center;justify-content:center;line-height:0;flex:0 0 16px;width:16px;height:16px;"><ha-icon icon="mdi:creation" style="--mdc-icon-size:16px;width:16px;height:16px;display:flex;align-items:center;justify-content:center;line-height:0;color:var(--casora-color-teal, #00C3D0);"></ha-icon></span>'
      + '<span style="flex:1 1 auto;text-align:left;">Aquarium-Doktor</span></div>'
      + '<div style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);padding:16px 18px;'
      + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);">'
      + body + (it && !running && it.at ? '<div style="font-size:12px;color:' + T.ink3 + ';margin-top:10px;">KI-Einschätzung · ' + esc(ago(it.at)) + '</div>' : '')
      + btn + '</div></div>';
  };

  window._casoraAqPopup = function (entity, variables, states, hass) {

  const UI = window._casoraUI;
  if (!UI || !entity) return { type: 'vertical-stack', cards: [] };
  const reg = (hass && hass.entities) || {};
  const powerOf = (eid) => {
    const dev = reg[eid] && reg[eid].device_id;
    if (!dev) return null;
    let p = null;
    Object.values(reg).forEach((e) => {
      if (!p && e.device_id === dev && e.entity_id.startsWith('sensor.')
          && states[e.entity_id]?.attributes?.unit_of_measurement === 'W') p = e.entity_id;
    });
    return p;
  };
  const meterOf = (eid, re) => {
    const dev = reg[eid] && reg[eid].device_id;
    if (!dev) return null;
    let m = null;
    Object.values(reg).forEach((e) => {
      if (!m && e.device_id === dev && e.entity_id.startsWith('sensor.') && re.test(e.entity_id)) m = e.entity_id;
    });
    return m;
  };
  const devs = window._casoraAqDevices(variables, states).filter((d) => d && d.entity && states[d.entity])
    .map((d) => Object.assign({}, d, { power: powerOf(d.entity),
      today: meterOf(d.entity, /_energy_today$/), month: meterOf(d.entity, /_energy_month$/) }));
  /* Dosing pump and light control: chosen entities, else the old prefixes (window._casoraAqParts). */
  const parts = window._casoraAqParts(variables, states);
  const dose = parts.dose.filter((c) => states[c.btn]);
  const cfg = {
    temp: entity.entity_id, status: variables.status_entity || null,
    light: variables.light_entity || null, reach: variables.light_reachable || null,
    leak: variables.leak_entity || null, leakBat: variables.leak_battery || null,
    tempBat: variables.temp_battery || null, devs: devs, dose: dose,
    lightOn: variables.light_on_data || null,
    // The aquarium light tile (casora_aquarium_light): its popup puts the lamp's brightness on the stage.
    lightStage: !!variables.light_stage,
    hx: parts.light,
    /* 1.1.2: colour channels (light_channels), meaning of the schedule switch (light_schedule_on),
       target range (temp_min/temp_max). Casora no longer shows own colour presets (light_presets). */
    lightChannels: Array.isArray(variables.light_channels) ? variables.light_channels : null,
    swOn: variables.light_schedule_on || null,
    /* For the status line under the temperature (same rating as the tile) */
    V: { status_entity: variables.status_entity || null, leak_entity: variables.leak_entity || null,
         leak_battery: variables.leak_battery || null, temp_battery: variables.temp_battery || null,
         battery_hints: variables.battery_hints || 'auto',
         temp_min: variables.temp_min ?? null, temp_max: variables.temp_max ?? null,
         light_entity: variables.light_entity || null, light_reachable: variables.light_reachable || null,
         devices: window._casoraAqDevices(variables, states).map((d) => ({ entity: d.entity, label: d.label, alarm: !!d.alarm })) },
    labels: dose.map((d) => d.label),
  };
  const _c = JSON.stringify(cfg);
  const watch = [cfg.temp, cfg.status, cfg.light, cfg.reach, cfg.leak, cfg.leakBat, cfg.tempBat]
    .concat(devs.map((d) => d.entity), devs.map((d) => d.power), devs.map((d) => d.today), devs.map((d) => d.month),
            dose.map((d) => d.today), dose.map((d) => d.total), dose.map((d) => d.vol),
            dose.map((d) => d.left), dose.map((d) => d.days), dose.map((d) => d.size))
    .concat(cfg.hx ? [cfg.hx.sw, cfg.hx.sel] : [])
    .concat(cfg.light ? window._casoraAqChannels(cfg.light, { light_channels: cfg.lightChannels }, states, hass).map((k) => k.id) : [])
    .filter((x, i, all) => x && all.indexOf(x) === i);

  const areas = [], fields = {}, fstyle = {};
  const add = (name, v) => { areas.push('"' + name + '"'); fields[name] = v; fstyle[name] = [{ 'justify-self': 'stretch' }]; };

  add('hero', `[[[
    const c = ${_c};
    const n = parseFloat(states[c.temp]?.state);
    /* Below the temperature: what is going on (every reason, most serious first), else the temperature status. */
    const ev = window._casoraAqEval ? window._casoraAqEval(states[c.temp], c.V, states, hass) : { level: 0, reasons: [] };
    /* Mit Soll-Bereich aus dem Studio steht er im Kopf („Soll-Bereich 24–26 °C“). */
    const u = (states[c.temp]?.attributes?.unit_of_measurement) || '°C';
    const fr = (x) => Number(x).toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { maximumFractionDigits: 1 });
    const hasMin = c.V.temp_min != null && c.V.temp_min !== '' && !isNaN(parseFloat(c.V.temp_min));
    const hasMax = c.V.temp_max != null && c.V.temp_max !== '' && !isNaN(parseFloat(c.V.temp_max));
    const okText = hasMin && hasMax ? 'Soll-Bereich ' + fr(c.V.temp_min) + '–' + fr(c.V.temp_max) + ' ' + u
      : 'Temperatur im Normalbereich';
    return window._casoraUI.hero({
      value: isNaN(n) ? '—' : n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      unit: (states[c.temp]?.attributes?.unit_of_measurement) || '°C', /* the probe's unit (°C/°F) */
      sub: ev.level ? ev.reasons.join(' · ') : okText,
      subTone: ev.level === 2 ? 'bad' : ev.level === 1 ? 'warn' : 'good',
      center: true,
    });
  ]]]`);

  /* Soft (04.10.2026): calm turquoise instead of the glaring cyan (#00C3D0), like the Soft tiles. */
  /* Soft: translate the glaring iOS colours (also those taken over from Hemma) into calm Soft tones. */
  const _aqCalm = { '#00c3d0': '#5E9E96', '#57fffc': '#5E9E96', '#64d2ff': '#5E9E96', '#30d158': '#6FA77A',
    '#ff9230': '#DE8A4E', '#ff9f0a': '#DE8A4E', '#0a84ff': '#5B8FC9', '#bf5af2': '#9B7BB8' };
  const _aqRaw = String(variables.chart_color || '#30D158');
  const chartColor = (window._casoraSoft && window._casoraSoft())
    ? (_aqCalm[_aqRaw.toLowerCase()] || _aqRaw) : _aqRaw;
  /* History in the 2.1 pattern: rows with data-hp-metric switch this chart (instead of HA's more-info). */
  const hpOk = typeof window._hpChartCfg === 'function';
  const reg1 = (eid, label, span, color) => {
    if (!hpOk || !eid || !states[eid]) return;
    window._hpChartCfg(eid, label, span, color, 150);
    if (window._hpSmooth) window._hpSmooth(eid);
  };
  reg1(cfg.temp, 'Wassertemperatur', '24h', chartColor);
  // At least 2 °C (3.6 °F) of scale (26.11.9): a probe stepping 0.2 °C filled the whole height.
  if (hpOk && window._hpPlantCfg && window._hpPlantCfg[cfg.temp]) window._hpPlantCfg[cfg.temp].y = Object.assign({}, window._hpPlantCfg[cfg.temp].y,
    { span: /F/i.test(String(states[cfg.temp]?.attributes?.unit_of_measurement || '')) ? 3.6 : 2 });
  reg1(cfg.leakBat, 'Akku Lecksensor', '30d', '#30D158');
  reg1(cfg.tempBat, 'Akku Temperaturfühler', '30d', '#30D158');
  const plate = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
    + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
    + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);padding:var(--casora-soft-plate-pad, 14px 10px 6px);';
  /* Soft (01.10.2026): chart title as a label (capitals, tracking) like climate. */
  const _aqSoft = !!(window._casoraSoft && window._casoraSoft());
  if (hpOk) {
    add('chart', '<div style="' + plate + (_aqSoft ? 'padding:18px 14px 8px;' : '') + '">'
      + '<div class="hp-ct" style="font-family:var(--primary-font-family,system-ui);'
      + (_aqSoft ? 'font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));padding:0 6px;'
                 : 'font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary,#fff));padding:0 6px;')
      + 'text-align:left;">'
      + UI.esc(window._hpChartTitle(cfg.temp)) + '</div>'
      + '<div class="hp-chart-slot" style="min-height:150px;margin:6px 0 0;"></div></div>');
    if (typeof window._hpChartInit === 'function') window._hpChartInit(cfg.temp);
  }

  /* Light (1.1.2, variant b): on/off, brightness, colour channels and lamp modes right in the tank popup –
     no more jump to the general light popup (window._casoraAqLight). */
  if (cfg.light && states[cfg.light]) add('glight', `[[[
    const c = ${_c};
    return window._casoraAqLight ? window._casoraAqLight(c, states, hass) : '';
  ]]]`);

  /* Control: who sets the colours – Home Assistant or the lamp's program (schedule switch,
     meaning via window._casoraAqSwitchMeaning). Profile without a light: picker as before. */
  if (cfg.hx && ((cfg.hx.sw && states[cfg.hx.sw]) || (cfg.hx.sel && states[cfg.hx.sel] && !(cfg.light && states[cfg.light])))) add('glightx', `[[[
    const c = ${_c};
    return window._casoraAqSteer ? window._casoraAqSteer(c, states, hass) : '';
  ]]]`);

  if (devs.length) add('gtech', `[[[
    const c = ${_c};
    const f = (n) => n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { maximumFractionDigits: n < 10 ? 1 : 0 });
    const rows = c.devs.map((d) => {
      const s = states[d.entity]?.state;
      const on = window._casoraAqTechOn ? window._casoraAqTechOn(states[d.entity]) : s === 'on';
      const dead = s === 'unavailable' || s == null;
      const p = d.power ? parseFloat(states[d.power]?.state) : NaN;
      const nopow = d.alarm && on && !isNaN(p) && p < 2;
      /* issue 105: a switch on the right (UI.row.toggle), not the word „An“/„Aus“. */
      return window._casoraUI.row.toggle({
        icon: d.icon || 'mdi:power-plug',
        iconTone: nopow ? 'bad' : 'good', offTone: d.alarm ? 'bad' : null,
        label: d.label,
        sub: !isNaN(p) ? f(p) + ' W' + (nopow ? ' · keine Leistung' : '') : null,
        on: on, disabled: dead, reason: 'Nicht verfügbar',
        svc: window._casoraAqTechSvc ? window._casoraAqTechSvc(d.entity, on)
          : { domain: 'switch', service: on ? 'turn_off' : 'turn_on', target: { entity_id: d.entity } },
        confirm: on && d.confirm ? 'Ausschalten' : null,
      });
    });
    return window._casoraUI.group(rows, 'Technik');
  ]]]`);

  /* Energy: sum over all plugs of the tank (power now, today, month). */
  if (devs.some((d) => d.power || d.today || d.month)) add('genergy', `[[[
    const c = ${_c};
    const num = (e) => { if (!e || !states[e]) return null; const n = parseFloat(states[e].state); return isNaN(n) ? null : n; };
    const sum = (key) => {
      let t = 0, n = 0; const miss = [];
      /* Devices behind a metered plug (sub: true) are already counted there. */
      c.devs.forEach((d) => { if (d.sub) return; const v = num(d[key]); if (v == null) miss.push(d.label); else { t += v; n++; } });
      return { t: t, n: n, miss: miss };
    };
    const fW = (n) => n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { maximumFractionDigits: n < 10 ? 1 : 0 }) + ' W';
    const fK = (n, d) => n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: d, maximumFractionDigits: d }) + ' kWh';
    const p = sum('power'), t = sum('today'), m = sum('month');
    const without = (s) => s.miss.length && s.n ? 'ohne ' + s.miss.join(', ') : null;
    const rows = [];
    if (p.n) rows.push({ icon: 'mdi:flash', iconTone: 'good', label: 'Leistung jetzt', sub: without(p), value: fW(p.t) });
    if (t.n) rows.push({ icon: 'mdi:lightning-bolt-outline', iconTone: 'good', label: 'Heute', sub: without(t), value: fK(t.t, 2) });
    if (m.n) rows.push({ icon: 'mdi:calendar-month-outline', iconTone: 'good', label: 'Dieser Monat', sub: without(m), value: fK(m.t, 1) });
    return rows.length ? window._casoraUI.group(rows, 'Energie') : '';
  ]]]`);

  add('gsafe', `[[[
    const c = ${_c};
    const rows = [];
    const tn = parseFloat(states[c.temp]?.state);
    rows.push({ icon: 'mdi:thermometer-water', iconTone: 'accent', label: 'Wassertemperatur',
      value: isNaN(tn) ? '—' : tn.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' ' + ((states[c.temp]?.attributes?.unit_of_measurement) || '°C'), entity: c.temp });
    if (c.leak && states[c.leak]) {
      const ls = states[c.leak].state;
      const wet = ls === 'on';
      /* unknown like unavailable (as tile and head, which say the leak sensor is offline): never report dry */
      const off = ls === 'unavailable' || ls === 'unknown';
      const b = c.leakBat ? parseFloat(states[c.leakBat]?.state) : NaN;
      rows.push({ icon: 'mdi:water-alert', iconTone: wet ? 'bad' : off ? 'warn' : 'good', label: 'Lecksensor',
        sub: !isNaN(b) ? 'Akku ' + Math.round(b) + ' %' : null,
        value: off ? 'Offline' : wet ? 'Wasser erkannt!' : 'Trocken',
        valueTone: wet ? 'bad' : off ? 'warn' : (!isNaN(b) ? (window.casoraBattery ? window.casoraBattery.tone((window.casoraBattery ? window.casoraBattery.level(b) : (b) <= 10 ? 'crit' : (b) <= 20 ? 'low' : 'ok')) : null) : null), entity: c.leakBat || c.leak });
    }
    if (c.tempBat && states[c.tempBat]) {
      const b = parseFloat(states[c.tempBat].state);
      rows.push({ icon: 'mdi:thermometer', iconTone: 'accent', label: 'Temperaturfühler',
        value: isNaN(b) ? '—' : 'Akku ' + Math.round(b) + ' %', valueTone: !isNaN(b) ? (window.casoraBattery ? window.casoraBattery.tone((window.casoraBattery ? window.casoraBattery.level(b) : (b) <= 10 ? 'crit' : (b) <= 20 ? 'low' : 'ok')) : null) : null, entity: c.tempBat });
    }
    return rows.length ? window._casoraAqWrap(window._casoraUI.group(rows, 'Sensoren').replace(/data-casora-mi="/g, 'data-hp-metric="')) : '';
  ]]]`);

  if (dose.length) add('gdose', `[[[
    const c = ${_c};
    const num = (e) => { const n = parseFloat(states[e]?.state); return isNaN(n) ? null : n; };
    const f = (n) => n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const rows = c.dose.map((d, i) => {
      const t = num(d.today), g = num(d.total), v = num(d.vol);
      /* Without chosen counters (dosing_today/dosing_total) the part is left out. */
      const sub = [d.today ? 'Heute ' + (t == null ? '—' : f(t)) + ' ml' : null, d.total ? 'gesamt ' + (g == null ? '—' : f(g)) + ' ml' : null]
        .filter(Boolean).join(' · ');
      return { icon: 'mdi:beaker-outline', label: c.labels[i] || ('Kanal ' + d.n),
        sub: sub || null,
        value: v == null ? null : f(v) + ' ml', action: 'Dosieren', entity: d.today || d.btn,
        svc: { domain: 'button', service: 'press', target: { entity_id: d.btn } },
        confirm: (v == null ? '' : f(v) + ' ml ') + 'dosieren' };
    });
    /* Kanal antippen -> eigenes Dosier-Popup (Menge, Dosieren, Verlauf) */
    let out = window._casoraAqWrap(window._casoraUI.group(rows, 'Düngeanlage'));
    c.dose.forEach((d, i) => {
      const payload = encodeURIComponent(JSON.stringify({ vol: d.vol, today: d.today, total: d.total, btn: d.btn,
        label: c.labels[i] || ('Kanal ' + d.n) }));
      if (d.vol) out = out.replace('data-casora-mi="' + (d.today || d.btn) + '"', 'data-aq-dose="' + payload + '"');
    });
    return out;
  ]]]`);

  const wrapperStyle = [
    ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
    'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
    'ha-card:hover { box-shadow: none !important; }',
    'ha-ripple { display: none !important; }',
    '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
    ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
    'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
    'ha-card { will-change: auto !important; }',
    '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
  ].join('\n');

  /* Fixed grid: temperature + history across the full width on top, below on the left controls
     (light, control, equipment), on the right readings (energy, sensors, dosing). Each column
     is its own stack so plates of different heights leave no gaps. */
  const makeCol = (keys) => {
    return window._casoraColumn(keys, { entity: cfg.temp, watch: watch, field: (k) => fields[k], style: (k) => fstyle[k] });
  };
  /* Aquarium doctor (service casora.aquarium_doktor): gets this tank's entities.
     Section only with an AI task set up or an existing assessment. */
  const _ai = JSON.stringify({ temp: cfg.temp, name: variables.tank_name || entity.attributes.friendly_name || 'Aquarium',
    devices: devs.map((d) => ({ label: d.label || d.entity, entity: d.entity, power: d.power || null })),
    light: cfg.light, leak: cfg.leak, status: cfg.status, leak_battery: cfg.leakBat, temp_battery: cfg.tempBat });
  if (window._casoraAiReady(states) || window._casoraAqAiItem(cfg.temp, states)) {
    AQ_KI.forEach((k) => { if (states[k]) watch.push(k); });
    add('gai', '[[[ return window._casoraAqAi ? window._casoraAqAi(' + _ai + ', states) : ""; ]]]');
  }
  /* Soft (declutter 01.10.2026): head with temperature, history, light and equipment on the left, aquarium
     doctor and leak sensor on the right; profile/control (HeliaLux), dosing, energy and the
     probes' batteries under „Mehr“. The „Wassertemperatur“ row goes (it is in the head). */
  const HH = window._casoraHH;
  /* Popup v3 (popup-richtlinien-v3.md §4, §7, §8): clean – the status line, the water temperature as the stage (S7, the
     fallback rule: a chart inside the stage would be a plate that is not redrawn, new logic), the light and the
     equipment as the list, the temperature as the one Verlauf (120). Without a probe the light is the stage (S1).
     A lamp with several channels lists them with their own sliders (maintainer review 31.10.2026). Control, dosing,
     leak sensor, energy, batteries and the aquarium doctor stay in the Studio/HA. */
  if (HH && HH.on() && HH.layout && UI.v3 && UI.v3()) {
    const tOk = !isNaN(parseFloat(states[cfg.temp]?.state)) && String(states[cfg.temp]?.attributes?.device_class || 'temperature') === 'temperature';
    /* Water temperature (26.11.9): hourly means like every other temperature chart (_hpSmooth – this v3 line set the
       chart again without it, a probe stepping 0.2 °C drew a zigzag) and at least 2 °C (3.6 °F) of scale. */
    if (hpOk && tOk) {
      const tc = window._hpChartCfg(cfg.temp, 'Wassertemperatur', '24h', 'c3', 120);
      if (window._hpSmooth) window._hpSmooth(cfg.temp);
      if (tc) tc.y = Object.assign({}, tc.y, { span: /F/i.test(String(states[cfg.temp]?.attributes?.unit_of_measurement || '')) ? 3.6 : 2 });
    }
    const f3 = {
      hero: `[[[
        const c = ${_c};
        const ev = window._casoraAqEval ? window._casoraAqEval(states[c.temp], c.V, states, hass) : { level: 0, reasons: [] };
        // The aquarium light (detail round #37): the head speaks of the lamp – its profile and who runs it – not the tank.
        if (c.lightStage && c.light && states[c.light]) {
          const l = states[c.light], sel = c.hx && c.hx.sel && states[c.hx.sel];
          const nm = (o) => { try { if (hass && hass.formatEntityState) return hass.formatEntityState(sel, o) || o; } catch (x) {} return o; };
          const ctl = window._casoraAqCtl ? window._casoraAqCtl(c, states, hass) : null;
          const parts = l.state === 'unavailable' ? ['Nicht verfügbar'] : [l.state === 'on' ? (sel && sel.state !== 'unavailable' ? 'Profil „' + nm(sel.state) + '“' : 'An') : 'Aus'];
          if (ctl && l.state !== 'unavailable') parts.push(ctl === 'ha' ? 'Home Assistant' : 'Programm der Lampe');
          return window._casoraUI.hero({ value: parts.join(' · '), center: true });
        }
        return window._casoraUI.hero({ value: ev.level ? ev.reasons.join(' · ') : 'Alles in Ordnung', valueTone: ev.level === 2 ? 'bad' : ev.level === 1 ? 'warn' : null, center: true });
      ]]]`,
      stage: `[[[
        const c = ${_c};
        const UI = window._casoraUI, t = states[c.temp], n = parseFloat(t && t.state);
        if (${tOk ? 'true' : 'false'} && !(c.lightStage && c.light && states[c.light])) {
          const ev = window._casoraAqEval ? window._casoraAqEval(t, c.V, states, hass) : { level: 0 };
          const u = (t.attributes && t.attributes.unit_of_measurement) || '°C';
          const fr = (x) => Number(x).toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { maximumFractionDigits: 1 });
          const okN = (x) => x != null && x !== '' && !isNaN(parseFloat(x));
          const rng = okN(c.V.temp_min) && okN(c.V.temp_max) ? fr(c.V.temp_min) + '–' + fr(c.V.temp_max) + ' ' + u : '';
          return UI.stage('status', { tone: ev.level === 2 ? 'bad' : ev.level === 1 ? 'warn' : 'good', icon: 'mdi:thermometer-water',
            text: isNaN(n) ? '–' : n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' ' + u,
            // The Studio's target range stays readable under the temperature (decision 08.10.2026; the v2 head said it).
            facts: rng ? [{ label: 'Soll-Bereich', value: rng }] : [],
            state: isNaN(n) ? 'na' : null });
        }
        const l = c.light && states[c.light];
        if (!l) return '';
        const on = l.state === 'on', a = l.attributes || {};
        return UI.stage('slider', { value: on && a.brightness != null ? Math.round(a.brightness / 2.55) : (on ? 100 : 0), label: 'Helligkeit', icon: 'light',
          state: l.state === 'unavailable' ? 'na' : (on ? null : 'off'),
          moons: c.lightStage && window._casoraAqMoons ? window._casoraAqMoons(c, states, hass) : [],
          svc: { domain: 'light', service: 'turn_on', field: 'brightness_pct', data: on ? null : (c.lightOn || null), target: { entity_id: c.light } } });
      ]]]`,
    };
    if (tOk && hpOk) f3.chart = fields.chart;
    if ((cfg.light && states[cfg.light] && tOk && !cfg.lightStage) || devs.length) f3.list = `[[[
      const c = ${_c};
      const rows = [];
      const l = c.light && states[c.light];
      if (l && ${tOk ? 'true' : 'false'} && !c.lightStage) {
        const on = l.state === 'on', dead = l.state === 'unavailable';
        /* issue 105: switch rows (UI.row.toggle) instead of the word „An“/„Aus“. */
        rows.push(window._casoraUI.row.toggle({ icon: 'mdi:lightbulb', label: 'Beckenlicht', on: on, disabled: dead, reason: 'Nicht verfügbar',
          svc: on ? { domain: 'light', service: 'turn_off', target: { entity_id: c.light } }
                  : { domain: 'light', service: 'turn_on', data: c.lightOn || {}, target: { entity_id: c.light } },
          confirm: on ? 'Ausschalten' : null }));
      }
      c.devs.forEach((d) => {
        const st = states[d.entity], dead = !st || st.state === 'unavailable';
        const on = window._casoraAqTechOn ? window._casoraAqTechOn(st) : st && st.state === 'on';
        rows.push(window._casoraUI.row.toggle({ icon: d.icon || 'mdi:power-plug', iconTone: 'good', offTone: d.alarm ? 'bad' : null, label: d.label,
          on: on, disabled: dead, reason: 'Nicht verfügbar',
          svc: window._casoraAqTechSvc ? window._casoraAqTechSvc(d.entity, on)
            : { domain: 'switch', service: on ? 'turn_off' : 'turn_on', target: { entity_id: d.entity } },
          confirm: on && d.confirm ? 'Ausschalten' : null }));
      });
      return rows.length ? window._casoraUI.group(rows, 'Geräte') : '';
    ]]]`;
    // The lamp's channels (several): a list of their own beside the light row.
    const nCh = cfg.light && states[cfg.light] ? window._casoraAqChannels(cfg.light, { light_channels: cfg.lightChannels }, states, hass).length : 0;
    if (nCh >= 2) f3.chan = `[[[ return window._casoraAqChanSec ? window._casoraAqChanSec(${_c}, states, hass) : ''; ]]]`;
    // The dosing pump (only with one): one row „Dosierung“ → sub page (owner, 03.11.2026). v3 had lost it.
    if (dose.length) f3.dose = `[[[ return window._casoraAqDoseSec ? window._casoraAqDoseSec(${_c}, states) : ''; ]]]`;
    // The aquarium light: „Programm ›“ (Home Assistant / the lamp's program) as a row (owner, 01.11.2026).
    if (cfg.lightStage && cfg.hx && cfg.hx.sw && states[cfg.hx.sw]) f3.prog = `[[[ return window._casoraAqProgRow ? window._casoraAqProgRow(${_c}, states, hass) : ''; ]]]`;
    // Only the light (no probe, no equipment, one channel): the stage alone across the one column.
    const solo = !f3.chart && !f3.list && !f3.chan && !f3.prog && !f3.dose;
    return HH.layout({ entity: cfg.temp, watch: watch, fields: f3, top: solo ? ['hero', 'stage'] : ['hero'], stage: solo ? null : 'stage',
      left: ['chart'], right: ['prog', 'list', 'chan', 'dose'] });
  }
  if (HH && HH.on() && HH.layout) {
    const f2 = { hero: fields.hero, chart: fields.chart, glight: fields.glight, gtech: fields.gtech, gai: fields.gai };
    if (cfg.leak && states[cfg.leak]) f2.gleak = `[[[
      const c = ${_c};
      const ls = states[c.leak] && states[c.leak].state, wet = ls === 'on';
      const off = ls === 'unavailable' || ls === 'unknown';
      return window._casoraUI.group([{ icon: 'mdi:water-alert', iconTone: wet ? 'bad' : off ? 'warn' : 'good', label: 'Lecksensor',
        value: off ? 'Offline' : wet ? 'Wasser erkannt!' : 'Trocken', valueTone: wet ? 'bad' : off ? 'warn' : null,
        entity: c.leak, active: wet }], 'Sicherheit');
    ]]]`;
    /* 1.1.2 (question 8): top left light, control, equipment; right dosing (only with a pump) and
       safety; under „Mehr“ aquarium doctor, energy and batteries. */
    if (fields.glightx) f2.gctl = fields.glightx;
    if (fields.gdose) f2.gdose = fields.gdose;
    delete f2.gai;
    const parts = [];
    if (fields.gai) parts.push(fields.gai.replace(/^\[\[\[|\]\]\]$/g, ''));
    if (fields.genergy) parts.push(fields.genergy.replace(/^\[\[\[|\]\]\]$/g, ''));
    parts.push(`
    const c = ${_c};
    const rows = [];
    [[c.leakBat, 'Akku Lecksensor'], [c.tempBat, 'Akku Temperaturfühler']].forEach((x) => {
      if (!x[0] || !states[x[0]]) return;
      const b = parseFloat(states[x[0]].state);
      const lv = isNaN(b) ? 'unknown' : (window.casoraBattery ? window.casoraBattery.level(b) : (b) <= 10 ? 'crit' : (b) <= 20 ? 'low' : 'ok');
      const tn = (window.casoraBattery ? window.casoraBattery.tone(lv) : null);
      rows.push({ icon: window.casoraBattery ? window.casoraBattery.icon(lv, isNaN(b) ? null : b) : 'mdi:battery-outline', iconTone: tn || 'good', label: x[1],
        value: isNaN(b) ? '—' : Math.round(b) + ' %', valueTone: tn, entity: x[0] });
    });
    return rows.length ? window._casoraAqWrap(window._casoraUI.group(rows, 'Sensoren').replace(/data-casora-mi="/g, 'data-hp-metric="')) : '';`);
    /* Each part runs as its own function; H.more combines them. */
    f2.more = HH.moreCard(watch, 'const __p = [' + parts.map((p) => '(() => {' + p + '\n})()').join(',\n') + '];\n'
      + 'return window._casoraHH ? window._casoraHH.more("aquarium", __p) : "";', cfg.temp);
    return HH.layout({ entity: cfg.temp, watch: watch, fields: f2, top: ['hero', 'chart'],
      left: ['glight', 'gctl', 'gtech'].filter((k) => f2[k]), right: ['gdose', 'gleak', 'more'].filter((k) => f2[k]),
      /* Blueprint v2 (rule 8): „Weitere Einstellungen“ of the tank's main device (light first, else the thermometer). */
      settings: [cfg.light, cfg.temp].filter((x) => x && states[x])[0] || null });
  }
  /* Popup standard (24.09.2026): controls on the left (light, equipment, dosing), info on the right (safety, consumption, AI doctor). */
  const _sp = ((l, r) => window._casoraSplit ? window._casoraSplit('aquarium', l, r) : { left: l, right: r })(
    ['glight', 'glightx', 'gtech', 'gdose'].filter((k) => fields[k] !== undefined), ['gsafe', 'genergy', 'gai'].filter((k) => fields[k] !== undefined));
  const leftKeys = _sp.left, rightKeys = _sp.right;
  const top = {}, topStyle = {}, topAreas = [];
  ['hero', 'chart'].forEach((k) => { if (fields[k] !== undefined) { top[k] = fields[k]; topStyle[k] = fstyle[k]; topAreas.push(k); } });
  if (leftKeys.length) { top.left = { card: makeCol(leftKeys) }; topStyle.left = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }]; }
  if (rightKeys.length) { top.right = { card: makeCol(rightKeys) }; topStyle.right = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }]; }
  const narrow = topAreas.concat(leftKeys.length ? ['left'] : [], rightKeys.length ? ['right'] : []).map((k) => '"' + k + '"').join(' ');
  const wide = topAreas.map((k) => '"' + k + ' ' + k + '"').join(' ') + ' "' + (leftKeys.length ? 'left' : 'right') + ' ' + (rightKeys.length ? 'right' : 'left') + '"';

  return {
    type: 'custom:button-card',
    entity: cfg.temp,
    triggers_update: watch,
    card_mod: { style: wrapperStyle + '\nha-card.disabled { pointer-events: auto !important; }' },
    /* From 761 px (desktop/tablet): two columns; below that (iPhone) everything stacked. */
    extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: ' + wide + ' !important;'
      + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, 20px) !important; } }',
    tap_action: { action: 'none' },
    show_icon: false, show_name: false, show_label: false, show_state: false,
    styles: {
      card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: 'var(--casora-soft-card-top, 6px) 26px 22px 26px' }],
      grid: [{ 'grid-template-areas': narrow }, { 'grid-template-columns': 'minmax(0, 1fr)' },
             { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
      custom_fields: topStyle,
    },
    custom_fields: top,
  };

  };
})();


// ── Haushalt-Popups in Weich (01.10.2026) ──────────────────────────────────
// Shared parts for laundry, dishwasher, printer, robot vacuum, car, e-bike,
// recipe, calendar, airing and floor heating in the Soft design (model: light popup).
// Only active when _casoraSoft() is on – otherwise callers keep their previous HTML.
(function () {
  if (window._casoraHH) return;
  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var FONT = 'var(--primary-font-family, system-ui)';
  var SUB = 'var(--casora-soft-sub, var(--secondary-text-color))';
  var H = window._casoraHH = { esc: esc };
  H.on = function () { return !!(window._casoraSoft && window._casoraSoft()); };
  /* Label in capitals (HELLIGKEIT, LEUCHTEN IM RAUM). */
  H.label = function (text, action) {
    var UI = window._casoraUI;
    return UI && UI.label ? UI.label(text, action) : '';
  };
  /* Chart plate: title as a label; 01-basis later only swaps the text of .hp-ct. */
  H.chart = function (title, plate) {
    return '<div style="' + plate + 'padding:18px 14px 8px;">'
      + '<div class="hp-ct" style="font-family:' + FONT + ';font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);'
      + 'color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));text-align:left;padding:0 6px;">'
      + esc(title) + '</div>'
      + '<div class="hp-chart-slot" style="min-height:150px;margin:8px 0 0;"></div></div>';
  };
  /* Tones of the progress bars (HH.pbar, HH.forecast). The wide history block HH.bar is gone since 1.1.2. */
  var TONE = {
    accent: 'var(--casora-hh-bar-fill, var(--casora-popup-ui-accent, #276B64))',
    good: 'var(--casora-popup-ui-good, #30D158)', warn: 'var(--casora-popup-ui-warn, #FF9F0A)', bad: 'var(--casora-popup-ui-bad, #FF453A)',
  };
  /* 1.1.2 (direction A): slim bar across the full width right under the header – progress
     belongs to the time left in the head. Below it a line like the popup sub lines: „25 %“ on the left,
     „Fertig gegen 22:06 Uhr“ on the right. o = { pct, left, right, tone } */
  H.pbar = function (o) {
    var p = Math.max(0, Math.min(100, Number(o.pct) || 0));
    var c = TONE[o.tone] || o.tone || TONE.accent;
    return '<div class="hh-pbar" style="font-family:' + FONT + ';padding:0 8px;">'
      + '<div class="hh-pbar-track" style="height:6px;border-radius:999px;overflow:hidden;'
      + 'background:var(--casora-hh-bar-track, var(--casora-soft-control-fill, rgba(140,115,90,0.10)));">'
      + '<div class="hh-pbar-fill" style="height:100%;width:' + p.toFixed(1) + '%;border-radius:999px;background:' + esc(c) + ';'
      + 'transition:width .3s cubic-bezier(.36,0,.16,1);"></div></div>'
      + ((o.left || o.right) ? '<div style="display:flex;justify-content:space-between;gap:12px;margin-top:8px;font-size:13px;font-weight:600;'
        + 'color:' + SUB + ';font-variant-numeric:tabular-nums;white-space:nowrap;">'
        + '<span>' + esc(o.left || '') + '</span><span style="overflow:hidden;text-overflow:ellipsis;">' + esc(o.right || '') + '</span></div>' : '')
      + '</div>';
  };
  /* 1.1.2: forecast in one line – two mini bars (icon per bar, percent on the right) under the title. */
  H.forecast = function (label, items) {
    var UI = window._casoraUI;
    var cell = function (it) {
      var p = Math.max(0, Math.min(100, Number(it.pct) || 0));
      return '<div class="hh-fc" style="display:flex;align-items:center;gap:8px;min-width:0;" title="' + esc(it.name) + '">'
        + '<ha-icon icon="' + esc(it.icon) + '" style="--mdc-icon-size:15px;width:15px;height:15px;flex:none;display:flex;color:' + SUB + ';"></ha-icon>'
        + '<div style="flex:1;height:5px;border-radius:999px;overflow:hidden;background:var(--casora-soft-control-fill, rgba(140,115,90,0.10));">'
        + '<div style="height:100%;width:' + p.toFixed(1) + '%;border-radius:999px;background:' + TONE.good + ';"></div></div>'
        + '<span style="font-size:12.5px;font-weight:600;color:' + SUB + ';font-variant-numeric:tabular-nums;flex:none;">' + Math.round(p) + ' %</span></div>';
    };
    return '<div style="font-family:' + FONT + ';text-align:left;">'
      + '<div class="hui-row hui-srow hh-forecast" style="display:flex;align-items:center;gap:12px;min-height:var(--casora-soft-row-h, 58px);box-sizing:border-box;padding:var(--casora-soft-row-pad, 10px 16px 10px 10px);'
      + 'background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));border-radius:var(--casora-popup-row-radius, 24px);">'
      + (UI && UI.icon ? UI.icon('mdi:leaf', 'good') : '')
      + '<div style="flex:1;min-width:0;">'
      + '<div style="font-size:14.5px;font-weight:700;letter-spacing:-0.01em;line-height:1.3;color:var(--casora-popup-tiles-text-primary, #3A322B);'
      + 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(label) + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(' + items.length + ', minmax(0, 1fr));gap:0 18px;margin-top:7px;">'
      + items.map(cell).join('') + '</div></div></div></div>';
  };
  /* 1.1.2: calm sand pill for an action at the end of a column (cancel program), 48 px, icon dimmed.
     Two steps like the rows of UI.group (data-casora-arm → confirm slides in from the right, only there
     the warning colour); casora-core fires data-casora-cf. o = { label, icon, svc, confirm } */
  H.pill = function (o) {
    return '<style>.hh-abort{position:relative;overflow:hidden;--cf-w:96px;display:flex;align-items:center;justify-content:center;gap:8px;'
      + 'min-height:48px;box-sizing:border-box;padding:0 22px;border-radius:999px;cursor:pointer;user-select:none;-webkit-user-select:none;'
      + '-webkit-tap-highlight-color:transparent;font-family:' + FONT + ';font-size:14.5px;font-weight:700;letter-spacing:-0.01em;'
      + 'color:var(--casora-popup-tiles-text-primary, #3A322B);background:var(--casora-soft-row-fill, rgba(140,115,90,0.07));transition:background-color .18s ease;}'
      + '.hh-abort > *{pointer-events:none;}'
      + '.hh-abort .hui-inner{display:flex;align-items:center;justify-content:center;gap:8px;flex:none;transform:translateX(0);transition:transform .36s cubic-bezier(.36,0,.16,1);}'
      + '.hh-abort.armed .hui-inner{transform:translateX(calc((var(--cf-w) + 10px) / -2));}'
      + '.hh-abort .hui-cf{position:absolute;top:5px;bottom:5px;right:5px;width:var(--cf-w);border-radius:999px;display:grid;place-items:center;'
      + 'font-size:14px;font-weight:600;color:var(--casora-popup-ui-on-action, #fff);background:var(--casora-popup-ui-bad, #C8553D);'
      + 'transform:translateX(calc(var(--cf-w) + 16px));transition:transform .36s cubic-bezier(.36,0,.16,1);pointer-events:none;}'
      + '.hh-abort.armed .hui-cf{transform:none;pointer-events:auto;cursor:pointer;}'
      + '@media (hover:hover){.hh-abort:hover{background:var(--casora-soft-row-hover, rgba(140,115,90,0.11));}}'
      + '@media (prefers-reduced-motion:reduce){.hh-abort .hui-inner,.hh-abort .hui-cf{transition:none;}}</style>'
      + '<div class="hui-row hh-abort" role="button" data-casora-arm="">'
      + '<div class="hui-inner">'
      + (o.icon ? '<ha-icon icon="' + esc(o.icon) + '" style="--mdc-icon-size:17px;width:17px;height:17px;display:flex;color:' + SUB + ';"></ha-icon>' : '')
      + '<span>' + esc(o.label) + '</span></div>'
      + '<div class="hui-cf" data-casora-cf="' + esc(JSON.stringify(o.svc)) + '">' + esc(o.confirm || 'Bestätigen') + '</div></div>';
  };
  /* Many segments (start time, suction level): width by text instead of equal width so nothing is clipped. */
  H.dense = function (html, wrap) {
    /* wrap: wrap instead of equal-width columns (robot vacuum: „Saugen & wischen“ was clipped otherwise). */
    /* D-07: rows fill the full width (empty grid columns used to remain on the right), each field
       at least as wide as its text – desktop all in one row, on the phone 3 + 2. */
    /* 01.11.2026: no flex wrap any more – it broke the one track into uneven rows with the chosen pill sticking out of
       it. UI.segments lays many fields out itself (grid of pills from 6, labels on two lines instead of clipped). */
    if (wrap) return '<div class="hh-wrap">' + html + '</div>';
    return '<style>.hh-dense .hui-sg{flex:0 1 auto;min-width:0;padding:0 16px;}</style><div class="hh-dense">' + html + '</div>';
  };
  /* White glass tones (rgba(255,255,255,…)) would be invisible on cream: in the Soft design a dimmed circle. */
  H.tone = function (t) {
    return (H.on() && typeof t === 'string' && /^rgba\(255,\s*255,\s*255,/.test(t) && t !== 'rgba(255,255,255,0.18)')
      ? 'rgba(255,255,255,0.18)' : t;
  };
  /* Picker (_casoraSelRows, class fb-sel): active row bright with a soft shadow like the active segment. */
  H.sel = function (html) {
    return H.on() ? '<style>.hui-row.fb-sel.hui-srow{background:var(--casora-soft-seg-on, #FFFDF9);'
      + 'box-shadow:var(--casora-soft-seg-on-shadow, none);}'
      /* In dark mode the bright surface is bright: text follows the active segment. */
      + '.hui-row.fb-sel.hui-srow .hui-inner div{color:var(--casora-soft-seg-on-ink, inherit) !important;}</style>' + html : html;
  };
  /* Round pill buttons (actions); primary = filled in the accent colour. */
  H.pillCss = '<style>.hh-pills{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;}'
    + '.hh-pill{display:inline-flex;align-items:center;gap:7px;min-height:44px;box-sizing:border-box;padding:0 18px;border-radius:999px;'
    + 'font-family:' + FONT + ';font-size:14px;font-weight:600;white-space:nowrap;cursor:pointer;user-select:none;-webkit-user-select:none;'
    + 'background:var(--casora-soft-control-fill, rgba(140,115,90,0.10));color:var(--casora-popup-tiles-text-primary, #2E2721);'
    + 'transition:background-color .16s ease, filter .16s ease;-webkit-tap-highlight-color:transparent;}'
    /* Blueprint v2 (rule 4, decision 6): the main action is filled in the header tile's colour with dark ink. */
    + '.hh-pill.pri{background:var(--casora-popup-accent, var(--casora-soft-primary, #94603B));color:color-mix(in srgb, var(--casora-popup-action-ink, rgba(46,34,20,.9)) 45%, black);}'
    + '.hh-pill.dis{opacity:.4;cursor:default;}'
    + '@media (hover:hover){.hh-pill:not(.dis):not(.pri):hover{background:var(--casora-soft-row-hover, rgba(140,115,90,0.11));}'
    + '.hh-pill.pri:not(.dis):hover{filter:brightness(1.08);}}'
    + '.hh-pill:not(.dis):active{filter:brightness(.94);}'
    + '@media (max-width: 420px){.hh-pills{gap:6px;}.hh-pill{padding:0 12px;font-size:13.5px;gap:5px;}}</style>';

  // ── Declutter (01.10.2026): slim layout with „Mehr“ ─────────────────
  // Soft only. The device popups (printer, vacuum, dishwasher, laundry, aquarium …)
  // hand over their finished fields (template strings or { card }) and get the
  // layout of the light popup: full-width header, controls on the left, info on the right,
  // „Mehr“ bottom right. Each column and the more section are their own button-cards with
  // triggers_update – the frame itself is only built when opening.
  var WRAP_CSS = [
    ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
    'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
    'ha-card:hover { box-shadow: none !important; }',
    'ha-ripple { display: none !important; }',
    '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
    ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
    'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
    'ha-card { will-change: auto !important; }',
    '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
    'ha-card.disabled { pointer-events: auto !important; }',
  ].join('\n');
  /* Column: fields stacked, gap only between non-empty fields (_casoraColGap). */
  H.col = function (keys, fields, watch, entity, extra) {
    return window._casoraColumn(keys, { entity: entity || undefined, watch: watch || [], gap: 20, extra: extra,
      field: function (k) { return H.own(fields[k]); }, style: function () { return [{ 'justify-self': 'stretch' }, { 'min-width': '0' }]; } });
  };
  /* o = { entity, watch, fields, top: ['hero'], left: [...], right: [...], colExtra } – fehlende Felder fallen weg. */
  // Inner button-cards evaluate their templates themselves (do_not_eval) – like own() in 05-weich-mehr.js:
  // otherwise the outer card rebuilds its children on every attribute change and sections flash empty.
  H.own = function (f) {
    return f && f.card && typeof f.card === 'object' && f.do_not_eval === undefined ? Object.assign({}, f, { do_not_eval: true }) : f;
  };
  /* Popup v3 §7.1: the field holding the one Verlauf – o.history, else a field named „chart“ or „metric“
     (o.history: false keeps it among the lists). */
  H.histKey = function (o, has) {
    if (o.history === false) return null;
    var k = o.history || ['chart', 'metric'].filter(has)[0] || null;
    return k && has(k) && k !== o.stage && (o.top || []).indexOf(k) < 0 ? k : null;
  };
  H.layout = function (o) {
    var o0 = o, f = o.fields, has = function (k) { return f[k] !== undefined && f[k] !== null && f[k] !== ''; };
    var top = (o.top || ['hero']).filter(has), L = (o.left || []).filter(has), R = (o.right || []).filter(has);
    /* Popup v3 (richtlinien §2, §14): o.stage / o.quick name the fields of the stage and the quick choice – both on
       top of the left column, then left, right, settings, more as before. A picture stage (S5, o.stageWide) spans
       both columns. */
    var v3 = [o.stage, o.quick].filter(function (k) { return k && has(k) && top.indexOf(k) < 0; });
    if (v3.length) {
      L = L.filter(function (k) { return v3.indexOf(k) < 0; }); R = R.filter(function (k) { return v3.indexOf(k) < 0; });
      var wideSt = o.stage && v3[0] === o.stage && (o.stageWide || /data-casora-stage=\\?"S5/.test(String(f[o.stage])));
      if (wideSt) { top = top.concat([o.stage]); v3 = v3.slice(1); }
      // §2: left only the stage and its quick choice – every list goes to the right column (review 2, DD-13:
      // „Letzte Durchgänge“, „Programme“ sat under the wheel while the right stayed nearly empty).
      // §7.1 (01.11.2026): the one Verlauf sits under the wheel, the right column holds lists only.
      var hist = wideSt ? null : H.histKey(o, has);
      // o.underStage: fields that stay in the left column under the stage (and its Verlauf), e.g. the printer's
      // camera image with its AI button – the phone then reads stage → camera → lists.
      var under = wideSt ? [] : (o.underStage || []).filter(function (k) { return has(k) && k !== hist && v3.indexOf(k) < 0; });
      if (v3.length) {
        R = L.concat(R).filter(function (k) { return k !== hist && under.indexOf(k) < 0; });
        L = v3.concat(hist ? [hist] : [], under);
      }
      else L = v3.concat(L);
    }
    /* Blueprint v2 (rule 8): o.settings = the device's entity → section „Einstellungen“ with „Weitere
       Einstellungen“ as the last section – right column before „Mehr“, or at the end of the only column. */
    var UIb = window._casoraUI;
    if (o.settings && UIb && UIb.settings && !has('set')) {
      f = Object.assign({}, f, { set: UIb.settings(o.settings, o.settingsRows) });
      var rOnly = R.filter(function (k) { return k !== 'more'; });
      /* o.settingsSide 'left': the columns stay balanced when the right one is the long one (rule 5). */
      if (!rOnly.length || o.settingsSide === 'left') L = L.concat(['set']);
      else R = R.indexOf('more') > -1 ? R.slice(0, R.indexOf('more')).concat(['set'], R.slice(R.indexOf('more'))) : R.concat(['set']);
    }
    if (!L.length && R.length > 1) { L = R.slice(0, 1); R = R.slice(1); }
    /* B-11: if only „Mehr“ is on the right, the popup becomes one column and „Mehr“ is the last row –
       instead of an almost empty right column with „Mehr“ on top. */
    var one = false;
    if (L.length && R.length === 1 && R[0] === 'more') { L = L.concat(R); R = []; one = true; }
    else if (!R.length) one = true;
    /* Column balance (casora-core colBalance, owner 02.11.2026): from the measured heights the right column's first
       sections continue under the stage (rule A), or a short right column joins the left one (rule B, one column). */
    var CB = UIb && UIb.colBalance, bal = null;
    if (!one && CB && !o.noBalance) {
      var items = R.filter(function (k) { return k !== 'more'; });
      bal = { id: CB.id('hh', f, L.join(',') + '|' + items.join(','), o.entity), head: L.slice(), items: items };
      var plan = CB.split(bal.id, items.length);
      bal.k = plan.k; bal.one = plan.one;
      if (plan.one) { L = L.concat(R); R = []; one = true; }
      else if (plan.k) { var mv = items.slice(0, plan.k); L = L.concat(mv); R = R.filter(function (k) { return mv.indexOf(k) < 0; }); }
    }
    /* Even in one column (washer/dryer off) the expanded „Mehr“ spreads over two columns in the wide
       popup – otherwise statistics and consumption ran as rows across the full width. */
    if (one && f.more && f.more.card) {
      f = Object.assign({}, f, { more: { card: Object.assign({}, f.more.card, {
        extra_styles: (f.more.card.extra_styles || '') + MORE_WIDE_CSS }) } });
    }
    /* „Mehr“ under both columns across the full width; expanded, the sections spread
       evenly over two columns instead of stacking everything on the right (request 02.10.2026). */
    var wideMore = !one && R.length > 1 && R[R.length - 1] === 'more';
    if (wideMore) R = R.slice(0, -1);
    var cf = {}, cs = {};
    top.forEach(function (k) {
      /* Templates (live) go into their own card; fixed HTML (chart plate) directly so it is never redrawn. */
      cf[k] = H.own((typeof f[k] === 'string' && f[k].indexOf('[[[') > -1) ? { card: H.col([k], f, o.watch, o.entity) } : f[k]);
      cs[k] = [{ 'justify-self': 'stretch' }, { 'min-width': '0' }];
    });
    /* Popup v3: the chosen quick tile's shadow must not be cut by its field (button-card fields clip). */
    if (o.quick) o = Object.assign({}, o, { colExtra: (o.colExtra || '') + ' #container > #' + o.quick + ' { overflow: visible !important; }' });
    cf.left = H.own({ card: H.col(L, f, o.watch, o.entity, o.colExtra) });
    if (!one) cf.right = H.own({ card: H.col(R, f, o.watch, o.entity, o.colExtra) });
    cs.left = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }, { 'min-width': '0' }];
    if (!one) cs.right = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }, { 'min-width': '0' }];
    if (wideMore) {
      var mc = f.more && f.more.card ? Object.assign({}, f.more.card) : null;
      if (mc) mc.extra_styles = (mc.extra_styles || '') + MORE_WIDE_CSS;
      cf.more = H.own(mc ? { card: mc } : f.more);
      cs.more = [{ 'justify-self': 'stretch' }, { 'min-width': '0' }];
    }
    var keys = top.concat(one ? ['left'] : ['left', 'right']).concat(wideMore ? ['more'] : []);
    var narrow = keys.map(function (k) { return '"' + k + '"'; }).join(' ');
    var wide = top.map(function (k) { return '"' + k + ' ' + k + '"'; }).join(' ') + (one ? ' "left left"' : ' "left right"')
      + (wideMore ? ' "more more"' : '');
    var res = {
      type: 'custom:button-card', entity: o.entity || undefined, triggers_update: [],
      // One column: the frame takes 552 instead of 900 (§2, review 2 DD-12; casora-core reads it).
      casora_cols: one ? 1 : 2,
      card_mod: { style: WRAP_CSS },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: ' + wide + ' !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, 26px) !important; } }'
        /* Rule 12 (symmetry): both columns start at the same height – casora-core aligns the marked pair. */
        + (!one && window._casoraUI && window._casoraUI.colsMark ? window._casoraUI.colsMark('left', 'right') : ''),
      tap_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0 26px 24px 26px' }],
        grid: [{ 'grid-template-areas': narrow }, { 'grid-template-columns': 'minmax(0, 1fr)' },
               { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 22px)' }],
        custom_fields: cs,
      },
      custom_fields: cf,
    };
    if (bal && bal.one) res.casora_bal_one = true;
    if (bal) res.extra_styles += CB.reg(bal.id, { k: bal.k, one: bal.one, head: bal.head, items: bal.items, cols: ['left', 'right'], cfg: res,
      rebuild: function () { return H.layout(o0); } });
    return res;
  };
  /* Wide „Mehr“: expanded two balanced columns (sections do not break).
     Spacing as padding instead of margin (04.10.2026): Safari carried the outer margin of the last
     section on the left over to the top of the right column, the right heading sat 18 px lower. */
  var MORE_WIDE_CSS = '\n@media (min-width: 761px) {'
    /* column-gap with !important: UI.more sets gap:18px (shorthand) and won otherwise – the more columns
       sat 3 px off the columns above. */
    + ' .hui-more.open > .hui-mbd { display: block !important; column-count: 2; column-gap: var(--casora-popup-col-gap, 26px) !important; }'
    + ' .hui-more.open > .hui-mbd > * { break-inside: avoid; -webkit-column-break-inside: avoid; display: block; margin: 0; padding-bottom: 18px; }'
    + ' .hui-more.open > .hui-mbd > style { display: none; margin: 0; } }';
  /* The card of such a page, also the content of a popup of its own (tile „Ladesäulen“, 45-charging.js). */
  H.pageCard = function (watch, code, entity) {
    var col = H.col(['p'], { p: '[[[\n' + code + '\n]]]' }, watch, entity);
    col.card_mod = { style: WRAP_CSS };
    col.styles.card = [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0 26px 24px 26px' }];
    return col;
  };
  /* Blueprint v2 (rule 7): sub page in the same popup (‹ back, label = page before) with one live section;
     code = body (… return html); extra: further popup settings (gear: the settings section of its gear). */
  H.page = function (title, watch, code, entity, extra) {
    if (!window.casoraPopup || !window.casoraPopup.sub) return;
    window.casoraPopup.sub(Object.assign({ title: title, content: H.pageCard(watch, code, entity) }, extra || {}));
  };
  /* More section as its own button-card with triggers_update; code = body (… return html). */
  H.moreCard = function (watch, code, entity) {
    return { card: H.col(['m'], { m: '[[[\n' + code + '\n]]]' }, watch, entity) };
  };
  /* Combine parts (finished HTML) into one „Mehr“; empty parts do not count. */
  var vis = function (p) { return !!String(p || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, '').trim(); };
  H.more = function (id, parts, opts) {
    var UI = window._casoraUI;
    /* Lazy plates (L.slot, data-hw-slot) stay in the tree even when empty – L.paint fills them
       later; empty they are invisible and do not count. */
    parts = (parts || []).filter(function (p) { return p && (vis(p) || String(p).indexOf('data-hw-slot') > -1); });
    var n = parts.filter(vis).length;
    if (!n || !UI || !UI.more) return '';
    return UI.more(id, '<style>.hui-mbd > [data-hw-slot]:empty{display:none;}</style>'
      + parts.map(function (p) { return /^<div data-hw-slot=/.test(p) ? p : '<div>' + p + '</div>'; }).join(''),
      Object.assign({ count: n }, opts || {}));
  };
  /* AI look as a button under a camera image: uses the camera module (_casoraCamAi) –
     data-cam-ai triggers the description, the module fills .cam-ai-inline/.cam-ai-box itself.
     Here the glass colours of its description are only recoloured to the Soft tones. */
  H.aiButton = function (camId, label) {
    var id = esc(camId);
    /* Blueprint v2: AI looks are the shared AI card (✦ title, text, „Neu prüfen“) – the module fills .cam-ai-box. */
    var UIk = window._casoraUI, kcHtml = UIk && UIk.kiCard ? UIk.kiCard({ title: 'KI-Blick', body: '<div class="cam-ai-box" style="display:none;margin-bottom:4px;"></div>',
      btnText: String(label || '').replace(/^KI-Blick:\s*/, '') || 'Prüfen', btnSvc: ' data-cam-ai="' + esc(camId) + '"', primary: true }) : null;
    if (kcHtml) return '<style>.cam-ai-inline .cam-ai-box>div{background:transparent!important;padding:0!important;}'
      + '.cam-ai-inline .cam-ai-box [style*="rgba(255,255,255,0.92)"]{color:var(--casora-popup-tiles-text-primary, #3A322B)!important;}'
      + '.cam-ai-inline .cam-ai-box [style*="rgba(255,255,255,0.5)"],.cam-ai-inline .cam-ai-box [style*="rgba(255,255,255,0.6)"]{color:var(--casora-soft-sub, rgba(58,50,43,0.6))!important;}</style>'
      + '<div class="cam-ai-inline" data-cam="' + esc(camId) + '">' + kcHtml + '</div>';
    return H.pillCss + '<style>'
      + '.cam-ai-inline .cam-ai-box>div{background:var(--casora-soft-row-fill, rgba(140,115,90,0.07))!important;border-radius:var(--casora-popup-row-radius, 24px)!important;padding:14px 16px!important;}'
      + '.cam-ai-inline .cam-ai-box [style*="rgba(255,255,255,0.92)"]{color:var(--casora-popup-tiles-text-primary, #3A322B)!important;}'
      + '.cam-ai-inline .cam-ai-box [style*="rgba(255,255,255,0.5)"],.cam-ai-inline .cam-ai-box [style*="rgba(255,255,255,0.6)"]{color:var(--casora-soft-sub, rgba(58,50,43,0.6))!important;}'
      + '.cam-ai-inline .hh-pill > *{pointer-events:none;}</style>'
      + '<div class="cam-ai-inline" data-cam="' + id + '" style="font-family:' + FONT + ';display:flex;flex-direction:column;gap:12px;text-align:left;">'
      + '<div class="hh-pills" style="justify-content:flex-start;"><div class="hh-pill" data-cam-ai="' + id + '">'
      + '<ha-icon icon="mdi:creation" style="--mdc-icon-size:18px;width:18px;height:18px;display:flex;color:var(--casora-popup-ui-action, #276B64);"></ha-icon>'
      + '<span>' + esc(label) + '</span></div></div>'
      + '<div class="cam-ai-box" style="display:none;"></div></div>';
  };
  /* Rows that switch the chart in the standard design (data-hp-metric) open the HA dialog
     in the slim layout without a chart; pure chart keys (hwd7: …) do nothing. */
  H.mi = function (html) {
    return String(html || '').replace(/data-hp-metric="hwd\d+:[^"]*"/g, '').replace(/data-hp-metric="/g, 'data-casora-mi="');
  };
})();


// ── Washer / dryer (casora_laundry) ─────────────────────────────────
// Sources (03.10.2026): first the manufacturer's official integration (Home Connect,
// Miele, SmartThings, LG ThinQ, Whirlpool …), else WashData (ha_washdata), else only the
// smart plug – window.casoraLaundryFind in 00-finder.js. Tile status and popup
// live here (update-safe); the templates only call window._casoraLaundry.tile() /
// .popup(). Loaded via WS: consumption today/week/month (recorder statistics),
// last cycles + maintenance (WashData).
(function () {
  if (window._casoraLaundry) return;
  var L = window._casoraLaundry = { data: {}, busy: {} };

  // [text, tone, active, kind] – kind: off | idle | delay | run | pause | attn | done | clean | error
  var STATE = {
    /* WashData */
    off: ['Aus', null, false, 'off'], idle: ['Bereit', 'good', false, 'idle'], starting: ['Startet', 'accent', true, 'run'],
    running: ['Läuft', 'accent', true, 'run'], paused: ['Pausiert', 'warn', true, 'pause'], user_paused: ['Pausiert', 'warn', true, 'pause'],
    ending: ['Endet gleich', 'accent', true, 'run'], finished: ['Fertig', 'good', false, 'done'], anti_wrinkle: ['Knitterschutz', 'accent', true, 'run'],
    delay_wait: ['Startet später', 'accent', true, 'delay'], interrupted: ['Unterbrochen', 'bad', false, 'error'],
    force_stopped: ['Beendet', null, false, 'done'], rinse: ['Spülen', 'accent', true, 'run'],
    /* "clean": cycle done, laundry still in the machine (until the door opens or „Ausgeräumt“). */
    clean: ['Fertig', 'good', false, 'clean'],
    unknown: ['Unbekannt', null, false, 'off'], unavailable: ['Nicht verfügbar', 'bad', false, 'error'],
    /* Home Connect (dishwasher too) */
    inactive: ['Aus', null, false, 'off'], ready: ['Bereit', 'good', false, 'idle'], delayedstart: ['Startet später', 'accent', true, 'delay'],
    run: ['Läuft', 'accent', true, 'run'], pause: ['Pausiert', 'warn', true, 'pause'], actionrequired: ['Eingriff nötig', 'bad', true, 'attn'],
    error: ['Fehler', 'bad', false, 'error'], aborting: ['Wird abgebrochen', 'bad', true, 'run'],
    /* Miele */
    on: ['An', null, false, 'idle'], programmed: ['Programm gewählt', null, false, 'idle'], waiting_to_start: ['Startet später', 'accent', true, 'delay'],
    in_use: ['Läuft', 'accent', true, 'run'], program_ended: ['Fertig', 'good', false, 'done'], failure: ['Störung', 'bad', false, 'error'],
    program_interrupted: ['Unterbrochen', 'bad', false, 'error'], rinse_hold: ['Spülstopp', 'warn', true, 'pause'],
    service: ['Wartung nötig', 'warn', false, 'error'], not_connected: ['Nicht verbunden', 'bad', false, 'error'],
    /* SmartThings (Maschinenzustand) */
    stop: ['Bereit', null, false, 'idle'],
    /* Whirlpool */
    standby: ['Bereit', null, false, 'idle'], setting: ['Bereit', null, false, 'idle'], system_initialize: ['Startet', 'accent', true, 'run'],
    running_maincycle: ['Läuft', 'accent', true, 'run'], running_postcycle: ['Endet gleich', 'accent', true, 'run'],
    cycle_filling: ['Läuft', 'accent', true, 'run'], cycle_rinsing: ['Läuft', 'accent', true, 'run'], cycle_sensing: ['Läuft', 'accent', true, 'run'],
    cycle_soaking: ['Läuft', 'accent', true, 'run'], cycle_spinning: ['Läuft', 'accent', true, 'run'], cycle_washing: ['Läuft', 'accent', true, 'run'],
    complete: ['Fertig', 'good', false, 'done'], delay_countdown: ['Startet später', 'accent', true, 'delay'], smart_delay: ['Startet später', 'accent', true, 'delay'],
    delay_paused: ['Pausiert', 'warn', true, 'pause'], power_failure: ['Stromausfall', 'bad', false, 'error'], hard_stop_or_error: ['Fehler', 'bad', false, 'error'],
    /* LG ThinQ */
    power_off: ['Aus', null, false, 'off'], initial: ['Bereit', null, false, 'idle'], detecting: ['Läuft', 'accent', true, 'run'],
    rinsing: ['Läuft', 'accent', true, 'run'], spinning: ['Läuft', 'accent', true, 'run'], drying: ['Läuft', 'accent', true, 'run'],
    cooling: ['Läuft', 'accent', true, 'run'], cool_down: ['Läuft', 'accent', true, 'run'], soaking: ['Läuft', 'accent', true, 'run'],
    refreshing: ['Läuft', 'accent', true, 'run'], wrinkle_care: ['Knitterschutz', 'accent', true, 'run'], end: ['Fertig', 'good', false, 'done'],
    done: ['Fertig', 'good', false, 'done'], reservation: ['Startet später', 'accent', true, 'delay'],
  };
  /* WashData phases (phase catalogue, English) and common manufacturer values */
  var PHASE = {
    'pre-wash': 'Vorwäsche', prewash: 'Vorwäsche', 'pre-rinse': 'Vorspülen', wash: 'Waschen', rinse: 'Spülen', spin: 'Schleudern',
    soak: 'Einweichen', 'anti-crease': 'Knitterschutz', 'anti-wrinkle': 'Knitterschutz', drying: 'Trocknen', dry: 'Trocknen',
    'cool-down': 'Abkühlen', cooldown: 'Abkühlen', 'heat-up': 'Aufheizen', heating: 'Aufheizen', heat: 'Aufheizen', drain: 'Abpumpen',
    'drain-&-switch': 'Abpumpen', 'sensor-check': 'Prüfung', sanitize: 'Hygiene',
  };
  /* No program/phase, only the device state (WashData fills the phase with it otherwise). */
  var NOPROG = { off: 1, none: 1, unknown: 1, unavailable: 1, 'detecting...': 1, detecting: 1, starting: 1, running: 1, idle: 1,
    paused: 1, user_paused: 1, ending: 1, finished: 1, clean: 1, auto_detect: 1 };
  var MAINT = {
    descale: ['Entkalken', 'mdi:water-opacity'], filter_clean: ['Filter reinigen', 'mdi:air-filter'],
    drum_clean: ['Trommelreinigung', 'mdi:washing-machine'], bearing_service: ['Lagerwartung', 'mdi:cog-outline'],
    other: ['Sonstige Wartung', 'mdi:wrench-outline'],
    /* WashData 0.5.8: own kinds for dishwasher and dryer */
    salt: ['Salz nachfüllen', 'mdi:shaker-outline'], rinse_aid: ['Klarspüler nachfüllen', 'mdi:water-plus-outline'],
    lint_filter: ['Flusensieb reinigen', 'mdi:air-filter'], condenser_clean: ['Kondensator reinigen', 'mdi:hvac'],
  };
  /* Dryer: only filter/condenser (descaling, drum cleaning do not exist there) */
  var DRYER_MAINT = { filter_clean: 1, lint_filter: 1, condenser_clean: 1, other: 1 };
  /* Own maintenance tasks (WashData 0.5.8): ID starts with custom_ */
  var isCustom = function (k) { return /^custom_/.test(String(k || '')); };
  /* Tumble: "finished" and the dryer's "anti_crease" mean the laundry is still inside until „Ausgeräumt“ (its unload
     button); only for Tumble's status sensor (other sources' "finished" is just done). */
  var TUMBLE_STATE = { finished: ['Fertig', 'good', false, 'clean'], anti_crease: ['Knitterschutz', 'good', false, 'clean'] };
  /* Source of a state entity through the shared finder, cached per registry snapshot (tiles ask often). */
  var SRC = { reg: null, map: {} };
  var srcOf = function (id) {
    var h = HASS(), LF = window.casoraLaundryFind;
    if (!h || !LF || !id) return null;
    if (SRC.reg !== h.entities) SRC = { reg: h.entities, map: {} };
    if (!(id in SRC.map)) SRC.map[id] = LF.forEntity(h, id) || null;
    return SRC.map[id];
  };
  var isTumble = function (id) { var c = srcOf(id); return !!(c && c.source === 'tumble'); };
  /* Stall in the middle of a cycle (WashData 0.5.8: paused + cycle_anomaly stalled, e.g. imbalance) */
  var STALLED = ['Angehalten', 'warn', true, 'pause'];
  var DIM = 'rgba(255,255,255,0.18)';

  var esc = window.casoraEsc || function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (states, e) {
    if (!e || !states[e]) return null;
    var n = parseFloat(states[e].state);
    return isNaN(n) ? null : n;
  };
  var str = function (states, e) {
    var s = e && states[e] && states[e].state;
    return !s || s === 'unknown' || s === 'unavailable' || s === 'none' || s === 'off' ? null : s;
  };
  var f = function (n, d) { return n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var kwh = function (n) { return f(n, n < 10 ? 2 : 1) + ' kWh'; };
  /* Home Assistant's currency (CHF, USD …), else euro. */
  var eur = function (n) {
    var ha = document.querySelector('home-assistant'), cur = (ha && ha.hass && ha.hass.config && ha.hass.config.currency) || 'EUR';
    try { return n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { style: 'currency', currency: cur }); }
    catch (e) { return n.toLocaleString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { style: 'currency', currency: 'EUR' }); }
  };
  var dur = function (min) {
    min = Math.max(0, Math.round(min));
    var h = Math.floor(min / 60), m = min % 60;
    return h ? h + ' Std.' + (m ? ' ' + m + ' Min.' : '') : m + ' Min.';
  };
  var clock = function (d) { return window.casoraClockAt(d); };
  var day = function (d) {
    var diff = Math.round((window.casoraDayStart(Date.now()) - window.casoraDayStart(d)) / 86400000);
    if (diff === 0) return 'Heute';
    if (diff === 1) return 'Gestern';
    return d.toLocaleDateString((window.casoraLocale ? window.casoraLocale() : 'de-DE'), { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: window.casoraTimeZone() });
  };
  var ago = function (d) { return window.casoraAgo(d.getTime() || Date.now()); };   // an unreadable time reads „gerade eben“
  var HASS = function () { var h = document.querySelector('home-assistant'); return (h && h.hass) || null; };
  /* State text as HA translates it (programs and phases of the manufacturer integrations). */
  var fmt = function (states, e) {
    var st = e && states[e];
    if (!st || NOPROG[String(st.state).toLowerCase()]) return null;
    var h = HASS();
    try { if (h && typeof h.formatEntityState === 'function') return h.formatEntityState(st); } catch (x) { /* raw */ }
    return st.state;
  };
  /* Minutes from a duration (s/min/h) or a point in time (until then, with past: since then). */
  var mins = function (states, e, past) {
    var st = e && states[e];
    if (!st) return null;
    var a = st.attributes || {};
    if (a.device_class === 'timestamp' || /^\d{4}-\d\d-\d\dT/.test(String(st.state))) {
      var t = Date.parse(st.state);
      if (isNaN(t)) return null;
      return (past ? Date.now() - t : t - Date.now()) / 60000;
    }
    var n = parseFloat(st.state);
    if (isNaN(n)) return null;
    var u = a.unit_of_measurement;
    return u === 's' ? n / 60 : u === 'h' ? n * 60 : u === 'd' ? n * 1440 : n;
  };
  /* Energy of a cycle (WashData stores Wh, older entries kWh). */
  var kwhOf = function (x) { return x ? (x.energy_wh != null ? x.energy_wh / 1000 : Number(x.energy_kwh) || 0) : 0; };
  var phaseName = function (s) {
    if (!s || NOPROG[String(s).toLowerCase()]) return null;
    var k = String(s).toLowerCase().replace(/\s+/g, '-');
    return PHASE[k] || s;
  };
  var progName = function (s) { return s === 'auto_detect' ? 'Automatisch erkennen' : s; };
  var ok = function (states, e) { return !!(e && states[e] && states[e].state !== 'unavailable'); };
  var btn = function (e) { return { domain: 'button', service: 'press', target: { entity_id: e } }; };

  /* "Laundry still inside" as the dashboard wants it (Studio, laundry_inside → window._casoraLaundryInside):
     null = until unloaded; 0 = never, a plain "Done"; minutes = a plain "Done" once the state is that old. */
  L.inside = function (s, st) {
    if (!s || s[3] !== 'clean') return s;
    var m = window._casoraLaundryInside;
    if (m == null) return s;
    var since = st && Date.parse(st.last_changed);
    if (m > 0 && !(isFinite(since) && Date.now() - since >= m * 60000)) return s;
    return [s[0], s[1], false, 'done'];
  };
  /* Machine state: [text, tone, active, kind]. Plug only: power > 5 W = running. */
  L.state = function (states, id) {
    var st = states[id];
    // Home Connect Alt (HACS) reports the Home Connect key: BSH.Common.EnumType.OperationState.Run → run.
    var raw = String((st && st.state) || 'unknown').toLowerCase().replace(/^bsh\.common\.enumtype\.operationstate\./, '');
    var a = (st && st.attributes) || {};
    if (st && raw !== 'unavailable' && /^sensor\./.test(id) && a.device_class === 'power') {
      var w = parseFloat(st.state);
      return !isNaN(w) && w > 5 ? STATE.running : STATE.idle;
    }
    if (st && /^switch\./.test(id) && raw !== 'unavailable') return raw === 'on' ? STATE.on : STATE.off;
    if (raw === 'paused' && a.cycle_anomaly === 'stalled') return STALLED;
    if (TUMBLE_STATE[raw] && isTumble(id)) return L.inside(TUMBLE_STATE[raw], st);
    if (STATE[raw]) return L.inside(STATE[raw], st);
    var h = HASS(), txt = raw;
    try { if (st && h && typeof h.formatEntityState === 'function') txt = h.formatEntityState(st); } catch (x) { /* raw */ }
    return [txt, null, false, 'other'];
  };

  /* All entities: fixed card variables before the finder (casoraLaundryFind), plug via companionPlug. */
  L.resolve = function (entity, V, states, hass) {
    V = V || {};
    var reg = (hass && hass.entities) || {};
    var st = V.appliance_state || (entity && entity.entity_id);
    var LF = window.casoraLaundryFind;
    var src = (LF && hass && st) ? LF.forEntity(hass, st) : null;
    var F = (src && src.f) || {};
    var devOf = function (eid) { return reg[eid] && reg[eid].device_id; };
    /* Reading on the plug device by unit (W, V, A, kWh) or the switch's suffix. */
    var onDev = function (eid, re, dom, unit) {
      var dev = devOf(eid);
      if (!dev) return null;
      var hit = null;
      Object.keys(reg).forEach(function (k) {
        var e = reg[k];
        if (hit || e.device_id !== dev || !states[e.entity_id]) return;
        if (dom && e.entity_id.indexOf(dom + '.') !== 0) return;
        if (e.platform === 'powercalc') return;          // estimated values, not the measurement
        if (re && !re.test(e.entity_id)) return;
        if (unit && (states[e.entity_id].attributes || {}).unit_of_measurement !== unit) return;
        hit = e.entity_id;
      });
      return hit;
    };
    var CD = window.casoraDevice;
    var plugF = (!V.plug_entity && CD && st && !(src && src.source === 'plug')) ? (CD.companionPlug(hass, st) || {}) : {};
    var plug = V.plug_entity || F.plug || plugF.switch || null;
    var dryer = V.device_type ? V.device_type === 'dryer' : !!(src && src.role === 'dryer');
    return {
      st: st, name: V.room_name || 'Gerät', dryer: dryer,
      source: src ? src.source : null, official: !!(src && src.rank === 0),
      entry: V.washdata_entry || (src && src.entry) || null,
      price: window.casoraPriceKwh ? window.casoraPriceKwh() : null,
      color: V.chart_color || '#00C3D0',
      program: F.program || null, phase: F.phase || null,
      remaining: V.appliance_remaining || F.remaining || null, progress: V.appliance_progress || F.progress || null,
      elapsed: F.elapsed || null, total: F.total || null, count: F.count || null, running: F.running || null,
      select: F.select || null, pause: F.pause || null, resume: F.resume || null, force: F.force || null,
      stop: F.stop || null, unload: F.unload || null, door: F.door || null, suggest: F.suggest || null,
      /* Care and programmes (owner 04.11.2026): WashData's maintenance-due sensor and per-programme counters,
         Home Connect's i-Dos refill events, Miele's TwinDos levels. */
      maintdue: F.maintdue || null, profiles: F.profiles || [], idos1: F.idos1 || null, idos2: F.idos2 || null,
      twin1: F.twin1 || null, twin2: F.twin2 || null,
      /* Tumble: care tasks [task, sensor, button], the last cycle's sensors, its own energy total (only the cycles). */
      tcare: F.tcare || [], lastEnd: F.lastEnd || null, lastDur: F.lastDur || null, lastKwh: F.lastKwh || null, note: F.note || null,
      tenergy: src && src.source === 'tumble' ? F.energy || null : null,
      plug: plug,
      power: (plug && onDev(plug, null, 'sensor', 'W')) || plugF.power || F.power || null,
      volt: plug ? (onDev(plug, null, 'sensor', 'V') || plugF.voltage || null) : null,
      amp: plug ? (onDev(plug, null, 'sensor', 'A') || plugF.current || null) : null,
      energy: (plug && onDev(plug, null, 'sensor', 'kWh')) || plugF.energy || F.energy || null,
      lock: plug ? onDev(plug, /_kindersicherung$/, 'switch') : null,
    };
  };
  L.watch = function (c) {
    return [c.st, c.program, c.phase, c.remaining, c.progress, c.elapsed, c.total, c.count, c.running, c.select,
      c.pause, c.resume, c.force, c.stop, c.unload, c.door, c.suggest, c.plug, c.power, c.volt, c.amp, c.energy, c.lock,
      c.maintdue, c.idos1, c.idos2, c.twin1, c.twin2, c.lastEnd, c.lastDur, c.lastKwh, c.tenergy, c.note].concat(c.profiles || [])
      .concat((c.tcare || []).map(function (x) { return x[1]; }))
      .filter(Boolean);
  };

  /* Values several plates need */
  var progOf = function (c, states) {
    var p = fmt(states, c.program);
    if (p) return p;
    var g = ((states[c.st] || {}).attributes || {}).current_program_guess;
    return g && !NOPROG[String(g).toLowerCase()] ? g : null;
  };
  var phaseOf = function (c, states) {
    if (!c.phase) return null;
    return c.source === 'washdata' ? phaseName(str(states, c.phase)) : fmt(states, c.phase);
  };
  var remOf = function (c, states) { var r = mins(states, c.remaining); return r != null && r > 0.5 ? r : null; };
  var elOf = function (c, states) { var e = mins(states, c.elapsed, true); return e != null && e > 0 ? e : null; };
  var pctOf = function (c, states) {
    var p = num(states, c.progress);
    if (p != null) return Math.max(0, Math.min(100, p));
    var r = remOf(c, states), e = elOf(c, states);
    if (r != null && e != null && r + e > 0) return e / (r + e) * 100;
    /* No run time (LG ThinQ washers and dryers have no "running" sensor, issue 162): the cycle's total time and
       what is left of it. More left than the total (time was added): no percent. */
    var t = e == null && r != null ? mins(states, c.total) : null;
    return t != null && t > 0 && r <= t ? (t - r) / t * 100 : null;
  };
  var doorOpen = function (c, states) {
    var d = c.door && states[c.door];
    return !!(d && (d.state === 'on' || d.state === 'open'));
  };
  /* Cycles that count: longer than 10 minutes. */
  var realCycles = function (d) { return (d.cycles || []).filter(function (x) { return x && x.duration > 600; }); };

  /* ── Loading (statistics + WashData), at most every 2 minutes ── */
  var find = function (root, sel) {
    var out = [];
    (function walk(n) {
      if (!n || !n.querySelectorAll) return;
      n.querySelectorAll(sel).forEach(function (x) { out.push(x); });
      n.querySelectorAll('*').forEach(function (x) { if (x.shadowRoot) walk(x.shadowRoot); });
    })(root);
    return out;
  };
  L.fetch = function (c, hass, force) {
    if (!c || !hass || typeof hass.callWS !== 'function') return;
    var d = L.data[c.st] || (L.data[c.st] = {});
    if (L.busy[c.st]) return;
    if (!force && d.ts && Date.now() - d.ts < 120000) return;
    L.busy[c.st] = true;
    d.ts = Date.now();
    var jobs = [];
    if (c.energy) {
      ['day', 'week', 'month'].forEach(function (p) {
        jobs.push(hass.callWS({ type: 'recorder/statistic_during_period', statistic_id: c.energy,
          calendar: { period: p }, types: ['change'] })
          .then(function (r) { d[p] = r && r.change != null ? r.change : null; }).catch(function () {}));
      });
    }
    /* Tumble keeps no cycle list for others: its counters are total_increasing sensors, so the recorder's long-term
       statistics give this month's cycles and energy. */
    if (c.source === 'tumble') {
      [['tCycles', c.count], ['tKwh', c.tenergy]].forEach(function (x) {
        if (!x[1]) return;
        jobs.push(hass.callWS({ type: 'recorder/statistic_during_period', statistic_id: x[1], calendar: { period: 'month' }, types: ['change'] })
          .then(function (r) { d[x[0]] = r && r.change != null ? r.change : null; }).catch(function () {}));
      });
    }
    if (c.entry) {
      jobs.push(hass.callWS({ type: 'ha_washdata/get_device_cycles', entry_id: c.entry, limit: 50 })
        .then(function (r) { d.cycles = (r && r.cycles) || []; d.total = r && r.total; }).catch(function () {}));
      jobs.push(hass.callWS({ type: 'ha_washdata/get_maintenance_log', entry_id: c.entry })
        .then(function (r) { d.maint = r || null; }).catch(function () {}));
    }
    Promise.all(jobs).then(function () {
      L.busy[c.st] = false;
      d.ready = true;
      L.paint(c);
    });
  };
  /* Redraw lazy plates in the open popup (without waiting for a hass update). */
  L.paint = function (c) {
    var ha = document.querySelector('home-assistant');
    var states = (ha && ha.hass && ha.hass.states) || {};
    find(ha && ha.shadowRoot ? ha.shadowRoot : document, '[data-hw-slot]').forEach(function (el) {
      if (el.getAttribute('data-hw-key') !== c.st) return;
      el.innerHTML = (window.casoraTr || function (x) { return x; })(L.inner(el.getAttribute('data-hw-slot'), c, states));
    });
  };
  var slot = function (kind, c, states) {
    return '<div data-hw-slot="' + esc(kind) + '" data-hw-key="' + esc(c.st) + '">' + L.inner(kind, c, states) + '</div>';
  };

  /* Taps: chart rows (data-hp-metric) and „Erledigt“ for maintenance (two steps). */
  L.wrap = function (html) {
    return '<style>.hui-row.hp-sel{background:var(--casora-popup-row-hover, rgba(255,255,255,0.08));}'
      // Hit area 44 on the phone (the word with its padding is 36): an invisible ::before above and below (§12).
      + '.hw-done{position:relative;display:inline-block;pointer-events:auto;cursor:pointer;padding:8px 10px;margin:-8px -10px;white-space:nowrap;'
      + 'font-size:16px;font-weight:500;color:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));}'
      + '.hw-done::before{content:"";position:absolute;inset:-4px 0;}'
      + '.hw-done.armed{color:#fff;background:var(--casora-popup-ui-action, var(--casora-color-teal, #00C3D0));border-radius:11px;}'
      + '</style>'
      + '<div ontouchstart="window._hpPlantTap&&window._hpPlantTap(event,\'s\');window._casoraLaundry.tap(event,\'s\')"'
      + ' ontouchend="window._hpPlantTap&&window._hpPlantTap(event,\'t\');window._casoraLaundry.tap(event,\'t\')"'
      + ' onclick="window._hpPlantTap&&window._hpPlantTap(event,\'c\');window._casoraLaundry.tap(event,\'c\')">'
      + html + '</div>';
  };
  L.tap = function (ev, kind) {
    if (kind === 's') { var t0 = ev.touches && ev.touches[0]; L._ty = t0 ? t0.clientY : 0; L._tx = t0 ? t0.clientX : 0; return; }
    if (kind === 't') {
      var t = ev.changedTouches && ev.changedTouches[0];
      if (t && (Math.abs(t.clientY - (L._ty || 0)) > 10 || Math.abs(t.clientX - (L._tx || 0)) > 10)) return;
      L._t = Date.now();
    } else if (Date.now() - (L._t || 0) < 700) return;
    var p = (ev.composedPath && ev.composedPath()) || [ev.target];
    var b = null;
    for (var i = 0; i < p.length; i++) { if (p[i] && p[i].dataset && (p[i].dataset.hwMaint || p[i].dataset.hwPress)) { b = p[i]; break; } }
    if (!b) return;
    ev.stopPropagation(); if (ev.cancelable) ev.preventDefault();
    window._casoraSuppressDismiss = Date.now() + 600;
    if (!b.classList.contains('armed')) {
      b.classList.add('armed');
      b.textContent = 'Zurücksetzen';   // same words as vacuum and coffee (owner 04.11.2026)
      clearTimeout(b._hwT);
      b._hwT = setTimeout(function () { b.classList.remove('armed'); b.textContent = 'Erledigt'; }, 4000);
      return;
    }
    clearTimeout(b._hwT);
    var hass = HASS();
    if (!hass) return;
    b.textContent = '…';
    if (b.dataset.hwPress) {
      /* Tumble: its own „done“ button counts the task from now (the sensor and the due flag follow by themselves). */
      var pr = b.dataset.hwPress.split('|');
      hass.callService('button', 'press', { entity_id: pr[0] })
        .catch(function (e) { console.error('casora laundry maintenance', e); b.textContent = 'Fehler'; });
      return;
    }
    var parts = b.dataset.hwMaint.split('|');
    hass.callWS({ type: 'ha_washdata/add_maintenance_event', entry_id: parts[0], event_type: parts[1] })
      .then(function () {
        var c = L._cfg[parts[2]];
        if (c) L.fetch(c, hass, true);
      })
      .catch(function (e) { console.error('casora laundry maintenance', e); b.textContent = 'Fehler'; });
  };
  L._cfg = {};

  /* Programs from the cycles (WashData): how often, how long, how much power. */
  var programs = function (d) {
    var by = {};
    realCycles(d).forEach(function (x) {
      if (!x.profile_name || x.status === 'interrupted') return;
      var p = by[x.profile_name] || (by[x.profile_name] = { name: x.profile_name, n: 0, dur: 0, e: 0, en: 0, last: 0 });
      p.n++; p.dur += x.duration || 0;
      var e = kwhOf(x);
      if (e > 0) { p.e += e; p.en++; }
      p.last = Math.max(p.last, Date.parse(x.start_time) || 0);
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n || b.last - a.last; });
  };

  /* Care rows from get_maintenance_log: [{ id, label, icon, due, bar, sub }].
     WashData 0.5.8 returns status (built-in and own tasks, interval in cycles and/or
     days, 0 = off); 0.5.7 only reminders/cycles_since (cycles). */
  var maintRows = function (ml, dryer) {
    if (!ml) return [];
    var due = ml.due || [];
    if (Array.isArray(ml.status)) {
      var ids = ml.status.map(function (r) { return r && r.id; });
      return ml.status.filter(function (r) { return r && (r.custom || isCustom(r.id) || MAINT[r.id]); }).map(function (r) {
        var own = !!(r.custom || isCustom(r.id));
        var ci = Number(r.cycles_interval) || 0, di = Number(r.days_interval) || 0;
        var cs = Number(r.cycles_since) || 0, ds = r.days_since == null ? null : Math.floor(Number(r.days_since) || 0);
        var useD = di > 0 && ds != null;
        var isDue = due.indexOf(r.id) !== -1 || (ci > 0 && cs >= ci) || (useD && ds >= di);
        var bar = Math.max(ci > 0 ? cs / ci : 0, useD ? ds / di : 0);
        var lbl = own ? (r.name || 'Eigene Aufgabe')
          : r.id === 'filter_clean' && dryer && ids.indexOf('condenser_clean') === -1 ? 'Filter & Kondensator reinigen' : MAINT[r.id][0];
        var sub;
        if (isDue) {
          sub = 'Fällig · ' + (ci > 0 && useD ? cs + ' Durchgänge, ' + ds + ' Tage seit dem letzten Mal'
            : useD && !(ci > 0 && cs >= ci) ? ds + ' Tage seit dem letzten Mal' : cs + ' Durchgänge seit dem letzten Mal');
        } else if (ci > 0 && useD) sub = 'In ' + (ci - cs) + ' Durchgängen oder ' + (di - ds) + ' Tagen fällig';
        else if (useD) sub = 'In ' + (di - ds) + ' Tagen fällig';
        else if (ci > 0) sub = 'In ' + (ci - cs) + ' Durchgängen fällig';
        else sub = null;
        return { id: r.id, label: lbl, icon: own ? 'mdi:wrench-outline' : MAINT[r.id][1], due: isDue, bar: Math.min(1, bar), sub: sub };
      });
    }
    var rem2 = ml.reminders || {};
    var since2 = ml.cycles_since || {};
    return Object.keys(rem2).filter(function (k) { return rem2[k] > 0 && MAINT[k] && (!dryer || DRYER_MAINT[k]); }).map(function (k) {
      var every = rem2[k], done = since2[k] || 0;
      var isDue = due.indexOf(k) !== -1 || done >= every;
      return { id: k, label: k === 'filter_clean' && dryer && !rem2.condenser_clean ? 'Filter & Kondensator reinigen' : MAINT[k][0],
        icon: MAINT[k][1], due: isDue, bar: Math.min(1, done / every),
        sub: isDue ? 'Fällig · ' + done + ' Durchgänge seit dem letzten Mal' : 'In ' + (every - done) + ' Durchgängen fällig' };
    });
  };

  /* Due tasks of WashData's „Maintenance due“ binary sensor (0.5.9: due_tasks [{ id, name, cycles_since, cycles_interval,
     days_since, days_interval }]) – the care rows while the maintenance log (WS) is not loaded or not allowed. */
  var dueSensorRows = function (states, e, dryer) {
    var a = (e && states[e] && states[e].state !== 'unavailable' && states[e].attributes) || {};
    var list = Array.isArray(a.due_tasks) ? a.due_tasks.filter(function (t) { return t && t.id; }) : [];
    if (!list.length) return [];
    return maintRows({ due: list.map(function (t) { return t.id; }), status: list.map(function (t) {
      return { id: t.id, custom: isCustom(t.id) || !MAINT[t.id], name: t.name, cycles_interval: t.cycles_interval,
        days_interval: t.days_interval, cycles_since: t.cycles_since, days_since: t.days_since };
    }) }, dryer);
  };
  /* Care of the maker integrations: Home Connect's i-Dos refill events (present = nearly empty; the machine itself
     confirms the refill), Miele's TwinDos levels in percent. */
  var makerCare = function (c, states) {
    var out = [];
    [[c.idos1, 'i-Dos 1', 'idos1'], [c.idos2, 'i-Dos 2', 'idos2']].forEach(function (x) {
      var st = x[0] && states[x[0]];
      if (!st || st.state === 'unavailable' || st.state === 'unknown') return;
      var low = st.state === 'present';
      out.push({ id: x[2], label: x[1], icon: 'mdi:bottle-tonic-outline', due: low, bar: null,
        sub: low ? 'Waschmittel nachfüllen' : null, value: low ? 'Fast leer' : 'Ausreichend' });
    });
    [[c.twin1, 'TwinDos 1', 'twin1'], [c.twin2, 'TwinDos 2', 'twin2']].forEach(function (x) {
      var n = num(states, x[0]);
      if (n == null) return;
      var low = n <= 10;
      out.push({ id: x[2], label: x[1], icon: 'mdi:bottle-tonic-outline', due: low, bar: Math.max(0, Math.min(1, n / 100)),
        sub: low ? 'Bald nachfüllen' : null, value: Math.round(n) + ' %' });
    });
    return out;
  };
  /* Tumble's care tasks: per task the sensor „cycles since“ (attributes every_cycles, every_days, last_done, due) and
     its button „done“ (tb). Days only when it was done once (Tumble does not publish when counting began). */
  var tumbleRows = function (c, states) {
    var status = [], due = [];
    (c.tcare || []).forEach(function (x) {
      var st = x[1] && states[x[1]];
      var n = st ? parseFloat(st.state) : NaN;
      if (!st || isNaN(n) || !MAINT[x[0]]) return;
      var a = st.attributes || {};
      var done = a.last_done ? Date.parse(a.last_done) : NaN;
      status.push({ id: x[0], cycles_interval: a.every_cycles, days_interval: a.every_days, cycles_since: n,
        days_since: isNaN(done) ? null : Math.max(0, (Date.now() - done) / 86400000) });
      if (a.due === true) due.push(x[0]);
    });
    var btns = {};
    (c.tcare || []).forEach(function (x) { btns[x[0]] = x[2]; });
    return status.length ? maintRows({ due: due, status: status }, c.dryer).map(function (r) {
      return Object.assign({ tb: ok(states, btns[r.id]) ? btns[r.id] : null }, r);
    }) : [];
  };
  L._tumbleRows = tumbleRows;
  /* All care rows of the device: WashData's tasks (from the log, else the due sensor; wd = can be marked done) and the
     maker's; due ones first, then the nearest. */
  L.careRows = function (c, states, d) {
    d = d || {};
    var wd = (d.maint ? maintRows(d.maint, c.dryer) : dueSensorRows(states, c.maintdue, c.dryer))
      .map(function (r) { return Object.assign({ wd: true }, r); });
    var all = wd.concat(tumbleRows(c, states), makerCare(c, states));
    var due = all.filter(function (r) { return r.due; });
    var rest = all.filter(function (r) { return !r.due; }).sort(function (a, b) { return (b.bar || 0) - (a.bar || 0); });
    return due.concat(rest);
  };
  /* Programmes from WashData's per-programme counters (profile_cycle_count: count, average_length_min,
     average_consumption_kwh). The profile's name is no attribute: the longest programme option in the sensor's name. */
  L.profileList = function (c, states) {
    var names = [];
    [c.select, c.program].forEach(function (e) {
      (((e && states[e] && states[e].attributes) || {}).options || []).forEach(function (o) {
        if (o && !NOPROG[String(o).toLowerCase()] && names.indexOf(o) < 0) names.push(o);
      });
    });
    names.sort(function (a, b) { return String(b).length - String(a).length; });
    return (c.profiles || []).map(function (e) {
      var st = states[e];
      var n = st ? parseFloat(st.state) : NaN;
      if (!(n > 0)) return null;
      var a = st.attributes || {}, fn = String(a.friendly_name || '').toLowerCase();
      var name = names.filter(function (o) { return fn.indexOf(String(o).toLowerCase()) > -1; })[0];
      return name ? { name: name, n: Math.round(n), min: Number(a.average_length_min) || 0, kwh: Number(a.average_consumption_kwh) || 0 } : null;
    }).filter(Boolean).sort(function (a, b) { return b.n - a.n; });
  };
  /* WashData's panel with this device (deep link ?device=<entry_id>, WashData issue 428). */
  var wdPanel = function (c) { return c.entry ? '/ha-washdata?device=' + encodeURIComponent(c.entry) : null; };

  /* ── Plate contents ── */
  L.inner = function (kind, c, states) {
    var UI = window._casoraUI;
    if (!UI) return '';
    var SF = !!(window._casoraHH && window._casoraHH.on());
    var d = L.data[c.st] || {};
    var s = L.state(states, c.st);
    var active = c.print && window._casoraPrint ? window._casoraPrint.state(c, states)[2] : s[2];
    var raw = String((states[c.st] || {}).state || '').toLowerCase();
    var stObj = states[c.st] || {};
    var mIcon = c.dryer ? 'mdi:tumble-dryer' : 'mdi:washing-machine';

    /* Device data (manufacturer, model, integration, the device's other entities) the same way as the other device
       popups: „Weitere Einstellungen“ opens Casora's device page (issue #77). */
    if (kind === 'devset') {
      return c.st && states[c.st] ? UI.settings(c.st) : '';
    }

    if (kind === 'hero' || kind === 'stage' || kind === 'status3') {
      var at = stObj.attributes || {};
      var prog = progOf(c, states);
      var ph = phaseOf(c, states);
      var rem = remOf(c, states);
      var sub = [], value = s[0], unit = null, tone = s[1];
      if (active) {
        if (rem != null) {
          var h = Math.floor(rem / 60), m = Math.round(rem % 60);
          if (m === 60) { h++; m = 0; }
          value = h ? h + ':' + (m < 10 ? '0' : '') + m : String(m);   // display-zone: duration, time left
          unit = h ? 'Std. übrig' : 'Min. übrig';
          sub.push(s[0]);
        }
        if (prog) sub.push(prog);
        if (ph && ph !== s[0] && ph !== prog) sub.push(ph);
        if (at.cycle_anomaly === 'overrun') { sub.push('dauert länger als üblich'); tone = 'warn'; }
        if (s === STALLED) { sub.push('steht still, evtl. Unwucht'); tone = 'warn'; }
      } else if (s[3] === 'clean') {
        /* „Wäsche ist noch drin“ sits below with „Ausgeräumt“ – here only since when. */
        if (stObj.last_changed) sub.push('seit ' + clock(new Date(stObj.last_changed)) + ' Uhr');
        tone = 'good';
      } else {
        var last = realCycles(d)[0];
        if (s[3] === 'done' && stObj.last_changed) sub.push(SF ? ago(new Date(stObj.last_changed)) : 'seit ' + clock(new Date(stObj.last_changed)) + ' Uhr');
        else if (last && last.end_time) sub.push('Zuletzt ' + ago(new Date(last.end_time)));
        tone = s[3] === 'done' ? 'good' : s[1] === 'bad' ? 'bad' : null;
      }
      if (doorOpen(c, states)) sub.push('Tür offen');
      /* Popup v3 status line: Casora's word for the state (in its tone), not HA's – a stalled drum is „Angehalten“,
         HA only says „Pausiert“ (r92, WashData 0.5.8). */
      if (kind === 'status3') return UI.hero({ value: s[0], valueTone: tone === 'warn' || tone === 'bad' ? tone : null, center: true });
      /* Popup v3 (richtlinien §4 S4): time left (or the state) as the value, the hero's words under it, the progress
         bar, then program · % · end time from the former bar under the header. */
      if (kind === 'stage') {
        var pctS = active ? pctOf(c, states) : null;
        var remS = active ? remOf(c, states) : null;
        /* The dial's program block holds three lines: a long programme name takes two (owner 04.11.2026: „Baumwolle
           schranktrocken 58 %…“ was cut on the phone), so the percent moves to the word under the time. The head already
           says „Läuft“: with a phase the word is phase · percent. */
        // „Fertig um HH:MM“ (one short line; „Fertig gegen HH:MM Uhr“ wrapped at 393 px and was clamped).
        var progS = [prog, remS != null ? 'Fertig um ' + clock(new Date(Date.now() + remS * 60000)) : null].filter(Boolean);
        var wordS = sub.filter(function (x) { return x !== prog; });
        if (s[3] === 'run' && rem != null && ph && wordS.indexOf(ph) > -1) wordS = wordS.filter(function (x) { return x !== s[0]; });
        if (pctS != null) wordS.push(Math.round(pctS) + ' %');
        return UI.stage('progress', { value: value, unit: unit || '', word: wordS.join(' · ') || null,
          progress: pctS != null ? pctS / 100 : null, program: active ? progS.join(' · ') || null : null,
          state: raw === 'unavailable' || raw === 'unknown' || !states[c.st] ? 'na' : !active ? 'off' : null });
      }
      return UI.hero({ value: value, unit: unit, sub: sub.join(' · ') || null, subTone: tone, center: true });
    }

    /* Soft 1.1.2 (direction A): progress as a slim bar under the header. */
    if (kind === 'pbar') {
      if (!active || !SF) return '';
      var pctB = pctOf(c, states);
      if (pctB == null) return '';
      var remB = remOf(c, states);
      return window._casoraHH.pbar({ pct: pctB, left: Math.round(pctB) + ' %',
        right: remB != null ? 'Fertig gegen ' + clock(new Date(Date.now() + remB * 60000)) + ' Uhr' : '' });
    }
    /* Soft 1.1.2: „Programm abbrechen“ as a calm pill at the end of the column (manufacturer integration). */
    if (kind === 'abort') {
      if (!active || !SF || !c.official || !ok(states, c.stop)) return '';
      return window._casoraHH.pill({ label: 'Programm abbrechen', icon: 'mdi:stop', svc: btn(c.stop), confirm: 'Abbrechen' });
    }

    /* Running cycle: progress, program, phase, run time (with usual duration).
       Soft: progress is at the bar, program and phase in the header – here only the rest. */
    if (kind === 'run' || kind === 'prog') {
      if (!active) return '';
      var rows = [];
      var pct = pctOf(c, states);
      var remM = remOf(c, states);
      var el = elOf(c, states);
      var tot = c.source === 'washdata' ? mins(states, c.total) : null;
      var pr = progOf(c, states);
      var phn = phaseOf(c, states);
      var endTxt = remM != null ? 'Fertig gegen ' + clock(new Date(Date.now() + remM * 60000)) + ' Uhr' : null;
      if (pct == null && remM != null) rows.push({ icon: 'mdi:timer-sand', iconTone: 'accent', label: 'Restzeit', sub: endTxt, value: dur(remM) });
      /* Tumble: the user's note on the cycle is its programme line (only when there is one, in every layout). */
      var noteR = c.source === 'tumble' ? str(states, c.note) : null;
      if (noteR) rows.push({ icon: mIcon, iconTone: 'accent', label: 'Programm', value: noteR });
      else if (!SF) rows.push({ icon: mIcon, iconTone: 'accent', label: 'Programm',
        value: pr || (c.source === 'washdata' ? 'Wird erkannt …' : '—') });
      if (phn && !SF) rows.push({ icon: c.dryer ? 'mdi:weather-windy' : 'mdi:water-sync', iconTone: 'accent', label: 'Phase', value: phn });
      if (el != null) rows.push({ icon: 'mdi:timer-outline', iconTone: 'accent', label: 'Läuft seit',
        sub: tot != null && tot > 0 ? 'Üblich sind ' + dur(tot) : null, value: dur(el) });
      /* Soft/v3 (the plug's readings are gone there): power now and this cycle's projected energy (WashData progress
         attributes projected_energy_kwh / projected_cost). */
      var pwR = SF ? num(states, c.power) : null;
      /* Below 1 W (soaking, a pause) the row says nothing (owner 04.11.2026). */
      if (pwR != null && pwR >= 1) rows.push({ icon: 'mdi:flash', iconTone: 'accent', label: 'Leistung', value: f(pwR, pwR < 10 ? 1 : 0) + ' W' });
      var prA = (c.progress && states[c.progress] && states[c.progress].attributes) || {};
      var peR = Number(prA.projected_energy_kwh);
      if (SF && peR > 0) {
        var pcR = prA.projected_cost != null && !isNaN(Number(prA.projected_cost)) ? Number(prA.projected_cost) : c.price != null ? peR * c.price : null;
        rows.push({ icon: 'mdi:lightning-bolt-outline', iconTone: 'accent', label: 'Verbrauch',
          sub: ['Voraussichtlich', pcR != null ? eur(pcR) : null].filter(Boolean).join(' · '), value: kwh(peR) });
      }
      if (pct != null && !SF) {
        rows.unshift({ icon: 'mdi:progress-clock', iconTone: 'accent', label: 'Fortschritt', sub: endTxt,
          value: Math.round(pct) + ' %', bar: pct / 100, barTone: 'accent' });
      }
      return rows.length ? UI.group(rows, 'Durchgang') : '';
    }

    /* Program unknown while running: let WashData ask which one it is. */
    if (kind === 'pick') {
      var sel = c.select && states[c.select];
      if (!active || !sel || progOf(c, states)) return '';
      var opts = ((sel.attributes || {}).options || []);
      if (opts.length < 2) return '';
      return (window._casoraHH ? window._casoraHH.sel : String)(window._casoraSelRows(UI.group(opts.map(function (o) {
        var on = sel.state === o;
        return { icon: o === 'auto_detect' ? 'mdi:auto-fix' : 'mdi:tshirt-crew-outline', iconTone: on ? 'accent' : DIM,
          label: progName(o),
          svc: on ? null : { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.select } } };
      }), 'Welches Programm läuft?'), progName(sel.state)));
    }

    /* Controls: the manufacturer integration pauses or cancels the machine; WashData only the detection. */
    if (kind === 'act') {
      var rowsA = [];
      var paused = s[3] === 'pause';
      if (c.official) {
        if (active && !paused && ok(states, c.pause)) rowsA.push({ icon: 'mdi:pause', iconTone: 'warn', label: 'Pausieren', svc: btn(c.pause) });
        if (paused && ok(states, c.resume)) rowsA.push({ icon: 'mdi:play', iconTone: 'good', label: 'Fortsetzen', svc: btn(c.resume) });
        /* Soft: cancel is the pill at the end of the column (abort). */
        if (active && !SF && ok(states, c.stop)) rowsA.push({ icon: 'mdi:stop', iconTone: 'bad', label: 'Programm abbrechen', svc: btn(c.stop), confirm: 'Abbrechen' });
      } else if (raw === 'user_paused' && ok(states, c.resume)) {
        rowsA.push({ icon: 'mdi:play', iconTone: 'good', label: 'Erkennung fortsetzen', sub: 'Die Erkennung ist angehalten', svc: btn(c.resume) });
      }
      return rowsA.length ? UI.group(rowsA) : '';
    }

    /* Done, but the laundry is still inside (WashData "clean"): a tap says it is out. */
    if (kind === 'unload') {
      if (s[3] !== 'clean') return '';
      var since = stObj.last_changed ? 'Wartet seit ' + dur((Date.now() - Date.parse(stObj.last_changed)) / 60000) : null;
      var canUnload = ok(states, c.unload);
      return UI.group([{ icon: 'mdi:basket-outline', iconTone: 'warn', label: c.dryer ? 'Wäsche ist noch im Trockner' : 'Wäsche ist noch drin',
        sub: canUnload ? since : [since, 'Wird beim Öffnen der Tür erkannt'].filter(Boolean),
        action: canUnload ? 'Ausgeräumt' : null, svc: canUnload ? btn(c.unload) : null }]);
    }

    /* Last cycle (just finished): program, duration, power and cost. */
    if (kind === 'last' && c.source === 'tumble') {
      /* Tumble: end, duration and energy of the last cycle from its sensors (no programme). */
      if (active) return '';
      var tEnd = c.lastEnd && states[c.lastEnd] ? Date.parse(states[c.lastEnd].state) : NaN;
      var tDur = num(states, c.lastDur), tKwh = num(states, c.lastKwh);
      if (isNaN(tEnd) && tDur == null) return '';
      /* The note of the cycle just done, as long as Tumble keeps it (30 min after the end). */
      var noteL = str(states, c.note);
      var rowsTL = (noteL ? [{ icon: 'mdi:tshirt-crew-outline', iconTone: DIM, label: 'Programm', value: noteL }] : []).concat([{ icon: mIcon, iconTone: DIM, label: 'Fertig',
        sub: isNaN(tEnd) ? null : day(new Date(tEnd)) + ', ' + clock(new Date(tEnd)) + ' Uhr', value: tDur != null ? dur(tDur) : null }]);
      if (tKwh != null && tKwh > 0) rowsTL.push({ icon: 'mdi:lightning-bolt-outline', iconTone: DIM, label: 'Verbrauch',
        sub: c.price != null ? eur(tKwh * c.price) : null, value: kwh(tKwh) });
      return UI.group(rowsTL, 'Letzter Durchgang');
    }
    if (kind === 'last') {
      if (active || (s[3] !== 'clean' && s[3] !== 'done')) return '';
      var lc = realCycles(d)[0];
      if (!lc) return '';
      var e1 = kwhOf(lc), t1 = new Date(lc.start_time);
      var rowsL = [{ icon: mIcon, iconTone: DIM, label: lc.profile_name || 'Programm nicht erkannt',
        sub: day(t1) + ', ' + clock(t1) + ' Uhr', value: dur((lc.duration || 0) / 60) }];
      if (e1 > 0) rowsL.push({ icon: 'mdi:lightning-bolt-outline', iconTone: DIM, label: 'Verbrauch', sub: c.price != null ? eur(e1 * c.price) : null, value: kwh(e1) });
      return UI.group(rowsL, 'Letzter Durchgang');
    }

    /* Manufacturer integration without a running program: chosen program and door. */
    if (kind === 'dev') {
      if (!c.official) return '';
      var rowsD = [];
      if (!active) {
        var chosen = fmt(states, c.select) || progOf(c, states);
        if (chosen) rowsD.push({ icon: mIcon, iconTone: DIM, label: 'Programm', sub: 'An der Maschine gewählt', value: chosen });
      }
      /* unknown like unavailable: no row instead of „Geschlossen“ */
      if (c.door && states[c.door] && states[c.door].state !== 'unavailable' && states[c.door].state !== 'unknown') {
        var dop = doorOpen(c, states);
        rowsD.push({ icon: dop ? 'mdi:door-open' : 'mdi:door-closed', iconTone: dop ? 'warn' : DIM, label: 'Tür',
          value: dop ? 'Geöffnet' : 'Geschlossen', valueTone: dop ? 'warn' : null });
      }
      return rowsD.length ? UI.group(rowsD, 'Gerät') : '';
    }

    /* More: detection (WashData) and set the program. */
    if (kind === 'ctrl') {
      var out = '';
      var pausedW = raw === 'paused' || raw === 'user_paused';
      var rowsC = [];
      if (!c.official) {
        if (active && !pausedW && ok(states, c.pause)) rowsC.push({ icon: 'mdi:pause', iconTone: 'warn', label: 'Erkennung anhalten',
          sub: 'Wenn die Maschine kurz unterbrochen wird', svc: btn(c.pause) });
        if (pausedW && raw !== 'user_paused' && ok(states, c.resume)) rowsC.push({ icon: 'mdi:play', iconTone: 'good', label: 'Erkennung fortsetzen', svc: btn(c.resume) });
        if (active && ok(states, c.force)) rowsC.push({ icon: 'mdi:flag-checkered', iconTone: 'bad', label: 'Als beendet markieren',
          sub: 'Falls das Ende nicht erkannt wird', svc: btn(c.force), confirm: 'Beenden' });
      }
      if (rowsC.length) out += UI.group(rowsC, 'Erkennung');
      var sel2 = c.select && states[c.select];
      /* If an unknown program runs, the list is already on top (pick). */
      if (sel2 && c.source === 'washdata' && !(active && !progOf(c, states))) {
        var opts2 = (sel2.attributes && sel2.attributes.options) || [];
        if (opts2.length > 1) {
          if (out) out += '<div style="height:18px"></div>';
          out += (window._casoraHH ? window._casoraHH.sel : String)(window._casoraSelRows(UI.group(opts2.map(function (o) {
            var on = sel2.state === o;
            return { icon: o === 'auto_detect' ? 'mdi:auto-fix' : 'mdi:tshirt-crew-outline', iconTone: on ? 'accent' : DIM,
              label: progName(o),
              svc: on ? null : { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.select } } };
          }), active ? 'Programm festlegen' : 'Nächstes Programm'), progName(sel2.state)));
        }
      }
      return out;
    }

    /* WashData has learned settings that improve detection (details in WashData). */
    if (kind === 'tips') {
      var n = num(states, c.suggest);
      if (!n || n < 1) return '';
      return UI.group([{ icon: 'mdi:lightbulb-on-outline', iconTone: 'accent', label: 'Erkennung verbessern',
        sub: (n === 1 ? '1 Einstellung' : Math.round(n) + ' Einstellungen') + ' empfohlen, in WashData übernehmen', entity: c.suggest }]);
    }

    if (kind === 'plug') {
      var rowsP = [];
      var sw = c.plug && states[c.plug];
      if (sw) {
        var on = sw.state === 'on';
        var dead = sw.state === 'unavailable';
        /* issue 105: switch rows (UI.row.toggle) instead of the word „An“/„Aus“. */
        rowsP.push(UI.row.toggle({ icon: 'mdi:power-plug', iconTone: 'good', offTone: DIM, label: 'Strom', on: on, disabled: dead,
          reason: 'Steckdose nicht erreichbar',
          sub: on && active ? (c.print ? 'Druck läuft gerade' : 'Maschine läuft gerade') : null,
          svc: { domain: 'switch', service: on ? 'turn_off' : 'turn_on', target: { entity_id: c.plug } },
          confirm: on ? (active ? 'Trotzdem aus' : 'Ausschalten') : null }));
      }
      /* Soft (declutter): only the switches (power, button lock), no readings – except the printer's power now
         (issue 130: the plug is the printer's only power meter). */
      var pw = SF && !c.print ? null : num(states, c.power), v = SF ? null : num(states, c.volt), a = SF ? null : num(states, c.amp);
      if (pw != null) rowsP.push({ icon: 'mdi:flash', iconTone: pw > 5 ? 'good' : DIM, label: 'Leistung',
        value: f(pw, pw < 10 ? 1 : 0) + ' W', entity: c.power });
      if (v != null) rowsP.push({ icon: 'mdi:sine-wave', iconTone: DIM, label: 'Spannung', value: f(v, 0) + ' V', entity: c.volt });
      if (a != null) rowsP.push({ icon: 'mdi:current-ac', iconTone: DIM, label: 'Stromstärke', value: f(a, 2) + ' A', entity: c.amp });
      var lk = c.lock && states[c.lock];
      if (lk && lk.state !== 'unavailable') rowsP.push(UI.row.toggle({ icon: 'mdi:lock-outline', offTone: DIM, on: lk.state === 'on',
        label: 'Tastensperre', sub: 'Taste an der Steckdose',
        svc: { domain: 'switch', service: lk.state === 'on' ? 'turn_off' : 'turn_on', target: { entity_id: c.lock } } }));
      if (SF) return rowsP.length ? UI.group(rowsP, 'Steckdose') : '';
      return rowsP.length ? L.wrap(UI.group(rowsP, 'Steckdose').replace(/data-casora-mi="/g, 'data-hp-metric="')) : '';
    }

    if (kind === 'energy') {
      /* Laundry without a meter: nothing (dishwasher, printer, vacuum still show „—“). */
      if (!c.energy && !c.dish && !c.print && !c.vac) return '';
      var rowsE = [];
      /* Soft (declutter): without chart switching and without meter reading. */
      var row = function (lbl, icon, val, key) {
        rowsE.push({ icon: icon, iconTone: 'good', label: lbl, sub: val != null && c.price != null ? eur(val * c.price) : null,
          value: val != null ? kwh(val) : (d.ready ? '—' : '…'), entity: SF ? null : key });
      };
      row('Heute', 'mdi:calendar-today', d.day, 'hwd7:' + c.energy);
      row('Diese Woche', 'mdi:calendar-week', d.week, 'hwd7:' + c.energy);
      row('Dieser Monat', 'mdi:calendar-month-outline', d.month, 'hwd30:' + c.energy);
      var tot2 = SF ? null : num(states, c.energy);
      if (tot2 != null) rowsE.push({ icon: 'mdi:counter', iconTone: DIM, label: 'Zählerstand', value: kwh(tot2) });
      if (SF) return UI.group(rowsE, 'Verbrauch');
      return L.wrap(UI.group(rowsE, 'Verbrauch').replace(/data-casora-mi="/g, 'data-hp-metric="'));
    }

    if (kind === 'stats') {
      var cy = realCycles(d);
      var rowsS = [];
      var cnt = num(states, c.count);
      if (cnt != null) rowsS.push({ icon: 'mdi:counter', iconTone: 'accent', label: 'Durchgänge insgesamt', value: String(Math.round(cnt)) });
      if (cy.length) {
        var withE = cy.filter(function (x) { return kwhOf(x) > 0; });
        var eAvg = withE.length ? withE.reduce(function (t, x) { return t + kwhOf(x); }, 0) / withE.length : 0;
        var dAvg = cy.reduce(function (t, x) { return t + (x.duration || 0); }, 0) / cy.length / 60;
        if (eAvg > 0) rowsS.push({ icon: 'mdi:lightning-bolt-outline', iconTone: 'accent', label: 'Ø pro Durchgang', sub: c.price != null ? eur(eAvg * c.price) : null, value: kwh(eAvg) });
        rowsS.push({ icon: 'mdi:timer-sand', iconTone: 'accent', label: 'Ø Dauer', value: dur(dAvg) });
        var since30 = Date.now() - 30 * 86400000;
        var n30 = cy.filter(function (x) { return new Date(x.start_time).getTime() > since30; }).length;
        rowsS.push({ icon: 'mdi:calendar-range', iconTone: 'accent', label: 'Letzte 30 Tage', value: n30 + (n30 === 1 ? ' Durchgang' : ' Durchgänge') });
      }
      return rowsS.length ? UI.group(rowsS, 'Statistik') : '';
    }

    /* Your programs: how often, how long and how much power (from the learned cycles). */
    if (kind === 'progs') {
      /* WashData's per-programme counters count every run (also before the stored history); the stored cycles are
         the fallback, e.g. while no programme has a counter yet. */
      var ps = L.profileList(c, states).slice(0, SF ? 4 : 6);
      if (ps.length) return UI.group(ps.map(function (p) {
        return { icon: 'mdi:tshirt-crew-outline', iconTone: DIM, label: p.name,
          sub: p.min > 0 ? 'Ø ' + dur(p.min) + (p.kwh > 0 ? ' · ' + kwh(p.kwh) : '') : null, value: p.n + '×' };
      }), 'Programme');
      var pl = programs(d).slice(0, SF ? 4 : 6);
      if (!pl.length) return '';
      return UI.group(pl.map(function (p) {
        var avgE = p.en ? p.e / p.en : 0;
        return { icon: 'mdi:tshirt-crew-outline', iconTone: DIM, label: p.name,
          sub: 'Ø ' + dur(p.dur / p.n / 60) + (avgE > 0 ? ' · ' + kwh(avgE) : ''),
          value: p.n + '×' };
      }), 'Programme');
    }

    if (kind === 'cycles') {
      var list = realCycles(d).slice(0, SF ? 3 : 5);
      if (!list.length) return d.ready || !c.entry ? '' : UI.group([{ icon: 'mdi:history', iconTone: DIM, label: 'Wird geladen …' }], 'Letzte Durchgänge');
      return UI.group(list.map(function (x) {
        var t = new Date(x.start_time);
        var e = kwhOf(x);
        var guess = !x.profile_name && x.match_ranking_top5 && x.match_ranking_top5[0] && x.match_ranking_top5[0].name;
        var bad = x.status === 'interrupted';
        return { icon: mIcon, iconTone: bad ? 'warn' : DIM,
          label: x.profile_name || (guess ? guess + ' ?' : 'Programm nicht erkannt'),
          sub: day(t) + ', ' + clock(t) + ' · ' + (bad ? 'Unterbrochen' : dur((x.duration || 0) / 60)),
          value: e > 0 ? kwh(e) : null };
      }), 'Letzte Durchgänge');
    }

    /* Popup v3 „Pflege“ (owner 04.11.2026): what is due as rows („Erledigt“ for WashData's tasks, two steps, see L.tap),
       the rest behind one row with a sub page that names the next care; care_all is that sub page. */
    if (kind === 'care' || kind === 'care_all') {
      var cr = L.careRows(c, states, d);
      if (!cr.length) {
        var md = c.maintdue && states[c.maintdue];
        return kind === 'care' && md && md.state === 'off'
          ? UI.group([{ icon: 'mdi:check-circle-outline', iconTone: 'good', label: 'Alles erledigt' }], 'Pflege') : '';
      }
      L._cfg[c.st] = c;
      var listK = kind === 'care_all' ? cr : cr.filter(function (r) { return r.due; });
      var doneK = function (r) { return !!(r.due && ((r.wd && c.entry) || r.tb)); };
      var rowsK = listK.map(function (r) {
        return { icon: r.icon, iconTone: r.due ? 'warn' : DIM, label: r.label, sub: r.sub,
          bar: r.bar != null ? r.bar : null, barTone: r.due ? 'warn' : 'good',
          value: doneK(r) ? 'HWMAINT' + r.id + 'X' : (r.value || null), valueTone: r.due && !doneK(r) && r.value ? 'warn' : null };
      });
      if (kind === 'care') {
        var restK = cr.filter(function (r) { return !r.due; });
        if (restK.length) {
          rowsK.push({ icon: rowsK.length ? 'mdi:wrench-outline' : 'mdi:check-circle-outline', iconTone: rowsK.length ? DIM : 'good',
            label: rowsK.length ? 'Weitere Pflege' : 'Alles erledigt',
            sub: [restK[0].label, restK[0].sub || restK[0].value].filter(Boolean).join(' · '), page: 'laundry-care|' + c.st });
        }
      }
      var htmlK = UI.group(rowsK, 'Pflege');
      listK.forEach(function (r) {
        if (doneK(r)) htmlK = htmlK.replace('HWMAINT' + r.id + 'X', '<span class="hw-done" '
          + (r.tb ? 'data-hw-press="' + esc(r.tb + '|' + c.st) : 'data-hw-maint="' + esc(c.entry + '|' + r.id + '|' + c.st)) + '">Erledigt</span>');
      });
      return L.wrap(htmlK);
    }

    /* Popup v3 „Statistik“: cycles in total, this month, Ø per cycle, energy in total. */
    if (kind === 'stats3' && c.source === 'tumble') {
      /* Tumble: its counters (cycles, energy of all cycles) and their change this month from the recorder statistics.
         No average duration: Tumble publishes only the last one. */
      var rowsT3 = [];
      var nT3 = num(states, c.count), eT = num(states, c.tenergy);
      if (nT3 != null) rowsT3.push({ icon: 'mdi:counter', iconTone: 'accent', label: 'Durchgänge insgesamt', value: String(Math.round(nT3)) });
      if (d.tCycles != null || d.tKwh != null) {
        var nM = d.tCycles != null ? Math.max(0, Math.round(d.tCycles)) : null;
        var eMT = d.tKwh != null && d.tKwh > 0 ? [kwh(d.tKwh), c.price != null ? eur(d.tKwh * c.price) : null].filter(Boolean) : [];
        rowsT3.push({ icon: 'mdi:calendar-month-outline', iconTone: 'accent', label: 'Dieser Monat',
          sub: nM != null ? eMT.join(' · ') || null : eMT[1] || null,
          value: nM != null ? (nM === 1 ? '1 Durchgang' : nM + ' Durchgänge') : eMT[0] || null });
      }
      if (nT3 > 0 && eT != null && eT > 0) {
        var eA = eT / nT3;
        rowsT3.push({ icon: 'mdi:timer-sand', iconTone: 'accent', label: 'Ø pro Durchgang', sub: c.price != null ? eur(eA * c.price) : null, value: kwh(eA) });
        rowsT3.push({ icon: 'mdi:lightning-bolt-outline', iconTone: 'accent', label: 'Verbrauch insgesamt',
          sub: c.price != null ? eur(eT * c.price) : null, value: kwh(eT) });
      }
      return rowsT3.length ? UI.group(rowsT3, 'Statistik') : '';
    }
    if (kind === 'stats3') {
      var cy3 = realCycles(d), rows3 = [];
      var cnt3 = num(states, c.count);
      if (cnt3 != null) rows3.push({ icon: 'mdi:counter', iconTone: 'accent', label: 'Durchgänge insgesamt', value: String(Math.round(cnt3)) });
      var now3 = Date.now(), m0 = window.casoraHomeDayStart(now3, undefined, 1 - window.casoraHomeWall(now3).day);
      var inM = cy3.filter(function (x) { return (Date.parse(x.start_time) || 0) >= m0; });
      var eM = d.month != null ? d.month : inM.length ? inM.reduce(function (t, x) { return t + kwhOf(x); }, 0) : null;
      var eTxt = eM != null && eM > 0 ? [kwh(eM), c.price != null ? eur(eM * c.price) : null].filter(Boolean) : [];
      if (cy3.length) rows3.push({ icon: 'mdi:calendar-month-outline', iconTone: 'accent', label: 'Dieser Monat',
        sub: eTxt.join(' · ') || null, value: inM.length === 1 ? '1 Durchgang' : inM.length + ' Durchgänge' });
      else if (eTxt.length) rows3.push({ icon: 'mdi:calendar-month-outline', iconTone: 'accent', label: 'Dieser Monat', sub: eTxt[1] || null, value: eTxt[0] });
      if (cy3.length) {
        var wE3 = cy3.filter(function (x) { return kwhOf(x) > 0; });
        var eA3 = wE3.length ? wE3.reduce(function (t, x) { return t + kwhOf(x); }, 0) / wE3.length : 0;
        var dA3 = cy3.reduce(function (t, x) { return t + (x.duration || 0); }, 0) / cy3.length / 60;
        rows3.push({ icon: 'mdi:timer-sand', iconTone: 'accent', label: 'Ø pro Durchgang',
          sub: [eA3 > 0 ? dur(dA3) : null, eA3 > 0 && c.price != null ? eur(eA3 * c.price) : null].filter(Boolean).join(' · ') || null,
          value: eA3 > 0 ? kwh(eA3) : dur(dA3) });
      }
      var eT3 = num(states, c.energy);
      if (eT3 != null && eT3 > 0) rows3.push({ icon: 'mdi:lightning-bolt-outline', iconTone: 'accent', label: 'Verbrauch insgesamt',
        sub: c.price != null ? eur(eT3 * c.price) : null, value: kwh(eT3) });
      return rows3.length ? UI.group(rows3, 'Statistik') : '';
    }

    /* Popup v3 „Erkennung“ (WashData): pause/end the detection while running, the programme for this or the next
       cycle (sub page), teach programmes when the last cycles stayed unmatched, recommended settings. */
    if (kind === 'det') {
      if (c.official) return '';
      var rowsT = [];
      var pausedT = raw === 'paused' || raw === 'user_paused';
      if (active && !pausedT && ok(states, c.pause)) rowsT.push({ icon: 'mdi:pause', iconTone: 'warn', label: 'Erkennung anhalten',
        sub: 'Wenn die Maschine kurz unterbrochen wird', svc: btn(c.pause) });
      if (pausedT && raw !== 'user_paused' && ok(states, c.resume)) rowsT.push({ icon: 'mdi:play', iconTone: 'good', label: 'Erkennung fortsetzen', svc: btn(c.resume) });
      var selT = c.select && states[c.select];
      var optsT = (selT && selT.attributes && selT.attributes.options) || [];
      if (c.source === 'washdata' && optsT.length > 1) {
        /* Picked while idle, WashData keeps it for the next cycle (WashData issue 411); while running it sets the running one. */
        var unkT = active && !progOf(c, states);
        rowsT.push({ icon: unkT ? 'mdi:help-circle-outline' : 'mdi:tshirt-crew-outline', iconTone: unkT ? 'warn' : 'accent',
          label: active ? 'Programm festlegen' : 'Nächstes Programm', sub: unkT ? 'Programm nicht erkannt' : null,
          value: selT.state === 'auto_detect' ? 'Automatisch' : selT.state, page: 'laundry-prog|' + c.st });
      }
      if (active && ok(states, c.force)) rowsT.push({ icon: 'mdi:flag-checkered', iconTone: 'bad', label: 'Als beendet markieren',
        sub: 'Falls das Ende nicht erkannt wird', svc: btn(c.force), confirm: 'Beenden' });
      var lastT = realCycles(d).slice(0, 5);
      if (!active && wdPanel(c) && lastT.filter(function (x) { return !x.profile_name; }).length >= 2) {
        rowsT.push({ icon: 'mdi:school-outline', iconTone: 'accent', label: 'Programme beibringen', sub: 'Durchgänge in WashData zuordnen', url: wdPanel(c) });
      }
      var nT = num(states, c.suggest);
      var sgA = (c.suggest && states[c.suggest] && states[c.suggest].attributes) || {};
      if (nT != null && nT >= 1 && sgA.has_actionable_suggestions !== false) {
        rowsT.push({ icon: 'mdi:lightbulb-on-outline', iconTone: 'accent', label: 'Erkennung verbessern',
          sub: (nT === 1 ? '1 Einstellung' : Math.round(nT) + ' Einstellungen') + ' empfohlen',
          url: wdPanel(c), entity: wdPanel(c) ? null : c.suggest });
      }
      return rowsT.length ? UI.group(rowsT, 'Erkennung') : '';
    }
    /* Sub page of „Nächstes Programm“ / „Programm festlegen“: every option, the chosen one marked. */
    if (kind === 'prog_all') {
      var selP = c.select && states[c.select];
      var optsP = (selP && selP.attributes && selP.attributes.options) || [];
      if (!optsP.length) return '';
      return UI.group(optsP.map(function (o) {
        var onP = selP.state === o;
        return { icon: onP ? 'mdi:radiobox-marked' : 'mdi:radiobox-blank', iconTone: onP ? 'accent' : DIM, label: progName(o),
          value: onP ? 'Aktiv' : null, svc: onP ? null : { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.select } } };
      }));
    }

    if (kind === 'maint' || kind === 'maint_due' || kind === 'maint_rest') {
      var ml = d.maint;
      if (!ml || !c.entry) return '';
      var mr = maintRows(ml, c.dryer);
      /* Soft (declutter): due care visible (maint_due), the rest under „Mehr“ (maint_rest). */
      if (kind !== 'maint') mr = mr.filter(function (r) { return kind === 'maint_due' ? r.due : !r.due; });
      if (!mr.length) return '';
      L._cfg[c.st] = c;
      var keys = mr.map(function (r) { return r.id; });
      var rowsM = mr.map(function (r) {
        /* Soft 1.1.2: „Erledigt“ only for due care. Own tasks: event_type = their ID. */
        return { icon: r.icon, iconTone: r.due ? 'warn' : DIM, label: r.label, sub: r.sub,
          bar: r.bar, barTone: r.due ? 'warn' : 'good', value: (SF && !r.due) ? null : 'HWMAINT' + r.id + 'X' };
      });
      /* „Erledigt“ button in place of the value (two steps, see L.tap) */
      var html = UI.group(rowsM, kind === 'maint_due' ? 'Pflege fällig' : 'Pflege');
      keys.forEach(function (k) {
        html = html.replace('HWMAINT' + k + 'X', '<span class="hw-done" data-hw-maint="' + esc(c.entry + '|' + k + '|' + c.st) + '">Erledigt</span>');
      });
      return L.wrap(html);
    }
    return '';
  };

  /* Due care according to WashData (attribute maintenance_due on the state); dryer only filter/condenser.
     Own tasks (custom_…) named from the last loaded maintenance log, else „Pflege“. */
  L.due = function (entity, V, states) {
    var st = (V && V.appliance_state) || (entity && entity.entity_id);
    var dryer = !!(V && V.device_type === 'dryer');
    var list = ((states[st] && states[st].attributes) || {}).maintenance_due;
    var tu = !Array.isArray(list) && isTumble(st) ? srcOf(st) : null;
    if (tu) {
      /* Tumble: its „Maintenance due“ binary sensor lists the due task keys (attribute tasks). */
      var md = tu.f.maintdue && states[tu.f.maintdue];
      list = md && md.state === 'on' && Array.isArray((md.attributes || {}).tasks) ? md.attributes.tasks : [];
      dryer = dryer || tu.role === 'dryer';
    }
    if (!Array.isArray(list)) return [];
    var ml = (L.data[st] || {}).maint || {};
    var own = function (k) {
      var hit = (ml.status || []).concat(ml.custom_tasks || []).filter(function (t) { return t && t.id === k && t.name; })[0];
      return hit ? hit.name : 'Pflege';
    };
    return list.filter(function (k) { return isCustom(k) || (MAINT[k] && (!dryer || DRYER_MAINT[k])); })
      .map(function (k) { return isCustom(k) ? own(k) : k === 'filter_clean' && dryer ? 'Filter reinigen' : MAINT[k][0]; });
  };
  L.dueTile = function (entity, V, states) {
    var st = (V && V.appliance_state) || (entity && entity.entity_id);
    return !L.state(states, st)[2] && L.due(entity, V, states).length > 0;
  };

  /* ── Tile: status, laundry still inside, at rest possibly due care ── */
  L.tile = function (entity, V, states) {
    var st = (V && V.appliance_state) || (entity && entity.entity_id);
    var s = L.state(states, st);
    if (s[3] === 'clean') return 'Fertig · Wäsche drin';
    if (!s[2]) {
      var due = L.due(entity, V, states);
      return due.length ? s[0] + ' · ' + due[0] + ' fällig' + (due.length > 1 ? ' +' + (due.length - 1) : '') : s[0];
    }
    // No time left on the tile (23.09.) – it is in the popup.
    return s[0];
  };
  /* Running, on a large tile (#425): programme and phase, then the time left and when it is done. Small phone tiles
     stay at the state (their one line has no room; --casora-tile-extras is "none" there). The progress is the ring. */
  L.runLines = function (prog, phase, rem, word) {
    var out = [[prog, phase].filter(function (x, i, l) { return x && x !== word && l.indexOf(x) === i; }).join(' · ')];
    if (rem != null && rem > 0) {
      var t = Math.max(1, Math.round(rem)), h = Math.floor(t / 60), m = t % 60;
      out.push(h ? h + ':' + (m < 10 ? '0' : '') + m + ' Std. übrig' : m + ' Min. übrig', 'Fertig um ' + clock(new Date(Date.now() + rem * 60000)));   // display-zone: duration, time left (the finish time comes from clock())
    }
    return out.filter(Boolean);
  };
  L.linesHtml = function (lines) {
    // A large tile on the phone is lower: one line under the state, the time left if known.
    var phone = typeof location !== 'undefined' && /^\/[^/]*[-_]mobile(\/|$)/i.test(location.pathname || '');
    if (phone && lines.length > 1) lines = [lines.filter(function (x) { return / übrig$/.test(x); })[0] || lines[0]];
    return lines.map(function (x) {
      return '<span class="casora-tile-run" style="display:var(--casora-tile-extras, block);max-width:100%;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
        + 'font-size:.93em;line-height:1.35;font-variant-numeric:tabular-nums">' + esc(x) + '</span>';
    }).join('');
  };
  L.moreLines = function (entity, V, states, hass) {
    var id = (V && V.appliance_state) || (entity && entity.entity_id), s = L.state(states, id);
    if (!s[2]) return [];
    var c = L.resolve(entity, V, states, hass);
    return L.runLines(progOf(c, states), phaseOf(c, states), remOf(c, states), s[0]);
  };
  L.more = function (entity, V, states, hass) { return L.linesHtml(L.moreLines(entity, V, states, hass)); };
  /* The state (html, already fitted) with its lines the way the Studio says (tile_info: one | lines | turn). Paused or
     in need of help, a line that takes turns would hide just that: the state stands still. */
  L.face = function (html, lines, s, V) {
    var how = lines.length ? (window.casoraTileInfo ? window.casoraTileInfo(V && V.tile_info) : 'lines') : 'one';
    if (how === 'lines') return html + L.linesHtml(lines);
    if (how === 'one' || !window.casoraTurnHtml || s[1] === 'warn' || s[1] === 'bad') return html;
    // Narrow tile: "1:20 Std." and "bis 12:08" instead of a cut-off line.
    return window.casoraTurnHtml([html].concat(lines.map(function (x) {
      var short = x.replace(/ übrig$/, '').replace(/^Fertig um /, 'bis ');
      return short !== x && window.casoraStateFit ? window.casoraStateFit(x, undefined, short) : esc(x);
    })));
  };
  L.tileHtml = function (entity, V, states, hass, fit) {
    return L.face(fit(L.tile(entity, V, states)), L.moreLines(entity, V, states, hass),
      L.state(states, (V && V.appliance_state) || (entity && entity.entity_id)), V);
  };
  /* Highlight the tile: running, paused, waiting to start – or laundry still inside.
     Language-independent via L.state so Home Connect ("run") and Miele ("in_use") light up too. */
  L.tileActive = function (entity, V, states) {
    var st = (V && V.appliance_state) || (entity && entity.entity_id);
    if (!st || !states[st]) return null;
    var s = L.state(states, st);
    return s[2] || s[3] === 'clean';
  };

  /* ── Popup ── */
  L.popup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    if (!UI || !entity) return { type: 'vertical-stack', cards: [] };
    var c = L.resolve(entity, variables, states, hass);
    L._cfg[c.st] = c;
    var d0 = L.data[c.st];
    L.fetch(c, hass, !d0 || !d0.ts || Date.now() - d0.ts > 10000);
    var _c = JSON.stringify(c);
    var watch = L.watch(c);
    var fields = {}, fstyle = {};
    var add = function (k, v) { fields[k] = v; fstyle[k] = [{ 'justify-self': 'stretch' }]; };
    var tpl = function (kind, async) {
      return '[[[ const c = ' + _c + '; return window._casoraLaundry ? window._casoraLaundry.' + (async ? 'slot' : 'inner')
        + "('" + kind + "', c, states) : ''; ]]]";
    };
    L.slot = function (kind, cc, st) { return slot(kind, cc, st); };
    var WD = c.source === 'washdata' || !!c.entry;

    add('hero', tpl('hero', true));

    /* History: power (4 h while running, else 24 h); rows switch to voltage/current or daily consumption. */
    var hpOk = typeof window._hpChartCfg === 'function';
    var active = L.state(states, c.st)[2];
    if (hpOk && c.power) {
      window._hpChartCfg(c.power, 'Leistung', active ? '4h' : '24h', c.color, 120);
      if (c.volt) window._hpChartCfg(c.volt, 'Spannung', '24h', 'var(--cink3)', 120);
      if (c.amp) window._hpChartCfg(c.amp, 'Stromstärke', active ? '4h' : '24h', 'c1', 120);
      if (c.energy) {
        /* Consumption per day as bars (statistic change per day), 7 or 30 days. */
        [['hwd7:', '7d'], ['hwd30:', '30d']].forEach(function (x) { window._hpBarCfg(x[0] + c.energy, c.energy, 'Verbrauch pro Tag', x[1], 1); });
      }
      var plate = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
        + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);padding:var(--casora-soft-plate-pad, 14px 10px 6px);';
      add('chart', window._casoraHH && window._casoraHH.on()
        ? window._casoraHH.chart(window._hpChartTitle(c.power), plate.replace('padding:var(--casora-soft-plate-pad, 14px 10px 6px);', ''))
        : '<div style="' + plate + '">'
        + '<div class="hp-ct" style="font-family:var(--primary-font-family,system-ui);font-size:15px;font-weight:600;'
        + 'letter-spacing:-0.01em;color:var(--casora-popup-tiles-text-primary,#fff);text-align:left;padding:0 6px;">'
        + esc(window._hpChartTitle(c.power)) + '</div>'
        + '<div class="hp-chart-slot" style="min-height:150px;margin:6px 0 0;"></div></div>');
      if (typeof window._hpChartInit === 'function') window._hpChartInit(c.power);
    }

    add('unload', tpl('unload', false));
    add('run', tpl('run', false));
    add('pick', tpl('pick', false));
    add('act', tpl('act', false));
    add('dev', tpl('dev', false));
    add('ctrl', tpl('ctrl', false));
    add('plug', tpl('plug', false));
    add('energy', tpl('energy', true));
    if (WD) {
      add('last', tpl('last', true));
      add('stats', tpl('stats', true));
      add('progs', tpl('progs', true));
      add('cycles', tpl('cycles', true));
      add('maint', tpl('maint', true));
    }

    /* Soft (03.10.2026): head with time left. While running: cycle on the left (progress, program,
       phase, run time), possibly „Welches Programm läuft?“ and pause/cancel; on the right last cycles
       and due care. Done with laundry inside: „Ausgeräumt“ top left. Otherwise the last cycles on
       the left, own programs on the right. Under „Mehr“: detection and set program,
       programs, statistics, consumption, remaining care, recommendations, plug. No chart. */
    if (window._casoraHH && window._casoraHH.on() && window._casoraHH.layout) {
      var HH = window._casoraHH;
      /* Due care only when WashData reports it (maintenance_due). Checked while building already
         so an empty column does not put „Mehr“ alone top right (B-11). */
      var _dueNow = WD && !!L.due({ entity_id: c.st }, { appliance_state: c.st, device_type: c.dryer ? 'dryer' : null }, states).length;
      var f2 = { hero: fields.hero, unload: fields.unload, run: fields.run, pick: fields.pick, act: fields.act, dev: fields.dev,
        cycles: fields.cycles, progs: fields.progs,
        maint: _dueNow ? '[[[ const c = ' + _c + '; const L = window._casoraLaundry; return L && L.due({ entity_id: c.st }, { appliance_state: c.st, device_type: c.dryer ? "dryer" : null }, states).length'
          + " ? L.slot('maint_due', c, states) : ''; ]]]" : undefined };
      var run0 = L.state(states, c.st)[2];
      /* 1.1.2 (direction A): bar under the head, cancel pill at the end of the column; while running
         the last cycles sit on the left under the cycle and the programs on the right (as when off). */
      if (run0) f2.pbar = tpl('pbar', false);   /* empty it costs a grid gap on top – only add it while running */
      /* Popup v3 (richtlinien §4 S4): hero and bar become one progress stage on top of the left column
         (localStorage casora_popup_variant 'a'/'b' keeps the earlier head). The programs are statistics and cannot be
         started from here – no quick choice. */
      var v3L = !!(UI.stage && UI.soft && UI.soft()) && (function () { try { var v = localStorage.getItem('casora_popup_variant'); return !v || v === 'v3'; } catch (e) { return true; } })();
      if (v3L) { delete f2.pbar; f2.hero = tpl('status3', true); f2.stage = tpl('stage', true); }
      f2.abort = tpl('abort', false);
      /* „Weitere Einstellungen“ is no longer hidden in „Mehr“ – blueprint v2 puts it last (HH.layout settings). */
      var moreKeys = WD ? ['ctrl', 'stats', 'energy', 'maint_rest', 'tips', 'plug'] : ['energy', 'plug'];
      f2.more = HH.moreCard(watch, 'const c = ' + _c + ';\nconst L = window._casoraLaundry, H = window._casoraHH;\n'
        + 'return L && H ? H.more("laundry", ' + JSON.stringify(moreKeys) + '.map(function (k) {'
        + ' return (k === "ctrl" || k === "plug" || k === "tips" || k === "devset") ? L.inner(k, c, states) : L.slot(k, c, states); })) : "";', c.st);
      var left, right;
      if (v3L) {
        /* Popup v3 has no „Mehr“ (richtlinien §8): what the devices report is the content (owner 04.11.2026). Every
           list goes right (HH.layout); order = reading order: laundry waiting, the cycle, care, last cycles,
           programmes, statistics, detection. */
        ['care', 'stats3', 'det'].forEach(function (k) { add(k, tpl(k, true)); f2[k] = fields[k]; });
        left = [];
        if (c.source === 'tumble') {
          /* Tumble (owner's plug integration): laundry waiting, the cycle, the last cycle, care, statistics. */
          add('last', tpl('last', true)); f2.last = fields.last;
          right = run0 ? ['run', 'care', 'stats3'] : ['unload', 'last', 'care', 'stats3'];
        }
        else if (!WD) right = ['run', 'act', 'dev', 'care', 'stats3', 'abort'];
        else if (run0) right = ['unload', 'run', 'act', 'det', 'care', 'cycles', 'progs', 'abort'];
        else right = ['unload', 'act', 'care', 'cycles', 'progs', 'stats3', 'det'];
      }
      else if (!WD) { left = (c.source === 'tumble' ? ['unload'] : []).concat(['run', 'act', 'dev', 'abort']); right = ['more']; }
      else if (run0) { left = ['unload', 'run', 'pick', 'act', 'cycles', 'abort']; right = ['progs', 'maint', 'more']; }
      else { left = ['unload', 'act', 'cycles']; right = ['progs', 'maint', 'more']; }
      return HH.layout({ entity: c.st, watch: watch, fields: f2, top: v3L ? ['hero'] : ['hero', 'pbar'], stage: v3L ? 'stage' : null,
        underStage: ['abort'],   // under the ring, like the dishwasher
        left: left, right: right, settings: states[c.st] ? c.st : null, settingsSide: WD ? 'left' : 'right' });
    }

    var makeCol = function (keys) {
      return window._casoraColumn(keys, { entity: c.st, watch: watch, field: function (k) { return fields[k]; }, style: function (k) { return fstyle[k]; } });
    };
    /* Left: what is happening + controls; right: consumption and history. */
    var L0 = ['unload', 'run', 'pick', 'act', 'last', 'dev', 'ctrl', 'plug'].filter(function (k) { return fields[k] !== undefined; });
    var R0 = ['energy', 'progs', 'stats', 'cycles', 'maint'].filter(function (k) { return fields[k] !== undefined; });
    var _sp = window._casoraSplit ? window._casoraSplit('laundry', L0, R0) : { left: L0, right: R0 };
    var leftKeys = _sp.left;
    var rightKeys = _sp.right;
    var top = {}, topStyle = {}, topAreas = [];
    ['hero', 'chart'].forEach(function (k) { if (fields[k] !== undefined) { top[k] = fields[k]; topStyle[k] = fstyle[k]; topAreas.push(k); } });
    /* The hero row has to stay live: own sub card with triggers_update. */
    top.hero = { card: makeCol(['hero']) };
    top.left = { card: makeCol(leftKeys) }; topStyle.left = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    top.right = { card: makeCol(rightKeys) }; topStyle.right = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    var narrow = topAreas.concat(['left', 'right']).map(function (k) { return '"' + k + '"'; }).join(' ');
    var wide = topAreas.map(function (k) { return '"' + k + ' ' + k + '"'; }).join(' ') + ' "left right"';

    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }',
      'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
      'ha-card.disabled { pointer-events: auto !important; }',
    ].join('\n');

    return {
      type: 'custom:button-card', entity: c.st, triggers_update: [],
      card_mod: { style: wrapperStyle },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: ' + wide + ' !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, 20px) !important; } }',
      tap_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': narrow }, { 'grid-template-columns': 'minmax(0, 1fr)' },
               { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: topStyle,
      },
      custom_fields: top,
    };
  };
  /* Sub pages of the v3 rows (blueprint v2: „name|arg“ → window._casoraPages[name](arg)). */
  var pages = window._casoraPages || (window._casoraPages = {});
  pages['laundry-care'] = function (st) {
    var c = L._cfg[st], H = window._casoraHH;
    if (!c || !H || !H.page) return;
    H.page('Pflege', L.watch(c), 'const c = ' + JSON.stringify(c) + ';\nreturn window._casoraLaundry ? window._casoraLaundry.slot("care_all", c, states) : "";', c.st);
  };
  pages['laundry-prog'] = function (st) {
    var c = L._cfg[st], H = window._casoraHH;
    var ha = document.querySelector('home-assistant'), states = (ha && ha.hass && ha.hass.states) || {};
    if (!c || !H || !H.page || !c.select) return;
    H.page(L.state(states, c.st)[2] ? 'Programm festlegen' : 'Nächstes Programm', [c.select, c.st],
      'const c = ' + JSON.stringify(c) + ';\nreturn window._casoraLaundry ? window._casoraLaundry.inner("prog_all", c, states) : "";', c.st);
  };
  /* Reload regularly when the columns re-render (cycle done → update list/statistics). */
  var _inner = L.inner;
  L.inner = function (kind, c, states) {
    if (kind === 'hero' || kind === 'stage') {
      var hass = HASS();
      if (hass) L.fetch(c, hass, false);
    }
    return _inner(kind, c, states);
  };
  L.slot = function (kind, c, states) { return slot(kind, c, states); };
  L.util = { esc: esc, num: num, str: str, f: f, kwh: kwh, eur: eur, dur: dur, clock: clock, day: day, ago: ago, find: find, DIM: DIM,
    mins: mins, fmt: fmt };
})();


// ── Dishwasher (casora_dishwasher: Home Connect, Miele + smart plug) ─────────
// Uses the building blocks of window._casoraLaundry (consumption, plug, loading).
(function () {
  if (window._casoraDish || !window._casoraLaundry) return;
  var L = window._casoraLaundry;
  var U = L.util;
  var D = window._casoraDish = {};
  var DIM = U.DIM;

  var PROG = {
    favorite_001: ['Favorit', 'mdi:star-outline'], dishcare_dishwasher_program_auto2: ['Auto 45–65°', 'mdi:auto-fix'],
    dishcare_dishwasher_program_eco50: ['Eco 50°', 'mdi:leaf'], dishcare_dishwasher_program_intensiv70: ['Intensiv 70°', 'mdi:fire'],
    dishcare_dishwasher_program_machinecare: ['Maschinenpflege', 'mdi:spray-bottle'], dishcare_dishwasher_program_prerinse: ['Vorspülen', 'mdi:water-outline'],
    dishcare_dishwasher_program_quick45: ['Schnell 45°', 'mdi:clock-fast'], dishcare_dishwasher_program_quick65: ['Schnell 65°', 'mdi:clock-fast'],
  };
  var PHASE = { prerinse: 'Vorspülen', mainwash: 'Hauptspülen', finalrinse: 'Klarspülen', drying: 'Trocknen' };
  // ok: Home Connect in HA core only reports „nearly empty“/„lacking“ events, so no event is not „full“.
  var LEVEL = { full: ['Voll', null, 1], nearly_empty: ['Fast leer', 'warn', 0.25], empty: ['Leer', 'bad', 0], ok: ['Ausreichend', null, null] };
  var REMOTE = { monitoring: 'Nur Anzeige', manualremotestart: 'Einmalig erlaubt', permanentremotestart: 'Immer erlaubt' };
  // Problem sensors: field of the finder's dish table (00-finder.js), text, icon.
  var PROBLEMS = [
    ['aquaStop', 'AquaStop ausgelöst', 'mdi:water-alert'],
    ['drainBlocked', 'Ablaufpumpe blockiert', 'mdi:pump-off'],
    ['drainImpossible', 'Abpumpen nicht möglich', 'mdi:pump-off'],
    ['lowPressure', 'Niedriger Wasserdruck', 'mdi:water-minus'],
    ['calcified', 'Wasserheizung verkalkt', 'mdi:water-boiler-alert'],
    ['aborted', 'Programm abgebrochen', 'mdi:cancel'],
  ];
  // Home Connect Direct: the state of its one message sensor. A text = a problem like the ones above; 'filter' and
  // 'care' = due like the reminders. Software messages and "none" are no message here.
  var MESSAGES = {
    drain_pump_blocked: ['Ablaufpumpe blockiert', 'mdi:pump-off'],
    draining_not_possible: ['Abpumpen nicht möglich', 'mdi:pump-off'],
    low_water_pressure: ['Niedriger Wasserdruck', 'mdi:water-minus'],
    waterheater_calcified: ['Wasserheizung verkalkt', 'mdi:water-boiler-alert'],
    program_aborted: ['Programm abgebrochen', 'mdi:cancel'],
    flexspray_error_blocked: ['Sprüharm blockiert', 'mdi:sprinkler-variant'],
    flexspray_error_general: ['Sprüharm gestört', 'mdi:sprinkler-variant'],
    flexspray_error_spray_arm_not_mounted: ['Sprüharm nicht eingesetzt', 'mdi:sprinkler-variant'],
    low_voltage: ['Netzspannung zu niedrig', 'mdi:flash-alert-outline'],
    internal_error: ['Interner Fehler', 'mdi:alert-circle-outline'],
    check_filter_system: 'filter', smart_filter_cleaning_reminder: 'filter',
    machine_care_reminder: 'care', machine_care_and_filter_cleaning_reminder: 'care',
  };
  var message = function (states, c) { return (c.message && states[c.message] && MESSAGES[states[c.message].state]) || null; };
  // Home Connect in HA core writes the program ids with underscores (…_eco_50, …_machine_care), the older
  // integration without (…_eco50), Home Connect Alt (HACS) the Home Connect key (Dishcare.Dishwasher.Program.Eco50):
  // compare in lower case without underscores and dots.
  var PROG_N = {};
  Object.keys(PROG).forEach(function (k) { PROG_N[k.replace(/_/g, '')] = PROG[k]; });
  var progOf = function (p) { return p ? PROG[p] || PROG_N[String(p).toLowerCase().replace(/[_.]/g, '')] || null : null; };
  // Unknown program: the name HA translates for the select (sel), else the id without its prefix.
  var progName = function (p, sel) {
    if (!p) return null;
    var k = progOf(p);
    if (k) return k[0];
    try {
      var h = sel && document.querySelector('home-assistant');
      var t = h && h.hass && typeof h.hass.formatEntityState === 'function' ? h.hass.formatEntityState(sel, p) : null;
      if (t && t !== p) return t;
    } catch (x) { /* raw */ }
    var r = String(p).replace(/^dishcare[_.]dishwasher[_.]program[_.]/i, '').replace(/_/g, ' ');
    return r.charAt(0).toUpperCase() + r.slice(1);
  };
  var progIcon = function (p) { return (progOf(p) || [0, 'mdi:dishwasher'])[1]; };
  var progNameD = progName, progIconD = progIcon;
  // Door: binary_sensor (on = open) or the enum sensor of Home Connect in HA core (open/closed/locked).
  var isOpen = function (states, e) { var s = e && states[e] && states[e].state; return s === 'on' || s === 'open'; };
  var minutes = function (states, e) {
    var st = e && states[e];
    // Finish time (Home Connect in HA core: program_finish_time, timestamp): minutes until then.
    if (st && ((st.attributes || {}).device_class === 'timestamp' || /^\d{4}-\d\d-\d\dT/.test(String(st.state)))) {
      var t = Date.parse(st.state);
      return isNaN(t) ? null : (t - Date.now()) / 60000;
    }
    var n = U.num(states, e);
    if (n == null) return null;
    var u = ((states[e] || {}).attributes || {}).unit_of_measurement;
    return u === 'h' ? n * 60 : u === 's' ? n / 60 : n;
  };

  D.resolve = function (entity, V, states, hass) {
    V = V || {};
    var reg = (hass && hass.entities) || {};
    var st = V.appliance_state || (entity && entity.entity_id);
    // Fields from the shared source table (00-finder.js casoraLaundryFind.dish): Home Connect from HA core,
    // Home Connect Alt/WS, Miele; the German name suffix only as a last resort. Card variables win.
    var LF = window.casoraLaundryFind;
    var LD = (LF && LF.dish && st) ? LF.dish({ entities: reg, states: states }, st) : { source: null, f: {} };
    var F = LD.f;
    var hcSvc = (hass && hass.services && hass.services.home_connect) || {};
    // Plug readings by unit on the plug's device.
    var onPlug = function (eid, unit) {
      var dev = reg[eid] && reg[eid].device_id, hit = null;
      if (!dev) return null;
      Object.keys(reg).forEach(function (k) {
        var e = reg[k];
        if (hit || e.device_id !== dev || !states[e.entity_id] || e.entity_id.indexOf('sensor.') !== 0) return;
        if (e.platform === 'powercalc') return;
        if ((states[e.entity_id].attributes || {}).unit_of_measurement !== unit) return;
        hit = e.entity_id;
      });
      return hit;
    };
    var CD = window.casoraDevice;
    var plugF = (!V.plug_entity && CD) ? (CD.companionPlug(hass, st) || {}) : {};
    var plug = V.plug_entity || plugF.switch || null;
    var probs = [];
    PROBLEMS.forEach(function (p) { if (F[p[0]]) probs.push([F[p[0]], p[1], p[2]]); });
    return {
      st: st, dish: true, name: V.room_name || 'Geschirrspüler', entry: null, dryer: false,
      price: window.casoraPriceKwh ? window.casoraPriceKwh() : null, color: V.chart_color || '#00C3D0',
      program: V.entity_program || F.program || null,
      sel: F.sel || null,
      phase: V.entity_phase || F.phase || null,
      progress: V.appliance_progress || F.progress || null,
      remaining: V.appliance_remaining || F.remaining || null,
      energyEst: V.entity_energy_est || F.energyEst || null,
      waterEst: V.entity_water_est || F.waterEst || null,
      salt: V.entity_salt || F.salt || null,
      rinse: V.entity_rinse_aid || F.rinse || null,
      door: V.entity_door || F.door || null,
      care: F.care || null,
      starts: F.starts || null,
      conn: F.conn || null,
      remote: F.remote || null,
      startIn: F.startIn || null,
      remoteStart: F.remoteStart || null,
      saltLow: F.saltLow || null, saltLack: F.saltLack || null, rinseLow: F.rinseLow || null, rinseLack: F.rinseLack || null,
      source: LD.source,
      device: (reg[st] && reg[st].device_id) || null,
      // Home Connect in HA core has no start button: the action starts the selected program with its options
      // (HA 2026.x home_connect.start_selected_program), else the active_program select (issue #77).
      hcStart: !!hcSvc.start_selected_program,
      power_sw: F.power_sw || null,
      light: F.light || null,
      message: F.message || null,
      smartFilter: F.smartFilter || null,
      filterCheck: V.entity_filter || F.filterCheck || null,
      machineCare: F.machineCare || null,
      machineFilter: F.machineFilter || null,
      probs: probs,
      opts: [[V.sw_extra_dry || F.extraDry, 'Extra Trocken', 'mdi:weather-sunny'],
             [V.sw_half_load || F.halfLoad, 'Halbe Ladung', 'mdi:circle-half-full'],
             [V.sw_speed || F.speed, 'Schneller fertig', 'mdi:clock-fast'],
             [V.sw_silence || F.silence, 'Leiser', 'mdi:volume-low'],
             [F.hygiene, 'Hygiene+', 'mdi:shield-plus-outline'],
             [F.intensivZone, 'Intensivzone', 'mdi:fire-circle']].filter(function (o) { return o[0]; }),
      start: V.btn_start || F.start || null,
      stop: V.btn_stop || F.stop || null,
      pause: F.pause || null, resume: F.resume || null,
      plug: plug,
      power: plug ? onPlug(plug, 'W') : V.entity_power || null,
      volt: plug ? onPlug(plug, 'V') : null,
      amp: plug ? onPlug(plug, 'A') : null,
      energy: (plug && onPlug(plug, 'kWh')) || V.entity_energy || null,
      lock: null,
    };
  };
  D.watch = function (c) {
    return [c.st, c.program, c.sel, c.phase, c.progress, c.remaining, c.energyEst, c.waterEst, c.salt, c.rinse, c.door, c.care, c.starts,
      c.conn, c.remote, c.startIn, c.remoteStart, c.saltLow, c.saltLack, c.rinseLow, c.rinseLack,
      c.power_sw, c.light, c.message, c.smartFilter, c.filterCheck, c.machineCare, c.machineFilter,
      c.start, c.stop, c.pause, c.resume, c.plug, c.power, c.volt, c.amp, c.energy]
      .concat(c.probs.map(function (p) { return p[0]; }), c.opts.map(function (o) { return o[0]; })).filter(Boolean);
  };

  /* What needs refilling / care (for tile and popup) */
  // Reminder on: binary sensor on, or Home Connect's event sensor (HA core) present.
  var onEv = function (states, e) { var s = e && states[e] && states[e].state; return s === 'on' || s === 'present'; };
  // Fill level: the level sensor (Home Connect Local: full / nearly_empty / empty), else the event sensors of HA core
  // (lacking → empty, nearly empty → nearly_empty, neither → ok). null = nothing known.
  D.fill = function (states, direct, low, lack) {
    var s = direct && states[direct] && states[direct].state;
    if (s && LEVEL[s]) return s;
    if (onEv(states, lack)) return 'empty';
    if (onEv(states, low)) return 'nearly_empty';
    var seen = [low, lack].some(function (e) { var x = e && states[e] && states[e].state; return x && x !== 'unknown' && x !== 'unavailable'; });
    return seen ? 'ok' : null;
  };
  D.todo = function (c, states) {
    var out = [];
    var on = function (e) { return onEv(states, e); };
    var msg = message(states, c);
    c.probs.forEach(function (p) { if (on(p[0])) out.push([p[1], 'bad']); });
    if (Array.isArray(msg)) out.push([msg[0], 'bad']);
    var lv = function (s, what) { if (s === 'empty' || s === 'nearly_empty') out.push([what + ' nachfüllen', s === 'empty' ? 'bad' : 'warn']); };
    lv(D.fill(states, c.salt, c.saltLow, c.saltLack), 'Salz');
    lv(D.fill(states, c.rinse, c.rinseLow, c.rinseLack), 'Klarspüler');
    if (on(c.smartFilter) || on(c.filterCheck) || msg === 'filter') out.push(['Filter reinigen', 'warn']);
    if (on(c.machineCare) || on(c.machineFilter) || msg === 'care' || U.num(states, c.care) === 0) out.push(['Maschinenpflege fällig', 'warn']);
    return out;
  };

  /* Last run: consumption from the smart plug's statistics (start/end from the start count) */
  D.fetchLast = function (c, hass) {
    var a = (c.starts && hass.states[c.starts] && hass.states[c.starts].attributes) || {};
    var s0 = a['Last Start'], s1 = a['Last End'];
    var d = L.data[c.st] || (L.data[c.st] = {});
    if (!c.energy || !s0 || !s1 || d.lastKey === s0 + s1 || typeof hass.callWS !== 'function') return;
    d.lastKey = s0 + s1;
    hass.callWS({ type: 'recorder/statistic_during_period', statistic_id: c.energy,
      fixed_period: { start_time: s0, end_time: s1 }, types: ['change'] })
      .then(function (r) { d.lastKwh = r && r.change != null ? r.change : null; L.paint(c); })
      .catch(function () {});
  };

  /* ── Program choice and start (issue #77) ──────────────────────────────────── */
  var hassNow = function () { var ha = document.querySelector('home-assistant'); return (ha && ha.hass) || null; };
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  // The start time is typed and shown in the Display zone: hhmm and delayFor read the same clock.
  var hhmm = function (ms) { var w = window.casoraWall(ms); return two(w.hour) + ':' + two(w.minute); };   // display-zone: value, the input field of the start time
  var nextDay = function (ms) { return window.casoraDayKey(ms) !== window.casoraDayKey(Date.now()); };
  var fin = function (x) { var n = parseFloat(x); return isFinite(n) ? n : null; };
  D._c = {};      // last resolved card per operation state entity (start interceptor, time input)
  D._at = {};     // chosen start as clock time: { at, value, set } per operation state entity

  // The delay number (Home Connect: start_in_relative / start_in, seconds): unit factor, range, step, value.
  D.numInfo = function (states, id) {
    var st = id && states[id];
    if (!st || st.state === 'unavailable') return null;
    var a = st.attributes || {};
    var unit = String(a.unit_of_measurement || 's').toLowerCase();
    var u = unit === 'h' ? 3600 : unit === 'min' ? 60 : 1;
    var v = fin(st.state);
    return { unit: u, min: fin(a.min), max: fin(a.max), step: fin(a.step), value: v || 0, secs: Math.round((v || 0) * u) };
  };

  // Start time → value of the delay number. when: "HH:MM" (today, or tomorrow when it is not in the future) or a
  // timestamp; info: D.numInfo. The value follows the number's step and stays within min/max (clamp 'max'/'min').
  // → { value, secs, at (start after rounding), clamp } or null for an invalid time.
  D.delayFor = function (when, now, info) {
    info = info || {};
    var u = info.unit || 1, at;
    if (typeof when === 'number') at = when;
    else {
      var m = /^(\d{1,2}):(\d{2})/.exec(String(when || ''));
      if (!m || +m[1] > 23 || +m[2] > 59) return null;
      var mins = +m[1] * 60 + +m[2];
      at = window.casoraDayTime(now, mins);
      if (at <= now + 30000) at = window.casoraDayTime(now, mins + 1440);
    }
    var raw = Math.max(0, (at - now) / 1000 / u);
    var step = info.step > 0 ? info.step : 1;
    var lo = info.min != null ? info.min : 0, hi = info.max != null ? info.max : Infinity;
    var v = lo + Math.round((raw - lo) / step) * step, clamp = null;
    if (v > hi) { v = lo + Math.floor((hi - lo) / step) * step; clamp = 'max'; }
    if (v < lo) { v = lo; clamp = 'min'; }
    v = Math.round(v * 1e6) / 1e6;
    // The start shown: the chosen time when the step only moved it by seconds (now is rarely on the full minute).
    var real = now + Math.round(v * u) * 1000;
    return { value: v, secs: Math.round(v * u), at: !clamp && Math.abs(real - at) < 60000 ? at : real, clamp: clamp };
  };

  // Chosen start time still valid: in the future and the number still holds what was set for it (a tap on
  // „Sofort“/„2 Std.“ replaces it; right after setting, the appliance may not have reported back yet).
  D.target = function (c, states) {
    var t = D._at[c.st];
    if (!t) return null;
    var info = D.numInfo(states, c.startIn);
    if (!info || t.at <= Date.now() || (info.value !== t.value && Date.now() - t.set > 4000)) { delete D._at[c.st]; return null; }
    return t;
  };
  D.atText = function (at, clamp) {
    return (nextDay(at) ? 'Startet morgen um ' : 'Startet um ') + U.clock(new Date(at)) + ' Uhr'
      + (clamp === 'max' ? ' · Später nicht möglich' : clamp === 'min' ? ' · Früher nicht möglich' : '');
  };

  // Time input changed: set the delay number now (debounced: typing a time fires several changes).
  D.onTime = function (el) {
    var id = el && el.getAttribute('data-dw-time');
    clearTimeout(D._tT);
    D._tT = setTimeout(function () {
      var h = hassNow(), c = id && D._c[id];
      if (!h || !c) return;
      var info = D.numInfo(h.states, c.startIn);
      var r = info && D.delayFor(el.value, Date.now(), info);
      var note = el.getRootNode && el.getRootNode().querySelector('[data-dw-note]');
      if (!r) { delete D._at[id]; return; }
      D._at[id] = { at: r.at, value: r.value, set: Date.now(), clamp: r.clamp };
      if (note) note.textContent = window.casoraTr ? window.casoraTr(D.atText(r.at, r.clamp)) : D.atText(r.at, r.clamp);
      Promise.resolve(h.callService('number', 'set_value', { value: r.value }, { entity_id: c.startIn })).catch(function () {});
    }, 700);
  };

  // How this appliance starts: its start button; Home Connect in HA core the action (with the delay), else
  // choosing the program in the active_program select. secs: delay for the action. null = cannot start remotely.
  D.startSvc = function (c, states, secs) {
    if (c.start && states[c.start] && states[c.start].state !== 'unavailable') {
      return { domain: 'button', service: 'press', target: { entity_id: c.start }, dish: c.st };
    }
    var sel = U.str(states, c.sel);
    if (c.hcStart && c.device) {
      var data = { device_id: c.device };
      if (secs > 0) data.b_s_h_common_option_start_in_relative = secs;
      return { domain: 'home_connect', service: 'start_selected_program', data: data, dish: c.st };
    }
    var ap = c.program && /^select\./.test(c.program) && states[c.program];
    if (ap && ap.state !== 'unavailable' && sel && ((ap.attributes || {}).options || []).indexOf(sel) > -1) {
      return { domain: 'select', service: 'select_option', data: { option: sel }, target: { entity_id: c.program }, dish: c.st };
    }
    return null;
  };

  // Confirmed start with a chosen clock time: the delay is counted again from now (the popup may have been
  // open for a while). Returns true when it started; false = the row's own service call goes ahead.
  D.go = function (spec) {
    var h = hassNow(), id = spec && spec.dish, c = id && D._c[id];
    var t = c && h && D.target(c, h.states);
    if (!t) return false;
    var r = D.delayFor(t.at, Date.now(), D.numInfo(h.states, c.startIn));
    var call = function (d, s, data, target) { return Promise.resolve(h.callService(d, s, data || {}, target)); };
    if (spec.domain === 'home_connect') {
      var data = Object.assign({}, spec.data);
      if (r.secs > 0) data.b_s_h_common_option_start_in_relative = r.secs;
      else delete data.b_s_h_common_option_start_in_relative;
      call('home_connect', spec.service, data).catch(function () {});
    } else {
      call('number', 'set_value', { value: r.value }, { entity_id: c.startIn })
        .then(function () { return call(spec.domain, spec.service, spec.data, spec.target); }).catch(function () {});
    }
    delete D._at[id];
    return true;
  };
  // Runs before casora-core's tap handler (capture on window): the „Starten“ confirm of a dishwasher start row.
  if (!window._casoraDishGoBound) {
    window._casoraDishGoBound = true;
    var tp0 = null;
    window.addEventListener('touchstart', function (ev) {
      var t = ev.touches && ev.touches[0];
      tp0 = t ? { x: t.clientX, y: t.clientY } : null;
    }, { capture: true, passive: true });
    var goTap = function (ev) {
      var path = (ev.composedPath && ev.composedPath()) || [ev.target], el = null, pill = null;
      for (var i = 0; i < path.length && !el && !pill; i++) {
        var t = path[i];
        if (t && t.classList && t.classList.contains('hui-cf') && t.dataset && /"dish"/.test(t.dataset.casoraCf || '')) el = t;
        if (t && t.dataset && t.dataset.dishGo) pill = t;
      }
      /* Blueprint v2: the start pill asks first („Starten“), then starts like the confirmed row did (D.go
         recounts a chosen clock time from now, else the plain service call). */
      if (pill) {
        ev.stopImmediatePropagation();
        if (ev.cancelable) ev.preventDefault();
        if (ev.type === 'touchend') {
          var p0 = ev.changedTouches && ev.changedTouches[0];
          if (tp0 && p0 && (Math.abs(p0.clientX - tp0.x) > 10 || Math.abs(p0.clientY - tp0.y) > 10)) return;
        }
        if (Date.now() - (window._casoraUILastTap || 0) < 400) return;
        D._goAt = window._casoraUILastTap = Date.now();
        var pspec = null;
        try { pspec = JSON.parse(pill.dataset.dishGo); } catch (e) { return; }
        if (window.casoraHaptic) window.casoraHaptic('light');
        var ask = window.casoraAsk ? window.casoraAsk({ title: pill.dataset.dishAsk || '', verb: 'Starten', withPopup: true }) : Promise.resolve(true);
        ask.then(function (ok) {
          if (!ok) return;
          if (D.go(pspec)) return;
          var h = hassNow();
          if (h) h.callService(pspec.domain, pspec.service, pspec.data || {}, pspec.target);
        });
        return;
      }
      if (!el) return;
      if (ev.type === 'touchend') {
        var e0 = ev.changedTouches && ev.changedTouches[0];
        if (tp0 && e0 && (Math.abs(e0.clientX - tp0.x) > 10 || Math.abs(e0.clientY - tp0.y) > 10)) return;
      }
      var spec = null;
      try { spec = JSON.parse(el.dataset.casoraCf); } catch (e) { return; }
      if (Date.now() - (window._casoraUILastTap || 0) < 400) {
        if (D._goAt && Date.now() - D._goAt < 400) { ev.stopImmediatePropagation(); if (ev.cancelable) ev.preventDefault(); }
        return;
      }
      if (!D.go(spec)) return;
      D._goAt = window._casoraUILastTap = Date.now();
      if (window.casoraHaptic) window.casoraHaptic('success');
      var row = el.closest ? el.closest('.hui-row') : null;
      if (row) row.classList.remove('armed');
      ev.stopImmediatePropagation();
      if (ev.cancelable) ev.preventDefault();
    };
    window.addEventListener('touchend', goTap, true);
    window.addEventListener('click', goTap, true);
  }

  // Program choice: one row with the chosen program that opens the list (like „Mehr“: casora-core toggles
  // .hui-more via data-casora-more-tg, the state survives redraws while the popup is open). Choosing closes it.
  // Up to three programs stay a plain list.
  D._picked = {};
  // Popup v3 „Bühne“: Soft and no localStorage casora_popup_variant other than 'v3'.
  D.v3 = function () {
    var UI = window._casoraUI;
    return !!(UI && UI.stage && UI.soft && UI.soft()) && (function () { try { var v = localStorage.getItem('casora_popup_variant'); return !v || v === 'v3'; } catch (e) { return true; } })();
  };
  // N (optional): another appliance's names and icons { name(p, sel), icon(p), icon0 } – the oven (_casoraOven) shares it.
  D.progPick = function (c, states, N) {
    var UI = window._casoraUI, sel = c.sel && states[c.sel];
    if (!UI || !sel) return '';
    var progName = (N && N.name) || progNameD, progIcon = (N && N.icon) || progIconD;
    var opts = (sel.attributes || {}).options || [];
    var cur = sel.state, has = opts.indexOf(cur) > -1;
    var rows = opts.map(function (o) {
      var on = cur === o;
      return { icon: progIcon(o), iconTone: on ? 'accent' : DIM, label: progName(o, sel),
        svc: on ? null : { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.sel } } };
    });
    var pickSel = window._casoraHH ? window._casoraHH.sel : String;
    if (opts.length <= 3) return pickSel(window._casoraSelRows(UI.group(rows, 'Programm'), progName(cur, sel)));
    var listHtml = pickSel(window._casoraSelRows(UI.group(rows, null), progName(cur, sel)));
    var id = 'dish-prog:' + c.sel;
    var reg = window._casoraMoreOpen || (window._casoraMoreOpen = {});
    if (D._picked[id] !== undefined && D._picked[id] !== cur) reg[id] = false;
    D._picked[id] = cur;
    var open = !!reg[id];
    var headHtml = UI.group([{ icon: has ? progIcon(cur) : ((N && N.icon0) || 'mdi:dishwasher'), iconTone: has ? 'accent' : DIM,
      label: has ? progName(cur, sel) : 'Programm wählen', sub: has ? opts.length + ' Programme' : null, tappable: true }], 'Programm')
      .replace('<div class="hui-row', '<div data-casora-open="" data-casora-more-tg="" data-casora-nodismiss="" role="button" aria-expanded="'
        + (open ? 'true' : 'false') + '" class="hui-row');
    return '<style>.dw-pick{text-align:left;}.dw-pick>.dw-pbd{display:none;padding-top:8px;}.dw-pick.open>.dw-pbd{display:block;}'
      + '.dw-pick>.dw-phd .hui-chev{transform:rotate(90deg);transition:transform .25s cubic-bezier(.36,0,.16,1);}'
      + '.dw-pick.open>.dw-phd .hui-chev{transform:rotate(-90deg);}'
      + '@media (prefers-reduced-motion:reduce){.dw-pick>.dw-phd .hui-chev{transition:none;}}</style>'
      + '<div class="hui-more dw-pick' + (open ? ' open' : '') + '" data-casora-more="' + U.esc(id) + '">'
      + '<div class="dw-phd">' + headHtml + '</div><div class="dw-pbd">' + listHtml + '</div></div>';
  };

  // „Start“: start row first (level with the program row), then the start time: quick choices in hours and a
  // clock time; the row below says when the appliance starts.
  D.startPart = function (c, states) {
    var UI = window._casoraUI;
    if (!UI) return '';
    D._c[c.st] = c;
    var H = window._casoraHH, SF = !!(H && H.on());
    var info = D.numInfo(states, c.startIn);
    var t = info ? D.target(c, states) : null;
    var delay = t ? Math.max(0, Math.round((t.at - Date.now()) / 1000)) : (info ? info.secs : 0);
    var out = '';
    var go = D.startSvc(c, states, delay);
    /* Blueprint v2 (rule 4): in Soft the start is the action pill on top (d_go), not a row here. */
    if (go && !SF) {
      var remote = c.remote && states[c.remote] ? states[c.remote].state : null;
      var rStart = c.remoteStart && states[c.remoteStart] ? states[c.remoteStart].state : null;
      var why = remote === 'monitoring' || rStart === 'off' ? 'Fernstart am Gerät nicht erlaubt' : isOpen(states, c.door) ? 'Tür ist offen' : null;
      var sp = progName(U.str(states, c.sel), states[c.sel]);
      var lbl = t ? (nextDay(t.at) ? 'Morgen um ' : 'Um ') + U.clock(new Date(t.at)) + ' starten' : delay ? 'Zeitversetzt starten' : 'Jetzt starten';
      out += UI.group([{ icon: 'mdi:play', iconTone: why ? DIM : 'good', label: lbl,
        sub: why || [sp, !t && delay ? 'startet in ' + U.dur(delay / 60) : null].filter(Boolean).join(' · ') || null,
        svc: why ? null : go, confirm: why ? null : 'Starten' }], 'Start');
    }
    if (info) {
      var u = info.unit;
      var set = function (h) { return { domain: 'number', service: 'set_value', data: { value: h * 3600 / u }, target: { entity_id: c.startIn } }; };
      /* Like the vacuum's „Reinigungsmodus“ (25.09.): buttons in a card instead of loose in the air. Only hours the
         appliance accepts (max of the number). */
      var segHtml = UI.segments([0, 1, 2, 3, 4, 6].filter(function (h) { return info.max == null || h * 3600 / u <= info.max; }).map(function (h) {
        return { label: h ? h + ' Std.' : 'Sofort', active: !t && Math.round(info.secs / 3600) === h && (h || !info.secs), svc: set(h) };
      }));
      var gapHtml = out ? '<div style="height:18px"></div>' : '';
      if (SF) out += gapHtml + H.label('Startzeit') + H.dense(segHtml);
      else out += gapHtml
        + '<div style="font-family:var(--primary-font-family, system-ui);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);'
        + 'color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, #fff));text-align:left;padding:0 4px 8px;">Startzeit</div>'
        + '<style>.hd-card .hui-seg{justify-content:flex-start;}</style>'
        + '<div class="hd-card" style="background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
        + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);padding:14px;">'
        + segHtml + '</div>';
      /* Clock time (issue #77): the appliance takes seconds, people think in „22:30“. */
      var at = t ? t.at : (info.secs > 0 ? Date.now() + info.secs * 1000 : null);
      var note = at ? D.atText(at, t ? t.clamp : null) : null;
      var mark = '⁣dw-time⁣';
      var inputHtml = '<input type="time" step="60" class="dw-time-in" data-dw-time="' + U.esc(c.st) + '" value="' + U.esc(at ? hhmm(at) : '') + '"'
        + ' aria-label="Uhrzeit" onchange="window._casoraDish&&window._casoraDish.onTime(this)"'
        + ' ontouchstart="event.stopPropagation();" ontouchend="event.stopPropagation();" onclick="event.stopPropagation();"'
        + ' onkeydown="event.stopPropagation();" onkeyup="event.stopPropagation();" onkeypress="event.stopPropagation();">';
      var rowHtml = UI.group([{ icon: 'mdi:clock-outline', iconTone: at ? 'accent' : DIM, label: 'Uhrzeit', sub: note || 'Sofort', value: mark }], null)
        .replace(U.esc(mark), inputHtml);
      // The note can change before the redraw (time chosen, appliance not reported yet): D.onTime writes into it.
      rowHtml = rowHtml.replace(/<div class="hui-sub"/, '<div data-dw-note="" class="hui-sub"');
      out += '<div style="height:8px"></div>'
        + '<style>.dw-time .hui-end{pointer-events:auto!important;}'
        + '.dw-time-in{pointer-events:auto;min-height:40px;box-sizing:border-box;padding:0 12px;border:none;outline:none;border-radius:999px;'
        + 'font:600 15px/1 var(--primary-font-family, system-ui);font-variant-numeric:tabular-nums;'
        + 'color:var(--casora-popup-tiles-text-primary, var(--primary-text-color));'
        + 'background:var(--casora-soft-control-fill, rgba(140,115,90,0.10));color-scheme:light dark;-webkit-appearance:none;appearance:none;}'
        + '.dw-time-in:focus-visible{box-shadow:0 0 0 2px var(--casora-popup-ui-accent, #276B64);}</style>'
        + '<div class="dw-time">' + rowHtml + '</div>';
    }
    return out;
  };

  /* Sub page „Nachfüllen & Pflege“ with every single value (from the summary row, blueprint v2). */
  (window._casoraPages || (window._casoraPages = {}))['dish-care'] = function (st) {
    var c = D._c[st], H = window._casoraHH;
    if (!c || !H) return;
    H.page('Nachfüllen & Pflege', D.watch(c), 'const c = ' + JSON.stringify(c) + ';\nreturn window._casoraLaundry ? window._casoraLaundry.inner("d_care_all", c, states) : "";', c.st);
  };
  D.inner = function (kind, c, states) {
    var UI = window._casoraUI;
    if (!UI) return '';
    D._c[c.st] = c;
    var s = L.state(states, c.st);
    var active = s[2];
    var raw = String((states[c.st] || {}).state || '').toLowerCase().replace(/^bsh\.common\.enumtype\.operationstate\./, '');
    var d = L.data[c.st] || {};
    var rem = minutes(states, c.remaining);
    var doorOpen = isOpen(states, c.door);

    /* „Jetzt starten · Eco 50°“ (blueprint v2 rule 4): the main action – a pill under the header (d_go) or, in
       popup v3, the stage pill (d_stage). null while running or without a start button. */
    var goAct = function () {
      if (active) return null;
      var infoG = D.numInfo(states, c.startIn);
      var tG = infoG ? D.target(c, states) : null;
      var delayG = tG ? Math.max(0, Math.round((tG.at - Date.now()) / 1000)) : (infoG ? infoG.secs : 0);
      var goG = D.startSvc(c, states, delayG);
      if (!goG) return null;
      var remoteG = c.remote && states[c.remote] ? states[c.remote].state : null;
      var rStartG = c.remoteStart && states[c.remoteStart] ? states[c.remoteStart].state : null;
      var whyG = remoteG === 'monitoring' || rStartG === 'off' ? 'Fernstart am Gerät nicht erlaubt' : doorOpen ? 'Tür ist offen' : null;
      var spG = progName(U.str(states, c.sel), states[c.sel]);
      var lblG = tG ? (nextDay(tG.at) ? 'Morgen um ' : 'Um ') + U.clock(new Date(tG.at)) + ' starten' : delayG ? 'Zeitversetzt starten' : 'Jetzt starten';
      return { text: lblG, sub: whyG || [spG, !tG && delayG ? 'startet in ' + U.dur(delayG / 60) : null].filter(Boolean).join(' · ') || null,
        icon: 'mdi:play', primary: true, disabled: !!whyG, why: whyG, attrs: whyG ? null : { 'data-dish-go': JSON.stringify(goG), 'data-dish-ask': spG || lblG } };
    };

    if (kind === 'd_hero' || kind === 'd_stage' || kind === 'd_status3') {
      var prog = progName(U.str(states, c.program), states[c.program]) || progName(U.str(states, c.sel), states[c.sel]);
      var ph = PHASE[U.str(states, c.phase)] || null;
      var sub = [], value = s[0], unit = null, tone = s[1];
      if (active && rem != null && rem > 0) {
        var h = Math.floor(rem / 60), m = Math.round(rem % 60);
        value = h ? h + ':' + (m < 10 ? '0' : '') + m : String(m);   // display-zone: duration, time left
        unit = h ? 'Std. übrig' : 'Min. übrig';
        sub.push(ph || s[0]);
        if (prog) sub.push(prog);
      } else if (active) {
        if (ph) sub.push(ph);
        if (prog) sub.push(prog);
      } else if (raw === 'finished') {
        var lc = (states[c.st] || {}).last_changed;
        if (lc) sub.push('seit ' + U.clock(new Date(lc)) + ' Uhr');
        tone = 'good';
      } else {
        if (prog) sub.push(prog + (rem > 0 ? ' · ca. ' + U.dur(rem) : ''));
        tone = null;
      }
      if (doorOpen) sub.push('Tür offen');
      var todo = D.todo(c, states);
      if (!active && todo.length) { sub.push(todo.map(function (t) { return t[0]; }).join(', ')); tone = todo.some(function (t) { return t[1] === 'bad'; }) ? 'bad' : 'warn'; }
      /* Popup v3 (richtlinien §4 S4): time left (or the state) as the value, the head's words under it; running: the
         bar and „% · Fertig gegen …“ from the former bar; before the start „Jetzt starten · Eco 50°“ as the pill (a
         blocked start keeps its reason as the line under the bar). */
      /* Popup v3 status line like laundry (status3): Casora's word for the state in its tone, not HA's („Run“). */
      if (kind === 'd_status3') return UI.hero({ value: s[0], valueTone: tone === 'warn' || tone === 'bad' ? tone : null, center: true });
      if (kind === 'd_stage') {
        var pctS = active ? U.num(states, c.progress) : null;
        var endS = active && rem != null && rem > 0 ? 'Fertig gegen ' + U.clock(new Date(Date.now() + rem * 60000)) + ' Uhr' : null;
        var g = goAct();
        // The bottom moon only says what it does: „Start“ before, „Pause“ / „Fortsetzen“ while running (when the
        // integration has the button) – when and which programme stand in the centre, not in the moon.
        var pausedS = s[3] === 'pause';
        var okBtn = function (e) { return !!(e && states[e] && states[e].state !== 'unavailable'); };
        var actS = !active ? (g && !g.disabled ? Object.assign({}, g, { text: 'Start', sub: null }) : null)
          : pausedS ? (okBtn(c.resume) ? { text: 'Fortsetzen', icon: 'mdi:play', primary: true, svc: { domain: 'button', service: 'press', target: { entity_id: c.resume } } } : null)
          : (okBtn(c.pause) ? { text: 'Pause', icon: 'mdi:pause', primary: true, svc: { domain: 'button', service: 'press', target: { entity_id: c.pause } } } : null);
        // Dial (richtlinien §4.8): 2–4 programmes as moons before the start, „Start“ the bottom moon.
        var selM = c.sel && states[c.sel], optsM = selM ? ((selM.attributes || {}).options || []) : [];
        var moonsM = !active && optsM.length >= 2 && optsM.length <= 4 ? optsM.map(function (o) {
          return { icon: progIcon(o), text: progName(o, selM), active: selM.state === o,
            svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.sel } } };
        }) : null;
        return UI.stage('progress', { value: value, unit: unit || '', word: sub.join(' · ') || null,
          progress: pctS != null ? Math.max(0, Math.min(1, pctS / 100)) : null,
          program: active ? [pctS != null ? Math.round(pctS) + ' %' : null, endS].filter(Boolean).join(' · ') || null
            : (g && g.why ? g.text + ' · ' + g.why : g && g.text !== 'Jetzt starten' ? g.text : null),
          action: actS, moons: moonsM,
          state: raw === 'unavailable' || raw === 'unknown' || !states[c.st] ? 'na' : null });
      }
      return UI.hero({ value: value, unit: unit, sub: sub.join(' · ') || null, subTone: tone, center: true });
    }

    var SF = !!(window._casoraHH && window._casoraHH.on());
    var stopOk = c.stop && states[c.stop] && states[c.stop].state !== 'unavailable';
    var stopSvc = { domain: 'button', service: 'press', target: { entity_id: c.stop } };
    var endTxt = rem != null && rem > 0 ? 'Fertig gegen ' + U.clock(new Date(Date.now() + rem * 60000)) + ' Uhr' : null;

    /* Soft 1.1.2 (direction A): progress as a slim bar under the header. */
    if (kind === 'd_pbar') {
      if (!active || !SF) return '';
      var pctB = U.num(states, c.progress);
      if (pctB == null) return '';
      return window._casoraHH.pbar({ pct: pctB, left: Math.round(pctB) + ' %', right: endTxt || '' });
    }
    /* Soft 1.1.2: „Programm abbrechen“ as a calm pill at the end of the column. */
    if (kind === 'd_abort') {
      if (!active || !SF || !stopOk) return '';
      return window._casoraHH.pill({ label: 'Programm abbrechen', icon: 'mdi:stop', svc: stopSvc, confirm: 'Abbrechen' });
    }

    if (kind === 'd_run') {
      if (!active) return '';
      var rows = [];
      var pct = U.num(states, c.progress);
      /* Soft: progress is at the bar, phase and program in the header, cancel is the pill. */
      if (SF) {
        var est = [[c.energyEst, 'Energie', 'mdi:lightning-bolt-outline'], [c.waterEst, 'Wasser', 'mdi:water-outline']].map(function (x) {
          var n = U.num(states, x[0]);
          return n == null ? null : { name: x[1], icon: x[2], pct: n };
        }).filter(Boolean);
        return est.length ? window._casoraHH.label('Durchgang') + window._casoraHH.forecast('Prognose für dieses Programm', est) : '';
      }
      if (pct != null) rows.push({ icon: 'mdi:progress-clock', iconTone: 'accent', label: 'Fortschritt', sub: endTxt,
        value: Math.round(pct) + ' %', bar: Math.max(0, Math.min(1, pct / 100)), barTone: 'accent' });
      var phn = PHASE[U.str(states, c.phase)];
      if (phn) rows.push({ icon: 'mdi:water-sync', iconTone: 'accent', label: 'Phase', value: phn });
      var pr = U.str(states, c.program);
      rows.push({ icon: progIcon(pr), iconTone: 'accent', label: 'Programm', value: progName(pr, states[c.program]) || '—' });
      [[c.energyEst, 'Energiebedarf', 'mdi:lightning-bolt-outline'], [c.waterEst, 'Wasserbedarf', 'mdi:water-outline']].forEach(function (x) {
        var n = U.num(states, x[0]);
        if (n != null) rows.push({ icon: x[2], iconTone: 'accent', label: x[1], sub: 'Prognose für dieses Programm', value: Math.round(n) + ' %', bar: n / 100, barTone: 'good' });
      });
      if (stopOk) rows.push({ icon: 'mdi:stop', iconTone: 'bad', label: 'Programm abbrechen', svc: stopSvc, confirm: 'Abbrechen' });
      return UI.group(rows, 'Durchgang');
    }

    /* Blueprint v2 (rule 4): „Jetzt starten · Eco 50°“ as the main action, filled in the device colour, first thing
       under the header (before: a row on the right, on the phone below eight programmes). */
    if (kind === 'd_go') {
      if (active || !SF) return '';
      var gA = goAct();
      return gA ? UI.actions([gA]) : '';
    }

    if (kind === 'd_prog' || kind === 'd_start') {
      if (active) return '';
      /* Soft: the program choice stands alone on the left, „Start“ (start row level with the program row,
         start time below) is its own block „d_start“ on the right (issue #77). Standard: both on the left. */
      /* Popup v3 (richtlinien §5): 2–4 programs as quick tiles (select_option, the chosen one marked); more keep the
         expandable program list (its „Alle“ is the list itself). */
      var selQ = c.sel && states[c.sel], optsQ = selQ ? ((selQ.attributes || {}).options || []) : [];
      // v3: 2–4 programmes are the dial's moons (d_stage).
      if (kind === 'd_prog' && SF && D.v3() && UI.quick && optsQ.length >= 2 && optsQ.length <= 4) return '';
      var progHtml = kind === 'd_prog' ? D.progPick(c, states) : '';
      if (kind === 'd_prog' && SF) return progHtml;
      var startHtml = D.startPart(c, states);
      return [progHtml, startHtml].filter(Boolean).join('<div style="height:18px"></div>');
    }

    if (kind === 'd_opts') {
      var ro = c.opts.filter(function (o) { return states[o[0]] && states[o[0]].state !== 'unavailable'; }).map(function (o) {
        var on = states[o[0]].state === 'on';
        /* Blueprint v2 (rule 6): a real switch instead of the word „An“. */
        return UI.row.toggle({ icon: o[2], label: o[1], on: on, entity: o[0] });
      });
      return ro.length ? UI.section('control', ro, 'Optionen') : '';
    }

    if (kind === 'd_alerts') {
      var al = c.probs.filter(function (p) { return states[p[0]] && states[p[0]].state === 'on'; })
        .map(function (p) { return { icon: p[2], iconTone: 'bad', label: p[1], value: 'Prüfen', valueTone: 'bad' }; });
      var ma = message(states, c);
      if (Array.isArray(ma)) al.push({ icon: ma[1], iconTone: 'bad', label: ma[0], value: 'Prüfen', valueTone: 'bad' });
      return al.length ? UI.group(al, 'Hinweise') : '';
    }

    if (kind === 'd_care' || kind === 'd_care_all') {
      var rc = [];
      [[D.fill(states, c.salt, c.saltLow, c.saltLack), 'Regeneriersalz', 'mdi:shaker-outline'],
       [D.fill(states, c.rinse, c.rinseLow, c.rinseLack), 'Klarspüler', 'mdi:water-opacity']].forEach(function (x) {
        var v = x[0] && LEVEL[x[0]];
        if (v) rc.push({ icon: x[2], iconTone: v[1] || 'good', label: x[1], sub: v[1] ? 'Bitte nachfüllen' : null,
          value: v[0], valueTone: v[1], bar: v[2], barTone: v[1] || 'good' });
      });
      var onB = function (e) { return onEv(states, e); };
      // The message sensor names only the most urgent message: it can say „due“, never „clean“.
      var mc = message(states, c);
      if (c.smartFilter || c.filterCheck || mc === 'filter') {
        var fdue = onB(c.smartFilter) || onB(c.filterCheck) || mc === 'filter';
        rc.push({ icon: 'mdi:air-filter', iconTone: fdue ? 'warn' : 'good', label: 'Filter', sub: fdue ? 'Herausnehmen und ausspülen' : null,
          value: fdue ? 'Reinigen' : 'Sauber', valueTone: fdue ? 'warn' : null });
      }
      var cr = U.num(states, c.care);
      var mdue = onB(c.machineCare) || onB(c.machineFilter) || mc === 'care' || cr === 0;
      if (cr != null || c.machineCare || c.machineFilter || mdue) rc.push({ icon: 'mdi:spray-bottle', iconTone: mdue ? 'warn' : 'good', label: 'Maschinenpflege',
        sub: mdue ? 'Programm „Maschinenpflege“ mit Reiniger starten' : (cr != null ? 'In ' + Math.round(cr) + ' Durchgängen' : null),
        value: mdue ? 'Fällig' : null, valueTone: mdue ? 'warn' : null });
      /* Blueprint v2: desktop like phone – what is due as rows, else one row „Alles aufgefüllt“ whose sub line names
         the next care; › opens the single values on a sub page (vermisst: the full bars stay one tap away). */
      if (SF && rc.length && kind === 'd_care') {
        var dueR = rc.filter(function (r) { return r.valueTone; });
        if (dueR.length) return UI.group(dueR, 'Nachfüllen & Pflege');
        var okBits = [], careRow = rc.filter(function (r) { return r.label === 'Maschinenpflege'; })[0];
        if (rc.some(function (r) { return r.label === 'Regeneriersalz' || r.label === 'Klarspüler'; })) okBits.push('Salz, Klarspüler voll');
        if (careRow && careRow.sub) okBits.push('Pflege ' + careRow.sub.charAt(0).toLowerCase() + careRow.sub.slice(1));
        return UI.group([{ icon: 'mdi:check-circle-outline', iconTone: 'good', label: 'Alles aufgefüllt',
          sub: okBits.join(' · ') || null, page: 'dish-care|' + c.st }], 'Nachfüllen & Pflege');
      }
      return rc.length ? UI.group(rc, 'Nachfüllen & Pflege') : '';
    }

    if (kind === 'd_stats') {
      var rs = [];
      var a = (c.starts && states[c.starts] && states[c.starts].attributes) || {};
      var n = U.num(states, c.starts);
      if (a['Last Start']) {
        var t0 = new Date(a['Last Start']), t1 = a['Last End'] ? new Date(a['Last End']) : null;
        var lk = d.lastKwh;
        rs.push({ icon: 'mdi:history', iconTone: DIM, label: 'Letzter Durchgang',
          sub: U.day(t0) + ', ' + U.clock(t0) + ' Uhr' + (t1 && t1 > t0 ? ' · ' + U.dur((t1 - t0) / 60000) : ''),
          value: lk != null && lk > 0 ? U.kwh(lk) : null });
        if (lk != null && lk > 0 && c.price != null) rs.push({ icon: 'mdi:currency-eur', iconTone: DIM, label: 'Kosten letzter Durchgang', value: U.eur(lk * c.price) });
      }
      if (n != null) rs.push({ icon: 'mdi:counter', iconTone: 'accent', label: 'Starts insgesamt', value: String(Math.round(n)) });
      /* Soft 1.1.2: „Verlauf“ (while running on the left under the cycle, else under „Mehr“). */
      return rs.length ? UI.group(rs, SF ? 'Verlauf' : 'Statistik') : '';
    }

    if (kind === 'd_device') {
      var rd = [];
      var SFd = window._casoraHH && window._casoraHH.on();
      /* Soft (declutter): door is in the head; connection/remote start go, the switches stay (under „Mehr“). */
      if (c.door && states[c.door] && !SFd) rd.push({ icon: doorOpen ? 'mdi:door-open' : 'mdi:door-closed', iconTone: doorOpen ? 'warn' : DIM,
        label: 'Tür', value: doorOpen ? 'Geöffnet' : 'Geschlossen', valueTone: doorOpen ? 'warn' : null });
      if (c.conn && states[c.conn] && !SFd) { var cn = states[c.conn].state === 'on';
        rd.push({ icon: cn ? 'mdi:wifi' : 'mdi:wifi-off', iconTone: cn ? DIM : 'bad', label: 'Verbindung', value: cn ? 'Verbunden' : 'Getrennt', valueTone: cn ? null : 'bad' }); }
      if (c.remote && states[c.remote] && !SFd) rd.push({ icon: 'mdi:remote', iconTone: DIM, label: 'Fernstart', value: REMOTE[states[c.remote].state] || states[c.remote].state });
      if (c.power_sw && states[c.power_sw] && states[c.power_sw].state !== 'unavailable') { var ps = states[c.power_sw].state === 'on';
        rd.push(UI.row.toggle({ icon: 'mdi:power', label: 'Eingeschaltet', on: ps, entity: c.power_sw, confirm: ps && active ? 'Ausschalten' : null })); }
      if (c.light && states[c.light] && states[c.light].state !== 'unavailable') { var li = states[c.light].state === 'on';
        rd.push(UI.row.toggle({ icon: 'mdi:led-on', label: 'Info-Licht am Boden', on: li, entity: c.light })); }
      /* „Weitere Einstellungen“ (issue #77) is the popup's last section now (HH.layout settings); standard design keeps it here. */
      if (c.st && states[c.st] && !SFd) rd.push(UI.settingsRow(c.st));
      return rd.length ? UI.group(rd, 'Gerät') : '';
    }
    return '';
  };

  /* Lazy plates (d_hero/d_stats) go through L.paint → L.inner */
  var prevInner = L.inner;
  L.inner = function (kind, c, states) { return kind.indexOf('d_') === 0 ? D.inner(kind, c, states) : prevInner(kind, c, states); };

  /* ── Tile ── */
  D.tile = function (entity, V, states, hass) {
    var c = D.resolve(entity, V, states, hass);
    var s = L.state(states, c.st);
    if (s[2]) {
      // Paused or in need of help: that word, not the phase it stopped in.
      if (s[1] === 'warn' || s[1] === 'bad') return s[0];
      // No time left on the tile (23.09.) – it is in the popup.
      return PHASE[U.str(states, c.phase)] || s[0];
    }
    var todo = D.todo(c, states);
    return todo.length ? s[0] + ' · ' + todo[0][0] + (todo.length > 1 ? ' +' + (todo.length - 1) : '') : s[0];
  };
  // Programme, time left and end on a large running tile, like the washing machine's (#425).
  D.moreLines = function (entity, V, states, hass) {
    var c = D.resolve(entity, V, states, hass), s = L.state(states, c.st), OV = window._casoraOven;
    if (!s[2] || (OV && OV.is(hass, c.st))) return [];
    var prog = progName(U.str(states, c.program), states[c.program]) || progName(U.str(states, c.sel), states[c.sel]);
    return L.runLines(prog, null, minutes(states, c.remaining), s[0]);
  };
  D.more = function (entity, V, states, hass) { return L.linesHtml(D.moreLines(entity, V, states, hass)); };
  D.tileHtml = function (entity, V, states, hass, fit) {
    var s = L.state(states, D.resolve(entity, V, states, hass).st);
    return L.face(fit(D.tile(entity, V, states, hass)), D.moreLines(entity, V, states, hass), s, V);
  };
  D.level = function (entity, V, states, hass) {
    var c = D.resolve(entity, V, states, hass);
    if (L.state(states, c.st)[2]) return 0;
    var todo = D.todo(c, states);
    return todo.some(function (t) { return t[1] === 'bad'; }) ? 2 : todo.length ? 1 : 0;
  };

  /* ── Popup ── */
  D.popup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    if (!UI || !entity) return { type: 'vertical-stack', cards: [] };
    // An oven on a dishwasher tile (Home Connect ovens report the same operation_state): the oven's own popup.
    var OV = window._casoraOven;
    if (OV && OV.is(hass, (variables && variables.appliance_state) || entity.entity_id)) {
      return OV.popup((variables && variables.appliance_state) || entity.entity_id, states, hass);
    }
    var c = D.resolve(entity, variables, states, hass);
    var d0 = L.data[c.st];
    L.fetch(c, hass, !d0 || !d0.ts || Date.now() - d0.ts > 10000);
    D.fetchLast(c, hass);
    var _c = JSON.stringify(c);
    var watch = D.watch(c);
    var fields = {}, fstyle = {};
    var add = function (k, v) { fields[k] = v; fstyle[k] = [{ 'justify-self': 'stretch' }]; };
    var tpl = function (kind, async) {
      return '[[[ const c = ' + _c + '; return window._casoraLaundry ? window._casoraLaundry.' + (async ? 'slot' : 'inner')
        + "('" + kind + "', c, states) : ''; ]]]";
    };
    add('hero', tpl('d_hero', true));

    var active = L.state(states, c.st)[2];
    if (typeof window._hpChartCfg === 'function' && c.power) {
      window._hpChartCfg(c.power, 'Leistung', active ? '4h' : '24h', c.color, 120);
      if (c.volt) window._hpChartCfg(c.volt, 'Spannung', '24h', 'var(--cink3)', 120);
      if (c.amp) window._hpChartCfg(c.amp, 'Stromstärke', active ? '4h' : '24h', 'c1', 120);
      if (c.energy) {
        /* Consumption per day as bars (statistic change per day), 7 or 30 days. */
        [['hwd7:', '7d'], ['hwd30:', '30d']].forEach(function (x) { window._hpBarCfg(x[0] + c.energy, c.energy, 'Verbrauch pro Tag', x[1], 1); });
      }
      var plate = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
        + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);padding:var(--casora-soft-plate-pad, 14px 10px 6px);';
      add('chart', window._casoraHH && window._casoraHH.on()
        ? window._casoraHH.chart(window._hpChartTitle(c.power), plate.replace('padding:var(--casora-soft-plate-pad, 14px 10px 6px);', ''))
        : '<div style="' + plate + '">'
        + '<div class="hp-ct" style="font-family:var(--primary-font-family,system-ui);font-size:15px;font-weight:600;'
        + 'letter-spacing:-0.01em;color:var(--casora-popup-tiles-text-primary,#fff);text-align:left;padding:0 6px;">'
        + U.esc(window._hpChartTitle(c.power)) + '</div>'
        + '<div class="hp-chart-slot" style="min-height:150px;margin:6px 0 0;"></div></div>');
      if (typeof window._hpChartInit === 'function') window._hpChartInit(c.power);
    }

    add('run', tpl('d_run', false));
    add('prog', tpl('d_prog', false));
    if (window._casoraHH && window._casoraHH.on()) add('start', tpl('d_start', false));
    add('opts', tpl('d_opts', false));
    add('plug', tpl('plug', false));
    add('alerts', tpl('d_alerts', false));
    add('care', tpl('d_care', false));
    add('energy', tpl('energy', true));
    add('stats', tpl('d_stats', true));
    add('device', tpl('d_device', false));

    /* Soft (declutter 01.10.2026): head with time left, on the left program/start time/start or
       cycle, on the right hints and refills (only what is due); options, consumption, statistics,
       device switches and plug under „Mehr“. No power chart. */
    if (window._casoraHH && window._casoraHH.on() && window._casoraHH.layout) {
      var HH = window._casoraHH;
      var f2 = { hero: fields.hero, run: fields.run, prog: fields.prog, start: fields.start, alerts: fields.alerts, care: fields.care,
        go: active ? undefined : tpl('d_go', false) };
      /* Issue #77: before the start the options belong to the chosen program – under it on the left, not in „Mehr“. */
      if (!active) f2.opts = fields.opts;
      /* 1.1.2 (direction A): bar under the head (only added while running – empty it costs a
         grid gap on top), cancel pill at the end of the left column. */
      if (active) f2.pbar = tpl('d_pbar', false);
      f2.abort = tpl('d_abort', false);
      /* Popup v3: head, bar and the start pill become one progress stage on top of the left column. */
      var v3D = D.v3();
      if (v3D) { delete f2.pbar; delete f2.go; f2.hero = tpl('d_status3', true); f2.stage = tpl('d_stage', true); }
      /* While running „Verlauf“ (rule 5: right column) – the care list is one row now, the right column has room. */
      if (active) f2.stats = fields.stats;
      var moreD = (active ? ['d_opts', 'energy'] : ['energy', 'd_stats']).concat(['d_device', 'plug']);
      f2.more = HH.moreCard(watch, 'const c = ' + _c + ';\nconst L = window._casoraLaundry, H = window._casoraHH;\n'
        + 'return L && H ? H.more("dish", ' + JSON.stringify(moreD) + '.map(function (k) {'
        + ' return (k === "energy" || k === "d_stats") ? L.slot(k, c, states) : L.inner(k, c, states); })) : "";', c.st);
      return HH.layout({ entity: c.st, watch: watch, fields: f2, top: v3D ? ['hero'] : ['hero', 'pbar'], stage: v3D ? 'stage' : null, quick: v3D ? 'prog' : null,
        /* „Programm abbrechen“ belongs to the running cycle: under the ring; the forecast opens the right column. */
        underStage: ['abort'],
        left: ['go', 'run', 'prog', 'opts', 'abort'], right: ['start', 'alerts', 'care', 'stats', 'more'],
        settings: states[c.st] ? c.st : null, settingsSide: active ? 'left' : 'right' });
    }

    var makeCol = function (keys) {
      return window._casoraColumn(keys, { entity: c.st, watch: watch, field: function (k) { return fields[k]; }, style: function (k) { return fstyle[k]; } });
    };
    /* Left: cycle or program choice + start, options, plug; right: hints, care, consumption, statistics, device. */
    var top = {}, topStyle = {}, topAreas = ['hero'];
    top.hero = { card: makeCol(['hero']) }; topStyle.hero = fstyle.hero;
    if (fields.chart !== undefined) { top.chart = fields.chart; topStyle.chart = fstyle.chart; topAreas.push('chart'); }
    var _sp = window._casoraSplit ? window._casoraSplit('dish', ['run', 'prog', 'opts', 'plug'], ['alerts', 'care', 'energy', 'stats', 'device'], { leftMovable: ['plug'] }) : { left: ['run', 'prog', 'opts', 'plug'], right: ['alerts', 'care', 'energy', 'stats', 'device'] };
    top.left = { card: makeCol(_sp.left) }; topStyle.left = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    top.right = { card: makeCol(_sp.right) }; topStyle.right = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    var narrow = topAreas.concat(['left', 'right']).map(function (k) { return '"' + k + '"'; }).join(' ');
    var wide = topAreas.map(function (k) { return '"' + k + ' ' + k + '"'; }).join(' ') + ' "left right"';
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }',
      'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
      'ha-card.disabled { pointer-events: auto !important; }',
    ].join('\n');
    return {
      type: 'custom:button-card', entity: c.st, triggers_update: [],
      card_mod: { style: wrapperStyle },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: ' + wide + ' !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, 20px) !important; } }',
      tap_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': narrow }, { 'grid-template-columns': 'minmax(0, 1fr)' },
               { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: topStyle,
      },
      custom_fields: top,
    };
  };
})();


// ── 3D printer (casora_popup_3d_printer: Bambu Lab + smart plug) ─────────
// Uses the building blocks of window._casoraLaundry (consumption, plug, loading, chart rows).
(function () {
  if (window._casoraPrint || !window._casoraLaundry) return;
  var L = window._casoraLaundry;
  var U = L.util;
  var P = window._casoraPrint = {};
  var DIM = U.DIM;

  var STATUS = {
    running: ['Druckt', 'accent', true], pause: ['Pausiert', 'warn', true], prepare: ['Vorbereitung', 'accent', true],
    init: ['Vorbereitung', 'accent', true], slicing: ['Slicen', 'accent', true], finish: ['Fertig', 'good', false],
    failed: ['Fehlgeschlagen', 'bad', false], idle: ['Bereit', null, false], offline: ['Offline', 'bad', false],
    unknown: ['Unbekannt', null, false], unavailable: ['Nicht verfügbar', 'bad', false],
  };
  var STEP = {
    printing: 'Druckt', heatbed_preheating: 'Druckbett heizt vor', heating_hotend: 'Düse heizt auf', auto_bed_leveling: 'Bett wird nivelliert',
    bed_level_phase_1: 'Bett wird nivelliert', bed_level_phase_2: 'Bett wird nivelliert', bed_level_high_temperature: 'Bett wird nivelliert',
    scanning_bed_surface: 'Druckbett wird gescannt', inspecting_first_layer: 'Erste Schicht wird geprüft', changing_filament: 'Filamentwechsel',
    filament_loading: 'Filament wird geladen', filament_unloading: 'Filament wird entladen', calibrating_extrusion: 'Extrusion wird kalibriert',
    calibrating_extrusion_flow: 'Fluss wird kalibriert', calibrating_motor_noise: 'Motor wird kalibriert', cleaning_nozzle_tip: 'Düse wird gereinigt',
    homing_toolhead: 'Referenzfahrt', cooling_nozzle: 'Düse kühlt ab', heated_bedcooling: 'Druckbett kühlt ab', waiting_for_heatbed_temperature: 'Wartet auf Druckbett',
    preparing_ams: 'AMS wird vorbereitet', check_material: 'Material wird geprüft', identifying_build_plate_type: 'Druckplatte wird erkannt',
    paused_user: 'Von dir pausiert', paused_filament_runout: 'Filament leer', paused_nozzle_clog: 'Düse verstopft', paused_first_layer_error: 'Fehler in der ersten Schicht',
    paused_front_cover_falling: 'Frontabdeckung prüfen', paused_ams_lost: 'AMS getrennt', paused_nozzle_temperature_malfunction: 'Düsentemperatur gestört',
    paused_heat_bed_temperature_malfunction: 'Betttemperatur gestört', paused_low_fan_speed_heat_break: 'Lüfter zu langsam', paused_skipped_step: 'Schrittverlust',
  };
  var SPEED = { silent: 'Leise', standard: 'Standard', sport: 'Sport', ludicrous: 'Turbo' };
  var NOZZLE = { stainless_steel: 'Edelstahl', hardened_steel: 'Gehärteter Stahl', brass: 'Messing' };
  var PLATE = { textured_plate: 'Texturiert (PEI)', cool_plate: 'Cool Plate', engineering_plate: 'Engineering', eng_plate: 'Engineering',
    hot_plate: 'High Temp', smooth_plate: 'Glatt (PEI)', supertack_plate: 'SuperTack' };
  /* AMS humidity index as ha-bambulab reports it since 2024 (like Bambu Handy/Studio): 1 dry … 5 wet. */
  var humWet = function (idx) { return idx != null && Math.round(idx) >= 4; };
  var humWord = function (idx) {
    if (idx == null) return null;
    idx = Math.round(idx);
    return idx <= 2 ? 'Trocken' : idx === 3 ? 'In Ordnung' : 'Feucht';
  };
  var v3 = function () { return !!(window._casoraDish && window._casoraDish.v3 && window._casoraDish.v3()); };
  var stepName = function (s) {
    if (!s || s === 'idle' || s === 'unknown' || s === 'offline') return null;
    return STEP[s] || s.replace(/^paused_/, 'Pausiert: ').replace(/_/g, ' ');
  };
  var hexRgb = function (h) {
    h = String(h || '').replace('#', '');
    if (h.length < 6) return null;
    return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); });
  };
  /* Tile colour = filament colour; darken very light colours slightly, otherwise the white icon disappears. */
  var swatch = function (h) {
    var c = hexRgb(h);
    if (!c) return DIM;
    var lum = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
    var k = lum > 0.8 ? 0.72 : 1;
    return 'rgb(' + c.map(function (v) { return Math.round(v * k); }).join(',') + ')';
  };

  // Printer entities: fixed variable → device finder (translation_key, language-independent). The field table is
  // casoraDevice.printerFields (00-finder.js), shared with the Studio fields (find.print) and the new-tile finder.

  /* Printer name without an own value (printer_name): the device's name in HA (renamed by the
     user first), else „3D-Drucker“. The template used to say „Bambu P1S“ fixed. */
  var devName = function (hass, eid) {
    var e = eid && hass && hass.entities && hass.entities[eid];
    var d = e && e.device_id && hass.devices && hass.devices[e.device_id];
    return (d && (d.name_by_user || d.name)) || null;
  };
  P.name = function (entity, V, hass) {
    if (V && V.printer_name) return V.printer_name;
    var r = null;
    try { r = P.resolve(entity, V, (hass && hass.states) || {}, hass); } catch (e) { r = null; }
    return (r && r.name) || '3D-Drucker';
  };

  P.resolve = function (entity, V, states, hass) {
    V = V || {};
    var st = V.entity_state || (entity && entity.entity_id);
    // Anchor for the device: the state sensor or the tile entity (template helpers have no device).
    var CD = window.casoraDevice;
    var anchor = [st, entity && entity.entity_id].filter(function (x) { return x && CD && CD.deviceOf(hass, x); })[0];
    // Tile on a template helper without a device: find the printer
    // in the home by its status key (casoraDevice.printerKeys: print status or stage).
    var PK = (CD && CD.printerKeys) || [];
    if (!anchor && CD && hass && hass.entities) {
      anchor = Object.keys(hass.entities).filter(function (k) {
        var e = hass.entities[k];
        return e && e.device_id && PK.indexOf(e.translation_key) >= 0 && states[k];
      }).sort()[0];
    }
    var F = (anchor && CD) ? CD.map(hass, anchor, CD.printerFields || {}) : {};
    var plugF = (anchor && CD) ? (CD.companionPlug(hass, anchor) || {}) : {};
    var f = function (varName, key) { return V[varName] || F[key] || null; };
    var fanList = [[f('_', 'auxFan'), 'Bauteillüfter'],
                   [f('_', 'coolFan'), 'Druckkopflüfter'],
                   [f('_', 'chamberFan'), 'Druckraumlüfter']]
      .filter(function (x) { return x[0] && states[x[0]]; });
    var slots = [V.entity_ams_slot_1, V.entity_ams_slot_2, V.entity_ams_slot_3, V.entity_ams_slot_4].filter(Boolean);
    if (!slots.length && F.slots) slots = F.slots.filter(function (x) { return states[x]; });
    var plug = V.plug_entity || plugF.switch || null;
    // Own plug from the variable: readings of the same device.
    if (V.plug_entity && CD && hass) {
      var pm = CD.map(hass, V.plug_entity, { power: { dc: 'power', domain: 'sensor' }, voltage: { dc: 'voltage', domain: 'sensor' },
        current: { dc: 'current', domain: 'sensor' }, energy: { dc: 'energy', domain: 'sensor' } });
      plugF = { switch: V.plug_entity, power: pm.power, voltage: pm.voltage, current: pm.current, energy: pm.energy };
    }
    // State (work step): fixed variable, else the device's "stage" sensor.
    if (!V.entity_state && F.stage) st = F.stage;
    return {
      st: st, print: true, name: V.printer_name || devName(hass, anchor) || '3D-Drucker', entry: null, dryer: false,
      price: window.casoraPriceKwh ? window.casoraPriceKwh() : null, color: V.chart_color || '#00C3D0',
      status: f('_', 'status'),
      progress: f('entity_progress', 'progress'),
      remaining: f('_', 'remaining'),
      layer: f('entity_layer', 'layer'), layers: f('entity_layers_total', 'layers'),
      task: f('entity_task_name', 'task'), start: f('entity_start_time', 'start'), end: f('entity_end_time', 'end'),
      weight: f('entity_weight', 'weight'), length: f('_', 'length'),
      noz: f('entity_nozzle_temp', 'noz'), nozT: f('entity_nozzle_target', 'nozT'),
      bed: f('entity_bed_temp', 'bed'), bedT: f('entity_bed_target', 'bedT'),
      slots: slots,
      ext: f('_', 'ext'),
      activeSlot: f('entity_active_slot', 'activeSlot'),
      amsHum: f('_', 'amsHum'),
      amsIdx: f('_', 'amsIdx'),
      amsTemp: f('_', 'amsTemp'),
      speedSel: f('_', 'speedSel'),
      speed: f('_', 'speed'),
      fans: fanList,
      usage: f('_', 'usage'), nozSize: f('_', 'nozSize'),
      nozType: f('_', 'nozType'),
      plate: f('_', 'plate'), fw: f('_', 'fw'),
      online: f('_', 'online'), hms: f('_', 'hms'),
      // v3 content (owner 04.11.2026): chamber, fans by role with their speed sensors, cover image, objects.
      chamber: f('_', 'chamber'), chamberT: f('_', 'chamberT'),
      fans3: [[f('_', 'coolFan') || f('_', 'partFan'), f('_', 'coolSpd'), 'Bauteil'], [f('_', 'auxFan'), f('_', 'auxSpd'), 'Zusatz'],
        [f('_', 'chamberFan'), f('_', 'chamberSpd'), 'Druckraum']].filter(function (x) { return (x[0] && states[x[0]]) || (x[1] && states[x[1]]); }),
      cover: f('_', 'cover'), objects: f('_', 'objects'), skipped: f('_', 'skipped'),
      err: f('entity_error', 'err'),
      cam: f('entity_camera', 'cam'), camSw: f('_', 'camSw'), light: f('entity_light', 'light'),
      pause: f('btn_pause', 'pause'), resume: f('btn_resume', 'resume'), stop: f('btn_stop', 'stop'),
      plug: plug,
      power: V.entity_power || plugF.power || null,
      volt: plugF.voltage || null,
      amp: plugF.current || null,
      energy: plugF.energy || null, lock: null,
    };
  };
  // For the tile template: entities without card variables, cached per
  // registry state (the template asks for about 30 fields per draw).
  var autoCache = { reg: null, map: {} };
  P.auto = function (entity, hass) {
    if (!hass) return null;
    var id = (entity && entity.entity_id) || '';
    if (autoCache.reg !== hass.entities) autoCache = { reg: hass.entities, map: {} };
    // Only cache once the device finder is loaded – otherwise an empty result
    // from the first draw would stick until the registry changes.
    if (!autoCache.map[id] || !autoCache.map[id]._finder) {
      var c = P.resolve(entity, {}, hass.states || {}, hass);
      c._finder = !!window.casoraDevice;
      // Plug's daily consumption (tile only)
      var CD = window.casoraDevice, today = null;
      if (c.plug && CD) {
        var pl = CD.entities(hass, c.plug, { children: false });
        today = (pl.filter(function (e) { return e.dc === 'energy' && /_today$/.test(e.entity_id); })[0] || {}).entity_id || null;
      }
      c.energyToday = today;
      autoCache.map[id] = c;
    }
    return autoCache.map[id];
  };
  P.watch = function (c) {
    return [c.st, c.status, c.progress, c.remaining, c.layer, c.layers, c.task, c.start, c.end, c.weight, c.length, c.noz, c.nozT, c.bed, c.bedT,
      c.ext, c.activeSlot, c.amsHum, c.amsIdx, c.amsTemp, c.speedSel, c.speed, c.usage, c.fw, c.online, c.hms, c.err, c.camSw, c.cam, c.light,
      c.pause, c.resume, c.stop, c.plug, c.power, c.volt, c.amp, c.energy, c.chamber, c.chamberT, c.cover, c.objects, c.skipped]
      .concat(c.slots, c.fans.map(function (f) { return f[0]; }), [].concat.apply([], (c.fans3 || []).map(function (f) { return [f[0], f[1]]; })))
      .filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  };
  P.state = function (c, states) {
    var s = (c.status && states[c.status] && states[c.status].state) || 'unknown';
    return STATUS[s] || [s, null, false];
  };

  // The camera now: 'off' (its switch is off), 'dead' (gone, unavailable or no picture yet) or 'on'.
  P.camState = function (c, states) {
    if (c.camSw && states[c.camSw] && states[c.camSw].state === 'off') return 'off';
    var s = c.cam && states[c.cam];
    return !s || s.state === 'unavailable' || !(s.attributes || {}).entity_picture ? 'dead' : 'on';
  };
  P.inner = function (kind, c, states) {
    var UI = window._casoraUI;
    if (!UI) return '';
    if (kind === 'p_camoff') {
      var cs = P.camState(c, states);
      return cs === 'on' || !UI.empty ? '' : UI.empty(cs === 'off' ? { icon: 'mdi:video-off-outline', text: 'Kamera aus' } : { icon: 'mdi:cctv-off', text: 'Kamera offline' });
    }
    var s = P.state(c, states);
    var active = s[2];
    var raw = (c.status && states[c.status] && states[c.status].state) || '';
    var rem = U.num(states, c.remaining);
    if (rem != null) rem = rem * 60;   // Stunden → Minuten
    var step = stepName(U.str(states, c.st));
    var task = U.str(states, c.task);
    var errOn = (c.err && states[c.err] && states[c.err].state === 'on') || (c.hms && states[c.hms] && states[c.hms].state === 'on');

    /* Soft 1.1.2: progress as a slim bar under the header. */
    if (kind === 'p_pbar') {
      var pcB = U.num(states, c.progress);
      if (!active || pcB == null || !(window._casoraHH && window._casoraHH.on())) return '';
      return window._casoraHH.pbar({ pct: pcB, left: Math.round(pcB) + ' %',
        right: rem != null && rem > 0 ? 'Fertig gegen ' + U.clock(new Date(Date.now() + rem * 60000)) + ' Uhr' : '' });
    }
    if (kind === 'p_hero' || kind === 'p_stage') {
      /* Soft (declutter): sub line „Schicht 120/300 · PETG“. 1.1.2 (direction A): while printing the
         time left is the main value like dishwasher/laundry, percent and „Fertig gegen“ at the bar (p_pbar). */
      if (window._casoraHH && window._casoraHH.on()) {
        var pc = U.num(states, c.progress), sl = U.num(states, c.layer), st2 = U.num(states, c.layers);
        var fil = null, actS = U.str(states, c.activeSlot);
        c.slots.concat(c.ext ? [c.ext] : []).forEach(function (id) {
          var a2 = (states[id] && states[id].attributes) || {};
          if (!fil && (a2.active === true || (actS && String(actS) === String(a2.slot || ''))) && a2.type && a2.type !== '?') fil = a2.type;
        });
        var sb = [];
        if (active) {
          if (step && step !== 'Druckt') sb.push(step);
          if (st2) sb.push('Schicht ' + Math.round(sl || 0) + '/' + Math.round(st2));
          if (fil) sb.push(fil);
          if (raw === 'pause') sb.unshift('Pausiert');
        } else {
          /* Blueprint v2 (rule 1): the (often long) job name is the first row of „Zuletzt gedruckt“, not the header. */
          if (raw === 'finish' && c.end && U.str(states, c.end)) sb.push('seit ' + U.clock(new Date(states[c.end].state)) + ' Uhr');
        }
        if (errOn) sb.unshift('Fehler gemeldet');
        sb = sb.slice(0, 2);
        /* Round 2 (B-16): the error is in the state (red), the meta line stays calm. */
        var vH = s[0], uH = null;
        if (active && rem != null && rem > 0) {
          var hH = Math.floor(rem / 60), mH = Math.round(rem % 60);
          if (mH === 60) { hH++; mH = 0; }
          vH = hH ? hH + ':' + (mH < 10 ? '0' : '') + mH : String(mH);
          uH = hH ? 'Std. übrig' : 'Min. übrig';
        }
        /* Popup v3 (richtlinien §4 S4): time left (or the state) as the value, the head's words, the bar with
           „% · Fertig gegen …“ from the former bar; no pill (pause/stop stay in „Steuerung“). */
        /* Dial (owner report 01.11.2026): the centre holds the time left, one fact (error, pause, step or the layer)
           and the end time („Fertig um“, short enough for one line) – two facts plus „53 %“ and „Fertig gegen …“ ran
           into the ring. The percent is the arc,
           the filament stands in „AMS“. */
        if (kind === 'p_stage') {
          var remS = active && rem != null && rem > 0 ? 'Fertig um ' + U.clock(new Date(Date.now() + rem * 60000)) + ' Uhr' : null;
          return UI.stage('progress', { value: vH, unit: uH || '', word: sb[0] || null,
            tone: errOn || raw === 'failed' ? 'bad' : null,
            progress: active && pc != null ? Math.max(0, Math.min(1, pc / 100)) : null,
            program: remS,
            state: raw === 'unavailable' || !states[c.st] || states[c.st].state === 'unavailable' ? 'na' : null });
        }
        return UI.hero({ value: vH, unit: uH, sub: sb.join(' · ') || null,
          valueTone: errOn || s[1] === 'bad' ? 'bad' : null, subTone: raw === 'pause' ? 'warn' : null, center: true });
      }
      var sub = [], value = s[0], unit = null, tone = s[1];
      if (active && rem != null && rem > 0) {
        var h = Math.floor(rem / 60), m = Math.round(rem % 60);
        value = h ? h + ':' + (m < 10 ? '0' : '') + m : String(m);   // display-zone: duration, time left
        unit = h ? 'Std. übrig' : 'Min. übrig';
        sub.push(step && step !== 'Druckt' ? step : s[0]);
      } else if (active && step) sub.push(step);
      if (task) sub.push(active ? task : 'Zuletzt: ' + task);
      if (!active && raw === 'finish' && c.end && U.str(states, c.end)) sub.push('seit ' + U.clock(new Date(states[c.end].state)) + ' Uhr');
      if (errOn) { sub.push('Fehler gemeldet'); tone = 'bad'; }
      return UI.hero({ value: value, unit: unit, sub: sub.join(' · ') || null, subTone: tone, center: true });
    }

    if (kind === 'p_cam') {
      if (!c.cam || !states[c.cam]) return '';
      return '';
    }

    if (kind === 'p_job') {
      var rows = [];
      var pct = U.num(states, c.progress);
      var ly = U.num(states, c.layer), lt = U.num(states, c.layers);
      if (active) {
        if (pct != null) rows.push({ icon: 'mdi:progress-clock', iconTone: 'accent', label: 'Fortschritt',
          sub: rem != null && rem > 0 ? 'Fertig gegen ' + U.clock(new Date(Date.now() + rem * 60000)) + ' Uhr' : null,
          value: Math.round(pct) + ' %', bar: Math.max(0, Math.min(1, pct / 100)), barTone: 'accent' });
        if (lt) rows.push({ icon: 'mdi:layers-triple-outline', iconTone: 'accent', label: 'Schicht', value: Math.round(ly || 0) + ' von ' + Math.round(lt),
          bar: Math.min(1, (ly || 0) / lt), barTone: 'accent' });
        var st0 = U.str(states, c.start);
        if (st0) { var t0 = new Date(st0); rows.push({ icon: 'mdi:clock-start', iconTone: 'accent', label: 'Gestartet', value: U.clock(t0) + ' Uhr',
          sub: 'läuft seit ' + U.dur((Date.now() - t0.getTime()) / 60000) }); }
      }
      if (task) rows.push({ icon: 'mdi:file-outline', iconTone: active ? 'accent' : DIM, label: active ? 'Aufgabe' : 'Letzte Aufgabe', sub: task });
      var w = U.num(states, c.weight), le = U.num(states, c.length);
      if (w != null && w > 0) rows.push({ icon: 'mdi:weight-gram', iconTone: active ? 'accent' : DIM, label: 'Filament',
        sub: le != null && le > 0 ? U.f(le, 1) + ' m' : null, value: U.f(w, 1) + ' g' });
      /* Soft (declutter): progress and layer are in the head – here only end, start, task, filament. */
      if (window._casoraHH && window._casoraHH.on()) {
        /* 1.1.2: „Fertig gegen“ sits at the bar under the head (p_pbar). */
        rows = rows.filter(function (r) { return r.label !== 'Fortschritt' && r.label !== 'Schicht'; });
        return rows.length ? UI.group(rows, active ? 'Druck' : 'Zuletzt gedruckt') : '';
      }
      return rows.length ? UI.group(rows, active ? 'Druck' : 'Zuletzt gedruckt') : '';
    }

    if (kind === 'p_ctrl') {
      var ok = function (e) { return e && states[e] && states[e].state !== 'unavailable'; };
      var rc = [];
      if (raw === 'pause' && ok(c.resume)) rc.push({ icon: 'mdi:play', iconTone: 'good', label: 'Fortsetzen', svc: { domain: 'button', service: 'press', target: { entity_id: c.resume } } });
      else if (active && ok(c.pause)) rc.push({ icon: 'mdi:pause', iconTone: 'warn', label: 'Pausieren', svc: { domain: 'button', service: 'press', target: { entity_id: c.pause } } });
      if (active && ok(c.stop)) rc.push({ icon: 'mdi:stop', iconTone: 'bad', label: 'Druck abbrechen', sub: 'Lässt sich nicht fortsetzen',
        svc: { domain: 'button', service: 'press', target: { entity_id: c.stop } }, confirm: 'Abbrechen' });
      if (c.light && states[c.light]) { var lo = states[c.light].state === 'on';
        rc.push(UI.row.toggle({ icon: 'mdi:led-strip-variant', label: 'Druckraumlicht', on: lo, entity: c.light })); }
      if (c.camSw && states[c.camSw] && states[c.camSw].state !== 'unavailable') { var co = states[c.camSw].state === 'on';
        rc.push(UI.row.toggle({ icon: 'mdi:video-outline', label: 'Kamera', on: co, entity: c.camSw })); }
      var out = rc.length ? UI.group(rc, 'Steuerung') : '';
      var sp = c.speedSel && states[c.speedSel];
      /* Soft: speed sits under „Mehr“ (p_speed). */
      if (sp && sp.state !== 'unavailable' && !(window._casoraHH && window._casoraHH.on())) {
        var spSeg = UI.segments(((sp.attributes || {}).options || []).map(function (o) {
          return { label: SPEED[o] || o, active: sp.state === o, svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.speedSel } } };
        }), 'Geschwindigkeit');
        out += '<div style="height:18px"></div>' + (window._casoraHH && window._casoraHH.on() ? window._casoraHH.dense(spSeg) : spSeg);
      }
      return out;
    }

    if (kind === 'p_speed') {
      var sp2 = c.speedSel && states[c.speedSel];
      if (!sp2 || sp2.state === 'unavailable') return '';
      return window._casoraHH.dense(UI.segments(((sp2.attributes || {}).options || []).map(function (o) {
        return { label: SPEED[o] || o, active: sp2.state === o, svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.speedSel } } };
      }), 'Geschwindigkeit'));
    }

    if (kind === 'p_temp') {
      var rt = [];
      /* The sensor's unit (°C/°F), else °C. */
      var tu = function (id) { return (states[id] && states[id].attributes && states[id].attributes.unit_of_measurement) || '°C'; };
      var trow = function (id, tid, label, icon) {
        var v = U.num(states, id);
        if (v == null) return;
        var tg = U.num(states, tid);
        var heating = tg != null && tg > 0;
        rt.push({ icon: icon, iconTone: heating ? (Math.abs(tg - v) > 2 ? 'warn' : 'bad') : DIM, label: label,
          sub: heating ? 'Ziel ' + Math.round(tg) + ' ' + tu(tid) : null, value: Math.round(v) + ' ' + tu(id),
          bar: heating ? Math.max(0, Math.min(1, v / tg)) : null, barTone: 'warn', entity: id });
      };
      trow(c.noz, c.nozT, 'Düse', 'mdi:printer-3d-nozzle-heat-outline');
      trow(c.bed, c.bedT, 'Druckbett', 'mdi:radiator');
      var fanRows = c.fans.map(function (f) {
        var st = states[f[0]], on = st.state === 'on', p = (st.attributes || {}).percentage;
        return { icon: 'mdi:fan', iconTone: on ? 'accent' : DIM, label: f[1], value: on && p != null ? p + ' %' : 'Aus' };
      });
      var SFt = window._casoraHH && window._casoraHH.on();
      var out2 = rt.length ? (SFt ? UI.group(rt, 'Temperaturen') : L.wrap(UI.group(rt, 'Temperaturen').replace(/data-casora-mi="/g, 'data-hp-metric="'))) : '';
      if (active || fanRows.some(function (r) { return r.value !== 'Aus'; })) out2 += (out2 ? '<div style="height:18px"></div>' : '') + UI.group(fanRows, 'Lüfter');
      return out2;
    }

    if (kind === 'p_ams') {
      var act = U.str(states, c.activeSlot);
      var rows2 = c.slots.concat(c.ext ? [c.ext] : []).map(function (id, i) {
        var st = states[id];
        if (!st) return null;
        var a = st.attributes || {};
        if (a.empty && id === c.ext) return null;
        var on = a.active === true || (act && String(act) === String(a.slot || ''));
        var r = typeof a.remain === 'number' && a.remain >= 0 ? a.remain : null;
        var lbl = a.empty ? 'Leer' : (a.name || st.state);
        return { icon: on ? 'mdi:printer-3d-nozzle' : 'mdi:circle-slice-8', iconTone: a.empty ? DIM : swatch(a.color),
          label: (id === c.ext ? 'Extern · ' : 'Slot ' + (a.slot || i + 1) + ' · ') + lbl,
          sub: [a.type && a.type !== '?' ? a.type : null, on ? 'Wird genutzt' : null].filter(Boolean).join(' · ') || null,
          value: r != null ? r + ' %' : null, valueTone: r != null && r <= 15 ? 'warn' : null,
          bar: r != null ? r / 100 : null, barTone: r != null && r <= 15 ? 'warn' : 'good' };
      }).filter(Boolean);
      var hum = U.num(states, c.amsHum), idx = U.num(states, c.amsIdx), at = U.num(states, c.amsTemp);
      if (hum != null) rows2.push({ icon: 'mdi:water-percent', iconTone: humWet(idx) ? 'warn' : 'accent', label: 'Luftfeuchtigkeit im AMS',
        sub: idx != null ? 'Stufe ' + Math.round(idx) + ' von 5' + (humWet(idx) ? ' · Trockenmittel tauschen' : '') : null,
        value: Math.round(hum) + ' %', entity: c.amsHum });
      if (at != null) rows2.push({ icon: 'mdi:thermometer', iconTone: DIM, label: 'Temperatur im AMS', value: U.f(at, 1) + ' ' + ((states[c.amsTemp] && states[c.amsTemp].attributes.unit_of_measurement) || '°C') });
      if (window._casoraHH && window._casoraHH.on()) return rows2.length ? UI.group(rows2, 'Filament') : '';
      return rows2.length ? L.wrap(UI.group(rows2, 'Filament').replace(/data-casora-mi="/g, 'data-hp-metric="')) : '';
    }

    if (kind === 'p_alerts') {
      var al = [];
      if (c.online && states[c.online] && states[c.online].state !== 'on') al.push({ icon: 'mdi:wifi-off', iconTone: 'bad', label: 'Drucker offline' });
      if (c.err && states[c.err] && states[c.err].state === 'on') al.push({ icon: 'mdi:alert-circle-outline', iconTone: 'bad', label: 'Druckfehler' });
      if (c.hms && states[c.hms] && states[c.hms].state === 'on') {
        var n = (states[c.hms].attributes || {}).Count;
        al.push({ icon: 'mdi:alert-outline', iconTone: 'bad', label: 'Gerätemeldung (HMS)', sub: 'Details in der Bambu-App', value: n ? String(n) : null, valueTone: 'bad' });
      }
      /* v3 (owner 04.11.2026): the update hint at rest – while printing nothing to do about it. */
      if (c.fw && states[c.fw] && states[c.fw].state === 'on' && (!(window._casoraHH && window._casoraHH.on()) || (v3() && !active)))
        al.push({ icon: 'mdi:update', iconTone: 'warn', label: 'Firmware-Update verfügbar',
        value: (states[c.fw].attributes || {}).latest_version || null });
      return al.length ? UI.group(al, 'Hinweise') : '';
    }

    /* ── Popup v3 content (owner 04.11.2026: „ein bisschen nackig, vielleicht ein bisschen mehr Infos“). v3 has no
       „Mehr“: what the printer reports stands in calm sections, each only with what exists. ── */
    var unitOf = function (id) { return (states[id] && states[id].attributes && states[id].attributes.unit_of_measurement) || '°C'; };
    if (kind === 'p_temp3') {
      /* Now as the value, the target as the sub line; below the target „Heizt auf“ in the warm tone. At rest only
         while still warm (cooling down), fans only while printing. */
      var r3 = [];
      var hot = { noz: 40, bed: 35, chamber: 35 };
      [[c.noz, c.nozT, 'Düse', 'mdi:printer-3d-nozzle-heat-outline', hot.noz], [c.bed, c.bedT, 'Druckbett', 'mdi:radiator', hot.bed],
        [c.chamber, c.chamberT, 'Druckraum', 'mdi:thermometer', hot.chamber]].forEach(function (x) {
        var v = U.num(states, x[0]);
        if (v == null) return;
        var tg = U.num(states, x[1]), on = tg != null && tg > 0;
        if (!active && !on && v < x[4]) return;
        var below = on && v < tg - 2;
        r3.push({ icon: x[3], iconTone: below ? 'warn' : on ? 'accent' : DIM, label: x[2], value: Math.round(v) + ' ' + unitOf(x[0]),
          sub: on ? (below ? 'Heizt auf · ' : '') + 'Ziel ' + Math.round(tg) + ' ' + unitOf(x[1]) : (!active ? 'Kühlt ab' : null) });
      });
      if (active && r3.length) {
        var fp = (c.fans3 || []).map(function (x) {
          var fs = x[0] && states[x[0]], p = null;
          if (fs && fs.state !== 'unavailable') p = fs.state === 'on' ? Number((fs.attributes || {}).percentage) || 0 : 0;
          else p = U.num(states, x[1]);
          return p == null ? null : x[2] + ' ' + Math.round(p) + ' %';
        }).filter(Boolean);
        if (fp.length) r3.push({ icon: 'mdi:fan', iconTone: DIM, label: 'Lüfter', sub: fp.join(' · ') });
      }
      return r3.length ? UI.group(r3, 'Temperaturen') : '';
    }

    if (kind === 'p_ams3') {
      /* Slots as rows: the filament's name, colour as the icon plate, slot and type below, the remaining amount; the
         slot in use says so (not only by colour). The AMS air as one row with a word; the external spool only in use. */
      var actA = U.str(states, c.activeSlot);
      var inUse = function (a) { return a.active === true || (actA && actA !== 'none' && a.slot != null && String(actA) === String(a.slot)); };
      var rA = c.slots.map(function (id, i) {
        var st = states[id];
        if (!st) return null;
        var a = st.attributes || {};
        var slot = 'Slot ' + (a.slot || i + 1);
        if (a.empty) return { icon: 'mdi:circle-outline', iconTone: DIM, label: 'Leer', sub: slot };
        var on = inUse(a), rm = typeof a.remain === 'number' && a.remain >= 0 && a.remain_enabled !== false ? a.remain : null;
        return { icon: on ? 'mdi:printer-3d-nozzle' : 'mdi:circle-slice-8', iconTone: swatch(a.color), label: a.name || st.state,
          sub: [slot, a.type && a.type !== '?' ? a.type : null, on ? 'Wird genutzt' : null].filter(Boolean).join(' · '),
          value: rm != null ? Math.round(rm) + ' %' : null, valueTone: rm != null && rm <= 15 ? 'warn' : null };
      }).filter(Boolean);
      var ea = c.ext && states[c.ext] && states[c.ext].attributes;
      if (ea && !ea.empty && inUse(ea)) {
        rA.push({ icon: 'mdi:printer-3d-nozzle', iconTone: swatch(ea.color), label: ea.name || states[c.ext].state,
          sub: ['Externe Spule', ea.type && ea.type !== '?' ? ea.type : null, 'Wird genutzt'].filter(Boolean).join(' · ') });
      }
      var hA = U.num(states, c.amsHum), iA = U.num(states, c.amsIdx), tA = U.num(states, c.amsTemp);
      if (hA != null || iA != null) {
        var wet = humWet(iA);
        rA.push({ icon: 'mdi:water-percent', iconTone: wet ? 'warn' : 'accent', label: 'Luft im AMS',
          sub: wet ? 'Feucht · Trockenmittel tauschen' : [humWord(iA), tA != null ? U.f(tA, 1) + ' ' + unitOf(c.amsTemp) : null].filter(Boolean).join(' · ') || null,
          subTone: wet ? 'warn' : null, value: hA != null ? Math.round(hA) + ' %' : null, entity: c.amsHum || null });
      }
      return rA.length ? UI.group(rA, 'Filament') : '';
    }

    if (kind === 'p_job3') {
      /* The job with its cover image, start, filament, plate, objects and the speed (a picker when the printer takes
         it); at rest the last job. */
      var rJ = [];
      var cv = c.cover && states[c.cover], pic = cv && cv.state !== 'unavailable' && (cv.attributes || {}).entity_picture;
      if (task) {
        var tr = { icon: 'mdi:file-outline', iconTone: active ? 'accent' : DIM, label: active ? 'Aufgabe' : 'Letzte Aufgabe', sub: task };
        if (pic) { tr.image = pic; tr.imageFit = 'cover'; }
        rJ.push(tr);
      }
      if (active) {
        var s0 = U.str(states, c.start), t0 = s0 && new Date(s0);
        if (t0 && !isNaN(t0)) rJ.push({ icon: 'mdi:clock-start', iconTone: 'accent', label: 'Gestartet', value: U.clock(t0) + ' Uhr',
          sub: 'läuft seit ' + U.dur((Date.now() - t0.getTime()) / 60000) });
      }
      var wJ = U.num(states, c.weight), lJ = U.num(states, c.length);
      if (wJ != null && wJ > 0) rJ.push({ icon: 'mdi:weight-gram', iconTone: active ? 'accent' : DIM, label: 'Filament',
        sub: lJ != null && lJ > 0 ? U.f(lJ, 1) + ' m' : null, value: U.f(wJ, 1) + ' g' });
      if (active) {
        var plJ = U.str(states, c.plate);
        if (plJ && plJ !== 'none') rJ.push({ icon: 'mdi:square-outline', iconTone: DIM, label: 'Druckplatte', value: PLATE[plJ] || plJ });
        var oJ = U.num(states, c.objects), skJ = U.num(states, c.skipped);
        if (oJ != null && (oJ > 1 || (skJ || 0) > 0)) rJ.push({ icon: 'mdi:cube-outline', iconTone: DIM, label: 'Objekte', value: String(Math.round(oJ)),
          sub: skJ ? Math.round(skJ) + ' übersprungen' : null });
        var sel = c.speedSel && states[c.speedSel], cur = sel && sel.state !== 'unavailable' && sel.state !== 'unknown' ? sel.state : U.str(states, c.speed);
        if (cur) {
          var sr = { icon: 'mdi:speedometer', iconTone: DIM, label: 'Geschwindigkeit', value: SPEED[cur] || cur };
          if (sel && sel.state !== 'unavailable' && ((sel.attributes || {}).options || []).length > 1) sr.page = 'print-speed|' + c.st;
          rJ.push(sr);
        }
      }
      return rJ.length ? UI.group(rJ, active ? 'Druck' : 'Zuletzt gedruckt') : '';
    }
    /* Sub page of „Geschwindigkeit“: every profile, the chosen one marked. */
    if (kind === 'p_speed_all') {
      var sp3 = c.speedSel && states[c.speedSel];
      var o3 = (sp3 && sp3.attributes && sp3.attributes.options) || [];
      if (!o3.length) return '';
      return UI.group(o3.map(function (o) {
        var on = sp3.state === o;
        return { icon: on ? 'mdi:radiobox-marked' : 'mdi:radiobox-blank', iconTone: on ? 'accent' : DIM, label: SPEED[o] || o,
          value: on ? 'Aktiv' : null, svc: on ? null : { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.speedSel } } };
      }));
    }

    if (kind === 'p_dev3') {
      /* At rest: hours printed, nozzle and plate (while printing the plate stands at the job). */
      if (active) return '';
      var rD = [];
      var usD = U.num(states, c.usage);
      if (usD != null) rD.push({ icon: 'mdi:timer-outline', iconTone: DIM, label: 'Druckzeit insgesamt', value: U.f(usD, 0) + ' Std.' });
      var nsD = U.num(states, c.nozSize), ntD = U.str(states, c.nozType);
      if (nsD != null) rD.push({ icon: 'mdi:printer-3d-nozzle-outline', iconTone: DIM, label: 'Düse', value: U.f(nsD, 1) + ' mm', sub: ntD ? (NOZZLE[ntD] || ntD) : null });
      var plD = U.str(states, c.plate);
      if (plD && plD !== 'none') rD.push({ icon: 'mdi:square-outline', iconTone: DIM, label: 'Druckplatte', value: PLATE[plD] || plD });
      return rD.length ? UI.group(rD, 'Drucker') : '';
    }

    if (kind === 'p_info') {
      var ri = [];
      var us = U.num(states, c.usage);
      if (us != null) ri.push({ icon: 'mdi:timer-outline', iconTone: DIM, label: 'Druckzeit insgesamt', value: U.f(us, 0) + ' Std.' });
      var ns = U.num(states, c.nozSize), nt = U.str(states, c.nozType);
      if (ns != null) ri.push({ icon: 'mdi:printer-3d-nozzle-outline', iconTone: DIM, label: 'Düse', value: U.f(ns, 1) + ' mm' + (nt ? ' · ' + (NOZZLE[nt] || nt) : '') });
      var pl = U.str(states, c.plate);
      if (pl) ri.push({ icon: 'mdi:square-outline', iconTone: DIM, label: 'Druckplatte', value: PLATE[pl] || pl });
      var spd = U.str(states, c.speed);
      if (spd && !active) ri.push({ icon: 'mdi:speedometer', iconTone: DIM, label: 'Geschwindigkeit', value: SPEED[spd] || spd });
      if (c.fw && states[c.fw] && !(window._casoraHH && window._casoraHH.on())) ri.push({ icon: 'mdi:chip', iconTone: DIM, label: 'Firmware', value: (states[c.fw].attributes || {}).installed_version || '—' });
      /* Like the other device popups: device data through Casora's device page (issue #77). */
      /* Soft: „Weitere Einstellungen“ is the popup's last section (HH.layout settings); standard keeps it here. */
      if (c.st && states[c.st] && !(window._casoraHH && window._casoraHH.on())) ri.push(UI.settingsRow(c.st));
      return ri.length ? UI.group(ri, 'Drucker') : '';
    }
    return '';
  };

  var prevInner = L.inner;
  L.inner = function (kind, c, states) { return kind.indexOf('p_') === 0 ? P.inner(kind, c, states) : prevInner(kind, c, states); };
  /* Sub page of the v3 row „Geschwindigkeit“ (blueprint v2: „name|arg“ → window._casoraPages[name](arg)). */
  P._cfg = {};
  (window._casoraPages || (window._casoraPages = {}))['print-speed'] = function (st) {
    var c = P._cfg[st], H = window._casoraHH;
    if (!c || !H || !H.page || !c.speedSel) return;
    H.page('Geschwindigkeit', [c.speedSel, c.st], 'const c = ' + JSON.stringify(c)
      + ';\nreturn window._casoraLaundry ? window._casoraLaundry.inner("p_speed_all", c, states) : "";', c.st);
  };

  // The entity the popup head speaks for (casora_popup.head_entity): the print status the stage shows (P.state), not
  // the job stage the tile is bound to – the head said „Bereit“ (stage idle) over a „Fehlgeschlagen“ stage.
  P.headEntity = function (entity, variables, states, hass) {
    if (!entity) return null;
    var c = P.resolve(entity, variables || {}, states || {}, hass);
    return c.status && states && states[c.status] ? c.status : null;
  };
  P.popup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    if (!UI || !entity) return { type: 'vertical-stack', cards: [] };
    var c = P.resolve(entity, variables, states, hass);
    /* Plug/consumption use L.state(c.st) for "running now" → pass the printer state on to L */
    c.st_active = P.state(c, states)[2];
    var d0 = L.data[c.st];
    L.fetch(c, hass, !d0 || !d0.ts || Date.now() - d0.ts > 10000);
    var _c = JSON.stringify(c);
    var watch = P.watch(c);
    var fields = {}, fstyle = {};
    var add = function (k, v) { fields[k] = v; fstyle[k] = [{ 'justify-self': 'stretch' }]; };
    var tpl = function (kind, async) {
      return '[[[ const c = ' + _c + '; return window._casoraLaundry ? window._casoraLaundry.' + (async ? 'slot' : 'inner')
        + "('" + kind + "', c, states) : ''; ]]]";
    };
    add('hero', tpl('p_hero', false));
    var active = c.st_active;

    if (typeof window._hpChartCfg === 'function' && c.power) {
      window._hpChartCfg(c.power, 'Leistung', active ? '4h' : '24h', c.color, 120);
      if (c.volt) window._hpChartCfg(c.volt, 'Spannung', '24h', 'var(--cink3)', 120);
      if (c.amp) window._hpChartCfg(c.amp, 'Stromstärke', active ? '4h' : '24h', 'c1', 120);
      if (c.noz) window._hpChartCfg(c.noz, 'Düse', active ? '4h' : '24h', 'c2', 120);
      if (c.bed) window._hpChartCfg(c.bed, 'Druckbett', active ? '4h' : '24h', 'c2', 120);
      if (c.amsHum) { window._hpChartCfg(c.amsHum, 'Luftfeuchtigkeit im AMS', '7d', 'c1', 120); if (window._hpSmooth) window._hpSmooth(c.amsHum); }
      if (c.energy) {
        /* Consumption per day as bars (statistic change per day), 7 or 30 days. */
        [['hwd7:', '7d'], ['hwd30:', '30d']].forEach(function (x) { window._hpBarCfg(x[0] + c.energy, c.energy, 'Verbrauch pro Tag', x[1], 1); });
      }
    }
    var plate = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
      + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
      + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);';
    if (c.power && typeof window._hpChartTitle === 'function') {
      add('chart', window._casoraHH && window._casoraHH.on() ? window._casoraHH.chart(window._hpChartTitle(c.power), plate)
        : '<div style="' + plate + 'padding:var(--casora-soft-plate-pad, 14px 10px 6px);">'
        + '<div class="hp-ct" style="font-family:var(--primary-font-family,system-ui);font-size:15px;font-weight:600;'
        + 'letter-spacing:-0.01em;color:var(--casora-popup-tiles-text-primary,#fff);text-align:left;padding:0 6px;">'
        + U.esc(window._hpChartTitle(c.power)) + '</div>'
        + '<div class="hp-chart-slot" style="min-height:150px;margin:6px 0 0;"></div></div>');
      if (typeof window._hpChartInit === 'function') window._hpChartInit(c.power);
    }
    /* Camera image as in the previous popup (16:9, rounded); picture-entity updates itself. */
    // A camera without a picture (offline, no image yet) says so instead of an empty dark plate (review 2, DD-28).
    // Owner 05.11.2026: switching the camera off (ha-bambulab then drops the camera entity) showed HA's warning „Entität
    // nicht gefunden“ – the picture now follows the camera and its switch while the popup is open (a button-card around
    // it watches both and hides it; HA's conditional card does not update inside a popup field), and a calm placeholder
    // (p_camoff: „Kamera aus“ / „Kamera offline“) takes its place.
    var camDead = c.cam && states[c.cam] && (states[c.cam].state === 'unavailable' || !(states[c.cam].attributes || {}).entity_picture);
    var camAny = !!(c.cam && (states[c.cam] || (c.camSw && states[c.camSw])));
    if (camAny && !camDead) {
      var camC = JSON.stringify({ cam: c.cam, camSw: c.camSw || null });
      var camShow = '[[[ return window._casoraPrint && window._casoraPrint.camState(' + camC + ', states) === "on" ? "block" : "none"; ]]]';
      add('cam', { card: { type: 'custom:button-card', entity: c.st, triggers_update: [c.cam, c.camSw].filter(Boolean), tap_action: { action: 'none' },
        show_icon: false, show_name: false, show_label: false, show_state: false,
        card_mod: { style: 'ha-card { background: transparent !important; border: none !important; box-shadow: none !important; padding: 0 !important; cursor: default !important; overflow: visible !important; }'
          + ' ha-ripple { display: none !important; }' },
        styles: { card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: '0' }, { display: camShow }],
          grid: [{ 'grid-template-areas': '"pic"' }, { 'grid-template-columns': 'minmax(0, 1fr)' }],
          custom_fields: { pic: [{ 'justify-self': 'stretch' }] } },
        custom_fields: { pic: { card: { type: 'picture-entity', entity: c.cam, camera_view: 'auto', show_name: false, show_state: false,
          tap_action: { action: 'none' }, hold_action: { action: 'none' }, aspect_ratio: '16:9',
          card_mod: { style: 'ha-card { border-radius: var(--casora-popup-row-radius, 20px) !important; overflow: hidden !important; border: none !important;'
            + ' box-shadow: var(--casora-popup-plate-shadow, none) !important; background: var(--casora-soft-placeholder, rgba(0,0,0,0.35)) !important; }' } }, do_not_eval: true } } },
        do_not_eval: true });
    }
    if (camAny) add('camoff', tpl('p_camoff', false));

    /* AI look at the print (✦): same module as in the camera popup, own section – only while the camera shows a picture. */
    if (camAny && !camDead && window._casoraCamAi && window._casoraCamAi.inline) {
      add('camai', '[[[ const c = ' + _c + '; return window._casoraPrint && window._casoraPrint.camState(c, states) === "on" ? '
        + JSON.stringify(window._casoraCamAi.inline(c.cam, 'KI-Blick auf den Druck', 'Druck prüfen')) + ' : ""; ]]]');
    }
    add('job', tpl('p_job', false));
    add('ctrl', tpl('p_ctrl', false));
    add('temp', tpl('p_temp', false));
    add('plug', tpl('plug', false));
    add('alerts', tpl('p_alerts', false));
    add('ams', tpl('p_ams', false));
    add('energy', tpl('energy', true));
    add('info', tpl('p_info', false));

    /* Soft (declutter 01.10.2026): head with progress, on the left control and print, on the right
       camera with the AI look button below; filament, temperatures, speed, consumption, device and
       plug under „Mehr“. No power chart, no plug readings. */
    if (window._casoraHH && window._casoraHH.on() && window._casoraHH.layout) {
      var HH = window._casoraHH;
      var v3P0 = !!(window._casoraDish && window._casoraDish.v3 && window._casoraDish.v3());
      var f2 = { hero: fields.hero, alerts: fields.alerts, ctrl: fields.ctrl, job: fields.job };
      /* 1.1.2 (direction A): bar under the head, only added while printing. */
      if (active) f2.pbar = tpl('p_pbar', false);
      if (fields.cam || fields.camoff) {
        f2.camlbl = HH.label('Kamera');
        if (fields.cam) f2.cam = fields.cam;
        if (fields.camoff) f2.camoff = fields.camoff;
        if (window._casoraCamAi && fields.cam) f2.camai = v3P0 ? fields.camai : HH.aiButton(c.cam, 'KI-Blick: Druck prüfen');
      }
      f2.more = HH.moreCard(watch, 'const c = ' + _c + ';\nconst L = window._casoraLaundry, H = window._casoraHH;\n'
        + 'return L && H ? H.more("printer", ["p_ams", "p_temp", "p_speed", "energy", "p_info", "plug"].map(function (k) {'
        + ' return k === "energy" ? L.slot(k, c, states) : L.inner(k, c, states); })) : "";', c.st);
      /* Popup v3: head and bar become one progress stage on top of the left column. */
      var v3P = !!(window._casoraDish && window._casoraDish.v3 && window._casoraDish.v3());
      if (v3P) { delete f2.hero; delete f2.pbar; f2.stage = tpl('p_stage', true); }
      /* Popup v3 (owner request 01.11.2026): the camera sits in the left column right under the dial, full column
         width, the AI button directly below it; no „Kamera“ heading and no camera section on the right. The phone
         reads dial → camera → lists. Without a camera nothing moves. */
      if (v3P) delete f2.camlbl;
      /* Popup v3 has no „Mehr“ (richtlinien §8, owner 04.11.2026: „ein bisschen nackig“): the job, temperatures,
         material and – at rest – the printer itself are the content, every list on the right in reading order. */
      var rightP = ['camlbl', 'cam', 'camoff', 'camai', 'more'];
      if (v3P) {
        P._cfg[c.st] = c;
        delete f2.more; delete f2.job;
        f2.job3 = tpl('p_job3', false); f2.temp3 = tpl('p_temp3', false); f2.ams3 = tpl('p_ams3', false);
        // Always in the layout (empty while printing): the popup keeps its build when the print ends while it is open.
        f2.dev3 = tpl('p_dev3', false);
        // Issue 130: the smart plug (switch + power now) is the first list on the right, after alerts and print control.
        if (c.plug) f2.plug3 = tpl('plug', false);
        rightP = ['cam', 'camoff', 'camai', 'plug3', 'job3', 'temp3', 'ams3', 'dev3'];
        // Issue 130 (owner 05.11.2026): the plug's power is the one Verlauf under the dial (richtlinien §7.1, H.layout
        // takes the field „chart“). d03-09 (owner 26.11.2026): a Verlauf section shows a fixed 24 Std. (§7.2); the
        // switch 24 Std. · 7 Tage · 30 Tage belongs to an S6 stage and the reading page („Details ›“) only.
        if (c.power && fields.chart && typeof window._hpChartCfg === 'function') {
          window._hpChartCfg(c.power, 'Leistung', '24h', c.color, 120);
          // HH.chart: the plate with its head and slot. L.wrap: the taps of chart keys (_hpPlantTap), as in the plug
          // and temperature lists.
          var pwHtml = L.wrap(HH.chart(window._hpChartTitle(c.power), plate));
          // The column is drawn anew when the popup balances its columns (Regel A) – a new, empty slot: the template
          // mounts the chart again into it (_hpStageChart, as the S6 stages do).
          f2.chart = '[[[ if (window._hpStageChart) window._hpStageChart(this, ' + JSON.stringify(c.power) + '); return '
            + JSON.stringify(pwHtml) + '; ]]]';
        }
      }
      return HH.layout({ entity: c.st, watch: watch, fields: f2, top: v3P ? [] : ['hero', 'pbar'], stage: v3P ? 'stage' : null,
        left: ['alerts', 'ctrl', 'job'], right: rightP,
        // Issue 130: the plug right under its power Verlauf (phone: dial → Verlauf → plug → camera), the switch near the top.
        underStage: v3P ? ['plug3', 'cam', 'camoff', 'camai'] : null,
        settings: states[c.st] ? c.st : null,
        colExtra: (v3P ? '' : ' #container > #cam { margin-top: 0 !important; }') + ' #container > #camai:not(:empty) { margin-top: 12px !important; }'
          // The AI pill has a soft shadow and sits flush with the field's top: the field's ellipsis overflow cut 5 px.
          + ' #container > #camai { overflow: visible !important; }' });
    }

    var makeCol = function (keys) {
      /* AI look is the camera image's heading: no section gap in between. */
      return window._casoraColumn(keys, { entity: c.st, watch: watch, field: function (k) { return fields[k]; }, style: function (k) { return fstyle[k]; },
        extra: keys[0] === 'camai' ? ' #container > #cam { margin-top: 0 !important; } #container > #camai { overflow: visible !important; }' : '' });
    };
    /* Popup standard (24.09.2026): status on top, history full width; controls on the left
       (hints, print, control, temperatures, plug), info on the right (camera + AI, filament, consumption, device). */
    var has = function (k) { return fields[k] !== undefined; };
    var top = {}, topStyle = {};
    top.hero = { card: makeCol(['hero']) }; topStyle.hero = fstyle.hero;
    var pair = [];
    if (fields.chart) { top.chart = fields.chart; topStyle.chart = [{ 'justify-self': 'stretch' }, { 'align-self': 'stretch' }]; pair.push('chart'); }
    var _sp = (function (l, r) { return window._casoraSplit ? window._casoraSplit('printer', l, r, { pinRight: ['camai', 'cam', 'camoff'] }) : { left: l, right: r }; })(['alerts', 'job', 'ctrl', 'temp', 'plug'].filter(has), ['camai', 'cam', 'camoff', 'ams', 'energy', 'info'].filter(has));
    top.left = { card: makeCol(_sp.left) }; topStyle.left = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    top.right = { card: makeCol(_sp.right) };  /* AI look as a heading above the camera image (24.09.) */ topStyle.right = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    var narrow = ['hero'].concat(pair, ['left', 'right']).map(function (k) { return '"' + k + '"'; }).join(' ');
    var wide = '"hero hero"' + (pair.length ? ' "chart chart"' : '') + ' "left right"';
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }',
      'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
      'ha-card.disabled { pointer-events: auto !important; }',
    ].join('\n');
    return {
      type: 'custom:button-card', entity: c.st, triggers_update: [],
      card_mod: { style: wrapperStyle },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: ' + wide + ' !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, 20px) !important; } }',
      tap_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': narrow }, { 'grid-template-columns': 'minmax(0, 1fr)' },
               { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: topStyle,
      },
      custom_fields: top,
    };
  };
})();

// ── Popup tap guard (23.09.2026) ───────────────────────────────────────────
// 1) Right after a popup opens (600 ms) data-casora-svc elements do nothing –
//    the finger that opened the popup must not hit „Heizen“ or the like right away.
// 2) Climate GROUPS (member_entities/entity_id, e.g. a floor heating group): turning on (heat/auto)
//    needs a second tap „Bestätigen“ within 4 s. „Aus“ stays one tap.
// Runs in the capture phase on window, so before casora-core's document listener.
(function () {
  if (window._casoraSvcGuard) return;
  window._casoraSvcGuard = true;
  var OPEN_LOCK = 600, ARM_MS = 4000, SLOP = 10;
  var wrap = function () {
    var P = window.casoraPopup;
    if (!P) return false;
    if (P._hgWrapped) return true;
    var o = P.open;
    P.open = function () { window._casoraPopupOpenedAt = Date.now(); return o.apply(this, arguments); };
    P._hgWrapped = true;
    return true;
  };
  if (!wrap()) { var n = 0, iv = setInterval(function () { if (wrap() || ++n > 240) clearInterval(iv); }, 250); }

  var tp = null, lastTouch = 0, armed = null;
  window.addEventListener('touchstart', function (ev) {
    var t = ev.touches && ev.touches[0];
    tp = t ? { x: t.clientX, y: t.clientY, moved: false } : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', function (ev) {
    var t = ev.touches && ev.touches[0];
    if (tp && t && (Math.abs(t.clientX - tp.x) > SLOP || Math.abs(t.clientY - tp.y) > SLOP)) tp.moved = true;
  }, { capture: true, passive: true });

  var svcEl = function (ev) {
    var path = (ev.composedPath && ev.composedPath()) || [ev.target];
    for (var i = 0; i < path.length; i++) {
      var t = path[i];
      if (t && t.dataset && t.dataset.casoraSvc) return t;
    }
    return null;
  };
  var disarm = function () {
    if (!armed) return;
    var el = armed; armed = null;
    clearTimeout(el._hgT);
    if (el._hgLabel != null) el.textContent = el._hgLabel;
    el.style.removeProperty('background'); el.style.removeProperty('color');
    el._hgArmed = 0;
  };
  var arm = function (el) {
    disarm();
    if (window.casoraHaptic) window.casoraHaptic('selection');
    armed = el;
    el._hgArmed = Date.now();
    el._hgLabel = el.textContent;
    el.textContent = 'Bestätigen';
    el.style.setProperty('background', 'var(--casora-color-orange, #FF9F0A)');
    el.style.setProperty('color', '#000');
    el._hgT = setTimeout(disarm, ARM_MS);
  };
  var guard = function (ev) {
    var moved = ev.type === 'touchend' && !!(tp && tp.moved);
    if (ev.type === 'touchend') tp = null;
    var el = svcEl(ev);
    if (!el) return;
    var block = function () { ev.stopImmediatePropagation(); ev.stopPropagation(); if (ev.cancelable) ev.preventDefault(); };
    if (Date.now() - (window._casoraPopupOpenedAt || 0) < OPEN_LOCK) { block(); return; }
    if (moved) return;   // Scrollgeste – casora-core ignoriert sie ohnehin
    var spec;
    try { spec = JSON.parse(el.dataset.casoraSvc); } catch (e) { return; }
    if (!spec || spec.domain !== 'climate' || spec.service !== 'set_hvac_mode') return;
    var mode = spec.data && spec.data.hvac_mode;
    var eid = spec.target && spec.target.entity_id;
    var ha = document.querySelector('home-assistant');
    var st = ha && ha.hass && ha.hass.states[eid];
    var grp = st && (window.casoraClimateMembers ? window.casoraClimateMembers(st, ha.hass.states).length > 0 : Array.isArray((st.attributes || {}).member_entities));
    if (!grp || mode === 'off') return;
    if (st.state === mode) { block(); return; }
    if (ev.type === 'click' && Date.now() - lastTouch < 700) { block(); return; }   // mouse click after the touch
    if (ev.type === 'touchend') lastTouch = Date.now();
    if (armed === el && Date.now() - el._hgArmed < ARM_MS) { disarm(); return; }     // zweiter Tipp → durchlassen
    block();
    arm(el);
  };
  window.addEventListener('touchend', guard, true);
  window.addEventListener('click', guard, true);
})();


// ── Robot vacuum (casora_vacuum: Roborock + dock plug) — 23.09.2026 ─────────
// Popup in device style (like dishwasher/3D printer). Uses the building blocks of window._casoraLaundry.
(function () {
  if (window._casoraVac || !window._casoraLaundry) return;
  var L = window._casoraLaundry;
  var U = L.util;
  var V = window._casoraVac = {};
  var DIM = U.DIM;

  var STATUS = {
    starting: 'Startet', charger_disconnected: 'Dock getrennt', idle: 'Bereit', remote_control_active: 'Fernsteuerung aktiv',
    cleaning: 'Reinigt', returning_home: 'Kehrt zurück', manual_mode: 'Manueller Modus', charging: 'Lädt',
    charging_problem: 'Ladefehler', paused: 'Pausiert', spot_cleaning: 'Punktreinigung', error: 'Fehler',
    shutting_down: 'Fährt herunter', updating: 'Aktualisiert', docking: 'Fährt zum Dock', going_to_target: 'Fährt zum Ziel',
    zoned_cleaning: 'Zonenreinigung', segment_cleaning: 'Raumreinigung', emptying_the_bin: 'Leert Staubbehälter',
    washing_the_mop: 'Moppwäsche', washing_the_mop_2: 'Moppwäsche', going_to_wash_the_mop: 'Fährt zur Moppwäsche',
    in_call: 'Im Anruf', mapping: 'Kartierung', egg_attack: 'Spaßmodus', patrol: 'Patrouille',
    attaching_the_mop: 'Mopp wird angebracht', detaching_the_mop: 'Mopp wird entfernt', charging_complete: 'Vollständig geladen',
    device_offline: 'Getrennt', locked: 'Kindersicherung aktiv', air_drying_stopping: 'Trocknung endet',
    robot_status_mopping: 'Wischt', clean_mop_cleaning: 'Saugt & wischt', clean_mop_mopping: 'Wischt',
    segment_mopping: 'Wischt Raum', segment_clean_mop_cleaning: 'Saugt & wischt Raum', segment_clean_mop_mopping: 'Wischt Raum',
    zoned_mopping: 'Wischt Zone', zoned_clean_mop_cleaning: 'Saugt & wischt Zone', zoned_clean_mop_mopping: 'Wischt Zone',
    back_to_dock_washing_duster: 'Kehrt zurück & Moppwäsche',
    // The returning state of HA itself (as Dreame's vacuum reports it) and the status words of Dreame (issue #33).
    returning: 'Kehrt zurück', room_cleaning: 'Raumreinigung', zone_cleaning: 'Zonenreinigung',
    follow_wall_cleaning: 'Kantenreinigung', fast_mapping: 'Kartierung', remote_control: 'Fernsteuerung aktiv',
  };
  var CLEAN = ['cleaning', 'returning', 'returning_home', 'docking', 'spot_cleaning', 'zoned_cleaning', 'segment_cleaning',
    'going_to_target', 'mapping', 'patrol', 'remote_control_active', 'manual_mode', 'robot_status_mopping', 'clean_mop_cleaning',
    'clean_mop_mopping', 'segment_mopping', 'segment_clean_mop_cleaning', 'segment_clean_mop_mopping', 'zoned_mopping',
    'zoned_clean_mop_cleaning', 'zoned_clean_mop_mopping', 'room_cleaning', 'zone_cleaning', 'follow_wall_cleaning', 'fast_mapping',
    'remote_control'];
  var DOCKWORK = ['emptying_the_bin', 'washing_the_mop', 'washing_the_mop_2', 'going_to_wash_the_mop', 'attaching_the_mop',
    'detaching_the_mop', 'back_to_dock_washing_duster', 'air_drying_stopping'];
  var ERRORS = {
    none: null, lidar_blocked: 'Lidar blockiert', bumper_stuck: 'Stoßfänger klemmt', wheels_suspended: 'Räder hängen in der Luft',
    cliff_sensor_error: 'Absturzsensor verschmutzt', main_brush_jammed: 'Hauptbürste blockiert', side_brush_jammed: 'Seitenbürste blockiert',
    wheels_jammed: 'Räder blockiert', robot_trapped: 'Roboter steckt fest', no_dustbin: 'Staubbehälter fehlt',
    low_battery: 'Akku schwach', charging_error: 'Ladefehler', battery_error: 'Akkufehler', filter_blocked: 'Filter verstopft',
    vertical_bumper_pressed: 'Oberer Stoßfänger gedrückt', robot_tilted: 'Roboter gekippt', clean_tank_empty: 'Frischwassertank leer',
    dirty_tank_full: 'Schmutzwassertank voll', water_box_empty: 'Wasserbehälter leer', no_mop: 'Mopp fehlt',
    strainer_error: 'Schmutzfänger prüfen', dock: 'Dock-Fehler', mop_washing_error: 'Moppwäsche gestört',
    // Station (Roborock dock_error, 1.4.1): came out in English otherwise ("waste water tank full").
    no_dustbin_or_filter: 'Staubbeutel oder Filter fehlt', auto_empty_dock_fan_error: 'Absauggebläse gestört',
    duct_blockage: 'Absaugkanal verstopft', auto_empty_dock_voltage_error: 'Spannungsfehler an der Station',
    water_empty: 'Frischwassertank leer', waste_water_tank_full: 'Schmutzwassertank voll',
    maintenance_brush_jammed: 'Reinigungsbürste blockiert', dirty_tank_latch_open: 'Schmutzwassertank nicht eingerastet',
    cleaning_tank_full_or_blocked: 'Reinigungstank voll oder verstopft',
    // Dreame: "no error" (issue #33).
    no_error: null,
  };
  // An error code Casora has no words for: Home Assistant's own text in the user's language (the integration's
  // translation, e.g. Dreame's „Der Roboter steckt fest oder kann nicht vorwärts fahren“), first line only;
  // without one the code with spaces (issue #33).
  var errText = function (states, eid, code) {
    if (ERRORS[code]) return ERRORS[code];
    try {
      var ha = document.querySelector('home-assistant'), h = ha && ha.hass;
      var t = h && typeof h.formatEntityState === 'function' && states[eid] ? String(h.formatEntityState(states[eid]) || '') : '';
      t = t.split('\n')[0].trim();
      if (t && t !== code) return t;
    } catch (e) { /* no text: the code */ }
    return code.replace(/_/g, ' ');
  };
  var MODE = {
    smart_mode: 'Smart', custom: 'Eigene', off: 'Aus', quiet: 'Leise', balanced: 'Ausgewogen', turbo: 'Turbo', max: 'Max',
    max_plus: 'Max+', gentle: 'Sanft', standard: 'Standard', strong: 'Stark', low: 'Gering', mild: 'Gering', medium: 'Mittel',
    moderate: 'Mittel', high: 'Hoch', intense: 'Intensiv', extreme: 'Extrem', deep: 'Gründlich', deep_plus: 'Gründlich+',
    fast: 'Schnell', vacuum: 'Saugen', mop: 'Wischen', vacuum_and_mop: 'Saugen & wischen', vac_then_mop: 'Erst saugen, dann wischen',
    vac_followed_by_mop: 'Erst saugen, dann wischen', smart: 'Smart', light: 'Leicht', auto: 'Auto',
    vac_and_mop: 'Saugen & wischen', unknown: 'Unbekannt', custom_water_flow: 'Eigene Wassermenge', min: 'Minimal',
    slight: 'Leicht', off_raise_main_brush: 'Aus (Bürste angehoben)', silent: 'Leise', mop_only: 'Nur wischen',
    // Dreame and Ecovacs options (cleaning_mode, water_volume, mop_pad_humidity, auto_empty_mode, work_mode, water_amount).
    sweeping: 'Saugen', mopping: 'Wischen', sweeping_and_mopping: 'Saugen & wischen', mopping_after_sweeping: 'Erst saugen, dann wischen',
    mop_after_vacuum: 'Erst saugen, dann wischen', slightly_dry: 'Leicht feucht', moist: 'Feucht', wet: 'Nass',
    high_frequency: 'Häufig', low_frequency: 'Selten', intelligent: 'Intelligent', ultrahigh: 'Sehr hoch',
  };
  var modeName = function (o) { return MODE[o] || String(o).replace(/_/g, ' ').replace(/^\w/, function (x) { return x.toUpperCase(); }); };
  /* A duration in the unit the popup counts in ('min' or 'h'), from the unit the sensor states (s, min, h, d) –
     Dreame reports minutes, Ecovacs seconds. Without a unit the number as before. */
  var SEC = { s: 1, sec: 1, min: 60, h: 3600, d: 86400 };
  var unitOf = function (states, e) { return String(((states[e] || {}).attributes || {}).unit_of_measurement || '').trim().toLowerCase(); };
  var numIn = function (states, e, want) {
    var v = U.num(states, e);
    if (v == null) return null;
    var u = unitOf(states, e);
    return SEC[u] && SEC[want] ? v * SEC[u] / SEC[want] : v;
  };
  /* Time left on a part: operating hours, or days when the sensor counts days (Dreame wheels, onboard tank). */
  var restText = function (states, e, h) {
    if (unitOf(states, e) === 'd') { var n = Math.round(h / 24); return n === 1 ? 'noch 1 Tag' : 'noch ' + n + ' Tage'; }
    return 'noch ' + (h >= 10 ? U.f(Math.round(h), 0) + ' Betriebsstd.' : U.dur(h * 60));
  };
  /* Wear parts: [sensor translation_key, name, icon, rated life in hours or null, reset button translation_key,
     further sensor keys, further reset keys] – Roborock first, then Dreame (same "_time_left" in hours; its own resets). */
  var PARTS = [
    ['main_brush_time_left', 'Hauptbürste', 'mdi:brush', 300, 'reset_main_brush_consumable', [], ['reset_main_brush']],
    ['side_brush_time_left', 'Seitenbürste', 'mdi:broom', 200, 'reset_side_brush_consumable', [], ['reset_side_brush']],
    ['filter_time_left', 'Filter', 'mdi:air-filter', 150, 'reset_air_filter_consumable', [], ['reset_filter']],
    ['sensor_time_left', 'Sensoren reinigen', 'mdi:eye-outline', 30, 'reset_sensor_consumable', ['sensor_dirty_time_left'], ['reset_sensor']],
    ['strainer_time_left', 'Schmutzfänger (Station)', 'mdi:filter-outline', null, null, ['tank_filter_time_left'], []],
    ['mop_pad_time_left', 'Mopp-Pad', 'mdi:texture-box', null, 'reset_mop_pad', [], []],
    // Dreame only; wheels and onboard tank count days.
    ['wheel_dirty_time_left', 'Räder reinigen', 'mdi:tire', null, 'reset_wheel', [], []],
    ['water_outlet_filter_dirty_time_left', 'Wasserauslassfilter', 'mdi:filter-outline', null, 'reset_water_outlet_filter', [], []],
    ['onboard_dirty_water_tank_time_left', 'Schmutzwassertank (Roboter)', 'mdi:cup-water', null, 'reset_onboard_dirty_water_tank', [], []],
  ];

  /* Fields of the device finder: casoraDevice.vacuumFields (00-finder.js), shared with the Studio fields. */
  var VOWN = { status: 'entity_status', room: 'entity_room', progress: 'entity_progress', area: 'entity_area',
    battery: 'entity_battery', dnd: 'entity_dnd', drying: 'entity_drying' };

  V.resolve = function (entity, VV, states, hass) {
    VV = VV || {};
    var id = entity && entity.entity_id;
    var base = String(id || '').replace(/^vacuum\./, '');
    var ex = function (e) { return e && states[e] ? e : null; };
    var plug = ex(VV.plug_entity);
    var c = {
      st: id, vac: true, name: VV.robot_name || 'Saugroboter', entry: null, dryer: false,
      price: window.casoraPriceKwh ? window.casoraPriceKwh() : null, color: VV.chart_color || '#00C3D0',
      status: VV.entity_status || null, room: VV.entity_room || null, progress: VV.entity_progress || null,
      area: VV.entity_area || null, battery: VV.entity_battery || null, charging: null, time: null,
      map: VV.entity_map || null, dnd: VV.entity_dnd || null, dndStart: null, dndEnd: null,
      drying: VV.entity_drying || null, dryLeft: null, empty: null, wash: null, cleanMode: null, mopInt: null,
      mopMode: null, emptyMode: null, lock: null, volume: null, err: null, dockErr: null, water: null, dirty: null,
      clean: null, mopOn: null, boxOn: null, cleanTank: null, lowWater: null, dirtyTank: null, dustBag: null, detergent: null, lastStart: null, lastEnd: null, total: null, totalTime: null,
      totalArea: null, dayBase: VV.entity_day_base || null, routines: [], parts: [], plug: plug,
      power: null, volt: null, amp: null, energy: null,
      activeStates: VV.active_states || [],
    };
    /* Casora: language-independent via the Roborock integration's translation_keys
       (robot + station as sibling device). Fixed variables win. */
    var CD = window.casoraDevice;
    if (CD && id && hass) {
      var VFIND = CD.vacuumFields || {};
      var F = CD.map(hass, id, VFIND, { siblings: true });
      /* Map: the configured one while it exists; empty or deleted → search on the device (07.10.2026). */
      if (CD.vacuumMapFor) c.map = CD.vacuumMapFor(hass, id, VV.entity_map) || null;
      Object.keys(VFIND).forEach(function (key) {
        if (VOWN[key] && VV[VOWN[key]]) return;
        if (F[key] && states[F[key]]) c[key] = F[key];
      });
      /* Battery and charging state have no own key on Roborock and are diagnostic
         entities (the finder skips those for device_class): look on the robot itself. */
      var own = CD.entities(hass, id, { children: false });
      [['battery', 'battery', 'sensor'], ['charging', 'battery_charging', 'binary_sensor']].forEach(function (b) {
        if (c[b[0]]) return;
        var hit = own.filter(function (e) { return e.dc === b[1] && e.domain === b[2] && states[e.entity_id]; })[0];
        if (hit) c[b[0]] = hit.entity_id;
      });
      var spec = {};
      PARTS.forEach(function (p) {
        spec['s_' + p[0]] = { keys: [p[0]].concat(p[5] || []), domain: 'sensor' };
        var rk = [p[4]].concat(p[6] || []).filter(Boolean);
        if (rk.length) spec['r_' + p[0]] = { keys: rk, domain: 'button' };
      });
      var FP = CD.map(hass, id, spec, { siblings: true });
      var parts = PARTS.map(function (p) {
        var s = FP['s_' + p[0]];
        return s && states[s] ? [s, p[1], p[2], p[3], FP['r_' + p[0]] || null] : null;
      }).filter(Boolean);
      if (parts.length) c.parts = parts;
      // Routines: buttons on the robot/station without an own key (created by the user).
      var rt = CD.entities(hass, id, { siblings: true }).filter(function (e) {
        return e.domain === 'button' && !e.key && !e.category && states[e.entity_id];
      }).map(function (e) { return e.entity_id; });
      if (rt.length && !c.routines.length) c.routines = rt;
      if (c.plug) {
        var pm = CD.map(hass, c.plug, { power: { dc: 'power', domain: 'sensor' }, volt: { dc: 'voltage', domain: 'sensor' },
          amp: { dc: 'current', domain: 'sensor' }, energy: { dc: 'energy', domain: 'sensor' } });
        ['power', 'volt', 'amp', 'energy'].forEach(function (k) { if (pm[k] && states[pm[k]]) c[k] = pm[k]; });
      } else {
        var pl = CD.companionPlug(hass, id);
        if (pl) { c.plug = pl.switch; c.power = pl.power; c.volt = pl.voltage; c.amp = pl.current; c.energy = pl.energy; }
      }
    }
    return c;

  };
  V.watch = function (c) {
    return [c.st, c.status, c.room, c.progress, c.area, c.battery, c.charging, c.time, c.map, c.dnd, c.dndStart, c.dndEnd, c.drying,
      c.dryLeft, c.empty, c.wash, c.cleanMode, c.mopInt, c.mopMode, c.emptyMode, c.lock, c.volume, c.err, c.dockErr, c.water,
      c.dirty, c.clean, c.mopOn, c.boxOn, c.cleanTank, c.lowWater, c.dirtyTank, c.dustBag, c.detergent, c.lastStart, c.lastEnd, c.total, c.dayBase, c.plug, c.power, c.energy]
      .concat(c.parts.map(function (p) { return p[0]; })).filter(Boolean);
  };

  /* State: { label, run (driving/cleaning), paused, dock (station working), error, dead } */
  V.state = function (c, states) {
    var raw = String((states[c.st] && states[c.st].state) || '').toLowerCase();
    var status = String(U.str(states, c.status) || '').toLowerCase();
    var drying = c.drying && states[c.drying] && states[c.drying].state === 'on';
    var run = CLEAN.indexOf(raw) !== -1 || CLEAN.indexOf(status) !== -1;
    var paused = raw === 'paused' || status === 'paused';
    var dock = !run && (DOCKWORK.indexOf(status) !== -1 || drying);
    var error = raw === 'error' || status === 'error';
    var label = drying && !run && DOCKWORK.indexOf(status) === -1 ? 'Trocknet Mopp'
      : STATUS[status] || STATUS[raw] || (raw === 'docked' ? 'Angedockt' : raw === 'idle' ? 'Bereit' : raw === 'unavailable' ? 'Nicht verfügbar' : raw || 'Unbekannt');
    return { label: label, run: run, paused: paused, dock: dock, error: error, dead: raw === 'unavailable',
      busy: run || paused || (c.activeStates || []).indexOf(status) !== -1 };
  };

  /* Due care: parts under 0.5 h (like the maintenance automation) + station/tanks */
  V.todo = function (c, states) {
    var out = [];
    c.parts.forEach(function (p) {
      var h = numIn(states, p[0], 'h');
      if (h != null && h < 0.5) out.push({ label: p[1].replace(' (Station)', ''), level: 1 });
    });
    var on = function (e) { return e && states[e] && states[e].state === 'on'; };
    var ct = U.str(states, c.cleanTank), lw = U.str(states, c.lowWater), bag = U.str(states, c.dustBag);
    if (bag === 'not_installed' || bag === 'check') out.unshift({ label: bag === 'check' ? 'Staubbeutel prüfen' : 'Staubbeutel fehlt', level: 2 });
    if (U.str(states, c.dirtyTank) === 'not_installed_or_full') out.unshift({ label: 'Schmutzwassertank voll oder nicht eingesetzt', level: 2 });
    if (on(c.dirty)) out.unshift({ label: 'Schmutzwasser leeren', level: 2 });
    if (ct === 'not_installed' || lw === 'tank_not_installed') out.unshift({ label: 'Frischwassertank fehlt', level: 2 });
    else if (on(c.clean) || on(c.water) || ct === 'low_water' || /^(no_water_left|no_water_for_clean|low_water)$/.test(lw || '')) {
      out.unshift({ label: 'Frischwasser auffüllen', level: 2 });
    }
    var e = U.str(states, c.err);
    if (e && ERRORS[e] !== null) {
      // Dreame adds a hint to the reason („Möglicherweise ist der Roboter blockiert …“) as attribute 'description'.
      var lab = errText(states, c.err, e), hint = String(((states[c.err] || {}).attributes || {}).description || '').trim();
      out.unshift({ label: lab, level: 2, sub: hint && hint !== lab && hint !== e ? hint : null });
    }
    var de = U.str(states, c.dockErr);
    if (de && de !== 'ok') out.unshift({ label: 'Station: ' + (ERRORS[de] || de.replace(/_/g, ' ')), level: 2 });
    return out;
  };
  V.level = function (entity, VV, states, hass) {
    if (!entity) return 0;
    var c = V.resolve(entity, VV, states, hass);
    if (V.state(c, states).busy) return 0;
    return V.todo(c, states).reduce(function (m, t) { return Math.max(m, t.level); }, 0);
  };
  /* Tile extra at rest: „Sensoren reinigen +1“ */
  V.hint = function (entity, VV, states, hass) {
    if (!entity) return '';
    var c = V.resolve(entity, VV, states, hass);
    if (V.state(c, states).busy) return '';
    var t = V.todo(c, states);
    return t.length ? t[0].label + (t.length > 1 ? ' +' + (t.length - 1) : '') : '';
  };

  /* Map: crop transparent edges and centre. Sizes in percent of the area (fixed
     16:10) so they hold for every width (phone/tablet/desktop, rotating); remembered per map.
     The previous image stays until the new one has loaded (token/update without flicker). */
  V._mapCss = V._mapCss || {};
  V._mapUrl = V._mapUrl || {};
  V._mapBox = V._mapBox || {};
  V.fit = function (i) {
    var p = i.parentNode;
    if (!p) return;
    var key = i.getAttribute('data-map') || '';
    V._mapBox[key] = p;
    var W = p.clientWidth, H = p.clientHeight;
    var done = function () {
      V._mapUrl[key] = i.getAttribute('src');
      Array.prototype.slice.call(p.querySelectorAll('img[data-old]')).forEach(function (o) { o.remove(); });
      i.style.opacity = '1';
    };
    try {
      var n = i.naturalWidth, h = i.naturalHeight;
      if (!n || !h || !W || !H) return done();
      var k = Math.min(1, 240 / n), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(n * k)); cv.height = Math.max(1, Math.round(h * k));
      var g = cv.getContext('2d');
      g.drawImage(i, 0, 0, cv.width, cv.height);
      var d = g.getImageData(0, 0, cv.width, cv.height).data, x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
      for (var y = 0; y < cv.height; y++) for (var z = 0; z < cv.width; z++) {
        if (d[(y * cv.width + z) * 4 + 3] > 8) { if (z < x0) x0 = z; if (z > x1) x1 = z; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < x0) return done();
      var bx = x0 / k, by = y0 / k, bw = (x1 - x0 + 1) / k, bh = (y1 - y0 + 1) / k, s = Math.min(W / bw, H / bh) * 0.92;
      var pc = function (v, of) { return (v / of * 100).toFixed(3) + '%'; };
      var css = 'position:absolute;max-width:none;width:' + pc(n * s, W) + ';height:' + pc(h * s, H) + ';left:' + pc(W / 2 - (bx + bw / 2) * s, W)
        + ';top:' + pc(H / 2 - (by + bh / 2) * s, H) + ';display:block;';
      i.style.cssText = css;
      V._mapCss[key] = css;
    } catch (e) {}
    done();
  };

  /* Room selection survives re-renders */
  V.sel = V.sel || {};
  V.roomTap = function (el, ev, kind) {
    if (kind === 's') { var t0 = ev.touches && ev.touches[0]; V._ty = t0 ? t0.clientY : 0; V._tx = t0 ? t0.clientX : 0; return; }
    if (kind === 't') {
      var t = ev.changedTouches && ev.changedTouches[0];
      if (t && (Math.abs(t.clientY - (V._ty || 0)) > 10 || Math.abs(t.clientX - (V._tx || 0)) > 10)) return;
      if (ev.cancelable) ev.preventDefault();
      V._t = Date.now();
    } else if (Date.now() - (V._t || 0) < 700) return;
    ev.stopPropagation();
    var box = el.closest('.hv-rooms');
    if (!box) return;
    var vid = box.getAttribute('data-vac');
    var sel = V.sel[vid] || (V.sel[vid] = []);
    if (el.classList.contains('hv-go')) {
      if (!sel.length) return;
      var ha = document.querySelector('home-assistant');
      if (ha && ha.hass) ha.hass.callService('vacuum', 'clean_area', { cleaning_area_id: sel.slice() }, { entity_id: vid });
      V.started[vid] = { t: Date.now(), n: sel.map(function (a) { var ar = ha && ha.hass && ha.hass.areas && ha.hass.areas[a]; return ar ? ar.name : null; }).filter(Boolean) };
      V.sel[vid] = [];
      box.querySelectorAll('.hv-room.on').forEach(function (r) { r.classList.remove('on'); });
      el.classList.add('hint'); el.textContent = 'Reinigung gestartet';
      return;
    }
    var a = el.getAttribute('data-area');
    var i = sel.indexOf(a);
    if (i === -1) sel.push(a); else sel.splice(i, 1);
    el.classList.toggle('on', i === -1);
    var go = box.querySelector('.hv-go');
    go.classList.toggle('hint', !sel.length);
    go.textContent = V.goLabel(sel.length, sel);
  };
  // Nothing chosen: a hint, not a greyed-out button („Räume auswählen“ read as disabled, owner 01.11.2026).
  // With the room names (casoraVacRooms.goText, owner 08.12.2026): „Küche + Flur saugen“.
  V.goLabel = function (n, ids) {
    if (!n) return 'Räume antippen';
    var R = window.casoraVacRooms, ha = document.querySelector('home-assistant');
    var t = R && ids && ha && ha.hass ? R.goText(ha.hass, ids) : '';
    return t || (n === 1 ? '1 Raum reinigen' : n + ' Räume reinigen');
  };
  /* Rooms of the running cleaning, as started from this popup; forgotten once the robot is idle again (a minute of
     grace, the state lags behind the start). */
  V.started = V.started || {};
  V.startedRooms = function (vid, busy) {
    // The room clean the house knows (any device, automation or voice) before the one started here.
    var R = window.casoraVacRooms, ha = document.querySelector('home-assistant'), h = ha && ha.hass;
    var act = R && h && busy ? R.activeAreas(h.states || {}, vid).map(function (a) { return R.areaName(h, a); }).filter(Boolean) : [];
    if (act.length) return act;
    var r = V.started[vid];
    if (!r) return [];
    if (!busy && Date.now() - r.t > 60000) { delete V.started[vid]; return []; }
    return r.n || [];
  };
  /* The wheel's room word: „Küche“, „Küche, Bad“, longer lists „Küche +2“ – short enough for the wheel, never cut. */
  V.roomsWord = function (names) {
    var tr = window.casoraTr || function (x) { return x; };
    names = (names || []).filter(Boolean).map(function (x) { return tr(String(x)); });
    if (!names.length) return '';
    var all = names.join(', ');
    return names.length === 1 || all.length <= 16 ? all : names[0] + ' +' + (names.length - 1);
  };
  V.areas = {};

  /* The dial's moons (popup v3): the cleaning mode select (Roborock, Dreame, Ecovacs), else the fan speeds – up to 4,
     more → the 3 most used (Smart, vacuum & mop, vacuum first) and „Alle (n)“ onto the page with every mode. */
  var MOON_ORDER = ['smart_mode', 'smart', 'vacuum_and_mop', 'vac_and_mop', 'sweeping_and_mopping', 'vacuum', 'sweeping', 'mop', 'mopping'];
  var MOON_ICON = { smart_mode: 'mdi:creation-outline', smart: 'mdi:creation-outline', vacuum: 'mdi:robot-vacuum', sweeping: 'mdi:robot-vacuum',
    mop: 'mdi:water-outline', mopping: 'mdi:water-outline', mop_only: 'mdi:water-outline', custom: 'mdi:tune-variant' };
  V.modeMoons = function (c, states) {
    var sel = c.cleanMode && states[c.cleanMode], va = (states[c.st] || {}).attributes || {};
    var item = function (o, active, svc) {
      return { icon: MOON_ICON[o] || (/mop|wisch/i.test(o) ? 'mdi:robot-vacuum-variant' : 'mdi:robot-vacuum'), text: modeName(o), active: active, svc: svc };
    };
    if (sel && sel.state !== 'unavailable' && ((sel.attributes || {}).options || []).length >= 2) {
      var opts = sel.attributes.options.slice();
      if (opts.length > 4) opts.sort(function (a, b) {
        var ia = MOON_ORDER.indexOf(a), ib = MOON_ORDER.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      return { src: 'mode', page: 'vacModes|' + c.cleanMode, items: opts.map(function (o) {
        return item(o, sel.state === o, { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.cleanMode } });
      }) };
    }
    var sp = Array.isArray(va.fan_speed_list) ? va.fan_speed_list : [];
    if (sp.length >= 2 && sp.length <= 4) return { src: 'speed', page: null, items: sp.map(function (o) {
      return { icon: 'mdi:fan', text: modeName(o), active: va.fan_speed === o, svc: { domain: 'vacuum', service: 'set_fan_speed', data: { fan_speed: o }, target: { entity_id: c.st } } };
    }) };
    return { src: null, page: null, items: [] };
  };
  // „Alle (n)“ of the mode moons: every mode as a row, the current one marked.
  (window._casoraPages || (window._casoraPages = {})).vacModes = function (sel) {
    var HH = window._casoraHH;
    if (!HH || !HH.page || !sel) return;
    HH.page('Reinigungsmodus', [sel], 'const UI = window._casoraUI, id = ' + JSON.stringify(sel) + ', st = states[id];\n'
      + 'if (!st) return "";\n'
      + 'return UI.section("control", (st.attributes.options || []).map(function (o) {\n'
      + '  return UI.row.action({ icon: o === st.state ? "mdi:radiobox-marked" : "mdi:radiobox-blank", label: window._casoraVac.modeName(o), '
      + 'value: o === st.state ? "Aktiv" : null, svc: { domain: "select", service: "select_option", data: { option: o }, target: { entity_id: id } } });\n'
      + '}), false);', sel);
  };
  V.modeName = modeName;

  V.inner = function (kind, c, states) {
    var UI = window._casoraUI;
    if (!UI) return '';
    var s = V.state(c, states);
    var esc = UI.esc, T = UI.tokens;
    var on = function (e) { return e && states[e] && states[e].state === 'on'; };
    var ok = function (e) { return e && states[e] && states[e].state !== 'unavailable'; };
    var pct = U.num(states, c.progress), bat = U.num(states, c.battery), area = U.num(states, c.area), mins = numIn(states, c.time, 'min');
    var room = U.str(states, c.room);
    var HH = window._casoraHH, SF = !!(HH && HH.on());

    if (kind === 'v_hero' || kind === 'v_stage' || kind === 'v_quick') {
      /* Popup v3 (richtlinien §5): „Zum Dock“ and „Orten“ from the former action row as quick tiles (start/pause is the
         stage pill; the rooms stay the list on the left – a › tile is not allowed in the quick choice). */
      if (kind === 'v_quick') {
        if (s.dead) return '';
        // Popup v3 (richtlinien §4.8, maintainer review 31.10.2026): the moons are the cleaning modes – a choice, the
        // current one marked; „Zum Dock“ and „Orten“ are commands and stand in the list („Steuerung“, v_ctl).
        var mq = V.modeMoons(c, states);
        return mq.items.length ? UI.quick(mq.items, null, { page: mq.page }) : '';
      }
      var ha = document.querySelector('home-assistant');
      if (ha && ha.hass) L.fetch(c, ha.hass, false);
      var sub = [], tone = s.error ? 'bad' : null;
      if (s.run || s.paused) {
        if (room) sub.push(room);
        if (area != null) sub.push(U.f(area, 1) + ' m²');
        if (mins != null) sub.push(U.dur(mins));
      } else {
        /* D-08: translate parts one by one (the whole sentence matched no entry) and „Uhr“ only in German. */
        var trV = window.casoraTr || function (x) { return x; };
        var deV = !window.casoraLocale || /^de/i.test(String(window.casoraLocale()));
        // „lädt“ only when the state does not say it already (owner 01.11.2026: „Lädt“ in the wheel and „Akku 100 % · lädt…“ under it).
        var chgSaid = /^lädt/i.test(String(s.label || ''));
        if (bat != null) sub.push(trV('Akku ' + Math.round(bat) + ' %') + (on(c.charging) && !chgSaid ? ' · ' + trV('lädt') : ''));
        var le = U.str(states, c.lastEnd);
        var lastW = trV('zuletzt');
        if (le) sub.push(lastW + ' ' + trV(U.day(new Date(le))).replace(/^(Heute|Gestern|Today|Yesterday)$/, function (x) { return x.toLowerCase(); }) + ', ' + U.clock(new Date(le)) + (deV ? ' Uhr' : ''));
      }
      var todo = V.todo(c, states);
      // On an error its reason first („Der Roboter steckt fest … · Akku 58 %“, issue #33), other urgent care last.
      if (!s.run && todo.length && todo[0].level === 2) { if (s.error) sub.unshift(todo[0].label); else sub.push(todo[0].label); tone = 'bad'; }
      var value = s.label, unit = null;
      if ((s.run || s.paused) && pct != null) { value = String(Math.round(pct)); unit = '% · ' + s.label; }
      /* Soft (declutter): „Akku 93 % · zuletzt Sa. 11:18, 20 m²“ – the last cleaning's area belongs to it. */
      if (SF && !(s.run || s.paused) && area != null && sub.length && sub[sub.length - 1].indexOf(lastW + ' ') === 0) sub[sub.length - 1] += ', ' + U.f(area, 1) + ' m²';
      /* Blueprint v2 (rule 1): state plus at most two extras – the rest is under „Mehr“ (Reinigung, Akku). */
      if (SF) sub = sub.slice(0, 2);
      /* Popup v3 (richtlinien §4 S4): progress (or the state) as the value, the head's words, the bar while cleaning,
         start/pause/continue as the stage pill (same vacuum services). */
      if (kind === 'v_stage') {
        var busy = s.run || s.paused;
        var subW = sub.map(function (x) { var ch = (window.casoraTr || String)('lädt'); return String(x).replace(' · ' + ch, ', ' + ch); });
        // While cleaning the head already says „Reinigt“ (richtlinien §3: head and wheel do not repeat), so the wheel's
        // word is only the room(s) – whole, never cut („Reinigt Küc…“, owner 01.11.2026) – and area/time the small line.
        var startedR = V.startedRooms(c.st, busy);
        var VR = window.casoraVacRooms, roomRun = !!(VR && s.run && VR.activeAreas(states, c.st).length);
        var busyW = busy ? V.roomsWord(startedR.length > 1 || !room ? startedR : [room]) : null;
        var busyP = busy ? [area != null ? U.f(area, 1) + ' m²' : null, mins != null ? U.dur(mins) : null].filter(Boolean).join(', ') : null;
        return UI.stage('progress', { value: busy && pct != null ? String(Math.round(pct)) : value, unit: busy && pct != null ? '%' : '',
          // Docked, the wheel's word has two lines (one per „·“ part): „Akku 93 %, lädt“ stays one part, and the last
          // cleaning („zuletzt Sa. 26.09., 12:02 Uhr, 20,2 m²“) is the small line under it – as a third part it was cut
          // to „lädt…“ (final review, 01.11.2026).
          word: busy ? busyW || null : subW.slice(0, 1).join(' · ') || null,
          program: busy ? busyP || null : subW.slice(1).join(' · ') || null,
          // Dial (richtlinien §4.8): cleaning progress, else the battery as the ring; the cleaning modes as moons.
          progress: busy && pct != null ? Math.max(0, Math.min(1, pct / 100)) : bat != null ? Math.max(0, Math.min(1, bat / 100)) : null,
          // A room clean running (casoraVacRooms): „Stopp“ sends the robot home instead of pausing it in the room.
          action: s.dead ? null : roomRun ? { text: 'Stopp', icon: 'mdi:stop', primary: true,
            svc: { domain: 'vacuum', service: 'return_to_base', data: {}, target: { entity_id: c.st } } }
            : { text: s.run ? 'Pause' : s.paused ? 'Fortsetzen' : 'Start', icon: s.run ? 'mdi:pause' : 'mdi:play', primary: true,
            svc: { domain: 'vacuum', service: s.run ? 'pause' : 'start', data: {}, target: { entity_id: c.st } } },
          moons: function () { return window._casoraLaundry.inner('v_quick', c, states); },
          state: s.dead ? 'na' : null });
      }
      var out = UI.hero({ value: value, unit: unit, sub: sub.join(' · ') || null, subTone: tone, center: true });
      /* Big buttons: to dock · start/pause · locate */
      var svc = function (service) { return esc(JSON.stringify({ domain: 'vacuum', service: service, data: {}, target: { entity_id: c.st } })); };
      var mdi = function (n, sz, col) { return '<ha-icon icon="' + esc(n) + '" style="--mdc-icon-size:' + esc(sz) + 'px;width:' + esc(sz) + 'px;height:' + esc(sz) + 'px;display:block;color:' + esc(col || 'currentColor') + ';"></ha-icon>'; };
      var docked = !s.run && !s.paused;
      var main = s.run ? { s: svc('pause'), i: 'mdi:pause', l: 'Pause' } : { s: svc('start'), i: 'mdi:play', l: s.paused ? 'Fortsetzen' : 'Start' };
      /* Soft: three round pills with icon and text, the main action filled. */
      /* Blueprint v2 (rule 4): the shared action row – start/pause filled in the device colour. */
      if (SF) {
        var vs = function (service) { return { domain: 'vacuum', service: service, data: {}, target: { entity_id: c.st } }; };
        return out + '<div style="margin-top:12px;">' + UI.actions([
          { text: 'Zum Dock', icon: 'mdi:home-import-outline', svc: vs('return_to_base'), disabled: s.dead || docked },
          { text: main.l, icon: main.i, svc: vs(s.run ? 'pause' : 'start'), primary: true, disabled: s.dead },
          { text: 'Orten', icon: 'mdi:map-marker-radius-outline', svc: vs('locate'), disabled: s.dead }]) + '</div>';
      }
      out += '<style>.hv-ctl{display:flex;align-items:center;justify-content:center;gap:22px;margin-top:14px;color:' + T.ink + ';font-family:' + T.font + ';}'
        + '.hv-b{border-radius:999px;display:grid;place-items:center;cursor:pointer;line-height:0;flex:none;width:52px;height:52px;'
        + 'background:var(--casora-popup-seg-fill, rgba(255,255,255,0.16));transition:background-color .16s ease, transform .12s ease;user-select:none;-webkit-user-select:none;}'
        + '.hv-b > *{pointer-events:none;}.hv-b.lg{width:68px;height:68px;background:' + T.ink + ';color:var(--casora-popup-ui-on-ink, #000);}'
        + '.hv-b.dis{opacity:.3;pointer-events:none;}.hv-b:active{transform:scale(var(--casora-press-scale,.97));}'
        + '.hv-cap{display:flex;justify-content:center;gap:22px;margin-top:6px;font-size:12px;color:' + T.ink3 + ';font-family:' + T.font + ';}'
        + '.hv-cap span{width:52px;display:flex;justify-content:center;white-space:nowrap;overflow:visible;}.hv-cap span.lg{width:68px;}</style>'
        + '<div class="hv-ctl">'
        + '<div class="hv-b' + (s.dead || docked ? ' dis' : '') + '" data-casora-svc="' + svc('return_to_base') + '">' + mdi('mdi:home-import-outline', 24) + '</div>'
        + '<div class="hv-b lg' + (s.dead ? ' dis' : '') + '" data-casora-svc="' + main.s + '">' + mdi(main.i, 32, '#000') + '</div>'
        + '<div class="hv-b' + (s.dead ? ' dis' : '') + '" data-casora-svc="' + svc('locate') + '">' + mdi('mdi:map-marker-radius-outline', 24) + '</div>'
        + '</div><div class="hv-cap"><span>Zum Dock</span><span class="lg">' + esc(main.l) + '</span><span>Orten</span></div>';
      return out;
    }

    if (kind === 'v_map') {
      var url = c.map && states[c.map] && (states[c.map].attributes || {}).entity_picture;
      if (!url) return '';
      var mapCss = V._mapCss[c.map] || 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;';
      /* Big view open (core stageZoom): a new markup would tear the enlarged element down, so the card keeps its last
         markup and the new picture is swapped into the live box (same double buffer as below). */
      var box = V._mapBox[c.map], bigBox = box && box.isConnected && box.parentNode && box.parentNode.classList.contains('big');
      if (bigBox && V._mapHtml && V._mapHtml[c.map]) {
        var cur = box.querySelector('img[data-map]:not([data-old])');
        if (!cur || cur.getAttribute('src') !== url) {
          if (cur) cur.setAttribute('data-old', '1');
          var ni = document.createElement('img');
          ni.setAttribute('data-map', c.map); ni.alt = ''; ni.style.cssText = mapCss + 'opacity:0;';
          ni.onload = function () { V.fit(ni); };
          ni.onerror = function () { ni.remove(); };
          ni.src = url;
          box.appendChild(ni);
        }
        return V._mapHtml[c.map];
      }
      var prevUrl = V._mapUrl[c.map];
      /* Keep the previous image underneath, show the new one only once loaded. */
      var under = prevUrl && prevUrl !== url
        ? '<img data-old="1" src="' + esc(prevUrl) + '" alt="" style="' + mapCss + '">' : '';
      var fresh = !!under || !V._mapCss[c.map];
      /* Tap enlarges the map (core big view, like the camera picture): the outer box is the zoom element, the inner
         box keeps 16:10 so the fitted percentages hold at any size. */
      var zcss = (window._casoraUI && window._casoraUI.zoomCss) || '';
      /* Heading like all sections (24.09.: otherwise the map sits higher than the first heading on the left). */
      var html = (SF ? HH.label('Karte') : '<div style="font-family:var(--primary-font-family,system-ui);font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);'
        + 'color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary,#fff));text-align:left;padding:0 4px 8px;">Karte</div>')
        + '<style>' + zcss + '.cv-map{position:relative;width:100%;border-radius:var(--casora-popup-row-radius, 20px);overflow:hidden;'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);}'
        + '.cv-map-in{position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;border-radius:var(--casora-popup-row-radius, 20px);'
        + 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));}'
        + '.cv-map.big{box-shadow:none;}.cv-map.big .cv-map-in{background:none;border-radius:0;}</style>'
        + '<div class="cv-map hui-st-img"' + (zcss ? ' data-casora-zoom="Karte" role="button" tabindex="0" aria-label="' + esc(window.casoraTr ? window.casoraTr('Vergrößern') : 'Vergrößern') + '"' : '') + '>'
        + '<div class="cv-map-in">'
        + under + '<img data-map="' + esc(c.map) + '" src="' + esc(url) + '" alt="" style="' + mapCss + (fresh ? 'opacity:0;' : '') + '" onload="window._casoraVac&&window._casoraVac.fit(this)" onerror="this.remove()"></div>'
        + (zcss ? '<div class="hui-st-zx" role="button" tabindex="0" aria-label="' + esc(window.casoraTr ? window.casoraTr('Verkleinern') : 'Verkleinern') + '"><ha-icon icon="mdi:fullscreen-exit"></ha-icon></div>' : '')
        + '</div>';
      V._mapHtml = V._mapHtml || {};
      V._mapHtml[c.map] = html;
      return html;
    }

    if (kind === 'v_attn') {
      /* Soft (declutter): only what needs something now – error, station/tanks, mop/water box
         and wear parts under 20 %. Everything else is under „Mehr“ (care). */
      var at = V.todo(c, states).filter(function (t) { return t.level === 2; }).map(function (t) {
        return { icon: 'mdi:alert-circle-outline', iconTone: 'bad', label: t.label, sub: t.sub || null };
      });
      if (c.mopOn && states[c.mopOn] && states[c.mopOn].state === 'off') at.push({ icon: 'mdi:water-off-outline', iconTone: 'warn', label: 'Mopp nicht angebracht' });
      if (c.boxOn && states[c.boxOn] && states[c.boxOn].state === 'off') at.push({ icon: 'mdi:cup-off-outline', iconTone: 'warn', label: 'Wasserkasten fehlt' });
      if (U.str(states, c.detergent) === 'low_detergent') at.push({ icon: 'mdi:bottle-tonic-outline', iconTone: 'warn', label: 'Reinigungsmittel nachfüllen' });
      c.parts.forEach(function (p) {
        var h3 = numIn(states, p[0], 'h');
        if (h3 == null) return;
        var due3 = h3 < 0.5, left3 = p[3] ? Math.max(0, Math.min(1, h3 / p[3])) : null;
        if (!due3 && !(left3 != null && left3 < 0.2)) return;
        var r3 = { icon: p[2], iconTone: 'warn', label: p[1], sub: due3 ? null : restText(states, p[0], h3),
          value: due3 ? (h3 < -1 ? 'Überfällig' : 'Fällig') : Math.round(left3 * 100) + ' %', valueTone: 'warn' };
        if (due3 && ok(p[4])) { r3.action = 'Erledigt'; r3.confirm = 'Zurücksetzen'; r3.svc = { domain: 'button', service: 'press', target: { entity_id: p[4] } }; r3.value = null; }
        at.push(r3);
      });
      return at.length ? UI.group(at, 'Braucht Aufmerksamkeit') : '';
    }

    if (kind === 'v_alerts') {
      var al = V.todo(c, states).filter(function (t) { return t.level === 2; }).map(function (t) {
        return { icon: 'mdi:alert-circle-outline', iconTone: 'bad', label: t.label, sub: t.sub || null };
      });
      if (c.mopOn && states[c.mopOn] && states[c.mopOn].state === 'off') al.push({ icon: 'mdi:water-off-outline', iconTone: 'warn', label: 'Mopp nicht angebracht' });
      if (c.boxOn && states[c.boxOn] && states[c.boxOn].state === 'off') al.push({ icon: 'mdi:cup-off-outline', iconTone: 'warn', label: 'Wasserkasten fehlt' });
      if (U.str(states, c.detergent) === 'low_detergent') al.push({ icon: 'mdi:bottle-tonic-outline', iconTone: 'warn', label: 'Reinigungsmittel nachfüllen' });
      return al.length ? UI.group(al, 'Hinweise') : '';
    }

    /* Popup layout (24.09.2026): button groups in glass cards like all sections, heading above (control popup). */
    var PL = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
      + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
      + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);padding:14px;';
    var HEAD = function (t) { return '<div style="font-family:' + T.font + ';font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');text-align:left;padding:0 4px 8px;">' + esc(t) + '</div>'; };
    var CAP = function (t) { return '<div style="font-family:' + T.font + ';font-size:13px;color:' + T.ink3 + ';text-align:left;padding:0 2px 8px;">' + esc(t) + '</div>'; };
    var CARD = function (inner) { return '<style>.hv-card .hui-seg{justify-content:flex-start;}</style><div class="hv-card" style="' + PL + '">' + inner + '</div>'; };
    /* Soft: labels in capitals, segments free without a card, sub lines dimmed. */
    if (SF) {
      HEAD = function (t) { return HH.label(t); };
      CAP = function (t) { return '<div style="font-family:' + T.font + ';font-size:13px;font-weight:600;color:var(--casora-soft-sub, ' + T.ink2 + ');text-align:left;padding:0 6px 8px;">' + esc(t) + '</div>'; };
      CARD = function (inner) { return HH.dense(inner, true); };
    }

    if (kind === 'v_run') {
      var rows = [];
      if (s.run || s.paused) {
        if (pct != null) rows.push({ icon: 'mdi:progress-clock', iconTone: 'accent', label: 'Fortschritt', value: Math.round(pct) + ' %',
          bar: Math.max(0, Math.min(1, pct / 100)), barTone: 'accent', entity: c.progress });
        if (room) rows.push({ icon: 'mdi:map-marker-outline', iconTone: 'accent', label: 'Aktueller Raum', value: room });
        if (area != null) rows.push({ icon: 'mdi:floor-plan', iconTone: 'accent', label: 'Gereinigte Fläche', value: U.f(area, 1) + ' m²' });
        var ls = U.str(states, c.lastStart);
        if (mins != null) rows.push({ icon: 'mdi:timer-outline', iconTone: 'accent', label: 'Läuft seit', value: U.dur(mins) });
        else if (ls) rows.push({ icon: 'mdi:clock-start', iconTone: 'accent', label: 'Gestartet', value: U.clock(new Date(ls)) + ' Uhr' });
        /* Soft: progress is in the head, here only room, area, run time. */
        if (SF) return UI.group(rows.filter(function (r) { return r.label !== 'Fortschritt'; }), 'Reinigung');
        return UI.group(rows, 'Reinigung');
      }
      var a0 = U.str(states, c.lastStart), e0 = U.str(states, c.lastEnd);
      if (a0 && e0) {
        var ta = new Date(a0), te = new Date(e0);
        rows.push({ icon: 'mdi:calendar-check-outline', iconTone: DIM, label: U.day(te), sub: U.clock(ta) + '–' + U.clock(te) + ' Uhr',
          value: U.dur((te - ta) / 60000) });
      }
      if (area != null) rows.push({ icon: 'mdi:floor-plan', iconTone: DIM, label: 'Fläche', value: U.f(area, 1) + ' m²' });
      return rows.length ? UI.group(rows, 'Letzte Reinigung') : '';
    }

    if (kind === 'v_rooms') {
      var ids = V.areas[c.st] || [];
      var hass = (document.querySelector('home-assistant') || {}).hass;
      ids = ids.filter(function (a) { return hass && hass.areas && hass.areas[a]; });
      if (!ids.length) return '';
      var sel = (V.sel[c.st] || []).filter(function (a) { return ids.indexOf(a) !== -1; });
      V.sel[c.st] = sel;
      var h = 'window._casoraVac.roomTap(this,event,';
      var btn = function (cls, inner, extra) {
        return '<div class="' + cls + '"' + (extra || '') + ' ontouchstart="' + h + '\'s\')" ontouchend="' + h + '\'t\')" onclick="' + h + '\'c\')">' + inner + '</div>';
      };
      return '<style>.hv-rooms{font-family:' + T.font + ';text-align:left;}'
        + '.hv-rl{font-size:var(--casora-h15-fs,15px);font-weight:var(--casora-h15-fw,600);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, ' + T.ink + ');padding:0 4px 8px;}'
        + '.hv-rw{display:flex;flex-wrap:wrap;gap:7px;}'
        + '.hv-room{font-size:14px;font-weight:500;padding:10px 14px;border-radius:999px;cursor:pointer;user-select:none;-webkit-user-select:none;'
        + 'background:var(--casora-popup-seg-fill, rgba(255,255,255,0.16));color:' + T.ink + ';transition:background-color .16s ease, color .16s ease;}'
        + '.hv-room.on{background:' + T.ink + ';color:var(--casora-popup-ui-on-ink, #000);}'
        + '.hv-go{margin-top:12px;text-align:center;font-size:16px;font-weight:600;padding:14px;border-radius:var(--casora-popup-row-radius, 20px);cursor:pointer;'
        + 'background:var(--casora-color-teal, #00C3D0);color:#fff;transition:opacity .16s ease;user-select:none;-webkit-user-select:none;}'
        // No room chosen yet: the button is a quiet hint („Räume antippen“) – greyed out it looked broken.
        + '.hv-go.hint{background:none;color:' + T.ink3 + ';font-size:14px;font-weight:500;padding:10px 4px 0;text-align:left;pointer-events:none;}</style>'
        /* Soft: room chips like the scene chips in the light popup, start as a round pill. */
        + (SF ? '<style>.hv-rw{gap:8px;}.hv-room{font-size:13px;font-weight:600;padding:10px 16px;background:var(--casora-lps-chip, var(--casora-soft-row-fill));'
          + 'color:var(--casora-lps-chip-ink, var(--casora-soft-sub));}.hv-room.on{background:var(--casora-soft-seg-on, #FFFDF9);color:var(--casora-soft-seg-on-ink, ' + T.ink + ');'
          + 'box-shadow:var(--casora-soft-seg-on-shadow, none);}.hv-go{border-radius:999px;font-size:14px;padding:13px;background:var(--casora-popup-ui-action, #276B64);'
          + 'color:var(--casora-popup-ui-on-action, #fff);}.hv-go.hint{background:none;color:var(--casora-soft-sub, ' + T.ink3 + ');font-size:13px;padding:10px 4px 0;}</style>' : '')
        + '<div class="hv-rooms" data-vac="' + esc(c.st) + '">' + (SF ? HH.label('Räume reinigen') + '<div><div class="hv-rw">'
          : '<div class="hv-rl">Räume reinigen</div><div style="' + PL + '"><div class="hv-rw">')
        + ids.map(function (a) { return btn('hv-room' + (sel.indexOf(a) !== -1 ? ' on' : ''), esc(hass.areas[a].name), ' data-area="' + esc(a) + '"'); }).join('')
        + '</div>' + btn('hv-go' + (sel.length ? '' : ' hint'), esc(V.goLabel(sel.length, sel))) + '</div></div>';
    }

    if (kind === 'v_ctl') {
      // Popup v3: the commands that are no choice (formerly moons) as action rows.
      if (s.dead) return '';
      var vc = function (service) { return { domain: 'vacuum', service: service, data: {}, target: { entity_id: c.st } }; };
      var docked3 = !s.run && !s.paused;
      return UI.section('control', [UI.row.action({ icon: 'mdi:home-import-outline', label: 'Zum Dock', sub: docked3 ? 'In der Station' : null,
        svc: docked3 ? null : vc('return_to_base') }), UI.row.action({ icon: 'mdi:map-marker-radius-outline', label: 'Orten', svc: vc('locate') })]);
    }

    if (kind === 'v_mode') {
      /* One „Reinigungsmodus“ card with sub lines per setting instead of loose button blocks. */
      var part = function (items, cap) { return (cap ? CAP(cap) : '') + UI.segments(items); };
      var seg = function (e, cap) {
        var st = e && states[e];
        if (!st || st.state === 'unavailable') return '';
        var opts = (st.attributes || {}).options || [];
        if (opts.length < 2) return '';
        return part(opts.map(function (o) {
          return { label: modeName(o), active: st.state === o, svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: e } } };
        }), cap);
      };
      var bits = [];
      var v3M = !!(window._casoraDish && window._casoraDish.v3 && window._casoraDish.v3());
      var modesAsMoons = v3M && V.modeMoons(c, states).src === 'mode';
      var m0 = modesAsMoons ? '' : seg(c.cleanMode, null); if (m0) bits.push(m0);
      var smart = c.cleanMode && states[c.cleanMode] && states[c.cleanMode].state === 'smart_mode';
      if (!smart) {
        var va = (states[c.st] || {}).attributes || {};
        var speeds = Array.isArray(va.fan_speed_list) ? va.fan_speed_list : [];
        if (speeds.length > 1) bits.push(part(speeds.map(function (o) {
          return { label: modeName(o), active: va.fan_speed === o, svc: { domain: 'vacuum', service: 'set_fan_speed', data: { fan_speed: o }, target: { entity_id: c.st } } };
        }), 'Saugstärke'));
        var w1 = seg(c.mopInt, 'Wasserstärke'); if (w1) bits.push(w1);
        var w2 = seg(c.mopMode, 'Wischmodus'); if (w2) bits.push(w2);
      } else if (bits.length && !v3M) {
        bits.push(SF ? UI.note('Smart wählt Saugstärke und Wischen je Raum selbst.')
          : '<div style="font-family:' + T.font + ';font-size:13px;color:' + T.ink3 + ';text-align:left;padding:0 2px;">Smart wählt Saugstärke und Wischen je Raum selbst.</div>');
      }
      var outM = bits.length ? HEAD(modesAsMoons ? 'Saugen und Wischen' : 'Reinigungsmodus') + CARD(bits.join('<div style="height:16px"></div>')) : '';
      var rt = c.routines.filter(ok).map(function (b) {
        var nm = String((states[b].attributes || {}).friendly_name || b);
        /* Drop device names in front: „<Roboter> Intensiv“ → „Intensiv“. */
        var bd = hass && hass.entities && hass.entities[b] && hass.devices && hass.devices[hass.entities[b].device_id];
        /* D-07: also the vacuum's own name (without a device entry it read „<Roboter> Intensiv“). */
        [bd && bd.name_by_user, bd && bd.name, ((states[c.st] || {}).attributes || {}).friendly_name].forEach(function (dn) {
          if (dn && nm.length > dn.length && nm.toLowerCase().indexOf(String(dn).toLowerCase() + ' ') === 0) nm = nm.slice(dn.length + 1);
        });
        return { icon: 'mdi:play-circle-outline', iconTone: 'accent', label: nm, sub: 'Programm aus der Roborock-App',
          svc: { domain: 'button', service: 'press', target: { entity_id: b } }, confirm: 'Starten' };
      });
      if (rt.length && !s.run) outM += (outM ? '<div style="height:18px"></div>' : '') + UI.group(rt, 'Programme');
      return outM;
    }

    if (kind === 'v_dock') {
      var rd = [];
      var act = function (e, icon, label, runLabel, sub) {
        if (!ok(e)) return;
        var o = on(e);
        rd.push({ icon: icon, iconTone: o ? 'accent' : DIM, label: label, sub: o ? runLabel : sub || null, value: o ? 'Läuft' : '',
          valueTone: 'accent', svc: { domain: 'switch', service: o ? 'turn_off' : 'turn_on', target: { entity_id: e } } });
      };
      var docked2 = !s.run && !s.paused;
      if (docked2) {
        act(c.empty, 'mdi:delete-empty-outline', 'Staubbehälter leeren', 'Wird geleert');
        act(c.wash, 'mdi:water-sync', 'Mopp waschen', 'Wird gewaschen');
        var dl = numIn(states, c.dryLeft, 'h');
        act(c.drying, 'mdi:weather-windy', 'Mopp trocknen', dl != null && dl > 0 ? 'noch ' + U.dur(dl * 60) : 'Trocknet');
      }
      var em = c.emptyMode && states[c.emptyMode];
      var out3 = rd.length ? UI.group(rd, 'Station') : '';
      if (em && em.state !== 'unavailable') {
        out3 += (out3 ? '<div style="height:18px"></div>' : '') + HEAD('Automatisch leeren') + CARD(UI.segments(((em.attributes || {}).options || []).map(function (o) {
          return { label: modeName(o), active: em.state === o, svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.emptyMode } } };
        })));
      }
      return out3;
    }

    if (kind === 'v_power') {
      var rb = [];
      /* Soft (declutter): battery is in the head, power goes – only the station's switch stays. */
      if (SF) {
        var sw0 = c.plug && states[c.plug];
        if (!sw0) return '';
        var po0 = sw0.state === 'on', dead0 = sw0.state === 'unavailable';
        /* issue 105: a switch on the right (UI.row.toggle), not the word „An“/„Aus“. */
        return UI.group([UI.row.toggle({ icon: 'mdi:power-plug', iconTone: 'good', offTone: 'bad', label: 'Station', on: po0, disabled: dead0,
          reason: 'Steckdose nicht erreichbar', sub: po0 ? null : 'Roboter lädt nicht',
          svc: { domain: 'switch', service: po0 ? 'turn_off' : 'turn_on', target: { entity_id: c.plug } }, confirm: po0 ? 'Ausschalten' : null })], 'Strom');
      }
      // Battery levels (casoraBattery): ≤ 10 % red, ≤ 20 % orange – the bar stays honest while charging too.
      var blv = (window.casoraBattery ? window.casoraBattery.level(bat) : (bat) <= 10 ? 'crit' : (bat) <= 20 ? 'low' : 'ok'), btn = (window.casoraBattery ? window.casoraBattery.tone(blv) : null);
      if (bat != null) rb.push({ icon: on(c.charging) ? 'mdi:battery-charging' : 'mdi:battery', iconTone: btn || 'good', label: 'Akku',
        sub: on(c.charging) ? 'Lädt' : null, value: Math.round(bat) + ' %', valueTone: btn, bar: bat / 100, barTone: btn || 'good', entity: c.battery });
      var sw = c.plug && states[c.plug];
      if (sw) {
        var po = sw.state === 'on', dead = sw.state === 'unavailable';
        rb.push(UI.row.toggle({ icon: 'mdi:power-plug', iconTone: 'good', offTone: 'bad', label: 'Station', on: po, disabled: dead,
          reason: 'Steckdose nicht erreichbar', sub: po ? null : 'Roboter lädt nicht',
          svc: { domain: 'switch', service: po ? 'turn_off' : 'turn_on', target: { entity_id: c.plug } }, confirm: po ? 'Ausschalten' : null }));
      }
      var pw = U.num(states, c.power);
      if (pw != null) rb.push({ icon: 'mdi:flash', iconTone: pw > 5 ? 'good' : DIM, label: 'Leistung', value: U.f(pw, pw < 10 ? 1 : 0) + ' W', entity: c.power });
      return rb.length ? L.wrap(UI.group(rb, 'Akku & Strom').replace(/data-casora-mi="/g, 'data-hp-metric="')) : '';
    }

    if (kind === 'v_care') {
      /* Time left is the robot's operating hours, not calendar time (except parts counted in days, restText) */
      var rc = c.parts.map(function (p) {
        var h2 = numIn(states, p[0], 'h');
        if (h2 == null) return null;
        var due = h2 < 0.5;
        var left = p[3] ? Math.max(0, Math.min(1, h2 / p[3])) : null;
        var warn = !due && left != null && left < 0.15;
        var row = { icon: p[2], iconTone: due ? 'warn' : warn ? 'warn' : 'accent', label: p[1],
          sub: due ? null : restText(states, p[0], h2),
          value: due ? (h2 < -1 ? 'Überfällig' : 'Fällig') : left != null ? Math.round(left * 100) + ' %' : null, valueTone: due ? 'warn' : null,
          bar: left != null ? left : null, barTone: due || warn ? 'warn' : 'good' };
        if (due && ok(p[4])) { row.action = 'Erledigt'; row.confirm = 'Zurücksetzen'; row.svc = { domain: 'button', service: 'press', target: { entity_id: p[4] } }; }
        return row;
      }).filter(Boolean);
      if (!rc.length) return '';
      var dueN = rc.filter(function (r) { return r.valueTone === 'warn' && !r.bar; }).length + rc.filter(function (r) { return /fällig/i.test(r.value || ''); }).length;
      var out4 = UI.group(rc, 'Pflege');
      if (dueN && !rc.some(function (r) { return r.action; })) out4 += '<div style="font-family:' + T.font + ';font-size:13px;color:' + T.ink3
        + ';padding:8px 4px 0;text-align:left;">Nach dem Reinigen in der Roborock-App zurücksetzen.</div>';
      return out4;
    }

    if (kind === 'v_settings') {
      var rs = [];
      if (ok(c.dnd)) {
        var dOn = on(c.dnd);
        var ds = U.str(states, c.dndStart), de = U.str(states, c.dndEnd);
        rs.push(UI.row.toggle({ icon: 'mdi:moon-waning-crescent', label: 'Nicht stören',
          sub: ds && de ? [ds, de].map(function (s) { var p = s.split(':'); return window.casoraWallText(+p[0], +p[1]); }).join('–') + ' Uhr' : null, on: dOn, entity: c.dnd }));
      }
      if (ok(c.lock)) {
        var lOn = on(c.lock);
        rs.push(UI.row.toggle({ icon: 'mdi:lock-outline', label: 'Kindersicherung', sub: 'Tasten an der Station', on: lOn, entity: c.lock }));
      }
      var vol = U.num(states, c.volume);
      if (vol != null) rs.push({ icon: 'mdi:volume-medium', iconTone: DIM, label: 'Lautstärke', value: Math.round(vol) + ' %', entity: c.volume });
      /* Soft: „Weitere Einstellungen“ is the popup's last section (HH.layout settings), this part sits under „Mehr“. */
      if (!SF) rs.push(UI.settingsRow(c.st));
      return rs.length ? UI.group(rs, SF ? 'Optionen' : 'Einstellungen') : '';
    }

    if (kind === 'v_stats') {
      var rs2 = [];
      var tot = U.num(states, c.total), base0 = U.num(states, c.dayBase);
      // Without an own day counter: reading at midnight from the history (Casora).
      if (base0 == null && c.total && window.casoraDevice && window.casoraDevice.dayStart) base0 = window.casoraDevice.dayStart(c.total);
      if (tot != null && base0 != null) {
        var today = Math.max(0, Math.round(tot - base0));
        rs2.push({ icon: 'mdi:calendar-today', iconTone: 'accent', label: 'Heute', value: today === 1 ? '1 Reinigung' : today + ' Reinigungen' });
      }
      if (tot != null) rs2.push({ icon: 'mdi:counter', iconTone: 'accent', label: 'Reinigungen insgesamt', value: String(Math.round(tot)) });
      var tt = numIn(states, c.totalTime, 'h'), ta2 = U.num(states, c.totalArea);
      if (tt != null) rs2.push({ icon: 'mdi:timer-sand', iconTone: 'accent', label: 'Laufzeit insgesamt', value: U.f(tt, 0) + ' Std.' });
      if (ta2 != null) rs2.push({ icon: 'mdi:floor-plan', iconTone: 'accent', label: 'Fläche insgesamt', value: U.f(ta2, 0) + ' m²' });
      if (tot && ta2) rs2.push({ icon: 'mdi:vector-square', iconTone: 'accent', label: 'Ø pro Reinigung',
        value: U.f(ta2 / tot, 1) + ' m²' + (tt ? ' · ' + U.dur(tt * 60 / tot) : '') });
      return rs2.length ? UI.group(rs2, 'Statistik') : '';
    }
    return '';
  };

  var prevInner = L.inner;
  L.inner = function (kind, c, states) { return kind.indexOf('v_') === 0 ? V.inner(kind, c, states) : prevInner(kind, c, states); };

  var hasMapS = function (c, states) { return !!(c.map && states[c.map]); };
  V.popup = function (entity, variables, states, hass) {
    var UI = window._casoraUI;
    if (!UI || !entity) return { type: 'vertical-stack', cards: [] };
    var c = V.resolve(entity, variables, states, hass);
    var d0 = L.data[c.st];
    L.fetch(c, hass, !d0 || !d0.ts || Date.now() - d0.ts > 10000);
    /* Rooms: area mapping from the registry (vacuum.clean_area) */
    if (hass && hass.callWS && !V.areas['_req_' + c.st]) {
      V.areas['_req_' + c.st] = 1;
      hass.callWS({ type: 'config/entity_registry/get', entity_id: c.st }).then(function (r) {
        var m = r && r.options && r.options.vacuum && r.options.vacuum.area_mapping;
        if (m) V.areas[c.st] = Object.keys(m);
      }).catch(function () {});
    }
    // Casora's own sensor carries the mapping live and for non-admins too (the registry call above needs admin and
    // answers after the first draw).
    var _vrA = window.casoraVacRooms ? window.casoraVacRooms.areasOf(states, c.st) : [];
    if (_vrA.length) V.areas[c.st] = _vrA;
    if (!V.areas[c.st] && Array.isArray(variables && variables.clean_areas)) V.areas[c.st] = variables.clean_areas;
    var _c = JSON.stringify(c);
    var watch = V.watch(c);
    var s = V.state(c, states);
    var fields = {}, fstyle = {};
    var add = function (k, v) { fields[k] = v; fstyle[k] = [{ 'justify-self': 'stretch' }]; };
    var tpl = function (kind, async) {
      return '[[[ const c = ' + _c + '; return window._casoraLaundry ? window._casoraLaundry.' + (async ? 'slot' : 'inner')
        + "('" + kind + "', c, states) : ''; ]]]";
    };
    add('hero', tpl('v_hero', false));
    add('map', tpl('v_map', false));

    /* History: battery (48 h); rows switch to progress, station power or daily consumption. */
    if (typeof window._hpChartCfg === 'function' && c.battery) {
      window._hpChartCfg(c.battery, 'Akku', '48h', 'c3', 120);
      if (c.progress) window._hpChartCfg(c.progress, 'Fortschritt', '24h', c.color, 120);
      if (c.power) window._hpChartCfg(c.power, 'Leistung der Station', '24h', 'c2', 120);
      if (c.energy) {
        /* Consumption per day as bars (statistic change per day), 7 or 30 days. */
        [['hwd7:', '7d'], ['hwd30:', '30d']].forEach(function (x) { window._hpBarCfg(x[0] + c.energy, c.energy, 'Verbrauch pro Tag', x[1], 2); });
      }
      var plate = 'background:var(--casora-popup-row-fill, rgba(255,255,255,0.10));border-radius:var(--casora-popup-row-radius, 20px);'
        + 'box-shadow:var(--casora-popup-plate-shadow, none);backdrop-filter:var(--casora-popup-plate-backdrop, none);'
        + '-webkit-backdrop-filter:var(--casora-popup-plate-backdrop, none);';
      if (typeof window._hpChartTitle === 'function') {
        add('chart', window._casoraHH && window._casoraHH.on() ? window._casoraHH.chart(window._hpChartTitle(c.battery), plate + 'height:100%;box-sizing:border-box;')
          : '<div style="' + plate + 'padding:var(--casora-soft-plate-pad, 14px 10px 6px);height:100%;box-sizing:border-box;">'
          + '<div class="hp-ct" style="font-family:var(--primary-font-family,system-ui);font-size:15px;font-weight:600;'
          + 'letter-spacing:-0.01em;color:var(--casora-popup-tiles-text-primary,#fff);text-align:left;padding:0 6px;">'
          + U.esc(window._hpChartTitle(c.battery)) + '</div>'
          + '<div class="hp-chart-slot" style="min-height:150px;margin:6px 0 0;"></div></div>');
        if (typeof window._hpChartInit === 'function') window._hpChartInit(c.battery);
      }
    }
    add('alerts', tpl('v_alerts', false));
    add('run', tpl('v_run', false));
    add('rooms', tpl('v_rooms', false));
    add('mode', tpl('v_mode', false));
    add('dock', tpl('v_dock', false));
    add('power', tpl('v_power', false));
    add('care', tpl('v_care', false));
    add('energy', tpl('energy', true));
    add('stats', tpl('v_stats', false));
    add('settings', tpl('v_settings', false));

    /* Soft (declutter 01.10.2026): head with buttons, on the left mode/programs and rooms, on the right
       map and „Braucht Aufmerksamkeit“; station actions, auto empty, settings,
       care, statistics, cleaning and the station's switch under „Mehr“. No battery chart,
       no „Akku & Strom“, no consumption. */
    if (window._casoraHH && window._casoraHH.on() && window._casoraHH.layout) {
      var HH = window._casoraHH;
      var f2 = { hero: fields.hero, mode: fields.mode, rooms: fields.rooms, map: hasMapS(c, states) ? fields.map : null,
        /* B-11: „Braucht Aufmerksamkeit“ only when something is pending – otherwise „Mehr“ would sit alone top right. */
        attn: (function () {
          try {
            var h = window._casoraLaundry && window._casoraLaundry.inner('v_attn', c, states);
            return String(h || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, '').trim() ? tpl('v_attn', false) : undefined;
          } catch (e) { return tpl('v_attn', false); }
        })() };
      f2.more = HH.moreCard(watch, 'const c = ' + _c + ';\nconst L = window._casoraLaundry, H = window._casoraHH;\n'
        + 'return L && H ? H.more("vacuum", ["v_dock", "v_settings", "v_care", "v_stats", "v_run", "v_power"].map(function (k) {'
        + ' return L.inner(k, c, states); })) : "";', c.st);
      /* Popup v3: the head with its action row becomes the stage, „Zum Dock“/„Orten“ the quick choice. */
      var v3V = !!(window._casoraDish && window._casoraDish.v3 && window._casoraDish.v3());
      // The cleaning modes are the dial's moons (v_stage), „Zum Dock“/„Orten“ the list „Steuerung“ (v_ctl).
      if (v3V) { delete f2.hero; f2.stage = tpl('v_stage', true); f2.ctl = tpl('v_ctl', false); }
      return HH.layout({ entity: c.st, watch: watch, fields: f2, top: v3V ? [] : undefined, stage: v3V ? 'stage' : null,
        left: v3V ? ['ctl', 'rooms', 'mode'] : ['rooms', 'mode'], right: ['map', 'attn', 'more'], settings: states[c.st] ? c.st : null });
    }

    var makeCol = function (keys) {
      return window._casoraColumn(keys, { entity: c.st, watch: watch, field: function (k) { return fields[k]; }, style: function (k) { return fstyle[k]; } });
    };
    /* Popup standard (24.09.2026): status + buttons on top, history full width; controls on the left
       (hints, cleaning, rooms, mode, station, settings), info on the right (map, battery, care, consumption, statistics). */
    var top = {}, topStyle = {};
    top.hero = { card: makeCol(['hero']) }; topStyle.hero = fstyle.hero;
    var pair = [];
    var hasMap = !!(c.map && states[c.map]);
    if (fields.chart) { top.chart = fields.chart; topStyle.chart = [{ 'justify-self': 'stretch' }, { 'align-self': 'stretch' }]; pair.push('chart'); }
    var _sp = window._casoraSplit ? window._casoraSplit('vacuum', ['alerts', 'rooms', 'mode', 'dock', 'settings'], (hasMap ? ['map'] : []).concat(['run', 'power', 'care', 'energy', 'stats']), { pinRight: ['map'] }) : { left: ['alerts', 'rooms', 'mode', 'dock', 'settings'], right: (hasMap ? ['map'] : []).concat(['run', 'power', 'care', 'energy', 'stats']) };
    top.left = { card: makeCol(_sp.left) }; topStyle.left = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    top.right = { card: makeCol(_sp.right) }; topStyle.right = [{ 'justify-self': 'stretch' }, { 'align-self': 'start' }];
    var narrow = ['hero'].concat(pair, ['left', 'right']).map(function (k) { return '"' + k + '"'; }).join(' ');
    var wide = '"hero hero"' + (pair.length ? ' "chart chart"' : '') + ' "left right"';
    var wrapperStyle = [
      ':host { --ha-card-box-shadow: none !important; --button-card-box-shadow: none !important; --button-card-box-shadow-hover: none !important; overflow: visible !important; }',
      'ha-card { background: transparent !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; cursor: default !important; overflow: visible !important; }',
      'ha-card:hover { box-shadow: none !important; }',
      'ha-ripple { display: none !important; }',
      '@media (max-width: 600px) { ha-card { padding-left: 14px !important; padding-right: 14px !important; } }',
      ':host { --ha-card-backdrop-filter: none !important; --ha-card-background: transparent !important; --card-background-color: transparent !important; --ha-card-border-width: 0px !important; }',
      'ha-card::before, ha-card::after, #card::before, #card::after, #container::before, #container::after { display: none !important; }',
      'ha-card { will-change: auto !important; }',
      '#container { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
      'ha-card.disabled { pointer-events: auto !important; }',
    ].join('\n');
    return {
      type: 'custom:button-card', entity: c.st, triggers_update: [],
      card_mod: { style: wrapperStyle },
      extra_styles: '@media (min-width: 761px) { #container { grid-template-areas: ' + wide + ' !important;'
        + ' grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important; column-gap: var(--casora-popup-col-gap, 20px) !important; } }',
      tap_action: { action: 'none' },
      show_icon: false, show_name: false, show_label: false, show_state: false,
      styles: {
        card: [{ background: 'transparent' }, { border: 'none' }, { 'box-shadow': 'none' }, { padding: window._casoraHH && window._casoraHH.on() ? '0 26px 22px 26px' : '6px 26px 22px 26px' }],
        grid: [{ 'grid-template-areas': narrow }, { 'grid-template-columns': 'minmax(0, 1fr)' },
               { 'align-items': 'start' }, { 'row-gap': 'var(--casora-popup-sec-gap, 18px)' }],
        custom_fields: topStyle,
      },
      custom_fields: top,
    };
  };
})();


// ── Clean one room (owner decision 08.12.2026, „Diesen Raum saugen“) ────────────────────────────────
// HA (since 2026.3) cleans areas: vacuum.clean_area with cleaning_area_id, for a vacuum with the feature CLEAN_AREA
// (16384) whose segments the user mapped to areas. Which vacuum maps which area, and which rooms it is cleaning now,
// comes from sensor.casora_vacuum_rooms (vacuum_rooms.py: areas, active, runs) – the same for every device.
// Pure parts for dev/unit/vacuum_room_clean.mjs; the vacuum tile, its popup, the bell and the Studio hint read them.
// (A room-head badge „Saugen“ was dropped by the owner on 08.12.2026: rooms are picked in the vacuum popup.)
(function () {
  if (window.casoraVacRooms) return;
  var SENSOR = 'sensor.casora_vacuum_rooms';
  var CLEAN_AREA = 16384;
  var R = window.casoraVacRooms = {};
  var attrs = function (states) { var s = states && states[SENSOR]; return (s && s.attributes) || {}; };
  R.SENSOR = SENSOR;
  R.supports = function (st) { return !!st && (Number((st.attributes || {}).supported_features) & CLEAN_AREA) === CLEAN_AREA; };
  // Areas a vacuum maps (in the user's order), [] without a mapping.
  R.areasOf = function (states, vid) { var a = (attrs(states).areas || {})[vid]; return Array.isArray(a) ? a.slice() : []; };
  // The room clean in progress: its areas while the robot cleans (or pauses in it), else [].
  R.activeAreas = function (states, vid) {
    var run = (attrs(states).active || {})[vid], st = states && states[vid];
    if (!run || !Array.isArray(run.areas) || !st) return [];
    return st.state === 'cleaning' || st.state === 'paused' ? run.areas.slice() : [];
  };
  R.areaName = function (hass, a) { var ar = hass && hass.areas && hass.areas[a]; return ar && ar.name ? String(ar.name) : null; };
  // „Küche“, „Küche + Flur“, „3 Räume“.
  R.roomsText = function (hass, ids) {
    var n = (ids || []).map(function (a) { return R.areaName(hass, a); }).filter(Boolean);
    if (!n.length) return '';
    return n.length <= 2 ? n.join(' + ') : n.length + ' Räume';
  };
  // The start button of the vacuum popup's room chips: „Küche saugen“, „Küche + Flur saugen“, „3 Räume saugen“.
  R.goText = function (hass, ids) { var t = R.roomsText(hass, ids); return t ? t + ' saugen' : ''; };
  // The bell when a room clean ends: „Küche gesaugt“, „Küche und Flur gesaugt“, „Küche, Flur und Bad gesaugt“.
  R.doneText = function (hass, ids) {
    var n = (ids || []).map(function (a) { return R.areaName(hass, a); }).filter(Boolean);
    if (!n.length) return '';
    return (n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]) + ' gesaugt';
  };
  // The rooms of one cleaning: every start from a moment before it began (the call comes first) until it docked
  // (`end`; a robot that resumes within the quiet time stays in the same cleaning). A plain start in between means the
  // whole home: no room words then.
  R.runAreas = function (states, vid, start, end) {
    var runs = (attrs(states).runs || {})[vid];
    if (!Array.isArray(runs) || !isFinite(start)) return [];
    var to = (isFinite(end) && end > start ? end : start) + 120000, out = [], whole = false, hit = false;
    runs.forEach(function (r) {
      var t = Date.parse(r && r.at);
      if (!isFinite(t) || t < start - 600000 || t > to || !Array.isArray(r.areas)) return;
      hit = true;
      if (!r.areas.length) whole = true;
      r.areas.forEach(function (a) { if (out.indexOf(a) === -1) out.push(a); });
    });
    return hit && !whole ? out : [];
  };
  // The vacuum tile while a room clean runs: „Wohnzimmer · läuft“, else ''. On the phone (owner 08.12.2026) the narrow
  // tile shows only the room: „Wohnzimmer“, several „Wohnzimmer +1“.
  R.tileWord = function (hass, vid, phone) {
    var ids = R.activeAreas((hass && hass.states) || {}, vid);
    if (phone) {
      var n = ids.map(function (a) { return R.areaName(hass, a); }).filter(Boolean);
      return n.length ? n[0] + (n.length > 1 ? ' +' + (n.length - 1) : '') : '';
    }
    var t = R.roomsText(hass, ids);
    return t ? t + ' · läuft' : '';
  };
  // Studio: a robot that could clean rooms but has none assigned.
  R.needsMapping = function (states, vid) {
    return !!vid && R.supports(states && states[vid]) && !!(states && states[SENSOR]) && !R.areasOf(states, vid).length;
  };
})();

// ── Notifications: line wrapping (23.09.2026) ───────────────────────────────
// Titles in the bell may take two lines instead of being cut off with „…“.
// Whether a robot vacuum is done or only resting at the station in between has been decided
// by the bell itself for all makers since 1.0.7 (vacuumRuns in casora-core.js).
(function () {
  if (window._casoraNotifyVac) return;
  window._casoraNotifyVac = true;

  var css = document.createElement('style');
  css.id = 'casora-notify-wrap';
  css.textContent = '.casora-notify-menu .hui-inner > div[style*="flex:1"] > div:first-child {'
    + ' white-space: normal !important; display: -webkit-box !important; -webkit-box-orient: vertical !important;'
    + ' -webkit-line-clamp: 2 !important; line-clamp: 2 !important; overflow-wrap: anywhere; line-height: 1.22 !important; }';
  if (!document.getElementById(css.id)) (document.head || document.documentElement).appendChild(css);
})();


/* Popup v3 of the generic appliance tile (casora_appliance, richtlinien §4 S4 + §4.8 dial): the state or the time
   left as the value, the progress as the ring (only while it runs and the entity reports it), programme and phase as
   the word, „Fertig gegen 14:30 Uhr“ under it. Same state words as the tile's popup before (template casora_appliance). */
(function () {
  var DISH = { run: ['Läuft', true], pause: ['Pausiert', true], actionrequired: ['Eingriff nötig', true], finished: ['Fertig', false],
    error: ['Fehler', false], aborting: ['Stoppt …', true], delayedstart: ['Startet später', true], ready: ['Bereit', false], inactive: ['Aus', false] };
  var GEN = { off: ['Aus', false], idle: ['Bereit', false], starting: ['Startet', true], running: ['Läuft', true], paused: ['Pausiert', false],
    user_paused: ['Pausiert', false], ending: ['Endet', true], finished: ['Fertig', false], anti_wrinkle: ['Knitterschutz', true],
    delay_wait: ['Startet später', false], interrupted: ['Unterbrochen', false], force_stopped: ['Gestoppt', false], rinse: ['Spülen', true],
    clean: ['Reinigung', true], unknown: ['Unbekannt', false] };
  var PROG = { favorite_001: 'Favorit', dishcare_dishwasher_program_auto2: 'Auto', dishcare_dishwasher_program_eco50: 'Eco 50°',
    dishcare_dishwasher_program_intensiv70: 'Intensiv 70°', dishcare_dishwasher_program_machinecare: 'Maschinenreinigung',
    dishcare_dishwasher_program_prerinse: 'Vorspülen', dishcare_dishwasher_program_quick45: 'Schnell 45°', dishcare_dishwasher_program_quick65: 'Schnell 65°' };
  var PHASE = { prerinse: 'Vorspülen', mainwash: 'Hauptwäsche', finalrinse: 'Klarspülen', drying: 'Trocknen' };
  var str = function (states, id) { var s = id && states[id] && states[id].state; return !s || s === 'unknown' || s === 'unavailable' ? null : s; };
  var num = function (states, id) { var s = str(states, id); var n = s == null ? NaN : parseFloat(s); return isNaN(n) ? null : n; };
  var clock = function (d) { return window.casoraClockAt(d); };
  // ids: { st, progress, remaining, end, program, phase }
  window._casoraApplianceStage = function (ids, states) {
    var UI = window._casoraUI;
    if (!UI || !UI.stage) return '';
    var raw = (str(states, ids.st) || '').toLowerCase();
    var m = (ids.program ? DISH : GEN)[raw] || [ids.program ? 'Bereit' : 'Unbekannt', false];
    var active = m[1];
    // Minutes left: the finish time first (timestamp), else the remaining-time sensor (min or h).
    var left = null, endAt = null;
    var endS = str(states, ids.end);
    if (endS) { var t = Date.parse(endS); if (isFinite(t) && t > Date.now()) { endAt = new Date(t); left = (t - Date.now()) / 60000; } }
    if (left == null) {
      var r = num(states, ids.remaining), u = ids.remaining && states[ids.remaining] ? (states[ids.remaining].attributes || {}).unit_of_measurement : 'min';
      if (r != null && r > 0) { left = u === 'h' ? r * 60 : u === 's' ? r / 60 : r; endAt = new Date(Date.now() + left * 60000); }
    }
    var progRaw = str(states, ids.program), prog = progRaw ? (PROG[progRaw] || progRaw) : null;
    var phase = PHASE[(str(states, ids.phase) || '').toLowerCase()] || null;
    var pct = num(states, ids.progress);
    var value = m[0], unit = '';
    if (active && left != null && left > 0) {
      var h = Math.floor(left / 60), mi = Math.round(left % 60);
      value = h ? h + ':' + (mi < 10 ? '0' : '') + mi : String(mi);   // display-zone: duration, time left
      unit = h ? 'Std. übrig' : 'Min. übrig';
    }
    var word = [value !== m[0] ? m[0] : null, phase, prog].filter(Boolean).join(' · ') || null;
    var dead = !states[ids.st] || /^(unavailable|unknown)$/.test(String(states[ids.st].state));
    return UI.stage('progress', { value: dead ? 'Nicht verfügbar' : value, unit: unit, word: dead ? null : word,
      progress: active && pct != null ? Math.max(0, Math.min(1, pct / 100)) : null,
      program: active ? [pct != null ? Math.round(pct) + ' %' : null, endAt ? 'Fertig gegen ' + clock(endAt) + ' Uhr' : null].filter(Boolean).join(' · ') || null : null,
      state: dead ? 'na' : null });
  };
})();


// ── Oven (popup v3, richtlinien §4 S4 + §4.8 dial) ─────────────────────────────
// Home Connect ovens (HA core: operation_state, selected_program cooking_oven_program_heating_mode_…,
// oven_current_cavity_temperature …; Home Connect Local / homeconnect_ws: sensor_operation_state, select_program
// cooking_oven_program_heatingmode_…, sensor_oven_current_temperature …) on a dishwasher tile (casora_geschirrspueler)
// or the generic appliance tile (casora_appliance). Before, an oven fell into the dishwasher's popup (programme names
// raw, a start moon although the oven does not allow remote start, its device values gone) or the appliance's lone stage.
//   window._casoraOven.is(hass, id)            – the device of id is an oven
//   window._casoraOven.find(hass, id)          → fields of the device (casoraOvenFind.fields in 00-finder.js, plus light …)
//   window._casoraOven.popup(id, states, hass) – popup: stage (cavity temperature vs target, progress, programme),
//                                                programme row, options, the device as one plate, the cavity Verlauf
//   window._casoraOven.sec(part, C, states, hass) – live parts (line, stage, prog, opts, dev)
//   window._casoraOven.tile / level / color       – the oven's own tile casora_oven („Aus“, „Heizt auf 180 °C“, „152 °C“)
(function () {
  if (window._casoraOven) return;
  var O = window._casoraOven = {};
  var T = function (x) { return typeof window.casoraTr === 'function' ? window.casoraTr(x) : x; };
  var DIM = 'rgba(255,255,255,0.18)';
  var bad = function (s) { return s == null || s === '' || s === 'unknown' || s === 'unavailable'; };
  var str = function (states, id) { var s = id && states[id] && states[id].state; return bad(s) ? null : String(s); };
  var num = function (states, id) { var s = str(states, id), n = s == null ? NaN : parseFloat(s); return isFinite(n) ? n : null; };
  var clock = function (d) { return window.casoraClockAt(d); };
  // Recognition and the field table: casoraOvenFind (00-finder.js, shared with the Studio and live_finder.py).
  var OF = function () { return window.casoraOvenFind; };
  var list = function (hass, id) {
    var CD = window.casoraDevice;
    return CD && CD.entities && hass ? CD.entities(hass, id) : [];
  };
  O.is = function (hass, id) { return !!(OF() && OF().is(hass, id)); };
  O.find = function (hass, id) {
    var L = list(hass, id), c = OF() ? OF().find(hass, id) : {};
    // The cavity light: a light of the device (light_oven_cavity, light_internal), else the read-only illumination sensor.
    c.light = (L.filter(function (e) { return e.domain === 'light'; })[0] || {}).entity_id || null;
    // Connection: the integration's own sensor, else a connectivity sensor of the device that is no cloud link.
    if (!c.conn) c.conn = (L.filter(function (e) { return e.domain === 'binary_sensor' && e.dc === 'connectivity' && !/backend|cloud/.test(String(e.key || '')); })[0] || {}).entity_id || null;
    c.st = c.state || id;
    c.power = c.powerSw || c.powerSel;
    c.door = c.doorSensor || c.doorBin;
    c.device = window.casoraDevice && window.casoraDevice.deviceOf ? window.casoraDevice.deviceOf(hass, id) : null;
    c.hcStart = !!(hass && hass.services && hass.services.home_connect && hass.services.home_connect.start_selected_program);
    // Home Connect in HA core (start through its action, not a button).
    c.core = L.some(function (e) { return e.key === 'operation_state'; });
    return c;
  };
  O.watch = function (c) {
    return [c.st, c.sel, c.prog, c.temp, c.target, c.progress, c.remaining, c.startIn, c.power, c.lock, c.fastPre, c.meat, c.remoteStart,
      c.door, c.light, c.lightIllum, c.conn, c.start, c.pause, c.resume, c.stop].filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  };

  // Heating modes: Casora's word and symbol (compared without "_" and "."; HA core writes heating_mode_hot_air,
  // Home Connect Local heatingmode_hotair). HA's translation of the select wins for the name when it has one.
  var MODES = {
    topbottomheating: ['Ober-/Unterhitze', 'mdi:format-vertical-align-center'], topbottomheatingeco: ['Ober-/Unterhitze Eco', 'mdi:leaf'],
    hotair: ['Heißluft', 'mdi:fan'], hotaireco: ['Heißluft Eco', 'mdi:leaf'],
    hotairgrilling: ['Heißluftgrillen', 'mdi:grill'], grilllargearea: ['Grill, große Fläche', 'mdi:grill'],
    grillsmallarea: ['Grill, kleine Fläche', 'mdi:grill-outline'], bottomheating: ['Unterhitze', 'mdi:format-vertical-align-bottom'],
    intensiveheat: ['Intensivhitze', 'mdi:fire'], pizzasetting: ['Pizzastufe', 'mdi:pizza'], slowcook: ['Niedertemperaturgaren', 'mdi:timer-sand'],
    keepwarm: ['Warmhalten', 'mdi:thermometer-low'], preheating: ['Vorheizen', 'mdi:thermometer-chevron-up'],
    preheatovenware: ['Geschirr vorwärmen', 'mdi:bowl-mix-outline'], frozenheatupspecial: ['Tiefkühlgerichte', 'mdi:snowflake'],
    desiccation: ['Dörren', 'mdi:fruit-grapes-outline'], defrost: ['Auftauen', 'mdi:snowflake-melt'], proof: ['Gären', 'mdi:bread-slice-outline'],
  };
  var modeOf = function (p) {
    var k = String(p || '').toLowerCase().replace(/^.*heating[._]?mode[._]?/, '').replace(/[_.]/g, '');
    return MODES[k] || null;
  };
  O.progName = function (p, sel) {
    if (!p) return null;
    try {
      var h = document.querySelector('home-assistant');
      var t = sel && h && h.hass && typeof h.hass.formatEntityState === 'function' ? h.hass.formatEntityState(sel, p) : null;
      if (t && t !== p) return t;
    } catch (x) { /* raw */ }
    var m = modeOf(p);
    if (m) return T(m[0]);
    var r = String(p).replace(/^cooking[._]?oven[._]?program[._]?(heating[._]?mode[._]?)?/i, '').replace(/[_.]/g, ' ').trim();
    return r ? r.charAt(0).toUpperCase() + r.slice(1) : String(p);
  };
  O.progIcon = function (p) { return (modeOf(p) || [0, 'mdi:stove'])[1]; };
  var NAMES = { name: O.progName, icon: O.progIcon, icon0: 'mdi:stove' };

  // State, temperatures, time left and the tile's words: casoraOvenFind (00-finder.js; the Studio preview has it too).
  O.state = function (states, c) { return OF().state(states, c); };
  var deg = function (states, id) { return OF().deg(states, id); };
  var unitOf = function (states, id) { return OF().unit(states, id); };
  // casoraNoEval (casora-core.js) when loaded, else the same guard: a text starting with "[[[" gets a zero-width space.
  var noEval = function (v) { return window.casoraNoEval ? window.casoraNoEval(v) : (typeof v === 'string' && /^\s*\[\[\[/.test(v) ? '\u200b' + v : v); };
  var minsLeft = function (states, id) { return OF().minsLeft(states, id); };
  // Remote start: only when the oven allows it (Home Connect „Fernstart erlaubt“ / remote_start).
  var startSvc = function (states, c) {
    if (c.remoteStart && str(states, c.remoteStart) !== 'on') return null;
    if (c.start && states[c.start] && states[c.start].state !== 'unavailable') return { domain: 'button', service: 'press', target: { entity_id: c.start } };
    if (c.hcStart && c.device && c.core) return { domain: 'home_connect', service: 'start_selected_program', data: { device_id: c.device } };
    return null;
  };
  var okBtn = function (states, e) { return !!(e && states[e] && states[e].state !== 'unavailable'); };

  // Tile „Backofen“ (casora_oven): casoraOvenFind.tile / level / color (00-finder.js).
  O.tile = function (id, states, hass) { return OF().tile(hass, id, states); };
  O.level = function (id, states, hass) { return OF().level(hass, id, states); };
  O.color = function (level) { return OF().color(level); };

  O.sec = function (part, C, states) {
    var UI = window._casoraUI;
    if (!UI || !C) return '';
    var c = C, s = O.state(states, c);
    var sel = c.sel && states[c.sel];
    var actRaw = str(states, c.prog);
    var progRaw = actRaw || (sel ? str(states, c.sel) : null);
    var progTxt = progRaw ? O.progName(progRaw, actRaw ? states[c.prog] : sel) : null;
    var target = deg(states, c.target), temp = num(states, c.temp);
    if (part === 'line') {
      // The status line never repeats the stage: off/ready it says the cavity's temperature, running the state word.
      if (s.dead) return UI.line('Nicht verfügbar', [], { tone: 'bad' });
      if (s.active) return UI.line(s.word, []);
      var dc = deg(states, c.temp);
      return UI.line(dc ? T('Garraum') + ' ' + dc : s.word, []);
    }
    if (part === 'stage') {
      if (s.dead) return UI.stage('progress', { value: 'Nicht verfügbar', unit: '', state: 'na' });
      var value = s.word, unit = '', word = null, program = null, progress = null, action = null, moons = null;
      var left = minsLeft(states, c.remaining), pct = num(states, c.progress), tgt = num(states, c.target);
      if (s.active && s.raw !== 'delayedstart') {
        // Running: the cavity's temperature as the value, the target and the programme under it, the end as the foot.
        if (temp != null) { value = String(Math.round(temp)); unit = unitOf(states, c.temp); }
        var heating = temp != null && tgt != null && temp < tgt - 5;
        word = [s.raw === 'run' ? null : s.word, target ? (heating ? T('Heizt auf') + ' ' + target : T('Ziel ' + target)) : null, progTxt]
          .filter(Boolean).join(' · ') || null;
        program = [pct != null ? Math.round(pct) + ' %' : null, left != null && left > 0 ? 'Fertig gegen ' + clock(new Date(Date.now() + left * 60000)) + ' Uhr' : null]
          .filter(Boolean).join(' · ') || null;
        // Ring: the programme's progress, without one how far the cavity has heated up towards the target.
        progress = pct != null ? Math.max(0, Math.min(1, pct / 100)) : (temp != null && tgt ? Math.max(0, Math.min(1, temp / tgt)) : null);
        action = s.raw === 'pause'
          ? (okBtn(states, c.resume) ? { text: 'Fortsetzen', icon: 'mdi:play', primary: true, svc: { domain: 'button', service: 'press', target: { entity_id: c.resume } } } : null)
          : (okBtn(states, c.pause) ? { text: 'Pause', icon: 'mdi:pause', primary: true, svc: { domain: 'button', service: 'press', target: { entity_id: c.pause } } } : null);
        if (okBtn(states, c.stop)) moons = [{ icon: 'mdi:stop', text: 'Abbrechen', svc: { domain: 'button', service: 'press', target: { entity_id: c.stop } }, confirm: 'Abbrechen' }];
      } else if (s.raw === 'delayedstart') {
        var si = minsLeft(states, c.startIn);
        word = progTxt;
        program = si != null && si > 0 ? 'Startet um ' + clock(new Date(Date.now() + si * 60000)) + ' Uhr' : null;
      } else if (s.raw === 'finished') {
        word = progTxt;
        var lc = (states[c.st] || {}).last_changed;
        program = lc ? 'seit ' + clock(new Date(lc)) + ' Uhr' : null;
      } else {
        // Off or ready: the state; the chosen programme and its temperature under it; „Start“ when the oven allows it.
        word = [progTxt, target].filter(Boolean).join(' · ') || null;
        var go = s.word === 'Aus' ? null : startSvc(states, c);
        if (go) action = { text: 'Start', icon: 'mdi:play', primary: true, svc: go, confirm: 'Starten' };
        else if (s.word !== 'Aus' && c.remoteStart && (c.start || (c.hcStart && c.core))) program = 'Fernstart am Gerät aktivieren';
        // 2–4 programmes are the dial's moons (more: the programme row on the right).
        var opts = sel ? ((sel.attributes || {}).options || []) : [];
        if (opts.length >= 2 && opts.length <= 4) moons = opts.map(function (o) {
          return { icon: O.progIcon(o), text: O.progName(o, sel), active: sel.state === o,
            svc: { domain: 'select', service: 'select_option', data: { option: o }, target: { entity_id: c.sel } } };
        });
      }
      return UI.stage('progress', { value: value, unit: unit, word: word, program: program, progress: progress, action: action, moons: moons });
    }
    if (part === 'prog') {
      if (s.active || s.dead || !sel) return '';
      var n = ((sel.attributes || {}).options || []).length;
      if (n >= 2 && n <= 4) return '';
      var D = window._casoraDish;
      return D && D.progPick ? D.progPick({ sel: c.sel }, states, NAMES) : '';
    }
    if (part === 'opts') {
      var ro = [];
      if (c.fastPre && states[c.fastPre] && states[c.fastPre].state !== 'unavailable') {
        ro.push(UI.row.toggle({ icon: 'mdi:thermometer-chevron-up', label: 'Schnelles Vorheizen', on: states[c.fastPre].state === 'on', entity: c.fastPre }));
      }
      var mt = deg(states, c.meat);
      if (mt) ro.push({ icon: 'mdi:thermometer-probe', iconTone: 'accent', label: 'Bratenthermometer', value: mt });
      return ro.length ? UI.group(ro, 'Optionen') : '';
    }
    if (part === 'dev') {
      var rd = [];
      var dr = str(states, c.door);
      if (dr != null) {
        var DOOR = { on: ['Geöffnet', true], off: ['Geschlossen', false], open: ['Geöffnet', true], closed: ['Geschlossen', false],
          locked: ['Verriegelt', false], ajar: ['Angelehnt', true] };
        var dw = DOOR[dr.toLowerCase()] || [dr, false];
        rd.push({ icon: dw[1] ? 'mdi:door-open' : 'mdi:door-closed', iconTone: dw[1] ? 'warn' : DIM, label: 'Tür', value: dw[0], valueTone: dw[1] ? 'warn' : null });
      }
      if (c.light && states[c.light] && states[c.light].state !== 'unavailable') {
        rd.push(UI.row.toggle({ icon: 'mdi:lightbulb-outline', label: 'Garraumlicht', on: states[c.light].state === 'on', entity: c.light }));
      } else if (str(states, c.lightIllum) != null) {
        var li = str(states, c.lightIllum) === 'on';
        rd.push({ icon: 'mdi:lightbulb-outline', iconTone: li ? 'accent' : DIM, label: 'Innenbeleuchtung', value: li ? 'An' : 'Aus' });
      }
      if (c.lock && states[c.lock] && states[c.lock].state !== 'unavailable') {
        rd.push(UI.row.toggle({ icon: 'mdi:lock-outline', label: 'Kindersicherung', on: states[c.lock].state === 'on', entity: c.lock }));
      }
      var rs = str(states, c.remoteStart);
      if (rs != null) rd.push({ icon: 'mdi:remote', iconTone: DIM, label: 'Fernstart', value: rs === 'on' ? 'Erlaubt' : 'Aus' });
      var cn = str(states, c.conn);
      if (cn != null) rd.push({ icon: cn === 'on' ? 'mdi:wifi' : 'mdi:wifi-off', iconTone: cn === 'on' ? DIM : 'bad', label: 'Verbindung',
        value: cn === 'on' ? 'Verbunden' : 'Getrennt', valueTone: cn === 'on' ? null : 'bad' });
      return rd.length ? UI.group(rd, 'Gerät') : '';
    }
    return '';
  };

  O.popup = function (id, states, hass) {
    var K = window._casoraSoftKit, UI = window._casoraUI;
    if (!K || !UI) return { type: 'vertical-stack', cards: [] };
    var S = states || (hass && hass.states) || {};
    var c = O.find(hass, id), watch = O.watch(c);
    var call = function (part) {
      return 'return window._casoraOven ? window._casoraOven.sec(' + JSON.stringify(part) + ', ' + JSON.stringify(c) + ', states, hass) : "";';
    };
    var f = { line: { card: K.secCard(watch, call('line'), S) }, stage: { card: K.secCard(watch, call('stage'), S) },
      prog: { card: K.secCard([c.sel, c.prog, c.st, c.power], call('prog'), S) },
      opts: { card: K.secCard([c.fastPre, c.meat], call('opts'), S) },
      dev: { card: K.secCard([c.door, c.light, c.lightIllum, c.lock, c.remoteStart, c.conn], call('dev'), S) } };
    // §7.1: the cavity's temperature as the one Verlauf under the wheel (120). The sensor's unit guarded, the chart left
    // to itself (do_not_eval, HACS review 5).
    if (c.temp && S[c.temp]) {
      f.chart = { card: { type: 'custom:casora-chart', kind: 'line', span: '24h', source: 'history',
        series: [{ entity: c.temp, name: T('Garraum'), unit: noEval(unitOf(S, c.temp)), color: 'accent' }],
        height: 120, readout: 'own', plate: true, title: T('Garraum') + ' · ' + T('24 Std.') }, do_not_eval: true };
    }
    return K.layout({ fields: f, top: ['line'], stage: 'stage', left: [], right: ['prog', 'opts', 'dev'], history: 'chart',
      narrowOrder: ['chart', 'prog', 'opts', 'dev'], entity: c.st });
  };

  // Main switch in the head: the oven's power (a switch, or Home Connect Local's power select on/standby).
  (window._casoraHeadSwitchHooks = window._casoraHeadSwitchHooks || []).push(function (src, hass) {
    var tpl = [].concat((src && src._config && src._config.template) || []).join(' ');
    if (!/\bcasora_(geschirrspueler|appliance|popup_dishwasher|oven|popup_oven)\b/.test(tpl)) return null;
    var id = src._stateObj && src._stateObj.entity_id;
    if (!id || !O.is(hass, id)) return null;
    var c = O.find(hass, id);
    if (c.powerSw) return [c.powerSw];
    if (!c.powerSel) return false;
    var opts = ((hass.states[c.powerSel] || {}).attributes || {}).options || [];
    var offOpt = ['off', 'standby', 'mainsoff'].filter(function (o) { return opts.indexOf(o) > -1; })[0];
    if (!offOpt || opts.indexOf('on') < 0) return false;
    return { entities: [c.powerSel], toggle: function (onv, ids, h) {
      h.callService('select', 'select_option', { option: onv ? offOpt : 'on' }, { entity_id: c.powerSel });
    } };
  });
})();
