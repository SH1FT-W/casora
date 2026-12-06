// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/tanken.py custom_components/casora/scripts/local/12-tanken.js#FUEL,price,K.device,K.carSensor,K.watch,K.html,K.viewHtml,K.openFor,info,K.advice,carInfo,adviceFor,COLORS
// Neu (Casora 1.2): Tanken im Auto-Popup. Erwartet: Mit eingerichtetem Tankerkönig steht direkt unter
// dem Tankbalken die Zeile „Tanken · ab X,XXX €“; Antippen zeigt im selben Popup die Ansicht „Tanken“
// (Zurück-Knopf, Empfehlung bzw. in der Lernphase der Hinweis „Die Empfehlung kommt, sobald genug Preise
// gesammelt sind, in etwa N Tagen“, Typischer Tag, Am günstigsten, Karte, Umschalter
// Günstigste/Nächste/Offen, Liste, „Daten: Tankerkönig, CC BY 4.0“). Ohne Einrichtung (kein Sensor)
// fehlt die Zeile ganz. Studio › Einstellungen › „Tanken“ mit Link zur Registrierung, maskiertem
// Schlüsselfeld, Test-Abruf, Umkreis und Kraftstoff je Auto.
// Karte (1.2): mit Mittelpunkt (Attribut center) liegt HAs eigene Karte (ha-map) unter Umkreis und Pillen, die
// Stationen sitzen an den echten Koordinaten; lädt sie nicht (kein map_tiles, keine Kacheln), bleibt die
// Punktkarte – nie eine leere Fläche. Ohne center (älterer Stand) nur die Punktkarte.
// Logos (1.2, Wunsch 08.10.2026 „fehlen zu viele, nicht richtig eingebunden“): Marken mit Zusatz („Pludra Musterstadt“)
// werden erkannt, alle Logos sitzen gleich groß im selben hellen Kreis, ein Platzhalter (16-px-Globus) oder ein
// Ladefehler fällt auf die Zapfsäule zurück (nie Kürzel). Die Logo-Adressen
// werden im Test abgefangen (eigenes Bild), damit nichts vom Netz abhängt.
// Karte 1.2.1 (Entwurf A): Fläche quadratisch, so breit wie die Spalte, Kreis genau in der Mitte; Zoom aus Radius und Fläche, der Kreis hat
// genau den eingestellten Radius; jede Station ist ein Punkt am echten Ort, höchstens 4 Preis-Pillen (günstigste
// Orte), ganz in der Fläche, ohne Überlappung, nicht auf dem OSM-Hinweis. Szene mit vielen Stationen (gleiche
// Preise, zwei am selben Ort, eine zu, mehrere am Rand) für HA-Karte und Punktkarte.
// Der Tank-Sensor wird nur im Browser untergeschoben (erfundene Stationen), nichts wird in HA gespeichert.
// v3 (31.10.2026): the car popup's section „Tank“ holds the row „Tanken“ (a list row with page „tanken“, no own
// .casora-tank-row wrapper). Since 01.11.2026 the fill level stands in the dial only (no „Tankstand“ row any more).
import zlib from 'node:zlib';
import { open, casoraDashboards, dashboard, studioDashboard, studio, check, need, finish, fakeStates, usePage, plateLabels } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === 'qa-arbeit') || all.find((d) => !d.mobile);
await need('ein Casora-Dashboard', desk, all.map((d) => d.url));

const SID = 'sensor.casora_tanken_qa_testauto_e10';
// Mittelpunkt: Frankfurt am Main (öffentlicher Ort, Testhaus liegt auf 0/0); Lage je Station aus x/y.
const CENTER = [50.11, 8.682];
const stations = [
  { n: 'Freie Tankstelle Mühlweg', b: 'Freie', p: 1.689, o: true, d: 2.8, x: 1.9, y: 2.0 },
  { n: 'Autohof Nord', b: 'JET', p: 1.699, o: true, d: 4.6, x: 2.4, y: 3.9 },
  { n: 'Tankpunkt Südring', b: 'Tankpunkt', p: 1.719, o: true, d: 1.2, x: -0.4, y: -1.1 },
  { n: 'Stadttankstelle Gartenstraße', b: 'ARAL', p: 1.739, o: true, d: 0.9, x: -0.7, y: 0.5 },
  { n: 'Tankhof Lindenallee', b: 'Tankhof', p: 1.749, o: false, d: 3.4, x: -3.0, y: -1.6 },
].map((s) => ({ ...s, lat: +(CENTER[0] + s.y / 110.57).toFixed(4), lng: +(CENTER[1] + s.x / (111.32 * Math.cos(CENTER[0] * Math.PI / 180))).toFixed(4) }));
// Viele Stationen (1.2.1): gleiche Preise, zwei am selben Ort, eine zu, mehrere knapp am Rand des 5-km-Umkreises.
const crowd = [
  { n: 'Tankstelle West', b: 'JET', p: 1.659, o: true, x: -3.3, y: -3.5 },
  { n: 'Tankstelle Markt', b: 'ARAL', p: 1.669, o: true, x: 1.0, y: 0.9 },
  { n: 'Tankstelle Bahnhof', b: 'Shell', p: 1.679, o: true, x: 1.0, y: 0.9 },
  { n: 'Tankstelle Süd', b: 'Q1', p: 1.669, o: true, x: 2.8, y: -3.0 },
  { n: 'Tankstelle Südost', b: 'Wiro', p: 1.669, o: true, x: 2.3, y: -4.3 },
  { n: 'Tankstelle Südring', b: 'Pludra', p: 1.669, o: true, x: 1.6, y: -4.7 },
  { n: 'Tankstelle Lindenweg', b: 'Freie', p: 1.679, o: false, x: 0.1, y: 0.4 },
  { n: 'Tankstelle Nordheim', b: 'Freie', p: 1.679, o: true, x: 0.05, y: 2.3 },
  { n: 'Tankstelle Ost', b: 'ARAL', p: 1.679, o: true, x: 3.5, y: 3.5 },
  { n: 'Tankstelle Autobahn Ost', b: 'ARAL', p: 1.839, o: true, x: -1.1, y: -3.2 },
  { n: 'Tankstelle Autobahn West', b: 'ARAL', p: 1.859, o: true, x: -1.2, y: -3.15 },
  { n: 'Tankstelle Nordost', b: 'HEM', p: 1.689, o: true, x: 3.4, y: 3.6 },
].map((s) => ({ ...s, d: Math.round(Math.hypot(s.x, s.y) * 10) / 10, lat: +(CENTER[0] + s.y / 110.57).toFixed(5), lng: +(CENTER[1] + s.x / (111.32 * Math.cos(CENTER[0] * Math.PI / 180))).toFixed(5) }))
  .sort((a, b) => (a.o === b.o ? 0 : a.o ? -1 : 1) || a.p - b.p || a.d - b.d);
