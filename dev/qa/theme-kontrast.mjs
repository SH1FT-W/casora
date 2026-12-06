#!/usr/bin/env node
// Contrast audit of Casora's designs: every visible text and icon against the background that is really behind it.
//
//   CASORA_URL=http://localhost:<port> CASORA_TOKENS=… node dev/qa/theme-kontrast.mjs --out <dir>
//       [--designs "Casora,Casora Nebel"] [--modes light,dark] [--devices desktop,phone] [--views 4] [--no-popups]
//
// Per design, mode and device: open every view of the check dashboard, then tap the first tile of every template not
// seen yet and measure the popup it opens. A measurement takes two screenshots' worth of truth from one: all texts
// are made transparent and all icons hidden, the screenshot then shows only what is behind them (photo, blur, card,
// circle), and each text's computed colour is laid over those pixels. Result per item: the median contrast over its
// box (WCAG 2 formula). Flagged: text below 4.5 (large text, 24 px or 18.66 px bold, below 3), icons below 3.
// Output: <out>/<design>-<mode>-<device>.json (all flagged items, grouped) and screenshots of the views.
// Only for a throwaway HA: tiles are tapped.
import fs from 'node:fs';
import path from 'node:path';
import { open, dashboard, casoraDashboards } from './regress/lib.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const flag = (n) => process.argv.includes('--' + n);
const OUT = arg('out', '/tmp/casora-qa/theme-kontrast');
const DESIGNS = arg('designs', 'Casora,Casora Nebel,Casora Salbei,Casora Marine,Casora Dämmerung,Casora Farbe,Casora Glas').split(',');
const MODES = arg('modes', 'light,dark').split(',');
const DEVICES = arg('devices', 'desktop,phone').split(',');
const MAXVIEWS = Number(arg('views', 99));
fs.mkdirSync(OUT, { recursive: true });

