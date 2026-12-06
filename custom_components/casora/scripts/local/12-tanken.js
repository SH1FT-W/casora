// ── Tanken im Auto-Popup (Casora 1.2) ─────────────────────────────────────
// Zeile „Tanken · ab X,XX €“ direkt unter Tankstand/Reichweite (window._casoraCar, 03-popups.js) und
// eigene Ansicht im selben Popup: Empfehlung (Aussage, Begründung, Preis-Skala Tief → jetzt → Hoch),
// „Typischer Tag“ als Säulen, die besten 3 als Kacheln, Karte „In der Nähe“ (HAs eigene Karte mit Umkreis
// und Preis-Pillen; ohne sie die schlichte Punktkarte), Umschalter Günstigste/Nächste/Offen mit Liste,
// Quellenhinweis „Daten: Tankerkönig, CC BY 4.0“ (with the Fuel Prices integration: „Daten: Fuel Prices“).
// Daten: Sensor sensor.casora_tanken_<auto>_<kraftstoff> (tanken.py), Attribut car_device_id = Gerät
// des Autos. Ohne Sensor (nicht eingerichtet, E-Auto, Kraftstoff „aus“) gibt es keine Zeile.
// Markenlogos werden zur Laufzeit geladen (nicht im Repo, nur Adressen); unbekannte Marken: farbige
// Kürzel-Kreise, freie Tankstellen: Zapfsäule. Nur im Weich-Design (Casora, Nebel).
(function () {
  // Eigene Fassung an der Markierung erkennen: Ein altes Nutzer-Modul window._hemmaTank kann über
  // casora-kompat als _casoraTank durchscheinen (Issue #14). Die Zuweisung ersetzt den Zwilling.
  if (window._casoraTank && window._casoraTank.casora === true) return;
  var K = window._casoraTank = { casora: true };
  var FUEL = { e5: 'Super E5', e10: 'Super E10', diesel: 'Diesel' };
  var loc = function () { return window.casoraLocale ? window.casoraLocale() : 'de-DE'; };
  var fmt = function (n, d) { return Number(n).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }); };
  // Two decimals (the tenth-of-a-cent „9“ drops), except the Fuel Prices integration: it delivers a real third decimal.
  // The source decides, never the digits.
  var decimalsFor = function (source) { return source === 'fuel_prices' ? 3 : 2; };
  // Bound once per view in info(): I.fmt(p) formats a price; no call site needs to know the source.
  var priceFor = function (source) { return function (p) { return K.price(p, source); }; };
  // The one Tanken price format, also for the Fuel prices tile (12-tanken-zuhause.js): price(1.742, 'fuel_prices') → „1,742“.
  K.price = function (p, source) { return fmt(p, decimalsFor(source)); };
  var km = function (d) { return fmt(d, 1) + ' km'; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var GAS = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23000' d='M19.77,7.23L19.78,7.22L16.06,3.5L15,4.56L17.11,6.67C16.17,7.03 15.5,7.93 15.5,9A2.5,2.5 0 0,0 18,11.5C18.36,11.5 18.69,11.42 19,11.29V18.5A1,1 0 0,1 18,19.5A1,1 0 0,1 17,18.5V14A2,2 0 0,0 15,12H14V5A2,2 0 0,0 12,3H6A2,2 0 0,0 4,5V21H14V13.5H15.5V18.5A2.5,2.5 0 0,0 18,21A2.5,2.5 0 0,0 20.5,18.5V9C20.5,8.31 20.22,7.68 19.77,7.23M12,10H6V5H12V10M18,10A1,1 0 0,1 17,9A1,1 0 0,1 18,8A1,1 0 0,1 19,9A1,1 0 0,1 18,10Z'/%3E%3C/svg%3E";

  // ── Daten ────────────────────────────────────────────────────────────────
  // Gerät des Autos (p wie in window._casoraCar: Präfix oder Entität), dann der passende Sensor.
  K.device = function (p) {
    var C = window._casoraCar, ha = document.querySelector('home-assistant');
    var R = (ha && ha.hass && ha.hass.entities) || {};
    if (!C) return null;
    var m = C.map(p), ids = Object.keys(m);
    for (var i = 0; i < ids.length; i++) { var x = R[m[ids[i]]]; if (x && x.device_id) return x.device_id; }
    return null;
  };
  // Car side only (the car popup's row, watch and page): the car's Tanken sensor id. The view gets the id.
  K.carSensor = function (p, states) {
    var dev = K.device(p);
    if (!dev || !states) return null;
    var ids = Object.keys(states);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (id.indexOf('sensor.casora_tanken_') !== 0) continue;
      var a = states[id] && states[id].attributes;
      if (a && a.car_device_id === dev) return id;
    }
    return null;
  };
  K.watch = function (p, states) { var id = K.carSensor(p, states); return id ? [id] : []; };
  var info = function (st) {
    var a = (st && st.attributes) || {};
    var n = parseFloat(st && st.state);
    return { price: isNaN(n) ? null : n, fuel: FUEL[a.fuel] || a.fuel || '', stations: Array.isArray(a.stations) ? a.stations : [],
      typical: Array.isArray(a.typical) ? a.typical : null, low: a.low, high: a.high, learn: a.learn_days_left, sparse: a.sparse === true,
      radius: a.radius_km, origin: a.origin, center: Array.isArray(a.center) && a.center.length === 2 && a.center[0] != null ? a.center : null, updated: a.updated, error: a.error, source: a.source, fmt: priceFor(a.source), decimals: decimalsFor(a.source), count: a.count };
  };

  // ── Empfehlung (rein rechnerisch, dev/unit/tanken_empfehlung.mjs) ─────────
  // o: price (günstigste offene jetzt), typical (24 Stundenmittel oder null), hour (0–23), tank (%),
  //    range (km), learn (Resttage der Lernphase), sparse (Preise ändern sich zu selten), fuel (Anzeigename).
  // → { kind: lernen|selten|keine|knapp|ohne|warten|jetzt|egal, tone: good|warn|neutral, eyebrow, title, text, short, hour }
  K.advice = function (o) {
    o = o || {};
    var fuel = o.fuel || 'Kraftstoff';
    if (o.learn > 0 && !o.sparse) {
      return { kind: 'lernen', tone: 'neutral', eyebrow: 'Lernphase', title: 'Empfehlung kommt bald',
        text: 'Die Empfehlung kommt, sobald genug Preise gesammelt sind, in etwa ' + (o.learn === 1 ? 'einem Tag' : o.learn + ' Tagen') + '.',
        short: 'Preise werden gesammelt' };
    }
    if (o.price == null) return { kind: 'keine', tone: 'neutral', eyebrow: 'Gerade', title: 'Keine offene Tankstelle', text: 'Im Umkreis hat gerade keine Tankstelle geöffnet.', short: 'keine offen' };
    if ((o.tank != null && o.tank <= 15) || (o.range != null && o.range < 60)) {
      var why = o.tank != null && o.range != null ? 'Tank bei ' + Math.round(o.tank) + ' %, noch etwa ' + Math.round(o.range) + ' km. '
        : o.tank != null ? 'Tank bei ' + Math.round(o.tank) + ' %. ' : 'Noch etwa ' + Math.round(o.range) + ' km. ';
      return { kind: 'knapp', tone: 'warn', eyebrow: 'Tank knapp', title: 'Jetzt tanken',
        text: why + 'Warten lohnt sich nicht.', short: 'Tank knapp' };
    }
    // Slow source (too few tip hours filled): say why there is no tip. Tank low and no open station still win.
    if (o.sparse) {
      return { kind: 'selten', tone: 'neutral', eyebrow: 'Hinweis', title: 'Keine Empfehlung möglich',
        text: 'Die Preise hier ändern sich zu selten für eine Empfehlung zur Tageszeit.', short: 'Preise zu selten' };
    }
    var T = o.typical, h = o.hour;
    // No day curve after the learning days (too few hours filled): no tip, no text.
    if (!T) return { kind: 'ohne', tone: 'neutral', eyebrow: '', title: '', text: '', short: '' };
    var cur = T && T[h] != null ? T[h] : null;
    var best = null, bh = null;
    // Die nächsten 12 Stunden, nur zu üblichen Tankzeiten (6 bis 22 Uhr).
    for (var i = 1; T && i <= 12; i++) {
      var hh = (h + i) % 24;
      if (hh < 6 || hh > 22 || T[hh] == null) continue;
      if (best == null || T[hh] < best - 0.0005) { best = T[hh]; bh = hh; }
    }
    var ref = cur != null ? cur : o.price;
    var save = best != null ? ref - best : 0;
    if (best != null && save >= 0.02) {
      var ct = Math.round(save * 100);
      var later = bh > h;
      // Uhrzeit im Format der Sprache (1.2.1, E1): deutsch „19 Uhr“, englisch „7:00 PM“ (en-GB „19:00“).
      var at = /^de/i.test(loc()) ? bh + ' Uhr' : (function () {
        var d = new Date(2000, 0, 1, bh, 0), o = { hour: '2-digit', minute: '2-digit' };
        try { if (new Intl.DateTimeFormat(loc(), o).resolvedOptions().hour12) o.hour = 'numeric'; } catch (e) { /* alter Browser */ }
        return d.toLocaleTimeString(loc(), o);
      })();
      var title = bh >= 17 ? (later ? 'Warte bis heute Abend' : 'Warte bis morgen Abend')
        : bh <= 10 ? (later ? 'Warte bis heute Vormittag' : 'Warte bis morgen früh')
          : (later ? 'Warte bis ' + at : 'Warte bis morgen ' + at);
      return { kind: 'warten', tone: 'good', hour: bh, eyebrow: (later ? 'Heute' : 'Morgen') + ' ab ' + at, title: title,
        text: (o.range != null ? 'Tank reicht noch ' + Math.round(o.range) + ' km. ' : '')
          + 'Ab ' + at + ' lag ' + fuel + ' in den letzten 14 Tagen im Schnitt ' + ct + ' ct niedriger.',
        short: bh >= 17 && later ? 'abends günstiger' : 'ab ' + at + ' günstiger' };
    }
    if (o.low != null && o.price <= o.low + 0.01) {
      return { kind: 'jetzt', tone: 'good', eyebrow: 'Guter Zeitpunkt', title: 'Jetzt tanken',
        text: fuel + ' liegt gerade im unteren Bereich der letzten 14 Tage.', short: 'jetzt günstig' };
    }
    return { kind: 'egal', tone: 'neutral', eyebrow: 'Heute', title: 'Kein großer Unterschied',
      text: 'In den nächsten Stunden ändert sich der Preis meist um weniger als 2 ct.', short: 'kaum Unterschied' };
  };

  var carInfo = function (p, states) {
    var C = window._casoraCar;
    var r = C ? C.read(p, states) : {};
    return { tank: r.ev ? null : r.tank, range: r.range };
  };
  // c = { tank, range } of the car; the view gets it from its caller (no car lookup in the view).
  var adviceFor = function (I, c) {
    c = c || {};
    return K.advice({ price: I.price, typical: I.typical, hour: new Date().getHours(), tank: c.tank, range: c.range,
      learn: I.learn, sparse: I.sparse, fuel: I.fuel, low: I.low });
  };

  // ── Zeile im Auto-Popup (unter dem Tankbalken) ───────────────────────────
  // The row as data (popup v3: one row of the car's „Tank“ section; the tap opens the view via the page „tanken“).
  K.item = function (p, states) {
    var HH = window._casoraHH;
    if (!(HH && HH.on())) return null;
    var id = K.carSensor(p, states);
    if (!id) return null;
    var I = info(states[id]);
    var sub;
    if (I.error && !I.stations.length) sub = 'Abruf gestört';
    else if (I.price == null && !I.stations.length) sub = 'Preise werden geladen';
    else sub = [I.fuel, adviceFor(I, carInfo(p, states)).short].filter(Boolean).join(' · ');
    return { icon: 'mdi:gas-station', iconTone: 'accent', label: 'Tanken', sub: sub,
      value: I.price != null ? 'ab ' + I.fmt(I.price) + ' €' : '—', page: 'tanken|' + (p || '') };
  };
  (window._casoraPages || (window._casoraPages = {})).tanken = function (arg) { K.openFor(arg || null); };
  K.row = function (p, states) {
    var UI = window._casoraUI, it = K.item(p, states);
    if (!UI || !it) return '';
    return '<div style="height:10px"></div><div class="casora-tank-row" data-casora-tank="' + esc(p || '') + '">'
      + UI.group([Object.assign({}, it, { page: null, tappable: true })], null) + '</div>';
  };

  // ── Ansicht ──────────────────────────────────────────────────────────────
  /* Logos der gängigen Marken (1.2): nur die Adressen stehen hier, das Bild lädt der Browser. Quelle je Marke
     das Seiten-Symbol der Marke über Googles Symbol-Dienst (128 px), sonst Wikimedia (330 px) oder das Logo der
     Marken-Seite; jede Adresse am 08.10.2026 geprüft (Bild ≥ 64 px, kein Platzhalter). Tankerkönig schreibt
     Marken frei („Pludra Musterstadt“, „Schonhoff Mineralöle“), daher Abgleich über ganze Wörter (Kleinschreibung,
     Umlaute) bzw. Wortanfang ohne Leerzeichen. Reihenfolge zählt: erste passende Marke gewinnt. Marken ohne
     brauchbares Logo (z. B. Elan, Markant, Tank & Wasch) behalten das Kürzel; freie Tankstellen die Zapfsäule. */
  var FAV = function (d) { return 'https://www.google.com/s2/favicons?domain=' + d + '&sz=128'; };
  var WM = function (p) { var n = p.split('/').pop(); return 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + p + '/330px-' + n + (/\.png$/.test(n) ? '' : '.png'); };
  var BRANDS = [
    [['aral'], 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/Aral_Logo.svg/250px-Aral_Logo.svg.png'],
    [['shell'], FAV('shell.de')], [['esso'], FAV('esso.de')],
    [['totalenergies', 'total'], WM('f/f0/Logo_TotalEnergies_%282021%29.png')],
    [['jet'], FAV('jet.de'), { fill: 1 }], [['avia'], FAV('avia.de')], [['omv'], FAV('omv.de')], [['hem'], FAV('hem-tankstelle.de')],
    [['star'], FAV('star.de'), { fill: 1 }], [['orlen'], WM('d/d1/Orlen_wordmark_logo.svg')], [['bft'], FAV('bft.de'), { fill: 1 }],
    [['westfalen'], FAV('westfalen.com'), { fill: 1 }], [['hoyer'], FAV('hoyer.de'), { fill: 1 }], [['q1'], WM('2/25/Q1_logo.svg')],
    [['agip', 'eni'], FAV('agip.de')], [['tamoil'], WM('5/5a/Tamoil.svg')],
    // Lanfer: nur das runde Zeichen links aus dem Schriftzug (Ausschnitt), Wiro: Oval mit viel Rand (vergrößert).
    [['lanfer'], 'https://www.lanfer-energie.de/hs-fs/hubfs/Lanfer%20One-Pager/Lanfer_Energie_Logo_2%20C_ohne%20verlauf%20(1).png?width=600', { crop: [0, 0, 120, 119, 600, 137] }],
    [['raiffeisen', 'rwg'], WM('9/93/Raiffeisen-Giebelkreuz.svg')], [['team'], FAV('team.de')],
    [['classic'], 'https://www.classic-oil.de/wp-content/uploads/2021/05/CLASSIC_Logo_web_home.png'],
    [['calpam'], WM('1/12/Calpam_Mineral%C3%B6l-Gesellschaft_logo.svg')], [['sprint', 'go'], FAV('go-sprint.de')],
    [['baywa'], FAV('baywa.de'), { fill: 1 }], [['globus'], FAV('globus.de')], [['kaufland'], WM('d/d0/Kaufland_Logo.svg')],
    [['famila'], FAV('famila.de')], [['marktkauf'], WM('6/6b/Marktkauf.svg')], [['v markt', 'vmarkt'], WM('7/75/V-Markt-Logo.png')],
    [['gulf'], FAV('gulf.de')], [['ed'], FAV('ed-tankstellen.de')], [['score'], FAV('score-tankstellen.de')],
    [['nordoel'], FAV('nordoel.de')], [['pludra'], FAV('pludra-tankstellen.de')],
    [['schonhoff'], 'https://www.schonhoff-mineraloele.de/uploads/YENGIbZN/768x0_480x0/logo-schonhoff.png'],
    [['wiro'], 'https://wittrock.de/wp-content/uploads/2020/05/wirologo.png', { zoom: 1.75 }],
    [['mr wash', 'mrwash'], FAV('mrwash.de')], [['bavaria petrol', 'bavariapetrol'], WM('6/60/Bavaria_Petrol_Logo.svg')],
    [['oil'], FAV('oil-tankstellen.de')],
    // TinQ (NL): logo from the brand site tinq.nl (440 x 140 px), checked 2026-12-06 (image >= 64 px, no placeholder);
    // Google's icon service only has 16 px there.
    [['tinq'], 'https://www.tinq.nl/sites/default/files/logo_0.png'],
    // Haan (NL) is left out: "Haan" is also a German town, so a free station there would show the Dutch rooster.
    // Dutch brands: whole words of the name, as above; each address checked 2026-12-06 (image >= 64 px, no placeholder).
    // Pin & Drive: the flame cut from the wide banner on pinendrive.nl (960 x 100 px), its favicon is a generic gear.
    // BP: Google has 128 px only for www.bp.com.
    [['bp'], FAV('www.bp.com')], [['tango'], FAV('tango.nl')], [['ok'], FAV('ok.nl')], [['argos'], FAV('argos.nl')],
    [['pin drive', 'pindrive'], 'https://www.pinendrive.nl/images/logo.png', { crop: [14, 0, 46, 100, 960, 100] }],
  ];
  // „Mr. Wash“ → „mr wash“, „Nordöl“ → „nordoel“, „V-Markt“ → „v markt“.
  var norm = function (t) {
    return String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  };
  K.brand = function (s) {
    var b = norm(s && s.b), byName = !b;
    if (byName) b = norm(s && s.n);  // source sends no brand: whole words of the name only
    var w = ' ' + b + ' ', c = b.replace(/ /g, '');
    if (!b) return null;
    for (var i = 0; i < BRANDS.length; i++) for (var j = 0; j < BRANDS[i][0].length; j++) {
      var a = BRANDS[i][0][j];
      if (w.indexOf(' ' + a + ' ') >= 0 || (!byName && a.length >= 4 && a.indexOf(' ') < 0 && c.indexOf(a) === 0)) return BRANDS[i];
    }
    return null;
  };
  K.logo = function (s) { var m = K.brand(s); return m ? m[1] : null; };
  /* Einheitlicher Logo-Kreis (Kacheln und Liste gleich): ruhiger heller Grund, Logo mit Innenabstand eingepasst;
     im Dunkelmodus der ganze Kreis gedämpft (weiße Logo-Flächen verschmelzen mit dem Grund, nichts grell).
     Lädt das Bild nicht oder kommt ein Platzhalter (Googles Globus, ≤ 16 px), wird der Kreis zur Zapfsäule.
     Das Ergebnis je Adresse bleibt gemerkt – Neuzeichnen (Umschalter, neue Preise) zeigt sofort das Richtige. */
  var SEEN = {};
  K.seen = SEEN;
  // Lage des Bilds im Kreis: quadratische Zeichen mit 16 % Rand, breite Schriftzüge (Seitenverhältnis > 1,6)
  // fast über die volle Breite, Ausschnitt (crop) zeigt nur das Zeichen am linken Rand.
  var fit = function (r, o) {
    o = o || {};
    // Quadratische Logos mit eigenem Grund (JET, star, Hoyer …): füllen den ganzen Kreis, statt als Quadrat
    // mit Rand darin zu stehen.
    // Wie die Update-Logos (1.5.2): quadratische Zeichen füllen die ganze Fläche, ohne weißen Rand.
    if (o.fill || (!o.crop && !o.zoom && r >= 0.8 && r <= 1.25)) return 'left:0;top:0;width:100%;height:100%;object-fit:cover;';
    var wide = !o.crop && r > 1.6, ins = wide ? 8 : 16;
    // Ausschnitt [x, y, b, h, Bildbreite, Bildhöhe]: genau dieses Rechteck mittig in den Kreis (Lanfer-Zeichen).
    if (Array.isArray(o.crop)) {
      var c = o.crop, S = 100 - 2 * ins, k = S / Math.max(c[2], c[3]);
      var ox = ins + (S - c[2] * k) / 2 - c[0] * k, oy = ins + (S - c[3] * k) / 2 - c[1] * k;
      return 'left:' + ox.toFixed(2) + '%;top:' + oy.toFixed(2) + '%;width:' + (c[4] * k).toFixed(2) + '%;height:' + (c[5] * k).toFixed(2) + '%;object-fit:fill;max-width:none;'
        // Nur das Rechteck zeigen, nicht den angrenzenden Schriftzug.
        + 'clip-path:inset(' + (c[1] / c[5] * 100).toFixed(2) + '% ' + ((c[4] - c[0] - c[2]) / c[4] * 100).toFixed(2) + '% ' + ((c[5] - c[1] - c[3]) / c[5] * 100).toFixed(2) + '% ' + (c[0] / c[4] * 100).toFixed(2) + '%);';
    }
    return 'left:' + ins + '%;top:' + ins + '%;width:' + (100 - 2 * ins) + '%;height:' + (100 - 2 * ins) + '%;'
      + 'object-fit:' + (o.crop ? 'cover;object-position:left center;' : 'contain;') + (o.zoom ? 'transform:scale(' + o.zoom + ');' : '');
  };
  // No logo (no brand, or the image fails to load): the neutral pump icon, never initials.
  var FILL = 'var(--casora-soft-control-fill, rgba(140,115,90,0.10))';
  var pumpHtml = function (show) {
    return '<span style="position:absolute;inset:0;margin:auto;width:52%;height:52%;display:' + (show ? 'block' : 'none') + ';background:var(--casora-soft-sub, currentColor);'
      + '-webkit-mask:url(&quot;' + GAS + '&quot;) center/contain no-repeat;mask:url(&quot;' + GAS + '&quot;) center/contain no-repeat"></span>';
  };
  K.lg = function (img, failed) {
    var u = img.getAttribute('data-u'), box = img.parentNode;
    var ok = !failed && img.naturalWidth > 16 && img.naturalHeight > 16;
    SEEN[u] = ok ? img.naturalWidth / img.naturalHeight : 0;
    if (ok) {
      var m = K.brand({ b: box && box.getAttribute('data-b') });
      img.style.cssText += ';' + fit(SEEN[u], m && m[2]) + 'opacity:1';
      return;
    }
    if (!box) return;
    img.remove();
    box.style.background = FILL;
    box.style.filter = 'none';
    box.style.boxShadow = 'none';
    box.setAttribute('data-logo', 'pumpe');
    var t = box.querySelector('span');
    if (t) t.style.display = 'block';
  };
  K.mark = function (s, size, dark) {
    // size: a number of px, or a CSS length (the list passes the row slot's token).
    var px = typeof size === 'number' ? size + 'px' : size, m = K.brand(s), lg = m && m[1], st = lg ? SEEN[lg] : 0;
    // Form wie die übrigen Symbole im Popup (abgerundetes Quadrat, --casora-soft-icon-radius), sonst Kreis –
    // vorher stand ein Kreis auf der eckigen Symbol-Fläche und deren Ecken schauten hervor (14.10.2026).
    var wrap = 'class="ct-logo" style="width:' + px + ';height:' + px + ';border-radius:var(--casora-soft-icon-radius, 50%);flex:none;position:relative;overflow:hidden;';
    if (lg && st !== 0) {
      // Weißer Grund nur hinter dem Logo, ohne Rand – wie die Update-Logos (1.5.2).
      return '<div ' + wrap + 'background:#fff;'
        + (dark ? 'filter:brightness(.84) saturate(.9);' : '') + '" data-logo="bild" data-b="' + esc(m[0][0]) + '">'
        + '<img src="' + esc(lg) + '" data-u="' + esc(lg) + '" alt="" decoding="async" referrerpolicy="no-referrer" '
        + 'onload="window._casoraTank.lg(this)" onerror="window._casoraTank.lg(this,1)" '
        + 'style="position:absolute;' + fit(st || 1, m[2]) + 'display:block;opacity:' + (st ? 1 : 0) + ';transition:opacity .18s">' + pumpHtml(false) + '</div>';
    }
    return '<div ' + wrap + 'background:' + FILL + '" data-logo="pumpe">' + pumpHtml(true) + '</div>';
  };
  var tok = function () {
    var UI = window._casoraUI || {}, T = UI.tokens || {};
    var dark = false;
    try { dark = matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { /* egal */ }
    var root = document.querySelector('home-assistant');
    if (root && root.hass && root.hass.themes && typeof root.hass.themes.darkMode === 'boolean') dark = root.hass.themes.darkMode;
    var GOOD = 'var(--casora-popup-ui-good, #6AAE78)';
    var ROW = 'var(--casora-soft-row-fill, rgba(140,115,90,0.07))';
    return { T: T, dark: dark, GOOD: GOOD, WARN: 'var(--casora-popup-ui-warn, #E39A3B)', BAD: 'var(--casora-popup-ui-bad, #D35A4E)',
      ACC: 'var(--casora-popup-ui-accent, var(--casora-color-teal, #4E9E95))', SUB: 'var(--casora-soft-sub, ' + T.ink2 + ')',
      ROW: ROW, CTL: 'var(--casora-soft-control-fill, rgba(140,115,90,0.10))', RAD: 'var(--casora-popup-row-radius, 24px)',
      TINT: function (c) { return 'color-mix(in srgb, ' + c + ' ' + (dark ? 22 : 16) + '%, ' + ROW + ')'; } };
  };

  var verdict = function (A, I, k) {
    var c = A.tone === 'warn' ? k.WARN : A.tone === 'good' ? k.GOOD : k.SUB;
    var out = '<div class="ct-verdict" style="background:' + (A.tone === 'neutral' ? k.ROW : k.TINT(c)) + ';border-radius:' + k.RAD + ';padding:18px 20px 16px;">'
      + '<div style="font-size:12px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:' + c + '">' + esc(A.eyebrow) + '</div>'
      + '<div style="font-size:21px;font-weight:800;letter-spacing:-.015em;color:' + k.T.ink + ';margin:4px 0;line-height:1.2">' + esc(A.title) + '</div>'
      + '<div class="ct-why" style="font-size:13.5px;font-weight:500;line-height:1.4;color:' + k.SUB + '">' + esc(A.text) + '</div>';
    // Preis-Skala Tief → jetzt → Hoch (nur mit Tageskurve)
    if (A.kind !== 'lernen' && I.price != null && I.low != null && I.high != null) {
      var lo = Math.min(I.low, I.price), hi = Math.max(I.high, I.price);
      var pos = hi > lo ? Math.round((I.price - lo) / (hi - lo) * 100) : 50;
      out += '<div class="ct-scale" style="position:relative;height:8px;border-radius:99px;margin:18px 9px 8px;background:linear-gradient(90deg,' + k.GOOD + ',#E2BE5A 55%,' + k.BAD + ')">'
        + '<i style="position:absolute;top:-5px;left:' + pos + '%;width:18px;height:18px;box-sizing:border-box;border-radius:50%;background:#fff;border:3px solid ' + k.T.ink + ';transform:translateX(-50%)"></i></div>'
        + '<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:500;color:' + k.SUB + ';font-variant-numeric:tabular-nums;margin:0 2px">'
        + '<span>' + esc(I.fmt(lo)) + ' € Tief</span><span style="font-weight:700;color:' + k.T.ink + '">jetzt ' + esc(I.fmt(I.price)) + ' €</span><span>' + esc(I.fmt(hi)) + ' € Hoch</span></div>';
    }
    return out + '</div>';
  };
  /* „Typischer Tag“ (1.2): Säulen als casora-chart (Säulen-Art, Skala rechts, gepunktete Linien) in der
     Diagramm-Karte, Etikett wie die übrigen Diagramme. Farben wie bisher: jetzt = Akzent, günstige Stunden grün. */
  var dayPoints = function (I, k) {
    var T = I.typical, vals = [], out = [];
    if (!T) return out;
    for (var h = 6; h <= 23; h++) if (T[h] != null) vals.push(T[h]);
    if (!vals.length) return out;
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), span = Math.max(0.01, hi - lo);
    var now = new Date().getHours(), d0 = new Date(); d0.setMinutes(0, 0, 0);
    for (h = 6; h <= 23; h++) {
      if (T[h] == null) continue;
      out.push({ t: d0.setHours(h), v: T[h], tick: h % 3 === 0 ? h : null,
        color: h === now ? k.ACC : T[h] <= lo + span * 0.3 ? k.GOOD : null });
    }
    return out;
  };
  var day = function (I, A, k) {
    if (!I.typical || A.kind === 'lernen' || A.kind === 'selten' || A.kind === 'ohne' || !dayPoints(I, k).length) return '';
    return '<div class="ct-day" style="background:' + k.ROW + ';border-radius:' + k.RAD + ';padding:18px 14px 8px;">'
      + '<div style="font-size:var(--casora-h15-fs,17px);font-weight:var(--casora-h15-fw,700);letter-spacing:var(--casora-h15-ls,-0.01em);text-transform:var(--casora-h15-tt,none);color:var(--casora-h15-c, var(--casora-popup-tiles-text-primary, var(--primary-text-color)));padding:0 6px;text-align:left">'
      + '<span>Typischer Tag</span><span> · </span><span>Ø 14 Tage</span></div>'
      + '<div class="ct-day-chart" data-casora-nodismiss="" style="min-height:154px;margin:8px 0 0"></div></div>';
  };
  /* Säulen nach jedem Zeichnen der Ansicht einhängen (Inhalt kommt als HTML-Text). */
  var mountDay = function (I) {
    var slot = V && V.inner.querySelector('.ct-day-chart');
    if (!slot) return;
    var cfg = { type: 'custom:casora-chart', kind: 'bar', points: dayPoints(I, tok()), unit: '€', decimals: I.decimals, height: 120 };
    customElements.whenDefined('casora-chart').then(function () {
      if (!slot.isConnected) return;
      var el = document.createElement('casora-chart');
      slot.appendChild(el);
      el.setConfig(cfg);
      var ha = document.querySelector('home-assistant');
      if (ha && ha.hass) el.hass = ha.hass;
    });
  };
  var top3 = function (I, k) {
    var s = I.stations.filter(function (x) { return x.o; }).slice(0, 3);
    if (!s.length) return '';
    return '<div class="ct-top" style="display:grid;grid-template-columns:repeat(' + s.length + ',minmax(0,1fr));gap:10px">' + s.map(function (x, i) {
      return '<div style="min-width:0;background:' + (i ? k.ROW : k.TINT(k.GOOD)) + ';border-radius:' + k.RAD + ';padding:14px 8px 12px;text-align:center">'
        + '<div style="display:flex;justify-content:center;margin-bottom:8px">' + K.mark(x, 38, k.dark) + '</div>'
        + '<div style="font-size:17px;font-weight:800;color:' + k.T.ink + ';font-variant-numeric:tabular-nums">' + esc(I.fmt(x.p)) + '</div>'
        + '<div style="font-size:12.5px;font-weight:600;color:' + k.T.ink + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px">' + esc(x.n || x.b || '?') + '</div>'
        + '<div style="font-size:12px;font-weight:500;color:' + k.SUB + '">' + (x.d != null ? esc(km(x.d)) : '&nbsp;') + '</div></div>';
    }).join('') + '</div>';
  };
  // Area of the map (dot map and HA map alike): the centre of the box, radius = half the smaller side minus the margin.
  var frame = function (W, H) { return { cx: W / 2, cy: H / 2, r: Math.max(20, Math.min(W, H) / 2 - 8) }; };
  /* Umkreis, Stationen und Preise (SVG, 1.2.1 Entwurf A). at(p) → [x, y] in Pixeln; onMap: über der HA-Karte
     (Pillen mit leichtem Schatten); avoid: Rechteck des OSM-Hinweises { x, y, w, h } oder null.
     Jede Station ist ein Punkt am echten Ort (günstigster Preis grün, geschlossen gestrichelt, mehrere am selben
     Ort mit Doppelring). Nur die 4 günstigsten Orte bekommen eine Preis-Pille neben dem Punkt mit kurzem Strich;
     Pillen weichen einander, dem Standort, der km-Angabe und dem OSM-Hinweis aus und bleiben ganz in der Fläche.
     Passt eine nirgends hin, bleibt nur der Punkt. */
  // Sortierung der Liste (Günstigste/Nächste/Offen) bestimmt auch, was die Karte hervorhebt.
  var PSORT = 'guenstig';
  var pins = function (I, k, W, H, at, c, rad, onMap, avoid) {
    var cx = c[0], cy = c[1], f1 = function (n) { return (+n).toFixed(1); };
    var SUBC = k.dark ? 'rgba(238,232,225,.62)' : 'rgba(58,50,43,.55)', MUTE = k.dark ? '#D8D0C7' : '#6B5F55';
    var RING = k.dark ? '#2A2420' : '#fff', FONT = 'font-family="Inter,-apple-system,system-ui,sans-serif"';
    var s = '<circle class="ct-reach" cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="' + f1(rad) + '" fill="' + k.ACC + '" opacity="' + (onMap ? '.10' : '.08') + '"/>'
      + '<circle cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="' + f1(rad) + '" fill="none" stroke="' + k.ACC + '" stroke-opacity="' + (onMap ? '.5' : '.3') + '" stroke-width="1.5"/>';
    // km-Angabe rechts oben am Kreis (nur wenn sie in die Fläche passt).
    var lab = null;
    if (I.radius) {
      lab = { x: cx + rad * 0.707 + 4, y: cy - rad * 0.707 - 4, w: 36, h: 13 };
      if (lab.x + lab.w > W - 4 || lab.y - lab.h < 2) lab = null;
      else s += '<text class="ct-km" x="' + f1(lab.x) + '" y="' + f1(lab.y) + '" font-size="10.5" font-weight="600" ' + FONT + ' fill="' + SUBC + '">' + esc(fmt(I.radius, 0) + ' km') + '</text>';
    }
    // Stationen nach Ort bündeln (gleicher Ort = ein Punkt); je Ort zählt die offene günstigste.
    var groups = [];
    I.stations.forEach(function (p) {
      if (PSORT === 'offen' && !p.o) return;   // „Offen“: geschlossene Stationen nicht zeigen
      var xy = at(p);
      if (!xy) return;
      var g = groups.filter(function (q) { return Math.abs(q.xy[0] - xy[0]) < 2 && Math.abs(q.xy[1] - xy[1]) < 2; })[0];
      if (g) g.items.push(p); else groups.push({ xy: xy, items: [p] });
    });
    groups.forEach(function (g) { g.best = g.items.slice().sort(function (a, b) { return (a.o === b.o ? 0 : a.o ? -1 : 1) || a.p - b.p; })[0]; });
    var open = I.stations.filter(function (x) { return x.o; });
    var minP = open.length ? Math.min.apply(null, open.map(function (x) { return x.p; })) : null;
    var isMin = function (p) { return p.o && minP != null && Math.abs(p.p - minP) < 0.0005; };
    var pillG = groups.filter(function (g) { return g.best.o; })
      .sort(PSORT === 'naechste'
        ? function (a, b) { return (a.best.d == null ? 99 : a.best.d) - (b.best.d == null ? 99 : b.best.d) || a.best.p - b.best.p; }
        : function (a, b) { return a.best.p - b.best.p || (a.best.d == null ? 99 : a.best.d) - (b.best.d == null ? 99 : b.best.d); }).slice(0, 4);
    // Pillen platzieren: 8 Richtungen in zwei Abständen, harte Regeln (Fläche, Hinweis, Standort, andere Pillen),
    // sonst möglichst wenig andere Punkte verdecken und nah am eigenen Punkt.
    var pw = 54, ph = 24, gap = 7, placed = [];
    var over = function (x, y, r) { return x + pw / 2 > r.x && x - pw / 2 < r.x + r.w && y + ph / 2 > r.y && y - ph / 2 < r.y + r.h; };
    var ok = function (x, y) {
      if (x - pw / 2 < 6 || x + pw / 2 > W - 6 || y - ph / 2 < 6 || y + ph / 2 > H - 6) return false;
      if (avoid && over(x, y, { x: avoid.x - 3, y: avoid.y - 3, w: avoid.w + 6, h: avoid.h + 6 })) return false;
      if (over(x, y, { x: cx - 10, y: cy - 10, w: 20, h: 20 })) return false;
      return placed.every(function (q) { return Math.abs(q.x - x) >= pw + 4 || Math.abs(q.y - y) >= ph + 3; });
    };
    var DIRS = [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]];
    pillG.forEach(function (g) {
      var best = null;
      [1, 1.6].forEach(function (dist) {
        DIRS.forEach(function (d) {
          var y = g.xy[1] + d[1] * (ph / 2 + gap) * dist;
          var x = d[0] && !d[1] ? g.xy[0] + d[0] * (pw / 2 + gap) * dist : g.xy[0] + d[0] * (pw / 2) * 0.9 * dist;
          if (!ok(x, y)) return;
          var hits = groups.filter(function (q) { return q !== g && Math.abs(q.xy[0] - x) < pw / 2 + 5 && Math.abs(q.xy[1] - y) < ph / 2 + 5; }).length;
          var sc = hits * 3 + (lab && over(x, y, { x: lab.x, y: lab.y - lab.h, w: lab.w, h: lab.h }) ? 3 : 0) + dist + (d[0] && d[1] ? 0.4 : 0) + (d[1] > 0 ? 0.2 : 0);
          if (!best || sc < best.sc) best = { x: x, y: y, sc: sc };
        });
      });
      if (best) placed.push({ g: g, x: best.x, y: best.y });
    });
    // Striche, dann Punkte, dann Pillen (günstigste zuletzt, liegt oben).
    placed.forEach(function (q) {
      var ex = Math.max(q.x - pw / 2, Math.min(q.x + pw / 2, q.g.xy[0])), ey = Math.max(q.y - ph / 2, Math.min(q.y + ph / 2, q.g.xy[1]));
      s += '<line x1="' + f1(q.g.xy[0]) + '" y1="' + f1(q.g.xy[1]) + '" x2="' + f1(ex) + '" y2="' + f1(ey) + '" stroke="' + (isMin(q.g.best) ? k.GOOD : MUTE) + '" stroke-width="1.4" stroke-opacity=".8"/>';
    });
    groups.forEach(function (g) {
      var on = placed.some(function (q) { return q.g === g; }), b = g.best, col = !b.o ? 'none' : isMin(b) ? k.GOOD : MUTE;
      s += '<circle class="ct-dot" cx="' + f1(g.xy[0]) + '" cy="' + f1(g.xy[1]) + '" r="' + (on ? 5 : 4) + '" fill="' + col + '" stroke="' + (b.o ? RING : SUBC) + '" stroke-width="' + (b.o ? 1.6 : 1.4) + '"'
        + (b.o ? '' : ' stroke-dasharray="2 1.6"') + ' opacity="' + (on || isMin(b) || !b.o ? 1 : 0.75) + '"/>';
      if (g.items.length > 1) s += '<circle cx="' + f1(g.xy[0]) + '" cy="' + f1(g.xy[1]) + '" r="' + (on ? 8 : 7) + '" fill="none" stroke="' + (col === 'none' ? SUBC : col) + '" stroke-width="1.3" opacity=".7"/>';
    });
    var shadow = onMap ? ' style="filter:drop-shadow(0 1px 2px rgba(0,0,0,' + (k.dark ? '.5' : '.22') + '))"' : '';
    placed.slice().reverse().forEach(function (q) {
      var b = q.g.best, m = isMin(b), t = I.fmt(b.p);
      s += '<g class="ct-pin"' + shadow + '><rect x="' + f1(q.x - pw / 2) + '" y="' + f1(q.y - ph / 2) + '" width="' + pw + '" height="' + ph + '" rx="' + ph / 2 + '" fill="'
        + (m ? k.GOOD : (k.dark ? '#4A423B' : '#FFFDF9')) + '"/>'
        + '<text x="' + f1(q.x) + '" y="' + f1(q.y + 1) + '" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="700" ' + FONT + ' fill="' + (m ? '#fff' : (k.dark ? '#EEE8E1' : '#3A322B')) + '">'
        + esc(t) + '</text></g>';
    });
    return s + '<circle cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="6" fill="' + k.ACC + '" stroke="#fff" stroke-width="3"/>';
  };
  var reachOf = function (I, pts) {
    return I.radius || Math.max.apply(null, pts.map(function (x) { return Math.max(Math.abs(x.x), Math.abs(x.y)); }).concat([1]));
  };
  // Punktkarte ohne Kartendienst (Rückfall, liegt immer unter der HA-Karte): Umkreis, eigener Standort, Preise als Pillen.
  // The Stage (handbook §4): square, as wide as its column.
  var map = function (I, k, w) {
    var pts = I.stations.filter(function (x) { return x.x != null && x.y != null; });
    if (!pts.length) return '';
    // Bildfläche im Seitenverhältnis der Spalte (sonst schneidet „slice“ oben/unten Pillen ab).
    var W = Math.round(w || 300), H = W, F = frame(W, H), cx = F.cx, cy = F.cy;
    var reach = reachOf(I, pts);
    var sc = F.r / reach;
    var ground = k.dark ? 'rgba(255,255,255,0.045)' : 'rgba(140,115,90,0.10)';
    var line = k.dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)';
    return '<div class="ct-mapbox" style="position:relative;aspect-ratio:1/1;border-radius:' + k.RAD + ';overflow:hidden">'
      + '<svg class="ct-map" viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style="display:block;border-radius:' + k.RAD + ';overflow:hidden">'
      + '<rect width="' + W + '" height="' + H + '" fill="' + ground + '"/>'
      + '<line x1="0" y1="' + cy + '" x2="' + W + '" y2="' + cy + '" stroke="' + line + '" stroke-width="3"/>'
      + '<line x1="' + cx + '" y1="0" x2="' + cx + '" y2="' + H + '" stroke="' + line + '" stroke-width="3"/>'
      + pins(I, k, W, H, function (p) { return p.x != null && p.y != null ? [cx + p.x * sc, cy - p.y * sc] : null; }, [cx, cy], reach * sc, false, null)
      + '</svg></div>';
  };

  // ── HA-Karte unter Umkreis und Pillen ────────────────────────────────────
  // HAs eigenes Karten-Element (ha-map, ab HA 2026.9 mit dem eigenen Kartendienst „map_tiles“ samt Token;
  // HA kümmert sich um Dienst und Token). Liegt als eigene Ebene über der Punktkarte und bleibt beim
  // Neuzeichnen der Ansicht erhalten; sichtbar erst, wenn Kacheln geladen sind – sonst bleibt die Punktkarte.
  var mapOk = function () {
    var ha = document.querySelector('home-assistant');
    var comps = ha && ha.hass && ha.hass.config && ha.hass.config.components;
    // Ohne „map_tiles“ (älteres HA) holt ha-map Kacheln von einem Dienst, der inzwischen einen Schlüssel will.
    return !!(comps && comps.indexOf('map_tiles') >= 0);
  };
  var haMapDefined = function () {
    if (customElements.get('ha-map')) return Promise.resolve(true);
    if (!window.loadCardHelpers) return Promise.resolve(false);
    var ha = document.querySelector('home-assistant');
    // Die Kartenkarte lädt ha-map mit; angezeigt wird sie nicht.
    var load = window.loadCardHelpers().then(function (h) { var c = h.createCardElement({ type: 'map', entities: ['zone.home'] }); if (c && ha) c.hass = ha.hass; return customElements.whenDefined('ha-map'); })
      .then(function () { return true; }, function () { return false; });
    return Promise.race([load, new Promise(function (r) { setTimeout(function () { r(!!customElements.get('ha-map')); }, 6000); })]);
  };
  var geo = function (I, p) {
    if (p.lat != null && p.lng != null) return [p.lat, p.lng];
    if (p.x == null || p.y == null || !I.center) return null;
    return [I.center[0] + p.y / 110.57, I.center[1] + p.x / (111.32 * Math.cos(I.center[0] * Math.PI / 180))];
  };
  // Zoom (Leaflet-Zählung), bei dem der Umkreis wie bei der Punktkarte den Radius aus frame() hat.
  var zoomFor = function (lat, reachKm, W, H) {
    var mpp = reachKm * 1000 / frame(W, H).r;
    return Math.max(3, Math.min(17, Math.log(156543.03 * Math.cos(lat * Math.PI / 180) / mpp) / Math.LN2));
  };
  var hmStyle = '#map{background:transparent;border-radius:inherit;overflow:hidden}.leaflet-map-pane{filter:var(--ct-filter,none)}'
    + ':host{border-radius:inherit;overflow:hidden}.leaflet-control-zoom,.leaflet-control-scale{display:none!important}'
    + '.leaflet-control-attribution{font-size:9px!important;line-height:1.3!important;padding:1px 6px!important;border-radius:8px 0 0 0;'
    + 'background:var(--ct-att-bg)!important;color:var(--ct-att-fg)!important;pointer-events:auto}'
    + '.leaflet-control-attribution a{color:inherit!important}';
  // HA 2026.10: ha-map zeichnet direkt mit MapLibre (kein Leaflet mehr, m._engine._map). Gleiche Schnittstelle
  // wie Leaflet für syncMap; MapLibre zählt Zoom in 512er-Kacheln (eine Stufe weniger als Leaflet).
  // #253: without WebGL2 HA 2026.10+ falls back to Leaflet inside the same engine (m._engine.leafletMap); before 2026.10
  // Leaflet sat on m.leafletMap. Both places, or the map stayed empty and gave up for the dot map.
  var leafOf = function (m) { return (m && (m.leafletMap || (m._engine && m._engine.leafletMap))) || null; };
  var mlOf = function (m) { return m && !leafOf(m) && m._engine && m._engine._map && m._engine._map.project ? m._engine._map : null; };
  var lmOf = function (m) {
    if (!m) return null;
    var lf = leafOf(m);
    if (lf) return lf;
    var ml = mlOf(m);
    if (!ml) return null;
    return {
      invalidateSize: function () { ml.resize(); },
      setView: function (c, z) { ml.jumpTo({ center: [c[1], c[0]], zoom: z - 1 }); },
      latLngToContainerPoint: function (ll) { var q = ml.project([ll[1], ll[0]]); return { x: q.x, y: q.y }; },
      containerPointToLatLng: function (pt) { var q = ml.unproject(pt); return { lat: q.lat, lng: q.lng }; },
    };
  };
  // One ha-map element, set up once for every Casora map: HA's connection (outside HA's own context there is no token),
  // the theme, the properties and style in o, and, as soon as the engine shows, its gestures off and o.ml / o.leaf
  // (CSS text) in the shadow root, one style element per map. o.hass (optional) is the caller's hass, else the page's.
  // hook() is polled by the caller (it sets up the first engine it sees, once); it returns { ml, lf }.
  // Without o.leaf the Leaflet engine is left alone and lf stays null.
  var ML_GESTURES = ['dragPan', 'scrollZoom', 'boxZoom', 'doubleClickZoom', 'touchZoomRotate', 'keyboard', 'dragRotate', 'touchPitch'];
  var LEAF_GESTURES = ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom', 'boxZoom', 'keyboard', 'tap'];
  var haMapCreate = function (o) {
    var ha = document.querySelector('home-assistant'), hass = o.hass || (ha && ha.hass);
    var m = document.createElement('ha-map'), hooked = false;
    if (hass) m._connection = { connection: hass.connection, hassUrl: function (u) { return hass.hassUrl(u); } };
    m.themeMode = o.theme;
    Object.assign(m, o.props);
    m.style.cssText = o.style;
    var hook = function () {
      var ml = mlOf(m), lf = o.leaf == null ? null : leafOf(m), e = ml || lf;
      if (e && !hooked) {
        hooked = true;
        (ml ? ML_GESTURES : LEAF_GESTURES).forEach(function (x) { if (e[x] && e[x].disable) e[x].disable(); });
        var css = ml ? o.ml : o.leaf;
        if (css && m.shadowRoot) { var st = document.createElement('style'); st.textContent = css; m.shadowRoot.appendChild(st); }
      }
      return { ml: ml, lf: lf };
    };
    return { el: m, hook: hook };
  };
  // Shared with the map tile (44-landkarte.js): whether HA's map service exists, loading ha-map, creating one.
  window._casoraHaMap = { ok: mapOk, defined: haMapDefined, create: haMapCreate };
  var hmStyleMl = '.maplibregl-canvas{filter:var(--ct-filter,none)}.maplibregl-ctrl-top-left,.maplibregl-ctrl-top-right,.maplibregl-ctrl-scale{display:none!important}'
    + '.maplibregl-ctrl-attrib{font-size:9px!important;line-height:1.3!important;padding:1px 6px!important;border-radius:8px 0 0 0;background:var(--ct-att-bg)!important;color:var(--ct-att-fg)!important}'
    + '.maplibregl-ctrl-attrib a{color:inherit!important}.maplibregl-ctrl-attrib-button{display:none!important}';
  var hmCreate = function (v) {
    var layer = document.createElement('div');
    layer.className = 'ct-hamap';
    layer.dataset.state = 'laden';
    layer.style.cssText = 'position:absolute;z-index:2;overflow:hidden;isolation:isolate;opacity:0;transition:opacity .35s ease;pointer-events:none;';
    var hm = { layer: layer, el: null, key: null, view: null, tiles: 0, errors: 0 };
    v.hm = hm;
    v.box.appendChild(layer);
    haMapDefined().then(function (ok) {
      if (V !== v || !layer.isConnected) return;
      if (!ok) { layer.dataset.state = 'fehler'; return; }
      var hmap = haMapCreate({ theme: v.hmDark ? 'dark' : 'light', props: { zoom: 13 }, ml: hmStyleMl, leaf: hmStyle,
        style: 'display:block;width:100%;height:100%;border-radius:inherit;overflow:hidden;' });
      var m = hmap.el;
      layer.insertBefore(m, layer.firstChild);
      hm.el = m;
      var t0 = Date.now();
      var wait = setInterval(function () {
        if (V !== v || !m.isConnected) { clearInterval(wait); return; }
        var eng = hmap.hook(), lm = eng.lf, mlx = eng.ml;
        if (mlx && !hm.hooked) {
          hm.hooked = true;
          hm.ml = mlx;
          // Nur wirklich geladene Kacheln zählen (bei gestörtem Dienst bleibt es bei 0 → Punktkarte).
          mlx.on('data', function (e) { if (e && e.tile && (!e.tile.state || e.tile.state === 'loaded')) hm.tiles++; });
          mlx.on('error', function () { hm.errors++; });
          if (mlx.queryRenderedFeatures && mlx.loaded() && mlx.queryRenderedFeatures().length) hm.tiles++;
          hm.view = null;
          syncMap();
        }
        if (lm && !hm.hooked) {
          hm.hooked = true;
          if (lm.zoomControl) lm.zoomControl.remove();
          lm.options.zoomSnap = 0;
          // Kacheln zählen: Vektorkarte (MapLibre) bzw. Rasterkacheln.
          lm.eachLayer(function (l) {
            var ml = l.getMaplibreMap && l.getMaplibreMap();
            if (ml) {
              hm.ml = ml;
              ml.on('data', function (e) { if (e && e.tile) hm.tiles++; });
              ml.on('error', function () { hm.errors++; });
            } else if (l.on && l.getTileUrl) {
              l.on('tileload', function () { hm.tiles++; });
              l.on('tileerror', function () { hm.errors++; });
            }
          });
          hm.view = null;
          syncMap();
        }
        // Sichtbar, sobald Kacheln da sind und die Karte fertig gezeichnet hat.
        var done = (lm || mlx) && hm.tiles > 0 && (!hm.ml || hm.ml.loaded());
        if (done) { clearInterval(wait); layer.dataset.state = 'ok'; layer.style.opacity = '1'; hm.key = null; syncMap(); return; }
        if (Date.now() - t0 > 12000) {
          clearInterval(wait);
          layer.dataset.state = 'fehler';
          m.remove(); hm.el = null;
        }
      }, 150);
    });
  };
  // Ebene auf den Platz der Punktkarte legen, Ausschnitt und Pillen setzen.
  var syncMap = function () {
    if (!V) return;
    var hm = V.hm, ph = V.box.querySelector('.ct-mapbox');
    var id = V.sid, I = id ? info(hassStates()[id]) : null;
    if (!ph || !I || !I.center || !mapOk()) { if (hm) hm.layer.style.display = 'none'; return; }
    var k = tok();
    if (!hm) { V.hmDark = k.dark; hmCreate(V); hm = V.hm; }
    if (hm.layer.dataset.state === 'fehler') { hm.layer.style.display = 'none'; return; }
    // Lage über offset* (unabhängig von Popup-Animationen mit transform); box ist der Bezug (position:relative).
    var x0 = 0, y0 = 0, e = ph;
    while (e && e !== V.box) { x0 += e.offsetLeft; y0 += e.offsetTop; e = e.offsetParent; }
    if (!e) { var br = V.box.getBoundingClientRect(), rr = ph.getBoundingClientRect(); x0 = rr.left - br.left; y0 = rr.top - br.top; }
    var W = ph.offsetWidth, H = ph.offsetHeight;
    var L = hm.layer.style;
    L.display = '';
    L.left = x0 + 'px'; L.top = y0 + 'px';
    L.width = W + 'px'; L.height = H + 'px';
    L.borderRadius = k.RAD;
    // WebGL-Fläche hält sich nicht immer an border-radius (dunkle Ecken) – zusätzlich zuschneiden.
    L.clipPath = 'inset(0 round ' + k.RAD + ')';
    // Ruhiger Grund: Farben zurückgenommen.
    var m = hm.el, lm = lmOf(m);
    // Filter nur auf der Kartenfläche (auf dem ganzen Element bricht er am Handy die runden Ecken).
    if (m) m.style.setProperty('--ct-filter', k.dark ? 'saturate(.5) brightness(.9)' : 'saturate(.45) contrast(.9) brightness(1.02)');
    // OSM-Hinweis: im Dunkelmodus dunkel hinterlegt (1.2.1).
    if (m) { m.style.setProperty('--ct-att-bg', k.dark ? 'rgba(28,24,21,.72)' : 'rgba(255,255,255,.6)'); m.style.setProperty('--ct-att-fg', k.dark ? '#bdb3a9' : '#555'); }
    // Schleier in Popup-Farbe über der Karte, unter den Pillen.
    var wash = hm.layer.querySelector('.ct-hamap-wash');
    if (!wash) { wash = document.createElement('div'); wash.className = 'ct-hamap-wash'; wash.style.cssText = 'position:absolute;inset:0;pointer-events:none;'; hm.layer.insertBefore(wash, hm.layer.querySelector('svg.ct-hamap-pins')); }
    wash.style.background = k.dark ? 'rgba(28,24,21,.28)' : 'rgba(250,246,240,.32)';
    if (m && m.themeMode !== (k.dark ? 'dark' : 'light')) m.themeMode = k.dark ? 'dark' : 'light';
    if (!lm || !hm.hooked || !W || !H) return;
    var pts = I.stations.filter(function (x) { return geo(I, x); });
    var reach = reachOf(I, I.stations.filter(function (x) { return x.x != null && x.y != null; }));
    var view = [I.center[0], I.center[1], reach, W, H].join('|');
    if (view !== hm.view) {
      hm.view = view;
      lm.invalidateSize({ animate: false });
      var z = zoomFor(I.center[0], reach, W, H);
      lm.setView(I.center, z, { animate: false });
    }
    // OSM-Hinweis messen (Pillen weichen ihm aus); noch nicht gezeichnet → rechts unten angenommen.
    var at = m && m.shadowRoot && m.shadowRoot.querySelector('.maplibregl-ctrl-attrib, .leaflet-control-attribution');
    var lr = hm.layer.getBoundingClientRect(), ar = at ? at.getBoundingClientRect() : null;
    var avoid = ar && ar.width > 0 ? { x: Math.round(ar.left - lr.left), y: Math.round(ar.top - lr.top), w: Math.round(ar.width), h: Math.round(ar.height) }
      : { x: W - Math.min(W, 200), y: H - 16, w: Math.min(W, 200), h: 16 };
    PSORT = V.sort || PSORT;
    var key = view + '|' + PSORT + '|' + k.dark + '|' + JSON.stringify(avoid) + '|' + JSON.stringify(pts.map(function (x) { return [x.p, x.o, geo(I, x)]; }));
    if (key === hm.key) return;
    hm.key = key;
    var pt = function (ll) { var q = lm.latLngToContainerPoint(ll); return [q.x, q.y]; };
    var c = pt(I.center), north = pt([I.center[0] + reach / 110.57, I.center[1]]);
    var svg = hm.layer.querySelector('svg.ct-hamap-pins');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ct-hamap-pins');
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden;';
      hm.layer.appendChild(svg);
    }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = pins(I, k, W, H, function (p) { var g = geo(I, p); return g ? pt(g) : null; }, c, Math.abs(c[1] - north[1]), true, avoid);
  };
  var LEAD = 'casora-tank-logo:';
  var SORTS = [['guenstig', 'Günstigste'], ['naechste', 'Nächste'], ['offen', 'Offen']];
  var list = function (I, sort) {
    var UI = window._casoraUI;
    var s = I.stations.slice();
    if (sort === 'naechste') s.sort(function (a, b) { return (a.d == null ? 999 : a.d) - (b.d == null ? 999 : b.d); });
    else if (sort === 'offen') s = s.filter(function (x) { return x.o; });
    var dark = tok().dark;
    // Each row gets a placeholder image; the uniform logo circle then takes its place.
    var rowsOf = function (rows) {
      return UI.group(rows.map(function (x, i) {
        return { image: LEAD + i, imageFit: 'cover', label: x.n || x.b || '?',
          sub: [x.d != null ? km(x.d) : null, x.o ? 'offen' : 'zu'].filter(Boolean).join(' · '), subTone: x.o ? null : 'warn',
          value: I.fmt(x.p) + ' €' };
      }), null).replace(/<img src="casora-tank-logo:(\d+)"[^>]*>/g, function (m, i) { return K.mark(rows[+i], 'var(--casora-soft-icon-size, 38px)', dark); });
    };
    // §6: above 12 rows show the first 12 and "Alle (n)"; the rest unfolds in place (like the battery list).
    var out = rowsOf(s.slice(0, 12));
    if (s.length > 12) out += '<div style="height:8px"></div>' + UI.more('tank-all', rowsOf(s.slice(12)), { keep: true, label: 'Alle ' + s.length + ' anzeigen', less: 'Weniger anzeigen' });
    if (!s.length) out = UI.group([{ icon: 'mdi:gas-station-off-outline', iconTone: 'rgba(255,255,255,0.18)', label: 'Gerade keine offen' }], null);
    return out;
  };
  var stamp = function (iso) {
    var t = Date.parse(iso || '');
    if (isNaN(t)) return null;
    // 12-Stunden-Uhr (Englisch) ohne führende Null, 24 Stunden zweistellig.
    var o = { hour: '2-digit', minute: '2-digit' };
    try { if (new Intl.DateTimeFormat(loc(), o).resolvedOptions().hour12) o.hour = 'numeric'; } catch (e) { /* alter Browser */ }
    return new Date(t).toLocaleTimeString(loc(), o);
  };

  // The view for one Tanken sensor id. car = { tank, range } or {}; it never looks up a car.
  K.viewHtml = function (sid, states, sort, wide, bw, car) {
    PSORT = sort || 'guenstig';
    var UI = window._casoraUI;
    if (!UI || !sid || !states || !states[sid]) return '';
    var I = info(states[sid]), k = tok(), A = adviceFor(I, car);
    var sp = function (px) { return '<div style="height:' + px + 'px"></div>'; };
    var n = I.stations.length;
    var head = UI.line(I.price != null ? 'ab ' + I.fmt(I.price) + ' €' : 'Noch keine Preise',
      wide && n ? [I.fuel, n === 1 ? '1 Tankstelle' + (I.radius ? ' in ' + fmt(I.radius, 0) + ' km' : '') : n + ' Tankstellen' + (I.radius ? ' in ' + fmt(I.radius, 0) + ' km' : '')] : [I.fuel]) + sp(20);
    var foot = '<div class="ct-src" style="font-family:' + k.T.font + ';font-size:12px;font-weight:500;color:' + k.SUB + ';text-align:center;padding:2px 6px 0;">'
      // Je Teil ein eigener Text (die Übersetzung arbeitet je Textstück).
      + [I.fuel, I.radius ? 'Umkreis ' + fmt(I.radius, 0) + ' km um ' + (I.origin === 'car' ? 'das Auto' : 'Zuhause') : null,
        stamp(I.updated) ? 'Stand ' + stamp(I.updated) : null,
        I.source === 'fuel_prices' ? 'Daten: Fuel Prices' : 'Daten: Tankerkönig, CC BY 4.0'].filter(Boolean)
        .map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('<span> · </span>') + '</div>';
    if (!n) {
      // Only the key source polls on its own (every 10 minutes); the integrations have nothing to promise.
      var why = I.error ? 'Tankerkönig antwortet gerade nicht: ' + I.error
        : I.source === 'key' ? 'Casora fragt alle 10 Minuten, die ersten Preise kommen gleich.' : '';
      return '<div style="font-family:' + k.T.font + '">' + head
        + '<div class="ct-empty" style="max-width:520px;margin:0 auto;background:' + k.ROW + ';border-radius:' + k.RAD + ';padding:24px;text-align:center">'
        + '<div style="font-size:16px;font-weight:700;color:' + k.T.ink + '">' + (I.error ? 'Tankpreise gerade nicht abrufbar' : 'Preise werden geladen') + '</div>'
        + (why ? '<div style="font-size:13px;font-weight:500;color:' + k.SUB + ';line-height:1.45;margin-top:6px">' + esc(why) + '</div>' : '')
        + '</div>' + sp(18) + foot + '</div>';
    }
    // Layout after handbook §2/§4/§7.1: left the Stage (map, no heading) and the tip (it carries the day curve, so it is the
    // Verlauf); right the lists: cheapest, nearby. colBalance decides how many right items move left (Rule A).
    var CB = UI.colBalance, SEC_GAP = 18, COL_GAP = 26; // = --casora-popup-sec-gap / --casora-popup-col-gap (core has no JS constant)
    var m = map(I, k, wide ? (bw ? (bw - COL_GAP) / 2 : 0) : bw);
    var curve = day(I, A, k);
    var tip = A.kind === 'ohne' ? '' : UI.label('Empfehlung') + verdict(A, I, k) + (curve ? sp(10) + curve : '');
    var seg = '<div class="ct-seg">' + UI.segments(SORTS.map(function (s) { return { label: s[1], active: s[0] === sort }; }), null) + '</div>';
    var items = [UI.label('Am günstigsten') + top3(I, k), UI.label('In der Nähe') + seg + sp(12) + '<div class="ct-list">' + list(I, sort) + '</div>'];
    var twoCols = wide && (m || tip), moved = 0, markHtml = '';
    if (twoCols && CB) {
      var balId = CB.id('tanken', {}, (m ? 'map' : '') + '|' + (A.kind === 'lernen' ? 'learn' : tip ? 'adv' : '') + '|' + items.length, sid);
      moved = CB.split(balId, items.length).k;
      markHtml = '<style>' + CB.reg(balId, { k: moved, reuse: true,
        // The parts as drawn now: the left fixed ones, then the right items (heights in px).
        measure: function (root) {
          var ht = function (e) { return Math.round(e.getBoundingClientRect().height); };
          var fx = [].map.call(root.querySelectorAll('[data-ct-h]'), ht), it = [].map.call(root.querySelectorAll('[data-ct-i]'), ht);
          return fx.length ? { head: fx.reduce(function (t, h) { return t + h; }, 0) + (fx.length - 1) * SEC_GAP, items: it, gap: SEC_GAP, tail: 0 } : null;
        },
        // colBalance has stored the measured heights: draw again, K.html reads the new plan.
        apply: function () { render(true); } }) + '</style>';
    }
    var part = function (mark) { return function (partHtml) { return '<div ' + mark + '="">' + partHtml + '</div>'; }; };
    var fixed = [m, tip].filter(Boolean).map(part('data-ct-h')), rest = items.map(part('data-ct-i'));
    var column = function (parts) { return parts.join(sp(SEC_GAP)); };
    var bodyHtml = !twoCols ? column(fixed.concat(rest))
      : '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:var(--casora-popup-col-gap, ' + COL_GAP + 'px);align-items:start">'
        + '<div class="ct-l">' + column(fixed.concat(rest.slice(0, moved))) + '</div><div class="ct-r">' + column(rest.slice(moved)) + '</div></div>';
    return '<div style="font-family:' + k.T.font + '">' + head + bodyHtml + sp(18) + foot + markHtml + '</div>';
  };

  // ── Ansicht im offenen Popup ein- und ausblenden ─────────────────────────
  var V = null;  // { pop, p, sort, saved… }
  var popEl = function () { var P = window.casoraPopup; return P && P.element && P.element.hasAttribute('open') ? P.element : null; };
  var hassStates = function () { var ha = document.querySelector('home-assistant'); return (ha && ha.hass && ha.hass.states) || {}; };
  /* Kopfzeile A (1.3, Casora/Nebel): die Statuszeile der Ansicht („ab 1,69 € · Super E10 …“) steht im Kopf
     statt der des Autos, ihr Feld im Inhalt entfällt; der Abstand Kopf → Inhalt wird neu auf 28 px gemessen. */
  var softHead = function () {
    if (!V || !V.soft) return;
    var sr = V.pop.shadowRoot, st = sr.querySelector('.header-status');
    var line = V.inner.querySelector('.hui-line');
    if (st && line) {
      st.innerHTML = line.innerHTML;
      st.hidden = !st.textContent.trim();
      line.style.display = 'none';
      var gap = line.nextElementSibling;
      if (gap && !gap.className && !gap.children.length && !gap.textContent.trim()) gap.style.display = 'none';
      if (window._casoraSepScan) setTimeout(function () { window._casoraSepScan(sr); }, 0);
    }
    if (V.cont) V.cont.style.marginTop = '0px';
    var pop = V.pop;
    requestAnimationFrame(function () { if (V && V.pop === pop && typeof pop._fitHeadGap === 'function') pop._fitHeadGap(); });
  };
  // Schnellwahl (popup v3 §5) above the view for a Home fuel type popup with two or three types: V.picks = [{ sid, text }];
  // each tile shows the type's price, a tap switches the view (K.pick). The car's popup has none.
  var picksHtml = function () {
    var UI = window._casoraUI;
    if (!V.picks || !UI || !UI.quick) return '';
    var states = hassStates();
    var quickHtml = UI.quick(V.picks.map(function (x) {
      var I = states[x.sid] ? info(states[x.sid]) : null;
      return { text: x.text, sub: I && I.price != null ? I.fmt(I.price) + ' €' : '–', active: x.sid === V.sid, attrs: { 'data-casora-pick': x.sid } };
    }));
    return quickHtml ? quickHtml + '<div style="height:16px"></div>' : '';
  };
  var render = function (keepScroll) {
    if (!V) return;
    var sr = V.pop.shadowRoot, content = sr.querySelector('.content');
    var top = content ? content.scrollTop : 0;
    var bw = V.box.getBoundingClientRect().width;
    var wide = bw > 700 || (bw === 0 && window.innerWidth > 760);
    var pad = parseFloat(V.box.style.paddingLeft) || 0;
    V.inner.innerHTML = picksHtml() + K.viewHtml(V.sid, hassStates(), V.sort, wide, bw ? bw - 2 * pad : 0, V.car ? V.car() : {});
    V.wide = wide;
    softHead();
    var sid = V.sid;
    if (sid) mountDay(info(hassStates()[sid]));
    syncMap();
    if (content) content.scrollTop = keepScroll ? top : 0;
    if (window._casoraSepScan) window._casoraSepScan(sr);
  };
  // Opens the view for a Tanken sensor id into pop (default: the open popup). car: optional getter → { tank, range }.
  // title: optional, the header text to keep (the Fuel prices popup has its own name); without it the car's „Tanken“.
  // picks: optional [{ sid, text }], the Schnellwahl above the view (2+ Home fuel types, the first one is sid).
  K.open = function (sid, pop, car, title, picks) {
    pop = pop || popEl();
    if (!pop || V) return false;
    var sr = pop.shadowRoot, cont = sr.querySelector('.content .container');
    var close = sr.querySelector('.header-close'), surf = sr.querySelector('.surface');
    if (!cont || !close || !surf) return false;
    // Seitenabstand wie der Popup-Inhalt (erste Statuszeile bzw. Zeile), sonst wie im Entwurf.
    var first = (function () {
      var w = window.__pierce ? window.__pierce('.hui-line, .hui-srow', cont) : [];
      return w.find(function (e) { return e.getBoundingClientRect().width > 0; });
    })();
    var cr = cont.getBoundingClientRect();
    var pad = first ? Math.max(0, Math.round(first.getBoundingClientRect().left - cr.left)) : (window.innerWidth > 760 ? 26 : 14);
    if (first && first.classList.contains('hui-line')) pad = window.innerWidth > 760 ? 26 : 14;
    var srow = first && first.classList.contains('hui-srow') ? first : null;
    // Popup v3: the first row may stand in the right column (left the stage) – the inset is the left-most content
    // edge (stage or row), never the right column's (the view was squeezed to a sliver, r89 01.11.2026).
    if (srow) {
      var lefts = (window.__pierce ? window.__pierce('.hui-srow, .hui-stage', cont) : []).map(function (e) { var q = e.getBoundingClientRect(); return q.width > 0 ? q.left : Infinity; });
      pad = Math.max(0, Math.round(Math.min.apply(null, lefts.concat([srow.getBoundingClientRect().left])) - cr.left));
    }
    V = { pop: pop, sid: sid || null, car: typeof car === 'function' ? car : null, sort: 'guenstig', picks: picks && picks.length > 1 ? picks : null, hidden: [], title: sr.querySelector('.header-title').textContent };
    [].slice.call(cont.children).forEach(function (c) { V.hidden.push([c, c.style.display]); c.style.display = 'none'; });
    var ex = sr.querySelector('.extra');
    if (ex && !ex.hidden) { V.extra = ex; ex.hidden = true; }
    var box = document.createElement('div');
    box.className = 'casora-tank-view';
    box.style.cssText = 'padding:0 ' + pad + 'px 24px;box-sizing:border-box;position:relative;z-index:1;text-align:left;';
    // Inhalt neu zeichnen, ohne die HA-Karte (eigene Ebene in box) jedes Mal neu zu laden.
    var inner = document.createElement('div');
    box.appendChild(inner);
    cont.appendChild(box);
    V.box = box;
    V.inner = inner;
    // The head is this view's until it leaves: the car popup's repaints keep off it (#312).
    if (typeof pop._claimHead === 'function') pop._claimHead('tanken', { status: true });
    if (title == null) sr.querySelector('.header-title').textContent = 'Tanken';
    else if (title !== '') sr.querySelector('.header-title').textContent = title;
    var ring = sr.querySelector('.header-ring');
    if (ring && !ring.hidden) { V.ring = ring.innerHTML; ring.innerHTML = '<span class="g" style="--g:url(&quot;' + GAS + '&quot;)"></span>'; }
    V.soft = pop.hasAttribute('soft');
    if (V.soft) {
      V.cont = cont;
      var stEl = sr.querySelector('.header-status');
      V.head = { mt: cont.style.marginTop, gap: pop.style.getPropertyValue('--casora-head-gap'),
        st: stEl ? stEl.innerHTML : null, stHidden: stEl ? stEl.hidden : true };
      pop.style.removeProperty('--casora-head-gap');
    }
    // Zurück: der ‹ des Popup-Rahmens vor dem Tank-Symbol (wie die Casora-Seiten, 1.5) statt einer Kopie des
    // Schließen-Knopfs. Der vorige Zustand des Rahmens wird beim Verlassen zurückgestellt.
    var hb = pop._headerBack;
    V.prevBack = { fn: pop._backFn, hidden: hb ? hb.hidden : true, attr: pop.hasAttribute('has-back') };
    pop._backFn = function () { window._casoraSuppressDismiss = Date.now() + 600; K.leave(false); };
    if (hb) hb.hidden = false;
    pop.toggleAttribute('has-back', true);
    V.back = hb;
    V.onResize = function () { if (!V) return; var w = V.box.getBoundingClientRect().width > 700; if (w !== V.wide) render(true); else syncMap(); };
    window.addEventListener('resize', V.onResize);
    // Popup zu oder neu befüllt: Ansicht verlassen.
    V.mo = new MutationObserver(function () { if (V && (!pop.hasAttribute('open') || !box.isConnected)) K.leave(true); });
    V.mo.observe(pop, { attributes: true, attributeFilter: ['open'] });
    V.mo.observe(cont, { childList: true });
    V.last = null;
    V.poll = setInterval(function () {
      if (!V) return;
      var st = V.sid && hassStates()[V.sid];
      var lu = st ? st.last_updated : null;
      if (V.last !== null && lu !== V.last) render(true);
      V.last = lu;
    }, 4000);
    render(false);
    return true;
  };
  K.leave = function (closing) {
    if (!V) return;
    var v = V; V = null;
    clearInterval(v.poll);
    v.mo.disconnect();
    window.removeEventListener('resize', v.onResize);
    if (v.prevBack) {
      v.pop._backFn = v.prevBack.fn;
      if (v.back) v.back.hidden = v.prevBack.hidden;
      v.pop.toggleAttribute('has-back', v.prevBack.attr);
    }
    if (v.box) v.box.remove();
    if (closing && !v.pop.hasAttribute('open')) { /* Popup zu: nur aufräumen */ }
    var sr = v.pop.shadowRoot;
    v.hidden.forEach(function (x) { if (x[0].isConnected) x[0].style.display = x[1]; });
    if (v.extra) v.extra.hidden = false;
    var ttl = sr.querySelector('.header-title');
    if (ttl && ttl.textContent === 'Tanken') ttl.textContent = v.title;
    var ring = sr.querySelector('.header-ring');
    if (ring && v.ring != null) ring.innerHTML = v.ring;
    if (v.head) {
      var st = sr.querySelector('.header-status');
      if (st && v.head.st != null) { st.innerHTML = v.head.st; st.hidden = v.head.stHidden; }
      if (v.cont) v.cont.style.marginTop = v.head.mt;
      if (v.head.gap) v.pop.style.setProperty('--casora-head-gap', v.head.gap);
    }
    // The car popup paints its own head again, as it is now.
    if (typeof v.pop._releaseHead === 'function') v.pop._releaseHead('tanken');
    var content = sr.querySelector('.content');
    if (content && !closing) content.scrollTop = 0;
  };
  K.active = function () { return !!V; };
  // Switches the open view to another Schnellwahl type at once (a tap on its tile).
  K.pick = function (sid) {
    if (!V || !V.picks || !V.picks.some(function (x) { return x.sid === sid; })) return;
    V.sid = sid; V.last = null;
    render(false);
  };
  // Car side: the car popup's entry points take the car prefix, look up the Tanken sensor here and hand the id over.
  var carInfoGetter = function (p) { return function () { return carInfo(p, hassStates()); }; };
  K.html = function (p, states, sort, wide, bw) {
    return K.viewHtml(K.carSensor(p, states), states, sort, wide, bw, carInfo(p, states));
  };
  K.openFor = function (p) { return K.open(K.carSensor(p, hassStates()), null, carInfoGetter(p)); };

  // ── Antippen (wie die Popup-Knöpfe: click + touchend ohne Wischen) ────────
  var last = 0, tp = null;
  var fire = function (ev) {
    var path = (ev.composedPath && ev.composedPath()) || [];
    for (var i = 0; i < path.length; i++) {
      var el = path[i];
      if (!el || !el.classList) continue;
      if (el.dataset && el.dataset.casoraTank !== undefined) {
        if (Date.now() - last < 400) return;
        last = Date.now();
        ev.preventDefault(); ev.stopPropagation();
        if (window.casoraHaptic) window.casoraHaptic('light');
        K.openFor(el.dataset.casoraTank || null);
        return;
      }
      if (el.dataset && el.dataset.casoraPick !== undefined && V) {
        if (Date.now() - last < 400) return;
        last = Date.now();
        if (window.casoraHaptic) window.casoraHaptic('selection');
        K.pick(el.dataset.casoraPick);
        ev.preventDefault(); ev.stopPropagation();
        return;
      }
      if (el.classList.contains('hui-sg') && V) {
        var seg = el.closest && el.closest('.ct-seg');
        if (!seg) continue;
        if (Date.now() - last < 400) return;
        last = Date.now();
        var idx = [].indexOf.call(el.parentNode.children, el);
        if (SORTS[idx]) { if (window.casoraHaptic) window.casoraHaptic('selection'); V.sort = SORTS[idx][0]; render(true); }
        ev.preventDefault(); ev.stopPropagation();
        return;
      }
    }
  };
  document.addEventListener('touchstart', function (ev) { var t = ev.touches && ev.touches[0]; tp = t ? { x: t.clientX, y: t.clientY, moved: false } : null; }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (ev) {
    var t = ev.touches && ev.touches[0];
    if (tp && t && (Math.abs(t.clientX - tp.x) > 10 || Math.abs(t.clientY - tp.y) > 10)) tp.moved = true;
  }, { capture: true, passive: true });
  document.addEventListener('click', fire, true);
  document.addEventListener('touchend', function (ev) { var moved = !!(tp && tp.moved); tp = null; if (!moved) fire(ev); }, true);
})();