// Logo-Szene: Marken mit Zusätzen; Shell bekommt den Platzhalter, Wiro einen Ladefehler.
const logoStations = [
  { n: 'Pludra Musterstadt', b: 'Pludra Musterstadt', p: 1.659 }, { n: 'Freie Tankstelle Am Markt', b: 'freie Tankstelle', p: 1.669 },
  { n: 'Q1 Am Kanal', b: 'Q1', p: 1.679 }, { n: 'Schonhoff Mineralöle Süd', b: 'Schonhoff Mineralöle', p: 1.689 },
  { n: 'Shell Ringstraße', b: 'Shell', p: 1.699 }, { n: 'Wiro Tankcenter', b: 'Wiro', p: 1.709 }, { n: 'Tankhof Lindenallee', b: 'Tankhof', p: 1.719 },
].map((s, i) => ({ ...s, o: true, d: 1 + i / 2, lat: CENTER[0] + i / 300, lng: CENTER[1] }));
// PNG in beliebiger Größe (einfarbig) für die abgefangenen Logo-Adressen.
const png = (w, h) => {
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]);
    const c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 0x40)]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk('IEND', Buffer.alloc(0))]);
};
const LOGO_URLS = /s2\/favicons|upload\.wikimedia\.org|lanfer-energie\.de|wittrock\.de|schonhoff-mineraloele\.de|classic-oil\.de/;
const routeLogos = (pg) => pg.route(LOGO_URLS, (r) => {
  const u = r.request().url();
  if (/wittrock\.de/.test(u)) return r.abort();
  return r.fulfill({ status: /domain=shell\.de/.test(u) ? 404 : 200, contentType: 'image/png', body: /domain=shell\.de/.test(u) ? png(16, 16) : png(128, 128) });
});
const logoState = (pg) => pg.evaluate(async () => {
  const s = window.casoraPopup && window.casoraPopup.surface;
  const all = () => window.__pierce('.ct-logo', s).filter((e) => e.getBoundingClientRect().height > 0);
  for (let i = 0; i < 40 && all().some((e) => { const m = e.querySelector('img'); return m && !m.complete; }); i++) await new Promise((r) => setTimeout(r, 150));
  await new Promise((r) => setTimeout(r, 400));
  const R = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const one = (e) => { const m = e.querySelector('img'), row = e.closest('.hui-srow');
    return { list: !!e.closest('.ct-list'), name: row ? row.textContent.replace(e.textContent, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ') : '',
      kind: e.dataset.logo, size: R(e), radius: getComputedStyle(e).borderRadius, text: e.textContent.trim(),
      // The list's logo box must fill its row slot, not overflow it (PR #330: a 38 px box in a 28 px slot was cut off).
      slot: (() => { const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect();
        return a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5; })(),
      img: m ? { u: m.dataset.u, op: getComputedStyle(m).opacity, inside: (() => { const a = e.getBoundingClientRect(), b = m.getBoundingClientRect();
        return b.left >= a.left - 0.5 && b.right <= a.right + 0.5 && b.top >= a.top - 0.5 && b.bottom <= a.bottom + 0.5; })() } : null }; };
  return all().map(one);
});
const typical = Array.from({ length: 24 }, (_, h) => (h >= 19 && h <= 22 ? 1.649 : h < 6 ? 1.70 : 1.749));
const sensor = (dev, extra) => ({ state: '1.689', attributes: { car_device_id: dev, car_name: 'Testauto', fuel: 'e10',
  friendly_name: 'Testauto günstigster Preis Super E10', unit_of_measurement: '€/L', source: 'key', origin: 'home',
  radius_km: 5, center: CENTER, updated: new Date().toISOString(), count: stations.length, stations, error: null, ...extra } });
// Karte „In der Nähe“: wartet, bis die HA-Karte geladen oder aufgegeben ist; misst Ebene, Punktkarte und Pillen.
const mapState = (pg) => pg.evaluate(async () => {
  const s = window.casoraPopup && window.casoraPopup.surface;
  const one = (q) => window.__pierce(q, s)[0] || null;
  for (let i = 0; i < 80; i++) {
    const l = one('.ct-hamap');
    if (!l || l.dataset.state !== 'laden') break;
    await new Promise((r) => setTimeout(r, 250));
  }
  await new Promise((r) => setTimeout(r, 400));
  const box = one('.ct-mapbox'), layer = one('.ct-hamap');
  const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const pinsIn = (root) => Array.from(root ? root.querySelectorAll('g.ct-pin') : []).map((g) => { const r = g.querySelector('rect').getBoundingClientRect();
    return { t: g.textContent.trim(), cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width }; });
  const out = { box: box && { ...R(box), col: box.parentElement.getBoundingClientRect().width }, fallbackPins: pinsIn(box && box.querySelector('svg.ct-map')), state: layer ? layer.dataset.state : null };
  if (layer) {
    const m = layer.querySelector('ha-map');
    out.layer = R(layer);
    out.visible = getComputedStyle(layer).display !== 'none' && +getComputedStyle(layer).opacity > 0.9;
    out.pins = pinsIn(layer.querySelector('svg.ct-hamap-pins'));
    const dot = Array.from(layer.querySelectorAll('svg.ct-hamap-pins circle[r="6"]')).pop();
    if (dot) { const r = dot.getBoundingClientRect(); out.dot = [r.left + r.width / 2, r.top + r.height / 2]; }
    out.hasMap = !!m;
    const ar = m && m.shadowRoot && m.shadowRoot.querySelector('.maplibregl-ctrl-attrib, .leaflet-control-attribution');
    if (ar) { const r = ar.getBoundingClientRect(); out.att = { x: r.left, y: r.top, w: r.width, h: r.height, bg: getComputedStyle(ar).backgroundColor }; }
    window.__qaMapEl = m;
    if (m && m.leafletMap) {
      const lm = m.leafletMap;
      const sensor = Object.entries(document.querySelector('home-assistant').hass.states).find(([k, x]) => x && k.startsWith('sensor.casora_tanken_qa_'))[1];
      const st = sensor.attributes.stations;
      const best = st.find((x) => x.o);
      const p = lm.latLngToContainerPoint([best.lat, best.lng]), c = lm.latLngToContainerPoint(sensor.attributes.center);
      out.expect = { best: [out.layer.x + p.x, out.layer.y + p.y], center: [out.layer.x + c.x, out.layer.y + c.y] };
      out.tiles = Array.from(m.shadowRoot.querySelectorAll('canvas, img.leaflet-tile-loaded')).length;
      out.zoomCtl = !!m.shadowRoot.querySelector('.leaflet-control-zoom') && getComputedStyle(m.shadowRoot.querySelector('.leaflet-control-zoom')).display !== 'none';
      out.attribution = (m.shadowRoot.querySelector('.leaflet-control-attribution') || { textContent: '' }).textContent.trim();
      out.dragging = lm.dragging && lm.dragging.enabled();
      const q = (ll) => { const r = lm.latLngToContainerPoint(ll); return [out.layer.x + r.x, out.layer.y + r.y]; };
      out.expectDots = st.map((x) => q([x.lat, x.lng]));
      const ce = sensor.attributes.center, cN = q(ce), nN = q([ce[0] + sensor.attributes.radius_km / 110.57, ce[1]]);
      out.expectR = Math.abs(cN[1] - nN[1]);
    } else if (m && m._engine && m._engine._map && m._engine._map.project) {
      // HA 2026.10: ha-map zeichnet direkt mit MapLibre (Längengrad zuerst).
      const ml = m._engine._map;
      const sensor = Object.entries(document.querySelector('home-assistant').hass.states).find(([k, x]) => x && k.startsWith('sensor.casora_tanken_qa_'))[1];
      const st = sensor.attributes.stations;
      const best = st.find((x) => x.o);
      const ce = sensor.attributes.center;
      const p = ml.project([best.lng, best.lat]), c = ml.project([ce[1], ce[0]]);
      out.expect = { best: [out.layer.x + p.x, out.layer.y + p.y], center: [out.layer.x + c.x, out.layer.y + c.y] };
      out.tiles = m.shadowRoot.querySelectorAll('canvas').length;
      const zc = m.shadowRoot.querySelector('.maplibregl-ctrl-zoom-in');
      out.zoomCtl = !!zc && zc.getBoundingClientRect().width > 0;
      out.attribution = (m.shadowRoot.querySelector('.maplibregl-ctrl-attrib') || { textContent: '' }).textContent.trim();
      out.dragging = ml.dragPan.isEnabled();
      const q = (ll) => { const r = ml.project([ll[1], ll[0]]); return [out.layer.x + r.x, out.layer.y + r.y]; };
      out.expectDots = st.map((x) => q([x.lat, x.lng]));
      const cN = q(ce), nN = q([ce[0] + sensor.attributes.radius_km / 110.57, ce[1]]);
      out.expectR = Math.abs(cN[1] - nN[1]);
    }
  }
  return out;
});

// Geometrie der sichtbaren Karte (HA-Karte, sonst Punktkarte): Fläche, Kreis, Standort, Punkte, Pillen (Bildschirm-Pixel).
const geom = (pg, which) => pg.evaluate((which) => {
  const s = window.casoraPopup && window.casoraPopup.surface;
  const one = (q) => window.__pierce(q, s)[0] || null;
  const svg = which === 'ha' ? one('svg.ct-hamap-pins') : one('svg.ct-map');
  if (!svg) return null;
  const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const mid = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const area = R(which === 'ha' ? one('.ct-hamap') : one('.ct-mapbox'));
  const reach = svg.querySelector('circle.ct-reach');
  const dot = Array.from(svg.querySelectorAll('circle[r="6"]')).pop();
  return { area, r: reach ? reach.getBoundingClientRect().width / 2 : null, center: dot ? mid(dot) : null,
    dots: Array.from(svg.querySelectorAll('circle.ct-dot')).map(mid),
    rings: Array.from(svg.querySelectorAll('circle')).filter((c) => c.getAttribute('fill') === 'none' && /^[78]$/.test(c.getAttribute('r'))).length,
    dashed: svg.querySelectorAll('circle.ct-dot[stroke-dasharray]').length,
    pills: Array.from(svg.querySelectorAll('g.ct-pin')).map((g) => ({ t: g.textContent.trim(), ...R(g.querySelector('rect')) })) };
}, which);
// Prüfungen für Entwurf A an einer gemessenen Karte; exp: erwartete Punkte und Radius in Bildschirm-Pixeln.
const checkA = async (name, g, exp, att) => {
  const pills = (g && g.pills) || [];
  await check(name + ': höchstens 4 Preis-Pillen, mindestens eine', pills.length >= 1 && pills.length <= 4, pills);
  await check(name + ': jede Pille ganz in der Fläche', pills.every((q) => q.x >= g.area.x - 0.5 && q.y >= g.area.y - 0.5 && q.x + q.w <= g.area.x + g.area.w + 0.5 && q.y + q.h <= g.area.y + g.area.h + 0.5), { area: g && g.area, pills });
  const ov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  await check(name + ': Pillen überlappen nicht', pills.every((a, i) => pills.every((b, j) => i === j || !ov(a, b))), pills);
  await check(name + ': Pillen liegen nicht auf dem Standort', g && g.center && pills.every((q) => !ov(q, { x: g.center[0] - 6, y: g.center[1] - 6, w: 12, h: 12 })), { center: g && g.center, pills });
  if (att && att.w > 0) await check(name + ': Pillen liegen nicht auf dem OSM-Hinweis', pills.every((q) => !ov(q, att)), { att, pills });
  const miss = exp.dots.filter((e) => !g.dots.some((d) => Math.abs(d[0] - e[0]) <= 2.5 && Math.abs(d[1] - e[1]) <= 2.5));
  await check(name + ': jede Station als Punkt an ihrem Ort (±2,5 px)', g && g.dots.length > 0 && !miss.length, { miss, dots: g && g.dots.length });
  await check(name + ': Kreisradius = Radius-Einstellung (±2 px)', g && g.r != null && Math.abs(g.r - exp.r) <= 2, { r: g && g.r, exp: exp.r });
};

// Kachel im Browser anlegen (Auto über seine Reichweite), Dienstaufrufe abfangen.
const mount = (pg) => pg.evaluate(async () => {
  const ha = document.querySelector('home-assistant');
  const conn = ha.hass.connection;
  if (!conn.__qaSend) {
    conn.__qaSend = conn.sendMessagePromise.bind(conn);
    conn.sendMessagePromise = (m) => (m && m.type === 'call_service' ? Promise.resolve({}) : conn.__qaSend(m));
  }
  const C = window._casoraCar;
  const anchor = C && C.id(null, 'reichweite_kombiniert', 'sensor');
  if (!anchor) return null;
  if (window.__qaTile) window.__qaTile.remove();
  const old = window.__pierce('button-card').find((b) => { const r = b.getBoundingClientRect(); return r.width > 120 && r.width < 420 && r.height > 60 && r.top > 100; });
  const el = document.createElement('button-card');
  el.setConfig({ type: 'custom:button-card', template: 'casora_car', entity: anchor, name: 'Auto' });
  el.hass = ha.hass;
  if (old) old.parentNode.insertBefore(el, old); else document.body.appendChild(el);
  window.__qaTile = el;
  await new Promise((r) => setTimeout(r, 1000));
  return { anchor, dev: (ha.hass.entities[anchor] || {}).device_id || null };
});
const openPopup = async (pg) => {
  await pg.evaluate(() => { if (window._casoraTank) window._casoraTank.leave(true); if (window.casoraPopup) window.casoraPopup.close(); });
  await pg.waitForTimeout(600);
  await pg.evaluate(() => {
    const el = window.__qaTile;
    el.hass = document.querySelector('home-assistant').hass;
    el.addEventListener('hass-action', (ev) => { const act = ev.detail && ev.detail.config && (ev.detail.config.icon_tap_action || ev.detail.config.tap_action);
      if (act && act.casora_popup && window.casoraPopup) { ev.stopPropagation(); window.casoraPopup.open(act.casora_popup); } }, { capture: true, once: true });
    // Seit 1.3 (Bündel schlank) fehlt icon_tap_action, wo sie dasselbe Popup öffnet: ein Tipp aufs Symbol löst dann die tap_action aus.
    el._handleAction({ detail: { action: 'tap' } }, { isIcon: !!el._hasIconActions });
  });
  for (let i = 0; i < 30; i++) {
    if (await pg.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface) && window.__pierce('.hui-srow', window.casoraPopup.surface).length > 0)) break;
    await pg.waitForTimeout(250);
  }
  await pg.waitForTimeout(900);
};
const ROW_SEL = '.casora-tank-row, [data-casora-page^="tanken"]';
const popup = (pg) => pg.evaluate((ROW_SEL) => {
  const s = window.casoraPopup && window.casoraPopup.surface;
  if (!s) return null;
  const P = (q) => window.__pierce(q, s).filter((e) => e.getBoundingClientRect().height > 0);
  const txt = (e) => e.textContent.replace(/\s+/g, ' ').trim();
  const row = P(ROW_SEL)[0];
  // v2: the tank slider; v3: the fill level row of the section „Tank“ right above „Tanken“.
  const bar = P('.hui-sl, [data-casora-axis]')[0] || P('.hui-srow').find((e) => /^(Tankstand|Ladestand)/.test(txt(e)));
  const sr = window.casoraPopup.element.shadowRoot;
  return {
    row: row ? txt(row.querySelector('.hui-srow') || row) : null,
    rowTop: row ? row.getBoundingClientRect().top : null,
    barBottom: bar ? bar.getBoundingClientRect().bottom : null,
    firstRowTop: (P('.hui-srow').filter((e) => !e.closest(ROW_SEL) && e !== bar)[0] || { getBoundingClientRect: () => ({ top: null }) }).getBoundingClientRect().top,
    view: P('.casora-tank-view').length ? txt(P('.casora-tank-view')[0]) : null,
    title: sr.querySelector('.header-title').textContent,
    back: !!sr.querySelector('.header-back:not([hidden])'),
    seg: P('.ct-seg .hui-sg').map(txt),
    segOn: P('.ct-seg .hui-sg.on').map(txt),
    list: P('.ct-list .hui-srow').map(txt),
    map: P('.ct-map').length, top: P('.ct-top > div').length, day: P('.ct-day').length, scale: P('.ct-scale').length,
    // Typischer Tag (1.2): Säulen als casora-chart (18 Stunden, Skala rechts), Etikett in Versalien.
    dayBars: (() => { const c = P('.ct-day casora-chart')[0]; return c && c.shadowRoot ? c.shadowRoot.querySelectorAll('path[d*="Q"]').length : 0; })(),
    dayLabel: (() => { const l = P('.ct-day > div')[0]; return l ? [l.textContent, getComputedStyle(l).textTransform, getComputedStyle(l).fontSize] : null; })(),
  };
}, ROW_SEL);
// Kopfzeile A (1.3): Zurück-Knopf neben dem Titel statt darüber, Statuszeile im Kopf gehört zur Ansicht.
const head = (pg) => pg.evaluate(() => {
  const sr = window.casoraPopup && window.casoraPopup.element && window.casoraPopup.element.shadowRoot;
  if (!sr) return null;
  const R = (q) => { const e = sr.querySelector(q); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? r : null; };
  const b = R('.header-back'), t = R('.header-title'), s = R('.header-status');
  const apart = (a, c) => !a || !c || a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top;
  const st = sr.querySelector('.header-status');
  return { soft: window.casoraPopup.element.hasAttribute('soft'), back: !!b, free: apart(b, t) && apart(b, s), status: st && !st.hidden ? st.textContent.replace(/\s+/g, ' ').trim() : '' };
});
const tap = (pg, sel) => pg.evaluate((sel) => {
  const s = window.casoraPopup && window.casoraPopup.surface;
  const el = window.__pierce(sel, s).find((e) => e.getBoundingClientRect().height > 0);
  if (!el) return false;
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
  return true;
}, sel);