// ── In the page: collect texts and icons, hide them, restore them ──
const COLLECT = () => {
  const up = (e) => e.parentElement || (e.parentNode && e.parentNode.host) || null;
  const inside = (a, b) => { for (let e = a; e; e = up(e)) if (e === b) return true; return false; };
  const deepAt = (x, y) => { let el = document.elementFromPoint(x, y);
    while (el && el.shadowRoot) { const d = el.shadowRoot.elementFromPoint(x, y); if (!d || d === el) break; el = d; } return el; };
  const rgba = (c) => { c = String(c); let m = c.match(/^rgba?\(([^)]+)\)/);
    if (m) { const p = m[1].split(/[, /]+/).map(Number); return [p[0], p[1], p[2], p.length > 3 && !Number.isNaN(p[3]) ? p[3] : 1]; }
    m = c.match(/^color\(srgb ([^)]+)\)/);                           // what color-mix() computes to
    if (m) { const p = m[1].split(/[ /]+/).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 && !Number.isNaN(p[3]) ? p[3] : 1]; }
    return null; };
  const name = (e) => (e.tagName || '').toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const pathOf = (e) => { const p = []; for (let x = e, i = 0; x && i < 5; x = up(x), i++) p.push(name(x)); return p.join(' < '); };
  const tplOf = (e) => { for (let x = e; x; x = up(x)) if (x.tagName === 'BUTTON-CARD' && x._config) return [].concat(x._config.template || [])[0] || ''; return ''; };
  const opac = (e) => { let o = 1; for (let x = e; x; x = up(x)) { const v = parseFloat(getComputedStyle(x).opacity); if (!Number.isNaN(v)) o *= v; } return o; };
  const inSidebar = (e) => { for (let x = e; x; x = up(x)) if (x.tagName === 'HA-SIDEBAR' || x.tagName === 'HA-DRAWER' && false) return true; return false; };
  const items = []; const els = [];
  const add = (el, kind, r, color, extra) => {
    if (r.width < 3 || r.height < 3 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const top = deepAt(cx, cy);
    if (!top || !(inside(top, el) || inside(el, top))) return;       // covered by something else
    const o = opac(el); if (o < 0.05 || !color || color[3] * o < 0.05) return;
    items.push({ i: els.length, kind, x: r.left, y: r.top, w: r.width, h: r.height, color, opacity: o, path: pathOf(el), tpl: tplOf(el), ...extra });
    els.push(el);
  };
  (function walk(root) {
    root.querySelectorAll('*').forEach((el) => {
      if (el.shadowRoot) walk(el.shadowRoot);
      const tag = el.tagName;
      if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'TEMPLATE') return;
      if (inSidebar(el)) return;                                      // HA's own sidebar is not Casora's surface
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      if (tag === 'HA-ICON' || tag === 'HA-STATE-ICON' || tag === 'HA-SVG-ICON' || tag === 'CASORA-ICON' || tag === 'svg') {
        if (tag === 'svg') { for (let x = up(el); x; x = up(x)) if (/^(HA-ICON|HA-STATE-ICON|HA-SVG-ICON|CASORA-ICON)$/.test(x.tagName)) return; }
        if (tag === 'HA-SVG-ICON' || tag === 'HA-ICON') { for (let x = up(el); x; x = up(x)) if (/^(HA-ICON|HA-STATE-ICON)$/.test(x.tagName)) return; }
        const r = el.getBoundingClientRect(); if (r.width > 80 || r.height > 80) return;
        // The colour that is really drawn: the fill (or stroke) of the innermost svg's first shape.
        const deepSvg = (e) => { if (e.tagName === 'svg') return e; const kids = [...(e.shadowRoot ? e.shadowRoot.querySelectorAll('*') : []), ...e.querySelectorAll('*')];
          for (const k of kids) { if (k.tagName === 'svg') return k; if (k.shadowRoot) { const d = deepSvg(k); if (d) return d; } } return null; };
        let c = rgba(cs.color);
        const svg = deepSvg(el);
        if (svg) { const shape = svg.querySelector('path, circle, rect, line, polyline, polygon, ellipse') || svg; const ss = getComputedStyle(shape);
          const f = rgba(ss.fill), st = rgba(ss.stroke); if (f && f[3] > 0) c = f; else if (st && st[3] > 0) c = st; else c = rgba(ss.color) || c; }
        add(el, 'icon', r, c, {});
        return;
      }
      let txt = ''; const nodes = [];
      el.childNodes.forEach((n) => { if (n.nodeType === 3 && n.nodeValue.trim()) { txt += n.nodeValue; nodes.push(n); } });
      if (!nodes.length || !/[\p{L}\p{N}]/u.test(txt)) return;      // separators and dashes carry no information
      const rg = document.createRange(); rg.setStart(nodes[0], 0); rg.setEnd(nodes[nodes.length - 1], nodes[nodes.length - 1].nodeValue.length);
      const r = rg.getBoundingClientRect();
      const fill = rgba(cs.webkitTextFillColor) || rgba(cs.color);
      const fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10) || 400;
      add(el, 'text', r, fill, { text: txt.replace(/\s+/g, ' ').trim().slice(0, 40), fs, fw });
    });
  })(document);
  window.__ctEls = els;
  return items;
};
const HIDE = (kinds) => { window.__ctOld = window.__ctEls.map((el, i) => { const k = kinds[i];
  if (k === 'text') { const o = [el.style.getPropertyValue('-webkit-text-fill-color'), el.style.getPropertyPriority('-webkit-text-fill-color'), el.style.getPropertyValue('text-shadow'), el.style.getPropertyPriority('text-shadow'), el.style.getPropertyValue('text-decoration-color'), el.style.getPropertyPriority('text-decoration-color'), el.style.getPropertyValue('transition'), el.style.getPropertyPriority('transition')];
    el.style.setProperty('transition', 'none', 'important'); el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); el.style.setProperty('text-shadow', 'none', 'important'); el.style.setProperty('text-decoration-color', 'transparent', 'important'); return o; }
  const o = [el.style.getPropertyValue('visibility'), el.style.getPropertyPriority('visibility')]; el.style.setProperty('visibility', 'hidden', 'important'); return o; }); };