for (const vp of [{ name: 'Desktop', width: 1440, height: 900 }, { name: 'Handy', width: 393, height: 852, mobile: true }]) {
  const { page } = await open({ width: vp.width, height: vp.height, mobile: !!vp.mobile, dark: process.env.R89_DARK === '1', theme: 'Casora' });
  usePage(page);
  await dashboard(page, vp.mobile ? (all.find((d) => d.mobile && d.url === desk.url + '-mobile') || desk).url : desk.url);
  const car = await mount(page);
  await need(vp.name + ': Auto im Testhaus', car && car.dev, car);

  // Ohne Einrichtung: keine Zeile (auch echte Tank-Sensoren des Test-HA ausblenden).
  const real = await page.evaluate(() => Object.keys(document.querySelector('home-assistant').hass.states).filter((k) => k.startsWith('sensor.casora_tanken_')));
  const none = Object.fromEntries(real.concat([SID]).map((k) => [k, null]));
  await fakeStates(page, none, { sticky: true });
  await openPopup(page);
  let p = await popup(page);
  await check(vp.name + ': ohne Einrichtung keine Zeile „Tanken“', p && p.row === null && p.firstRowTop != null, p);

  // Lernphase: Zeile mit Preis, Ansicht mit Hinweis statt Empfehlung.
  await fakeStates(page, { ...none, [SID]: sensor(car.dev, { typical: null, low: null, high: null, days: 2, learn_days_left: 5, center: null }) }, { sticky: true });
  await openPopup(page);
  p = await popup(page);
  await check(vp.name + ': Zeile „Tanken · ab 1,69 €“', p && /^Tanken/.test(p.row || '') && /ab 1,69 €/.test(p.row) && /Super E10 · Preise werden gesammelt/.test(p.row), p && p.row);
  await check(vp.name + ': Zeile direkt unter dem Tankbalken, vor Zustand/Wartung',
    p && p.rowTop != null && (p.barBottom == null || (p.rowTop >= p.barBottom - 1 && p.rowTop - p.barBottom < 24)) && p.rowTop < p.firstRowTop, p);
  await tap(page, ROW_SEL);
  await page.waitForTimeout(800);
  p = await popup(page);
  await check(vp.name + ': Ansicht „Tanken“ mit Zurück-Knopf', p && p.title === 'Tanken' && p.back && p.view, p && { title: p.title, back: p.back });
  const h1 = await head(page);
  await check(vp.name + ': Zurück-Knopf liegt nicht über Titel/Statuszeile, Kopf zeigt „ab 1,69 €“',
    h1 && h1.back && h1.free && (!h1.soft || /^ab 1,69 €/.test(h1.status)), h1);
  await check(vp.name + ': Lernphase zeigt den Hinweis statt einer Empfehlung',
    p && /Die Empfehlung kommt, sobald genug Preise gesammelt sind, in etwa 5 Tagen\./.test(p.view) && !p.day && !p.scale, p && p.view);
  {
    const ms = await mapState(page);
    await check(vp.name + ': ohne Mittelpunkt (älterer Stand) nur die Punktkarte mit Pillen',
      ms.box && ms.box.h > 100 && ms.fallbackPins.length === 4 && (ms.state === null || ms.visible === false), ms);
    // Map box is square and as wide as its column (no fixed height any more).
    await check(vp.name + ': Karte quadratisch und so breit wie die Spalte', ms.box && Math.abs(ms.box.w - ms.box.h) <= 1 && Math.abs(ms.box.w - ms.box.col) <= 1, ms.box);
  }
  await check(vp.name + ': Am günstigsten (3 Kacheln), Punktkarte, Umschalter, Liste, Quelle',
    p && p.top === 3 && p.map === 1 && p.seg.join('|') === 'Günstigste|Nächste|Offen' && p.list.length === 5
    && /Daten: Tankerkönig, CC BY 4\.0/.test(p.view) && !/Lindenallee.*Mühlweg/.test(p.list.join('|')), p);
  // Markenlogos (1.2): JET und ARAL bekommen ihr Logo (Adresse aus 12-tanken.js), freie Tankstellen die Zapfsäule.
  const logos = await page.evaluate(() => window.__pierce('img').map((i) => i.getAttribute('src') || '').filter((u) => /s2\/favicons|Aral_Logo/.test(u)));
  await check(vp.name + ': Markenlogos für JET und ARAL', logos.some((u) => /domain=jet\.de/.test(u)) && logos.some((u) => /Aral_Logo/.test(u)), logos.slice(0, 4));
  if (process.env.R89_BILD) await page.screenshot({ path: `${process.env.CASORA_OUT}/r89_${vp.name.replace(/\W+/g, '_')}_logos.png` });
  await tap(page, '.ct-seg .hui-sg:nth-child(3)');
  await page.waitForTimeout(400);
  p = await popup(page);
  await check(vp.name + ': „Offen“ blendet geschlossene aus', p && p.segOn[0] === 'Offen' && p.list.length === 4 && !p.list.some((t) => /Lindenallee/.test(t)), p && p.list);
  await tap(page, '.ct-seg .hui-sg:nth-child(2)');
  await page.waitForTimeout(400);
  p = await popup(page);
  await check(vp.name + ': „Nächste“ sortiert nach Entfernung', p && /Gartenstraße/.test(p.list[0] || ''), p && p.list);
  await tap(page, '.header-back');
  await page.waitForTimeout(600);
  p = await popup(page);
  await check(vp.name + ': Zurück führt ins Auto-Popup', p && p.view === null && p.title !== 'Tanken' && !p.back && /Tanken/.test(p.row || ''), p && { title: p.title, view: !!p.view });
  const h2 = await head(page);
  await check(vp.name + ': nach Zurück wieder die Statuszeile des Autos', h2 && !h2.back && !/ab 1,69 €/.test(h2.status), h2);

  // Logos: Marken mit Zusatz → Bild; Platzhalter, Ladefehler und Stationen ohne Logo → Zapfsäule (nie Kürzel), alle gleich groß.
  {
    await routeLogos(page);
    await page.evaluate(() => { if (window._casoraTank) for (const k of Object.keys(window._casoraTank.seen)) delete window._casoraTank.seen[k]; });
    await fakeStates(page, { ...none, [SID]: sensor(car.dev, { typical: null, low: null, high: null, days: 2, learn_days_left: 5, center: null,
      stations: logoStations, count: logoStations.length }) }, { sticky: true });
    await openPopup(page);
    await tap(page, ROW_SEL);
    await page.waitForTimeout(800);
    const L = await logoState(page);
    const row = (n) => L.find((x) => x.list && x.name.startsWith(n));
    const pl = row('Pludra'), q1 = row('Q1'), sh = row('Schonhoff'), shell = row('Shell'), wiro = row('Wiro'), frei = row('Freie'), th = row('Tankhof');
    await check(vp.name + ': Logo trotz Zusatz („Pludra Musterstadt“, „Schonhoff Mineralöle“) und für Q1, sichtbar im Kreis',
      [pl, q1, sh].every((x) => x && x.kind === 'bild' && x.img && x.img.op === '1' && x.img.inside) && /pludra/.test(pl.img.u) && /schonhoff/.test(sh.img.u), L);
    await check(vp.name + ': Platzhalter (16-px-Globus) fällt auf die Zapfsäule zurück', shell && shell.kind === 'pumpe' && !shell.img && shell.text === '', shell);
    await check(vp.name + ': Logo lädt nicht → Zapfsäule', wiro && wiro.kind === 'pumpe' && !wiro.img && wiro.text === '', wiro);
    await check(vp.name + ': Stationen ohne Logo zeigen die Zapfsäule, nie Kürzel', frei && frei.kind === 'pumpe' && frei.text === '' && th && th.kind === 'pumpe' && th.text === '', { frei, th });
    const sizes = L.map((x) => x.size.join('x'));
    // Form wie die übrigen Popup-Symbole (--casora-soft-icon-radius): im Casora-Design abgerundetes Quadrat (14.10.2026).
    const want = await page.evaluate(() => { const p = window.casoraPopup.element; return (getComputedStyle(p).getPropertyValue('--casora-soft-icon-radius') || '').trim(); });
    // The list rows and the cheapest cards have slots of their own size (row slot: --casora-soft-icon-size): equal within each.
    const listSizes = new Set(L.filter((x) => x.list).map((x) => x.size.join('x'))), cardSizes = new Set(L.filter((x) => !x.list).map((x) => x.size.join('x')));
    await check(vp.name + ': Logos in der Liste gleich groß und in ihrem Platz, in den Kacheln gleich groß, Form wie die übrigen Symbole',
      L.length >= 10 && L.filter((x) => x.list).length === logoStations.length && listSizes.size === 1 && cardSizes.size <= 1
      && L.filter((x) => x.list).every((x) => x.slot)
      && new Set(L.map((x) => x.radius)).size === 1 && (want ? L[0].radius === want : L[0].radius === '50%'), { sizes, slot: L.filter((x) => x.list && !x.slot).map((x) => x.name), radius: [...new Set(L.map((x) => x.radius))], want });
    // Neu zeichnen (Umschalter): bekannte Ergebnisse sofort, kein Zwischenzustand.
    await tap(page, '.ct-seg .hui-sg:nth-child(2)');
    const again = await page.evaluate(() => window.__pierce('.ct-list .ct-logo', window.casoraPopup.surface).map((e) => [e.dataset.logo, (e.querySelector('img') || { style: {} }).style.opacity || '']));
    await check(vp.name + ': nach dem Umschalten sofort Logo bzw. Zapfsäule (kein Flackern)',
      again.length === logoStations.length && again.every(([k, o]) => k !== 'bild' || o === '1') && again.filter(([k]) => k === 'pumpe').length === 4, again);
    if (process.env.R89_BILD) await page.screenshot({ path: `${process.env.CASORA_OUT}/r89_${vp.name.replace(/\W+/g, '_')}_logo_szene.png` });
    await page.unroute(LOGO_URLS);
  }

  // Genug Preise: Empfehlung mit Skala und Typischem Tag.
  await fakeStates(page, { ...none, [SID]: sensor(car.dev, { typical, low: 1.649, high: 1.749, days: 14, learn_days_left: 0 }) }, { sticky: true });
  await openPopup(page);
  await tap(page, ROW_SEL);
  await page.waitForTimeout(800);
  p = await popup(page);
  await check(vp.name + ': Empfehlung mit Preis-Skala und Typischem Tag', p && p.scale === 1 && p.day === 1 && /Empfehlung/.test(p.view)
    && /Tief/.test(p.view) && /jetzt 1,69 €/.test(p.view) && /Hoch/.test(p.view) && !/Die Empfehlung kommt/.test(p.view), p && p.view);
  // 1.3 (Entscheidung B, Abschnittsüberschriften): „Typischer Tag“ ist eine Überschrift 17/700 in Satzschreibung, keine Versalien mehr.
  // v3 (§6): the heading follows the theme's heading tokens (--casora-h15-*): 13 px capitals in the v3 popup.
  await check(vp.name + ': Typischer Tag als casora-chart (18 Säulen), Überschrift „Typischer Tag · Ø 14 Tage“ im Überschriften-Stil',
    p && p.dayBars === 18 && p.dayLabel && /Typischer Tag · Ø 14 Tage/.test(p.dayLabel[0])
    && ((p.dayLabel[1] === 'none' && p.dayLabel[2] === '17px') || (p.dayLabel[1] === 'uppercase' && p.dayLabel[2] === '13px')), p && [p.dayBars, p.dayLabel]);
  // 1.2.1 (D1, D3): Etiketten in Empfehlung und „Typischer Tag“ 20/18 vom Kartenrand; Ø-Wert mit zwei Nachkommastellen.
  const pl = await plateLabels(page);
  // „Typischer Tag“ ist seit 1.3 keine Versalien-Etikette mehr (plateLabels findet nur Versalien): Abstand direkt messen.
  const ty = await page.evaluate(() => { const c = window.__pierce('.ct-day', window.casoraPopup.surface)[0]; const l = c && c.querySelector(':scope > div > span');
    if (!l) return null; const a = c.getBoundingClientRect(), b = l.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(l.firstChild); const t = rg.getBoundingClientRect();
    return { t: l.textContent, dx: Math.round(b.left - a.left), dy: Math.round(t.top - a.top) }; });
  if (ty) pl.push(ty);
  const em = pl.find((l) => /^(Heute|Morgen|Guter Zeitpunkt)/.test(l.t)); // Wortlaut hängt von der Uhrzeit ab („Heute ab 19 Uhr“, „Heute“, „Morgen ab …“)
  await check(vp.name + ': Etiketten „Heute ab …“ und „Typischer Tag“ 20/18 vom Kartenrand', ty && em && ty.dx === 20 && ty.dy === 18 && em.dx === 20 && em.dy === 18, pl);
  const dayVal = await page.evaluate(() => { const c = window.__pierce('.ct-day casora-chart', window.casoraPopup.surface)[0];
    if (!c || !c.shadowRoot) return null;
    const w = document.createTreeWalker(c.shadowRoot, NodeFilter.SHOW_TEXT); const t = []; let n;
    while ((n = w.nextNode())) if (n.parentNode.nodeName !== 'STYLE') t.push(n.data);
    return t.join(' ').replace(/\s+/g, ' '); });
  await check(vp.name + ': „Typischer Tag“ mit zwei Nachkommastellen (1,65 statt 1,649)', dayVal && /1,6\d\s*€/.test(dayVal) && !/1,\d{3}/.test(dayVal), dayVal && dayVal.slice(0, 120));
  if (process.env.R89_BILD) {
    await page.evaluate(() => { const d = window.__pierce('.ct-day', window.casoraPopup.surface)[0]; if (d) d.scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${process.env.CASORA_OUT}/r89_${vp.name.replace(/\W+/g, '_')}_typischer_tag.png` });
  }
  // Karte: HA-Karte geladen (Ebene deckt die Punktkarte, Pillen an den Koordinaten) oder Rückfall auf die Punktkarte.
  const ms = await mapState(page);
  console.log(`  ${vp.name}: Karte ${ms.state === 'ok' ? 'HA-Karte geladen' : 'Rückfall Punktkarte (' + ms.state + ')'}`);
  await check(vp.name + ': Karte „In der Nähe“ nie leer (HA-Karte oder Punktkarte mit 4 Pillen)',
    ms.box && ms.box.h > 100 && (ms.state === 'ok' ? ms.visible && ms.hasMap && ms.tiles > 0 && ms.pins.length === 4 : ms.fallbackPins.length === 4 && !ms.visible), ms);
  if (ms.state === 'ok') {
    const near = (a, b, t = 2.5) => a && b && Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t;
    const g0 = await geom(page, 'ha');
    const best = g0 && g0.dots.find((d) => near(d, ms.expect.best));
    await check(vp.name + ': HA-Karte liegt genau auf der Fläche der Punktkarte',
      ['x', 'y', 'w', 'h'].every((k) => Math.abs(ms.layer[k] - ms.box[k]) < 1.5), { layer: ms.layer, box: ms.box });
    await check(vp.name + ': günstigste Station als Punkt an ihrer Koordinate, Pille „1,69“, Umkreis-Mitte am Standort',
      best && ms.pins.some((q) => q.t === '1,69') && near(ms.dot, ms.expect.center), { best, dot: ms.dot, expect: ms.expect });
    await check(vp.name + ': Karte ohne Zoom-Knöpfe, nicht verschiebbar, OSM-Hinweis sichtbar',
      !ms.zoomCtl && ms.dragging === false && /OpenStreetMap/.test(ms.attribution), ms);
    // Umschalten zeichnet die Ansicht neu – die Karte bleibt dieselbe (kein Neuladen).
    await tap(page, '.ct-seg .hui-sg:nth-child(2)');
    await page.waitForTimeout(500);
    const same = await page.evaluate(() => { const l = window.__pierce('.ct-hamap', window.casoraPopup.surface)[0]; return !!l && l.querySelector('ha-map') === window.__qaMapEl && l.dataset.state === 'ok'; });
    await check(vp.name + ': Karte bleibt beim Umschalten erhalten', same);
    // Umschalten wirkt auch auf die Karte: „Nächste“ hebt die nächsten Stationen hervor, „Offen“ blendet geschlossene aus.
    const pinTexts = () => page.evaluate(() => { const l = window.__pierce('.ct-hamap', window.casoraPopup.surface)[0]; return l ? [...l.querySelectorAll('svg.ct-hamap-pins .ct-pin text')].map((t) => t.textContent).sort().join('|') + '#' + l.querySelectorAll('svg.ct-hamap-pins circle.ct-dot').length : null; });
    await tap(page, '.ct-seg .hui-sg:nth-child(1)'); await page.waitForTimeout(500);
    const pCheap = await pinTexts();
    await tap(page, '.ct-seg .hui-sg:nth-child(3)'); await page.waitForTimeout(500);
    const pOpen = await pinTexts();
    await check(vp.name + ': „Offen“ zeigt weniger Punkte als „Günstigste“ (geschlossene ausgeblendet)', pCheap && pOpen && +pOpen.split('#')[1] < +pCheap.split('#')[1], { pCheap, pOpen });
    await check(vp.name + ': Pillen ohne hochgestellte Ziffer (zwei Nachkommastellen)', pCheap && !/,\d{3}/.test(pCheap), pCheap);
    await tap(page, '.ct-seg .hui-sg:nth-child(1)'); await page.waitForTimeout(400);
    // Viele Stationen auf der HA-Karte (1.2.1, Entwurf A).
    await fakeStates(page, { ...none, [SID]: sensor(car.dev, { typical, low: 1.649, high: 1.749, days: 14, learn_days_left: 0, stations: crowd, count: crowd.length }) }, { sticky: true });
    await openPopup(page);
    await tap(page, ROW_SEL);
    await page.waitForTimeout(800);
    const mc = await mapState(page);
    const gc = await geom(page, 'ha');
    if (mc.state === 'ok' && gc) {
      await checkA(vp.name + ' HA-Karte, viele Stationen', gc, { dots: mc.expectDots, r: mc.expectR }, mc.att);
      // Like frame() in 12-tanken.js: square box, circle in its exact centre, r = min(W, H) / 2 - 8.
      const fr = Math.min(gc.area.w, gc.area.h) / 2 - 8;
      await check(vp.name + ' HA-Karte: Umkreis füllt die Fläche (Radius aus Fläche, ±2 px), Mitte = Mitte der Fläche (±1 px)',
        Math.abs(gc.area.w - gc.area.h) <= 1 && Math.abs(gc.r - fr) <= 2 && Math.abs(gc.center[0] - (gc.area.x + gc.area.w / 2)) <= 1 && Math.abs(gc.center[1] - (gc.area.y + gc.area.h / 2)) <= 1, { r: gc.r, fr, center: gc.center, area: gc.area });
      await check(vp.name + ' HA-Karte: zwei am selben Ort mit Doppelring, geschlossene gestrichelt', gc.rings >= 1 && gc.dashed === 1, gc);
      await check(vp.name + ' HA-Karte: OSM-Hinweis ' + (process.env.R89_DARK === '1' ? 'dunkel' : 'hell') + ' hinterlegt',
        mc.att && (process.env.R89_DARK === '1' ? /rgba\(28, 24, 21/.test(mc.att.bg) : /rgba\(255, 255, 255/.test(mc.att.bg)), mc.att);
    } else await check(vp.name + ' HA-Karte, viele Stationen: Karte geladen', false, mc.state);
  }
  // Viele Stationen auf der Punktkarte (ohne Mittelpunkt).
  {
    await fakeStates(page, { ...none, [SID]: sensor(car.dev, { typical, low: 1.649, high: 1.749, days: 14, learn_days_left: 0, stations: crowd, count: crowd.length, center: null }) }, { sticky: true });
    await openPopup(page);
    await tap(page, ROW_SEL);
    await page.waitForTimeout(800);
    const gp = await geom(page, 'punkt');
    const fr = gp ? Math.min(gp.area.w, gp.area.h) / 2 - 8 : 0, sc = fr / 5;
    await checkA(vp.name + ' Punktkarte, viele Stationen', gp, { dots: gp && gp.center ? crowd.map((x) => [gp.center[0] + x.x * sc, gp.center[1] - x.y * sc]) : [], r: fr }, null);
    await check(vp.name + ' Punktkarte: quadratisch, Mitte = Mitte der Fläche (±1 px)', gp && gp.center && Math.abs(gp.area.w - gp.area.h) <= 1
      && Math.abs(gp.center[0] - (gp.area.x + gp.area.w / 2)) <= 1 && Math.abs(gp.center[1] - (gp.area.y + gp.area.h / 2)) <= 1, gp && { area: gp.area, center: gp.center });
    if (process.env.R89_BILD) await page.screenshot({ path: `${process.env.CASORA_OUT}/r89_${vp.name.replace(/\W+/g, '_')}_punktkarte_viele.png` });
  }
  if (process.env.R89_BILD) await page.screenshot({ path: `${process.env.CASORA_OUT}/r89_${vp.name.replace(/\W+/g, '_')}_karte.png` });
  // Kartendienst gestört (Kacheln blockiert): Punktkarte bleibt sichtbar, keine leere Fläche.
  if (!vp.mobile) {
    await fakeStates(page, { ...none, [SID]: sensor(car.dev, { typical, low: 1.649, high: 1.749, days: 14, learn_days_left: 0 }) }, { sticky: true });
    await page.route('**/api/map_tiles/**', (r) => r.abort());
    await openPopup(page);
    await tap(page, ROW_SEL);
    await page.waitForTimeout(800);
    const fb = await mapState(page);
    await check(vp.name + ': Kartendienst gestört → Punktkarte mit Pillen statt leerer Fläche',
      fb.state === 'fehler' && !fb.visible && fb.box && fb.box.h > 100 && fb.fallbackPins.length === 4, fb);
    await page.unroute('**/api/map_tiles/**');
  }
  await page.evaluate(() => { if (window._casoraTank) window._casoraTank.leave(true); if (window.casoraPopup) window.casoraPopup.close(); });
  await page.context().browser().close();
}

// Studio › Einstellungen › Tanken
const sd = await studioDashboard();
await need('ein Dashboard fürs Studio', sd);
const { page } = await open({ width: 1600, height: 1000, theme: 'Casora', dark: false });
usePage(page);
await studio(page, sd);
await page.evaluate(() => window.__panel()._csOpenPage('n-wx', 'nb-fuel'));
await page.waitForTimeout(2500);
const st = await page.evaluate(() => {
  const P = (q) => window.__pierce(q).filter((e) => e.offsetParent);
  const wrap = P('.cs-wrap')[0];
  const key = P('.cs-tk-key')[0];
  const link = P('.cs-tk-link')[0];
  return { text: wrap ? wrap.textContent.replace(/\s+/g, ' ') : '', keyType: key && key.type, keyValue: key && key.value,
    link: link && link.href, test: P('.cs-tk-test button').length, radius: !!P('.cs-tk-radius')[0],
    side: P('.sidelist .siderow, #sidesections .siderow').map((e) => e.textContent.trim()) };
});
await check('Studio: Abschnitt „Tanken“ unter Einstellungen', /Tanken/.test(st.side.join('|')) || /Tankstellen in der Nähe/.test(st.text), st.side);
// 08.10.2026: Das neue Studio hat eigene Listen (Einstellungs-Menü, Suche) – dort fehlte „Tanken“.
{
  const fs = await import('node:fs');
  const b = fs.readFileSync(new URL('../../../custom_components/casora/panel/casora-panel-b.js', import.meta.url), 'utf8');
  const m = fs.readFileSync(new URL('../../../custom_components/casora/panel/casora-panel-b-mehr.js', import.meta.url), 'utf8');
  await check('Studio: „Tanken“ im Einstellungs-Menü und in der Suche des neuen Studios', /\["fuel", "Fuel prices"/.test(b) && /\["fuel", "Fuel prices"/.test(m));
}
await check('Studio: Link zur Registrierung', st.link === 'https://onboarding.tankerkoenig.de/', st.link);
await check('Studio: Schlüsselfeld maskiert und leer', st.keyType === 'password' && !st.keyValue, st);
await check('Studio: Test-Abruf, Umkreis, Kraftstoff je Auto, Quelle', st.test === 1 && st.radius && /Kraftstoff je Auto/.test(st.text) && /Daten: Tankerkönig, CC BY 4\.0/.test(st.text), st.text.slice(0, 400));
await finish();