const SHOW = (kinds) => { window.__ctEls.forEach((el, i) => { const o = window.__ctOld[i]; const set = (p, v, pr) => { if (v) el.style.setProperty(p, v, pr); else el.style.removeProperty(p); };
  if (kinds[i] === 'text') { set('-webkit-text-fill-color', o[0], o[1]); set('text-shadow', o[2], o[3]); set('text-decoration-color', o[4], o[5]); set('transition', o[6], o[7]); } else set('visibility', o[0], o[1]); });
  window.__ctEls = null; window.__ctOld = null; };

// ── In a helper page: lay each colour over the pixels behind it ──
const ANALYSE = async ([b64, items, scale]) => {
  const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
  const cv = new OffscreenCanvas(img.width, img.height); const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return items.map((it) => {
    const x0 = Math.max(0, Math.floor(it.x * scale)), y0 = Math.max(0, Math.floor(it.y * scale));
    const w = Math.min(img.width - x0, Math.ceil(it.w * scale)), h = Math.min(img.height - y0, Math.ceil(it.h * scale));
    if (w < 2 || h < 2) return null;
    const d = cx.getImageData(x0, y0, w, h).data; const step = Math.max(1, Math.floor(Math.sqrt(w * h / 300)));
    const a = Math.min(1, it.color[3] * it.opacity); const cr = []; let br = 0, bg = 0, bb = 0, n = 0;
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const p = (y * w + x) * 4; const r = d[p], g = d[p + 1], b = d[p + 2];
      const tr = it.color[0] * a + r * (1 - a), tg = it.color[1] * a + g * (1 - a), tb = it.color[2] * a + b * (1 - a);
      const l1 = lum(tr, tg, tb), l2 = lum(r, g, b); cr.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)); br += r; bg += g; bb += b; n++; }
    cr.sort((u, v) => u - v);
    return { med: cr[Math.floor(cr.length / 2)], p10: cr[Math.floor(cr.length / 10)], bg: [Math.round(br / n), Math.round(bg / n), Math.round(bb / n)] };
  });
};

const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') + (c[3] !== undefined && c[3] < 1 ? '@' + Math.round(c[3] * 100) : '');

async function measure(page, helper, scale, where, sink) {
  const items = await page.evaluate(COLLECT);
  const kinds = items.map((x) => x.kind);
  await page.evaluate(HIDE, kinds);
  await page.waitForTimeout(120);
  const buf = await page.screenshot({ type: 'png' });
  await page.evaluate(SHOW, kinds);
  const res = await helper.evaluate(ANALYSE, [buf.toString('base64'), items, scale]);
  items.forEach((it, i) => {
    const r = res[i]; if (!r) return;
    const large = it.kind === 'text' && (it.fs >= 24 || (it.fs >= 18.66 && it.fw >= 700));
    const want = it.kind === 'icon' || large ? 3 : 4.5;
    sink.total++;
    if (r.med >= want) return;
    const key = [it.kind, it.tpl, it.path, hex(it.color), it.opacity < 0.99 ? 'o' + it.opacity.toFixed(2) : ''].join(' | ');
    const g = sink.bad[key] || (sink.bad[key] = { kind: it.kind, tpl: it.tpl, path: it.path, color: hex(it.color), opacity: +it.opacity.toFixed(2), fs: it.fs, fw: it.fw, want, min: 99, n: 0, bg: null, text: it.text || '', where: [] });
    g.n++; if (r.med < g.min) { g.min = +r.med.toFixed(2); g.bg = hex(r.bg); g.text = it.text || g.text; }
    if (g.where.length < 4 && !g.where.includes(where)) g.where.push(where);
  });
}

const all = await casoraDashboards();
const pick = (mobile) => all.find((d) => d.url === (process.env.CASORA_QA_DASH || 'qa-arbeit') && !!d.mobile === mobile) || all.find((d) => !!d.mobile === mobile && !/import/.test(d.title || ''));
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 393, height: 852, mobile: true } };

for (const design of DESIGNS) for (const mode of MODES) for (const device of DEVICES) {
  const tag = `${design.replace(/\s+/g, '-')}-${mode}-${device}`;
  const d = pick(device === 'phone');
  if (!d) { console.log('no dashboard for ' + device); continue; }
  const scale = 1;
  const o = await open({ ...SIZES[device], dark: mode === 'dark', theme: design, scale });
  const page = o.page; const helper = await page.context().newPage();
  const sink = { total: 0, bad: {} }; const seen = new Set();
  const views = (d.config.views || []).map((v, i) => v.path || String(i)).slice(0, MAXVIEWS);
  for (const [vi, view] of views.entries()) {
    try {
      await dashboard(page, d.url + '/' + view, 1);
      await page.waitForTimeout(1500);
      const applied = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim());
      if (vi === 0) console.log(`${tag}: primary ${applied}, ${views.length} views`);
      await measure(page, helper, scale, 'view ' + view, sink);
      if (vi < 2) await page.screenshot({ path: path.join(OUT, `${tag}-view${vi}.png`) });
      if (flag('no-popups')) continue;
      const tiles = await page.evaluate(() => window.__pierce('button-card').map((b) => { const r = b.getBoundingClientRect(); const t = [].concat((b._config || {}).template || [])[0] || '';
        return { t, x: r.x + r.width * 0.7, y: r.y + r.height * 0.65, w: r.width, h: r.height, ok: r.width > 40 && r.height > 30 && r.top > 0 && r.bottom < innerHeight && r.left >= 0 && r.right <= innerWidth }; })
        .filter((x) => x.ok && x.t && !/popup|room$|header|title/.test(x.t)));
      for (const t of tiles) {
        if (seen.has(t.t)) continue; seen.add(t.t);
        const isOpen = () => page.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface)).catch(() => false);
        if (device === 'phone') await page.touchscreen.tap(t.x, t.y); else await page.mouse.click(t.x, t.y);
        let opened = false; for (let w = 0; w < 10 && !(opened = await isOpen()); w++) await page.waitForTimeout(250);
        if (!opened) continue;
        // The enter animation fades the popup in: measure once nothing is translucent any more and the size stands.
        let last = ''; for (let w = 0, same = 0; w < 30 && same < 3; w++) { await page.waitForTimeout(250);
          const now = await page.evaluate(() => { const s = window.casoraPopup && window.casoraPopup.surface; if (!s) return 'x'; const up = (e) => e.parentElement || (e.parentNode && e.parentNode.host) || null;
            let o = 1; for (let x = s; x; x = up(x)) o *= parseFloat(getComputedStyle(x).opacity) || 1; const r = s.getBoundingClientRect(); return [o.toFixed(2), Math.round(r.y), Math.round(r.height)].join('/'); });
          same = now === last && now.startsWith('1.00') ? same + 1 : 0; last = now; }
        await page.waitForTimeout(700);
        await measure(page, helper, scale, 'popup ' + t.t, sink);
        if (seen.size <= 6) await page.screenshot({ path: path.join(OUT, `${tag}-popup-${t.t}.png`) });
        await page.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
        for (let w = 0; w < 12 && (await isOpen()); w++) await page.waitForTimeout(250);
        await page.waitForTimeout(400);
      }
    } catch (e) { console.log(`${tag} view ${view}: ${String(e.message || e).slice(0, 160)}`); }
  }
  const bad = Object.values(sink.bad).sort((a, b) => a.min - b.min);
  fs.writeFileSync(path.join(OUT, tag + '.json'), JSON.stringify({ design, mode, device, total: sink.total, flagged: bad.reduce((n, g) => n + g.n, 0), groups: bad }, null, 1));
  console.log(`${tag}: ${sink.total} items, ${bad.reduce((n, g) => n + g.n, 0)} flagged in ${bad.length} groups, ${seen.size} tile types tapped`);
  await page.context().close(); if (o.browser) await o.browser.close().catch(() => {});
}
process.exit(0);
